// Converts the Mappedin MVF bundle (source/mappedin-mvf.zip) into the compact
// JSON the viewer loads: public/data/campus.json.
//
//   node scripts/build-data.mjs
//
// Coordinates are local metres from ORIGIN: x = east, z = south (three.js ground
// plane, so north is -z). Every polygon is a list of rings, a ring is a flat
// [x, z, x, z, ...] array without a repeated closing point.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ZIP = join(ROOT, 'source', 'mappedin-mvf.zip');
const OUT = join(ROOT, 'public', 'data', 'campus.json');

export const ORIGIN = { lat: 53.4185, lon: -7.905 };
const K_LAT = 110574;
const K_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

const r2 = (n) => Math.round(n * 100) / 100;
const project = ([lon, lat]) => [r2((lon - ORIGIN.lon) * K_LON), r2(-(lat - ORIGIN.lat) * K_LAT)];

// Mappedin floor stack name -> our id, display name and short code.
const BUILDINGS = {
  'Engineering Building': { id: 'engineering', name: 'Engineering Building', featured: true },
  'Athlone Main Building': { id: 'main', name: 'Main Building', featured: true },
  'International Sports Arena': { id: 'arena', name: 'International Arena', featured: true },
  'HTL Building': { id: 'htl', name: 'HTL Building' },
  'Nursing and Health Building': { id: 'nursing', name: 'Nursing and Health Building' },
  'MIRC Building': { id: 'mirc', name: 'MIRC Building' },
  'Trades Building & Research Hub': { id: 'trades', name: 'Trades Building and Research Hub' },
  'John McCormack Building': { id: 'mccormack', name: 'John McCormack Building' },
  'Mary Ward Centre for Science': { id: 'maryward', name: 'Mary Ward Centre for Science' },
  'Applied Polymer Technologies Building': { id: 'polymer', name: 'Applied Polymer Technologies' },
};

// Mary Ward Centre for Science is drawn at about 0.37 of its real size (its
// doors come out 0.43 m wide) and sits south-east of the real building.
const FIXES = {
  maryward: { scale: 2.7, dx: -8, dz: -13 },
};

const dir = mkdtempSync(join(tmpdir(), 'mvf-'));
execFileSync('unzip', ['-q', '-o', ZIP, '-d', dir]);
const read = (p) => JSON.parse(readFileSync(join(dir, p), 'utf8'));
const readFeatures = (p) => (existsSync(join(dir, p)) ? read(p).features : []);

const ring = (coords) => {
  const pts = coords.map(project);
  const [fx, fz] = pts[0];
  const [lx, lz] = pts[pts.length - 1];
  if (pts.length > 1 && fx === lx && fz === lz) pts.pop();
  return pts.flat();
};
const polygons = (geometry) =>
  (geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates]).map((poly) => poly.map(ring));

function ringArea(r) {
  let a = 0;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length;
    a += r[i] * r[j + 1] - r[j] * r[i + 1];
  }
  return a / 2;
}
function ringCentroid(r) {
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length;
    const f = r[i] * r[j + 1] - r[j] * r[i + 1];
    a += f; cx += (r[i] + r[j]) * f; cz += (r[i + 1] + r[j + 1]) * f;
  }
  if (Math.abs(a) < 1e-6) return [r[0], r[1]];
  return [r2(cx / (3 * a)), r2(cz / (3 * a))];
}

// ---- lookups ---------------------------------------------------------------
const styles = read('styles.json');
const styleOf = new Map();
for (const [name, s] of Object.entries(styles)) {
  for (const id of [...(s.polygons || []), ...(s.lineStrings || []), ...(s.points || [])]) {
    if (!name.startsWith('BuildingOutlines')) styleOf.set(id, name);
  }
}
const STYLE_KIND = { Rooms: 'room', Bathrooms: 'bath', InaccessibleRooms: 'closed', Hallways: 'hall', InaccessibleHallways: 'hall' };

const categories = new Map(read('category.json').map((c) => [c.id, c.name]));
const locations = read('location.json');
const spaceLocs = new Map();
for (const loc of locations) {
  for (const s of loc.spaces) {
    if (!spaceLocs.has(s.id)) spaceLocs.set(s.id, []);
    spaceLocs.get(s.id).push(loc);
  }
}
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();

const floorFeatures = new Map(read('floor.geojson').features.map((f) => [f.properties.id, f]));

// Nodes: only the ones connections point at.
const connections = read('connection.json');
const wantedNodes = new Set(connections.flatMap((c) => c.nodes));
const nodeInfo = new Map();
for (const n of read('node.geojson').features) {
  if (wantedNodes.has(n.properties.id)) {
    nodeInfo.set(n.properties.id, { floor: n.properties.floor, xz: project(n.geometry.coordinates) });
  }
}

// ---- walls with door gaps ----------------------------------------------------
function cutDoors(segments, doors) {
  // segments: [{ext, a:[x,z], b:[x,z]}], doors: [{a,b}] -> pieces with gaps
  const out = [];
  for (const seg of segments) {
    const dx = seg.b[0] - seg.a[0], dz = seg.b[1] - seg.a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const ux = dx / len, uz = dz / len;
    const cuts = [];
    for (const d of doors) {
      const t = [d.a, d.b].map((p) => {
        const px = p[0] - seg.a[0], pz = p[1] - seg.a[1];
        return { along: px * ux + pz * uz, off: Math.abs(px * -uz + pz * ux) };
      });
      if (t[0].off > 0.25 || t[1].off > 0.25) continue;
      const lo = Math.max(0, Math.min(t[0].along, t[1].along));
      const hi = Math.min(len, Math.max(t[0].along, t[1].along));
      if (hi - lo > 0.2) cuts.push([lo, hi]);
    }
    cuts.sort((p, q) => p[0] - q[0]);
    let at = 0;
    const push = (from, to) => {
      if (to - from < 0.05) return;
      out.push({
        ext: seg.ext,
        a: [r2(seg.a[0] + ux * from), r2(seg.a[1] + uz * from)],
        b: [r2(seg.a[0] + ux * to), r2(seg.a[1] + uz * to)],
      });
    };
    for (const [lo, hi] of cuts) {
      push(at, lo);
      at = Math.max(at, hi);
    }
    push(at, len);
  }
  return out;
}

// ---- floors --------------------------------------------------------------------
function buildFloor(floorId, level) {
  const feature = floorFeatures.get(floorId);
  const spaces = [];
  const pois = [];
  for (const f of readFeatures(`space/${floorId}.geojson`)) {
    const p = f.properties;
    const locs = spaceLocs.get(p.id) || [];
    const name = clean(locs[0]?.name || p.details?.name);
    if (f.geometry.type === 'Point') {
      if (name) pois.push({ id: p.id, n: name, at: project(f.geometry.coordinates) });
      continue;
    }
    let kind = STYLE_KIND[styleOf.get(p.id)] || 'room';
    if (p.kind === 'connection.stairs') kind = 'stairs';
    else if (p.kind === 'connection.elevator') kind = 'lift';
    else if (p.kind === 'void') kind = 'void';
    else if (p.kind === 'hallway') kind = 'hall';
    const poly = polygons(f.geometry)[0];
    const space = { id: p.id, k: kind, p: poly, c: ringCentroid(poly[0]), a: Math.round(Math.abs(ringArea(poly[0]))) };
    if (name) space.n = name;
    spaces.push(space);
  }

  const doors = readFeatures(`entrance/${floorId}.geojson`).map((f) => {
    const [a, b] = [f.geometry.coordinates[0], f.geometry.coordinates.at(-1)].map(project);
    return { ext: !!f.properties.isExterior, a, b };
  });
  const segments = [];
  for (const f of readFeatures(`obstruction/${floorId}.geojson`)) {
    const pts = f.geometry.coordinates.map(project);
    const ext = styleOf.get(f.properties.id) === 'ExteriorWalls' || !!f.properties.footprintComponent;
    for (let i = 0; i < pts.length - 1; i++) segments.push({ ext, a: pts[i], b: pts[i + 1] });
  }
  const walls = cutDoors(segments, doors);
  const windows = readFeatures(`window/${floorId}.geojson`).map((f) => f.geometry.coordinates.map(project).flat());

  const conns = [];
  for (const c of connections) {
    for (const n of c.nodes) {
      const info = nodeInfo.get(n);
      if (info?.floor === floorId && c.type !== 'door') conns.push({ t: c.type === 'elevator' ? 'lift' : 'stairs', at: info.xz, c: c.id });
    }
  }

  // Drop strays drawn far outside the floor outline.
  const outline = polygons(feature.geometry);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const poly of outline) for (let i = 0; i < poly[0].length; i += 2) {
    x0 = Math.min(x0, poly[0][i]); x1 = Math.max(x1, poly[0][i]);
    z0 = Math.min(z0, poly[0][i + 1]); z1 = Math.max(z1, poly[0][i + 1]);
  }
  const near = ([x, z]) => x > x0 - 30 && x < x1 + 30 && z > z0 - 30 && z < z1 + 30;
  const keep = (list, pick) => list.filter((item) => pick(item).every(near));
  const keptSpaces = keep(spaces, (s) => [s.c]);
  spaces.length = 0; spaces.push(...keptSpaces);
  const keptWalls = keep(walls, (w) => [w.a, w.b]);
  walls.length = 0; walls.push(...keptWalls);
  const keptDoors = keep(doors, (d) => [d.a, d.b]);
  doors.length = 0; doors.push(...keptDoors);

  return {
    id: floorId,
    name: feature.properties.name,
    level,
    outline,
    spaces,
    pois,
    walls: walls.map((w) => [w.ext ? 1 : 0, ...w.a, ...w.b]),
    doors: doors.map((d) => [d.ext ? 1 : 0, ...d.a, ...d.b]),
    windows,
    conns,
  };
}

const stacks = read('floorstack.json');
const buildings = [];
let outdoor = null;
const spaceHome = new Map(); // space id -> {b, f}

for (const stack of stacks) {
  if (stack.type === 'Outdoor') {
    const id = stack.floors[0];
    const pois = [];
    for (const f of readFeatures(`space/${id}.geojson`)) {
      if (f.geometry.type !== 'Point') continue;
      const loc = (spaceLocs.get(f.properties.id) || [])[0];
      if (loc) pois.push({ id: f.properties.id, n: clean(loc.name), d: clean(loc.description), at: project(f.geometry.coordinates) });
      spaceHome.set(f.properties.id, { b: null, f: 0 });
    }
    outdoor = { outline: polygons(floorFeatures.get(id).geometry), pois };
    continue;
  }
  const meta = BUILDINGS[stack.name];
  if (!meta) throw new Error(`Unknown building in floor stack: ${stack.name}`);
  const floors = stack.floors
    .map((fid) => ({ fid, level: floorFeatures.get(fid).properties.elevation }))
    .sort((a, b) => a.level - b.level)
    .map(({ fid, level }) => buildFloor(fid, level));
  floors.forEach((floor, i) => {
    for (const s of floor.spaces) spaceHome.set(s.id, { b: meta.id, f: i });
    for (const s of floor.pois) spaceHome.set(s.id, { b: meta.id, f: i });
  });
  // The source map draws some buildings at the wrong size or place. Checked
  // against door widths and aerial imagery, then corrected here.
  const fix = FIXES[meta.id];
  if (fix) {
    const g = floors[0].outline[0][0];
    let cx = 0, cz = 0;
    for (let i = 0; i < g.length; i += 2) { cx += g[i]; cz += g[i + 1]; }
    cx /= g.length / 2; cz /= g.length / 2;
    const fx = (x) => r2(cx + fix.dx + (x - cx) * fix.scale);
    const fz = (z) => r2(cz + fix.dz + (z - cz) * fix.scale);
    const flat = (arr, from = 0) => { for (let i = from; i < arr.length; i += 2) { arr[i] = fx(arr[i]); arr[i + 1] = fz(arr[i + 1]); } };
    for (const floor of floors) {
      for (const poly of floor.outline) for (const ring of poly) flat(ring);
      for (const sp of floor.spaces) { for (const ring of sp.p) flat(ring); flat(sp.c); sp.a = Math.round(sp.a * fix.scale * fix.scale); }
      for (const poi of floor.pois) flat(poi.at);
      for (const w of floor.walls) flat(w, 1);
      for (const d of floor.doors) flat(d, 1);
      for (const w of floor.windows) flat(w);
      for (const c of floor.conns) flat(c.at);
    }
  }
  // bounds from the ground outline
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const floor of floors) for (const poly of floor.outline) for (let i = 0; i < poly[0].length; i += 2) {
    minX = Math.min(minX, poly[0][i]); maxX = Math.max(maxX, poly[0][i]);
    minZ = Math.min(minZ, poly[0][i + 1]); maxZ = Math.max(maxZ, poly[0][i + 1]);
  }
  buildings.push({ ...meta, featured: !!meta.featured, bounds: [minX, minZ, maxX, maxZ], floors });
}

// Search index: every named location that sits in a space we kept.
const places = [];
for (const loc of locations) {
  const name = clean(loc.name);
  if (!name) continue;
  for (const s of loc.spaces) {
    const home = spaceHome.get(s.id);
    if (!home) continue;
    const place = { n: name, s: s.id, b: home.b, f: home.f };
    const cat = loc.categories.map((c) => categories.get(c)).filter(Boolean)[0];
    if (cat) place.cat = cat;
    const d = clean(loc.description);
    if (d) place.d = d;
    places.push(place);
  }
}
places.sort((a, b) => a.n.localeCompare(b.n, 'en', { numeric: true }));

const order = ['engineering', 'main', 'arena'];
buildings.sort((a, b) => (order.indexOf(a.id) + 99) % 99 - (order.indexOf(b.id) + 99) % 99 || a.name.localeCompare(b.name));

mkdirSync(dirname(OUT), { recursive: true });
const campus = { origin: ORIGIN, source: 'Mappedin public map "TUS Athlone Campus"', outdoor, buildings, places };
writeFileSync(OUT, JSON.stringify(campus));
rmSync(dir, { recursive: true, force: true });

const kb = Math.round(JSON.stringify(campus).length / 1024);
console.log(`campus.json  ${kb} kB  ${buildings.length} buildings  ${places.length} places`);
for (const b of buildings) {
  console.log(`  ${b.id.padEnd(12)} ${b.floors.map((f) => `${f.name}: ${f.spaces.length} spaces, ${f.walls.length} walls, ${f.doors.length} doors, ${f.conns.length} conns`).join(' | ')}`);
}
