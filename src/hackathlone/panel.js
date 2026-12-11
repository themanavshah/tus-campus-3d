// The HackAthlone side of the interface: what the panel lists, the tour and its
// card, the pins on the map, the rooms coloured on the floor plans, and the
// switches between day and night and between the years.

import * as THREE from 'three';
import { arenaPlan } from './arena.js';
import { PLACES, TOURS, WEEKENDS } from './places.js';
import { roomsOf } from './rooms.js';
import { photo, view } from './art.js';
import { thisYear, year, YEARS } from './year.js';
import './style.css';

const LOGO = `${import.meta.env.BASE_URL}hackathlone/mark.svg`;
const ICON = {
  moon: '<svg viewBox="0 0 24 24"><path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9.5 5.5 16 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
};
const el = (tag, props = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c) node.append(c);
  return node;
};
const button = (cls, props, children) => el('button', { type: 'button', class: cls, ...props }, children);
const rad = THREE.MathUtils.degToRad;
const picture = (p) => (p.photo ? photo(p.photo) : p.view ? view(p.view) : null);

// the rooms the event uses that are open on the campus anyway
const ALSO = { engineering: ['W00'], main: ['Douglas Hyde Theatre', 'Student Canteen'], arena: ['Indoor Athletics Track', 'Mezzanine', 'Foyer'] };
const ROOM_TINT = new THREE.Color('#8fb6ff');

/** A room's name for the weekend, where it has one. */
export const roomName = (id, space) => roomsOf(id)?.names?.[space?.n] || null;

/** A floor plan: the rooms the event uses in blue, under the names they have for the weekend, and what stands in the Arena. */
export function paintPlan(building, plan) {
  const rooms = roomsOf(building.id);
  if (!rooms || !plan.spacesMesh) return;
  const used = (name) => !!name && (name in (rooms.open || {}) || ALSO[building.id].includes(name));
  const col = plan.spacesMesh.geometry.attributes.color;
  for (const { from, to, space } of plan.spacesMesh.userData.ranges) {
    if (!used(space.n)) continue;
    for (let v = from * 3; v < to * 3; v++) col.setXYZ(v, ROOM_TINT.r, ROOM_TINT.g, ROOM_TINT.b);
  }
  col.needsUpdate = true;
  for (const l of plan.labels) {
    if (rooms.zones?.some((z) => z.n === l.text)) { l.kind = 'room'; l.weight += 5000; continue; }
    const name = roomName(building.id, l.space);
    if (!name) continue;
    l.text = name;
    l.html = name.replace(/, | (?=[A-Z]\d+$)/, '<br>'); // the room's own name or number on a second line
    l.weight += 5000;
  }
  const set = building.id === 'arena' && arenaPlan(building, building.floors.indexOf(plan.floor)); // (it is only used in 2027)
  if (set) plan.group.add(set);
}

/**
 * ctx: what createHackathlone() was given. night: from night.js. app: what src/main.js can do:
 * { uiRoot, offFoot, startInside, startWalk, flyTo, embed }, and toYear(y) from index.js.
 */
export function createPanel(ctx, night, app) {
  const { terrain, shells, api } = ctx;
  let step = null; // the stop of the tour being shown
  let timer = 0;
  const onFoot = () => !!(api.walk?.active || api.inside?.active);

  // ------------------------------------------------------------------ going to a place
  const spotOf = (p) => p.at || (p.inside ? [p.inside[2], p.inside[3]] : p.walk);
  function stand(id) {
    const p = PLACES[id];
    app.offFoot();
    if (p.inside) {
      const [b, floor, x, z, deg, up = 0] = p.inside;
      app.startInside({ floor, x, z, yaw: rad(deg) }, b);
      if (api.inside?.active) api.inside.debug.st.pitch = rad(up);
      return;
    }
    app.startWalk();
    if (p.stop != null) api.walk.jump(p.stop);
    else { const [x, z, deg] = p.walk; api.walk.startFree(x, terrain.heightAt(x, z) + 1.7, z, rad(deg), true); }
  }
  /** From the map, fly down to the place first; already on foot, cut to it. */
  function go(id, { now = false } = {}) {
    clearTimeout(timer);
    if (!thisYear(PLACES[id])) app.toYear(PLACES[id].year);
    if (onFoot() || now) { stand(id); return; }
    const [x, z] = spotOf(PLACES[id]);
    app.flyTo({ target: new THREE.Vector3(x, terrain.heightAt(x, z), z), el: rad(24), dist: 95, ms: 1100 });
    timer = setTimeout(() => stand(id), 1050);
  }

  // ------------------------------------------------------------------ day and night
  const nightBtn = button('hack-night', { onclick: () => setNight(!night.on) });
  function setNight(on) {
    night.set(on);
    const title = on ? 'Switch to day' : 'Switch to night';
    nightBtn.innerHTML = on ? ICON.sun : ICON.moon;
    nightBtn.title = title;
    nightBtn.setAttribute('aria-label', title);
  }
  setNight(night.on);
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyN' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.matches?.('input, textarea')) setNight(!night.on); });

  // ------------------------------------------------------------------ the year
  const yearBtns = YEARS.map((y) => button('hack-yr', { text: String(y), onclick: () => app.toYear(y) }));
  const yearBox = el('div', { class: 'hack-year', role: 'group', 'aria-label': 'Year' }, yearBtns);
  function showYear() {
    clearTimeout(timer);
    endTour();
    YEARS.forEach((y, i) => { yearBtns[i].classList.toggle('is-on', y === year); yearBtns[i].setAttribute('aria-pressed', String(y === year)); });
  }

  // ------------------------------------------------------------------ the tour
  const card = el('section', { class: 'hack-card', 'aria-label': 'Tour', 'aria-live': 'polite' });
  function endTour() { step = null; card.classList.remove('is-on'); }
  function show(i, now) {
    if (step == null) before = night.on;
    step = i;
    const tour = TOURS[year], s = tour[i], p = PLACES[s.at];
    setNight(!!s.night);
    const where = p.name === s.title ? p.where : `${p.name}, ${p.where}`;
    const nav = (cls, icon, to, title) => { const b = button(`hack-step ${cls}`, { html: icon, title, 'aria-label': title, onclick: () => show(to) }); b.disabled = to < 0 || to >= tour.length; return b; };
    card.replaceChildren(
      ...(picture(p) ? [el('img', { class: 'hack-photo', src: picture(p), alt: '', width: '480', height: '320' })] : []),
      el('div', { class: 'hack-text' }, [el('h2', { text: s.title }), el('p', { text: where }), s.when && el('p', { class: 'hack-when', text: s.when })]),
      el('div', { class: 'hack-nav' }, [nav('is-prev', ICON.left, i - 1, 'Previous'), el('span', { text: `${i + 1} of ${tour.length}` }), nav('is-next', ICON.right, i + 1, 'Next')]),
      button('hack-close', { html: ICON.close, title: 'Close the tour', 'aria-label': 'Close the tour', onclick: endTour }),
    );
    card.classList.add('is-on');
    touring = false;
    go(s.at, { now });
  }
  let touring = false; // on foot since the tour began: it ends when the walk does
  let before = false; // whether it was night then

  // ------------------------------------------------------------------ the panel
  let day = 0;
  function weekend(days) {
    const box = el('div', { class: 'hack-weekend' });
    const draw = () => box.replaceChildren(
      el('div', { class: 'hack-days', role: 'group', 'aria-label': 'Day' }, days.map(([name], i) => button(`hack-day ${i === day ? 'is-on' : ''}`, { 'aria-pressed': String(i === day), text: name, onclick: () => { day = i; draw(); } }))),
      el('ul', { class: 'hack-times' }, days[day][1].map(([time, what, id, dark]) => el('li', {}, button('hack-time', { onclick: () => { endTour(); setNight(!!dark); go(id); } }, [
        el('span', { class: 'hack-at', text: time }),
        el('span', { class: 'hack-what' }, [el('strong', { text: what }), el('span', { text: PLACES[id].name === what ? PLACES[id].where : PLACES[id].name })]),
      ])))),
    );
    draw();
    return box;
  }
  /** The places, building by building. */
  function places() {
    const by = new Map();
    for (const [id, p] of Object.entries(PLACES)) {
      if (!thisYear(p) || !p.pin || !picture(p)) continue;
      const b = p.by || p.inside[0];
      by.set(b, [...(by.get(b) || []), el('li', {}, button('hack-place', { onclick: () => { endTour(); go(id); } }, [
        el('img', { src: picture(p), alt: '', loading: 'lazy', width: '480', height: '320' }),
        el('span', { text: p.name }),
      ]))]);
    }
    return [...by].flatMap(([b, cards]) => [el('h2', { text: shells.get(b).building.name }), el('ul', { class: 'hack-places' }, cards)]);
  }
  /** What the panel lists above the buildings. */
  const nodes = () => [
    el('div', { class: 'hack-actions' }, [
      button('walk-start hack-tour', { onclick: () => show(0) }, [el('span', { html: ICON.play }), el('span', { text: 'Start the tour' })]),
      button('hack-walk', { text: 'Walk through', onclick: () => { endTour(); app.startWalk(); } }),
    ]),
    ...(WEEKENDS[year] ? [el('h2', { text: 'Weekend' }), weekend(WEEKENDS[year])] : []),
    ...places(),
  ];

  /** Walk straight into a room from its card on the floor plan, if it is open: a button, or null. */
  function roomButton(id, floor, space) {
    const it = api.insides?.get(id);
    if (!it || !space?.n) return null;
    const Fj = it.debug.F[floor];
    const door = Fj.doors.find((d) => d.a.walk && d.b.walk && (d.a.sp?.n === space.n) !== (d.b.sp?.n === space.n));
    if (!door) return null;
    const s = door.b.sp?.n === space.n ? 1 : -1; // which way through the door is into the room
    const dx = space.c[0] - door.mx, dz = space.c[1] - door.mz, l = Math.hypot(dx, dz) || 1;
    const out = [[(dx / l), (dz / l)], [door.nx * s, door.nz * s], [-door.nx * s, -door.nz * s]].map(([x, z]) => [door.mx + x * 0.95, door.mz + z * 0.95]).find(([x, z]) => it.debug.standAt(x, z, Fj.y) != null);
    return out ? button('hack-enter', { text: 'Walk into this room', onclick: () => app.startInside({ floor, x: out[0], z: out[1], yaw: Math.atan2(-dx, -dz) }, id) }) : null;
  }

  // ------------------------------------------------------------------ the pins on the map
  const pins = () => (app.embed ? [] : Object.entries(PLACES).filter(([, p]) => p.pin && thisYear(p)).map(([id, p]) => {
    const [x, z] = spotOf(p);
    return { kind: 'hack', text: p.name, x, y: p.inside ? shells.get(p.inside[0]).top + 1 : terrain.heightAt(x, z) + 7, z, weight: p.pin === 'near' ? 3e6 : 4e6, lift: 60, maxDist: p.pin === 'near' ? 340 : 900, onClick: () => { endTour(); go(id); } };
  }));

  // ------------------------------------------------------------------ on the page
  document.title = 'HackAthlone at TUS Athlone';
  const h1 = app.uiRoot.querySelector('.panel h1');
  h1.classList.add('hack-title');
  h1.replaceChildren(el('img', { src: LOGO, alt: '', width: '40', height: '41' }), el('span', { text: 'HackAthlone Campus' }));
  app.uiRoot.append(yearBox, nightBtn, card);
  showYear();

  return {
    nodes, pins, roomButton, go, setNight, showYear,
    tour: (i = 0, now) => show(i, now),
    update() {
      if (step == null) return;
      if (onFoot()) touring = true;
      else if (touring) { endTour(); setNight(before); }
    },
  };
}
