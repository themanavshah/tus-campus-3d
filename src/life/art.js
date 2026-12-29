// The pictures on the screens: laptop and monitor screens, and the slide on the
// screens of the lecture halls. They are drawn here on one canvas, so there is
// nothing to fetch, and no words on them to go out of date. A second canvas has
// the signs, boards and posters seen in photos of the Engineering Building.

import * as THREE from 'three';

const W = 1024, H = 1024;
let canvas = null;
const textures = {}; // sheet name: its texture
const art = {}; // name: [x, y, w, h, sheet]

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
  textures.screens = toTexture(canvas);
  textures.boards = toTexture(drawBoards());
}
function toTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Arial, sans-serif';
/** Signs, boards and posters: redrawn simply, with made-up small print. */
function drawBoards() {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 1024;
  const g = c.getContext('2d');
  const add = (name, x, y, w, h, back, paint) => {
    art[name] = [x, y, w, h, 'boards'];
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    if (back) { g.fillStyle = back; g.fillRect(0, 0, w, h); }
    paint(w, h); g.restore();
  };
  const text = (s, x, y, size, hex, { weight = 700, align = 'center', wide = 0 } = {}) => {
    g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = hex;
    if (wide) { g.save(); g.translate(x, y); g.scale(wide / g.measureText(s).width, 1); g.fillText(s, 0, 0); g.restore(); } else g.fillText(s, x, y);
  };
  const lines = (x, y, w, n, gap, hex, h = 4) => { g.fillStyle = hex; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w * (i % 3 === 2 ? 0.6 : 0.95), h); };
  add('research', 0, 0, 2048, 180, null, (w, h) => text('RESEARCH ON WALLS', w / 2, h / 2 + 8, 226, '#17181a', { weight: 900, wide: w - 24 }));
  add('best', 0, 190, 1024, 246, '#e4385a', (w, h) => {
    text("Seattle's Best", w * 0.27, h * 0.52, 74, '#ffffff', { weight: 600 });
    g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.arc(w * 0.68, h / 2, 92, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w * 0.68, h / 2, 62, 0, Math.PI * 2); g.stroke(); text('GOOD THINGS HAPPEN', w * 0.68, h / 2 - 8, 11, '#ffffff'); text('OVER COFFEE', w * 0.68, h / 2 + 10, 13, '#ffffff');
    g.fillStyle = '#3aa5b8'; g.beginPath(); g.moveTo(w * 0.86, 0); g.lineTo(w * 0.93, 0); g.lineTo(w * 0.885, 70); g.fill(); g.fillStyle = '#f2b632'; g.beginPath(); g.moveTo(w * 0.93, 0); g.lineTo(w * 0.97, 0); g.lineTo(w * 0.915, 56); g.fill();
  });
  add('comand', 1034, 190, 480, 404, '#1f5fae', (w, h) => {
    text('comand', w / 2, 74, 78, '#ffffff', { weight: 600 });
    lines(w * 0.2, 124, w * 0.64, 1, 10, '#cfe0f4', 6); lines(60, 166, 360, 3, 12, '#cfe0f4', 5);
    for (let i = 0; i < 10; i++) { const x = 72 + (i % 5) * 84, y = 244 + Math.floor(i / 5) * 72; g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(x - 15, y - 15, 30, 30); g.fillStyle = '#ffffff'; g.fillRect(x - 5, y - 5, 10, 10); lines(x - 24, y + 24, 48, 2, 8, '#cfe0f4', 4); }
    g.fillStyle = '#ffffff'; g.fillRect(30, h - 36, 96, 16);
  });
  add('tus-board', 0, 446, 640, 500, '#1d1c1c', (w, h) => {
    text('TUS', 62, 52, 46, '#ffffff'); g.fillStyle = '#b8995a'; g.fillRect(24, 82, 76, 8);
    text('TUS Engineering Research', 130, 56, 38, '#b8995a', { weight: 500, align: 'left' });
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const x = 46 + k * 146, y = 114 + r * 124;
      g.fillStyle = '#b8995a'; for (let q = 0; q < 2; q++) g.fillRect(x - 26, y + 34 + q * 22, 26, 9);
      g.fillStyle = '#f4f3ee'; g.fillRect(x, y, 104, 108); lines(x + 10, y + 12, 84, 2, 10, '#51606b', 5); g.fillStyle = ['#9dbad0', '#d6b892', '#a9c6a0'][(r + k) % 3]; g.fillRect(x + 12, y + 38, 80, 30); lines(x + 10, y + 78, 84, 3, 9, '#a9b0b6', 4);
    }
  });
  add('keep-left', 650, 446, 250, 170, '#2a2c30', (w) => { g.fillStyle = '#3f8f50'; g.fillRect(0, 0, w, 74); text('KEEP LEFT', w / 2, 40, 42, '#ffffff'); g.fillStyle = '#ffffff'; g.fillRect(84, 110, 130, 22); g.beginPath(); g.moveTo(36, 121); g.lineTo(94, 88); g.lineTo(94, 154); g.fill(); });
  add('exit', 650, 626, 250, 120, '#0f8a5f', () => {
    g.fillStyle = '#ffffff'; g.fillRect(186, 20, 40, 80); g.beginPath(); g.moveTo(140, 96); g.lineTo(116, 66); g.lineTo(132, 66); g.lineTo(132, 24); g.lineTo(148, 24); g.lineTo(148, 66); g.lineTo(164, 66); g.fill();
    g.beginPath(); g.arc(66, 28, 10, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.lineCap = 'round';
    for (const p of [[[60, 44], [50, 68]], [[58, 46], [84, 54]], [[58, 46], [34, 52]], [[50, 68], [72, 80], [66, 102]], [[50, 68], [38, 88], [18, 90]]]) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  });
  add('waste', 910, 604, 160, 190, '#2f8f4f', (w) => { ['WASTE', 'COLLECTION', 'POINT'].forEach((s, i) => text(s, w / 2, 44 + i * 50, i === 1 ? 24 : 38, '#ffffff', { weight: 900 })); });
  add('fire', 910, 804, 160, 76, '#c9252d', (w, h) => { text('FIRE POINT', w / 2, h / 2, 26, '#ffffff'); });
  add('notice', 1080, 604, 130, 170, '#f6f6f3', (w) => { g.fillStyle = '#3d6f9f'; g.fillRect(12, 12, w - 24, 24); lines(14, 50, w - 28, 9, 12, '#8b949c', 5); });
  add('poster-1', 1220, 604, 130, 190, '#232227', (w) => { text('TUS', 30, 22, 20, '#ffffff'); g.fillStyle = '#c9a45c'; g.fillRect(12, 40, 80, 8); lines(12, 58, w - 24, 4, 11, '#d9d9d6', 4); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.strokeRect(18, 118, 38, 28); g.strokeRect(74, 118, 38, 28); g.fillStyle = '#5a4b86'; g.fillRect(12, 164, w - 24, 8); });
  add('poster-2', 1360, 604, 150, 200, '#e9edf0', (w) => { g.fillStyle = '#2b5f86'; g.fillRect(0, 0, w, 40); g.fillStyle = '#8fb1c9'; g.fillRect(14, 54, w - 28, 60); lines(14, 126, w - 28, 6, 11, '#7d8890', 4); });
  for (const i of [1, 2]) add(`paper-${i}`, 1080 + (i - 1) * 220, 804, 210, 142, '#f7f6f2', (w, h) => { if (i === 1) { lines(14, 16, w - 28, 2, 12, '#59636b', 6); g.fillStyle = '#8ea3b3'; g.fillRect(16, 46, 70, 52); lines(98, 48, 96, 5, 12, '#a3abb1', 4); lines(14, 110, w - 28, 2, 10, '#a3abb1', 4); } else { g.fillStyle = '#39434b'; g.beginPath(); g.arc(w / 2, h / 2 - 6, 20, 0, Math.PI * 2); g.arc(w / 2 + 26, h / 2 + 6, 12, 0, Math.PI * 2); g.fill(); lines(w / 2 - 40, h - 34, 80, 2, 10, '#a3abb1', 4); } });
  [2024, 2025, 2026, 2027].forEach((y, i) => add(`y${y}`, 1524, 190 + i * 70, 180, 64, null, (w, h) => text(String(y), w / 2, h / 2 + 4, 66, '#a3852f', { weight: 800 })));
  add('vending', 1724, 190, 310, 732, '#14161a', (w, h) => {
    g.fillStyle = '#e8eef2'; g.fillRect(10, 10, w - 20, 10);
    const cans = ['#d4232c', '#f08a1f', '#2d9b4e', '#1d66b5', '#8a2d83', '#e9e9e6', '#f2c531', '#22a5c9'];
    for (let r = 0; r < 6; r++) { g.fillStyle = '#4b535a'; g.fillRect(10, 124 + r * 100, w - 20, 8); for (let k = 0; k < 8; k++) { const x = 18 + k * 35, y = 46 + r * 100; g.fillStyle = cans[(r * 3 + (k >> 1)) % 8]; g.fillRect(x, y + 16, 27, 62); g.fillRect(x + 8, y, 11, 18); g.fillStyle = 'rgba(255, 255, 255, 0.65)'; g.fillRect(x, y + 38, 27, 14); } }
    g.fillStyle = '#2c3036'; g.fillRect(40, h - 78, w - 80, 58);
  });
  return c;
}

/** Nothing to load: the pictures are drawn on first use. Kept so the set-up reads like the HackAthlone one. */
export async function loadArt() {
  if (!canvas) draw();
}

/** The texture of a sheet: 'screens' or 'boards'. */
export function sheet(name = 'screens') {
  if (!canvas) draw();
  return textures[name];
}

/** Where a picture is: its sheet, its corner texture points, and its height for a width of 1. */
export function piece(name) {
  if (!canvas) draw();
  const a = art[name];
  if (!a) throw new Error(`no picture called ${name}`);
  const [x, y, w, h, on = 'screens'] = a, p = 0.75; // keep off the very edge
  const { width: W, height: H } = textures[on].image;
  return { sheet: on, u0: (x + p) / W, u1: (x + w - p) / W, v0: 1 - (y + h - p) / H, v1: 1 - (y + p) / H, ratio: h / w };
}

const BASE = `${import.meta.env.BASE_URL}life/`;
export const photo = (id) => `${BASE}photos/${id}.webp`;
export const view = (id) => `${BASE}views/${id}.webp`;
