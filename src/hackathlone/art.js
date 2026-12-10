// The pictures: posters, signs, banners and screens, packed onto a few sheets
// by scripts/hackathlone-art.mjs. A sheet is only fetched once something on it
// is drawn.

import * as THREE from 'three';

const BASE = `${import.meta.env.BASE_URL}hackathlone/`;
let atlas = null;
const textures = new Map();
const loader = new THREE.TextureLoader();

export async function loadArt() {
  atlas = await fetch(`${BASE}atlas.json`).then((r) => r.json());
}

/** The texture of a sheet. */
export function sheet(name) {
  if (!textures.has(name)) {
    const t = loader.load(`${BASE}${name}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    textures.set(name, t);
  }
  return textures.get(name);
}

/** Where a picture is: its sheet, its corner texture points, and its height for a width of 1. */
export function piece(name) {
  const a = atlas.art[name];
  if (!a) throw new Error(`no picture called ${name}`);
  const [sh, x, y, w, h] = a, [W, H] = atlas.sheets[sh];
  const p = 0.75; // keep off the very edge
  return { sheet: sh, u0: (x + p) / W, u1: (x + w - p) / W, v0: 1 - (y + h - p) / H, v1: 1 - (y + p) / H, ratio: h / w };
}

export const photo = (id) => `${BASE}photos/${id}.webp`;
export const view = (id) => `${BASE}views/${id}.webp`;
