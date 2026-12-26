import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import worker, { type Env } from '../server/src/index';

const realFetch = globalThis.fetch;
const store = new Map<string, Response>();
Object.defineProperty(globalThis, 'caches', {
  value: {
    open: async () => ({
      match: async (key: Request) => store.get(key.url)?.clone(),
      put: async (key: Request, value: Response) => void store.set(key.url, value),
    }),
  },
});
afterEach(() => {
  globalThis.fetch = realFetch;
  store.clear();
});

function call(path: string, init: RequestInit = {}, upstream: () => Response = () => Response.json({ elements: [] }), allowed = true) {
  const requests: Request[] = [];
  globalThis.fetch = async (input, options) => {
    requests.push(new Request(input, options));
    return upstream();
  };
  const env: Env = { ORS_API_KEY: 'ors-secret', RATE_LIMITER: { limit: async () => ({ success: allowed }) } };
  const response = worker.fetch(new Request(`https://proxy.test${path}`, init), env, { waitUntil: () => undefined });
  return { response, requests };
}
const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

test('adds the routing key and relays upstream errors', async () => {
  const { response, requests } = call('/directions/foot-walking', post({ coordinates: [] }), () => Response.json({ error: { code: 2009 } }, { status: 404 }));
  const result = await response;
  assert.equal(result.status, 404);
  assert.deepEqual(await result.json(), { error: { code: 2009 } });
  assert.equal(requests[0]?.headers.get('Authorization'), 'ors-secret');
});

const typed = { text: 'Rotonda', language: 'el', near: [22.94493, 40.63518] };

test('asks for suggestions with the key and only a rough position', async () => {
  const { response, requests } = call('/suggest', post({ ...typed, size: 40 }));
  assert.equal((await response).status, 200);
  const { searchParams: params } = new URL(requests[0]!.url);
  assert.equal(requests[0]!.headers.get('Authorization'), 'ors-secret');
  assert.deepEqual([params.get('text'), params.get('lang'), params.get('size')], ['Rotonda', 'el', '6']);
  assert.deepEqual([params.get('focus.point.lon'), params.get('focus.point.lat')], ['22.94', '40.64']);
});

test('rejects bad input and unknown paths without calling upstream', async () => {
  for (const [path, init] of [
    ['/directions/cycling', post({})],
    ['/directions/foot-walking', { method: 'POST', body: 'nope' }],
    ['/suggest', post({ ...typed, text: 'a' })],
    ['/suggest', post({ ...typed, near: ['x', 1] })],
    ['/overpass/unlit', post({ bbox: [0, 0, 50, 50] })],
    ['/overpass/streets', post({ lines: [[['1);out;', 2], [1, 2]]] })],
    ['/overpass/raw', post({ data: 'x' })],
    ['/', {}],
  ] as const) {
    const { response, requests } = call(path, init);
    assert.ok([400, 404].includes((await response).status), path);
    assert.equal(requests.length, 0, path);
  }
});

test('caches street data, but not Overpass time-outs', async () => {
  const body = post({ bbox: [22.941, 40.631, 22.952, 40.642] });
  await call('/overpass/unlit', body, () => Response.json({ elements: [], remark: 'timed out' })).response;
  assert.equal(store.size, 0);
  await call('/overpass/unlit', body).response;
  assert.equal(store.size, 1);
  // A slightly different box in the same grid cells is served from the cache.
  const second = call('/overpass/unlit', post({ bbox: [22.942, 40.632, 22.953, 40.643] }));
  assert.equal((await second.response).status, 200);
  assert.equal(second.requests.length, 0);
});

test('enforces the rate limit', async () => {
  const { response, requests } = call('/suggest', post(typed), undefined, false);
  assert.equal((await response).status, 429);
  assert.equal(requests.length, 0);
});

test('serves the web app, and the API under /api', async () => {
  const served: string[] = [];
  const assets = { fetch: async (request: Request) => (served.push(new URL(request.url).pathname), new Response('<html>')) };
  globalThis.fetch = async () => Response.json({ results: [] });
  const env: Env = { ORS_API_KEY: 'k', RATE_LIMITER: { limit: async () => ({ success: true }) }, ASSETS: assets };
  const get = (path: string) => worker.fetch(new Request(`https://safenav.test${path}`), env, { waitUntil: () => undefined });

  assert.equal(await (await get('/')).text(), '<html>');
  assert.equal((await get('/api/incidents')).status, 200);
  assert.equal((await get('/api/nothing')).status, 404);
  assert.deepEqual(served, ['/']);
});

test('falls back to the next Overpass server when one refuses', async () => {
  let calls = 0;
  const { response, requests } = call('/overpass/unlit', post({ bbox: [22.941, 40.631, 22.952, 40.642] }), () =>
    ++calls === 1 ? new Response('', { status: 521 }) : Response.json({ elements: [] }));
  assert.equal((await response).status, 200);
  assert.equal(requests.length, 2);
  assert.notEqual(new URL(requests[0]!.url).hostname, new URL(requests[1]!.url).hostname);
});

test('serves the incident database', async () => {
  const { response, requests } = call('/api/incidents');
  const result = await response;
  assert.equal(result.status, 200);
  assert.ok(result.headers.get('Cache-Control')?.includes('max-age'));
  const body: unknown = await result.json();
  assert.ok(typeof body === 'object' && body !== null && 'incidents' in body && Array.isArray(body.incidents) && body.incidents.length > 0);
  assert.equal(requests.length, 0);
});

const file = (text: string) => new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
const street = (id: number, lon: number, lat = 40.6352) => JSON.stringify({ type: 'way', id, tags: { highway: 'footway', lit: 'no' }, geometry: [{ lat, lon }, { lat: lat + 0.001, lon }] });

/** Asks for street data from a Worker that has its own files. */
async function ask(path: string, body: unknown, files: (name: string) => Response) {
  const asked: string[] = [];
  let upstream = 0;
  globalThis.fetch = async () => (upstream++, Response.json({ elements: [] }));
  const env: Env = { ORS_API_KEY: 'k', RATE_LIMITER: { limit: async () => ({ success: true }) }, ASSETS: { fetch: async (r) => (asked.push(new URL(r.url).pathname), files(new URL(r.url).pathname)) } };
  const response = await worker.fetch(new Request(`https://safenav.test/api${path}`, post(body)), env, { waitUntil: () => undefined });
  const { elements } = (await response.json()) as { elements: { id: number }[] };
  return { ids: elements.map((e) => e.id), asked, upstream };
}

test('answers from its own street files, without Overpass', async () => {
  // Two cells share street 1; 3 lies outside the box.
  const unlit = await ask('/overpass/unlit', { bbox: [22.93, 40.62, 22.96, 40.645] }, (name) => file(name.includes('458_') ? `${street(1, 22.945)},${street(3, 22.905)}` : `${street(1, 22.945)},${street(2, 22.955)}`));
  assert.deepEqual(unlit.ids.sort(), [1, 2]);
  assert.equal(unlit.upstream, 0);
  const streets = await ask('/overpass/streets', { lines: [[[22.9444, 40.6401], [22.9415, 40.6325]]] }, (name) => file(name.endsWith('_4063.txt') ? street(5, 22.944) : ''));
  assert.equal(streets.ids[0], 5);
  assert.equal(streets.upstream, 0);
  assert.ok(streets.asked.length >= 2 && streets.asked.every((name) => name.startsWith('/street-data/streets/')));
});

test('keeps only the unlit streets nearest the trip', async () => {
  const many = Array.from({ length: 400 }, (_, i) => street(i + 1, 22.945 + i * 0.00003)).join(',');
  const { ids } = await ask('/overpass/unlit', { bbox: [22.93, 40.62, 22.96, 40.645] }, () => file(many));
  assert.equal(ids.length, 150);
  assert.equal(ids[0], 1);
  assert.equal(ids.includes(400), false);
});

test('falls back to Overpass outside its cities or when files are missing', async () => {
  const page = () => new Response('<html>', { headers: { 'Content-Type': 'text/html' } });
  assert.equal((await ask('/overpass/unlit', { bbox: [22.93, 40.62, 22.96, 40.645] }, page)).upstream, 1);
  const paris = await ask('/overpass/unlit', { bbox: [2.33, 48.84, 2.36, 48.86] }, page);
  assert.deepEqual([paris.upstream, paris.asked.length], [1, 0]);
});
