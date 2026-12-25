import type { LineString, MultiPolygon } from 'geojson';
import type { AvoidanceZone } from '../avoidance/types';
import type { Language, LngLat, TravelMode } from '../../types';

export type AvoidFeature = 'tollways' | 'highways' | 'ferries';

export interface RouteRequest {
  origin: LngLat;
  destination: LngLat;
  mode: TravelMode;
  language: Language;
  avoidFeatures: AvoidFeature[];
  /** Omit for the standard fastest route. */
  avoidPolygons?: MultiPolygon;
  signal?: AbortSignal;
}

export interface RouteStep {
  instruction: string;
  /** Street the manoeuvre leads onto. Empty when it has no name. */
  name: string;
  /** ORS manoeuvre code, 0–13. */
  type: number;
  distanceM: number;
  durationS: number;
  /** Index into the route geometry where this manoeuvre happens. */
  startIndex: number;
}

export interface Route {
  geometry: LineString;
  distanceM: number;
  durationS: number;
  steps: RouteStep[];
}

export type RoutingErrorCode =
  | 'missing-key' | 'auth' | 'quota' | 'no-route' | 'too-long' | 'network' | 'unknown';

export class RoutingError extends Error {
  constructor(readonly code: RoutingErrorCode) {
    super(`Routing failed: ${code}`);
    this.name = 'RoutingError';
  }
}

export interface RoutingProvider {
  getRoute(request: RouteRequest): Promise<Route>;
  /** Up to three different routes for the same trip. */
  getAlternatives(request: RouteRequest): Promise<Route[]>;
}

/** What OpenStreetMap says about the streets along a route. Shares are 0–1 of its length. */
export interface StreetQuality {
  lit: number;
  unlit: number;
  /** Not tagged either way, which is common. */
  unknown: number;
  mainRoad: number;
  /** Shops and amenities within about 40 m. Whether they are open is not known. */
  places: number;
  score: number;
}

export type RouteKind = 'safest' | 'fastest' | 'lit';

export interface EvaluatedRoute extends Route {
  kind: RouteKind;
  streets?: StreetQuality;
  /** Active zones this route still passes through. */
  crossedZones: AvoidanceZone[];
}

export interface TripPlan {
  /** Null when no distinct avoidance route exists. See `safestError`. */
  safest: EvaluatedRoute | null;
  fastest: EvaluatedRoute;
  /** A clearly better lit or busier alternative, added once street data arrives. */
  lit: EvaluatedRoute | null;
  /** Why avoidance routing failed although the fastest route crosses a zone. */
  safestError: RoutingErrorCode | null;
  /** Zones around the start or destination, which cannot be avoided. */
  endpointZones: AvoidanceZone[];
}
