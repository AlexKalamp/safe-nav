import type { FeatureCollection, Point, Position } from 'geojson';
import type { AvoidanceZone } from '../services/avoidance/types';
import type { Incident } from '../services/incidents';
import type { EvaluatedRoute } from '../services/routing/types';
import type { BBox4, LngLat } from '../types';

// Shared by MapCanvas.tsx (phones) and MapCanvas.web.tsx (browsers).

export interface MapCanvasProps {
  zones: AvoidanceZone[];
  routes: EvaluatedRoute[];
  selected: EvaluatedRoute['kind'];
  destination: LngLat | null;
  showUser: boolean;
  navigating: boolean;
  /** Changing this re-fits the camera to the routes. */
  fitKey: number;
  recenterKey: number;
  userPosition: LngLat | null;
  /** The part of the navigation route already travelled, drawn grey. */
  traveled: Position[];
  /** While navigating: false once the user has moved the map. */
  following: boolean;
  /** Changing this shows the whole route while navigating. */
  overviewKey: number;
  /** The user dragged, zoomed or turned the map. */
  onUserPan: () => void;
  /** A point to bring into view above a sheet, close enough to see a marked area. */
  focus: LngLat | null;
  /** Places with reported crimes, each a list of what was reported there. */
  incidentSpots: Incident[][];
  onIncidentPress: (id: string) => void;
  onLongPress: (lngLat: LngLat) => void;
  onZonePress: (id: string) => void;
}


export const INCIDENT_COLOR = '#B92F2F';

/** One point per place, named after its newest incident. */
export const incidentPoints = (spots: Incident[][]): FeatureCollection<Point> => ({
  type: 'FeatureCollection',
  features: spots.flatMap(([newest, ...others]) => (newest
    ? [{ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: newest.coordinates }, properties: { id: newest.id, count: others.length + 1 } }]
    : [])),
});

export const FOCUS_ZOOM = 14.5;
const FOCUS_OFFSET_PX = 200;

/** The map centre that shows `point` above a bottom sheet at FOCUS_ZOOM. */
export function focusCenter([lng, lat]: LngLat): LngLat {
  // MapLibre's world is 512 px wide at zoom 0; Mercator stretches latitude by 1 / cos(lat).
  const degreesPerPx = (360 / (512 * 2 ** FOCUS_ZOOM)) * Math.cos((lat * Math.PI) / 180);
  return [lng, lat - FOCUS_OFFSET_PX * degreesPerPx];
}

export function boundsOf(routes: EvaluatedRoute[]): BBox4 | null {
  const points = routes.flatMap((r) => r.geometry.coordinates);
  if (points.length === 0) return null;
  const lngs = points.map((p) => p[0] ?? 0);
  const lats = points.map((p) => p[1] ?? 0);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}
