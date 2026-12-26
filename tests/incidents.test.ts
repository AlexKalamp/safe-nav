import assert from 'node:assert/strict';
import { test } from 'node:test';
import data from '../server/src/incidents.json';
import { createTranslate } from '../src/i18n';
import { filterActiveZones } from '../src/services/avoidance/engine';
import { describeZones } from '../src/services/avoidance/explain';
import { groupBySpot, incidentsOnRoute, incidentToZone, isAvoidable, isCovered, isCurrent, parseIncidents, type Incident } from '../src/services/incidents';

const incident = (id: string, lng: number, date = '2026-12-01'): Incident => ({
  id, date, type: 'robbery', place: { en: `Place ${id}`, el: `Σημείο ${id}` }, coordinates: [lng, 40.64], radiusM: 50, report: 'https://example.com/a',
});
const eastward = { type: 'LineString' as const, coordinates: [[22.93, 40.64], [22.96, 40.64]] };

test('the published database is valid', () => {
  const parsed = parseIncidents(data);
  // Parsing drops bad entries, so equal counts mean every entry is complete.
  assert.equal(parsed.incidents.length, data.incidents.length);
  assert.equal(new Set(parsed.incidents.map((i) => i.id)).size, parsed.incidents.length);
  for (const i of parsed.incidents) {
    assert.ok(isCovered(parsed, i.coordinates), `${i.id} is outside every city`);
    assert.ok(i.date <= parsed.updated, `${i.id} is dated after the last update`);
  }
});

test('drops damaged entries and rejects a broken file', () => {
  const good = incident('a', 22.94);
  const parsed = parseIncidents({ updated: '2026-12-25', cities: [], incidents: [good, { ...good, date: 'soon' }, { ...good, type: 'other' }, { ...good, radiusM: 9000 }, { ...good, report: 'javascript:alert(1)' }, null] });
  assert.deepEqual(parsed.incidents, [good]);
  assert.throws(() => parseIncidents({ error: 'x' }));
});

test('forgets incidents after 12 months', () => {
  const now = new Date('2026-12-25T10:00:00Z');
  assert.equal(isCurrent(incident('a', 0, '2025-12-25'), now), true);
  assert.equal(isCurrent(incident('a', 0, '2025-12-24'), now), false);
  assert.equal(isCurrent(incident('a', 0, '2025-12'), now), true);
  assert.equal(isCurrent(incident('a', 0, '2025-11'), now), false);
});

test('finds incidents on a route in the order it passes them', () => {
  const off = { ...incident('off', 22.94), coordinates: [22.94, 40.641] as [number, number] }; // 111 m away
  assert.deepEqual(incidentsOnRoute([incident('late', 22.955), off, incident('early', 22.935)], eastward).map((i) => i.id), ['early', 'late']);
});

test('groups incidents at the same place, newest first', () => {
  const spots = groupBySpot([incident('a', 22.94, '2026-01-01'), incident('b', 22.95, '2026-02-01'), incident('c', 22.94, '2026-03-01')]);
  assert.deepEqual(spots.map((s) => s.map((i) => i.id)), [['c', 'a'], ['b']]);
});

test('a spot at either end of the trip cannot be avoided', () => {
  assert.equal(isAvoidable(incident('a', 22.94), [[22.93, 40.64], [22.96, 40.64]]), true);
  assert.equal(isAvoidable(incident('a', 22.9302), [[22.93, 40.64], [22.96, 40.64]]), false);
});

test('an avoided spot is always active and is named in the reasons', () => {
  const zone = incidentToZone(incident('a', 22.94), 'en');
  assert.deepEqual(filterActiveZones([zone], { crimeThreshold: 100, avoidPoorLighting: false }), [zone]);
  assert.deepEqual(describeZones([zone, { ...zone, properties: { ...zone.properties, id: 'b' } }], createTranslate('en')), ['Place a: robbery reported']);
});
