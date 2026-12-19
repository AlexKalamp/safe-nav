import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import type { Fix } from './session';

const TASK = 'safenav-navigation-location';

export const toFix = ({ coords }: Location.LocationObject): Fix => ({
  coordinates: [coords.longitude, coords.latitude],
  accuracyM: coords.accuracy ?? 0,
});

type Listener = (fix: Fix) => void;
let listener: Listener | null = null;

const stopTask = async () => {
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
};

// Must run at module scope: the OS can deliver updates before any component mounts.
TaskManager.defineTask<{ locations?: Location.LocationObject[] } | null>(TASK, async ({ data, error }) => {
  if (!listener) {
    // Registrations outlive the app. Nobody is navigating, so stop using GPS.
    await stopTask().catch((e: unknown) => console.warn('Could not stop location updates', e));
    return;
  }
  if (error) {
    console.warn('Navigation location error', error.message);
    return;
  }
  for (const location of data?.locations ?? []) listener?.(toFix(location));
});

const whenActive = () =>
  new Promise<void>((resolve) => {
    if (AppState.currentState === 'active') return resolve();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      subscription.remove();
      resolve();
    });
  });

/** Android 13+ hides the navigation notification without this. Navigation works either way. */
async function requestNotificationPermission() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return;
  await PermissionsAndroid.request(permission);
  // Android refuses to start the service until the app is in front again after the dialog.
  await whenActive();
}

export interface NavigationUpdates {
  /** False when guidance will stop once the screen locks or the app is left. */
  background: boolean;
  stop: () => Promise<void>;
}

// Start and stop run one after another, so ending a trip cannot stop the next one.
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(action: () => Promise<T>): Promise<T> {
  const result = queue.then(action, action);
  queue = result.catch(() => undefined);
  return result;
}

/** Streams GPS fixes that continue with the screen locked, or foreground-only if refused. */
export function startNavigationUpdates(
  onFix: Listener,
  notification: { title: string; body: string },
): Promise<NavigationUpdates> {
  const options = {
    accuracy: Location.Accuracy.BestForNavigation,
    distanceInterval: 3,
    timeInterval: 1000,
  };
  return enqueue(async () => {
    listener = onFix;
    try {
      await requestNotificationPermission();
      await Location.startLocationUpdatesAsync(TASK, {
        ...options,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        foregroundService: {
          notificationTitle: notification.title,
          notificationBody: notification.body,
          killServiceOnDestroy: true,
        },
      });
      return {
        background: true,
        stop: () =>
          enqueue(async () => {
            listener = null;
            await stopTask();
          }),
      };
    } catch (error) {
      console.warn('Background location unavailable, using foreground updates', error);
      listener = null;
      const subscription = await Location.watchPositionAsync(options, (location) => onFix(toFix(location)));
      return { background: false, stop: async () => subscription.remove() };
    }
  });
}
