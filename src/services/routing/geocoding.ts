import { Platform } from 'react-native';
import { EUROPE_BOUNDS } from '../../config/map';
import type { Language, LngLat } from '../../types';
import { fetchJson } from '../http';
import { parseSuggestions, roughly, suggestUrl } from './suggestQuery';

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
  search(text: string, options: SearchOptions): Promise<Place[]>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Suggestions while typing, from openrouteservice. */
export class SuggestGeocoder implements Geocoder {
  /** With a server, the key stays there and `apiKey` is not needed. */
  constructor(
    private readonly apiKey: string,
    private readonly apiBaseUrl = '',
  ) {}

  async search(text: string, { language, near, signal }: SearchOptions): Promise<Place[]> {
    const options = { signal, timeoutMs: 8_000 };
    // A POST, so the text does not end up in a URL on the way to the server.
    const body = this.apiBaseUrl
      ? await fetchJson(`${this.apiBaseUrl}/suggest`, {
          ...options,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, language, near: roughly(near) }),
        })
      : await fetchJson(suggestUrl(text, language, near), { ...options, headers: { Authorization: this.apiKey } });
    return parseSuggestions(body);
  }
}

/** Full search, only when the user asks for it: Nominatim's usage policy forbids autocomplete. */
export class NominatimGeocoder implements Geocoder {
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
