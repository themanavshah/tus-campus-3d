// Converts the OpenStreetMap extract (source/osm-campus.json, Overpass JSON) into
// public/data/context.json: the roads, car parks, grass, pitches, trees and
// neighbouring buildings drawn around the campus.
//
//   node scripts/build-context.mjs
//
// Map data (c) OpenStreetMap contributors, ODbL.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const campus = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'campus.json'), 'utf8'));
const osm = JSON.parse(readFileSync(join(ROOT, 'source', 'osm-campus.json'), 'utf8'));

const ORIGIN = campus.origin;
const K_LAT = 110574;
const K_LON = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const r1 = (n) => Math.round(n * 10) / 10;

// Everything outside this box (metres) is dropped.
const BOX = { x0: -560, x1: 760, z0: -420, z1: 560 };

const nodes = new Map();
const ways = new Map();
for (const e of osm.elements) {
  if (e.type === 'node') nodes.set(e.id, [r1((e.lon - ORIGIN.lon) * K_LON), r1(-(e.lat - ORIGIN.lat) * K_LAT)]);
  else if (e.type === 'way') {
    // the extract lists some ways twice, once without tags: keep the tagged copy
    const seen = ways.get(e.id);
    if (!seen || (!seen.tags && e.tags)) ways.set(e.id, e);
  }
}
const line = (way) => way.nodes.map((id) => nodes.get(id)).filter(Boolean);
const inBox = (pts) => pts.some(([x, z]) => x > BOX.x0 && x < BOX.x1 && z > BOX.z0 && z < BOX.z1);
const flat = (pts) => pts.flat();
const closed = (way) => way.nodes.length > 3 && way.nodes[0] === way.nodes.at(-1);
const ringOf = (way) => line(way).slice(0, -1);

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const xi = ring[i], zi = ring[i + 1], xj = ring[j], zj = ring[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const mapped = campus.buildings.flatMap((b) => b.floors.flatMap((f) => f.outline.map((poly) => poly[0])));
const mappedCentres = campus.buildings.map((b) => [(b.bounds[0] + b.bounds[2]) / 2, (b.bounds[1] + b.bounds[3]) / 2]);
const centroid = (pts) => {
  let x = 0, z = 0;
  for (const p of pts) { x += p[0]; z += p[1]; }
  return [x / pts.length, z / pts.length];
};
const overlapsMapped = (pts) => {
  const probes = [centroid(pts), ...pts];
  let hits = 0;
  for (const [x, z] of probes) if (mapped.some((ring) => pointInRing(x, z, ring))) hits++;
  if (hits / probes.length > 0.4) return true;
  // or a mapped building sits inside this outline
  const ring = pts.flat();
  return mappedCentres.some(([x, z]) => pointInRing(x, z, ring));
};

// Stitch multipolygon outer ways into rings.
function outerRings(rel) {
  const parts = rel.members.filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => ways.get(m.ref)).filter(Boolean).map((w) => [...w.nodes]);
  const rings = [];
  while (parts.length) {
    let cur = parts.pop();
    let grew = true;
    while (cur[0] !== cur.at(-1) && grew) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (p[0] === cur.at(-1)) cur = cur.concat(p.slice(1));
        else if (p.at(-1) === cur.at(-1)) cur = cur.concat([...p].reverse().slice(1));
        else if (p.at(-1) === cur[0]) cur = p.concat(cur.slice(1));
        else if (p[0] === cur[0]) cur = [...p].reverse().concat(cur.slice(1));
        else continue;
        parts.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (cur.length > 3 && cur[0] === cur.at(-1)) rings.push(cur.slice(0, -1).map((id) => nodes.get(id)).filter(Boolean));
  }
  return rings;
}

const ROAD_WIDTH = { secondary: 9, tertiary: 7.5, unclassified: 6.5, residential: 6, service: 5, track: 3, footway: 2.2, path: 2, cycleway: 2.4, pedestrian: 4, steps: 2 };
const out = { roads: [], paths: [], areas: [], buildings: [], trees: [], treeRows: [], water: [], hedges: [] };

function areaKind(t) {
  if (t.amenity === 'parking') return 'parking';
  if (t.leisure === 'pitch') return t.sport === 'soccer' || t.sport === 'gaelic_games' || t.sport === 'rugby_union' ? 'pitch' : t.sport === 'basketball' || t.sport === 'tennis' ? 'court' : 'pitch';
  if (t.leisure === 'track') return 'track';
  if (t.natural === 'wood' || t.landuse === 'forest') return 'wood';
  if (t.natural === 'scrub' || t.natural === 'wetland') return 'scrub';
  if (t.landuse === 'grass' || t.landuse === 'meadow' || t.landuse === 'farmland' || t.leisure === 'park' || t.landuse === 'recreation_ground' || t.landuse === 'village_green') return 'grass';
  return null;
}

for (const way of ways.values()) {
  const t = way.tags;
  if (!t) continue;
  const pts = line(way);
  if (pts.length < 2 || !inBox(pts)) continue;

  if (t.building && closed(way)) {
    const ring = ringOf(way);
    if (overlapsMapped(ring)) continue;
    const levels = Number(t['building:levels']) || 0;
    const kind = ['house', 'apartments', 'garage', 'shed', 'residential', 'detached', 'semidetached_house', 'terrace', 'bungalow'].includes(t.building) ? 'house'
      : ['university', 'college', 'school'].includes(t.building) ? 'campus'
      : ['retail', 'industrial', 'commercial', 'warehouse'].includes(t.building) ? 'big' : 'other';
    out.buildings.push({ k: kind, p: flat(ring), lv: levels, n: t.name || undefined });
    continue;
  }
  if (t.highway) {
    if (t.area === 'yes' && closed(way)) { out.areas.push({ k: 'paved', p: flat(ringOf(way)) }); continue; }
    const w = ROAD_WIDTH[t.highway];
    if (!w) continue;
    const isPath = ['footway', 'path', 'cycleway', 'pedestrian', 'steps'].includes(t.highway);
    const width = t.service === 'parking_aisle' ? 4.5 : w;
    (isPath ? out.paths : out.roads).push({ w: width, p: flat(pts), c: t.highway, n: t.name || undefined });
    continue;
  }
  if (t.leisure === 'track' && !closed(way)) { out.areas.push({ k: 'trackline', p: flat(pts) }); continue; }
  if (t.natural === 'tree_row') { out.treeRows.push(flat(pts)); continue; }
  if (t.barrier === 'hedge') { out.hedges.push(flat(pts)); continue; }
  if (t.waterway) { out.water.push(flat(pts)); continue; }
  const kind = areaKind(t);
  if (kind && closed(way)) out.areas.push({ k: kind, p: flat(ringOf(way)), sport: t.sport });
}

for (const rel of osm.elements) {
  if (rel.type !== 'relation' || !rel.tags) continue;
  const t = rel.tags;
  if (t.building) {
    for (const ring of outerRings(rel)) {
      if (!inBox(ring) || overlapsMapped(ring)) continue;
      const kind = ['university', 'college'].includes(t.building) ? 'campus' : ['house', 'apartments'].includes(t.building) ? 'house' : 'other';
      out.buildings.push({ k: kind, p: flat(ring), lv: Number(t['building:levels']) || 0, n: t.name || undefined });
    }
    continue;
  }
  const kind = areaKind(t);
  if (!kind) continue;
  for (const ring of outerRings(rel)) if (inBox(ring)) out.areas.push({ k: kind, p: flat(ring), sport: t.sport });
}

for (const e of osm.elements) {
  if (e.type === 'node' && e.tags?.natural === 'tree') {
    const p = nodes.get(e.id);
    if (inBox([p])) out.trees.push(p);
  }
}

out.box = BOX;
out.credit = 'Map data (c) OpenStreetMap contributors';
writeFileSync(join(ROOT, 'public', 'data', 'context.json'), JSON.stringify(out));
const count = (k) => out.areas.filter((a) => a.k === k).length;
console.log(`context.json  ${Math.round(JSON.stringify(out).length / 1024)} kB  roads ${out.roads.length}  paths ${out.paths.length}  buildings ${out.buildings.length} (campus ${out.buildings.filter((b) => b.k === 'campus').length})`);
console.log(`  parking ${count('parking')}  grass ${count('grass')}  pitch ${count('pitch')}  track ${count('track')}+${count('trackline')}  wood ${count('wood')}  scrub ${count('scrub')}  trees ${out.trees.length}  rows ${out.treeRows.length}`);
