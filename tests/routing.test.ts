import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseZones } from '../src/services/avoidance/parseZones';
import { HttpError } from '../src/services/http';
import { buildOrsBody, classifyOrsError, parseOrsRoutes } from '../src/services/routing/OpenRouteServiceProvider';
import { planTrip } from '../src/services/routing/planTrip';
import { RoutingError, type Route, type RouteRequest, type RoutingProvider } from '../src/services/routing/types';
import type { LngLat } from '../src/types';
import { TEST_ZONES } from './zoneFixture';

const zones = parseZones(TEST_ZONES, 'test');
const omonia = zones.filter((z) => z.properties.id === 'test-high-b');

const route = (coordinates: LngLat[]): Route => ({
  geometry: { type: 'LineString', coordinates },
  distanceM: 1000,
  durationS: 600,
  steps: [],
});
// West to east: straight through a test area, or around its south edge.
const through = route([[23.70, 37.983], [23.74, 37.983]]);
const around = route([[23.70, 37.983], [23.70, 37.975], [23.74, 37.975], [23.74, 37.983]]);
const base = { origin: [23.70, 37.983] as LngLat, destination: [23.74, 37.983] as LngLat, mode: 'walking' as const, language: 'en' as const, avoidFeatures: [] };

function fakeProvider(safest: Route | Error, fastest: Route = through) {
  const calls: RouteRequest[] = [];
  const provider: RoutingProvider = {
    getAlternatives: async () => [],
    getRoute: async (request) => {
      calls.push(request);
      if (!request.avoidPolygons) return fastest;
      if (safest instanceof Error) throw safest;
      return safest;
    },
  };
  return { provider, calls };
}

test('requests both routes and reports which zones each crosses', async () => {
  const { provider, calls } = fakeProvider(around);
  const plan = await planTrip(provider, base, omonia);
  assert.equal(calls.length, 2);
  assert.equal(calls.filter((c) => c.avoidPolygons?.type === 'MultiPolygon').length, 1);
  assert.equal(plan.fastest.crossedZones.length, 1);
  assert.equal(plan.safest?.crossedZones.length, 0);
  assert.equal(plan.safestError, null);
});

test('returns only the fastest route when it crosses no zones', async () => {
  const { provider } = fakeProvider(around, around);
  const plan = await planTrip(provider, base, omonia);
  assert.equal(plan.safest, null);
  assert.equal(plan.safestError, null);
});

test('reports why avoidance failed instead of hiding it', async () => {
  const { provider } = fakeProvider(new RoutingError('too-long'));
  const plan = await planTrip(provider, base, omonia);
  assert.equal(plan.safest, null);
  assert.equal(plan.safestError, 'too-long');
});

test('skips the avoidance request when no zone is near the trip', async () => {
  const { provider, calls } = fakeProvider(around);
  await planTrip(provider, { ...base, origin: [22.0, 39.0], destination: [22.01, 39.0] }, omonia);
  assert.equal(calls.length, 1);
});

test('does not avoid a zone that contains the destination', async () => {
  const { provider, calls } = fakeProvider(around);
  const plan = await planTrip(provider, { ...base, destination: [23.72, 37.983] }, omonia);
  assert.equal(calls.length, 1);
  assert.equal(plan.endpointZones.length, 1);
  assert.equal(plan.safest, null);
});

test('builds ORS bodies with Greek as "gr" and drops driving-only options when walking', () => {
  const body = buildOrsBody({ ...base, language: 'el', avoidFeatures: ['tollways', 'highways', 'ferries'] });
  assert.equal(body.language, 'gr');
  assert.deepEqual(body.options, { avoid_features: ['ferries'] });
  assert.equal(buildOrsBody(base).options, undefined);
  const driving = buildOrsBody({ ...base, mode: 'driving', avoidFeatures: ['tollways'] });
  assert.deepEqual(driving.options, { avoid_features: ['tollways'] });
});

test('parses ORS GeoJSON and classifies errors', () => {
  const [parsed] = parseOrsRoutes({
    features: [{
      geometry: { type: 'LineString', coordinates: [[0, 0], [0, 0.01]] },
      properties: { summary: { distance: 1111, duration: 800 }, segments: [{ steps: [{ distance: 1111, duration: 800, type: 11, instruction: 'Head north', name: 'Egnatia', way_points: [0, 1] }, { distance: 0, duration: 0, type: 10, instruction: 'Arrive', name: '-', way_points: [1, 1] }] }] },
    }],
  });
  assert.equal(parsed?.distanceM, 1111);
  assert.equal(parsed?.steps[0]?.instruction, 'Head north');
  // ORS names streets it doesn't know "-".
  assert.deepEqual(parsed?.steps.map((s) => s.name), ['Egnatia', '']);
  assert.throws(() => parseOrsRoutes({}), RoutingError);
  assert.equal(classifyOrsError(new HttpError(400, { error: { code: 2004 } })), 'too-long');
  assert.equal(classifyOrsError(new HttpError(404, { error: { code: 2009 } })), 'no-route');
  assert.equal(classifyOrsError(new HttpError(429, null)), 'quota');
  assert.equal(classifyOrsError(new HttpError(403, null)), 'auth');
  assert.equal(classifyOrsError(new TypeError('Network request failed')), 'network');
});
