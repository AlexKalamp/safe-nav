import 'maplibre-gl/dist/maplibre-gl.css';
import type { Feature, FeatureCollection, LineString, Point } from 'geojson';
import * as maplibregl from 'maplibre-gl';
import type { ExpressionSpecification, GeoJSONSource, MapLayerMouseEvent, MapMouseEvent, MapTouchEvent } from 'maplibre-gl';
import { useEffect, useMemo, useRef } from 'react';
import { DEFAULT_CENTER, DEFAULT_ZOOM, MAP_STYLES } from '../config/map';
import type { AvoidanceZone } from '../services/avoidance/types';
import type { EvaluatedRoute } from '../services/routing/types';
import { useSettings } from '../state/settings';
import { RISK_COLORS } from '../theme';
import type { BBox4, LngLat } from '../types';

// The browser version of MapCanvas.tsx, drawn with MapLibre GL JS. Same props, same layers.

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

// MapLibre draws in a separate worker script, which the bundler leaves out. `npm run build:web`
// copies it into public/, from where it is served next to the app.
maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const LONG_PRESS_MS = 600;
const FIT_PADDING = { top: 140, bottom: 360, left: 48, right: 48 };

function boundsOf(routes: EvaluatedRoute[]): BBox4 | null {
  const points = routes.flatMap((r) => r.geometry.coordinates);
  if (points.length === 0) return null;
  const lngs = points.map((p) => p[0] ?? 0);
  const lats = points.map((p) => p[1] ?? 0);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** Compass bearing in degrees from one point to the next. */
function bearing([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const rad = Math.PI / 180;
  const y = Math.sin((lng2 - lng1) * rad) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lng2 - lng1) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

const pointData = (point: LngLat | null): FeatureCollection<Point> => (point
  ? { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: point }, properties: {} } satisfies Feature<Point>] }
  : { type: 'FeatureCollection', features: [] });

interface Overlay {
  zones: FeatureCollection;
  routes: FeatureCollection<LineString>;
  destination: FeatureCollection<Point>;
  user: FeatureCollection<Point>;
  isDark: boolean;
  colors: { safest: string; lit: string; fastest: string; primary: string };
}

/** Adds SafeNav's sources and layers. A new map style removes them, so this runs after each one. */
function addOverlay(map: maplibregl.Map, data: Overlay) {
  const riskColor: ExpressionSpecification = ['match', ['get', 'riskLevel'], 'high', RISK_COLORS.high, 'medium', RISK_COLORS.medium, RISK_COLORS.low];
  map.addSource('zones', { type: 'geojson', data: data.zones });
  map.addLayer({ id: 'zone-fill', type: 'fill', source: 'zones', paint: { 'fill-color': riskColor, 'fill-opacity': 0.22 } });
  map.addLayer({
    id: 'zone-outline',
    type: 'line',
    source: 'zones',
    paint: { 'line-color': riskColor, 'line-width': 1.5, 'line-dasharray': [2, 1] },
  });

  map.addSource('routes', { type: 'geojson', data: data.routes });
  map.addLayer({
    id: 'route-casing',
    type: 'line',
    source: 'routes',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': data.isDark ? '#0A141B' : '#FFFFFF', 'line-width': ['case', ['get', 'selected'], 10, 7] },
  });
  map.addLayer({
    id: 'route-line',
    type: 'line',
    source: 'routes',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['match', ['get', 'kind'], 'safest', data.colors.safest, 'lit', data.colors.lit, data.colors.fastest],
      'line-width': ['case', ['get', 'selected'], 6, 4],
      'line-opacity': ['case', ['get', 'selected'], 1, 0.55],
    },
  });

  map.addSource('destination', { type: 'geojson', data: data.destination });
  map.addLayer({
    id: 'destination-dot',
    type: 'circle',
    source: 'destination',
    paint: { 'circle-radius': 9, 'circle-color': data.colors.primary, 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' },
  });

  map.addSource('user', { type: 'geojson', data: data.user });
  map.addLayer({
    id: 'user-dot',
    type: 'circle',
    source: 'user',
    paint: { 'circle-radius': 8, 'circle-color': '#1A73E8', 'circle-stroke-width': 3, 'circle-stroke-color': '#FFFFFF' },
  });
}

export function MapCanvas(props: Props) {
  const { zones, showZones, routes, selected, destination, showUser, navigating, fitKey, recenterKey, userPosition } = props;
  const { isDark, colors } = useSettings();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const callbacks = useRef(props);
  callbacks.current = props;

  const zoneData = useMemo<FeatureCollection>(
    () => (showZones ? { type: 'FeatureCollection', features: zones } : EMPTY),
    [zones, showZones],
  );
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
  const destinationData = useMemo(() => pointData(destination), [destination]);
  const userData = useMemo(() => pointData(showUser ? userPosition : null), [showUser, userPosition]);

  const overlay = useRef<Overlay | null>(null);
  overlay.current = {
    zones: zoneData,
    routes: routeData,
    destination: destinationData,
    user: userData,
    isDark,
    colors: { safest: colors.safest, lit: colors.lit, fastest: colors.fastest, primary: colors.primary },
  };

  // Creates the map once. Everything below updates it.
  useEffect(() => {
    if (!container.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: isDark ? MAP_STYLES.dark : MAP_STYLES.light,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.on('style.load', () => overlay.current && addOverlay(map, overlay.current));

    map.on('click', 'zone-fill', (event: MapLayerMouseEvent) => {
      const id: unknown = event.features?.[0]?.properties.id;
      if (typeof id === 'string') callbacks.current.onZonePress(id);
    });
    map.on('mouseenter', 'zone-fill', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'zone-fill', () => (map.getCanvas().style.cursor = ''));

    // A right-click on a computer, a long press on a phone: both pick a destination.
    const choose = (lngLat: maplibregl.LngLat) => callbacks.current.onLongPress([lngLat.lng, lngLat.lat]);
    map.on('contextmenu', (event: MapMouseEvent) => choose(event.lngLat));
    let pressTimer: ReturnType<typeof setTimeout> | undefined;
    const cancelPress = () => clearTimeout(pressTimer);
    map.on('touchstart', (event: MapTouchEvent) => {
      cancelPress();
      if (event.points.length !== 1) return;
      pressTimer = setTimeout(() => choose(event.lngLat), LONG_PRESS_MS);
    });
    for (const name of ['touchend', 'touchcancel', 'touchmove', 'movestart'] as const) map.on(name, cancelPress);

    return () => {
      cancelPress();
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; style changes are handled below.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Light and dark need different route casings, so the style change also re-adds the overlay.
  const firstStyle = useRef(true);
  useEffect(() => {
    if (firstStyle.current) {
      firstStyle.current = false;
      return;
    }
    mapRef.current?.setStyle(isDark ? MAP_STYLES.dark : MAP_STYLES.light);
  }, [isDark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const sources: [string, FeatureCollection][] = [
      ['zones', zoneData],
      ['routes', routeData],
      ['destination', destinationData],
      ['user', userData],
    ];
    for (const [id, data] of sources) map.getSource<GeoJSONSource>(id)?.setData(data);
    map.setPaintProperty('route-line', 'line-color', ['match', ['get', 'kind'], 'safest', colors.safest, 'lit', colors.lit, colors.fastest]);
  }, [zoneData, routeData, destinationData, userData, colors]);

  useEffect(() => {
    const bounds = boundsOf(routes);
    if (!bounds || navigating) return;
    mapRef.current?.fitBounds(bounds, { padding: FIT_PADDING, duration: 700 });
    // Only re-fit when a new plan arrives, not on every render.
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (recenterKey === 0 || !userPosition) return;
    mapRef.current?.flyTo({ center: userPosition, zoom: 15, duration: 600 });
  }, [recenterKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // While navigating, follow the user and turn the map in the direction of travel.
  const lastPosition = useRef<LngLat | null>(null);
  const heading = useRef(0);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !userPosition) return;
    const previous = lastPosition.current;
    lastPosition.current = userPosition;
    if (!navigating) {
      if (map.getPitch() !== 0) map.easeTo({ pitch: 0, bearing: 0, duration: 500 });
      return;
    }
    // Ignore GPS jitter when standing still: it would spin the map.
    if (previous && map.project(previous).dist(map.project(userPosition)) > 6) heading.current = bearing(previous, userPosition);
    map.easeTo({ center: userPosition, zoom: 17, pitch: 45, bearing: heading.current, duration: 800 });
  }, [userPosition, navigating]);

  // zIndex 0 keeps MapLibre's own controls, such as the credits, under the app's sheets and buttons.
  return <div ref={container} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 0 }} />;
}
