import { formatClock, type Translate } from '../i18n';
import type { LngLat, TravelMode } from '../types';

export interface TripStatus {
  destination: string;
  mode: TravelMode;
  position: LngLat | null;
  remainingS: number;
  arrived: boolean;
}

export const mapLink = ([lng, lat]: LngLat): string =>
  `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=17/${lat.toFixed(5)}/${lng.toFixed(5)}`;

/** Text for the system share sheet. A snapshot: it cannot update once sent. */
export function tripMessage(trip: TripStatus, t: Translate, now = new Date()): string {
  const { destination, mode, position, remainingS, arrived } = trip;
  if (arrived) return t('shareArrived', { destination });
  const eta = formatClock(new Date(now.getTime() + remainingS * 1000));
  const lines = [t(mode === 'walking' ? 'shareWalking' : 'shareDriving', { destination, eta })];
  if (position) lines.push(t('sharePosition', { time: formatClock(now), link: mapLink(position) }));
  return lines.join('\n');
}
