import type { Position } from 'geojson';

/** [longitude, latitude] */
export type LngLat = [number, number];
/** [west, south, east, north] */
export type BBox4 = [number, number, number, number];

export type TravelMode = 'walking' | 'driving';
export type Language = 'en' | 'el';
export type Units = 'metric' | 'imperial';
export type ThemePreference = 'light' | 'dark' | 'system';

export const toLngLat = (p: Position): LngLat => [p[0] ?? 0, p[1] ?? 0];
