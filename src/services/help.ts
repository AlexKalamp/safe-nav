import { distance } from '@turf/turf';
import type { Language, LngLat } from '../types';

export const HELP_KINDS = ['police', 'hospital', 'pharmacy', 'station'] as const;
export type HelpKind = (typeof HELP_KINDS)[number];
/** The nearest pharmacy or police office may be closed, so a second one is offered. */
const HOW_MANY: Record<HelpKind, number> = { police: 2, hospital: 1, pharmacy: 2, station: 1 };

/** A place to get help, from OpenStreetMap. */
export interface HelpPlace {
  kind: HelpKind;
  /** Empty when the map has no name for it. */
  name: Record<Language, string>;
  coordinates: LngLat;
  /** Opening hours as OpenStreetMap writes them, e.g. "24/7". Empty when not recorded. */
  hours: string;
}

/** Closer together than this, two places of a kind are usually one place mapped twice. */
const SAME_PLACE_M = 40;

export interface NearbyHelp extends HelpPlace {
  distanceM: number;
}

/** The nearest places of each kind, in the order of HELP_KINDS. */
export function nearestHelp(places: HelpPlace[], from: LngLat): NearbyHelp[] {
  const near = places
    .map((place) => ({ ...place, distanceM: Math.round(distance(from, place.coordinates, { units: 'meters' })) }))
    .sort((a, b) => a.distanceM - b.distanceM);
  return HELP_KINDS.flatMap((kind) => {
    const chosen: NearbyHelp[] = [];
    for (const place of near) {
      if (chosen.length === HOW_MANY[kind]) break;
      const isNew = chosen.every((c) => distance(c.coordinates, place.coordinates, { units: 'meters' }) > SAME_PLACE_M);
      if (place.kind === kind && isNew) chosen.push(place);
    }
    return chosen;
  });
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Reads the server's answer, dropping damaged entries. */
export function parseHelp(raw: unknown): NearbyHelp[] {
  if (!isRecord(raw) || !Array.isArray(raw.places)) throw new Error('Unexpected help response');
  return raw.places.flatMap((p: unknown): NearbyHelp[] => {
    if (!isRecord(p) || !isRecord(p.name) || !Array.isArray(p.coordinates)) return [];
    const kind = HELP_KINDS.find((k) => k === p.kind);
    const [lng, lat]: unknown[] = p.coordinates;
    if (!kind || typeof lng !== 'number' || typeof lat !== 'number' || typeof p.distanceM !== 'number') return [];
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return [{ kind, name: { en: text(p.name.en), el: text(p.name.el) }, coordinates: [lng, lat], hours: text(p.hours), distanceM: p.distanceM }];
  });
}
