// Plain massing for buildings that do not have a hand-built model yet: each
// floor outline extruded, white render with a band of windows per storey.
// Every storey is a closed box (walls, roof, soffit) with a solid core, so
// the shell never shows a hollow inside.

import * as THREE from 'three';
import * as kit from '../kit.js';

/**
 * floorY = slab level of each floor. tops = roof level of each floor's outline
 * (from the LiDAR where it exists); a floor that does not rise above the one
 * below it is left out.
 */
export function buildGeneric({ building }, { floorH = 3.8, floorY, tops, wallColor = '#f2f1ed', roofColor = '#d9dad6' } = {}) {
  const group = new THREE.Group();
  const roof = kit.mat.roof(roofColor);
  const trim = kit.mat.flat(kit.shade(wallColor, -0.12));
  const soffit = kit.mat.flat(kit.shade(wallColor, -0.2));
  const plain = kit.mat.flat(wallColor, { side: THREE.DoubleSide });
  const levelY = floorY || building.floors.map((_, i) => i * floorH);
  const topY = tops || building.floors.map((_, i) => (i + 1) * floorH);
  building.floors.forEach((floor, i) => {
    const y0 = i === 0 ? 0 : Math.max(levelY[i], topY[i - 1]);
    const y1 = topY[i];
    if (y1 - y0 < 1.2) return;
    const storeys = Math.max(1, Math.round((y1 - y0) / 4.2));
    const sh = (y1 - y0) / storeys;
    for (const rings of floor.outline) {
      const outer = kit.simplify(rings[0], 0.5);
      const holes = rings.slice(1).map((h) => kit.simplify(h, 0.5)).filter((h) => h.length >= 3);
      if (outer.length < 3) continue;
      const paint = (g, w, h) => {
        kit.draw.fill(g, 0, 0, w, h, wallColor);
        kit.draw.mottle(g, 0, 0, w, h, { amount: 0.02 });
        if (i === 0) kit.draw.band(g, 0, 0, w, 0.25, 'rgba(0,0,0,0.10)');
        for (let s = 0; s < storeys; s++) {
          if (s > 0) kit.draw.band(g, 0, s * sh - 0.06, w, 0.12, 'rgba(0,0,0,0.08)');
          if (w > 3.5 && sh > 3) kit.draw.windowRow(g, 0, s * sh + 1, w, { ww: 1.5, wh: 1.7, pitch: 3.2, margin: 1 });
        }
      };
      group.add(kit.facades(outer, y0, y1, paint, { ppm: 14, fallback: plain }));
      for (const hole of holes) group.add(kit.facades(kit.outward(hole).reverse(), y0, y1, paint, { ppm: 14, fallback: plain }));
      group.add(kit.cap(outer, y1, roof, { holes }));
      if (i > 0) group.add(kit.cap(outer, y0 - 0.02, soffit, { holes, down: true }));
      group.add(kit.parapet(outer, y1, { height: 0.45, thickness: 0.3, material: trim }));
      group.add(kit.core(outer, y0 + 0.05, y1 - 0.3, { holes, color: wallColor }));
    }
  });
  return group;
}
