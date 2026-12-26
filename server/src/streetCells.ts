import type { BBox4 } from '../../src/types';

// The grid of street files built by scripts/build-street-data.ts and read by the Worker. Each file
// holds comma-separated OpenStreetMap elements, so files can be joined without parsing them.

export type StreetKind = 'unlit' | 'streets';

/** Cities with their own street data: the city, and room around it for detours. */
export const STREET_CITIES: Record<string, BBox4> = {
  athens: [23.56, 37.81, 23.91, 38.14],
  thessaloniki: [22.81, 40.51, 23.06, 40.74],
  patras: [21.66, 38.15, 21.84, 38.35],
  heraklion: [25.04, 35.26, 25.22, 35.39],
  larissa: [22.34, 39.57, 22.5, 39.71],
  volos: [22.86, 39.29, 23.04, 39.44],
  rhodes: [28.15, 36.37, 28.29, 36.5],
  ioannina: [20.78, 39.6, 20.92, 39.73],
  chania: [23.94, 35.44, 24.11, 35.55],
  chalkida: [23.53, 38.4, 23.69, 38.52],
};

/** Unlit streets are few and looked up by area; all streets are many and looked up along routes. */
const CELLS_PER_DEGREE: Record<StreetKind, number> = { unlit: 20, streets: 100 };
/** About 45 m, so places beside a route in the next cell are included. */
const LINE_MARGIN = 0.0005;

/** One file per city: places to get help are few, and the nearest can be far away. */
export const helpFile = (city: string) => `help/${city}.txt`;
export const cityAt = (lng: number, lat: number): string | null =>
  Object.entries(STREET_CITIES).find(([, [w, s, e, n]]) => lng >= w && lng <= e && lat >= s && lat <= n)?.[0] ?? null;

export const isCovered = ([w, s, e, n]: BBox4): boolean =>
  Object.values(STREET_CITIES).some((c) => w >= c[0] && s >= c[1] && e <= c[2] && n <= c[3]);

export function cellsForBox(kind: StreetKind, [w, s, e, n]: BBox4): string[] {
  const per = CELLS_PER_DEGREE[kind];
  const names: string[] = [];
  for (let x = Math.floor(w * per); x <= Math.floor(e * per); x++) {
    for (let y = Math.floor(s * per); y <= Math.floor(n * per); y++) names.push(`${kind}/${x}_${y}.txt`);
  }
  return names;
}

const boxOf = (a: number[], b: number[], margin: number): BBox4 => [
  Math.min(a[0] ?? 0, b[0] ?? 0) - margin,
  Math.min(a[1] ?? 0, b[1] ?? 0) - margin,
  Math.max(a[0] ?? 0, b[0] ?? 0) + margin,
  Math.max(a[1] ?? 0, b[1] ?? 0) + margin,
];

/** Cells the lines pass through, or null when part of a line is outside every city. */
export function cellsForLines(kind: StreetKind, lines: number[][][], margin = LINE_MARGIN): string[] | null {
  const names = new Set<string>();
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      const box = boxOf(line[Math.max(0, i - 1)] ?? [], line[i] ?? [], margin);
      if (!isCovered(box)) return null;
      for (const name of cellsForBox(kind, box)) names.add(name);
    }
  }
  return [...names];
}
