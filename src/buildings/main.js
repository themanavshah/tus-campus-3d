// Exterior model of the TUS Athlone Main Building.
//
// Built from the Mappedin footprints (so the floor plans line up), an oblique
// aerial of the campus, the vertical aerial and two street photos.
//
// Every storey is a closed box (walls, roof, soffit), so the shell never shows
// a hollow inside. For reference, the OPW open LiDAR (2011) reads 7.4 to 8.0 m
// over the two-storey parts, 11.6 to 12.5 m over the north wing and about 12 m
// along the concourse roof; the model keeps its 4 m storeys.
//
// The complex is turned about 19.6 degrees from north, so everything here is
// placed in a building frame: u runs along the long south wing (roughly east),
// v runs across it (positive = towards the Dublin Road, negative = towards the
// arena). The frame origin is the south-west corner of the south wing.
//
// Parts, in frame coordinates:
//   west block     library and Douglas Hyde Theatre, 2 storeys, grey blockwork
//                  below a teal glazed band                     u -56..0
//   main body      canteen and concourse under the long glazed roof, with the
//                  brown brick south wing along v = 0            u -56..61
//   north wing     3 storeys of strip windows                    v -84..-51
//   south-east     2 storey grey-brown brick block with a stepped teal bay
//   block          facing the Dublin Road                        u 68..112

import * as THREE from 'three';
import * as kit from '../kit.js';

const ORIGIN = [-8.0, 86.4];
const ANGLE = Math.atan2(20.5, 57.7);
const F = kit.frame(ORIGIN, ANGLE);
const H = 4; // storey height

const C = {
  block: '#b9b4a8', // pale split-face blockwork
  teal: '#48a99b',
  tealDark: '#2f8177',
  brick: '#96785a', // south wing
  precast: '#cdcbc4', // north wing spandrels
  northDark: '#8d867b',
  seBrick: '#9b9083',
  concrete: '#d2d0c9',
  roof: '#d3d4d0',
  metal: '#eceeed',
  ribbed: '#c2c6c9',
  drum: '#857f74',
  plant: '#b4b8bb',
  navy: '#101d3a',
  glassTop: '#a8cfd0',
  glassLow: '#6ea3a6',
};

// ------------------------------------------------------------------ helpers
const P = (u, v, y) => { const [x, z] = F.w(u, v); return [x, y, z]; };
const dbl = (color) => kit.mat.flat(color, { side: THREE.DoubleSide });

function pointInRing(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Where an edge sits in the building frame and which way it faces there. */
function locate(a, b) {
  const [ua, va] = F.l(a[0], a[1]);
  const [ub, vb] = F.l(b[0], b[1]);
  const nu = -(vb - va), nv = ub - ua;
  const face = Math.abs(nu) > Math.abs(nv) ? (nu > 0 ? 'E' : 'W') : nv > 0 ? 'S' : 'N';
  return { u: (ua + ub) / 2, v: (va + vb) / 2, ua, va, ub, vb, face };
}

/** Which part of the complex an edge belongs to. */
function zoneOf(e, level) {
  if (e.v < -50.3) return 'north';
  if (level === 0 && e.u > 53 && e.u < 76 && e.v > -30.5 && e.v < -14) return 'entrance';
  if (e.u > 66) return level === 1 && e.v > -9.5 && (e.face === 'S' || e.face === 'W') ? 'sebay' : 'se';
  if (level === 0 && e.u > -10.5 && e.u < -4.5 && e.v > 5) return 'side';
  if (e.face === 'S' && Math.abs(e.v) < 1.2 && e.u > -0.5) return 'brick';
  if (e.face === 'E' && e.u > 60 && e.v > -16) return 'brick';
  if (e.v > 0.6 && e.u < -4) return 'theatre';
  return 'main';
}

/** A sloping or vertical quad with its own painted texture. pts = [bl, br, tr, tl]. */
function paintedQuad(pts, w, h, drawFn, ppm = 12) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: kit.paint(w, h, drawFn, { ppm }), side: THREE.DoubleSide }));
}

/** Box lined up with the building frame. (u, v) is its centre. */
function fbox(u, v, su, sv, y0, h, material) {
  const [x, z] = F.w(u, v);
  return kit.box(x, y0, z, su, h, sv, material, -ANGLE);
}

// ------------------------------------------------------------------ painters
function blockwork(g, x, y, w, h, color = C.block) {
  kit.draw.brick(g, x, y, w, h, { color, mortar: kit.shade(color, -0.07), bw: 0.9, bh: 0.225, vary: 0.03, seed: 11 });
}
const plinth = (g, w) => kit.draw.band(g, 0, 0, w, 0.3, 'rgba(0,0,0,0.16)');

/** Upper storey of the 1990s parts: blockwork up to the sill, a teal glazed band, a deep teal fascia. */
function tealUpper(g, w, h) {
  blockwork(g, 0, 0, w, 1.25);
  kit.draw.fill(g, 0, 1.25, w, h - 1.25, C.teal);
  kit.draw.fill(g, 0, 1.25, w, 0.12, C.tealDark);
  if (w > 1.6) {
    const m = 0.22;
    const cols = Math.max(1, Math.round((w - m * 2) / 1.5));
    kit.draw.window(g, m, 1.37, w - m * 2, 1.68, { frame: C.teal, fw: 0.11, cols, rows: 1, top: '#a9c8d2', bottom: '#63889a' });
    kit.draw.fill(g, m, 2.5, w - m * 2, 0.1, C.teal);
    // a few panes with blinds down, a few solid teal panels
    const r = kit.rng(Math.round(w * 37) + 5);
    const cw = (w - m * 2 - 0.11) / cols;
    for (let i = 0; i < cols; i++) {
      const k = r();
      if (k < 0.18) kit.draw.fill(g, m + 0.11 + i * cw, 1.7, cw - 0.11, 0.8, 'rgba(236,240,236,0.8)');
      else if (k > 0.9) kit.draw.fill(g, m + 0.11 + i * cw, 1.48, cw - 0.11, 1.02, C.teal);
    }
  }
  kit.draw.fill(g, 0, 3.05, w, 0.1, C.tealDark);
}

/** Ground storey of the 1990s parts: blockwork with square teal windows. */
function blockGround(g, w, h, windows = true) {
  blockwork(g, 0, 0, w, h);
  plinth(g, w);
  if (windows && w > 3.2) kit.draw.windowRow(g, 0, 1.0, w, { ww: 1.7, wh: 1.9, pitch: 4.4, margin: 1.2, frame: C.teal, fw: 0.12, cols: 2, rows: 2 });
}

/** South wing: brown brick with strip windows on both floors. */
function brickRibbon(g, w, h, level) {
  kit.draw.brick(g, 0, 0, w, h, { color: C.brick, bw: 0.55, bh: 0.2, vary: 0.06, seed: 4 });
  if (level === 0) plinth(g, w);
  kit.draw.fill(g, 0, h - (level === 1 ? 0.55 : 0.3), w, level === 1 ? 0.55 : 0.3, C.concrete);
  if (w > 2) {
    const m = 0.5;
    kit.draw.fill(g, m - 0.1, 0.83, w - m * 2 + 0.2, 0.12, C.concrete);
    kit.draw.window(g, m, 0.95, w - m * 2, 1.75, { frame: '#e4e5e0', fw: 0.09, cols: Math.max(1, Math.round((w - m * 2) / 1.35)), rows: 1 });
    // brick piers between groups of panes
    for (let x = m + 5.4; x < w - m - 1; x += 5.4) kit.draw.brick(g, x - 0.3, 0.95, 0.6, 1.75, { color: C.brick, bw: 0.55, bh: 0.2, vary: 0.06, seed: 9 });
  }
}

/** North wing: pale precast bands and strip windows; the top storey has dark infill. */
function northBand(g, w, h, level) {
  kit.draw.fill(g, 0, 0, w, h, C.precast);
  kit.draw.mottle(g, 0, 0, w, h, { amount: 0.02, cell: 1.6 });
  if (level === 0) kit.draw.fill(g, 0, 0, w, 0.55, kit.shade(C.precast, -0.1));
  if (level === 2) kit.draw.fill(g, 0, 0.95, w, 2.05, C.northDark);
  if (w > 2.2) {
    const m = 0.45;
    if (level === 2) kit.draw.windowRow(g, 0, 1.1, w, { ww: 3.3, wh: 1.75, pitch: 4.5, margin: 0.6, frame: '#dcdfdf', fw: 0.08, cols: 3 });
    else kit.draw.window(g, m, 1.1, w - m * 2, 1.75, { frame: '#dcdfdf', fw: 0.08, cols: Math.max(1, Math.round((w - m * 2) / 1.3)), rows: 1 });
  }
  kit.draw.fill(g, 0, 0, w, 0.07, 'rgba(0,0,0,0.22)');
  if (level === 2) kit.draw.fill(g, 0, h - 0.45, w, 0.45, kit.shade(C.precast, 0.04));
}

/** South-east block: grey-brown brick with punched windows. */
function sePunched(g, w, h, level) {
  kit.draw.brick(g, 0, 0, w, h, { color: C.seBrick, bw: 0.6, bh: 0.2, vary: 0.045, seed: 6 });
  if (level === 0) plinth(g, w);
  if (w > 3) kit.draw.windowRow(g, 0, 1.05, w, { ww: 1.6, wh: 1.7, pitch: 3.5, margin: 1.1, frame: '#e3e4df', fw: 0.1, cols: 2 });
  if (level === 1) kit.draw.fill(g, 0, h - 0.3, w, 0.3, C.concrete);
}

/** The stepped teal bay of the south-east block, upper floor. */
function seBay(g, w, h) {
  kit.draw.fill(g, 0, 0, w, h, C.teal);
  kit.draw.fill(g, 0, 0.82, w, 0.08, C.tealDark);
  kit.draw.window(g, 0.1, 0.9, w - 0.2, 2.3, { frame: C.teal, fw: 0.11, cols: Math.max(1, Math.round(w / 1.4)), rows: 1, top: '#9fc0cd', bottom: '#587b8e' });
  kit.draw.fill(g, 0, 3.2, w, h - 3.2, C.teal);
  kit.draw.fill(g, 0, 3.2, w, 0.1, C.tealDark);
}

/** Glazed entrance walls. doorAt = distance along the wall of a door centre, or null. */
function entranceGlass(g, w, h, doorAt = null, doorW = 3.6) {
  kit.draw.curtain(g, 0, 0, w, h, { pw: 1.35, rows: 2, mullion: C.tealDark, mw: 0.1, top: '#a3c6d2', bottom: '#5f8899' });
  kit.draw.fill(g, 0, h - 0.5, w, 0.5, C.teal);
  kit.draw.fill(g, 0, 0, w, 0.12, '#55606a');
  if (doorAt != null) kit.draw.door(g, Math.max(0.1, Math.min(w - doorW - 0.1, doorAt - doorW / 2)), 0, Math.min(doorW, w - 0.2), 2.45, { leaves: 4, frame: '#23323b' });
}

function paintEdge(g, w, h, info, level) {
  const e = locate(info.a, info.b);
  const zone = zoneOf(e, level);
  // distance along this wall of a point given by its v (walls running across the building) or u
  const along = (target, from, to) => ((target - from) / (to - from)) * w;

  if (zone === 'north') return northBand(g, w, h, level);
  if (zone === 'se') return sePunched(g, w, h, level);
  if (zone === 'sebay') return seBay(g, w, h);
  if (zone === 'brick') return brickRibbon(g, w, h, level);
  if (zone === 'side') return entranceGlass(g, w, h, w / 2, 2.4);
  if (zone === 'entrance') {
    // the corridor link has a door half way along its north wall
    const door = e.face === 'N' && w > 8 ? along(72, e.ua, e.ub) : null;
    return entranceGlass(g, w, h, door, 2.4);
  }
  if (level > 0) return tealUpper(g, w, h);
  // ground floor, east wall on the entrance plaza: blockwork, then the glazed foyer with the main doors
  if (e.face === 'E' && e.u > 60 && w > 15) {
    blockGround(g, w, h, true);
    const x0 = along(-29.4, e.va, e.vb), x1 = along(-22.1, e.va, e.vb);
    const lo = Math.max(0, Math.min(x0, x1)), hi = Math.min(w, Math.max(x0, x1));
    g.save();
    g.translate(lo, 0);
    entranceGlass(g, hi - lo, h, along(-25.6, e.va, e.vb) - lo, 3.8);
    g.restore();
    return undefined;
  }
  // ground floor, west wall towards the Engineering path: a glazed stretch in the blockwork (Sahir's review,
  // 6 December 2026, pointed at v -21.6; the 8 m width is a guess to check)
  if (e.face === 'W' && e.u < -50 && Math.min(e.va, e.vb) < -25.6 && Math.max(e.va, e.vb) > -17.6) {
    blockGround(g, w, h, false);
    const x0 = along(-25.6, e.va, e.vb), x1 = along(-17.6, e.va, e.vb);
    g.save();
    g.translate(Math.min(x0, x1), 0);
    entranceGlass(g, Math.abs(x1 - x0), h);
    g.restore();
    return undefined;
  }
  return blockGround(g, w, h, zone !== 'theatre');
}

// ------------------------------------------------------------------ parts
function rings(building) {
  return building.floors.map((f) => f.outline.map((poly) => kit.simplify(poly[0], 0.8, 0.06)).filter((r) => r.length >= 3));
}

/** Fascia beams along every roof edge, coloured by the part of the building. */
function fascias(group, ring, y, level, above) {
  const pts = kit.outward(ring);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.9) continue;
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    const nx = -dz, nz = dx;
    // skip edges that carry on up into the next storey
    const mx = (a[0] + b[0]) / 2 - nx * 0.8, mz = (a[1] + b[1]) / 2 - nz * 0.8;
    if (above.some((r) => pointInRing(mx, mz, r))) continue;
    const e = locate(a, b);
    const own = zoneOf(e, level);
    const zone = own === 'entrance' || own === 'side' ? 'main' : zoneOf(e, Math.max(1, level));
    let color = C.teal, height = 0.42, out = 0.28, width = 0.75, drop = 0.12;
    if (zone === 'north') { color = kit.shade(C.precast, 0.03); height = 0.5; out = 0.05; width = 0.4; drop = 0; }
    else if (zone === 'se') { color = kit.shade(C.seBrick, -0.02); height = 0.9; out = 0.02; width = 0.36; drop = 0; }
    else if (zone === 'brick') { color = C.concrete; height = 0.4; out = 0.12; width = 0.5; drop = 0.05; }
    else if (level === 0) { height = 0.34; out = 0.2; width = 0.6; }
    const ext = width / 2;
    const a2 = [a[0] - dx * ext + nx * out, a[1] - dz * ext + nz * out];
    const b2 = [b[0] + dx * ext + nx * out, b[1] + dz * ext + nz * out];
    group.add(kit.beam(a2, b2, y - drop, width, height, kit.mat.flat(color)));
    if (color === C.teal) group.add(kit.beam(a2, b2, y - drop + height, width + 0.06, 0.07, kit.mat.flat('#e7e9e5')));
  }
}

/** The long roof over the concourse: glass to the north, a row of north-light bays, glass to the south. */
function streetRoof(group) {
  const U0 = -24, BAY = 6, BAYS = 12, U1 = U0 + BAY * BAYS;
  const VN = -33.5, VA = -26.5, VB = -15.5, VS = -10.5;
  const Y = 2 * H + 0.05, YN = Y + 0.45, YV = Y + 2.4, YR = Y + 4.0, YS = Y + 0.6;
  const len = U1 - U0;
  const glass = (g, w, h) => kit.draw.curtain(g, 0, 0, w, h, { pw: 1.2, ph: 1.75, mullion: C.teal, mw: 0.09, top: C.glassTop, bottom: C.glassLow });

  // north lean-to glazing and the southern glazed strip
  group.add(paintedQuad([P(U1, VN, YN), P(U0, VN, YN), P(U0, VA, YV), P(U1, VA, YV)], len, Math.hypot(VA - VN, YV - YN), glass));
  group.add(paintedQuad([P(U0, VS, YS), P(U1, VS, YS), P(U1, VB, YV), P(U0, VB, YV)], len, Math.hypot(VS - VB, YV - YS), glass));
  // low kerb walls under both eaves
  group.add(kit.wall(F.w(U1, VN), F.w(U0, VN), Y - 0.05, YN, kit.mat.flat(C.teal)));
  group.add(kit.wall(F.w(U0, VS), F.w(U1, VS), Y - 0.05, YS, kit.mat.flat(C.teal)));

  // north-light bays: a long metal slope up to the east, a short glazed drop
  const metal = [], metalIdx = [], drop = [], dropUv = [], dropIdx = [], side = [], sideIdx = [];
  const RUN = 4.6;
  for (let i = 0; i < BAYS; i++) {
    const u0 = U0 + i * BAY, u1 = u0 + RUN, u2 = u0 + BAY;
    let n = metal.length / 3;
    metal.push(...P(u0, VA, YV), ...P(u1, VA, YR), ...P(u1, VB, YR), ...P(u0, VB, YV));
    metalIdx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    n = drop.length / 3;
    drop.push(...P(u1, VB, YR), ...P(u1, VA, YR), ...P(u2, VA, YV), ...P(u2, VB, YV));
    dropUv.push(0, 1, 1, 1, 1, 0, 0, 0);
    dropIdx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    for (const v of [VA, VB]) {
      n = side.length / 3;
      side.push(...P(u0, v, YV), ...P(u1, v, YR), ...P(u2, v, YV));
      sideIdx.push(n, n + 1, n + 2);
    }
  }
  group.add(kit.mesh(metal, metalIdx, dbl(C.metal)));
  group.add(kit.mesh(side, sideIdx, dbl(C.ribbed)));
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.Float32BufferAttribute(drop, 3));
  dropGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dropUv, 2));
  dropGeo.setIndex(dropIdx);
  dropGeo.computeVertexNormals();
  const dropMap = kit.paint(VB - VA, 2.2, (g, w, h) => kit.draw.curtain(g, 0, 0, w, h, { pw: 1.1, rows: 1, mullion: C.teal, mw: 0.09, top: C.glassTop, bottom: C.glassLow }), { ppm: 12 });
  group.add(new THREE.Mesh(dropGeo, new THREE.MeshLambertMaterial({ map: dropMap, side: THREE.DoubleSide })));

  // ribbed end walls; the west one rises to an off-centre peak like the real gable
  const seam = kit.mat.seam(C.ribbed, 0.5);
  const tile = seam.userData.tile;
  const endWall = (u, peak) => {
    const prof = [[VN, Y - 0.05], [VS, Y - 0.05], [VS, YS], [VB, YV], [VA, YV], [VN, YN]];
    const pos = [], uv = [], idx = [];
    for (const [v, y] of prof) { pos.push(...P(u, v, y)); uv.push(v / tile, y / tile); }
    for (let i = 1; i < prof.length - 1; i++) idx.push(0, i, i + 1);
    if (peak) {
      const n = prof.length;
      for (const [v, y] of [[VA, YV], [VB, YV], [VB - 2, YR + 0.5]]) { pos.push(...P(u, v, y)); uv.push(v / tile, y / tile); }
      idx.push(n, n + 1, n + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = seam.clone();
    m.side = THREE.DoubleSide;
    m.userData.tile = tile;
    return new THREE.Mesh(g, m);
  };
  group.add(endWall(U0 - 0.06, true), endWall(U1 + 0.06, false));
}

function roofKit(group) {
  const Y1 = 2 * H + 0.02, Y2 = 3 * H + 0.02;
  const plant = kit.mat.flat(C.plant), white = kit.mat.flat('#e8e9e7'), dark = kit.mat.flat('#8f9498');
  const louvre = (u, v, su, sv, y0, h) => {
    const b = fbox(u, v, su, sv, y0, h, plant);
    group.add(b);
  };
  // main body, the strip between the glazed roof and the south wing, and the east end
  for (const [u, v, su, sv, h, m] of [
    [-12, -6.5, 7, 3, 1.5, plant], [-1, -6, 4, 2.4, 1.1, white], [9, -6.5, 8, 3.2, 1.7, plant], [20, -6, 3, 2, 1.0, dark],
    [29, -6.5, 9, 3.2, 1.6, plant], [41, -6, 5, 2.6, 1.3, white], [51, -7, 6, 4, 1.9, plant],
    [53, -38, 9, 6, 2.2, plant], [41, -39.5, 5, 3, 1.3, plant], [33, -39, 4, 2.6, 1.0, dark], [57, -8, 3, 3, 2.4, white],
  ]) group.add(fbox(u, v, su, sv, Y1, h, m));
  // west block: white plant room above the theatre, two brick stacks on the library, a raised rooflight
  group.add(fbox(-20, 4.2, 9, 5, Y1, 2.3, white));
  group.add(fbox(-52, -15, 1.5, 1.5, Y1, 1.5, kit.mat.flat('#a19688')), fbox(-50, -11.5, 1.5, 1.5, Y1, 1.2, kit.mat.flat('#a19688')));
  for (const [u, v, su, sv, h, m] of [
    [-30, -38, 4, 2.4, 1.1, plant], [-18, -39, 2.2, 2.2, 0.9, white], [-45, -38, 3, 2, 1.0, dark], [-31, -3, 3.2, 2.2, 1.0, plant],
    [-48, -4, 2.4, 2.4, 0.9, white], [-28, -22, 2, 2, 0.5, white], [-28, -15, 2, 2, 0.5, white], [-8, -40, 5, 2.6, 1.3, plant], [10, -39, 3, 2.2, 1.0, white],
  ]) group.add(fbox(u, v, su, sv, Y1, h, m));
  const [lx, lz] = F.w(-40.5, -21.5);
  group.add(kit.column(lx, Y1, lz, 5, 0.9, kit.mat.flat('#c9cccd'), 14));
  // north wing: a long raised strip down the middle of the roof and two stair heads
  group.add(fbox(27, -66, 52, 3.4, Y2, 0.9, kit.mat.flat('#c7c9c8')));
  group.add(fbox(6.2, -55.2, 6.5, 6.5, Y2, 1.4, kit.mat.flat(C.precast)), fbox(50.5, -55.2, 6.5, 6.5, Y2, 1.4, kit.mat.flat(C.precast)));
  louvre(18, -70, 6, 2.4, Y2, 1.4);
  louvre(44, -62, 5, 2.4, Y2, 1.2);
  // north wing east end (2 storeys)
  louvre(66.5, -72, 6, 5, Y1, 1.5);
  // south-east block: a crowded plant deck behind a screen
  const [a, b, c, d] = [F.w(79, -34), F.w(106, -34), F.w(106, -19), F.w(79, -19)];
  const screen = (g, w, h) => kit.draw.louvres(g, 0, 0, w, h, { color: '#a9adb0', pitch: 0.22 });
  group.add(kit.facades([a, b, c, d], Y1, Y1 + 1.9, screen, { ppm: 12 }));
  for (const [u, v, su, sv, h, m] of [
    [84, -29, 6, 5, 1.6, plant], [93, -30, 7, 4, 2.3, white], [102, -28, 5, 6, 1.5, plant], [86, -22.5, 8, 3, 1.2, dark], [97, -22.5, 9, 3, 1.4, plant],
    [78, 0, 5, 4, 1.2, plant], [86, -6, 3, 3, 1.0, white],
  ]) group.add(fbox(u, v, su, sv, Y1, h, m));
  // boiler flue rising from the service yard
  const [fx, fz] = F.w(27.5, -47.6);
  group.add(kit.column(fx, 0, fz, 0.55, 15.5, kit.mat.flat('#a7abae'), 10));
}

function entrance(group) {
  // canopy over the main doors on the plaza
  const slab = kit.mat.flat('#eef0ee');
  group.add(fbox(63.9, -25.7, 4.8, 8.4, 3.05, 0.3, slab));
  group.add(fbox(63.9, -25.7, 5.0, 8.6, 3.3, 0.14, kit.mat.flat(C.teal)));
  for (const v of [-29.2, -22.2]) {
    const [x, z] = F.w(65.9, v);
    group.add(kit.column(x, 0, z, 0.14, 3.05, kit.mat.frame('#59636b'), 8));
  }
  // name board standing on the front edge of the canopy
  group.add(fbox(66.1, -25.7, 0.16, 6.4, 3.44, 1.3, kit.mat.flat(C.navy)));
  const sign = kit.paintedWall(F.w(66.24, -22.5), F.w(66.24, -28.9), 3.44, 4.74, (g, w, h) => {
    kit.draw.fill(g, 0, 0, w, h, C.navy);
    kit.draw.fill(g, 0.3, 0.17, w - 0.6, 0.05, '#b89b5e');
    kit.draw.text(g, 'TUS', w / 2, 0.36, 0.72, { align: 'center', weight: 700 });
  }, { ppm: 48 });
  sign.userData.noShadow = true;
  group.add(sign);
}

function drum(group) {
  const [x, z] = F.w(-2.7, 5.7);
  group.add(kit.column(x, 0, z, 3.35, 2 * H + 0.9, kit.mat.concrete(C.drum), 22));
  group.add(kit.column(x, 2 * H + 0.9, z, 3.43, 0.14, kit.mat.flat('#4d4a45'), 22));
  group.add(kit.column(x, 2 * H + 0.98, z, 3.2, 0.1, kit.mat.flat(C.roof), 22));
  // one tall dark window at the upper level, facing the car park
  const slot = kit.paintedWall(F.w(-3.3, 9.1), F.w(-2.1, 9.1), 4.5, 7.4, (g, w, h) => kit.draw.window(g, 0, 0, w, h, { frame: '#2b3035', fw: 0.08, rows: 2, top: '#5c7385', bottom: '#33434f' }), { ppm: 24 });
  slot.userData.noShadow = true;
  group.add(slot);
}

// ------------------------------------------------------------------ module
export default {
  id: 'main',
  floorY: [0, H, 2 * H],
  floorH: H,
  labelAt: F.w(12, -24),

  build({ building }) {
    const group = new THREE.Group();
    const levels = rings(building);
    const roof = kit.mat.roof(C.roof);
    const soffit = kit.mat.flat('#bcbcb7');
    levels.forEach((polys, level) => {
      const y0 = level * H, y1 = y0 + H;
      const above = levels[level + 1] || [];
      for (const ring of polys) {
        group.add(kit.facades(ring, y0, y1, (g, w, h, info) => paintEdge(g, w, h, info, level), { ppm: 14, minLen: 0.5, fallback: kit.mat.flat(C.block) }));
        group.add(kit.cap(ring, y1, roof));
        if (level > 0) group.add(kit.cap(ring, y0 - 0.03, soffit, { down: true }));
        fascias(group, ring, y1, level, above);
      }
    });
    streetRoof(group);
    roofKit(group);
    entrance(group);
    drum(group);
    return group;
  },
};
