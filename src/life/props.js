// The things the rooms in use are made of. Each one draws itself on a Build that has
// been moved to its spot: it faces +z, its middle at the origin, its foot at 0.

export const C = {
  blue: '#0042a6', deep: '#002f78', neon: '#eafe07', orange: '#ff883e', white: '#f7f8fa', ink: '#14171d',
  top: '#f1f2f4', leg: '#59616e', grey: '#8d96a3', steel: '#c3cad3', wood: '#c9a06a', pale: '#e3c795',
  chair: '#3a66b8', dark: '#262c37', screen: '#0d1626', cup: '#fbfbfb', green: '#3d8f5f', fabric: '#2f4f86',
};
const CUPS = ['#fbfbfb', '#d9563a', '#2f6bd1', '#f2c531', '#3d8f5f'];
/** A steady random number for a spot, so a table always looks the same. */
const rnd = (i) => { const s = Math.sin(i * 91.7 + 47.3) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ tables and chairs
/** A plain table, w by d, h high. */
export function desk(b, w = 1.8, { d = 0.72, h = 0.75 } = {}) {
  b.shadow(0, 0, w + 0.2, d + 0.2);
  b.box(0, h - 0.04, 0, w, 0.04, d, C.top, { bottom: true });
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.2), z = d / 2 - 0.12;
    for (const e of [-1, 1]) b.box(x, 0, e * z, 0.035, h - 0.04, 0.035, C.dark);
    for (const y of [0.14, h - 0.1]) b.box(x, y, 0, 0.03, 0.03, z * 2, C.dark);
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
// ------------------------------------------------------------------ labs and workshops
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

/** A whiteboard on the wall, its middle at eye height. */
export function whiteboard(b, w = 2.4) {
  b.box(0, 0.88, 0.02, w + 0.08, 1.28, 0.04, C.grey);
  b.box(0, 0.92, 0.045, w, 1.2, 0.01, '#fbfcfd');
  b.box(0, 0.84, 0.08, w * 0.9, 0.03, 0.1, C.grey);
}
