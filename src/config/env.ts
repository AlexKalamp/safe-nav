// Expo inlines EXPO_PUBLIC_ variables only when they are read statically like this.
const sampleZones = process.env.EXPO_PUBLIC_SAMPLE_ZONES;

export const env = {
  /** Base URL of the proxy in `server/`. When set, no API keys are needed in the app. */
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, ''),
  orsApiKey: process.env.EXPO_PUBLIC_ORS_API_KEY ?? '',
  geoapifyApiKey: process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY ?? '',
  crimeFeedUrl: process.env.EXPO_PUBLIC_CRIME_FEED_URL ?? '',
  /** The seed scores have no source, so release builds leave them out unless asked. */
  sampleZones: sampleZones ? sampleZones === 'true' : __DEV__,
};
