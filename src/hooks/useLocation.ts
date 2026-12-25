import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { hasLocationPermission, requestLocationPermission, watchLocation } from '../services/location';
import type { Fix } from '../services/navigation/session';

export type LocationStatus = 'pending' | 'granted' | 'denied';

/** Position while browsing the map. Navigation runs its own updates and reports them via `setFix`. */
export function useLocation(navigating: boolean) {
  const [fix, setFix] = useState<Fix | null>(null);
  const [status, setStatus] = useState<LocationStatus>('pending');

  const request = useCallback(async () => {
    setStatus((await requestLocationPermission()) ? 'granted' : 'denied');
  }, []);

  useEffect(() => {
    request().catch(() => setStatus('denied'));
  }, [request]);

  // Permission may have been granted in system settings while the app was in the background.
  useEffect(() => {
    if (status !== 'denied') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      hasLocationPermission()
        .then((granted) => granted && setStatus('granted'))
        .catch(() => undefined);
    });
    return () => subscription.remove();
  }, [status]);

  useEffect(() => {
    if (status !== 'granted' || navigating) return;
    let cancelled = false;
    let subscription: { remove: () => void } | null = null;
    watchLocation(
      { accuracy: 'high', distanceInterval: 15, timeInterval: 5000 },
      setFix,
      // A browser may only say no once updates start, e.g. after "Allow Once" expires.
      (error) => error === 'denied' && !cancelled && setStatus('denied'),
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
