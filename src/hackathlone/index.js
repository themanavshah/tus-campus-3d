// The HackAthlone version of the campus: everything the event adds, kept in this
// folder. src/main.js makes it once and calls it in a few places.

import { loadArt } from './art.js';
import { insideOf } from './inside.js';
import { createNight } from './night.js';
import { createOutside } from './outside.js';
import { createPanel, paintPlan, roomName } from './panel.js';
import { setTime } from './people.js';
import { PLACES, TOURS } from './places.js';
import { CHANGING, ROOMS, roomsOf } from './rooms.js';
import { setYear, year, YEARS } from './year.js';

export async function createHackathlone(ctx) {
  await loadArt();
  const { api, campus, sun } = ctx;
  const params = new URLSearchParams(location.search);
  const linked = PLACES[params.get('hack')];
  if (linked?.year) setYear(linked.year);

  // ------------------------------------------------------------------ what the rooms are called
  // the search box and the plans know the rooms by the names they have for the event, and its places with no room of their own
  const places = campus.places.map((p) => [p, p.n]);
  const floors = campus.buildings.flatMap((b) => b.floors.map((f) => [f, f.pois]));
  function name() {
    for (const [p, n] of places) p.n = roomName(p.b, { n }) || n;
    for (const [f, pois] of floors) f.pois = [...pois];
    campus.places = places.map(([p]) => p);
    for (const id of Object.keys(ROOMS)) for (const z of roomsOf(id)?.zones || []) {
      const s = `hackathlone-${id}-${z.n}`;
      campus.buildings.find((b) => b.id === id).floors[z.j].pois.push({ id: s, n: z.n, at: z.at });
      campus.places.push({ n: z.n, s, b: id, f: z.j });
    }
  }
  name();

  const outside = createOutside(ctx);
  const night = createNight({ ...ctx, outside });
  outside.onSign = () => { night.refresh(); sun.shadow.needsUpdate = true; };
  if (params.get('night') === '1') night.set(true, true);
  let clock = 0, panel = null;

  // ------------------------------------------------------------------ from year to year
  const made = new Map(); // `${building} ${year}`: the walk through its inside, as it is that year
  function goYear(y, app) {
    if (y === year || !YEARS.includes(y)) return;
    setYear(y);
    name();
    outside.show(y);
    for (const id of CHANGING) {
      const key = `${id} ${y}`;
      if (!made.has(key)) made.set(key, app.makeInside(id));
      app.setInside(id, made.get(key));
      if (made.get(key).active) stepClear(made.get(key));
    }
    panel.showYear();
    app.refresh();
  }

  return {
    /** What to add inside a building. */
    inside: (building) => insideOf(building.id, building),
    /** A floor plan has been made: colour the rooms the event uses. */
    plan: paintPlan,
    /** What the panel, the room cards and the map labels add. */
    panel: () => panel?.nodes() || null,
    roomName,
    roomButton: (...args) => panel?.roomButton(...args) || null,
    pins: () => panel?.pins() || [],
    /** Once the interface is up. `app`: what src/main.js can do (see panel.js). */
    start(app) {
      for (const id of CHANGING) made.set(`${id} ${year}`, api.insides.get(id));
      const toYear = (y) => goYear(y, app);
      panel = createPanel(ctx, night, { ...app, toYear });
      api.hackathlone = { go: panel.go, tour: panel.tour, night: panel.setNight, year: toYear, outside: outside.group };
    },
    /** What the address of the page has to say about the event. */
    link: (query) => { if (year !== YEARS[0]) query.set('year', year); },
    /** A link straight to a place (?hack=registration) or to a stop of the tour (?tour=3). */
    open() {
      if (params.has('hack') && params.get('hack') in PLACES) panel.go(params.get('hack'), { now: true });
      else if (params.has('tour')) panel.tour(Math.max(0, Math.min(TOURS[year].length - 1, Number(params.get('tour')) - 1 || 0)), true);
    },
    update(dt) {
      clock += dt;
      setTime(clock);
      if (!api.inside?.active) outside.stroll(dt);
      night.update(dt);
      panel?.update();
    },
  };
}

/** Someone left standing where a table now is steps clear of it, to the nearest spot with room to walk off from. */
function stepClear({ debug: { st, move, standAt } }) {
  const { x, y, z } = st, ways = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((t) => [Math.sin(t), Math.cos(t)]);
  for (const r of [0, 1, 2, 3, 4.5, 6]) for (const [dx, dz] of r ? ways : [[0, 0]]) {
    const spot = { x: x + dx * r, z: z + dz * r, y: standAt(x + dx * r, z + dz * r, y) };
    if (spot.y == null) continue;
    for (const [wx, wz] of ways) {
      Object.assign(st, spot);
      move(wx * 4, wz * 4);
      if (Math.hypot(st.x - spot.x, st.z - spot.z) < 3) continue;
      Object.assign(st, spot);
      return;
    }
  }
  Object.assign(st, { x, y, z });
}
