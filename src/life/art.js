// The pictures on the screens: laptop and monitor screens, and the slide on the
// screens of the lecture halls. They are drawn here on one canvas, so there is
// nothing to fetch, and no words on them to go out of date.

import * as THREE from 'three';

const W = 1024, H = 1024;
let canvas = null, texture = null;
const art = {}; // name: [x, y, w, h] on the sheet

function draw() {
  canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  // four screens of a computer: a desktop with windows open on it
  const looks = [['#1d3b6e', '#f4f6f9', '#3d8f5f'], ['#2b3342', '#e9edf2', '#2f6bd1'], ['#14532d', '#f7f8fa', '#d9a632'], ['#3a2f5c', '#eef1f5', '#c96f3b']];
  looks.forEach(([back, page, mark], i) => {
    const x = i * 256, y = 0, w = 256, h = 160;
    g.fillStyle = back; g.fillRect(x, y, w, h);
    g.fillStyle = page; g.fillRect(x + 22, y + 18, 150, 110);
    g.fillStyle = mark; g.fillRect(x + 22, y + 18, 150, 14);
    g.fillStyle = '#c3cad3';
    for (let k = 0; k < 5; k++) g.fillRect(x + 32, y + 44 + k * 15, 70 + ((k * 37 + i * 23) % 60), 6);
    g.fillStyle = '#ffffff'; g.fillRect(x + 150, y + 60, 88, 76);
    g.fillStyle = mark; g.fillRect(x + 158, y + 100, 14, 28); g.fillRect(x + 178, y + 86, 14, 42); g.fillRect(x + 198, y + 74, 14, 54);
    g.fillStyle = 'rgba(0, 0, 0, 0.35)'; g.fillRect(x, y + h - 14, w, 14);
    art[`laptop-${i + 1}`] = [x, y, w, h];
  });
  // a lecture slide: a title bar, points and a chart, with no words
  {
    const x = 0, y = 256, w = 1024, h = 576;
    g.fillStyle = '#ffffff'; g.fillRect(x, y, w, h);
    g.fillStyle = '#0b4f6c'; g.fillRect(x, y, w, 92);
    g.fillStyle = '#ffffff'; g.fillRect(x + 56, y + 32, 420, 30);
    g.fillStyle = '#2f8177'; g.fillRect(x, y + h - 18, w, 18);
    for (let k = 0; k < 6; k++) {
      g.fillStyle = '#2f8177'; g.beginPath(); g.arc(x + 76, y + 156 + k * 62, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#9aa4b1'; g.fillRect(x + 100, y + 146 + k * 62, 220 + ((k * 71) % 160), 18);
    }
    g.fillStyle = '#eef2f6'; g.fillRect(x + 600, y + 140, 360, 340);
    ['#0b4f6c', '#2f8177', '#d9a632', '#c96f3b', '#0b4f6c'].forEach((c, k) => { const bh = 60 + ((k * 53) % 200); g.fillStyle = c; g.fillRect(x + 630 + k * 64, y + 450 - bh, 44, bh); });
    art.slide = [x, y, w, h];
  }
  texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
}

/** Nothing to load: the pictures are drawn on first use. Kept so the set-up reads like the HackAthlone one. */
export async function loadArt() {
  if (!canvas) draw();
}

/** The texture of a sheet (there is one). */
export function sheet() {
  if (!canvas) draw();
  return texture;
}

/** Where a picture is: its sheet, its corner texture points, and its height for a width of 1. */
export function piece(name) {
  if (!canvas) draw();
  const a = art[name];
  if (!a) throw new Error(`no picture called ${name}`);
  const [x, y, w, h] = a, p = 0.75; // keep off the very edge
  return { sheet: 'screens', u0: (x + p) / W, u1: (x + w - p) / W, v0: 1 - (y + h - p) / H, v1: 1 - (y + p) / H, ratio: h / w };
}

const BASE = `${import.meta.env.BASE_URL}life/`;
export const photo = (id) => `${BASE}photos/${id}.webp`;
export const view = (id) => `${BASE}views/${id}.webp`;
