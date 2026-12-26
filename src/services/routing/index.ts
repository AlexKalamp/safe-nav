import { env } from '../../config/env';
import { NominatimGeocoder, SuggestGeocoder, type Geocoder } from './geocoding';
import { OpenRouteServiceProvider } from './OpenRouteServiceProvider';
import type { RoutingProvider } from './types';

export const routingProvider: RoutingProvider = new OpenRouteServiceProvider(env.orsApiKey, env.apiBaseUrl);
/** Suggestions while typing. */
export const suggester: Geocoder = new SuggestGeocoder(env.orsApiKey, env.apiBaseUrl);
/** The full search, run when the user asks for it. */
export const geocoder: Geocoder = new NominatimGeocoder();

export * from './geocoding';
export * from './compareStreets';
export * from './planTrip';
export { MIN_SEARCH_LENGTH } from './suggestQuery';
export * from './types';
