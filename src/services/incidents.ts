import { booleanPointInPolygon, circle, distance, lineString, nearestPointOnLine, point } from '@turf/turf';
import type { LineString } from 'geojson';
import type { BBox4, Language, LngLat } from '../types';
import type { AvoidanceZone } from './avoidance/types';

export const INCIDENT_TYPES = ['robbery', 'attempted-robbery', 'assault'] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];
type Localized = Record<Language, string>;

/** One reported street crime at an exact place. It never says who was involved. */
export interface Incident {
  id: string;
  /** YYYY-MM-DD, or YYYY-MM when the report gives no day. */
  date: string;
  type: IncidentType;
  place: Localized;
  coordinates: LngLat;
  /** How far from the point still counts as the place: small for a junction, larger for a station. */
  radiusM: number;
  /** The news report it comes from. */
  report: string;
}

export interface IncidentData {
  updated: string;
  cities: { id: string; name: Localized; bounds: BBox4 }[];
  incidents: Incident[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumbers = (v: unknown, n: number): v is number[] =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Number.isFinite(x));
const localized = (v: unknown): Localized | null =>
  (isRecord(v) && typeof v.en === 'string' && typeof v.el === 'string' ? { en: v.en, el: v.el } : null);

function parseIncident(v: unknown): Incident[] {
  if (!isRecord(v)) return [];
  const place = localized(v.place);
  const type = INCIDENT_TYPES.find((k) => k === v.type);
  if (!place || !type || typeof v.id !== 'string' || !isNumbers(v.coordinates, 2)) return [];
  if (typeof v.date !== 'string' || !/^\d{4}-\d{2}(-\d{2})?$/.test(v.date)) return [];
  if (typeof v.radiusM !== 'number' || v.radiusM <= 0 || v.radiusM > 200) return [];
  if (typeof v.report !== 'string' || !v.report.startsWith('https://')) return [];
  const [lng = 0, lat = 0] = v.coordinates;
  return [{ id: v.id, date: v.date, type, place, coordinates: [lng, lat], radiusM: v.radiusM, report: v.report }];
}

/** Reads the database from the server, dropping damaged entries. */
export function parseIncidents(raw: unknown): IncidentData {
  if (!isRecord(raw) || !Array.isArray(raw.incidents) || !Array.isArray(raw.cities)) throw new Error('Invalid incident data');
  return {
    updated: typeof raw.updated === 'string' ? raw.updated : '',
    cities: raw.cities.flatMap((c: unknown) => {
      if (!isRecord(c) || typeof c.id !== 'string' || !isNumbers(c.bounds, 4)) return [];
      const name = localized(c.name);
      const [w = 0, s = 0, e = 0, n = 0] = c.bounds;
      const bounds: BBox4 = [w, s, e, n];
      return name ? [{ id: c.id, name, bounds }] : [];
    }),
    incidents: raw.incidents.flatMap(parseIncident),
  };
}

/** Incidents drop out after 12 months, even if the database has not been updated. */
export function isCurrent({ date }: Incident, now: Date): boolean {
  const cutoff = `${now.getUTCFullYear() - 1}${now.toISOString().slice(4, 10)}`;
  return date >= cutoff.slice(0, date.length);
}

export const isCovered = ({ cities }: IncidentData, [lng, lat]: LngLat): boolean =>
  cities.some(({ bounds: [w, s, e, n] }) => lng >= w && lng <= e && lat >= s && lat <= n);

/** Incidents the route passes, in the order it reaches them. */
export function incidentsOnRoute(incidents: Incident[], route: LineString): Incident[] {
  const line = lineString(route.coordinates);
  return incidents
    .map((incident) => ({ incident, near: nearestPointOnLine(line, incident.coordinates, { units: 'meters' }).properties }))
    .filter(({ incident, near }) => near.pointDistance <= incident.radiusM)
    .sort((a, b) => a.near.totalDistance - b.near.totalDistance || b.incident.date.localeCompare(a.incident.date))
    .map(({ incident }) => incident);
}

/** Incidents at the same place, newest first. The map shows one mark for each place. */
export function groupBySpot(incidents: Incident[]): Incident[][] {
  const spots = new Map<string, Incident[]>();
  for (const incident of [...incidents].sort((a, b) => b.date.localeCompare(a.date))) {
    const key = incident.coordinates.join();
    spots.set(key, [...(spots.get(key) ?? []), incident]);
  }
  return [...spots.values()];
}

/** The spot as an area routes go around. Slightly wider, so a detour does not still count as passing. */
export const incidentToZone = ({ id, type, place, coordinates, radiusM, date, report }: Incident, language: Language): AvoidanceZone => ({
  type: 'Feature',
  geometry: circle(coordinates, (radiusM * 1.05) / 1000, { steps: 32 }).geometry,
  properties: {
    id,
    name: place[language],
    crimeScore: null,
    poorLighting: false,
    riskLevel: 'medium',
    source: report,
    updated: date,
    incident: type,
  },
});

/** A trip that starts or ends at the spot cannot go around it. */
export const isAvoidable = (incident: Incident, ends: LngLat[]): boolean => {
  const zone = incidentToZone(incident, 'en');
  return ends.every((end) => !booleanPointInPolygon(point(end), zone) && distance(end, incident.coordinates, { units: 'meters' }) > incident.radiusM);
};
