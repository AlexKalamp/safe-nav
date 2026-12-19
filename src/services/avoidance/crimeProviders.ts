import { fetchJson } from '../http';
import { parseZones } from './parseZones';
import type { AvoidanceZone, CrimeDataProvider, ZoneQuery } from './types';

/** Bundled sample dataset. It also carries the seed lighting flags. */
export class SeedCrimeProvider implements CrimeDataProvider {
  readonly id = 'seed';
  readonly kind = 'crime';
  constructor(private readonly data: unknown) {}

  async fetchZones(): Promise<AvoidanceZone[]> {
    return parseZones(this.data, this.id, true);
  }
}

/**
 * Remote crime zones as GeoJSON (Polygon/MultiPolygon with a 0–100 `crimeScore`, plus
 * `source` and an ISO `updated` date, which the app shows when a zone is tapped).
 *
 * Eurostat, data.gov.gr and EL.AS. publish tables by region or police directorate, not
 * street-level polygons. They have to be joined to boundaries and scored upstream, and areas
 * must be small: hosted ORS rejects avoid polygons over 200 km² or 20 km across.
 */
export class GeoJsonFeedCrimeProvider implements CrimeDataProvider {
  readonly id = 'crime-feed';
  readonly kind = 'crime';
  constructor(private readonly url: string) {}

  async fetchZones({ signal }: ZoneQuery): Promise<AvoidanceZone[]> {
    return parseZones(await fetchJson(this.url, { signal }), this.id);
  }
}
