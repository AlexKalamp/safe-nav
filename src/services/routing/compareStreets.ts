import { distance } from '@turf/turf';
import type { AvoidanceZone } from '../avoidance/types';
import type { OverpassFetch } from '../overpass/client';
import { avoidanceFor, evaluate } from './planTrip';
import { rateStreets, toQueryLine } from './streetQuality';
import type { EvaluatedRoute, RouteRequest, RoutingProvider, TripPlan } from './types';

const MAX_TRIP_KM = 10;
const MAX_DETOUR = 1.4;
/** Smaller gains are within the noise of the data. */
const MIN_GAIN = 0.08;

/** Street comparison is for people on foot, on trips short enough to query. */
export const canCompareStreets = ({ mode, origin, destination }: RouteRequest): boolean =>
  mode === 'walking' && distance(origin, destination) <= MAX_TRIP_KM;

/**
 * Rates the planned routes by lighting and activity, and adds a better alternative if there is
 * one. It never offers a route that crosses more flagged areas than those already shown.
 */
export async function compareStreets(
  provider: RoutingProvider,
  fetchOverpass: OverpassFetch,
  request: RouteRequest,
  plan: TripPlan,
  activeZones: AvoidanceZone[],
): Promise<TripPlan> {
  const { avoidPolygons } = avoidanceFor(request, activeZones);
  const alternatives = await provider.getAlternatives({ ...request, avoidPolygons }).catch((error: unknown) => {
    // The planned routes can still be rated without alternatives.
    console.warn('Alternative routes unavailable', error);
    return [];
  });

  const shown = plan.safest ? [plan.safest, plan.fastest] : [plan.fastest];
  const fewestZones = Math.min(...shown.map((r) => r.crossedZones.length));
  const candidates = alternatives
    .map((route) => evaluate(route, 'lit', activeZones))
    .filter((r) => r.crossedZones.length <= fewestZones && r.durationS <= plan.fastest.durationS * MAX_DETOUR);

  const elements = await fetchOverpass(
    { kind: 'streets', payload: { lines: [...shown, ...candidates].map((r) => toQueryLine(r.geometry)) } },
    { signal: request.signal, timeoutMs: 60_000 },
  );
  const rate = (route: EvaluatedRoute) => ({ ...route, streets: rateStreets(route.geometry, elements) });

  const safest = plan.safest && rate(plan.safest);
  const fastest = rate(plan.fastest);
  const bestShown = Math.max(fastest.streets.score, safest?.streets.score ?? -Infinity);
  const best = candidates.map(rate).sort((a, b) => b.streets.score - a.streets.score)[0];
  return { ...plan, safest, fastest, lit: best && best.streets.score >= bestShown + MIN_GAIN ? best : null };
}
