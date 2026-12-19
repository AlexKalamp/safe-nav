import type { BBox4, LngLat } from '../types';

export const MAP_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

export const DEFAULT_CENTER: LngLat = [22.9444, 40.6401]; // Thessaloniki
export const DEFAULT_ZOOM = 12;
export const EUROPE_BOUNDS: BBox4 = [-25, 34, 45, 72];
