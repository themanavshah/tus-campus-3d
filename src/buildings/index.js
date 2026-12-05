// Registry of exterior models. A building without a hand-built model gets the
// plain massing from generic.js.

import engineering from './engineering.js';
import main from './main.js';
import arena from './arena.js';
import { buildGeneric } from './generic.js';

const MODELS = { engineering, main, arena };

// Heights for the plain buildings, from the OPW open LiDAR (2 m grid, flown
// 2011): roof level above ground of each floor's outline, and the slab levels
// that follow from it. The Mary Ward Centre was built later, so it has none.
const HEIGHTS = {
  polymer: { floorY: [0], tops: [5.5] },
  htl: { floorY: [0, 4.2], tops: [4.2, 8.4] },
  mccormack: { floorY: [0, 4.5], tops: [9.0, 9.0] }, // the single-storey halls are as tall as the two-storey part
  nursing: { floorY: [0, 4.75], tops: [4.75, 9.5] },
  trades: { floorY: [0, 3.7], tops: [5.0, 7.4] }, // workshops: taller single-storey bays
  mirc: { floorY: [0, 3.85], tops: [3.9, 7.7] },
  maryward: { floorY: [0, 3.9, 7.8], tops: [3.9, 7.8, 11.7] },
};

export function modelFor(building) {
  const model = MODELS[building.id];
  if (model) return model;
  const h = HEIGHTS[building.id];
  const floorH = h ? h.floorY[1] ?? h.tops[0] : 3.8;
  const floorY = h ? h.floorY : building.floors.map((_, i) => i * floorH);
  return {
    id: building.id,
    floorH,
    floorY,
    build: (ctx) => buildGeneric(ctx, { floorH, floorY, tops: h?.tops }),
  };
}
