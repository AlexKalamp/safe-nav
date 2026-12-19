import { pointToPolygonDistance } from '@turf/turf';
import type { LngLat, TravelMode } from '../../types';
import type { AvoidanceZone } from '../avoidance/types';

const ALERT_M: Record<TravelMode, number> = { walking: 120, driving: 400 };

/**
 * Returns the nearest zone newly within alert range. `alerted` is updated in place: a zone is
 * announced once and re-arms only after moving twice the alert distance away.
 */
export function nextZoneAlert(
  position: LngLat,
  zones: AvoidanceZone[],
  mode: TravelMode,
  alerted: Set<string>,
): AvoidanceZone | null {
  let nearest: { zone: AvoidanceZone; metres: number } | null = null;
  for (const zone of zones) {
    const { id } = zone.properties;
    const metres = pointToPolygonDistance(position, zone, { units: 'meters' });
    if (metres > ALERT_M[mode] * 2) alerted.delete(id);
    if (metres > ALERT_M[mode] || alerted.has(id)) continue;
    alerted.add(id);
    if (!nearest || metres < nearest.metres) nearest = { zone, metres };
  }
  return nearest?.zone ?? null;
}
