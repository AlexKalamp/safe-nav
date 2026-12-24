import { fetchJson } from '../http';
import { parseZones } from './parseZones';
import type { AvoidanceZone, CrimeDataProvider, ZoneQuery } from './types';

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
