import type { Place } from '../services/routing/geocoding';

export interface PlaceLists {
  saved: Place[];
  recent: Place[];
}

export const PLACES_KEY = 'safenav.places.v1';
const MAX_SAVED = 30;
const MAX_RECENT = 8;

/** Geocoder ids differ between services and languages, so places match by position (~10 m). */
export const samePlace = (a: Place, b: Place): boolean =>
  Math.abs(a.coordinates[0] - b.coordinates[0]) < 1e-4 && Math.abs(a.coordinates[1] - b.coordinates[1]) < 1e-4;

export const toggleSaved = (lists: PlaceLists, place: Place): PlaceLists => ({
  ...lists,
  saved: lists.saved.some((p) => samePlace(p, place))
    ? lists.saved.filter((p) => !samePlace(p, place))
    : [place, ...lists.saved].slice(0, MAX_SAVED),
});

export const addRecent = (lists: PlaceLists, place: Place): PlaceLists => ({
  ...lists,
  recent: [place, ...lists.recent.filter((p) => !samePlace(p, place))].slice(0, MAX_RECENT),
});

function parsePlace(v: unknown): Place[] {
  if (typeof v !== 'object' || v === null || !('title' in v) || !('coordinates' in v)) return [];
  const { title, coordinates } = v;
  if (typeof title !== 'string' || !Array.isArray(coordinates)) return [];
  const [lng, lat]: unknown[] = coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') return [];
  return [{
    id: 'id' in v && typeof v.id === 'string' ? v.id : `${lng},${lat}`,
    title,
    subtitle: 'subtitle' in v && typeof v.subtitle === 'string' ? v.subtitle : '',
    coordinates: [lng, lat],
  }];
}

export function parsePlaces(raw: unknown): PlaceLists {
  const list = (key: 'saved' | 'recent', max: number): Place[] => {
    const value: unknown = typeof raw === 'object' && raw !== null && key in raw ? Object.entries(raw).find(([k]) => k === key)?.[1] : null;
    return Array.isArray(value) ? value.flatMap(parsePlace).slice(0, max) : [];
  };
  return { saved: list('saved', MAX_SAVED), recent: list('recent', MAX_RECENT) };
}
