import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterActiveZones, loadZones, toAvoidMultiPolygon, zonesInBounds } from '../src/services/avoidance/engine';
import { avoidedZones, describeZones } from '../src/services/avoidance/explain';
import { wayToZone } from '../src/services/avoidance/lightingProviders';
import { createTranslate } from '../src/i18n';
import { parseZones } from '../src/services/avoidance/parseZones';
import type { AvoidanceZone, CrimeDataProvider } from '../src/services/avoidance/types';
import { TEST_ZONES } from './zoneFixture';

const zones = parseZones(TEST_ZONES, 'test');
const ids = (list: AvoidanceZone[]) => list.map((z) => z.properties.id).sort();

test('parses all zones and derives risk from crime score only', () => {
  assert.equal(zones.length, 4);
  const byId = Object.fromEntries(zones.map((z) => [z.properties.id, z.properties]));
  assert.equal(byId['test-high-a']?.riskLevel, 'high');
  assert.equal(byId['test-medium']?.riskLevel, 'medium');
  assert.equal(byId['test-low']?.riskLevel, 'low');
  for (const zone of zones) {
    assert.deepEqual(Object.keys(zone.properties).sort(), ['crimeScore', 'id', 'name', 'poorLighting', 'riskLevel', 'source', 'updated']);
  }
});

test('drops malformed features and splits MultiPolygons', () => {
  const square = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]];
  const parsed = parseZones({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { id: 'm', crimeScore: 150 }, geometry: { type: 'MultiPolygon', coordinates: [square, square] } },
      { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } },
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 1]]] } },
      null,
    ],
  }, 'test');
  assert.deepEqual(ids(parsed), ['m-0', 'm-1']);
  assert.equal(parsed[0]?.properties.crimeScore, 100);
  assert.throws(() => parseZones({ nope: true }, 'test'));
});

test('filters by crime threshold and lighting toggle', () => {
  assert.deepEqual(ids(filterActiveZones(zones, { crimeThreshold: 80, avoidPoorLighting: false })), ['test-high-a', 'test-high-b']);
  assert.deepEqual(ids(filterActiveZones(zones, { crimeThreshold: 60, avoidPoorLighting: false })).length, 3);
  assert.equal(filterActiveZones(zones, { crimeThreshold: 100, avoidPoorLighting: false }).length, 0);
  assert.equal(filterActiveZones(zones, { crimeThreshold: 100, avoidPoorLighting: true }).length, 4);
});

test('merges zones into one MultiPolygon, dissolving overlaps', () => {
  const nearby = zonesInBounds(zones, [25.1, 35.3, 25.2, 35.4]);
  assert.deepEqual(ids(nearby), ['test-low', 'test-medium']);
  const merged = toAvoidMultiPolygon(nearby);
  assert.equal(merged?.type, 'MultiPolygon');
  assert.equal(merged?.coordinates.length, 2);
  const [a] = nearby;
  assert.ok(a);
  const shifted: AvoidanceZone = { ...a, geometry: { type: 'Polygon', coordinates: [a.geometry.coordinates[0]!.map(([x, y]) => [x! + 0.001, y!])] } };
  assert.equal(toAvoidMultiPolygon([a, shifted])?.coordinates.length, 1);
  assert.equal(toAvoidMultiPolygon([]), null);
});

test('a failing provider does not hide the others', async () => {
  const broken: CrimeDataProvider = { id: 'broken', kind: 'crime', fetchZones: () => Promise.reject(new Error('down')) };
  const working: CrimeDataProvider = { id: 'working', kind: 'crime', fetchZones: async () => zones };
  const result = await loadZones([working, broken]);
  assert.equal(result.zones.length, 4);
  assert.deepEqual(result.failed, ['broken']);
});

test('turns an unlit way into a trimmed polygon and skips stubs', () => {
  const zone = wayToZone({ id: 1, tags: { name: 'Odos' }, geometry: [{ lat: 40.64, lon: 22.94 }, { lat: 40.641, lon: 22.94 }] });
  assert.equal(zone?.geometry.type, 'Polygon');
  assert.equal(zone?.properties.poorLighting, true);
  assert.equal(zone?.properties.crimeScore, null);
  assert.equal(wayToZone({ id: 2, tags: {}, geometry: [{ lat: 40.64, lon: 22.94 }, { lat: 40.6401, lon: 22.94 }] }), null);
});

test('explains flagged areas by reason: crime one by one, unlit streets together', () => {
  const t = createTranslate('en');
  const street = (id: string, name: string): AvoidanceZone => wayToZone({ id: Number(id), tags: name ? { name } : {}, geometry: [{ lat: 40.64, lon: 22.94 }, { lat: 40.641, lon: 22.94 }] })!;
  const crime = (id: string, score: number, source: string): AvoidanceZone => {
    const [zone] = parseZones({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { id, name: id, crimeScore: score, source }, geometry: TEST_ZONES.features[0]!.geometry }] }, 'test');
    return zone!;
  };
  assert.deepEqual(describeZones([], t), []);
  assert.deepEqual(
    describeZones([crime('Port', 62, ''), street('1', 'Odos A'), street('2', 'Odos A'), street('3', ''), crime('Centre', 84, 'City data')], t),
    ['Centre: crime score 84/100, from City data', 'Port: crime score 62/100', '2 streets marked as unlit in OpenStreetMap: Odos A and 1 more'],
  );
  const many = ['A', 'B', 'C', 'D'].map((n, i) => street(String(10 + i), n));
  assert.deepEqual(describeZones([...many, street('20', '')], t), ['5 streets marked as unlit in OpenStreetMap: A, B, C and 2 more']);
});

test('lists what one route avoids compared with another', () => {
  const [a, b] = zones;
  assert.deepEqual(avoidedZones({ crossedZones: [a!] }, { crossedZones: [a!, b!] }), [b]);
});
