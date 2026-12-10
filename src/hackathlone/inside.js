// The set-up indoors: furnishes the rooms listed in rooms.js, hangs the posters
// and room signs, and fills the place with people. Handed to createInside() in
// src/inside.js as `extra`.

import { Build } from './shapes.js';
import { Crowd } from './people.js';
import { piece } from './art.js';
import { roomsOf, signFor } from './rooms.js';
import { year as now } from './year.js';
import { trackFrame } from '../decor.js';
import * as THREE from 'three';
import * as P from './props.js';

const { C } = P;
const BAGS = ['#3a66b8', '#c2543f', '#3d8f5f', '#d9a632', '#5a4b86', '#2b3342'];
/** The glass of the windows added to rooms; tinted at night. */
export const windowGlass = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** What HackAthlone adds inside a building in the year on show, or null when it does not use it. */
export function insideOf(id, building) {
  const cfg = roomsOf(id), year = now; // it may only be furnished once the other year is on show
  if (!cfg) return null;
  let set = null, signs = [];
  return {
    cfg,
    fittings(env, tools) { set = new Set3D(id, env, tools); signs = []; return kinds(set); },
    sign(door) {
      const name = signFor(door.room.n);
      if (!name) return false;
      signs.push({ name, ...door });
      return true;
    },
    dress(ctx) {
      for (const s of signs) P.onWall(set.art.move(s.x - s.nx * 0.01, s.y, s.z - s.nz * 0.01, Math.atan2(s.nx, s.nz)), s.name, 0.5, 1.68);
      screens(set, ctx, year);
      ({ engineering, main, arena }[id])(set, ctx, building, year);
      windows(set, ctx);
      ctx.group.add(...set.art.meshes(`hackathlone-${id}`), ...set.crowd.meshes());
    },
  };
}

/** The brush a building's set-up is drawn with: places things by the building's own u and v. */
class Set3D {
  constructor(id, env, tools) {
    this.id = id; this.env = env; this.tools = tools;
    this.art = new Build({ owner: id });
    this.crowd = new Crowd({ owner: id, seed: id.length * 137 + 11 });
    const o = env.toXZ(0, 0), a = env.toXZ(1, 0), c = env.toXZ(0, 1);
    this.un = [a[0] - o[0], a[1] - o[1]]; this.vn = [c[0] - o[0], c[1] - o[1]];
    this.n = 0;
  }
  rand() { return this.crowd.rand(); }
  yaw(du, dv) { return Math.atan2(du * this.un[0] + dv * this.vn[0], du * this.un[1] + dv * this.vn[1]); }
  /** Move to (u, v) on a floor, facing (du, dv). */
  put(Fj, u, v, du, dv, h = 0) {
    const [x, z] = this.env.toXZ(u, v);
    this.Fj = Fj;
    return this.art.move(x, Fj.y + h, z, this.yaw(du, dv));
  }
  /** Walkers keep out of the piece just placed: a box `w` by `d` round its middle. */
  block(w, d, x = 0, z = 0) {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => this.art.at(x + (i * w) / 2, 0, z + (k * d) / 2));
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.env.solidSeg(this.Fj, a[0], a[2], b[0], b[2], 0.02); }
    return this.art;
  }
  /** Someone by the piece just placed, at (x, z) in its own frame, turned `turn` from the way it faces. */
  near(x, z, turn = 0, opts) {
    const [px, , pz] = this.art.at(x, 0, z);
    return this.crowd.add(px, this.Fj.y, pz, this.art.yaw + turn, opts);
  }
  person(Fj, u, v, du, dv, opts) {
    const [x, z] = this.env.toXZ(u, v);
    return this.crowd.add(x, Fj.y, z, this.yaw(du, dv), opts);
  }
  /** People in some of the seats of a room (those from `from` on). */
  seated(Fj, share, { from = 0, pose = 'sit', wear = 'mix', within = () => true } = {}) {
    for (const [u, v, du, dv] of Fj.seats.slice(from)) if (within(u, v) && this.rand() < share) this.person(Fj, u, v, du, dv, { pose, wear });
  }
  /**
   * Spots along a wall of a room, `w` apart, clear of its doors: [u, v, du, dv] facing in.
   * side: 'u0', 'u1', 'v0' or 'v1'; depth: how far the middle of the piece is from the wall.
   */
  along(sp, doors, side, w, depth, { gap = 0.9, from = 0.3 } = {}) {
    const e = sp.uv, alongU = side[0] === 'v', at = e[side], dir = side[1] === '0' ? 1 : -1;
    const a0 = (alongU ? e.u0 : e.v0) + from, a1 = (alongU ? e.u1 : e.v1) - from, n = Math.floor((a1 - a0) / w), out = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0 - n * w) / 2 + (i + 0.5) * w;
      const u = alongU ? a : at + dir * depth, v = alongU ? at + dir * depth : a;
      if (doors.some((d) => { const da = Math.abs((alongU ? d.uv[0] : d.uv[1]) - a), dc = Math.abs((alongU ? d.uv[1] : d.uv[0]) - at); return dc < depth + 1.2 && da < w / 2 + gap; })) continue;
      out.push(alongU ? [u, v, 0, dir] : [u, v, dir, 0]);
    }
    return out;
  }
  /** Hang a poster on the wall nearest to a point of a floor, facing it. Gives false where there is no good wall. */
  hang(ctx, Fj, u, v, name, w, y = 1.6) {
    const [x, z] = this.env.toXZ(u, v);
    let best = null;
    for (const [ext, x1, z1, x2, z2] of Fj.floor.walls) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < w + 0.1) continue;
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      const t = Math.max(w / 2 + 0.06, Math.min(len - w / 2 - 0.06, (x - x1) * dx + (z - z1) * dz));
      const px = x1 + dx * t, pz = z1 + dz * t, d = Math.hypot(x - px, z - pz);
      if (d > 2.4 || (best && d > best.d)) continue;
      const s = Math.sign((x - px) * -dz + (z - pz) * dx) || 1, nx = -dz * s, nz = dx * s;
      const back = ctx.sideAt(Fj, px - nx * 0.5, pz - nz * 0.5), front = ctx.sideAt(Fj, px + nx * 0.5, pz + nz * 0.5);
      if (!front.walk || back.vd || (back.out && front.lit)) continue; // glass, or a drop
      if (Fj.doors.some((q) => Math.hypot(q.mx - px, q.mz - pz) < q.w / 2 + w / 2 + 0.2)) continue;
      best = { d, px, pz, nx, nz, off: (ext ? 0.15 : 0.07) };
    }
    if (!best) return false;
    P.onWall(this.art.move(best.px + best.nx * best.off, Fj.y, best.pz + best.nz * best.off, Math.atan2(best.nx, best.nz)), name, w, y);
    return true;
  }
}

// ------------------------------------------------------------------ kinds of room
function kinds(S) {
  const { art: b, tools } = S;

  /** A table for four with laptops on it and a team round it. */
  const team = (Fj, u, v, share = 0.8, top = undefined) => {
    const from = Fj.seats.length;
    tools.table(Fj, u, v, top);
    for (const [su, sv, du, dv] of Fj.seats.slice(from)) {
      if (S.rand() < share) S.person(Fj, su, sv, du, dv, { pose: 'sit' });
      if (S.rand() < 0.8) P.laptop(S.put(Fj, su, v + (sv > v ? 0.17 : -0.17), 0, sv > v ? 1 : -1), 0, 0.75, 0, S.n++);
    }
    P.clutter(S.put(Fj, u, v, 0, 1), 1.5, 0.2, 0.75, S.n++, 4);
    S.put(Fj, u, v, 0, 1).shadow(0, 0, 1.9, 2.0);
    if (S.rand() < 0.5) S.put(Fj, u + 0.95, v + 0.5, 0, 1).box(0, 0, 0, 0.28, 0.34, 0.18, BAGS[S.n % 6]);
    Fj.seats.length = from; // taken care of
  };
  /** A desk of computers: two places, their backs to the back of the room. */
  const computers = (Fj, u, v, du, dv, { share = 0.5, w = 1.5, size = 0.54 } = {}) => {
    S.put(Fj, u, v, du, dv);
    P.desk(b, w, null, { d: 0.7, h: 0.74 });
    S.block(w, 0.7);
    for (const s of [-1, 1]) {
      const x = s * w * 0.25;
      P.monitor(b, x, 0.74, -0.14, S.n++, 1, size);
      b.box(x, 0.74, 0.16, 0.4, 0.018, 0.14, '#2d323d');
      P.chair(b, x, 0.66, 2, '#39435a');
      if (S.rand() < share) S.near(x, 0.62, Math.PI, { pose: 'sit' });
    }
  };
  /** Rows of something facing the end of the room away from its door. */
  const rows = (sp, Fj, doors, draw, { deep = 1.85, w = 1.55, half = 0.75, m = 0.3 } = {}) => {
    const e = sp.uv, longU = e.u1 - e.u0 >= e.v1 - e.v0;
    const d0 = doors.find((d) => d.d.a.walk && d.d.b.walk) || doors[0];
    const at = d0 ? d0.uv[longU ? 0 : 1] : 0, dir = at > (longU ? (e.u0 + e.u1) / 2 : (e.v0 + e.v1) / 2) ? 1 : -1; // towards the back, where the door is
    const g = longU ? { pu: deep, pv: w, hu: half, hv: w / 2 - 0.04 } : { pu: w, pv: deep, hu: w / 2 - 0.04, hv: half };
    for (const [u, v, i, k] of tools.grid(sp, Fj, doors, { ...g, m, door: 1.5 })) draw(u, v, longU ? dir : 0, longU ? 0 : dir, longU ? i : k, longU ? k : i);
    return { longU, dir };
  };

  const fit = {};

  fit.teams = (sp, Fj, doors) => {
    for (const [u, v] of tools.grid(sp, Fj, doors, { pu: 2.9, pv: 2.8, hu: 0.8, hv: 0.92, m: 0.4, door: 1.5 })) team(Fj, u, v);
    for (const [u, v, du, dv] of S.along(sp, doors, Math.abs(doors[0]?.uv[0] - sp.uv.u0) < 1 ? 'u1' : 'u0', 2.6, 0.45).slice(0, 1)) { P.board(S.put(Fj, u, v, du, dv), 'board-1'); S.block(1.8, 0.5); }
  };
  fit.computers = (sp, Fj, doors) => {
    rows(sp, Fj, doors, (u, v, du, dv) => computers(Fj, u, v, du, dv));
  };
  fit.games = (sp, Fj, doors) => {
    const e = sp.uv;
    rows(sp, Fj, doors, (u, v, du, dv, i) => {
      if (u < e.u0 + 4.2) return; // the far end is kept clear for headsets
      computers(Fj, u, v, du, dv, { share: 0.75, size: 0.68 });
    }, { deep: 2.0, w: 1.8 });
    const u = e.u0 + 2.3, v = (e.v0 + e.v1) / 2;
    S.put(Fj, u, v, 1, 0);
    b.box(0, 0.004, 0, 3.4, 0.012, 3.2, C.blue, { top: '#12306e' });
    for (const [x, t] of [[-0.8, 0.4], [0.9, -0.6]]) {
      const p = S.near(x, 0, t, { point: true });
      S.put(Fj, u, v, 1, 0);
      const [px, , pz] = b.at(x, 0, 0);
      b.move(px, Fj.y, pz, p.yaw);
      b.box(0, 1.6 * p.size, 0.11, 0.19, 0.11, 0.1, '#eceff3'); b.box(0, 1.63 * p.size, 0.162, 0.17, 0.08, 0.01, '#15181d');
    }
  };
  /** Electronics and soldering: benches, instruments, drawers of parts. */
  fit.benches = (sp, Fj, doors) => {
    const { longU, dir } = rows(sp, Fj, doors, (u, v, du, dv) => {
      S.put(Fj, u, v, du, dv);
      P.bench(b, 1.8); S.block(1.8, 0.75);
      P.scope(b, -0.5, 0.9, -0.14);
      b.box(0.15, 0.9, -0.16, 0.24, 0.14, 0.2, '#3b4250'); b.box(0.15, 0.95, -0.056, 0.14, 0.05, 0.004, '#ff883e'); // a power supply
      for (let i = 0; i < 5; i++) b.box(-0.2 + i * 0.16, 0.9, 0.14 + (i % 2) * 0.08, 0.09, 0.012, 0.06, ['#1f7a4d', '#b5402f', '#22304a', '#1f7a4d', '#d9a632'][i]);
      b.post(0.62, 0.9, 0, 0.09, 0.07, 0.05, C.dark); b.beam([0.62, 0.95, 0], [0.5, 1.12, 0.1], 0.02, C.orange); // an iron in its stand
      for (const x of [-0.45, 0.45]) if (S.rand() < 0.55) S.near(x, 0.66, Math.PI, {});
    }, { deep: 2.5, w: 2.1, half: 0.8 });
    const side = longU ? (dir > 0 ? 'u0' : 'u1') : (dir > 0 ? 'v0' : 'v1');
    for (const [u, v, du, dv] of S.along(sp, doors, side, 1.3, 0.28)) {
      S.put(Fj, u, v, du, dv); b.box(0, 0, 0, 1.2, 1.9, 0.4, '#7c8796'); S.block(1.2, 0.42);
      for (let r = 0; r < 8; r++) for (let k = 0; k < 6; k++) b.box(-0.49 + k * 0.196, 0.16 + r * 0.21, 0.21, 0.17, 0.17, 0.03, ['#c9d2dd', '#8fb4e3', '#d8dde4', '#f0c15a'][(r * 5 + k * 3) % 4]);
    }
  };
  /** The makerspace: printers along both walls. */
  fit.makers = (sp, Fj, doors) => {
    const e = sp.uv;
    for (const side of e.u1 - e.u0 > e.v1 - e.v0 ? ['v1', 'v0'] : ['u1', 'u0']) for (const [u, v, du, dv] of S.along(sp, doors, side, 1.5, 0.42)) {
      S.put(Fj, u, v, du, dv);
      P.bench(b, 1.45, { d: 0.6, stools: 0 }); S.block(1.45, 0.6);
      for (const x of [-0.36, 0.4]) P.printer(b, x, 0.9, 0, [C.orange, '#2f6bd1', '#3d8f5f', C.neon, '#d9563a'][S.n++ % 5]);
      b.box(0, 1.75, -0.16, 1.4, 0.03, 0.24, C.wood, { bottom: true });
      for (let i = 0; i < 6; i++) b.post(-0.55 + i * 0.22, 1.78, -0.16, 0.09, 0.09, 0.07, BAGS[i], { n: 8 });
      if (S.rand() < 0.5) S.near(S.rand() - 0.5, 0.72, Math.PI, {});
    }
  };
  fit.machines = (sp, Fj, doors) => {
    for (const [u, v, i, k] of tools.grid(sp, Fj, doors, { pu: 3.3, pv: 2.9, hu: 1.1, hv: 0.9, m: 0.35, door: 2.7 })) {
      S.put(Fj, u, v, 0, 1);
      P.MACHINES[(i + k * 3) % 4](b); S.block(2.1, 1.3);
      for (const z of [-1, 1]) b.quad([-1.25, 0.012, z * 1.02 - 0.04], [1.25, 0.012, z * 1.02 - 0.04], [1.25, 0.012, z * 1.02 + 0.04], [-1.25, 0.012, z * 1.02 + 0.04], '#f2c531');
      for (const x of [-1, 1]) b.quad([x * 1.25 - 0.04, 0.012, -1.02], [x * 1.25 + 0.04, 0.012, -1.02], [x * 1.25 + 0.04, 0.012, 1.02], [x * 1.25 - 0.04, 0.012, 1.02], '#f2c531');
      if (S.rand() < 0.6) S.near(0.2, 1.2, Math.PI, {});
    }
  };
  /** Mentors sit with a team at round tables. */
  fit.mentors = (sp, Fj, doors) => {
    for (const [u, v] of tools.grid(sp, Fj, doors, { pu: 3.2, pv: 3.2, hu: 1.0, hv: 1.0, m: 0.35, door: 1.6 })) {
      S.put(Fj, u, v, 0, 1);
      P.roundTable(b); S.block(1.3, 1.3);
      P.laptop(b, 0, 0.74, 0.16, S.n++); P.clutter(b, 0.9, 0.5, 0.74, S.n++, 3);
      [[0, 0.95, 2], [0.95, 0, 3], [0, -0.95, 0], [-0.95, 0, 1]].forEach(([x, z, t], i) => {
        P.chair(b, x, z, t);
        if (i < 3 && S.rand() < 0.85) S.near(x, z, (t * Math.PI) / 2, { pose: 'sit', wear: i === 2 ? '#f4f4f2' : 'mix' });
      });
    }
  };
  fit.pantry = (sp, Fj, doors) => {
    const spots = S.along(sp, doors, 'u0', 2.3, 0.5);
    spots.forEach(([u, v, du, dv], i) => { S.put(Fj, u, v, du, dv); (i % 2 ? P.pizzas : P.coffee)(b, 2.1); S.block(2.1, 0.75); S.near(0.2, 0.85, Math.PI, {}); });
    for (const [u, v, du, dv] of S.along(sp, doors, 'v1', 0.9, 0.5).slice(0, 2)) { P.fridge(S.put(Fj, u, v, du, dv)); S.block(0.7, 0.7); }
    for (const [u, v] of tools.grid(sp, Fj, doors, { pu: 2.9, pv: 2.9, hu: 0.8, hv: 0.92, m: 0.5, door: 2.2, u0: sp.uv.u0 + 2.6 })) team(Fj, u, v, 0.4);
  };
  fit.beds = (sp, Fj, doors) => {
    for (const [u, v] of tools.grid(sp, Fj, doors, { pu: 2.5, pv: 1.25, hu: 0.98, hv: 0.42, m: 0.25, door: 1.2 })) {
      S.put(Fj, u, v, u > (sp.uv.u0 + sp.uv.u1) / 2 ? 1 : -1, 0);
      P.bed(b, BAGS[S.n++ % 6], { asleep: S.rand() < 0.45, hair: ['#1d1612', '#4a3122', '#a5743f'][S.n % 3], skin: ['#f3cfb3', '#b67b51', '#8d5a38'][S.n % 3] });
      S.block(0.74, 1.9);
      if (S.rand() < 0.5) b.box(0.6, 0, 0.5, 0.26, 0.34, 0.2, BAGS[(S.n + 2) % 6]);
    }
  };
  // ---- the three desks
  /** A run of `n` desks facing (du, dv), the team behind them and the black backdrop behind the team. */
  const desks = (Fj, u, v, du, dv, { cloth, n, back = 1.8, lanyards = false, wide = 4.2 }) => {
    S.put(Fj, u, v, du, dv);
    const X = (i) => (i - (n - 1) / 2) * 1.84;
    for (let i = 0; i < n; i++) {
      S.put(Fj, u, v, du, dv);
      const [x, , z] = b.at(X(i), 0, 0);
      b.move(x, Fj.y, z, b.yaw);
      P.desk(b, 1.8, cloth);
      P.laptop(b, i % 2 ? -0.5 : 0.5, 0.75, -0.1, i, -1);
      if (lanyards) P.lanyards(b, 1.5, 0.6, 0.75, 14, () => S.rand());
      else P.clutter(b, 1.5, 0.4, 0.75, S.n++, 5);
      P.chair(b, i % 2 ? -0.5 : 0.5, -0.72, 0, '#d9b25e');
      S.near(i % 2 ? -0.5 : 0.5, -0.66, 0, { pose: 'sit', wear: 'team' });
    }
    S.put(Fj, u, v, du, dv);
    S.block(n * 1.84, 1.1, 0, -0.15);
    const [x, , z] = b.at(0, 0, -back);
    b.move(x, Fj.y, z, b.yaw);
    P.backdrop(b, wide); S.block(wide, 0.5);
    S.put(Fj, u, v, du, dv);
  };
  S.desks = desks;
  S.team = team;

  // the lobby inside the doors of the Engineering Building: pizza in the evenings
  fit.pizza = (sp, Fj) => {
    const u = sp.uv.u0 + 1.45;
    P.vending(S.put(Fj, sp.uv.u0 + 0.55, 1.2, 1, 0)); S.block(1, 0.85);
    for (const v of [2.75, 4.6]) {
      P.pizzas(S.put(Fj, u, v, 1, 0), 1.8, 9); S.block(1.8, 0.75);
      for (const x of v < 4 ? [-0.4, 0.5] : [0.1]) S.near(x, -0.75, 0, { wear: 'team' });
    }
    for (const [x, z, t] of [[-0.6, 0.85, 3.1], [0.35, 0.95, 3.3], [-1.6, 1.3, 2.6], [-0.2, 1.9, 3.0]]) S.near(x, z, t, { pack: S.rand() < 0.4 });
    for (let i = 0; i < 5; i++) S.person(Fj, 44.3 + i * 1.1, 4.4 + Math.sin(i * 1.7) * 0.25, -1, 0.1, { pack: S.rand() < 0.4 });
    S.put(Fj, 48.9, 1.15, 0, 1); P.roundTable(b, 0.5); S.block(1, 1);
    [[0, 0.8, 2], [0.8, 0, 3], [-0.8, 0, 1]].forEach(([x, z, t]) => { P.chair(b, x, z, t, C.wood); });
    S.near(-0.8, 0, Math.PI / 2, { pose: 'sit' }); S.near(0.8, 0, -Math.PI / 2, { pose: 'sit' });
  };
  /** The canteen: its tables keep clear of registration, and food is served from the counter. */
  fit.tables = (sp, Fj, doors) => {
    if (sp.k === 'room') { servery(Fj); return; }
    const big = sp.a > 500;
    for (const [u, v] of tools.grid(sp, Fj, doors, { pu: big ? 4.2 : 3.4, pv: big ? 4.0 : 3.3, hu: 0.8, hv: 0.92, m: big ? 0.9 : 0.5, door: big ? 3.2 : 2.3 })) if (!(big && u > -17.5 && u < -4 && v > -15.2)) tools.table(Fj, u, v);
  };
  /** The counter along the kitchen wall, its staff, and the queue along it and out of the door. */
  const servery = (Fj) => {
    for (const [u, v] of [[1.6, -35.3], [4.6, -35.3], [7.6, -35.3], [11.8, -34], [14.8, -34]]) {
      S.put(Fj, u, v, 0, 1);
      b.box(0, 0, 0, 3, 0.92, 0.8, '#f1efe9', { top: '#3a3f47' }); b.box(0, 0.92, -0.05, 2.8, 0.04, 0.6, C.steel);
      b.box(0, 1.32, 0.2, 2.9, 0.03, 0.5, '#cfe3ea'); for (const x of [-1.4, 0, 1.4]) b.box(x, 0.92, 0.36, 0.03, 0.42, 0.03, C.steel);
      for (let i = 0; i < 5; i++) b.box(-1.1 + i * 0.55, 0.96, -0.05, 0.44, 0.03, 0.4, ['#d9a441', '#b5632e', '#7d9a4c', '#e3c27a', '#c9543a'][(S.n + i) % 5]);
      S.n++; S.block(3, 0.8);
      if (u !== 4.6) S.near(0.2, -0.75, 0, { wear: '#f4f4f2' });
    }
    for (let i = 0; i < 9; i++) S.person(Fj, 0.8 + i * 0.95, -34.15 + Math.sin(i * 2.3) * 0.12, S.rand() < 0.5 ? -1 : -0.2, S.rand() < 0.5 ? -0.2 : -1, {});
    for (const [u, v, du, dv] of [[9.6, -33.2, -0.8, -0.5], [10.1, -32.2, -0.4, -1], [10.5, -31.2, -0.3, -1], [10.8, -30.1, -0.3, -1], [11.2, -28.6, -0.4, -1], [11.9, -27.7, -0.7, -0.7], [12.8, -27.2, -1, -0.4], [13.8, -27, -1, -0.1], [14.8, -27.1, -1, 0]]) S.person(Fj, u, v, du, dv, { pack: S.rand() < 0.3 });
  };
  // the foyer of the Arena
  fit.arenaDesk = (sp, Fj, doors) => {
    const spot = tools.deskSpot(sp, Fj, doors);
    if (!spot) return;
    const { u, v, along, away } = spot;
    desks(Fj, u, v, along ? -away : 0, along ? 0 : -away, { cloth: 'cloth-registration', n: 2, back: 1.1, lanyards: true, wide: 3.4 });
    for (const [x, z] of [[-0.7, 1.05], [0.8, 1.15], [2.1, 1.9]]) S.near(x, z, Math.PI, { pack: true });
    const dir = along ? [0, -away] : [-away, 0], put = (x, z, name) => { const [px, , pz] = S.put(Fj, u, v, along ? -away : 0, along ? 0 : -away).at(x, 0, z); S.art.move(px, Fj.y, pz, S.yaw(...dir)); P.rollup(S.art, name); S.block(0.9, 0.3); };
    put(-2.6, 0.4, 'roll-registration'); put(2.7, -0.4, 'roll-hosts');
  };
  return fit;
}

// ------------------------------------------------------------------ what hangs and stands outside the rooms
/** The slides on the screens of the halls, someone presenting, and an audience. */
function screens(S, ctx, year) {
  for (const Fj of ctx.F) for (const q of Fj.screens) {
    const name = { X103: 'slide-pitch', Y103: 'slide-title', Y206: 'slide-prizes', C1164: 'slide-pitch', 'Douglas Hyde Theatre': year === 2026 ? 'slide-title' : 'slide-pitch' }[q.sp.n] || 'slide-title';
    const w = Math.min(q.w, (q.y1 - q.y0) / piece(name).ratio), h = w * piece(name).ratio, ym = (q.y0 + q.y1) / 2;
    S.put(Fj, q.u, q.v, q.dir, 0);
    S.art.quad([-q.w / 2, q.y0, 0.008], [q.w / 2, q.y0, 0.008], [q.w / 2, q.y1, 0.008], [-q.w / 2, q.y1, 0.008], '#0b2f7c');
    S.art.poster(name, 0, ym - h / 2, 0.014, w, h);
    const full = /Theatre/.test(q.sp.n);
    const inside = (u, v) => u > q.sp.uv.u0 && u < q.sp.uv.u1 && v > q.sp.uv.v0 && v < q.sp.uv.v1;
    S.seated(Fj, full ? 0.86 : 0.5, { pose: 'watch', within: inside });
    const p = S.near(full ? 2.4 : 2.0, full ? 1.4 : 1.1, -0.35, { point: true, wear: full ? 'team' : 'mix' });
    if (full) { p.y += 0.3; S.near(-2.2, 1.5, 0.3, { wear: 'team' }).y += 0.3; } else S.near(2.8, 1.0, -0.3, {});
  }
}

/** Windows along the outside walls of the rooms HackAthlone opens, which are blank on the map. */
function windows(S, ctx) {
  const win = new Build({ owner: `${S.id}-windows` }), b = S.art;
  for (const Fj of ctx.F) for (const [ext, x1, z1, x2, z2] of Fj.floor.walls) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    if (len < 2) continue;
    const dx = (x2 - x1) / len, dz = (z2 - z1) / len, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    for (const s of [1, -1]) {
      const nx = -dz * s, nz = dx * s;
      const room = ctx.sideAt(Fj, mx + nx * 0.5, mz + nz * 0.5), beyond = ctx.sideAt(Fj, mx - nx * 0.5, mz - nz * 0.5);
      if (!room.sp?.open || room.sp.k !== 'room' || room.sp.tall || room.sp.fit === 'theatre' || !(beyond.out || beyond.vd)) continue;
      const t = ext ? 0.15 : 0.07, n = Math.max(1, Math.floor((len - 0.6) / 2.5));
      for (let i = 0; i < n; i++) {
        const q = ((i + 0.5) * len) / n;
        const px = x1 + dx * q, pz = z1 + dz * q;
        if (Fj.doors.some((d) => Math.hypot(d.mx - px, d.mz - pz) < d.w / 2 + 1.2)) continue;
        if (Fj.screens.some((k) => { const [kx, kz] = ctx.toXZ(k.u, k.v); return k.sp === room.sp && Math.abs((px - kx) * dz - (pz - kz) * dx) < 2 && Math.abs((px - kx) * dx + (pz - kz) * dz) < k.w / 2 + 1.1; })) continue;
        const yaw = Math.atan2(nx, nz), w = 1.75, y0 = 0.95, y1 = 2.75;
        b.move(px + nx * t, Fj.y, pz + nz * t, yaw);
        b.box(0, y0 - 0.05, 0.02, w + 0.12, y1 - y0 + 0.1, 0.04, '#e9edf2');
        b.box(0, y0, 0.05, 0.05, y1 - y0, 0.03, '#39424f'); b.box(0, y0 - 0.07, 0.08, w + 0.2, 0.04, 0.2, '#f4f5f6');
        win.move(px + nx * t, Fj.y, pz + nz * t, yaw);
        const ym = y0 + 0.42;
        win.quad([-w / 2, y0, 0.045], [w / 2, y0, 0.045], [w / 2, ym, 0.045], [-w / 2, ym, 0.045], '#b9cfa4', 1.05);
        win.quad([-w / 2, ym, 0.045], [w / 2, ym, 0.045], [w / 2, y1, 0.045], [-w / 2, y1, 0.045], '#d3e8f8', 1.05);
      }
    }
  }
  for (const m of win.meshes(`hackathlone-${S.id}-windows`)) { m.material = windowGlass; ctx.group.add(m); }
}

// ------------------------------------------------------------------ building by building
function engineering(S, ctx) {
  const { F } = ctx, b = S.art;
  const hall = F[0].solid.reduce((m, sp) => (sp.k === 'hall' && sp.a > (m?.a || 0) ? sp : m), null);
  const doors = F[0].doors.filter((d) => d.a.sp === hall || d.b.sp === hall).map((d) => ({ uv: ctx.toUV(d.mx, d.mz), d }));
  // teams in Atrium U and Atrium Y
  for (const [u0, u1] of [[12.5, 19.4], [89.2, 96.2]]) {
    for (const [u, v] of S.tools.grid(hall, F[0], doors, { pu: 3.1, pv: 2.75, hu: 0.8, hv: 0.92, m: 0.35, door: 1.5, u0, u1, v0: 1.4, v1: 20.2 })) S.team(F[0], u, v, 0.85);
    P.beanbag(S.put(F[0], u0 + 1.1, 1.0, 0, 1), 0, 0, '#ff883e'); P.beanbag(S.put(F[0], u1 - 1.2, 1.1, 0, 1), 0, 0, '#2f6bd1');
    for (const [u, t] of [[(u0 + u1) / 2 - 0.4, 1], [(u0 + u1) / 2 + 0.5, -1]]) S.person(F[0], u, 20.4, t, 0.2, {});
  }
  P.board(S.put(F[0], 18.7, 8, -1, 0), 'board-2'); S.block(1.8, 0.5);
  P.board(S.put(F[0], 95.6, 7.6, -1, 0), 'board-1'); S.block(1.8, 0.5);

  // the challenges along the corridor, and the boards by the control desk
  const spots = [40.2, 42, 43.8, 45.6, 47.4, 49.2, 59.3, 61, 62.7, 64.4, 66.1, 67.8].map((u) => [u, 23.0]).concat([[61, 21.4], [62.2, 21.4], [28.6, 21.4], [30.4, 21.4], [40, 21.4], [42, 21.4], [66.5, 21.4], [68.4, 21.4]]);
  let n = 0;
  for (const [u, v] of spots) if (n < 14 && S.hang(ctx, F[0], u, v, `challenge-${n + 1}`, 0.98, 1.6)) n++;
  for (const [u, v, name, w, y] of [
    [50.4, 1.1, 'welcome', 0.72, 1.6],
    [51.6, 7.2, 'schedule', 0.84, 1.65], [51.6, 8.6, 'help', 0.84, 1.65], [57.1, 6.6, 'prizes', 0.7, 1.65], [57.1, 10.2, 'challenges', 0.84, 1.65],
    [43.6, 21.5, 'map', 1.3, 1.65], [86.4, 21.4, 'schedule', 0.8, 1.6], [13.1, 18.4, 'schedule', 0.8, 1.6], [95.6, 17, 'help', 0.8, 1.6], [13.1, 8, 'challenges', 0.9, 1.65], [89.8, 5, 'mentors', 0.9, 1.65],
  ]) S.hang(ctx, F[0], u, v, name, w, y);
  controlDesk(S, F);
  // the 2026 weekend in photos, up the side of the open atrium
  for (let i = 0; i < 12; i++) S.hang(ctx, F[0], 57.1, 12.2 + (i % 6) * 1.42, `photo-${i + 1}`, 1.3, i < 6 ? 2.15 : 1.22);

  // banners in the atria: along the gallery rails, and dropped from the floor above
  for (const Fj of F.slice(1)) for (const vd of Fj.voids) {
    if (vd.type !== 'atrium') continue;
    const { u0, u1, v0, v1 } = vd.uv;
    if (v1 - v0 < 8 || u1 - u0 > 8) continue;
    // (the middle atrium's stairs come up at its far end)
    if (Fj.j === 1) for (const [v, d] of u0 > 50 && u1 < 60 ? [[v0 + 0.12, 1]] : [[v1 - 0.12, -1], [v0 + 0.12, 1]]) { S.put(F[1], (u0 + u1) / 2, v, 0, d, 1.1); P.hung(b, 'wide', Math.min(4.2, u1 - u0 - 0.2), { rod: false }); }
    else for (const [u, d, name] of [[u0 + 0.14, 1, 'facade-blue'], [u1 - 0.14, -1, 'facade-white']]) { S.put(Fj, u, v0 + (v1 - v0) * 0.3, d, 0, 0.9); P.hung(b, name, 1.5); }
  }
  // people about the place
  for (const [j, u, v, du, dv, o] of [
    [0, 46, 22, 1, 0, { pack: true }], [0, 47.1, 22.4, -1, -0.2, {}], [0, 64.9, 22.4, 0.1, 1, {}], [0, 65.8, 22.3, -0.2, 1, {}],
    [0, 33.5, 22, 1, 0, { pack: true }], [0, 80, 22.3, -1, 0, {}], [0, 80.6, 21.6, -1, 0.1, {}], [1, 52, 22.4, -1, 0, {}], [1, 60, 22.1, 1, 0, {}], [1, 73.5, 30.2, -1, 0.2, { wear: 'team' }], [1, 73.2, 33, 0, 1, {}], [1, 54, 8.5, 0.2, 1, {}],
  ]) if (ctx.find(F[j].solid, ...ctx.toXZ(u, v))) S.person(F[j], u, v, du, dv, o);
}

/** The Control Desk: at the front of the open atrium, the glass behind it and the lobby doors on its right. */
function controlDesk(S, F) {
  const Fj = F[0], b = S.art;
  P.backdrop(S.put(Fj, 55.1, 0.95, -0.1, 1), 3.6); S.block(3.6, 0.5);
  P.flag(S.put(Fj, 57.2, 0.75, -0.2, 1), 'flag-blue', 3);
  P.rollup(S.put(Fj, 52.5, 0.8, 0.1, 1), 'roll-hosts'); S.block(0.9, 0.3);
  P.rollup(S.put(Fj, 51.5, 1.5, 0.75, 0.66), 'roll-control'); S.block(0.9, 0.3);
  S.put(Fj, 55.4, 3.1, 0.08, 1);
  P.ovalTable(b, 2.5, 1.15); S.block(2.5, 1.15);
  P.laptop(b, -0.35, 0.74, -0.2, 1, -1); P.laptop(b, 0.6, 0.74, -0.16, 2, -1); P.clutter(b, 2.1, 0.6, 0.74, 41, 12);
  // the team on the backdrop's side, and people who have come to ask
  for (const [x, z, t, who] of [[-0.35, -0.85, 0, 'team'], [0.65, -0.85, 0, 'team'], [1.5, 0.05, 3, 'team'], [0.2, 0.9, 2, 'mix']]) { P.chair(b, x, z, t, C.wood); S.near(x, z + (t === 0 ? 0.05 : 0), (t * Math.PI) / 2, { pose: 'sit', wear: who }); }
  P.chair(b, -0.8, 0.95, 2, C.wood);
  S.near(-1.75, 0.75, 2.2, { pack: true }); S.near(1.5, 1.3, Math.PI + 0.5, {}); S.near(-1.9, -0.4, Math.PI / 2, { wear: 'team' });
  // the venue map, and the mentors on the back of it
  P.displayBoards(S.put(Fj, 53.5, 5.0, 0.15, 1), 'map', 'mentors'); S.block(1.5, 0.3);
  S.near(-1.15, 0.95, 2.2, {}); S.near(1.15, 1.35, Math.PI + 0.75, { pack: true });
  // the coffee, by the stairs
  P.coffee(S.put(Fj, 51.75, 16.2, 1, 0)); S.block(2.2, 0.8);
  S.near(0.2, 0.95, Math.PI, {}); S.near(-0.7, 1.05, Math.PI + 0.3, {});
  // the name on the gallery over the café
  if (F[1]) { S.put(F[1], 52.62, 8.2, 1, 0, 1.1); P.hung(b, 'wide', 4.4, { rod: false }); }
}

function main(S, ctx, building, year) {
  const { F } = ctx, Fj = F[0];
  // meals in the canteen
  const eating = Fj.solid.filter((sp) => sp.n === 'Student Canteen' || sp.n === 'Café Barista');
  S.seated(Fj, 0.5, { pose: 'sit', wear: 'mix', within: (u, v) => eating.some((sp) => ctx.contains(sp, ...ctx.toXZ(u, v))) });
  if (year === 2026) registration(S, Fj);
  for (const [u, v, name, w] of [[-5.6, -2.2, 'welcome', 0.8], [-8.9, -0.4, 'schedule', 0.8], [-5.6, -12.4, 'challenges', 0.8], [-4.6, -15.2, 'help', 0.7], [23.2, -22, 'schedule', 0.8], [47.5, -22.6, 'welcome', 0.8], [58.6, -28.6, 'schedule', 0.8], [-26.6, -22, 'schedule', 0.8]]) S.hang(ctx, Fj, u, v, name, w);
}

/**
 * Registration Check-in, as it stood on the Friday: in the hall inside the front doors, four folding
 * tables in an arc round the timber office beside the Douglas Hyde Theatre, the team on its side of them.
 */
function registration(S, Fj) {
  const b = S.art;
  // the office is built out over three walls of the theatre's lobby
  for (const [u1, v1, u2, v2, o] of [[-11.19, -4.25, -11.18, -5.26, {}], [-11.18, -5.26, -14.72, -7.49, { sign: true, bays: 5 }], [-14.72, -7.49, -16.15, -7.52, { door: true, bays: 2 }]]) {
    const w = Math.hypot(u2 - u1, v2 - v1), nu = -(v2 - v1) / w, nv = (u2 - u1) / w; // facing the hall
    P.kiosk(S.put(Fj, (u1 + u2) / 2 + nu * 0.07, (v1 + v2) / 2 + nv * 0.07, nu, nv), w + 0.1, o);
  }
  P.lockers(S.put(Fj, -20.9, -9.32 - 0.32, 0, -1), 8.4); S.block(8.4, 0.5);
  // the tables
  for (const [u, v, du, dv, team, came] of [
    [-13.3, -9.75, -0.1, -1, 1, [[-0.3, 0.8], [0.45, 0.9]]],
    [-11.45, -9.6, 0.12, -1, 1, [[-0.2, 0.85]]],
    [-9.85, -8.95, 0.5, -0.86, 2, [[-0.4, 0.8], [0.3, 0.95]]],
    [-8.75, -7.55, 0.86, -0.5, 1, [[0.1, 0.85]]],
  ]) {
    S.put(Fj, u, v, du, dv);
    P.desk(b, 1.5); S.block(1.5, 0.7);
    P.laptop(b, 0.3, 0.75, -0.14, S.n++, -1);
    P.lanyards(b, 1.4, 0.6, 0.75, 26, () => S.rand());
    P.chair(b, 0.3, -0.72, 0, '#9aa1a8');
    S.near(0.3, -0.66, 0, { pose: 'sit', wear: 'team' });
    if (team > 1) S.near(-0.5, -0.62, 0.2, { wear: 'team' });
    for (const [x, z] of came) S.near(x, z, Math.PI + (S.rand() - 0.5) * 0.3, { pack: S.rand() < 0.6 });
  }
  // the boxes the lanyards came in
  S.put(Fj, -12.2, -7.4, 0.53, -0.85);
  for (const [x, z, w, h, d] of [[-0.9, 0, 0.6, 0.42, 0.4], [-0.25, 0.1, 0.45, 0.32, 0.4], [-0.85, 0, 0.5, 0.75, 0.36]]) b.box(x, 0, z, w, h, d, '#b98a55', { top: '#caa06c' });
  // people coming in from the doors, and those who have their badge
  for (let i = 0; i < 4; i++) S.person(Fj, -7.5 + Math.sin(i * 2) * 0.35, -5.4 + i * 1.55, -0.1, -1, { pack: S.rand() < 0.7 });
  for (const [u, v, du, dv, o] of [
    [-14.9, -11.9, 0.3, 1, { pack: true }], [-12.1, -11.9, 0.1, 1, {}], [-13, -12.6, -0.2, 1, { pack: true }], [-13.9, -11.7, 0.2, 1, {}], [-8.3, -10.6, -0.8, 0.6, { pack: true }], [-7.6, -9.4, -1, 0.4, {}],
    [-17.6, -11.8, 1, 0.3, {}], [-16.6, -11.5, -1, -0.2, { pack: true }], [-17.2, -12.7, 0.3, 1, {}], [-15.2, -13.9, 1, 0.1, {}], [-14.2, -13.7, -1, 0, { wear: 'team' }], [-6, -9.4, -1, 0.3, { wear: 'team', point: true }],
  ]) S.person(Fj, u, v, du, dv, o);
  P.rollup(S.put(Fj, -15.05, -9.9, 0.55, -0.85), 'roll-registration'); S.block(0.9, 0.3);
  P.rollup(S.put(Fj, -5.55, -7.3, -1, -0.25), 'roll-hosts'); S.block(0.9, 0.3);
  P.direction(S.put(Fj, -8.6, 0.2, 0.3, -1), 'dir-engineering-right'); S.block(1, 0.3);
}

/** The Arena set for a bigger year: a stage, a hub of desks, and a table for every team. */
function arena(S, ctx, building) {
  const { F, roofAt } = ctx, Fj = F[0], b = S.art;
  const f = trackFrame(building);
  if (!f) return;
  const place = (a, c, da, dc, h = 0) => {
    const [x, z] = f.w(a, c), [x2, z2] = f.w(a + da, c + dc);
    S.Fj = Fj;
    return b.move(x, Fj.y + h, z, Math.atan2(x2 - x, z2 - z));
  };
  const HALF = 23, R = 16.4;
  const inOval = (a, c, m) => Math.hypot(Math.max(0, Math.abs(a) - HALF), c) < R - m;
  // a floor laid over the infield
  const ring = [];
  for (const side of [1, -1]) for (let i = 0; i <= 24; i++) { const t = (Math.PI * i) / 24; ring.push(f.w(side * (HALF + R * Math.sin(t)), side * R * Math.cos(t))); }
  ctx.plain.poly([ring], Fj.y + 0.035, '#d6dbe3');
  // the stage, on the north side
  place(0, -13.1, 0, 1);
  P.stage(b, 13, 4.2, 1, 'backdrop', 8.6); S.block(13.2, 4.8);
  for (const [x, z, t, o] of [[-3.4, 0.6, 0.2, { point: true, wear: 'team' }], [-2.3, 0.4, -0.1, { wear: 'team' }]]) S.near(x, z, t, o).y += 1;
  // the hub in the middle: six desks in a ring, facing out
  const hub = [['cloth-help', 0], ['cloth-mentors', 1], ['cloth-tech', 2], ['cloth-aid', 3], ['cloth-food', 4], ['cloth-volunteers', 5]];
  for (const [cloth, i] of hub) {
    const t = (i / 6) * Math.PI * 2 + Math.PI / 6, r = 3.1;
    place(Math.sin(t) * r, 3 + Math.cos(t) * r, Math.sin(t), Math.cos(t));
    P.desk(b, 2.0, cloth); P.laptop(b, 0.5, 0.75, -0.1, i, -1); P.clutter(b, 1.6, 0.4, 0.75, i * 7, 4); S.block(2, 0.75);
    P.chair(b, -0.3, -0.72, 0, '#d9b25e'); S.near(-0.3, -0.66, 0, { pose: 'sit', wear: 'team' });
    if (i % 2 === 0) S.near(0.2, 0.95, Math.PI, {});
  }
  // the teams
  let pods = 0;
  for (let i = -7; i <= 7; i++) for (let k = -3; k <= 3; k++) {
    const a = i * 5.0, c = k * 4.3 + 1.2;
    if (!inOval(a, c, 1.6) || Math.hypot(a, c - 3) < 6.6 || (Math.abs(a) < 9 && c < -6.2)) continue;
    pods++;
    place(a, c, 0, 1);
    b.shadow(0, 0, 3.2, 2.2);
    P.desk(b, 3.2, null, { d: 0.8 }); S.block(3.3, 1.7);
    for (const s of [-1, 1]) for (let q = 0; q < 3; q++) {
      const x = (q - 1) * 1.02, here = S.rand() < 0.72;
      P.chair(b, x, s * 0.7, s > 0 ? 2 : 0);
      if (here) S.near(x, s * 0.66, s > 0 ? Math.PI : 0, { pose: 'sit' });
      if (here || S.rand() < 0.4) P.laptop(b, x, 0.75, s * 0.2, S.n++, s);
    }
    P.clutter(b, 3.0, 0.3, 0.75, S.n++, 5);
    // the team's number on a pole
    b.post(1.75, 0, 0, 0.02, 0.02, 1.9, C.steel, { n: 5 }); 
    for (const s of [1, -1]) b.picture(`team-${((pods - 1) % 84) + 1}`, [1.75 - s * 0.24, 1.6, s * 0.012], [1.75 + s * 0.24, 1.6, s * 0.012], [1.75 + s * 0.24, 1.91, s * 0.012], [1.75 - s * 0.24, 1.91, s * 0.012]);
  }
  S.pods = pods;
  // banners under the roof down both sides, and people between the tables
  for (const [a, c, name] of [[-27, -14.2, 'facade-blue'], [-15, -14.8, 'facade-white'], [15, -14.8, 'facade-white'], [27, -14.2, 'facade-blue']]) {
    const [x, z] = f.w(a, c);
    if (!roofAt) break;
    place(a, c, 0, 1, Math.min(8.2, roofAt(x, z) - Fj.y - 1.6)); P.hung(b, name, 2.7, { both: true });
  }
  for (let i = 0; i < 26; i++) {
    const a = (S.rand() - 0.5) * 66, c = (S.rand() - 0.5) * 26;
    if (!inOval(a, c, 2) || Math.abs(((c - 1.2 + 43) % 4.3) - 2.15) > 0.55 || (Math.abs(a) < 8.5 && c < -7)) continue;
    const [x, z] = f.w(a, c);
    S.crowd.add(x, Fj.y, z, S.rand() * 6.28, { wear: i % 5 ? 'mix' : 'team', pack: i % 4 === 0 });
  }
  // the foyer, and the way through to the hall
  for (const [u, v, name, w] of [[66, 30.5, 'welcome', 0.9], [66, 26.5, 'schedule', 0.9], [72.5, 22.6, 'map', 1.5], [86.5, 22.6, 'challenges', 1.0]]) S.hang(ctx, Fj, u, v, name, w, 1.65);
}
