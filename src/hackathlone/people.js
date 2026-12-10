// The people of the weekend: simple figures drawn in their hundreds. One shape
// for standing and walking, one for sitting; each person has their own shirt,
// skin, hair and trousers, and moves a little.

import * as THREE from 'three';

// which colour a part takes: the person's own (0 to 3) or a fixed one
const SKIN = 0, TOP = 1, LEGS = 2, HAIR = 3, FIXED = 4;
// parts that only some people have
const ALL = 0, LONG = 1, PACK = 2, ARM_DOWN = 3, ARM_UP = 4;

const time = { value: 0 };

class Figure {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.part = []; this.limb = []; this.only = []; }

  face(pts, norms, { part, hex = '#ffffff', limb = [0, 0], only = ALL }) {
    const c = new THREE.Color(part === FIXED ? hex : '#ffffff');
    for (const i of pts.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      this.pos.push(...pts[i]); this.nor.push(...norms[i]); this.col.push(c.r, c.g, c.b);
      this.part.push(part); this.limb.push(...limb); this.only.push(only);
    }
  }

  /** A soft tube through rings [x, y, z, rx, rz], open at both ends. */
  tube(rings, o, n = 7) {
    const at = (r, i) => { const a = (i / n) * Math.PI * 2; return [[r[0] + Math.sin(a) * r[3], r[1], r[2] + Math.cos(a) * r[4]], [Math.sin(a), 0, Math.cos(a)]]; };
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
      const up = rings[k + 1][1] >= rings[k][1];
      const [lo, hi] = up ? [rings[k], rings[k + 1]] : [rings[k + 1], rings[k]];
      const a = at(lo, i), b = at(lo, i + 1), c = at(hi, i + 1), d = at(hi, i);
      this.face([a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]], o);
    }
  }

  /** A limb through points [x, y, z, thickness], bending smoothly at each. */
  limbs(points, o, n = 5) {
    const P = points.map((p) => new THREE.Vector3(...p));
    const rings = P.map((p, k) => {
      const d = new THREE.Vector3();
      if (k > 0) d.add(p.clone().sub(P[k - 1]).normalize());
      if (k + 1 < P.length) d.add(P[k + 1].clone().sub(p).normalize());
      d.normalize();
      const s = new THREE.Vector3(1, 0, 0).cross(d);
      if (s.lengthSq() < 1e-4) s.set(0, 0, 1);
      s.normalize();
      const t = d.clone().cross(s).normalize(), r = points[k][3];
      return Array.from({ length: n + 1 }, (_, i) => {
        const a = (i / n) * Math.PI * 2, v = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a));
        return [p.clone().addScaledVector(v, r).toArray(), v.toArray()];
      });
    });
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < n; i++) {
      const q = [rings[k][i], rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i]];
      this.face(q.map((v) => v[0]), q.map((v) => v[1]), o);
    }
  }

  ball(x, y, z, rx, ry, rz, o, { n = 7, m = 5, keep = () => true } = {}) {
    const p = (i, j) => { const a = (i / n) * Math.PI * 2, b = (j / m) * Math.PI; const N = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)]; return [[x + rx * N[0], y + ry * N[1], z + rz * N[2]], N]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const q = [p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j)];
      const mid = [0, 1, 2].map((k) => (q[0][0][k] + q[1][0][k] + q[2][0][k] + q[3][0][k]) / 4);
      if (!keep(...mid)) continue;
      const v = j === 0 ? [q[0], q[1], q[2]] : j === m - 1 ? [q[1], q[2], q[3]] : q; // three corners at the top and the bottom
      this.face(v.map((c) => c[0]), v.map((c) => c[1]), o);
    }
  }

  box(x, y, z, w, h, d, o) {
    const X = [x - w / 2, x + w / 2], Y = [y, y + h], Z = [z - d / 2, z + d / 2];
    const f = (pts, n) => this.face(pts, [n, n, n, n], o);
    f([[X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]], [0, 0, 1]);
    f([[X[1], Y[0], Z[0]], [X[0], Y[0], Z[0]], [X[0], Y[1], Z[0]], [X[1], Y[1], Z[0]]], [0, 0, -1]);
    f([[X[1], Y[0], Z[1]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[1], Y[1], Z[1]]], [1, 0, 0]);
    f([[X[0], Y[0], Z[0]], [X[0], Y[0], Z[1]], [X[0], Y[1], Z[1]], [X[0], Y[1], Z[0]]], [-1, 0, 0]);
    f([[X[0], Y[1], Z[1]], [X[1], Y[1], Z[1]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]]], [0, 1, 0]);
  }

  geometry(lit) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    const col = lit ? this.col : this.col.map((c, i) => {
      const k = Math.floor(i / 3) * 3, nx = this.nor[k], ny = this.nor[k + 1], nz = this.nor[k + 2];
      return c * (0.8 + 0.16 * ny + 0.1 * Math.max(0, nz * 0.8 + nx * 0.4));
    });
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aLimb', new THREE.Float32BufferAttribute(this.limb, 2));
    g.setAttribute('aOnly', new THREE.Float32BufferAttribute(this.only, 1));
    return g;
  }
}

/** The top half, from the hips at height y, leaning forward by `lean`; the arms end at `hands`. */
function upper(f, y, lean, arms) {
  const z = (h) => lean * h; // how far forward at a height above the hips
  f.tube([[0, y - 0.02, z(-0.02), 0.168, 0.118], [0, y + 0.16, z(0.16), 0.15, 0.104], [0, y + 0.4, z(0.4), 0.172, 0.118], [0, y + 0.53, z(0.53), 0.15, 0.1], [0, y + 0.62, z(0.62), 0.058, 0.058]], { part: TOP }, 8);
  // the lanyard everyone wears
  const F = [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], blue = { part: FIXED, hex: '#0042a6' };
  const on = (x, h, d) => [x, y + h, z(h) + d];
  for (const s of [-1, 1]) {
    f.face([on(s * 0.092, 0.575, 0.066), on(s * 0.066, 0.58, 0.074), on(s * 0.03, 0.42, 0.124), on(s * 0.05, 0.42, 0.119)], F, blue);
    f.face([on(s * 0.05, 0.42, 0.119), on(s * 0.03, 0.42, 0.124), on(0.006, 0.27, 0.124), on(-0.006, 0.27, 0.124)], F, blue);
  }
  f.face([on(-0.045, 0.16, 0.126), on(0.045, 0.16, 0.126), on(0.045, 0.28, 0.13), on(-0.045, 0.28, 0.13)], F, { part: FIXED, hex: '#ffffff' });
  // neck, head and hair
  f.limbs([[0, y + 0.58, z(0.58), 0.052], [0, y + 0.69, z(0.7) + 0.005, 0.048]], { part: SKIN });
  const hy = y + 0.775, hz = z(0.78) + 0.012;
  f.ball(0, hy, hz, 0.084, 0.112, 0.098, { part: SKIN });
  for (const s of [-1, 1]) f.face([[s * 0.031 - 0.009, hy - 0.002, hz + 0.094], [s * 0.031 + 0.009, hy - 0.002, hz + 0.094], [s * 0.031 + 0.009, hy + 0.024, hz + 0.093], [s * 0.031 - 0.009, hy + 0.024, hz + 0.093]], F, { part: FIXED, hex: '#1a1716' });
  f.ball(0, hy + 0.02, hz - 0.012, 0.094, 0.11, 0.108, { part: HAIR }, { n: 8, keep: (x, yy, zz) => yy > hy + 0.045 || (zz < hz - 0.03 && yy > hy - 0.06) });
  f.tube([[0, hy - 0.24, hz - 0.085, 0.1, 0.035], [0, hy - 0.04, hz - 0.075, 0.1, 0.05], [0, hy + 0.04, hz - 0.06, 0.09, 0.05]], { part: HAIR, only: LONG }, 6);
  // a backpack
  f.box(0, y + 0.1, z(0.3) - 0.18, 0.3, 0.44, 0.17, { part: FIXED, hex: '#2b3342', only: PACK });
  for (const s of [-1, 1]) f.face([on(s * 0.08, 0.585, 0.05), on(s * 0.125, 0.57, 0.05), on(s * 0.15, 0.36, 0.07), on(s * 0.11, 0.36, 0.1)], F, { part: FIXED, hex: '#2b3342', only: PACK });
  for (const [s, elbow, hand, limb, only] of arms) {
    const S = [0.185, 0.52, z(0.52)], to = (k) => [s * (S[0] + (elbow[0] - S[0]) * k), y + S[1] + (elbow[1] - S[1]) * k, S[2] + (elbow[2] - S[2]) * k];
    // the sleeve starts inside the shoulder, so it slopes off the neck
    f.limbs([[s * 0.1, y + 0.565, z(0.565), 0.05], [s * S[0], y + S[1], S[2], 0.062], [...to(0.62), 0.054]], { part: TOP, limb, only });
    f.limbs([[...to(0.55), 0.042], [s * elbow[0], y + elbow[1], elbow[2], 0.04], [s * hand[0], y + hand[1], hand[2], 0.032]], { part: SKIN, limb, only });
    f.ball(s * hand[0], y + hand[1], hand[2], 0.042, 0.042, 0.042, { part: SKIN, limb, only }, { n: 4, m: 2 });
  }
}

function standing() {
  const f = new Figure();
  for (const s of [-1, 1]) {
    const limb = [s, 0.9];
    f.limbs([[s * 0.07, 0.93, 0, 0.07], [s * 0.083, 0.8, 0.004, 0.084], [s * 0.09, 0.48, 0.012, 0.064], [s * 0.096, 0.07, -0.012, 0.048]], { part: LEGS, limb });
    f.box(s * 0.098, 0, 0.035, 0.09, 0.085, 0.25, { part: FIXED, hex: '#e9ecf1', limb });
  }
  upper(f, 0.87, 0, [
    [-1, [0.25, 0.27, -0.02], [0.235, 0.03, 0.06], [1, 1.4], ALL],
    [1, [0.25, 0.27, -0.02], [0.235, 0.03, 0.06], [-1, 1.4], ARM_DOWN],
    [1, [0.3, 0.44, 0.18], [0.36, 0.68, 0.36], [0, 0], ARM_UP],
  ]);
  return f;
}
/** On a chair: hands on the table in front, or (watching) in the lap. */
function sitting(watching) {
  const f = new Figure();
  for (const s of [-1, 1]) {
    f.limbs([[s * 0.08, 0.52, -0.02, 0.074], [s * 0.11, 0.52, 0.42, 0.066], [s * 0.11, 0.07, 0.4, 0.048]], { part: LEGS });
    f.box(s * 0.11, 0, 0.45, 0.09, 0.085, 0.25, { part: FIXED, hex: '#e9ecf1' });
  }
  upper(f, 0.46, watching ? 0 : 0.12, [
    [-1, [0.25, 0.28, 0.14], watching ? [0.1, 0.18, 0.28] : [0.13, 0.31, 0.4], [0, 0], ALL],
    [1, [0.25, 0.28, 0.14], watching ? [0.1, 0.18, 0.28] : [0.13, 0.31, 0.4], [0, 0], ALL],
  ]);
  return f;
}

const shapes = {};
const shapeOf = (pose, lit) => (shapes[`${pose}${lit}`] ||= (pose === 'stand' ? standing() : sitting(pose === 'watch')).geometry(lit));

function peopleMaterial(lit) {
  const m = lit ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshBasicMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aPart; attribute vec2 aLimb; attribute float aOnly;
attribute vec3 iSkin; attribute vec3 iTop; attribute vec3 iLegs; attribute vec3 iHair; attribute vec4 iWay;
uniform float uTime;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
vColor.rgb *= aPart < 0.5 ? iSkin : aPart < 1.5 ? iTop : aPart < 2.5 ? iLegs : aPart < 3.5 ? iHair : vec3(1.0);`)
      // iWay: where in the swing they are, how far they swing, and a number holding what they have (1 long hair, 2 backpack, 4 arm up)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
float has = iWay.z; bool gone = (aOnly > 0.5 && aOnly < 1.5 && mod(has, 2.0) < 0.5) || (aOnly > 1.5 && aOnly < 2.5 && mod(floor(has / 2.0), 2.0) < 0.5)
  || (aOnly > 2.5 && aOnly < 3.5 && has > 3.5) || (aOnly > 3.5 && has < 3.5);
if (gone) transformed = vec3(0.0, 1.0, 0.0);
float swing = sin(uTime * 6.4 + iWay.x) * iWay.y * aLimb.x;
vec2 limb = transformed.yz - vec2(aLimb.y, 0.0);
if (aLimb.x != 0.0) transformed.yz = vec2(aLimb.y, 0.0) + vec2(limb.x * cos(swing) + limb.y * sin(swing), limb.y * cos(swing) - limb.x * sin(swing));
float lean = smoothstep(0.5, 1.7, transformed.y);
transformed.x += sin(uTime * 0.8 + iWay.x * 3.0) * 0.014 * lean;
transformed.z += sin(uTime * 1.1 + iWay.x * 5.0) * 0.010 * lean;`);
  };
  return m;
}
const materials = new Map();
const materialFor = (owner, lit) => {
  if (!materials.has(owner)) materials.set(owner, peopleMaterial(lit));
  return materials.get(owner);
};

const SKINS = ['#f3cfb3', '#e8b894', '#d39c74', '#b67b51', '#8d5a38', '#623c26', '#f0c9a8', '#c98f66'];
const HAIRS = ['#1d1612', '#2a1d15', '#4a3122', '#6f4a2c', '#a5743f', '#8a3f1f', '#17181c', '#c9a25e'];
const TROUSERS = ['#2b3a55', '#1d222b', '#39414f', '#4b5a72', '#6d6a63', '#22304a'];
export const TEES = { team: ['#9fd0f2'], guest: ['#f2dc3c'], warm: ['#23272f', '#3a4660', '#7b2f3a', '#2f5d50', '#e9e6df', '#5a4b86', '#c96f3b', '#b9c2cf', '#1f4b8f'] };

/** A crowd: people added one at a time, then drawn together. */
export class Crowd {
  constructor({ lit = false, owner = '', seed = 7 } = {}) { this.lit = lit; this.owner = owner; this.list = []; this.seed = seed; }
  rand() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  pick(a) { return a[Math.floor(this.rand() * a.length)]; }

  /**
   * Someone at (x, y, z) facing along `yaw` (0 faces +z).
   * pose 'stand', 'sit' (at a table) or 'watch' (in a row); wear 'team' (light blue tee), 'guest' (yellow tee), 'warm' (their own clothes) or a mix; point: an arm raised; pack: a backpack
   */
  add(x, y, z, yaw, { pose = 'stand', wear = 'mix', point = false, pack = false, walk = 0 } = {}) {
    const kind = wear === 'mix' ? (this.rand() < 0.32 ? 'guest' : 'warm') : wear;
    const p = {
      x, y, z, yaw, pose, size: 0.94 + this.rand() * 0.12,
      skin: this.pick(SKINS), hair: this.pick(HAIRS), top: this.pick(TEES[kind] || [kind]), legs: this.pick(TROUSERS),
      has: (this.rand() < 0.45 ? 1 : 0) + (pack ? 2 : 0) + (point ? 4 : 0), phase: this.rand() * 6.28, walk,
    };
    this.list.push(p);
    return p;
  }

  meshes() {
    const out = [];
    for (const pose of ['stand', 'sit', 'watch']) {
      const list = this.list.filter((p) => p.pose === pose);
      if (!list.length) continue;
      const geo = shapeOf(pose, this.lit).clone();
      const n = list.length;
      const rgb = (pick) => { const a = new Float32Array(n * 3); list.forEach((p, i) => new THREE.Color(pick(p)).toArray(a, i * 3)); return new THREE.InstancedBufferAttribute(a, 3); };
      geo.setAttribute('iSkin', rgb((p) => p.skin));
      geo.setAttribute('iTop', rgb((p) => p.top));
      geo.setAttribute('iLegs', rgb((p) => p.legs));
      geo.setAttribute('iHair', rgb((p) => p.hair));
      const way = new Float32Array(n * 4);
      list.forEach((p, i) => { way[i * 4] = p.phase; way[i * 4 + 1] = p.walk; way[i * 4 + 2] = p.has; });
      geo.setAttribute('iWay', new THREE.InstancedBufferAttribute(way, 4));
      const mesh = new THREE.InstancedMesh(geo, materialFor(this.owner, this.lit), n);
      mesh.name = `people-${pose}`;
      mesh.raycast = () => {};
      list.forEach((p, i) => place(mesh, i, p));
      mesh.castShadow = this.lit;
      mesh.userData.people = list;
      out.push(mesh);
    }
    return out;
  }
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** Move one person of a drawn crowd to where they are now. */
export function place(mesh, i, p) {
  mesh.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.yaw), S.setScalar(p.size)));
}
export const setTime = (t) => { time.value = t; };
