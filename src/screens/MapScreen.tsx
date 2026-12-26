import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '../components/IconButton';
import { MapCanvas } from '../components/MapCanvas';
import { IncidentPrompt } from '../components/IncidentPrompt';
import { IncidentSheet } from '../components/IncidentSheet';
import { NavigationOverlay } from '../components/NavigationOverlay';
import { PointSheet } from '../components/PointSheet';
import { RouteSheet } from '../components/RouteSheet';
import { SafetySheet } from '../components/SafetySheet';
import { SearchBar } from '../components/SearchBar';
import { ZoneSheet } from '../components/ZoneSheet';
import { DEFAULT_CENTER } from '../config/map';
import { useIncidents } from '../hooks/useIncidents';
import { useIsNight } from '../hooks/useIsNight';
import { useLocation } from '../hooks/useLocation';
import { useMarkedAreas } from '../hooks/useMarkedAreas';
import { useNavigation } from '../hooks/useNavigation';
import { usePlaces } from '../hooks/usePlaces';
import { useTrip } from '../hooks/useTrip';
import type { TranslationKey } from '../i18n';
import type { AvoidanceZone } from '../services/avoidance';
import type { NearbyHelp } from '../services/help';
import { incidentToZone, type Incident } from '../services/incidents';
import type { Fix, RerouteResult } from '../services/navigation/session';
import { prepareRoute, splitRoute } from '../services/navigation/progress';
import { unlockSpeech } from '../services/navigation/unlockSpeech';
import { pickReroute, RoutingError, type EvaluatedRoute, type Place, type RouteKind } from '../services/routing';
import { areaToZone } from '../state/areasModel';
import { samePlace } from '../state/placesModel';
import { useSettings } from '../state/settings';
import { shadow } from '../theme';
import type { LngLat } from '../types';
import { SettingsScreen } from './SettingsScreen';

const NO_SPOTS: Incident[][] = [];

export function MapScreen() {
  const { settings, t, colors } = useSettings();
  const insets = useSafeAreaInsets();
  const [navRoute, setNavRoute] = useState<EvaluatedRoute | null>(null);
  const { fix, setFix, status: locationStatus } = useLocation(navRoute !== null);
  const night = useIsNight(fix?.coordinates ?? DEFAULT_CENTER);
  const { markedZones, markArea, unmarkArea } = useMarkedAreas();
  /** Where the current trip goes, so answers about it are forgotten when it changes. */
  const [tripId, setTripId] = useState<string | null>(null);
  const incidents = useIncidents({ enabled: settings.mode === 'walking', language: settings.language, tripId });
  const { incidentZones, spots } = incidents;
  const ownZones = useMemo(() => [...markedZones, ...incidentZones], [markedZones, incidentZones]);
  const trip = useTrip(settings, settings.lighting === 'on' || (settings.lighting === 'auto' && night), ownZones);
  const { places, toggleSaved, addRecent, clearRecent } = usePlaces();
  /** A start point other than the current location. Such trips can be previewed, not navigated. */
  const [customOrigin, setCustomOrigin] = useState<Place | null>(null);
  const [choosingOrigin, setChoosingOrigin] = useState(false);
  const [zoneId, setZoneId] = useState<string | null>(null);
  /** The newest incident at the marked place being looked at. */
  const [spotId, setSpotId] = useState<string | null>(null);
  /** A point pressed on the map, and the size of the area being marked there, if any. */
  const [pressed, setPressed] = useState<LngLat | null>(null);
  const [markRadiusM, setMarkRadiusM] = useState<number | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);
  const { destination, state, plan, fetchPlan, clear, setDestination, activeZones } = trip;
  useEffect(() => setTripId(destination?.coordinates.join(',') ?? null), [destination]);
  const [selected, setSelected] = useState<RouteKind>('safest');
  const [showZones, setShowZones] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fitKey, setFitKey] = useState(0);
  const [recenterKey, setRecenterKey] = useState(0);
  // During navigation: whether the map follows the user, the Overview trigger, and progress so far.
  const [following, setFollowing] = useState(true);
  const [overviewKey, setOverviewKey] = useState(0);
  const [traveledM, setTraveledM] = useState(0);
  const prepared = useMemo(() => (navRoute ? prepareRoute(navRoute) : null), [navRoute]);
  const traveled = useMemo(() => (prepared ? splitRoute(prepared, traveledM).behind : []), [prepared, traveledM]);

  const here = fix?.coordinates ?? null;
  const origin = customOrigin?.coordinates ?? here;

  // Open the map where the user is, once, unless they have already moved it or started something.
  const mapUntouched = useRef(true);
  if (destination || pressed || choosingOrigin) mapUntouched.current = false;
  useEffect(() => {
    if (!here || !mapUntouched.current) return;
    mapUntouched.current = false;
    setRecenterKey((k) => k + 1);
  }, [here]);
  const hasOrigin = origin !== null;

  // Plans when a destination is chosen and re-plans when routing settings change.
  useEffect(() => {
    if (!destination || !origin || navRoute) return;
    void plan(origin, destination.coordinates);
    // The origin is read once per plan so GPS drift does not trigger new requests.
  }, [destination, plan, hasOrigin, customOrigin]); // eslint-disable-line react-hooks/exhaustive-deps

  const planReady = state.status === 'ready' ? state.plan : null;
  // The street comparison updates the same trip, so it must not undo the user's choice.
  const planId = planReady?.fastest.geometry;
  useEffect(() => {
    if (!planReady) return;
    setSelected(planReady.safest ? 'safest' : 'fastest');
    setFitKey((k) => k + 1);
  }, [planId]); // eslint-disable-line react-hooks/exhaustive-deps

  const routes = useMemo(
    () => (planReady ? [planReady.safest, planReady.lit, planReady.fastest].filter((r): r is EvaluatedRoute => r !== null) : []),
    [planReady],
  );
  const chosen = routes.find((r) => r.kind === selected) ?? routes[0] ?? null;

  const { coverage, question, pending } = useMemo(
    () => incidents.check(navRoute ? null : chosen, [origin, destination?.coordinates].filter((p): p is LngLat => !!p)),
    [incidents.check, navRoute, chosen, origin, destination], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const reported = useMemo(
    () => Object.fromEntries(routes.map((r) => [r.kind, incidents.countOn(r)])),
    [incidents.countOn, routes], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // The map moves to each spot asked about; afterwards, show the whole route again.
  const asking = question !== null;
  useEffect(() => {
    if (!asking && planReady) setFitKey((k) => k + 1);
  }, [asking]); // eslint-disable-line react-hooks/exhaustive-deps

  const notices = useMemo(() => {
    const keys: TranslationKey[] = [];
    if (!planReady) return keys;
    if (planReady.safestError === 'too-long') keys.push('safestTooLong');
    else if (planReady.safestError) keys.push('noSafest');
    if (planReady.endpointZones.length > 0) keys.push('endpointZone');
    // When nothing was avoided, say what was not checked, so "no flagged areas" is not read as "safe".
    const avoidedSomething = planReady.safest !== null || planReady.lit !== null;
    const lightingSkipped = settings.lighting === 'auto' && !night;
    if (!avoidedSomething && lightingSkipped) keys.push('lightingDaytime');
    if (coverage === 'none') keys.push('incidentsNone');
    if (coverage === 'not-covered') keys.push('incidentsNotCovered');
    if (coverage === 'failed') keys.push('incidentsFailed');
    if (trip.lightingFailed) keys.push('lightingFailed');
    if (trip.crimeFailed) keys.push('crimeFailed');
    if (trip.compareState === 'failed') keys.push('compareFailed');
    if (customOrigin) keys.push('previewHint');
    return keys;
  }, [coverage, customOrigin, night, planReady, settings.lighting, trip.compareState, trip.crimeFailed, trip.lightingFailed]);

  const reroute = useCallback(
    async (from: LngLat): Promise<RerouteResult> => {
      if (!destination) return { ok: false, code: 'unknown' };
      try {
        const next = await fetchPlan(from, destination.coordinates, true);
        if (!next) return { ok: false, code: 'unknown' };
        // Only someone who picked the fastest route over an avoiding one accepts flagged areas.
        const avoidZones = chosen?.kind !== 'fastest' || !planReady?.safest;
        return { ok: true, ...pickReroute(next.plan, { avoidZones, preferLit: chosen?.kind === 'lit' }) };
      } catch (error) {
        return { ok: false, code: error instanceof RoutingError ? error.code : 'unknown' };
      }
    },
    [chosen, destination, fetchPlan, planReady],
  );

  const endNavigation = useCallback(() => {
    setNavRoute(null);
    setFollowing(true);
    setTraveledM(0);
    clear();
  }, [clear]);

  const closeTrip = useCallback(() => {
    clear();
    setCustomOrigin(null);
    setChoosingOrigin(false);
  }, [clear]);

  const closePoint = useCallback(() => {
    setPressed(null);
    setMarkRadiusM(null);
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (safetyOpen) setSafetyOpen(false);
      else if (pressed) closePoint();
      else if (spotId) setSpotId(null);
      else if (zoneId) setZoneId(null);
      else if (navRoute) endNavigation();
      else if (choosingOrigin) setChoosingOrigin(false);
      else if (destination) closeTrip();
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [choosingOrigin, closePoint, closeTrip, destination, endNavigation, navRoute, pressed, safetyOpen, spotId, zoneId]);

  const setPoint = (place: Place) => {
    if (choosingOrigin) {
      setCustomOrigin(place);
      setChoosingOrigin(false);
    } else {
      setDestination(place);
    }
  };
  const selectPlace = (place: Place) => {
    addRecent(place);
    setPoint(place);
  };
  const droppedPin = (lngLat: LngLat): Place => ({ id: lngLat.join(','), title: t('droppedPin'), subtitle: '', coordinates: lngLat });
  // The area being marked is previewed on the map before it is saved.
  const preview = useMemo(
    () => (pressed && markRadiusM !== null ? areaToZone({ id: 'preview', center: pressed, radiusM: markRadiusM }) : null),
    [pressed, markRadiusM],
  );
  const mapZones = useMemo(() => {
    const shown = showZones ? activeZones : [];
    const asked = question ? [incidentToZone(question.incident, settings.language)] : [];
    return [...shown, ...asked, ...(preview ? [preview] : [])];
  }, [activeZones, preview, question, settings.language, showZones]);
  const goToHelp = (place: NearbyHelp, title: string) => {
    if (navRoute) endNavigation();
    setSafetyOpen(false);
    setCustomOrigin(null);
    setDestination({ id: place.coordinates.join(','), title, subtitle: '', coordinates: place.coordinates });
  };
  const spot = spots.find(([newest]) => newest?.id === spotId) ?? null;
  const zone = activeZones.find((z) => z.properties.id === zoneId) ?? null;

  return (
    <View style={styles.screen}>
      <MapCanvas
        zones={mapZones}
        routes={navRoute ? [navRoute] : routes}
        selected={navRoute?.kind ?? chosen?.kind ?? selected}
        destination={pressed ?? destination?.coordinates ?? null}
        focus={pressed ?? question?.incident.coordinates ?? null}
        showUser={locationStatus === 'granted'}
        navigating={navRoute !== null}
        fitKey={fitKey}
        recenterKey={recenterKey}
        traveled={traveled}
        following={following}
        overviewKey={overviewKey}
        onUserPan={() => {
          mapUntouched.current = false;
          if (navRoute) setFollowing(false);
        }}
        userPosition={here}
        onLongPress={(lngLat) => {
          if (navRoute) return;
          if (choosingOrigin) return setPoint(droppedPin(lngLat));
          setZoneId(null);
          setSpotId(null);
          setMarkRadiusM(null);
          setPressed(lngLat);
        }}
        incidentSpots={showZones && !navRoute ? spots : NO_SPOTS}
        onIncidentPress={(id) => {
          if (navRoute || pressed) return;
          setZoneId(null);
          setSpotId(id);
        }}
        onZonePress={(id) => {
          if (navRoute || pressed) return;
          setSpotId(null);
          setZoneId(id);
        }}
      />

      {navRoute ? (
        <ActiveNavigation
          initialRoute={navRoute}
          zones={activeZones}
          requestRoute={reroute}
          onFix={setFix}
          onRouteChange={(route) => {
            // A new route starts its own progress; the grey part restarts with it.
            if (route !== navRoute) setTraveledM(0);
            setNavRoute(route);
          }}
          onProgress={setTraveledM}
          following={following}
          onRecenter={() => setFollowing(true)}
          onOverview={() => {
            setFollowing(false);
            setOverviewKey((k) => k + 1);
          }}
          destination={destination?.title ?? t('droppedPin')}
          position={here}
          safetyOpen={safetyOpen}
          onSafetyChange={setSafetyOpen}
          onGoToHelp={goToHelp}
          onEnd={endNavigation}
        />
      ) : (
        <>
          <View style={[styles.top, { paddingTop: insets.top + 8 }]} pointerEvents="box-none">
            <SearchBar
              key={choosingOrigin ? 'origin' : 'destination'}
              placeholder={t(choosingOrigin ? 'startPlaceholder' : 'searchPlaceholder')}
              places={places}
              autoFocus={choosingOrigin}
              onMyLocation={
                choosingOrigin
                  ? () => {
                      setCustomOrigin(null);
                      setChoosingOrigin(false);
                    }
                  : undefined
              }
              onClearRecent={clearRecent}
              near={here ?? DEFAULT_CENTER}
              selected={choosingOrigin ? null : destination}
              onSelect={selectPlace}
              onClear={choosingOrigin ? () => undefined : closeTrip}
              onOpenSettings={() => setSettingsOpen(true)}
            />
            <View style={styles.fabs} pointerEvents="box-none">
              <IconButton
                icon={showZones ? 'layers' : 'layers-clear'}
                label={showZones ? t('hideZones') : t('showZones')}
                active={showZones}
                onPress={() => setShowZones((v) => !v)}
              />
              <IconButton icon="health-and-safety" label={t('safety')} onPress={() => setSafetyOpen(true)} />
              {here && <IconButton icon="my-location" label={t('recenter')} onPress={() => setRecenterKey((k) => k + 1)} />}
            </View>
          </View>

          {destination && !origin && !choosingOrigin && (
            <View style={[styles.prompt, shadow, { backgroundColor: colors.surface, bottom: insets.bottom + 16 }]}>
              <Text style={[styles.promptText, { color: colors.text }]}>
                {locationStatus === 'denied' ? t(Platform.OS === 'web' ? 'locationNeededWeb' : 'locationNeeded') : t('locationWaiting')}
              </Text>
              {locationStatus === 'denied' && Platform.OS !== 'web' && (
                <Pressable onPress={() => void Linking.openSettings()} accessibilityRole="button">
                  <Text style={[styles.promptAction, { color: colors.primary }]}>{t('openSettings')}</Text>
                </Pressable>
              )}
              <Pressable onPress={() => setChoosingOrigin(true)} accessibilityRole="button">
                <Text style={[styles.promptAction, { color: colors.primary }]}>{t('chooseStart')}</Text>
              </Pressable>
            </View>
          )}

          {destination && origin && !choosingOrigin && !pressed && !spot && (
            <RouteSheet
              destinationName={destination.title}
              originName={customOrigin?.title ?? null}
              saved={places.saved.some((p) => samePlace(p, destination))}
              onToggleSaved={() => toggleSaved(destination)}
              onChangeOrigin={() => setChoosingOrigin(true)}
              trip={state}
              compareState={trip.compareState}
              selected={chosen?.kind ?? 'fastest'}
              notices={notices}
              reported={reported}
              prompt={
                question && (
                  <IncidentPrompt
                    question={question}
                    canAvoidAll={pending.filter((q) => q.avoidable).length > 1}
                    onAvoid={() => incidents.answer([question.incident], 'avoid', pending.length - 1)}
                    onKeep={() => incidents.answer([question.incident], 'keep', pending.length - 1)}
                    onAvoidAll={() => {
                      const spots = pending.filter((q) => q.avoidable).map((q) => q.incident);
                      incidents.answer(spots, 'avoid', pending.length - spots.length);
                    }}
                  />
                )
              }
              onSelect={setSelected}
              onStart={() => {
                if (customOrigin) setCustomOrigin(null);
                else if (chosen) {
                  if (settings.voice) unlockSpeech();
                  setNavRoute(chosen);
                }
              }}
              onRetry={() => void plan(origin, destination.coordinates)}
              onClose={closeTrip}
            />
          )}
          {zone && (
            <ZoneSheet
              zone={zone}
              onRemove={() => {
                unmarkArea(zone.properties.id);
                setZoneId(null);
              }}
              onClose={() => setZoneId(null)}
            />
          )}
          {spot && !pressed && <IncidentSheet incidents={spot} onClose={() => setSpotId(null)} />}
          {pressed && (
            <PointSheet
              radiusM={markRadiusM}
              onRadius={setMarkRadiusM}
              onDirections={() => {
                setPoint(droppedPin(pressed));
                closePoint();
              }}
              onSave={() => {
                if (markRadiusM !== null) markArea(pressed, markRadiusM);
                // Otherwise the new area would be saved but invisible.
                setShowZones(true);
                closePoint();
              }}
              onClose={closePoint}
            />
          )}
          {safetyOpen && <SafetySheet position={here} trip={null} onGo={goToHelp} onClose={() => setSafetyOpen(false)} />}
        </>
      )}

      <Modal visible={settingsOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSettingsOpen(false)}>
        <SettingsScreen onClose={() => setSettingsOpen(false)} />
      </Modal>
    </View>
  );

}

interface ActiveNavigationProps {
  initialRoute: EvaluatedRoute;
  zones: AvoidanceZone[];
  requestRoute: (from: LngLat) => Promise<RerouteResult>;
  onFix: (fix: Fix) => void;
  onRouteChange: (route: EvaluatedRoute) => void;
  destination: string;
  position: LngLat | null;
  safetyOpen: boolean;
  onSafetyChange: (open: boolean) => void;
  onGoToHelp: (place: NearbyHelp, name: string) => void;
  onEnd: () => void;
  /** Metres travelled along the current route. */
  onProgress: (alongM: number) => void;
  following: boolean;
  onRecenter: () => void;
  onOverview: () => void;
}

function ActiveNavigation(props: ActiveNavigationProps) {
  const { destination, position, safetyOpen, onSafetyChange, onGoToHelp, onEnd, onProgress, following, onRecenter, onOverview, ...options } = props;
  const { settings, update, t } = useSettings();
  const navigation = useNavigation({ ...options, settings, t });
  const { progress, route } = navigation;
  const alongM = progress?.alongM ?? 0;
  useEffect(() => onProgress(alongM), [alongM, onProgress]);
  return (
    <>
      <NavigationOverlay
        {...navigation}
        onRetryReroute={navigation.retryReroute}
        following={following}
        muted={!settings.voice}
        onRecenter={onRecenter}
        onOverview={onOverview}
        onToggleMute={() => update({ voice: !settings.voice })}
        onOpenSafety={() => onSafetyChange(true)}
        onEnd={onEnd}
      />
      {safetyOpen && (
        <SafetySheet
          position={position}
          trip={{
            destination,
            mode: settings.mode,
            position,
            remainingS: progress?.remainingS ?? route.durationS,
            arrived: progress?.arrived ?? false,
          }}
          onGo={onGoToHelp}
          onClose={() => onSafetyChange(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, gap: 12 },
  fabs: { alignItems: 'flex-end', paddingHorizontal: 12, gap: 10 },
  prompt: { position: 'absolute', left: 16, right: 16, borderRadius: 18, padding: 16, gap: 10 },
  promptText: { fontSize: 16 },
  promptAction: { fontWeight: '600', fontSize: 16 },
});
