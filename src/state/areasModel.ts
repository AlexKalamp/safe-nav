import { circle } from '@turf/turf';
import type { AvoidanceZone } from '../services/avoidance/types';
import type { LngLat } from '../types';

/** A circle the user asked routes to avoid. */
export interface MarkedArea {
  id: string;
  center: LngLat;
  radiusM: number;
}

export const AREAS_KEY = 'safenav.areas.v1';
export const MAX_AREAS = 50;
export const AREA_RADII_M = [50, 150, 400] as const;
const MAX_RADIUS_M = 1_000;

/** Newest first; the oldest drops out when the list is full. */
export const addArea = (areas: MarkedArea[], area: MarkedArea): MarkedArea[] => [area, ...areas].slice(0, MAX_AREAS);

export const removeArea = (areas: MarkedArea[], id: string): MarkedArea[] => areas.filter((a) => a.id !== id);

export const areaToZone = ({ id, center, radiusM }: MarkedArea): AvoidanceZone => ({
  type: 'Feature',
  geometry: circle(center, radiusM / 1000, { steps: 32 }).geometry,
  properties: {
    id,
    name: '',
    crimeScore: null,
    poorLighting: false,
    riskLevel: 'medium',
    source: '',
    updated: null,
    marked: true,
  },
});

function parseArea(v: unknown): MarkedArea[] {
  if (typeof v !== 'object' || v === null || !('id' in v) || !('center' in v) || !('radiusM' in v)) return [];
  const { id, center, radiusM } = v;
  if (typeof id !== 'string' || !Array.isArray(center) || typeof radiusM !== 'number') return [];
  const [lng, lat]: unknown[] = center;
  if (typeof lng !== 'number' || typeof lat !== 'number' || Math.abs(lng) > 180 || Math.abs(lat) > 90) return [];
  return radiusM > 0 && radiusM <= MAX_RADIUS_M ? [{ id, center: [lng, lat], radiusM }] : [];
}

/** Rebuilds the list from storage, dropping anything damaged. */
export const parseAreas = (raw: unknown): MarkedArea[] =>
  (Array.isArray(raw) ? raw.flatMap(parseArea).slice(0, MAX_AREAS) : []);
