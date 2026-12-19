import { fetchJson } from '../http';
import { streetsQuery, unlitQuery, type OverpassRequest } from './queries';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export interface OverpassElement {
  type: string;
  id: number;
  tags: Record<string, string>;
  /** Present on ways. */
  geometry?: { lat: number; lon: number }[];
  /** Present on nodes. */
  lat?: number;
  lon?: number;
}

export type OverpassFetch = (
  request: OverpassRequest,
  options: { signal?: AbortSignal; timeoutMs: number },
) => Promise<OverpassElement[]>;

const isElement = (v: unknown): v is Omit<OverpassElement, 'tags'> & { tags?: Record<string, string> } =>
  typeof v === 'object' && v !== null && 'id' in v && 'type' in v;

export const createOverpassFetch =
  (apiBaseUrl: string): OverpassFetch =>
  async (request, { signal, timeoutMs }) => {
    // Built either way, so oversized requests fail before any network call.
    const query =
      request.kind === 'unlit' ? unlitQuery(request.payload.bbox) : streetsQuery(request.payload.lines);
    const body = apiBaseUrl
      ? await fetchJson(`${apiBaseUrl}/overpass/${request.kind}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(request.payload),
          signal,
          timeoutMs,
        })
      : await fetchJson(OVERPASS_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'SafeNav/1.0' },
          body: `data=${encodeURIComponent(query)}`,
          signal,
          timeoutMs,
        });
    if (typeof body !== 'object' || body === null || !('elements' in body) || !Array.isArray(body.elements)) {
      throw new Error('Unexpected Overpass response');
    }
    return body.elements.filter(isElement).map((e) => ({ ...e, tags: e.tags ?? {} }));
  };
