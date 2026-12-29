// The campus in use, indoors: furnishes the rooms listed in rooms.js, puts a slide on the
// screens of the lecture halls with someone presenting, and fills the place with people.
// Handed to createInside() in src/inside.js as `extra`. Adapted from Manav Shah's
// HackAthlone set-up (the HackAthlone branch, src/hackathlone/inside.js), without the event.

import { Build } from './shapes.js';
import { Crowd } from './people.js';
import { piece } from './art.js';
import { roomsOf } from './rooms.js';
import { dressEngineering } from './engineering.js';
import * as THREE from 'three';
import * as P from './props.js';

const { C } = P;

const BAGS = ['#3a66b8', '#c2543f', '#3d8f5f', '#d9a632', '#5a4b86', '#2b3342'];
/** The glass of the windows added to rooms; tinted at night. */
export const windowGlass = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

/** What the campus in use adds inside a building. Every building has people; some have more rooms open. */
export function insideOf(id) {
  const cfg = roomsOf(id) || {};
  let set = null;
  return {
    cfg,
    fittings(env, own) { set = new Set3D(id, env, own.tools); return kinds(set, own); },
    dress(ctx) {
      screens(set, ctx);
      ({ engineering, main, arena }[id] || (() => {}))(set, ctx);
      if (id !== 'arena') windows(set, ctx);
      ctx.group.add(...set.art.meshes(`life-${id}`), ...set.crowd.meshes());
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
  /** Move to (x, z) of the map on a floor, facing (dx, dz). */
  stand(Fj, x, z, dx, dz, h = 0) {
    this.Fj = Fj;
    return this.art.move(x, Fj.y + h, z, Math.atan2(dx, dz));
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
    for (const [u, v, du, dv, h = 0] of Fj.seats.slice(from)) if (within(u, v) && this.rand() < share) this.person(Fj, u, v, du, dv, { pose, wear }).y += h;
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
  // ---- rooms that are not square to their building
  /** The walls of a room, longest first: from the corner (x, z) along (dx, dz), with (nx, nz) the way into the room. */
  walls(sp) {
    const way = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const ring = sp.rings[0].filter((p, i, r) => Math.hypot(p[0] - r[(i + 1) % r.length][0], p[1] - r[(i + 1) % r.length][1]) > 0.05), n = ring.length;
    const corners = ring.filter((p, i) => { const a = way(ring[(i + n - 1) % n], p), b = way(p, ring[(i + 1) % n]); return a[0] * b[0] + a[1] * b[1] < 0.97; });
    return corners.map((a, i) => {
      const b = corners[(i + 1) % corners.length], [dx, dz] = way(a, b), len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const s = this.env.contains(sp, a[0] + (dx * len) / 2 - dz * 0.2, a[1] + (dz * len) / 2 + dx * 0.2) ? 1 : -1;
      return { x: a[0], z: a[1], dx, dz, nx: -dz * s, nz: dx * s, len };
    }).sort((p, q) => q.len - p.len);
  }
  /** How far along a wall the doors of a floor are: [where, how wide]. */
  doorsOn(Fj, e) {
    return Fj.doors.filter((d) => Math.abs((d.mx - e.x) * e.nx + (d.mz - e.z) * e.nz) < 0.6).map((d) => [(d.mx - e.x) * e.dx + (d.mz - e.z) * e.dz, d.w]);
  }
  /** Spots along a wall of walls(), `w` apart, clear of its doors: [x, z, nx, nz]. depth: how far the middle of the piece is from the wall. */
  lined(Fj, e, w, depth, { gap = 0.7, end = 0.3 } = {}) {
    const n = Math.floor((e.len - 2 * end) / w), doors = this.doorsOn(Fj, e), out = [];
    for (let i = 0; i < n; i++) {
      const t = (e.len - n * w) / 2 + (i + 0.5) * w;
      if (doors.some(([q, dw]) => Math.abs(q - t) < (w + dw) / 2 + gap)) continue;
      out.push([e.x + e.dx * t + e.nx * depth, e.z + e.dz * t + e.nz * depth, e.nx, e.nz]);
    }
    return out;
  }
  /** Spots in rows along a wall of walls(), the first row `from` into the room: [x, z], where a piece of half size (ha, hb) has m clear all round it. */
  rows(sp, Fj, e, { pa, pb, ha, hb, m = 0.35, from = 1, door = 1.6 }) {
    const deep = Math.max(...sp.rings[0].map(([x, z]) => (x - e.x) * e.nx + (z - e.z) * e.nz)), na = Math.floor(e.len / pa), out = [];
    for (let k = 0; from + k * pb < deep; k++) for (let i = 0; i < na; i++) {
      const a = (e.len - na * pa) / 2 + (i + 0.5) * pa, c = from + k * pb;
      const at = (p, q) => [e.x + e.dx * (a + p) + e.nx * (c + q), e.z + e.dz * (a + p) + e.nz * (c + q)];
      if (![[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]].every(([p, q]) => this.tools.own(sp, Fj, ...this.env.toUV(...at(p * (ha + m), q * (hb + m)))))) continue;
      const [x, z] = at(0, 0);
      if (Fj.doors.some((d) => Math.hypot(d.mx - x, d.mz - z) < door + d.w / 2 + Math.min(ha, hb))) continue;
      out.push([x, z]);
    }
    return out;
  }
}

// ------------------------------------------------------------------ kinds of room
function kinds(S, own) {
  const { art: b, tools } = S;

  /** A desk of computers: two places, their backs to the back of the room. */
  const computers = (Fj, u, v, du, dv, { share = 0.5, w = 1.5, size = 0.54 } = {}) => {
    S.put(Fj, u, v, du, dv);
    P.desk(b, w, { d: 0.7, h: 0.74 });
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

  fit.computers = (sp, Fj, doors) => {
    rows(sp, Fj, doors, (u, v, du, dv) => computers(Fj, u, v, du, dv));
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
  /** A classroom: tables for four facing a whiteboard, some of the seats taken. */
  fit.classroom = (sp, Fj, doors) => {
    for (const [u, v] of tools.grid(sp, Fj, doors, { pu: 2.9, pv: 2.8, hu: 0.8, hv: 0.92, m: 0.4, door: 1.5 })) {
      const from = Fj.seats.length;
      tools.table(Fj, u, v);
      for (const [su, sv, du, dv] of Fj.seats.slice(from)) {
        if (S.rand() < 0.45) S.person(Fj, su, sv, du, dv, { pose: 'sit' });
        if (S.rand() < 0.3) P.laptop(S.put(Fj, su, v + (sv > v ? 0.17 : -0.17), 0, sv > v ? 1 : -1), 0, 0.75, 0, S.n++);
      }
      P.clutter(S.put(Fj, u, v, 0, 1), 1.5, 0.2, 0.75, S.n++, 2);
      if (S.rand() < 0.4) S.put(Fj, u + 0.95, v + 0.5, 0, 1).box(0, 0, 0, 0.28, 0.34, 0.18, BAGS[S.n % 6]);
      Fj.seats.length = from; // taken care of
    }
    for (const [u, v, du, dv] of S.along(sp, doors, Math.abs(doors[0]?.uv[0] - sp.uv.u0) < 1 ? 'u1' : 'u0', 2.6, 0.06).slice(0, 1)) P.whiteboard(S.put(Fj, u, v, du, dv));
  };
  return fit;
}

// ------------------------------------------------------------------ what hangs and stands outside the rooms
/** A slide on the screens of the halls and the theatre, someone presenting, and an audience. */
function screens(S, ctx) {
  for (const Fj of ctx.F) for (const q of Fj.screens) {
    const full = /Theatre/.test(q.sp.n), name = 'slide';
    const w = Math.min(q.w, (q.y1 - q.y0) / piece(name).ratio), h = w * piece(name).ratio, ym = (q.y0 + q.y1) / 2;
    S.put(Fj, q.u, q.v, q.dir, 0);
    S.art.quad([-q.w / 2, q.y0, 0.008], [q.w / 2, q.y0, 0.008], [q.w / 2, q.y1, 0.008], [-q.w / 2, q.y1, 0.008], '#0b4f6c');
    S.art.poster(name, 0, ym - h / 2, 0.014, w, h);
    const inside = (u, v) => u > q.sp.uv.u0 && u < q.sp.uv.u1 && v > q.sp.uv.v0 && v < q.sp.uv.v1;
    S.seated(Fj, full ? 0.6 : 0.35, { pose: 'watch', within: inside });
    const p = S.near(full ? 2.4 : 2.0, full ? 1.4 : 1.1, -0.35, { point: true, wear: 'staff' });
    if (full) p.y += q.stage;
  }
}

/** Windows along the outside walls of the rooms opened here, which are blank on the map. */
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
  for (const m of win.meshes(`life-${S.id}-windows`)) { m.material = windowGlass; ctx.group.add(m); }
}

// ------------------------------------------------------------------ building by building
/** People about the corridors and the atria. */
function engineering(S, ctx) {
  const { F } = ctx;
  const about = [
    [0, 46, 22, 1, 0, { pack: true }], [0, 47.1, 22.4, -1, -0.2, {}], [0, 33.5, 22, 1, 0, { pack: true }], [0, 80, 22.3, -1, 0, {}], [1, 60, 22.1, 1, 0, {}], [1, 73.5, 30.2, -1, 0.2, {}],
    [0, 64.9, 22.4, 0.1, 1, {}], [0, 65.8, 22.3, -0.2, 1, {}], [0, 80.6, 21.6, -1, 0.1, {}], [1, 52, 22.4, -1, 0, {}], [1, 73.2, 33, 0, 1, {}], [1, 54, 8.5, 0.2, 1, {}],
    [0, 53.4, 9.4, -0.1, -1, { pack: true }], [0, 54.3, 9.2, 0.1, -1, {}],
  ];
  dressEngineering(S, ctx);
  for (const [j, u, v, du, dv, o] of about) if (ctx.find(F[j].solid, ...ctx.toXZ(u, v))) S.person(F[j], u, v, du, dv, o);
}

/** People at the canteen tables and in the café, and about the hall outside the Douglas Hyde Theatre. */
function main(S, ctx) {
  const { F } = ctx, Fj = F[0];
  const eating = Fj.solid.filter((sp) => sp.n === 'Student Canteen' || sp.n === 'Café Barista');
  S.seated(Fj, 0.5, { pose: 'sit', within: (u, v) => eating.some((sp) => ctx.contains(sp, ...ctx.toXZ(u, v))) });
  // the hall inside the front doors, round the timber kiosk: a few talking, some passing through
  for (const [u, v, du, dv, o] of [
    [-14.9, -11.9, 0.3, 1, { pack: true }], [-14.2, -12.5, -0.6, 0.8, {}], [-12.1, -11.9, 0.1, 1, {}], [-8.3, -10.6, -0.8, 0.6, { pack: true }],
    [-17.6, -11.8, 1, 0.3, {}], [-16.6, -11.5, -1, -0.2, { pack: true }], [-15.2, -13.9, 1, 0.1, {}],
  ]) if (ctx.find(Fj.solid, ...ctx.toXZ(u, v))) S.person(Fj, u, v, du, dv, o);
  for (let i = 0; i < 4; i++) S.person(Fj, -7.5 + Math.sin(i * 2) * 0.35, -5.4 + i * 1.55, -0.1, i % 2 ? 1 : -1, { pack: S.rand() < 0.6 });
}

/** A few people watching from the stands. */
function arena(S, ctx) {
  for (const Fj of ctx.F) S.seated(Fj, 0.06, { pose: 'watch' });
}
