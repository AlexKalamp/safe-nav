import type { FeatureCollection, Position } from 'geojson';
import type { AvoidanceZone } from '../services/avoidance/types';
import type { EvaluatedRoute } from '../services/routing/types';
import type { BBox4, LngLat } from '../types';

// Shared by MapCanvas.tsx (phones) and MapCanvas.web.tsx (browsers).

export interface MapCanvasProps {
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
  /** The part of the navigation route already travelled, drawn grey. */
  traveled: Position[];
  /** While navigating: false once the user has moved the map. */
  following: boolean;
  /** Changing this shows the whole route while navigating. */
  overviewKey: number;
  /** The user dragged, zoomed or turned the map. */
  onUserPan: () => void;
  onLongPress: (lngLat: LngLat) => void;
  onZonePress: (id: string) => void;
}

export const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

export function boundsOf(routes: EvaluatedRoute[]): BBox4 | null {
  const points = routes.flatMap((r) => r.geometry.coordinates);
  if (points.length === 0) return null;
  const lngs = points.map((p) => p[0] ?? 0);
  const lats = points.map((p) => p[1] ?? 0);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}
