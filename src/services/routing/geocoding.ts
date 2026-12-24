import { Platform } from 'react-native';
import { EUROPE_BOUNDS } from '../../config/map';
import type { Language, LngLat } from '../../types';
import { fetchJson } from '../http';

export interface Place {
  id: string;
  title: string;
  subtitle: string;
  coordinates: LngLat;
}

export interface SearchOptions {
  language: Language;
  near: LngLat;
  signal?: AbortSignal;
}

export interface Geocoder {
  /** False means search only on submit. */
  readonly supportsAutocomplete: boolean;
  search(text: string, options: SearchOptions): Promise<Place[]>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export class GeoapifyGeocoder implements Geocoder {
  readonly supportsAutocomplete = true;
  /** With a proxy, the key stays on the server and `apiKey` is not needed. */
  constructor(
    private readonly apiKey: string,
    private readonly apiBaseUrl = '',
  ) {}

  async search(text: string, { language, near, signal }: SearchOptions): Promise<Place[]> {
    const params = new URLSearchParams({
      text,
      lang: language,
      limit: '6',
      format: 'json',
      filter: `rect:${EUROPE_BOUNDS.join(',')}`,
      bias: `proximity:${near.join(',')}`,
    });
    if (!this.apiBaseUrl) params.set('apiKey', this.apiKey);
    const base = this.apiBaseUrl || 'https://api.geoapify.com/v1/geocode';
    const body = await fetchJson(`${base}/autocomplete?${params}`, { signal });
    const results = isRecord(body) && Array.isArray(body.results) ? body.results : [];
    return results.filter(isRecord).flatMap((r, i): Place[] => {
      if (typeof r.lon !== 'number' || typeof r.lat !== 'number') return [];
      return [{
        id: str(r.place_id) || String(i),
        title: str(r.address_line1) || str(r.formatted),
        subtitle: str(r.address_line2),
        coordinates: [r.lon, r.lat],
      }];
    });
  }
}

/** The public Nominatim usage policy forbids autocomplete, hence search on submit. */
export class NominatimGeocoder implements Geocoder {
  readonly supportsAutocomplete = false;

  async search(text: string, { language, signal }: SearchOptions): Promise<Place[]> {
    const params = new URLSearchParams({
      q: text,
      format: 'jsonv2',
      limit: '6',
      'accept-language': language,
      viewbox: EUROPE_BOUNDS.join(','),
      bounded: '1',
    });
    const body = await fetchJson(`https://nominatim.openstreetmap.org/search?${params}`, {
      // Browsers send their own User-Agent and the page address, which the policy accepts.
      ...(Platform.OS !== 'web' && { headers: { 'User-Agent': 'SafeNav/1.0' } }),
      signal,
    });
    const results = Array.isArray(body) ? body : [];
    return results.filter(isRecord).flatMap((r): Place[] => {
      const lng = Number(r.lon);
      const lat = Number(r.lat);
      if (!Number.isFinite(lng) || !Number.isFinite(lat)) return [];
      const [first = '', ...rest] = str(r.display_name).split(', ');
      return [{
        id: String(r.place_id),
        title: str(r.name) || first,
        subtitle: rest.join(', '),
        coordinates: [lng, lat],
      }];
    });
  }
}
