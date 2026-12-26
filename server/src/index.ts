import { MAX_UNLIT_WAYS, streetsQuery, unlitQuery } from '../../src/services/overpass/queries';
import { nearestHelp, type HelpPlace } from '../../src/services/help';
import type { BBox4 } from '../../src/types';
import incidents from './incidents.json';
import { cellsForBox, cellsForLines, cityAt, helpFile, isCovered, type StreetKind } from './streetCells';

/**
 * Holds the API keys for the app and caches street data. Coordinates pass through in request
 * bodies and are never logged; cache keys are hashes.
 */
export interface Env {
  ORS_API_KEY: string;
  GEOAPIFY_API_KEY: string;
  RATE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** The web app from `npx expo export --platform web`. Absent when only the API is deployed. */
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

const ORS_URL = 'https://api.heigit.org/openrouteservice/v2/directions';
const GEOAPIFY_URL = 'https://api.geoapify.com/v1/geocode/autocomplete';
// The main Overpass server refuses connections from Cloudflare (errors 521/522), so public mirrors
// of the same database are tried in turn, most reliable first (December 2026 tests). Each gets a
// few seconds before the next one is asked.
const OVERPASS_URLS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];
const OVERPASS_ATTEMPT_MS = 12_000;
const PROFILES = new Set(['foot-walking', 'driving-car']);
const SEARCH_PARAMS = ['text', 'lang', 'limit', 'format', 'filter', 'bias'];
const MAX_BODY_BYTES = 300_000;
const STREET_DATA_TTL_S = 86_400;
const INCIDENTS_TTL_S = 3_600;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Passes on status and body, which the app uses to explain errors, but no upstream headers. */
const relay = async (upstream: Response) =>
  new Response(await upstream.text(), {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('Content-Type') ?? 'application/json' },
  });

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  try {
    const body: unknown = JSON.parse(text);
    return typeof body === 'object' && body !== null && !Array.isArray(body) ? { ...body } : null;
  } catch {
    return null;
  }
}

async function directions(request: Request, profile: string, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (!PROFILES.has(profile) || !body) return json(400, { error: 'Invalid request' });
  return relay(
    await fetch(`${ORS_URL}/${profile}/geojson`, {
      method: 'POST',
      headers: { Authorization: env.ORS_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  );
}

async function autocomplete(url: URL, env: Env): Promise<Response> {
  const text = url.searchParams.get('text') ?? '';
  if (text.length < 3 || text.length > 200) return json(400, { error: 'Invalid request' });
  const params = new URLSearchParams({ apiKey: env.GEOAPIFY_API_KEY });
  for (const name of SEARCH_PARAMS) {
    const value = url.searchParams.get(name);
    if (value) params.set(name, value);
  }
  return relay(await fetch(`${GEOAPIFY_URL}?${params}`));
}

/** Cloudflare's free plan allows 50 requests per call; a longer trip goes to Overpass. */
const MAX_CELLS = 45;

interface Way {
  id: number;
  geometry: { lat: number; lon: number }[];
}

/** The unlit streets nearest the middle of the trip: each becomes an area for routing to avoid. */
function nearestUnlit(text: string, [w, s, e, n]: BBox4): string {
  const ways = [...new Map((JSON.parse(`[${text}]`) as Way[]).map((way) => [way.id, way])).values()];
  const from = ({ geometry }: Way) => Math.min(...geometry.map((p) => Math.hypot(p.lon - (w + e) / 2, p.lat - (s + n) / 2)));
  const near = ways.filter(({ geometry }) => geometry.some((p) => p.lon >= w && p.lon <= e && p.lat >= s && p.lat <= n));
  return JSON.stringify(near.map((way) => ({ way, d: from(way) })).sort((a, b) => a.d - b.d).slice(0, MAX_UNLIT_WAYS).map(({ way }) => way)).slice(1, -1);
}

/** One of the files published with the site, or null when it is missing. */
async function ownFile(assets: NonNullable<Env['ASSETS']>, name: string): Promise<string | null> {
  const file = await assets.fetch(new Request(`https://assets.invalid/street-data/${name}`));
  // A missing file comes back as the web app's page.
  return file.ok && file.headers.get('Content-Type')?.startsWith('text/plain') ? file.text() : null;
}

/** The nearest places to get help. A POST, so the position does not end up in a URL. */
async function help(request: Request, env: Env): Promise<Response> {
  const near = (await readBody(request))?.near;
  if (!Array.isArray(near)) return json(400, { error: 'Invalid request' });
  const [lng, lat]: unknown[] = near;
  if (typeof lng !== 'number' || typeof lat !== 'number') return json(400, { error: 'Invalid request' });
  const city = cityAt(lng, lat);
  if (!city) return json(200, { covered: false, places: [] });
  const text = env.ASSETS && (await ownFile(env.ASSETS, helpFile(city)));
  if (!text) return json(502, { error: 'Places unavailable' });
  return json(200, { covered: true, places: nearestHelp(JSON.parse(`[${text}]`) as HelpPlace[], [lng, lat]) });
}

/** Street data from the files published with the site, or null when they do not cover the trip. */
async function ownStreetData(kind: StreetKind, body: Record<string, unknown>, env: Env): Promise<Response | null> {
  const { ASSETS } = env;
  if (!ASSETS) return null;
  // The query builders have already checked these.
  const bbox = body.bbox as BBox4;
  const cells = kind === 'streets' ? cellsForLines(kind, body.lines as number[][][]) : isCovered(bbox) ? cellsForBox(kind, bbox) : null;
  if (!cells || cells.length > MAX_CELLS) return null;
  const texts = await Promise.all(cells.map((name) => ownFile(ASSETS, name)));
  if (texts.includes(null)) return null;
  const text = texts.filter(Boolean).join(',');
  return new Response(`{"elements":[${kind === 'unlit' ? nearestUnlit(text, bbox) : text}]}`, {
    headers: { 'Content-Type': 'application/json', 'X-Street-Data': 'own' },
  });
}

async function streetData(request: Request, kind: StreetKind, env: Env, context: Context): Promise<Response> {
  const body = await readBody(request);
  let query: string;
  try {
    query = kind === 'unlit' ? unlitQuery(body?.bbox) : streetsQuery(body?.lines);
  } catch {
    return json(400, { error: 'Invalid request' });
  }
  const own = body && (await ownStreetData(kind, body, env).catch(() => null));
  if (own) return own;

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(query));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  const cacheKey = new Request(`https://street-data.safenav.invalid/${hash}`);
  const cache = await caches.open('street-data');
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  // The app stops waiting before a slow Overpass answer arrives. Finishing anyway fills the cache
  // for the next attempt.
  const work = fetchStreetData(query, cache, cacheKey);
  context.waitUntil(work.catch(() => undefined));
  return work;
}

/** One Overpass server's answer, or why it gave none. Says nothing about the request itself. */
async function askOverpass(url: string, query: string): Promise<{ data: object } | { reason: string }> {
  let upstream: Response;
  try {
    upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'SafeNav/1.0' },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(OVERPASS_ATTEMPT_MS),
    });
  } catch (error) {
    return { reason: error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'network' };
  }
  if (!upstream.ok) return { reason: `http-${upstream.status}` };
  const data: unknown = await upstream.json().catch(() => null);
  if (typeof data !== 'object' || data === null) return { reason: 'not-json' };
  // Overpass reports time-outs as a 200 with a remark. Caching that would hide streets for a day.
  if ('remark' in data) return { reason: 'remark' };
  return { data };
}

async function fetchStreetData(query: string, cache: Cache, cacheKey: Request): Promise<Response> {
  const reasons: string[] = [];
  for (const url of OVERPASS_URLS) {
    const result = await askOverpass(url, query);
    if ('reason' in result) {
      reasons.push(`${new URL(url).hostname}: ${result.reason}`);
      continue;
    }
    const response = json(200, result.data);
    response.headers.set('Cache-Control', `public, max-age=${STREET_DATA_TTL_S}`);
    response.headers.set('X-Overpass-Server', new URL(url).hostname);
    await cache.put(cacheKey, response.clone());
    return response;
  }
  return json(502, { error: 'Street data unavailable', reasons });
}

export default {
  async fetch(request: Request, env: Env, context: Context): Promise<Response> {
    const url = new URL(request.url);
    // The web app calls /api/...; phone builds may use the same paths without the prefix.
    const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
    if (env.ASSETS && !isApi) return env.ASSETS.fetch(request);

    const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
    const { success } = await env.RATE_LIMITER.limit({ key });
    if (!success) return json(429, { error: 'Too many requests' });

    const path = isApi ? url.pathname.slice('/api'.length) : url.pathname;
    const [, area, name, ...rest] = path.split('/');
    try {
      if (rest.length === 0) {
        if (request.method === 'POST' && area === 'directions' && name) return await directions(request, name, env);
        if (request.method === 'GET' && area === 'autocomplete' && !name) return await autocomplete(url, env);
        if (request.method === 'GET' && area === 'incidents' && !name) {
          const response = json(200, incidents);
          response.headers.set('Cache-Control', `public, max-age=${INCIDENTS_TTL_S}`);
          return response;
        }
        if (request.method === 'POST' && area === 'help' && !name) return await help(request, env);
        if (request.method === 'POST' && area === 'overpass' && (name === 'unlit' || name === 'streets')) {
          return await streetData(request, name, env, context);
        }
      }
      return json(404, { error: 'Not found' });
    } catch (error) {
      console.error('Upstream request failed', error instanceof Error ? error.name : 'unknown');
      return json(502, { error: 'Upstream unavailable' });
    }
  },
};
