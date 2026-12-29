// The Engineering Building indoors, as it stands: checked against Jim Carney's review of
// 17 December 2026 (43 notes, 36 of them with photos). Everything here is in the building's own
// axes: u runs north along the east front, v runs west. The settings are listed in inside.js.

const ORANGE = '#e8890c', YELLOW = '#f2c10f', LIME = '#b5c417', GREEN = '#5fae1f', CREAM = '#e6d5c6';

// the doors across the long corridor: where it meets each wing, and the way into the wing (1 north, -1 south).
// shut: the leaves that stand shut until someone comes up to them (0 the east one, 1 the west one)
const ACROSS = {
  1: [[12.31, -1, [0]], [19.77, 1, [0]], [31.47, -1, [0]], [38.93, 1, [1]], [51.21, -1, []], [58.15, 1, []], [69.94, -1, [1]], [77.4, 1, [0]], [89.11, -1, [0]], [96.64, 1, [0]]],
  2: [[12.38, -1, [0, 1]], [19.51, 1, [0]], [31.63, -1, [0]], [38.58, 1, [0]], [50.91, -1, [0]], [57.98, 1, [0]], [69.91, -1, [0]], [77.11, 1, [0]], [89.32, -1, [0]], [96.62, 1, [0]]],
};
const SPAN = { 1: [21.44, 23.55], 2: [20.83, 23.2] }; // from wall to wall on each floor
const across = Object.entries(ACROSS).flatMap(([j, list]) => list.map(([u, to, shut]) => ({ j: +j, u, to, shut, v: SPAN[j] })));

export const ENGINEERING = {
  pal: {
    frame: '#26211f', steel: '#1b1c20', fascia: '#2a2b30', timber: '#a5643a', timberDark: '#7f4727', handrail: '#c58f5c',
    hall: '#bccabf', entrance: '#565b61', core: '#b3c0bf', tread: '#7f9098',
  },
  detail: true,
  evenStairs: true,
  mainDoor: 2.5,
  open: { X103: 'hall', Y103: 'hall', Y206: 'hall', 'Café West': 'cafe', U300: true },
  entranceFit: null,
  halls: [[2, 102, 22]], // the corridor of the Z wing, a closed room on the map
  // the first floor walkways round the two open courts are outdoors, behind glass
  decks: [{ j: 1, at: [35.2, 22.6], v: 21.45, door: [31.75, 32.75] }, { j: 1, at: [74.0, 22.6], v: 21.28, door: [70.2, 71.2] }],

  doorAt: [
    ...across.map(({ j, u, v }) => ({ j, a: [u, v[0]], b: [u, v[1]] })),
    { j: 0, a: [44.2, 0.03], b: [46.9, 0.03], ext: 1 }, // the front doors
    { j: 0, a: [50.94, 2.21], b: [50.94, 4.74] }, // from the entrance hall to the atrium
    { j: 0, a: [57.7, 6.78], b: [57.7, 8.5] }, // X103
    { j: 1, a: [23.72, 21.16], b: [24.68, 21.16] }, // V201
    { j: 1, a: [12.35, 28.3], b: [12.35, 29.6] }, // U212
    { j: 1, a: [50.7, 45.5], b: [50.7, 46.85] }, // W208
    { j: 2, a: [5.45, 17.67], b: [6.62, 17.67] }, // the U stairs to U300
    { j: 2, a: [23.5, 20.73], b: [24.5, 20.73] }, // the V stairs and V300
  ],
  // look: 'timber' (reddish, a big glass pane), 'black' (the same in thin black frames), 'solid' (timber, a narrow pane) or 'white'
  // side: a glazed panel beside the doors, over: glass above them up to this height, louvre: a dark band above them,
  // to: the side they open to, narrow: the width of a narrow second leaf
  doorLooks: [
    ...across.map(({ j, u, v, to, shut }) => ({ j, at: [u, (v[0] + v[1]) / 2], look: 'timber', side: j === 1 ? 0.44 : 0.5, over: j === 1 ? 2.75 : 0, to, shut, keepLeft: j === 1 && (u === 51.21 || u === 69.94) })),
    { j: 0, at: [50.94, 3.48], look: 'black', side: 0.72, over: 2.85, to: 1, shut: [0, 1] },
    { j: 0, at: [45.55, 0.03], look: 'black', to: 1, shut: [], front: true },
    { j: 0, at: [57.7, 7.64], look: 'solid', louvre: 0.55, to: 1, shut: [0, 1] },
    { j: 0, at: [57.7, 5.26], look: 'timber', louvre: 0.55 },
    { j: 0, at: [57.7, 3.84], look: 'timber', louvre: 0.55 },
    { j: 1, at: [24.2, 21.16], look: 'white' },
    { j: 1, at: [12.34, 26.15], look: 'white', narrow: 0.36 },
    { j: 1, at: [12.35, 28.95], look: 'white', narrow: 0.36 },
    { j: 1, at: [50.7, 46.17], look: 'white', narrow: 0.42 },
    { j: 2, at: [6.03, 17.67], look: 'white', to: -1, shut: [], pink: true },
    { j: 2, at: [24.0, 20.73], look: 'white', to: 1, shut: [], single: true },
    { j: 2, at: [3.16, 23.33], look: 'white' },
    { j: 2, at: [9.0, 23.4], look: 'white' },
    ...[[4.3, 12.2], [4.32, 16.08], [5.34, 9.72], [7.22, 9.72], [8.26, 16.7], [8.25, 12.2]].map((at) => ({ j: 2, at, look: 'white', narrow: at[0] > 8 ? 0.5 : 0 })), // round the U300 lobby
  ],

  kinds: [
    { j: [0], u: [38, 51], v: [5.6, 6.2], kind: 'cafe' },
    { j: [0, 1], u: [38, 39.2], v: [0, 6.2], kind: 'wall' },
    { j: [1], u: [50.9, 51.5], v: [0, 6.25], kind: 'wall' }, // above the glass doors
    { j: [2], u: [0, 0.6], v: [20.5, 23.8], kind: 'wall' }, // the south end of the corridor
    { j: [2], u: [24.5, 25.1], v: [17.7, 20.7], kind: 'open' }, // the V stairs are open to the way into V300
  ],

  stairPaint: [[-1, 13, ORANGE], [19, 32, YELLOW], [38, 51.5, LIME], [57, 70.5, GREEN]],
  paint: [
    { j: [0], u: [38.79, 51.0], v: [-0.2, 6.4], hex: CREAM }, // the entrance hall
    { j: [1], u: [38.79, 51.15], v: [-0.2, 6.25], hex: CREAM },
    { j: [1], u: [38.9, 45.6], v: [21.3, 21.9], hex: LIME },
    { j: [1], u: [24.95, 32], v: [21.1, 21.7], hex: YELLOW },
    { j: [1], u: [58.1, 62.4], v: [21.25, 21.9], hex: YELLOW },
    { j: [1], u: [62.4, 70], v: [21.25, 21.9], hex: GREEN },
    { j: [2], u: [58, 69.9], v: [20.7, 21.2], hex: GREEN },
    { j: [2], u: [12.4, 14.5], v: [22.9, 23.42], hex: ORANGE },
    { j: [2], u: [69.9, 72.2], v: [22.9, 23.42], hex: LIME },
    { j: [2], u: [0.5, 5.2], v: [20.7, 21.2], hex: YELLOW },
    { j: [2], u: [8.0, 8.2], v: [9.7, 17.6], hex: YELLOW }, // one wall of the U300 lobby
  ],
  windows: [
    // the stairwells end in a solid wall with one narrow window and a bright panel beside it
    ...[[0.3, YELLOW], [31.7, '#f7d95a'], [38.75, '#d3dd4e'], [70.1, '#a6cf2a'], [77.2, '#ffffff'], [108.6, '#ffffff']]
      .flatMap(([u, hex]) => [1, 2].map((j) => ({ j, at: [u, 19.6], w: 0.36, y: [0.3, 1.75], panel: { w: 1.0, hex } }))),
    // the entrance hall's south wall: a slot, a glass door, and a window up high
    { j: 0, at: [38.7, 2.75], w: 0.36, y: [0.35, 2.6] },
    { j: 0, at: [38.7, 4.45], w: 1.05, y: [0, 2.15], door: true },
    { j: 1, at: [38.9, 2.9], w: 1.5, y: [1.0, 2.9] },
    // over the glass doors, with the slats of the entrance hall behind
    { j: 1, at: [51.2, 1.1], w: 0.6, y: [0.1, 2.2], panel: { w: 0.9, hex: '#c07a4a' } },
    { j: 1, at: [51.2, 3.1], w: 1.5, y: [0.1, 2.2] },
  ],
  clear: [{ j: 1, u: [12, 13], v: [14.4, 17.4] }], // no windows where the COMAND board hangs
};
