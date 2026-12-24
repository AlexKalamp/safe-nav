import type { FeatureCollection } from 'geojson';

/** Made-up areas for tests only. The shapes are plain squares and the scores are invented. */
const square = (west: number, south: number, size: number) => ({
  type: 'Polygon' as const,
  coordinates: [[[west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south]]],
});

export const TEST_ZONES: FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { id: 'test-high-a', crimeScore: 92, poorLighting: true }, geometry: square(22.89, 40.65, 0.01) },
    // Crossed by the west-to-east test route at latitude 37.983 and contains [23.72, 37.983]; clear of
    // the detour at 37.975.
    { type: 'Feature', properties: { id: 'test-high-b', crimeScore: 84, poorLighting: true }, geometry: square(23.71, 37.979, 0.016) },
    { type: 'Feature', properties: { id: 'test-medium', crimeScore: 62, poorLighting: true }, geometry: square(25.12, 35.32, 0.01) },
    { type: 'Feature', properties: { id: 'test-low', crimeScore: 35, poorLighting: true }, geometry: square(25.15, 35.35, 0.01) },
  ],
};
