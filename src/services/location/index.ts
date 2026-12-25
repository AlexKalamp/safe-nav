import * as Location from 'expo-location';
import type { Fix } from '../navigation/session';

// Location for the phone apps, through expo-location. index.web.ts replaces this in browsers.

export interface WatchOptions {
  /** 'navigation' asks for the best accuracy the device has. */
  accuracy: 'high' | 'navigation';
  distanceInterval: number;
  timeInterval: number;
}

export type LocationError = 'denied' | 'unavailable';

export const toFix = ({ coords }: Location.LocationObject): Fix => ({
  coordinates: [coords.longitude, coords.latitude],
  accuracyM: coords.accuracy ?? 0,
});

/** Asks for "while using" permission if needed. True when granted. */
export async function requestLocationPermission(): Promise<boolean> {
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

/** True when permission is already granted, without asking. */
export async function hasLocationPermission(): Promise<boolean> {
  return (await Location.getForegroundPermissionsAsync()).granted;
}

/** Streams fixes while the app is open. */
export async function watchLocation(
  options: WatchOptions,
  onFix: (fix: Fix) => void,
  onError?: (error: LocationError) => void,
): Promise<{ remove: () => void }> {
  return Location.watchPositionAsync(
    {
      accuracy: options.accuracy === 'navigation' ? Location.Accuracy.BestForNavigation : Location.Accuracy.High,
      distanceInterval: options.distanceInterval,
      timeInterval: options.timeInterval,
    },
    (location) => onFix(toFix(location)),
    () => onError?.('unavailable'),
  );
}
