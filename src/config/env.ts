import { Platform } from 'react-native';

// Expo inlines EXPO_PUBLIC_ variables only when they are read statically like this.
const sampleZones = process.env.EXPO_PUBLIC_SAMPLE_ZONES;
const proxySearch = process.env.EXPO_PUBLIC_PROXY_SEARCH;
const isWeb = Platform.OS === 'web';

export const env = {
  /**
   * Base URL of the proxy in `server/`. When set, no API keys are needed in the app. The web app
   * is served by the same Worker, so it defaults to that Worker's `/api` path.
   */
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || (isWeb ? '/api' : '')).replace(/\/+$/, ''),
  // A website sends its code to every visitor, so it never carries keys: the proxy adds them.
  orsApiKey: isWeb ? '' : (process.env.EXPO_PUBLIC_ORS_API_KEY ?? ''),
  geoapifyApiKey: isWeb ? '' : (process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY ?? ''),
  /** False when the proxy has no Geoapify key, so search goes to Nominatim instead. */
  proxySearch: proxySearch !== 'false',
  crimeFeedUrl: process.env.EXPO_PUBLIC_CRIME_FEED_URL ?? '',
  /** The seed scores have no source, so release builds leave them out unless asked. */
  sampleZones: sampleZones ? sampleZones === 'true' : __DEV__,
};
