import { env } from '../../config/env';
import { GeoapifyGeocoder, NominatimGeocoder, type Geocoder } from './geocoding';
import { OpenRouteServiceProvider } from './OpenRouteServiceProvider';
import type { RoutingProvider } from './types';

export const routingProvider: RoutingProvider = new OpenRouteServiceProvider(env.orsApiKey, env.apiBaseUrl);
export const geocoder: Geocoder = env.geoapifyApiKey || (env.apiBaseUrl && env.proxySearch)
  ? new GeoapifyGeocoder(env.geoapifyApiKey, env.apiBaseUrl)
  : new NominatimGeocoder();

export * from './geocoding';
export * from './compareStreets';
export * from './planTrip';
export * from './types';
