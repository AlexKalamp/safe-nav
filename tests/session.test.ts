import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslate } from '../src/i18n';
import { NavigationSession, REROUTE_COOLDOWN_MS, REROUTE_EXPIRY_MS, type RerouteResult } from '../src/services/navigation/session';
import { pickReroute } from '../src/services/routing/planTrip';
import { parseZones } from '../src/services/avoidance/parseZones';
import type { EvaluatedRoute, TripPlan } from '../src/services/routing/types';
import type { LngLat } from '../src/types';

const makeRoute = (lng: number, name: string): EvaluatedRoute => ({
  kind: 'safest',
  crossedZones: [],
  geometry: { type: 'LineString', coordinates: [[lng, 40.63], [lng, 40.64], [lng + 0.01, 40.64]] },
  distanceM: 1955,
  durationS: 1400,
  steps: [
    { instruction: `Start ${name}`, name: '', type: 11, distanceM: 1112, durationS: 800, startIndex: 0 },
    { instruction: `Turn ${name}`, name: '', type: 1, distanceM: 843, durationS: 600, startIndex: 1 },
    { instruction: `Arrive ${name}`, name: '', type: 10, distanceM: 0, durationS: 0, startIndex: 2 },
  ],
});
const original = makeRoute(22.94, 'A');
const replacement = makeRoute(22.945, 'B');
const ON: LngLat = [22.94, 40.632];
const OFF: LngLat = [22.945, 40.632];
const t = createTranslate('en');
const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup() {
  const said: string[] = [];
  const pending: ((result: RerouteResult) => void)[] = [];
  let clock = 1_000_000;
  const session = new NavigationSession({
    route: original, zones: [], mode: 'walking', units: 'metric', language: 'en', t,
    speak: (text) => said.push(text),
    requestRoute: () => new Promise((resolve) => pending.push(resolve)),
    now: () => clock,
  });
  session.start();
  const go = (coordinates: LngLat, times = 1) => {
    for (let i = 0; i < times; i++) session.handleFix({ coordinates, accuracyM: 5 });
  };
  const answer = async (index: number, result: RerouteResult) => {
    pending[index]?.(result);
    await flush();
  };
  return { session, said, pending, go, answer, wait: (ms: number) => (clock += ms), status: () => session.getSnapshot().reroute.status };
}
const failure: RerouteResult = { ok: false, code: 'network' };
const count = (list: string[], text: string) => list.filter((s) => s === text).length;

test('announces each turn once early and once at the turn', () => {
  const { said, go } = setup();
  go([22.94, 40.6394], 2);
  go([22.94, 40.6399], 2);
  assert.equal(said[0], 'Start A');
  assert.equal(said.filter((s) => s.startsWith('In ') && s.endsWith('Turn A')).length, 1);
  assert.equal(count(said, 'Turn A'), 1);
});

test('reroutes after three off-route fixes and ignores inaccurate ones', async () => {
  const { session, said, pending, go, answer, status } = setup();
  go(OFF, 2);
  session.handleFix({ coordinates: OFF, accuracyM: 200 });
  assert.equal(pending.length, 0);
  go(OFF);
  assert.equal(pending.length, 1);
  assert.equal(status(), 'running');
  await answer(0, { ok: true, route: replacement, notice: null });
  assert.equal(session.getSnapshot().route, replacement);
  assert.equal(status(), 'idle');
  assert.equal(said.at(-1), 'Start B');
});

test('a failed reroute keeps the original route, says so once, and retries after the cooldown', async () => {
  const { session, said, pending, go, answer, wait, status } = setup();
  go(OFF, 3);
  await answer(0, failure);
  assert.deepEqual(session.getSnapshot().reroute, { status: 'failed', code: 'network' });
  assert.equal(session.getSnapshot().route, original);
  go(OFF, 5);
  assert.equal(pending.length, 1);
  wait(REROUTE_COOLDOWN_MS + 1);
  go(OFF);
  assert.equal(pending.length, 2);
  await answer(1, failure);
  assert.equal(status(), 'failed');
  assert.equal(count(said, t('rerouteFailed')), 1);
  assert.equal(count(said, t('rerouting')), 1);
});

test('manual retry skips the cooldown', async () => {
  const { session, pending, go, answer, status } = setup();
  go(OFF, 3);
  await answer(0, failure);
  session.retryReroute();
  assert.equal(pending.length, 2);
  session.retryReroute();
  assert.equal(pending.length, 2);
  await answer(1, { ok: true, route: replacement, notice: null });
  assert.equal(status(), 'idle');
});

test('a hung request expires, and its late answer is ignored', async () => {
  const { session, go, answer, wait, status } = setup();
  go(OFF, 3);
  wait(REROUTE_EXPIRY_MS + 1);
  go(OFF);
  assert.equal(status(), 'failed');
  await answer(0, { ok: true, route: replacement, notice: null });
  assert.equal(session.getSnapshot().route, original);
});

test('returning to the route clears a failure and drops a pending reroute', async () => {
  const failed = setup();
  failed.go(OFF, 3);
  await failed.answer(0, failure);
  failed.go(ON);
  assert.equal(failed.status(), 'idle');

  const running = setup();
  running.go(OFF, 3);
  running.go(ON);
  await running.answer(0, { ok: true, route: replacement, notice: null });
  assert.equal(running.session.getSnapshot().route, original);
});

test('warns when the new route enters a flagged area', async () => {
  const { session, said, go, answer } = setup();
  go(OFF, 3);
  await answer(0, { ok: true, route: replacement, notice: 'zones' });
  assert.equal(session.getSnapshot().notice, 'zones');
  assert.equal(count(said, t('rerouteThroughZones')), 1);
});

test('stays silent after the trip ends', async () => {
  const { session, said, go, answer } = setup();
  go(OFF, 3);
  session.stop();
  const before = said.length;
  await answer(0, { ok: true, route: replacement, notice: null });
  go(OFF, 3);
  assert.equal(said.length, before);
});

test('pickReroute keeps the avoidance choice and ignores unavoidable endpoint zones', () => {
  const [zone] = parseZones({ features: [{ properties: { id: 'z' }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } }] }, 't');
  assert.ok(zone);
  const fastest: EvaluatedRoute = { ...original, kind: 'fastest', crossedZones: [zone] };
  const plan: TripPlan = { safest: replacement, fastest, lit: null, safestError: null, endpointZones: [] };
  const avoid = { avoidZones: true, preferLit: false };
  assert.equal(pickReroute(plan, avoid).route, replacement);
  assert.deepEqual(pickReroute(plan, { avoidZones: false, preferLit: false }), { route: fastest, notice: null });
  assert.equal(pickReroute({ ...plan, safest: null }, avoid).notice, 'zones');
  assert.equal(pickReroute({ ...plan, safest: null, endpointZones: [zone] }, avoid).notice, null);
  assert.equal(pickReroute(plan, { avoidZones: true, preferLit: true }).notice, 'lighting');
});
