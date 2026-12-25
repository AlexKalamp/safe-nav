import { bboxPolygon, booleanIntersects, featureCollection, union } from '@turf/turf';
import type { MultiPolygon } from 'geojson';
import type { BBox4 } from '../../types';
import type { AvoidanceFilters, AvoidanceProvider, AvoidanceZone, ZoneQuery } from './types';

export interface ZoneLoadResult {
  zones: AvoidanceZone[];
  /** Ids of providers that failed, so the UI can say data is missing. */
  failed: string[];
}

/** Merges every provider. One failing source never hides the others. */
export async function loadZones(
  providers: AvoidanceProvider[],
  query: ZoneQuery = {},
): Promise<ZoneLoadResult> {
  const results = await Promise.allSettled(providers.map((p) => p.fetchZones(query)));
  const byId = new Map<string, AvoidanceZone>();
  const failed: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') {
      for (const zone of result.value) byId.set(zone.properties.id, zone);
    } else {
      failed.push(providers[i]?.id ?? 'unknown');
    }
  });
  return { zones: [...byId.values()], failed };
}

export function filterActiveZones(
  zones: AvoidanceZone[],
  { crimeThreshold, avoidPoorLighting }: AvoidanceFilters,
): AvoidanceZone[] {
  return zones.filter(({ properties: p }) => {
    const crime = crimeThreshold < 100 && p.crimeScore !== null && p.crimeScore >= crimeThreshold;
    return p.marked === true || p.incident !== undefined || crime || (avoidPoorLighting && p.poorLighting);
  });
}

export function zonesInBounds(zones: AvoidanceZone[], bounds: BBox4): AvoidanceZone[] {
  const area = bboxPolygon(bounds);
  return zones.filter((zone) => booleanIntersects(zone, area));
}

/** Dissolves overlaps and returns one MultiPolygon for `options.avoid_polygons`. */
export function toAvoidMultiPolygon(zones: AvoidanceZone[]): MultiPolygon | null {
  const [first] = zones;
  if (!first) return null;
  const merged = zones.length === 1 ? first : union(featureCollection(zones));
  if (!merged) return null;
  return merged.geometry.type === 'MultiPolygon'
    ? merged.geometry
    : { type: 'MultiPolygon', coordinates: [merged.geometry.coordinates] };
}
