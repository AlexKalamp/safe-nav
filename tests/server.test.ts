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
  const env: Env = { ORS_API_KEY: 'ors-secret', GEOAPIFY_API_KEY: 'geo-secret', RATE_LIMITER: { limit: async () => ({ success: allowed }) } };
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

test('forwards only known search parameters', async () => {
  const { response, requests } = call('/autocomplete?text=Rotonda&lang=el&apiKey=evil&extra=1');
  assert.equal((await response).status, 200);
  const params = new URL(requests[0]!.url).searchParams;
  assert.equal(params.get('apiKey'), 'geo-secret');
  assert.equal(params.get('lang'), 'el');
  assert.equal(params.has('extra'), false);
});

test('rejects bad input and unknown paths without calling upstream', async () => {
  for (const [path, init] of [
    ['/directions/cycling', post({})],
    ['/directions/foot-walking', { method: 'POST', body: 'nope' }],
    ['/autocomplete?text=a', {}],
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
  const { response, requests } = call('/autocomplete?text=Rotonda', {}, undefined, false);
  assert.equal((await response).status, 429);
  assert.equal(requests.length, 0);
});

test('serves the web app, and the API under /api', async () => {
  const served: string[] = [];
  const assets = { fetch: async (request: Request) => (served.push(new URL(request.url).pathname), new Response('<html>')) };
  globalThis.fetch = async () => Response.json({ results: [] });
  const env: Env = { ORS_API_KEY: 'k', GEOAPIFY_API_KEY: 'g', RATE_LIMITER: { limit: async () => ({ success: true }) }, ASSETS: assets };
  const get = (path: string) => worker.fetch(new Request(`https://safenav.test${path}`), env, { waitUntil: () => undefined });

  assert.equal(await (await get('/')).text(), '<html>');
  assert.equal((await get('/api/autocomplete?text=Rotonda')).status, 200);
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
