// TUS Athlone International Arena (opened 2013 as the AIT International Arena).
//
// What is modelled, and where it comes from:
//   - Footprint: the Mappedin ground floor outline (points copied below, so the
//     floor plans sit exactly inside the shell).
//   - Hall: a stadium-shaped track hall under one shallow barrel-vault roof whose
//     eaves rise towards the rounded ends (aerial imagery, west-end photo).
//   - North side and both curved ends north of the stair cores: full-height
//     curtain wall (photos). South side and the south-west drum: grey render.
//   - West stair core: the tall verdigris-green blade wall with a raked top
//     (photo). East stair core: a white tower at the north-east (photo from
//     the outdoor track). Builder's sheet: stair cores 15 m, building 17.15 m.
//   - East block: a white rendered two-storey box with a long ribbon window on
//     its east face (photo from the outdoor track), flat roof.
//   - Link between hall and east block with rooftop plant (aerial).
// Guesses are marked "guess" where they are made. Every part is a closed
// volume and the hall walls run right up to the roof, so nothing is hollow.
// (For reference, the OPW open LiDAR flown in 2011, while the arena was being
// built, reads 11.4 m at the hall's north eave and 13.9 m at its highest, and
// 9.0 to 9.9 m over the link and the east block.)

import * as THREE from 'three';
import * as kit from '../kit.js';

const FLOOR_Y = [0, 4.8];

// ---- the hall's vault --------------------------------------------------------
// The hall is turned about 3 degrees off east-west. u runs along the ridge, v
// across the span (positive = south).
const AXIS = kit.frame([30, -32.6], THREE.MathUtils.degToRad(-3.2));
const HALF = 29.3; // half the span, wall to wall
const CROWN = 14.6; // roof surface on the ridge
const EAVE = 10.8; // roof surface over the long side walls
const SAG = CROWN - EAVE;
const RADIUS = (HALF * HALF + SAG * SAG) / (2 * SAG);
const roofAtV = (v) => {
  const d = Math.min(Math.abs(v), RADIUS * 0.9);
  return CROWN - (RADIUS - Math.sqrt(RADIUS * RADIUS - d * d));
};
/** The roof surface over a point, above the building's base. */
export const roofY = (x, z) => roofAtV(AXIS.l(x, z)[1]);

// Hall wall line, in the order of the Mappedin outline (walls face outwards).
const HALL = [
  [-17.2, -35.1], // 0  west doors
  [-16.9, -33.1], // 1  stair core, where the green blade meets the glazing
  [-22.9, -32.4], // 2  stair core, outer corner
  [-22.4, -27.6], // 3  start of the rendered drum
  [-19.8, -20.0], [-16.1, -14.3], [-8.6, -6.8], [-1.4, -3.5], [6.1, -1.8], [19.0, -2.7], [51.0, -4.4], [63.1, -5.9],
  [77.0, -6.8], // 12 south wall meets the link
  [80.5, -11.5], [83.6, -17], [85.7, -23], [86.8, -29], [86.8, -35], [85.2, -40.5], // east end, inside the link
  [81.0, -45.8], // 19 east stair core
  [75.4, -54.6], [73.6, -56.4], [71.5, -58.0], [69.4, -59.5], [66.9, -60.6], [62.0, -62.4], [56.8, -63.4],
  [7.1, -60.7], [0.1, -59.2], [-4.6, -56.8], [-6.8, -55.1], [-8.8, -53.5], [-10.7, -51.5], [-13.6, -47.6], [-15.5, -43.5],
  [-17.5, -37.5], // 35
];
const SOUTH_PORCH = [[51.0, -4.4], [51.6, 1.2], [61.7, 0.1], [63.1, -5.9]];
const LINK = [[77.0, -6.8], [86.3, -3.6], [99.2, -4.9], [93.0, -38.0], [82.0, -40.0]];
const EAST_CORE = [[81.0, -45.9], [92.2, -43.6], [90.5, -34.7], [79.3, -36.9]];
const EAST_BLOCK = [[99.6, -1.6], [126.3, -4.6], [121.4, -46.7], [92.1, -43.2]];
const ENTRANCE = [[99.6, -1.6], [100.1, 2.4], [109.6, 1.3], [109.2, -2.7]];

const LINK_H = 9.2;
const BLOCK_H = 11.5;
const CORE_H = 15;
const BLADE_TOP = 17.15;

const C = {
  roof: '#b3b9bf',
  fascia: '#434a52',
  ridge: '#e6eaed',
  glassTop: '#8db2cf',
  glassLow: '#3f607e',
  mullion: '#cdd4da',
  steel: '#eef1f4',
  blade: '#93c9bb',
  render: '#b6b7b3',
  renderLow: '#a5a7a3',
  white: '#f2f2ef',
  base: '#b8bcc0',
  frame: '#2e363d',
  plinth: '#8a8d90',
  paving: '#d9d5cb',
};

// ---- helpers this model needs that the kit does not have ----------------------
function densify(pts, max = 5) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * A run of wall along a polyline whose top (and bottom) may change from point
 * to point. With a draw function the whole run shares one painted texture,
 * `length` by (highest top - lowest bottom) metres, origin bottom left.
 */
function band(pts, topFn, botFn, paintOrMaterial, { ppm = 16 } = {}) {
  const tops = pts.map((p) => topFn(p[0], p[1]));
  const bots = pts.map((p) => botFn(p[0], p[1]));
  const lo = Math.min(...bots), hi = Math.max(...tops);
  let total = 0;
  const at = [0];
  for (let i = 0; i < pts.length - 1; i++) { total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); at.push(total); }
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    const k = pos.length / 3;
    pos.push(a[0], bots[i], a[1], b[0], bots[i + 1], b[1], b[0], tops[i + 1], b[1], a[0], tops[i], a[1]);
    for (let j = 0; j < 4; j++) nor.push(nx, 0, nz);
    const v = (y) => (y - lo) / (hi - lo);
    uv.push(at[i] / total, v(bots[i]), at[i + 1] / total, v(bots[i + 1]), at[i + 1] / total, v(tops[i + 1]), at[i] / total, v(tops[i]));
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const material = typeof paintOrMaterial === 'function'
    ? new THREE.MeshLambertMaterial({ map: kit.paint(total, hi - lo, paintOrMaterial, { ppm }), side: THREE.DoubleSide })
    : paintOrMaterial;
  return new THREE.Mesh(g, material);
}

/** Clip a polygon given in (u, v) to lo <= v <= hi. */
function clipV(poly, lo, hi) {
  const cut = (pts, keep, at) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ka = keep(a), kb = keep(b);
      if (ka) out.push(a);
      if (ka !== kb) { const t = (at - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, at]); }
    }
    return out;
  };
  let p = cut(poly, (q) => q[1] >= lo, lo);
  if (p.length >= 3) p = cut(p, (q) => q[1] <= hi, hi);
  return p.filter((q, i) => { const n = p[(i + 1) % p.length]; return Math.hypot(q[0] - n[0], q[1] - n[1]) > 0.01; });
}

/** The vault: the roof outline cut into strips across the span, each lifted onto the arc. */
function vault(ring, material, strips = 18) {
  const local = ring.map(([x, z]) => AXIS.l(x, z));
  const vs = local.map((p) => p[1]);
  const v0 = Math.min(...vs), v1 = Math.max(...vs);
  const tile = material.userData.tile || 1;
  const pos = [], uv = [], idx = [];
  for (let s = 0; s < strips; s++) {
    const piece = clipV(local, v0 + ((v1 - v0) * s) / strips, v0 + ((v1 - v0) * (s + 1)) / strips);
    if (piece.length < 3) continue;
    const contour = piece.map(([u, v]) => new THREE.Vector2(u, v));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    const base = pos.length / 3;
    for (const [u, v] of piece) {
      const [x, z] = AXIS.w(u, v);
      pos.push(x, roofAtV(v), z);
      uv.push(u / tile, v / tile);
    }
    for (const [i, j, k] of faces) {
      const a = piece[i], b = piece[j], c = piece[k];
      // (u, v) is a right-handed pair seen from below, so flip when the turn is positive
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (turn > 0) idx.push(base + i, base + k, base + j); else idx.push(base + i, base + j, base + k);
    }
  }
  return kit.mesh(pos, idx, material, { uvs: uv, flat: true });
}

function quad(p, material, uvs = [0, 0, 1, 0, 1, 1, 0, 1]) {
  // p = four [x, y, z] corners, counter-clockwise seen from the front
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

// ---- facade paintings ------------------------------------------------------------
function paintGlazing(g, w, h) {
  const d = kit.draw;
  d.glass(g, 0, 0, w, h, { top: C.glassTop, bottom: C.glassLow, glint: false });
  // the blue banked track shows through the lowest panes
  g.fillStyle = 'rgba(40, 88, 178, 0.5)';
  g.fillRect(0, 0.35, w, 1.75);
  const pw = 1.85, ph = 2.15;
  const r = kit.rng(11);
  for (let x = 0; x < w; x += pw) for (let y = 0.35; y < h; y += ph) {
    const v = r();
    if (v > 0.84) { g.fillStyle = 'rgba(12, 28, 48, 0.22)'; g.fillRect(x, y, pw, ph); }
    else if (v < 0.14) { g.fillStyle = 'rgba(255, 255, 255, 0.10)'; g.fillRect(x, y, pw, ph); }
  }
  // white steel behind the glass: columns and the truss line
  g.fillStyle = 'rgba(255, 255, 255, 0.30)';
  g.fillRect(0, 8.85, w, 0.22);
  for (let x = 3.7; x < w; x += 7.4) g.fillRect(x - 0.16, 0.35, 0.32, h);
  // curtain wall grid
  g.fillStyle = C.mullion;
  for (let x = 0; x < w; x += pw) g.fillRect(x - 0.035, 0.35, 0.07, h);
  for (let y = 0.35; y < h; y += ph) g.fillRect(0, y - 0.035, w, 0.07);
  g.fillStyle = C.steel;
  for (let x = 0; x < w; x += 7.4) g.fillRect(x - 0.09, 0.35, 0.18, h);
  d.fill(g, 0, 0, w, 0.35, C.plinth);
  // the west doors sit at the end of the run, beside the green blade
  d.fill(g, w - 2.5, 0.35, 2.5, 2.6, '#55606a');
  d.door(g, w - 2.3, 0.35, 2.0, 2.3, { leaves: 2 });
}

function paintRender(g, w, h) {
  const d = kit.draw;
  d.fill(g, 0, 0, w, h, C.render);
  d.fill(g, 0, 0, w, 4.6, C.renderLow);
  d.mottle(g, 0, 0, w, h, { amount: 0.014, cell: 1.6, seed: 9 });
  g.fillStyle = 'rgba(0,0,0,0.16)';
  g.fillRect(0, 4.57, w, 0.06);
  d.fill(g, 0, 0, w, 0.4, C.plinth);
  // warm-up track level: a ribbon of windows in groups (seen from inside in photos)
  for (let x = 12; x + 6.4 < w - 3; x += 9.3) d.window(g, x, 6.3, 6.4, 1.55, { cols: 4, frame: C.frame, fw: 0.08 });
  // high windows behind the seating, and the odd fire exit (guess)
  for (let x = 16.6; x + 2 < w - 3; x += 9.3) d.window(g, x, 2.75, 2.0, 0.95, { cols: 2, frame: C.frame, fw: 0.07 });
  for (const x of [34, 71, 104]) if (x + 2 < w) d.door(g, x, 0.4, 1.9, 2.25, { leaves: 2, solid: '#6f7a80' });
  // one high window and one small one where the drum starts, as in the photo
  d.window(g, 4.2, 9.0, 3.4, 1.4, { cols: 2, frame: C.frame });
  d.window(g, 5.6, 4.9, 1.5, 0.9, { frame: C.frame });
  g.fillStyle = 'rgba(70,74,78,0.75)';
  for (let x = 9.6; x < w; x += 18.6) g.fillRect(x, 0.4, 0.11, h);
}

function paintBlade(g, w, h) {
  const d = kit.draw;
  d.panels(g, 0, 0, w, h, { color: C.blade, pw: 3.2, ph: 0.52, joint: 'rgba(20,60,55,0.30)', jw: 0.03, vary: 0.012 });
  d.fill(g, 1.0, 4.2, 0.38, 7.6, '#27323a'); // the tall slot window
  d.fill(g, 0.5, 0, 1.5, 2.3, '#9aa1a6'); // plant door
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(0.5, 0, 1.5, 0.04);
}

function paintBladeReturn(g, w, h) {
  kit.draw.panels(g, 0, 0, w, h, { color: C.blade, pw: 3.2, ph: 0.52, joint: 'rgba(20,60,55,0.30)', jw: 0.03, vary: 0.012 });
}

function paintWhite(g, w, h) {
  const d = kit.draw;
  d.fill(g, 0, 0, w, h, C.white);
  d.mottle(g, 0, 0, w, h, { amount: 0.01, cell: 1.8, seed: 4 });
  d.fill(g, 0, h - 0.18, w, 0.18, '#c9cdd0'); // coping
  d.fill(g, 0, 0, w, 0.3, C.plinth);
}

function ribbon(g, x, y, w, h, bay = 5.2) {
  kit.draw.fill(g, x - 0.12, y - 0.12, w + 0.24, h + 0.24, C.frame);
  const n = Math.max(1, Math.round(w / bay));
  const bw = (w - (n - 1) * 0.45) / n;
  for (let i = 0; i < n; i++) kit.draw.window(g, x + i * (bw + 0.45), y, bw, h, { cols: 3, rows: 2, frame: C.frame, fw: 0.07, top: '#6f8fa6', bottom: '#33495b' });
}

function paintBlockEast(g, w, h) {
  const d = kit.draw;
  paintWhite(g, w, h);
  // grey panelled base with a recessed, lit entrance at its south end
  d.panels(g, w * 0.21, 0.3, w * 0.56, 3.3, { color: C.base, pw: 1.5, ph: 1.1 });
  d.fill(g, w * 0.21, 0.3, 6.2, 2.9, '#3a4148');
  d.door(g, w * 0.21 + 0.5, 0.3, 2.0, 2.35, { leaves: 2 });
  d.door(g, w * 0.21 + 3.4, 0.3, 2.0, 2.35, { leaves: 2 });
  // the long upper window of the gym
  ribbon(g, w * 0.1, 6.2, w * 0.78, 2.3);
}

function paintBlockSouth(g, w, h) {
  const d = kit.draw;
  paintWhite(g, w, h);
  ribbon(g, 11.2, 6.2, w - 13, 2.3);
  // doors beside the entrance tower (the outside door on the plan)
  d.fill(g, 10.6, 0.3, 4.2, 2.9, '#3a4148');
  d.door(g, 11.2, 0.3, 2.1, 2.4, { leaves: 2 });
  d.windowRow(g, 15.5, 1.0, w - 16.5, { ww: 1.8, wh: 1.7, pitch: 3.6, margin: 0.6, cols: 2, frame: C.frame });
}

function paintBlockNorth(g, w, h) {
  const d = kit.draw;
  paintWhite(g, w, h);
  d.door(g, 1.0, 0.3, 1.8, 2.3, { leaves: 2, solid: '#7b858b' });
  d.door(g, w - 2.6, 0.3, 1.8, 2.3, { leaves: 2, solid: '#7b858b' });
  d.windowRow(g, 4, 6.6, w - 8, { ww: 2.2, wh: 1.5, pitch: 5.2, cols: 2, frame: C.frame });
  d.louvres(g, w * 0.42, 1.2, 3.2, 1.8);
}

function paintLinkSouth(g, w, h) {
  const d = kit.draw;
  d.fill(g, 0, 0, w, h, C.render);
  d.mottle(g, 0, 0, w, h, { amount: 0.014, cell: 1.6, seed: 2 });
  d.fill(g, 0, h - 0.16, w, 0.16, '#8f9498');
  d.fill(g, 0, 0, w, 0.4, C.plinth);
  if (w > 6) {
    d.windowRow(g, 0, 5.6, w, { ww: 2.2, wh: 1.6, pitch: 4.4, margin: 1.4, cols: 2, frame: C.frame });
    d.windowRow(g, 0, 1.2, w, { ww: 2.2, wh: 1.6, pitch: 4.4, margin: 1.4, cols: 2, frame: C.frame });
  }
}

function paintCore(g, w, h) {
  const d = kit.draw;
  paintWhite(g, w, h);
  if (w > 8) {
    d.fill(g, w * 0.5 - 0.25, 3.4, 0.5, h - 5.4, '#27323a');
    d.door(g, w - 2.6, 0.3, 1.8, 2.3, { leaves: 2, solid: '#7b858b' });
  }
}

function paintEntrance(g, w, h, info) {
  const d = kit.draw;
  if (info.side === 'N') return false; // the back wall is the east block's own face
  if (w < 6) { // the short side walls: glass with a solid edge
    d.curtain(g, 0, 0, w, h, { pw: 1.3, ph: 2.1, mullion: C.mullion, top: C.glassTop, bottom: C.glassLow });
    d.fill(g, 0, 0, w, 0.25, C.plinth);
    return;
  }
  d.fill(g, 0, 0, w, h, C.white);
  d.curtain(g, 2.6, 0, w - 2.6, h - 1.3, { pw: 1.4, ph: 2.25, mullion: C.mullion, top: C.glassTop, bottom: C.glassLow });
  d.fill(g, 2.6, 2.75, w - 2.6, 0.55, '#27323a');
  d.text(g, 'International Arena', 2.6 + (w - 2.6) / 2, 2.88, 0.36, { color: '#ffffff', align: 'center', weight: 600 });
  d.door(g, 2.6 + (w - 2.6) / 2 - 1.9, 0.12, 3.8, 2.5, { leaves: 4 });
  d.fill(g, 0, h - 1.3, w, 1.3, '#27323a');
  d.text(g, 'TUS', 0.55, h - 1.02, 0.78, { color: '#ffffff', weight: 800, spacing: 0.02 });
  d.fill(g, 0, 0, w, 0.12, C.plinth);
}

// ---- the model ----------------------------------------------------------------------
function build() {
  const group = new THREE.Group();
  const add = (o) => { group.add(o); return o; };

  // -- hall walls
  const wallTop = (x, z) => roofY(x, z); // right up to the underside of the roof
  const ground = () => 0;
  const run = (from, to) => densify(HALL.slice(from, to + 1));
  // curtain wall: east stair core, round the north side, to the west doors
  add(band(densify([...HALL.slice(19), HALL[0]], 4), wallTop, ground, paintGlazing, { ppm: 16 }));
  // rendered drum and south wall
  add(band(run(3, 12), wallTop, ground, paintRender, { ppm: 14 }));
  // the hall's east end, seen above the link roof
  add(band(run(12, 19), wallTop, ground, (g, w, h) => kit.draw.seams(g, 0, 0, w, h, { color: '#c3c8cc', pitch: 0.6 }), { ppm: 12 }));
  // stair core at the west end: short return, then the blade
  add(band([HALL[0], HALL[1]], wallTop, ground, kit.mat.flat(C.blade)));
  add(band([HALL[2], HALL[3]], wallTop, ground, paintBladeReturn, { ppm: 16 }));

  // -- the green blade: north face of the west stair core, raked out and up
  {
    const a = HALL[1], b = HALL[2];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const n = [-d[1], d[0]]; // outwards (north)
    const rake = 2.4, thick = 1.3, innerTop = 15.3;
    const tip = [b[0] + d[0] * rake, b[1] + d[1] * rake];
    const material = new THREE.MeshLambertMaterial({ map: kit.paint(len + rake, BLADE_TOP, paintBlade, { ppm: 18 }), side: THREE.DoubleSide });
    const u = len / (len + rake), vIn = innerTop / BLADE_TOP;
    const face = (off) => [
      [a[0] + n[0] * off, 0, a[1] + n[1] * off], [b[0] + n[0] * off, 0, b[1] + n[1] * off],
      [tip[0] + n[0] * off, BLADE_TOP, tip[1] + n[1] * off], [a[0] + n[0] * off, innerTop, a[1] + n[1] * off],
    ];
    // stands proud of the roof edge, which stops against it
    const front = face(1.15), back = face(1.15 - thick);
    add(quad(front, material, [0, 0, u, 0, 1, 1, 0, vIn]));
    add(quad([back[1], back[0], back[3], back[2]], material, [u, 0, 0, 0, 0, vIn, 1, 1]));
    const edge = kit.mat.flat(kit.shade(C.blade, -0.06), { side: THREE.DoubleSide });
    add(quad([front[1], back[1], back[2], front[2]], edge)); // raked outer edge
    add(quad([front[3], front[2], back[2], back[3]], edge)); // top
    add(quad([back[0], front[0], front[3], back[3]], edge)); // inner edge, against the glazing
  }

  // -- roof: vault, fascia, ridge and rooflights
  const roofRing = kit.inset(HALL, -0.9);
  const roofMat = kit.mat.seam(C.roof, 0.6).clone();
  roofMat.side = THREE.DoubleSide;
  add(vault(roofRing, roofMat));
  const edge = densify([...roofRing, roofRing[0]], 4);
  add(band(edge, (x, z) => roofY(x, z) + 0.08, (x, z) => roofY(x, z) - 0.55, kit.mat.flat(C.fascia, { side: THREE.DoubleSide })));
  const rot = -AXIS.angle;
  {
    const [x, z] = AXIS.w(8, 0);
    add(kit.box(x, CROWN - 0.02, z, 84, 0.3, 1.1, kit.mat.flat(C.ridge), rot));
  }
  for (const u of [-28.4, -22.1, -8.1, -0.3, 7.5, 15.1, 29]) for (const v of [-2.7, 2.7]) {
    const [x, z] = AXIS.w(u, v);
    add(kit.box(x, roofAtV(v) - 0.05, z, 2.6, 0.32, 2.2, kit.mat.flat('#8fa3b3'), rot));
  }

  // -- small single-storey block on the south side
  add(kit.facades(SOUTH_PORCH, 0, 4.4, (g, w, h) => {
    kit.draw.fill(g, 0, 0, w, h, C.renderLow);
    kit.draw.fill(g, 0, h - 0.16, w, 0.16, '#8f9498');
    kit.draw.fill(g, 0, 0, w, 0.4, C.plinth);
    if (w > 8) { kit.draw.door(g, w / 2 - 1, 0.4, 2, 2.3, { leaves: 2 }); kit.draw.windowRow(g, 0, 1.3, w / 2 - 1.6, { ww: 1.6, wh: 1.4, count: 1, frame: C.frame }); }
  }, { ppm: 16 }));
  add(kit.cap(SOUTH_PORCH, 4.4, kit.mat.roof('#d3d5d2')));

  // -- link between hall and east block, with the plant on its roof
  add(kit.facades(LINK, 0, LINK_H, paintLinkSouth, { ppm: 14 }));
  add(kit.cap(LINK, LINK_H, kit.mat.roof('#c9ccc9')));
  add(kit.parapet(LINK, LINK_H, { height: 0.4, thickness: 0.3, material: kit.mat.flat('#9aa0a4') }));
  const plant = kit.mat.flat('#aab0b5');
  const tilt = THREE.MathUtils.degToRad(7);
  for (const [x, z, sx, sy, sz] of [[90, -14, 4.2, 1.7, 2.6], [89.5, -19.5, 3.2, 1.3, 3.4], [91, -25.5, 5, 2, 2.4], [88.5, -30.5, 2.4, 1.2, 2.4], [93.2, -9.5, 2.2, 1.1, 2.2]]) {
    add(kit.box(x, LINK_H, z, sx, sy, sz, plant, tilt));
  }
  add(kit.box(92.4, LINK_H, -33.5, 4.6, 0.25, 3, kit.mat.flat('#3d5f86'), tilt)); // solar panels

  // -- east stair core
  add(kit.facades(EAST_CORE, 0, CORE_H, paintCore, { ppm: 14 }));
  add(kit.cap(EAST_CORE, CORE_H, kit.mat.roof('#c9ccc9')));

  // -- east block
  add(kit.facades(EAST_BLOCK, 0, BLOCK_H, (g, w, h, info) => {
    if (info.side === 'E') paintBlockEast(g, w, h);
    else if (info.side === 'S') paintBlockSouth(g, w, h);
    else if (info.side === 'N') paintBlockNorth(g, w, h);
    else paintWhite(g, w, h);
  }, { ppm: 16 }));
  add(kit.cap(EAST_BLOCK, BLOCK_H - 0.5, kit.mat.roof('#e6e7e4')));
  add(kit.parapet(EAST_BLOCK, BLOCK_H - 0.5, { height: 0.5, thickness: 0.35, material: kit.mat.flat('#dfe1de') }));
  for (const [x, z, sx, sy, sz] of [[112, -14, 3.4, 1.2, 2.2], [106, -30, 2.6, 1.0, 2.6], [117, -36, 3.8, 1.3, 2.2]]) add(kit.box(x, BLOCK_H - 0.5, z, sx, sy, sz, plant, tilt));

  // -- main entrance tower on the south face of the east block (form is a guess)
  const ENTRANCE_H = 9.4;
  add(kit.facades(ENTRANCE, 0, ENTRANCE_H, paintEntrance, { ppm: 22 }));
  add(kit.cap(ENTRANCE, ENTRANCE_H, kit.mat.roof('#d3d5d2')));
  {
    // canopy over the doors
    const a = ENTRANCE[1], b = ENTRANCE[2];
    const mid = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 1.1];
    add(kit.beam(mid(0.3), mid(0.98), 2.95, 2.4, 0.22, kit.mat.flat('#3b424a')));
  }

  return group;
}

// Only what is fixed to the building; paving and planting belong to the campus ground.
function site() {
  const group = new THREE.Group();
  // steps and landing at the west doors
  const steps = kit.mat.flat('#c4c5c1');
  const [dx, dz] = [-18.9, -36.3];
  for (let i = 0; i < 3; i++) {
    const s = kit.box(dx - 1.6 - i * 0.45, 0, dz, 3.4 + i * 0.9, 0.36 - i * 0.12, 4.2 + i * 0.9, steps, THREE.MathUtils.degToRad(12));
    s.userData.castShadow = false;
    group.add(s);
  }
  return group;
}

export default {
  id: 'arena',
  /** Slab top of the ground floor and of Level 1 (warm-up track, gym, studios). */
  floorY: FLOOR_Y,
  floorH: 4.8,
  labelAt: [34, -32],
  build,
  site,
};
