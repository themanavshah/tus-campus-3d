// Floor plans: one group per floor with the slab, coloured rooms, extruded
// walls with door gaps, glazing, door leaves, stairs, lifts and voids, plus
// the data the labels and picking need.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as kit from './kit.js';

export const WALL_HEIGHT = 2.7;
const EXT_T = 0.34; // outside wall thickness
const INT_T = 0.14; // partition thickness
const DOOR_H = 2.05;

export const PLAN = {
  slab: '#d6d4cd',
  slabEdge: '#bdbbb3',
  room: '#f0ede6',
  hall: '#fbfaf6',
  bath: '#cde0ec',
  closed: '#d2cfc6',
  stairs: '#e6e9ec',
  lift: '#dde2e7',
  void: '#c6cdd4',
  court: '#b9d6a0', // an open courtyard: a 'void' on the ground floor has no floor to open onto
  voidHatch: '#a7b2bd',
  wall: '#ffffff',
  wallTop: '#8d98a4',
  wallExt: '#f2f3f4',
  wallTopExt: '#4a5868',
  door: '#c8cdd3',
  leaf: '#7d8b9c',
  entrance: '#1f6feb',
  glass: '#a3cdec',
  glassTop: '#74b3e6',
  step: '#eceef0',
  tread: '#cdd3d9',
  treadAlt: '#bcc4cc',
  cabin: '#cfd5dc',
  cabinTop: '#9aa5b1',
  cabinMark: '#5d6a78',
  rail: '#a9cbe6',
  highlight: '#1f6feb',
};

// ------------------------------------------------------------------ geometry

const colors = new Map();
/** Cached THREE.Color for a hex string. */
export function tint(hex) {
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex));
  return colors.get(hex);
}

/**
 * Collects coloured quads and boxes into one geometry. Everything on a plan
 * that is not a room polygon is drawn through this.
 */
export class Builder {
  constructor() { this.pos = []; this.nor = []; this.col = []; }

  get empty() { return this.pos.length === 0; }

  /** A quad a-b-c-d (points [x, y, z]) wound so that it faces along n. */
  quad(a, b, c, d, n, hex) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const dot = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
    const order = dot >= 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    const c3 = tint(hex);
    for (const p of order) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c3.r, c3.g, c3.b); }
  }

  /**
   * A box lying on the plan: centre (cx, cz), unit axis (ux, uz), half length
   * hu along the axis, half width hv across it, from y0 up to y1.
   */
  box(cx, cz, ux, uz, hu, hv, y0, y1, side, top = side) {
    const vx = -uz, vz = ux;
    const p = (su, sv, y) => [cx + ux * hu * su + vx * hv * sv, y, cz + uz * hu * su + vz * hv * sv];
    const a = p(-1, -1, y0), b = p(1, -1, y0), c = p(1, 1, y0), d = p(-1, 1, y0);
    const e = p(-1, -1, y1), f = p(1, -1, y1), g = p(1, 1, y1), h = p(-1, 1, y1);
    this.quad(e, f, g, h, [0, 1, 0], top);
    this.quad(a, b, f, e, [-vx, 0, -vz], side);
    this.quad(d, c, g, h, [vx, 0, vz], side);
    this.quad(a, d, h, e, [-ux, 0, -uz], side);
    this.quad(b, c, g, f, [ux, 0, uz], side);
  }

  /** A box between two points on the plan. */
  bar(x1, z1, x2, z2, width, y0, y1, side, top = side, extend = 0) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.02) return;
    this.box((x1 + x2) / 2, (z1 + z2) / 2, dx / len, dz / len, len / 2 + extend, width / 2, y0, y1, side, top);
  }

  /** A flat strip between two points, facing up. */
  strip(x1, z1, x2, z2, width, y, hex) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.02) return;
    const nx = (-dz / len) * (width / 2), nz = (dx / len) * (width / 2);
    this.quad([x1 + nx, y, z1 + nz], [x2 + nx, y, z2 + nz], [x2 - nx, y, z2 - nz], [x1 - nx, y, z1 - nz], [0, 1, 0], hex);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }

  /** A mesh that clicks pass through, so rooms underneath stay pickable. */
  mesh(name) {
    const m = new THREE.Mesh(this.geometry(), material('plan'));
    m.name = name;
    m.receiveShadow = true;
    m.raycast = () => {};
    return m;
  }
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Rings of a space as point lists, cached on the space. */
export function ringsOf(space) {
  if (!space._rings) {
    const rings = space.p.map(kit.toPts);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of rings[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    Object.defineProperty(space, '_rings', { value: rings, enumerable: false });
    Object.defineProperty(space, '_box', { value: [x0, z0, x1, z1], enumerable: false });
  }
  return space._rings;
}

export function inSpace(x, z, space) {
  const rings = ringsOf(space);
  const b = space._box;
  if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return false;
  if (!inRing(x, z, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) if (inRing(x, z, rings[i])) return false;
  return true;
}

/** The space under a point, smallest first so a room inside a hall wins. */
export function spaceAtPoint(floor, x, z) {
  let best = null;
  for (const s of floor.spaces) {
    if (s.k === 'void') continue;
    if (inSpace(x, z, s) && (!best || s.a < best.a)) best = s;
  }
  return best;
}

/** Tightest rectangle round a ring: { cx, cz, ux, uz, hu, hv }, u along the long side. */
export function boundingRect(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.4) continue;
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) {
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area - 1e-6) best = { area, ux, uz, u0, u1, v0, v1 };
  }
  if (!best) return null;
  let { ux, uz, u0, u1, v0, v1 } = best;
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const cx = cu * ux - cv * uz, cz = cu * uz + cv * ux;
  let hu = (u1 - u0) / 2, hv = (v1 - v0) / 2;
  if (hv > hu) { [hu, hv] = [hv, hu]; [ux, uz] = [-uz, ux]; }
  return { cx, cz, ux, uz, hu, hv };
}

/** Is the rectangle wholly inside the space? */
export function rectInside(space, r) {
  const vx = -r.uz, vz = r.ux;
  for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0], [-0.5, -1], [0.5, -1], [-0.5, 1], [0.5, 1]]) {
    if (!inSpace(r.cx + r.ux * r.hu * su + vx * r.hv * sv, r.cz + r.uz * r.hu * su + vz * r.hv * sv, space)) return false;
  }
  return true;
}

/** The largest rectangle we can find inside a space, square to its long side. */
export function fitRect(space, margin = 0.2) {
  const rect = boundingRect(ringsOf(space)[0]);
  if (!rect) return null;
  for (const [cx, cz] of [[rect.cx, rect.cz], space.c]) {
    let hu = rect.hu - margin, hv = rect.hv - margin;
    for (let i = 0; i < 12 && hu > 0.5 && hv > 0.35; i++) {
      const r = { cx, cz, ux: rect.ux, uz: rect.uz, hu, hv };
      if (rectInside(space, r)) return r;
      // shrink the side that is doing worse first, then both
      const shortOnly = { ...r, hv: hv * 0.85 };
      if (rectInside(space, shortOnly)) return shortOnly;
      const longOnly = { ...r, hu: hu * 0.85 };
      if (rectInside(space, longOnly)) return longOnly;
      hu *= 0.88; hv *= 0.88;
    }
  }
  return null;
}

function colored(geometry, hex) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const color = tint(hex);
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

function polyGeometry(rings, y) {
  const [outer, ...holes] = rings;
  if (outer.length < 6) return null;
  try {
    return kit.cap(outer, y, kit.mat.flat('#fff'), { holes }).geometry;
  } catch {
    return null;
  }
}

const materials = {};
function material(name) {
  if (!materials[name]) {
    materials[name] = new THREE.MeshLambertMaterial({ vertexColors: true });
    materials[name].name = name;
  }
  return materials[name];
}

// ------------------------------------------------------------------ parts

/**
 * The walls of a floor with every wall that runs along the floor outline
 * marked as an outside wall. The map draws many upper-floor outside walls in
 * the partition style; the data is left as it is and corrected here.
 */
function outerWalls(floor) {
  const edges = [];
  for (const poly of floor.outline) for (const ring of poly) {
    for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length; edges.push([ring[i], ring[i + 1], ring[j], ring[j + 1]]); }
  }
  const onOutline = (x, z) => {
    for (const [x1, z1, x2, z2] of edges) {
      const dx = x2 - x1, dz = z2 - z1;
      const l2 = dx * dx + dz * dz;
      const t = l2 ? Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l2)) : 0;
      if (Math.hypot(x1 + dx * t - x, z1 + dz * t - z) < 0.4) return true;
    }
    return false;
  };
  return floor.walls.map((w) => {
    if (w[0]) return w;
    const outer = onOutline(w[1], w[2]) && onOutline(w[3], w[4]) && onOutline((w[1] + w[3]) / 2, (w[2] + w[4]) / 2);
    return outer ? [1, w[1], w[2], w[3], w[4]] : w;
  });
}

function drawWalls(b, walls) {
  // Each wall is a box: pale sides and a darker top, so the plan reads from
  // above. Outside walls are thicker, a touch taller and darkest on top.
  for (const [ext, x1, z1, x2, z2] of walls) {
    if (Math.hypot(x2 - x1, z2 - z1) < 0.03) continue;
    const t = ext ? EXT_T : INT_T;
    const h = ext ? WALL_HEIGHT + 0.06 : WALL_HEIGHT;
    b.bar(x1, z1, x2, z2, t, 0, h, ext ? PLAN.wallExt : PLAN.wall, ext ? PLAN.wallTopExt : PLAN.wallTop, t / 2);
  }
}

function drawWindows(b, windows, walls) {
  // Glazing in a wall: a glass band on both faces and a pale blue run along
  // the top of the wall, the way a plan marks a window. The map draws windows
  // a little off the wall line, so each one is moved onto the wall it belongs to.
  for (const line of windows) {
    for (let i = 0; i + 3 < line.length; i += 2) {
      let x1 = line[i], z1 = line[i + 1], x2 = line[i + 2], z2 = line[i + 3];
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.25) continue;
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      let best = null;
      for (const [ext, ax, az, bx, bz] of walls) {
        const wl = Math.hypot(bx - ax, bz - az);
        if (wl < 0.4) continue;
        const ux = (bx - ax) / wl, uz = (bz - az) / wl;
        if (Math.abs(ux * dz - uz * dx) > 0.2) continue; // not parallel
        const off = Math.abs((mx - ax) * -uz + (mz - az) * ux);
        const t = (mx - ax) * ux + (mz - az) * uz;
        if (off > 0.75 || t < -0.3 || t > wl + 0.3) continue;
        if (!best || off < best.off) best = { off, ext, ax, az, ux, uz, wl };
      }
      if (!best) {
        // no wall there: a glazed screen standing on its own
        b.bar(x1, z1, x2, z2, 0.08, 0.03, 2.2, PLAN.glass, PLAN.glassTop);
        continue;
      }
      const onWall = (x, z) => Math.max(0, Math.min(best.wl, (x - best.ax) * best.ux + (z - best.az) * best.uz));
      const t1 = onWall(x1, z1), t2 = onWall(x2, z2);
      if (Math.abs(t2 - t1) < 0.25) continue;
      x1 = best.ax + best.ux * t1; z1 = best.az + best.uz * t1;
      x2 = best.ax + best.ux * t2; z2 = best.az + best.uz * t2;
      const t = best.ext ? EXT_T : INT_T;
      const top = best.ext ? WALL_HEIGHT + 0.06 : WALL_HEIGHT;
      b.bar(x1, z1, x2, z2, t + 0.05, 0.95, 2.15, PLAN.glass, PLAN.glass);
      b.bar(x1, z1, x2, z2, t * 0.6, top, top + 0.025, PLAN.glassTop, PLAN.glassTop);
    }
  }
}

/** For every door: its geometry and the spaces on either side. */
export function doorInfo(floor) {
  return floor.doors.map(([ext, x1, z1, x2, z2]) => {
    const w = Math.hypot(x2 - x1, z2 - z1) || 1;
    const dx = (x2 - x1) / w, dz = (z2 - z1) / w;
    const nx = -dz, nz = dx;
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    const plus = spaceAtPoint(floor, mx + nx * 0.55, mz + nz * 0.55);
    const minus = spaceAtPoint(floor, mx - nx * 0.55, mz - nz * 0.55);
    return { ext: !!ext, x1, z1, x2, z2, w, dx, dz, nx, nz, mx, mz, plus, minus };
  });
}

function drawDoors(b, doors) {
  const rank = (s) => (!s ? 0 : s.k === 'hall' ? 1 : 2); // doors open into rooms, away from corridors
  for (const d of doors) {
    // threshold
    b.strip(d.x1, d.z1, d.x2, d.z2, d.ext ? EXT_T + 0.14 : INT_T + 0.06, 0.05, d.ext ? PLAN.entrance : PLAN.door);
    if (d.w > 2.7 || d.w < 0.45) continue; // wide openings and shutters have no leaf
    let side = rank(d.plus) - rank(d.minus);
    if (side === 0 && d.plus && d.minus) side = d.plus.a <= d.minus.a ? 1 : -1;
    if (side === 0) side = 1;
    const leafColor = d.ext ? PLAN.entrance : PLAN.leaf;
    const leaf = (hx, hz, tx, tz, len) => {
      // hinge at (hx, hz), closed position pointing along (tx, tz); swung open 72 degrees
      const a = (72 * Math.PI) / 180;
      const cos = Math.cos(a), sin = Math.sin(a);
      const ox = d.nx * side, oz = d.nz * side;
      const lx = tx * cos + ox * sin, lz = tz * cos + oz * sin;
      b.box(hx + (lx * len) / 2, hz + (lz * len) / 2, lx, lz, len / 2, 0.03, 0.06, DOOR_H, leafColor, leafColor);
    };
    if (d.w > 1.45) {
      leaf(d.x1, d.z1, d.dx, d.dz, d.w / 2);
      leaf(d.x2, d.z2, -d.dx, -d.dz, d.w / 2);
    } else {
      leaf(d.x1, d.z1, d.dx, d.dz, d.w);
    }
  }
}

/** Steps in a rectangle. `up` draws rising flights, otherwise flat treads. */
function drawStairs(b, r, up, wide = r.hv * 2 >= 2.1) {
  const H = WALL_HEIGHT - 0.15;
  const { cx, cz, ux, uz } = r;
  const vx = -uz, vz = ux;
  const at = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v];
  const flight = (u0, u1, v0, v1, y0, y1) => {
    // steps from u0 (bottom) to u1 (top), across v0..v1
    const run = Math.abs(u1 - u0);
    const n = Math.max(4, Math.min(14, Math.round(run / 0.3)));
    const dir = Math.sign(u1 - u0);
    for (let i = 0; i < n; i++) {
      const a = u0 + (dir * run * i) / n, c = u0 + (dir * run * (i + 1)) / n;
      const [mx, mz] = at((a + c) / 2, (v0 + v1) / 2);
      const top = up ? y0 + ((y1 - y0) * (i + 1)) / n : 0.06;
      b.box(mx, mz, ux, uz, Math.abs(c - a) / 2, Math.abs(v1 - v0) / 2, 0.03, top, PLAN.step, i % 2 ? PLAN.treadAlt : PLAN.tread);
    }
  };
  if (wide) {
    const landing = Math.min(1.3, r.hu * 0.5);
    const gap = 0.06;
    const far = r.hu - landing;
    flight(-r.hu, far, -r.hv, -gap, 0, H / 2);
    flight(far, -r.hu, gap, r.hv, H / 2, H);
    const [lx, lz] = at(r.hu - landing / 2, 0);
    b.box(lx, lz, ux, uz, landing / 2, r.hv, 0.03, up ? H / 2 : 0.06, PLAN.step, PLAN.tread);
  } else {
    flight(-r.hu, r.hu, -r.hv, r.hv, 0, H);
  }
}

function drawLift(b, r) {
  const top = 2.25;
  b.box(r.cx, r.cz, r.ux, r.uz, r.hu, r.hv, 0.03, top, PLAN.cabin, PLAN.cabinTop);
  // the crossed square a plan uses for a lift
  const vx = -r.uz, vz = r.ux;
  const corner = (su, sv) => [r.cx + r.ux * r.hu * su + vx * r.hv * sv, r.cz + r.uz * r.hu * su + vz * r.hv * sv];
  const [a, c] = [corner(-0.86, -0.86), corner(0.86, 0.86)];
  const [e, g] = [corner(-0.86, 0.86), corner(0.86, -0.86)];
  b.strip(a[0], a[1], c[0], c[1], 0.09, top + 0.012, PLAN.cabinMark);
  b.strip(e[0], e[1], g[0], g[1], 0.09, top + 0.014, PLAN.cabinMark);
}

export function nearestWall(floor, x, z, max = 5) {
  let best = null;
  for (const [, x1, z1, x2, z2] of floor.walls) {
    const dx = x2 - x1, dz = z2 - z1;
    const l2 = dx * dx + dz * dz;
    if (l2 < 1) continue;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l2));
    const px = x1 + dx * t, pz = z1 + dz * t;
    const dist = Math.hypot(x - px, z - pz);
    if (dist < max && (!best || dist < best.dist)) {
      const len = Math.sqrt(l2);
      best = { dist, ux: dx / len, uz: dz / len, px, pz };
    }
  }
  return best;
}

/** Hatch and guard rail for an opening in the floor. */
function drawVoid(b, space, open = false) {
  const rings = ringsOf(space);
  const outer = rings[0];
  // guard rail round the edge
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], c = ring[(i + 1) % ring.length];
      if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 0.3) continue;
      b.bar(a[0], a[1], c[0], c[1], 0.06, 0.03, 1.08, PLAN.rail, PLAN.rail, 0.03);
    }
  }
  if (open) return; // nothing under it: the floor below shows through
  // a void drawn on the slab: diagonal hatch, clipped to the polygon
  const step = Math.max(1.1, Math.min(3.2, Math.sqrt(space.a) / 11));
  const dx = Math.SQRT1_2, dz = Math.SQRT1_2; // line direction
  const nx = -dz, nz = dx;
  let s0 = Infinity, s1 = -Infinity;
  for (const [x, z] of outer) { const s = x * nx + z * nz; s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
  for (let s = s0 + step / 2; s < s1; s += step) {
    const hits = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], c = ring[(i + 1) % ring.length];
        const sa = a[0] * nx + a[1] * nz - s, sc = c[0] * nx + c[1] * nz - s;
        if ((sa > 0) === (sc > 0)) continue;
        const t = sa / (sa - sc);
        const x = a[0] + (c[0] - a[0]) * t, z = a[1] + (c[1] - a[1]) * t;
        hits.push(x * dx + z * dz);
      }
    }
    hits.sort((p, q) => p - q);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      if (hits[i + 1] - hits[i] < 0.3) continue;
      const ox = nx * s, oz = nz * s;
      b.strip(ox + dx * hits[i], oz + dz * hits[i], ox + dx * hits[i + 1], oz + dz * hits[i + 1], 0.07, 0.05, PLAN.voidHatch);
    }
  }
}

/**
 * Work out which spaces are stairwells and lift shafts, and where stairs
 * stand free in a larger space. Stairs and lifts are only points in the
 * source map, so the shape comes from the room they sit in.
 */
function circulation(floor, doors) {
  const roles = new Map(); // space id -> 'stairs' | 'lift'
  const stairs = [], lifts = [];
  const stray = new Set(); // stair points the map puts out in the open, away from any wall
  const seen = [];
  const facing = (space, r) => {
    // start the flight at the end nearest the stairwell's door
    let best = null;
    for (const d of doors) {
      if (d.plus !== space && d.minus !== space) continue;
      const u = (d.mx - r.cx) * r.ux + (d.mz - r.cz) * r.uz;
      const dist = Math.hypot(d.mx - r.cx, d.mz - r.cz);
      if (!best || dist < best.dist) best = { dist, u };
    }
    return best && best.u > 0 ? { ...r, ux: -r.ux, uz: -r.uz } : r;
  };
  for (const c of floor.conns) {
    const [x, z] = c.at;
    const space = spaceAtPoint(floor, x, z);
    if (c.t === 'lift') {
      if (space && roles.has(space.id)) continue;
      if (space && space.a <= 20 && (!space.n || /lift|elevator/i.test(space.n))) {
        const r = fitRect(space, 0.22);
        if (r) { roles.set(space.id, 'lift'); lifts.push(r); continue; }
      }
      if (seen.some((s) => s.t === 'lift' && Math.hypot(s.x - x, s.z - z) < 3)) continue;
      const w = nearestWall(floor, x, z, 3);
      const r = { cx: x, cz: z, ux: w ? w.ux : 1, uz: w ? w.uz : 0, hu: 0.9, hv: 0.9 };
      if (!space || rectInside(space, r)) { lifts.push(r); seen.push({ t: 'lift', x, z }); }
      continue;
    }
    if (space && roles.has(space.id)) continue;
    if (space && !space.n && space.a <= 60 && (space.k === 'room' || space.k === 'hall')) {
      const r = fitRect(space, 0.22);
      if (r && r.hu >= 1 && r.hv >= 0.45) {
        roles.set(space.id, 'stairs');
        // keep a flight to a sensible width and length inside a big stairwell
        const hv = Math.min(r.hv, 2.4), hu = Math.min(r.hu, 4.2);
        stairs.push(facing(space, { ...r, hu, hv }));
        continue;
      }
    }
    // a stair standing in a larger space: one straight flight beside the nearest wall
    if (!space) continue;
    if (seen.some((s) => s.t === 'stairs' && Math.hypot(s.x - x, s.z - z) < 5)) continue;
    const w = nearestWall(floor, x, z, 6);
    if (!w) { if (space.a > 1500) stray.add(c); continue; } // out in the open: no stair can be drawn there
    const ux = w.ux, uz = w.uz;
    const hu = 2.1, hv = 0.75;
    // slide off the wall so the flight sits beside it, not through it
    let cx = x, cz = z;
    const nx = -uz, nz = ux;
    const off = (x - w.px) * nx + (z - w.pz) * nz;
    const want = hv + 0.2;
    if (Math.abs(off) < want) { const sgn = off >= 0 ? 1 : -1; cx += nx * (sgn * want - off); cz += nz * (sgn * want - off); }
    for (const r of [{ cx, cz, ux, uz, hu, hv }, { cx: x, cz: z, ux, uz, hu: 1.6, hv: 0.6 }]) {
      if (rectInside(space, r)) { stairs.push({ ...r, free: true }); seen.push({ t: 'stairs', x, z }); break; }
    }
  }
  return { roles, stairs, lifts, stray };
}

// ------------------------------------------------------------------ openings

/**
 * Is this void a real opening, with no slab under it? The map leaves atria
 * and double-height halls out of the upper floor's outline, so the floor
 * below shows through as long as the void itself is not filled in.
 */
function isOpening(floor, space) {
  const pts = ringsOf(space)[0];
  let ring = null;
  try { ring = kit.safeInset(space.p[0], 0.2); } catch { ring = null; }
  if (!ring || ring.length < 3) {
    let cx = 0, cz = 0;
    for (const [x, z] of pts) { cx += x; cz += z; }
    cx /= pts.length; cz /= pts.length;
    ring = pts.map(([x, z]) => [x + (cx - x) * 0.15, z + (cz - z) * 0.15]);
  }
  const samples = [];
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; samples.push(p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); });
  const onSlab = ([x, z]) => floor.outline.some((rings) => {
    const [outer, ...holes] = rings.map(kit.toPts);
    return inRing(x, z, outer) && !holes.some((h) => inRing(x, z, h));
  });
  return samples.filter(onSlab).length <= samples.length * 0.1;
}

// ------------------------------------------------------------------ floor

/**
 * Build one floor. Geometry is in world x/z with the slab top at y = 0 of the
 * returned group; the caller positions the group at the floor's height.
 */
export function buildFloor(building, index) {
  const floor = building.floors[index];
  const group = new THREE.Group();
  group.name = `${building.id}-floor-${index}`;
  const isTop = index === building.floors.length - 1;

  // slab
  const slabs = [], edges = [];
  // voids you can see the floor below through (never on the ground floor)
  const open = new Set(index > 0 ? floor.spaces.filter((s) => s.k === 'void' && isOpening(floor, s)) : []);
  for (const rings of floor.outline) {
    const g = polyGeometry(rings, 0);
    if (g) slabs.push(colored(g, PLAN.slab));
    const [outer, ...holes] = rings;
    const skirt = kit.prism(outer, -0.4, 0, { side: kit.mat.flat('#fff'), top: null, holes });
    skirt.traverse((o) => { if (o.isMesh) edges.push(colored(o.geometry, PLAN.slabEdge)); });
  }
  if (slabs.length) {
    const slab = new THREE.Mesh(mergeGeometries([...slabs, ...edges]), material('plan'));
    slab.receiveShadow = true;
    slab.name = 'slab';
    group.add(slab);
  }

  const doors = doorInfo(floor);
  const { roles, stairs, lifts, stray } = circulation(floor, doors);

  // rooms: one merged mesh, with triangle ranges kept for picking
  const parts = [], ranges = [], solid = [];
  let tri = 0;
  for (const space of floor.spaces) {
    if (open.has(space)) continue; // nothing to fill: it is a hole
    const kind = index === 0 && space.k === 'void' ? 'court' : roles.get(space.id) || space.k;
    const g = polyGeometry(space.p, space.k === 'closed' ? WALL_HEIGHT * 0.96 : 0.03);
    if (!g) continue;
    const cg = colored(g, PLAN[kind] || PLAN.room);
    const count = cg.getAttribute('position').count / 3;
    parts.push(cg);
    if (space.k !== 'void') ranges.push({ from: tri, to: tri + count, space });
    tri += count;
    if (space.k === 'closed') {
      const block = kit.prism(space.p[0], 0.03, WALL_HEIGHT * 0.96, { side: kit.mat.flat('#fff'), top: null });
      block.traverse((o) => { if (o.isMesh) solid.push(colored(o.geometry, kit.shade(PLAN.closed, -0.04))); });
    }
  }
  let spacesMesh = null;
  if (parts.length) {
    spacesMesh = new THREE.Mesh(mergeGeometries(parts), material('plan'));
    spacesMesh.receiveShadow = true;
    spacesMesh.name = 'spaces';
    spacesMesh.userData.ranges = ranges;
    group.add(spacesMesh);
  }
  if (solid.length) {
    const m = new THREE.Mesh(mergeGeometries(solid), material('plan'));
    m.name = 'closed';
    group.add(m);
  }

  // walls, with glazing where the map records windows
  const wallBuilder = new Builder();
  const walls = outerWalls(floor);
  drawWalls(wallBuilder, walls);
  drawWindows(wallBuilder, floor.windows || [], walls);
  if (!wallBuilder.empty) {
    const walls = new THREE.Mesh(wallBuilder.geometry(), material('plan'));
    walls.receiveShadow = true;
    walls.name = 'walls';
    group.add(walls);
  }

  // doors, stairs, lifts and openings in the floor
  const fit = new Builder();
  drawDoors(fit, doors);
  for (const r of stairs) drawStairs(fit, r, !isTop, r.free ? false : undefined);
  for (const r of lifts) drawLift(fit, r);
  for (const space of floor.spaces) if (space.k === 'void' && index > 0) drawVoid(fit, space, open.has(space));
  if (!fit.empty) group.add(fit.mesh('fittings'));

  // labels
  const labels = [];
  for (const space of floor.spaces) {
    if (!space.n || space.k === 'void') continue;
    if (roles.get(space.id) === 'lift') continue; // the lift icon marks it
    labels.push({ kind: space.k === 'bath' ? 'amenity' : 'room', text: space.n, x: space.c[0], z: space.c[1], y: space.k === 'closed' ? WALL_HEIGHT : 0.2, weight: space.a, space });
  }
  for (const poi of floor.pois) labels.push({ kind: 'poi', text: poi.n, x: poi.at[0], z: poi.at[1], y: 0.2, weight: 4000 });
  const seen = [];
  for (const c of floor.conns) {
    if (stray.has(c)) continue;
    if (seen.some((s) => s.t === c.t && Math.hypot(s.at[0] - c.at[0], s.at[1] - c.at[1]) < 4)) continue;
    seen.push(c);
    labels.push({ kind: 'icon', icon: c.t, text: c.t === 'lift' ? 'Lift' : 'Stairs', x: c.at[0], z: c.at[1], y: WALL_HEIGHT + 0.1, weight: 150 });
  }

  const spaceAt = (faceIndex) => ranges.find((r) => faceIndex >= r.from && faceIndex < r.to)?.space || null;
  return { group, spacesMesh, spaceAt, labels, floor };
}

/** A glowing copy of one room, for the selected or hovered state. */
export function buildHighlight(space, opacity = 0.55) {
  const group = new THREE.Group();
  const g = polyGeometry(space.p, 0.07);
  if (g) {
    const fill = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PLAN.highlight, transparent: true, opacity, depthWrite: false }));
    group.add(fill);
  }
  const pts = kit.toPts(space.p[0]);
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x, WALL_HEIGHT + 0.12, z))),
    new THREE.LineBasicMaterial({ color: PLAN.highlight }),
  );
  group.add(line);
  return group;
}
