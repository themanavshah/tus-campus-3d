// TUS Athlone campus in 3D: boot, scene, camera, state and picking.

import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as kit from './kit.js';
import { buildGround } from './ground.js';
import { buildFloor, buildHighlight, WALL_HEIGHT } from './interiors.js';
import { modelFor } from './buildings/index.js';
import { decorFor } from './decor.js';
import { Labels } from './labels.js';
import { createUI } from './ui.js';
import { createWalk } from './walk.js';
import { createInside, hasInside } from './inside.js';
import { loadTerrain } from './terrain.js';
import { createOverlay } from './overlay.js';
import { trackFrame, TRACK } from './decor.js';
import './styles.css';
import { createLife } from './life/index.js';

const params = new URLSearchParams(location.search);
// embed=1: the map sits inside another page, which has its own list of places, so the search and the building list go
const EMBED = params.get('embed') === '1';
if (EMBED) document.body.classList.add('is-embed');
const num = (key, fallback) => (params.has(key) && !Number.isNaN(Number(params.get(key))) ? Number(params.get(key)) : fallback);

const canvas = document.getElementById('scene');
const labelLayer = document.getElementById('labels');
const uiRoot = document.getElementById('ui');

const api = (window.__campus = { ready: false });

// ------------------------------------------------------------------ renderer
// stencil: the outside doors are portals that show the inside of the building through them
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', logarithmicDepthBuffer: true, stencil: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, EMBED ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
kit.setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

const SKY = '#e4eef6';
const scene = new THREE.Scene();
{
  // soft sky: deeper blue overhead, pale at the horizon where the fog takes over
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#a9cdea');
  grad.addColorStop(0.55, SKY);
  grad.addColorStop(1, SKY);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 256);
  const sky = new THREE.CanvasTexture(c);
  sky.colorSpace = THREE.SRGBColorSpace;
  scene.background = sky;
}
scene.fog = new THREE.Fog(SKY, 900, 2600);

const camera = new THREE.PerspectiveCamera(38, 1, 2, 6000);
const controls = new MapControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.zoomToCursor = true;
controls.minDistance = 18;
controls.maxDistance = 1500;
controls.maxPolarAngle = THREE.MathUtils.degToRad(84);
controls.screenSpacePanning = false;

// light: a soft sky plus a low south-west sun for readable shadows
scene.add(new THREE.HemisphereLight('#f4f8ff', '#d9d8d2', 1.75));
const sun = new THREE.DirectionalLight('#fffaf2', 1.9);
const SUN_DIR = new THREE.Vector3(-0.45, 0.78, 0.5).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.25;
sun.shadow.autoUpdate = false;
scene.add(sun, sun.target);

const sunCentre = new THREE.Vector3();
function updateSun() {
  const walking = walk?.active;
  const dist = camera.position.distanceTo(controls.target);
  const size = walking ? 240 : THREE.MathUtils.clamp(dist * 0.75, 90, 520);
  sunCentre.copy(walking ? camera.position : controls.target).setY(0);
  const cam = sun.shadow.camera;
  if (Math.abs(cam.right - size) > size * 0.08 || sun.target.position.distanceTo(sunCentre) > size * 0.25) {
    sun.target.position.copy(sunCentre);
    sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 900);
    cam.left = -size; cam.right = size; cam.top = size; cam.bottom = -size;
    cam.near = 100; cam.far = 1800;
    cam.updateProjectionMatrix();
    sun.shadow.needsUpdate = true;
  }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // keep the scene centred in the space the panel leaves free
  const panel = params.get('ui') === '0' || EMBED || walk?.active || walkingInside() ? null : uiRoot.querySelector('.panel')?.getBoundingClientRect();
  let ox = 0, oy = 0;
  if (panel && w > 720) ox = -panel.right / 2;
  else if (panel && panel.top < h / 2) oy = -Math.min(panel.bottom, h * 0.5) / 2;
  else if (panel) oy = Math.min(h - panel.top, h * 0.5) / 2;
  if (ox || oy) camera.setViewOffset(w, h, ox, oy, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  labels.dirty = true;
}

// ------------------------------------------------------------------ camera moves
const view = { az: 0, el: 0, dist: 0 };
function readView() {
  const off = camera.position.clone().sub(controls.target);
  view.dist = off.length();
  view.el = Math.asin(THREE.MathUtils.clamp(off.y / view.dist, -1, 1));
  view.az = Math.atan2(off.x, off.z);
  return view;
}
function placeCamera(target, az, el, dist) {
  controls.target.copy(target);
  camera.position.set(
    target.x + dist * Math.cos(el) * Math.sin(az),
    target.y + dist * Math.sin(el),
    target.z + dist * Math.cos(el) * Math.cos(az),
  );
  camera.lookAt(target);
}
let flight = null;
function flyTo({ target = controls.target.clone(), az, el, dist, ms = 900 }) {
  const from = { ...readView(), target: controls.target.clone() };
  const to = { target: target.clone(), az: az ?? from.az, el: el ?? from.el, dist: dist ?? from.dist };
  let d = to.az - from.az;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  to.az = from.az + d;
  if (ms <= 0) { placeCamera(to.target, to.az, to.el, to.dist); controls.update(); return; }
  flight = { from, to, start: performance.now(), ms };
}
function stepFlight(now) {
  if (!flight) return;
  let t = Math.min(1, (now - flight.start) / flight.ms);
  t = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const { from, to } = flight;
  placeCamera(
    from.target.clone().lerp(to.target, t),
    from.az + (to.az - from.az) * t,
    from.el + (to.el - from.el) * t,
    from.dist + (to.dist - from.dist) * t,
  );
  if (t >= 1) flight = null;
}
canvas.addEventListener('pointerdown', () => { flight = null; });
canvas.addEventListener('wheel', () => { flight = null; }, { passive: true });

// ------------------------------------------------------------------ state
const state = { building: null, floor: null, explode: false, room: null };
const EXPLODE_GAP = 13;
let campus, ui, terrain;
const labels = new Labels(labelLayer, camera);
let walk = null;
let life = null; // the campus as it is used: people, rooms in use, night, places and the tour (src/life)
const insides = new Map(); // building id -> the walk through its inside
let insideNow = null; // the one being walked, or walked last
let leaving = null; // { it, door } while gliding out through a doorway: its inside stays drawn until the camera is through
const FOV_MAP = 38, FOV_WALK = 64, FOV_INSIDE = 72;
// buildings drawn in 3D: the three venues always, the others when switched on in the settings
const STORE = 'campus3d.buildings';
const shown = new Set();
const flats = new Map(); // building id -> its flat footprint, drawn while the building is switched off
const shells = new Map(); // building id -> { group, model, building }
const plans = new Map(); // building id -> [{ group, spacesMesh, spaceAt, labels, floor, y }]
// Floors lie above every layer of the ground (Y in ground.js, up to 0.17), some of which run in under the walls.
const FLOOR_LIFT = 0.18;
let highlight = null, hoverMark = null, hoverSpace = null;
// pins, tags, furniture and figures handed over by a page that embeds the map
const overlay = createOverlay({ plans, changed: () => { sun.shadow.needsUpdate = true; if (ui) setLabels(); } });

function plansFor(id) {
  if (!plans.has(id)) {
    const { building, model } = shells.get(id);
    const list = building.floors.map((_, i) => {
      const plan = buildFloor(building, i);
      plan.baseY = terrain.level(id) + (model.floorY?.[i] ?? i * (model.floorH || 4)) + FLOOR_LIFT;
      plan.group.position.y = plan.baseY;
      plan.group.visible = false;
      const decor = decorFor(building, i);
      if (decor) plan.group.add(decor);
      life?.plan(building, plan);
      scene.add(plan.group);
      return plan;
    });
    plans.set(id, list);
    overlay.attach(id, list);
  }
  return plans.get(id);
}

function floorY(plan, index) {
  return plan.baseY + (state.explode ? index * EXPLODE_GAP : 0);
}

function clearMark(mark) {
  if (!mark) return null;
  mark.parent?.remove(mark);
  mark.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return null;
}

function apply({ fly = true } = {}) {
  const inside = state.building && (state.floor != null || state.explode);
  // a pin is let go of once its floor is no longer the one shown
  const pinned = overlay.active == null ? null : overlay.pin(overlay.active);
  if (pinned && (state.building !== pinned.building || state.floor !== pinned.floor || state.explode)) { overlay.active = null; overlay.onSelect?.(null); }
  for (const [id, shell] of shells) {
    const on = shown.has(id);
    shell.group.visible = on && !(inside && id === state.building) && !(walkingInside() && id === insideNow.id) && id !== leaving?.it.id;
    if (shell.site) shell.site.visible = on;
    if (flats.has(id)) flats.get(id).visible = !on;
    shell.solid.off = !on;
  }
  for (const [id, list] of plans) {
    list.forEach((plan, i) => {
      const on = id === state.building && inside && (state.explode || i <= state.floor);
      plan.group.visible = on;
      plan.targetY = floorY(plan, i);
      if (!on) plan.group.position.y = plan.targetY;
    });
  }
  if (inside) {
    plansFor(state.building).forEach((plan, i) => {
      const on = state.explode || i <= state.floor;
      plan.group.visible = on;
      plan.targetY = floorY(plan, i);
    });
  }

  // highlight
  highlight = clearMark(highlight);
  hoverMark = clearMark(hoverMark);
  hoverSpace = null;
  if (inside && state.room && !state.explode) {
    highlight = buildHighlight(state.room);
    plansFor(state.building)[state.floor].group.add(highlight);
  }

  setLabels();
  ui.render(state);
  resize();
  sun.shadow.needsUpdate = true;
  writeUrl();
  if (fly) frame();
}

function setLabels() {
  const items = [];
  if (params.get('labels') === '0') { labels.set([]); return; }
  // the way into (and out of) each building that can be walked through
  const key = (verb) => (COARSE ? `Tap to ${verb}` : `Press <kbd>E</kbd> to ${verb}`);
  if (walkingInside()) {
    labels.set(insideNow.entrances.map((door) => ({ kind: 'enter', html: key('leave the building'), text: 'Leave the building', x: door.x, y: door.y + 2.5, z: door.z, weight: 1e9, test: () => nearDoor(LEAVE_REACH) === door, keep: () => clearOfUi(true), onClick: () => stopInside({ door }) })));
    return;
  }
  // On the walk the prompt shows near a building, at the nearest open door, and waits at the edge of the screen when
  // that door is out of view. On the map each main entrance has one; the E key goes to one building at a time.
  for (const it of insides.values()) {
    if (!shown.has(it.id)) continue;
    if (EMBED && !walk?.active) continue; // inside another page the map is small, and the open building's card has a Walk inside button
    for (const door of it.entrances) {
      if (!walk?.active && door.i > 0) continue;
      const at = { x: door.x - door.nx * 1.5, y: door.y + (walk?.active ? 2.9 : 6), z: door.z - door.nz * 1.5, weight: 1e9, keep: () => clearOfUi(!!walk?.active), onClick: () => startInside(undefined, it.id, door.i) };
      items.push({ ...at, kind: 'enter', html: key('enter the building'), text: 'Enter the building', test: () => enterTarget()?.door === door });
      if (!walk?.active) items.push({ ...at, kind: 'enter', html: 'Enter the building', text: 'Enter the building', test: () => enterTarget()?.door !== door });
    }
  }
  const inside = state.building && (state.floor != null || state.explode);
  for (const { building, model, top } of shells.values()) {
    if (inside && building.id === state.building) continue;
    if (!shown.has(building.id)) continue;
    const [x0, z0, x1, z1] = building.bounds;
    items.push({
      kind: building.featured ? 'building' : 'building-minor',
      text: building.name,
      x: model.labelAt?.[0] ?? (x0 + x1) / 2,
      z: model.labelAt?.[1] ?? (z0 + z1) / 2,
      y: top + 4,
      lift: EMBED ? 120 : 48, // up clear of any pins standing over the roof, and of the way in
      weight: building.featured ? 1e7 : 1e6,
      maxDist: walk?.active ? 200 : undefined, // on foot, name only the buildings nearby
      onClick: () => selectBuilding(building.id),
    });
  }
  if (!walk?.active && !inside && life) items.push(...life.pins());
  if (!walk?.active) for (const poi of campus.outdoor.pois) items.push({ kind: 'poi', text: poi.n, x: poi.at[0], y: terrain.heightAt(poi.at[0], poi.at[1]) + 1, z: poi.at[1], weight: 5e5, maxDist: 900 });
  if (inside) {
    const list = plansFor(state.building);
    if (state.explode) {
      list.forEach((plan, i) => {
        const b = shells.get(state.building).building.bounds;
        items.push({ kind: 'floor-tag', text: plan.floor.name, x: b[0], z: b[3], y: floorY(plan, i) + 1, weight: 2e7, onClick: () => setFloor(i) });
      });
    } else {
      const plan = list[state.floor];
      for (const l of plan.labels) {
        items.push({ ...l, y: plan.baseY + l.y + 0.3, size: l.space ? Math.sqrt(l.space.a) : 0, weight: l.kind === 'icon' ? 300 : l.weight + 1000, onClick: l.space ? () => selectRoom(l.space) : undefined });
      }
    }
  }
  if (!walk?.active) {
    for (const pin of overlay.pins()) {
      if (!shown.has(pin.building) || !shells.has(pin.building)) continue;
      const open = inside && pin.building === state.building;
      if (open && !state.explode && pin.floor !== state.floor) continue;
      const y = open ? floorY(plansFor(pin.building)[pin.floor], pin.floor) + 3.4 : shells.get(pin.building).top + 1.5;
      const [x, z] = open ? [pin.x, pin.z] : overlay.roof(pin);
      items.push({ kind: 'pin', text: pin.text, x, y, z, weight: 3e7, free: true, pin, onClick: () => selectPin(pin.id) });
    }
    if (inside && !state.explode) {
      for (const tag of overlay.tags()) {
        if (tag.building !== state.building || tag.floor !== state.floor) continue;
        items.push({ kind: 'tag', text: tag.text, x: tag.x, y: plansFor(tag.building)[tag.floor].baseY + (tag.h ?? 3), z: tag.z, weight: 2e7, maxDist: 320 });
      }
    }
  }
  labels.set(items);
  labels.setActive((it) => (!!state.room && it.space?.id === state.room.id) || (overlay.active != null && it.pin?.id === overlay.active));
}

function frame() {
  if (!state.building) {
    // inside another page the map may be tall and narrow: stand further back, so the three venues still fit across it
    flyTo({ target: new THREE.Vector3(HOME.tx, HOME.ty, HOME.tz), az: HOME.az, el: HOME.el, dist: HOME.dist * (EMBED ? Math.max(1, 1.5 / camera.aspect) : 1) });
    return;
  }
  const { building, top, base } = shells.get(state.building);
  const [x0, z0, x1, z1] = building.bounds;
  const span = Math.max(x1 - x0, z1 - z0);
  const inside = state.floor != null || state.explode;
  if (state.room && inside) {
    const plan = plansFor(state.building)[state.floor];
    const size = Math.sqrt(state.room.a);
    flyTo({ target: new THREE.Vector3(state.room.c[0], plan.baseY, state.room.c[1]), dist: THREE.MathUtils.clamp(size * 5 + 45, 55, 160), el: Math.max(readView().el, THREE.MathUtils.degToRad(48)) });
    return;
  }
  const levels = building.floors.length;
  const y = state.explode ? base + ((levels - 1) * EXPLODE_GAP) / 2 + 4 : inside ? plansFor(state.building)[state.floor].baseY : base + (top - base) * 0.4;
  const narrow = Math.max(1, 1 / camera.aspect) ** 0.8;
  flyTo({
    target: new THREE.Vector3((x0 + x1) / 2, y, (z0 + z1) / 2),
    dist: (span * (state.explode ? 1.9 : inside ? 1.45 : 1.75) + 40) * narrow,
    el: THREE.MathUtils.degToRad(state.explode ? 28 : inside ? 55 : 32),
  });
}

function selectBuilding(id) {
  if (id && !shown.has(id)) setShown(id, true, false);
  state.building = id;
  state.floor = null;
  state.explode = false;
  state.room = null;
  apply();
}
function setFloor(value) {
  state.floor = value;
  state.explode = false;
  state.room = null;
  apply();
}
function setExplode(on) {
  state.explode = on;
  state.room = null;
  if (!on && state.floor == null) state.floor = 0;
  apply();
}
function selectRoom(space) {
  state.room = space;
  apply({ fly: !!space });
}
function selectPlace(place) {
  if (!place.b) {
    const poi = campus.outdoor.pois.find((p) => p.id === place.s);
    state.building = null; state.floor = null; state.room = null; state.explode = false;
    apply({ fly: false });
    if (poi) flyTo({ target: new THREE.Vector3(poi.at[0], terrain.heightAt(poi.at[0], poi.at[1]), poi.at[1]), dist: 220 });
    return;
  }
  const building = campus.buildings.find((b) => b.id === place.b);
  if (!shown.has(building.id)) setShown(building.id, true, false);
  const floor = building.floors[place.f];
  const space = floor.spaces.find((s) => s.id === place.s) || null;
  state.building = place.b;
  state.floor = place.f;
  state.explode = false;
  state.room = space;
  apply({ fly: true });
  if (!space) {
    const poi = floor.pois.find((p) => p.id === place.s);
    if (poi) flyTo({ target: new THREE.Vector3(poi.at[0], plansFor(place.b)[place.f].baseY, poi.at[1]), dist: 90 });
  }
}

/** A pin of the embedding page: open its floor and fly to it. null lets go of the pin and leaves the view alone. */
function selectPin(id) {
  const pin = id == null ? null : overlay.pin(id);
  if (!pin || !shells.has(pin.building)) { overlay.active = null; setLabels(); overlay.onSelect?.(null); return; }
  offFoot();
  overlay.active = pin.id;
  state.building = pin.building;
  state.floor = pin.floor;
  state.explode = false;
  state.room = (pin.room && shells.get(pin.building).building.floors[pin.floor]?.spaces.find((sp) => sp.id === pin.room)) || null;
  apply({ fly: false });
  const narrow = Math.max(1, 1 / camera.aspect) ** 0.8;
  flyTo({
    target: new THREE.Vector3(pin.x, plansFor(pin.building)[pin.floor].baseY, pin.z),
    dist: THREE.MathUtils.clamp((pin.span || 20) * 2.2 + 45, 55, 320) * narrow,
    el: THREE.MathUtils.clamp(readView().el, THREE.MathUtils.degToRad(46), THREE.MathUtils.degToRad(62)),
  });
  overlay.onSelect?.(pin.id);
}
overlay.select = selectPin;
/** Back to the whole campus from anywhere: off the walk, out of a building, nothing chosen. */
function home() {
  offFoot();
  selectBuilding(null);
}
/** Leave the walk outside or inside without flying anywhere, and hand the camera back to the map. */
function offFoot() {
  if (!walkingInside() && !walk.active) return;
  if (walkingInside()) stopInside({ fly: false });
  if (walk.active) { walk.stop(); controls.enabled = true; camera.near = 2; }
  backTo = null;
  controls.target.copy(camera.position).addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 40);
}

function writeUrl() {
  if (params.get('ui') === '0' || EMBED || walkingInside()) return;
  const q = new URLSearchParams();
  if (state.building) q.set('b', state.building);
  if (state.explode) q.set('f', 'all');
  else if (state.floor != null) q.set('f', String(state.floor));
  if (state.room) q.set('room', state.room.id);
  life?.link(q);
  const s = q.toString();
  history.replaceState(null, '', s ? `?${s}` : location.pathname);
}

// ------------------------------------------------------------------ picking
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function cast(event, objects, recursive = true) {
  const rect = canvas.getBoundingClientRect();
  pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(objects, recursive)[0] || null;
}
function pick(event) {
  const inside = state.building && state.floor != null && !state.explode;
  if (inside) {
    const plan = plansFor(state.building)[state.floor];
    if (plan.spacesMesh) {
      const hit = cast(event, [plan.group], true);
      if (hit && hit.object === plan.spacesMesh) {
        const space = plan.spaceAt(hit.faceIndex);
        if (space) return { space };
      }
      if (hit) return { floor: true };
    }
  }
  if (state.explode) {
    const list = plansFor(state.building);
    const hit = cast(event, list.map((p) => p.group), true);
    if (hit) {
      const i = list.findIndex((p) => { let o = hit.object; while (o) { if (o === p.group) return true; o = o.parent; } return false; });
      if (i >= 0) return { floorIndex: i };
    }
  }
  const visible = [...shells.values()].filter((s) => s.group.visible).map((s) => s.group);
  const hit = cast(event, visible, true);
  if (hit) {
    let o = hit.object;
    while (o && !o.userData.buildingId) o = o.parent;
    if (o) return { building: o.userData.buildingId };
  }
  return null;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', (e) => {
  if (walk?.active || walkingInside()) { down = null; return; }
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 5) return;
  const hit = pick(e);
  if (!hit) { if (state.room) selectRoom(null); return; }
  if (hit.space) selectRoom(hit.space.k === 'hall' && !hit.space.n ? null : hit.space);
  else if (hit.floorIndex != null) setFloor(hit.floorIndex);
  else if (hit.building && hit.building !== state.building) selectBuilding(hit.building);
  else if (hit.building && state.floor == null && shells.get(hit.building).building.floors.length) setFloor(0);
});
let lastHover = 0;
canvas.addEventListener('pointermove', (e) => {
  if (down || e.pointerType === 'touch' || walk?.active || walkingInside()) return;
  const now = performance.now();
  if (now - lastHover < 40) return;
  lastHover = now;
  const hit = pick(e);
  const space = hit?.space && (hit.space.n || hit.space.k !== 'hall') ? hit.space : null;
  canvas.style.cursor = space || hit?.building || hit?.floorIndex != null ? 'pointer' : '';
  if (space !== hoverSpace) {
    hoverMark = clearMark(hoverMark);
    hoverSpace = space;
    if (space && space.id !== state.room?.id) {
      hoverMark = buildHighlight(space, 0.22);
      plansFor(state.building)[state.floor].group.add(hoverMark);
    }
  }
});
window.addEventListener('keydown', (e) => {
  if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (walkingInside()) {
    if (e.key === 'Escape') stopInside();
    else if (e.code === 'KeyE') { const door = nearDoor(LEAVE_REACH); if (door) stopInside({ door }); }
    else {
      // G or 0, then 1, 2: the lift
      const level = e.key.toLowerCase() === 'g' ? 0 : /^[0-9]$/.test(e.key) ? Number(e.key) : null;
      const index = level == null ? -1 : shells.get(insideNow.id).building.floors.findIndex((f) => f.level === level);
      if (index >= 0) insideNow.goFloor(index);
    }
    return;
  }
  if (walk.active) {
    if (e.key === 'Escape') stopWalk();
    else if (e.code === 'KeyE' && enterTarget()) startInside(); // elsewhere E rises in free mode
    else if (e.code === 'KeyF') walk.setFree(!walk.free);
    return;
  }
  if (e.code === 'KeyE' && enterTarget()) { startInside(); return; }
  if (e.key === 'Escape') {
    if (state.room) selectRoom(null);
    else if (state.building) selectBuilding(null);
  } else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') {
    // the arrows start the walk through
    e.preventDefault();
    startWalk();
  } else if (state.building) {
    // G or 0, then 1, 2, 3 pick a floor of the open building
    const floors = shells.get(state.building).building.floors;
    const level = e.key.toLowerCase() === 'g' ? 0 : /^[0-9]$/.test(e.key) ? Number(e.key) : null;
    const index = level == null ? -1 : floors.findIndex((f) => f.level === level);
    if (index >= 0) setFloor(index);
  }
});

// ------------------------------------------------------------------ walk through
function startWalk() {
  if (walk.active) return;
  if (walkingInside()) stopInside({ fly: false });
  const from = state.building ? shells.get(state.building).building.bounds : null;
  state.building = null; state.floor = null; state.explode = false; state.room = null;
  apply({ fly: false });
  flight = null;
  controls.enabled = false;
  walk.start(from ? [(from[0] + from[2]) / 2, (from[1] + from[3]) / 2] : null);
  camera.near = 0.3;
  setLabels();
  resize();
}
function stopWalk() {
  if (!walk.active) return;
  const pose = walk.pose();
  walk.stop();
  controls.enabled = true;
  camera.near = 2;
  setLabels();
  // hand the view back to the map: look at where the walker stood, from behind and above
  const ground = terrain.heightAt(pose.x, pose.z);
  const ahead = new THREE.Vector3(pose.x - Math.sin(pose.yaw) * 30, ground, pose.z - Math.cos(pose.yaw) * 30);
  controls.target.copy(ahead);
  resize();
  flyTo({ target: new THREE.Vector3(pose.x, ground, pose.z), az: pose.yaw, el: THREE.MathUtils.degToRad(38), dist: 230, ms: 1100 });
}

// ------------------------------------------------------------------ inside a building
const walkingInside = () => !!insideNow?.active;
/** The walk through the inside of a building, set up as the event has it now. */
function makeInside(id) {
  const { building, model, base } = shells.get(id);
  const it = createInside({
    scene,
    camera,
    canvas,
    building,
    floorY: model.floorY,
    baseY: base + FLOOR_LIFT,
    extra: life.inside(building),
    onChange: () => ui?.renderInside(it),
    onExit: (i) => stopInside({ door: it.entrances[i] }),
    onCut: () => { canvas.classList.remove('is-cut'); void canvas.offsetWidth; canvas.classList.add('is-cut'); },
  });
  return it;
}
/** Put one in the place of the one a building has: the same walls and doors, set up another way. Anyone in there stays. */
function setInside(id, it) {
  const old = insides.get(id);
  const here = old.active && old.pose();
  if (here) old.exit(); else old.preview(old.previewing = false);
  if (leaving?.it === old) leaving = null;
  it.entrances = old.entrances; // what the sliding doors go by
  insides.set(id, it);
  if (insideNow === old) insideNow = it;
  if (here) { it.enter(here); it.debug.st.pitch = here.pitch; }
  // its floor plans are drawn afresh
  for (const plan of plans.get(id) || []) { scene.remove(plan.group); plan.group.traverse((o) => o.geometry?.dispose()); }
  plans.delete(id);
}
const COARSE = window.matchMedia?.('(pointer: coarse)').matches; // a touch screen: no E key
const ENTER_REACH = 45, LEAVE_REACH = 16; // metres from the building (outside) or the door (inside) within which E works on foot
/** The door the E key goes in by: on the walk the nearest open door among the buildings close by, on the map the main entrance of the open building or of the one nearest the middle of the view. Gives { it, door }. */
function enterTarget() {
  if (walkingInside()) return null;
  const onFoot = !!walk?.active;
  if (!onFoot && state.building && insides.has(state.building)) return shown.has(state.building) ? { it: insides.get(state.building), door: insides.get(state.building).entrances[0] } : null;
  const from = onFoot ? camera.position : controls.target;
  let best = null, bd = Infinity;
  for (const it of insides.values()) {
    if (!shown.has(it.id) || !it.entrances.length) continue;
    if (onFoot) {
      const [x0, z0, x1, z1] = shells.get(it.id).building.bounds;
      if (Math.hypot(Math.max(x0 - from.x, 0, from.x - x1), Math.max(z0 - from.z, 0, from.z - z1)) >= ENTER_REACH) continue;
    }
    for (const door of onFoot ? it.entrances : [it.entrances[0]]) {
      const d = Math.hypot(door.x - from.x, door.z - from.z);
      if (d < bd) { bd = d; best = { it, door }; }
    }
  }
  return best;
}
/** The screen margins the enter and leave prompt keeps to, so the panel and the controls never cover it. */
function clearOfUi(always) {
  const w = window.innerWidth, h = window.innerHeight;
  const m = { left: 12, top: 76, right: 12, bottom: 28, always };
  if (params.get('ui') === '0') return m;
  const rect = (sel) => uiRoot.querySelector(sel)?.getBoundingClientRect();
  if (always) {
    const hud = rect('.walk-hud');
    if (hud && hud.height) m.bottom = Math.max(m.bottom, h - hud.top + 22);
    const card = rect('.life-card'); // the tour
    if (card && card.height && w > 720) m.left = card.right + 12;
    return m;
  }
  const panel = rect('.panel');
  if (panel && panel.width && w > 720) m.left = panel.right + 12;
  else if (panel && panel.height) { if (panel.top < h / 2) m.top = Math.max(m.top, panel.bottom + 12); else m.bottom = Math.max(m.bottom, h - panel.top + 22); }
  m.right = 76;
  return m;
}
/** Inside: the open outside door within `reach` metres, if any. */
const nearDoor = (reach) => {
  let best = null, bd = reach;
  for (const door of insideNow?.entrances || []) { const d = Math.hypot(camera.position.x - door.x, camera.position.z - door.z); if (d < bd && Math.abs(camera.position.y - door.y) < 3) { bd = d; best = door; } }
  return best;
};
let backTo = null; // how the building was entered from the walk through, to go back to it on leaving
/** Where the camera is from a door: metres out in front of it (indoors is negative), and metres to the side of its middle. */
const fromDoor = (door) => {
  const dx = camera.position.x - door.x, dz = camera.position.z - door.z;
  return { out: -(dx * door.nx + dz * door.nz), off: Math.abs(dx * door.nz - dz * door.nx) };
};
/** Whether the camera is at a door, a step or two from going through it. From there it is a glide in or out; from anywhere else, a cut. */
const atDoor = (door) => {
  const { out, off } = fromDoor(door);
  return Math.abs(out) < 3 && off < door.w / 2 + 0.6 && Math.abs(camera.position.y - door.y) < 4.5;
};
function startInside(spot, id, doorIndex) {
  const target = id ? { it: insides.get(id), door: insides.get(id)?.entrances[doorIndex || 0] } : enterTarget();
  const it = target?.it;
  if (!it || walkingInside()) return;
  backTo = walk.active ? { free: walk.free, stroll: walk.stroll } : null;
  if (walk.active) { walk.stop(); setLabels(); }
  insideNow = it;
  state.building = null; state.floor = null; state.explode = false; state.room = null;
  flight = null;
  controls.enabled = false;
  camera.near = 0.08;
  it.enter({ ...spot, door: target.door?.i || 0, glide: !!backTo && !!target.door && atDoor(target.door) });
  apply({ fly: false });
}
function stopInside({ fly = true, door = null } = {}) {
  if (!walkingInside()) return;
  door ||= nearDoor(Infinity) || insideNow.entrances[0];
  const glide = fly && !!backTo && !!door && atDoor(door);
  insideNow.exit({ keep: glide });
  leaving = glide ? { it: insideNow, door } : null;
  if (fly && backTo && door) {
    // back on the walk, just outside the doors
    const x = door.x - door.nx * 3.2, z = door.z - door.nz * 3.2;
    camera.near = 0.3;
    if (backTo.free) walk.startFree(x, terrain.heightAt(x, z) + 1.7, z, Math.atan2(door.nx, door.nz), backTo.stroll, glide);
    else walk.start([x, z], glide);
    walkedIn = false;
    apply({ fly: false });
    resize();
    return;
  }
  controls.enabled = true;
  camera.near = 2;
  if (fly) {
    // back to the map, looking at the building just left
    controls.target.set(camera.position.x, camera.position.y, camera.position.z - 20);
    selectBuilding(insideNow.id);
  } else apply({ fly: false });
}
/** The sliding doors on the outside of each walkable building, opened as the walker comes up to them. */
const slidingDoors = [];
const SLIDE_TIME = 0.5; // seconds for the doors to open fully
/** How far open the sliding doors of an entrance are, from 0 (shut) to 1 (open). */
const doorOpen = (door) => slidingDoors.find((d) => d.door === door)?.open ?? 1;
/** Open the doors for a walker in front of them, and shut them once the walker has gone. */
function slideDoors(dt) {
  for (const d of slidingDoors) {
    const { door } = d;
    let want = 0;
    if (walk?.active || (walkingInside() && insideNow.entrances.includes(door))) {
      const { out, off } = fromDoor(door);
      if (Math.abs(camera.position.y - door.y) < 4.5 && off < door.w / 2 + 1.5 && out > -6 && out < 6) want = 1;
    }
    if (d.open === want) continue;
    d.open = want > d.open ? Math.min(1, d.open + dt / SLIDE_TIME) : Math.max(0, d.open - dt / SLIDE_TIME);
    const k = d.open * d.open * (3 - 2 * d.open); // ease in and out
    for (const { leaf, s } of d.leaves) leaf.position.set(d.tx * s * d.travel * k, 0, d.tz * s * d.travel * k);
  }
}
/** On the walk, build and show the inside of a building once the walker is close in front of one of its doors. */
const PREVIEW_REACH = 28; // metres out from a door
function previewInsides() {
  if (leaving && !(walk.active && fromDoor(leaving.door).out < 0.2)) { // out through the doorway: back to the outside of the building
    const { it } = leaving;
    leaving = null;
    it.preview(it.previewing = false);
    apply({ fly: false });
  }
  for (const it of insides.values()) {
    if (it === leaving?.it) continue;
    let near = false;
    if (walk?.active && shown.has(it.id)) {
      for (const door of it.entrances) {
        const { out, off } = fromDoor(door);
        if (out > -0.5 && out < PREVIEW_REACH && off < PREVIEW_REACH && Math.abs(camera.position.y - door.y) < 8) { near = true; break; }
      }
    }
    if (near !== !!it.previewing) { it.previewing = near; it.preview(near); }
  }
}
/** A pair of glass sliding doors on the outside of a building. The opening is a portal: the inside shows through it once built. */
function openDoors(door, base) {
  const g = new THREE.Group();
  g.name = 'open-doors';
  const y = door.y - base, H = 2.4, half = door.w / 2 - 0.05;
  const tx = door.nz, tz = -door.nx; // along the wall
  const P = (t, o, h) => [door.x + tx * t - door.nx * o, y + h, door.z + tz * t - door.nz * o]; // o: metres out from the wall
  const quad = (a, b, c, d, material, to = g) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material);
    m.userData.noShadow = true;
    m.userData.keep = true;
    to.add(m);
  };
  // the hall beyond: a bright ceiling, pale walls, the floor running in
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const k = c.getContext('2d');
  const grad = k.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.16, '#fbf8ef');
  grad.addColorStop(0.62, '#efe9db');
  grad.addColorStop(0.64, '#cfc6b3');
  grad.addColorStop(1, '#e3dccb');
  k.fillStyle = grad;
  k.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // two passes over the opening: mark it in the stencil (where the wall is not in front of it), then clear the depth
  // there to the far plane, painting the lit hall, so the inside of the building draws through it afterwards
  const mask = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, colorWrite: false, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });
  const hall = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); gl_FragDepth = 1.0; }',
    side: THREE.DoubleSide, depthFunc: THREE.AlwaysDepth, depthWrite: true,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp,
  });
  hall.toneMapped = false;
  const frame = new THREE.MeshLambertMaterial({ color: door.frame || '#20262e', side: THREE.DoubleSide });
  const glass = new THREE.MeshLambertMaterial({ color: '#9cc3dd', transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  quad(P(-half, 0.12, 0.02), P(half, 0.12, 0.02), P(half, 0.12, H), P(-half, 0.12, H), mask);
  g.children.at(-1).renderOrder = 10;
  quad(P(-half, 0.12, 0.02), P(half, 0.12, 0.02), P(half, 0.12, H), P(-half, 0.12, H), hall);
  g.children.at(-1).renderOrder = 11;
  // the frame round the opening
  quad(P(-half - 0.09, 0.13, 0), P(-half, 0.13, 0), P(-half, 0.13, H + 0.09), P(-half - 0.09, 0.13, H + 0.09), frame);
  quad(P(half, 0.13, 0), P(half + 0.09, 0.13, 0), P(half + 0.09, 0.13, H + 0.09), P(half, 0.13, H + 0.09), frame);
  quad(P(-half, 0.13, H), P(half, 0.13, H), P(half, 0.13, H + 0.09), P(-half, 0.13, H + 0.09), frame);
  // two glass leaves that meet in the middle and slide apart along the wall
  const leaves = [];
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group();
    leaf.name = 'sliding-door';
    const o = 0.17, inner = s * 0.01, outer = s * (half + 0.02);
    quad(P(inner, o, 0.02), P(outer, o, 0.02), P(outer, o, H - 0.02), P(inner, o, H - 0.02), glass, leaf);
    // the frame: both stiles, the top and bottom rails, and a push bar
    const bar = (t0, t1, h0, h1) => quad(P(t0, o + 0.005, h0), P(t1, o + 0.005, h0), P(t1, o + 0.005, h1), P(t0, o + 0.005, h1), frame, leaf);
    bar(inner, inner + s * 0.07, 0, H);
    bar(outer - s * 0.07, outer, 0, H);
    bar(inner, outer, 0, 0.12);
    bar(inner, outer, H - 0.07, H);
    bar(inner + s * 0.07, outer - s * 0.07, 0.98, 1.04);
    g.add(leaf);
    leaves.push({ leaf, s });
  }
  slidingDoors.push({ door, leaves, open: 0, tx, tz, travel: half - 0.05 });
  // a mat on the ground in front
  quad(P(-half, 0.2, 0.03), P(half, 0.2, 0.03), P(half, 1.7, 0.03), P(-half, 1.7, 0.03), new THREE.MeshLambertMaterial({ color: '#4a4f57', side: THREE.DoubleSide }));
  return g;
}

/** On the walk: the doors of a building close by that the walker at (x, z), facing `yaw`, is looking at, if any. */
function doorAhead(x, z, yaw) {
  for (const it of insides.values()) {
    if (!shown.has(it.id)) continue;
    for (const door of it.entrances) {
      const dx = door.x - x, dz = door.z - z, d = Math.hypot(dx, dz);
      if (d > 30 || dx * door.nx + dz * door.nz < 0) continue; // too far, or the walker is not outside these doors
      let a = Math.atan2(-dx, -dz) - yaw;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      if (Math.abs(a) < Math.max(0.35, Math.atan2(door.w / 2 + 1, d))) return door;
    }
  }
  return null;
}

// In free mode, walking up to the main doors goes straight in once they have slid open.
let walkedIn = false; // not again until the walker has stepped away from the doors
function walkIn() {
  if (!walk.active || !walk.free || walk.gliding) return; // gliding out of a building is not walking up to it
  let near = false;
  for (const it of insides.values()) {
    if (!shown.has(it.id)) continue;
    for (const door of it.entrances) {
      const { out, off } = fromDoor(door);
      if (camera.position.y - door.y > 4.5 || off > door.w / 2 + 0.6 || out < -1 || out > 4.5) continue;
      near = true;
      if (out < 2.2 && walkedIn && doorOpen(door) > 0.9) { startInside(undefined, it.id, door.i); return; }
    }
  }
  if (!near) walkedIn = true;
}

// ------------------------------------------------------------------ building switches
function setShown(id, on, redraw = true) {
  const building = campus.buildings.find((b) => b.id === id);
  if (!building || building.featured) return;
  if (on) shown.add(id); else shown.delete(id);
  try { localStorage.setItem(STORE, JSON.stringify(campus.buildings.filter((b) => !b.featured && shown.has(b.id)).map((b) => b.id))); } catch { /* private window */ }
  if (!on && state.building === id) { state.building = null; state.floor = null; state.explode = false; state.room = null; }
  if (redraw) apply({ fly: false });
}

// ------------------------------------------------------------------ boot
/**
 * Merge the meshes of a model that share a material into one mesh each. The
 * models are written wall by wall, which is easy to read but slow to draw.
 * Meshes with their own texture, glass and anything special are left alone.
 */
function compact(group) {
  group.updateMatrixWorld(true);
  const buckets = new Map();
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.transparent || o.geometry.groups.length) return;
    if (o.raycast !== THREE.Mesh.prototype.raycast || o.userData.keep || !o.visible) return;
    const attrs = Object.keys(o.geometry.attributes).sort().map((n) => `${n}${o.geometry.attributes[n].itemSize}`).join(',');
    const key = [o.material.uuid, o.renderOrder, o.userData.noShadow ? 1 : 0, String(o.userData.castShadow), attrs].join('|');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(o);
  });
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const parts = list.map((o) => {
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
      g.morphAttributes = {};
      return g;
    });
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    if (!merged) continue;
    const first = list[0];
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.renderOrder = first.renderOrder;
    mesh.userData = { ...first.userData };
    mesh.name = first.name;
    for (const o of list) { o.parent?.remove(o); o.geometry.dispose(); }
    group.add(mesh);
  }
}

// the whole campus; inside another page, closer in on the three venues
const HOME = EMBED
  ? { tx: -14, ty: 2, tz: -18, az: THREE.MathUtils.degToRad(-24), el: THREE.MathUtils.degToRad(40), dist: 400 }
  : { tx: -12, ty: 2, tz: -22, az: THREE.MathUtils.degToRad(-24), el: THREE.MathUtils.degToRad(38), dist: 480 };

async function boot() {
  const [campusData, context, ground] = await Promise.all([
    fetch(`${import.meta.env.BASE_URL}data/campus.json`).then((r) => r.json()),
    fetch(`${import.meta.env.BASE_URL}data/context.json`).then((r) => r.json()),
    loadTerrain(import.meta.env.BASE_URL),
  ]);
  campus = campusData;
  // a building that can be walked through is always on the map, with the main ones in the list
  for (const b of campus.buildings) if (hasInside(b.id)) b.featured = true;
  terrain = ground;
  api.campus = campus;
  api.terrain = terrain;

  // the map is modelled flat, then laid over the surveyed ground
  const land = buildGround(context, campus);
  api.draped = terrain.drape(land);
  scene.add(land);

  for (const building of campus.buildings) {
    const model = modelFor(building);
    const group = model.build({ THREE, kit, building, campus });
    compact(group);
    group.name = `shell-${building.id}`;
    group.userData.buildingId = building.id;
    // every building stands on its own level floor
    const base = terrain.level(building.id);
    group.position.y = base;
    group.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData.noShadow) return;
      o.castShadow = o.userData.castShadow !== false;
      o.receiveShadow = true;
    });
    scene.add(group);
    // optional surroundings that stay when the building is opened (paving, steps, planting)
    let site = null;
    if (model.site) {
      site = model.site({ THREE, kit, building, campus });
      compact(site);
      site.name = `site-${building.id}`;
      site.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.userData.castShadow === true; } });
      site.position.y = base;
      scene.add(site);
    }
    // a footing under the walls, so no gap can open where the ground falls away
    for (const poly of building.floors[0].outline) {
      const parts = [];
      kit.prism(kit.toPts(poly[0]), -2.5, 0.02, { side: kit.mat.flat('#8f9498'), top: null }).traverse((o) => { if (o.isMesh) parts.push(o.geometry); });
      const footing = new THREE.Mesh(mergeGeometries(parts), kit.mat.flat('#8f9498'));
      footing.name = 'footing';
      group.add(footing);
    }
    const box = new THREE.Box3().setFromObject(group);
    const rings = building.floors[0].outline.map((poly) => kit.toPts(poly[0]));
    // what the walker cannot pass through: the building, up to its roof
    const solid = { bounds: building.bounds, top: box.max.y, rings, off: false };
    shells.set(building.id, { group, site, model, building, base, top: box.max.y, solid });
    if (!building.featured) {
      // switched off, a building is a flat footprint like the ones outside the college
      const parts = rings.map((ring) => kit.cap(ring, base + 0.06, kit.mat.flat('#fff')).geometry);
      const flat = new THREE.Mesh(parts.length > 1 ? mergeGeometries(parts) : parts[0], new THREE.MeshLambertMaterial({ color: '#d3dae4' }));
      flat.name = `flat-${building.id}`;
      flat.receiveShadow = true;
      flat.raycast = () => {};
      flat.visible = false;
      scene.add(flat);
      flats.set(building.id, flat);
    }
  }
  for (const b of campus.buildings) if (b.featured) shown.add(b.id);
  try { for (const id of JSON.parse(localStorage.getItem(STORE) || '[]')) if (shells.has(id)) shown.add(id); } catch { /* nothing stored */ }
  if (params.has('show')) for (const id of params.get('show').split(',')) if (id === 'all') campus.buildings.forEach((b) => shown.add(b.id)); else if (shells.has(id)) shown.add(id);

  walk = createWalk({
    camera,
    scene,
    canvas,
    terrain,
    solids: [...shells.values()].map((s) => s.solid),
    stopShown: (stop) => !stop.building || shown.has(stop.building),
    stepOff: doorAhead,
    onStepOff: () => { walkedIn = true; },
    onChange: () => ui?.renderWalk(walk),
    onCut: () => { canvas.classList.remove('is-cut'); void canvas.offsetWidth; canvas.classList.add('is-cut'); },
  });
  api.walk = walk;
  api.camera = camera;
  life = await createLife({ scene, camera, renderer, sun, terrain, campus, shells, controls, api });
  for (const [id, { base, group }] of shells) {
    const it = hasInside(id) && makeInside(id);
    if (!it) continue;
    insides.set(id, it);
    for (const door of it.entrances) group.add(openDoors(door, base));
  }
  insideNow = insides.get('engineering') || [...insides.values()][0] || null;
  Object.defineProperty(api, 'inside', { get: () => insideNow, configurable: true });
  api.insides = insides;
  ui = createUI(uiRoot, campus, {
    selectBuilding,
    setFloor,
    setExplode,
    selectRoom,
    selectPlace,
    zoom: (k) => flyTo({ dist: THREE.MathUtils.clamp(readView().dist * k, controls.minDistance, controls.maxDistance), ms: 300 }),
    north: () => (walkingInside() ? insideNow.faceNorth() : walk.active ? walk.faceNorth() : flyTo({ az: 0, ms: 500 })),
    startWalk,
    stopWalk,
    setFree: (on) => walk.setFree(on),
    walkHold: (name, down) => (walkingInside() ? insideNow : walk).hold(name, down),
    startInside,
    stopInside,
    insideFloor: (i) => insideNow.goFloor(i),
    canWalkInside: (id) => insides.has(id),
    extra: () => life.panel(),
    roomName: life.roomName,
    roomExtra: life.roomButton,
    isShown: (id) => shown.has(id),
    setShown,
    walkJump: (i) => walk.jump(i),
    tilt: () => flyTo({ el: THREE.MathUtils.degToRad(readView().el > THREE.MathUtils.degToRad(75) ? 40 : 89), ms: 600 }),
  });
  life.start({ uiRoot, offFoot, startInside, startWalk, flyTo, makeInside, setInside, refresh: () => apply({ fly: false }), embed: EMBED });
  if (params.get('ui') === '0') ui.hide();

  // start-up state from the URL
  resize();
  placeCamera(new THREE.Vector3(HOME.tx, HOME.ty, HOME.tz), HOME.az, HOME.el, HOME.dist);
  const b = params.get('b');
  if (b && shells.has(b)) {
    state.building = b;
    const f = params.get('f');
    const count = shells.get(b).building.floors.length;
    if (f === 'all') state.explode = true;
    else if (f != null && f !== '' && Number(f) >= 0 && Number(f) < count) state.floor = Number(f);
    const room = params.get('room');
    if (room && state.floor != null) {
      state.room = shells.get(b).building.floors[state.floor].spaces.find((s) => s.id === room || s.n === room) || null;
    }
  }
  apply({ fly: true });
  if (flight) { const f = flight; flight = null; placeCamera(f.to.target, f.to.az, f.to.el, f.to.dist); }
  // explicit camera overrides (used by the screenshot script)
  if (['az', 'el', 'dist', 'tx', 'ty', 'tz'].some((k) => params.has(k))) {
    const v = readView();
    const target = new THREE.Vector3(num('tx', controls.target.x), num('ty', controls.target.y), num('tz', controls.target.z));
    placeCamera(target, params.has('az') ? THREE.MathUtils.degToRad(num('az', 0)) : v.az, params.has('el') ? THREE.MathUtils.degToRad(num('el', 40)) : v.el, num('dist', v.dist));
  }
  controls.update();
  if (params.has('walk')) {
    startWalk();
    if (params.has('stop')) walk.jump(num('stop', 0));
    if (params.get('free') === '1') walk.setFree(true);
  }
  if (params.has('inside') && insides.size) {
    // inside=<building id> (or 1 for the Engineering Building), with if, ix, iz, iyaw, ipitch to stand somewhere
    const id = insides.has(params.get('inside')) ? params.get('inside') : 'engineering';
    startInside({ floor: num('if', 0), x: params.has('ix') ? num('ix', 0) : null, z: params.has('iz') ? num('iz', 0) : null, yaw: THREE.MathUtils.degToRad(num('iyaw', 0)) }, id);
    if (params.has('ipitch') && insideNow) insideNow.debug.st.pitch = THREE.MathUtils.degToRad(num('ipitch', 0));
  }

  life.open();

  window.addEventListener('resize', resize);
  renderer.setAnimationLoop(tick);
  document.body.classList.add('is-ready');
  // two frames so shadows and textures are in before anything screenshots the page
  requestAnimationFrame(() => requestAnimationFrame(() => { api.ready = true; }));
}

Object.assign(api, {
  state,
  selectBuilding,
  setFloor,
  setExplode,
  flyTo,
  startWalk,
  stopWalk,
  startInside,
  stopInside,
  setShown,
  home,
  overlay,
  /** Stop drawing while the map cannot be seen (scrolled out of view in the page that embeds it), and start again. */
  setPaused: (on) => { if (api.ready) renderer.setAnimationLoop(on ? null : tick); },
  /** Switch every label on the map on or off. */
  setLabelsShown: (on) => { labels.enabled = !!on; labels.dirty = true; },
  /** Where the track lies in the arena hall: its centre, the direction of its straights, and its sizes in metres. */
  hall: () => {
    const f = trackFrame(shells.get('arena').building);
    return f && { at: f.w(0, 0), angle: f.angle, straight: TRACK.STRAIGHT, inner: TRACK.INNER, lanes: TRACK.LANES, lane: TRACK.LANE };
  },
  view: () => {
    const v = readView();
    return { az: THREE.MathUtils.radToDeg(v.az), el: THREE.MathUtils.radToDeg(v.el), dist: v.dist, target: controls.target.toArray() };
  },
  info: () => renderer.info.render,
});

let lastTick = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - (lastTick || now)) / 1000);
  lastTick = now;
  if (walkingInside()) insideNow.update(dt);
  else if (walk.active) { walk.update(dt); walkIn(); }
  else {
    stepFlight(now);
    if (!flight) controls.update();
    // never under the ground
    const floor = terrain.heightAt(camera.position.x, camera.position.z) + 2;
    if (camera.position.y < floor) camera.position.y = floor;
  }
  slideDoors(dt);
  previewInsides();
  life.update(dt);
  // wider lens on foot, map lens from above
  const fov = walkingInside() ? FOV_INSIDE : walk.active ? FOV_WALK : FOV_MAP;
  if (Math.abs(camera.fov - fov) > 0.05) {
    camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 5));
    camera.updateProjectionMatrix();
    labels.dirty = true;
  }
  // floors glide to their height (exploded view)
  for (const list of plans.values()) for (const plan of list) {
    if (plan.targetY == null || !plan.group.visible) continue;
    const dy = plan.targetY - plan.group.position.y;
    if (Math.abs(dy) > 0.01) { plan.group.position.y += dy * 0.18; labels.dirty = true; sun.shadow.needsUpdate = true; }
    else plan.group.position.y = plan.targetY;
  }
  updateSun();
  renderer.render(scene, camera);
  if (walkingInside()) ui.setCompass(insideNow.pose().yaw);
  else if (walk.active) ui.setCompass(walk.pose().yaw);
  else {
    const v = readView();
    ui.setCompass(v.az, v.el > THREE.MathUtils.degToRad(75));
  }
  labels.update(window.innerWidth, window.innerHeight);
}

void WALL_HEIGHT;
boot().catch((err) => {
  console.error(err);
  document.body.classList.add('is-failed');
  document.getElementById('status').textContent = 'The map could not load.';
});
