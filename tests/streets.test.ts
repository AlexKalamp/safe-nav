import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslate } from '../src/i18n';
import type { OverpassElement, OverpassFetch } from '../src/services/overpass/client';
import { MAX_LINE_POINTS, streetsQuery, unlitQuery } from '../src/services/overpass/queries';
import { canCompareStreets, compareStreets } from '../src/services/routing/compareStreets';
import { rateStreets, toQueryLine } from '../src/services/routing/streetQuality';
import type { EvaluatedRoute, Route, RouteRequest, RoutingProvider, TripPlan } from '../src/services/routing/types';
import { mapLink, tripMessage } from '../src/services/safety';
import { isNight } from '../src/services/sun';
import { addRecent, parsePlaces, toggleSaved } from '../src/state/placesModel';
import type { LngLat } from '../src/types';

const THESSALONIKI: LngLat = [22.94, 40.64];

test('knows day from night in Thessaloniki, winter and summer', () => {
  const at = (iso: string) => isNight(new Date(iso), THESSALONIKI);
  assert.equal(at('2026-12-19T12:00:00Z'), false);
  assert.equal(at('2026-12-19T14:58:00Z'), false); // NOAA sunset: 15:03 UTC
  assert.equal(at('2026-12-19T15:08:00Z'), true);
  assert.equal(at('2026-12-20T03:00:00Z'), true);
  assert.equal(at('2026-06-21T17:57:00Z'), false); // NOAA sunset: 18:02 UTC
  assert.equal(at('2026-06-21T18:07:00Z'), true);
});

// Two parallel streets, about 220 m apart.
const line = (lat: number): LngLat[] => [[22.94, lat], [22.95, lat]];
const way = (id: number, lat: number, tags: Record<string, string>): OverpassElement => ({
  type: 'way', id, tags: { highway: 'residential', ...tags }, geometry: line(lat).map(([lon, y]) => ({ lon, lat: y })),
});
const shop = (id: number, lon: number, lat: number): OverpassElement => ({ type: 'node', id, tags: { shop: 'kiosk' }, lon, lat });

test('rates lighting, main roads and nearby places, keeping unknown separate', () => {
  const geometry = { type: 'LineString' as const, coordinates: line(40.64) };
  const dark = rateStreets(geometry, [way(1, 40.64, { lit: 'no' })]);
  assert.equal(dark.unlit, 1);
  const bright = rateStreets(geometry, [way(1, 40.64, { lit: 'yes', highway: 'secondary' }), shop(2, 22.945, 40.6401), shop(3, 22.945, 40.645)]);
  assert.deepEqual([bright.lit, bright.mainRoad, bright.places, bright.unknown], [1, 1, 1, 0]);
  const untagged = rateStreets(geometry, [way(1, 40.64, {})]);
  assert.deepEqual([untagged.lit, untagged.unlit, untagged.unknown], [0, 0, 1]);
  assert.ok(bright.score > untagged.score && untagged.score > dark.score);
});

test('thins long routes to what the street query accepts', () => {
  const coordinates = Array.from({ length: 2000 }, (_, i) => [22.9 + i * 0.00005, 40.64]);
  const thinned = toQueryLine({ type: 'LineString', coordinates });
  assert.equal(thinned.length, MAX_LINE_POINTS);
  assert.ok(Math.abs(thinned.at(-1)![0]! - coordinates.at(-1)![0]!) < 1e-6);
  assert.match(streetsQuery([thinned]), /^\[out:json\]/);
  assert.throws(() => unlitQuery([0, 0, 1, 1]));
});

const route = (lat: number, durationS = 600): Route => ({ geometry: { type: 'LineString', coordinates: line(lat) }, distanceM: 850, durationS, steps: [] });
const request: RouteRequest = { origin: [22.94, 40.64], destination: [22.95, 40.64], mode: 'walking', language: 'en', avoidFeatures: [] };
const fastest: EvaluatedRoute = { ...route(40.64), kind: 'fastest', crossedZones: [] };
const plan: TripPlan = { safest: null, fastest, lit: null, safestError: null, endpointZones: [] };
const provider = (alternatives: Route[] | Error): RoutingProvider => ({
  getRoute: () => Promise.reject(new Error('unused')),
  getAlternatives: () => (alternatives instanceof Error ? Promise.reject(alternatives) : Promise.resolve(alternatives)),
});
const streets: OverpassFetch = async () => [way(1, 40.64, { lit: 'no' }), way(2, 40.642, { lit: 'yes' })];

test('offers a better lit alternative, but not a long detour or a marginal gain', async () => {
  const better = await compareStreets(provider([route(40.642, 700)]), streets, request, plan, []);
  assert.equal(better.lit?.kind, 'lit');
  assert.equal(better.lit?.streets?.lit, 1);
  assert.equal(better.fastest.streets?.unlit, 1);
  assert.equal((await compareStreets(provider([route(40.642, 900)]), streets, request, plan, [])).lit, null);
  assert.equal((await compareStreets(provider([route(40.64)]), streets, request, plan, [])).lit, null);
});

test('still rates the planned routes when alternatives fail', async () => {
  const result = await compareStreets(provider(new Error('down')), streets, request, plan, []);
  assert.equal(result.lit, null);
  assert.equal(result.fastest.streets?.unlit, 1);
});

test('never offers a lit route that crosses more flagged areas', async () => {
  const zone = {
    type: 'Feature' as const,
    geometry: { type: 'Polygon' as const, coordinates: [[[22.944, 40.6415], [22.946, 40.6415], [22.946, 40.6425], [22.944, 40.6425], [22.944, 40.6415]]] },
    properties: { id: 'z', name: '', crimeScore: 90, poorLighting: false, riskLevel: 'high' as const, source: '', updated: null, sample: false },
  };
  assert.equal((await compareStreets(provider([route(40.642, 700)]), streets, request, plan, [zone])).lit, null);
});

test('compares streets only for short walks', () => {
  assert.equal(canCompareStreets(request), true);
  assert.equal(canCompareStreets({ ...request, mode: 'driving' }), false);
  assert.equal(canCompareStreets({ ...request, destination: [23.2, 40.64] }), false);
});

test('writes the share message with ETA and position, or arrival only', () => {
  const trip = { destination: 'Rotonda', mode: 'walking' as const, position: THESSALONIKI, remainingS: 900, arrived: false };
  const text = tripMessage(trip, createTranslate('en'), new Date(2026, 11, 19, 22, 50));
  assert.match(text, /Rotonda.*23:05/);
  assert.match(text, /22:50: https:\/\/www\.openstreetmap\.org\/\?mlat=40\.64000&mlon=22\.94000/);
  assert.ok(text.includes(mapLink(THESSALONIKI)));
  assert.equal(tripMessage({ ...trip, arrived: true }, createTranslate('en')), 'I’ve arrived at Rotonda.');
});

test('saves, removes, deduplicates and repairs places', () => {
  const place = (id: string, lng: number) => ({ id, title: id, subtitle: '', coordinates: [lng, 40] as LngLat });
  let lists = parsePlaces(null);
  lists = toggleSaved(lists, place('a', 1));
  assert.equal(lists.saved.length, 1);
  assert.equal(toggleSaved(lists, place('other-id', 1)).saved.length, 0);
  for (let i = 0; i < 12; i++) lists = addRecent(lists, place(`r${i}`, i));
  lists = addRecent(lists, place('again', 11));
  assert.equal(lists.recent.length, 8);
  assert.equal(lists.recent[0]?.title, 'again');
  assert.deepEqual(parsePlaces(JSON.parse(JSON.stringify(lists))), lists);
  assert.equal(parsePlaces({ saved: [{ title: 1 }, null, place('ok', 2)], recent: 'x' }).saved.length, 1);
});
