import { env } from '../../config/env';
import seedData from '../../data/greece_avoidance_zones.geojson';
import { fetchOverpass } from '../overpass';
import { GeoJsonFeedCrimeProvider, SeedCrimeProvider } from './crimeProviders';
import { OverpassLightingProvider } from './lightingProviders';
import type { CrimeDataProvider, LightingDataProvider } from './types';

/** Loaded at start-up. */
export const crimeProviders: CrimeDataProvider[] = [
  ...(env.sampleZones ? [new SeedCrimeProvider(seedData)] : []),
  ...(env.crimeFeedUrl ? [new GeoJsonFeedCrimeProvider(env.crimeFeedUrl)] : []),
];

/** Queried per trip, because the data is street-level. */
export const lightingProviders: LightingDataProvider[] = [new OverpassLightingProvider(fetchOverpass)];

export * from './engine';
export * from './types';
