import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSuggestions, suggestUrl } from '../src/services/routing/suggestQuery';

const feature = (properties: object, coordinates: unknown[] = [22.9484, 40.6264]) => ({ geometry: { type: 'Point', coordinates }, properties });

test('describes a suggestion by street, area and town, or region without one', () => {
  const places = parseSuggestions({ features: [
    feature({ gid: 'a', layer: 'venue', name: 'White Tower of Thessaloniki', region: 'Central Macedonia', country: 'Greece' }),
    feature({ gid: 'b', layer: 'address', name: 'Ερμού 20', street: 'Ερμού', housenumber: '20', neighbourhood: 'Syntagma', locality: 'Athens', region: 'Attica', country: 'Greece' }),
    feature({ gid: 'c', layer: 'venue', name: 'Cafe', street: 'Σολωμού', housenumber: '12', locality: 'Athens', country: 'Greece' }),
  ] });
  assert.deepEqual(places.map((p) => p.subtitle), ['Central Macedonia, Greece', 'Syntagma, Athens, Greece', 'Σολωμού 12, Athens, Greece']);
  assert.deepEqual(places[0]?.coordinates, [22.9484, 40.6264]);
});

test('lists a town once and drops damaged suggestions', () => {
  const town = { layer: 'locality', name: 'Volos', region: 'Thessaly', country: 'Greece' };
  assert.equal(parseSuggestions({ features: [feature(town), feature(town), feature({}), feature(town, ['x']), null] }).length, 1);
  assert.deepEqual(parseSuggestions({ error: 'x' }), []);
});

test('keeps special characters in the text apart from the other settings', () => {
  const params = new URL(suggestUrl('a&size=40#x', 'en', [22.9, 40.6])).searchParams;
  assert.deepEqual([params.get('text'), params.get('size')], ['a&size=40#x', '6']);
  assert.throws(() => suggestUrl('Volos', 'fr', [22.9, 40.6]));
});
