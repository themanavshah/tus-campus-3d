// The ground. Inside the college it is drawn from the tracing in
// campus-ground-data.js: asphalt roads with kerbs and markings, zebra
// crossings, mini roundabouts, footpaths, plazas, car parks, railings and
// trees. Outside it the same visual language is drawn from OpenStreetMap at
// lower detail, with neighbouring buildings as flat footprints.
//
// Everything is modelled flat (y = 0 is the map) in world coordinates and
// merged into one mesh per material; the app lays the result over the terrain.

import * as THREE from 'three';
import * as kit from './kit.js';
import * as G from './campus-ground-data.js';

export const GROUND = {
  base: '#e6eadf',
  grass: '#c3dfa6',
  meadow: '#d3e4b8',
  wood: '#a9cf8f',
  pitch: '#9fd083',
  allWeather: '#79b56f',
  track: '#cf6f55',
  lanes: '#f3d9cf',
  water: '#a9d3ea',
  kerb: '#d2d4d1',
  asphalt: '#8f969d',
  worn: '#b9bdbf',
  white: '#ffffff',
  yellow: '#f0c23c',
  blue: '#3d7bd9',
  concrete: '#c9c8c2', // mid grey: a paler one burns out to white in the sun
  paving: '#dccdae',
  brick: '#5f5552',
  slab: '#7f8282',
  stone: '#aaa59a',
  step: '#8c8474',
  hedge: '#6f9f58',
  metal: '#2b2f33',
  net: '#51605a',
  glass: '#bcd6e6',
  house: '#d9d5cd',
  big: '#d3d6da',
};

// Layer heights on the flat map (metres). Stacked surfaces are at least 1 cm apart.
const Y = {
  base: -0.02, grass: 0.01, scrub: 0.02, wood: 0.03, water: 0.04, pitch: 0.05, kerb: 0.06, worn: 0.07,
  track: 0.07, pitchLine: 0.07, asphalt: 0.08, paint: 0.09, mark: 0.1, context: 0.12, paving: 0.13, path: 0.15, step: 0.17,
};

const UP = [0, 1, 0];

// ---------------------------------------------------------------------------
// Geometry batches: one per material, filled with plain triangles

class Batch {
  constructor() { this.p = []; this.n = []; }

  /** A triangle whose front faces along `n` (the winding is fixed up to suit). */
  tri(a, b, c, n) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    if (d < 0) this.p.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    else this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) this.n.push(n[0], n[1], n[2]);
  }

  quad(a, b, c, d, n) { this.tri(a, b, c, n); this.tri(a, c, d, n); }

  mesh(material, name, { cast = false } = {}) {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    const m = new THREE.Mesh(g, material);
    m.name = name;
    m.receiveShadow = true;
    m.castShadow = cast;
    return m;
  }
}

const open = (ring) => {
  const n = ring.length;
  return n > 1 && ring[0][0] === ring[n - 1][0] && ring[0][1] === ring[n - 1][1] ? ring.slice(0, -1) : ring;
};

/** Flat polygon (with optional holes) at height y. */
function top(b, ring, y, holes = []) {
  const pts = open(ring);
  if (pts.length < 3) return;
  const v = (r) => r.map(([x, z]) => new THREE.Vector2(x, z));
  const hs = holes.map(open);
  const all = pts.concat(...hs);
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(v(pts), hs.map(v))) {
    b.tri([all[i][0], y, all[i][1]], [all[j][0], y, all[j][1]], [all[k][0], y, all[k][1]], UP);
  }
}

/** Left and right edges of a polyline widened to `w`, with mitred joins. Left of a->b is (dz, -dx). */
function sides(pts, w) {
  const n = pts.length, h = w / 2, L = [], R = [];
  const closed = n > 2 && pts[0][0] === pts[n - 1][0] && pts[0][1] === pts[n - 1][1];
  const dir = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 2] : null;
    const next = i < n - 1 ? pts[i + 1] : closed ? pts[1] : null;
    const d1 = prev ? dir(prev, pts[i]) : dir(pts[i], next);
    const d2 = next ? dir(pts[i], next) : d1;
    let nx = d1[1] + d2[1], nz = -(d1[0] + d2[0]);
    const nl = Math.hypot(nx, nz);
    if (nl < 1e-6) { nx = d1[1]; nz = -d1[0]; } else { nx /= nl; nz /= nl; }
    const k = h / Math.max(0.45, nx * d1[1] - nz * d1[0]);
    L.push([pts[i][0] + nx * k, pts[i][1] + nz * k]);
    R.push([pts[i][0] - nx * k, pts[i][1] - nz * k]);
  }
  return [L, R];
}

/** Flat strip along a polyline. */
function strip(b, pts, w, y) {
  if (pts.length < 2) return;
  const [L, R] = sides(pts, w);
  for (let i = 0; i < pts.length - 1; i++) {
    b.quad([L[i][0], y, L[i][1]], [L[i + 1][0], y, L[i + 1][1]], [R[i + 1][0], y, R[i + 1][1]], [R[i][0], y, R[i][1]], UP);
  }
}

/** Vertical face from a to b between y0 and y1, facing `side` of a->b (1 = left, -1 = right). */
function face(b, a, c, y0, y1, side = 1) {
  const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
  if (l < 1e-4) return;
  b.quad([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], [(dz / l) * side, 0, (-dx / l) * side]);
}

/** Vertical faces round an outline, facing out. */
function skirt(b, ring, y0, y1) {
  const pts = open(ring);
  const side = kit.ringArea(pts) > 0 ? 1 : -1;
  // which way is "out" depends on the ring's winding: test one edge
  const [a, c] = [pts[0], pts[1]];
  const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const out = kit.pointInRing(mx + (dz / l) * 0.05, mz - (dx / l) * 0.05, pts) ? -1 : 1;
  void side;
  for (let i = 0; i < pts.length; i++) face(b, pts[i], pts[(i + 1) % pts.length], y0, y1, out);
}

/** A raised outline: top and sides. */
function prism(bTop, bSide, ring, y0, y1) {
  top(bTop, ring, y1);
  skirt(bSide, ring, y0, y1);
}

/** A raised strip along a polyline: top, both sides and the ends. */
function raised(bTop, bSide, pts, w, y0, y1) {
  if (pts.length < 2) return;
  strip(bTop, pts, w, y1);
  const [L, R] = sides(pts, w);
  for (let i = 0; i < pts.length - 1; i++) {
    face(bSide, L[i], L[i + 1], y0, y1, 1);
    face(bSide, R[i], R[i + 1], y0, y1, -1);
  }
  const e = pts.length - 1;
  face(bSide, R[0], L[0], y0, y1, 1);
  face(bSide, L[e], R[e], y0, y1, 1);
}

/** Box along the unit direction (ux, uz): half length hl, half width hw. */
function box(b, cx, cz, ux, uz, hl, hw, y0, y1) {
  const c = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => [cx + ux * s + uz * t, cz + uz * s - ux * t]);
  top(b, c, y1);
  skirt(b, c, y0, y1);
}

/** Flat disc. */
function disc(b, x, z, r, y, seg = 28) {
  const ring = [];
  for (let i = 0; i < seg; i++) ring.push([x + Math.cos((i / seg) * Math.PI * 2) * r, z + Math.sin((i / seg) * Math.PI * 2) * r]);
  for (let i = 0; i < seg; i++) b.tri([x, y, z], [ring[i][0], y, ring[i][1]], [ring[(i + 1) % seg][0], y, ring[(i + 1) % seg][1]], UP);
  return ring;
}

/** Walk a polyline in steps: calls fn(x, z, ux, uz, distance) every `step` metres from `start`. */
function along(pts, start, step, fn) {
  let d = start, run = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    for (; d <= run + len; d += step) fn(ax + ux * (d - run), az + uz * (d - run), ux, uz, d);
    run += len;
  }
  return run;
}

function distToLine(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** Split a polyline into the runs that lie outside every ring, cut cleanly at the ring edges. */
function clipOutside(flat, rings) {
  const pts = kit.toPts(flat);
  const boxes = rings.map((r) => kit.ringBounds(r));
  const inside = (x, z) => rings.some((r, i) => x >= boxes[i].x0 && x <= boxes[i].x1 && z >= boxes[i].z0 && z <= boxes[i].z1 && kit.pointInRing(x, z, r));
  const runs = [];
  let run = [];
  const end = () => { if (run.length > 1) runs.push(run); run = []; };
  let touched = false;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
    let was = inside(a[0], a[1]);
    if (!was) run.push(a); else touched = true;
    for (let k = 1; k <= n; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      const now = inside(p[0], p[1]);
      if (now !== was) {
        touched = true;
        const q = [a[0] + ((b[0] - a[0]) * (k - 0.5)) / n, a[1] + ((b[1] - a[1]) * (k - 0.5)) / n];
        if (now) { run.push(q); end(); } else run = [q];
      }
      was = now;
    }
  }
  if (!touched) return [flat];
  const last = pts[pts.length - 1];
  if (!inside(last[0], last[1])) run.push(last);
  end();
  return runs.map((r) => r.flat());
}

function pitchMarkings(b, pts) {
  // White lines for a four-cornered pitch: boundary, halfway line, centre circle.
  if (pts.length !== 4) return;
  const y = Y.pitchLine;
  const ins = kit.inset(pts, 2.5);
  strip(b, [...ins, ins[0]], 0.3, y);
  const e0 = Math.hypot(ins[1][0] - ins[0][0], ins[1][1] - ins[0][1]);
  const e1 = Math.hypot(ins[2][0] - ins[1][0], ins[2][1] - ins[1][1]);
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const [a, c] = e0 > e1 ? [mid(ins[0], ins[1]), mid(ins[2], ins[3])] : [mid(ins[1], ins[2]), mid(ins[3], ins[0])];
  strip(b, [a, c], 0.3, y);
  const m = mid(a, c);
  const circle = [];
  for (let i = 0; i <= 28; i++) circle.push([m[0] + Math.cos((i / 28) * Math.PI * 2) * 9.15, m[1] + Math.sin((i / 28) * Math.PI * 2) * 9.15]);
  strip(b, circle, 0.3, y);
}

// ---------------------------------------------------------------------------

export function buildGround(context, campus) {
  const group = new THREE.Group();
  group.name = 'ground';
  const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

  const B = {};
  const names = ['grass', 'scrub', 'wood', 'water', 'pitch', 'allWeather', 'track', 'lanes', 'kerb', 'asphalt', 'worn', 'white', 'yellow', 'blue',
    'concrete', 'paving', 'brick', 'slab', 'stone', 'step', 'hedge', 'metal', 'net', 'glass', 'house', 'big'];
  for (const n of names) B[n] = new Batch();

  // base
  // a plain square, with holes under any room sunk below the ground (the shape's y is -z, once it is laid flat)
  const plane = new THREE.Shape([new THREE.Vector2(-3000, -3000), new THREE.Vector2(3000, -3000), new THREE.Vector2(3000, 3000), new THREE.Vector2(-3000, 3000)]);
  for (const s of G.SUNK || []) {
    const sp = campus.buildings.find((b) => b.id === s.building)?.floors[s.floor]?.spaces.find((q) => q.n === s.space);
    if (!sp) continue;
    const f = sp.p[0], pts = [];
    for (let i = 0; i < f.length; i += 2) pts.push(new THREE.Vector2(f[i], -f[i + 1]));
    plane.holes.push(new THREE.Path(pts));
  }
  const base = new THREE.Mesh(new THREE.ShapeGeometry(plane), lambert(GROUND.base));
  base.rotation.x = -Math.PI / 2;
  base.position.y = Y.base;
  base.receiveShadow = true;
  base.name = 'base';
  group.add(base);

  const mapped = campus.buildings.flatMap((b) => b.floors[0].outline.map((poly) => kit.toPts(poly[0])));
  const inCore = (x, z) => kit.pointInRing(x, z, G.CORE);
  const centre = (flat) => { const b = kit.ringBounds(kit.toPts(flat)); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2]; };

  // ---- OpenStreetMap surroundings ----
  const by = (k) => context.areas.filter((a) => a.k === k);
  // inside the college the mapped lawns and car parks are replaced by the tracing
  const outside = (a) => !inCore(...centre(a.p));
  for (const a of by('grass').filter(outside)) top(B.grass, kit.toPts(a.p), Y.grass);
  for (const a of by('scrub')) top(B.scrub, kit.toPts(a.p), Y.scrub);
  for (const a of by('wood')) top(B.wood, kit.toPts(a.p), Y.wood);
  for (const a of [...by('parking'), ...by('paved')].filter(outside)) top(B.worn, kit.toPts(a.p), Y.worn);

  // the college lawn, with the mapped buildings cut out of it
  {
    const holes = mapped.filter((r) => r.every(([x, z]) => inCore(x, z)));
    const lawn = new Batch();
    top(lawn, G.CORE, Y.grass, holes);
    let area = 0;
    for (let i = 0; i < lawn.p.length; i += 9) {
      area += Math.abs((lawn.p[i + 3] - lawn.p[i]) * (lawn.p[i + 8] - lawn.p[i + 2]) - (lawn.p[i + 6] - lawn.p[i]) * (lawn.p[i + 5] - lawn.p[i + 2])) / 2;
    }
    const want = Math.abs(kit.ringArea(G.CORE)) - holes.reduce((s, h) => s + Math.abs(kit.ringArea(h)), 0);
    if (Math.abs(area - want) > want * 0.01) top(B.grass, G.CORE, Y.grass); // the cut-out failed: plain lawn
    else { B.grass.p.push(...lawn.p); B.grass.n.push(...lawn.n); }
  }

  // pitches (the all-weather one is traced, so its mapped twin is dropped)
  const pitches = by('pitch').concat(by('court')).filter((a) => !kit.pointInRing(...centre(a.p), G.ALL_WEATHER));
  for (const a of pitches) { top(B.pitch, kit.toPts(a.p), Y.pitch); pitchMarkings(B.white, kit.toPts(a.p)); }
  top(B.allWeather, G.ALL_WEATHER, Y.pitch);
  pitchMarkings(B.white, G.ALL_WEATHER);

  // athletics track: OSM gives the loop as a closed line
  for (const t of by('track').filter((a) => a.sport === 'running')) {
    const pts = kit.toPts(t.p);
    top(B.pitch, pts, Y.pitch - 0.01);
    strip(B.track, [...pts, pts[0]], 10, Y.track);
    for (let i = -3; i <= 3; i++) { const r = kit.inset(pts, i * 1.22); strip(B.lanes, [...r, r[0]], 0.08, Y.paint); }
  }

  for (const p of context.water) strip(B.water, kit.toPts(p), 3, Y.water);

  // public roads, and the mapped service roads and paths outside the college
  const cutRings = [G.CORE, ...mapped];
  const cut = (list) => list.flatMap((r) => (r.w <= 5 ? clipOutside(r.p, cutRings) : [r.p]).map((p) => ({ ...r, pts: kit.toPts(p) })));
  const osmRoads = cut(context.roads);
  const osmPaths = cut(context.paths);
  // kerbs only on the roads round the college: further out the roads are plain
  const near = (pts) => pts.some(([x, z]) => Math.abs(x) < 340 && Math.abs(z) < 320);
  for (const r of osmRoads) { if (near(r.pts)) strip(B.kerb, r.pts, r.w + 0.7, Y.kerb); strip(B.asphalt, r.pts, r.w, Y.asphalt); }
  for (const r of osmPaths) strip(B.paving, r.pts, r.w, Y.worn);
  for (const r of osmRoads.filter((x) => x.w >= 6.5)) {
    along(r.pts, 2, 6, (x, z, ux, uz) => box2(B.white, x, z, ux, uz, 1, 0.06, Y.mark));
  }

  // neighbouring buildings: flat footprints only, the college is the only 3D
  for (const b of context.buildings) top(b.k === 'big' || b.k === 'campus' ? B.big : B.house, kit.toPts(b.p), Y.context);

  // ---- the college, from the tracing ----
  const majors = context.roads.filter((r) => r.w >= 7.5).map((r) => ({ w: r.w, p: kit.toPts(r.p) }));

  for (const r of G.ROADS) { strip(B.kerb, r.p, r.w + 0.7, Y.kerb); strip(B.asphalt, r.p, r.w, Y.asphalt); }
  for (const a of G.ASPHALT) { strip(B.kerb, [...a, a[0]], 0.7, Y.kerb); top(B.asphalt, a, Y.asphalt); }
  for (const a of G.GRAVEL) top(B.worn, a, Y.worn);
  for (const t of G.TRACKS) strip(B.worn, t.p, t.w, Y.worn);
  for (const rb of G.ROUNDABOUTS) {
    disc(B.kerb, rb.at[0], rb.at[1], rb.r + 0.35, Y.kerb, 36);
    disc(B.asphalt, rb.at[0], rb.at[1], rb.r, Y.asphalt, 36);
    disc(B.white, rb.at[0], rb.at[1], rb.island, Y.mark, 20);
  }

  // centre lines: broken white, left out at junctions, roundabouts and crossings
  const nearJunction = (road, x, z) =>
    G.ROUNDABOUTS.some((rb) => Math.hypot(x - rb.at[0], z - rb.at[1]) < rb.r + 2.5) ||
    G.ZEBRAS.some((zb) => Math.hypot(x - zb.at[0], z - zb.at[1]) < zb.l / 2 + 2.2) ||
    G.RAMPS.some((rp) => Math.hypot(x - rp.at[0], z - rp.at[1]) < rp.l / 2 + 1.5) ||
    G.ROADS.some((o) => o !== road && distToLine(x, z, o.p) < o.w / 2 + 2) ||
    majors.some((o) => distToLine(x, z, o.p) < o.w / 2 + 2);
  for (const r of G.ROADS.filter((x) => x.line)) {
    along(r.p, 2, 6, (x, z, ux, uz) => { if (!nearJunction(r, x, z)) box2(B.white, x, z, ux, uz, 1, 0.06, Y.mark); });
  }

  // give-way lines where a road meets a roundabout, another campus road or a public road
  const giveWay = (road, pts) => {
    // pts runs from the junction end back into the road
    const [ex, ez] = pts[0];
    const rb = G.ROUNDABOUTS.find((o) => Math.hypot(ex - o.at[0], ez - o.at[1]) < 1);
    const other = G.ROADS.find((o) => o !== road && distToLine(ex, ez, o.p) < 1.2) || majors.find((o) => distToLine(ex, ez, o.p) < 1.5);
    if (!rb && !other) return;
    const clear = (x, z) => (rb ? Math.hypot(x - rb.at[0], z - rb.at[1]) - rb.r : distToLine(x, z, other.p) - other.w / 2) >= 0.5;
    let done = false;
    along(pts, 0.25, 0.25, (x, z, ux, uz) => {
      if (done || !clear(x, z)) return;
      done = true;
      // traffic arrives along (-ux, -uz) and keeps left: its lane is on the left of that heading
      const lx = -uz, lz = ux;
      for (let t = 0.35; t < road.w / 2 - 0.3; t += 0.9) box2(B.white, x + lx * (t + 0.3), z + lz * (t + 0.3), lx, lz, 0.3, 0.18, Y.mark);
    });
  };
  for (const r of G.ROADS) { giveWay(r, r.p); giveWay(r, [...r.p].reverse()); }

  // zebra crossings: stripes along the road, the full width of the carriageway
  for (const zb of G.ZEBRAS) {
    const l = Math.hypot(...zb.dir), ux = zb.dir[0] / l, uz = zb.dir[1] / l;
    const n = Math.floor((zb.w - 0.3) / 1);
    for (let i = 0; i < n; i++) {
      const t = (i - (n - 1) / 2) * 1;
      box2(B.white, zb.at[0] + uz * t, zb.at[1] - ux * t, ux, uz, zb.l / 2, 0.27, Y.mark);
    }
  }

  // speed ramps: a paler band with white arrow heads on both approaches
  for (const rp of G.RAMPS) {
    const l = Math.hypot(...rp.dir), ux = rp.dir[0] / l, uz = rp.dir[1] / l;
    box2(B.worn, rp.at[0], rp.at[1], ux, uz, rp.l / 2, rp.w / 2, Y.paint);
    for (const s of [-1, 1]) for (const t of [-rp.w / 4, rp.w / 4]) {
      const bx = rp.at[0] + ux * s * (rp.l / 2 - 0.1) + uz * t, bz = rp.at[1] + uz * s * (rp.l / 2 - 0.1) - ux * t;
      B.white.tri([bx + uz * 0.5, Y.mark, bz - ux * 0.5], [bx - uz * 0.5, Y.mark, bz + ux * 0.5], [bx - ux * s * 1.1, Y.mark, bz - uz * s * 1.1], UP);
    }
  }

  // parking bays
  for (const row of G.BAYS) {
    const dx = row.b[0] - row.a[0], dz = row.b[1] - row.a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
    const nx = uz * Math.sign(row.depth), nz = -ux * Math.sign(row.depth), d = Math.abs(row.depth);
    const at = (s, t) => [row.a[0] + ux * s + nx * t, row.a[1] + uz * s + nz * t];
    if (row.blue) {
      const q = [at(0.15, 0.1), at(len - 0.15, 0.1), at(len - 0.15, d - 0.1), at(0.15, d - 0.1)];
      B.blue.quad(...q.map(([x, z]) => [x, Y.paint, z]), UP);
    }
    for (let i = 0; i <= row.n; i++) strip(B.white, [at((len * i) / row.n, 0), at((len * i) / row.n, d)], 0.1, Y.mark);
  }

  // yellow hatched boxes
  // a yellow box with a cross through it
  for (const h of G.HATCH_X || []) {
    strip(B.yellow, [...h, h[0]], 0.14, Y.paving + 0.012);
    strip(B.yellow, [h[0], h[2]], 0.14, Y.paving + 0.012);
    strip(B.yellow, [h[1], h[3]], 0.14, Y.paving + 0.012);
  }
  for (const h of G.HATCH) {
    strip(B.yellow, [...h, h[0]], 0.12, Y.mark);
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const n = Math.max(3, Math.round(Math.hypot(h[1][0] - h[0][0], h[1][1] - h[0][1]) / 1.1));
    for (let i = 0; i < n; i++) strip(B.yellow, [lerp(h[0], h[1], i / n), lerp(h[3], h[2], (i + 1) / n)], 0.1, Y.mark);
  }

  // footpaths, aprons and plazas, each raised by a kerb
  for (const f of G.FOOTPATHS) { const b = f.brick ? B.brick : f.paved ? B.paving : B.concrete; raised(b, b, f.p, f.w, 0, Y.path); }
  for (const c of G.CONCRETE) prism(B.concrete, B.concrete, c, 0, Y.path);
  // a concrete margin round every college building, so that lawns and paving meet the walls cleanly
  for (const ring of mapped) {
    const line = kit.inset(ring, -0.35); // outwards from the wall, so that none of it shows indoors
    if (line.length > 2) raised(B.concrete, B.concrete, [...line, line[0]], 0.8, 0, Y.path);
  }
  for (const p of G.PAVING) prism(B.paving, B.paving, p, 0, Y.paving);
  for (const p of G.BRICK || []) prism(B.brick, B.brick, p, 0, Y.paving);
  for (const p of G.SLABS || []) prism(B.slab, B.slab, p, 0, Y.paving);
  // the square fountain: a stone kerb on a low platform, round a pool
  for (const f of G.FOUNTAINS || []) {
    const sq = (h) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => [f.at[0] + a * Math.cos(f.a) - b * Math.sin(f.a), f.at[1] + a * Math.sin(f.a) + b * Math.cos(f.a)]);
    prism(B.slab, B.stone, sq(f.s / 2 + 0.9), Y.paving, Y.paving + 0.16);
    const rim = sq(f.s / 2 - 0.2);
    raised(B.stone, B.stone, [...rim, rim[0], rim[1]], 0.4, Y.paving + 0.16, 0.75);
    prism(B.water, B.water, sq(f.s / 2 - 0.4), Y.paving + 0.16, 0.55);
  }
  for (const b of G.BENCHES || []) raised(B.stone, B.stone, [b.a, b.b], 0.55, 0, 0.48);
  for (const d of G.DISCS) {
    skirt(B.paving, disc(B.paving, d.at[0], d.at[1], d.r, Y.paving), 0, Y.paving);
    const seat = disc(B.concrete, d.at[0], d.at[1], 1.4, 0.45, 16);
    skirt(B.concrete, seat, 0, 0.45);
  }
  for (const s of G.STEPS) {
    for (let i = 0; i < s.n; i++) {
      strip(B.step, [[s.a[0] + s.step[0] * i, s.a[1] + s.step[1] * i], [s.b[0] + s.step[0] * i, s.b[1] + s.step[1] * i]], 0.14, Y.step);
    }
  }

  // planting beds: a low wall with shrubs
  for (const pl of G.PLANTERS) {
    skirt(B.concrete, pl.p, 0, pl.h);
    prism(B.hedge, B.hedge, pl.p, pl.h, pl.h + 0.3);
  }
  for (const h of G.HEDGES) raised(B.hedge, B.hedge, h.p, h.w, 0, h.h);

  // railings: posts and two rails
  for (const r of G.RAILINGS) {
    const total = along(r.p, 0, 1e9, () => {});
    const n = Math.max(1, Math.round(total / 1.6));
    along(r.p, 0, total / n - 1e-6, (x, z, ux, uz) => box(B.metal, x, z, ux, uz, 0.03, 0.03, 0, 1.1));
    for (let i = 0; i < r.p.length - 1; i++) {
      const [a, c] = [r.p[i], r.p[i + 1]];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len;
      // rails are cut every few metres so that they follow the ground
      const parts = Math.max(1, Math.round(len / 1.6));
      for (let k = 0; k < parts; k++) {
        const m = (k + 0.5) / parts;
        for (const y of [0.55, 1.06]) box(B.metal, a[0] + (c[0] - a[0]) * m, a[1] + (c[1] - a[1]) * m, ux, uz, len / parts / 2, 0.02, y, y + 0.045);
      }
    }
  }

  // ball-stop fences: posts, a top rail and netting
  for (const f of G.FENCES) {
    const line = f.closed ? [...f.p, f.p[0]] : f.p;
    const inGap = (x, z) => (f.gaps || []).some(([a, c]) => distToLine(x, z, [a, c]) < 0.2);
    for (let i = 0; i < line.length - 1; i++) {
      const [a, c] = [line[i], line[i + 1]];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len;
      const parts = Math.max(1, Math.round(len / 3));
      for (let k = 0; k < parts; k++) {
        const p = [a[0] + ((c[0] - a[0]) * k) / parts, a[1] + ((c[1] - a[1]) * k) / parts];
        const q = [a[0] + ((c[0] - a[0]) * (k + 1)) / parts, a[1] + ((c[1] - a[1]) * (k + 1)) / parts];
        if (inGap((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
        if (k % 2 === 0) box(B.metal, p[0], p[1], ux, uz, 0.05, 0.05, 0, f.h);
        box(B.metal, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ux, uz, len / parts / 2, 0.03, f.h - 0.06, f.h);
        face(B.net, p, q, 0.05, f.h - 0.06, 1);
      }
      box(B.metal, c[0], c[1], ux, uz, 0.05, 0.05, 0, f.h);
    }
  }

  // railing fences: posts, two rails and upright bars, with a pair of leaves at each gate
  const leaf = (h, x, z, ux, uz, len) => {
    // a gate leaf hung at (x, z), reaching `len` along (ux, uz)
    for (const d of [0.03, len - 0.03]) box(B.metal, x + ux * d, z + uz * d, ux, uz, 0.03, 0.03, 0.08, h);
    for (const [y0, y1] of [[0.08, 0.15], [0.92, 0.98], [h - 0.1, h - 0.03]]) box(B.metal, x + (ux * len) / 2, z + (uz * len) / 2, ux, uz, len / 2, 0.025, y0, y1);
    const n = Math.max(1, Math.round(len / 0.15));
    for (let k = 1; k < n; k++) box(B.metal, x + (ux * len * k) / n, z + (uz * len * k) / n, ux, uz, 0.012, 0.012, 0.15, h - 0.1);
  };
  for (const f of G.BAR_FENCES) {
    const { runs, gates } = G.fenceParts(f);
    for (const run of runs) {
      for (let i = 0; i < run.length - 1; i++) {
        const [a, c] = [run[i], run[i + 1]];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len;
        const panels = Math.max(1, Math.round(len / 2.4)), step = len / panels;
        for (let k = 0; k < panels; k++) {
          const x = a[0] + ux * step * k, z = a[1] + uz * step * k;
          box(B.metal, x, z, ux, uz, 0.035, 0.035, 0, f.h + 0.06);
          // rails are cut at every post so that they follow the ground
          for (const y of [0.12, f.h - 0.14]) box(B.metal, x + (ux * step) / 2, z + (uz * step) / 2, ux, uz, step / 2, 0.02, y, y + 0.05);
          const n = Math.max(1, Math.round(step / 0.15));
          for (let j = 1; j < n; j++) box(B.metal, x + (ux * step * j) / n, z + (uz * step * j) / n, ux, uz, 0.012, 0.012, 0.12, f.h);
        }
        box(B.metal, c[0], c[1], ux, uz, 0.035, 0.035, 0, f.h + 0.06);
      }
    }
    for (const g of gates) {
      for (const [hx, hz] of [g.a, g.b]) {
        box(B.metal, hx, hz, g.d[0], g.d[1], 0.08, 0.08, 0, f.h + 0.3);
        box(B.metal, hx, hz, g.d[0], g.d[1], 0.11, 0.11, f.h + 0.3, f.h + 0.36);
      }
      // open leaves fold right back, shut ones meet in the middle
      const len = g.w / 2 - 0.1;
      if (g.open) for (const [hx, hz] of [g.a, g.b]) leaf(f.h, hx + g.n[0] * 0.1, hz + g.n[1] * 0.1, g.n[0], g.n[1], len);
      else {
        leaf(f.h, g.a[0] + g.d[0] * 0.09, g.a[1] + g.d[1] * 0.09, g.d[0], g.d[1], len);
        leaf(f.h, g.b[0] - g.d[0] * 0.09, g.b[1] - g.d[1] * 0.09, -g.d[0], -g.d[1], len);
      }
    }
  }

  // bollard lights
  for (const [x, z] of G.BOLLARDS) { box(B.metal, x, z, 1, 0, 0.07, 0.07, 0, 0.85); box(B.white, x, z, 1, 0, 0.08, 0.08, 0.85, 1); }

  // bike stands and shelters
  const hoop = (x, z, ux, uz) => {
    box(B.metal, x - ux * 0.35, z - uz * 0.35, ux, uz, 0.025, 0.025, 0, 0.8);
    box(B.metal, x + ux * 0.35, z + uz * 0.35, ux, uz, 0.025, 0.025, 0, 0.8);
    box(B.metal, x, z, ux, uz, 0.375, 0.025, 0.76, 0.81);
  };
  for (const [x, z] of G.BIKE_STANDS) hoop(x, z, 1, 0);
  for (const sh of G.SHELTERS) {
    const c = sh.reduce((s, p) => [s[0] + p[0] / sh.length, s[1] + p[1] / sh.length], [0, 0]);
    for (const p of sh) box(B.metal, p[0] + (c[0] - p[0]) * 0.08, p[1] + (c[1] - p[1]) * 0.08, 1, 0, 0.05, 0.05, 0, 2.3);
    prism(B.glass, B.glass, sh, 2.3, 2.38);
    // hoops along the longer side
    const e0 = Math.hypot(sh[1][0] - sh[0][0], sh[1][1] - sh[0][1]), e1 = Math.hypot(sh[2][0] - sh[1][0], sh[2][1] - sh[1][1]);
    const [a, b2, across] = e0 >= e1 ? [sh[0], sh[1], sh[3]] : [sh[1], sh[2], sh[0]];
    const mx = (across[0] - a[0]) / 2, mz = (across[1] - a[1]) / 2;
    const al = Math.hypot(mx, mz) || 1;
    const n = Math.max(2, Math.floor(Math.max(e0, e1) / 1.2));
    for (let i = 1; i < n; i++) hoop(a[0] + ((b2[0] - a[0]) * i) / n + mx, a[1] + ((b2[1] - a[1]) * i) / n + mz, mx / al, mz / al);
  }

  // ---- meshes: one per material ----
  const mats = {
    grass: lambert(GROUND.grass), scrub: lambert(GROUND.meadow), wood: lambert(GROUND.wood), water: lambert(GROUND.water),
    pitch: lambert(GROUND.pitch), allWeather: lambert(GROUND.allWeather), track: lambert(GROUND.track), lanes: lambert(GROUND.lanes),
    kerb: lambert(GROUND.kerb), asphalt: lambert(GROUND.asphalt), worn: lambert(GROUND.worn), white: lambert(GROUND.white),
    yellow: lambert(GROUND.yellow), blue: lambert(GROUND.blue), concrete: lambert(GROUND.concrete), paving: lambert(GROUND.paving),
    brick: lambert(GROUND.brick), slab: lambert(GROUND.slab), stone: lambert(GROUND.stone),
    step: lambert(GROUND.step), hedge: lambert(GROUND.hedge), metal: lambert(GROUND.metal),
    net: lambert(GROUND.net, { transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
    glass: lambert(GROUND.glass, { transparent: true, opacity: 0.6 }),
    house: lambert(GROUND.house), big: lambert(GROUND.big),
  };
  const casts = new Set(['hedge', 'metal', 'concrete', 'stone']);
  for (const n of names) {
    const m = B[n].mesh(mats[n], n, { cast: casts.has(n) });
    if (m) group.add(m);
  }

  // the stone crescent: a broken ring on a round pedestal, on a square plinth
  for (const sc of G.SCULPTURES || []) {
    const stone = lambert('#b9b6ad');
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.6), lambert('#9c9a93'));
    plinth.position.set(sc.at[0], Y.paving + 0.04, sc.at[1]);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), stone);
    foot.position.set(sc.at[0], Y.paving + 0.3, sc.at[1]);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.2, 10, 24, Math.PI * 1.65), stone);
    ring.position.set(sc.at[0], Y.paving + 1.38, sc.at[1]);
    ring.rotation.set(0, sc.a || 0, Math.PI * 0.62);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 5), stone);
    fin.position.set(sc.at[0] - 0.55 * Math.cos(sc.a || 0), Y.paving + 1.7, sc.at[1] + 0.55 * Math.sin(sc.a || 0));
    fin.rotation.z = 1.1;
    for (const m of [plinth, foot, ring, fin]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  }

  // ---- trees: the traced college trees, mapped trees, tree rows and a scatter through the woods ----
  const spots = G.treeSpots();
  const r = kit.rng(42);
  const wild = [];
  for (const t of context.trees) wild.push([t[0], t[1], 6 + r() * 3]);
  for (const row of context.treeRows) along(kit.toPts(row), 0, 9, (x, z) => wild.push([x, z, 7 + r() * 3]));
  for (const area of [...by('wood'), ...by('scrub')]) {
    const pts = kit.toPts(area.p);
    const b = kit.ringBounds(pts);
    const want = Math.min(260, Math.round((b.w * b.d) / (area.k === 'wood' ? 150 : 420)));
    for (let i = 0, tries = 0; i < want && tries < want * 6; tries++) {
      const x = b.x0 + r() * b.w, z = b.z0 + r() * b.d;
      if (!kit.pointInRing(x, z, pts)) continue;
      wild.push([x, z, 7 + r() * 5]);
      i++;
    }
  }
  // lawns outside the college near it: a few specimen trees each (never on a pitch or the track)
  const sports = [...by('pitch'), ...by('court'), ...by('track')].map((a) => kit.toPts(a.p));
  for (const area of by('grass').filter(outside)) {
    const pts = kit.toPts(area.p);
    const b = kit.ringBounds(pts);
    if (b.x1 < -230 || b.x0 > 480 || b.z1 < -130 || b.z0 > 370) continue;
    const size = Math.abs(kit.ringArea(pts));
    if (size > 16000 || size < 120) continue;
    const want = Math.max(1, Math.round(size / 420));
    for (let i = 0, tries = 0; i < want && tries < want * 8; tries++) {
      const x = b.x0 + r() * b.w, z = b.z0 + r() * b.d;
      if (!kit.pointInRing(x, z, pts) || sports.some((sp) => kit.pointInRing(x, z, sp))) continue;
      wild.push([x, z, 5.5 + r() * 3.5]);
      i++;
    }
  }
  // scattered trees keep off the college, the roads, the paths and every building
  const flats = context.buildings.map((b) => kit.toPts(b.p)).map((p) => ({ p, b: kit.ringBounds(p) }));
  const lines = [...osmRoads, ...osmPaths].map((o) => ({ p: o.pts, w: o.w, b: kit.ringBounds(o.pts) }));
  for (const [x, z, h] of wild) {
    if (inCore(x, z) || mapped.some((f) => kit.pointInRing(x, z, f))) continue;
    if (flats.some((f) => x > f.b.x0 - 2 && x < f.b.x1 + 2 && z > f.b.z0 - 2 && z < f.b.z1 + 2 && (kit.pointInRing(x, z, f.p) || distToLine(x, z, [...f.p, f.p[0]]) < 2))) continue;
    if (lines.some((l) => x > l.b.x0 - 6 && x < l.b.x1 + 6 && z > l.b.z0 - 6 && z < l.b.z1 + 6 && distToLine(x, z, l.p) < l.w / 2 + 1.5)) continue;
    spots.push([x, z, h]);
  }
  group.add(buildTrees(spots));

  return group;
}

/** A flat painted rectangle along the unit direction (ux, uz). */
function box2(b, cx, cz, ux, uz, hl, hw, y) {
  const c = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => [cx + ux * s + uz * t, y, cz + uz * s - ux * t]);
  b.quad(c[0], c[1], c[2], c[3], UP);
}

/** Instanced low-poly trees. spots = [[x, z, height], ...] */
export function buildTrees(spots) {
  const group = new THREE.Group();
  group.name = 'trees';
  if (!spots.length) return group;
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1, 5);
  trunkGeo.translate(0, 0.5, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: '#8a7460' }), spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true }), spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const r = kit.rng(7);
  const greens = ['#8fbf6f', '#7fb265', '#9ac77a', '#74a85d', '#88b96a'];
  const c = new THREE.Color();
  spots.forEach(([x, z, h, kind], i) => {
    if (kind === 'cypress' || kind === 'conifer') {
      // a dark evergreen: a short trunk under a tall, narrow crown (an Italian cypress), or a broad cone
      const w = kind === 'cypress' ? h * 0.1 : h * 0.24;
      m.compose(p.set(x, 0, z), q.identity(), s.set(0.7, 0.4, 0.7));
      trunks.setMatrixAt(i, m);
      q.setFromEuler(new THREE.Euler(0, r() * Math.PI * 2, 0));
      m.compose(p.set(x, h * 0.5, z), q, s.set(w, h * 0.5, w));
      crowns.setMatrixAt(i, m);
      crowns.setColorAt(i, c.set(kind === 'cypress' ? '#3f6a3c' : '#4d7a48'));
      return;
    }
    const trunkH = h * 0.34;
    m.compose(p.set(x, 0, z), q.identity(), s.set(1, trunkH, 1));
    trunks.setMatrixAt(i, m);
    const rad = h * 0.33;
    q.setFromEuler(new THREE.Euler(r() * 0.4, r() * Math.PI * 2, r() * 0.4));
    m.compose(p.set(x, trunkH + rad * 0.78, z), q, s.set(rad, rad * 1.1, rad));
    crowns.setMatrixAt(i, m);
    crowns.setColorAt(i, c.set(greens[Math.floor(r() * greens.length)]));
  });
  trunks.castShadow = crowns.castShadow = true;
  crowns.receiveShadow = true;
  group.add(trunks, crowns);
  return group;
}
