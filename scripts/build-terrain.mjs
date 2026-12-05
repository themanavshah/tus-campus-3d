// Builds the ground levels the viewer drapes the campus over:
// public/data/terrain.json (grid description, one ground level per building)
// and public/data/terrain.bin (the grid, Int16 centimetres above the datum).
//
//   node scripts/build-terrain.mjs
//
// Source: OPW LiDAR, 2 m bare-earth model (DTM), flown 2011, tiles OPW_1640
// and OPW_1610 from the Geological Survey Ireland open topographic data
// (source/lidar/*.zip). Contains Irish Public Sector Data (Geological Survey
// Ireland & the Office of Public Works) licensed under a Creative Commons
// Attribution 4.0 International (CC BY 4.0) licence.
//
// What the script does:
//   1. samples the DTM on a 5 m grid in scene metres (x east, z south);
//   2. fills gaps and smooths out survey noise;
//   3. gives each mapped building one flat ground level (the median ground
//      height round its outline) and flattens the ground to that level near
//      the building, blending back to the natural ground further out;
//   4. regrades the land that was rebuilt after the survey (REGRADE) as a
//      smooth surface between its edges and the buildings now on it;
//   5. eases the sharpest breaks of slope, so flat map layers drape cleanly;
//   6. fades the far edge to one level, so the map can end on a flat plane.
// Run it after build-data.mjs: it reads the building outlines from campus.json.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TILES = ['OPW_1640', 'OPW_1610'];
const CAMPUS = join(ROOT, 'public', 'data', 'campus.json');
const OUT_JSON = join(ROOT, 'public', 'data', 'terrain.json');
const OUT_BIN = join(ROOT, 'public', 'data', 'terrain.bin');

const ORIGIN = { lat: 53.4185, lon: -7.905 };
const K_LAT = 110574;
const K_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

// The grid. REAL is where the surveyed ground is used as it is; from there to
// the grid edge it fades to one level.
const STEP = 5;
const GRID = { x0: -480, z0: -440, x1: 680, z1: 580 };
const REAL = { x0: -320, z0: -280, x1: 520, z1: 420 };
const PAD_FLAT = 8; // metres round a building that are level with its floor
const PAD_BLEND = 34; // where the natural ground is back
const SMOOTH = 5; // metres, gaussian sigma
const DATUM_BUILDING = 'main'; // its ground floor is y = 0
const MAX_BEND = 0.24; // metres over one grid step, after easing
// Land reshaped since the 2011 survey: the survey still shows the old ground
// here, so it is replaced by a smooth surface between the zone's edges and
// the level of the building that now stands in it. Rings are [x, z] metres.
const REGRADE = [
  { name: 'Mary Ward Centre, its plaza and forecourt (built after the survey)', ring: [[-150, -44], [-28, -44], [-22, -20], [-40, 25], [-62, 60], [-150, 60]] },
];

// ---------------------------------------------------------------- projection
// Irish Transverse Mercator (EPSG:2157), GRS80.
const A = 6378137, F = 1 / 298.257222101, K0 = 0.99982;
const LAT0 = (53.5 * Math.PI) / 180, LON0 = (-8 * Math.PI) / 180, FE = 600000, FN = 750000;
const E2 = F * (2 - F), EP2 = E2 / (1 - E2);
const meridian = (p) => A * ((1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256) * p
  - ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * p)
  + ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * p)
  - ((35 * E2 ** 3) / 3072) * Math.sin(6 * p));
const M0 = meridian(LAT0);
function itm(x, z) {
  const p = ((ORIGIN.lat - z / K_LAT) * Math.PI) / 180;
  const l = ((ORIGIN.lon + x / K_LON) * Math.PI) / 180;
  const N = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = EP2 * Math.cos(p) ** 2, a = (l - LON0) * Math.cos(p);
  const east = FE + K0 * N * (a + ((1 - T + C) * a ** 3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * a ** 5) / 120);
  const north = FN + K0 * (meridian(p) - M0 + N * Math.tan(p) * ((a * a) / 2 + ((5 - T + 9 * C + 4 * C * C) * a ** 4) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * a ** 6) / 720));
  return [east, north];
}

// ---------------------------------------------------------------- GeoTIFF
// These tiles are plain TIFFs: little-endian, uncompressed, 32-bit float strips.
function readTiff(path) {
  const b = readFileSync(path);
  if (b.readUInt16LE(0) !== 0x4949 || b.readUInt16LE(2) !== 42) throw new Error(`${path}: not a little-endian TIFF`);
  const ifd = b.readUInt32LE(4);
  const tags = {};
  const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 11: 4, 12: 8 };
  for (let i = 0, n = b.readUInt16LE(ifd); i < n; i++) {
    const e = ifd + 2 + i * 12;
    const tag = b.readUInt16LE(e), type = b.readUInt16LE(e + 2), count = b.readUInt32LE(e + 4);
    const at = SIZE[type] * count <= 4 ? e + 8 : b.readUInt32LE(e + 8);
    const read = (k) => (type === 3 ? b.readUInt16LE(at + k * 2) : type === 4 ? b.readUInt32LE(at + k * 4) : type === 12 ? b.readDoubleLE(at + k * 8) : type === 11 ? b.readFloatLE(at + k * 4) : b[at + k]);
    tags[tag] = Array.from({ length: count }, (_, k) => read(k));
  }
  const width = tags[256][0], height = tags[257][0];
  if (tags[259][0] !== 1 || tags[258][0] !== 32 || tags[339][0] !== 3) throw new Error(`${path}: expected uncompressed float32`);
  const data = new Float32Array(width * height);
  let o = 0;
  tags[273].forEach((offset, s) => {
    for (let k = 0; k < tags[279][s]; k += 4) data[o++] = b.readFloatLE(offset + k);
  });
  const [, , , east, north] = tags[33922];
  const [dx, dy] = tags[33550];
  return { width, height, data, east, north, dx, dy };
}
function sample(t, e, n) {
  const c = (e - t.east) / t.dx - 0.5, r = (t.north - n) / t.dy - 0.5;
  const c0 = Math.floor(c), r0 = Math.floor(r);
  if (c0 < 0 || r0 < 0 || c0 + 1 >= t.width || r0 + 1 >= t.height) return NaN;
  const v = (rr, cc) => { const h = t.data[rr * t.width + cc]; return h < -1000 ? NaN : h; };
  const fc = c - c0, fr = r - r0;
  return v(r0, c0) * (1 - fc) * (1 - fr) + v(r0, c0 + 1) * fc * (1 - fr) + v(r0 + 1, c0) * (1 - fc) * fr + v(r0 + 1, c0 + 1) * fc * fr;
}

// ---------------------------------------------------------------- read
const tmp = mkdtempSync(join(tmpdir(), 'tus-lidar-'));
const tiles = TILES.map((name) => {
  execFileSync('unzip', ['-oq', join(ROOT, 'source', 'lidar', `${name}.zip`), `${name}_DTM.tif`, '-d', tmp]);
  return readTiff(join(tmp, `${name}_DTM.tif`));
});
rmSync(tmp, { recursive: true, force: true });
const ground = (x, z) => {
  const [e, n] = itm(x, z);
  for (const t of tiles) { const h = sample(t, e, n); if (!Number.isNaN(h)) return h; }
  return NaN;
};

const cols = Math.round((GRID.x1 - GRID.x0) / STEP) + 1, rows = Math.round((GRID.z1 - GRID.z0) / STEP) + 1;
const at = (c, r) => r * cols + c;
let grid = new Float64Array(cols * rows);
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  // average the four 2 m survey cells under each grid point
  const x = GRID.x0 + c * STEP, z = GRID.z0 + r * STEP;
  let sum = 0, n = 0;
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const h = ground(x + ox, z + oz); if (!Number.isNaN(h)) { sum += h; n++; } }
  grid[at(c, r)] = n ? sum / n : NaN;
}

// fill gaps (water, edges of the survey) from their neighbours
for (let pass = 0, missing = 1; missing && pass < 400; pass++) {
  missing = 0;
  const next = grid.slice();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!Number.isNaN(grid[at(c, r)])) continue;
    let sum = 0, n = 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc, rr = r + dr;
      if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
      const h = grid[at(cc, rr)];
      if (!Number.isNaN(h)) { sum += h; n++; }
    }
    if (n) next[at(c, r)] = sum / n; else missing++;
  }
  grid = next;
}

// smooth: separable gaussian
function blur(src, sigmaCells) {
  const radius = Math.ceil(sigmaCells * 3);
  const kernel = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigmaCells ** 2)));
  const pass = (input, horizontal) => {
    const out = new Float64Array(input.length);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let sum = 0, w = 0;
      for (let k = -radius; k <= radius; k++) {
        const cc = Math.min(cols - 1, Math.max(0, horizontal ? c + k : c)), rr = Math.min(rows - 1, Math.max(0, horizontal ? r : r + k));
        sum += input[at(cc, rr)] * kernel[k + radius];
        w += kernel[k + radius];
      }
      out[at(c, r)] = sum / w;
    }
    return out;
  };
  return pass(pass(src, true), false);
}
grid = blur(grid, SMOOTH / STEP);

const bilinear = (g, x, z) => {
  const c = Math.min(cols - 1.001, Math.max(0, (x - GRID.x0) / STEP)), r = Math.min(rows - 1.001, Math.max(0, (z - GRID.z0) / STEP));
  const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0;
  return g[at(c0, r0)] * (1 - fc) * (1 - fr) + g[at(c0 + 1, r0)] * fc * (1 - fr) + g[at(c0, r0 + 1)] * (1 - fc) * fr + g[at(c0 + 1, r0 + 1)] * fc * fr;
};

// ---------------------------------------------------------------- building levels
const campus = JSON.parse(readFileSync(CAMPUS, 'utf8'));
const ringsOf = (building) => building.floors[0].outline.map((poly) => {
  const flat = poly[0];
  const pts = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  return pts;
});
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const insideRing = (x, z, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};
const distanceToRing = (x, z, ring) => {
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};

const pads = campus.buildings.map((building) => {
  const rings = ringsOf(building);
  const levels = [];
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 0; k < n; k++) levels.push(bilinear(grid, ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n));
  }
  return { id: building.id, rings, bounds: building.bounds, level: median(levels) };
});
const datum = pads.find((p) => p.id === DATUM_BUILDING).level;

// flatten round each building, blend back to the natural ground
const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const shaped = grid.slice();
const pinned = new Uint8Array(cols * rows); // level ground beside a building: never eased
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const x = GRID.x0 + c * STEP, z = GRID.z0 + r * STEP;
  let weight = 0, level = 0, reach = 0, nearest = Infinity;
  for (const pad of pads) {
    const [bx0, bz0, bx1, bz1] = pad.bounds;
    if (x < bx0 - PAD_BLEND || x > bx1 + PAD_BLEND || z < bz0 - PAD_BLEND || z > bz1 + PAD_BLEND) continue;
    const d = pad.rings.some((ring) => insideRing(x, z, ring)) ? 0 : Math.min(...pad.rings.map((ring) => distanceToRing(x, z, ring)));
    const w = 1 - smooth((d - PAD_FLAT) / (PAD_BLEND - PAD_FLAT));
    if (w <= 0) continue;
    // the nearest building wins: at its walls the ground is exactly its level
    const share = w / (d + 0.5) ** 2;
    weight += share;
    level += share * pad.level;
    reach = Math.max(reach, w);
    nearest = Math.min(nearest, d);
  }
  if (weight > 0) shaped[at(c, r)] += reach * (level / weight - grid[at(c, r)]);
  if (nearest <= 7.5) pinned[at(c, r)] = 1; // every grid cell that touches a wall stays level
}

// regrade the rebuilt land: relax every free cell in the zone to the mean of
// its neighbours until the surface settles (a membrane between fixed edges)
const average = (g, c, r) => (g[at(c - 1, r)] + g[at(c + 1, r)] + g[at(c, r - 1)] + g[at(c, r + 1)]) / 4;
for (const zone of REGRADE) {
  const free = [];
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    if (!pinned[at(c, r)] && insideRing(GRID.x0 + c * STEP, GRID.z0 + r * STEP, zone.ring)) free.push([c, r]);
  }
  for (let pass = 0; pass < 4000; pass++) for (const [c, r] of free) shaped[at(c, r)] = average(shaped, c, r);
}

// ease the sharpest breaks of slope (bank tops and toes)
for (let pass = 0; pass < 400; pass++) {
  let worst = 0;
  const next = shaped.slice();
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    if (pinned[at(c, r)]) continue;
    const h = shaped[at(c, r)];
    const bend = Math.max(Math.abs(shaped[at(c - 1, r)] + shaped[at(c + 1, r)] - 2 * h), Math.abs(shaped[at(c, r - 1)] + shaped[at(c, r + 1)] - 2 * h));
    if (bend <= MAX_BEND) continue;
    worst = Math.max(worst, bend);
    next[at(c, r)] = h + 0.5 * (average(shaped, c, r) - h);
  }
  shaped.set(next);
  if (!worst) break;
}

// fade to one level between the surveyed area and the edge of the grid
const rim = [];
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (r === 0 || c === 0 || r === rows - 1 || c === cols - 1) rim.push(shaped[at(c, r)]);
const far = median(rim);
for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
  const x = GRID.x0 + c * STEP, z = GRID.z0 + r * STEP;
  const out = Math.max(REAL.x0 - x, x - REAL.x1, REAL.z0 - z, z - REAL.z1, 0);
  const reach = Math.min(REAL.x0 - GRID.x0, GRID.x1 - REAL.x1, REAL.z0 - GRID.z0, GRID.z1 - REAL.z1) - STEP;
  const k = smooth(out / reach);
  shaped[at(c, r)] += k * (far - shaped[at(c, r)]);
}

// ---------------------------------------------------------------- write
const bin = new Int16Array(cols * rows);
let lo = Infinity, hi = -Infinity, bend = 0;
for (let i = 0; i < bin.length; i++) {
  const h = shaped[i] - datum;
  bin[i] = Math.round(h * 100);
  lo = Math.min(lo, h); hi = Math.max(hi, h);
}
for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
  // how far the surface bends over one grid step: the draping error to expect
  const h = shaped[at(c, r)];
  bend = Math.max(bend, Math.abs(shaped[at(c - 1, r)] + shaped[at(c + 1, r)] - 2 * h), Math.abs(shaped[at(c, r - 1)] + shaped[at(c, r + 1)] - 2 * h));
}
writeFileSync(OUT_BIN, Buffer.from(bin.buffer));
const round = (n) => Math.round(n * 100) / 100;
writeFileSync(OUT_JSON, JSON.stringify({
  x0: GRID.x0, z0: GRID.z0, step: STEP, cols, rows,
  datum: round(datum), // metres above sea level (Malin Head) at y = 0
  far: round(far - datum),
  buildings: Object.fromEntries(pads.map((p) => [p.id, round(p.level - datum)])),
  credit: 'Ground levels: OPW LiDAR via Geological Survey Ireland (CC BY 4.0)',
}));
console.log(`terrain ${cols} x ${rows} at ${STEP} m, ${round(lo)} to ${round(hi)} m about the datum (${round(datum)} m above sea level)`);
console.log('building levels:', pads.map((p) => `${p.id} ${round(p.level - datum)}`).join(', '));
console.log(`largest bend over one ${STEP} m step: ${round(bend * 100)} cm`);
