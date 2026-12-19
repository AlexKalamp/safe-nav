import { booleanIntersects, booleanPointInPolygon, distance } from '@turf/turf';
import type { MultiPolygon } from 'geojson';
import type { BBox4, LngLat } from '../../types';
import { toAvoidMultiPolygon, zonesInBounds } from '../avoidance/engine';
import type { AvoidanceZone } from '../avoidance/types';
import {
  RoutingError,
  type EvaluatedRoute,
  type Route,
  type RouteRequest,
  type RoutingProvider,
  type TripPlan,
} from './types';

/** Trip bounds padded by a quarter of the trip length, at least 2 km, to leave room for detours. */
export function tripBounds(a: LngLat, b: LngLat): BBox4 {
  const padKm = Math.max(2, distance(a, b) * 0.25);
  const dLat = padKm / 111;
  const dLng = padKm / (111 * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180));
  return [
    Math.min(a[0], b[0]) - dLng,
    Math.min(a[1], b[1]) - dLat,
    Math.max(a[0], b[0]) + dLng,
    Math.max(a[1], b[1]) + dLat,
  ];
}

export function evaluate(route: Route, kind: EvaluatedRoute['kind'], zones: AvoidanceZone[]): EvaluatedRoute {
  return { ...route, kind, crossedZones: zones.filter((z) => booleanIntersects(z, route.geometry)) };
}

/** Splits nearby zones into what ORS should avoid and what surrounds the start or destination. */
export function avoidanceFor(
  { origin, destination }: Pick<RouteRequest, 'origin' | 'destination'>,
  activeZones: AvoidanceZone[],
): { avoidPolygons: MultiPolygon | undefined; endpointZones: AvoidanceZone[] } {
  const nearby = zonesInBounds(activeZones, tripBounds(origin, destination));
  const endpointZones = nearby.filter(
    (z) => booleanPointInPolygon(origin, z) || booleanPointInPolygon(destination, z),
  );
  // ORS finds no route at all when an endpoint lies inside an avoided polygon.
  const avoidPolygons = toAvoidMultiPolygon(nearby.filter((z) => !endpointZones.includes(z)));
  return { avoidPolygons: avoidPolygons ?? undefined, endpointZones };
}

/**
 * Requests the fastest and the avoidance route in parallel, then checks both against the
 * zones instead of assuming the avoidance route is clean.
 */
export async function planTrip(
  provider: RoutingProvider,
  request: Omit<RouteRequest, 'avoidPolygons'>,
  activeZones: AvoidanceZone[],
): Promise<TripPlan> {
  const { avoidPolygons, endpointZones } = avoidanceFor(request, activeZones);

  const [fastestResult, safestResult] = await Promise.allSettled([
    provider.getRoute(request),
    avoidPolygons ? provider.getRoute({ ...request, avoidPolygons }) : Promise.resolve(null),
  ]);
  if (fastestResult.status === 'rejected') throw fastestResult.reason;

  const fastest = evaluate(fastestResult.value, 'fastest', activeZones);
  // Nothing avoidable on the fastest route means the two would be the same.
  if (fastest.crossedZones.every((z) => endpointZones.includes(z))) {
    return { safest: null, fastest, lit: null, safestError: null, endpointZones };
  }
  if (safestResult.status === 'rejected' || !safestResult.value) {
    const reason: unknown = safestResult.status === 'rejected' ? safestResult.reason : null;
    return {
      safest: null,
      fastest,
      lit: null,
      safestError: reason instanceof RoutingError ? reason.code : 'unknown',
      endpointZones,
    };
  }
  return {
    safest: evaluate(safestResult.value, 'safest', activeZones),
    fastest,
    lit: null,
    safestError: null,
    endpointZones,
  };
}

/** Something the user asked for that a rerouted trip no longer provides. */
export type RerouteNotice = 'zones' | 'lighting';

/**
 * Chooses the route to follow after a deviation and reports what was lost: `zones` when the user
 * wanted to avoid flagged areas but the new route enters one that is not at the start or
 * destination, `lighting` when they chose the better lit route. Reroutes do not compare lighting,
 * because street data can take too long to wait for while off route.
 */
export function pickReroute(
  plan: TripPlan,
  { avoidZones, preferLit }: { avoidZones: boolean; preferLit: boolean },
): { route: EvaluatedRoute; notice: RerouteNotice | null } {
  const route = avoidZones && plan.safest ? plan.safest : plan.fastest;
  if (avoidZones && route.crossedZones.some((z) => !plan.endpointZones.includes(z))) {
    return { route, notice: 'zones' };
  }
  return { route, notice: preferLit ? 'lighting' : null };
}
