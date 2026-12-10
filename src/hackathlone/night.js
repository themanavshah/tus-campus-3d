// Night: a dark sky, lit windows, bulbs and lamps, colour up the walls, and a
// show of drones that draws the logo over the campus. Day is the map as it is.

import * as THREE from 'three';
import { litArt } from './shapes.js';
import { windowGlass } from './inside.js';

const MARK = `${import.meta.env.BASE_URL}hackathlone/mark.webp`;
const TURN = 1.6; // seconds from day to night
const colour = (hex) => new THREE.Color(hex);

export function createNight({ scene, sun, renderer, shells, terrain, outside }) {
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  const uNight = { value: 0 }, uTime = { value: 0 }, uHeight = { value: 800 };
  const day = { sky: ['#a9cdea', '#e4eef6', '#e4eef6'].map(colour), fog: scene.fog.color.clone(), hemi: hemi.color.clone(), low: hemi.groundColor.clone(), hemiI: hemi.intensity, sun: sun.color.clone(), sunI: sun.intensity };
  const dark = { sky: ['#040817', '#0d1a40', '#22386f'].map(colour), fog: colour('#16244d'), hemi: colour('#8ea9f5'), low: colour('#39477e'), hemiI: 0.68, sun: colour('#a9bdff'), sunI: 0.38 };

  // ------------------------------------------------------------------ the sky
  const skyCanvas = scene.background.image, pen = skyCanvas.getContext('2d');
  const mix = new THREE.Color();
  function paintSky(k) {
    const g = pen.createLinearGradient(0, 0, 0, 256);
    [0, 0.55, 1].forEach((at, i) => g.addColorStop(at, `#${mix.copy(day.sky[i]).lerp(dark.sky[i], k).getHexString()}`));
    pen.fillStyle = g;
    pen.fillRect(0, 0, 4, 256);
    scene.background.needsUpdate = true;
  }
  const stars = (() => {
    const pos = [];
    let seed = 5;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 700; i++) { const a = r() * 6.283, y = 0.06 + r() * 0.9, l = Math.sqrt(1 - y * y); pos.push(Math.sin(a) * l * 3000, y * 3000, Math.cos(a) * l * 3000); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  })();
  stars.name = 'stars';

  // ------------------------------------------------------------------ windows: the glass painted on the walls glows
  function glowing(m) {
    if (!m?.isMeshLambertMaterial || m.userData.glowing) return;
    m.userData.glowing = true;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      before?.call(m, sh, r);
      sh.uniforms.uNight = uNight;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uNight;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
vec3 pane = diffuseColor.rgb;
float isGlass = step(pane.g * 1.28, pane.b) * step(pane.r * 1.85, pane.b) * smoothstep(0.022, 0.05, pane.g);
vec3 cell = floor(vec3(vAt.x / 2.9, vAt.y / 3.6, vAt.z / 2.9));
float lit = step(0.34, fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5453));
totalEmissiveRadiance += uNight * isGlass * (0.12 + lit * 0.88) * vec3(1.0, 0.74, 0.4) * (0.42 + pane.g);`);
    };
    m.needsUpdate = true;
  }
  let ready = false;
  const prepare = () => {
    if (ready) return;
    ready = true;
    for (const { group } of shells.values()) group.traverse((o) => { for (const m of [].concat(o.material || [])) glowing(m); });
  };

  // ------------------------------------------------------------------ points of light
  const lightMaterial = (gain = uNight, scale = { value: 1 }) => new THREE.ShaderMaterial({
    uniforms: { uNight: gain, uTime, uHeight, uScale: scale },
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float size; attribute vec3 tone; varying vec3 vTone; uniform float uHeight; uniform float uTime; uniform float uScale;
void main() {
  vec3 p = position + vec3(sin(uTime * 0.9 + position.y), sin(uTime * 1.1 + position.x * 0.7), 0.0) * 0.02 * size;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float px = size * uScale * projectionMatrix[1][1] * uHeight * 0.5 / gl_Position.w;
  gl_PointSize = clamp(px, 1.6, 420.0);
  vTone = tone * min(1.0, max(0.3, px / 1.6)); // too small to draw at its size: fainter instead
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vTone; uniform float uNight;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = max(0.0, 1.0 - d);
  vec3 c = vTone * (a * a * 0.5) + mix(vTone, vec3(1.0), 0.6) * smoothstep(0.26, 0.1, d);
  gl_FragColor = vec4(c * uNight, 1.0);
  #include <logdepthbuf_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = (list, material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((p) => p.at), 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(list.map((p) => p.size), 1));
    g.setAttribute('tone', new THREE.Float32BufferAttribute(list.flatMap((p) => colour(p.hex).toArray()), 3));
    const m = new THREE.Points(g, material);
    m.frustumCulled = false;
    m.raycast = () => {};
    m.visible = false;
    return m;
  };
  const glow = lightMaterial();
  const glowsOf = ({ bulbs, lamps }) => {
    const m = points([...bulbs.map((at) => ({ at, size: 0.8, hex: '#ffc978' })), ...lamps.filter((l) => l.size).map((l) => ({ at: [l.x, l.y, l.z], size: l.size, hex: l.hex }))], glow);
    m.name = 'glows';
    m.renderOrder = 8;
    return m;
  };
  /** The bulbs themselves, by day. */
  const bulbsOf = ({ bulbs }) => {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({ color: '#fff4d6' }), bulbs.length);
    bulbs.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p)));
    m.name = 'bulbs';
    m.raycast = () => {};
    return m;
  };

  // ------------------------------------------------------------------ light on the ground and up the walls
  const spill = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const spreadOf = ({ lamps, washes }) => {
    const pos = [], col = [];
    const put = (p, c, k) => { pos.push(...p); col.push(c.r * k, c.g * k, c.b * k); };
    for (const l of lamps) {
      const c = colour(l.hex), R = l.pool, rings = [[0, 0.42], [0.35, 0.2], [0.68, 0.06], [1, 0]], N = 18;
      const at = (r, i) => { const a = (i / N) * 6.2832, x = l.x + Math.sin(a) * R * r, z = l.z + Math.cos(a) * R * r; return [x, terrain.heightAt(x, z) + 0.22, z]; };
      for (let k = 0; k < 3; k++) for (let i = 0; i < N; i++) {
        const [r0, g0] = rings[k], [r1, g1] = rings[k + 1];
        const A = at(r0, i), B = at(r1, i), D = at(r1, i + 1), E = at(r0, i + 1);
        put(A, c, g0); put(B, c, g1); put(D, c, g1);
        if (k) { put(A, c, g0); put(D, c, g1); put(E, c, g0); }
      }
    }
    washes.forEach(([x, y, z, nx, nz, w, h], q) => {
      const c = colour(q % 4 === 2 ? '#ff7a2e' : '#2f62ff'), tx = nz, tz = -nx, U = 6, V = 5;
      const at = (i, j) => { const s = i / U - 0.5, t = j / V; const wide = w * (0.55 + 0.45 * t); return [[x + tx * s * wide, y + t * h, z + tz * s * wide], 0.62 * (1 - t) ** 1.4 * Math.cos(s * Math.PI) ** 1.5]; };
      for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1), e = at(i, j + 1); for (const v of [a, b, d, a, d, e]) put(v[0], c, Math.max(0, v[1]) || 0); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, spill);
    m.name = 'washes';
    m.raycast = () => {};
    m.visible = false;
    m.renderOrder = 7;
    return m;
  };
  // each part of the set-up carries its own lights, and is shown or not with them
  const lit = Object.values(outside.parts).flatMap((part) => {
    const glows = glowsOf(part), spread = spreadOf(part);
    part.group.add(glows, spread);
    if (part.bulbs.length) part.group.add(bulbsOf(part));
    return [glows, spread];
  });

  // ------------------------------------------------------------------ the drones
  const show = { mesh: null, from: null, to: null, t: 0, done: false, gain: { value: 0 }, scale: { value: 1 } };
  const LENGTH = 9; // seconds from the grass to the last of them in place
  function readyDrones() {
    if (show.mesh || show.loading) return;
    show.loading = true;
    const img = new Image();
    img.onload = () => {
      const W = 112, H = Math.round((W * img.height) / img.width), c = document.createElement('canvas');
      c.width = W; c.height = H;
      const p = c.getContext('2d', { willReadFrequently: true });
      p.drawImage(img, 0, 0, W, H);
      const px = p.getImageData(0, 0, W, H).data, list = [];
      // the plane the logo hangs in: over the pitches, square on to the opening view
      const az = (-24 * Math.PI) / 180, C = [0, 78, -122], size = 112;
      const right = [Math.cos(az), -Math.sin(az)];
      const wait = (i) => { const x = -12 + (i % 36) * 2.1, z = -90 - Math.floor(i / 36) * 3; return [x, terrain.heightAt(x, z) + 0.4, z]; }; // in rows on the grass
      for (let y = 0; y < H; y += 2) for (let x = (y / 2) % 2; x < W; x += 2) {
        const k = (y * W + x) * 4;
        if (px[k + 3] < 130) continue;
        const [r, g, b] = [px[k], px[k + 1], px[k + 2]];
        const u = (x / W - 0.5) * size, v = (0.5 - y / H) * size * (H / W);
        list.push({ at: wait(list.length), to: [C[0] + right[0] * u, C[1] + v, C[2] + right[1] * u], size: 2.7, hex: r > 180 && g < 110 ? '#ff4a24' : r > 180 && b < 120 ? '#eafe07' : r + g + b < 130 ? '#7fa8ff' : '#dfeaff' });
      }
      show.from = list.map((d) => d.at);
      show.to = list.map((d) => d.to);
      show.mesh = points(list, lightMaterial(show.gain, show.scale));
      show.mesh.name = 'drones';
      show.mesh.renderOrder = 9;
      scene.add(show.mesh);
    };
    img.src = MARK;
  }
  const ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  /** Each drone lifts straight off its spot, then flies to its place in the logo. */
  function fly(dt) {
    if (!show.mesh) return;
    show.mesh.visible = night > 0.01;
    show.gain.value = uNight.value;
    if (want) show.t += dt;
    if (show.done) return;
    const a = show.mesh.geometry.attributes.position, n = show.from.length;
    for (let i = 0; i < n; i++) {
      const start = 1.2 + (i / n) * 1.6, up = ease((show.t - start) / 2.6), over = ease((show.t - start - 1.3) / 4.2);
      const [x0, y0, z0] = show.from[i], [x1, y1, z1] = show.to[i], mid = 26 + (i % 7) * 3;
      a.setXYZ(i, x0 + (x1 - x0) * over, y0 + (mid - y0) * up * (1 - over) + (y1 - y0) * over, z0 + (z1 - z0) * over);
    }
    a.needsUpdate = true;
    show.scale.value = 0.3 + 0.7 * ease((show.t - 1.5) / 5);
    show.done = show.t > LENGTH;
  }

  scene.add(stars);

  // ------------------------------------------------------------------ the change itself
  let want = false, night = 0;
  function apply(k) {
    uNight.value = k;
    paintSky(k);
    scene.fog.color.copy(day.fog).lerp(dark.fog, k);
    hemi.color.copy(day.hemi).lerp(dark.hemi, k);
    hemi.groundColor.copy(day.low).lerp(dark.low, k);
    hemi.intensity = day.hemiI + (dark.hemiI - day.hemiI) * k;
    sun.color.copy(day.sun).lerp(dark.sun, k);
    sun.intensity = day.sunI + (dark.sunI - day.sunI) * k;
    stars.material.opacity = k * 0.9;
    stars.visible = k > 0.01;
    for (const m of lit) m.visible = k > 0.01;
    spill.color.setScalar(k);
    for (const m of litArt) m.emissiveIntensity = 0.62 * k;
    for (const m of outside.signs) m.emissiveIntensity = 0.75 * k;
    windowGlass.color.setRGB(1 - 0.86 * k, 1 - 0.83 * k, 1 - 0.7 * k);
  }
  const size = new THREE.Vector2();
  return {
    get on() { return want; },
    set(on, now = false) {
      want = !!on;
      document.body.classList.toggle('is-night', want);
      if (want) { prepare(); readyDrones(); }
      if (now) { night = want ? 1 : 0; apply(ease(night)); show.t = LENGTH; }
    },
    refresh: () => apply(ease(night)),
    update(dt) {
      uTime.value += dt;
      const to = want ? 1 : 0;
      if (night !== to) { night = to > night ? Math.min(1, night + dt / TURN) : Math.max(0, night - dt / TURN); apply(ease(night)); }
      if (night > 0) { uHeight.value = renderer.getDrawingBufferSize(size).y; fly(dt); }
      else if (show.mesh) { show.mesh.visible = show.done = false; show.t = 0; }
    },
  };
}
