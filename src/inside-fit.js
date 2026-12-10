// What stands in the rooms of the Main Building and the Arena once you walk inside:
// canteen tables, the library's shelves, a lecture theatre, reception desks, a gym,
// the warm up lanes and the Arena's athletics hall. The Engineering Building's own
// fittings stay in inside.js.
//
// Everything is placed from the room's real outline, so a piece only goes where
// the floor under it (and a walking margin round it) belongs to that room.

import { TRACK, trackFrame } from './decor.js';

const BOOKS = ['#8c3b32', '#2f4f7f', '#3e6b4f', '#c49a3a', '#6b4a7a', '#d9d2c0', '#a7552c', '#27506b', '#b9b3a3'];
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

const HALL_FLOOR = '#a9b7c5';
const GYM_DARK = '#2b3038';

/**
 * The athletics hall's own geometry: where the track lies, how its bends are
 * banked and where the terraces stand. Made before the model, because the
 * walker's height over the floor comes from it.
 */
export function createTrack({ building, hall, toUV, toXZ, contains, bare = false }) {
  const f = trackFrame(building);
  if (!f || !hall) return null;
  const { STRAIGHT, INNER, LANES, LANE, SPRINT_LANE } = TRACK;
  const HS = STRAIGHT / 2, OUTER = INNER + LANES * LANE, BANK = 1.0;
  const inHall = (u, v) => contains(hall, ...toXZ(u, v));
  const [uc, vc] = toUV(...f.w(0, 0));

  // how far round a bend (0 on the straights, 1 through the middle), then how high the track stands there
  const profile = (sin) => { const s = Math.min(1, Math.max(0, sin) * 1.5); return s * s * (3 - 2 * s); };
  const bankOf = (r, sin) => profile(sin) * BANK * ((Math.min(OUTER, Math.max(INNER, r)) - INNER) / (OUTER - INNER));
  const bank = (a, b) => {
    const e = Math.abs(a) - HS;
    if (e <= 0) return 0;
    const r = Math.hypot(e, b);
    return r < INNER || r > OUTER ? 0 : bankOf(r, e / r);
  };

  // terraces along the south wall, under the warm up gallery
  const ROWS = 4, GO = 0.85, RISE = 0.4;
  let wall = vc;
  while (wall < vc + 60 && inHall(uc, wall + 0.1)) wall += 0.1;
  const TV1 = wall - 0.05, TV0 = TV1 - ROWS * GO;
  let TU0 = uc, TU1 = uc;
  while (TU0 > uc - 25 && inHall(TU0 - 0.5, TV1 - 0.3)) TU0 -= 0.5;
  while (TU1 < uc + 25 && inHall(TU1 + 0.5, TV1 - 0.3)) TU1 += 0.5;
  const terraced = TV0 > vc + OUTER + 0.9 && TU1 - TU0 > 12;
  const terrace = (u, v) => (!terraced || u < TU0 || u > TU1 || v < TV0 ? 0 : Math.min(ROWS, Math.floor((v - TV0) / GO) + 1) * RISE);

  /** Extra height of the floor at a point on the map. */
  const relief = (x, z) => {
    const [u, v] = toUV(x, z);
    const t = terrace(u, v);
    if (t) return t;
    const [a, b] = f.l(x, z);
    return bank(a, b);
  };

  function draw(env, sp, Fj) {
    const { PAL, plain, boxUV, solidSeg, P, roofAt, F } = env;
    const y = Fj.y;
    const W = (a, b, h = 0) => { const [x, z] = f.w(a, b); return [x, y + h, z]; };
    const flat = (a0, a1, b0, b1, h, hex) => plain.quad(W(a0, b0, h), W(a1, b0, h), W(a1, b1, h), W(a0, b1, h), hex);
    const boxT = (a0, a1, b0, b1, y0, y1, hex, opts) => { const p = f.w(a0, (b0 + b1) / 2), q = f.w(a1, (b0 + b1) / 2); plain.bar(p[0], p[1], q[0], q[1], Math.abs(b1 - b0), y + y0, y + y1, hex, opts); };
    const rectT = (a0, a1, b0, b1) => {
      const c = [f.w(a0, b0), f.w(a1, b0), f.w(a1, b1), f.w(a0, b1)];
      for (let i = 0; i < 4; i++) solidSeg(Fj, c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], 0.02);
    };
    const oval = (r, n = 28) => {
      const ring = [];
      for (const side of [1, -1]) for (let i = 0; i <= n; i++) { const t = (Math.PI * i) / n; ring.push(f.w(side * (HS + r * Math.sin(t)), side * r * Math.cos(t))); }
      return ring;
    };

    // the floor of the hall, then the infield
    plain.poly(sp.rings, y, HALL_FLOOR);
    plain.poly([oval(INNER)], y + 0.008, PAL.infield);

    // ---- the 200 m track: two straights and two banked bends, six lanes
    for (const side of [1, -1]) {
      flat(-HS, HS, side * INNER, side * OUTER, 0.012, PAL.lane);
      for (let k = 0; k <= LANES; k++) { const b = side * (INNER + k * LANE); flat(-HS, HS, b - 0.03, b + 0.03, 0.02, '#ffffff'); }
      const N = 44;
      for (let i = 0; i < N; i++) {
        const t0 = (Math.PI * i) / N, t1 = (Math.PI * (i + 1)) / N;
        const pt = (r, t, up) => W(side * (HS + r * Math.sin(t)), r * Math.cos(t), bankOf(r, Math.sin(t)) + up);
        plain.quad(pt(INNER, t0, 0.012), pt(OUTER, t0, 0.012), pt(OUTER, t1, 0.012), pt(INNER, t1, 0.012), PAL.lane);
        for (let k = 0; k <= LANES; k++) { const r = INNER + k * LANE; plain.quad(pt(r - 0.03, t0, 0.02), pt(r + 0.03, t0, 0.02), pt(r + 0.03, t1, 0.02), pt(r - 0.03, t1, 0.02), '#ffffff'); }
        // the outside of the banking
        if (bankOf(OUTER, Math.sin((t0 + t1) / 2)) > 0.02) {
          const a = pt(OUTER + 0.03, t0, 0.02), b = pt(OUTER + 0.03, t1, 0.02);
          plain.quad([a[0], y, a[2]], [b[0], y, b[2]], b, a, PAL.concrete);
        }
      }
    }
    // the finish line across the home straight
    flat(HS - 0.04, HS + 0.04, INNER, OUTER, 0.022, '#ffffff');

    // ---- the 60 m sprint straight down the infield: eight lanes in two blues
    const SH = (8 * SPRINT_LANE) / 2, SL = (STRAIGHT + INNER * 1.2) / 2;
    for (let k = 0; k < 8; k++) flat(-SL, SL, -SH + k * SPRINT_LANE, -SH + (k + 1) * SPRINT_LANE, 0.014, k % 2 ? PAL.laneDark : PAL.lane);
    for (let k = 0; k <= 8; k++) { const b = -SH + k * SPRINT_LANE; flat(-SL, SL, b - 0.025, b + 0.025, 0.021, '#ffffff'); }
    for (const a of [-30, 30]) flat(a - 0.04, a + 0.04, -SH, SH, 0.022, '#ffffff');

    // ---- field events in the infield
    // long jump: a runway and a sand pit on each side of the sprint lanes
    for (const s of bare ? [] : [1, -1]) {
      flat(s * -26, s * 12, s * 8.4, s * 9.62, 0.014, PAL.lane);
      for (const b of [8.4, 9.62]) flat(s * -26, s * 12, s * b - 0.025, s * b + 0.025, 0.021, '#ffffff');
      flat(s * 10.9, s * 11.1, s * 8.4, s * 9.62, 0.022, '#ffffff'); // the take off board
      flat(s * 12, s * 21, s * 7.6, s * 10.4, 0.016, PAL.sand);
      for (const b of [7.6, 10.4]) boxT(s * 12, s * 21, s * b - 0.06, s * b + 0.06, 0, 0.05, '#f4f5f4');
      for (const a of [12, 21]) boxT(s * a - 0.06, s * a + 0.06, s * 7.6, s * 10.4, 0, 0.05, '#f4f5f4');
    }
    if (!bare) {
    // high jump: the mat, two uprights and the bar
    boxT(25, 30, -13.6, -10.4, 0, 0.7, PAL.mat, { topHex: '#2a4f93' });
    rectT(25, 30, -13.6, -10.4);
    for (const a of [25.3, 29.7]) boxT(a - 0.04, a + 0.04, -10.24, -10.16, 0, 2.3, '#e9ecee');
    boxT(25.3, 29.7, -10.22, -10.18, 1.78, 1.81, '#f2c94c');
    // pole vault: a runway, the mat and its tall uprights
    flat(-20, 15.4, 12.7, 13.92, 0.014, PAL.lane);
    for (const b of [12.7, 13.92]) flat(-20, 15.4, b - 0.025, b + 0.025, 0.021, '#ffffff');
    boxT(15.6, 21.6, 10.9, 15.7, 0, 0.8, PAL.mat, { topHex: '#2a4f93' });
    rectT(15.6, 21.6, 10.9, 15.7);
    for (const b of [11.3, 15.3]) boxT(15.9, 16.0, b - 0.05, b + 0.05, 0, 5.2, '#e9ecee');
    boxT(15.93, 15.97, 11.3, 15.3, 4.4, 4.43, '#f2c94c');
    }
    // shot put: the circle and its stop board
    const ring = [];
    for (let i = 0; i < 20 && !bare; i++) { const t = (Math.PI * 2 * i) / 20; ring.push(f.w(-29 + Math.cos(t) * 1.07, -9.5 + Math.sin(t) * 1.07)); }
    plain.poly([ring], y + 0.016, '#c9c7c0');
    if (!bare) boxT(-28.1, -27.9, -10.1, -8.9, 0, 0.1, '#f4f5f4');

    // ---- terraces with blue seats, and aisles between the blocks
    if (terraced) {
      for (let r = 0; r < ROWS; r++) boxUV(plain, TU0, TU1, TV0 + r * GO, TV0 + (r + 1) * GO, y, y + (r + 1) * RISE, PAL.concrete, { topHex: '#d6d4cd' });
      const AISLE = 1.3, n = Math.max(1, Math.round((TU1 - TU0) / 9.5)), span = (TU1 - TU0 - (n + 1) * AISLE) / n;
      const count = Math.floor(span / 0.5), pad = (span - count * 0.5) / 2;
      for (let r = 0; r < ROWS; r++) {
        const h = y + (r + 1) * RISE, v = TV0 + r * GO + 0.52;
        for (let k = 0; k < n; k++) {
          const u0 = TU0 + AISLE + k * (span + AISLE) + pad;
          for (let i = 0; i < count; i++) {
            const u = u0 + (i + 0.5) * 0.5;
            boxUV(plain, u - 0.21, u + 0.21, v - 0.2, v + 0.2, h + 0.38, h + 0.44, PAL.chair, { bottom: true });
            boxUV(plain, u - 0.21, u + 0.21, v + 0.2, v + 0.25, h + 0.44, h + 0.84, PAL.chair);
          }
          boxUV(plain, u0, u0 + count * 0.5, v - 0.03, v + 0.03, h, h + 0.38, PAL.frame, { top: false });
          const a = toXZ(u0, v + 0.04), b = toXZ(u0 + count * 0.5, v + 0.04);
          solidSeg(Fj, a[0], a[1], b[0], b[1], 0.26);
        }
      }
    }

    // ---- the roof: a white deck on white steel trusses, rooflights along the ridge, lamps
    if (!roofAt) return;
    let U0 = Infinity, U1 = -Infinity, V0 = Infinity, V1 = -Infinity;
    for (const Fk of F) for (const s of Fk.solid) if (s.tall) { U0 = Math.min(U0, s.uv.u0); U1 = Math.max(U1, s.uv.u1); V0 = Math.min(V0, s.uv.v0); V1 = Math.max(V1, s.uv.v1); }
    U0 -= 0.6; U1 += 0.6; V0 -= 0.6; V1 += 0.6;
    const roofV = (v) => roofAt(...toXZ(uc, v));
    const strips = Math.ceil((V1 - V0) / 2.4);
    for (let i = 0; i < strips; i++) {
      const va = V0 + ((V1 - V0) * i) / strips, vb = V0 + ((V1 - V0) * (i + 1)) / strips;
      plain.quad(P(U0, va, roofV(va)), P(U1, va, roofV(va)), P(U1, vb, roofV(vb)), P(U0, vb, roofV(vb)), PAL.deck, { k: i % 2 ? 0.965 : 1 });
    }
    // a member between two points in space
    const beam = (a, b, w, hex) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const len = Math.hypot(...d) || 1;
      let s = [d[1] * 0 - d[2] * 1, d[2] * 0 - d[0] * 0, d[0] * 1 - d[1] * 0]; // d x (0, 1, 0)
      if (Math.hypot(...s) < 1e-4 * len) s = [1, 0, 0];
      const sl = Math.hypot(...s);
      s = s.map((q) => (q / sl) * (w / 2));
      let t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
      const tl = Math.hypot(...t);
      t = t.map((q) => (q / tl) * (w / 2));
      const c = (p, i, j) => [p[0] + s[0] * i + t[0] * j, p[1] + s[1] * i + t[1] * j, p[2] + s[2] * i + t[2] * j];
      for (const [i, j, k, l] of [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]]) plain.quad(c(a, i, j), c(b, i, j), c(b, k, l), c(a, k, l), hex);
    };
    const span = (u) => {
      let lo = null, hi = null;
      for (let v = vc - 40; v <= vc + 40; v += 0.2) if (inHall(u, v)) { if (lo == null) lo = v; hi = v; }
      return lo == null ? null : [lo, hi];
    };
    const BAY = 7.6;
    for (let u = uc - Math.floor((uc - U0) / BAY) * BAY; u < U1; u += BAY) {
      const e = span(u);
      if (!e || e[1] - e[0] < 24) continue;
      const [lo, hi] = e, mid = (lo + hi) / 2, half = (hi - lo) / 2;
      const n = Math.max(8, Math.round((hi - lo) / 7.4) * 2);
      const top = (v) => roofV(v) - 0.14;
      const bot = (v) => top(v) - 0.9 - 2.3 * (1 - ((v - mid) / half) ** 2);
      for (let i = 0; i < n; i++) {
        const va = lo + ((hi - lo) * i) / n, vb = lo + ((hi - lo) * (i + 1)) / n;
        beam(P(u, va, top(va)), P(u, vb, top(vb)), 0.18, PAL.trussWhite);
        beam(P(u, va, bot(va)), P(u, vb, bot(vb)), 0.18, PAL.trussWhite);
        if (i) beam(P(u, va, bot(va)), P(u, va, top(va)), 0.1, PAL.trussWhite);
        if (i % 2) beam(P(u, va, top(va)), P(u, vb, bot(vb)), 0.1, PAL.trussWhite); else beam(P(u, va, bot(va)), P(u, vb, top(vb)), 0.1, PAL.trussWhite);
        // a lamp under every other node
        if (i && i % 2 === 0) {
          const yl = bot(va) - 0.32;
          plain.quad(P(u - 0.32, va - 0.32, yl), P(u + 0.32, va - 0.32, yl), P(u + 0.32, va + 0.32, yl), P(u - 0.32, va + 0.32, yl), '#fffdf2');
          boxUV(plain, u - 0.34, u + 0.34, va - 0.34, va + 0.34, yl + 0.005, yl + 0.16, '#c9ced4', { bottom: false });
          beam(P(u, va, yl + 0.16), P(u, va, bot(va)), 0.04, '#c9ced4');
        }
      }
    }
    // rooflights along the ridge, one to each bay
    for (let u = uc - Math.floor((uc - U0) / BAY) * BAY; u + BAY < U1; u += BAY) {
      if (!inHall(u + BAY / 2, 0)) continue;
      const ya = roofV(-1.5) - 0.03, yb = roofV(0) - 0.03;
      plain.quad(P(u + 0.9, -1.5, ya), P(u + BAY - 0.9, -1.5, ya), P(u + BAY - 0.9, 0, yb), P(u + 0.9, 0, yb), PAL.sky);
      plain.quad(P(u + 0.9, 0, yb), P(u + BAY - 0.9, 0, yb), P(u + BAY - 0.9, 1.5, ya), P(u + 0.9, 1.5, ya), PAL.sky);
      for (const q of [0.9, BAY / 2, BAY - 0.9]) beam(P(u + q, -1.5, ya - 0.02), P(u + q, 1.5, ya - 0.02), 0.07, '#b8c0c9');
    }
  }

  return { relief, draw };
}

export function createFittings(env) {
  const { PAL, plain, toUV, toXZ, P, solidSeg, contains, boxUV, cores, lifts, track } = env;
  const box = (Fj, ua, ub, va, vb, y0, y1, hex, opts) => boxUV(plain, ua, ub, va, vb, Fj.y + y0, Fj.y + y1, hex, opts);
  const rect = (Fj, ua, ub, va, vb) => {
    const c = [toXZ(ua, va), toXZ(ub, va), toXZ(ub, vb), toXZ(ua, vb)];
    for (let i = 0; i < 4; i++) solidSeg(Fj, c[i][0], c[i][1], c[(i + 1) % 4][0], c[(i + 1) % 4][1], 0.02);
  };
  /** The point is on this room's own floor (not in a smaller room drawn inside it). */
  const own = (sp, Fj, u, v) => {
    const [x, z] = toXZ(u, v);
    if (!contains(sp, x, z)) return false;
    for (const o of Fj.solid) if (o !== sp && o.a < sp.a && contains(o, x, z)) return false;
    return true;
  };
  const fits = (sp, Fj, u, v, hu, hv, m = 0.5) => {
    for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) if (!own(sp, Fj, u + a * (hu + m), v + b * (hv + m))) return false;
    return true;
  };
  const nearDoor = (doors, u, v, r) => doors.some((d) => Math.hypot(d.uv[0] - u, d.uv[1] - v) < r + d.d.w / 2);
  /** Stairs and lift doors keep clear floor round them. */
  const blocked = (Fj, u, v, r) => {
    const [x, z] = toXZ(u, v);
    for (const c of cores) {
      if (!c.js || !(c.js.includes(Fj.j) || c.js.includes(Fj.j - 1))) continue;
      const [s, k] = c.sOf(x, z);
      if (s > -2.6 - r && s < c.end + r && Math.abs(k) < c.half + r) return true;
    }
    for (const l of lifts) { const p = l.spots[Fj.j]; if (p && Math.hypot(p.x - x, p.z - z) < r + 1.4) return true; }
    return false;
  };
  /** A grid of places in the room where a piece of the given half size stands clear. */
  const grid = (sp, Fj, doors, { pu, pv, hu, hv, m = 0.5, door = 2.0, u0 = sp.uv.u0, u1 = sp.uv.u1, v0 = sp.uv.v0, v1 = sp.uv.v1 }) => {
    const out = [];
    const nu = Math.floor((u1 - u0) / pu), nv = Math.floor((v1 - v0) / pv);
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
      const u = u0 + (u1 - u0 - (nu - 1) * pu) / 2 + i * pu, v = v0 + (v1 - v0 - (nv - 1) * pv) / 2 + k * pv;
      if (!fits(sp, Fj, u, v, hu, hv, m) || nearDoor(doors, u, v, door) || blocked(Fj, u, v, Math.max(hu, hv) + 0.6)) continue;
      out.push([u, v, i, k]);
    }
    return out;
  };

  // a table for four, chairs tucked in on both long sides
  const table = (Fj, u, v, top = PAL.board, seat = PAL.chair) => {
    box(Fj, u - 0.8, u + 0.8, v - 0.38, v + 0.38, 0.71, 0.75, top, { bottom: true });
    for (const s of [-1, 1]) box(Fj, u + s * 0.66 - 0.025, u + s * 0.66 + 0.025, v - 0.3, v + 0.3, 0, 0.71, PAL.frame, { top: false });
    for (const s of [-1, 1]) for (const t of [-0.4, 0.4]) {
      const cv = v + s * 0.7;
      box(Fj, u + t - 0.2, u + t + 0.2, cv - 0.2, cv + 0.2, 0.42, 0.46, seat, { bottom: true });
      box(Fj, u + t - 0.2, u + t + 0.2, cv + s * 0.18, cv + s * 0.22, 0.46, 0.84, seat);
      box(Fj, u + t - 0.025, u + t + 0.025, cv - 0.025, cv + 0.025, 0, 0.42, PAL.frame, { top: false });
      Fj.seats.push([u + t, cv, 0, -s]);
    }
    rect(Fj, u - 0.8, u + 0.8, v - 0.92, v + 0.92);
  };

  const fit = { tools: { box, rect, own, fits, nearDoor, blocked, grid, table } };

  fit.tables = (sp, Fj, doors) => {
    const big = sp.a > 500;
    for (const [u, v] of grid(sp, Fj, doors, { pu: big ? 4.2 : 3.4, pv: big ? 4.0 : 3.3, hu: 0.8, hv: 0.92, m: big ? 0.9 : 0.5, door: big ? 3.2 : 2.3 })) table(Fj, u, v);
  };

  // where a reception desk goes: its back to a wall, facing the main doors, off the line people walk
  const deskSpot = fit.tools.deskSpot = (sp, Fj, doors) => {
    const main = doors.find((d) => d.d.ext && d.d.w >= 1.5) || [...doors].sort((p, q) => q.d.w - p.d.w)[0];
    if (!main) return;
    const ways = doors.filter((d) => d !== main && d.d.a.walk && d.d.b.walk);
    const toLine = (u, v, a, b) => {
      const du = b[0] - a[0], dv = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv || 1)));
      return Math.hypot(u - a[0] - du * t, v - a[1] - dv * t);
    };
    let best = null;
    for (const along of [0, 1]) {
      const hu = along ? 0.45 : 1.6, hv = along ? 1.6 : 0.45;
      for (const [u, v] of grid(sp, Fj, doors, { pu: 0.7, pv: 0.7, hu, hv, m: 0.2, door: 2.2 })) {
        const du = u - main.uv[0], dv = v - main.uv[1], dist = Math.hypot(du, dv) || 1;
        const away = Math.sign(along ? du : dv) || 1;
        const behind = (q) => own(sp, Fj, along ? u + away * q : u, along ? v : v + away * q);
        const backed = behind(1.0) && !behind(1.8);
        const onWay = ways.some((w) => toLine(u, v, main.uv, w.uv) < 2.2);
        const score = (backed ? 4 : 0) - (onWay ? 6 : 0) + (Math.abs(along ? du : dv) / dist) * 2 - Math.abs(dist - 7) * 0.4;
        if (!best || score > best.score) best = { u, v, along, away, score };
      }
    }
    return best;
  };
  fit.desk = (sp, Fj, doors) => {
    const best = deskSpot(sp, Fj, doors);
    if (!best) return;
    const { u, v, along, away } = best;
    // (a across the desk towards the doors, c along it)
    const part = (a0, a1, c0, c1, y0, y1, hex, opts) => (along
      ? box(Fj, u - away * a0, u - away * a1, v + c0, v + c1, y0, y1, hex, opts)
      : box(Fj, u + c0, u + c1, v - away * a0, v - away * a1, y0, y1, hex, opts));
    part(0.33, 0.45, -1.6, 1.6, 0, 1.08, PAL.seat);
    part(0.27, 0.5, -1.65, 1.65, 1.08, 1.12, PAL.board);
    part(-0.4, 0.33, -1.6, 1.6, 0.72, 0.76, PAL.board, { bottom: true });
    for (const c of [-1.6, 1.55]) part(-0.4, 0.33, c, c + 0.05, 0, 0.72, PAL.seat);
    for (const c of [-0.8, 0.8]) { part(0.05, 0.1, c - 0.26, c + 0.26, 0.86, 1.2, PAL.frame); part(0.06, 0.09, c - 0.03, c + 0.03, 0.76, 0.86, PAL.frame); }
    for (const c of [-0.8, 0.8]) { part(-0.85, -0.45, c - 0.22, c + 0.22, 0.42, 0.47, PAL.chair, { bottom: true }); part(-0.9, -0.85, c - 0.22, c + 0.22, 0.47, 0.9, PAL.chair); part(-0.68, -0.62, c - 0.03, c + 0.03, 0, 0.42, PAL.frame, { top: false }); }
    if (along) rect(Fj, u - 0.5, u + 0.5, v - 1.65, v + 1.65); else rect(Fj, u - 1.65, u + 1.65, v - 0.5, v + 0.5);
  };

  // the library: bookcases in rows either side of a centre aisle, then study tables
  fit.library = (sp, Fj, doors) => {
    const { u0, u1, v0, v1 } = sp.uv;
    const longV = v1 - v0 >= u1 - u0;
    const A0 = longV ? v0 : u0, A1 = longV ? v1 : u1, C0 = longV ? u0 : v0, C1 = longV ? u1 : v1;
    const at = (a, c) => (longV ? [c, a] : [a, c]);
    const cm = (C0 + C1) / 2, split = A0 + (A1 - A0) * 0.6;
    let seed = 0;
    for (let a = A0 + 2.4; a < split - 0.6; a += 2.4) for (const side of [-1, 1]) {
      const from = side < 0 ? C0 + 1.5 : cm + 1.1, to = side < 0 ? cm - 1.1 : C1 - 1.5;
      let run = null, best = null;
      for (let c = from; c <= to + 0.31; c += 0.3) {
        const [u, v] = at(a, c + 0.15);
        const ok = c + 0.3 <= to + 1e-6 && fits(sp, Fj, u, v, 0.3, 0.3, 0.55) && !nearDoor(doors, u, v, 1.9) && !blocked(Fj, u, v, 1.0);
        if (ok) { if (!run) run = [c, c]; run[1] = c + 0.3; }
        if (!ok && run) { if (!best || run[1] - run[0] > best[1] - best[0]) best = run; run = null; }
      }
      if (!best || best[1] - best[0] < 1.8) continue;
      const [c0, c1] = best;
      // the carcass, then five shelves of books on each face
      const piece = (a0, a1, ca, cb, y0, y1, hex, opts) => (longV ? box(Fj, ca, cb, a0, a1, y0, y1, hex, opts) : box(Fj, a0, a1, ca, cb, y0, y1, hex, opts));
      piece(a - 0.3, a + 0.3, c0, c1, 0, 2.0, PAL.shelf);
      for (const face of [-1, 1]) {
        const af = a + face * 0.306;
        for (let k = 0; k < 5; k++) {
          const y0 = Fj.y + 0.14 + k * 0.37, shelf = y0 + 0.3;
          for (let c = c0 + 0.06; c < c1 - 0.1;) {
            const w = Math.min(c1 - 0.06 - c, 0.22 + rnd(seed++) * 0.42);
            const hex = BOOKS[Math.floor(rnd(seed++) * BOOKS.length)], h = shelf - rnd(seed++) * 0.07;
            const p = (cc, yy) => { const [u, v] = at(af, cc); return P(u, v, yy); };
            plain.quad(p(c, y0), p(c + w - 0.015, y0), p(c + w - 0.015, h), p(c, h), hex, { k: 0.92 });
            c += w;
          }
        }
      }
      const [pu, pv] = at(a, c0), [qu, qv] = at(a, c1);
      rect(Fj, Math.min(pu, qu) - (longV ? 0 : 0.3), Math.max(pu, qu) + (longV ? 0 : 0.3), Math.min(pv, qv) - (longV ? 0.3 : 0), Math.max(pv, qv) + (longV ? 0.3 : 0));
    }
    // study tables beyond the shelves
    const range = longV ? { v0: split + 0.6, v1: A1 } : { u0: split + 0.6, u1: A1 };
    for (const [u, v] of grid(sp, Fj, doors, { pu: 3.5, pv: 3.4, hu: 0.8, hv: 0.92, m: 0.6, door: 2.4, ...range })) table(Fj, u, v, PAL.timber, PAL.seat);
  };

  // a lecture theatre: a stage and screen at the end away from the doors, rows of seats that follow the room
  fit.theatre = (sp, Fj, doors) => {
    const { u0, u1, v0, v1 } = sp.uv;
    const mean = doors.reduce((s, d) => s + d.uv[0], 0) / (doors.length || 1);
    const dir = mean > (u0 + u1) / 2 ? 1 : -1; // towards the back, where the doors are
    const vm = (v0 + v1) / 2;
    const widthAt = (u) => { let n = 0; for (let v = v0; v <= v1; v += 0.25) if (own(sp, Fj, u, v)) n++; return n * 0.25; };
    let front = dir > 0 ? u0 : u1; // the front wall: where the room reaches most of its width
    for (let i = 0; i < 100 && widthAt(front + dir * 0.04) < (v1 - v0) * 0.6; i++) front += dir * 0.05;
    // the stage: as wide as the room is there
    let sa = null, sb = null;
    for (let v = v0; v <= v1; v += 0.2) if (own(sp, Fj, front + dir * 0.5, v) && own(sp, Fj, front + dir * 2.4, v)) { if (sa == null) sa = v; sb = v; }
    if (sa != null && sb - sa > 4) {
      box(Fj, front + dir * 0.12, front + dir * 2.6, sa + 0.5, sb - 0.5, 0, 0.3, PAL.timberDark, { topHex: PAL.timber });
      rect(Fj, Math.min(front, front + dir * 2.6), Math.max(front, front + dir * 2.6), sa + 0.5, sb - 0.5);
      const sm = (sa + sb) / 2, w = Math.min(3.2, (sb - sa) / 2 - 1);
      box(Fj, front + dir * 0.1, front + dir * 0.16, sm - w - 0.12, sm + w + 0.12, 1.0, 3.3, PAL.frame);
      box(Fj, front + dir * 0.16, front + dir * 0.19, sm - w, sm + w, 1.1, 3.2, PAL.screen);
      Fj.screens.push({ sp, u: front + dir * 0.2, v: sm, dir, y0: 1.1, y1: 3.2, w: w * 2 });
      box(Fj, front + dir * 1.5, front + dir * 2.0, sa + 1.6, sa + 2.25, 0.3, 1.38, PAL.seatBack);
    }
    const SEAT = 0.56;
    for (let s = 4.3; s < Math.abs(u1 - u0) - 1.3; s += 1.0) {
      const u = front + dir * s;
      let run = null;
      const flush = () => {
        if (run) { box(Fj, u - 0.16, u + 0.16, run[0] + 0.04, run[1] - 0.04, 0, 0.36, PAL.frame, { top: false }); const a = toXZ(u, run[0]), b = toXZ(u, run[1]); solidSeg(Fj, a[0], a[1], b[0], b[1], 0.27); }
        run = null;
      };
      for (let v = v0 + 0.2; v + SEAT <= v1; v += SEAT) {
        const c = v + SEAT / 2;
        if (Math.abs(c - vm) < 0.8 || !fits(sp, Fj, u, c, 0.3, SEAT / 2, 0.8) || nearDoor(doors, u, c, 1.8)) { flush(); continue; }
        box(Fj, u - 0.21, u + 0.21, c - 0.24, c + 0.24, 0.36, 0.46, PAL.chair);
        box(Fj, u + dir * 0.19, u + dir * 0.25, c - 0.24, c + 0.24, 0.3, 0.9, PAL.seatBack);
        Fj.seats.push([u, c, -dir, 0]);
        if (!run) run = [v, v];
        run[1] = v + SEAT;
      }
      flush();
    }
  };

  // a gym: rows of treadmills, benches under a bar, and mats
  fit.gym = (sp, Fj, doors) => {
    for (const [u, v, , k] of grid(sp, Fj, doors, { pu: 2.6, pv: 3.6, hu: 0.5, hv: 1.0, m: 0.7, door: 2.8 })) {
      const kind = k % 3;
      if (kind === 0) {
        box(Fj, u - 0.42, u + 0.42, v - 0.95, v + 0.95, 0, 0.2, GYM_DARK, { topHex: '#14171c' });
        for (const s of [-1, 1]) box(Fj, u + s * 0.38 - 0.03, u + s * 0.38 + 0.03, v - 0.9, v - 0.84, 0.2, 1.25, GYM_DARK);
        box(Fj, u - 0.4, u + 0.4, v - 0.96, v - 0.82, 1.2, 1.5, GYM_DARK);
        box(Fj, u - 0.24, u + 0.24, v - 0.815, v - 0.81, 1.26, 1.44, PAL.laneDark);
        for (const s of [-1, 1]) box(Fj, u + s * 0.38 - 0.025, u + s * 0.38 + 0.025, v - 0.84, v - 0.2, 0.98, 1.02, '#c9ced4');
        rect(Fj, u - 0.42, u + 0.42, v - 0.95, v + 0.95);
      } else if (kind === 1) {
        box(Fj, u - 0.16, u + 0.16, v - 0.5, v + 0.7, 0.4, 0.48, PAL.seat, { bottom: true });
        for (const t of [-0.35, 0.55]) box(Fj, u - 0.12, u + 0.12, v + t - 0.03, v + t + 0.03, 0, 0.4, GYM_DARK, { top: false });
        for (const s of [-1, 1]) box(Fj, u + s * 0.55 - 0.03, u + s * 0.55 + 0.03, v - 0.63, v - 0.57, 0, 1.45, GYM_DARK);
        box(Fj, u - 1.0, u + 1.0, v - 0.615, v - 0.585, 1.12, 1.15, '#c9ced4');
        for (const s of [-1, 1]) for (const q of [0.78, 0.86]) box(Fj, u + s * q - 0.02, u + s * q + 0.02, v - 0.76, v - 0.44, 0.98, 1.29, q < 0.8 ? '#14171c' : PAL.laneDark);
        rect(Fj, u - 0.9, u + 0.9, v - 0.8, v + 0.75);
      } else {
        box(Fj, u - 0.6, u + 0.6, v - 0.95, v + 0.95, 0, 0.04, PAL.chair);
        for (const s of [-1, 1]) { box(Fj, u + s * 0.3 - 0.07, u + s * 0.3 + 0.07, v + 0.55, v + 0.83, 0.04, 0.16, '#14171c'); }
      }
    }
  };

  // the warm up track: four lanes that follow the gallery round, and the long windows over them
  fit.warmup = (sp, Fj) => {
    const { u0, u1, v0, v1 } = sp.uv;
    const LW = TRACK.SPRINT_LANE, HALF = LW * 2;
    const inside = (p) => own(sp, Fj, p[0], p[1]);
    // the middle of the band where it is cut half way along
    const um = (u0 + u1) / 2;
    let a = null, b = null, run = null;
    for (let v = v0; v <= v1 + 0.2; v += 0.2) {
      if (inside([um, v])) { if (!run) run = [v, v]; run[1] = v; } else if (run) { if (a == null || run[1] - run[0] > b - a) [a, b] = run; run = null; }
    }
    if (run && (a == null || run[1] - run[0] > b - a)) [a, b] = run;
    if (a == null || b - a < HALF * 2 + 0.6) return;
    const cross = (p, d) => {
      const n = [-d[1], d[0]];
      let lo = 0, hi = 0;
      while (lo > -9 && inside([p[0] + n[0] * (lo - 0.2), p[1] + n[1] * (lo - 0.2)])) lo -= 0.2;
      while (hi < 9 && inside([p[0] + n[0] * (hi + 0.2), p[1] + n[1] * (hi + 0.2)])) hi += 0.2;
      return [n, lo, hi];
    };
    const march = (dir0) => {
      const pts = [];
      let p = [um, (a + b) / 2], d = dir0;
      for (let i = 0; i < 260; i++) {
        if (!inside(p)) break;
        const [n, lo, hi] = cross(p, d);
        if (hi - lo < HALF * 2 + 0.7) break;
        const m = (lo + hi) / 2, shift = Math.max(-0.35, Math.min(0.35, m));
        p = [p[0] + n[0] * shift, p[1] + n[1] * shift];
        if (pts.length) { const q = pts[pts.length - 1].p, l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; d = [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; }
        pts.push({ p, n: [-d[1], d[0]] });
        p = [p[0] + d[0], p[1] + d[1]];
      }
      return pts;
    };
    const east = march([1, 0]), west = march([-1, 0]);
    // one line of sections from end to end (the westward ones turned to face the same way)
    const line = [...west.reverse().map((s) => ({ p: s.p, n: [-s.n[0], -s.n[1]] })), ...east.slice(1)];
    const y = Fj.y;
    const pt = (s, o, up) => P(s.p[0] + s.n[0] * o, s.p[1] + s.n[1] * o, y + up);
    for (let i = 0; i + 1 < line.length; i++) {
      const s = line[i], t = line[i + 1];
      plain.quad(pt(s, -HALF, 0.012), pt(t, -HALF, 0.012), pt(t, HALF, 0.012), pt(s, HALF, 0.012), PAL.lane);
      for (let k = 0; k <= 4; k++) { const o = -HALF + k * LW; plain.quad(pt(s, o - 0.025, 0.02), pt(t, o - 0.025, 0.02), pt(t, o + 0.025, 0.02), pt(s, o + 0.025, 0.02), '#ffffff'); }
    }
    // long windows high in the outside wall
    const ring = sp.rings[0].map(([x, z]) => toUV(x, z));
    const vmid = (a + b) / 2;
    for (let i = 0; i < ring.length; i++) {
      const p = ring[i], q = ring[(i + 1) % ring.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 6 || Math.abs(q[1] - p[1]) > len * 0.2 || (p[1] + q[1]) / 2 < vmid) continue;
      const n = Math.round(len / 2.4), back = -0.1;
      for (let k = 0; k < n; k++) {
        const ua = p[0] + ((q[0] - p[0]) * (k + 0.08)) / n, ub = p[0] + ((q[0] - p[0]) * (k + 0.92)) / n;
        const va = p[1] + ((q[1] - p[1]) * (k + 0.08)) / n + back, vb = p[1] + ((q[1] - p[1]) * (k + 0.92)) / n + back;
        plain.quad(P(ua, va, y + 1.5), P(ub, vb, y + 1.5), P(ub, vb, y + 2.9), P(ua, va, y + 2.9), PAL.sky);
        plain.quad(P(ua, va - 0.01, y + 1.42), P(ub, vb - 0.01, y + 1.42), P(ub, vb - 0.01, y + 1.5), P(ua, va - 0.01, y + 1.5), PAL.frame);
        plain.quad(P(ua, va - 0.01, y + 2.9), P(ub, vb - 0.01, y + 2.9), P(ub, vb - 0.01, y + 2.98), P(ua, va - 0.01, y + 2.98), PAL.frame);
      }
    }
  };

  if (track) fit.track = (sp, Fj) => track.draw(env, sp, Fj);
  return fit;
}
