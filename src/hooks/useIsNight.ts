import { useEffect, useState } from 'react';
import { isNight } from '../services/sun';
import type { LngLat } from '../types';

/** Re-checks every minute. Sunset barely moves over short distances, so the position is rounded. */
export function useIsNight(position: LngLat): boolean {
  const lng = Math.round(position[0] * 10) / 10;
  const lat = Math.round(position[1] * 10) / 10;
  const [night, setNight] = useState(() => isNight(new Date(), [lng, lat]));
  useEffect(() => {
    const check = () => setNight(isNight(new Date(), [lng, lat]));
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [lng, lat]);
  return night;
}
