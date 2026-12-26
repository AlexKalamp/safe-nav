import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker, { type Env } from '../server/src/index';
import { nearestHelp, parseHelp, type HelpKind, type HelpPlace } from '../src/services/help';

const place = (kind: HelpKind, name: string, lng: number): HelpPlace => ({ kind, name: { en: name, el: name }, coordinates: [lng, 40.63], hours: '' });
const places = [place('pharmacy', 'far', 22.96), place('pharmacy', 'near', 22.941), place('pharmacy', 'middle', 22.95), place('police', 'P2', 22.98), place('police', 'P1', 22.97), place('station', 'S', 22.93)];

test('finds the nearest help of each kind', () => {
  const near = nearestHelp(places, [22.94, 40.63]);
  assert.deepEqual(near.map((p) => p.name.en), ['P1', 'P2', 'near', 'middle', 'S']);
  assert.ok(Math.abs(near[2]!.distanceM - 84) < 2, String(near[2]!.distanceM));
});

test('counts a place mapped twice once', () => {
  const twice = [place('police', 'building', 22.95), place('police', 'point', 22.9502), place('police', 'other', 22.97)];
  assert.deepEqual(nearestHelp(twice, [22.94, 40.63]).map((p) => p.name.en), ['building', 'other']);
});

const ask = async (near: unknown, file: Response) => {
  const asked: string[] = [];
  const env: Env = { ORS_API_KEY: '', GEOAPIFY_API_KEY: '', RATE_LIMITER: { limit: async () => ({ success: true }) }, ASSETS: { fetch: async (r) => (asked.push(new URL(r.url).pathname), file) } };
  const response = await worker.fetch(new Request('https://safenav.test/api/help', { method: 'POST', body: JSON.stringify({ near }) }), env, { waitUntil: () => undefined });
  return { status: response.status, body: (await response.json()) as unknown, asked };
};

test('serves nearby help for its cities and says when a place is not covered', async () => {
  const found = await ask([22.94, 40.63], new Response(places.map((p) => JSON.stringify(p)).join(','), { headers: { 'Content-Type': 'text/plain' } }));
  assert.deepEqual(found.asked, ['/street-data/help/thessaloniki.txt']);
  assert.equal(parseHelp(found.body)[0]?.name.en, 'P1');
  assert.deepEqual((await ask([2.35, 48.85], new Response(''))).body, { covered: false, places: [] });
  assert.equal((await ask([22.94, 40.63], new Response('<html>', { headers: { 'Content-Type': 'text/html' } }))).status, 502);
  assert.equal((await ask(['a', 1], new Response(''))).status, 400);
});

test('drops damaged help entries', () => {
  assert.deepEqual(parseHelp({ places: [{ kind: 'bar', name: {}, coordinates: [1, 2], distanceM: 1 }, { kind: 'police', name: {}, coordinates: ['x'], distanceM: 1 }, null] }), []);
  assert.throws(() => parseHelp({}));
});
