// Things drawn on a floor plan that are not rooms or walls: the indoor
// athletics track in the arena hall, and the furniture that tells a few
// special rooms apart (canteen tables, library stacks, theatre seating, the
// warm-up track). Only rooms whose name says what they are get anything.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as kit from './kit.js';
import { Builder, ringsOf, inSpace, boundingRect, fitRect, spaceAtPoint, nearestWall, doorInfo } from './interiors.js';

const FURNITURE = {
  table: '#c5ccd4',
  tableTop: '#e9ecef',
  bench: '#8fa0b3',
  stack: '#b9c3cd',
  stackTop: '#8a98a7',
  seat: '#5d7391',
  seatTop: '#8196b3',
  podium: '#d5dade',
  track: '#5b8fc2',
  line: '#ffffff',
};

/** Closed stadium outline: two straights joined by two half circles. */
function oval(straight, radius, segments = 18) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const a = -Math.PI / 2 + (i / segments) * Math.PI;
    pts.push([straight / 2 + Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  for (let i = 0; i <= segments; i++) {
    const a = Math.PI / 2 + (i / segments) * Math.PI;
    pts.push([-straight / 2 + Math.cos(a) * radius, Math.sin(a) * radius]);
  }
  return pts;
}

function flatMesh(geoms, color) {
  const mesh = new THREE.Mesh(mergeGeometries(geoms.map((g) => { g.deleteAttribute('uv'); return g; })), new THREE.MeshLambertMaterial({ color }));
  mesh.receiveShadow = true;
  mesh.raycast = () => {}; // clicks go through to the room underneath
  return mesh;
}

/** A 200 m track: 46 m straights, 17.2 m inner radius, six 1 m lanes. */
export const TRACK = { STRAIGHT: 46, INNER: 17.2, LANES: 6, LANE: 1, APRON: 2.2, SPRINT_LANE: 1.22 };

/** Where the track lies in the arena hall: a frame along the hall, centred on the oval. */
export function trackFrame(building) {
  const hall = [...building.floors[0].spaces].sort((a, b) => b.a - a.a)[0];
  if (!hall) return null;
  // the hall's long axis, from its longest wall
  const pts = kit.toPts(hall.p[0]);
  let best = 0, angle = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > best) { best = len; angle = Math.atan2(b[1] - a[1], b[0] - a[0]); }
  }
  if (Math.abs(angle) > Math.PI / 2) angle += Math.PI;
  const bounds = kit.ringBounds(pts);
  return kit.frame([bounds.cx - 5, bounds.cz + 1], angle);
}

function arenaTrack(building) {
  const f = trackFrame(building);
  if (!f) return null;
  const place = (ring) => ring.map(([u, v]) => f.w(u, v));
  const ring = (straight, radius, y, hole) => kit.cap(place(oval(straight, radius)), y, kit.mat.flat('#fff'), { holes: hole ? [place(oval(straight, hole))] : [] }).geometry;

  const { STRAIGHT, INNER, LANES, LANE } = TRACK;
  const group = new THREE.Group();
  group.add(flatMesh([ring(STRAIGHT, INNER + LANES * LANE + 2.2, 0.035)], '#aeb9c4')); // apron
  group.add(flatMesh([ring(STRAIGHT, INNER + LANES * LANE, 0.045, INNER)], '#5b8fc2')); // track
  group.add(flatMesh([ring(STRAIGHT, INNER, 0.04)], '#c5cdd4')); // infield
  const lines = [];
  for (let i = 0; i <= LANES; i++) lines.push(ring(STRAIGHT, INNER + i * LANE + 0.04, 0.055, INNER + i * LANE - 0.04));
  // sprint straight down the middle of the infield: eight lanes, 60 m plus run-off
  const sprint = (u0, u1, v0, v1, y) => kit.cap([f.w(u0, v0), f.w(u1, v0), f.w(u1, v1), f.w(u0, v1)], y, kit.mat.flat('#fff')).geometry;
  const SL = 1.22, half = (8 * SL) / 2, len = STRAIGHT + INNER * 1.2;
  group.add(flatMesh([sprint(-len / 2, len / 2, -half, half, 0.05)], '#5b8fc2'));
  for (let i = 0; i <= 8; i++) lines.push(sprint(-len / 2, len / 2, -half + i * SL - 0.04, -half + i * SL + 0.04, 0.06));
  group.add(flatMesh(lines, '#ffffff'));
  return group;
}

/**
 * Places in a room where a piece of furniture of the given half size fits:
 * a grid square to the room's long side, kept clear of walls, doors, stairs
 * and any smaller room drawn inside this one.
 */
function spots(floor, space, doors, { pitchU, pitchV, halfU, halfV, clear = 0.5 }) {
  const rect = boundingRect(ringsOf(space)[0]);
  if (!rect) return [];
  const { ux, uz } = rect;
  const vx = -uz, vz = ux;
  const near = doors.filter((d) => d.plus === space || d.minus === space);
  const out = [];
  const nu = Math.floor((rect.hu * 2) / pitchU), nv = Math.floor((rect.hv * 2) / pitchV);
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const u = (i - (nu - 1) / 2) * pitchU, v = (j - (nv - 1) / 2) * pitchV;
      const cx = rect.cx + ux * u + vx * v, cz = rect.cz + uz * u + vz * v;
      let ok = true;
      for (const [su, sv] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = cx + ux * (halfU + clear) * su + vx * (halfV + clear) * sv;
        const z = cz + uz * (halfU + clear) * su + vz * (halfV + clear) * sv;
        if (!inSpace(x, z, space) || spaceAtPoint(floor, x, z) !== space) { ok = false; break; }
      }
      if (!ok) continue;
      if (nearestWall(floor, cx, cz, Math.max(halfU, halfV) + 0.25)) continue;
      if (near.some((d) => Math.hypot(d.mx - cx, d.mz - cz) < 2.4)) continue;
      if (floor.conns.some((c) => Math.hypot(c.at[0] - cx, c.at[1] - cz) < 4)) continue;
      out.push({ cx, cz, ux, uz });
    }
  }
  return out;
}

function tables(b, floor, space, doors) {
  for (const { cx, cz, ux, uz } of spots(floor, space, doors, { pitchU: 3.1, pitchV: 2.9, halfU: 0.8, halfV: 0.85 })) {
    const vx = -uz, vz = ux;
    b.box(cx, cz, ux, uz, 0.8, 0.38, 0.03, 0.74, FURNITURE.table, FURNITURE.tableTop);
    for (const s of [-1, 1]) b.box(cx + vx * 0.66 * s, cz + vz * 0.66 * s, ux, uz, 0.8, 0.15, 0.03, 0.45, FURNITURE.bench, FURNITURE.bench);
  }
}

function stacks(b, floor, space, doors) {
  // bookshelves: long, narrow and head high, in ranks across the room
  for (const { cx, cz, ux, uz } of spots(floor, space, doors, { pitchU: 2.0, pitchV: 6.6, halfU: 0.3, halfV: 2.6, clear: 0.45 })) {
    b.box(cx, cz, ux, uz, 0.3, 2.6, 0.03, 1.9, FURNITURE.stack, FURNITURE.stackTop);
  }
}

function seating(b, floor, space, doors) {
  // raked rows facing the end of the room away from its doors
  const rect = boundingRect(ringsOf(space)[0]);
  if (!rect) return;
  let { ux, uz } = rect;
  const mine = doors.filter((d) => d.plus === space || d.minus === space);
  if (mine.length) {
    const mean = mine.reduce((sum, d) => sum + (d.mx - rect.cx) * ux + (d.mz - rect.cz) * uz, 0) / mine.length;
    if (mean < 0) { ux = -ux; uz = -uz; } // u now points from the front to the back (door) end
  }
  const vx = -uz, vz = ux;
  const inside = (x, z) => inSpace(x, z, space) && spaceAtPoint(floor, x, z) === space;
  const PITCH = 0.95, SEAT = 0.58;
  let row = 0;
  for (let u = -rect.hu + 3.4; u < rect.hu - 0.9; u += PITCH, row++) {
    const top = Math.min(2.3, 0.44 + row * 0.13);
    for (let v = -rect.hv + 0.6; v < rect.hv - 0.6; v += SEAT) {
      if (Math.abs(v) < 0.62) continue; // centre aisle
      const cx = rect.cx + ux * u + vx * v, cz = rect.cz + uz * u + vz * v;
      let ok = true;
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        if (!inside(cx + ux * 0.6 * su + vx * 0.5 * sv, cz + uz * 0.6 * su + vz * 0.5 * sv)) { ok = false; break; }
      }
      if (ok) b.box(cx, cz, ux, uz, 0.3, SEAT / 2 - 0.04, 0.03, top, FURNITURE.seat, FURNITURE.seatTop);
    }
  }
  // the lecturer's bench at the front
  const fu = -rect.hu + 1.7;
  const half = Math.min(2.2, rect.hv * 0.45);
  const fx = rect.cx + ux * fu, fz = rect.cz + uz * fu;
  if (inside(fx + vx * half, fz + vz * half) && inside(fx - vx * half, fz - vz * half)) {
    b.box(fx, fz, ux, uz, 0.35, half, 0.03, 0.95, FURNITURE.podium, FURNITURE.tableTop);
  }
}

/** The biggest rectangle that runs along one of a room's long walls: for rooms that are a bent strip. */
function stripRect(space) {
  const ring = ringsOf(space)[0];
  const edges = ring.map((a, i) => { const c = ring[(i + 1) % ring.length]; return { a, c, len: Math.hypot(c[0] - a[0], c[1] - a[1]) }; })
    .sort((p, q) => q.len - p.len).slice(0, 4);
  let best = null;
  for (const { a, c, len } of edges) {
    if (len < 8) continue;
    const ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len;
    let nx = -uz, nz = ux;
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    if (!inSpace(mx + nx * 0.6, mz + nz * 0.6, space)) { nx = -nx; nz = -nz; }
    const hu = len / 2 - 0.6;
    const inside = (depth) => {
      for (let t = -1; t <= 1.001; t += 0.125) {
        for (const d of [0.4, depth / 2, depth]) if (!inSpace(mx + ux * hu * t + nx * d, mz + uz * hu * t + nz * d, space)) return false;
      }
      return true;
    };
    let depth = 0;
    for (let d = 1.5; d <= 14; d += 0.5) { if (inside(d)) depth = d; else break; }
    if (depth && (!best || hu * depth > best.area)) {
      best = { area: hu * depth, cx: mx + nx * (0.4 + depth) / 2, cz: mz + nz * (0.4 + depth) / 2, ux, uz, hu, hv: (depth - 0.4) / 2 };
    }
  }
  return best;
}

function lanes(b, floor, space) {
  // sprint lanes down the length of the warm-up track
  const r = fitRect(space, 0.6) || stripRect(space);
  if (!r) return;
  const LANE = 1.22;
  const n = Math.max(2, Math.min(6, Math.floor((r.hv * 2) / LANE)));
  const half = Math.min(r.hv, (n * LANE) / 2);
  const vx = -r.uz, vz = r.ux;
  const end = (s, v) => [r.cx + r.ux * r.hu * s + vx * v, r.cz + r.uz * r.hu * s + vz * v];
  const [a, c] = [end(-1, 0), end(1, 0)];
  b.strip(a[0], a[1], c[0], c[1], half * 2, 0.045, FURNITURE.track);
  for (let i = 0; i <= n; i++) {
    const v = -half + (i * half * 2) / n;
    const [p, q] = [end(-1, v), end(1, v)];
    b.strip(p[0], p[1], q[0], q[1], 0.07, 0.055, FURNITURE.line);
  }
}

const FEATURES = [
  { test: /canteen|caf[eé]|restaurant/i, draw: tables },
  { test: /^library$/i, draw: stacks },
  { test: /theatre/i, draw: seating },
  { test: /warm up track/i, draw: lanes },
];

/** Extra drawing for one floor of one building, or null. */
export function decorFor(building, index) {
  const floor = building.floors[index];
  const group = new THREE.Group();
  group.name = `${building.id}-decor-${index}`;
  if (building.id === 'arena' && index === 0) {
    const track = arenaTrack(building);
    if (track) group.add(track);
  }
  const b = new Builder();
  let doors = null;
  for (const space of floor.spaces) {
    if (!space.n || space.k === 'void' || space.k === 'closed' || space.k === 'bath' || space.a < 14) continue;
    const feature = FEATURES.find((f) => f.test.test(space.n));
    if (!feature) continue;
    doors ||= doorInfo(floor);
    feature.draw(b, floor, space, doors);
  }
  if (!b.empty) group.add(b.mesh('furniture'));
  return group.children.length ? group : null;
}
