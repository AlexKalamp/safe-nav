import { Platform } from 'react-native';

// Expo inlines EXPO_PUBLIC_ variables only when they are read statically like this.
const isWeb = Platform.OS === 'web';

export const env = {
  /**
   * Base URL of the proxy in `server/`. When set, no API keys are needed in the app. The web app
   * is served by the same Worker, so it defaults to that Worker's `/api` path.
   */
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || (isWeb ? '/api' : '')).replace(/\/+$/, ''),
  // A website sends its code to every visitor, so it never carries keys: the proxy adds them.
  orsApiKey: isWeb ? '' : (process.env.EXPO_PUBLIC_ORS_API_KEY ?? ''),
  crimeFeedUrl: process.env.EXPO_PUBLIC_CRIME_FEED_URL ?? '',
};
