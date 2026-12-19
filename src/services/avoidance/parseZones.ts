import type { Polygon, Position } from 'geojson';
import type { AvoidanceZone, RiskLevel } from './types';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function riskFromCrimeScore(score: number | null): RiskLevel {
  if (score === null || score < 50) return 'low';
  return score < 75 ? 'medium' : 'high';
}

const isPosition = (v: unknown): v is Position =>
  Array.isArray(v) && v.length >= 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

const isPolygonCoordinates = (v: unknown): v is Position[][] =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every((ring) => Array.isArray(ring) && ring.length >= 4 && ring.every(isPosition));

/**
 * Validates a GeoJSON FeatureCollection into avoidance zones, dropping malformed features.
 * MultiPolygons become one zone per part. Only crime and lighting fields are read, and risk
 * is derived from crimeScore alone.
 */
export function parseZones(data: unknown, datasetId: string, sample = false): AvoidanceZone[] {
  if (!isRecord(data) || !Array.isArray(data.features)) {
    throw new Error(`${datasetId}: expected a GeoJSON FeatureCollection`);
  }
  return data.features.flatMap((feature: unknown, index): AvoidanceZone[] => {
    if (!isRecord(feature) || !isRecord(feature.geometry)) return [];
    const { type, coordinates } = feature.geometry;
    const parts: unknown[] =
      type === 'Polygon' ? [coordinates]
      : type === 'MultiPolygon' && Array.isArray(coordinates) ? coordinates
      : [];
    const p = isRecord(feature.properties) ? feature.properties : {};
    const crimeScore =
      typeof p.crimeScore === 'number' && Number.isFinite(p.crimeScore)
        ? Math.min(100, Math.max(0, p.crimeScore))
        : null;
    const id = typeof p.id === 'string' ? p.id : `${datasetId}-${index}`;

    return parts.filter(isPolygonCoordinates).map((rings, part) => {
      const geometry: Polygon = { type: 'Polygon', coordinates: rings };
      return {
        type: 'Feature',
        geometry,
        properties: {
          id: parts.length > 1 ? `${id}-${part}` : id,
          name: typeof p.name === 'string' ? p.name : id,
          crimeScore,
          poorLighting: p.poorLighting === true,
          riskLevel: riskFromCrimeScore(crimeScore),
          source: typeof p.source === 'string' ? p.source : '',
          updated: typeof p.updated === 'string' && !Number.isNaN(Date.parse(p.updated)) ? p.updated : null,
          sample,
        },
      };
    });
  });
}
