import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { filterActiveZones, loadZones, toAvoidMultiPolygon, zonesInBounds } from '../src/services/avoidance/engine';
import { SeedCrimeProvider } from '../src/services/avoidance/crimeProviders';
import { wayToZone } from '../src/services/avoidance/lightingProviders';
import { parseZones } from '../src/services/avoidance/parseZones';
import type { AvoidanceZone, CrimeDataProvider } from '../src/services/avoidance/types';

const seed: unknown = JSON.parse(readFileSync('src/data/greece_avoidance_zones.geojson', 'utf8'));
const zones = parseZones(seed, 'seed');
const ids = (list: AvoidanceZone[]) => list.map((z) => z.properties.id).sort();

test('parses all seed zones and derives risk from crime score only', () => {
  assert.equal(zones.length, 4);
  const byId = Object.fromEntries(zones.map((z) => [z.properties.id, z.properties]));
  assert.equal(byId['skg-dendropotamos']?.riskLevel, 'high');
  assert.equal(byId['her-nea-alikarnassos-east']?.riskLevel, 'medium');
  assert.equal(byId['her-port-night-zone']?.riskLevel, 'low');
  for (const zone of zones) {
    assert.deepEqual(Object.keys(zone.properties).sort(), ['crimeScore', 'id', 'name', 'poorLighting', 'riskLevel', 'sample', 'source', 'updated']);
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
  assert.deepEqual(ids(filterActiveZones(zones, { crimeThreshold: 80, avoidPoorLighting: false })), ['ath-omonia-metaxourgeio', 'skg-dendropotamos']);
  assert.deepEqual(ids(filterActiveZones(zones, { crimeThreshold: 60, avoidPoorLighting: false })).length, 3);
  assert.equal(filterActiveZones(zones, { crimeThreshold: 100, avoidPoorLighting: false }).length, 0);
  assert.equal(filterActiveZones(zones, { crimeThreshold: 100, avoidPoorLighting: true }).length, 4);
});

test('merges zones into one MultiPolygon, dissolving overlaps', () => {
  const heraklion = zonesInBounds(zones, [25.1, 35.3, 25.2, 35.4]);
  assert.deepEqual(ids(heraklion), ['her-nea-alikarnassos-east', 'her-port-night-zone']);
  const merged = toAvoidMultiPolygon(heraklion);
  assert.equal(merged?.type, 'MultiPolygon');
  assert.equal(merged?.coordinates.length, 2);
  const [a] = heraklion;
  assert.ok(a);
  const shifted: AvoidanceZone = { ...a, geometry: { type: 'Polygon', coordinates: [a.geometry.coordinates[0]!.map(([x, y]) => [x! + 0.001, y!])] } };
  assert.equal(toAvoidMultiPolygon([a, shifted])?.coordinates.length, 1);
  assert.equal(toAvoidMultiPolygon([]), null);
});

test('a failing provider does not hide the others', async () => {
  const broken: CrimeDataProvider = { id: 'broken', kind: 'crime', fetchZones: () => Promise.reject(new Error('down')) };
  const result = await loadZones([new SeedCrimeProvider(seed), broken]);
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
