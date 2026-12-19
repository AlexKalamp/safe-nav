import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { toFix } from '../services/navigation/locationUpdates';
import type { Fix } from '../services/navigation/session';

export type LocationStatus = 'pending' | 'granted' | 'denied';

/** Position while browsing the map. Navigation runs its own updates and reports them via `setFix`. */
export function useLocation(navigating: boolean) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [status, setStatus] = useState<LocationStatus>('pending');

  const request = useCallback(async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    setStatus(granted ? 'granted' : 'denied');
  }, []);

  useEffect(() => {
    request().catch(() => setStatus('denied'));
  }, [request]);

  // Permission may have been granted in system settings while the app was in the background.
  useEffect(() => {
    if (status !== 'denied') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      Location.getForegroundPermissionsAsync()
        .then(({ granted }) => granted && setStatus('granted'))
        .catch(() => undefined);
    });
    return () => subscription.remove();
  }, [status]);

  useEffect(() => {
    if (status !== 'granted' || navigating) return;
    let cancelled = false;
    let subscription: Location.LocationSubscription | null = null;
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, distanceInterval: 15, timeInterval: 5000 },
      (location) => setFix(toFix(location)),
    )
      .then((s) => {
        if (cancelled) s.remove();
        else subscription = s;
      })
      .catch((error: unknown) => console.warn('Location updates unavailable', error));
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [status, navigating]);

  return { fix, setFix, status };
}
