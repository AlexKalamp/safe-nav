import { buffer, length, lineSliceAlong, lineString } from '@turf/turf';
import type { Position } from 'geojson';
import type { OverpassElement, OverpassFetch } from '../overpass/client';
import type { AvoidanceZone, LightingDataProvider, ZoneQuery } from './types';

/** Ends are trimmed so an unlit side street does not also block the road it joins. */
const END_TRIM_M = 15;
const HALF_WIDTH_M = 5;

export function wayToZone(way: Pick<OverpassElement, 'id' | 'tags' | 'geometry'>): AvoidanceZone | null {
  const coordinates: Position[] = (way.geometry ?? []).map((p) => [p.lon, p.lat]);
  if (coordinates.length < 2) return null;
  const line = lineString(coordinates);
  const metres = length(line, { units: 'meters' });
  if (metres < END_TRIM_M * 3) return null;
  const middle = lineSliceAlong(line, END_TRIM_M, metres - END_TRIM_M, { units: 'meters' });
  const area = buffer(middle, HALF_WIDTH_M, { units: 'meters', steps: 2 });
  if (area?.geometry.type !== 'Polygon') return null;
  return {
    type: 'Feature',
    geometry: area.geometry,
    properties: {
      id: `osm-way-${way.id}`,
      name: way.tags.name ?? '',
      crimeScore: null,
      poorLighting: true,
      riskLevel: 'low',
      source: 'OpenStreetMap',
      updated: null,
      sample: false,
    },
  };
}

/** Streets tagged `lit=no` in OpenStreetMap, as thin polygons. */
export class OverpassLightingProvider implements LightingDataProvider {
  readonly id = 'osm-lighting';
  readonly kind = 'lighting';
  constructor(private readonly fetchOverpass: OverpassFetch) {}

  async fetchZones({ bbox, signal }: ZoneQuery): Promise<AvoidanceZone[]> {
    if (!bbox) return [];
    // Routing waits for this, so give up early; the caller reports the missing data.
    const ways = await this.fetchOverpass({ kind: 'unlit', payload: { bbox } }, { signal, timeoutMs: 8_000 });
    return ways.flatMap((way) => wayToZone(way) ?? []);
  }
}
