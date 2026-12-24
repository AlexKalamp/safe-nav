import * as Location from 'expo-location';
import type { Fix } from './session';

// Browsers have no background location: the page stops getting fixes once the screen locks or
// another app is opened. This file replaces locationUpdates.ts in the web build.

export const toFix = ({ coords }: Location.LocationObject): Fix => ({
  coordinates: [coords.longitude, coords.latitude],
  accuracyM: coords.accuracy ?? 0,
});

export interface NavigationUpdates {
  /** Always false on the web: guidance stops once the screen locks or the page is left. */
  background: boolean;
  stop: () => Promise<void>;
}

/** Streams GPS fixes while the page is open and visible. */
export async function startNavigationUpdates(
  onFix: (fix: Fix) => void,
  _notification: { title: string; body: string },
): Promise<NavigationUpdates> {
  const subscription = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 3, timeInterval: 1000 },
    (location) => onFix(toFix(location)),
  );
  return { background: false, stop: async () => subscription.remove() };
}
