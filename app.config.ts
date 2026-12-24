import type { ExpoConfig } from 'expo/config';

// Printed by `npx eas-cli@latest init`, which cannot edit a TypeScript config itself. Not a secret.
const EAS_PROJECT_ID: string = '';

const config: ExpoConfig = {
  name: 'SafeNav',
  slug: 'safenav',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.safenav.app',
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
