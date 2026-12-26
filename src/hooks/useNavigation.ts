import { setAudioModeAsync } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Translate } from '../i18n';
import type { AvoidanceZone } from '../services/avoidance/types';
import { startNavigationUpdates, type NavigationUpdates } from '../services/navigation/locationUpdates';
import { NavigationSession, type Fix, type RerouteResult } from '../services/navigation/session';
import type { EvaluatedRoute } from '../services/routing/types';
import type { Settings } from '../state/settings';
import type { LngLat } from '../types';

const ALERT_VISIBLE_MS = 8_000;

interface Options {
  initialRoute: EvaluatedRoute;
  zones: AvoidanceZone[];
  settings: Settings;
  t: Translate;
  requestRoute: (from: LngLat) => Promise<RerouteResult>;
  onFix: (fix: Fix) => void;
  onRouteChange: (route: EvaluatedRoute) => void;
}

/** Runs one navigation session while mounted. Options are read once, at the start of the trip. */
export function useNavigation(options: Options) {
  // Ending a trip fails to release the lock where the browser never granted it.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  const callbacks = useRef(options);
  callbacks.current = options;

  const [session] = useState(() => {
    const { initialRoute, zones, settings, t } = options;
    return new NavigationSession({
      route: initialRoute,
      zones,
      t,
      mode: settings.mode,
      units: settings.units,
      language: settings.language,
      // Read at speaking time, so muting works during the trip.
      speak: (text) => {
        if (callbacks.current.settings.voice) Speech.speak(text, { language: settings.language === 'el' ? 'el-GR' : 'en-GB' });
      },
      requestRoute: (from) => callbacks.current.requestRoute(from),
    });
  });
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const [foregroundOnly, setForegroundOnly] = useState(false);

  useEffect(() => {
    let ended = false;
    let updates: NavigationUpdates | null = null;
    const { t } = callbacks.current;
    const warn = (error: unknown) => console.warn('Navigation cleanup or set-up failed', error);

    // Lets iOS speak while locked or in silent mode, over any music that is playing.
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'mixWithOthers' })
      .catch(warn)
      .finally(() => !ended && session.start());

    startNavigationUpdates(
      (fix) => {
        session.handleFix(fix);
        callbacks.current.onFix(fix);
      },
      { title: t('navNotificationTitle'), body: t('navNotificationBody') },
    )
      .then((started) => {
        if (ended) return started.stop();
        updates = started;
        setForegroundOnly(!started.background);
      })
      .catch(warn);

    return () => {
      ended = true;
      session.stop();
      updates?.stop().catch(warn);
      void Speech.stop();
    };
  }, [session]);

  // Muting also cuts off a sentence already being spoken.
  const { voice } = options.settings;
  useEffect(() => {
    if (!voice) void Speech.stop();
  }, [voice]);

  const { route, alertZone } = snapshot;
  useEffect(() => callbacks.current.onRouteChange(route), [route]);

  const [visibleAlert, setVisibleAlert] = useState<AvoidanceZone | null>(null);
  useEffect(() => {
    if (!alertZone) return;
    setVisibleAlert(alertZone);
    const timer = setTimeout(() => setVisibleAlert(null), ALERT_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [alertZone]);

  return { ...snapshot, alertZone: visibleAlert, foregroundOnly, retryReroute: session.retryReroute };
}
