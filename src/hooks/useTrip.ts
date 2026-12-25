import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  crimeProviders,
  filterActiveZones,
  lightingProviders,
  loadZones,
  type AvoidanceZone,
} from '../services/avoidance';
import { fetchOverpass } from '../services/overpass';
import {
  canCompareStreets,
  compareStreets,
  planTrip,
  RoutingError,
  routingProvider,
  tripBounds,
  type AvoidFeature,
  type Place,
  type RouteRequest,
  type RoutingErrorCode,
  type TripPlan,
} from '../services/routing';
import type { Settings } from '../state/settings';
import type { LngLat } from '../types';

export type TripState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; code: RoutingErrorCode }
  | { status: 'ready'; plan: TripPlan };

export type CompareState = 'idle' | 'loading' | 'failed';

interface PlannedTrip {
  plan: TripPlan;
  request: RouteRequest;
  zones: AvoidanceZone[];
}

export function useTrip(settings: Settings, avoidPoorLighting: boolean, markedZones: AvoidanceZone[]) {
  const { mode, language, crimeThreshold, avoidTolls, avoidHighways, avoidFerries } = settings;
  const [crimeZones, setCrimeZones] = useState<AvoidanceZone[] | null>(null);
  const [crimeFailed, setCrimeFailed] = useState(false);
  const [lightingZones, setLightingZones] = useState<AvoidanceZone[]>([]);
  const [lightingFailed, setLightingFailed] = useState(false);
  const [destination, setDestination] = useState<Place | null>(null);
  const [state, setState] = useState<TripState>({ status: 'idle' });
  // Kept for reroutes, which stay inside the padded area already loaded for the trip.
  const tripLighting = useRef<AvoidanceZone[] | null>(null);
  const [compareState, setCompareState] = useState<CompareState>('idle');
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    void loadZones(crimeProviders).then(({ zones, failed }) => {
      setCrimeZones(zones);
      setCrimeFailed(failed.length > 0);
    });
    return () => controller.current?.abort();
  }, []);

  const filters = useMemo(() => ({ crimeThreshold, avoidPoorLighting }), [crimeThreshold, avoidPoorLighting]);
  const activeZones = useMemo(
    () => filterActiveZones([...markedZones, ...(crimeZones ?? []), ...lightingZones], filters),
    [markedZones, crimeZones, lightingZones, filters],
  );

  /** Fetches per-trip lighting data and both routes. Resolves to null when superseded. */
  const fetchPlan = useCallback(
    async (origin: LngLat, target: LngLat, reuseLighting = false): Promise<PlannedTrip | null> => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      const { signal } = current;

      let lighting = avoidPoorLighting && reuseLighting ? tripLighting.current : null;
      if (!lighting) {
        const loaded = avoidPoorLighting
          ? await loadZones(lightingProviders, { bbox: tripBounds(origin, target), signal })
          : { zones: [], failed: [] };
        if (signal.aborted) return null;
        lighting = loaded.zones;
        tripLighting.current = loaded.zones;
        setLightingZones(loaded.zones);
        setLightingFailed(loaded.failed.length > 0);
      }

      const avoidFeatures: AvoidFeature[] = [];
      if (avoidTolls) avoidFeatures.push('tollways');
      if (avoidHighways) avoidFeatures.push('highways');
      if (avoidFerries) avoidFeatures.push('ferries');

      try {
        const request = { origin, destination: target, mode, language, avoidFeatures, signal };
        const zones = filterActiveZones([...markedZones, ...(crimeZones ?? []), ...lighting], filters);
        const plan = await planTrip(routingProvider, request, zones);
        return signal.aborted ? null : { plan, request, zones };
      } catch (error) {
        if (signal.aborted) return null;
        throw error;
      }
    },
    [avoidFerries, avoidHighways, avoidPoorLighting, avoidTolls, crimeZones, filters, language, markedZones, mode],
  );

  const plan = useCallback(
    async (origin: LngLat, target: LngLat) => {
      setState({ status: 'loading' });
      setCompareState('idle');
      try {
        const result = await fetchPlan(origin, target);
        if (!result) return;
        setState({ status: 'ready', plan: result.plan });
        if (!avoidPoorLighting || !canCompareStreets(result.request)) return;

        // Street data can take a minute, so routes are usable before the comparison lands.
        setCompareState('loading');
        const { signal } = result.request;
        compareStreets(routingProvider, fetchOverpass, result.request, result.plan, result.zones)
          .then((compared) => {
            if (signal?.aborted) return;
            setState({ status: 'ready', plan: compared });
            setCompareState('idle');
          })
          .catch(() => !signal?.aborted && setCompareState('failed'));
      } catch (error) {
        setState({ status: 'error', code: error instanceof RoutingError ? error.code : 'unknown' });
      }
    },
    [avoidPoorLighting, fetchPlan],
  );

  const clear = useCallback(() => {
    controller.current?.abort();
    setDestination(null);
    tripLighting.current = null;
    setLightingZones([]);
    setLightingFailed(false);
    setState({ status: 'idle' });
    setCompareState('idle');
  }, []);

  return {
    activeZones,
    zonesReady: crimeZones !== null,
    crimeFailed,
    lightingFailed,
    destination,
    setDestination,
    state,
    compareState,
    plan,
    fetchPlan,
    clear,
  };
}
