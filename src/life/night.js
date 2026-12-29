// Night: a dark sky with stars, and the windows lit. Day is the map as it is.
// From Manav Shah's HackAthlone night (src/hackathlone/night.js), without the
// event's lights, banners and drone show.

import * as THREE from 'three';
import { litArt } from './shapes.js';
import { windowGlass } from './inside.js';

const TURN = 1.6; // seconds from day to night
const colour = (hex) => new THREE.Color(hex);

export function createNight({ scene, sun, shells }) {
  const hemi = scene.children.find((o) => o.isHemisphereLight);
  const uNight = { value: 0 }, uTime = { value: 0 };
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

  scene.add(stars);

  const ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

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
    for (const m of litArt) m.emissiveIntensity = 0.62 * k;
    windowGlass.color.setRGB(1 - 0.86 * k, 1 - 0.83 * k, 1 - 0.7 * k);
  }
  return {
    get on() { return want; },
    set(on, now = false) {
      want = !!on;
      document.body.classList.toggle('is-night', want);
      if (want) prepare();
      if (now) { night = want ? 1 : 0; apply(ease(night)); }
    },
    refresh: () => apply(ease(night)),
    update(dt) {
      uTime.value += dt;
      const to = want ? 1 : 0;
      if (night !== to) { night = to > night ? Math.min(1, night + dt / TURN) : Math.max(0, night - dt / TURN); apply(ease(night)); }
    },
  };
}
