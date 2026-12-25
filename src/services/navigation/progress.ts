import { distance, lineString, nearestPointOnLine } from '@turf/turf';
import type { Position } from 'geojson';
import type { LngLat, TravelMode } from '../../types';
import type { Route, RouteStep } from '../routing/types';

export interface NavigableRoute {
  route: Route;
  /** Metres from the start to each coordinate. */
  cumulativeM: number[];
}

export interface Progress {
  alongM: number;
  offRouteM: number;
  nextStep: RouteStep | null;
  nextStepIndex: number;
  /** The manoeuvre after the next one, for a "Then" hint. Null when the next one is the last. */
  followingStep: RouteStep | null;
  /** Metres from the next manoeuvre to the following one; Infinity when there is none. */
  followingGapM: number;
  distanceToNextM: number;
  remainingM: number;
  remainingS: number;
  arrived: boolean;
}

export const OFF_ROUTE_M: Record<TravelMode, number> = { walking: 35, driving: 60 };
const ARRIVAL_M: Record<TravelMode, number> = { walking: 20, driving: 35 };
const LOOK_BACK_M = 60;
const LOOK_AHEAD_M = 1_000;

export function prepareRoute(route: Route): NavigableRoute {
  const cumulativeM = [0];
  route.geometry.coordinates.forEach((point, i, all) => {
    const previous = all[i - 1];
    if (!previous) return;
    cumulativeM.push((cumulativeM[i - 1] ?? 0) + distance(previous, point, { units: 'meters' }));
  });
  return { route, cumulativeM };
}

function snap(coordinates: Position[], startM: number, position: LngLat) {
  const { totalDistance, pointDistance } = nearestPointOnLine(lineString(coordinates), position, {
    units: 'meters',
  }).properties;
  return { alongM: startM + totalDistance, offRouteM: pointDistance };
}

/**
 * Projects a GPS fix onto the route. It looks near the last known progress first, so a route
 * that crosses or doubles back on itself does not jump ahead, then falls back to the whole line.
 */
export function getProgress(
  { route, cumulativeM }: NavigableRoute,
  position: LngLat,
  previousAlongM: number,
  mode: TravelMode,
): Progress {
  const { coordinates } = route.geometry;
  const totalM = cumulativeM.at(-1) ?? 0;

  const firstAhead = cumulativeM.findIndex((m) => m > previousAlongM - LOOK_BACK_M);
  const from = Math.max(0, firstAhead - 1);
  const beyond = cumulativeM.findIndex((m) => m > previousAlongM + LOOK_AHEAD_M);
  const to = beyond === -1 ? coordinates.length : beyond + 1;
  const nearby = coordinates.slice(from, to);

  let match = snap(nearby.length >= 2 ? nearby : coordinates, nearby.length >= 2 ? (cumulativeM[from] ?? 0) : 0, position);
  if (match.offRouteM > OFF_ROUTE_M[mode]) {
    const anywhere = snap(coordinates, 0, position);
    if (anywhere.offRouteM <= OFF_ROUTE_M[mode]) match = anywhere;
  }

  const { alongM, offRouteM } = match;
  const startOf = (step: RouteStep) => cumulativeM[step.startIndex] ?? totalM;
  const upcoming = route.steps.findIndex((step, i) => i > 0 && startOf(step) > alongM + 3);
  const nextStepIndex = upcoming === -1 ? route.steps.length - 1 : upcoming;
  const nextStep = route.steps[nextStepIndex] ?? null;
  const followingStep = route.steps[nextStepIndex + 1] ?? null;
  const followingGapM = nextStep && followingStep ? startOf(followingStep) - startOf(nextStep) : Infinity;
  const remainingM = Math.max(0, totalM - alongM);

  const currentStep = route.steps[nextStepIndex - 1];
  const distanceToNextM = nextStep ? Math.max(0, startOf(nextStep) - alongM) : remainingM;
  const currentShare =
    currentStep && currentStep.distanceM > 0
      ? Math.min(1, distanceToNextM / currentStep.distanceM)
      : 0;
  const laterS = route.steps.slice(nextStepIndex).reduce((sum, step) => sum + step.durationS, 0);

  return {
    alongM,
    offRouteM,
    nextStep,
    nextStepIndex,
    followingStep,
    followingGapM,
    distanceToNextM,
    remainingM,
    remainingS: laterS + (currentStep?.durationS ?? 0) * currentShare,
    arrived: remainingM <= ARRIVAL_M[mode] && offRouteM <= OFF_ROUTE_M[mode],
  };
}

/** The route cut at `alongM`: the part already travelled and the part ahead, sharing the cut point. */
export function splitRoute({ route, cumulativeM }: NavigableRoute, alongM: number): { behind: Position[]; ahead: Position[] } {
  const { coordinates } = route.geometry;
  if (alongM <= 0) return { behind: [], ahead: coordinates };
  const next = cumulativeM.findIndex((m) => m > alongM);
  if (next === -1) return { behind: coordinates, ahead: coordinates.slice(-1) };
  const a = coordinates[next - 1] ?? coordinates[0]!;
  const b = coordinates[next]!;
  const startM = cumulativeM[next - 1] ?? 0;
  const share = (alongM - startM) / ((cumulativeM[next] ?? startM) - startM || 1);
  const cut: Position = [(a[0] ?? 0) + ((b[0] ?? 0) - (a[0] ?? 0)) * share, (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * share];
  return { behind: [...coordinates.slice(0, next), cut], ahead: [cut, ...coordinates.slice(next)] };
}
