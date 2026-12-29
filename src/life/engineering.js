// What stands and hangs in the corridors and the entrance hall of the Engineering Building, placed
// from the photos in Jim Carney's review of 17 December 2026. The walls, doors and colours are in
// src/inside-engineering.js; this is the furniture. (u, v) are the building's own axes: u north, v west.

import { C } from './props.js';

const RED = '#c9252d', OAK = '#8f5f43', SEAT = '#4f7a34', TIMBER = '#c07a4a', RAIL = '#c58f5c', PINK = '#e4385a';

/** A café chair in green plastic, facing the way `turn` says (quarter turns from +z). */
function greenChair(b, x, z, turn) {
  const [fx, fz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][turn & 3];
  b.box(x, 0.43, z, 0.42, 0.04, 0.42, SEAT, { bottom: true });
  for (const i of [-1, 1]) for (const k of [-1, 1]) b.box(x + i * 0.18, 0, z + k * 0.18, 0.035, 0.43, 0.035, '#416829');
  for (const i of [-0.17, -0.085, 0, 0.085, 0.17]) b.box(x - fx * 0.2 + (fx ? 0 : i), 0.47, z - fz * 0.2 + (fx ? i : 0), 0.035, 0.3, 0.035, SEAT);
  b.box(x - fx * 0.2, 0.76, z - fz * 0.2, fx ? 0.04 : 0.42, 0.07, fx ? 0.42 : 0.04, SEAT);
}
/** A square timber table with a chair on each of the sides asked for. */
function cafeTable(b, sides = [0, 1, 2, 3]) {
  b.shadow(0, 0, 1.6, 1.6);
  b.box(0, 0.71, 0, 0.72, 0.04, 0.72, OAK, { bottom: true });
  b.box(0, 0, 0, 0.07, 0.71, 0.07, C.ink); b.box(0, 0, 0, 0.42, 0.03, 0.42, C.ink);
  for (const s of sides) { const [x, z] = [[0, -0.62], [-0.62, 0], [0, 0.62], [0.62, 0]][s]; greenChair(b, x, z, s); }
}
/** A long folding table, its top white. */
function foldingTable(b, w = 1.8) {
  b.shadow(0, 0, w, 0.75);
  b.box(0, 0.71, 0, w, 0.045, 0.72, '#eef0f2', { bottom: true });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.28);
    for (const k of [-1, 1]) b.beam([x, 0.71, k * 0.24], [x + s * 0.1, 0, k * 0.28], 0.03, C.leg);
    b.beam([x + s * 0.05, 0.3, -0.27], [x + s * 0.05, 0.3, 0.27], 0.025, C.leg);
  }
}
/** A big office copier, its front to +z. */
function copier(b) {
  b.shadow(0, 0, 0.9, 0.85);
  b.box(0, 0.04, 0, 0.64, 0.86, 0.64, '#2c2d31');
  b.box(0.2, 0.06, 0.325, 0.24, 0.82, 0.02, '#e7e2d3'); // the pale strip of the front
  for (const y of [0.14, 0.32, 0.5]) { b.box(-0.1, y, 0.325, 0.36, 0.15, 0.015, '#36383d'); b.box(-0.1, y + 0.11, 0.338, 0.14, 0.02, 0.012, '#17181b'); }
  b.box(0, 0.9, -0.02, 0.68, 0.16, 0.6, '#222327'); b.box(-0.04, 1.06, -0.05, 0.6, 0.09, 0.5, '#2f3136'); // the glass and the feeder
  b.quad([0.02, 0.92, 0.46], [0.32, 0.92, 0.46], [0.32, 1.06, 0.33], [0.02, 1.06, 0.33], '#15161a');
  b.quad([0.05, 0.94, 0.452], [0.29, 0.94, 0.452], [0.29, 1.045, 0.35], [0.05, 1.045, 0.35], '#6fa9c9');
  b.box(-0.42, 0.3, 0, 0.16, 0.35, 0.5, '#2c2d31'); // the tray at the side
}
const bin = (b, x, z, hex, lid, { w = 0.36, h = 0.62 } = {}) => { b.box(x, 0, z, w, h, w * 0.9, hex); b.box(x, h, z, w + 0.03, 0.07, w * 0.9 + 0.03, lid); b.box(x, h + 0.07, z, w * 0.6, 0.05, w * 0.55, lid); };
const extinguisher = (b, x, z) => { b.post(x, 0.12, z, 0.07, 0.07, 0.42, RED, { n: 8 }); b.post(x, 0.54, z, 0.03, 0.03, 0.08, C.ink, { n: 6 }); b.box(x + 0.05, 0.56, z, 0.12, 0.03, 0.03, C.ink); };
/** A column radiator against the wall behind, w wide. */
const radiator = (b, w = 1.2) => { b.box(0, 0.16, 0.06, w, 0.56, 0.08, '#eceae4'); for (let x = -w / 2 + 0.05; x < w / 2; x += 0.06) b.box(x, 0.18, 0.105, 0.025, 0.52, 0.015, '#d9d6ce'); };
/** A plant in a pot, h high. */
function plant(b, h = 1.6) {
  b.post(0, 0, 0, 0.16, 0.2, 0.34, '#d9d4c8');
  b.post(0, 0.34, 0, 0.02, 0.015, h * 0.55, '#6b5136', { n: 5, cap: false });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = 0.55 + ((i * 7) % 16) / 16 * (h - 0.6), r = 0.16 + ((i * 5) % 7) * 0.035;
    b.quad([Math.sin(a) * 0.03, y, Math.cos(a) * 0.03], [Math.sin(a + 0.35) * r, y + 0.08, Math.cos(a + 0.35) * r], [Math.sin(a) * (r + 0.12), y - 0.02, Math.cos(a) * (r + 0.12)], [Math.sin(a - 0.35) * r, y + 0.03, Math.cos(a - 0.35) * r], i % 3 ? '#4d8a3f' : '#6aa552');
  }
}

export function dressEngineering(S, ctx) {
  const { F } = ctx, [G, L1, L2] = F, b = S.art;
  const north = [1, 0], south = [-1, 0], east = [0, -1], west = [0, 1];
  /** A picture on a wall: its middle at (u, v), its foot at height y, facing (du, dv). */
  const hang = (Fj, u, v, way, name, y, w, h) => S.put(Fj, u, v, ...way).poster(name, 0, y, 0, w, h);
  /** A handrail along a wall, from one end to the other (either along u or along v), `out` from it. */
  const handrail = (Fj, u0, v0, u1, v1, way) => {
    const [x0, z0] = ctx.toXZ(u0 + way[0] * 0.08, v0 + way[1] * 0.08), [x1, z1] = ctx.toXZ(u1 + way[0] * 0.08, v1 + way[1] * 0.08);
    b.move(0, Fj.y, 0); b.beam([x0, 0.92, z0], [x1, 0.92, z1], 0.05, RAIL);
  };

  // ---------------------------------------------------------------- the entrance hall
  const tables = [[40.75, 4.75], [40.75, 2.95], [42.45, 4.75], [42.45, 2.95], [42.45, 1.15], [44.35, 4.85], [46.05, 4.85]];
  tables.forEach(([u, v], i) => {
    S.put(G, u, v, ...north); cafeTable(b, i > 4 ? [0, 2, i % 2 ? 1 : 3] : [0, 1, 2, 3]); S.block(1.0, 1.0);
    if (i === 1 || i === 5) S.near(0, i === 1 ? -0.6 : 0.6, i === 1 ? 0 : Math.PI, { pose: 'sit' });
  });
  S.put(G, 39.2, 1.75, ...north); // the drinks machine
  b.shadow(0, 0, 1, 0.9); b.box(0, 0, 0, 0.94, 1.86, 0.78, '#222327'); b.poster('vending', -0.11, 0.2, 0.395, 0.66, 1.56); b.box(0.35, 1.1, 0.395, 0.14, 0.3, 0.01, '#3c4047'); b.box(0.35, 1.3, 0.402, 0.1, 0.06, 0.004, '#7fd0e6'); S.block(0.94, 0.78);
  for (const [u, v, h] of [[39.15, 0.65, 2.0], [41.1, 0.5, 1.5]]) { S.put(G, u, v, ...north); plant(b, h); S.block(0.36, 0.36); }
  S.put(G, 47.4, 5.35, ...east); b.post(0, 0, 0, 0.19, 0.19, 0.78, '#aeb3b8', { n: 14 }); b.post(0, 0.78, 0, 0.19, 0.12, 0.1, '#c6cacd', { n: 14 }); b.box(0, 0.45, 0.19, 0.12, 0.14, 0.01, C.ink); S.block(0.38, 0.38);
  // mats: a ribbed one in the floor at the front doors, dark ones by the doors to the atrium
  S.put(G, 45.55, 1.15, ...west); b.box(0, 0.004, 0, 2.6, 0.008, 1.8, '#83837c'); for (let x = -1.25; x < 1.3; x += 0.1) b.box(x, 0.012, 0, 0.03, 0.004, 1.78, '#5d5d58');
  S.put(G, 48.9, 3.5, ...north); b.box(0, 0.004, 0, 1.7, 0.01, 2.4, '#2e3136');
  S.put(G, 52.3, 3.5, ...north); b.box(0, 0.004, 0, 2.3, 0.01, 1.5, '#2e3136');
  // the band on the café's glass, and the timber slats that lean out over the hall from above it
  for (let i = 0; i < 4; i++) hang(G, 40.25 + i * 3.02, 5.82, east, 'best', 0.42, 3.0, 0.72);
  {
    const y0 = 2.62, y1 = 7.72, v0 = 5.86, v1 = 3.7, ua = 38.85, ub = 50.85, n = 34;
    const at = (u, q) => { const v = v0 + (v1 - v0) * q, [x, z] = ctx.toXZ(u, v); return [x, y0 + (y1 - y0) * q, z]; };
    b.move(0, G.y, 0);
    b.quad(at(ua, 0), at(ub, 0), at(ub, 1), at(ua, 1), '#2a211b');
    for (let i = 0; i < n; i++) {
      const [x0, yy0, z0] = at(ua, (i + 0.08) / n), [x1, , z1] = at(ub, (i + 0.08) / n), [x2, yy2, z2] = at(ub, (i + 0.78) / n), [x3, , z3] = at(ua, (i + 0.78) / n);
      const [ox, oz] = [-ctx.toXZ(0, 1)[0] + ctx.toXZ(0, 0)[0], -ctx.toXZ(0, 1)[1] + ctx.toXZ(0, 0)[1]].map((q) => q * 0.04);
      b.quad([x0 + ox, yy0, z0 + oz], [x1 + ox, yy0, z1 + oz], [x2 + ox, yy2, z2 + oz], [x3 + ox, yy2, z3 + oz], i % 3 === 1 ? '#cf9a62' : i % 3 ? '#c48c54' : '#b87f48');
    }
    for (const u of [41, 44, 47]) for (const q of [0.6, 0.78]) { const p = at(u, q), r = at(u + 1.1, q); b.beam([p[0], p[1] - 0.06, p[2]], [r[0], r[1] - 0.06, r[2]], 0.05, '#fdfbf2'); }
  }
  S.put(G, 46.0, 5.5, ...east, 2.86); b.post(0, 0, 0, 0.01, 0.01, 0.01, C.ink); for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * Math.PI, c = ((i + 1) / 14) * 2 * Math.PI; b.tri([0, 0.16, 0.02], [Math.sin(a) * 0.17, 0.16 + Math.cos(a) * 0.17, 0.02], [Math.sin(c) * 0.17, 0.16 + Math.cos(c) * 0.17, 0.02], '#f7f7f4'); } b.box(0, 0.16, 0.025, 0.012, 0.12, 0.006, C.ink); b.box(0.05, 0.155, 0.025, 0.09, 0.012, 0.006, C.ink);

  // ---------------------------------------------------------------- the atrium on the ground floor
  // beside the glass doors: timber panels, notices and the fire point
  for (const [v, w] of [[5.45, 1.1], [1.35, 0.8]]) { S.put(G, 51.02, v, ...north); b.box(0, 0.1, 0.02, w, 2.85, 0.03, '#a8683e'); }
  hang(G, 51.07, 5.2, north, 'notice', 1.25, 0.4); hang(G, 51.07, 5.65, north, 'poster-1', 1.2, 0.36); hang(G, 51.07, 1.45, north, 'fire', 1.75, 0.22);
  S.put(G, 51.16, 1.2, ...north); extinguisher(b, 0, 0); extinguisher(b, 0.2, 0);
  // the front of X103 to X101, and the wall west of it: screens, posters, and white folding tables below
  S.put(G, 57.61, 2.15, ...south); b.box(0, 0.75, 0.01, 1.7, 1.7, 0.03, '#26211f'); b.box(0, 0.82, 0.02, 1.56, 1.56, 0.03, '#4f5f66');
  S.put(G, 56.2, 7.3, ...south); foldingTable(b, 1.5); S.block(1.5, 0.72);
  for (let i = 0; i < 4; i++) { S.put(G, 57.1, 11.9 + i * 1.85, ...south); foldingTable(b, 1.8); } S.put(G, 57.1, 14.7, ...south); S.block(7.4, 0.72);
  hang(G, 57.58, 13.1, south, 'tus-board', 0.95, 2.1);
  S.put(G, 57.62, 14.95, ...south); b.box(0, 0.1, 0.02, 1.15, 2.2, 0.03, '#b9703f'); b.box(0, 2.3, 0.02, 1.15, 0.9, 0.04, '#2b2320'); for (let y = 2.36; y < 3.15; y += 0.08) b.box(0, y, 0.045, 1.15, 0.025, 0.02, '#4a3d37'); b.poster('poster-2', 0, 1.15, 0.045, 0.5);
  for (let i = 0; i < 5; i++) { S.put(G, 57.6, 16.1 + i * 0.78, ...south); b.beam([0, 1.75, 0], [0, 1.75, 0.16], 0.05, C.ink); b.box(0, 1.5, 0.18, 0.62, 0.42, 0.05, C.ink); b.poster(`laptop-${(i % 4) + 1}`, 0, 1.53, 0.207, 0.57, 0.35); }
  hang(G, 55.4, 23.4, east, 'exit', 2.45, 0.5); // over the far doors
  S.put(G, 57.6, 5.9, ...south); b.box(0, 2.1, 0.03, 5.3, 0.55, 0.05, '#2b2320'); for (let y = 2.16; y < 2.62; y += 0.07) b.box(0, y, 0.06, 5.3, 0.022, 0.03, '#4a3d37'); // the dark band over the doors

  // ---------------------------------------------------------------- the corridor on Level 1
  // Research on Walls: big black letters along the wall, framed papers above them by year
  hang(L1, 63.95, 23.53, east, 'research', 0.13, 11.2, 0.98);
  for (const [i, year] of [[0, 2024], [1, 2025], [2, 2026], [3, 2027]]) {
    const u = 59.4 + i * 2.55;
    for (const du of [-0.34, 0.34]) for (const y of [1.46, 1.95]) { S.put(L1, u + du, 23.54, ...east); b.box(0, y, 0.015, 0.52, 0.37, 0.03, C.ink); b.poster(`paper-${(i + (du > 0 ? 1 : 0)) % 2 + 1}`, 0, y + 0.03, 0.032, 0.46, 0.31); }
    hang(L1, u - 0.36, 23.53, east, `y${year}`, 1.27, 0.46);
  }
  // W: the water dispenser on the lime wall, with its bins, the fire point and a radiator
  S.put(L1, 41.1, 21.72, ...west); b.box(0.02, 0.004, 0.22, 0.95, 0.008, 0.9, '#26282b'); b.box(0, 0, 0, 0.32, 1.06, 0.36, '#1d1e21'); b.box(0, 0.72, 0.185, 0.24, 0.22, 0.01, '#0f1012'); b.box(0.05, 0.98, 0.185, 0.1, 0.05, 0.01, '#4aa3dd'); S.block(0.32, 0.36);
  S.put(L1, 40.45, 21.75, ...west); bin(b, 0, 0, '#e9e9e6', '#f6f6f4'); S.block(0.36, 0.34);
  S.put(L1, 41.75, 21.85, ...west); b.post(0, 0, 0, 0.12, 0.17, 0.3, '#d2232c', { cap: false }); b.post(0, 0.02, 0, 0.12, 0.12, 0.02, '#8f141b');
  for (const u of [39.75, 39.95]) { S.put(L1, u, 21.55, ...west); extinguisher(b, 0, 0); }
  hang(L1, 39.85, 21.47, west, 'fire', 1.75, 0.26);
  S.put(L1, 41.35, 21.46, ...west); b.box(0, 0.55, 0.01, 0.62, 1.2, 0.04, '#8a4f2b'); b.box(0.08, 0.6, 0.02, 0.26, 1.1, 0.04, '#38444a'); b.box(-0.18, 0.6, 0.02, 0.22, 1.1, 0.045, TIMBER);
  S.put(L1, 42.9, 21.47, ...west); radiator(b, 1.3);
  // V: the copier by the waste collection point, and a handrail along the wall
  S.put(L1, 27.9, 23.22, ...east); copier(b); S.block(0.7, 0.66);
  S.put(L1, 26.85, 23.36, ...east); bin(b, 0, 0, '#8b9094', '#4b3a35', { w: 0.38, h: 0.68 }); S.block(0.38, 0.36);
  hang(L1, 26.75, 23.53, east, 'waste', 1.35, 0.42); hang(L1, 27.15, 23.53, east, 'notice', 1.45, 0.3); hang(L1, 28.1, 23.53, east, 'poster-1', 1.2, 0.28); hang(L1, 28.45, 23.53, east, 'poster-1', 1.4, 0.28);
  handrail(L1, 20.3, 23.62, 26.6, 23.62, east); handrail(L1, 28.4, 23.62, 31.2, 23.62, east);
  handrail(L1, 39.4, 23.58, 50.8, 23.58, east);
  // U: the rail along the labs past U212, and the COMAND board on its timber panel over the atrium
  handrail(L1, 12.42, 30.2, 12.5, 36.5, north);
  S.put(L1, 12.75, 15.9, ...north); b.box(0, 0.1, 0.01, 2.8, 3.1, 0.04, '#b9703f'); b.poster('comand', 0, 1.15, 0.035, 2.2, 1.85);
  // the signs over the doors: keep left, and the way out
  for (const [x, y, z, nx, nz] of ctx.keepLeft) { b.move(x, y, z, Math.atan2(nx, nz)); b.box(0, 0, 0, 0.5, 0.34, 0.02, C.ink); b.poster('keep-left', 0, 0, 0.012, 0.5, 0.34); }
  for (const u of [58.15, 69.94]) { S.put(L1, u - 0.12, 22.5, ...south); b.poster('exit', 0, 2.86, 0.02, 0.4); }

  // ---------------------------------------------------------------- Level 2
  S.put(L2, 4.75, 23.02, ...east); copier(b); S.block(0.7, 0.66);
  hang(L2, 4.55, 23.28, east, 'poster-1', 1.35, 0.28); hang(L2, 4.9, 23.28, east, 'poster-1', 1.35, 0.28);
  handrail(L2, 5.3, 23.38, 8.0, 23.38, east);
  // the end of the corridor: a white door to a small room, a dark floor in front
  S.put(L2, 0.32, 21.45, ...north); b.box(0, 0, 0.02, 1.02, 2.12, 0.05, '#d3cfc7'); b.box(0, 0.01, 0.03, 0.92, 2.05, 0.05, '#edebe6'); b.box(0.12, 0.72, 0.035, 0.2, 1.0, 0.05, '#b5845c'); b.box(0.12, 0.75, 0.04, 0.14, 0.94, 0.05, '#2c3a42'); b.box(0.36, 0.95, 0.06, 0.12, 0.03, 0.06, '#9ca2a8'); b.box(0, 0.02, 0.036, 0.9, 0.15, 0.05, '#8f9499');
  S.put(L2, 2.1, 22.05, ...north); b.box(0, 0.002, 0, 2.45, 0.012, 3.6, '#2b2d30');
  // the U300 lobby: bins by the doors
  for (const [u, v, hex] of [[7.75, 16.2, '#8d969c'], [4.75, 16.2, '#33373d']]) { S.put(L2, u, v, ...west); bin(b, 0, 0, hex, '#4c5358', { w: 0.42, h: 0.75 }); S.block(0.42, 0.4); }
  // the coloured strips on the wall of the V stairs
  S.put(L2, 28.6, 17.76, ...west); b.box(0, 1.1, 0.01, 2.0, 1.2, 0.02, '#f08a2a'); for (let i = 0; i < 15; i++) b.box(-0.9 + i * 0.128, 1.3 + ((i * 7) % 5) * 0.05, 0.025, 0.06, 0.35 + ((i * 5) % 7) * 0.07, 0.02, ['#2f8f6b', '#d9402f', '#f4d13d', '#7a4a9a', '#e9e2d0'][i % 5]);

  // the lamps that hang in the atria
  for (const u of [14.2, 18.0, 52.9, 56.1, 91.0, 94.8]) for (const v of [4.5, 10.5, 16.5]) {
    S.put(L2, u, v, ...north, 2.4); b.beam([0, 0.62, 0], [0, 1.9, 0], 0.012, '#8d9196'); b.post(0, 0.34, 0, 0.09, 0.09, 0.28, '#8d9196', { n: 8 }); b.post(0, 0, 0, 0.25, 0.1, 0.34, '#e8dcae', { n: 10, cap: false });
  }
}
