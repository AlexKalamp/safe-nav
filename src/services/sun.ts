import type { LngLat } from '../types';

const RAD = Math.PI / 180;
const J2000_MS = Date.UTC(2000, 0, 1, 12);
const OBLIQUITY = 23.4397 * RAD;

/** Sun altitude in degrees, accurate to a fraction of a degree. */
export function sunAltitude(date: Date, [lng, lat]: LngLat): number {
  const days = (date.getTime() - J2000_MS) / 86_400_000;
  const anomaly = (357.5291 + 0.98560028 * days) * RAD;
  const centre = (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly)) * RAD;
  const longitude = anomaly + centre + (102.9372 + 180) * RAD;
  const declination = Math.asin(Math.sin(longitude) * Math.sin(OBLIQUITY));
  const rightAscension = Math.atan2(Math.sin(longitude) * Math.cos(OBLIQUITY), Math.cos(longitude));
  const hourAngle = (280.16 + 360.9856235 * days + lng) * RAD - rightAscension;
  const phi = lat * RAD;
  return (
    Math.asin(
      Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle),
    ) / RAD
  );
}

/** True from sunset to sunrise. -0.833° allows for refraction and the sun's radius. */
export const isNight = (date: Date, position: LngLat): boolean => sunAltitude(date, position) < -0.833;
