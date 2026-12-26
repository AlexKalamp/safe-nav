// Cuts an OpenStreetMap extract of Greece into the small street files the Worker serves.
// Needs osmium-tool. Usage: npx tsx scripts/build-street-data.ts greece.osm.pbf [output folder]
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { cellsForBox, helpFile, STREET_CITIES, type StreetKind } from '../server/src/streetCells';
import type { HelpKind, HelpPlace } from '../src/services/help';
import { UNLIT_HIGHWAYS } from '../src/services/overpass/queries';

const [source, output = 'dist/street-data'] = process.argv.slice(2);
if (!source) throw new Error('Give the path of an .osm.pbf file');

interface Feature {
  id: string;
  geometry: { type: 'Point'; coordinates: number[] } | { type: 'LineString'; coordinates: number[][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };
  properties: Record<string, string>;
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'street-data-'));
const osmium = (...args: string[]) => execFileSync('osmium', args, { stdio: ['ignore', 'ignore', 'inherit'] });
const unlitHighway = new RegExp(`^(${UNLIT_HIGHWAYS})$`);
const round = (n: number) => Number(n.toFixed(5));

const cells = new Map<string, string[]>();
// Every cell of a city gets a file, so a missing one means the data is not there.
for (const box of Object.values(STREET_CITIES)) {
  for (const kind of ['unlit', 'streets'] as StreetKind[]) for (const name of cellsForBox(kind, box)) cells.set(name, []);
}
for (const city of Object.keys(STREET_CITIES)) cells.set(helpFile(city), []);
const counts = { streets: 0, lit: 0, unlit: 0, places: 0, police: 0, hospital: 0, pharmacy: 0, station: 0 };

function helpKind(p: Record<string, string>): HelpKind | null {
  if (p.amenity === 'police' || p.amenity === 'hospital' || p.amenity === 'pharmacy') return p.amenity;
  return p.railway === 'station' && p.usage !== 'tourism' ? 'station' : null;
}

/** Many of these are drawn as buildings, so the middle of the outline stands for the place. */
function addHelp(kind: HelpKind, p: Record<string, string>, points: number[][], city: string) {
  const middle = (i: 0 | 1) => {
    const all = points.map((c) => c[i] ?? 0);
    return round((Math.min(...all) + Math.max(...all)) / 2);
  };
  const local = p.name ?? '';
  const place: HelpPlace = {
    kind,
    name: { en: p['name:en'] ?? p.int_name ?? local, el: p['name:el'] ?? local },
    coordinates: [middle(0), middle(1)],
    hours: p.opening_hours ?? '',
  };
  counts[kind]++;
  cells.get(helpFile(city))?.push(JSON.stringify(place));
}

function add({ id, geometry, properties: p }: Feature, seen: Set<string>, city: string) {
  // osmium numbers an area made from a closed way, such as a pedestrian square, twice the way's id.
  // Odd numbers are relations, which are not streets.
  const area = id.startsWith('a');
  const outline = geometry.type === 'Point' ? [geometry.coordinates] : geometry.type === 'LineString' ? geometry.coordinates : (geometry.coordinates[0]?.[0] ?? []);
  const kind = helpKind(p);
  // Closed ways come twice, as a line and as an area; relations only as an area.
  const helpId = `help ${area ? id : id.startsWith('w') ? `a${Number(id.slice(1)) * 2}` : id}`;
  if (kind && !seen.has(helpId)) {
    seen.add(helpId);
    addHelp(kind, p, outline, city);
  }
  const number = Number(id.slice(1)) / (area ? 2 : 1);
  if (!Number.isInteger(number)) return;
  const key = `${id.startsWith('n') ? 'n' : 'w'}${number}`;
  if (seen.has(key)) return;
  seen.add(key);
  const put = (names: string[] | null, element: object) => names?.forEach((name) => cells.get(name)?.push(JSON.stringify(element)));
  if (geometry.type === 'Point') {
    const [lng = 0, lat = 0] = geometry.coordinates;
    const tag = p.amenity ? 'amenity' : p.shop ? 'shop' : null;
    if (!tag) return;
    counts.places++;
    put(cellsForBox('streets', [lng, lat, lng, lat]), { type: 'node', id: number, lat: round(lat), lon: round(lng), tags: { [tag]: p[tag] } });
    return;
  }
  if (!p.highway) return;
  counts.streets++;
  if (p.lit === 'no') counts.unlit++;
  else if (p.lit) counts.lit++;
  const tags = { highway: p.highway, ...(p.lit && { lit: p.lit }) };
  const points = outline.map(([lng = 0, lat = 0]) => ({ lat: round(lat), lon: round(lng) }));
  // Streets reach past the edge of a city; the cells outside it have no file and are left out.
  const crossed = (kind: StreetKind) =>
    [...new Set(outline.flatMap((c, i, all) => {
      const before = all[Math.max(0, i - 1)] ?? c;
      return cellsForBox(kind, [Math.min(c[0]!, before[0]!), Math.min(c[1]!, before[1]!), Math.max(c[0]!, before[0]!), Math.max(c[1]!, before[1]!)]);
    }))];
  put(crossed('streets'), { type: 'way', id: number, tags, geometry: points });
  if (p.lit === 'no' && unlitHighway.test(p.highway)) {
    put(crossed('unlit'), { type: 'way', id: number, tags: { ...tags, ...(p.name && { name: p.name }) }, geometry: points });
  }
}

async function readCity(file: string, seen: Set<string>, city: string) {
  const child = spawn('osmium', ['export', file, '-c', path.join(work, 'export.json'), '-u', 'type_id', '-f', 'geojsonseq', '-x', 'print_record_separator=false', '--geometry-types=point,linestring,polygon'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const done = new Promise<void>((resolve, reject) => child.on('error', reject).on('close', (code) => (code ? reject(new Error(`osmium export: ${code}`)) : resolve())));
  for await (const line of createInterface({ input: child.stdout })) if (line) add(JSON.parse(line) as Feature, seen, city);
  await done;
}

async function main() {
  fs.writeFileSync(path.join(work, 'export.json'), JSON.stringify({ linear_tags: true, area_tags: false }));
  osmium('tags-filter', source!, 'w/highway', 'n/amenity', 'n/shop', 'wr/amenity=police,hospital,pharmacy', 'nwr/railway=station', '-o', path.join(work, 'all.osm.pbf'), '--overwrite');
  const seen = new Set<string>();
  // One city at a time: cutting them all at once needs more memory than a GitHub runner has.
  for (const [name, box] of Object.entries(STREET_CITIES)) {
    const city = path.join(work, `${name}.osm.pbf`);
    osmium('extract', '-b', box.join(','), '-o', city, path.join(work, 'all.osm.pbf'), '--overwrite');
    await readCity(city, seen, name);
    console.log(`${name}: ${seen.size} streets and places so far, ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
  }
  // An empty or cut-off extract must not replace good data.
  if (counts.streets < Number(process.env.MIN_STREETS ?? 50_000)) throw new Error(`Only ${counts.streets} streets found`);

  fs.rmSync(output, { recursive: true, force: true });
  let bytes = 0;
  let largest = 0;
  for (const [name, elements] of cells) {
    const file = path.join(output, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const text = elements.join(',');
    fs.writeFileSync(file, text);
    bytes += text.length;
    largest = Math.max(largest, text.length);
  }
  console.log({ ...counts, files: cells.size, megabytes: Math.round(bytes / 1e5) / 10, largestKb: Math.round(largest / 1000) });
}

void main()
  .finally(() => fs.rmSync(work, { recursive: true, force: true }))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
