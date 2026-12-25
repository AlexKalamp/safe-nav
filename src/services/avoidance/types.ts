import type { Feature, Polygon } from 'geojson';
import type { BBox4 } from '../../types';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface ZoneProperties {
  id: string;
  name: string;
  /** 0–100, or null when the source only describes lighting. */
  crimeScore: number | null;
  poorLighting: boolean;
  riskLevel: RiskLevel;
  /** Who published the figures. Empty when the dataset does not say. */
  source: string;
  /** ISO date of the figures, or null when the dataset does not say. */
  updated: string | null;
  /** Marked by the user on this device, so always avoided. */
  marked?: boolean;
  /** A reported crime the user chose to go around on this trip. */
  incident?: 'robbery' | 'attempted-robbery' | 'assault';
}

export type AvoidanceZone = Feature<Polygon, ZoneProperties>;

export interface AvoidanceFilters {
  /** Zones scoring at or above this are avoided. 100 turns crime avoidance off. */
  crimeThreshold: number;
  avoidPoorLighting: boolean;
}

export interface ZoneQuery {
  /** Area of interest. Providers with no spatial query may ignore it. */
  bbox?: BBox4;
  signal?: AbortSignal;
}

interface ZoneProvider {
  readonly id: string;
  fetchZones(query: ZoneQuery): Promise<AvoidanceZone[]>;
}

export interface CrimeDataProvider extends ZoneProvider {
  readonly kind: 'crime';
}

export interface LightingDataProvider extends ZoneProvider {
  readonly kind: 'lighting';
}

export type AvoidanceProvider = CrimeDataProvider | LightingDataProvider;
