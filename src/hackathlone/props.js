// The things the set-up is made of. Each one draws itself on a Build that has
// been moved to its spot: it faces +z, its middle at the origin, its foot at 0.

import { piece } from './art.js';

export const C = {
  blue: '#0042a6', deep: '#002f78', neon: '#eafe07', orange: '#ff883e', white: '#f7f8fa', ink: '#14171d',
  top: '#f1f2f4', leg: '#59616e', grey: '#8d96a3', steel: '#c3cad3', wood: '#c9a06a', pale: '#e3c795',
  chair: '#3a66b8', dark: '#262c37', screen: '#0d1626', cup: '#fbfbfb', green: '#3d8f5f', fabric: '#2f4f86',
};
const CUPS = ['#fbfbfb', '#d9563a', '#2f6bd1', '#f2c531', '#3d8f5f'];
/** A steady random number for a spot, so a table always looks the same. */
const rnd = (i) => { const s = Math.sin(i * 91.7 + 47.3) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ signs and banners
export function rollup(b, name, w = 0.86) {
  const h = w * piece(name).ratio;
  b.shadow(0, 0, w + 0.2, 0.5);
  b.box(0, 0, 0, w + 0.04, 0.07, 0.24, C.steel);
  b.poster(name, 0, 0.08, 0.02, w, h);
  b.quad([w / 2, 0.08, 0], [-w / 2, 0.08, 0], [-w / 2, 0.08 + h, 0], [w / 2, 0.08 + h, 0], '#cfd5dd');
  b.box(0, 0.08 + h, 0.01, w + 0.03, 0.025, 0.04, C.steel);
}
/** Two big posters, one above the other: the event banner. */
export function standee(b, w = 0.9) {
  const h = w * piece('standee-bottom').ratio;
  b.shadow(0, 0, w + 0.3, 0.6);
  b.box(0, 0, 0, w + 0.06, 0.06, 0.4, C.ink);
  b.poster('standee-bottom', 0, 0.06, 0.03, w);
  b.poster('standee-top', 0, 0.06 + h, 0.03, w);
  b.box(0, 0.06, 0, w, h * 2, 0.04, C.white);
}
/** A wall of fabric with the name on it, to stand or be photographed in front of. */
export function backdrop(b, w = 4.2) {
  const h = w * piece('backdrop').ratio;
  b.shadow(0, 0, w + 0.3, 0.6);
  b.poster('backdrop', 0, 0.04, 0.03, w);
  b.box(0, 0.04, -0.02, w, h, 0.06, C.ink);
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.1), 0, 0, 0.08, 0.04, 0.7, C.leg);
  return h;
}
/** A picture on an easel. */
export function easel(b, name, w = 0.8, y = 0.85) {
  const h = w * piece(name).ratio;
  b.shadow(0, -0.05, w * 0.8, 0.6);
  for (const s of [-1, 1]) b.beam([s * w * 0.3, 0, 0.16], [s * w * 0.12, y + h, -0.02], 0.035, C.wood);
  b.beam([0, 0, -0.45], [0, y + h * 0.9, -0.05], 0.035, C.wood);
  b.box(0, y - 0.04, 0.08, w * 0.7, 0.03, 0.07, C.wood);
  b.picture(name, [-w / 2, y, 0.1], [w / 2, y, 0.1], [w / 2, y + h, 0.02], [-w / 2, y + h, 0.02]);
  b.quad([w / 2, y, 0.08], [-w / 2, y, 0.08], [-w / 2, y + h, 0.0], [w / 2, y + h, 0.0], C.white);
}
/** A whiteboard on wheels. */
export function board(b, name, w = 1.8) {
  const h = w * piece(name).ratio, y = 0.8;
  b.shadow(0, 0, w, 0.5);
  for (const s of [-1, 1]) { b.box(s * w * 0.46, 0, 0, 0.05, y + h, 0.05, C.grey); b.box(s * w * 0.46, 0, 0, 0.06, 0.05, 0.6, C.grey); }
  b.poster(name, 0, y, 0.035, w);
  b.box(0, y - 0.02, 0, w + 0.06, h + 0.04, 0.05, C.white);
  b.box(0, y - 0.06, 0.06, w * 0.5, 0.03, 0.09, C.steel);
}
/** A poster flat on a wall, its middle at eye height. */
export function onWall(b, name, w, y = 1.6) {
  const h = w * piece(name).ratio;
  b.poster(name, 0, y - h / 2, 0.03, w, h);
  b.box(0, y - h / 2 - 0.012, 0.012, w + 0.024, h + 0.024, 0.024, C.white);
}
/** A flag on a curved pole. */
export function flag(b, name, h = 3.4) {
  const w = 0.82, y0 = h - w * piece(name).ratio;
  b.shadow(0, 0, 0.9, 0.9);
  b.beam([-0.5, 0.04, 0], [0.5, 0.04, 0], 0.07, C.ink); b.beam([0, 0.04, -0.5], [0, 0.04, 0.5], 0.07, C.ink);
  b.post(-w / 2, 0, 0, 0.028, 0.02, h + 0.1, C.steel, { n: 6 });
  for (const s of [1, -1]) {
    const L = s * -w / 2, R = s * w / 2, z = s * 0.012;
    b.picture(name, [L, y0, z], [R, y0, z], [R, h, z], [L, h, z]);
  }
}
/** A banner hanging flat from its top edge, with a picture on one side or both. */
export function hung(b, name, w, { both = false, rod = true } = {}) {
  const h = w * piece(name).ratio;
  for (const s of both ? [1, -1] : [1]) b.picture(name, [s * -w / 2, -h, s * 0.02], [s * w / 2, -h, s * 0.02], [s * w / 2, 0, s * 0.02], [s * -w / 2, 0, s * 0.02]);
  if (!both) b.quad([w / 2, -h, 0], [-w / 2, -h, 0], [-w / 2, 0, 0], [w / 2, 0, 0], C.blue); // its plain back
  if (rod) for (const y of [0, -h]) b.box(0, y - 0.03, 0, w + 0.12, 0.06, 0.06, C.leg);
  return h;
}
/** A direction sign on two legs. */
export function direction(b, name, w = 1.0) {
  const h = w * piece(name).ratio, y = 0.75;
  b.shadow(0, 0, w, 0.5);
  for (const s of [-1, 1]) { b.box(s * w * 0.42, 0, -0.03, 0.05, y + h + 0.04, 0.05, C.ink); b.box(s * w * 0.42, 0, 0, 0.06, 0.04, 0.55, C.ink); }
  b.poster(name, 0, y, 0.025, w);
  b.box(0, y - 0.02, 0.005, w + 0.04, h + 0.04, 0.03, C.ink);
}

// ------------------------------------------------------------------ tables and chairs
/** A folding table; with `cloth`, dressed to the floor with that picture on the front. */
export function desk(b, w = 1.8, cloth = null, { d = 0.72, h = 0.75 } = {}) {
  b.shadow(0, 0, w + 0.2, d + 0.2);
  if (cloth) {
    b.box(0, 0.01, 0, w, h - 0.01, d, C.blue, { top: C.blue });
    const ch = Math.min(h - 0.04, w * piece(cloth).ratio);
    b.poster(cloth, 0, h - ch - 0.02, d / 2 + 0.006, ch / piece(cloth).ratio, ch);
  } else {
    b.box(0, h - 0.04, 0, w, 0.04, d, C.top, { bottom: true });
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.2), z = d / 2 - 0.12;
      for (const e of [-1, 1]) b.box(x, 0, e * z, 0.035, h - 0.04, 0.035, C.dark);
      for (const y of [0.14, h - 0.1]) b.box(x, y, 0, 0.03, 0.03, z * 2, C.dark);
    }
  }
}
export function chair(b, x, z, turn = 0, seat = C.chair) {
  // turn: the way the sitter faces, in quarter turns from +z
  const [fx, fz] = [[0, 1], [1, 0], [0, -1], [-1, 0]][turn & 3];
  b.box(x, 0.42, z, 0.4, 0.04, 0.4, seat, { bottom: true });
  b.box(x - fx * 0.19, 0.46, z - fz * 0.19, fx ? 0.04 : 0.4, 0.38, fx ? 0.4 : 0.04, seat);
  b.box(x, 0, z, 0.05, 0.42, 0.05, C.leg, {});
  b.box(x, 0, z, 0.42, 0.03, 0.05, C.leg); b.box(x, 0, z, 0.05, 0.03, 0.42, C.leg);
}
export function stool(b, x, z, h = 0.62) {
  b.post(x, h - 0.05, z, 0.17, 0.17, 0.05, C.dark);
  b.post(x, 0, z, 0.03, 0.03, h - 0.05, C.leg, { n: 6, cap: false });
  b.post(x, 0, z, 0.18, 0.16, 0.03, C.leg);
}
/** A laptop open on a table at height y; `back` 1 turns its screen to +z, -1 to -z. */
export function laptop(b, x, y, z, i = 0, back = 1) {
  const w = 0.33, d = 0.22;
  b.box(x, y, z, w, 0.016, d, i % 3 === 0 ? '#3b4250' : '#b4bcc7');
  const zb = z - back * d * 0.5, zt = z - back * (d * 0.5 + 0.07), y1 = y + 0.215;
  const [l, r] = back > 0 ? [x - w / 2, x + w / 2] : [x + w / 2, x - w / 2];
  b.picture(`laptop-${(i % 4) + 1}`, [l + back * 0.01, y + 0.02, zb], [r - back * 0.01, y + 0.02, zb], [r - back * 0.01, y1 - 0.008, zt], [l + back * 0.01, y1 - 0.008, zt]);
  b.quad([r, y + 0.01, zb - back * 0.008], [l, y + 0.01, zb - back * 0.008], [l, y1, zt - back * 0.008], [r, y1, zt - back * 0.008], i % 3 === 0 ? '#2d323d' : '#9ba4b0');
}
/** Cups, bottles and paper left about on a table top. */
export function clutter(b, w, d, y, seed, n = 4) {
  for (let i = 0; i < n; i++) {
    const x = (rnd(seed + i * 3) - 0.5) * (w - 0.2), z = (rnd(seed + i * 3 + 1) - 0.5) * d, t = rnd(seed + i * 3 + 2);
    if (t < 0.4) b.post(x, y, z, 0.034, 0.042, 0.1, CUPS[Math.floor(t * 12.4)], { n: 7 });
    else if (t < 0.65) { b.post(x, y, z, 0.033, 0.033, 0.17, '#bfe0f2', { n: 6 }); b.post(x, y + 0.17, z, 0.016, 0.016, 0.04, '#2f6bd1', { n: 5 }); }
    else b.box(x, y, z, 0.21, 0.006, 0.15, t < 0.85 ? '#ffffff' : '#fff27a');
  }
}
/** Name cards on their lanyards, laid out in heaps across a table top `w` by `d`. */
export function lanyards(b, w, d, y, n, rand) {
  for (let k = 0; k < n; k++) {
    const x = (rand() - 0.5) * (w - 0.24), z = (rand() - 0.5) * (d - 0.2), ink = k % 3 ? '#1b1e24' : '#e9ebee';
    b.box(x, y, z, 0.2, 0.01, 0.018, ink); b.box(x + 0.08, y, z + 0.05, 0.018, 0.012, 0.15, ink);
    if (k % 2) { b.box(x - 0.03, y + 0.008, z + 0.05, 0.085, 0.006, 0.12, '#14161a'); b.box(x - 0.03, y + 0.014, z + 0.04, 0.07, 0.002, 0.03, C.white); }
  }
}
export function monitor(b, x, y, z, i = 0, back = 1, w = 0.54) {
  const h = w * 0.58, y0 = y + 0.12, [l, r] = back > 0 ? [x - w / 2, x + w / 2] : [x + w / 2, x - w / 2];
  b.box(x, y, z, 0.2, 0.015, 0.16, C.dark); b.box(x, y, z - back * 0.03, 0.04, 0.2, 0.03, C.dark);
  b.box(x, y0 - 0.012, z - back * 0.005, w + 0.024, h + 0.024, 0.03, C.dark);
  b.picture(`laptop-${(i % 4) + 1}`, [l, y0, z + back * 0.012], [r, y0, z + back * 0.012], [r, y0 + h, z + back * 0.012], [l, y0 + h, z + back * 0.012]);
}
export function roundTable(b, r = 0.62, top = C.pale) {
  b.shadow(0, 0, r * 2.2, r * 2.2);
  b.post(0, 0.7, 0, r, r, 0.04, top, { n: 18 });
  b.post(0, 0, 0, 0.05, 0.05, 0.7, C.leg, { cap: false }); b.post(0, 0, 0, 0.32, 0.28, 0.03, C.leg, { n: 12 });
}
/** A long meeting table with rounded ends. */
export function ovalTable(b, w = 2.4, d = 1.1, top = C.pale) {
  b.shadow(0, 0, w + 0.1, d + 0.2);
  const n = 28, round = (q) => Math.sign(q) * Math.abs(q) ** 0.62;
  const p = (i, y) => { const a = (i / n) * Math.PI * 2; return [(round(Math.sin(a)) * w) / 2, y, (round(Math.cos(a)) * d) / 2]; };
  for (let i = 0; i < n; i++) { b.tri([0, 0.74, 0], p(i, 0.74), p(i + 1, 0.74), top); b.quad(p(i, 0.7), p(i + 1, 0.7), p(i + 1, 0.74), p(i, 0.74), '#c9a878'); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.beam([sx * w * 0.34, 0, sz * d * 0.34], [sx * w * 0.3, 0.7, sz * d * 0.28], 0.05, C.steel);
}
export function beanbag(b, x, z, hex) {
  b.shadow(x, z, 0.95, 0.95);
  b.post(x, 0, z, 0.36, 0.46, 0.2, hex, { n: 10, cap: false }); b.post(x, 0.2, z, 0.46, 0.2, 0.3, hex, { n: 10 });
}

// ------------------------------------------------------------------ what stands at the two desks
/** Low felt boards, hinged in two, with a picture on the front and one on the back. */
export function displayBoards(b, front, back) {
  const w = 1.4, h = 1.22, y = 0.06, felt = '#1c4a9c', teal = '#17596b', t = 0.6, c = Math.cos(t), s = Math.sin(t);
  b.shadow(0.4, 0.2, w * 1.8, 1);
  b.box(0, y, 0, w, h, 0.04, teal);
  const ex = w / 2 + 0.95 * c, ez = 0.95 * s;
  b.quad([w / 2, y, 0], [ex, y, ez], [ex, y + h, ez], [w / 2, y + h, 0], felt);
  for (const [x, z] of [[-w / 2, 0], [w / 2, 0], [ex, ez]]) b.box(x, 0, z, 0.05, y + h, 0.05, C.leg);
  const fw = 1.24; b.poster(front, 0, y + h - fw * piece(front).ratio - 0.1, 0.03, fw);
  const bw = 0.6, bh = bw * piece(back).ratio, y0 = y + h - bh - 0.12;
  b.picture(back, [bw / 2, y0, -0.03], [-bw / 2, y0, -0.03], [-bw / 2, y0 + bh, -0.03], [bw / 2, y0 + bh, -0.03]);
}
/** One side of a timber office built out from a wall: panels, a brass strip, a row of frosted windows. `sign`: a black plate over them; `door`: a door in it. */
export function kiosk(b, w, { sign = false, door = false, bays = Math.max(1, Math.round(w / 0.8)) } = {}) {
  const timber = '#8f4f2b', dark = '#743d20', light = '#a8643a';
  b.box(0, 0, 0.06, w, 2.8, 0.12, timber);
  b.box(0, 0, 0.07, w, 0.12, 0.16, '#33201a');
  b.box(0, 2.18, 0.09, w + 0.04, 0.1, 0.22, dark); b.box(0, 2.7, 0.09, w + 0.04, 0.1, 0.24, dark);
  const step = w / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * step - w / 2;
    if (door && i === bays - 1) { b.box(x, 0.02, 0.125, step * 0.8, 2.1, 0.03, dark); b.box(x - step * 0.3, 1.0, 0.16, 0.03, 0.16, 0.04, '#c9a14a'); continue; }
    b.box(x, 0.2, 0.125, step * 0.82, 0.72, 0.03, light);
    b.box(x, 1.06, 0.125, step * 0.9, 1.06, 0.03, dark);
    for (const k of [-1, 1]) b.quad([x + (k * step) / 4.6 - step * 0.19, 1.12, 0.142], [x + (k * step) / 4.6 + step * 0.19, 1.12, 0.142], [x + (k * step) / 4.6 + step * 0.19, 2.06, 0.142], [x + (k * step) / 4.6 - step * 0.19, 2.06, 0.142], '#a9ada0');
  }
  b.box(0, 0.98, 0.13, w, 0.05, 0.04, '#c9a14a');
  if (sign) {
    const x = -w * 0.24;
    b.box(x, 2.34, 0.13, 1.36, 0.28, 0.04, C.ink);
    for (const i of [0, 1, 2]) b.box(x - 0.55, 2.41 + i * 0.05, 0.152, 0.13, 0.025, 0.004, '#b49a5e');
    b.box(x + 0.1, 2.52, 0.152, 0.92, 0.035, 0.004, '#e9e6dc'); b.box(x + 0.02, 2.43, 0.152, 0.76, 0.03, 0.004, '#b49a5e');
  }
}
/** A bank of lockers, `w` long. */
export function lockers(b, w, h = 1.8) {
  b.shadow(0, 0, w + 0.1, 0.6);
  b.box(0, 0, 0, w, h, 0.45, '#e6dcc0', { top: '#d8cdaf' });
  const n = Math.round(w / 0.3);
  for (let i = 1; i < n; i++) b.box(-w / 2 + (i * w) / n, 0.06, 0.226, 0.012, h - 0.1, 0.004, '#a89d80');
  for (let r = 1; r < 4; r++) b.box(0, (r * h) / 4, 0.226, w - 0.06, 0.012, 0.004, '#a89d80');
}
/** A vending machine. */
export function vending(b) {
  b.shadow(0, 0, 1.1, 0.95);
  b.box(0, 0, 0, 0.95, 1.85, 0.82, C.dark);
  b.quad([-0.4, 0.62, 0.415], [0.2, 0.62, 0.415], [0.2, 1.7, 0.415], [-0.4, 1.7, 0.415], '#e8eef6');
  for (let r = 0; r < 5; r++) for (let i = 0; i < 5; i++) b.box(-0.34 + i * 0.12, 0.66 + r * 0.21, 0.418, 0.07, 0.13, 0.006, ['#d9332b', '#2f6bd1', '#f2c531', '#3d8f5f', '#f08a3c'][(r * 2 + i) % 5]);
  b.box(0.32, 1.05, 0.415, 0.14, 0.3, 0.02, '#5b6472'); b.box(-0.1, 0.2, 0.415, 0.6, 0.2, 0.02, '#0d1119');
}

// ------------------------------------------------------------------ food, beds and the labs
export function coffee(b, w = 2.2) {
  desk(b, w);
  b.post(-w * 0.32, 0.75, -0.06, 0.15, 0.15, 0.42, C.steel); b.post(-w * 0.32, 1.17, -0.06, 0.1, 0.04, 0.06, C.dark);
  b.post(-w * 0.12, 0.75, -0.06, 0.15, 0.15, 0.42, C.steel); b.post(-w * 0.12, 1.17, -0.06, 0.1, 0.04, 0.06, C.dark);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) b.post(w * 0.06 + i * 0.11, 0.75, -0.1 + k * 0.12, 0.034, 0.04, 0.3 - k * 0.16, CUPS[(i + k) % 5], { n: 7 });
  b.box(w * 0.36, 0.75, -0.02, 0.36, 0.06, 0.28, C.pale); for (let i = 0; i < 5; i++) b.ball(w * 0.36 - 0.12 + (i % 3) * 0.12, 0.84, -0.07 + Math.floor(i / 3) * 0.12, 0.055, '#c98a4a', { n: 6, m: 4 });
}
/** Pizza boxes in stacks on a folding table; `high`: about how many to a stack. */
export function pizzas(b, w = 1.8, high = 4) {
  desk(b, w);
  const n = Math.floor((w - 0.1) / 0.46);
  for (let s = 0; s < n; s++) {
    const k = Math.max(1, Math.round(high * (0.55 + rnd(s * 7 + w * 13 + high) * 0.7)));
    for (let i = 0; i < k; i++) b.box((s - (n - 1) / 2) * 0.46 + (rnd(i * 5 + s) - 0.5) * 0.03, 0.75 + i * 0.05, (rnd(i * 3 + s * 11) - 0.5) * 0.04, 0.4, 0.047, 0.4, i % 2 ? '#f4c21b' : '#eab308', { top: '#d8402c' });
  }
}
export function fridge(b) { b.shadow(0, 0, 0.8, 0.8); b.box(0, 0, 0, 0.68, 1.85, 0.66, '#eef1f4'); b.box(0.27, 0.95, 0.35, 0.03, 0.5, 0.03, C.grey); b.box(0, 1.18, 0.333, 0.66, 0.012, 0.01, C.grey); }
/** A camp bed; with someone asleep in it, or the bag laid out ready. */
export function bed(b, hex, { asleep = false, hair = '#3a281c', skin = '#e2b48f' } = {}) {
  b.shadow(0, 0, 0.9, 2.1);
  b.box(0, 0, 0, 0.74, 0.14, 1.9, '#dfe5ee', { top: '#eef2f7' });
  b.box(0, 0.14, 0.74, 0.5, 0.09, 0.28, '#ffffff');
  if (asleep) {
    b.box(0, 0.14, -0.2, 0.52, 0.12, 1.36, hex); b.box(0, 0.26, -0.2, 0.36, 0.09, 1.2, hex); b.box(0, 0.35, -0.12, 0.18, 0.04, 0.9, hex);
    b.ball(0, 0.3, 0.68, 0.11, skin, { n: 7, m: 5 }); b.ball(0, 0.31, 0.73, 0.115, hair, { n: 7, m: 4 });
  } else { b.box(0, 0.14, -0.2, 0.56, 0.05, 1.36, hex); b.box(0.06, 0.19, 0.4, 0.5, 0.02, 0.2, '#ffffff'); }
}
export function printer(b, x, y, z, hex = C.orange) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 0.2, y, z + sz * 0.19, 0.03, 0.46, 0.03, C.dark);
  b.box(x, y, z, 0.43, 0.05, 0.41, C.dark); b.box(x, y + 0.44, z, 0.43, 0.04, 0.41, C.dark);
  b.box(x, y + 0.1, z, 0.28, 0.012, 0.28, '#6f7b8b'); b.box(x, y + 0.3, z, 0.4, 0.03, 0.03, C.steel); b.box(x + 0.03, y + 0.25, z, 0.07, 0.08, 0.07, C.grey);
  b.post(x, y + 0.112, z, 0.07, 0.03, 0.13, hex, { n: 7 });
  b.post(x - 0.26, y + 0.24, z, 0.1, 0.1, 0.06, hex, { n: 10 });
}
export function scope(b, x, y, z, back = 1) {
  b.box(x, y, z, 0.36, 0.2, 0.16, '#dfe3e8');
  const zf = z + back * 0.084, [l, r] = back > 0 ? [x - 0.15, x + 0.04] : [x + 0.15, x - 0.04];
  b.quad([l, y + 0.04, zf], [r, y + 0.04, zf], [r, y + 0.17, zf], [l, y + 0.17, zf], '#11342c');
  let p = null;
  for (let i = 0; i <= 8; i++) { const q = [l + ((r - l) * i) / 8, y + 0.105 + Math.sin(i * 1.5) * 0.035, zf + back * 0.003]; if (p) b.beam(p, q, 0.008, '#6ff0b5'); p = q; }
  for (const k of [0, 1, 2]) b.post(x + back * (0.08 + (k % 2) * 0.05), y + 0.05 + k * 0.045, z + back * 0.08, 0.016, 0.016, 0.016, C.grey, { n: 6 });
}
/** A lab bench at standing height with stools in front. */
export function bench(b, w = 1.8, { d = 0.75, h = 0.9, stools = 2 } = {}) {
  b.shadow(0, 0, w + 0.2, d + 0.2);
  b.box(0, h - 0.04, 0, w, 0.04, d, '#dfe3e6', { bottom: true });
  for (const s of [-1, 1]) b.box(s * (w / 2 - 0.2), 0, -0.05, 0.36, h - 0.04, d - 0.15, '#a9b4c2');
  for (let i = 0; i < stools; i++) stool(b, (i - (stools - 1) / 2) * (w / stools), d / 2 + 0.28);
}
export const MACHINES = [
  // a lathe
  (b) => { b.shadow(0, 0, 2.1, 0.9); for (const s of [-1, 1]) b.box(s * 0.7, 0, 0, 0.45, 0.7, 0.6, '#6f8f86'); b.box(0, 0.7, 0, 1.95, 0.16, 0.5, '#7fa096'); b.box(-0.72, 0.86, 0, 0.5, 0.42, 0.5, '#7fa096'); b.beam([-0.45, 1.06, 0], [0.5, 1.06, 0], 0.07, C.steel); b.box(0.62, 0.86, 0, 0.28, 0.3, 0.3, '#7fa096'); b.box(0.08, 0.86, 0.12, 0.3, 0.14, 0.4, C.grey); },
  // a machining centre
  (b) => {
    b.shadow(0, 0, 2.2, 1.7);
    b.box(0, 0.16, 0, 2.0, 1.7, 1.5, '#dfe4ea', { top: '#c9d0d8' }); b.box(0, 0, 0, 1.9, 0.16, 1.4, C.dark);
    for (const s of [1, -1]) {
      b.box(0, 1.5, s * 0.755, 2.0, 0.16, 0.02, C.blue); b.box(-0.22, 0.6, s * 0.755, 1.2, 0.82, 0.02, '#22384f'); b.box(-0.22, 0.6, s * 0.772, 0.03, 0.82, 0.02, '#dfe4ea');
      b.box(0.72, 0.75, s * 0.78, 0.34, 0.62, 0.07, C.dark); b.box(0.72, 1.06, s * 0.818, 0.26, 0.2, 0.004, '#7fc4ea');
      b.box(s * 1.005, 0.3, 0, 0.02, 1.0, 0.9, '#b4bcc7');
    }
    b.post(0.8, 1.86, -0.5, 0.04, 0.04, 0.12, '#3d8f5f', { n: 8 }); b.post(0.8, 1.98, -0.5, 0.04, 0.04, 0.12, '#f2a331', { n: 8 }); b.post(0.8, 2.1, -0.5, 0.04, 0.04, 0.12, '#d2432f', { n: 8 });
  },
  // a pillar drill on a bench
  (b) => { bench(b, 1.4, { stools: 0 }); b.box(0, 0.9, -0.05, 0.36, 0.05, 0.4, '#5f6d7d'); b.post(0, 0.9, -0.16, 0.05, 0.05, 0.85, C.steel); b.box(0, 1.5, 0, 0.26, 0.28, 0.5, '#d2553d'); b.post(0, 1.28, 0.12, 0.02, 0.02, 0.22, C.steel); },
  // a router table cutting a sheet
  (b) => { b.shadow(0, 0, 2.4, 1.5); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * 1.0, 0, sz * 0.55, 0.12, 0.75, 0.12, C.dark); b.box(0, 0.75, 0, 2.3, 0.1, 1.35, C.grey, { top: '#d9b981' }); for (const s of [-1, 1]) b.box(0.3, 0.85, s * 0.66, 0.2, 0.5, 0.08, C.blue); b.box(0.3, 1.28, 0, 0.18, 0.16, 1.4, C.blue); b.box(0.3, 1.0, 0.1, 0.14, 0.3, 0.14, C.dark); },
];

// ------------------------------------------------------------------ big pieces
/** A picture as large as fits on a screen `w` by `h`, the middle of its foot at (x, y, z). */
export function onScreen(b, name, x, y, z, w, h) {
  const k = piece(name).ratio, pw = Math.min(w, h / k);
  b.poster(name, x, y + (h - pw * k) / 2, z, pw);
}
/** A stage with a big screen and speakers. `w` wide, `d` deep. */
export function stage(b, w, d, h, screen, sw) {
  b.shadow(0, 0, w + 1.2, d + 1.4);
  b.box(0, 0, 0, w, h, d, C.ink, { top: '#2b3442' });
  b.box(0, h * 0.34, d / 2 + 0.01, w, 0.05, 0.02, C.neon);
  for (const s of [-1, 1]) { b.box(s * (w / 2 - 1.2), 0, d / 2 + 0.32, 1.2, h * 0.5, 0.64, '#3a4454'); }
  const sh = (sw * 9) / 16, y = h + 0.55, z = -d / 2 + 0.35;
  b.box(0, y - 0.12, z - 0.16, sw + 0.24, sh + 0.24, 0.24, C.dark);
  onScreen(b, screen, 0, y, z, sw, sh);
  for (const s of [-1, 1]) {
    const x = s * (sw / 2 + 0.75);
    b.box(x, h, z, 0.14, sh + 1.2, 0.14, C.steel); // truss legs
    for (let k = 0; k < 4; k++) b.box(s * (w / 2 + 0.6), k * 0.62, d / 2 - 0.6, 0.62, 0.58, 0.6, '#20252e');
    b.box(s * (w / 2 - 0.5), h, d / 2 - 0.5, 0.4, 0.3, 0.4, '#20252e');
  }
  b.box(0, h + sh + 1.2, z, sw + 1.64, 0.16, 0.16, C.steel);
  for (let i = 0; i < 7; i++) { const x = (i / 6 - 0.5) * sw; b.post(x, h + sh + 0.9, z + 0.16, 0.12, 0.09, 0.3, C.dark); b.ball(x, h + sh + 0.9, z + 0.18, 0.1, '#fff6c8', { n: 6, m: 4 }); }
}
/** The navy food truck, its hatch open on the +z side. */
export function truck(b) {
  const navy = '#232a63', L = 7.2;
  b.shadow(0, 0, L + 0.6, 2.9);
  b.box(0.55, 0.75, 0, L - 2.1, 2.7, 2.35, navy, { top: '#e9ecf2' });
  b.box(-L / 2 + 0.95, 0.6, 0, 1.75, 1.95, 2.25, navy); b.box(-L / 2 + 1.15, 2.55, 0, 1.2, 0.5, 2.0, navy);
  b.quad([-L / 2 + 0.065, 1.35, -0.95], [-L / 2 + 0.065, 1.35, 0.95], [-L / 2 + 0.065, 2.3, 0.95], [-L / 2 + 0.065, 2.3, -0.95], '#20303f');
  for (const s of [1, -1]) b.quad([-L / 2 + 0.3, 1.5, s * 1.13], [-L / 2 + 1.5, 1.5, s * 1.13], [-L / 2 + 1.5, 2.3, s * 1.13], [-L / 2 + 0.3, 2.3, s * 1.13], '#20303f');
  for (const x of [-L / 2 + 1.0, 1.6, 2.7]) for (const s of [-1, 1]) { b.box(x, 0.02, s * 0.98, 0.9, 0.9, 0.3, '#15181d'); b.box(x, 0.3, s * 1.14, 0.36, 0.36, 0.02, C.steel); }
  b.poster('truck', 1.98, 2.25, 1.185, 2.1);
  // the hatch: a lit kitchen, a counter and the flap held up over it
  const [l, r] = [-1.35, 0.75], m = (l + r) / 2;
  b.quad([l, 1.6, 1.182], [r, 1.6, 1.182], [r, 2.75, 1.182], [l, 2.75, 1.182], '#ffedc4');
  b.box(m, 2.1, 1.1, r - l - 0.1, 0.05, 0.16, C.steel); for (let i = 0; i < 3; i++) b.post(l + 0.5 + i * 0.6, 1.62, 1.22, 0.06, 0.06, 0.2, CUPS[i], { n: 6 });
  b.box(m, 1.5, 1.36, r - l + 0.2, 0.06, 0.42, C.steel, { bottom: true });
  b.quad([l - 0.05, 2.78, 1.19], [r + 0.05, 2.78, 1.19], [r + 0.05, 3.1, 2.1], [l - 0.05, 3.1, 2.1], '#dfe4ee');
  b.quad([r + 0.05, 2.8, 1.19], [l - 0.05, 2.8, 1.19], [l - 0.05, 3.12, 2.1], [r + 0.05, 3.12, 2.1], navy);
  for (const x of [l, r]) b.beam([x, 2.0, 1.2], [x, 3.06, 2.0], 0.05, C.steel);
}
/** A castle gate over the way in: two towers and the name between them. */
export function arch(b, span = 6.4) {
  const R = 0.85, H = 4.3;
  for (const s of [-1, 1]) {
    const x = s * (span / 2 + R);
    b.shadow(x, 0, R * 2.6, R * 2.6);
    b.box(x, 0, 0, R * 2, H, R * 2, C.blue);
    b.box(x, 0, 0, R * 2 + 0.16, 0.34, R * 2 + 0.16, C.deep); b.box(x, H, 0, R * 2 + 0.3, 0.3, R * 2 + 0.3, C.deep);
    for (const tx of [-1, 0, 1]) for (const tz of [-1, 0, 1]) if (tx || tz) b.box(x + tx * (R - 0.12), H + 0.3, tz * (R - 0.12), 0.46, 0.55, 0.46, C.blue);
    for (const f of [1, -1]) { b.box(x, 1.7, f * R, 0.34, 1.3, 0.03, C.neon); b.box(x, 0.02, f * R, 0.9, 1.15, 0.03, C.deep); }
  }
  b.box(0, H - 1.25, 0, span, 1.3, 0.5, C.blue);
  for (let i = 0; i < 9; i++) b.box(-span / 2 + ((i + 0.5) * span) / 9, H + 0.05, 0, (span / 9) * 0.55, 0.36, 0.5, C.blue);
  const w = span - 0.2, h = Math.min(1.24, w * piece('arch').ratio);
  for (const f of [1, -1]) b.picture('arch', [f * -w / 2, H - 0.6 - h / 2, f * 0.26], [f * w / 2, H - 0.6 - h / 2, f * 0.26], [f * w / 2, H - 0.6 + h / 2, f * 0.26], [f * -w / 2, H - 0.6 + h / 2, f * 0.26]);
}
/** A pop-up gazebo. */
export function gazebo(b, w = 3.2, hex = C.blue) {
  b.shadow(0, 0, w, w);
  const h = 2.25, r = w / 2, p = [[-r, -r], [r, -r], [r, r], [-r, r]];
  for (const [x, z] of p) b.box(x, 0, z, 0.06, h, 0.06, C.steel);
  for (let i = 0; i < 4; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % 4]; b.tri([x1, h, z1], [x2, h, z2], [0, h + 0.95, 0], hex); b.quad([x1, h - 0.3, z1], [x2, h - 0.3, z2], [x2, h, z2], [x1, h, z1], C.white); }
}
