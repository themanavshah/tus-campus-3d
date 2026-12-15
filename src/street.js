// Google Street View beside the walk: the same spot, facing the same way.
// A button in the walk's controls shows only where Google has an outdoor view close by,
// with no wall in between. The view follows once the walker stands still. It needs a Google Maps
// key (see the README); without one nothing is shown and Google is never asked.

import * as THREE from 'three';
import './street.css';

const REACH = 15; // metres: how close a view has to be
const STEP = 5; // metres walked before asking Google again
const STILL = 0.6; // seconds of standing still before the view follows
const EYE_MAX = 8; // metres above the ground: higher than this is flying, not walking
const K_LAT = 110574; // metres in a degree, as in scripts/build-data.mjs
const ICON = '<svg viewBox="0 0 24 24"><circle cx="12" cy="5.5" r="2.6" fill="currentColor"/><path d="M8.5 10.2h7l-.9 5.2h-1l-.5 4.6h-2.2l-.5-4.6h-1z" fill="currentColor"/><path d="M6.5 17.6c-1.9.5-3 1.2-3 2 0 1.5 3.8 2.6 8.5 2.6s8.5-1.1 8.5-2.6c0-.8-1.1-1.5-3-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
const CLOSE = '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
const el = (tag, cls, props = {}) => Object.assign(document.createElement(tag), { className: cls, ...props });
const deg = THREE.MathUtils.radToDeg;
const turned = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

/** "2019-06" as "June 2019". */
function taken(date) {
  const [y, m] = (date || '').split('-').map(Number);
  if (!y) return '';
  return m ? new Intl.DateTimeFormat('en-IE', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1)) : String(y);
}

/**
 * key: a Google Maps key, or a promise of one. walk: from walk.js. onLayout: called when the room left
 * for the map changes; room() then says what it is.
 */
export function createStreet({ key, origin, camera, terrain, walk, indoors, onLayout }) {
  const kLon = 111320 * Math.cos((origin.lat * Math.PI) / 180);
  let token = null;
  let wanted = false; // switched on: it goes away indoors and comes back outside
  let shown = false; // the panel is on screen
  let laid = { right: 0, top: 0 }; // what it takes of the window
  let asked = null; // where Google was last asked about
  let here = null; // the view close to the walker, or null
  let pose = null, still = 0; // how the walker last stood, and for how long
  let view = null; // what the panel shows: { pano, heading, pitch }
  const known = new Map(); // answers from Google, by spot, for this visit only

  const button = el('button', 'street-btn', { type: 'button', hidden: true, title: 'Compare with Google Street View (V)', innerHTML: `${ICON}<span>Street View</span>` });
  button.setAttribute('aria-pressed', 'false');
  const panel = el('section', 'street', { hidden: true });
  panel.setAttribute('aria-label', 'Google Street View');
  const about = el('span', 'street-about');
  const close = el('button', 'hud-exit', { type: 'button', title: 'Close Street View', innerHTML: CLOSE });
  close.setAttribute('aria-label', 'Close Street View');
  const bar = el('div', 'street-bar');
  bar.append(el('strong', '', { textContent: 'Street View' }), about, close);
  const stage = el('div', 'street-stage');
  const none = el('p', 'street-none', { textContent: 'No Street View close by. Walk on and it comes back.', hidden: true });
  stage.append(none);
  panel.append(bar, stage);
  document.body.append(panel);
  button.addEventListener('click', () => set(!wanted));
  close.addEventListener('click', () => set(false));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyV' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input, textarea')) return;
    if (wanted || !button.hidden) set(!wanted);
  });

  /** The outdoor view nearest a spot, within reach: { pano, date, x, z }, or null. */
  function ask(x, z) {
    const cell = `${Math.round(x / 3)},${Math.round(z / 3)}`;
    if (!known.has(cell)) {
      const at = `${(origin.lat - z / K_LAT).toFixed(6)},${(origin.lon + x / kLon).toFixed(6)}`;
      const query = new URLSearchParams({ location: at, radius: REACH, source: 'outdoor', key: token });
      known.set(cell, fetch(`https://maps.googleapis.com/maps/api/streetview/metadata?${query}`, { referrerPolicy: 'strict-origin-when-cross-origin' })
        .then((r) => r.json())
        .then((r) => {
          if (r.status === 'OK') return { pano: r.pano_id, date: r.date, x: (r.location.lng - origin.lon) * kLon, z: (origin.lat - r.location.lat) * K_LAT };
          if (r.status === 'REQUEST_DENIED') { // the key is wrong or not allowed on this address: leave it
            console.warn('Street View is off:', r.error_message || r.status);
            token = null;
            set(false);
          }
          if (r.status !== 'ZERO_RESULTS') known.delete(cell);
          return null;
        })
        .catch(() => { known.delete(cell); return null; }));
    }
    return known.get(cell);
  }

  /** Put a view in the panel. The old one stays until the new one has loaded. */
  function show(next) {
    view = next;
    const query = new URLSearchParams({ key: token, pano: next.pano, heading: next.heading.toFixed(1), pitch: next.pitch.toFixed(1), fov: next.fov.toFixed(0) });
    const frame = el('iframe', 'street-frame', { title: 'Google Street View of this spot', referrerPolicy: 'strict-origin-when-cross-origin', allow: 'fullscreen; accelerometer; gyroscope' });
    frame.addEventListener('load', () => {
      for (const old of [...stage.querySelectorAll('iframe')]) { if (old === frame) break; old.remove(); }
      frame.classList.add('is-in');
    });
    frame.src = `https://www.google.com/maps/embed/v1/streetview?${query}`;
    stage.append(frame);
  }
  function clear() {
    view = null;
    for (const f of stage.querySelectorAll('iframe')) f.remove();
  }

  function layout(on) {
    if (on === shown) return;
    shown = on;
    panel.hidden = !on;
    document.body.classList.toggle('is-street', on);
    if (!on) clear();
    still = STILL; // opened by someone standing still: show it at once
    onLayout();
  }
  function set(on) {
    wanted = on && !!token;
    button.setAttribute('aria-pressed', String(wanted));
    button.classList.toggle('is-on', wanted);
    layout(wanted && walk.active);
  }

  Promise.resolve(key).then((k) => { token = k || null; }).catch(() => {});

  return {
    button,
    /** The part of the window the map has: beside the panel, or under it on an upright phone. */
    room() {
      const W = window.innerWidth, H = window.innerHeight;
      const right = shown && (W > 720 || W > H) ? Math.round(W / 2) : 0;
      const top = shown && !right ? Math.max(244, Math.round(H * 0.42)) : 0;
      if (right !== laid.right || top !== laid.top) {
        laid = { right, top };
        document.body.style.setProperty('--street-right', `${right}px`);
        document.body.style.setProperty('--street-top', `${top}px`);
      }
      return { x: 0, y: top, w: W - right, h: H - top };
    },
    update(dt) {
      if (!token) { button.hidden = true; return; }
      if (wanted && !walk.active && !indoors()) set(false); // the walk is over
      layout(wanted && walk.active);
      if (!walk.active) { pose = null; return; }
      const p = walk.pose();
      const low = p.y - terrain.heightAt(p.x, p.z) < EYE_MAX;
      if (low && (!asked || Math.hypot(p.x - asked.x, p.z - asked.z) > STEP)) {
        const spot = (asked = { x: p.x, z: p.z });
        ask(p.x, p.z).then((v) => {
          if (asked !== spot) return; // walked on since
          here = v && walk.sees(v.x, v.z) ? v : null;
          pose = null;
        });
      }
      button.hidden = !wanted && !(here && low);
      if (!shown) return;

      const heading = (720 - deg(p.yaw)) % 360, pitch = THREE.MathUtils.clamp(deg(p.pitch), -60, 60);
      const moving = !pose || Math.hypot(p.x - pose.x, p.z - pose.z) > 0.05 || turned(heading, pose.heading) > 0.5 || Math.abs(pitch - pose.pitch) > 0.5;
      if (moving) { pose = { x: p.x, z: p.z, heading, pitch }; if (view || !none.hidden) still = 0; } else still += dt;
      if (still < STILL) return;
      none.hidden = !!here;
      about.textContent = here ? [taken(here.date), `${Math.max(1, Math.round(Math.hypot(here.x - p.x, here.z - p.z)))} m away`].filter(Boolean).join(', ') : '';
      if (!here) { if (view) clear(); return; }
      if (view && view.pano === here.pano && turned(view.heading, heading) < 8 && Math.abs(view.pitch - pitch) < 8) return;
      // the same width of view as the map beside it
      const fov = deg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect));
      show({ pano: here.pano, heading, pitch, fov: THREE.MathUtils.clamp(fov, 10, 100) });
    },
  };
}
