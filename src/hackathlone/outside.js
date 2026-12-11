// The set-up outdoors: the arch, flags, banners and signs from the Dublin Road
// gate to the three buildings, the village in front of the Arena, the logo on
// the lawn and on the pitch, and people about the place.
// Positions are metres on the map (x east, z south), as in src/route.js.
// Most of it is there every year. What is there in one year only is drawn, and lit, apart.

import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { Build } from './shapes.js';
import { Crowd, place } from './people.js';
import { piece } from './art.js';
import { ROUTE } from '../route.js';
import { year, YEARS } from './year.js';
import * as P from './props.js';

const { C } = P;
const BASE = `${import.meta.env.BASE_URL}hackathlone/`;

export function createOutside({ scene, terrain }) {
  const group = new THREE.Group();
  group.name = 'hackathlone-outside';
  const ground = (x, z) => terrain.heightAt(x, z) + 0.14; // the top of the paving
  const level = (id) => terrain.level(id);
  // each part of the set-up has its own things and people, and what glows there after dark: bulbs on strings,
  // lamps that also light the ground under them, and light up the walls
  const part = (seed) => ({ b: new Build({ lit: true, owner: 'outside' }), crowd: new Crowd({ lit: true, owner: 'outside', seed }), bulbs: [], lamps: [], washes: [], group: new THREE.Group() });
  const parts = { always: part(4021), 2026: part(977), 2027: part(1893) };
  let b, crowd, bulbs, lamps, washes; // of the part being set up
  const on = (name) => { ({ b, crowd, bulbs, lamps, washes } = parts[name]); };
  on('always');

  // ------------------------------------------------------------------ placing things
  /** Stand what follows at (x, z), facing (dx, dz). */
  const at = (x, z, dx, dz, y = ground(x, z)) => b.move(x, y, z, Math.atan2(dx, dz));
  const someone = (x, z, dx, dz, o) => crowd.add(x, ground(x, z) - 0.03, z, Math.atan2(dx, dz), o);
  /** A few people in a ring, talking. */
  const chat = (x, z, n, o = {}) => { const t0 = crowd.rand() * 6; for (let i = 0; i < n; i++) { const t = t0 + (i / n) * 6.28, r = 0.5 + n * 0.09; someone(x + Math.sin(t) * r, z + Math.cos(t) * r, -Math.sin(t), -Math.cos(t), { pack: crowd.rand() < 0.35, ...o }); } };
  /** People one behind another from (x, z), the line running off along (dx, dz). */
  const line = (x, z, dx, dz, n, o = {}) => { const l = Math.hypot(dx, dz); for (let i = 0; i < n; i++) { const d = i * 0.95, w = (crowd.rand() - 0.5) * 0.35; someone(x + (dx / l) * d - (dz / l) * w, z + (dz / l) * d + (dx / l) * w, -dx, -dz, { pack: crowd.rand() < 0.6, ...o }); } };
  /** Someone by the piece just placed, at (x, z) in its own frame, turned `turn` from the way it faces. */
  const near = (x, z, turn = 0, o) => { const [px, , pz] = b.at(x, 0, z); return crowd.add(px, ground(px, pz) - 0.03, pz, b.yaw + turn, o); };
  /** Go to a point of the piece just placed. */
  const beside = (x, z, draw) => { const { x: ox, y: oy, z: oz, yaw } = b; const [px, , pz] = b.at(x, 0, z); b.move(px, ground(px, pz), pz, yaw); draw(); b.move(ox, oy, oz, yaw); };
  /** A banner on a wall: the middle of its top edge at (x, z), `y` metres over a building's floor. */
  const onFacade = (id, name, x, z, nx, nz, y, w) => {
    const h = w * piece(name).ratio, top = level(id) + y;
    b.move(x + nx * 0.16, top - h, z + nz * 0.16, Math.atan2(nx, nz));
    b.poster(name, 0, 0, 0.03, w, h);
    b.box(0, -0.04, 0, w + 0.1, h + 0.08, 0.05, C.white);
    b.box(0, h, 0.02, w + 0.2, 0.07, 0.09, C.leg); b.box(0, -0.07, 0.02, w + 0.2, 0.07, 0.09, C.leg);
  };
  /** A lamp post with a banner on each side: which one, by year. */
  const post = (x, z, dx, dz, names) => {
    at(x, z, dx, dz);
    b.box(0, -0.1, 0, 0.34, 0.2, 0.34, C.grey);
    b.post(0, 0, 0, 0.07, 0.05, 5.3, C.dark, { n: 8 });
    b.box(0.22, 5.22, 0, 0.9, 0.07, 0.2, C.dark); b.box(0.36, 5.19, 0, 0.56, 0.03, 0.16, '#fff6da');
    const [lx, ly, lz] = b.at(0.36, 5.15, 0);
    lamps.push({ x: lx, y: ly, z: lz, size: 3.2, pool: 6.5, hex: '#ffe2ae' });
    for (const year of YEARS) {
      on(year);
      at(x, z, dx, dz);
      const name = names[year], w = 0.78, h = w * piece(name).ratio, y = 2.75;
      for (const yy of [y - 0.03, y + h + 0.03]) b.beam([0, yy, 0], [w + 0.12, yy, 0], 0.035, C.dark);
      for (const s of [1, -1]) b.picture(name, s > 0 ? [0.08, y, 0.012] : [0.08 + w, y, -0.012], s > 0 ? [0.08 + w, y, 0.012] : [0.08, y, -0.012], s > 0 ? [0.08 + w, y + h, 0.012] : [0.08, y + h, -0.012], s > 0 ? [0.08, y + h, 0.012] : [0.08 + w, y + h, -0.012]);
    }
    on('always');
  };
  /** A string of bulbs through points [x, y, z], sagging between each two. */
  const festoon = (points, sag = 0.7) => {
    for (let i = 0; i + 1 < points.length; i++) {
      const A = points[i], B = points[i + 1], n = Math.max(3, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) / 0.85));
      let last = null;
      for (let k = 0; k <= n; k++) {
        const t = k / n, q = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
        if (last) { b.move(0, 0, 0, 0); b.beam(last, q, 0.025, C.dark); }
        last = q;
        if (k && k < n) bulbs.push([q[0], q[1] - 0.1, q[2]]);
      }
    }
  };
  const pole = (x, z, h = 4.4) => { at(x, z, 0, 1); b.box(0, -0.1, 0, 0.5, 0.22, 0.5, C.grey); b.post(0, 0, 0, 0.06, 0.05, h, C.dark, { n: 8 }); return [x, ground(x, z) + h - 0.05, z]; };

  // ------------------------------------------------------------------ the route, for the things that stand along it
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  curve.arcLengthDivisions = 800;
  const long = curve.getLength();
  /** A spot `off` metres to the right of the route, by its point nearest (x, z); t is the way it runs there. */
  const alongRoute = (x, z, off) => {
    let best = 0, bd = Infinity;
    for (let i = 0; i <= 900; i++) { const p = curve.getPointAt(i / 900), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = i / 900; } }
    const p = curve.getPointAt(best), t = curve.getTangentAt(best);
    return { x: p.x - t.z * off, z: p.z + t.x * off, t };
  };

  // ------------------------------------------------------------------ the Dublin Road gate and the front lawn
  at(29.7, 134.4, -0.279, 0.96); P.arch(b, 5);
  for (const s of [-1, 1]) { const [x, y, z] = b.at(s * 3.35, 0, 1.3); lamps.push({ x, y: y + 2.4, z, size: 2.6, pool: 5, hex: '#eafe07' }); }
  someone(25.6, 136.6, -0.5, 1, { wear: 'team', point: true });
  at(13.5, 152.2, -0.36, 0.93); P.flag(b, 'flag-blue', 4.4);
  at(20.9, 154, -0.36, 0.93); P.flag(b, 'flag-white', 4.4);
  [[24, 129], [17.4, 126.5], [10.8, 124.1], [4.2, 121.5]].forEach(([x, z], i) => { const q = alongRoute(x, z, 2.2); at(q.x, q.z, -q.t.x, -q.t.z); P.flag(b, i % 2 ? 'flag-white' : 'flag-blue', 4); });
  const days = ['lamp-fri', 'lamp-sat', 'lamp-sun'], plain = ['facade-blue', 'facade-white']; // 2026 has its dates on them
  [
    [-6, 116.6, -2.4], [-12.6, 111, -2.4], [-60.8, 81.6, -2.4], [-71.8, 63, 2.2], [-67, 48, 2.2], [-61.2, 34, 2.2], [-48.6, 4.6, 2.2],
    [-25.7, -38, 2.4], [-26, -50, 2.4], [-33.4, -62.2, 2.4], [-50, -66.6, 2.4], [-68, -62.6, 2.4],
  ].forEach(([x, z, off], i) => { const q = alongRoute(x, z, off); post(q.x, q.z, -q.t.x, -q.t.z, { 2026: days[i % 3], 2027: plain[i % 2] }); });

  // ------------------------------------------------------------------ the Main Building, in 2026
  on(2026);
  for (const u of [14, 46]) onFacade('main', 'wide', -8 + 0.9423 * u - 0.3348 * 0.08, 86.4 + 0.3348 * u + 0.9423 * 0.08, -0.3348, 0.9423, 4.86, 8.2);
  at(-22.6, 91.2, -0.33, 0.94); P.flag(b, 'flag-blue', 4.2);
  // the front doors, with registration just inside them
  at(-20.6, 91.4, -0.25, 0.97); P.rollup(b, 'roll-registration');
  line(-15.3, 91.6, -0.3348, 0.9423, 4);
  someone(-21.4, 95, 0.6, 0.8, { wear: 'team', point: true });
  // the court on the east side
  onFacade('main', 'wide', 61.64, 74, 0.94, 0.34, 4.1, 6);
  for (const [x, z, name] of [[80.6, 59.9, 'flag-blue'], [80.4, 67.4, 'flag-white'], [65.2, 71.4, 'flag-white'], [63.6, 76.4, 'flag-blue']]) { at(x, z, 0.8, -0.6); P.flag(b, name, 4.2); }
  at(73.3, 81.2, -0.943, -0.333); P.backdrop(b, 4); near(-0.5, 1.2, 0.2); near(0.35, 1.25, -0.15);
  at(66.2, 79.2, 0.55, -0.83); P.rollup(b, 'roll-hosts');
  at(69.7, 60.2, 0.4, 0.92); gazebo('cloth-volunteers', 2);
  chat(-25.4, 95.2, 3); chat(79.6, 69.4, 3); chat(66.8, 66.6, 4); chat(72.4, 57.6, 3);
  festoon([[63.3, 5, 69.6], pole(74.4, 62.2), [66.6, 5, 53.6]], 0.8);
  on('always');
  chat(-40.4, 92.4, 2); chat(-49.2, 91.6, 3);

  // ------------------------------------------------------------------ the Engineering Building
  onFacade('engineering', 'wide', -92.6, -102.46, 1, -0.03, 13.35, 8);
  at(-91.4, -98.9, 1, 0); P.flag(b, 'flag-blue', 4.2);
  at(-91.6, -107.3, 1, 0); P.flag(b, 'flag-white', 4.2);
  chat(-90.8, -78.2, 3);
  on(2026);
  for (const [u, name] of [[15.9, 'facade-blue'], [54.35, 'facade-white'], [92.7, 'facade-blue']]) onFacade('engineering', name, -91.2 - 0.03135 * u - 0.1, -57.5 - 0.99951 * u, 1, -0.03, 12.2, 4);
  for (const [v, name] of [[5, 'facade-blue'], [13, 'facade-white'], [21, 'facade-blue']]) onFacade('engineering', name, -91.2 - 0.99951 * v, -57.65 + 0.03135 * v, 0.03, 1, 10.9, 3.6);
  at(-85.3, -60.9, 1, 0.1); P.direction(b, 'dir-engineering-right', 1.15);
  at(-92.3, -117.4, 1, -0.03); P.backdrop(b, 4.2);
  // the food truck across the north end of the path, and its queue back down the path
  at(-91.7, -169.6, 0, 1); P.truck(b);
  { const [x, y, z] = b.at(-0.3, 2.3, 1.6); lamps.push({ x, y, z, size: 3, pool: 6, hex: '#ffcf8a' }); }
  for (const x of [-0.9, 0.2]) near(x, 0.3, 0, { wear: 'warm' }).y += 0.78;
  for (let i = 0; i < 11; i++) near(-1.2 + (i % 6) * 0.75 + crowd.rand() * 0.25, 2.3 + Math.floor(i / 6) * 0.85 + crowd.rand() * 0.2, Math.PI + (crowd.rand() - 0.5) * 0.5, { pack: crowd.rand() < 0.5 });
  line(-89.4, -164.2, 0.03, 1, 17);
  chat(-93.2, -158.4, 3); chat(-92.6, -149.6, 2);
  chat(-91.4, -133.8, 3); chat(-90.6, -140.5, 2); chat(-91.2, -94.2, 2);
  festoon([[-91.6, 10.1, -76], pole(-86.4, -84.6, 4.6), [-92.2, 10.3, -92.6], pole(-86.1, -99, 4.6), [-92.6, 10.3, -107.6], pole(-86.5, -116, 4.6), [-93.2, 10.3, -123]], 0.8);

  // ------------------------------------------------------------------ the Arena and its village
  on(2027);
  for (const [x, z, nx, nz, name] of [[-17.58, -16.58, -0.84, 0.54, 'facade-white'], [-11.1, -9.3, -0.71, 0.71, 'facade-blue'], [-1.98, -3.76, -0.42, 0.91, 'facade-white']]) onFacade('arena', name, x, z, nx, nz, 9.2, 3);
  onFacade('arena', 'wide', 119.6, -3.85, 0.11, 0.99, 5.9, 8);
  // the way to it from the route, and its doors, with registration just inside them
  { const q = alongRoute(-27, -24, 2); at(q.x, q.z, -q.t.x, -q.t.z); P.direction(b, 'dir-arena-right', 1.15); }
  at(108.6, -1.2, 0.06, 1); P.rollup(b, 'roll-registration');
  line(112.1, -0.4, 0.06, 1, 5);
  someone(107.8, 0.6, 0.5, 1, { wear: 'team', point: true });
  at(70.4, -3.7, 0.06, 1); screen('backdrop', 6);
  for (let i = 0; i < 16; i++) { const x = 66.4 + (i % 6) * 1.5 + crowd.rand() * 0.5, z = -0.4 + Math.floor(i / 6) * 0.75; someone(x, z, 70.4 - x, -3.7 - z, {}); }
  for (const [x, z, cloth, hex] of [[63.6, 8.1, 'cloth-food', C.blue], [69.4, 9.7, 'cloth-help', C.white], [75.2, 11.2, 'cloth-volunteers', C.blue]]) { at(x, z, 0.24, -0.97); gazebo(cloth, 3, hex); }
  for (const [x, z] of [[84.6, 8.6], [88.8, 9.4], [92.8, 8.8], [96.8, 10.2]]) tableOf(x, z);
  const row = [pole(58.4, 6.4), pole(66.6, 10.6), pole(79.6, 11.4), pole(90.6, 12.2), pole(100.6, 11.6)];
  festoon([[57, 6.8, -5.2], row[0], [64.4, 6.6, -6.2], row[1], [74, 8, -6.7], row[2], [84, 8, -4.4], row[3], [95, 8, -4.6], row[4]], 0.9);
  for (const [x, z, name] of [[43.2, -1.6, 'flag-blue'], [47.6, -0.4, 'flag-white'], [115.4, 0, 'flag-blue'], [118.4, -0.4, 'flag-white']]) { at(x, z, 0.1, 1); P.flag(b, name, 4.2); }
  chat(59, 1.6, 3); chat(101.4, 9.4, 4); chat(97.4, 2, 2); chat(113.4, 1.4, 3);
  on('always');
  // the plaza, and round the paths
  chat(-63, -45.6, 4); chat(-70.4, -40.2, 3); chat(-55.2, -60.2, 2); chat(-23.6, -29.4, 2); chat(-70.6, 74.6, 2); chat(22, 135.4, 2);

  /** A gazebo with a desk under its front edge, `n` people in front and two of the team behind. */
  function gazebo(cloth, n, hex = C.blue) {
    P.gazebo(b, 3.1, hex);
    const { x, y, z, yaw } = b;
    { const [lx, ly, lz] = b.at(0, 2.2, 0); lamps.push({ x: lx, y: ly, z: lz, size: 2, pool: 4.5, hex: '#ffe2ae' }); }
    const [dx, , dz] = b.at(0, 0, 1.05);
    b.move(dx, ground(dx, dz), dz, yaw);
    P.desk(b, 2.2, cloth); P.clutter(b, 1.7, 0.35, 0.75, Math.round(x * 3), 5); P.laptop(b, 0.6, 0.75, -0.12, 1, -1);
    b.move(x, y, z, yaw);
    near(-0.5, 0.35, 0, { wear: 'team' }); near(0.5, 0.3, 0.1, { wear: 'team' });
    for (let i = 0; i < n; i++) near(-0.7 + i * 0.75, 2.1 + (i % 2) * 0.35, Math.PI + (crowd.rand() - 0.5) * 0.4, { pack: crowd.rand() < 0.5 });
  }
  /** A round table outdoors with a team and their laptops. */
  function tableOf(x, z) {
    at(x, z, 0.3, -1);
    P.roundTable(b, 0.66, '#dfe4ea'); P.laptop(b, 0, 0.74, 0.18, Math.round(x)); P.laptop(b, 0.2, 0.74, -0.2, 2, -1); P.clutter(b, 0.9, 0.6, 0.74, Math.round(x * 7), 4);
    [[0, 1, 2], [1, 0, 3], [0, -1, 0], [-1, 0, 1]].forEach(([px, pz, t]) => { P.chair(b, px, pz, t); if (crowd.rand() < 0.85) near(px, pz, (t * Math.PI) / 2, { pose: 'sit' }); });
  }
  /** A big screen on a frame. */
  function screen(name, w) {
    const h = (w * 9) / 16, y = 1.5;
    for (const s of [-1, 1]) { b.box(s * (w / 2 + 0.25), -0.1, 0, 0.3, y + h + 0.6, 0.3, '#333b47'); b.box(s * (w / 2 + 0.25), -0.1, -0.3, 1, 0.16, 1.8, C.dark); for (let k = 0; k < 2; k++) b.box(s * (w / 2 + 0.95), k * 0.72, 0.2, 0.6, 0.7, 0.6, '#20252e'); }
    b.box(0, y - 0.12, -0.06, w + 0.24, h + 0.24, 0.2, '#15181d');
    P.onScreen(b, name, 0, y, 0.06, w, h);
    b.box(0, y + h + 0.2, 0, w + 0.8, 0.25, 0.25, '#333b47');
    const [x, yy, z] = b.at(0, y + h / 2, 0.6);
    lamps.push({ x, y: yy, z, size: 0, pool: 9, hex: '#6f9cff' }); // lights the ground only
  }

  // ------------------------------------------------------------------ the rocket on the lawn
  (function rocket(x, z) {
    at(x, z, -0.4, 0.9);
    // a castle wall for it to leave from
    b.box(0, -0.4, 0, 4.4, 1.5, 4.4, C.blue, { top: C.deep });
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) if (Math.abs(i) === 2 || Math.abs(k) === 2) b.box(i * 0.98, 1.1, k * 0.98, 0.56, 0.5, 0.56, C.blue);
    for (const [px, pz, r] of [[0, 0, 0.95], [0.85, 0.3, 0.72], [-0.8, 0.45, 0.78], [0.25, -0.85, 0.7], [-0.45, -0.75, 0.62], [0.4, 0.9, 0.6], [-0.3, 0.95, 0.5]]) b.ball(px, 1.35 + r * 0.3, pz, r, '#f4f7fb', { n: 10, m: 7 });
    b.post(0, 2.0, 0, 0.12, 0.5, 1.5, C.orange, { n: 12, cap: false }); b.post(0, 2.35, 0, 0.06, 0.3, 1.15, C.neon, { n: 10, cap: false });
    const shape = [[3.4, 0.5], [3.7, 0.78], [4.9, 1], [6.6, 0.98], [8, 0.74]];
    for (let i = 0; i + 1 < shape.length; i++) b.post(0, shape[i][0], 0, shape[i][1], shape[i + 1][1], shape[i + 1][0] - shape[i][0], i === 2 ? '#f4f7fb' : i === 3 ? '#f4f7fb' : C.white, { n: 18, cap: false });
    b.post(0, 8, 0, 0.74, 0.46, 0.75, C.blue, { n: 18, cap: false }); b.post(0, 8.75, 0, 0.46, 0.02, 0.85, C.blue, { n: 18, cap: false });
    b.post(0, 4.85, 0, 1.02, 1.02, 0.16, C.blue, { n: 18, cap: false });
    b.post(0, 3.35, 0, 0.36, 0.5, 0.1, C.dark, { n: 14 });
    for (const t of [0, 1, 2, 3].map((i) => (i * Math.PI) / 2 + 0.4)) {
      const s = Math.sin(t), c = Math.cos(t), q = (r, y, w = 0) => [s * r + c * w, y, c * r - s * w];
      for (const w of [0.06, -0.06]) { const f = [q(0.85, 5.4, w), q(0.6, 3.6, w), q(1.7, 2.9, w), q(1.65, 4, w)]; b.quad(...(w > 0 ? f : [...f].reverse()), C.orange); }
      b.quad(q(0.85, 5.4, 0.06), q(1.65, 4, 0.06), q(1.65, 4, -0.06), q(0.85, 5.4, -0.06), C.orange); b.quad(q(1.65, 4, 0.06), q(1.7, 2.9, 0.06), q(1.7, 2.9, -0.06), q(1.65, 4, -0.06), C.orange);
    }
    b.ball(0, 6.5, 0.72, 0.36, '#dfe6ef', { n: 12, m: 8 }); b.ball(0, 6.5, 0.8, 0.31, '#16345f', { n: 12, m: 8 });
    const [lx, ly, lz] = b.at(0, 2.2, 0);
    lamps.push({ x: lx, y: ly, z: lz, size: 9, pool: 10, hex: '#ffb46b' });
  })(35.4, 121.4);

  for (const p of Object.values(parts)) {
    p.group.add(...p.b.meshes('hackathlone-outside'), ...p.crowd.meshes());
    group.add(p.group);
  }

  // the logo, cut out and stood on the lawn
  new SVGLoader().load(`${BASE}mark.svg`, ({ paths }) => {
    const sign = new THREE.Group();
    const W = 263.39, Hh = 267.44, size = 4.6, k = size / Hh;
    const side = new THREE.MeshLambertMaterial({ color: C.blue, side: THREE.DoubleSide });
    paths.forEach((path, i) => {
      const fill = path.userData.style.fill;
      if (!fill || fill === 'none' || i === 1) return; // the second is the first again
      const face = new THREE.MeshLambertMaterial({ color: fill === '#fff' ? '#ffffff' : fill, emissive: fill === '#fff' ? '#ffffff' : fill, emissiveIntensity: 0, side: THREE.DoubleSide });
      face.userData.glow = true;
      for (const shape of path.toShapes(true)) {
        const g = new THREE.ExtrudeGeometry(shape, { depth: 16 + i * 0.7, bevelEnabled: false, curveSegments: 4 });
        const m = new THREE.Mesh(g, [face, side]);
        m.castShadow = true; m.receiveShadow = true; m.raycast = () => {};
        sign.add(m);
      }
    });
    for (const m of sign.children) m.position.set(-26.92 - W / 2, -15.88 - Hh, 0);
    sign.scale.set(k, -k, k);
    const stand = new THREE.Group();
    stand.add(sign);
    sign.position.y = 0.5;
    stand.name = 'hackathlone-sign';
    const [x, z] = [41.6, 125.4];
    stand.position.set(x, ground(x, z), z);
    stand.rotation.y = Math.atan2(-0.42, 0.91);
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 1.4), side);
    base.position.y = 0.1; base.castShadow = base.receiveShadow = true; base.raycast = () => {};
    stand.add(base);
    group.add(stand);
    api.signs.push(...sign.children.map((m) => m.material[0]));
    api.onSign?.();
  });

  // the logo painted on the pitch beyond the Arena
  {
    const n = 14, size = 54, cx = 18, cz = -126, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = cx + (j / n - 0.5) * size, z = cz + (i / n - 0.5) * size;
      pos.push(x, terrain.heightAt(x, z) + 0.2, z); uv.push(j / n, 1 - i / n);
      if (i < n && j < n) { const a = i * (n + 1) + j; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const t = new THREE.TextureLoader().load(`${BASE}mark.webp`);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = 'hackathlone-pitch'; m.receiveShadow = true; m.raycast = () => {};
    group.add(m);
  }

  // ------------------------------------------------------------------ people walking up and down the route
  const walkers = new Crowd({ lit: true, owner: 'outside', seed: 771 });
  for (let i = 0; i < 44; i++) {
    const way = i % 2 ? 1 : -1;
    const p = walkers.add(0, 0, 0, 0, { walk: 0.5, pack: walkers.rand() < 0.5, wear: i % 9 === 0 ? 'team' : 'mix' });
    p.s = ((i + walkers.rand() * 0.8) / 44) * long; p.v = way * (1.15 + walkers.rand() * 0.35); p.off = way * (0.7 + walkers.rand() * 0.55); p.way = way;
    if (i % 4 === 2 && i > 3) { const q = walkers.list[i - 2]; p.s = q.s + 0.25; p.v = q.v; p.off = q.off + q.way * 0.75; p.way = q.way; }
  }
  const moving = walkers.meshes()[0];
  moving.castShadow = false;
  moving.frustumCulled = false;
  const blob = new THREE.InstancedMesh(new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#16233a', transparent: true, opacity: 0.2, depthWrite: false }), walkers.list.length);
  blob.frustumCulled = false; blob.raycast = () => {};
  const at3 = new THREE.Vector3(), way3 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  function stroll(dt) {
    walkers.list.forEach((p, i) => {
      p.s = (p.s + p.v * dt + long) % long;
      curve.getPointAt(p.s / long, at3); curve.getTangentAt(p.s / long, way3);
      p.x = at3.x - way3.z * p.off; p.z = at3.z + way3.x * p.off; p.y = ground(p.x, p.z) - 0.03;
      p.yaw = Math.atan2(way3.x * p.way, way3.z * p.way);
      place(moving, i, p);
      blob.setMatrixAt(i, m4.makeTranslation(p.x, p.y + 0.06, p.z));
    });
    moving.instanceMatrix.needsUpdate = blob.instanceMatrix.needsUpdate = true;
  }
  stroll(0);
  group.add(moving, blob);
  scene.add(group);

  // what lights up after dark, along the fronts of the buildings
  for (let i = 0; i < 9; i++) { const u = 3 + i * 6.8; washes.push([-8 + 0.9423 * u - 0.3348 * 0.3, level('main'), 86.4 + 0.3348 * u + 0.9423 * 0.3, -0.3348, 0.9423, 4.6, 7.4]); }
  for (let i = 0; i < 16; i++) { const u = 3 + i * 6.8; washes.push([-91.2 - 0.03135 * u + 0.28, level('engineering'), -57.5 - 0.99951 * u, 1, -0.03, 4.4, 11]); }
  for (let i = 0; i < 8; i++) { const v = 3 + i * 5.6; washes.push([-91.2 - 0.99951 * v, level('engineering'), -57.5 + 0.03135 * v + 0.28, 0.03, 1, 4.4, 9]); }
  for (const [x, z, nx, nz] of [[-20.85, -23.06, -0.95, 0.32], [-17.58, -16.58, -0.84, 0.54], [-14.4, -12.4, -0.77, 0.63], [-11.1, -9.3, -0.71, 0.71], [-6.6, -5.7, -0.5, 0.86], [-1.98, -3.76, -0.42, 0.91], [3, -2.5, -0.22, 0.98], [114, -3.22, 0.11, 0.99], [119, -3.8, 0.11, 0.99], [124, -4.36, 0.11, 0.99]]) washes.push([x + nx * 0.3, level('arena'), z + nz * 0.3, nx, nz, 4.4, 9]);

  const api = {
    group, parts, signs: [], onSign: null, stroll, ground,
    /** Put up what is there in one year, and take down what is there in the other. */
    show(y) { for (const other of YEARS) parts[other].group.visible = other === y; },
  };
  api.show(year);
  return api;
}
