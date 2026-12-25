import type { Translate } from '../../i18n';
import type { AvoidanceZone } from './types';

const MAX_NAMES = 3;

/**
 * Says in words why each zone is flagged, one line per reason: crime areas one by one with their
 * score and source, spots with reported crimes by name, then areas the user marked and unlit streets, each counted together. Used to explain what a route avoids or passes through.
 */
export function describeZones(zones: AvoidanceZone[], t: Translate): string[] {
  const lines: string[] = [];
  const crime = zones
    .filter((z) => z.properties.crimeScore !== null)
    .sort((a, b) => (b.properties.crimeScore ?? 0) - (a.properties.crimeScore ?? 0));
  const seen = new Set<string>();
  for (const { properties: p } of crime) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    const params = { name: p.name || t('unnamedArea'), score: p.crimeScore ?? 0, source: p.source };
    lines.push(t(p.source ? 'reasonCrimeSource' : 'reasonCrime', params));
  }

  const spots = zones.flatMap(({ properties: p }) => (p.incident ? [t('reasonIncident', { place: p.name, type: t(`incident.${p.incident}`).toLowerCase() })] : []));
  lines.push(...new Set(spots));

  const marked = zones.filter((z) => z.properties.marked).length;
  if (marked > 0) lines.push(marked === 1 ? t('reasonMarkedOne') : t('reasonMarkedMany', { n: marked }));

  // One street is often several OpenStreetMap ways, so streets are counted by name.
  const unlit = zones.filter((z) => z.properties.crimeScore === null && z.properties.poorLighting);
  if (unlit.length > 0) {
    const named = [...new Set(unlit.map((z) => z.properties.name).filter(Boolean))];
    const unnamed = new Set(unlit.filter((z) => !z.properties.name).map((z) => z.properties.id)).size;
    const count = named.length + unnamed;
    let line = count === 1 ? t('reasonUnlitOne') : t('reasonUnlitMany', { n: count });
    if (named.length > 0) {
      const shown = named.slice(0, MAX_NAMES).join(', ');
      const more = count - Math.min(named.length, MAX_NAMES);
      line += `: ${more > 0 ? t('andMore', { names: shown, n: more }) : shown}`;
    }
    lines.push(line);
  }
  return lines;
}

/** Zones the `other` route passes through that `route` does not. */
export const avoidedZones = (route: { crossedZones: AvoidanceZone[] }, other: { crossedZones: AvoidanceZone[] }) => {
  const ids = new Set(route.crossedZones.map((z) => z.properties.id));
  return other.crossedZones.filter((z) => !ids.has(z.properties.id));
};
