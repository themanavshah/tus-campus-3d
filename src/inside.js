// Walking through the inside of a building: full-height walls, ceilings,
// glazing, balustrades round the atria, doors with their room number, stairs
// between the floors, and a first-person walker that cannot pass through any
// of it. Everything is generated from the same floor data as the plans.
//
// Corridors, atria, stairwells and the halls listed in `open` can be entered.
// Every other room stays behind its closed, numbered door.

import * as THREE from 'three';
import { roofY as arenaRoofY } from './buildings/arena.js';
import { createFittings, createTrack } from './inside-fit.js';
import { createJump } from './jump.js';
import { ENGINEERING } from './inside-engineering.js';

/** A building frame turned by an angle: u runs along the building, v across it. */
const turned = (origin, angle) => ({ origin, un: [Math.cos(angle), Math.sin(angle)], vn: [-Math.sin(angle), Math.cos(angle)] });

// One entry for each building that can be walked through.
//   origin, un, vn  the building's own axes (stairs, furniture and ceilings are laid out along them)
//   open            rooms that can be walked into, and how they are furnished
//   entrance        the name of the hall inside the main doors
//   tags            names and fittings for spaces the map leaves unnamed, found by a point (floor, u, v)
//   doorways        ground floor doorways the map draws as a pair of narrow doors, or narrower than the building's
//                   own model shows them: the doors on the wall line at `at` (u, v) become one opening, at least `w` wide
//                   (`alone`: widen just the nearest door, not the doors in line with it)
//   stairs          'rooms': only enclosed stair rooms join the floors. Otherwise every stair on the map does.
//   atriumStairs    an open stair in the middle of each long atrium, bar those in `bare`: the atria (found by a
//                   point u, v) that have none
//   tall            spaces that rise to the roof, with `roof` (height above the base) and `outer` (their outside wall)
//   cuts            openings the map draws as floor: on floor j, a ring of (u, v) points round the opening and `c`, a
//                   point inside it. The map's walls in it go, a rail stands on every edge bar those in `bare`.
//   flight          one straight open stair placed by hand: on floor j, the middle of its foot (u, v), rising along
//                   +u (dir 1) or -u (dir -1), or along v with `along: 'v'`. The map's own stair there is left out.
//   dropWalls       inside walls the map draws where none stands (a stair's own outline, say): on floor j, the wall through `at` (u, v)
//   stairStyle      colours of the open stairs: steel, tread, handrail, soffit
//   glassAt         walls within r of a point (u, v, r) are glazed, in frames of `frame`
//   leafDoors       open doorways near these points (u, v) get a pair of timber doors standing open
//   alcoves         doors near these points (u, v) are open alcoves with the room's name on the back wall
//   doorFrame       colour of the frames of the glass doors outside
//   closed          spaces the map lets people into that are not open to them: (floor, x, z) on the map
//   halls           closed rooms on the map that are corridors: (floor, u, v)
//   decks           outdoor walkways the map draws as one space with the corridor beside them: on floor j, the space at
//                   `at` (u, v) is corridor on the far side of the line v = `v` and walkway on the near side, with glazing
//                   along the line and a glass door to the walkway from u = door[0] to door[1]
//   doorAt          doors put where they stand: on floor j, from `a` to `b` (u, v). Any door already there goes.
//   doorLooks       how the doors near a point (j, u, v) are made: see doorSet() and shutDoor()
//   mainDoor        the main way in is the widest outside door at least this wide, where only one door is open
//   kinds           what a wall is, whatever is on its sides: on floors j, in the box u, v
//   paint           colours of the wall faces in a box (floors j, u, v); stairs: the colours of the stair rooms, by u
//   windows         openings in solid walls: on floor j, the middle (u, v), width, and bottom and top above the floor
//   detail          the finishes of a building checked against photos: block walls on the courts, windows on the atria
//   pal             the building's own colours, in place of those in PAL
const CONFIG = {
  engineering: {
    // u runs north along the east front, v runs west
    origin: [-91.2, -57.5],
    un: [-0.03135, -0.99951],
    vn: [-0.99951, 0.03135],
    entrance: 'W00',
    names: { W00: 'Entrance Hall', X103: 'Practice Hall X103', Y103: 'Practice Hall Y103', Y206: 'Practice Hall Y206' },
    stairs: 'rooms',
    // the middle atrium has the open stair; the atria by the U and Y wings have none
    atriumStairs: { bare: [[16.1, 11.6], [93, 11.5]] },
    // Sahir's review of 6 December 2026: the wall by X102 is glass
    glassAt: [[51.0, 7.9, 1.6]],
    ...ENGINEERING,
  },
  main: {
    // u runs east along the south wing, v runs south towards the Dublin Road
    ...turned([-8.0, 86.4], Math.atan2(20.5, 57.7)),
    open: { Library: 'library', 'Douglas Hyde Theatre': 'theatre', 'Student Canteen': 'canteen', 'Café Barista': 'tables' },
    entrance: 'Main Building Foyer',
    entranceFit: 'desk',
    names: { 'Main Building Foyer': 'Main Foyer' },
    // the front porch on the Dublin Road side (a lobby with two pairs of doors) and the door on the link by the plaza,
    // then the double doors into the Douglas Hyde Theatre (from the canteen and from the foyer) and to the east corridor
    doorways: [{ at: [-7.3, 5.9] }, { at: [-7.3, 4.1] }, { at: [72.0, -22.0], w: 2.4 }, { at: [-16.1, -8.2], w: 1.7 }, { at: [-10.2, -4.2], w: 1.6 }, { at: [-5.3, 0.9], w: 1.7 }, { at: [-5.15, -6.1], w: 1.9, alone: true }],
    leafDoors: [[-16.1, -8.2], [-10.2, -4.2], [-5.3, 0.9]],
    // the toilets off the foyer have no door, just a wide alcove
    alcoves: [[-5.15, -6.1]],
    // from Sahir's photos (10 December 2026): the first floor is open over the west half of the canteen, under the
    // glazed roof, with a gallery on three sides. The west edge meets the wall, so it has no rail. The notch on the
    // south side holds the straight stair, which rises east to the gallery.
    cuts: [{
      j: 1,
      uv: [[-25.8, -26.9], [-0.6, -26.9], [-0.6, -19.0], [-8.0, -19.0], [-8.0, -16.6], [-17.6, -16.6], [-17.6, -19.0], [-25.8, -19.0]],
      c: [-13, -23],
      bare: [7],
    }],
    flight: { j: 0, foot: [-16.0, -17.65], dir: 1 },
    stairStyle: { steel: '#e9ebea', tread: '#8f969e', handrail: '#30353d', soffit: '#f4f4f1' },
    // the library's glass front on the canteen, in teal frames
    glassAt: [[-27.3, -12.5, 3.6]],
    frame: '#2f8177',
    doorFrame: '#2f8177', // the front doors, in the building's teal (Sahir's photo, 10 December 2026)
    // the Douglas Hyde Theatre: curved rows stepping down to the stage (R0: the first row's distance from the stage)
    rake: { R0: 4.6, GO: 1.0, RISE: 0.12, ROWS: 12 },
    // what stands in the canteen, from the photos, in (u, v): areas are [u0, u1, v0, v1]
    canteen: {
      bar: [-26.8, -18.4, -25.6, -14.8], // a timber floor with high tables and stools, behind rope barriers
      dining: [[-14.6, -1.4, -28.2, -19.6], [1.6, 9.6, -28.2, -19.8]], // long white tables, grey and black chairs
      pillars: [[-0.6, -26.9], [-0.6, -19.0], [-13.0, -26.9], [9.3, -19.4]], // round teal columns marked Zone 2
      kiosk: [-11.15, -10.2, -7.2, -5.2], // the wooden office kiosk with its glass upper half
      lockers: [-22.6, -17.4, -9.2], // a bank along the south wall, facing north
      vending: [[-9.6, -17.65, -1], [2.95, -28.25, 1]], // TUS machines: under the stair, and by the servery
      recycling: [1.0, -22.6],
      trolley: [2.9, -23.3],
      sculpture: [-17.0, -22.2],
      sign: [11.1, -28.85, 'Centrepoint Restaurant'], // over the servery, facing south
      bench: [-15.6, -10.8, -16.4], // timber, along the foot of the stair
    },
  },
  arena: {
    // u runs east along the ridge of the hall, v runs south across the span
    ...turned([30, -32.6], THREE.MathUtils.degToRad(-3.2)),
    open: { 'Indoor Athletics Track': 'track', 'Warm Up Track': 'warmup', Foyer: true, GYM: 'gym' },
    names: { 'Indoor Athletics Track': 'Athletics Track', GYM: 'Gym' },
    // the unnamed hall inside the main doors, and the steps between the mezzanine and the warm-up track
    tags: [{ j: 0, uv: [75, 30], n: 'Entrance Foyer', fit: 'desk' }, { j: 1, uv: [61.65, 24.35], n: 'Warm Up Track', open: true }],
    tall: ['Indoor Athletics Track', 'Warm Up Track'],
    roof: (x, z) => arenaRoofY(x, z) - 0.3,
    // the hall is glazed along the north side and round both ends as far as the ridge; the south is solid
    outer: (u, v) => (v < 0 ? 'glass' : 'wall'),
  },
  // The four buildings below have no photos or reviews yet, so they are fitted from the plan alone: the corridors,
  // doors and stairs the map draws, and plain furniture only in the rooms whose names say what they are for.
  polymer: {
    // u runs north along the east front, v runs west
    origin: [-156.5, -49.4],
    un: [-0.0349, -0.99939],
    vn: [-0.99939, 0.0349],
    open: { 'Reception APT': 'desk' },
    names: { 'Reception APT': 'Reception' },
    // the unnamed lobby inside the front door
    tags: [{ j: 0, uv: [15.1, 0.9], n: 'Entrance', fit: 'entrance' }],
    // the front door on the east side, drawn as a single narrow door: a pair, like the other buildings' ways in
    doorways: [{ at: [13.6, 1.1], w: 1.8, alone: true }],
    height: 4.2, // one storey only: how high it is from floor to floor
  },
  mccormack: {
    // u runs south along the hall, v runs east
    origin: [113.8, 22.34],
    un: [-0.31730, 0.94832],
    vn: [0.94832, 0.31730],
    // the hall rises through both floors (the map leaves an opening over it upstairs, walled in and roofed);
    // the Students Union has tables, the meeting room a table, the stage is left clear
    open: { 'Multi Purpose hall': true, 'Students Union': 'tables', 'Meeting Room': 'tables', Stage: true },
    names: { 'Multi Purpose hall': 'Multi Purpose Hall' },
    // the map draws the stair by the Stage as a wall across its room upstairs; the stair is modelled in its place
    dropWalls: [{ j: 1, at: [7.82, 42] }],
  },
  htl: {
    // u runs south along the building, v runs east
    origin: [143.51, 69.2],
    un: [-0.34202, 0.93969],
    vn: [0.93969, 0.34202],
    // the training restaurant: rows of tables and chairs, open up through Level 1 under its own roof
    open: { 'Training restaurant': 'tables' },
    names: { 'Training restaurant': 'Training Restaurant' },
    // the main stair, by the lift: the map draws it on the ground floor as a strip walled off from the hall, too narrow
    // for its own stair to be fitted, so it is one straight open flight rising east, with an opening over it upstairs
    dropWalls: [{ j: 0, at: [30.0, 33.5] }],
    flight: { j: 0, foot: [29.6, 31.0], dir: 1, along: 'v' },
    cuts: [{ j: 1, uv: [[28.55, 30.7], [30.65, 30.7], [30.65, 38.9], [28.55, 38.9]], c: [29.6, 35] }],
  },
  maryward: {
    // u runs south along the building, v runs east
    origin: [-134.95, -26.95],
    un: [-0.3665, 0.93042],
    vn: [0.93042, 0.3665],
    // the lecture theatre has raked rows down to the front, the meeting and collaboration rooms have tables
    open: { 'S20 - Lecture Theatre': 'theatre', 'S21 - Meeting Room': 'tables', 'Collaboration Room': 'tables' },
    names: { 'S20 - Lecture Theatre': 'Lecture Theatre S20', 'S21 - Meeting Room': 'Meeting Room S21' },
    rake: { R0: 3.6, GO: 1.0, RISE: 0.12, ROWS: 8 },
  },
};

export const hasInside = (id) => !!CONFIG[id];

const EYE = 1.62; // eye height above the floor
const R = 0.3; // the walker's radius
const DOOR_H = 2.1;
const SLAB = 0.32; // floor thickness
const SPEED = 3.3; // metres a second
const TURN = 1.9; // radians a second
const STEP_UP = 0.5, STEP_DOWN = 0.75;
const FLIGHT = { half: 1.0, going: 0.28, steps: 12, land: 1.2, clear: 2.6 }; // the open stair in an atrium

const BASE_PAL = {
  canteen: '#d9cdb8',
  library: '#5d6f8c',
  lane: '#7fb0e0',
  laneDark: '#4f8fd0',
  infield: '#b5603f',
  apron: '#8fbbe6',
  mat: '#1f3f7a',
  sand: '#e2cf9c',
  concrete: '#c9c7c0',
  trussWhite: '#f4f5f4',
  deck: '#e9ecee',
  shelf: '#e8e2d4',
  wall: '#f7f6f2',
  frame: '#222933',
  glass: '#b9d8ee',
  timber: '#b98651',
  timberDark: '#94673b',
  vision: '#2a3644',
  hall: '#d6d8d9',
  entrance: '#ece8de',
  carpet: '#52688f',
  cafe: '#cfae85',
  room: '#c9ccce',
  core: '#b9bec4',
  ceiling: '#ffffff',
  steel: '#1c2431',
  tread: '#566173',
  handrail: '#b98651',
  fascia: '#1f2a3b',
  turf: '#8fa868',
  sky: '#f4f9fd',
  seat: '#27406e',
  chair: '#3a66b8',
  seatBack: '#1d3157',
  board: '#fbfbf8',
  screen: '#dce7f3',
  lift: '#aab3bd',
  plate: '#0b2545',
};

// the floor finish that goes with each fitting
const floorsOf = (PAL) => ({ entrance: PAL.entrance, desk: PAL.entrance, hall: PAL.carpet, theatre: PAL.carpet, cafe: PAL.cafe, tables: PAL.canteen, canteen: '#d6d3cc', library: PAL.library, warmup: PAL.apron, gym: '#5b616b' });

// ------------------------------------------------------------------ geometry
const colors = new Map();
const rgb = (hex) => {
  let c = colors.get(hex);
  if (!c) { const k = new THREE.Color(hex); c = [k.r, k.g, k.b]; colors.set(hex, c); }
  return c;
};

/** Collects coloured (and optionally textured) quads into one geometry. Shading is baked in. */
class Mesher {
  constructor(textured = false) { this.pos = []; this.col = []; this.uv = textured ? [] : null; }

  vert(p, c, k, t) {
    this.pos.push(p[0], p[1], p[2]);
    this.col.push(c[0] * k, c[1] * k, c[2] * k);
    if (this.uv) this.uv.push(t ? t[0] : 0, t ? t[1] : 0);
  }

  /** A quad a-b-c-d. `k` darkens it, `ks` darkens each corner, `uv` gives each corner's texture point. */
  quad(a, b, c, d, hex, { k = 1, ks, uv } = {}) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    // flat light from above, walls a little darker depending on which way they face
    const shade = Math.abs(ny) > 0.7 ? 1 : 0.85 + 0.13 * Math.abs(nx * 0.45 + nz * 0.89);
    const col = rgb(hex);
    const P = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) this.vert(P[i], col, shade * k * (ks ? ks[i] : 1), uv && uv[i]);
  }

  /** A box between two points on the plan, `w` wide, from y0 to y1. */
  bar(x1, z1, x2, z2, w, y0, y1, hex, { top = true, bottom = false, ends = true, topHex = hex, k = 1 } = {}) {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.005) return;
    const nx = (-dz / len) * (w / 2), nz = (dx / len) * (w / 2);
    const A = [x1 + nx, z1 + nz], B = [x2 + nx, z2 + nz], C = [x2 - nx, z2 - nz], D = [x1 - nx, z1 - nz];
    const p = (q, y) => [q[0], y, q[1]];
    this.quad(p(A, y0), p(B, y0), p(B, y1), p(A, y1), hex, { k });
    this.quad(p(D, y0), p(C, y0), p(C, y1), p(D, y1), hex, { k });
    if (ends) {
      this.quad(p(A, y0), p(D, y0), p(D, y1), p(A, y1), hex, { k });
      this.quad(p(B, y0), p(C, y0), p(C, y1), p(B, y1), hex, { k });
    }
    if (top) this.quad(p(A, y1), p(B, y1), p(C, y1), p(D, y1), topHex, { k });
    if (bottom) this.quad(p(A, y0), p(B, y0), p(C, y0), p(D, y0), hex, { k: k * 0.8 });
  }

  /** A flat polygon (rings of [x, z]) at height y. */
  poly(rings, y, hex, { k = 1, uvOf } = {}) {
    if (rings[0].length < 3) return;
    const contour = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
    const holes = rings.slice(1).filter((r) => r.length >= 3).map((r) => r.map(([x, z]) => new THREE.Vector2(x, z)));
    const all = [...contour, ...holes.flat()];
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(contour, holes); } catch { return; }
    const col = rgb(hex);
    for (const f of faces) for (const i of f) {
      const q = all[i];
      if (!q) return;
      this.vert([q.x, y, q.y], col, k, uvOf && uvOf(q.x, q.y));
    }
  }

  mesh(material, name) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    if (this.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const m = new THREE.Mesh(g, material);
    m.name = name;
    m.raycast = () => {};
    return m;
  }
}

function texture(w, h, draw, { repeatT = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = repeatT ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
}

const WALL_TILE = 0.9; // metres of wall one texture width covers
function wallTexture(height) {
  // painted blockwork with a dark skirting, drawn floor to ceiling
  return texture(256, 1024, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    const ppm = h / height;
    g.fillStyle = 'rgba(40, 50, 66, 0.05)';
    const course = 0.215 * ppm;
    for (let i = 0; i * course < h; i++) {
      const y = h - i * course;
      g.fillRect(0, Math.round(y) - 1, w, 1.4);
      const shift = i % 2 ? w / 4 : 0;
      for (const x of [shift, shift + w / 2]) g.fillRect(Math.round(x), y - course, 1.4, course);
    }
    // a little shade where the wall meets the floor and the ceiling
    let grad = g.createLinearGradient(0, h - 0.9 * ppm, 0, h);
    grad.addColorStop(0, 'rgba(30, 40, 60, 0)');
    grad.addColorStop(1, 'rgba(30, 40, 60, 0.10)');
    g.fillStyle = grad;
    g.fillRect(0, h - 0.9 * ppm, w, 0.9 * ppm);
    grad = g.createLinearGradient(0, 0, 0, 0.5 * ppm);
    grad.addColorStop(0, 'rgba(30, 40, 60, 0.09)');
    grad.addColorStop(1, 'rgba(30, 40, 60, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, 0.5 * ppm);
    g.fillStyle = '#4b525c';
    g.fillRect(0, h - 0.1 * ppm, w, 0.1 * ppm);
  }, { repeatT: false });
}
function blockTexture(height) {
  // grey blockwork outdoors: clear joints, each block a little different, no skirting
  return texture(512, 1024, (g, w, h) => {
    const ppm = h / height, course = 0.215 * ppm;
    for (let i = 0; i * course < h; i++) {
      const shift = i % 2 ? w / 4 : 0;
      for (let k = -1; k < 2; k++) { const v = 228 + ((i * 37 + (k + 1) * 61) % 27); g.fillStyle = `rgb(${v}, ${v}, ${v})`; g.fillRect(shift + (k * w) / 2 + 2, h - (i + 1) * course + 2, w / 2 - 4, course - 4); }
    }
    g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#b9b7b2'; g.fillRect(0, 0, w, h);
  }, { repeatT: false });
}
const FLOOR_TILE = 2.4;
function floorTexture() {
  return texture(256, 256, (g, w) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, w);
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(30, 40, 60, ${0.02 + rand() * 0.04})`;
      g.fillRect(rand() * w, rand() * w, 1.5, 1.5);
    }
    g.fillStyle = 'rgba(30, 40, 60, 0.10)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 1.2, w); g.fillRect(0, i * 64, w, 1.2); }
  });
}
function ceilingTexture() {
  return texture(256, 256, (g, w) => {
    g.fillStyle = '#eceded';
    g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(30, 40, 60, 0.09)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 1.2, w); g.fillRect(0, i * 64, w, 1.2); }
    // one light panel in each bay
    g.fillStyle = '#c9ced4';
    g.fillRect(62, 62, 68, 132);
    g.fillStyle = '#ffffff';
    g.fillRect(66, 66, 60, 124);
  });
}

// ------------------------------------------------------------------ plan helpers
const toRing = (flat) => {
  const pts = [];
  for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
  const a = pts[0], b = pts[pts.length - 1];
  if (pts.length > 1 && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) pts.pop();
  return pts;
};
function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function contains(space, x, z) {
  const b = space.box;
  if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return false;
  if (!inRing(x, z, space.rings[0])) return false;
  for (let i = 1; i < space.rings.length; i++) if (inRing(x, z, space.rings[i])) return false;
  return true;
}
/** The smallest space of a list that holds the point. */
function find(list, x, z) {
  let best = null;
  for (const s of list) if (contains(s, x, z) && (!best || s.a < best.a)) best = s;
  return best;
}
/** Keep the part of a ring where f(point) <= 0. */
function clipRing(ring, f) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const fa = f(a), fb = f(b);
    if (fa <= 0) out.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function distToSeg(x, z, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

// ------------------------------------------------------------------ the building
// extra: what a set-up adds to the building (an event, say), kept in its own folder:
//   open, names, zones, entranceFit, floors, bareTrack   added to the building's own CONFIG entry
//   fittings(env, own)     more kinds of furnishing for the rooms in `open`, or others in the place of the building's own
//   sign(door)             hangs a sign of its own by a doorway, in place of the plain plate (when it returns true)
//   dress(ctx)             anything else that stands or hangs inside, added to the group before it is first drawn
export function createInside({ scene, camera, canvas, building, floorY, baseY, onChange, onExit, onCut, extra = null }) {
  const own = CONFIG[building.id];
  if (!own) return null;
  const cfg = extra ? { ...own, ...extra.cfg, open: { ...own.open, ...extra.cfg?.open }, floors: { ...own.floors, ...extra.cfg?.floors }, tags: [...(own.tags || []), ...(extra.cfg?.tags || [])], names: { ...own.names, ...extra.cfg?.names } } : own;
  const PAL = { ...BASE_PAL, ...cfg.pal }, FLOORS = floorsOf(PAL);
  const [ox, oz] = cfg.origin, [unx, unz] = cfg.un, [vnx, vnz] = cfg.vn;
  const toUV = (x, z) => [(x - ox) * unx + (z - oz) * unz, (x - ox) * vnx + (z - oz) * vnz];
  const toXZ = (u, v) => [ox + u * unx + v * vnx, oz + u * unz + v * vnz];
  const P = (u, v, y) => { const [x, z] = toXZ(u, v); return [x, y, z]; };
  const H = floorY.length > 1 ? floorY[1] - floorY[0] : cfg.height || 4.2;
  const CEIL = H - SLAB;
  const top = building.floors.length - 1;

  /** A copy of a floor where the doors on one wall line near each point are a single opening (the map's own data is left alone). */
  function oneOpening(floor, list) {
    let { walls, doors } = floor;
    for (const { at, w, alone } of list) {
      const [px, pz] = toXZ(...at);
      const far = (d) => Math.hypot((d[1] + d[3]) / 2 - px, (d[2] + d[4]) / 2 - pz);
      const near = doors.filter((d) => far(d) < 2.6).sort((p, q) => far(p) - far(q));
      if (!near.length) continue;
      const [ext, x1, z1, x2, z2] = near[0];
      const len = Math.hypot(x2 - x1, z2 - z1) || 1, dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      const tOf = (x, z) => (x - x1) * dx + (z - z1) * dz, off = (x, z) => Math.abs((x - x1) * dz - (z - z1) * dx);
      const on = alone ? [near[0]] : near.filter((d) => off(d[1], d[2]) < 0.2 && off(d[3], d[4]) < 0.2);
      let t0 = Infinity, t1 = -Infinity;
      for (const d of on) { const a = tOf(d[1], d[2]), b = tOf(d[3], d[4]); t0 = Math.min(t0, a, b); t1 = Math.max(t1, a, b); }
      if (w && t1 - t0 < w) {
        // wider, but clear of the ends of the wall it is in, with room for doors to stand open
        let lo = t0, hi = t1;
        for (let more = true; more;) {
          more = false;
          for (const s of walls) {
            if (off(s[1], s[2]) > 0.2 || off(s[3], s[4]) > 0.2) continue;
            const a = tOf(s[1], s[2]), b = tOf(s[3], s[4]), p = Math.min(a, b), q = Math.max(a, b);
            if (p < lo - 0.01 && q > lo - 0.05) { lo = p; more = true; }
            if (q > hi + 0.01 && p < hi + 0.05) { hi = q; more = true; }
          }
        }
        const END = 0.2, half = Math.min(w, Math.max(t1 - t0, hi - lo - END * 2)) / 2, m = Math.max(lo + END + half, Math.min(hi - END - half, (t0 + t1) / 2));
        t0 = m - half; t1 = m + half;
      }
      const at2 = (t) => [x1 + dx * t, z1 + dz * t];
      doors = doors.filter((d) => !on.includes(d)).concat([[ext, ...at2(t0), ...at2(t1)]]);
      // the wall between the doors goes, and any wall the wider opening runs into is cut back
      walls = walls.flatMap((s) => {
        if (off(s[1], s[2]) > 0.2 || off(s[3], s[4]) > 0.2) return [s];
        const a = tOf(s[1], s[2]), b = tOf(s[3], s[4]), lo = Math.min(a, b), hi = Math.max(a, b);
        if (hi <= t0 || lo >= t1) return [s];
        const out = [];
        if (lo < t0 - 0.02) out.push([s[0], ...at2(lo), ...at2(t0)]);
        if (hi > t1 + 0.02) out.push([s[0], ...at2(t1), ...at2(hi)]);
        return out;
      });
    }
    return { ...floor, walls, doors };
  }

  /** A copy of a floor with a door from (ua, va) to (ub, vb) on the wall there, in the place of any door already on that stretch. */
  function doorAt(floor, { a, b, ext = 0 }) {
    const [ax, az] = toXZ(...a), [bx, bz] = toXZ(...b), mx = (ax + bx) / 2, mz = (az + bz) / 2, len = Math.hypot(bx - ax, bz - az);
    let dx = (bx - ax) / len, dz = (bz - az) / len;
    // the wall line the door belongs to: the nearest wall or door along the same way
    let line = null, bd = 0.45;
    for (const s of [...floor.walls, ...floor.doors]) {
      const l = Math.hypot(s[3] - s[1], s[4] - s[2]);
      if (l < 0.05 || Math.abs(((s[3] - s[1]) * dz - (s[4] - s[2]) * dx) / l) > 0.1) continue;
      const d = distToSeg(mx, mz, s[1], s[2], s[3], s[4]);
      if (d < bd) { bd = d; line = s; }
    }
    if (!line) return floor;
    const [, x1, z1, x2, z2] = line, l = Math.hypot(x2 - x1, z2 - z1), way = (x2 - x1) * dx + (z2 - z1) * dz > 0 ? 1 : -1;
    dx = ((x2 - x1) / l) * way; dz = ((z2 - z1) / l) * way;
    const tOf = (x, z) => (x - x1) * dx + (z - z1) * dz, off = (x, z) => Math.abs((x - x1) * dz - (z - z1) * dx), at = (t) => [x1 + dx * t, z1 + dz * t];
    const t0 = tOf(ax, az), t1 = tOf(bx, bz);
    const cut = (s, keep) => {
      if (off(s[1], s[2]) > 0.2 || off(s[3], s[4]) > 0.2) return [s];
      const p = tOf(s[1], s[2]), q = tOf(s[3], s[4]), lo = Math.min(p, q), hi = Math.max(p, q);
      if (hi <= t0 + 0.01 || lo >= t1 - 0.01) return [s];
      const out = [];
      if (lo < t0 - 0.02) out.push([s[0], ...at(lo), ...at(t0)]);
      if (hi > t1 + 0.02) out.push([s[0], ...at(t1), ...at(hi)]);
      return keep(out);
    };
    const left = [], walls = floor.walls.flatMap((s) => cut(s, (p) => p));
    const doors = floor.doors.flatMap((s) => { const r = cut(s, (p) => { left.push(...p); return []; }); return r; });
    return { ...floor, walls: [...walls, ...left], doors: [...doors, [ext, ...at(t0), ...at(t1)]] };
  }

  // ---- spaces
  const F = building.floors.map((floor, j) => {
    const spaces = floor.spaces.map((s) => {
      const rings = s.p.map(toRing);
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, z] of rings[0]) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        const [u, v] = toUV(x, z);
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      }
      const how = cfg.open[s.n];
      const fit = (typeof how === 'string' ? how : null) || (s.n && s.n === cfg.entrance ? (cfg.entranceFit === undefined ? 'entrance' : cfg.entranceFit) : null);
      return {
        id: s.id, k: s.k, n: s.n || '', a: s.a, c: s.c, rings, box: [x0, z0, x1, z1], uv: { u0, u1, v0, v1 },
        role: null, lift: null, type: null, fit, open: !!cfg.open[s.n], tall: !!cfg.tall?.includes(s.n), label: '', skylit: false,
      };
    });
    let plan = j === 0 && cfg.doorways ? oneOpening(floor, cfg.doorways) : floor;
    for (const d of cfg.doorAt || []) if (d.j === j) plan = doorAt(plan, d);
    for (const w of cfg.dropWalls || []) {
      if (w.j !== j) continue;
      const [px, pz] = toXZ(...w.at);
      plan = { ...plan, walls: plan.walls.filter((q) => q[0] || distToSeg(px, pz, q[1], q[2], q[3], q[4]) > 0.3) };
    }
    return { floor: plan, j, y: baseY + floorY[j], solid: spaces.filter((s) => s.k !== 'void'), voids: spaces.filter((s) => s.k === 'void'), segs: [], doors: [], plates: [], seats: [], screens: [] };
  });
  for (const tag of cfg.tags || []) {
    const sp = F[tag.j] && find(F[tag.j].solid, ...toXZ(...tag.uv));
    if (!sp) continue;
    if (tag.n) sp.label = tag.n;
    if (tag.fit) sp.fit = tag.fit;
    if (tag.skylit) sp.skylit = true;
    if (tag.open) sp.open = true;
  }
  for (const [j, x, z] of cfg.closed || []) {
    const sp = F[j] && find(F[j].solid, x, z);
    if (sp) { sp.k = 'room'; sp.open = false; sp.fit = null; }
  }
  for (const [j, u, v] of cfg.halls || []) {
    const sp = F[j] && find(F[j].solid, ...toXZ(u, v));
    if (sp) sp.k = 'hall';
  }
  for (const { j, at, v, door } of cfg.decks || []) {
    const Fj = F[j], host = Fj && find(Fj.solid, ...toXZ(...at));
    if (!host) continue;
    const part = (ring, holes, k) => {
      const uv = ring.map(([x, z]) => toUV(x, z)), us = uv.map((p) => p[0]), vs = uv.map((p) => p[1]), xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      let a = 0;
      for (let i = 0, q = ring.length - 1; i < ring.length; q = i++) a += (ring[q][0] - ring[i][0]) * (ring[q][1] + ring[i][1]) / 2;
      const e = { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
      return { ...host, id: `${host.id}-${k}`, k, a: Math.abs(a), c: toXZ((e.u0 + e.u1) / 2, (e.v0 + e.v1) / 2), rings: [ring, ...holes], box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], uv: e };
    };
    const ring = host.rings[0];
    const hall = part(clipRing(ring, ([x, z]) => v - toUV(x, z)[1]), [], 'hall');
    const deck = part(clipRing(ring, ([x, z]) => toUV(x, z)[1] - v), host.rings.slice(1), 'deck');
    Fj.solid.splice(Fj.solid.indexOf(host), 1, hall, deck);
    const line = (a, b) => [0, ...toXZ(a, v), ...toXZ(b, v)];
    Fj.floor = { ...Fj.floor, walls: [...Fj.floor.walls, line(hall.uv.u0, door[0]), line(door[1], hall.uv.u1)], doors: [...Fj.floor.doors, line(...door)] };
  }
  for (const cut of cfg.cuts || []) {
    const Fj = F[cut.j];
    const ring = cut.uv.map(([u, v]) => toXZ(u, v));
    const [cx, cz] = toXZ(...cut.c);
    const host = Fj && find(Fj.solid, cx, cz);
    if (!host) continue;
    host.rings.push(ring);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, a = 0;
    for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) a += (ring[k][0] - ring[i][0]) * (ring[k][1] + ring[i][1]) / 2;
    const us = cut.uv.map((p) => p[0]), vs = cut.uv.map((p) => p[1]);
    Fj.voids.push({
      id: `cut-${cut.j}-${Fj.voids.length}`, k: 'void', n: '', a: Math.abs(a), c: [cx, cz], rings: [ring], box: [x0, z0, x1, z1],
      uv: { u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) },
      role: null, lift: null, type: null, fit: null, open: false, tall: false, label: '', skylit: false,
    });
    // the map's walls in the opening (or right on its edge) go, and its edge becomes a wall line for the rail
    const near = (x, z) => {
      if (inRing(x, z, ring)) return true;
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) if (!cut.bare?.includes(k) && distToSeg(x, z, ...ring[k], ...ring[i]) < 0.5) return true;
      return false;
    };
    const walls = Fj.floor.walls.filter(([ext, ax, az, bx, bz]) => ext || !(near(ax, az) && near(bx, bz) && near((ax + bx) / 2, (az + bz) / 2)));
    ring.forEach((p, i) => { if (!cut.bare?.includes(i)) { const q = ring[(i + 1) % ring.length]; walls.push([0, p[0], p[1], q[0], q[1]]); } });
    Fj.floor = { ...Fj.floor, walls };
  }
  const walkable =(sp) => sp.k === 'hall' || sp.role === 'stairs' || sp.open;
  // an athletics hall brings its own floor: a banked track and terraces
  const trackSpace = F[0].solid.find((sp) => sp.fit === 'track');
  const trackHall = trackSpace ? createTrack({ building, hall: trackSpace, toUV, toXZ, contains, bare: cfg.bareTrack }) : null;
  const INSET = 0.07;
  // a raked floor, filled in by the theatre's fittings: the space, and the height below the floor at a point in it
  const rake = { sp: null, depth: null, drop: 0, at(x, z) { return this.sp && this.depth && contains(this.sp, x, z) ? -this.depth(x, z) : 0; } };

  // ---- stairs and lifts: points in the map, so the space they sit in gives the shape
  const onlyRooms = cfg.stairs === 'rooms';
  const stairRoom = (sp) => (onlyRooms ? sp.k === 'room' && sp.a <= 60 : (sp.k === 'room' || sp.k === 'hall') && sp.a <= 110) && (!sp.n || /stair/i.test(sp.n));
  const cores = [], lifts = [];
  for (const Fj of F) {
    for (const c of Fj.floor.conns) {
      const sp = find(Fj.solid, c.at[0], c.at[1]);
      if (!sp) continue;
      if (c.t === 'lift') {
        let lift = lifts.find((l) => (c.c && l.id === c.c) || Math.hypot(l.at[0] - c.at[0], l.at[1] - c.at[1]) < 2.5);
        if (!lift) { lift = { id: c.c, at: c.at, spots: [] }; lifts.push(lift); }
        if (!sp.role && sp.a <= 20) { sp.role = 'lift'; sp.lift = lift; }
        else if (walkable(sp)) lift.spots[Fj.j] = { x: c.at[0], z: c.at[1], yaw: 0 }; // no lift shaft drawn here: the landing itself
        continue;
      }
      if (!(stairRoom(sp) || (!onlyRooms && (sp.k === 'hall' || sp.open)))) continue;
      let core = cores.find((k) => !k.sp[Fj.j] && ((c.c && k.id === c.c) || Math.hypot(k.at[0] - c.at[0], k.at[1] - c.at[1]) < 3.5));
      if (!core) {
        if (cores.some((k) => k.sp[Fj.j] === sp && stairRoom(sp))) continue; // a second point in the same stair room
        core = { id: c.c, at: c.at, sp: [] };
        cores.push(core);
      }
      core.sp[Fj.j] = sp;
    }
  }
  const storey = (core, j) => !!(core.sp[j] && core.sp[j + 1]);
  // where the point on one floor fell in a corridor but a small room lies right under (or over) the stair room
  // of the next floor, that room holds the stair
  if (!onlyRooms) for (const core of cores) {
    for (let j = 0; j <= top; j++) {
      const sp = core.sp[j];
      if (!sp || stairRoom(sp)) continue;
      const ref = [core.sp[j + 1], core.sp[j - 1]].find((r) => r && stairRoom(r));
      const under = ref && find(F[j].solid, ref.c[0], ref.c[1]);
      if (under && under !== sp && stairRoom(under) && !under.role && !cores.some((k) => k.sp.includes(under))) core.sp[j] = under;
    }
  }
  for (let i = cores.length - 1; i >= 0; i--) {
    const core = cores[i];
    // a stair needs a floor to go to; in the Engineering Building a lone stair room still reads as stairs
    for (let j = 0; j <= top; j++) if (core.sp[j] && !storey(core, j) && !storey(core, j - 1) && !(onlyRooms && stairRoom(core.sp[j]))) core.sp[j] = null;
    if (!core.sp.some(Boolean)) { cores.splice(i, 1); continue; }
    for (const sp of core.sp) if (sp && stairRoom(sp)) sp.role = 'stairs';
  }

  // doors, with the space on each side
  for (const Fj of F) {
    Fj.doors = Fj.floor.doors.map(([ext, x1, z1, x2, z2]) => {
      const w = Math.hypot(x2 - x1, z2 - z1) || 1;
      const dx = (x2 - x1) / w, dz = (z2 - z1) / w;
      const nx = -dz, nz = dx;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      return { ext: !!ext, x1, z1, x2, z2, w, dx, dz, nx, nz, mx, mz, a: sideAt(Fj, mx + nx * 0.55, mz + nz * 0.55), b: sideAt(Fj, mx - nx * 0.55, mz - nz * 0.55) };
    });
  }
  // a raked theatre: curved rows that step down from the doors at the back to the stage at the front
  if (cfg.rake) {
    const sp = F[0].solid.find((s) => s.fit === 'theatre');
    if (sp) {
      const at = F[0].doors.filter((d) => d.a.sp === sp || d.b.sp === sp).map((d) => toUV(d.mx, d.mz));
      const { u0, u1, v0, v1 } = sp.uv;
      const mean = at.reduce((t, p) => t + p[0], 0) / (at.length || 1);
      const dir = mean > (u0 + u1) / 2 ? 1 : -1; // towards the back, where the doors are
      const inSp = (u, v) => contains(sp, ...toXZ(u, v));
      const widthAt = (u) => { let n = 0; for (let v = v0; v <= v1; v += 0.25) if (inSp(u, v)) n++; return n * 0.25; };
      let front = dir > 0 ? u0 : u1; // the front wall: where the room reaches most of its width
      for (let i = 0; i < 100 && widthAt(front + dir * 0.04) < (v1 - v0) * 0.6; i++) front += dir * 0.05;
      let sa = null, sb = null;
      for (let v = v0; v <= v1; v += 0.2) if (inSp(front + dir * 0.5, v)) { if (sa == null) sa = v; sb = v; }
      const { R0, GO, RISE, ROWS } = cfg.rake;
      const S = [front + dir * 1.0, (sa + sb) / 2];
      const row = (u, v) => Math.max(-1, Math.min(ROWS - 1, Math.floor((Math.hypot(u - S[0], v - S[1]) - R0 + GO / 2) / GO)));
      Object.assign(rake, {
        sp, dir, front, sa, sb, S, R0, GO, RISE, ROWS, row, drop: ROWS * RISE,
        depth: (x, z) => { const k = row(...toUV(x, z)); return (ROWS - 1 - k) * RISE; },
      });
    }
  }
  function sideAt(Fj, x, z) {
    const sp = find(Fj.solid, x, z);
    if (sp?.k === 'deck') return { out: true, deck: true }; // a walkway outdoors
    if (sp) return { sp, walk: walkable(sp), lit: sp.k === 'hall' || sp.role === 'stairs' };
    const vd = find(Fj.voids, x, z);
    return vd ? { vd } : { out: true };
  }

  /** The walkable space at a point of a floor (stairs and their openings are dealt with by `surfaces`). */
  function walkAt(j, x, z) {
    const sp = find(F[j].solid, x, z);
    return sp && walkable(sp) ? sp : null;
  }
  /** Does the straight line a-b cross a wall or a door of the floor? */
  function crossesWall(j, ax, az, bx, bz) {
    const hit = (x1, z1, x2, z2) => {
      const d = (bx - ax) * (z2 - z1) - (bz - az) * (x2 - x1);
      if (Math.abs(d) < 1e-9) return false;
      const t = ((x1 - ax) * (z2 - z1) - (z1 - az) * (x2 - x1)) / d, q = ((x1 - ax) * (bz - az) - (z1 - az) * (bx - ax)) / d;
      return t > 0 && t < 1 && q > 0 && q < 1;
    };
    for (const [, x1, z1, x2, z2] of F[j].floor.walls) if (hit(x1, z1, x2, z2)) return true;
    for (const d of F[j].doors) if (hit(d.x1, d.z1, d.x2, d.z2)) return true;
    return false;
  }
  /** Points along the edge of a space where it runs straight into another walkable space, with no wall between. */
  function openEdge(j, sp) {
    const pts = [];
    const nearWall = (x, z) => {
      for (const [, x1, z1, x2, z2] of F[j].floor.walls) if (distToSeg(x, z, x1, z1, x2, z2) < 0.22) return true;
      for (const d of F[j].doors) if (distToSeg(x, z, d.x1, d.z1, d.x2, d.z2) < 0.22) return true;
      return false;
    };
    const ring = sp.rings[0];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.6) continue;
      const nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      for (let t = 0.3; t < len - 0.25; t += 0.5) {
        const x = a[0] + ((b[0] - a[0]) * t) / len, z = a[1] + ((b[1] - a[1]) * t) / len;
        if (nearWall(x, z)) continue;
        for (const s of [0.4, -0.4]) { const other = walkAt(j, x + nx * s, z + nz * s); if (other && other !== sp) { pts.push([x, z]); break; } }
      }
    }
    return pts;
  }

  // The shape of each stair: an entry landing, two flights side by side, a half landing at the far end.
  // In a stair room it runs wall to wall; in a wide room it keeps to one side; in a big hall it stands free.
  const STAIR_W = 3.2;
  const unstair = []; // rooms that turned out not to hold a usable stair: closed rooms again
  for (let i = cores.length - 1; i >= 0; i--) {
    if (shapeCore(cores[i])) continue;
    for (const sp of cores[i].sp) if (sp && sp.role === 'stairs' && !cores.some((k) => k !== cores[i] && k.sp.includes(sp))) { sp.role = null; unstair.push(sp); }
    cores.splice(i, 1);
  }
  if (unstair.length) for (const Fj of F) for (const d of Fj.doors) for (const q of [d.a, d.b]) if (q.sp && unstair.includes(q.sp)) { q.walk = walkable(q.sp); q.lit = q.sp.k === 'hall'; }
  function shapeCore(core) {
    const js = [];
    core.sp.forEach((sp, j) => { if (sp) js.push(j); });
    let u0 = -Infinity, u1 = Infinity, v0 = -Infinity, v1 = Infinity;
    for (const j of js) { const e = core.sp[j].uv; u0 = Math.max(u0, e.u0); u1 = Math.min(u1, e.u1); v0 = Math.max(v0, e.v0); v1 = Math.min(v1, e.v1); }
    u0 += INSET; u1 -= INSET; v0 += INSET; v1 -= INSET;
    const [pu, pv] = toUV(core.at[0], core.at[1]);
    const axes = [[unx, unz, vnx, vnz], [vnx, vnz, unx, unz]]; // along, across
    const frame = (axis, dir, a, c) => {
      const [lx, lz, kx, kz] = axes[axis];
      const [x0, z0] = axis ? toXZ(c, a) : toXZ(a, c);
      return { ax: lx * dir, az: lz * dir, cx: kx, cz: kz, ox: x0, oz: z0 };
    };
    const sOfIn = (f, x, z) => [(x - f.ox) * f.ax + (z - f.oz) * f.az, (x - f.ox) * f.cx + (z - f.oz) * f.cz];
    const atIn = (f, s, c) => [f.ox + f.ax * s + f.cx * c, f.oz + f.az * s + f.cz * c];
    let best = null;
    /** Open floor of a hall under the whole stair and in front of it, with no wall through it. */
    const clearOn = (j, f, half, end, m = 0.3) => {
      for (let s = -1.8; s <= end + m + 0.01; s += (end + m + 1.8) / 14) for (const c of [-half - m, -half / 2, 0, half / 2, half + m]) {
        const [x, z] = atIn(f, s, c);
        const sp = walkAt(j, x, z);
        if (!sp || (s >= -0.3 && sp !== core.sp[j])) return false;
      }
      const p = [atIn(f, -1.8, -half - m), atIn(f, end + m, -half - m), atIn(f, end + m, half + m), atIn(f, -1.8, half + m)];
      for (let k = 0; k < 4; k++) if (crossesWall(j, ...p[k], ...p[(k + 1) % 4])) return false;
      return !crossesWall(j, ...p[0], ...p[2]) && !crossesWall(j, ...p[1], ...p[3]);
    };

    if (u1 - u0 > 9 && v1 - v0 > 9) {
      // free in a hall: the nearest clear spot to the point on the map
      const steps = 14, run = steps * 0.28, land = 1.25, half = 1.5, end = run + land;
      const clear = (f) => js.every((j) => clearOn(j, f, half, end));
      const longU = u1 - u0 >= v1 - v0;
      search: for (let r = 0; r <= 7; r += 0.5) {
        for (let du = -r; du <= r + 1e-6; du += 0.5) for (let dv = -r; dv <= r + 1e-6; dv += 0.5) {
          if (Math.max(Math.abs(du), Math.abs(dv)) < r - 1e-6) continue;
          for (const axis of longU ? [0, 1] : [1, 0]) for (const dir of [1, -1]) {
            const a = (axis ? pv + dv : pu + du) - (dir * end) / 2, c = axis ? pu + du : pv + dv;
            const f = frame(axis, dir, a, c);
            if (!clear(f)) continue;
            best = { f, half, run, end, steps, wall: js.map(() => ({ lo: false, hi: false, far: false })) };
            break search;
          }
        }
      }
    } else {
      // inside every floor's own space: its shape, not just its bounding box (stair halls are often L-shaped)
      const inAll = (x, z) => js.every((j) => { const S = core.sp[j]; return stairRoom(S) ? contains(S, x, z) : walkAt(j, x, z) === S; });
      const open = js.map((j) => (!onlyRooms && stairRoom(core.sp[j]) ? openEdge(j, core.sp[j]) : [])); // the same wherever in the room the stair is tried
      for (const axis of [0, 1]) for (const dir of [1, -1]) {
        const a0 = axis ? v0 : u0, a1 = axis ? v1 : u1, c0 = axis ? u0 : v0, c1 = axis ? u1 : v1;
        const wid = c1 - c0;
        if (a1 - a0 < 4.6 || wid < (onlyRooms ? 2.0 : 1.7)) continue;
        const pc = axis ? pu : pv;
        const xzOf = (a, c) => (axis ? toXZ(c, a) : toXZ(a, c));
        // wall to wall where the room is narrow, otherwise a stair's width somewhere across it
        const options = [];
        if (onlyRooms || wid <= 5) options.push([wid, (c0 + c1) / 2]);
        if (!onlyRooms) for (const W of [STAIR_W, 2.6, 2.2, 1.8]) for (let cc = c0 + W / 2; cc <= c1 - W / 2 + 1e-6 && W < wid - 0.25; cc += 0.3) options.push([W, cc]);
        for (const [W, cc] of options) {
          // the longest stretch along the room where the whole width is floor on every level
          let b0 = a0, b1 = a1;
          if (!onlyRooms) {
            const N = Math.max(2, Math.round((a1 - a0) / 0.2)), cell = (a1 - a0) / N;
            let from = -1, bestLen = 0, k0 = 0, k1 = -1;
            for (let k = 0; k <= N; k++) {
              const ok = k < N && [cc - W / 2 + 0.08, cc, cc + W / 2 - 0.08].every((c) => inAll(...xzOf(a0 + (k + 0.5) * cell, c)));
              if (ok && from < 0) from = k;
              if (!ok && from >= 0) { if (k - from > bestLen) { bestLen = k - from; k0 = from; k1 = k - 1; } from = -1; }
            }
            if (k1 < k0) continue;
            b0 = a0 + k0 * cell + (k0 > 0 ? 0.1 : 0);
            b1 = a0 + (k1 + 1) * cell - (k1 < N - 1 ? 0.1 : 0);
          }
        for (const gap of onlyRooms ? [0] : [0, 1.6]) {
            const len = b1 - b0 - gap;
            if (len < 4.6) continue;
            const E = dir > 0 ? b0 : b1; // the wall at the entry end
            const tOf = (x, z) => { const [u, v] = toUV(x, z); return ((axis ? v : u) - E) * dir; };
            // the way in must be at the entry end on every floor: a door from a corridor, or no wall at all
            const ways = js.map(() => []), far = js.map(() => 0), past = js.map(() => 0);
            const passage = Math.max(cc - W / 2 - c0, c1 - cc - W / 2) >= 1.0;
            // a door further along is still a way in when the stair leaves a strip of floor on that door's side
            const cOf = (x, z) => { const [u, v] = toUV(x, z); return axis ? u : v; };
            const lane = (ca, cb) => {
              if (onlyRooms) return false;
              const lo = Math.min(ca, cb), hi = Math.max(ca, cb);
              return [[c0, cc - W / 2], [cc + W / 2, c1]].some(([p, q], k) => q - p >= 1.0 && (hi - lo < 0.5 ? (k ? lo > q - 0.5 : hi < p + 0.5) : Math.min(hi, q) - Math.max(lo, p) >= 0.8));
            };
            let count = 0, reach = 1.5;
            js.forEach((j, i) => {
              const S = core.sp[j];
              if (!stairRoom(S)) return; // a hall: checked below, once the stair has its place
              for (const d of F[j].doors) {
                const other = d.a.sp === S ? d.b : d.b.sp === S ? d.a : null;
                if (!other || !(onlyRooms ? other.sp && other.sp.k === 'hall' : other.sp ? walkable(other.sp) : other.out && d.ext && d.w >= 1.5 && j === 0)) continue;
                const t = tOf(d.mx, d.mz);
                if (t >= len / 2) {
                  // further along than the foot of the stair: still a way in when there is floor to walk round the stair on
                  if (!(lane(cOf(d.x1, d.z1), cOf(d.x2, d.z2)) || (!onlyRooms && t > len + 1 && passage))) (t > len + 1 ? past : far)[i]++;
                  else if (other.sp) { const k = d.a.sp === S ? 0.5 : -0.5; ways[i].push([d.mx + d.nx * k, d.mz + d.nz * k]); count += 0.5; }
                  continue;
                }
                if (!other.sp) continue; // a way in from outside, not from the building
                const k = d.a.sp === S ? 0.5 : -0.5;
                ways[i].push([d.mx + d.nx * k, d.mz + d.nz * k]);
                count++;
                if (t > -0.6) reach = Math.max(reach, t + d.w / 2);
              }
              for (const [x, z] of open[i]) { const t = tOf(x, z); if (t < len / 2) { ways[i].push([x, z]); count += 0.25; if (t > -0.6 && t < 2.4) reach = Math.max(reach, t + 0.3); } }
            });
            // ways in at the far end as well: the stair stops short of them and keeps to one side, or it would wall them off
            // (a way in further along the room than the stair reaches only needs the stair to keep to one side)
            if (gap && !far.some(Boolean)) continue;
            const cutOff = js.filter((j, i) => (far[i] && !(gap && passage)) || (past[i] && !passage)).length;
            const landing = 1.25;
            const entry = Math.min(Math.max(1.6, reach + 0.1), len - landing - 2.8);
            const run = len > 9.5 ? 4.8 : len - entry - landing;
            const f = frame(axis, dir, E + dir * entry, cc);
            const half = W / 2, end = len - entry;
            // floor by floor: can the stair be walked onto from the way in?
            const ok = js.map((j, i) => {
              const S = core.sp[j];
              if (onlyRooms) return ways[i].length > 0;
              if (!stairRoom(S)) return clearOn(j, f, half, end, 0.1);
              const mouths = [];
              if (core.sp[j + 1]) mouths.push(-half / 2);
              if (core.sp[j - 1]) mouths.push(half / 2);
              for (const c of mouths) {
                const p = atIn(f, -0.6, c), q = atIn(f, 0.5, c);
                if (!contains(S, ...p) || crossesWall(j, ...p, ...q)) return false;
                if (!ways[i].some((w) => !crossesWall(j, ...w, ...p) || (!crossesWall(j, ...w, ...atIn(f, -0.6, 0)) && !crossesWall(j, ...atIn(f, -0.6, 0), ...p)))) return false;
              }
              // no wall across the way up one flight, round the half landing and on up the other
              const turn = Math.min(end - 0.3, run + 0.6);
              const way = [[-0.6, -half / 2], [turn, -half / 2], [turn, half / 2], [-0.6, half / 2]].map(([q, c]) => atIn(f, q, c));
              return !way.some((p, k) => k < 3 && crossesWall(j, ...p, ...way[k + 1]));
            });
            const floors = ok.filter(Boolean).length;
            const score = floors * 1000 - cutOff * 500 + (onlyRooms ? count : Math.min(count, 3) + (wid <= 5 && W === wid ? 2 : 0) + W * 0.6 - Math.abs(cc - pc) * 0.2 + Math.min(len, 8) * 0.1) + (a1 - a0 >= wid ? 0.5 : 0) + (dir > 0 ? 0.1 : 0);
            if (best && best.score >= score) continue;
            // which sides of the stair stand against a wall of the room on each floor
            const wall = js.map((j) => {
              const S = core.sp[j];
              if (!stairRoom(S)) return { lo: false, hi: false, far: false };
              if (onlyRooms) {
                let lo = Infinity, hi = -Infinity, far = -Infinity;
                for (const [x, z] of S.rings[0]) { const [s, c] = sOfIn(f, x, z); lo = Math.min(lo, c); hi = Math.max(hi, c); far = Math.max(far, s); }
                return { lo: true, hi: true, far: true, cLo: lo + INSET, cHi: hi - INSET, sHi: far - INSET };
              }
              // how far the room's floor goes on beyond each side of the stair
              const beyond = (s, c, ds, dc) => {
                let d = 0;
                while (d < 0.61 && contains(S, ...atIn(f, s + ds * (d + 0.1), c + dc * (d + 0.1)))) d += 0.1;
                if (d > 0.55) return d; // open floor on this side
                // a wall: to the centimetre, so the flights and the landing can be drawn right up to it
                let e = 0;
                while (e < 0.09 && contains(S, ...atIn(f, s + ds * (d + e + 0.01), c + dc * (d + e + 0.01)))) e += 0.01;
                return Math.min(0.59, d + e);
              };
              const lo = Math.max(beyond(run / 2, -half, 0, -1), beyond(end - 0.4, -half, 0, -1)), hi = Math.max(beyond(run / 2, half, 0, 1), beyond(end - 0.4, half, 0, 1)), far = Math.max(beyond(end, -half / 2, 1, 0), beyond(end, half / 2, 1, 0));
              // the face of each wall where it comes nearest, so nothing drawn up to it goes through it
              const along = [0.2, run / 2, run - 0.2, end - 0.4], across = [-half + 0.2, -half / 2, half / 2, half - 0.2];
              const nearLo = Math.min(...along.map((q) => beyond(q, -half, 0, -1))), nearHi = Math.min(...along.map((q) => beyond(q, half, 0, 1))), nearFar = Math.min(...across.map((c) => beyond(end, c, 1, 0)));
              return { lo: lo < 0.6, hi: hi < 0.6, far: far < 0.6, cLo: Math.min(-half, -half - nearLo + INSET), cHi: Math.max(half, half + nearHi - INSET), sHi: Math.max(end, end + nearFar - INSET) };
            });
            best = { score, ok, f, half, run, end, steps: Math.max(9, Math.min(16, Math.round(run / 0.28))), wall };
        }
        }
      }
    }
    if (!best) return false;
    // a floor the stair cannot be walked onto, at the top or the bottom, is left out and the stair fitted again
    if (best.ok && !onlyRooms) {
      const dead = [js[0], js[js.length - 1]].find((j, i) => !best.ok[i ? js.length - 1 : 0]);
      if (dead != null) {
        const sp = core.sp[dead];
        core.sp[dead] = null;
        if (sp.role === 'stairs' && !cores.some((k) => k.sp.includes(sp))) { sp.role = null; unstair.push(sp); }
        return core.sp.filter(Boolean).length >= 2 && core.sp.some((s, j) => s && core.sp[j + 1]) ? shapeCore(core) : false;
      }
    }
    const f = best.f;
    Object.assign(core, { ...f, half: best.half, run: best.run, end: best.end, steps: best.steps, js, linked: best.ok ? best.ok.filter(Boolean).length : js.length });
    core.sOf = (x, z) => sOfIn(f, x, z);
    core.at = (s, c, y = 0) => { const [x, z] = atIn(f, s, c); return [x, y, z]; };
    // per floor: how far the opening reaches (past the stair into the wall where it stands against one)
    core.side = [];
    js.forEach((j, i) => {
      const w = best.wall[i];
      core.side[j] = { ...w, c0: w.lo ? w.cLo : -core.half, c1: w.hi ? w.cHi : core.half, s1: w.far ? Math.max(core.end, w.sHi) : core.end };
    });
    // a stairwell with straight sides all the way up: where a floor's room is wider than the others, it is lined (see build)
    core.real = core.side.slice();
    if (cfg.evenStairs) {
      const all = js.map((j) => core.side[j]), c0 = Math.max(...all.map((w) => w.c0)), c1 = Math.min(...all.map((w) => w.c1)), s1 = Math.min(...all.map((w) => w.s1));
      for (const j of js) core.side[j] = { ...core.side[j], c0, c1, s1 };
    }
    core.snug = { lo: best.wall.some((w) => w.lo), hi: best.wall.some((w) => w.hi), far: best.wall.some((w) => w.far) };
    /** The opening in floor j over the stair from the floor below: never wider than the room underneath, or it would cut the floor away over that room's walls. */
    core.hole = (j) => {
      const side = core.side[j], below = core.side[j - 1];
      let lo = side.c0 - (side.lo ? 0.5 : 0), hi = side.c1 + (side.hi ? 0.5 : 0), far = side.s1 + (side.far ? 0.5 : 0);
      if (below && below.lo) lo = Math.max(lo, below.c0 - INSET);
      if (below && below.hi) hi = Math.min(hi, below.c1 + INSET);
      if (below && below.far) far = Math.min(far, below.s1 + INSET);
      return { lo, hi, far };
    };
    /** How far out the two flights from floor j go: to the wall where the stair stands against one. `top` is flight B where it passes through the floor above. */
    core.reach = (j) => {
      const side = core.side[j];
      const a = side.lo ? side.c0 : -core.half, b = side.hi ? side.c1 : core.half;
      return { a, b, top: core.side[j + 1] ? Math.max(core.half, Math.min(b, core.side[j + 1].c1)) : b };
    };
    // where a walker's feet may go on the flights from each floor
    core.lane = [];
    js.forEach((j) => {
      const side = core.side[j];
      core.lane[j] = {
        lo: side.lo ? Math.min(side.c0 + 0.3, -core.half + 0.22) : -core.half + (core.snug.lo ? 0.22 : 0.06),
        hi: side.hi ? Math.max(side.c1 - 0.3, core.half - 0.22) : core.half - (core.snug.hi ? 0.22 : 0.06),
      };
    });
    /** Is the point inside the stair's part of the plan on floor j? */
    core.holds = (j, x, z) => {
      const side = core.side[j];
      if (!side) return false;
      const [s, c] = core.sOf(x, z);
      return s >= 0 && s <= side.s1 + (side.far ? 0.5 : 0) && c >= side.c0 - (side.lo ? 0.5 : 0) && c <= side.c1 + (side.hi ? 0.5 : 0);
    };
    core.describe = () => ({
      name: `at ${core.at(0, 0)[0].toFixed(0)}, ${core.at(0, 0)[2].toFixed(0)}`,
      ends: js.filter((j) => storey(core, j) || storey(core, j - 1)).map((j) => { const [x, , z] = core.at(-0.75, 0); return { floor: j, x, z, y: F[j].y }; }),
    });
    return true;
  }

  /** The floor of a space with the stair openings cut out of it: a list of polygons (each a list of rings). */
  function floorPolys(sp, j) {
    let polys = [sp.rings];
    for (const core of cores) {
      if (!storey(core, j - 1)) continue;
      // the space the stair stands in, or one drawn over it on the map
      if (core.sp[j] !== sp) { const [x, , z] = core.at(core.end / 2, 0); if (!contains(sp, x, z)) continue; }
      const { lo, hi, far } = core.hole(j);
      const corners = [core.at(0, lo), core.at(far, lo), core.at(far, hi), core.at(0, hi)].map(([x, , z]) => [x, z]);
      const S = ([x, z]) => core.sOf(x, z)[0], C = ([x, z]) => core.sOf(x, z)[1];
      polys = polys.flatMap((rings) => {
        // wholly inside the floor: a hole. Otherwise the floor is what lies on each side of the opening.
        const probe = [core.at(-0.06, lo - 0.06), core.at(far + 0.06, lo - 0.06), core.at(far + 0.06, hi + 0.06), core.at(-0.06, hi + 0.06), core.at(far / 2, lo - 0.06), core.at(far / 2, hi + 0.06), core.at(far + 0.06, 0), core.at(-0.06, 0)];
        const within = probe.every(([x, , z]) => inRing(x, z, rings[0]) && !rings.slice(1).some((h) => inRing(x, z, h)));
        if (within) return [[...rings, corners]];
        const ring = rings[0];
        const beyond = clipRing(ring, (p) => -S(p));
        const parts = [
          clipRing(ring, S),
          clipRing(beyond, (p) => C(p) - lo),
          clipRing(beyond, (p) => hi - C(p)),
          clipRing(clipRing(clipRing(beyond, (p) => lo - C(p)), (p) => C(p) - hi), (p) => far - S(p)),
        ].filter((r) => r.length >= 3);
        // an opening already cut for another stair stays with the piece it lies in
        return parts.map((r) => [r, ...rings.slice(1).filter((h) => inRing(h[0][0], h[0][1], r))]);
      });
    }
    return polys;
  }

  // openings in the floor: over a court (open to the sky, glazed), over a hall (an atrium), over a hall
  // that rises to the roof, or over a room (solid walls)
  for (const vd of F[0].voids) vd.type = 'court';
  for (let j = 1; j <= top; j++) {
    for (const vd of F[j].voids) {
      const under = find(F[j - 1].voids, vd.c[0], vd.c[1]);
      if (under) { vd.type = under.type; continue; }
      const sp = find(F[j - 1].solid, vd.c[0], vd.c[1]);
      vd.type = sp && sp.tall ? 'tall' : sp && sp.k === 'hall' ? 'atrium' : 'solid'; // over a room: the top of a tall room, walled in
    }
  }
  const roofAt = cfg.roof ? (x, z) => baseY + cfg.roof(x, z) : null;

  // ---- an open stair in the middle of each long atrium: one straight run with a half landing,
  // from the hall up to the gallery on the floor above and no further
  const flights = [];
  for (let j = 1; j <= top && cfg.atriumStairs; j++) {
    for (const vd of F[j].voids) {
      if (vd.type !== 'atrium' || find(F[j - 1].voids, vd.c[0], vd.c[1])) continue;
      const { u0, u1, v0, v1 } = vd.uv;
      if (cfg.atriumStairs.bare?.some(([u, v]) => u > u0 && u < u1 && v > v0 && v < v1)) continue;
      const alongV = v1 - v0 >= u1 - u0;
      const long = alongV ? v1 - v0 : u1 - u0, wide = alongV ? u1 - u0 : v1 - v0;
      const r1 = FLIGHT.going * FLIGHT.steps, run = r1 * 2 + FLIGHT.land;
      if (long < run + 6 || wide < FLIGHT.half * 2 + 1.2) continue; // room to walk round the foot
      const mid = alongV ? (u0 + u1) / 2 : (v0 + v1) / 2;
      // the top lands on the gallery at one end: the end deeper in the building if there is floor there
      const at = (e) => (alongV ? toXZ(mid, e) : toXZ(e, mid));
      const end = [[alongV ? v1 : u1, 1], [alongV ? v0 : u0, -1]].find(([e, d]) => walkAt(j, ...at(e + d * 0.6)));
      if (!end) continue;
      const [e, d] = end;
      const [fx, fz] = at(e + d * 0.03 - d * run);
      const ax = (alongV ? vnx : unx) * d, az = (alongV ? vnz : unz) * d; // the way up
      const cx = alongV ? unx : vnx, cz = alongV ? unz : vnz;
      const rise = (s) => (s <= r1 ? ((s / r1) * H) / 2 : s <= r1 + FLIGHT.land ? H / 2 : H / 2 + (((s - r1 - FLIGHT.land) / r1) * H) / 2);
      flights.push({
        j: j - 1, run, r1, half: FLIGHT.half, rise,
        under: r1 + FLIGHT.land + ((FLIGHT.clear - H / 2) / (H / 2)) * r1, // from here on there is headroom underneath
        sOf: (x, z) => [(x - fx) * ax + (z - fz) * az, (x - fx) * cx + (z - fz) * cz],
        at: (s, c, y = 0) => [fx + ax * s + cx * c, y, fz + az * s + cz * c],
        cx, cz,
      });
    }
  }
  if (cfg.flight) {
    const { j, foot, dir, along } = cfg.flight;
    const r1 = FLIGHT.going * FLIGHT.steps, run = r1 * 2 + FLIGHT.land;
    const [fx, fz] = toXZ(...foot);
    const byV = along === 'v';
    const ax = (byV ? vnx : unx) * dir, az = (byV ? vnz : unz) * dir, cx = byV ? unx : vnx, cz = byV ? unz : vnz;
    const rise = (s) => (s <= r1 ? ((s / r1) * H) / 2 : s <= r1 + FLIGHT.land ? H / 2 : H / 2 + (((s - r1 - FLIGHT.land) / r1) * H) / 2);
    flights.push({
      j, run, r1, half: FLIGHT.half, rise,
      under: r1 + FLIGHT.land + ((FLIGHT.clear - H / 2) / (H / 2)) * r1,
      sOf: (x, z) => [(x - fx) * ax + (z - fz) * az, (x - fx) * cx + (z - fz) * cz],
      at: (s, c, y = 0) => [fx + ax * s + cx * c, y, fz + az * s + cz * c],
      cx, cz,
    });
  }
  const STAIR = { steel: PAL.steel, tread: PAL.tread, handrail: PAL.handrail, soffit: '#dde1e6', ...cfg.stairStyle };

  // ---- model
  let group = null;
  // the ways in: the outside doors of the spaces people walk in. The widest is the main entrance; other wide ones stand open too.
  const exits = []; // { d, ax, az, bx, bz, nx, nz, mx, mz, j } with the normal pointing indoors
  for (const Fj of F) for (const d of Fj.doors) {
    if (!d.ext || !(d.a.walk || d.b.walk)) continue;
    if (onlyRooms ? d.w <= (cfg.mainDoor || 4) : Fj.j > 0 || d.w < 1.5) continue;
    const k = d.a.walk ? 1 : -1;
    exits.push({ d, ax: d.x1, az: d.z1, bx: d.x2, bz: d.z2, nx: d.nx * k, nz: d.nz * k, mx: d.mx, mz: d.mz, j: Fj.j });
  }
  if (onlyRooms) exits.splice(0, exits.length - 1); // the Engineering Building keeps its one entrance
  exits.sort((p, q) => q.d.w - p.d.w);
  const exitDoor = exits[0] || null;
  const isExit = (d) => exits.some((e) => e.d === d);
  /** Where to stand in front of a lift on floor j: the lift nearest to a point that also stops at `from`. */
  function liftSpot(j, x, z, from = null) {
    let best = null, bd = Infinity;
    for (const lift of lifts) {
      if (!lift.spots[j]) continue;
      const here = from != null && lift.spots[from];
      const d = (here ? Math.hypot(here.x - x, here.z - z) : 1e4 + Math.hypot(lift.at[0] - x, lift.at[1] - z));
      if (d < bd) { bd = d; best = lift.spots[j]; }
    }
    return best;
  }
  const signs = [];
  const SIGN_COLS = 10, SIGN_ROWS = 20;
  const signRect = (text) => {
    let i = signs.indexOf(text);
    if (i < 0) { i = signs.length; signs.push(text); }
    const col = i % SIGN_COLS, row = Math.floor(i / SIGN_COLS);
    return [col / SIGN_COLS, 1 - (row + 1) / SIGN_ROWS, (col + 1) / SIGN_COLS, 1 - row / SIGN_ROWS];
  };

  const swings = []; // doors that open as someone comes up to them
  let frontLeaves = null; // the leaves of the front doors: only seen from indoors, as the outside has its own
  function build() {
    const BLOCK = '#b4afa5', blockM = new Mesher(true); // the courts, outdoors
    const wallM = new Mesher(true), floorM = new Mesher(true), ceilM = new Mesher(true);
    const plain = new Mesher(), glassM = new Mesher(), signM = new Mesher(true);
    const tileUV = (x, z) => { const [u, v] = toUV(x, z); return [u / FLOOR_TILE, v / FLOOR_TILE]; };
    const solidSeg = (Fj, ax, az, bx, bz, h) => Fj.segs.push({ ax, az, bx, bz, h });
    const boxUV = (m, ua, ub, va, vb, y0, y1, hex, opts) => {
      const [x1, z1] = toXZ(ua, (va + vb) / 2), [x2, z2] = toXZ(ub, (va + vb) / 2);
      m.bar(x1, z1, x2, z2, Math.abs(vb - va), y0, y1, hex, opts);
    };
    const keepLeft = [], fronts = [];
    swings.length = 0;
    const lined = (q, j) => q.sp?.role === 'stairs' && cores.some((c) => c.sp[j] === q.sp && c.real[j].s1 - c.side[j].s1 > 0.06); // the panel goes on the lining
    if (cfg.detail) for (const core of cores) if (core.sp[top]) core.sp[top].skylit = true;
    const env = { PAL, plain, toUV, toXZ, P, solidSeg, contains, boxUV, cores, lifts, flights, F, roofAt, track: trackHall, plate: (...a) => plate(...a), rake, wallM, CEIL, cfg };
    const fittings = createFittings(env);
    if (extra?.fittings) Object.assign(fittings, extra.fittings(env, { ...fittings }));

    // -- a solid wall, floor to ceiling
    function wall(Fj, x1, z1, x2, z2, { t = 0.14, y0 = Fj.y, y1 = Fj.y + CEIL, solid = true, extend = 0, hex = [PAL.wall, PAL.wall], noSkirt = [false, false] } = {}) {
      let dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.02) return;
      dx /= len; dz /= len;
      const [ea, eb] = Array.isArray(extend) ? extend : [extend, extend]; // a different length at each end
      const ax = x1 - dx * ea, az = z1 - dz * ea, bx = x2 + dx * eb, bz = z2 + dz * eb;
      const nx = (-dz * t) / 2, nz = (dx * t) / 2;
      const u0 = (x1 * dx + z1 * dz - ea) / WALL_TILE, u1 = u0 + (len + ea + eb) / WALL_TILE;
      const v0 = (y0 - Fj.y) / CEIL, v1 = (y1 - Fj.y) / CEIL;
      // on the side of a floor that steps down, the wall goes on below and its skirting would hang over the steps: plain there
      const low = y0 < Fj.y - 0.1, yp = Math.min(y1, Fj.y + 0.95), vp = 0.95 / CEIL;
      for (const s of [1, -1]) {
        const face = (ya, yb, va, vb) => (hex[s > 0 ? 0 : 1] === BLOCK ? blockM : wallM).quad([ax + nx * s, ya, az + nz * s], [bx + nx * s, ya, bz + nz * s], [bx + nx * s, yb, bz + nz * s], [ax + nx * s, yb, az + nz * s], hex[s > 0 ? 0 : 1], { uv: [[u0, va], [u1, va], [u1, vb], [u0, vb]] });
        if (noSkirt[s > 0 ? 0 : 1] && y0 < Fj.y + 0.5) { face(y0, yp, vp, vp); if (y1 > yp) face(yp, y1, vp, v1); } else if (low && contains(rake.sp, (x1 + x2) / 2 + (nx / t) * s * 0.8, (z1 + z2) / 2 + (nz / t) * s * 0.8)) { face(y0, yp, vp, vp); if (y1 > yp) face(yp, y1, vp, v1); } else face(y0, y1, v0, v1);
      }
      const cap = [[0.02, v0], [0.02 + t / WALL_TILE, v0], [0.02 + t / WALL_TILE, v1], [0.02, v1]];
      const end = hex.find((c) => c !== PAL.wall && c !== BLOCK) || hex[0];
      wallM.quad([ax + nx, y0, az + nz], [ax - nx, y0, az - nz], [ax - nx, y1, az - nz], [ax + nx, y1, az + nz], end, { uv: cap });
      wallM.quad([bx + nx, y0, bz + nz], [bx - nx, y0, bz - nz], [bx - nx, y1, bz - nz], [bx + nx, y1, bz + nz], end, { uv: cap });
      if (solid) solidSeg(Fj, x1, z1, x2, z2, t / 2);
    }

    // -- what a building checked against photos looks like: the colour of a wall's face, and what is in it
    const within = (list, j, u, v) => list?.find((q) => q.j.includes(j) && u > q.u[0] && u < q.u[1] && v > q.v[0] && v < q.v[1]);
    /** The colour of the face of a wall, by what is on that side of it, at a point just off the wall. */
    const faceHex = (j, q, x, z) => {
      if (!cfg.detail) return PAL.wall;
      const [u, v] = toUV(x, z), spot = within(cfg.paint, j, u, v);
      if (spot) return spot.hex;
      if (q.out || q.vd?.type === 'court') return BLOCK;
      if (q.sp?.role === 'stairs') return cfg.stairPaint?.find(([a, b]) => u > a && u < b)?.[2] || PAL.wall;
      return PAL.wall;
    };
    /** The openings listed for the wall from (x1, z1) to (x2, z2): where they are along it, and how high. */
    const openingsIn = (j, x1, z1, x2, z2, reach = 0.5) => {
      const len = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      return (cfg.windows || []).filter((w) => w.j === j).map((w) => {
        const [px, pz] = toXZ(...w.at), m = (px - x1) * dx + (pz - z1) * dz;
        return Math.abs((px - x1) * dz - (pz - z1) * dx) < reach && m - w.w / 2 > 0.05 && m + w.w / 2 < len - 0.05 ? { ...w, t0: m - w.w / 2, t1: m + w.w / 2 } : null;
      }).filter(Boolean).sort((p, q) => p.t0 - q.t0);
    };
    /** A wall with openings in it, framed and glazed unless `bare`. */
    function pierced(Fj, x1, z1, x2, z2, holes, { bare = false, ...opts } = {}) {
      const len = Math.hypot(x2 - x1, z2 - z1), dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      const at = (q, o = 0) => [x1 + dx * q - dz * o, z1 + dz * q + dx * o], y = Fj.y, t = opts.t || 0.14, [ea, eb] = opts.extend || [0, 0];
      const part = (a, b, o) => { if (b - a > 0.02) wall(Fj, ...at(a), ...at(b), { ...opts, extend: 0, solid: false, ...o }); };
      let from = -ea;
      for (const w of holes) {
        part(from, w.t0);
        from = w.t1;
        if (w.y[0] > 0.02) part(w.t0, w.t1, { y1: y + w.y[0] });
        part(w.t0, w.t1, { y0: y + w.y[1] });
        if (bare) continue;
        const [ax, az] = at(w.t0), [bx, bz] = at(w.t1), y0 = y + w.y[0], y1 = y + w.y[1];
        glassM.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], PAL.glass);
        for (const q of [w.t0, w.t1]) plain.bar(...at(q - 0.03), ...at(q + 0.03), t + 0.02, y0, y1, PAL.frame, { top: false });
        for (const yy of [y0, y1 - 0.05]) plain.bar(ax, az, bx, bz, t + 0.02, yy, yy + 0.05, PAL.frame, { bottom: true });
        if (w.door) {
          for (const s of [1, -1]) plain.bar(...at(w.t1 - 0.14, 0.1 * s), ...at(w.t1 - 0.1, 0.1 * s), 0.04, y + 0.9, y + 1.25, '#b9bec4');
          plain.bar(ax, az, bx, bz, t, y, y + 0.14, PAL.frame);
        } else if (w.w > 1.1) { const m = (w.t0 + w.t1) / 2; plain.bar(...at(m - 0.025), ...at(m + 0.025), t, y0, y1, PAL.frame, { top: false }); }
      }
      part(from, len + eb);
      if (opts.solid !== false) solidSeg(Fj, x1, z1, x2, z2, t / 2);
    }
    /** A flat panel on the face of a wall: from t0 to t1 along it, y0 to y1 up, o out on the side (nx, nz). */
    const onWall = (x1, z1, dx, dz, nx, nz, t0, t1, y0, y1, o, hex) => plain.quad([x1 + dx * t0 + nx * o, y0, z1 + dz * t0 + nz * o], [x1 + dx * t1 + nx * o, y0, z1 + dz * t1 + nz * o], [x1 + dx * t1 + nx * o, y1, z1 + dz * t1 + nz * o], [x1 + dx * t0 + nx * o, y1, z1 + dz * t0 + nz * o], hex);
    /** Windows on the face of a room seen from a court (narrow, in blockwork) or from an atrium (with timber panels). */
    function facade(Fj, ax, az, bx, bz, s, t, style) {
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, nx = -dz * s, nz = dx * s, o = t / 2 + 0.01, y = Fj.y;
      const court = style === 'court', n = Math.floor((len - 0.3) / (court ? 2.3 : 2.25));
      for (let i = 0; i < n; i++) {
        const m = ((i + 0.5) * len) / n, px = ax + dx * m, pz = az + dz * m, k = (i + Math.round(Math.abs(px + pz))) % 3;
        const wide = court ? (k === 1 ? 0.95 : 0.5) : 2.0;
        if (Fj.doors.some((d) => Math.hypot(d.mx - px, d.mz - pz) < d.w / 2 + wide / 2 + 0.25)) continue;
        const [u, v] = toUV(px, pz);
        if (cfg.clear?.some((q) => q.j === Fj.j && u > q.u[0] && u < q.u[1] && v > q.v[0] - 1 && v < q.v[1] + 1)) continue;
        const patch = (a, b, y0, y1, out, hex) => onWall(ax, az, dx, dz, nx, nz, m + a, m + b, y + y0, y + y1, o + out, hex);
        const pane = (a, b, y0, y1) => {
          patch(a, b, y0, y1, 0, PAL.frame);
          patch(a + 0.06, b - 0.06, y0 + 0.06, y1 - 0.06, 0.006, court ? '#54666e' : '#62737a');
          if (b - a > 0.8) patch(a + 0.06, b - 0.06, y0 + 0.55, y0 + 0.6, 0.012, PAL.frame);
        };
        const board = (a, b, y0, y1) => patch(a, b, y0, y1, 0.004, '#c98a5b');
        if (court) {
          pane(-wide / 2, wide / 2, 0.75, 2.45);
          const e = wide / 2 + 0.08;
          plain.bar(px - dx * e + nx * o, pz - dz * e + nz * o, px + dx * e + nx * o, pz + dz * e + nz * o, 0.12, y + 0.68, y + 0.75, '#8d8981', { bottom: true });
        } else if (k === 0) {
          pane(-0.95, 0.15, 0.55, 2.25); board(0.15, 0.85, 0.55, 2.6);
        } else if (k === 1) pane(-0.2, 0.2, 0.55, 2.5);
        else { board(-0.95, -0.3, 0.4, 2.6); pane(-0.3, 0.3, 0.55, 2.25); pane(0.6, 0.95, 0.55, 2.25); }
      }
    }
    /** The row of pale dots on a big pane, so nobody walks into it. */
    const dots = (x1, z1, x2, z2, y, to = plain) => {
      const len = Math.hypot(x2 - x1, z2 - z1), n = Math.floor((len - 0.08) / 0.13), dx = (x2 - x1) / len, dz = (z2 - z1) / len, r = 0.042;
      for (let i = 0; i < n; i++) {
        const m = len / 2 + (i - (n - 1) / 2) * 0.13, c = (k) => { const a = (k + 0.5) * (Math.PI / 4); return [x1 + dx * (m + Math.cos(a) * r), y + Math.sin(a) * r, z1 + dz * (m + Math.cos(a) * r)]; };
        to.quad(c(0), c(1), c(2), c(3), '#c9d3d6'); to.quad(c(0), c(3), c(4), c(7), '#c9d3d6'); to.quad(c(4), c(5), c(6), c(7), '#c9d3d6');
      }
    };

    // -- doors made like the real ones: a leaf drawn through at(t, y, o), t metres from its hinge and o out of its face
    const LOOKS = {
      timber: { rail: 0.11, foot: 0.24, hex: '#a0592f', edge: '#86481f', kick: true },
      black: { rail: 0.075, foot: 0.13, hex: PAL.frame, edge: PAL.frame },
      solid: { hex: '#a0592f', edge: '#86481f', trim: '#6d3a1b', kick: true },
      white: { hex: '#edebe6', edge: '#d3cfc7', trim: '#b5845c', kick: true },
    };
    function leaf(m, g, at, w, look, hex = LOOKS[look].hex) {
      const L = LOOKS[look], h = DOOR_H - 0.05, T = 0.023;
      const slab = (t0, t1, y0, y1, c, o = T) => {
        for (const s of [o, -o]) m.quad(at(t0, y0, s), at(t1, y0, s), at(t1, y1, s), at(t0, y1, s), c);
        for (const q of [t0, t1]) m.quad(at(q, y0, o), at(q, y0, -o), at(q, y1, -o), at(q, y1, o), c, { k: 0.85 });
      };
      if (L.rail) {
        slab(0.01, L.rail, 0.01, h, hex); slab(w - L.rail, w - 0.005, 0.01, h, hex);
        slab(L.rail, w - L.rail, 0.01, L.foot, hex); slab(L.rail, w - L.rail, h - L.rail, h, hex);
        g.quad(at(L.rail, L.foot, 0), at(w - L.rail, L.foot, 0), at(w - L.rail, h - L.rail, 0), at(L.rail, h - L.rail, 0), PAL.glass);
        const p = at(L.rail, 1.08, 0), q = at(w - L.rail, 1.08, 0);
        dots(p[0], p[2], q[0], q[2], p[1], m);
        slab(w - 0.085, w - 0.035, 0.85, 1.3, '#b4b8bb', 0.05);
      } else {
        slab(0.01, w - 0.005, 0.01, h, hex);
        if (w > 0.6) {
          slab(w - 0.36, w - 0.17, 0.72, 1.72, L.trim, T + 0.004); slab(w - 0.33, w - 0.2, 0.75, 1.69, PAL.vision, T + 0.008);
          slab(w - 0.16, w - 0.04, 0.98, 1.01, '#9ca2a8', 0.06); slab(w - 0.07, w - 0.04, 0.9, 1.14, '#9ca2a8', T + 0.006);
        }
      }
      if (L.kick) slab(0.02, w - 0.02, 0.02, 0.17, '#8f9499', T + 0.004);
    }
    const doorLook = (j, d) => { const [u, v] = toUV(d.mx, d.mz); return cfg.doorLooks?.find((q) => q.j === j && Math.hypot(q.at[0] - u, q.at[1] - v) < 0.6); };
    const louvre = (Fj, d, h) => {
      const y = Fj.y + DOOR_H, e = 0.05, bar = (w, y0, y1, hex) => plain.bar(d.x1 - d.dx * e, d.z1 - d.dz * e, d.x2 + d.dx * e, d.z2 + d.dz * e, w, y0, y1, hex, { bottom: true });
      bar(0.17, y, y + h, '#2b2320');
      for (let q = 0.06; q < h - 0.03; q += 0.07) bar(0.2, y + q, y + q + 0.02, '#4a3d37');
    };
    /** Doors people walk through: a pair (or one leaf), a glazed panel beside them and glass above. The leaves that are shut open as a walker comes up. */
    function doorSet(Fj, d, q) {
      const L = LOOKS[q.look], y = Fj.y, P0 = 0.08, top = q.over || DOOR_H, at = (t) => [d.x1 + d.dx * t, d.z1 + d.dz * t];
      const post = (t, y1 = top) => plain.bar(...at(t - P0 / 2), ...at(t + P0 / 2), 0.13, y, y + y1, L.edge, { top: false });
      const head = (t0, t1, h) => plain.bar(...at(t0), ...at(t1), 0.13, y + h - 0.06, y + h, L.edge, { bottom: true });
      const pane = (t0, t1, y0, y1) => { const [ax, az] = at(t0), [bx, bz] = at(t1); glassM.quad([ax, y + y0, az], [bx, y + y0, bz], [bx, y + y1, bz], [ax, y + y1, az], PAL.glass); };
      const s0 = q.side || 0;
      post(P0 / 2); post(d.w - P0 / 2);
      head(0, d.w, DOOR_H); head(0, d.w, top);
      if (q.over) pane(0, d.w, DOOR_H, top);
      if (s0) {
        post(s0 + P0 / 2);
        if (q.look === 'timber') { plain.bar(...at(P0), ...at(s0), 0.07, y, y + 0.92, L.hex); pane(P0, s0, 0.92, DOOR_H); } else { head(P0, s0, 0.16); pane(P0, s0, 0.1, DOOR_H); dots(...at(P0), ...at(s0), y + 1.08); }
        solidSeg(Fj, ...at(0), ...at(s0 + P0), 0.05);
      }
      const a = s0 ? s0 + P0 : P0, b = d.w - P0, w = q.single ? b - a : (b - a) / 2, hex = q.pink ? '#ecd9d2' : L.hex;
      for (const i of q.single ? [0] : [0, 1]) {
        const [hx, hz] = at(i ? b : a), e = i ? -1 : 1, ex = d.dx * e, ez = d.dz * e;
        const ox = d.nx * q.to, oz = d.nz * q.to, A = 1.5; // the way it opens, and how far
        if (!q.shut.includes(i)) {
          const cx = ex * Math.cos(A) + ox * Math.sin(A), cz = ez * Math.cos(A) + oz * Math.sin(A);
          const held = (t, yy, o) => [hx + cx * t - cz * o, y + yy, hz + cz * t + cx * o];
          if (q.front) { const m = new Mesher(), g = new Mesher(); leaf(m, g, held, w, q.look, hex); fronts.push([m, g]); } else leaf(plain, glassM, held, w, q.look, hex);
          continue;
        }
        const m = new Mesher(), g = new Mesher();
        leaf(m, g, (t, yy, o) => [t, yy, o], w, q.look, hex);
        const shut = Math.atan2(-ez, ex), wide = Math.atan2(-oz, ox), turn = Math.sin(wide - shut) > 0 ? A : -A;
        swings.push({ m, g, x: hx, y, z: hz, mx: d.mx, mz: d.mz, j: Fj.j, shut, turn, open: 0, node: null });
      }
      if (q.louvre) louvre(Fj, d, q.louvre);
      if (!q.front) wall(Fj, d.x1, d.z1, d.x2, d.z2, { y0: y + top, solid: false, hex: doorHex(Fj.j, d) });
      if (q.keepLeft) for (const s of [1, -1]) keepLeft.push([d.mx + d.nx * 0.09 * s, y + 2.28, d.mz + d.nz * 0.09 * s, d.nx * s, d.nz * s]);
    }
    /** The colours of the wall over a door, on each side. */
    const doorHex = (j, d) => [faceHex(j, d.a, d.mx + d.nx * 0.12, d.mz + d.nz * 0.12), faceHex(j, d.b, d.mx - d.nx * 0.12, d.mz - d.nz * 0.12)];

    // -- glazing in a dark frame
    function glazing(Fj, x1, z1, x2, z2, { y0 = Fj.y, y1 = Fj.y + CEIL, solid = true, bay = 1.6, transom = true, sill = 0.1, frame = PAL.frame } = {}) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.05) return;
      glassM.quad([x1, y0, z1], [x2, y0, z2], [x2, y1, z2], [x1, y1, z1], PAL.glass);
      plain.bar(x1, z1, x2, z2, 0.1, y0, y0 + sill, frame);
      plain.bar(x1, z1, x2, z2, 0.1, y1 - 0.08, y1, frame, { top: false, bottom: true });
      if (transom && y1 - y0 > 3) plain.bar(x1, z1, x2, z2, 0.07, y0 + 2.25, y0 + 2.31, frame, { bottom: true });
      const n = Math.max(1, Math.round(len / bay));
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      for (let i = 0; i <= n; i++) {
        const t = (len * i) / n, mx = x1 + dx * t, mz = z1 + dz * t;
        plain.bar(mx - dx * 0.035, mz - dz * 0.035, mx + dx * 0.035, mz + dz * 0.035, 0.11, y0, y1, frame, { top: false });
      }
      if (solid) solidSeg(Fj, x1, z1, x2, z2, 0.06);
      if (cfg.detail && solid && len > 0.5) dots(x1, z1, x2, z2, y0 + 1.2);
    }

    // -- a balustrade: dark slats under a timber handrail
    function balustrade(Fj, x1, z1, x2, z2, y = Fj.y, { solid = true } = {}) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.05) return;
      const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
      plain.bar(x1, z1, x2, z2, 0.05, y + 0.06, y + 0.11, PAL.steel, { bottom: true });
      plain.bar(x1, z1, x2, z2, 0.07, y + 1.04, y + 1.1, PAL.handrail, { bottom: true });
      const n = Math.max(1, Math.round(len / 0.13));
      for (let i = 0; i <= n; i++) {
        const t = (len * i) / n, mx = x1 + dx * t, mz = z1 + dz * t;
        const post = i % 12 === 0 || i === n;
        const w = post ? 0.035 : 0.014;
        plain.quad([mx - dx * w, y + 0.1, mz - dz * w], [mx + dx * w, y + 0.1, mz + dz * w], [mx + dx * w, y + 1.04, mz + dz * w], [mx - dx * w, y + 1.04, mz - dz * w], PAL.steel);
        plain.quad([mx + dz * w, y + 0.1, mz - dx * w], [mx - dz * w, y + 0.1, mz + dx * w], [mx - dz * w, y + 1.04, mz + dx * w], [mx + dz * w, y + 1.04, mz - dx * w], PAL.steel);
      }
      if (solid) solidSeg(Fj, x1, z1, x2, z2, 0.05);
    }

    // -- a number plate, read from the side the normal points to
    function plate(text, cx, cz, nx, nz, y, w = 0.46, proud = 0.012) {
      const [a, b, c, d] = signRect(text);
      const rx = nz, rz = -nx; // the reader's right
      const px = cx + nx * proud, pz = cz + nz * proud;
      const h = w / 2;
      signM.quad(
        [px - (rx * w) / 2, y - h / 2, pz - (rz * w) / 2], [px + (rx * w) / 2, y - h / 2, pz + (rz * w) / 2],
        [px + (rx * w) / 2, y + h / 2, pz + (rz * w) / 2], [px - (rx * w) / 2, y + h / 2, pz - (rz * w) / 2],
        '#ffffff', { k: 1 / 0.9, uv: [[a, b], [c, b], [c, d], [a, d]] },
      );
    }

    // -- from the top of a storey up to the underside of the roof, in pieces that follow its curve
    function toRoof(x1, z1, x2, z2, y0, glazed) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.max(1, Math.ceil(len / 2.4));
      for (let i = 0; i < n; i++) {
        const ax = x1 + ((x2 - x1) * i) / n, az = z1 + ((z2 - z1) * i) / n, bx = x1 + ((x2 - x1) * (i + 1)) / n, bz = z1 + ((z2 - z1) * (i + 1)) / n;
        const ya = roofAt(ax, az), yb = roofAt(bx, bz);
        if (ya <= y0 && yb <= y0) continue;
        if (glazed) {
          glassM.quad([ax, y0, az], [bx, y0, bz], [bx, yb, bz], [ax, ya, az], PAL.glass);
          const dx = (bx - ax) / (len / n), dz = (bz - az) / (len / n);
          plain.bar(ax - dx * 0.035, az - dz * 0.035, ax + dx * 0.035, az + dz * 0.035, 0.11, y0, ya, PAL.frame, { top: false });
          if (i === n - 1) plain.bar(bx - dx * 0.035, bz - dz * 0.035, bx + dx * 0.035, bz + dz * 0.035, 0.11, y0, yb, PAL.frame, { top: false });
          plain.bar(ax, az, bx, bz, 0.09, y0 - 0.05, y0 + 0.05, PAL.frame, { bottom: true });
        } else {
          const u0 = (ax * (bx - ax) + az * (bz - az)) / (len / n) / WALL_TILE, u1 = u0 + len / n / WALL_TILE;
          wallM.quad([ax, y0, az], [bx, y0, bz], [bx, yb, bz], [ax, ya, az], PAL.wall, { uv: [[u0, 0.5], [u1, 0.5], [u1, 0.75], [u0, 0.75]] });
        }
      }
    }

    const isTall = (q) => !!(q.vd ? q.vd.type === 'tall' : q.sp && q.sp.tall);
    const glassAt = (x, z) => { const [u, v] = toUV(x, z); return (cfg.glassAt || []).some(([gu, gv, r]) => Math.hypot(u - gu, v - gv) < r); };
    const wallKind = (a, b, x, z, j, alongV) => {
      if (a.vd && b.vd) return null;
      if (cfg.detail) {
        const [u, v] = toUV(x, z), spot = within(cfg.kinds, j, u, v), court = (q) => q.out || q.vd?.type === 'court';
        if (spot) return spot.kind === 'open' ? null : spot.kind;
        if ((a.deck && b.vd) || (b.deck && a.vd)) return 'rail';
        if ((a.deck || b.deck) && court(a) && court(b)) return 'glass';
        // the stairwells and the corridors of the west wings have solid outside walls with narrow windows
        if ((a.sp?.role === 'stairs' && court(b)) || (b.sp?.role === 'stairs' && court(a))) return 'wall';
        if (v > 24 && alongV && (a.lit || b.lit) && court(a.lit ? b : a)) return 'slots';
        // the corridor on the top floor looks into the atria through a glazed screen
        if (j === top && (a.vd || b.vd)?.type === 'atrium' && (a.lit || b.lit)) return 'screen';
      }
      // glazing belongs to corridors, atria and stairs: a practice hall keeps solid walls
      const walk = a.lit || b.lit, vd = a.vd || b.vd, out = a.out || b.out;
      if (cfg.outer && out && (isTall(a) || isTall(b))) return cfg.outer(...toUV(x, z));
      if (vd && vd.type === 'tall') { const q = a.vd ? b : a; return q.lit || isTall(q) ? 'rail' : 'wall'; }
      if (vd) {
        if (walk) return vd.type === 'atrium' ? 'rail' : vd.type === 'solid' ? 'wall' : 'glass';
        return out && vd.type !== 'solid' ? 'glass' : 'wall';
      }
      if (out && walk) return 'glass';
      return 'wall';
    };

    // a rooflight over a set of rings: glazing bars under a pale sky, on an upstand
    function rooflight(rings, e, y, up = 0.3) {
      plain.poly(rings, y + up, PAL.sky);
      const n = Math.max(1, Math.round((e.u1 - e.u0) / 1.8));
      for (let i = 0; i <= n; i++) { const u = e.u0 + ((e.u1 - e.u0) * i) / n; boxUV(plain, u - 0.04, u + 0.04, e.v0, e.v1, y + up - 0.12, y + up - 0.04, PAL.frame, { bottom: true }); }
      if (e.v1 - e.v0 > 9) { const m = Math.round((e.v1 - e.v0) / 7); for (let i = 1; i < m; i++) { const v = e.v0 + ((e.v1 - e.v0) * i) / m; boxUV(plain, e.u0, e.u1, v - 0.05, v + 0.05, y + up - 0.14, y + up - 0.02, PAL.frame, { bottom: true }); } }
      for (const ring of rings) for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        plain.quad([a[0], y - 0.02, a[1]], [b[0], y - 0.02, b[1]], [b[0], y + up, b[1]], [a[0], y + up, a[1]], PAL.wall);
      }
    }

    for (const Fj of F) {
      const { floor, j, y } = Fj;

      // ---- floors, and the ceiling they make for the storey below
      for (const sp of Fj.solid) {
        if (sp.role === 'lift') continue;
        const hex = cfg.floors?.[sp.fit] || FLOORS[sp.fit] || (sp.n && sp.n === cfg.entrance ? PAL.entrance : null) || (sp.k === 'deck' ? '#7b8084' : null) || (sp.role === 'stairs' ? PAL.core : sp.k === 'hall' ? PAL.hall : PAL.room);
        for (const rings of floorPolys(sp, j)) {
          if (sp.fit !== 'track' && sp !== rake.sp) floorM.poly(rings, y, hex, { uvOf: tileUV });
          if (j > 0) ceilM.poly(rings, y - SLAB, PAL.ceiling, { uvOf: tileUV });
        }
        // where no floor lies above, the storey has its own ceiling
        if (!walkable(sp) || sp.tall) continue;
        if (sp.skylit) { rooflight(sp.rings, sp.uv, y + CEIL, 0.9); continue; }
        if (j === top) { ceilM.poly(sp.rings, y + CEIL - 0.02, PAL.ceiling, { uvOf: tileUV }); continue; }
        const open = (u, v) => {
          const [x, z] = toXZ(u, v);
          if (find(F[j + 1].solid, x, z)) return false;
          const over = find(F[j + 1].voids, x, z);
          return !over || over.type === 'court'; // under an atrium the roof glazing is the ceiling
        };
        const within = (u, v) => { const [x, z] = toXZ(u, v); return contains(sp, x, z); };
        const CELL = 0.6, yc = y + CEIL - 0.02;
        for (let v = sp.uv.v0 - CELL / 2; v < sp.uv.v1; v += CELL) {
          let start = null;
          for (let u = sp.uv.u0 - CELL / 2; ; u += CELL) {
            const need = u < sp.uv.u1 && open(u + CELL / 2, v + CELL / 2)
              && (within(u + CELL / 2, v + CELL / 2) || within(u, v) || within(u + CELL, v) || within(u, v + CELL) || within(u + CELL, v + CELL));
            if (need && start == null) start = u;
            if (!need && start != null) {
              const q = [[start, v], [u, v], [u, v + CELL], [start, v + CELL]];
              ceilM.quad(...q.map(([a, b]) => P(a, b, yc)), PAL.ceiling, { uv: q.map(([a, b]) => [a / FLOOR_TILE, b / FLOOR_TILE]) });
              start = null;
            }
            if (u >= sp.uv.u1) break;
          }
        }
      }
      for (const vd of Fj.voids) {
        if (j === 0) plain.poly(vd.rings, y - 0.04, PAL.turf);
        if (j > 0) {
          // the edge of the floor round the opening
          for (const ring of vd.rings) for (let i = 0; i < ring.length; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length];
            plain.quad([a[0], y - SLAB, a[1]], [b[0], y - SLAB, b[1]], [b[0], y + 0.02, b[1]], [a[0], y + 0.02, a[1]], !cfg.detail || j < top ? PAL.fascia : vd.type === 'court' ? BLOCK : PAL.wall);
          }
        }
        // a glazed roof over the atrium, where it stops rising
        const roofed = vd.type !== 'court' && vd.type !== 'tall' && (j === top || !find(F[j + 1].voids, vd.c[0], vd.c[1]));
        if (roofed && onlyRooms) {
          plain.poly(vd.rings, y + CEIL + 0.3, PAL.sky);
          const { u0, u1, v0, v1 } = vd.uv;
          for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / Math.max(1, Math.round((u1 - u0) / 1.8))) boxUV(plain, u - 0.04, u + 0.04, v0, v1, y + CEIL + 0.18, y + CEIL + 0.26, PAL.frame, { bottom: true });
          for (const ring of vd.rings) for (let i = 0; i < ring.length; i++) {
            const a = ring[i], b = ring[(i + 1) % ring.length];
            plain.quad([a[0], y + CEIL - 0.02, a[1]], [b[0], y + CEIL - 0.02, b[1]], [b[0], y + CEIL + 0.3, b[1]], [a[0], y + CEIL + 0.3, a[1]], PAL.wall);
          }
        } else if (roofed) rooflight(vd.rings, vd.uv, y + CEIL, 0.6);
      }

      // ---- walls: solid, glazed or a balustrade, by what stands on either side
      for (const [ext, x1, z1, x2, z2] of floor.walls) {
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.05) continue;
        const dx = (x2 - x1) / len, dz = (z2 - z1) / len, nx = -dz, nz = dx;
        const n = Math.max(1, Math.ceil(len / (cfg.detail ? 0.4 : 0.8)));
        const runs = [];
        const beside = (t) => {
          const mx = x1 + dx * t, mz = z1 + dz * t;
          const qa = sideAt(Fj, mx + nx * 0.4, mz + nz * 0.4), qb = sideAt(Fj, mx - nx * 0.4, mz - nz * 0.4);
          let kind = wallKind(qa, qb, mx, mz, j, Math.abs(dx * vnx + dz * vnz) > 0.9);
          const ha = faceHex(j, qa, mx + nx * 0.12, mz + nz * 0.12), hb = faceHex(j, qb, mx - nx * 0.12, mz - nz * 0.12);
          if (kind === 'wall' && glassAt(mx, mz)) kind = 'glassAt';
          // beside a hall that rises to the roof, the wall goes on up to it
          const rise = !roofAt || j < top ? 0 : isTall(qa) && isTall(qb) ? (kind === 'rail' ? 0 : 1) : isTall(qa) || isTall(qb) ? 1 : 0;
          const deep = !!rake.sp && (qa.sp === rake.sp || qb.sp === rake.sp);
          return { kind, rise, deep, ha, hb, qa, qb };
        };
        const alike = (p, q) => p.kind === q.kind && p.rise === q.rise && p.deep === q.deep && (!cfg.detail || (p.ha === q.ha && p.hb === q.hb && p.qa.sp === q.qa.sp && p.qb.sp === q.qb.sp));
        for (let i = 0; i < n; i++) {
          const here = beside(((i + 0.5) / n) * len), last = runs[runs.length - 1];
          let from = (i / n) * len;
          if (last && !alike(last, here) && cfg.detail) {
            let lo = ((i - 0.5) / n) * len, hi = ((i + 0.5) / n) * len;
            for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; if (alike(last, beside(m))) lo = m; else hi = m; }
            last.t1 = from = (lo + hi) / 2;
          }
          if (last && alike(last, here)) last.t1 = ((i + 1) / n) * len; else runs.push({ ...here, t0: from, t1: ((i + 1) / n) * len });
        }
        for (const r of runs) {
          const ax = x1 + dx * r.t0, az = z1 + dz * r.t0, bx = x1 + dx * r.t1, bz = z1 + dz * r.t1;
          const t = ext ? 0.3 : 0.14;
          let past = [0, 0]; // how far the wall runs on at each end
          if (cfg.detail && (r.kind === 'wall' || r.kind === 'slots')) {
            const l = r.t1 - r.t0, holes = openingsIn(j, ax, az, bx, bz), shaft = (q) => j > 0 && q.sp?.role === 'stairs';
            // past the corner at the ends of the whole wall, just short of the face of the wall it meets there
            const goesOn = (x, z) => [...floor.walls, ...floor.doors].some((w) => (w[1] !== x1 || w[2] !== z1 || w[3] !== x2 || w[4] !== z2) && Math.min(Math.hypot(w[1] - x, w[2] - z), Math.hypot(w[3] - x, w[4] - z)) < 0.03 && Math.abs((w[3] - w[1]) * dz - (w[4] - w[2]) * dx) < 0.05 * Math.hypot(w[3] - w[1], w[4] - w[2]));
            past = [r.t0 < 0.01 && !goesOn(x1, z1) ? t / 2 - 0.03 : 0, r.t1 > len - 0.01 && !goesOn(x2, z2) ? t / 2 - 0.03 : 0];
            const opts = { t, hex: [r.ha, r.hb], noSkirt: [shaft(r.qa), shaft(r.qb)], extend: past };
            if (r.kind === 'slots') for (let i = 0, k = Math.floor(l / 2.4); i < k; i++) {
              const m = ((i + 0.5) * l) / k, px = ax + dx * m, pz = az + dz * m;
              if (!Fj.doors.some((d) => Math.hypot(d.mx - px, d.mz - pz) < d.w / 2 + 0.5)) holes.push({ t0: m - 0.22, t1: m + 0.22, w: 0.44, y: [0.7, 2.5] });
            }
            if (holes.length) pierced(Fj, ax, az, bx, bz, holes, opts); else wall(Fj, ax, az, bx, bz, opts);
            for (const [q, o, s, h] of [[r.qa, r.qb, 1, r.ha], [r.qb, r.qa, -1, r.hb]]) {
              // the bright (or timber) panel on the low side of a window, on the inner face
              if (h !== BLOCK && !lined(q, j)) for (const w of holes) if (w.panel) {
                const low = toUV(ax + dx, az + dz)[1] < toUV(ax, az)[1], p0 = low ? w.t1 : w.t0 - w.panel.w;
                onWall(ax, az, dx, dz, nx * s, nz * s, p0, p0 + w.panel.w, y + w.y[0], y + w.y[1], t / 2 + 0.008, w.panel.hex);
              }
              if (o.sp?.k !== 'room' || o.sp.role || holes.length) continue;
              if (h === BLOCK) facade(Fj, ax, az, bx, bz, s, t, 'court');
              else if (j > 0 && (q.vd?.type === 'atrium' || (q.sp?.k === 'hall' && q.sp.rings.length > 1))) facade(Fj, ax, az, bx, bz, s, t, 'atrium');
            }
          } else if (r.kind === 'cafe') glazing(Fj, ax, az, bx, bz, { y1: y + 2.6, bay: 1.5 });
          else if (r.kind === 'screen') glazing(Fj, ax, az, bx, bz, { frame: '#b9814f', bay: 1.15, transom: false, sill: 0.14 });
          else if (r.kind === 'wall') wall(Fj, ax, az, bx, bz, { t, extend: t / 2, y0: y - (r.deep ? rake.drop : 0) });
          else if (r.kind === 'glass') {
            glazing(Fj, ax, az, bx, bz, r.rise ? { bay: 2.4 } : undefined);
            // a timber handrail along the corridor's glass
            if (cfg.detail && j > 0 && r.t1 - r.t0 > 1) for (const [q, s] of [[r.qa, 0.12], [r.qb, -0.12]]) if (q.sp?.k === 'hall') plain.bar(ax + nx * s, az + nz * s, bx + nx * s, bz + nz * s, 0.045, y + 0.9, y + 0.95, PAL.handrail, { bottom: true });
          }
          else if (r.kind === 'glassAt') glazing(Fj, ax, az, bx, bz, { frame: cfg.frame || PAL.frame, bay: 1.2 });
          if (r.rise) toRoof(ax, az, bx, bz, y + CEIL, r.kind === 'glass');
          // through the thickness of the floor above, so a stairwell shows no slot at each floor, but not quite to the top of it, where it would show as a thin line
          if (cfg.detail && j < top && (r.kind === 'wall' || r.kind === 'slots')) for (const [s, h] of [[1, r.ha], [-1, r.hb]]) {
            const ox = (nx * s * t) / 4, oz = (nz * s * t) / 4;
            plain.bar(ax - dx * past[0] + ox, az - dz * past[0] + oz, bx + dx * past[1] + ox, bz + dz * past[1] + oz, t / 2, y + CEIL, y + H - ((s > 0 ? r.qa : r.qb).sp?.role === 'stairs' ? 0 : 0.015), h, { top: false });
          } else if (r.kind === 'cafe') continue;
          else if (j < top && r.kind && r.kind !== 'rail') plain.bar(ax - dx * (t / 2), az - dz * (t / 2), bx + dx * (t / 2), bz + dz * (t / 2), r.kind === 'glass' ? 0.1 : t, y + CEIL, y + H - 0.015, r.kind === 'glass' ? PAL.frame : PAL.wall, { top: false });
          else if (r.kind === 'rail') {
            // leave the head of an atrium stair open
            const l = r.t1 - r.t0, cuts = [];
            for (const fl of flights) {
              if (fl.j + 1 !== j || Math.abs(dx * fl.cx + dz * fl.cz) < 0.9) continue;
              const [gx, , gz] = fl.at(fl.run, 0);
              if (Math.abs((gx - ax) * nx + (gz - az) * nz) > 0.4) continue;
              const t = (gx - ax) * dx + (gz - az) * dz;
              cuts.push([t - fl.half - 0.03, t + fl.half + 0.03]);
            }
            let from = 0;
            const piece = (t0, t1) => { if (t1 - t0 > 0.05) balustrade(Fj, ax + dx * t0, az + dz * t0, ax + dx * t1, az + dz * t1); };
            for (const [a, b] of cuts.sort((p, q) => p[0] - q[0])) { piece(from, Math.min(a, l)); from = Math.max(from, b); }
            piece(from, l);
          }
        }
      }

      // ---- doors
      /** The name of the room (or the stairs) beyond an open doorway, on the wall beside it, clear of the next door along. */
      const signBy = (d) => {
        for (const [here, there, s] of [[d.a, d.b, 1], [d.b, d.a, -1]]) {
          if (here.sp.k !== 'hall') continue;
          const text = there.sp.role === 'stairs' ? 'Stairs' : there.sp.k !== 'hall' ? there.sp.n : '';
          if (!text) continue;
          const sx = d.nx * s, sz = d.nz * s, W = 0.56;
          const hang = (cx, cz, yy, w) => { if (!extra?.sign?.({ room: there.sp, j, x: cx + sx * 0.07, y, z: cz + sz * 0.07, nx: sx, nz: sz })) plate(text, cx + sx * 0.07, cz + sz * 0.07, sx, sz, yy, w); };
          const onIt = (cx, cz) => find(Fj.solid, cx + sx * 0.4, cz + sz * 0.4) === here.sp && find(Fj.solid, cx - sx * 0.4, cz - sz * 0.4) !== here.sp;
          const clear = (cx, cz) => Fj.doors.every((o) => o === d || distToSeg(cx, cz, o.x1, o.z1, o.x2, o.z2) > W / 2 + 0.08);
          const spots = [[d.x2, d.z2, 1], [d.x1, d.z1, -1]].map(([px, pz, e]) => [px + d.dx * 0.5 * e, pz + d.dz * 0.5 * e]).filter((c) => onIt(...c));
          const free = spots.find((c) => clear(...c));
          if (free) hang(...free, y + 1.65, W); else if (spots.length) hang(d.mx, d.mz, y + DOOR_H + 0.22, Math.min(W, d.w)); // no room beside it: over the door
        }
      };
      for (const d of Fj.doors) {
        const { a, b } = d;
        const both = a.walk && b.walk;
        const outdoor = d.ext || a.out || b.out || a.vd || b.vd;
        const jamb = (hex, depth) => {
          for (const [px, pz] of [[d.x1, d.z1], [d.x2, d.z2]]) plain.bar(px - d.dx * 0.035, pz - d.dz * 0.035, px + d.dx * 0.035, pz + d.dz * 0.035, depth, y, y + DOOR_H, hex, { top: false });
          plain.bar(d.x1, d.z1, d.x2, d.z2, depth, y + DOOR_H - 0.07, y + DOOR_H, hex, { bottom: true });
        };
        const q0 = doorLook(j, d);
        if (outdoor && q0?.front) { doorSet(Fj, d, q0); glazing(Fj, d.x1, d.z1, d.x2, d.z2, { y0: y + DOOR_H, solid: false, sill: 0.08 }); continue; }
        if (outdoor) {
          const main = isExit(d);
          glazing(Fj, d.x1, d.z1, d.x2, d.z2, { y0: y + DOOR_H, solid: false, transom: false, sill: 0.08 });
          if (main) {
            // the way out: an open doorway
            jamb(PAL.frame, 0.2);
          } else {
            glazing(Fj, d.x1, d.z1, d.x2, d.z2, { y1: y + DOOR_H, bay: Math.max(0.8, d.w / 2), transom: false, sill: 0.05 });
            // push bars
            for (const s of [1, -1]) plain.bar(d.x1 + d.dx * 0.12 + d.nx * 0.07 * s, d.z1 + d.dz * 0.12 + d.nz * 0.07 * s, d.x2 - d.dx * 0.12 + d.nx * 0.07 * s, d.z2 - d.dz * 0.12 + d.nz * 0.07 * s, 0.03, y + 1.0, y + 1.05, PAL.frame, { bottom: true });
          }
          continue;
        }
        // the wall over the door, and under it where the floor beyond steps down
        if (both && q0) { doorSet(Fj, d, q0); if (!q0.side) signBy(d); continue; }
        wall(Fj, d.x1, d.z1, d.x2, d.z2, { y0: y + DOOR_H, solid: false, hex: doorHex(j, d) });
        if (rake.sp && (a.sp === rake.sp || b.sp === rake.sp)) wall(Fj, d.x1, d.z1, d.x2, d.z2, { y0: y - rake.drop, y1: y - 0.01, solid: false });
        if (roofAt && j === top && (isTall(a) || isTall(b))) toRoof(d.x1, d.z1, d.x2, d.z2, y + CEIL, false);
        if (!a.walk && !b.walk) { wall(Fj, d.x1, d.z1, d.x2, d.z2, { y1: y + DOOR_H, solid: false }); continue; }
        if (!both && (cfg.alcoves || []).some(([u, v]) => { const [px, pz] = toXZ(u, v); return Math.hypot(px - d.mx, pz - d.mz) < 1.2; })) {
          // no door: an open alcove, its back wall a little way in, the room's name on it
          const room = a.walk ? b : a, s = contains(room.sp, d.mx + d.nx * 0.6, d.mz + d.nz * 0.6) ? 1 : -1, deep = 1.4;
          const ox = d.nx * s * deep, oz = d.nz * s * deep;
          wall(Fj, d.x1 + ox, d.z1 + oz, d.x2 + ox, d.z2 + oz, { t: 0.1, y1: y + CEIL });
          wall(Fj, d.x1, d.z1, d.x1 + ox, d.z1 + oz, { t: 0.1, y1: y + CEIL });
          wall(Fj, d.x2, d.z2, d.x2 + ox, d.z2 + oz, { t: 0.1, y1: y + CEIL });
          plain.quad([d.x1, y + DOOR_H, d.z1], [d.x2, y + DOOR_H, d.z2], [d.x2 + ox, y + DOOR_H, d.z2 + oz], [d.x1 + ox, y + DOOR_H, d.z1 + oz], PAL.ceiling);
          const bx = d.mx + d.nx * s * (deep - 0.06), bz = d.mz + d.nz * s * (deep - 0.06);
          plate(room.sp.n || 'Toilets', bx, bz, -d.nx * s, -d.nz * s, y + 1.75, Math.min(1.2, d.w * 0.6));
          solidSeg(Fj, d.x1 + ox * 0.5, d.z1 + oz * 0.5, d.x2 + ox * 0.5, d.z2 + oz * 0.5, 0.05);
          continue;
        }
        if (both) {
          // an open doorway, with a plate beside it for a named room or the stairs
          jamb(PAL.timberDark, 0.2);
          if ((cfg.leafDoors || []).some(([u, v]) => { const [px, pz] = toXZ(u, v); return Math.hypot(px - d.mx, pz - d.mz) < 1.2; })) {
            // a pair of timber fire doors held open against the wall, into the smaller space, each with its tall vision panel
            const small = a.sp.a < b.sp.a ? a : b, s = contains(small.sp, d.mx + d.nx * 0.6, d.mz + d.nz * 0.6) ? 1 : -1, leafW = d.w / 2 - 0.04;
            for (const [hx, hz, e] of [[d.x1, d.z1, 1], [d.x2, d.z2, -1]]) {
              // turned 100 degrees from shut, so the leaf leans a little back towards the wall
              const ox = d.dx * e * Math.cos(1.745) + d.nx * s * Math.sin(1.745), oz = d.dz * e * Math.cos(1.745) + d.nz * s * Math.sin(1.745);
              const px = hx + d.dx * e * 0.05, pz = hz + d.dz * e * 0.05, qx = px + ox * leafW, qz = pz + oz * leafW;
              plain.bar(px, pz, qx, qz, 0.05, y + 0.01, y + DOOR_H - 0.08, PAL.timber);
              const lx = -oz, lz = ox; // across the leaf
              for (const f of [1, -1]) {
                const t0 = 0.12, t1 = 0.26, ax = px + ox * (leafW - t1) + lx * 0.027 * f, az = pz + oz * (leafW - t1) + lz * 0.027 * f;
                const bx = px + ox * (leafW - t0) + lx * 0.027 * f, bz = pz + oz * (leafW - t0) + lz * 0.027 * f;
                plain.quad([ax, y + 0.75, az], [bx, y + 0.75, bz], [bx, y + 1.8, bz], [ax, y + 1.8, az], PAL.vision);
              }
              solidSeg(Fj, px, pz, qx, qz, 0.03);
            }
          }
          signBy(d);
          continue;
        }
        // a closed door with the room's number on it
        const room = a.walk ? b.sp : a.sp;
        const side = a.walk ? 1 : -1;
        const lift = room.role === 'lift';
        if (q0 && !lift) {
          const e = 0.04, draw = (t0, w, flip) => leaf(plain, glassM, (p, yy, o) => { const q = flip ? t0 + w - p : t0 + p; return [d.x1 + d.dx * q + d.nx * o, y + yy, d.z1 + d.dz * q + d.nz * o]; }, w, q0.look);
          jamb(LOOKS[q0.look].edge, 0.2);
          if (q0.narrow) { draw(e, q0.narrow, true); draw(e + q0.narrow, d.w - e * 2 - q0.narrow, true); } else draw(e, d.w - e * 2, false);
          // the dark room beyond the glass
          if (q0.look === 'timber') plain.quad(...[[0.14, 0.2], [d.w - 0.14, 0.2], [d.w - 0.14, 1.95], [0.14, 1.95]].map(([p, yy]) => [d.x1 + d.dx * p - d.nx * 0.06 * side, y + yy, d.z1 + d.dz * p - d.nz * 0.06 * side]), '#59666b');
          if (q0.louvre) louvre(Fj, d, q0.louvre);
          if (room.n) plate(room.n, d.mx + d.nx * 0.03 * side, d.mz + d.nz * 0.03 * side, d.nx * side, d.nz * side, y + 1.86, 0.42);
          solidSeg(Fj, d.x1, d.z1, d.x2, d.z2, 0.07);
          continue;
        }
        const slab = lift ? PAL.lift : PAL.timber;
        jamb(lift ? PAL.frame : PAL.timberDark, 0.2);
        plain.bar(d.x1 + d.dx * 0.035, d.z1 + d.dz * 0.035, d.x2 - d.dx * 0.035, d.z2 - d.dz * 0.035, 0.05, y + 0.01, y + DOOR_H - 0.07, slab, { top: false, ends: false });
        const double = d.w > 1.45 || lift;
        const face = (t0, t1, y0, y1, hex, proud = 0.03) => {
          const ax = d.x1 + d.dx * t0 + d.nx * proud * side, az = d.z1 + d.dz * t0 + d.nz * proud * side;
          const bx = d.x1 + d.dx * t1 + d.nx * proud * side, bz = d.z1 + d.dz * t1 + d.nz * proud * side;
          plain.quad([ax, y + y0, az], [bx, y + y0, bz], [bx, y + y1, bz], [ax, y + y1, az], hex);
        };
        if (double) face(d.w / 2 - 0.008, d.w / 2 + 0.008, 0.02, DOOR_H - 0.08, PAL.frame);
        if (!lift) {
          // vision panel and handle at the latch side of each leaf
          const latches = double ? [d.w / 2 - 0.26, d.w / 2 + 0.13] : [d.w - 0.3];
          for (const t of latches) face(t, t + 0.13, 0.85, 1.5, PAL.vision);
          const handles = double ? [d.w / 2 - 0.1, d.w / 2 + 0.06] : [d.w - 0.13];
          for (const t of handles) face(t, t + 0.04, 0.95, 1.13, PAL.frame, 0.06);
        }
        const text = lift ? 'Lift' : room.n;
        if (text) {
          const leafW = double ? d.w / 2 : d.w;
          const w = Math.min(0.62, leafW - 0.2);
          plate(text, d.x1 + d.dx * (leafW / 2) + d.nx * 0.025 * side, d.z1 + d.dz * (leafW / 2) + d.nz * 0.025 * side, d.nx * side, d.nz * side, y + 1.74, w);
        }
        solidSeg(Fj, d.x1, d.z1, d.x2, d.z2, 0.07);
        if (lift && room.lift) room.lift.spots[j] = { x: d.mx + d.nx * side * 1.0, z: d.mz + d.nz * side * 1.0, yaw: Math.atan2(-d.nx * side, -d.nz * side) };
      }

      // ---- what stands in the open rooms
      for (const sp of Fj.solid) {
        const kind = sp.fit;
        if (!kind) continue;
        const doors = Fj.doors.filter((d) => d.a.sp === sp || d.b.sp === sp).map((d) => ({ uv: toUV(d.mx, d.mz), d }));
        const { u0, u1, v0, v1 } = sp.uv;
        const box = (ua, ub, va, vb, y0, y1, hex, opts) => boxUV(plain, ua, ub, va, vb, y + y0, y + y1, hex, opts);
        const blockU = (u, va, vb, h) => { const [ax, az] = toXZ(u, va), [bx, bz] = toXZ(u, vb); solidSeg(Fj, ax, az, bx, bz, h); };
        if (kind === 'hall') {
          // rows of seats facing a screen at the end away from the door
          const doorU = doors.length ? doors[0].uv[0] : u0;
          const dir = doorU > (u0 + u1) / 2 ? 1 : -1; // towards the back
          const front = dir > 0 ? u0 : u1;
          const span = Math.min(4.2, v1 - v0 - 2.2), vm = (v0 + v1) / 2;
          box(front + dir * 0.08, front + dir * 0.14, vm - span / 2 - 0.1, vm + span / 2 + 0.1, 0.9, 3.0, PAL.frame);
          box(front + dir * 0.14, front + dir * 0.17, vm - span / 2, vm + span / 2, 1.0, 2.9, PAL.screen);
          Fj.screens.push({ sp, u: front + dir * 0.18, v: vm, dir, y0: 1.0, y1: 2.9, w: span });
          box(front + dir * 1.5, front + dir * 2.0, v0 + 1.3, v0 + 1.95, 0, 1.08, PAL.seatBack);
          blockU(front + dir * 1.75, v0 + 1.3, v0 + 1.95, 0.25);
          const depth = Math.abs(u1 - u0);
          // two blocks of seats with an aisle down the middle and along both walls
          const SEAT = 0.56, AISLE = 1.3;
          const half = Math.floor(((v1 - v0) / 2 - 1.2 - AISLE / 2) / SEAT);
          for (let s = 3.6; s < depth - 1.7; s += 1.0) {
            const u = front + dir * s;
            for (const side of [-1, 1]) {
              const va = vm + side * (AISLE / 2), vb = vm + side * (AISLE / 2 + half * SEAT);
              for (let i = 0; i < half; i++) {
                const c = vm + side * (AISLE / 2 + (i + 0.5) * SEAT);
                box(u - 0.21, u + 0.21, c - 0.24, c + 0.24, 0.36, 0.46, PAL.chair);
                box(u + dir * 0.19, u + dir * 0.25, c - 0.24, c + 0.24, 0.3, 0.9, PAL.seatBack);
                Fj.seats.push([u, c, -dir, 0]);
              }
              box(u - 0.16, u + 0.16, Math.min(va, vb) + 0.04, Math.max(va, vb) - 0.04, 0, 0.36, PAL.frame, { top: false });
              const [ax, az] = toXZ(u, va), [bx, bz] = toXZ(u, vb);
              solidSeg(Fj, ax, az, bx, bz, 0.27);
            }
          }
        } else if (kind === 'cafe') {
          for (let u = u0 + 2.6; u < u1 - 2.2; u += 3.3) for (let v = v0 + 2.3; v < v1 - 1.7; v += 3.4) {
            if (doors.some((d) => Math.hypot(d.uv[0] - u, d.uv[1] - v) < 2.6)) continue;
            box(u - 0.6, u + 0.6, v - 0.38, v + 0.38, 0.7, 0.75, PAL.board);
            box(u - 0.05, u + 0.05, v - 0.05, v + 0.05, 0, 0.7, PAL.frame, { top: false });
            for (const s of [-1, 1]) box(u - 0.6, u + 0.6, v + s * 0.62 - 0.17, v + s * 0.62 + 0.17, 0.02, 0.45, PAL.seat);
            const [ax, az] = toXZ(u - 0.6, v), [bx, bz] = toXZ(u + 0.6, v);
            solidSeg(Fj, ax, az, bx, bz, 0.78);
          }
        } else if (kind === 'entrance' && exitDoor) {
          // the control desk, at the end of the hall away from the way through
          const through = doors.find((d) => d.d.a.walk && d.d.b.walk);
          const end = through && through.uv[0] < (u0 + u1) / 2 ? u1 - 1.3 : u0 + 1.3;
          const va = v0 + 1.4, vb = Math.min(v1 - 1.2, v0 + 4.4);
          box(end - 0.35, end + 0.35, va, vb, 0, 1.02, PAL.seat);
          box(end - 0.42, end + 0.42, va - 0.07, vb + 0.07, 1.02, 1.07, PAL.board);
          const [ax, az] = toXZ(end, va), [bx, bz] = toXZ(end, vb);
          solidSeg(Fj, ax, az, bx, bz, 0.42);
        } else if (fittings[kind]) fittings[kind](sp, Fj, doors);
      }
    }

    // ---- stairs: two solid flights and a half landing, each with its strings, a smooth underside and its rails
    const SOFFIT = '#dde1e6', NOSING = '#a9b3c1';
    for (const core of cores) {
      const { run, half, steps } = core;
      const g = run / steps, rise = H / 2 / steps;
      const WELL = 0.06, WAIST = 0.07, LT = rise + WAIST; // half the gap between the flights, the thickness under a tread, the landing slab
      const A = core.at;
      const box = (s0, s1, c0, c1, y0, y1, hex, opts) => { const a = A(s0, (c0 + c1) / 2), b = A(s1, (c0 + c1) / 2); plain.bar(a[0], a[2], b[0], b[2], Math.abs(c1 - c0), y0, y1, hex, opts); };
      const guard = (Fj, s0, c0, s1, c1, y, solid = true) => { const a = A(s0, c0), b = A(s1, c1); balustrade(Fj, a[0], a[2], b[0], b[2], y, { solid }); };
      const block = (Fj, s0, c0, s1, c1, h = 0.05) => { const a = A(s0, c0), b = A(s1, c1); solidSeg(Fj, a[0], a[2], b[0], b[2], h); };
      // a steel string along a flight: [s, bottom, top] wherever its slope changes
      const string = (c, t, pts) => {
        const lo = c - t / 2, hi = c + t / 2;
        for (let k = 0; k + 1 < pts.length; k++) {
          const [s0, b0, t0] = pts[k], [s1, b1, t1] = pts[k + 1];
          for (const cc of [lo, hi]) plain.quad(A(s0, cc, b0), A(s1, cc, b1), A(s1, cc, t1), A(s0, cc, t0), PAL.steel);
          plain.quad(A(s0, lo, t0), A(s1, lo, t1), A(s1, hi, t1), A(s0, hi, t0), PAL.steel, { k: 1.5 });
          plain.quad(A(s0, lo, b0), A(s1, lo, b1), A(s1, hi, b1), A(s0, hi, b0), PAL.steel, { k: 0.8 });
        }
        for (const [s, b0, t0] of [pts[0], pts[pts.length - 1]]) plain.quad(A(s, lo, b0), A(s, hi, b0), A(s, hi, t0), A(s, lo, t0), PAL.steel);
      };
      // blockwork from the floor up to a sloping top: the space under a flight, closed in
      const own = core.sp.findIndex(Boolean), ownHex = faceHex(own, { sp: core.sp[own] }, A(0.5, 0)[0], A(0.5, 0)[2]);
      const under = (Fj, s0, c0, s1, c1, h0, h1) => {
        const a = A(s0, c0), b = A(s1, c1);
        const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
        if (len < 0.02 || (h0 < 0.02 && h1 < 0.02)) return;
        wallM.quad([a[0], Fj.y, a[2]], [b[0], Fj.y, b[2]], [b[0], Fj.y + h1, b[2]], [a[0], Fj.y + h0, a[2]], ownHex, { uv: [[0, 0], [len / WALL_TILE, 0], [len / WALL_TILE, h1 / CEIL], [0, h0 / CEIL]] });
      };
      // balusters under a timber rail from s = 0 at height ya to s = run at height yb; against a wall, the rail alone on brackets
      const rail = (c, ya, yb, wall = 0) => {
        const top = wall ? 0.92 : 1.0;
        if (wall) {
          for (let s = 0.35; s < run; s += 1.1) { const yy = ya + ((yb - ya) * s) / run + top; const p = A(s, c), q = A(s, c + wall * 0.09); plain.bar(p[0], p[2], q[0], q[2], 0.03, yy - 0.05, yy, PAL.steel, { bottom: true }); }
        } else {
          const n = Math.round(run / 0.13);
          for (let i = 0; i <= n; i++) {
            const s = (run * i) / n, yy = ya + ((yb - ya) * i) / n;
            const w = i % 12 === 0 || i === n ? 0.03 : 0.014;
            plain.quad(A(s - w, c, yy + 0.02), A(s + w, c, yy + 0.02), A(s + w, c, yy + 1.0), A(s - w, c, yy + 1.0), PAL.steel);
            plain.quad(A(s, c - w, yy + 0.02), A(s, c + w, yy + 0.02), A(s, c + w, yy + 1.0), A(s, c - w, yy + 1.0), PAL.steel);
          }
        }
        const a0 = ya + top, b0 = yb + top;
        plain.quad(A(0, c - 0.035, a0 + 0.06), A(run, c - 0.035, b0 + 0.06), A(run, c + 0.035, b0 + 0.06), A(0, c + 0.035, a0 + 0.06), PAL.handrail);
        plain.quad(A(0, c - 0.035, a0), A(run, c - 0.035, b0), A(run, c - 0.035, b0 + 0.06), A(0, c - 0.035, a0 + 0.06), PAL.handrail, { k: 0.9 });
        plain.quad(A(0, c + 0.035, a0), A(run, c + 0.035, b0), A(run, c + 0.035, b0 + 0.06), A(0, c + 0.035, a0 + 0.06), PAL.handrail, { k: 0.9 });
        plain.quad(A(0, c - 0.035, a0), A(run, c - 0.035, b0), A(run, c + 0.035, b0), A(0, c + 0.035, a0), PAL.handrail, { k: 0.75 });
      };
      for (const j of core.js) {
        const Fj = F[j], y = Fj.y, side = core.side[j];
        const up = storey(core, j), down = storey(core, j - 1);
        const stand = !down && up; // the foot of the stair: floor all round it
        // guards across the level landing wherever no flight leaves it
        const newel = cfg.detail && stand;
        const spans = newel ? [] : [[-WELL, WELL]];
        if (newel) { box(-0.1, -0.02, -0.13, -0.05, y, y + 1.07, PAL.steel); box(-0.11, -0.01, -0.14, -0.04, y + 1.07, y + 1.11, PAL.handrail); }
        if (!up) spans.push([side.lo ? side.c0 : -half, -WELL]);
        if (down) { const from = core.reach(j - 1).top; if (side.hi && side.c1 - from > 0.1) spans.push([from, side.c1]); }
        spans.sort((p, q) => p[0] - q[0]);
        let from = null, to = null;
        const flush = () => { if (from != null && to - from > 0.08) guard(Fj, 0, from, 0, to, y); };
        for (const [a, b] of spans) {
          if (b - a < 0.01) continue;
          if (from != null && a - to < 0.02) to = Math.max(to, b); else { flush(); from = a; to = b; }
        }
        flush();
        if (cfg.evenStairs && (up || down)) {
          // the lining that keeps the stairwell straight, on the floors where the room is wider than the stair
          const real = core.real[j], mid = A(core.end / 2, 0), hex = faceHex(j, { sp: core.sp[j] }, mid[0], mid[2]), both = [hex, hex];
          const line = (s0, c0, s1, c1, holes = []) => {
            const a = A(s0, c0), b = A(s1, c1), opts = { t: 0.02, hex: both, solid: false, noSkirt: [j > 0, j > 0] };
            if (holes.length) pierced(Fj, a[0], a[2], b[0], b[2], holes, { ...opts, bare: true }); else wall(Fj, a[0], a[2], b[0], b[2], opts);
            if (j < top) plain.bar(a[0], a[2], b[0], b[2], 0.02, y + CEIL, y + H, hex, { top: false });
          };
          for (const [c, r] of [[side.c0, real.c0], [side.c1, real.c1]]) {
            if (Math.abs(c - r) < 0.06) continue;
            // from the first step, or past a door in that wall
            let from = 0.02;
            for (const d of Fj.doors) for (const [x, z] of [[d.x1, d.z1], [d.x2, d.z2]]) { const [s, cc] = core.sOf(x, z); if (Math.abs(cc - r) < 0.25 && s > 0 && s < 1) from = Math.max(from, s + 0.05); }
            line(from, c, real.s1, c); line(from, c, from, r);
            block(Fj, from, c, from, r, 0.02);
          }
          const deep = real.s1 - side.s1;
          if (deep > 0.06) {
            const a = A(side.s1, real.c0), b = A(side.s1, real.c1), holes = openingsIn(j, a[0], a[2], b[0], b[2], 0.9);
            line(side.s1, real.c0, side.s1, real.c1, holes);
            const len = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / len, dz = (b[2] - a[2]) / len;
            const p = (q, o, h) => [a[0] + dx * q + core.ax * o, y + h, a[2] + dz * q + core.az * o];
            for (const w of holes) {
              const tint = w.panel?.hex || hex, [y0, y1] = w.y, n = -0.02;
              for (const q of [w.t0, w.t1]) plain.quad(p(q, 0, y0), p(q, deep, y0), p(q, deep, y1), p(q, 0, y1), tint);
              for (const h of w.y) plain.quad(p(w.t0, 0, h), p(w.t1, 0, h), p(w.t1, deep, h), p(w.t0, deep, h), hex);
              if (w.panel) { const low = toUV(b[0], b[2])[1] < toUV(a[0], a[2])[1], q0 = low ? w.t1 : w.t0 - w.panel.w, q1 = q0 + w.panel.w; plain.quad(p(q0, n, y0), p(q1, n, y0), p(q1, n, y1), p(q0, n, y1), tint); }
            }
          }
        }
        if (down) {
          // the edge of the floor round the opening, and a guard wherever it is not a wall
          const hole = core.hole(j);
          const edge = (s0, c0, s1, c1) => { const a = A(s0, c0), b = A(s1, c1); plain.quad([a[0], y - SLAB, a[2]], [b[0], y - SLAB, b[2]], [b[0], y + 0.004, b[2]], [a[0], y + 0.004, a[2]], PAL.fascia); };
          edge(0, hole.lo, 0, hole.hi);
          // a side is open when the floor goes on past it: a room wider than the one below leaves a strip beside the opening
          const openLo = !side.lo || hole.lo > side.c0 + 0.1, openHi = !side.hi || hole.hi < side.c1 - 0.1, openFar = !side.far || hole.far < side.s1 - 0.1;
          if (openLo) { edge(0, hole.lo, hole.far, hole.lo); guard(Fj, up ? run : 0, hole.lo - 0.04, hole.far, hole.lo - 0.04, y, !side.lo); }
          if (openHi) { edge(0, hole.hi, hole.far, hole.hi); guard(Fj, 0, hole.hi + 0.04, hole.far, hole.hi + 0.04, y, !side.hi); }
          if (openFar) { edge(hole.far, hole.lo, hole.far, hole.hi); guard(Fj, hole.far + 0.04, hole.lo - (openLo ? 0.04 : 0), hole.far + 0.04, hole.hi + (openHi ? 0.04 : 0), y, !side.far); }
        }
        if (!up) continue;
        const mid = y + H / 2;
        const { a, b, top: bTop } = core.reach(j); // how far out each flight goes: to the wall where the stair stands against one
        const la = side.lo ? a : a - 0.06, lb = side.hi ? b : b + 0.06, ls = side.far ? side.s1 : side.s1 + 0.06; // the half landing, out over the strings
        // flight A rises away from the entry on the low side, flight B comes back on the high side
        // each flight between two lines: the backs of its treads above, its underside below
        const backA = (s) => y + (s / g) * rise, baseA = (s) => Math.max(stand ? y : -Infinity, y + (s / g - 1) * rise - WAIST);
        const backB = (t) => mid + (t / g) * rise, baseB = (t) => mid + (t / g - 1) * rise - WAIST;
        for (let i = 0; i < steps; i++) {
          const ya = y + (i + 1) * rise, yb = mid + (i + 1) * rise;
          box(i * g, (i + 1) * g, a, -WELL, ya - rise - WAIST, ya, PAL.steel, { topHex: PAL.tread });
          plain.quad(A(i * g, a, ya + 0.005), A(i * g + 0.05, a, ya + 0.005), A(i * g + 0.05, -WELL, ya + 0.005), A(i * g, -WELL, ya + 0.005), NOSING);
          const wide = yb > y + H - SLAB - 0.01 ? bTop : b; // the last steps pass through the floor above
          box(run - (i + 1) * g, run - i * g, WELL, wide, yb - rise - WAIST, yb, PAL.steel, { topHex: PAL.tread });
          plain.quad(A(run - i * g - 0.05, WELL, yb + 0.005), A(run - i * g, WELL, yb + 0.005), A(run - i * g, wide, yb + 0.005), A(run - i * g - 0.05, wide, yb + 0.005), NOSING);
        }
        box(run, ls, la, lb, mid - LT, mid, PAL.steel, { topHex: PAL.tread });
        // the undersides: one smooth slope under each flight, flat under the landing
        const foot = stand ? Math.min(run - g, g * (1 + WAIST / rise)) : 0; // where the underside of flight A leaves the floor
        const e = 0.006;
        plain.quad(A(foot, a, baseA(foot) - e), A(run, a, baseA(run) - e), A(run, -WELL, baseA(run) - e), A(foot, -WELL, baseA(foot) - e), SOFFIT);
        plain.quad(A(run, WELL, baseB(0) - e), A(0, WELL, baseB(run) - e), A(0, b, baseB(run) - e), A(run, b, baseB(0) - e), SOFFIT);
        plain.quad(A(run, la, mid - LT - e), A(ls, la, mid - LT - e), A(ls, lb, mid - LT - e), A(run, lb, mid - LT - e), SOFFIT);
        // strings the treads sit on: down the middle, and down the outside where the flight does not die into a wall
        const lineA = (foot > 0.01 ? [0, foot, run] : [0, run]).map((s) => [s, baseA(s), backA(s) + 0.02]);
        const lineB = [0, run].map((t) => [run - t, baseB(t), backB(t) + 0.02]);
        string(-WELL + 0.02, 0.04, lineA);
        string(WELL - 0.02, 0.04, lineB);
        if (!side.lo) string(a - 0.03, 0.06, lineA);
        if (!side.hi) string(b + 0.03, 0.06, lineB);
        // the pair of rails between the two flights keeps a walker in one lane, so the newel at the foot is never met head on
        block(Fj, 0, 0, run, 0, 0.11);
        if (F[j + 1]) block(F[j + 1], 0, 0, run, 0, 0.11);
        if (side.lo) rail(a + 0.09, y, mid, -1); else rail(a + 0.03, y, mid);
        rail(-0.09, y, mid);
        rail(0.09, y + H, mid);
        if (side.hi) rail(Math.min(b, bTop) - 0.09, y + H, mid, 1); else rail(b - 0.03, y + H, mid);
        // round the half landing, where it does not stand against a wall
        if (!side.lo) guard(Fj, run, -half + 0.03, side.s1, -half + 0.03, mid, false);
        if (!side.hi) guard(Fj, run, half - 0.03, side.s1, half - 0.03, mid, false);
        if (!side.far) guard(Fj, side.s1 - 0.03, -half + 0.03, side.s1 - 0.03, half - 0.03, mid, false);
        if (!stand) continue;
        // at the foot the space under the flights is walled in, up to their undersides
        const low = H / 2 - LT;
        if (!side.lo) { under(Fj, foot, la, run, la, baseA(foot) - y, low); under(Fj, run, la, ls, la, low, low); block(Fj, 0, la + 0.02, ls, la + 0.02); }
        if (!side.hi) { under(Fj, 0, lb, run, lb, baseB(run) - y, low); under(Fj, run, lb, ls, lb, low, low); block(Fj, 0, lb - 0.02, ls, lb - 0.02); }
        if (!side.far) { under(Fj, ls, la, ls, lb, low, low); block(Fj, ls - 0.02, la, ls - 0.02, lb); }
        under(Fj, 0, -WELL, 0, lb, CEIL, CEIL); // beside the way up: a wall to the floor above
        block(Fj, 0, WELL, 0, lb - 0.02);
      }
    }

    // ---- the open stairs in the atria
    for (const fl of flights) {
      const { half, run, r1 } = fl;
      const y = F[fl.j].y, g = FLIGHT.going, rise = H / 2 / FLIGHT.steps, r2 = r1 + FLIGHT.land;
      const A = fl.at;
      const slab = (s0, s1, y0, y1, hex, opts) => { const a = A(s0, 0), b = A(s1, 0); plain.bar(a[0], a[2], b[0], b[2], half * 2, y0, y1, hex, opts); };
      for (let i = 0; i < FLIGHT.steps; i++) {
        const ya = y + (i + 1) * rise, yb = ya + H / 2;
        slab(i * g, (i + 1) * g, ya - rise - 0.14, ya, STAIR.steel, { topHex: STAIR.tread, bottom: true });
        slab(r2 + i * g, r2 + (i + 1) * g, yb - rise - 0.14, yb, STAIR.steel, { topHex: STAIR.tread, bottom: true });
      }
      slab(r1, r2, y + H / 2 - 0.16, y + H / 2, STAIR.steel, { topHex: STAIR.tread, bottom: true });
      slab(run - 0.02, run + 0.3, y + H - 0.02, y + H + 0.012, STAIR.steel); // the threshold onto the gallery
      const K = [[0, 0], [r1, H / 2], [r2, H / 2], [run, H]]; // the line of the nosings
      // one smooth underside from string to string
      for (let k = 0; k < K.length - 1; k++) {
        const [s0, h0] = K[k], [s1, h1] = K[k + 1];
        const b0 = y + Math.max(0, h0 - 0.335), b1 = y + Math.max(0, h1 - 0.335);
        plain.quad(A(s0, -half, b0), A(s1, -half, b1), A(s1, half, b1), A(s0, half, b0), STAIR.soffit);
      }
      for (const c of [-half - 0.03, half + 0.03]) {
        for (let k = 0; k < K.length - 1; k++) {
          const [s0, h0] = K[k], [s1, h1] = K[k + 1];
          // the stringer, and the wall that closes the low space under it
          plain.quad(A(s0, c, y + h0 - 0.34), A(s1, c, y + h1 - 0.34), A(s1, c, y + h1 + 0.07), A(s0, c, y + h0 + 0.07), STAIR.steel);
          const sb = Math.min(s1, fl.under);
          if (sb > s0 + 0.01) {
            const hb = h0 + ((h1 - h0) * (sb - s0)) / (s1 - s0);
            plain.quad(A(s0, c, y), A(sb, c, y), A(sb, c, y + Math.max(0, hb - 0.34)), A(s0, c, y + Math.max(0, h0 - 0.34)), PAL.wall);
          }
          // slats and a timber handrail, as on the galleries
          const n = Math.max(1, Math.round((s1 - s0) / 0.13));
          for (let i = k ? 1 : 0; i <= n; i++) {
            const sm = s0 + ((s1 - s0) * i) / n, yy = y + h0 + ((h1 - h0) * i) / n;
            const w = i % 12 === 0 || i === n ? 0.03 : 0.014;
            plain.quad(A(sm - w, c, yy + 0.05), A(sm + w, c, yy + 0.05), A(sm + w, c, yy + 1.02), A(sm - w, c, yy + 1.02), STAIR.steel);
            plain.quad(A(sm, c - w, yy + 0.05), A(sm, c + w, yy + 0.05), A(sm, c + w, yy + 1.02), A(sm, c - w, yy + 1.02), STAIR.steel);
          }
          const a0 = y + h0 + 1.02, b0 = y + h1 + 1.02;
          plain.quad(A(s0, c - 0.035, a0 + 0.06), A(s1, c - 0.035, b0 + 0.06), A(s1, c + 0.035, b0 + 0.06), A(s0, c + 0.035, a0 + 0.06), STAIR.handrail);
          plain.quad(A(s0, c - 0.035, a0), A(s1, c - 0.035, b0), A(s1, c - 0.035, b0 + 0.06), A(s0, c - 0.035, a0 + 0.06), STAIR.handrail, { k: 0.9 });
          plain.quad(A(s0, c + 0.035, a0), A(s1, c + 0.035, b0), A(s1, c + 0.035, b0 + 0.06), A(s0, c + 0.035, a0 + 0.06), STAIR.handrail, { k: 0.9 });
        }
        const a = A(0, c), m = A(fl.under, c), b = A(run, c);
        solidSeg(F[fl.j], a[0], a[2], m[0], m[2], 0.05);
        solidSeg(F[fl.j + 1], a[0], a[2], b[0], b[2], 0.05);
      }
      // closed across where the headroom underneath begins
      const hu = fl.rise(fl.under) - 0.34;
      plain.quad(A(fl.under, -half, y), A(fl.under, half, y), A(fl.under, half, y + hu), A(fl.under, -half, y + hu), PAL.wall);
      const p = A(fl.under, -half), q = A(fl.under, half);
      solidSeg(F[fl.j], p[0], p[2], q[0], q[2], 0.05);
    }

    // ---- a doorway people walk through is never a squeeze: the walls give way a little either side of a narrow one
    for (const Fj of F) for (const d of Fj.doors) {
      if (!((d.a.walk && d.b.walk) || isExit(d)) || d.w >= 1.4) continue;
      const give = (1.4 - d.w) / 2;
      for (const seg of Fj.segs) for (const [px, pz] of [[d.x1, d.z1], [d.x2, d.z2]]) {
        for (const [e, o] of [['a', 'b'], ['b', 'a']]) {
          const x = seg[`${e}x`], z = seg[`${e}z`];
          if (Math.hypot(x - px, z - pz) > 0.2) continue;
          const len = Math.hypot(seg[`${o}x`] - x, seg[`${o}z`] - z);
          if (len < 0.06) continue;
          const k = Math.min(give, len - 0.03) / len;
          seg[`${e}x`] = x + (seg[`${o}x`] - x) * k;
          seg[`${e}z`] = z + (seg[`${o}z`] - z) * k;
        }
      }
    }

    // ---- number plates: one sheet for every door
    const sheet = texture(2048, 2048, (g, w, h) => {
      const cw = w / SIGN_COLS, ch = h / SIGN_ROWS;
      g.fillStyle = PAL.plate;
      g.fillRect(0, 0, w, h);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      signs.forEach((text, i) => {
        const x = (i % SIGN_COLS) * cw, yy = Math.floor(i / SIGN_COLS) * ch;
        g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        g.lineWidth = 3;
        g.strokeRect(x + 5.5, yy + 5.5, cw - 11, ch - 11);
        let size = 58;
        g.font = `700 ${size}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
        const fit = (cw - 34) / g.measureText(text).width;
        if (fit < 1) { size = Math.floor(size * fit); g.font = `700 ${size}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`; }
        g.fillStyle = '#ffffff';
        g.fillText(text, x + cw / 2, yy + ch / 2 + 2);
      });
    });
    sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;

    const basic = (opts) => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts });
    group = new THREE.Group();
    group.name = `inside-${building.id}`;
    extra?.dress?.({ ...env, keepLeft, group, H, CEIL, find, sideAt, walkable, tools: fittings.tools });
    group.add(
      floorM.mesh(basic({ map: floorTexture() }), 'floors'),
      ceilM.mesh(basic({ map: ceilingTexture() }), 'ceilings'),
      wallM.mesh(basic({ map: wallTexture(CEIL) }), 'walls'),
      ...(blockM.pos.length ? [blockM.mesh(basic({ map: blockTexture(CEIL) }), 'blockwork')] : []),
      plain.mesh(basic(), 'fittings'),
      signM.mesh(basic({ map: sheet }), 'plates'),
    );
    // drawn after the door portals on the outside, so the inside shows through an entrance before going in
    group.traverse((o) => { if (o.isMesh) o.renderOrder = 20; });
    const glass = glassM.mesh(basic({ transparent: true, opacity: 0.2, depthWrite: false }), 'glass');
    glass.renderOrder = 4;
    group.add(glass);
    if (swings.length || fronts.length) {
      const solid = basic(), clear = basic({ transparent: true, opacity: 0.2, depthWrite: false });
      const pair = (m, g, to) => { const a = m.mesh(solid, 'door-leaf'), b = g.mesh(clear, 'door-glass'); a.renderOrder = 20; b.renderOrder = 4; to.add(a, b); };
      for (const s of swings) { s.node = new THREE.Group(); s.node.position.set(s.x, s.y, s.z); s.node.rotation.y = s.shut; pair(s.m, s.g, s.node); group.add(s.node); }
      frontLeaves = new THREE.Group();
      for (const [m, g] of fronts) pair(m, g, frontLeaves);
      group.add(frontLeaves);
    }
    group.visible = false;
    scene.add(group);
    drawPlans();
  }

  // ------------------------------------------------------------------ walking
  const st = { active: false, x: 0, z: 0, y: 0, yaw: 0, pitch: 0, floor: 0, place: '', snap: false, glide: 0 };
  const keys = new Set(), held = new Set();
  let lastHop = 0;
  const jumper = createJump({ cap: 1.1 }); // Space: a hop, held for a second one, kept under the ceiling
  const on = (...names) => names.some((n) => keys.has(n) || held.has(n));
  const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  // extra height of the ground floor at a point: terraces and a banked track, or the steps of a raked theatre
  const relief = (x, z) => (trackHall ? trackHall.relief(x, z) : 0) + rake.at(x, z);
  const floorOf = (y) => Math.max(0, Math.min(top, Math.floor((y - baseY - floorY[0]) / H + 0.45)));

  /** Every height a walker could stand at over a point: the floors, and the stairs between them. */
  const heights = [];
  function surfaces(x, z) {
    heights.length = 0;
    for (const fl of flights) {
      const [s, c] = fl.sOf(x, z);
      if (s < 0 || s > fl.run || Math.abs(c) > fl.half) continue;
      const up = fl.rise(s);
      heights.push(F[fl.j].y + up);
      if (up >= FLIGHT.clear) heights.push(F[fl.j].y); // tall enough to walk underneath
      return heights;
    }
    let taken = 0; // floors with a stair, or the opening over one, at this point
    for (const core of cores) {
      const [s, c] = core.sOf(x, z);
      if (s < 0 || Math.abs(c) > core.half + 3) continue;
      let hit = false;
      for (const j of core.js) if (core.holds(j, x, z)) { taken |= 1 << j; hit = true; }
      if (!hit || s > core.end - (core.snug.far ? 0.25 : 0)) continue;
      for (const j of core.js) {
        if (!storey(core, j) || c < core.lane[j].lo || c > core.lane[j].hi) continue;
        const y = F[j].y;
        if (s >= core.run) heights.push(y + H / 2);
        else if (c < 0) heights.push(y + ((s / core.run) * H) / 2);
        else heights.push(y + H - ((s / core.run) * H) / 2);
      }
    }
    for (let j = 0; j <= top; j++) if (!((taken >> j) & 1) && walkAt(j, x, z)) heights.push(F[j].y + (j === 0 ? relief(x, z) : 0));
    return heights;
  }
  function standAt(x, z, y) {
    let best = null;
    for (const h of surfaces(x, z)) {
      if (h - y > STEP_UP || y - h > STEP_DOWN) continue;
      if (best == null || Math.abs(h - y) < Math.abs(best - y)) best = h;
    }
    return best;
  }
  const out = [0, 0];
  function collide(x, z, j) {
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      for (const s of F[j].segs) {
        const reach = R + s.h;
        const dx = s.bx - s.ax, dz = s.bz - s.az;
        const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1)));
        let ex = x - s.ax - dx * t, ez = z - s.az - dz * t;
        const d = Math.hypot(ex, ez);
        if (d >= reach) continue;
        if (d < 1e-5) { const l = Math.hypot(dx, dz) || 1; ex = -dz / l; ez = dx / l; } else { ex /= d; ez /= d; }
        x += ex * (reach - d);
        z += ez * (reach - d);
        hit = true;
      }
      if (!hit) break;
    }
    out[0] = x; out[1] = z;
    return out;
  }
  function tryStep(dx, dz) {
    const [x, z] = collide(st.x + dx, st.z + dz, floorOf(st.y));
    const h = standAt(x, z, st.y);
    if (h == null) return false;
    st.x = x; st.z = z; st.y = h;
    return true;
  }
  function move(dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12));
    for (let i = 0; i < n; i++) {
      const sx = dx / n, sz = dz / n;
      if (tryStep(sx, sz)) continue;
      // slide along the building's own two directions
      const du = sx * unx + sz * unz, dv = sx * vnx + sz * vnz;
      if (Math.abs(du) > 1e-5 && tryStep(unx * du, unz * du)) continue;
      if (Math.abs(dv) > 1e-5 && tryStep(vnx * dv, vnz * dv)) continue;
      break;
    }
  }

  function placeName() {
    const j = floorOf(st.y);
    for (const core of cores) if (core.holds(j, st.x, st.z) && (storey(core, j) || storey(core, j - 1))) return 'Stairs';
    for (const fl of flights) {
      const [s, c] = fl.sOf(st.x, st.z), up = st.y - F[fl.j].y;
      if (s > 0 && s < fl.run && Math.abs(c) < fl.half && up > 0.05 && up < H - 0.02) return 'Stairs';
    }
    const sp = find(F[j].solid, st.x, st.z);
    if (!sp) return '';
    if (sp.role === 'stairs') return 'Stairs';
    const [u, v] = toUV(st.x, st.z);
    const zone = cfg.zones?.find(({ j: f, uv: [u0, u1, v0, v1] }) => f === j && u > u0 && u < u1 && v > v0 && v < v1);
    if (zone) return zone.n;
    if (sp.label) return sp.label;
    if (sp.n) return cfg.names?.[sp.n] || sp.n;
    // in a corridor: the nearest numbered door
    let best = null, bd = 4.5;
    for (const d of F[j].doors) {
      const room = d.a.walk && !d.b.walk ? d.b.sp : d.b.walk && !d.a.walk ? d.a.sp : null;
      if (!room || !room.n) continue;
      const dist = Math.hypot(d.mx - st.x, d.mz - st.z);
      if (dist < bd) { bd = dist; best = room.n; }
    }
    return best ? `By ${best}` : '';
  }
  function notify(force) {
    const floor = floorOf(st.y), place = placeName();
    if (force || floor !== st.floor || place !== st.place) { st.floor = floor; st.place = place; onChange?.(); }
  }

  /** Draw the inside only where the outside doors (portals marked in the stencil) let it be seen, or everywhere. */
  function throughDoors(on) {
    group.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      m.stencilWrite = on;
      m.stencilRef = 1;
      m.stencilFunc = THREE.EqualStencilFunc;
      m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;
    });
  }
  /** Show the inside from the outside (through the doors) while the walker comes up to the building. */
  function preview(on) {
    if (on && !group) build();
    if (!group || st.active) return;
    throughDoors(on);
    if (frontLeaves) frontLeaves.visible = false;
    group.visible = on;
  }
  function enter({ floor, x, z, yaw, door = 0, glide = false } = {}) {
    if (!group) build();
    throughDoors(false);
    if (frontLeaves) frontLeaves.visible = true;
    group.visible = true;
    st.active = true;
    lastHop = 0; jumper.reset();
    st.pitch = 0;
    // (a raked floor or a terrace may be more than a step away from the floor itself)
    const at = x != null && z != null && floor != null ? standAt(x, z, F[floor].y) ?? (floor === 0 ? standAt(x, z, F[0].y + relief(x, z)) : null) : null;
    if (at != null) {
      st.x = x; st.z = z; st.y = at; st.yaw = yaw ?? 0;
    } else if (floor != null && floor !== exitDoor?.j && liftSpot(floor, exitDoor.mx, exitDoor.mz)) {
      const spot = liftSpot(floor, exitDoor.mx, exitDoor.mz);
      Object.assign(st, { x: spot.x, z: spot.z, y: F[floor].y, yaw: spot.yaw });
    } else {
      // just inside the doors, facing in
      const e = exits[door] || exitDoor;
      // (closer to the door where a stair starts right behind it)
      const step = [e.d.w > 2 ? 2.2 : 1.2, 0.9, 0.7].find((q) => standAt(e.mx + e.nx * q, e.mz + e.nz * q, F[e.j].y) != null) ?? 0.7;
      st.x = e.mx + e.nx * step;
      st.z = e.mz + e.nz * step;
      st.y = F[e.j].y;
      st.yaw = Math.atan2(-e.nx, -e.nz);
    }
    // walking in from outside: glide through the doorway rather than cut to the inside
    st.snap = !glide;
    st.glide = glide ? 0.7 : 0;
    notify(true);
  }
  /** Stop walking inside. With `keep` it stays drawn, until preview() hides it or shows it through the doors. */
  function exit({ keep = false } = {}) {
    st.active = false;
    lastHop = 0; jumper.reset();
    keys.clear();
    held.clear();
    if (group) group.visible = keep;
    notify(true);
  }
  /** The lift: stand in front of its doors on another floor. */
  function goFloor(j) {
    const spot = liftSpot(j, st.x, st.z, floorOf(st.y));
    if (!spot || !st.active) return;
    st.x = spot.x; st.z = spot.z; st.y = F[j].y; st.yaw = spot.yaw; st.pitch = 0;
    st.snap = true;
    onCut?.();
    notify(true);
  }

  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const want = new THREE.Quaternion();
  const goal = new THREE.Vector3();
  function update(dt) {
    if (!st.active) return;
    dt = Math.min(dt, 0.1);
    jumper.held = keys.has('Space');
    const hop = jumper.update(dt);
    const fast = on('ShiftLeft', 'ShiftRight') ? 2 : 1;
    const fwd = (on('ArrowUp', 'KeyW', 'fwd') ? 1 : 0) - (on('ArrowDown', 'KeyS', 'back') ? 1 : 0);
    const strafe = (on('KeyD') ? 1 : 0) - (on('KeyA') ? 1 : 0);
    const turn = (on('ArrowLeft', 'left') ? 1 : 0) - (on('ArrowRight', 'right') ? 1 : 0);
    st.yaw = wrap(st.yaw + turn * TURN * dt);
    if (fwd || strafe) {
      const k = (SPEED * fast * dt) / Math.hypot(fwd, strafe);
      move((-Math.sin(st.yaw) * fwd + Math.cos(st.yaw) * strafe) * k, (-Math.cos(st.yaw) * fwd - Math.sin(st.yaw) * strafe) * k);
      if (!drag) st.pitch *= Math.exp(-dt * 0.6);
    }
    const k = st.snap ? 1 : 1 - Math.exp(-dt * (st.glide > 0 ? 5 : 14));
    st.snap = false;
    st.glide -= dt;
    goal.set(st.x, st.y + EYE, st.z);
    camera.position.y -= lastHop; // the hop goes on after the easing, so the jump is exactly its height
    camera.position.lerp(goal, k);
    camera.position.y += hop; lastHop = hop;
    euler.set(st.pitch, st.yaw, 0);
    want.setFromEuler(euler);
    camera.quaternion.slerp(want, k);
    for (const s of swings) {
      const d = Math.hypot(st.x - s.mx, st.z - s.mz), to = s.j === floorOf(st.y) && d < (s.open > 0.5 ? 2.6 : 2.1) ? 1 : 0;
      if (s.open === to) continue;
      s.open = to > s.open ? Math.min(1, s.open + dt / 0.45) : Math.max(0, s.open - dt / 0.9);
      s.node.rotation.y = s.shut + s.turn * s.open * s.open * (3 - 2 * s.open);
    }
    notify(false);
    drawMap();
    // walking out through an open outside door leaves the building
    for (let i = 0; i < exits.length; i++) {
      const e = exits[i];
      if (floorOf(st.y) === e.j && distToSeg(st.x, st.z, e.ax, e.az, e.bx, e.bz) < R + 0.25) { onExit?.(i); break; }
    }
  }

  // ---- a small plan of the floor, with the walker on it
  const map = document.createElement('canvas');
  map.className = 'inside-map';
  const [bx0, bz0, bx1, bz1] = building.bounds;
  const PX = 4; // canvas pixels a metre
  const PAD = 3;
  const planW = Math.round((bx1 - bx0 + PAD * 2) * PX), planH = Math.round((bz1 - bz0 + PAD * 2) * PX);
  // a big building shows only the part of the plan round the walker
  const WINDOW = 76 * PX;
  const windowed = planW > WINDOW * 1.5 || planH > WINDOW * 1.9;
  map.width = windowed ? WINDOW : planW;
  map.height = windowed ? WINDOW : planH;
  map.style.aspectRatio = `${map.width} / ${map.height}`;
  const mx = (x) => (x - bx0 + PAD) * PX, mz = (z) => (z - bz0 + PAD) * PX;
  const plans = [];
  function drawPlans() {
    for (const Fj of F) {
      const c = document.createElement('canvas');
      c.width = planW; c.height = planH;
      const g = c.getContext('2d');
      const trace = (rings) => {
        g.beginPath();
        for (const ring of rings) { ring.forEach(([x, z], i) => (i ? g.lineTo(mx(x), mz(z)) : g.moveTo(mx(x), mz(z)))); g.closePath(); }
      };
      for (const sp of Fj.solid) {
        trace(sp.rings);
        g.fillStyle = sp.role === 'stairs' || sp.role === 'lift' ? '#9dbcf0' : walkable(sp) ? '#ffffff' : '#cfdcee';
        g.fill('evenodd');
      }
      for (const fl of flights) {
        if (fl.j !== Fj.j && fl.j + 1 !== Fj.j) continue;
        g.beginPath();
        [[0, -fl.half], [fl.run, -fl.half], [fl.run, fl.half], [0, fl.half]].forEach(([s, c], i) => { const [x, , z] = fl.at(s, c); if (i) g.lineTo(mx(x), mz(z)); else g.moveTo(mx(x), mz(z)); });
        g.closePath();
        g.fillStyle = '#9dbcf0';
        g.fill();
      }
      for (const core of cores) {
        const side = core.side[Fj.j];
        if (!side || !(storey(core, Fj.j) || storey(core, Fj.j - 1))) continue;
        g.beginPath();
        [[0, side.c0], [side.s1, side.c0], [side.s1, side.c1], [0, side.c1]].forEach(([q, c], i) => { const [x, , z] = core.at(q, c); if (i) g.lineTo(mx(x), mz(z)); else g.moveTo(mx(x), mz(z)); });
        g.closePath();
        g.fillStyle = '#9dbcf0';
        g.fill();
      }
      g.strokeStyle = '#7f93ad';
      g.lineWidth = 1.2;
      g.beginPath();
      for (const [, x1, z1, x2, z2] of Fj.floor.walls) { g.moveTo(mx(x1), mz(z1)); g.lineTo(mx(x2), mz(z2)); }
      g.stroke();
      plans.push(c);
    }
  }
  let drawn = '';
  function drawMap() {
    const j = floorOf(st.y);
    const key = `${j}|${st.x.toFixed(1)}|${st.z.toFixed(1)}|${st.yaw.toFixed(2)}`;
    if (key === drawn || !plans.length) return;
    drawn = key;
    const g = map.getContext('2d');
    g.clearRect(0, 0, map.width, map.height);
    const ox = windowed ? Math.round(map.width / 2 - mx(st.x)) : 0, oy = windowed ? Math.round(map.height / 2 - mz(st.z)) : 0;
    g.drawImage(plans[j], ox, oy);
    g.save();
    g.translate(mx(st.x) + ox, mz(st.z) + oy);
    g.rotate(-st.yaw);
    g.fillStyle = '#1f6feb';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, -17); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }

  // ---- input
  const MOVE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'Space']);
  window.addEventListener('keydown', (e) => {
    if (!st.active || e.target.matches?.('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (MOVE.has(e.code)) { keys.add(e.code); e.preventDefault(); }
    if (e.code === 'Space' && !e.repeat) jumper.press();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); held.clear(); });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!st.active) return;
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!st.active || !drag) return;
    st.yaw = wrap(st.yaw + (e.clientX - drag.x) * 0.004);
    st.pitch = THREE.MathUtils.clamp(st.pitch + (e.clientY - drag.y) * 0.004, -1.25, 1.25);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const release = () => { drag = null; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  return {
    id: building.id,
    name: building.name,
    get active() { return st.active; },
    get floor() { return st.floor; },
    get place() { return st.place; },
    get floorName() { return building.floors[st.floor].name; },
    floors: building.floors.map((f) => ({ name: f.name, code: f.level === 0 ? 'G' : String(f.level) })),
    map,
    /** The main entrance: the middle of the doorway, its floor level, and the direction indoors. */
    /** Where the open atrium stairs stand: the middle of each, and the two floors it joins. */
    stairs: [
      ...flights.map((fl) => { const [x, , z] = fl.at(fl.run / 2, 0); return { x, z, floors: [fl.j, fl.j + 1] }; }),
      ...cores.map((core) => { const [x, , z] = core.at(core.end / 2, 0); return { x, z, floors: core.js.filter((j) => storey(core, j) || storey(core, j - 1)) }; }),
    ],
    entrance: exitDoor && { x: exitDoor.mx, z: exitDoor.mz, y: F[exitDoor.j].y, nx: exitDoor.nx, nz: exitDoor.nz, w: exitDoor.d.w },
    /** Every open outside door, the main entrance first. */
    entrances: exits.map((e, i) => ({ i, x: e.mx, z: e.mz, y: F[e.j].y, nx: e.nx, nz: e.nz, w: e.d.w, frame: cfg.doorFrame })),
    enter,
    exit,
    preview,
    update,
    goFloor,
    faceNorth() { st.yaw = 0; },
    hold(name, down) { if (down) held.add(name); else held.delete(name); },
    pose: () => ({ x: st.x, y: st.y + EYE, z: st.z, yaw: st.yaw, pitch: st.pitch, floor: floorOf(st.y) }),
    /** For checking: put the walker somewhere, or walk it a few metres. */
    debug: { st, move, standAt, surfaces, cores, flights, F, floorOf, plans, mapXY: (x, z) => [mx(x), mz(z)], axes: [cfg.un, cfg.vn], lifts: () => lifts.map((l) => ({ floors: l.spots.map((q, j) => (q ? j : -1)).filter((j) => j >= 0) })), get group() { return group; } },
  };
}
