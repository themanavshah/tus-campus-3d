// Engineering Building (the Engineering and Informatics Building, McCullough
// Mulvin Architects, 2010).
//
// Six bars of pale grey blockwork run east to west off a north-south spine.
// East of the spine the bars read as six three-storey blocks on one building
// line, separated by three glazed atria and two open courts; west of it they
// are five open courtyards. One metal roof slopes down from the east front to
// the lower laboratory end on the west. Windows are dark framed and scattered
// irregularly; the main entrance is a double-height porch cut into the fourth
// block (W) with a timber soffit and a yellow panel.
//
// Heights are from the OPW open LiDAR (2 m grid, 2011): the roof is 13.5 m at
// the east front and falls evenly to about 7.5 m at the west end; the two east
// courts and the five west courtyards read as open to the sky; a raised strip
// (about 12 m) runs along the spine and each block but one has a stair head
// of about 14 m. Nothing is left hollow: every block, wing and the spine has
// a lining just inside its walls, the atria are real glass with galleries
// behind, and the east courts are closed on the building line by a glass
// screen behind the fins.
//
// Everything is laid out in a local frame that follows the east facade:
//   u = metres north from the south wall, v = metres west from the east front.

import * as THREE from 'three';
import * as kit from '../kit.js';

// ---- frame ---------------------------------------------------------------
const O = [-91.2, -57.5]; // south-east corner
const UN = [-0.03135, -0.99951]; // u axis (north along the east facade)
const VN = [-0.99951, 0.03135]; // v axis (west)
const ROT = 0.03136; // box rotation that lines x up with east-west
const P = (u, v) => [O[0] + u * UN[0] + v * VN[0], O[1] + u * UN[1] + v * VN[1]];

// ---- heights ---------------------------------------------------------------
const FLOOR_Y = [0, 4.1, 8.2];
const H_EAST = 13.5;
const H_WEST = 7.4;
const DEPTH = 56.2;
const H = (v) => H_EAST - ((H_EAST - H_WEST) * Math.max(0, Math.min(DEPTH, v))) / DEPTH;

// ---- plan ----------------------------------------------------------------------
const SPINE = [20.8, 23.6]; // v range of the circulation spine
const WEST_END = 55.2;
const SOUTH = 0.15;
// east blocks (u ranges), named as the room prefixes
const BLOCKS = [[SOUTH, 12.5], [19.3, 31.5], [38.7, 51.0], [57.7, 69.9], [77.0, 89.2], [96.2, 108.4]];
const ATRIA = [[12.5, 19.3], [51.0, 57.7], [89.2, 96.2]]; // glazed, roofed
const COURTS_E = [[31.5, 38.7], [69.9, 77.0]]; // open to the sky
// west wings and the courtyards between them
const WINGS = [[SOUTH, 14.4], [19.5, 33.5], [38.8, 52.7], [58.0, 71.7], [77.0, 91.0], [96.2, 110.5]];
const COURTS_W = [[14.4, 19.5], [33.5, 38.8], [52.7, 58.0], [71.7, 77.0], [91.0, 96.2]];
const NORTH_E = 108.4; // north wall east of the spine
const NORTH_W = 110.5; // and west of it
const BAY = 6.2; // projecting bay at the west end of each wing (u width), 1 m deep
const PORCH = { u0: 38.7, u1: 51.0, depth: 6.2, top: 7.8 };

// ---- colours ---------------------------------------------------------------------
const BLOCK = '#d5d4d0';
const MORTAR = '#c3c1bc';
const TRIM = '#f5f5f2';
const FRAME = '#22262b';
const MINT = '#b4d5d0';
const GLASS_TOP = '#48667f';
const GLASS_LOW = '#1b2a39';
const CURTAIN_TOP = '#86b6da';
const CURTAIN_LOW = '#2d5677';
const ROOF = '#ecece9';
const PLANT = '#a3a7aa';
const STEEL = '#1e2125';
const TIMBER = '#c58b4b';
const YELLOW = '#f2d21f';
const WHITE = '#f3f2ee';
const TURF = '#93ab6c';
const PAVING = '#d9d6ce';

const PPM = 18;

// ---- geometry helpers -----------------------------------------------------------------
/** Painted wall between local points a and b whose top follows the roof slope. */
function slopeWall(a, b, drawFn, { y0 = 0, ya = H(a[1]), yb = H(b[1]), ppm = PPM } = {}) {
  const A = P(a[0], a[1]), B = P(b[0], b[1]);
  const w = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const h = Math.max(ya, yb) - y0;
  const topAt = (x) => ya + ((yb - ya) * x) / w - y0;
  const map = kit.paint(w, h, (g) => drawFn(g, w, h, topAt), { ppm });
  const dx = B[0] - A[0], dz = B[1] - A[1];
  const nx = -dz / w, nz = dx / w;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([A[0], y0, A[1], B[0], y0, B[1], B[0], yb, B[1], A[0], ya, A[1]], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, (yb - y0) / h, 0, (ya - y0) / h], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }));
}

/** Flat rectangle in the local frame lying on the roof slope (dy above it), or level at y. */
function roofRect(u0, u1, v0, v1, material, { dy = 0.02, y = null } = {}) {
  const tile = material.userData?.tile || 1;
  const c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const pos = [], uvs = [];
  for (const [u, v] of c) {
    const [x, z] = P(u, v);
    pos.push(x, y ?? H(v) + dy, z);
    uvs.push(u / tile, v / tile);
  }
  // wind so the face points up: (u east->... ) check with the first triangle
  const m = kit.mesh(pos, [0, 1, 2, 0, 2, 3], material, { uvs, flat: false });
  const n = m.geometry.getAttribute('normal');
  if (n.getY(0) < 0) { m.geometry.setIndex([0, 2, 1, 0, 3, 2]); m.geometry.computeVertexNormals(); }
  return m;
}

/** Box aligned with the building: u0..u1, v0..v1, y0..y1. */
function lbox(u0, u1, v0, v1, y0, y1, material) {
  const [x, z] = P((u0 + u1) / 2, (v0 + v1) / 2);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(v1 - v0), y1 - y0, Math.abs(u1 - u0)), material);
  mesh.position.set(x, (y0 + y1) / 2, z);
  mesh.rotation.y = ROT;
  return mesh;
}

/** Inclined slab (stair flight): spans u0..u1, runs from (vA, yA) to (vB, yB). */
function flight(u0, u1, vA, yA, vB, yB, thickness) {
  const pts = [];
  for (const [v, y] of [[vA, yA], [vB, yB]]) for (const u of [u0, u1]) for (const t of [0, -thickness]) {
    const [x, z] = P(u, v);
    pts.push(x, y + t, z);
  }
  // vertex order: (A,u0,top) (A,u0,bot) (A,u1,top) (A,u1,bot) (B,u0,top) (B,u0,bot) (B,u1,top) (B,u1,bot)
  const idx = [0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5];
  return kit.mesh(pts, idx, kit.mat.flat(STEEL, { side: THREE.DoubleSide }));
}

const CORE = BLOCK; // wall-coloured, see kit.core
/** Lining under the roof slope: u0..u1, v0..v1, from y0 up to just below the roof. */
function coreBox(u0, u1, v0, v1, { y0 = 0.05, drop = 0.5 } = {}) {
  const pts = [];
  for (const top of [false, true]) for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
    const [x, z] = P(u, v);
    pts.push(x, top ? Math.max(y0 + 0.1, H(v) - drop) : y0, z);
  }
  // walls only: the roof is the lid (see kit.core)
  const idx = [0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0];
  const m = kit.mesh(pts, idx, kit.mat.flat(CORE, { side: THREE.DoubleSide }));
  m.userData.noShadow = true;
  return m;
}

// ---- painters -------------------------------------------------------------------------
// window bands as absolute heights: [sill, head]
const LEVELS = [[0.25, 2.95], [FLOOR_Y[1] + 0.25, FLOOR_Y[1] + 2.9], [FLOOR_Y[2] + 0.45, FLOOR_Y[2] + 3.1]];

function drawWindow(g, x, y, w, h, { spandrel = true } = {}) {
  g.fillStyle = FRAME;
  g.fillRect(x, y, w, h);
  const f = 0.08;
  if (w < 0.8) {
    kit.draw.glass(g, x + f, y + f, w - f * 2, h - f * 2, { top: GLASS_TOP, bottom: GLASS_LOW, glint: false });
    return;
  }
  const sp = spandrel && h > 1.8 ? 0.62 : 0;
  if (sp) { g.fillStyle = MINT; g.fillRect(x + f, y + f, w - f * 2, sp - f); }
  // upper light with a top-hung vent strip
  const gy = y + f + sp, gh = h - sp - f * 2;
  kit.draw.glass(g, x + f, gy, w - f * 2, gh, { top: GLASS_TOP, bottom: GLASS_LOW });
  g.fillStyle = FRAME;
  if (gh > 1.6) g.fillRect(x + f, gy + gh * 0.72, w - f * 2, 0.06);
  if (w > 1.7) g.fillRect(x + w / 2 - 0.03, gy, 0.06, gh);
}

/**
 * Irregular windows in the building's manner: slots, mid and wide lights
 * scattered along each floor. Heights are absolute; `base` is the wall's y0.
 * Windows shrink under the roof slope and stop where they no longer fit.
 */
function scatterWindows(g, w, topAt, seed, { base = 0, x0 = 0.9, x1 = w - 0.9, levels = LEVELS, keepClear = [] } = {}) {
  const r = kit.rng(seed);
  levels.forEach(([sill, head], li) => {
    let x = x0 + r() * 1.4;
    while (x < x1) {
      const t = r();
      const ww = t < 0.36 ? 0.55 : t < 0.78 ? 1.3 : li === 0 ? 2.3 : 1.9;
      if (x + ww > x1) break;
      const roof = Math.min(topAt(x), topAt(x + ww)) + base - 0.55;
      const top = Math.min(head, roof);
      const blocked = keepClear.some(([a, b, l]) => (l == null || l === li) && x < b && x + ww > a);
      if (!blocked && top - sill >= 1.1 && sill - base >= 0) drawWindow(g, x, sill - base, ww, top - sill);
      x += ww + 0.6 + r() * r() * 2.5;
    }
  });
}

function blockwork(g, w, h, seed) {
  kit.draw.brick(g, 0, 0, w, h, { color: BLOCK, mortar: MORTAR, bw: 0.9, bh: 0.3, vary: 0.022, seed });
}

/** White fascia along the top of a wall, following the slope; clears everything above it. */
function fascia(g, w, h, topAt, depth = 0.2) {
  g.fillStyle = TRIM;
  g.beginPath();
  g.moveTo(0, topAt(0) - depth); g.lineTo(w, topAt(w) - depth); g.lineTo(w, h + 0.1); g.lineTo(0, h + 0.1);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.beginPath();
  g.moveTo(0, topAt(0) - depth - 0.05); g.lineTo(w, topAt(w) - depth - 0.05); g.lineTo(w, topAt(w) - depth); g.lineTo(0, topAt(0) - depth);
  g.closePath();
  g.fill();
}

function plinth(g, w) {
  g.fillStyle = 'rgba(0,0,0,0.10)';
  g.fillRect(0, 0, w, 0.18);
}

const blockPainter = (seed, opts = {}) => (g, w, h, topAt) => {
  blockwork(g, w, h, seed);
  if (!opts.base) plinth(g, w);
  if (opts.before) opts.before(g, w, h, topAt);
  if (opts.windows !== false) scatterWindows(g, w, topAt, seed * 31 + 7, opts);
  if (opts.fascia !== false) fascia(g, w, h, topAt);
};

/** Dark-framed curtain wall with floor bands and optional doors at the bottom. */
const curtainPainter = ({ cols, doors = 0, base = 0, ground = true } = {}) => (g, w, h, topAt) => {
  const n = cols || Math.max(2, Math.round(w / 1.15));
  const rows = Math.max(2, Math.round(h / 1.05));
  kit.draw.curtain(g, 0, 0, w, h, { cols: n, rows, mullion: STEEL, mw: 0.09, top: CURTAIN_TOP, bottom: CURTAIN_LOW });
  // slab edges behind the glass
  g.fillStyle = 'rgba(20,26,32,0.55)';
  for (const fy of [FLOOR_Y[1], FLOOR_Y[2]]) if (fy - base > 0.3 && fy - base < h - 0.4) g.fillRect(0, fy - base - 0.35, w, 0.4);
  if (ground && base === 0 && doors) {
    const dw = 1.9;
    const start = (w - doors * dw - (doors - 1) * 0.3) / 2;
    for (let i = 0; i < doors; i++) kit.draw.door(g, start + i * (dw + 0.3), 0, dw, 2.5, { frame: STEEL });
    g.fillStyle = STEEL;
    g.fillRect(0, 2.5, w, 0.14);
  }
  g.fillStyle = STEEL;
  g.fillRect(0, 0, 0.14, h); g.fillRect(w - 0.14, 0, 0.14, h);
  if (topAt) {
    g.beginPath();
    g.moveTo(0, topAt(0) - 0.22); g.lineTo(w, topAt(w) - 0.22); g.lineTo(w, h + 0.1); g.lineTo(0, h + 0.1);
    g.closePath();
    g.fill();
  }
};

// ---- the shell --------------------------------------------------------------------------
function build() {
  const group = new THREE.Group();
  const add = (o) => { group.add(o); return o; };
  const steel = kit.mat.flat(STEEL);
  const roofMat = kit.mat.roof(ROOF);
  const whiteMat = kit.mat.flat(WHITE);
  let seed = 11;

  // -- east front: the six block ends
  BLOCKS.forEach(([u0, u1], i) => {
    const bigWindow = (g, w) => {
      // each block has one tall light at the south end of the top floor
      const x = 0.55;
      drawWindow(g, x, FLOOR_Y[2] + 0.45, 2.3, 3.55, { spandrel: false });
      void w;
    };
    if (i === 2) {
      // block W: the upper floors sit over the entrance porch
      add(slopeWall([u0, 0], [u1, 0], blockPainter(seed++, {
        base: FLOOR_Y[1] - 0.2,
        levels: LEVELS.slice(1),
        keepClear: [[0, 3.4, 1]],
        before: (g) => drawWindow(g, 0.55, FLOOR_Y[2] + 0.45 - (FLOOR_Y[1] - 0.2), 2.3, 3.55, { spandrel: false }),
      }), { y0: FLOOR_Y[1] - 0.2, ya: H_EAST, yb: H_EAST }));
      return;
    }
    add(slopeWall([u0, 0], [u1, 0], blockPainter(seed++, { keepClear: [[0, 3.4, 2]], before: bigWindow }), { ya: H_EAST, yb: H_EAST }));
  });

  // -- entrance porch in block W
  {
    const { u0, u1, depth, top } = PORCH;
    const y1 = FLOOR_Y[1] - 0.2;
    // ground-level piers and the yellow panel on the building line
    const pier = (a, b, paint) => add(kit.paintedWall(P(a, 0), P(b, 0), 0, y1, paint, { ppm: PPM }));
    const blockPier = (s) => (g, w, h) => { blockwork(g, w, h, s); plinth(g, w); };
    pier(u0, u0 + 1.6, blockPier(71));
    pier(u1 - 1.3, u1, blockPier(72));
    pier(44.4, 46.5, (g, w, h) => { kit.draw.fill(g, 0, 0, w, h, YELLOW); kit.draw.fill(g, 0, h - 0.25, w, 0.25, WHITE); });
    add(lbox(44.4, 46.5, 0.05, 0.35, 0, y1, kit.mat.flat(YELLOW)));
    add(lbox(u0 + 1.2, u0 + 1.6, 0.05, 0.4, 0, y1, whiteMat));
    add(lbox(u1 - 1.3, u1 - 0.9, 0.05, 0.4, 0, y1, whiteMat));
    // inside: glazed west side, white ends with the doors on the north end, timber soffit
    add(kit.paintedWall(P(u0 + 0.3, depth), P(u1 - 0.3, depth), 0, top, (g, w, h) => {
      kit.draw.fill(g, 0, 0, w, h, WHITE);
      kit.draw.curtain(g, 0.3, 0, w - 0.6, 3.3, { cols: 8, rows: 2, mullion: STEEL, mw: 0.08, top: '#6d93ad', bottom: '#33556d' });
      for (let i = 0; i < 4; i++) drawWindow(g, 1.4 + i * 2.7, 4.3, 0.55, 2.4);
    }, { ppm: PPM }));
    add(kit.paintedWall(P(u1 - 0.3, depth), P(u1 - 0.3, 0.05), 0, top, (g, w, h) => {
      kit.draw.fill(g, 0, 0, w, h, WHITE);
      kit.draw.door(g, 1.0, 0, 1.9, 2.5, { frame: STEEL });
      kit.draw.door(g, 3.3, 0, 1.9, 2.5, { frame: STEEL });
      drawWindow(g, 1.6, 4.4, 1.3, 2.2, { spandrel: false });
      drawWindow(g, 3.6, 4.4, 0.55, 2.2);
    }, { ppm: PPM }));
    add(kit.paintedWall(P(u0 + 0.3, 0.05), P(u0 + 0.3, depth), 0, top, (g, w, h) => {
      kit.draw.fill(g, 0, 0, w, h, WHITE);
      drawWindow(g, 2.2, 0.25, 1.3, 2.6);
    }, { ppm: PPM }));
    // timber slatted soffit (double height) and the lintel under the upper floors
    const soffit = roofRect(u0 + 0.3, u1 - 0.3, 0.05, depth, kit.mat.seamH(TIMBER, 0.22), { y: top });
    soffit.geometry.setIndex(soffit.geometry.getAttribute('normal').getY(0) > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    soffit.geometry.computeVertexNormals();
    add(soffit);
    add(lbox(u0, u1, 0.05, 0.35, y1 - 0.05, y1 + 0.2, kit.mat.flat(kit.shade(BLOCK, -0.06))));
    // porch floor
    add(roofRect(u0 + 0.3, u1 - 0.3, 0, depth, kit.mat.paving(PAVING, 0.6), { y: 0.16 }));
  }

  // -- glazed atria between the blocks
  const atriumRoof = kit.mat.seam('#7f97a8', 1.1).clone();
  atriumRoof.side = THREE.DoubleSide; // seen from below through the glass
  atriumRoof.userData.tile = kit.mat.seam('#7f97a8', 1.1).userData.tile;
  const gallery = kit.mat.flat('#e9e8e3');
  ATRIA.forEach(([u0, u1], i) => {
    // see-through curtain wall on the building line, with a solid head, sill and door set
    add(kit.glassWall(P(u0, 0.22), P(u1, 0.22), 0.3, H_EAST - 0.3, { pw: (u1 - u0) / 6, ph: 2.1, mullion: STEEL, mw: 0.09, tint: 'rgba(84,128,164,0.48)' }));
    add(lbox(u0, u1, 0.1, 0.34, H_EAST - 0.32, H_EAST, steel));
    add(lbox(u0, u1, 0.1, 0.34, 0, 0.3, steel));
    add(kit.paintedWall(P((u0 + u1) / 2 - 1.1, 0.2), P((u0 + u1) / 2 + 1.1, 0.2), 0.3, 2.9, (g, w, h) => {
      kit.draw.fill(g, 0, 0, w, h, STEEL);
      kit.draw.door(g, 0.1, 0, w - 0.2, h - 0.12, { frame: STEEL });
    }, { ppm: PPM }));
    add(roofRect(u0, u1, 0.22, SPINE[0], atriumRoof, { dy: -0.1 }));
    // returns of the blocks either side
    add(lbox(u0 - 0.02, u0 + 0.04, 0, 0.24, 0, H_EAST, kit.mat.flat(kit.shade(BLOCK, -0.03))));
    add(lbox(u1 - 0.04, u1 + 0.02, 0, 0.24, 0, H_EAST, kit.mat.flat(kit.shade(BLOCK, -0.03))));
    // inside: blockwork flanks, a white back wall with doors, two galleries and the floor
    const flank = (g, w, h) => { blockwork(g, w, h, 90 + i); g.fillStyle = 'rgba(0,0,0,0.10)'; for (const fy of [FLOOR_Y[1], FLOOR_Y[2]]) g.fillRect(0, fy - 0.3, w, 0.3); };
    add(slopeWall([u0 + 0.03, SPINE[0]], [u0 + 0.03, 0.24], flank));
    add(slopeWall([u1 - 0.03, 0.24], [u1 - 0.03, SPINE[0]], flank));
    add(slopeWall([u0, SPINE[0] - 0.05], [u1, SPINE[0] - 0.05], (g, w, h) => {
      kit.draw.fill(g, 0, 0, w, h, WHITE);
      for (const fy of FLOOR_Y) kit.draw.door(g, w / 2 - 0.9, fy, 1.8, 2.3, { frame: STEEL });
    }, { ya: H(SPINE[0]) - 0.1, yb: H(SPINE[0]) - 0.1 }));
    for (const fy of [FLOOR_Y[1], FLOOR_Y[2]]) {
      add(lbox(u0, u1, 9, SPINE[0], fy - 0.3, fy, gallery));
      add(lbox(u0, u1, 8.95, 9.02, fy, fy + 1.1, steel));
    }
    add(roofRect(u0, u1, 0.22, SPINE[0], kit.mat.paving(PAVING, 0.6), { y: 0.12 }));
  });

  // -- open courts on the east front
  COURTS_E.forEach(([u0, u1], i) => {
    // block walls either side and the glazed spine at the back
    add(slopeWall([u0, 0], [u0, SPINE[0]], blockPainter(seed++, { x0: 2.6 })));
    add(slopeWall([u1, SPINE[0]], [u1, 0], blockPainter(seed++, { x1: SPINE[0] - 2.6 })));
    add(slopeWall([u0, SPINE[0]], [u1, SPINE[0]], curtainPainter({ cols: 6, doors: 1 }), { ya: H(SPINE[0]), yb: H(SPINE[0]) }));
    // glazed screen at ground level on the building line
    add(kit.paintedWall(P(u0, 0.3), P(u1, 0.3), 0, FLOOR_Y[1] - 0.25, curtainPainter({ cols: 6, doors: 1 }), { ppm: PPM }));
    // first-floor bridge across the front, galleries down both sides
    const y = FLOOR_Y[1];
    add(lbox(u0, u1, 0.1, 2.0, y - 0.25, y, steel));
    add(lbox(u0, u1, 1.95, 2.0, y, y + 1.1, steel));
    add(lbox(u0, u0 + 1.5, 2.0, SPINE[0], y - 0.2, y, steel));
    add(lbox(u1 - 1.3, u1, 2.0, SPINE[0], y - 0.2, y, steel));
    add(lbox(u0 + 1.45, u0 + 1.5, 2.0, SPINE[0], y, y + 1.1, steel));
    add(lbox(u1 - 1.3, u1 - 1.25, 2.0, SPINE[0], y, y + 1.1, steel));
    // stair up to the gallery
    const su = i === 0 ? [u1 - 2.6, u1 - 1.3] : [u0 + 1.5, u0 + 2.8];
    add(flight(su[0], su[1], 15.5, 0.1, 8.5, y, 0.25, steel));
    add(lbox(su[0], su[1], 6.6, 8.5, y - 0.2, y, steel));
    // open steel frame above the bridge: fins, a mid rail and a head beam
    const n = 7;
    for (let k = 0; k <= n; k++) {
      const u = u0 + 0.06 + ((u1 - u0 - 0.12) * k) / n;
      add(lbox(u - 0.05, u + 0.05, 0.0, 0.34, y, H_EAST - 0.05, steel));
    }
    add(lbox(u0, u1, 0.0, 0.34, H_EAST - 0.35, H_EAST, steel));
    add(lbox(u0, u1, 0.05, 0.3, FLOOR_Y[2] - 0.15, FLOOR_Y[2] + 0.1, steel));
    // glass between the fins, so the court is closed on the building line
    add(kit.glassWall(P(u0, 0.17), P(u1, 0.17), y, H_EAST - 0.35, { pw: (u1 - u0) / n, ph: 2.05, mullion: STEEL, mw: 0.05, tint: 'rgba(84,128,164,0.58)' }));
  });

  // -- south and north walls
  add(slopeWall([SOUTH, DEPTH], [SOUTH, 0], blockPainter(seed++, {
    keepClear: [[14.6, 18.6, 0]],
    before: (g) => { kit.draw.door(g, 15.2, 0, 2.8, 2.6, { frame: STEEL, solid: '#3a3f45' }); },
  })));
  add(lbox(SOUTH - 1.7, SOUTH, 37.2, 41.6, 2.9, 3.1, steel)); // canopy over the south door
  add(slopeWall([NORTH_E, 0], [NORTH_E, SPINE[0] - 0.3], blockPainter(seed++)));
  add(slopeWall([NORTH_E, SPINE[0] - 0.3], [NORTH_W, SPINE[0] - 0.3], blockPainter(seed++, { windows: false }), { ya: H(SPINE[0]), yb: H(SPINE[0]) }));
  add(slopeWall([NORTH_W, SPINE[0] - 0.3], [NORTH_W, WEST_END], blockPainter(seed++)));

  // -- west courtyards: wing sides, glazed spine end, a steel stair
  COURTS_W.forEach(([u0, u1], i) => {
    add(slopeWall([u0, SPINE[1]], [u0, WEST_END], blockPainter(seed++, { x0: 2.2 })));
    add(slopeWall([u1, WEST_END], [u1, SPINE[1]], blockPainter(seed++, { x1: WEST_END - SPINE[1] - 2.2 })));
    add(slopeWall([u1, SPINE[1]], [u0, SPINE[1]], curtainPainter({ cols: 5, doors: 1 }), { ya: H(SPINE[1]), yb: H(SPINE[1]) }));
    // stair to a first-floor door, alternating sides, with a small canopy
    const y = FLOOR_Y[1];
    const side = i % 2 === 0 ? [u1 - 1.25, u1 - 0.05] : [u0 + 0.05, u0 + 1.25];
    add(flight(side[0], side[1], 44, 0.1, 37, y, 0.22, steel));
    add(lbox(side[0], side[1], 34.6, 37, y - 0.18, y, steel));
    add(lbox(side[0], side[0] + 0.05, 34.6, 37, y, y + 1.05, steel));
    add(lbox(side[1] - 0.05, side[1], 34.6, 37, y, y + 1.05, steel));
    add(lbox(side[0], side[1], 34.4, 37.2, y + 2.7, y + 2.85, steel));
  });

  // -- west ends of the wings, each with a shallow projecting bay
  for (const [u0, u1] of WINGS) {
    const hw = H(WEST_END);
    const ub = u0 + BAY;
    add(slopeWall([u1, WEST_END], [ub, WEST_END], blockPainter(seed++, { x0: 0.8, x1: u1 - ub - 0.5 }), { ya: hw, yb: hw }));
    add(slopeWall([ub, DEPTH], [u0, DEPTH], blockPainter(seed++, { x0: 0.7, x1: BAY - 0.7 }), { ya: H(DEPTH), yb: H(DEPTH) }));
    add(slopeWall([ub, WEST_END], [ub, DEPTH], blockPainter(seed++, { windows: false })));
    if (u0 > 1) add(slopeWall([u0, DEPTH], [u0, WEST_END], blockPainter(seed++, { windows: false })));
  }

  // -- roofs: one slope from the east front down to the west
  // (laid exactly on the wall tops, dy 0, so there is no slit under the roof edge)
  const flush = { dy: 0 };
  for (const [u0, u1] of BLOCKS) add(roofRect(u0, u1, 0, SPINE[0], roofMat, flush));
  add(roofRect(SOUTH, NORTH_E, SPINE[0], SPINE[1], roofMat, flush));
  add(roofRect(NORTH_E, NORTH_W, SPINE[0] - 0.3, SPINE[1], roofMat, flush));
  WINGS.forEach(([u0, u1]) => {
    add(roofRect(u0, u1, SPINE[1], WEST_END, roofMat, flush));
    add(roofRect(u0, u0 + BAY, WEST_END, DEPTH, roofMat, flush));
  });

  // -- rooftop: stair and plant heads by the spine, rooflights on the lab wings, small units
  const plant = kit.mat.flat(PLANT);
  const plantTop = kit.mat.flat(kit.shade(PLANT, 0.06));
  const light = kit.mat.flat('#8ea4b3');
  const curb = kit.mat.flat('#dcdcd8');
  const r = kit.rng(5);
  WINGS.forEach(([u0, u1]) => {
    const top = H(SPINE[1]) + 0.9;
    add(lbox(u0 + 2.2, u1 - 2.4, SPINE[0] + 0.5, 27.4, H(27.4) - 0.2, top, plant));
    add(lbox(u0 + 2.1, u1 - 2.3, SPINE[0] + 0.4, 27.5, top, top + 0.08, plantTop));
    // long rooflights
    const rows = [[32.5, 39.5], [42, 50.5]];
    rows.forEach(([v0, v1], k) => {
      const offsets = k === 0 ? [3.2, 8.6] : [2.4, 6.6, 10.4];
      for (const o of offsets) {
        const a = u0 + o, b = a + 1.7;
        if (b > u1 - 0.8) continue;
        add(roofRect(a - 0.18, b + 0.18, v0 - 0.18, v1 + 0.18, curb, { dy: 0.14 }));
        add(roofRect(a, b, v0, v1, light, { dy: 0.2 }));
      }
    });
  });
  // stair heads on five of the blocks (about 14 m in the LiDAR)
  for (const [a, b] of [[8.2, 12.2], [24.4, 28.0], [44.0, 49.5], [83.0, 88.8], [96.6, 99.6]]) {
    add(lbox(a, b, 15.2, 18.8, H(18.8) - 0.2, 14.05, kit.mat.flat(WHITE)));
    add(lbox(a - 0.1, b + 0.1, 15.1, 18.9, 14.05, 14.15, plantTop));
  }
  for (const [u0, u1] of BLOCKS) {
    for (let k = 0; k < 2; k++) {
      const u = u0 + 2 + r() * (u1 - u0 - 5), v = 3 + r() * 9;
      add(lbox(u, u + 1.4 + r(), v, v + 1.6 + r() * 1.5, H(v) - 0.2, H(v) + 0.7 + r() * 0.4, plant));
    }
  }

  // -- linings: the shell never shows a hollow inside, whatever the view
  BLOCKS.forEach(([u0, u1], i) => {
    if (i === 2) {
      add(coreBox(u0 + 0.4, u1 - 0.4, PORCH.depth + 0.4, SPINE[0]));
      add(coreBox(u0 + 0.4, u1 - 0.4, 0.4, PORCH.depth + 0.4, { y0: PORCH.top + 0.15 }));
    } else add(coreBox(u0 + 0.4, u1 - 0.4, 0.4, SPINE[0]));
  });
  add(coreBox(SOUTH + 0.4, NORTH_E - 0.4, SPINE[0] + 0.4, SPINE[1] - 0.4));
  add(coreBox(NORTH_E - 0.4, NORTH_W - 0.4, SPINE[0] + 0.1, SPINE[1] - 0.4));
  for (const [u0, u1] of WINGS) {
    add(coreBox(u0 + 0.4, u1 - 0.4, SPINE[1] - 0.4, WEST_END - 0.4));
    add(coreBox(u0 + 0.4, u0 + BAY - 0.4, WEST_END - 0.4, DEPTH - 0.4));
  }

  return group;
}

// ---- floors of the building's own courtyards -------------------------------------------------
// Everything else outside (paving, railings, lights, planting) belongs to the
// campus ground, not to this model.
function site() {
  const group = new THREE.Group();
  const add = (o) => { group.add(o); return o; };
  const turf = kit.mat.flat(TURF);
  const strip = kit.mat.flat('#e7e5df');
  // west courtyards: green safety surface with a pale drainage line
  for (const [u0, u1] of COURTS_W) {
    add(roofRect(u0, u1, SPINE[1], DEPTH, turf, { y: 0.12 }));
    add(roofRect((u0 + u1) / 2 - 0.2, (u0 + u1) / 2 + 0.2, SPINE[1] + 1, DEPTH - 0.5, strip, { y: 0.15 }));
  }
  for (const [u0, u1] of COURTS_E) {
    add(roofRect(u0, u1, 0.3, SPINE[0], turf, { y: 0.12 }));
    add(roofRect((u0 + u1) / 2 - 0.2, (u0 + u1) / 2 + 0.2, 1, SPINE[0] - 1, strip, { y: 0.15 }));
  }
  return group;
}

export default {
  id: 'engineering',
  /** Slab tops: Ground, Level 1, Level 2. */
  floorY: FLOOR_Y,
  floorH: 4.1,
  labelAt: P(54, 24),
  build,
  site,
};
