import { watchLocation } from '../location';
import type { Fix } from './session';

// Browsers have no background location: the page stops getting fixes once the screen locks or
// another app is opened. This file replaces locationUpdates.ts in the web build.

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
  const subscription = await watchLocation({ accuracy: 'navigation', distanceInterval: 3, timeInterval: 1000 }, onFix);
  return { background: false, stop: async () => subscription.remove() };
}
