import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslate, formatDistance, formatDuration, spokenDistance } from '../src/i18n';
import { getProgress, prepareRoute } from '../src/services/navigation/progress';
import { nextZoneAlert } from '../src/services/navigation/zoneAlerts';
import { parseZones } from '../src/services/avoidance/parseZones';
import type { Route } from '../src/services/routing/types';
import { DEFAULT_SETTINGS, parseSettings } from '../src/state/settingsModel';

// About 1.1 km north, then 0.85 km east, with a turn at the corner.
const route: Route = {
  geometry: { type: 'LineString', coordinates: [[22.94, 40.63], [22.94, 40.64], [22.95, 40.64]] },
  distanceM: 1955,
  durationS: 1400,
  steps: [
    { instruction: 'Head north', type: 11, distanceM: 1112, durationS: 800, startIndex: 0 },
    { instruction: 'Turn right', type: 1, distanceM: 843, durationS: 600, startIndex: 1 },
    { instruction: 'Arrive', type: 10, distanceM: 0, durationS: 0, startIndex: 2 },
  ],
};
const nav = prepareRoute(route);

test('tracks the next turn and remaining distance', () => {
  const p = getProgress(nav, [22.94, 40.635], 0, 'walking');
  assert.equal(p.nextStep?.instruction, 'Turn right');
  assert.ok(Math.abs(p.distanceToNextM - 556) < 5, String(p.distanceToNextM));
  assert.ok(Math.abs(p.remainingM - 1399) < 10, String(p.remainingM));
  assert.ok(p.offRouteM < 1);
  assert.ok(p.remainingS > 600 && p.remainingS < 1000);
  assert.equal(p.arrived, false);
});

test('detects deviation and arrival', () => {
  assert.ok(getProgress(nav, [22.945, 40.635], 500, 'walking').offRouteM > 300);
  const end = getProgress(nav, [22.9499, 40.64], 1900, 'walking');
  assert.equal(end.arrived, true);
  assert.equal(end.nextStep?.type, 10);
});

test('alerts once per zone and re-arms after leaving', () => {
  const [zone] = parseZones({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { id: 'z', crimeScore: 90 }, geometry: { type: 'Polygon', coordinates: [[[22.941, 40.636], [22.943, 40.636], [22.943, 40.638], [22.941, 40.638], [22.941, 40.636]]] } }] }, 't');
  assert.ok(zone);
  const alerted = new Set<string>();
  assert.equal(nextZoneAlert([22.94, 40.637], [zone], 'walking', alerted)?.properties.id, 'z');
  assert.equal(nextZoneAlert([22.94, 40.637], [zone], 'walking', alerted), null);
  assert.equal(nextZoneAlert([22.94, 40.62], [zone], 'walking', alerted), null);
  assert.equal(nextZoneAlert([22.94, 40.637], [zone], 'walking', alerted)?.properties.id, 'z');
});

test('formats units and Greek text', () => {
  assert.equal(formatDistance(240, 'metric', 'en'), '240 m');
  assert.equal(formatDistance(1530, 'metric', 'el'), '1,5 χλμ.');
  assert.equal(formatDistance(100, 'imperial', 'en'), '330 ft');
  assert.equal(formatDistance(3218, 'imperial', 'en'), '2 mi');
  assert.equal(formatDuration(3900, 'en'), '1 h 5 min');
  const t = createTranslate('el');
  assert.equal(spokenDistance(200, 'metric', 'el', t), '200 μέτρα');
  assert.equal(t('voiceIn', { distance: '200 μέτρα', instruction: 'Στρίψτε δεξιά' }), 'Σε 200 μέτρα, Στρίψτε δεξιά');
});

test('repairs stored settings field by field', () => {
  assert.deepEqual(parseSettings(null), DEFAULT_SETTINGS);
  const parsed = parseSettings({ mode: 'driving', crimeThreshold: 400, language: 'de', voice: false, minorityPct: 10 });
  assert.equal(parsed.mode, 'driving');
  assert.equal(parsed.crimeThreshold, DEFAULT_SETTINGS.crimeThreshold);
  assert.equal(parsed.language, 'en');
  assert.equal(parsed.voice, false);
  assert.equal('minorityPct' in parsed, false);
  assert.equal(parseSettings({ avoidPoorLighting: true }).lighting, 'on');
  assert.equal(parseSettings({ avoidPoorLighting: false }).lighting, 'auto');
});
