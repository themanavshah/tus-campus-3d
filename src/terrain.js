// The ground levels of the campus (LiDAR, see scripts/build-terrain.mjs) and
// the draping that lays the flat map over them.
//
// The surface is a mesh of triangles: every grid square (5 m) is split along
// one diagonal and the height is linear on each half. Draping cuts every map
// triangle along the grid lines and those diagonals first, so each piece lies
// on exactly one terrain triangle. Layers that sat 2 cm apart on the flat map
// still sit exactly 2 cm apart on the slope: nothing sinks or shows through.

import * as THREE from 'three';

export async function loadTerrain(baseUrl) {
  const [meta, buffer] = await Promise.all([
    fetch(`${baseUrl}data/terrain.json`).then((r) => r.json()),
    fetch(`${baseUrl}data/terrain.bin`).then((r) => r.arrayBuffer()),
  ]);
  return createTerrain(meta, new Int16Array(buffer));
}

export function createTerrain(meta, grid) {
  const { x0, z0, step, cols, rows } = meta;
  const x1 = x0 + (cols - 1) * step, z1 = z0 + (rows - 1) * step;
  const h = (c, r) => grid[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))] / 100;

  /** Ground height in metres at a point (y = 0 is the Main Building's floor). */
  function heightAt(x, z) {
    const u = (x - x0) / step, v = (z - z0) / step;
    if (u <= 0 || v <= 0 || u >= cols - 1 || v >= rows - 1) return meta.far;
    const c = Math.floor(u), r = Math.floor(v), fx = u - c, fz = v - r;
    if (fx + fz <= 1) { const a = h(c, r); return a + fx * (h(c + 1, r) - a) + fz * (h(c, r + 1) - a); }
    const d = h(c + 1, r + 1);
    return d + (1 - fx) * (h(c, r + 1) - d) + (1 - fz) * (h(c + 1, r) - d);
  }

  /** A smooth surface normal, for shading the flat layers. */
  function normalAt(x, z, target) {
    const e = step;
    const dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e);
    return target.set(-dx, 1, -dz).normalize();
  }

  // ---------------------------------------------------------------- cutting
  // A polygon is an array of vertices; a vertex is a plain array of numbers
  // holding every attribute of the mesh in a row (position first). Only the
  // grid's own lines cut: land beyond the grid is one flat level.
  const EPS = 1e-6;
  const mix = (a, b, t) => { const m = new Array(a.length); for (let i = 0; i < a.length; i++) m[i] = a[i] + (b[i] - a[i]) * t; return m; };

  /** Cut a convex polygon along the parallel lines f(v) = k * step, k = 0 .. kMax. */
  function slice(poly, f, kMax, out) {
    let lo = Infinity, hi = -Infinity;
    const values = new Array(poly.length);
    for (let i = 0; i < poly.length; i++) { const s = f(poly[i]); values[i] = s; if (s < lo) lo = s; if (s > hi) hi = s; }
    let k = Math.max(0, Math.floor(lo / step + EPS) + 1);
    const last = Math.min(kMax, Math.ceil(hi / step - EPS) - 1);
    if (k > last) { out.push(poly); return; }
    let rest = poly, restValues = values;
    for (; k <= last; k++) {
      const at = k * step;
      const below = [], above = [], aboveValues = [];
      for (let i = 0; i < rest.length; i++) {
        const n = (i + 1) % rest.length;
        const a = rest[i], sa = restValues[i], sb = restValues[n];
        if (sa <= at + EPS) below.push(a);
        if (sa >= at - EPS) { above.push(a); aboveValues.push(sa); }
        if ((sa < at - EPS && sb > at + EPS) || (sa > at + EPS && sb < at - EPS)) {
          const m = mix(a, rest[n], (at - sa) / (sb - sa));
          below.push(m);
          above.push(m); aboveValues.push(at);
        }
      }
      if (below.length >= 3) out.push(below);
      rest = above; restValues = aboveValues;
      if (rest.length < 3) return;
    }
    out.push(rest);
  }
  const alongX = (v) => v[0] - x0, alongZ = (v) => v[2] - z0, alongDiagonal = (v) => v[0] - x0 + (v[2] - z0);
  const outside = (poly) => {
    let ax = Infinity, bx = -Infinity, az = Infinity, bz = -Infinity;
    for (const v of poly) { if (v[0] < ax) ax = v[0]; if (v[0] > bx) bx = v[0]; if (v[2] < az) az = v[2]; if (v[2] > bz) bz = v[2]; }
    return bx <= x0 + EPS || ax >= x1 - EPS || bz <= z0 + EPS || az >= z1 - EPS;
  };
  /** Cut one triangle into pieces that each lie on a single terrain triangle. */
  const sliceA = [], sliceB = [];
  function cut(triangle, out) {
    if (outside(triangle)) { out.push(triangle); return; }
    sliceA.length = 0; sliceB.length = 0;
    slice(triangle, alongX, cols - 1, sliceA);
    for (const p of sliceA) { if (outside(p)) out.push(p); else slice(p, alongZ, rows - 1, sliceB); }
    for (const p of sliceB) { if (outside(p)) out.push(p); else slice(p, alongDiagonal, cols + rows - 2, out); }
  }

  const normal = new THREE.Vector3();
  function drapeGeometry(source) {
    const geometry = source.index ? source.toNonIndexed() : source;
    const names = Object.keys(geometry.attributes).filter((n) => n !== 'position');
    const attrs = [geometry.getAttribute('position'), ...names.map((n) => geometry.getAttribute(n))];
    const width = attrs.reduce((n, a) => n + a.itemSize, 0);
    const normalAt0 = names.includes('normal') ? 3 + names.slice(0, names.indexOf('normal')).reduce((n, name) => n + geometry.getAttribute(name).itemSize, 0) : -1;
    const vertex = (i) => {
      const v = new Array(width);
      let o = 0;
      for (const a of attrs) for (let k = 0; k < a.itemSize; k++) v[o++] = a.getComponent(i, k);
      return v;
    };
    const lift = (v) => {
      if (v.lifted) return;
      v.lifted = true;
      // flat layers take the slope's shading; upright things keep their own
      if (normalAt0 >= 0 && v[normalAt0 + 1] > 0.99) { normalAt(v[0], v[2], normal); v[normalAt0] = normal.x; v[normalAt0 + 1] = normal.y; v[normalAt0 + 2] = normal.z; }
      v[1] += heightAt(v[0], v[2]);
    };
    const count = attrs[0].count;
    const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count, materialIndex: 0 }];
    // the result grows in one typed array, so nothing large is held twice
    let data = new Float32Array(Math.max(1024, count * width * 2));
    let used = 0;
    const emit = (v) => {
      if (used + width > data.length) { const bigger = new Float32Array(data.length * 2); bigger.set(data); data = bigger; }
      for (let n = 0; n < width; n++) data[used++] = v[n];
    };
    const outGroups = [];
    const pieces = [];
    for (const group of groups) {
      const from = used / width;
      for (let i = group.start; i < group.start + group.count; i += 3) {
        pieces.length = 0;
        cut([vertex(i), vertex(i + 1), vertex(i + 2)], pieces);
        for (const poly of pieces) {
          for (const v of poly) lift(v);
          for (let k = 1; k < poly.length - 1; k++) {
            const p = poly[0], q = poly[k], s = poly[k + 1];
            // drop slivers the cutting leaves behind
            const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = s[0] - p[0], vy = s[1] - p[1], vz = s[2] - p[2];
            const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
            if (cx * cx + cy * cy + cz * cz < 1e-10) continue;
            emit(p); emit(q); emit(s);
          }
        }
      }
      outGroups.push({ start: from, count: used / width - from, materialIndex: group.materialIndex });
    }
    const result = new THREE.BufferGeometry();
    const total = used / width;
    let o = 0;
    for (const [index, a] of attrs.entries()) {
      const array = new Float32Array(total * a.itemSize);
      for (let i = 0; i < total; i++) for (let k = 0; k < a.itemSize; k++) array[i * a.itemSize + k] = data[i * width + o + k];
      result.setAttribute(index === 0 ? 'position' : names[index - 1], new THREE.BufferAttribute(array, a.itemSize));
      o += a.itemSize;
    }
    if (geometry.groups.length) for (const g of outGroups) result.addGroup(g.start, g.count, g.materialIndex);
    result.userData = { ...source.userData };
    return result;
  }

  /**
   * Lay everything in a group over the ground. Meshes are cut along the
   * terrain and every vertex is raised by the ground height under it;
   * instanced things (trees, posts) are raised whole. The group is expected
   * to be modelled on a flat plane at y = 0, in world coordinates.
   */
  const matrix = new THREE.Matrix4();
  function drape(root) {
    root.updateMatrixWorld(true);
    const stats = { meshes: 0, before: 0, after: 0 };
    root.traverse((o) => {
      if (o.userData.noDrape) return;
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, matrix);
          matrix.premultiply(o.matrixWorld);
          matrix.elements[13] += heightAt(matrix.elements[12], matrix.elements[14]);
          o.setMatrixAt(i, matrix);
        }
        o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
        o.instanceMatrix.needsUpdate = true;
        o.computeBoundingSphere?.();
        o.frustumCulled = false;
        return;
      }
      if (!o.geometry?.getAttribute?.('position')) return;
      // bake any transform into the geometry: draping works in world x/z
      const identity = o.matrixWorld.elements.every((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) < 1e-9);
      let geometry = o.geometry;
      if (!identity) {
        geometry = geometry.clone().applyMatrix4(o.matrixWorld);
        o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      }
      if (o.isMesh) {
        stats.meshes++;
        stats.before += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
        const draped = drapeGeometry(geometry);
        stats.after += draped.getAttribute('position').count / 3;
        o.geometry.dispose();
        o.geometry = draped;
      } else {
        // lines and points: raise the vertices as they are
        const p = geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + heightAt(p.getX(i), p.getZ(i)));
        p.needsUpdate = true;
        o.geometry = geometry;
      }
      o.geometry.computeBoundingSphere();
      o.geometry.computeBoundingBox();
    });
    root.updateMatrixWorld(true);
    return stats;
  }

  return {
    meta,
    heightAt,
    normalAt,
    drape,
    /** The floor level of a mapped building. */
    level: (id) => meta.buildings[id] ?? 0,
  };
}
