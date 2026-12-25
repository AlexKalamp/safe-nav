import assert from 'node:assert/strict';
import { test } from 'node:test';
import { booleanPointInPolygon } from '@turf/turf';
import { createTranslate } from '../src/i18n';
import { filterActiveZones } from '../src/services/avoidance/engine';
import { describeZones } from '../src/services/avoidance/explain';
import { planTrip } from '../src/services/routing/planTrip';
import type { Route, RouteRequest, RoutingProvider } from '../src/services/routing/types';
import { addArea, areaToZone, MAX_AREAS, parseAreas, removeArea, type MarkedArea } from '../src/state/areasModel';
import type { LngLat } from '../src/types';

const area = (id: string, radiusM = 150, center: LngLat = [22.94, 40.64]): MarkedArea => ({ id, center, radiusM });

test('turns a marked area into a circle that is always avoided', () => {
  const zone = areaToZone(area('a'));
  assert.equal(booleanPointInPolygon([22.94, 40.641], zone), true); // 111 m north
  assert.equal(booleanPointInPolygon([22.94, 40.642], zone), false); // 222 m north
  // Neither the crime setting nor daylight switches it off.
  assert.deepEqual(filterActiveZones([zone], { crimeThreshold: 100, avoidPoorLighting: false }), [zone]);
});

test('adds, removes and caps marked areas', () => {
  assert.deepEqual(removeArea(addArea([area('a')], area('b')), 'a').map((a) => a.id), ['b']);
  const full = Array.from({ length: MAX_AREAS }, (_, i) => area(String(i)));
  const next = addArea(full, area('new'));
  assert.equal(next.length, MAX_AREAS);
  assert.equal(next[0]?.id, 'new');
});

test('restores saved areas and drops damaged ones', () => {
  const saved = [area('a'), area('b', 400)];
  assert.deepEqual(parseAreas(JSON.parse(JSON.stringify(saved))), saved);
  assert.deepEqual(parseAreas([
    { id: 'x', center: [200, 40], radiusM: 150 },
    { id: 'x', center: [22, 'n'], radiusM: 150 },
    { id: 'x', center: [22, 40], radiusM: 90_000 },
    { id: 'x', center: [22, 40], radiusM: 0 },
    { center: [22, 40], radiusM: 150 },
    null,
  ]), []);
  assert.deepEqual(parseAreas(null), []);
});

test('says that the user marked an avoided area', () => {
  const t = createTranslate('en');
  assert.deepEqual(describeZones([areaToZone(area('a'))], t), ['1 area you marked']);
  assert.deepEqual(describeZones([areaToZone(area('a')), areaToZone(area('b'))], t), ['2 areas you marked']);
});

test('routes around a marked area', async () => {
  const line = (coordinates: LngLat[]): Route => ({ geometry: { type: 'LineString', coordinates }, distanceM: 1000, durationS: 600, steps: [] });
  const calls: RouteRequest[] = [];
  const provider: RoutingProvider = {
    getAlternatives: async () => [],
    getRoute: async (request) => {
      calls.push(request);
      return request.avoidPolygons ? line([[22.93, 40.64], [22.94, 40.65], [22.95, 40.64]]) : line([[22.93, 40.64], [22.95, 40.64]]);
    },
  };
  const plan = await planTrip(provider, { origin: [22.93, 40.64], destination: [22.95, 40.64], mode: 'walking', language: 'en', avoidFeatures: [] }, [areaToZone(area('a'))]);
  assert.equal(calls.filter((c) => c.avoidPolygons).length, 1);
  assert.equal(plan.fastest.crossedZones.length, 1);
  assert.equal(plan.safest?.crossedZones.length, 0);
});
