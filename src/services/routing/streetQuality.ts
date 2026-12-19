import type { LineString, Position } from 'geojson';
import type { OverpassElement } from '../overpass/client';
import { MAX_LINE_POINTS } from '../overpass/queries';
import type { StreetQuality } from './types';

const SAMPLE_M = 30;
const MAX_SAMPLES = 150;
const STREET_M = 18;
const PLACE_M = 40;
const M_PER_DEGREE = 111_320;

const LIT = new Set(['yes', '24/7', 'automatic', 'sunset-sunrise', 'limited', 'interval', 'dusk-dawn']);
const UNLIT = new Set(['no', 'disused']);
const MAIN_ROAD = /^(primary|secondary|tertiary|trunk)(_link)?$/;

type Point = [x: number, y: number];
interface Street {
  points: Point[];
  lit: boolean | null;
  main: boolean;
}

/** Evenly spaced points, always including both ends. */
function resample(points: Point[], spacing: number, max: number): Point[] {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const count = Math.max(2, Math.min(max, Math.ceil(total / spacing) + 1));
  const result: Point[] = [];
  let segment = 0;
  let before = 0;
  for (let i = 0; i < count; i++) {
    const target = (total * i) / (count - 1);
    while (segment < lengths.length - 1 && before + lengths[segment]! < target) before += lengths[segment++]!;
    const a = points[segment]!;
    const b = points[segment + 1] ?? a;
    const share = lengths[segment] ? Math.min(1, (target - before) / lengths[segment]!) : 0;
    result.push([a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]);
  }
  return result;
}

function distanceToStreet([x, y]: Point, points: Point[]): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lengthSquared)) : 0;
    best = Math.min(best, Math.hypot(x - ax - along * dx, y - ay - along * dy));
  }
  return best;
}

/** Flat metres around the route's start. Accurate enough at walking distances. */
function projector(origin: Position) {
  const scale = Math.cos(((origin[1] ?? 0) * Math.PI) / 180) * M_PER_DEGREE;
  return {
    to: (lng: number, lat: number): Point => [lng * scale, lat * M_PER_DEGREE],
    from: ([x, y]: Point): Position => [x / scale, y / M_PER_DEGREE],
  };
}

/** Thins a route to the size the street query accepts. */
export function toQueryLine({ coordinates }: LineString): number[][] {
  const { to, from } = projector(coordinates[0] ?? [0, 0]);
  return resample(coordinates.map((c) => to(c[0] ?? 0, c[1] ?? 0)), 40, MAX_LINE_POINTS).map(from);
}

export function rateStreets({ coordinates }: LineString, elements: OverpassElement[]): StreetQuality {
  const { to } = projector(coordinates[0] ?? [0, 0]);
  const samples = resample(coordinates.map((c) => to(c[0] ?? 0, c[1] ?? 0)), SAMPLE_M, MAX_SAMPLES);
  const streets: Street[] = [];
  const places: Point[] = [];
  for (const { tags, geometry, lat, lon } of elements) {
    if (geometry && tags.highway) {
      const value = tags.lit ?? '';
      streets.push({
        points: geometry.map((p) => to(p.lon, p.lat)),
        lit: LIT.has(value) ? true : UNLIT.has(value) ? false : null,
        main: MAIN_ROAD.test(tags.highway),
      });
    } else if (lat !== undefined && lon !== undefined) {
      places.push(to(lon, lat));
    }
  }

  let lit = 0;
  let unlit = 0;
  let mainRoad = 0;
  for (const sample of samples) {
    const near = streets.filter((s) => distanceToStreet(sample, s.points) <= STREET_M);
    // A lit street next to an unlit footpath still lights it.
    if (near.some((s) => s.lit === true)) lit += 1;
    else if (near.some((s) => s.lit === false)) unlit += 1;
    if (near.some((s) => s.main)) mainRoad += 1;
  }
  const n = samples.length;
  const nearby = places.filter((p) => samples.some((s) => Math.hypot(p[0] - s[0], p[1] - s[1]) <= PLACE_M)).length;
  const shares = { lit: lit / n, unlit: unlit / n, mainRoad: mainRoad / n };
  return {
    ...shares,
    unknown: (n - lit - unlit) / n,
    places: nearby,
    // Known lighting matters most. Main roads and nearby places stand in for it where untagged.
    score: 0.5 * shares.lit - 0.4 * shares.unlit + 0.25 * shares.mainRoad + 0.25 * Math.min(1, nearby / n),
  };
}
