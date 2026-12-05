// Low-poly building kit: painted facade textures, tiled materials and the few
// geometry helpers every building model is made from.
//
// Conventions
//   World units are metres. x = east, z = south, y = up. Ground is y = 0.
//   A "ring" is a footprint polygon: either a flat [x, z, x, z, ...] array or a
//   list of [x, z] points, with no repeated closing point.
//   A wall from a to b is seen from OUTSIDE with a on the left and b on the right.

import * as THREE from 'three';

let anisotropy = 8;
export function setAnisotropy(n) { anisotropy = n; }

// ---------------------------------------------------------------- small utils
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lighten (amt > 0) or darken (amt < 0) a colour. amt is roughly -1..1. */
export function shade(color, amt) {
  const c = new THREE.Color(color);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

export function toPts(ring) {
  if (!ring.length) return [];
  if (Array.isArray(ring[0])) return ring.map((p) => [p[0], p[1]]);
  const pts = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  return pts;
}

/** Signed area in the x/z plane. Negative means the ring's walls face outwards. */
export function ringArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
}

/** Ring wound so that wall(a, b) of every edge faces out of the polygon. */
export function outward(ring) {
  const pts = toPts(ring);
  return ringArea(pts) > 0 ? pts.reverse() : pts;
}

export function ringBounds(ring) {
  const pts = toPts(ring);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, z0, x1, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 };
}

/** Move every edge of a ring inwards (d > 0) or outwards (d < 0) by d metres. */
export function inset(ring, d) {
  const pts = outward(ring);
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const e1 = norm([p1[0] - p0[0], p1[1] - p0[1]]);
    const e2 = norm([p2[0] - p1[0], p2[1] - p1[1]]);
    // outward normal of an edge (dx, dz) is (-dz, dx); inward is (dz, -dx)
    const n1 = [e1[1], -e1[0]], n2 = [e2[1], -e2[0]];
    const bx = n1[0] + n2[0], bz = n1[1] + n2[1];
    const bl = Math.hypot(bx, bz) || 1;
    const cos = (bx / bl) * n1[0] + (bz / bl) * n1[1];
    const k = d / Math.max(0.35, cos);
    out.push([p1[0] + (bx / bl) * k, p1[1] + (bz / bl) * k]);
  }
  return out;
}
function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }

/** Drop points closer than `min` metres to the previous one and collinear points. */
export function simplify(ring, min = 0.4, angle = 0.03) {
  let pts = toPts(ring);
  let changed = true;
  while (changed && pts.length > 3) {
    changed = false;
    const next = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
      const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const cross = Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
      const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (ab < min || cross / (ab * bc || 1) < angle) { changed = true; continue; }
      next.push(b);
    }
    if (next.length < 3) break;
    pts = next;
  }
  return pts;
}

// ---------------------------------------------------------------- painting
const MAX_TEXTURE = 4096;

/**
 * Paint a texture w by h metres. draw(g, w, h) gets a 2D canvas context scaled to
 * metres with the origin at the BOTTOM LEFT and y pointing up.
 */
export function paint(w, h, drawFn, { ppm = 20 } = {}) {
  const k = Math.min(ppm, MAX_TEXTURE / w, MAX_TEXTURE / h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(2, Math.round(w * k));
  canvas.height = Math.max(2, Math.round(h * k));
  const g = canvas.getContext('2d');
  g.translate(0, canvas.height);
  g.scale(canvas.width / w, -canvas.height / h);
  drawFn(g, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

const SKY_TOP = '#8fb1cc';
const SKY_LOW = '#51708a';

/** 2D drawing helpers. All sizes are metres, origin bottom left, y up. */
export const draw = {
  fill(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  },

  /** Soft blotches so a big flat area does not look like plastic. */
  mottle(g, x, y, w, h, { amount = 0.05, cell = 1.2, seed = 7 } = {}) {
    const r = rng(seed);
    for (let cx = x; cx < x + w; cx += cell) {
      for (let cy = y; cy < y + h; cy += cell) {
        const v = (r() - 0.5) * 2 * amount;
        g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
        g.fillRect(cx, cy, Math.min(cell, x + w - cx), Math.min(cell, y + h - cy));
      }
    }
  },

  /** Brickwork. Bricks are drawn oversized on purpose so they read at map scale. */
  brick(g, x, y, w, h, { color = '#a65a43', mortar, bw = 0.62, bh = 0.2, vary = 0.07, seed = 3 } = {}) {
    const r = rng(seed);
    g.fillStyle = mortar || shade(color, 0.16);
    g.fillRect(x, y, w, h);
    const gap = 0.025;
    let row = 0;
    for (let cy = y; cy < y + h; cy += bh, row++) {
      const off = row % 2 ? bw / 2 : 0;
      for (let cx = x - off; cx < x + w; cx += bw) {
        const x0 = Math.max(x, cx + gap), x1 = Math.min(x + w, cx + bw - gap);
        if (x1 <= x0) continue;
        g.fillStyle = shade(color, (r() - 0.5) * 2 * vary);
        g.fillRect(x0, cy + gap, x1 - x0, Math.min(bh, y + h - cy) - gap * 2);
      }
    }
  },

  /** Cladding panels with dark joints. Give pw/ph (panel size) or cols/rows. */
  panels(g, x, y, w, h, { color = '#d9dcdf', pw, ph, cols, rows, joint = 'rgba(0,0,0,0.28)', jw = 0.035, vary = 0.02, seed = 5 } = {}) {
    const r = rng(seed);
    const nc = cols || Math.max(1, Math.round(w / (pw || 1.2)));
    const nr = rows || Math.max(1, Math.round(h / (ph || 0.9)));
    const cw = w / nc, ch = h / nr;
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
      g.fillStyle = shade(color, (r() - 0.5) * 2 * vary);
      g.fillRect(x + i * cw, y + j * ch, cw + 0.01, ch + 0.01);
    }
    g.fillStyle = joint;
    for (let i = 1; i < nc; i++) g.fillRect(x + i * cw - jw / 2, y, jw, h);
    for (let j = 1; j < nr; j++) g.fillRect(x, y + j * ch - jw / 2, w, jw);
  },

  /** Standing seam or profiled metal: evenly spaced ribs. */
  seams(g, x, y, w, h, { color = '#b9bec4', pitch = 0.45, line = 'rgba(0,0,0,0.22)', lw = 0.04, horizontal = false } = {}) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
    g.fillStyle = line;
    if (horizontal) for (let cy = y + pitch; cy < y + h; cy += pitch) g.fillRect(x, cy - lw / 2, w, lw);
    else for (let cx = x + pitch; cx < x + w; cx += pitch) g.fillRect(cx - lw / 2, y, lw, h);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    if (horizontal) for (let cy = y + pitch; cy < y + h; cy += pitch) g.fillRect(x, cy + lw / 2, w, lw);
    else for (let cx = x + pitch; cx < x + w; cx += pitch) g.fillRect(cx + lw / 2, y, lw, h);
  },

  /** A pane of glass: sky gradient with a faint diagonal glint. */
  glass(g, x, y, w, h, { top = SKY_TOP, bottom = SKY_LOW, glint = true } = {}) {
    const grad = g.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    g.fillStyle = grad;
    g.fillRect(x, y, w, h);
    if (glint && w > 0.5 && h > 0.5) {
      g.save();
      g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = 'rgba(255,255,255,0.10)';
      g.beginPath();
      g.moveTo(x + w * 0.15, y); g.lineTo(x + w * 0.45, y); g.lineTo(x + w * 0.85, y + h); g.lineTo(x + w * 0.55, y + h);
      g.fill();
      g.restore();
    }
  },

  /** One framed window, optionally divided into cols x rows panes. */
  window(g, x, y, w, h, { frame = '#30363d', fw = 0.07, cols = 1, rows = 1, sill = null, top, bottom, glint = true } = {}) {
    g.fillStyle = frame;
    g.fillRect(x, y, w, h);
    const cw = (w - fw * (cols + 1)) / cols, ch = (h - fw * (rows + 1)) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      draw.glass(g, x + fw + i * (cw + fw), y + fw + j * (ch + fw), cw, ch, { top, bottom, glint });
    }
    if (sill) { g.fillStyle = sill; g.fillRect(x - 0.08, y - 0.12, w + 0.16, 0.12); }
  },

  /**
   * A row of identical windows spread evenly across [x, x + w].
   * Give `count`, or `pitch` (centre to centre) to work the count out.
   */
  windowRow(g, x, y, w, { ww = 1.4, wh = 1.6, count, pitch = 3, margin = 0.8, ...win } = {}) {
    const n = count ?? Math.max(1, Math.floor((w - margin * 2 + (pitch - ww)) / pitch));
    const step = n > 1 ? (w - margin * 2 - ww) / (n - 1) : 0;
    const start = n > 1 ? x + margin : x + (w - ww) / 2;
    for (let i = 0; i < n; i++) draw.window(g, start + i * step, y, ww, wh, win);
  },

  /** Curtain wall: a grid of glass with thin mullions. spandrels = rows (from the bottom) drawn opaque. */
  curtain(g, x, y, w, h, { cols, rows, pw = 1.5, ph = 1.9, mullion = '#3a4149', mw = 0.07, spandrels = [], spandrel = '#6f7c88', top, bottom } = {}) {
    const nc = cols || Math.max(1, Math.round(w / pw));
    const nr = rows || Math.max(1, Math.round(h / ph));
    const cw = w / nc, ch = h / nr;
    draw.glass(g, x, y, w, h, { top, bottom, glint: false });
    for (const j of spandrels) { g.fillStyle = spandrel; g.fillRect(x, y + j * ch, w, ch); }
    g.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < nc; i += 3) g.fillRect(x + i * cw, y, cw, h);
    g.fillStyle = mullion;
    for (let i = 0; i <= nc; i++) g.fillRect(Math.min(x + w - mw, Math.max(x, x + i * cw - mw / 2)), y, mw, h);
    for (let j = 0; j <= nr; j++) g.fillRect(x, Math.min(y + h - mw, Math.max(y, y + j * ch - mw / 2)), w, mw);
  },

  /** Glazed entrance doors. */
  door(g, x, y, w, h, { leaves = 2, frame = '#262b31', fw = 0.08, solid = null } = {}) {
    g.fillStyle = frame;
    g.fillRect(x, y, w, h);
    const lw = (w - fw * (leaves + 1)) / leaves;
    for (let i = 0; i < leaves; i++) {
      const lx = x + fw + i * (lw + fw);
      if (solid) { g.fillStyle = solid; g.fillRect(lx, y + fw * 0.5, lw, h - fw * 1.5); }
      else draw.glass(g, lx, y + fw * 0.5, lw, h - fw * 1.5, { top: '#6e8ba1', bottom: '#3f5669' });
    }
  },

  /** Horizontal slats (plant screens, brise soleil seen face on). */
  louvres(g, x, y, w, h, { color = '#8d949b', pitch = 0.18, gap = 'rgba(0,0,0,0.35)' } = {}) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
    g.fillStyle = gap;
    for (let cy = y; cy < y + h; cy += pitch) g.fillRect(x, cy, w, pitch * 0.4);
  },

  /** Soft band of dirt/shadow along the top or bottom of a wall. */
  band(g, x, y, w, h, color) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  },

  /** Text that reads the right way up. (x, y) is the baseline anchor. */
  text(g, str, x, y, size, { color = '#fff', align = 'left', weight = 600, font = 'Helvetica, Arial, sans-serif', spacing = 0 } = {}) {
    g.save();
    g.translate(x, y);
    g.scale(1, -1);
    g.fillStyle = color;
    g.textAlign = align;
    g.textBaseline = 'alphabetic';
    g.font = `${weight} ${size}px ${font}`;
    if (spacing && 'letterSpacing' in g) g.letterSpacing = `${spacing}px`;
    g.fillText(str, 0, 0);
    g.restore();
  },
};

// ---------------------------------------------------------------- materials
const cache = new Map();
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
function tiled(key, tile, drawFn, { ppm = 24, ...opts } = {}) {
  return cached(key, () => {
    const map = paint(tile, tile, drawFn, { ppm });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshLambertMaterial({ map, ...opts });
    m.userData.tile = tile; // metres covered by one repeat; prism() and cap() scale UVs by it
    return m;
  });
}

/**
 * Tiling materials. UVs made by prism(), wall() and cap() are in metres, so
 * these repeat at real scale on any surface.
 */
export const mat = {
  flat: (color, opts = {}) => cached(`flat:${color}:${JSON.stringify(opts)}`, () => new THREE.MeshLambertMaterial({ color, ...opts })),
  brick: (color = '#a65a43', o = {}) => tiled(`brick:${color}:${JSON.stringify(o)}`, 4.96, (g, w, h) => draw.brick(g, 0, 0, w, h, { color, bw: 0.62, bh: 0.2, ...o })),
  render: (color = '#eeece6') => tiled(`render:${color}`, 6, (g, w, h) => { draw.fill(g, 0, 0, w, h, color); draw.mottle(g, 0, 0, w, h, { amount: 0.012, cell: 1.5 }); }, { ppm: 12 }),
  concrete: (color = '#c9c8c3') => tiled(`concrete:${color}`, 6, (g, w, h) => { draw.fill(g, 0, 0, w, h, color); draw.mottle(g, 0, 0, w, h, { amount: 0.04, cell: 0.5 }); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, w, 0.03); g.fillRect(0, 3, w, 0.03); g.fillRect(0, 0, 0.03, h); }, { ppm: 14 }),
  seam: (color = '#b9bec4', pitch = 0.5) => tiled(`seam:${color}:${pitch}`, pitch * 8, (g, w, h) => draw.seams(g, 0, 0, w, h, { color, pitch }), { ppm: 20 }),
  seamH: (color = '#b9bec4', pitch = 0.3) => tiled(`seamH:${color}:${pitch}`, pitch * 8, (g, w, h) => draw.seams(g, 0, 0, w, h, { color, pitch, horizontal: true }), { ppm: 20 }),
  panel: (color = '#d9dcdf', pw = 1.2, ph = 0.9) => tiled(`panel:${color}:${pw}:${ph}`, Math.max(pw, ph) * 4, (g, w, h) => draw.panels(g, 0, 0, w, h, { color, pw, ph }), { ppm: 28 }),
  roof: (color = '#d8d9d6') => tiled(`roof:${color}`, 8, (g, w, h) => { draw.fill(g, 0, 0, w, h, color); g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, 0, w, 0.05); g.fillRect(0, 0, 0.05, h); }, { ppm: 10 }),
  paving: (color = '#d6d2c8', size = 0.6) => tiled(`paving:${color}:${size}`, size * 8, (g, w, h) => draw.panels(g, 0, 0, w, h, { color, pw: size, ph: size, joint: 'rgba(0,0,0,0.13)', jw: 0.025, vary: 0.03 }), { ppm: 24 }),
  asphalt: (color = '#b9bcc1') => tiled(`asphalt:${color}`, 8, (g, w, h) => { draw.fill(g, 0, 0, w, h, color); draw.mottle(g, 0, 0, w, h, { amount: 0.03, cell: 0.4 }); }, { ppm: 10 }),
  grass: (color = '#b9d99a') => tiled(`grass:${color}`, 12, (g, w, h) => { draw.fill(g, 0, 0, w, h, color); draw.mottle(g, 0, 0, w, h, { amount: 0.035, cell: 0.75 }); }, { ppm: 8 }),
  /** Reflective glass for real glazed volumes (atria, curtain walls built as geometry). */
  glass: (color = '#5f7f97', opacity = 1) => cached(`glass:${color}:${opacity}`, () => new THREE.MeshPhongMaterial({ color, specular: '#ffffff', shininess: 90, transparent: opacity < 1, opacity })),
  /** Dark frame metal. */
  frame: (color = '#30363d') => cached(`frame:${color}`, () => new THREE.MeshLambertMaterial({ color })),
};

// ---------------------------------------------------------------- geometry
function quadGeometry(a, b, y0, y1, u0, u1, v0, v1) {
  const g = new THREE.BufferGeometry();
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  const nx = -dz / l, nz = dx / l;
  g.setAttribute('position', new THREE.Float32BufferAttribute([a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([nx, 0, nz, nx, 0, nz, nx, 0, nz, nx, 0, nz], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/**
 * A vertical wall from a = [x, z] to b = [x, z] between heights y0 and y1.
 * Seen from outside, a is on the left. With a tiling material the UVs are in
 * metres; pass { stretch: true } to map the material once across the wall.
 */
export function wall(a, b, y0, y1, material, { stretch = false, uStart = 0 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const tile = material.userData?.tile;
  const geometry = stretch || !tile
    ? quadGeometry(a, b, y0, y1, 0, 1, 0, 1)
    : quadGeometry(a, b, y0, y1, uStart / tile, (uStart + len) / tile, y0 / tile, y1 / tile);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.len = len;
  return mesh;
}

/**
 * A wall with its own painted texture. drawFn(g, w, h) paints it in metres,
 * origin bottom left, as seen from outside (a on the left, b on the right).
 */
export function paintedWall(a, b, y0, y1, drawFn, { ppm = 20, side = THREE.DoubleSide } = {}) {
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const h = y1 - y0;
  const map = paint(w, h, drawFn, { ppm });
  return new THREE.Mesh(quadGeometry(a, b, y0, y1, 0, 1, 0, 1), new THREE.MeshLambertMaterial({ map, side }));
}

/** Compass side a wall faces, from its outward normal: 'N' | 'E' | 'S' | 'W'. */
export function facing(a, b) {
  const nx = -(b[1] - a[1]), nz = b[0] - a[0];
  if (Math.abs(nx) > Math.abs(nz)) return nx > 0 ? 'E' : 'W';
  return nz > 0 ? 'S' : 'N';
}

/**
 * Paint every edge of a footprint. drawFn(g, w, h, info) is called per edge with
 * info = { i, a, b, len, side: 'N'|'E'|'S'|'W', angle } and may return false to
 * skip that edge. Edges shorter than minLen get `fallback` (a material) instead.
 */
export function facades(ring, y0, y1, drawFn, { ppm = 20, minLen = 0.6, fallback = null } = {}) {
  const pts = outward(ring);
  const group = new THREE.Group();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.02) continue;
    if (len < minLen) { if (fallback) group.add(wall(a, b, y0, y1, fallback)); continue; }
    const info = { i, a, b, len, side: facing(a, b), angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    let skipped = false;
    const mesh = paintedWall(a, b, y0, y1, (g, w, h) => { if (drawFn(g, w, h, info) === false) skipped = true; }, { ppm });
    if (skipped) { mesh.material.map.dispose(); mesh.material.dispose(); if (fallback) group.add(wall(a, b, y0, y1, fallback)); }
    else group.add(mesh);
  }
  return group;
}

/** Flat polygon at height y facing up (or down with { down: true }). holes = list of rings. */
export function cap(ring, y, material, { holes = [], down = false } = {}) {
  const pts = toPts(ring);
  const holePts = holes.map(toPts);
  const contour = pts.map(([x, z]) => new THREE.Vector2(x, z));
  const holeVecs = holePts.map((h) => h.map(([x, z]) => new THREE.Vector2(x, z)));
  // triangulateShape wants the contour and the holes wound in opposite directions
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  for (const h of holeVecs) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
  const faces = THREE.ShapeUtils.triangulateShape(contour, holeVecs);
  const all = contour.concat(...holeVecs);
  const tile = material.userData?.tile || 1;
  const pos = [], nor = [], uv = [], idx = [];
  for (const v of all) { pos.push(v.x, y, v.y); nor.push(0, down ? -1 : 1, 0); uv.push(v.x / tile, -v.y / tile); }
  for (const [i, j, k] of faces) {
    const a = all[i], b = all[j], c = all[k];
    // y component of (b - a) x (c - a) in (x, y, z) space with y = 0
    const up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y);
    if (up > 0 !== down) idx.push(i, j, k); else idx.push(i, k, j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return new THREE.Mesh(g, material);
}

/**
 * Extrude a footprint from y0 to y1. `side` and `top` are materials (top
 * defaults to side). Returns a Group. Pass top: null for walls only.
 */
export function prism(ring, y0, y1, { side, top, holes = [], bottom = false } = {}) {
  const group = new THREE.Group();
  const add = (pts) => {
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const m = wall(a, b, y0, y1, side, { uStart: u });
      u += m.userData.len;
      group.add(m);
    }
  };
  add(outward(ring));
  for (const h of holes) add(outward(h).reverse());
  const topMaterial = top === undefined ? side : top;
  if (topMaterial) group.add(cap(ring, y1, topMaterial, { holes }));
  if (bottom) group.add(cap(ring, y0, typeof bottom === 'object' ? bottom : side, { holes, down: true }));
  return group;
}

/** Parapet: a thin upstand around a roof edge. */
export function parapet(ring, y, { height = 0.5, thickness = 0.35, material }) {
  const outer = outward(ring);
  const inner = inset(outer, thickness);
  const group = new THREE.Group();
  group.add(prism(outer, y, y + height, { side: material, top: null }));
  group.add(prism(inner.slice().reverse(), y, y + height, { side: material, top: null }));
  group.add(cap(outer, y + height, material, { holes: [inner] }));
  return group;
}

/** Axis-aligned box centred on (x, z) sitting on y0, optionally turned by rotY (radians). */
export function box(x, y0, z, sx, sy, sz, material, rotY = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y0 + sy / 2, z);
  mesh.rotation.y = rotY;
  return mesh;
}

/** A box laid along the ground line a -> b: length |ab|, given width and height, base at y0. */
export function beam(a, b, y0, width, height, material) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, height, width), material);
  mesh.position.set((a[0] + b[0]) / 2, y0 + height / 2, (a[1] + b[1]) / 2);
  mesh.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  return mesh;
}

/** Vertical cylinder (column, flue, bollard). */
export function column(x, y0, z, radius, height, material, segments = 8) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  mesh.position.set(x, y0 + height / 2, z);
  return mesh;
}

/** Mesh from raw arrays. positions [x,y,z,...], indices, optional uvs. Normals are computed (flat if `flat`). */
export function mesh(positions, indices, material, { uvs = null, flat = true } = {}) {
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (uvs) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  if (flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

/** A low-poly tree. kind: 'round' | 'cone'. */
export function tree(x, z, { height = 7, kind = 'round', color = '#7fae62', seed = 1 } = {}) {
  const r = rng(seed * 7919 + 13);
  const group = new THREE.Group();
  const trunkH = height * 0.32;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, trunkH, 5), mat.flat('#7a6652'));
  trunk.position.y = trunkH / 2;
  group.add(trunk);
  const crownMat = mat.flat(shade(color, (r() - 0.5) * 0.08), { flatShading: true });
  if (kind === 'cone') {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(height * 0.24, height * 0.8, 6), crownMat);
    crown.position.y = trunkH * 0.7 + height * 0.4;
    group.add(crown);
  } else {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(height * 0.34, 0), crownMat);
    crown.position.y = trunkH + height * 0.3;
    crown.scale.y = 1.05;
    crown.rotation.y = r() * Math.PI;
    group.add(crown);
  }
  group.position.set(x, 0, z);
  return group;
}

/** Local frame for a building that is not square to north. */
export function frame(origin, angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    /** local (u along the building, v across) -> world [x, z] */
    w: (u, v) => [origin[0] + u * c - v * s, origin[1] + u * s + v * c],
    /** world -> local */
    l: (x, z) => { const dx = x - origin[0], dz = z - origin[1]; return [dx * c + dz * s, -dx * s + dz * c]; },
    angle,
  };
}

// ---------------------------------------------------------------- solid cores
/** Is the point inside the ring (x/z plane)? */
export function pointInRing(x, z, ring) {
  const pts = toPts(ring);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function segDist(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}
function segCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/**
 * The ring moved inwards by d, or null when the result is not safely inside
 * `within` (thin necks, spikes, cut corners). Cores must never show outside,
 * so the test is always made against the true outline.
 */
export function safeInset(ring, d = 0.4, within = ring) {
  const src = outward(ring);
  if (src.length < 3) return null;
  const pts = inset(src, d);
  const lim = outward(within);
  const n = lim.length;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    if (!pointInRing(p[0], p[1], lim)) return null;
    for (let k = 0; k < n; k++) {
      const a = lim[k], b = lim[(k + 1) % n];
      if (segDist(p[0], p[1], a, b) < d * 0.6) return null;
      if (segCross(p, q, a, b)) return null;
    }
  }
  // the inset ring must not have turned inside out or crossed itself
  if (ringArea(pts) >= 0) return null;
  for (let i = 0; i < pts.length; i++) for (let k = i + 2; k < pts.length; k++) {
    if (i === 0 && k === pts.length - 1) continue;
    if (segCross(pts[i], pts[(i + 1) % pts.length], pts[k], pts[(k + 1) % pts.length])) return null;
  }
  return pts;
}

/** Core for awkward outlines: rows of blocks on a grid, each well inside the walls. Walls only, like core(). */
function gridCore(ring, holes, y0, y1, material, margin, cell = 1.25) {
  const pts = toPts(ring);
  const rings = [pts, ...holes.map(toPts)];
  const edges = [];
  for (const r of rings) for (let i = 0; i < r.length; i++) edges.push([r[i], r[(i + 1) % r.length]]);
  const b = ringBounds(pts);
  const need = margin + cell * 0.71;
  const group = new THREE.Group();
  const pos = [], idx = [];
  for (let z = b.z0; z < b.z1; z += cell) {
    let start = null;
    for (let x = b.x0; ; x += cell) {
      const cx = x + cell / 2, cz = z + cell / 2;
      let ok = x < b.x1 && pointInRing(cx, cz, pts) && !holes.some((h) => pointInRing(cx, cz, h));
      if (ok) for (const [p, q] of edges) if (segDist(cx, cz, p, q) < need) { ok = false; break; }
      if (ok && start == null) start = x;
      if (!ok && start != null) {
        const c = [[start, z], [x, z], [x, z + cell], [start, z + cell]];
        for (let i = 0; i < 4; i++) {
          const p = c[i], q = c[(i + 1) % 4], k = pos.length / 3;
          pos.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y1, p[1]);
          idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
        }
        start = null;
      }
      if (x >= b.x1) break;
    }
  }
  if (pos.length) group.add(mesh(pos, idx, material));
  return group;
}

/**
 * Opaque lining for a shell: a second, plain wall just inside the real ones,
 * so no gap in a facade can ever show a hollow building. It keeps clear of
 * the walls (d) and is never allowed outside the outline. It has no lid (the
 * roof is the lid) and takes the colour of the walls: at a grazing angle the
 * renderer can let a pixel of a hidden surface through an edge in front of
 * it, and a lid under a roof edge, or a dark lining, would show as specks.
 */
export function core(ring, y0, y1, { d = 0.5, color = '#c9c8c3', holes = [] } = {}) {
  if (y1 - y0 < 0.2) return new THREE.Group();
  const material = mat.flat(color, { side: THREE.DoubleSide });
  const outline = toPts(ring);
  const pts = safeInset(simplify(outline, 0.4, 0.03), d, outline);
  let grown = [];
  let ok = !!pts;
  if (ok) for (const hole of holes) {
    // courtyards stay clear: each hole is grown by the same margin
    const h = inset(simplify(hole, 0.4, 0.03), -d);
    if (h.length < 3 || h.some(([x, z]) => !pointInRing(x, z, pts))) { ok = false; break; }
    grown.push(h);
  }
  const group = ok
    ? prism(pts, y0, y1, { side: material, top: null, holes: grown })
    : gridCore(outline, holes, y0, y1, material, d);
  group.traverse((o) => { if (o.isMesh) o.userData.noShadow = true; });
  group.name = 'core';
  return group;
}

/** Real see-through glazing between a and b with a painted grid of mullions. */
export function glassWall(a, b, y0, y1, { pw = 1.4, ph = 1.9, mullion = '#30363d', mw = 0.08, tint = 'rgba(120,160,190,0.34)', ppm = 16 } = {}) {
  const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const h = y1 - y0;
  const map = paint(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = tint;
    g.fillRect(0, 0, w, h);
    const nc = Math.max(1, Math.round(w / pw)), nr = Math.max(1, Math.round(h / ph));
    g.fillStyle = mullion;
    for (let i = 0; i <= nc; i++) g.fillRect(Math.min(w - mw, Math.max(0, (i * w) / nc - mw / 2)), 0, mw, h);
    for (let j = 0; j <= nr; j++) g.fillRect(0, Math.min(h - mw, Math.max(0, (j * h) / nr - mw / 2)), w, mw);
  }, { ppm });
  const mesh = new THREE.Mesh(quadGeometry(a, b, y0, y1, 0, 1, 0, 1), new THREE.MeshLambertMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  mesh.userData.noShadow = true;
  mesh.renderOrder = 2;
  return mesh;
}
