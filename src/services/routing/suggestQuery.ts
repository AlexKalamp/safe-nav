import { EUROPE_BOUNDS } from '../../config/map';
import type { LngLat } from '../../types';
import type { Place } from './geocoding';

// The request is shared by the app and the server, so the server only ever makes this one kind.

const URL_BASE = 'https://api.heigit.org/pelias/v1/autocomplete';
export const MIN_SEARCH_LENGTH = 3;
const MAX_SEARCH_LENGTH = 200;

/** To about 1 km: enough to put nearby places first without giving the exact position. */
export const roughly = ([lng, lat]: LngLat): LngLat => [Number(lng.toFixed(2)), Number(lat.toFixed(2))];

/** The openrouteservice place search for text that is still being typed. Throws on bad input. */
export function suggestUrl(text: unknown, language: unknown, near: unknown): string {
  if (typeof text !== 'string' || text.length < MIN_SEARCH_LENGTH || text.length > MAX_SEARCH_LENGTH) throw new Error('Invalid text');
  if (language !== 'en' && language !== 'el') throw new Error('Invalid language');
  const [lng, lat]: unknown[] = Array.isArray(near) ? near : [];
  if (typeof lng !== 'number' || typeof lat !== 'number' || !(Math.abs(lng) <= 180 && Math.abs(lat) <= 90)) throw new Error('Invalid position');
  const [focusLng, focusLat] = roughly([lng, lat]);
  const [west, south, east, north] = EUROPE_BOUNDS;
  return `${URL_BASE}?${new URLSearchParams({
    text,
    lang: language,
    size: '6',
    'focus.point.lon': String(focusLng),
    'focus.point.lat': String(focusLat),
    'boundary.rect.min_lon': String(west),
    'boundary.rect.min_lat': String(south),
    'boundary.rect.max_lon': String(east),
    'boundary.rect.max_lat': String(north),
  })}`;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Reads openrouteservice's place search. Many places have no town, so the region stands in. */
export function parseSuggestions(body: unknown): Place[] {
  const features = isRecord(body) && Array.isArray(body.features) ? body.features : [];
  const places = features.filter(isRecord).flatMap((feature, i): Place[] => {
    const { geometry, properties: p } = feature;
    if (!isRecord(geometry) || !Array.isArray(geometry.coordinates) || !isRecord(p)) return [];
    const [lng, lat]: unknown[] = geometry.coordinates;
    const title = str(p.name);
    if (typeof lng !== 'number' || typeof lat !== 'number' || !title) return [];
    const street = p.layer === 'venue' ? [str(p.street), str(p.housenumber)].filter(Boolean).join(' ') : '';
    const area = [street, str(p.neighbourhood), str(p.locality) || str(p.region), str(p.country)];
    const subtitle = [...new Set(area)].filter((part) => part && part !== title).join(', ');
    return [{ id: str(p.gid) || String(i), title, subtitle, coordinates: [lng, lat] }];
  });
  // Towns are listed once as a place and once as a municipality.
  return places.filter((p, i) => places.findIndex((q) => q.title === p.title && q.subtitle === p.subtitle) === i);
}
