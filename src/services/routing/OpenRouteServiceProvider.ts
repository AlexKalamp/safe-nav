import type { LineString, Position } from 'geojson';
import { fetchJson, HttpError } from '../http';
import {
  RoutingError,
  type Route,
  type RouteRequest,
  type RouteStep,
  type RoutingErrorCode,
  type RoutingProvider,
} from './types';

// api.openrouteservice.org was retired and answers 410 Gone.
const BASE_URL = 'https://api.heigit.org/openrouteservice/v2/directions';
const PROFILES = { walking: 'foot-walking', driving: 'driving-car' } as const;
// ORS names Greek "gr", not the ISO code "el".
const LANGUAGES = { en: 'en', el: 'gr' } as const;

interface OrsFeature {
  geometry: LineString;
  properties: {
    // ORS omits zero values from the summary, e.g. when start and end coincide.
    summary: { distance?: number; duration?: number };
    segments?: {
      steps?: {
        distance: number;
        duration: number;
        type: number;
        instruction: string;
        name?: string;
        way_points: [number, number];
      }[];
    }[];
  };
}

function isOrsResponse(body: unknown): body is { features: OrsFeature[] } {
  if (typeof body !== 'object' || body === null || !('features' in body)) return false;
  if (!Array.isArray(body.features)) return false;
  return body.features.every(
    (f: unknown) => typeof f === 'object' && f !== null && 'geometry' in f && 'properties' in f,
  );
}

export function buildOrsBody(request: RouteRequest): Record<string, unknown> {
  const { origin, destination, mode, language, avoidFeatures, avoidPolygons } = request;
  // ORS rejects tollways and highways for foot profiles.
  const features = mode === 'driving' ? avoidFeatures : avoidFeatures.filter((f) => f === 'ferries');
  const options = {
    ...(features.length > 0 && { avoid_features: features }),
    ...(avoidPolygons && { avoid_polygons: avoidPolygons }),
  };
  return {
    coordinates: [origin, destination],
    language: LANGUAGES[language],
    instructions: true,
    ...(Object.keys(options).length > 0 && { options }),
  };
}

export function parseOrsRoutes(body: unknown): Route[] {
  if (!isOrsResponse(body) || body.features.length === 0) throw new RoutingError('unknown');
  return body.features.map(parseFeature);
}

function parseFeature({ geometry, properties }: OrsFeature): Route {
  const steps = (properties.segments ?? []).flatMap((segment) =>
    (segment.steps ?? []).map(
      (s): RouteStep => ({
        instruction: s.instruction,
        // ORS writes "-" for a street without a name.
        name: s.name && s.name !== '-' ? s.name : '',
        type: s.type,
        distanceM: s.distance,
        durationS: s.duration,
        startIndex: s.way_points[0],
      }),
    ),
  );
  const coordinates: Position[] = geometry.coordinates;
  if (coordinates.length < 2) throw new RoutingError('no-route');
  return {
    geometry: { type: 'LineString', coordinates },
    distanceM: properties.summary.distance ?? 0,
    durationS: properties.summary.duration ?? 0,
    steps,
  };
}

/** Internal ORS codes: 2004 exceeds server limit, 2009 no route, 2010 no road near the point. */
export function classifyOrsError(error: unknown): RoutingErrorCode {
  if (error instanceof RoutingError) return error.code;
  if (!(error instanceof HttpError)) return 'network';
  const { status, body } = error;
  const detail = typeof body === 'object' && body !== null && 'error' in body ? body.error : null;
  const code =
    typeof detail === 'object' && detail !== null && 'code' in detail ? detail.code : null;
  if (code === 2004) return 'too-long';
  if (code === 2009 || code === 2010) return 'no-route';
  if (status === 429) return 'quota';
  if (status === 401 || status === 403) return 'auth';
  return 'unknown';
}

export class OpenRouteServiceProvider implements RoutingProvider {
  /** With a proxy, the key stays on the server and `apiKey` is not needed. */
  constructor(
    private readonly apiKey: string,
    private readonly apiBaseUrl = '',
  ) {}

  async getRoute(request: RouteRequest): Promise<Route> {
    const [route] = await this.request(request, buildOrsBody(request));
    if (!route) throw new RoutingError('no-route');
    return route;
  }

  getAlternatives(request: RouteRequest): Promise<Route[]> {
    return this.request(request, {
      ...buildOrsBody(request),
      alternative_routes: { target_count: 3, weight_factor: 1.5, share_factor: 0.6 },
    });
  }

  private async request({ mode, signal }: RouteRequest, payload: object): Promise<Route[]> {
    if (!this.apiKey && !this.apiBaseUrl) throw new RoutingError('missing-key');
    try {
      const profile = PROFILES[mode];
      const url = this.apiBaseUrl
        ? `${this.apiBaseUrl}/directions/${profile}`
        : `${BASE_URL}/${profile}/geojson`;
      const body = await fetchJson(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(!this.apiBaseUrl && { Authorization: this.apiKey }),
        },
        body: JSON.stringify(payload),
        signal,
      });
      return parseOrsRoutes(body);
    } catch (error) {
      throw new RoutingError(classifyOrsError(error));
    }
  }
}
