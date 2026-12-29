// Builds the furniture and fittings of the rooms in use: boxes, poles and
// pictures collected into a few meshes, so a whole room costs a handful of draws.

import * as THREE from 'three';
import { piece, sheet } from './art.js';

const cache = new Map();
const rgb = (hex) => {
  let c = cache.get(hex);
  if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; cache.set(hex, c); }
  return c;
};

// shared materials: indoors nothing is lit (as in inside.js); outdoors the sun lights everything
const materials = new Map();
/** How brightly outdoor banners glow by themselves (0 by day). */
export const glow = { value: 0 };
export const litArt = [];
export function material(kind, name, owner = '') {
  const key = `${kind}|${name || ''}|${owner}`; // each building has its own: the doors draw one inside at a time
  if (!materials.has(key)) {
    let m;
    if (kind === 'in') m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    else if (kind === 'in-art') m = new THREE.MeshBasicMaterial({ map: sheet(name), side: THREE.DoubleSide, alphaTest: 0.5 }); // some pictures are cut out: lettering on a wall
    else if (kind === 'out') m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    else if (kind === 'out-art') { m = new THREE.MeshLambertMaterial({ map: sheet(name), emissive: '#ffffff', emissiveMap: sheet(name), emissiveIntensity: glow.value, side: THREE.DoubleSide }); litArt.push(m); }
    else if (kind === 'shade') m = new THREE.MeshBasicMaterial({ color: '#18243c', transparent: true, opacity: 0.16, depthWrite: false });
    materials.set(key, m);
  }
  return materials.get(key);
}

const D = new THREE.Vector3();

export class Build {
  /** lit: outdoors, with normals for the sun. Otherwise the shading is baked in, as in inside.js. */
  constructor({ lit = false, owner = '' } = {}) {
    this.lit = lit;
    this.owner = owner;
    this.plain = { pos: [], col: [], nor: [] };
    this.art = new Map();
    this.shade = [];
    this.move(0, 0, 0, 0);
  }

  /** What follows stands at (x, y, z) and faces along `yaw` (0 faces +z, south). */
  move(x, y, z, yaw = 0) {
    this.x = x; this.y = y; this.z = z;
    this.c = Math.cos(yaw); this.s = Math.sin(yaw);
    this.yaw = yaw;
    return this;
  }

  /** A point of the piece (x to its right as seen from the front... +x, up, towards the front) in the world. */
  at(x, y, z) { return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c]; }

  #tri(a, b, c, col, k, to, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    D.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize();
    const shade = this.lit ? 1 : Math.abs(D.y) > 0.7 ? 1 : 0.85 + 0.13 * Math.abs(D.x * 0.45 + D.z * 0.89);
    [a, b, c].forEach((p, i) => {
      to.pos.push(p[0], p[1], p[2]);
      if (this.lit) to.nor.push(D.x, D.y, D.z);
      if (uv) to.uv.push(uv[i][0], uv[i][1]); else to.col.push(col[0] * shade * k, col[1] * shade * k, col[2] * shade * k);
    });
  }

  /** A flat four-sided face, corners in the piece's own frame, anticlockwise as seen. */
  quad(a, b, c, d, hex, k = 1) {
    const [A, B, C, E] = [a, b, c, d].map((p) => this.at(...p));
    const col = rgb(hex);
    this.#tri(A, B, C, col, k, this.plain); this.#tri(A, C, E, col, k, this.plain);
  }
  tri(a, b, c, hex, k = 1) { this.#tri(this.at(...a), this.at(...b), this.at(...c), rgb(hex), k, this.plain); }

  /** A box: centre (x, z), base y, width, height, depth. */
  box(x, y, z, w, h, d, hex, { top = hex, bottom = false, k = 1 } = {}) {
    const x0 = x - w / 2, x1 = x + w / 2, y1 = y + h, z0 = z - d / 2, z1 = z + d / 2;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], hex, k);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], hex, k);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], hex, k);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], hex, k);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, k);
    if (bottom) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], hex, k * 0.8);
  }

  /** A round post or drum standing at (x, z): radius r0 at the base, r1 at the top. */
  post(x, y, z, r0, r1, h, hex, { n = 10, cap = true } = {}) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
      const k = this.lit ? 1 : 0.88 + 0.12 * Math.cos((a + b) / 2 - 0.7);
      this.quad([x + Math.sin(a) * r0, y, z + Math.cos(a) * r0], [x + Math.sin(b) * r0, y, z + Math.cos(b) * r0], [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1], hex, k);
      if (cap) this.tri([x, y + h, z], [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1], [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], hex);
    }
  }

  /** A straight member between two points of the piece, square in section. */
  beam(a, b, w, hex) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize();
    const s = new THREE.Vector3(0, 1, 0).cross(d);
    if (s.lengthSq() < 1e-6) s.set(1, 0, 0);
    s.normalize().multiplyScalar(w / 2);
    const t = d.clone().cross(s).normalize().multiplyScalar(w / 2);
    const c = (p, i, j) => [p.x + s.x * i + t.x * j, p.y + s.y * i + t.y * j, p.z + s.z * i + t.z * j];
    for (const [i, j, k, l] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) this.quad(c(A, i, j), c(B, i, j), c(B, k, l), c(A, k, l), hex);
  }

  /** A ball. */
  ball(x, y, z, r, hex, { n = 8, m = 5 } = {}) {
    const p = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI; return [x + r * Math.sin(b) * Math.sin(a), y + r * Math.cos(b), z + r * Math.sin(b) * Math.cos(a)]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) this.quad(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), hex, this.lit ? 1 : 1.04 - 0.05 * j);
  }

  /** A picture across four corners of the piece's frame: bottom left, bottom right, top right, top left. */
  picture(name, a, b, c, d) {
    const q = piece(name);
    if (!this.art.has(q.sheet)) this.art.set(q.sheet, { pos: [], uv: [], nor: [] });
    const to = this.art.get(q.sheet);
    const [A, B, C, E] = [a, b, c, d].map((p) => this.at(...p));
    this.#tri(A, B, C, null, 1, to, [[q.u0, q.v0], [q.u1, q.v0], [q.u1, q.v1]]);
    this.#tri(A, C, E, null, 1, to, [[q.u0, q.v0], [q.u1, q.v1], [q.u0, q.v1]]);
  }
  /** A picture standing upright, facing the front: the middle of its foot at (x, y, z), `w` wide. Gives its height. */
  poster(name, x, y, z, w, h = w * piece(name).ratio) {
    this.picture(name, [x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]);
    return h;
  }

  /** A soft dark patch on the floor, under something standing on it. */
  shadow(x, z, w, d, y = 0.015) {
    if (this.lit) return; // the sun casts the real one
    const [a, b, c, e] = [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]].map((p) => this.at(...p));
    this.shade.push(...a, ...b, ...c, ...a, ...c, ...e);
  }

  /** The finished meshes. */
  meshes(name) {
    const out = [];
    const make = (p, mat, part) => {
      if (!p.pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      if (p.col) g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
      if (p.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      if (this.lit) g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3));
      const m = new THREE.Mesh(g, mat);
      m.name = `${name}-${part}`;
      m.raycast = () => {};
      if (this.lit) m.castShadow = m.receiveShadow = true;
      out.push(m);
    };
    make(this.plain, material(this.lit ? 'out' : 'in', '', this.owner), 'things');
    for (const [s, p] of this.art) make(p, material(this.lit ? 'out-art' : 'in-art', s, this.owner), s);
    if (this.shade.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.shade, 3));
      const m = new THREE.Mesh(g, material('shade', '', this.owner));
      m.name = `${name}-shade`;
      m.raycast = () => {};
      out.push(m);
    }
    return out;
  }
}
