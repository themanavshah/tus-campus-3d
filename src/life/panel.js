// The campus in use, in the interface: the places in the panel, the tour and its card,
// the pins on the map, the rooms coloured by use on the floor plans, and the switch
// between day and night. From Manav Shah's HackAthlone panel (src/hackathlone/panel.js),
// without the event's schedule, years and branding.

import * as THREE from 'three';
import { PLACES, TOUR } from './places.js';
import { roomsOf, useOf, USE_LIST } from './rooms.js';
import { photo, view } from './art.js';
import './style.css';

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
/** The credit a Creative Commons photo needs, as a line with links. */
const credit = (p) => (p.credit ? el('p', { class: 'life-credit' }, [
  'Photo: ', el('a', { href: p.credit.src, target: '_blank', rel: 'noopener', text: p.credit.by }), ', ',
  el('a', { href: p.credit.lic === 'CC BY-SA 4.0' ? 'https://creativecommons.org/licenses/by-sa/4.0/' : 'https://creativecommons.org/', target: '_blank', rel: 'noopener', text: p.credit.lic }),
]) : null);

// what the map opens by itself, so its use is known (src/inside.js)
const OWN = {
  engineering: { X103: 'hall', Y103: 'hall', Y206: 'hall', 'Café West': 'cafe' },
  main: { Library: 'library', 'Douglas Hyde Theatre': 'theatre', 'Student Canteen': 'canteen', 'Café Barista': 'tables' },
  arena: { 'Indoor Athletics Track': 'track', 'Warm Up Track': 'warmup', GYM: 'gym' },
};
const tint = new THREE.Color();

/** A room's name where it has one here (the labs of the Engineering Building). */
export const roomName = (id, space) => roomsOf(id)?.names?.[space?.n] || null;

/** A floor plan: each room coloured by what it is used for, where that is known, under its name here. */
export function paintPlan(building, plan) {
  if (!plan.spacesMesh) return;
  const open = { ...OWN[building.id], ...roomsOf(building.id)?.open };
  const col = plan.spacesMesh.geometry.attributes.color;
  for (const { from, to, space } of plan.spacesMesh.userData.ranges) {
    const use = useOf(building.id, open, space.n);
    if (!use) continue;
    tint.set(use.hex);
    for (let v = from * 3; v < to * 3; v++) col.setXYZ(v, tint.r, tint.g, tint.b);
  }
  col.needsUpdate = true;
  for (const l of plan.labels) {
    const name = roomName(building.id, l.space);
    if (!name) continue;
    l.text = name;
    l.html = name.replace(/ (?=[A-Z]\d+$)/, '<br>'); // the room's number on a second line
    l.weight += 5000;
  }
}

/**
 * ctx: what createLife() was given. night: from night.js. app: what src/main.js can do:
 * { uiRoot, offFoot, startInside, startWalk, flyTo, embed }.
 */
export function createPanel(ctx, night, app) {
  const { terrain, shells, api } = ctx;
  let step = null; // the stop of the tour being shown
  let timer = 0;
  const onFoot = () => !!(api.walk?.active || api.inside?.active);

  // ------------------------------------------------------------------ going to a place
  const spotOf = (p) => p.at || [p.inside[2], p.inside[3]];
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
    api.walk.jump(p.stop);
  }
  /** From the map, fly down to the place first; already on foot, cut to it. */
  function go(id, { now = false } = {}) {
    clearTimeout(timer);
    if (onFoot() || now) { stand(id); return; }
    const [x, z] = spotOf(PLACES[id]);
    app.flyTo({ target: new THREE.Vector3(x, terrain.heightAt(x, z), z), el: rad(24), dist: 95, ms: 1100 });
    timer = setTimeout(() => stand(id), 1050);
  }

  // ------------------------------------------------------------------ day and night
  const nightBtn = button('life-night', { onclick: () => setNight(!night.on) });
  function setNight(on) {
    night.set(on);
    const title = on ? 'Switch to day (N)' : 'Switch to night (N)';
    nightBtn.innerHTML = on ? ICON.sun : ICON.moon;
    nightBtn.title = title;
    nightBtn.setAttribute('aria-label', title);
  }
  setNight(night.on);
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyN' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.matches?.('input, textarea')) setNight(!night.on); });

  // ------------------------------------------------------------------ the tour
  const card = el('section', { class: 'life-card', 'aria-label': 'Tour', 'aria-live': 'polite' });
  function endTour() { step = null; card.classList.remove('is-on'); }
  function show(i, now) {
    step = i;
    const p = PLACES[TOUR[i]];
    const nav = (cls, icon, to, title) => { const b = button(`life-step ${cls}`, { html: icon, title, 'aria-label': title, onclick: () => show(to) }); b.disabled = to < 0 || to >= TOUR.length; return b; };
    card.replaceChildren(
      ...(picture(p) ? [el('img', { class: 'life-photo', src: picture(p), alt: '', width: '480', height: '320' })] : []),
      el('div', { class: 'life-text' }, [el('h2', { text: p.name }), el('p', { text: p.where }), credit(p)]),
      el('div', { class: 'life-nav' }, [nav('is-prev', ICON.left, i - 1, 'Previous'), el('span', { text: `${i + 1} of ${TOUR.length}` }), nav('is-next', ICON.right, i + 1, 'Next')]),
      button('life-close', { html: ICON.close, title: 'Close the tour', 'aria-label': 'Close the tour', onclick: endTour }),
    );
    card.classList.add('is-on');
    touring = false;
    go(TOUR[i], { now });
  }
  let touring = false; // on foot since the tour began: it ends when the walk does

  // ------------------------------------------------------------------ the panel
  /** The places, building by building. */
  function places() {
    const by = new Map();
    for (const [id, p] of Object.entries(PLACES)) {
      if (!picture(p)) continue;
      const b = p.by || p.inside[0];
      by.set(b, [...(by.get(b) || []), el('li', {}, button('life-place', { title: p.credit ? `Photo: ${p.credit.by}, ${p.credit.lic}` : '', onclick: () => { endTour(); go(id); } }, [
        el('img', { src: picture(p), alt: '', loading: 'lazy', width: '480', height: '320' }),
        el('span', { text: p.name }),
      ]))]);
    }
    return [...by].flatMap(([b, cards]) => [el('h2', { text: shells.get(b).building.name }), el('ul', { class: 'life-places' }, cards)]);
  }
  /** What the colours on the floor plans mean. */
  const key = () => el('ul', { class: 'life-key', 'aria-label': 'Colours on the floor plans' }, USE_LIST.map((u) => el('li', {}, [el('span', { class: 'life-swatch', style: `background:${u.hex}` }), u.label])));
  /** What the panel lists above the buildings. */
  const nodes = () => [
    el('div', { class: 'life-actions' }, [
      button('walk-start life-tour', { onclick: () => show(0) }, [el('span', { html: ICON.play }), el('span', { text: 'Start the tour' })]),
      button('life-walk', { text: 'Walk through', onclick: () => { endTour(); app.startWalk(); } }),
    ]),
    ...places(),
    el('div', { class: 'life-keybox' }, [el('h2', { text: 'Floor plan colours' }), key()]),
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
    return out ? button('life-enter', { text: 'Walk into this room', onclick: () => app.startInside({ floor, x: out[0], z: out[1], yaw: Math.atan2(-dx, -dz) }, id) }) : null;
  }

  // ------------------------------------------------------------------ the pins on the map
  const pins = () => (app.embed ? [] : Object.entries(PLACES).filter(([, p]) => p.pin).map(([id, p]) => {
    const [x, z] = spotOf(p);
    return { kind: 'life', text: p.name, x, y: p.inside ? shells.get(p.inside[0]).top + 1 : terrain.heightAt(x, z) + 7, z, weight: p.pin === 'near' ? 3e6 : 4e6, lift: 60, maxDist: p.pin === 'near' ? 340 : 900, onClick: () => { endTour(); go(id); } };
  }));

  app.uiRoot.append(nightBtn, card);

  return {
    nodes, pins, roomButton, go, setNight,
    tour: (i = 0, now) => show(i, now),
    update() {
      if (step == null) return;
      if (onFoot()) touring = true;
      else if (touring) endTour();
    },
  };
}
