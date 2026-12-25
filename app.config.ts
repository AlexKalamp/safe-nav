import type { ExpoConfig } from 'expo/config';

// Printed by `npx eas-cli@latest init`, which cannot edit a TypeScript config itself. Not a secret.
const EAS_PROJECT_ID: string = '';

// Set by the GitHub build workflows from the number of commits on main, so each release has its
// own, higher number.
const APP_VERSION = process.env.APP_VERSION || '1.0.0';
const APP_BUILD = Number(process.env.APP_BUILD) || 1;

const config: ExpoConfig = {
  name: 'SafeNav',
  slug: 'safenav',
  version: APP_VERSION,
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.safenav.app',
    buildNumber: String(APP_BUILD),
    // The app only uses HTTPS through the system, which Apple exempts.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleLocalizations: ['en', 'el'],
      // Spoken directions while the phone is locked. expo-location adds 'location'.
      UIBackgroundModes: ['audio'],
    },
  },
  android: {
    package: 'com.safenav.app',
    // Higher with every release, so Android installs a new build over an older one.
    versionCode: APP_BUILD,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
  },
  web: {
    // One page, served by the Worker in server/. See README.md, "Web app".
    output: 'single',
    bundler: 'metro',
    favicon: './assets/favicon.png',
  },
  extra: EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {},
  plugins: [
    // OpenFreeMap styles are loaded at runtime, so no map key is configured here.
    '@maplibre/maplibre-react-native',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'SafeNav uses your location to plan routes and guide you turn by turn.',
        locationAlwaysPermission: false,
        locationAlwaysAndWhenInUsePermission: false,
        motionUsagePermission: false,
        // Navigation continues on a locked phone with "while using" permission only.
        isIosBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
    [
      'expo-audio',
      // Only its audio session is used. Background playback is set for iOS above, because this
      // option would also add an Android media service.
      { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false },
    ],
  ],
};

export default config;
