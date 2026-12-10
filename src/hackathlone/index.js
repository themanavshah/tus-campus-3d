// The HackAthlone version of the campus: everything the event adds, kept in this
// folder. src/main.js makes it once and calls it in a few places.

import { loadArt } from './art.js';
import { insideOf } from './inside.js';
import { createNight } from './night.js';
import { createOutside } from './outside.js';
import { createPanel, paintPlan, roomName } from './panel.js';
import { setTime } from './people.js';
import { PLACES, TOUR } from './places.js';
import { ROOMS } from './rooms.js';

export async function createHackathlone(ctx) {
  await loadArt();
  // the search box knows the rooms by the names they have for the weekend
  for (const p of ctx.campus.places) p.n = roomName(p.b, p) || p.n;
  for (const [b, { zones = [] }] of Object.entries(ROOMS)) for (const z of zones) {
    const id = `hackathlone-${b}-${z.n}`;
    ctx.campus.buildings.find((q) => q.id === b).floors[z.j].pois.push({ id, n: z.n, at: z.at });
    ctx.campus.places.push({ n: z.n, s: id, b, f: z.j });
  }
  const outside = createOutside(ctx);
  const night = createNight({ ...ctx, outside });
  outside.onSign = () => { night.refresh(); ctx.sun.shadow.needsUpdate = true; };
  const params = new URLSearchParams(location.search);
  if (params.get('night') === '1') night.set(true, true);
  let clock = 0, panel = null;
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
      panel = createPanel(ctx, night, app);
      ctx.api.hackathlone = { go: panel.go, tour: panel.tour, night: panel.setNight, outside: outside.group };
    },
    /** A link straight to a place (?hack=registration) or to a stop of the tour (?tour=3). */
    open() {
      if (params.has('hack') && params.get('hack') in PLACES) panel.go(params.get('hack'), { now: true });
      else if (params.has('tour')) panel.tour(Math.max(0, Math.min(TOUR.length - 1, Number(params.get('tour')) - 1 || 0)), true);
    },
    update(dt) {
      clock += dt;
      setTime(clock);
      if (!ctx.api.inside?.active) outside.stroll(dt);
      night.update(dt);
      panel?.update();
    },
  };
}
