import { env } from '../../config/env';
import { fetchOverpass } from '../overpass';
import { GeoJsonFeedCrimeProvider } from './crimeProviders';
import { OverpassLightingProvider } from './lightingProviders';
import type { CrimeDataProvider, LightingDataProvider } from './types';

/** Loaded at start-up. */
export const crimeProviders: CrimeDataProvider[] = [
  ...(env.crimeFeedUrl ? [new GeoJsonFeedCrimeProvider(env.crimeFeedUrl)] : []),
];

/** Queried per trip, because the data is street-level. */
export const lightingProviders: LightingDataProvider[] = [new OverpassLightingProvider(fetchOverpass)];

export * from './engine';
export * from './types';
