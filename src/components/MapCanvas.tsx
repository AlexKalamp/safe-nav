import { Camera, GeoJSONSource, Layer, Map, UserLocation, type CameraRef } from '@maplibre/maplibre-react-native';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAP_STYLES } from '../config/map';
import type { AvoidanceZone } from '../services/avoidance/types';
import type { EvaluatedRoute } from '../services/routing/types';
import { useSettings } from '../state/settings';
import { RISK_COLORS } from '../theme';
import type { BBox4, LngLat } from '../types';

interface Props {
  zones: AvoidanceZone[];
  showZones: boolean;
  routes: EvaluatedRoute[];
  selected: EvaluatedRoute['kind'];
  destination: LngLat | null;
  showUser: boolean;
  navigating: boolean;
  /** Changing this re-fits the camera to the routes. */
  fitKey: number;
  recenterKey: number;
  userPosition: LngLat | null;
  onLongPress: (lngLat: LngLat) => void;
  onZonePress: (id: string) => void;
}

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

function boundsOf(routes: EvaluatedRoute[]): BBox4 | null {
  const points = routes.flatMap((r) => r.geometry.coordinates);
  if (points.length === 0) return null;
  const lngs = points.map((p) => p[0] ?? 0);
  const lats = points.map((p) => p[1] ?? 0);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

export function MapCanvas(props: Props) {
  const { zones, showZones, routes, selected, destination, showUser, navigating, fitKey, recenterKey, userPosition, onLongPress, onZonePress } = props;
  const { isDark, colors } = useSettings();
  const camera = useRef<CameraRef>(null);

  useEffect(() => {
    const bounds = boundsOf(routes);
    if (!bounds || navigating) return;
    camera.current?.fitBounds(bounds, { padding: { top: 140, bottom: 360, left: 48, right: 48 }, duration: 700 });
    // Only re-fit when a new plan arrives, not on every render.
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (recenterKey === 0 || !userPosition) return;
    camera.current?.flyTo({ center: userPosition, zoom: 15, duration: 600 });
  }, [recenterKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoneData = useMemo<FeatureCollection>(() => ({ type: 'FeatureCollection', features: zones }), [zones]);
  const routeData = useMemo<FeatureCollection<LineString>>(
    () => ({
      type: 'FeatureCollection',
      // The selected route is drawn last so it sits on top.
      features: [...routes]
        .sort((a, b) => Number(a.kind === selected) - Number(b.kind === selected))
        .map((r) => ({ type: 'Feature', geometry: r.geometry, properties: { kind: r.kind, selected: r.kind === selected } })),
    }),
    [routes, selected],
  );
  const destinationData = useMemo<FeatureCollection<Point>>(
    () => (destination
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: destination }, properties: {} } satisfies Feature<Point>] }
      : { type: 'FeatureCollection', features: [] }),
    [destination],
  );

  return (
    <Map
      style={StyleSheet.absoluteFill}
      mapStyle={isDark ? MAP_STYLES.dark : MAP_STYLES.light}
      attributionPosition={{ bottom: 8, left: 8 }}
      logo={false}
      compassPosition={{ top: 140, right: 12 }}
      onLongPress={(event) => onLongPress(event.nativeEvent.lngLat)}
    >
      <Camera
        ref={camera}
        initialViewState={{ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM }}
        trackUserLocation={navigating ? 'course' : undefined}
        zoom={navigating ? 17 : undefined}
        pitch={navigating ? 45 : 0}
      />

      <GeoJSONSource
        id="zones"
        data={showZones ? zoneData : EMPTY}
        onPress={(event) => {
          const id: unknown = event.nativeEvent.features[0]?.properties?.id;
          if (typeof id === 'string') onZonePress(id);
        }}
      >
        <Layer
          id="zone-fill"
          type="fill"
          paint={{
            'fill-color': ['match', ['get', 'riskLevel'], 'high', RISK_COLORS.high, 'medium', RISK_COLORS.medium, RISK_COLORS.low],
            'fill-opacity': 0.22,
          }}
        />
        <Layer
          id="zone-outline"
          type="line"
          paint={{
            'line-color': ['match', ['get', 'riskLevel'], 'high', RISK_COLORS.high, 'medium', RISK_COLORS.medium, RISK_COLORS.low],
            'line-width': 1.5,
            'line-dasharray': [2, 1],
          }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="routes" data={routeData}>
        <Layer
          id="route-casing"
          type="line"
          layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          paint={{ 'line-color': isDark ? '#0A141B' : '#FFFFFF', 'line-width': ['case', ['get', 'selected'], 10, 7] }}
        />
        <Layer
          id="route-line"
          type="line"
          layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          paint={{
            'line-color': ['match', ['get', 'kind'], 'safest', colors.safest, 'lit', colors.lit, colors.fastest],
            'line-width': ['case', ['get', 'selected'], 6, 4],
            'line-opacity': ['case', ['get', 'selected'], 1, 0.55],
          }}
        />
      </GeoJSONSource>

      <GeoJSONSource id="destination" data={destinationData}>
        <Layer
          id="destination-dot"
          type="circle"
          paint={{ 'circle-radius': 9, 'circle-color': colors.primary, 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' }}
        />
      </GeoJSONSource>

      {showUser && <UserLocation heading={navigating} accuracy={!navigating} />}
    </Map>
  );
}
