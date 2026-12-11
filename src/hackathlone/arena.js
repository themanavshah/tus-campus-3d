// The Arena in the plan for 2027 (hackathlone.com/gen5), when nearly everything is in it: registration in
// the foyer, the control desks in the middle of the hall with the stage on one side, a table for every team
// with room to sleep beside it, and the rooms round the hall put to use.

import * as THREE from 'three';
import { TRACK, trackFrame } from '../decor.js';
import { Builder } from '../interiors.js';
import * as kit from '../kit.js';
import { TEES } from './people.js';
import * as P from './props.js';

const { C } = P;
const DUVETS = ['#7fa7e0', '#f2b437', '#dfe7f3', '#ff883e', '#9cc5a1', '#c9a0dc', '#e86f6f'];
const BAGS = ['#2b3342', '#3a66b8', '#5a4b86', '#c2543f'];
const FLOOR = '#d6dbe3';
const duvet = (n, k) => DUVETS[(n * 3 + k * 2) % DUVETS.length];

// ------------------------------------------------------------------ where things go in the hall
// in the track's own plan: a east along the straights, c south across them, from its middle
const HALF = TRACK.STRAIGHT / 2, OUTER = TRACK.INNER + TRACK.LANES;
const STAGE = 19.6; // on the south straight
/** The floor laid over the infield and the straights: its edge, on the map. */
function cover(f) {
  const ring = [], r = TRACK.INNER + 0.06;
  for (const s of [1, -1]) {
    ring.push(f.w(s * HALF, s * -OUTER));
    for (let i = 0; i <= 56; i++) { const t = (Math.PI * i) / 56; ring.push(f.w(s * (HALF + r * Math.sin(t)), s * -r * Math.cos(t))); }
    ring.push(f.w(s * HALF, s * OUTER));
  }
  return ring;
}
/** The control desks, in a ring round the middle: what each is for, and the way it faces. */
const DESKS = ['help', 'mentors', 'tech', 'aid', 'food', 'volunteers'].map((what, i) => { const t = (i / 6) * Math.PI * 2 + Math.PI / 6; return { what, da: Math.sin(t), dc: Math.cos(t) }; });
const RING = 6.2;
/** The eight parts of the hall, A to D on the north side and E to H on the south. */
const zone = (a, c) => (c > 0 ? 4 : 0) + (a < -25 ? 0 : a < 0 ? 1 : a < 25 ? 2 : 3);
/** The middle of what each team takes up, a table and the beds beside it: on the flat (the bends of the track are banked), clear of the stage and the desks. */
const W = 5, D = 4.2, TEAMS = [];
for (const sa of [-1, 1]) for (const sc of [-1, 1]) for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) {
  const a = sa * (4.5 + i * W), c = sc * (4.1 + k * D), past = Math.abs(a) + W / 2 - HALF, r = Math.hypot(Math.max(0, past), Math.abs(c) + D / 2);
  const byStage = c + D / 2 > 15.5 && Math.abs(a) - W / 2 < 9;
  if (r < (past > 0 ? TRACK.INNER + 0.36 : OUTER - 0.6) && !byStage && Math.hypot(a, c) > 9) TEAMS.push([a, c]);
}
TEAMS.sort(([a, c], [a2, c2]) => zone(a, c) - zone(a2, c2) || c - c2 || a - a2);
/** The partners' stands on the mezzanine, in the building's own axes. */
const STANDS = [12.8, 16.2, 19.6, 23].map((v) => [65.55 + (v - 11) * 0.067 - 1.75, v]);

// ------------------------------------------------------------------ kinds of room
/** desks: the run of desks with the team behind it, from inside.js. */
export function arenaKinds(S, desks) {
  const { art: b, env } = S;
  const fit = {};

  /** The foyer: registration along the far wall from the doors, and the support desk by the way into the hall. */
  fit.foyer = (sp, Fj) => {
    desks(Fj, 87.2, 28.95, 0.06, 1, { cloth: 'cloth-registration', n: 4, back: 1.75, lanyards: true, wide: 4.2 });
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) if (k < 2 || S.rand() < 0.5) S.near((i - 1.5) * 1.84 + (S.rand() - 0.5) * 0.3, 1.05 + k * 0.95, Math.PI + (S.rand() - 0.5) * 0.3, { pack: S.rand() < 0.7 });
    P.rollup(S.put(Fj, 82.6, 28.6, 0.1, 1), 'roll-registration'); S.block(0.9, 0.3);
    P.rollup(S.put(Fj, 92, 28.3, -0.2, 1), 'roll-hosts'); S.block(0.9, 0.3);
    desks(Fj, 72.4, 32.6, -0.06, -1, { cloth: 'cloth-support', n: 2, back: 1.3, wide: 3.4 });
    S.near(-0.6, 1.0, Math.PI, {}); S.near(0.9, 1.1, Math.PI + 0.3, { pack: true });
    // people on their way in
    for (const [u, v, du, dv, o] of [[83.4, 32.4, 0.9, -0.5, { pack: true }], [78.6, 29.4, -1, -0.1, { pack: true }], [75.2, 29.2, -1, 0, {}], [75.6, 28.4, -1, 0, {}], [70.1, 28.2, -1, 0, { pack: true }], [77.6, 31.8, 1, -0.6, { wear: 'team', point: true }], [68.8, 29, 0, 1, { wear: 'team' }]]) S.person(Fj, u, v, du, dv, o);
  };

  /** First aid: couches with screens between them, a cabinet and a desk. */
  fit.medical = (sp, Fj) => {
    const [long, across] = S.walls(sp);
    const beds = S.lined(Fj, across, 2.0, 1.15);
    beds.forEach(([x, z, dx, dz], i) => {
      S.stand(Fj, x, z, dx, dz); P.couch(b); S.block(0.7, 1.9);
      if (i + 1 < beds.length) { const [x2, z2] = beds[i + 1]; S.stand(Fj, (x + x2) / 2 + dx * 0.1, (z + z2) / 2 + dz * 0.1, across.dx, across.dz); P.privacy(b, 1.7); S.block(1.7, 0.2); }
    });
    S.lined(Fj, long, 1.5, 0.4).forEach(([x, z, dx, dz], i) => {
      S.stand(Fj, x, z, dx, dz);
      if (i === 0) { P.firstAid(b); S.block(0.9, 0.5); } else if (i < 3) { P.chair(b, 0, 0.1, 0); S.block(0.5, 0.5, 0, 0.1); if (i === 1) S.near(0, 0.15, 0, { pose: 'watch' }); }
    });
    S.crowd.add(sp.c[0], Fj.y, sp.c[1], Math.atan2(-across.nx, -across.nz), { wear: 'team' });
  };

  /** Merch, kit and food: shelves round the walls and boxes on pallets. */
  fit.stores = (sp, Fj) => {
    const walls = S.walls(sp);
    for (const e of walls.slice(0, 3)) for (const [x, z, dx, dz] of S.lined(Fj, e, 1.9, 0.36, { end: 0.8 })) { S.stand(Fj, x, z, dx, dz); P.rack(b, 1.8, S.n++); S.block(1.8, 0.5); }
    for (const [x, z] of S.rows(sp, Fj, walls[0], { pa: 1.9, pb: 1.7, ha: 0.6, hb: 0.5, m: 0.95, from: 2.6, door: 1.6 })) { S.stand(Fj, x, z, walls[0].nx, walls[0].nz); P.pallet(b, S.n++); S.block(1.2, 1); if (S.rand() < 0.35) S.near(0.95, 0.3, -1.4, { wear: 'team' }); }
  };

  /** A changing room: benches along the long walls, and showers on a short one. */
  fit.changing = (sp, Fj) => {
    const walls = S.walls(sp).filter((e) => e.len > 2.4);
    walls.slice(0, 2).forEach((e) => { for (const [x, z, dx, dz] of S.lined(Fj, e, 2.0, 0.33, { end: 1.2 })) { S.stand(Fj, x, z, dx, dz); P.hooks(b, 1.9, S.n++); S.block(1.9, 0.4); } });
    // on the short wall with more of it free of doors
    const ends = walls.slice(2).map((e) => S.lined(Fj, e, 0.96, 0.6, { end: 0.7 })).sort((p, q) => q.length - p.length);
    for (const [x, z, dx, dz] of ends[0] || []) { S.stand(Fj, x, z, dx, dz); P.shower(b); S.block(0.95, 1); }
  };

  /** Operations: desks of screens along the wall on the hall's side. */
  fit.control = (sp, Fj) => {
    const walls = S.walls(sp).filter((e) => e.len > 2);
    const side = (e) => { const x = e.x + (e.dx * e.len) / 2 - e.nx * 0.8, z = e.z + (e.dz * e.len) / 2 - e.nz * 0.8; return Fj.solid.some((o) => env.contains(o, x, z)); };
    const front = walls.find((e) => !side(e)) || walls[0];
    for (const [x, z, dx, dz] of S.lined(Fj, front, 1.5, 0.42, { end: 0.15 })) {
      S.stand(Fj, x, z, dx, dz);
      P.desk(b, 1.48, null, { d: 0.7, h: 0.74 }); S.block(1.48, 0.7);
      for (const s of [-1, 1]) P.monitor(b, s * 0.37, 0.74, -0.14, S.n++, 1, 0.62);
      b.box(0, 1.5, -0.31, 1.36, 0.82, 0.05, C.dark); P.onScreen(b, `laptop-${(S.n % 4) + 1}`, 0, 1.53, -0.28, 1.3, 0.76);
      for (const q of [-0.1, 0.1]) b.box(q, 0.74, 0.2, 0.06, 0.17, 0.05, C.dark); // radios
      P.chair(b, 0, 0.66, 2, '#39435a'); S.near(0, 0.62, Math.PI, { pose: 'sit', wear: 'team' });
    }
    const behind = walls.find((e) => e !== front && S.doorsOn(Fj, e).length === 0);
    for (const [x, z, dx, dz] of behind ? S.lined(Fj, behind, 1.7, 0.36).slice(0, 1) : []) {
      S.stand(Fj, x, z, dx, dz);
      P.desk(b, 1.6, null, { d: 0.55 }); S.block(1.6, 0.55);
      for (let i = 0; i < 7; i++) { b.box(-0.55 + i * 0.18, 0.75, 0, 0.1, 0.05, 0.12, C.ink); b.box(-0.55 + i * 0.18, 0.8, 0, 0.055, 0.14, 0.04, i % 3 ? C.dark : C.orange); } // radios charging
      S.near(0.4, 0.8, Math.PI + 0.2, { wear: 'team' });
    }
  };

  /** A workshop: rows of tables facing the wall furthest from the door, and someone giving it. */
  fit.workshop = (sp, Fj, doors) => {
    const d = doors.find((q) => q.d.a.walk && q.d.b.walk)?.d;
    const off = (e) => (d ? (d.mx - e.x) * e.nx + (d.mz - e.z) * e.nz : 0);
    const front = S.walls(sp).filter((e) => e.len > 6).sort((p, q) => off(q) - off(p))[0];
    if (!front) return;
    const mx = front.x + (front.dx * front.len) / 2, mz = front.z + (front.dz * front.len) / 2;
    S.stand(Fj, mx + front.nx * 0.1, mz + front.nz * 0.1, front.nx, front.nz);
    b.box(0, 1.02, 0, 3.9, 2.2, 0.06, C.dark); P.onScreen(b, 'slide-plain', 0, 1.08, 0.04, 3.7, 2.08);
    S.near(2.5, 1.0, -0.4, { point: true, wear: '#f4f4f2' });
    for (const [x, z] of S.rows(sp, Fj, front, { pa: 2.1, pb: 1.95, ha: 0.9, hb: 0.75, m: 0.3, from: 3.8 })) {
      S.stand(Fj, x, z, front.nx, front.nz);
      P.desk(b, 1.7, null, { d: 0.6 }); S.block(1.7, 0.6);
      for (const s of [-1, 1]) { P.chair(b, s * 0.42, 0.6, 2); if (S.rand() < 0.6) S.near(s * 0.42, 0.56, Math.PI, { pose: 'sit' }); if (S.rand() < 0.6) P.laptop(b, s * 0.42, 0.75, 0.02, S.n++, 1); }
    }
  };
  return fit;
}

// ------------------------------------------------------------------ the hall, and upstairs
export function arena(S, ctx, building) {
  const { F, roofAt, track } = ctx, Fj = F[0], b = S.art, f = trackFrame(building);
  if (!f || !track) return;
  /** Move to a point of the track's own plan (a east along the straights, c south across them, from its middle), facing (da, dc). */
  const on = (a, c, da, dc, h = 0) => { const [x, z] = f.w(a, c), [x2, z2] = f.w(a + da, c + dc); return S.stand(Fj, x, z, x2 - x, z2 - z, h); };
  const roof = (a, c) => roofAt(...f.w(a, c)) - Fj.y;
  ctx.plain.poly([cover(f)], Fj.y + 0.035, FLOOR);

  // ---- the stage, facing the seats, and the name on the back of it
  on(0, STAGE, 0, 1);
  P.stage(b, 13, 4.2, 1, 'backdrop', 8.6); S.block(13.2, 4.8);
  for (const [x, z, t, o] of [[-3.4, 0.6, 0.2, { point: true, wear: 'team' }], [-2.3, 0.4, -0.1, { wear: 'team' }], [2.6, 0.5, -0.2, {}], [3.3, 0.7, -0.3, {}]]) S.near(x, z, t, o).y += 1;
  on(0, STAGE - 2.1, 0, -1, 5.4); P.hung(b, 'wide', 8.2, { rod: false });
  S.seated(Fj, 0.4, { pose: 'watch' });

  // ---- the control desks in the middle, facing out
  DESKS.forEach(({ what, da, dc }, i) => {
    on(da * RING, dc * RING, da, dc);
    P.desk(b, 2.4, `cloth-${what}`); S.block(2.4, 0.75);
    P.laptop(b, 0.6, 0.75, -0.1, i, -1); P.laptop(b, -0.7, 0.75, -0.12, i + 2, -1); P.clutter(b, 2, 0.4, 0.75, i * 7, 5);
    for (const s of [-1, 1]) { P.chair(b, s * 0.6, -0.72, 0, '#d9b25e'); if (s < 0 || i % 2) S.near(s * 0.6, -0.66, 0, { pose: 'sit', wear: 'team' }); }
    if (i % 3 !== 1) S.near(-0.5, 0.95, Math.PI + 0.1, { pack: i % 2 === 0 });
    if (i % 2) S.near(0.5, 1.0, Math.PI - 0.2, {});
  });
  on(0, 0, 0, 1); P.roundTable(b, 0.7); S.block(1.4, 1.4); P.laptop(b, 0, 0.74, 0.16, 3); P.clutter(b, 1, 0.7, 0.74, 91, 4);
  for (const t of [0.4, 2.2, 4.1]) S.near(Math.sin(t) * 1.1, Math.cos(t) * 1.1, t + Math.PI, { wear: 'team' });
  on(0, 0, 0, 1, 4.6); P.cube(b, 'hang-control', 3.4, roof(0, 0) - 4.6 - 1.3);

  // ---- the teams: a table each, and floor beside it to sleep on
  TEAMS.forEach(([a, c], n) => {
    on(a - 1, c - 0.7, 0, 1);
    pod(S, n);
  });
  'ABCDEFGH'.split('').forEach((l, z) => {
    const list = TEAMS.filter(([a, c]) => zone(a, c) === z), [a, c] = [0, 1].map((q) => list.reduce((t, p) => t + p[q], 0) / list.length);
    if (!list.length) return;
    on(a, c, 0, 1, 4.9); P.cube(b, `letter-${l}`, 1.5, roof(a, c) - 4.9 - 1.5);
  });

  // ---- volunteers round the edge of the hall and at its doors, and people between the tables
  const hall = Fj.solid.find((sp) => sp.fit === 'track'), clear = (a, c) => S.env.contains(hall, ...f.w(a, c)) && track.relief(...f.w(a, c)) < 0.06;
  const R = OUTER + 1.1, round = HALF * 4 + Math.PI * 2 * R;
  for (let i = 0; i < 18; i++) {
    let s = ((i + 0.5) / 18) * round, a, c, da, dc;
    const bend = Math.PI * R, side = s < HALF * 2 + bend ? 1 : -1;
    if (side < 0) s -= HALF * 2 + bend;
    if (s < HALF * 2) { a = side * (s - HALF); c = side * -R; da = 0; dc = side; }
    else { const t = (s - HALF * 2) / R; a = side * (HALF + R * Math.sin(t)); c = side * -R * Math.cos(t); da = -side * Math.sin(t); dc = side * Math.cos(t); }
    if (!clear(a, c)) continue;
    const [x, z] = f.w(a, c), [x2, z2] = f.w(a + da, c + dc);
    S.crowd.add(x, Fj.y, z, Math.atan2(x2 - x, z2 - z), { wear: 'team' });
  }
  for (const d of Fj.doors) {
    const s = d.a.sp === hall ? -1 : d.b.sp === hall ? 1 : 0;
    if (!s || !d.a.walk || !d.b.walk || d.w < 1.5) continue;
    const l = [-d.nz, d.nx];
    for (const way of [1, -1]) {
      const x = d.mx + d.nx * way * 0.9 + l[0] * (d.w / 2 + 0.5), z = d.mz + d.nz * way * 0.9 + l[1] * (d.w / 2 + 0.5);
      if (S.env.contains(hall, x, z)) { S.crowd.add(x, Fj.y, z, Math.atan2(d.nx * way, d.nz * way), { wear: 'team' }); break; }
    }
  }
  for (let i = 0, n = 0; i < 200 && n < 34; i++) {
    const a = (S.rand() - 0.5) * 84, c = (S.rand() - 0.5) * 42;
    const taken = TEAMS.some(([pa, pc]) => a - pa > -2.6 && a - pa < 2.5 && c - pc > -1.9 && c - pc < 1.1) || Math.hypot(a, c) < 8 || (Math.abs(a) < 8.2 && c > 16.4);
    if (taken || !clear(a, c) || Math.hypot(Math.max(0, Math.abs(a) - HALF), c) > OUTER) continue;
    n++;
    const [x, z] = f.w(a, c);
    S.crowd.add(x, Fj.y, z, S.rand() * 6.28, { wear: n % 6 ? 'mix' : 'team', pack: n % 4 === 0 });
  }
  // banners under the roof along the north side
  for (const [a, name] of [[-21, 'facade-blue'], [-7, 'facade-white'], [7, 'facade-blue'], [21, 'facade-white']]) { const c = -24.6; on(a, c, 0, 1, Math.min(7.6, roof(a, c) - 1.2)); P.hung(b, name, 2.7, { both: true }); }

  // ---- upstairs: partners along the mezzanine, snacks and drinks there and in the foyer
  const F1 = F[1];
  if (!F1) return;
  for (const [u, v] of STANDS) {
    P.popup(S.put(F1, u + 1.25, v, -1, 0.067), 'slide-plain', 2.3); S.block(2.3, 0.4);
    P.desk(S.put(F1, u, v, -1, 0.067), 1.8, 'cloth-partners'); S.block(1.8, 0.75);
    P.laptop(b, 0.45, 0.75, -0.1, S.n++, -1); P.clutter(b, 1.4, 0.4, 0.75, S.n++, 5);
    S.near(-0.35, -0.62, 0, { wear: '#f4f4f2' });
    if (S.rand() < 0.75) S.near(-0.2, 0.95, Math.PI, {}); if (S.rand() < 0.6) S.near(0.6, 1.0, Math.PI - 0.3, { pack: true });
  }
  for (const [i, u] of [50.4, 53.1, 55.8, 58.5].entries()) {
    S.put(F1, u, 20.6, 0, -1);
    if (i % 2) P.snacks(b, 2.2); else P.coffee(b, 2.2);
    S.block(2.2, 0.75);
    if (i % 2) S.near(0.4, -0.65, 0, { wear: 'team' });
    S.near(-0.5, 0.95, Math.PI + 0.1, {}); if (S.rand() < 0.5) S.near(0.5, 1.0, Math.PI - 0.1, { pack: true });
  }
  // (the foyer's far wall runs a little across the building)
  const along = (u) => S.put(F1, u, 28.48 - (u - 66.7) * 0.061, 0.061, 1);
  for (const u of [68, 75.4]) { P.fridge(along(u)); S.block(0.7, 0.7); }
  P.snacks(along(70.1), 2.4); S.block(2.4, 0.75); S.near(-0.6, 0.95, Math.PI, {}); S.near(0.7, 1, Math.PI + 0.2, { pack: true });
  P.coffee(along(73), 2.2); S.block(2.2, 0.75); S.near(0.3, 0.95, Math.PI - 0.1, {});
  for (const [u, v, du, dv, o] of [[61, 13.5, 0.4, 1, {}], [61.4, 14.4, -0.3, -1, { pack: true }], [60, 17.6, 1, 0.2, {}], [56.2, 16.4, -1, -0.2, {}], [57, 17.2, -1, -0.5, {}], [63.6, 25.6, 0.1, 1, { pack: true }], [64.2, 9, 0, -1, { wear: 'team' }], [71.5, 30.8, 1, 0.1, {}], [72.6, 30.9, -1, 0, {}]]) S.person(F1, u, v, du, dv, o);
}

/** A team's table, with the five of them round it, and their beds beside it: three mattresses with duvets and pillows. */
function pod(S, n) {
  const b = S.art;
  P.desk(b, 1.9, null, { d: 0.85 });
  S.block(2.4, 2, -0.2, 0); S.block(1.95, 1.95, 2.36, 0.6);
  for (const [x, z, t] of [[-0.48, -0.78, 0], [0.48, -0.78, 0], [-0.48, 0.78, 2], [0.48, 0.78, 2], [-1.26, 0, 1]]) {
    const here = S.rand() < 0.58;
    P.chair(b, x, z, t);
    if (here) S.near(x * 0.97, z * 0.94, (t * Math.PI) / 2, { pose: 'sit' });
    if (z && (here || S.rand() < 0.35)) P.laptop(b, x, 0.75, Math.sign(z) * 0.2, S.n++, Math.sign(z));
  }
  P.clutter(b, 1.8, 0.3, 0.75, S.n++, 4);
  for (let k = 0; k < 3; k++) P.mattress(b, 1.72 + k * 0.64, 0.6, duvet(n, k), { asleep: (n * 3 + k) % 19 === 4 });
  if (S.rand() < 0.6) b.box(1.18, 0, 0.9, 0.24, 0.34, 0.28, BAGS[n % BAGS.length]);
  if (S.rand() < 0.25) S.near(1.15, 1.75, 1.2 + S.rand(), {});
  // the number of the team, on a pole
  b.post(1.18, 0, -0.5, 0.02, 0.02, 1.95, C.steel, { n: 5 }); b.post(1.18, 0, -0.5, 0.17, 0.15, 0.03, C.leg);
  for (const s of [1, -1]) b.picture(`team-${(n % 84) + 1}`, [1.18 - s * 0.26, 1.6, -0.5 + s * 0.026], [1.18 + s * 0.26, 1.6, -0.5 + s * 0.026], [1.18 + s * 0.26, 1.935, -0.5 + s * 0.026], [1.18 - s * 0.26, 1.935, -0.5 + s * 0.026]);
}

// ------------------------------------------------------------------ the same on the map's floor plans
/** The floor over the track, and the stage, the desks, the tables, the stands and the volunteers as plain blocks. Null for a floor with nothing on it. */
export function arenaPlan(building, j) {
  const f = trackFrame(building), b = new Builder(), group = new THREE.Group();
  if (!f || j > 1) return null;
  const [o, e] = [f.w(0, 0), f.w(1, 0)], east = [e[0] - o[0], e[1] - o[1]];
  /** A block w along and d across, its long side running along (da, dc) of the track's plan. */
  const block = (a, c, w, d, y0, y1, side, top, [da, dc] = [1, 0]) => b.box(...f.w(a, c), east[0] * da - east[1] * dc, east[1] * da + east[0] * dc, w / 2, d / 2, y0, y1, side, top);
  const someone = (a, c) => { block(a, c, 0.44, 0.44, 0, 1.2, TEES.team[0]); block(a, c, 0.3, 0.3, 1.2, 1.55, '#b98a6a'); };
  /** A point in the building's own axes, in the track's. */
  const own = (u, v) => [u - 4.62, v - 1.245];
  if (j === 0) {
    const floor = kit.cap(cover(f), 0.075, kit.mat.flat(FLOOR));
    floor.raycast = () => {}; // clicks go through to the room underneath
    floor.receiveShadow = true;
    group.add(floor);
    block(0, STAGE, 13, 4.2, 0, 1, '#262a31');
    block(0, STAGE - 1.95, 10, 0.3, 1, 4.8, '#14171d');
    block(0, STAGE - 1.75, 9.2, 0.1, 1.4, 4.5, C.blue);
    for (const { da, dc } of DESKS) {
      block(da * RING, dc * RING, 2.6, 0.9, 0, 0.95, C.blue, C.white, [dc, -da]);
      for (const s of [-1, 1]) someone(da * (RING - 1) + dc * s * 0.6, dc * (RING - 1) - da * s * 0.6);
    }
    TEAMS.forEach(([a, c], n) => {
      const x = a - 1, z = c - 0.7;
      block(x, z, 1.9, 0.85, 0.66, 0.76, C.steel, C.white);
      for (const [i, k] of [[-0.48, -0.78], [0.48, -0.78], [-0.48, 0.78], [0.48, 0.78], [-1.26, 0]]) block(x + i, z + k, 0.45, 0.45, 0.08, 0.5, C.chair);
      for (let k = 0; k < 3; k++) { block(x + 1.72 + k * 0.64, z + 0.6, 0.56, 1.9, 0.08, 0.26, duvet(n, k)); block(x + 1.72 + k * 0.64, z - 0.15, 0.42, 0.28, 0.26, 0.34, '#ffffff'); }
    });
    // volunteers round the edge
    const r = OUTER + 1.1;
    for (let i = 0; i < 9; i++) for (const s of [1, -1]) {
      const q = ((i + 0.5) / 9) * (HALF * 2 + Math.PI * r), t = (q - HALF * 2) / r;
      if (q < HALF * 2) someone(s * (q - HALF), s * -r); else someone(s * (HALF + r * Math.sin(t)), s * -r * Math.cos(t));
    }
    // registration and the support desk, in the foyer
    for (let i = 0; i < 4; i++) block(...own(87.2 + (i - 1.5) * 1.84, 28.95), 1.8, 0.8, 0, 0.95, C.blue, C.white);
    for (const i of [-0.5, 0.5]) block(...own(72.4 + i * 1.84, 32.6), 1.8, 0.8, 0, 0.95, C.blue, C.white);
  } else {
    for (const [u, v] of STANDS) { block(...own(u, v), 0.75, 1.8, 0, 0.95, C.blue, C.white); block(...own(u + 1.25, v), 0.3, 2.3, 0, 2.2, C.white); }
    for (const u of [50.4, 53.1, 55.8, 58.5]) block(...own(u, 20.6), 2.2, 0.75, 0, 0.9, C.steel, C.white);
    for (const u of [70.1, 73]) block(...own(u, 28.4 - (u - 66.7) * 0.061), 2.3, 0.75, 0, 0.9, C.steel, C.white);
  }
  const set = b.mesh('hackathlone');
  set.castShadow = true;
  group.add(set);
  return group;
}
