import type { Fix } from '../navigation/session';
import type { LocationError, WatchOptions } from './index';

// Location in browsers, straight from navigator.geolocation. expo-location's web version loses
// updates in Safari, which numbers watches differently, and treats a first fix that is merely
// slow as a refusal.

export type { LocationError, WatchOptions } from './index';

const toFix = ({ coords }: GeolocationPosition): Fix => ({
  coordinates: [coords.longitude, coords.latitude],
  accuracyM: coords.accuracy,
});

const available = () => typeof navigator !== 'undefined' && 'geolocation' in navigator;

async function queryPermission(): Promise<PermissionState | null> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {
    // Older Safari has no Permissions API for location.
    return null;
  }
}

/**
 * Shows the browser's location prompt if needed. Only an explicit refusal counts as denied: a
 * first fix that times out or is unavailable indoors still means the user said yes.
 */
export async function requestLocationPermission(): Promise<boolean> {
  if (!available()) return false;
  const state = await queryPermission();
  if (state === 'granted') return true;
  if (state === 'denied') return false;
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      () => resolve(true),
      (error) => resolve(error.code !== error.PERMISSION_DENIED),
      { enableHighAccuracy: false, maximumAge: 600_000, timeout: 30_000 },
    );
  });
}

export async function hasLocationPermission(): Promise<boolean> {
  return available() && (await queryPermission()) === 'granted';
}

/** Streams fixes while the page is open and visible. */
export async function watchLocation(
  options: WatchOptions,
  onFix: (fix: Fix) => void,
  onError?: (error: LocationError) => void,
): Promise<{ remove: () => void }> {
  if (!available()) {
    onError?.('unavailable');
    return { remove: () => undefined };
  }
  let last = 0;
  const id = navigator.geolocation.watchPosition(
    (position) => {
      // Browsers have no interval setting, so extra fixes are dropped here.
      if (options.accuracy !== 'navigation' && position.timestamp - last < options.timeInterval) return;
      last = position.timestamp;
      onFix(toFix(position));
    },
    (error) => onError?.(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable'),
    { enableHighAccuracy: true, maximumAge: 5_000 },
  );
  return { remove: () => navigator.geolocation.clearWatch(id) };
}
