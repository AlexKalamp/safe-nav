import type { BBox4 } from '../../types';

// Shared by the app and the proxy in server/, so the proxy never accepts raw Overpass queries.

export const UNLIT_HIGHWAYS = 'residential|living_street|unclassified|service|pedestrian|footway|path|steps';
export const MAX_UNLIT_WAYS = 150;
const MAX_BBOX_DEGREES = 0.27;
const MAX_LINES = 6;
export const MAX_LINE_POINTS = 60;
const GRID = 0.01;

const isNumber = (v: unknown, limit: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit;

/** Streets tagged `lit=no`. The box snaps outwards to a grid so nearby trips share cached data. */
export function unlitQuery(bbox: unknown): string {
  if (!Array.isArray(bbox) || bbox.length !== 4) throw new Error('Invalid bbox');
  const [w, s, e, n]: unknown[] = bbox;
  if (!isNumber(w, 180) || !isNumber(s, 90) || !isNumber(e, 180) || !isNumber(n, 90)) throw new Error('Invalid bbox');
  const down = (v: number) => (Math.floor(v / GRID) * GRID).toFixed(2);
  const up = (v: number) => (Math.ceil(v / GRID) * GRID).toFixed(2);
  const box: [string, string, string, string] = [down(s), down(w), up(n), up(e)];
  if (Number(box[3]) - Number(box[1]) > MAX_BBOX_DEGREES || Number(box[2]) - Number(box[0]) > MAX_BBOX_DEGREES) {
    throw new Error('Area too large for a lighting query');
  }
  return (
    `[out:json][timeout:10];way["highway"~"^(${UNLIT_HIGHWAYS})$"]["lit"="no"]` +
    `(${box.join(',')});out tags geom ${MAX_UNLIT_WAYS};`
  );
}

/** Streets along the given [lng, lat] lines, plus shops and amenities within 40 m. */
export function streetsQuery(lines: unknown): string {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > MAX_LINES) throw new Error('Invalid lines');
  const paths = lines.map((line: unknown) => {
    if (!Array.isArray(line) || line.length < 2 || line.length > MAX_LINE_POINTS) throw new Error('Invalid line');
    return line
      .map((point: unknown) => {
        if (!Array.isArray(point) || !isNumber(point[0], 180) || !isNumber(point[1], 90)) throw new Error('Invalid point');
        return `${point[1].toFixed(5)},${point[0].toFixed(5)}`;
      })
      .join(',');
  });
  const ways = paths.map((p) => `way(around:20,${p})["highway"];`).join('');
  const places = paths.map((p) => `node(around:40,${p})[~"^(amenity|shop)$"~"."];`).join('');
  return `[out:json][timeout:20];(${ways});out tags geom;(${places});out 600;`;
}

export type OverpassRequest =
  | { kind: 'unlit'; payload: { bbox: BBox4 } }
  | { kind: 'streets'; payload: { lines: number[][][] } };
