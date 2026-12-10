// Checks the walking route against the ground it is drawn on.
//
//   node scripts/check-route.mjs
//
// The route is the same smooth curve the walk-through follows. Every 25 cm of
// it must be
//   - on a footpath, a paved area, the service track or a zebra crossing,
//   - never on a carriageway away from a zebra crossing,
//   - at least 2.5 m from every building footprint (less only inside the
//     NARROW stretches listed in src/route.js),
//   - clear of every tree, railing, fence, hedge, planting bed, bollard, bike
//     stand and shelter (1 m, more for low tree crowns and hedges).
// Exits with code 1 when anything fails.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CatmullRomCurve3, Vector3 } from 'three';
import { ROUTE, STOPS, NARROW } from '../src/route.js';
import * as G from '../src/campus-ground-data.js';

const FOOTPRINT_CLEAR = 2.5;
const STEP = 0.25;
const EDGE = 0.3; // how far a sample may stray past the edge of a path

const campus = JSON.parse(readFileSync(fileURLToPath(new URL('../public/data/campus.json', import.meta.url)), 'utf8'));
const footprints = campus.buildings.flatMap((b) => b.floors[0].outline.map((poly) => {
  const ring = [];
  for (let i = 0; i < poly[0].length; i += 2) ring.push([poly[0][i], poly[0][i + 1]]);
  return { id: b.id, ring };
}));

const segDist = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
const lineDist = (x, z, pts) => { let d = Infinity; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, z, pts[i], pts[i + 1])); return d; };
const ringDist = (x, z, ring) => lineDist(x, z, [...ring, ring[0]]);
const inRing = (x, z, ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
};

// ---- surfaces ----
const onZebra = (x, z) => G.ZEBRAS.some((zb) => {
  const l = Math.hypot(...zb.dir), ux = zb.dir[0] / l, uz = zb.dir[1] / l;
  const s = (x - zb.at[0]) * ux + (z - zb.at[1]) * uz, t = (x - zb.at[0]) * uz - (z - zb.at[1]) * ux;
  return Math.abs(s) <= zb.l / 2 + EDGE && Math.abs(t) <= zb.w / 2 + 0.6;
});
const onRoad = (x, z) =>
  G.ROADS.some((r) => lineDist(x, z, r.p) < r.w / 2 - 0.05) ||
  G.ROUNDABOUTS.some((rb) => Math.hypot(x - rb.at[0], z - rb.at[1]) < rb.r - 0.05);
const onWalkway = (x, z) =>
  G.FOOTPATHS.some((f) => lineDist(x, z, f.p) <= f.w / 2 + EDGE) ||
  G.TRACKS.some((t) => lineDist(x, z, t.p) <= t.w / 2 + EDGE) ||
  [...G.PAVING, ...G.BRICK, ...G.SLABS, ...G.CONCRETE].some((p) => inRing(x, z, p) || ringDist(x, z, p) <= EDGE) ||
  G.DISCS.some((d) => Math.hypot(x - d.at[0], z - d.at[1]) <= d.r + EDGE);

// ---- the curve, exactly as src/walk.js builds it ----
const curve = new CatmullRomCurve3(ROUTE.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
const length = curve.getLength();
const n = Math.ceil(length / STEP);
const samples = curve.getSpacedPoints(n).map((p, i) => ({ x: p.x, z: p.z, s: (i / n) * length }));

const { points, lines, rings } = G.obstacles();
const problems = [];
const worst = { footprint: { d: Infinity }, obstacle: { d: Infinity }, narrow: NARROW.map(() => ({ d: Infinity })) };
const note = (kind, s, x, z, text) => {
  const last = problems[problems.length - 1];
  if (last && last.kind === kind && s - last.to < 1.5) { last.to = s; return; }
  problems.push({ kind, from: s, to: s, x, z, text });
};

for (const { x, z, s } of samples) {
  // surface
  if (!onZebra(x, z)) {
    if (onRoad(x, z)) note('road', s, x, z, 'on the carriageway away from a zebra crossing');
    else if (!onWalkway(x, z)) note('surface', s, x, z, 'not on a footpath, paved area or crossing');
  }
  // buildings
  const zone = NARROW.findIndex((nz) => inRing(x, z, nz.ring));
  const need = zone >= 0 ? NARROW[zone].clear : FOOTPRINT_CLEAR;
  for (const f of footprints) {
    const d = inRing(x, z, f.ring) ? 0 : ringDist(x, z, f.ring);
    if (zone >= 0) { if (d < worst.narrow[zone].d) worst.narrow[zone] = { d, x, z, what: f.id }; }
    else if (d < worst.footprint.d) worst.footprint = { d, x, z, what: f.id };
    if (d < need) note(`building:${f.id}`, s, x, z, `${d.toFixed(2)} m from the ${f.id} footprint (needs ${need} m)`);
  }
  // obstacles
  const hit = (d, need2, what, key) => {
    if (d - need2 < worst.obstacle.d) worst.obstacle = { d: d - need2, x, z, what, gap: d };
    if (d < need2) note(`obstacle:${key}`, s, x, z, `${d.toFixed(2)} m from a ${what} (needs ${need2.toFixed(2)} m)`);
  };
  points.forEach((o, i) => hit(Math.hypot(x - o.at[0], z - o.at[1]), o.r, o.what, `p${i}`));
  lines.forEach((o, i) => hit(lineDist(x, z, o.p), o.r, o.what, `l${i}`));
  rings.forEach((o, i) => hit(inRing(x, z, o.p) ? 0 : ringDist(x, z, o.p), o.r, o.what, `r${i}`));
}

// ---- the ground data itself: nothing planted or built where it cannot be ----
for (const [x, z] of G.treeSpots()) {
  const f = footprints.find((fp) => inRing(x, z, fp.ring) || ringDist(x, z, fp.ring) < 1);
  if (f) problems.push({ kind: 'data', from: 0, to: 0, x, z, text: `a traced tree stands in or against the ${f.id} footprint` });
  if (onRoad(x, z) || G.ASPHALT.some((a) => inRing(x, z, a))) problems.push({ kind: 'data', from: 0, to: 0, x, z, text: 'a traced tree stands on asphalt' });
}
for (const r of G.RAILINGS) {
  for (const f of G.FOOTPATHS) {
    for (let i = 0; i < f.p.length - 1; i++) for (let k = 0; k < r.p.length - 1; k++) {
      const o2 = (p, q, c) => (q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0]);
      const [a, b, c, d] = [f.p[i], f.p[i + 1], r.p[k], r.p[k + 1]];
      if (o2(a, b, c) * o2(a, b, d) < 0 && o2(c, d, a) * o2(c, d, b) < 0) problems.push({ kind: 'data', from: 0, to: 0, x: c[0], z: c[1], text: 'a railing runs across a footpath' });
    }
  }
}

// ---- stops ----
const stopLines = STOPS.map((st) => {
  let best = samples[0], bd = Infinity;
  for (const p of samples) { const d = Math.hypot(p.x - st.at[0], p.z - st.at[1]); if (d < bd) { bd = d; best = p; } }
  if (bd > 0.5) problems.push({ kind: 'stop', from: best.s, to: best.s, x: st.at[0], z: st.at[1], text: `stop "${st.name}" is ${bd.toFixed(2)} m off the route` });
  return `  ${best.s.toFixed(0).padStart(4)} m  ${st.name}`;
});

const f2 = (v) => v.toFixed(2);
console.log(`route: ${ROUTE.length} points, ${length.toFixed(0)} m, checked every ${STEP} m (${samples.length} samples)`);
console.log(`against: ${footprints.length} building footprints, ${points.length} trees and posts, ${lines.length} railings, fences and hedges, ${rings.length} beds and shelters`);
console.log('stops:');
console.log(stopLines.join('\n'));
console.log(`closest to a building: ${f2(worst.footprint.d)} m (${worst.footprint.what}) at ${f2(worst.footprint.x)}, ${f2(worst.footprint.z)}`);
NARROW.forEach((nz, i) => {
  if (worst.narrow[i].d < Infinity) console.log(`closest inside "${nz.name}": ${f2(worst.narrow[i].d)} m (allowed ${nz.clear} m)`);
});
console.log(`tightest obstacle: ${worst.obstacle.what}, ${f2(worst.obstacle.gap)} m away, ${f2(worst.obstacle.d)} m to spare, at ${f2(worst.obstacle.x)}, ${f2(worst.obstacle.z)}`);
if (problems.length) {
  console.log(`\nFAIL: ${problems.length} problem${problems.length > 1 ? 's' : ''}`);
  for (const p of problems) console.log(`  ${p.from.toFixed(0)} to ${p.to.toFixed(0)} m, near ${f2(p.x)}, ${f2(p.z)}: ${p.text}`);
  process.exit(1);
}
console.log('\nOK: the route keeps to the footpaths and crossings and clears every building and obstacle');
