// The panel, search, floor picker and map buttons. Plain DOM.

const el = (tag, props = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c) node.appendChild(c);
  return node;
};

const ICON = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  // the compass rose: the whole dial turns, so N always points to north on screen
  compass: '<svg viewBox="0 0 64 64"><g class="dial">'
    + '<g stroke="#b9c4d4" stroke-width="1.6" stroke-linecap="round"><path d="M32 6.5v4M32 53.5v4M6.5 32h4M53.5 32h4"/><path d="m14 14 2.6 2.6M50 14l-2.6 2.6M14 50l2.6-2.6M50 50l-2.6-2.6" stroke-width="1.1"/></g>'
    + '<path d="M32 19.5 37 32H27z" fill="#1f6feb"/><path d="M32 44.5 37 32H27z" fill="#c3ccd9"/><circle cx="32" cy="32" r="2.1" fill="#fff"/>'
    + '<text x="32" y="17.2" text-anchor="middle" font-size="10" font-weight="800" fill="#1f6feb">N</text>'
    + '<text x="32" y="54" text-anchor="middle" font-size="7.5" font-weight="700" fill="#5d6f88">S</text>'
    + '<text x="51.5" y="34.7" text-anchor="middle" font-size="7.5" font-weight="700" fill="#5d6f88">E</text>'
    + '<text x="12.5" y="34.7" text-anchor="middle" font-size="7.5" font-weight="700" fill="#5d6f88">W</text>'
    + '</g></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  walk: '<svg viewBox="0 0 24 24"><circle cx="13" cy="4.5" r="2" fill="currentColor"/><path d="m9.5 21 2-6-2.5-2.5 1-5 3 .5 2 3 3 1M11.5 12.5l3 2.5.5 6M7 10.5l3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  unlock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 6.6-1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.5 12 5.5l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v13M6 12.5l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M19 12H6M11.5 6 5.5 12l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M5 12h13M12.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  rise: '<svg viewBox="0 0 24 24"><path d="m6 14 6-6 6 6M6 19h12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  sink: '<svg viewBox="0 0 24 24"><path d="m6 10 6 6 6-6M6 5h12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  outside: '<svg viewBox="0 0 24 24"><path d="M4 20V9l8-5 8 5v11M9.5 20v-6h5v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  door: '<svg viewBox="0 0 24 24"><path d="M6 21V4.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V21M3.5 21h17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14.5" cy="12.5" r="1.2" fill="currentColor"/></svg>',
  settings: '<svg viewBox="0 0 24 24"><path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
  layers: '<svg viewBox="0 0 24 24"><path d="m12 4 8 4.5-8 4.5-8-4.5zM4 13l8 4.5 8-4.5M4 17l8 4.5 8-4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

export function createUI(root, campus, actions) {
  const byId = new Map(campus.buildings.map((b) => [b.id, b]));
  const floorLabel = (b, f) => b.floors[f]?.name || '';

  // ---- panel
  const search = el('input', { class: 'search-input', type: 'search', placeholder: 'Search rooms and places', 'aria-label': 'Search rooms and places', autocomplete: 'off', spellcheck: 'false' });
  const results = el('ul', { class: 'results', role: 'listbox' });
  const body = el('div', { class: 'panel-body' });
  const panel = el('aside', { class: 'panel' }, [
    el('header', { class: 'panel-head' }, [
      el('h1', { text: 'TUS Athlone Campus' }),
      el('label', { class: 'search' }, [el('span', { class: 'search-icon', html: ICON.search }), search]),
    ]),
    results,
    body,
  ]);
  root.appendChild(panel);

  // ---- map buttons
  // the compass sits at the top of the map, on the map and on foot
  const compass = el('button', { class: 'compass', type: 'button', title: 'Face north', 'aria-label': 'Compass: face north', html: ICON.compass, onclick: () => actions.north() });
  root.appendChild(compass);
  const dial = compass.querySelector('.dial');
  const tilt = el('button', { class: 'map-btn tilt', type: 'button', title: 'Switch between 2D and 3D', text: '2D', onclick: () => actions.tilt() });
  const floorSwitch = el('div', { class: 'floor-switch', role: 'group', 'aria-label': 'Floor' });
  root.appendChild(floorSwitch);
  const hud = el('div', { class: 'walk-hud' });
  root.appendChild(hud);
  // settings: which of the other buildings are drawn in 3D
  const settings = el('div', { class: 'settings', role: 'dialog', 'aria-label': 'Settings' });
  root.appendChild(settings);
  const settingsBtn = el('button', { class: 'map-btn settings-btn', type: 'button', title: 'Settings', 'aria-label': 'Settings', 'aria-expanded': 'false', html: ICON.settings, onclick: () => toggleSettings() });
  function renderSettings() {
    const row = (b, fixed) => {
      const input = el('input', { type: 'checkbox', class: 'switch-input' });
      input.checked = fixed || actions.isShown(b.id);
      input.disabled = fixed;
      input.addEventListener('change', () => actions.setShown(b.id, input.checked));
      return el('label', { class: `switch ${fixed ? 'is-fixed' : ''}` }, [el('span', { class: 'switch-name', text: b.name }), input, el('span', { class: 'switch-track' })]);
    };
    settings.replaceChildren(
      el('div', { class: 'settings-head' }, [
        el('h2', { text: 'Buildings in 3D' }),
        el('button', { type: 'button', class: 'hud-exit', title: 'Close', 'aria-label': 'Close', html: ICON.close, onclick: () => toggleSettings(false) }),
      ]),
      el('div', { class: 'switches' }, [...campus.buildings.filter((b) => b.featured).map((b) => row(b, true)), ...campus.buildings.filter((b) => !b.featured).map((b) => row(b, false))]),
    );
  }
  function toggleSettings(open = !settings.classList.contains('is-open')) {
    if (open) renderSettings();
    settings.classList.toggle('is-open', open);
    settingsBtn.setAttribute('aria-expanded', String(open));
  }
  document.addEventListener('pointerdown', (e) => { if (settings.classList.contains('is-open') && !settings.contains(e.target) && !settingsBtn.contains(e.target)) toggleSettings(false); });
  root.appendChild(el('div', { class: 'map-buttons' }, [
    settingsBtn,
    el('button', { class: 'map-btn walk-btn', type: 'button', title: 'Walk through', 'aria-label': 'Walk through', html: ICON.walk, onclick: () => actions.startWalk() }),
    tilt,
    el('button', { class: 'map-btn zoom-btn', type: 'button', title: 'Zoom in', 'aria-label': 'Zoom in', html: ICON.plus, onclick: () => actions.zoom(0.7) }),
    el('button', { class: 'map-btn zoom-btn', type: 'button', title: 'Zoom out', 'aria-label': 'Zoom out', html: ICON.minus, onclick: () => actions.zoom(1.4) }),
  ]));

  root.appendChild(el('p', { class: 'credit', html: 'Floor plans from the TUS Athlone Campus map on Mappedin. Surroundings &copy; OpenStreetMap contributors. Ground levels contain Irish Public Sector Data (Geological Survey Ireland &amp; the Office of Public Works), CC BY 4.0.' }));

  // ---- search
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const index = campus.places.map((p) => ({ ...p, key: norm(p.n) }));
  let matches = [];
  let cursor = -1;
  function runSearch() {
    const q = norm(search.value);
    results.replaceChildren();
    cursor = -1;
    if (!q) { matches = []; panel.classList.remove('is-searching'); return; }
    const starts = [], contains = [];
    for (const p of index) {
      if (p.key.startsWith(q) || p.key.split(' ').some((w) => w.startsWith(q))) starts.push(p);
      else if (p.key.includes(q)) contains.push(p);
    }
    for (const b of campus.buildings) if (norm(b.name).includes(q)) starts.unshift({ n: b.name, b: b.id, f: null, building: true });
    matches = [...starts, ...contains].slice(0, 40);
    panel.classList.add('is-searching');
    if (!matches.length) { results.appendChild(el('li', { class: 'result-empty', text: 'Nothing found' })); return; }
    matches.forEach((p, i) => {
      const b = p.b ? byId.get(p.b) : null;
      const where = p.building ? 'Building' : b ? `${b.name}, ${floorLabel(b, p.f)}` : 'Outdoors';
      results.appendChild(el('li', { role: 'option' }, el('button', { type: 'button', class: 'result', onclick: () => choose(i) }, [
        el('span', { class: 'result-name', text: p.n }),
        el('span', { class: 'result-where', text: where }),
      ])));
    });
  }
  function choose(i) {
    const p = matches[i];
    if (!p) return;
    search.value = '';
    runSearch();
    search.blur();
    if (p.building) actions.selectBuilding(p.b);
    else actions.selectPlace(p);
  }
  search.addEventListener('input', runSearch);
  search.addEventListener('keydown', (e) => {
    const items = results.querySelectorAll('.result');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      cursor = Math.max(0, Math.min(items.length - 1, cursor + (e.key === 'ArrowDown' ? 1 : -1)));
      items.forEach((it, i) => it.classList.toggle('is-cursor', i === cursor));
      items[cursor]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') choose(Math.max(0, cursor));
    else if (e.key === 'Escape') { search.value = ''; runSearch(); search.blur(); }
  });

  // ---- body
  function renderCampus() {
    const featured = campus.buildings.filter((b) => b.featured);
    const rest = campus.buildings.filter((b) => !b.featured);
    const item = (b) => el('li', {}, el('button', { type: 'button', class: 'building', onclick: () => actions.selectBuilding(b.id) }, [
      el('span', { class: 'building-name', text: b.name }),
      el('span', { class: 'building-floors', text: `${b.floors.length} ${b.floors.length === 1 ? 'floor' : 'floors'}` }),
    ]));
    body.replaceChildren(
      ...(actions.extra?.() || [el('button', { type: 'button', class: 'walk-start', onclick: () => actions.startWalk() }, [el('span', { html: ICON.walk }), el('span', { text: 'Walk through' })])]),
      el('h2', { text: 'Buildings' }),
      el('ul', { class: 'buildings' }, featured.map(item)),
      el('ul', { class: 'buildings buildings-rest' }, rest.map(item)),
    );
  }

  function renderBuilding(state) {
    const b = byId.get(state.building);
    const nameOf = (space) => actions.roomName?.(b.id, space) || space.n;
    const children = [
      el('button', { type: 'button', class: 'back', onclick: () => actions.selectBuilding(null) }, [el('span', { html: ICON.back }), el('span', { text: 'Campus' })]),
      el('h2', { class: 'building-title', text: b.name }),
      el('p', { class: 'building-floor', text: state.explode ? 'All floors' : state.floor == null ? 'Outside' : floorLabel(b, state.floor) }),
    ];
    if (actions.canWalkInside(b.id)) children.push(el('button', { type: 'button', class: 'walk-start walk-inside', onclick: () => actions.startInside(state.floor != null && !state.explode ? { floor: state.floor } : undefined) }, [el('span', { html: ICON.door }), el('span', { text: 'Walk inside' })]));
    if (state.room) {
      const place = campus.places.find((p) => p.s === state.room.id);
      children.push(el('section', { class: 'room' }, [
        el('button', { type: 'button', class: 'room-close', 'aria-label': 'Close', html: ICON.close, onclick: () => actions.selectRoom(null) }),
        el('h3', { text: nameOf(state.room) || 'Room' }),
        el('p', { class: 'room-where', text: `${b.name}, ${floorLabel(b, state.floor)}` }),
        place?.cat ? el('p', { class: 'room-cat', text: place.cat }) : null,
        place?.d ? el('p', { class: 'room-desc', text: place.d }) : null,
        el('p', { class: 'room-area', text: `About ${state.room.a} m²` }),
        actions.roomExtra?.(b.id, state.floor, state.room),
      ]));
    } else if (state.floor != null && !state.explode) {
      const named = b.floors[state.floor].spaces.filter((s) => s.n && s.k !== 'bath').sort((x, y) => x.n.localeCompare(y.n, 'en', { numeric: true }));
      const seen = new Set();
      const list = named.filter((s) => (seen.has(s.n) ? false : seen.add(s.n)));
      children.push(el('h3', { class: 'rooms-title', text: `Rooms on ${floorLabel(b, state.floor)}` }));
      children.push(el('ul', { class: 'rooms' }, list.map((s) => el('li', {}, el('button', { type: 'button', class: 'room-link', text: nameOf(s), onclick: () => actions.selectRoom(s) })))));
    }
    body.replaceChildren(...children);
  }

  // The numbered floor switch on the map: G, 1, 2, with Outside below and All above.
  const floorCode = (f) => (f.level === 0 ? 'G' : String(f.level));
  function renderFloorSwitch(state) {
    floorSwitch.replaceChildren();
    floorSwitch.classList.toggle('is-on', !!state.building);
    if (!state.building) return;
    const b = byId.get(state.building);
    const btn = (content, pressed, title, onclick, cls = '') => {
      const node = el('button', { type: 'button', class: `fs-btn ${cls} ${pressed ? 'is-on' : ''}`, 'aria-pressed': String(pressed), title, 'aria-label': title, onclick });
      if (content.startsWith('<')) node.innerHTML = content; else node.textContent = content;
      return node;
    };
    if (b.floors.length > 1) floorSwitch.appendChild(btn(ICON.layers, !!state.explode, 'All floors', () => actions.setExplode(!state.explode), 'fs-icon'));
    b.floors.map((f, i) => btn(floorCode(f), state.floor === i && !state.explode, f.name, () => actions.setFloor(i))).reverse().forEach((n) => floorSwitch.appendChild(n));
    floorSwitch.appendChild(btn(ICON.outside, state.floor == null && !state.explode, 'Outside', () => actions.setFloor(null), 'fs-icon'));
  }

  // Walk-through controls. Buttons act while they are held down.
  function holdButton(name, icon, title) {
    const node = el('button', { type: 'button', class: 'hud-btn', title, 'aria-label': title, html: icon });
    const set = (down) => (e) => { e.preventDefault(); actions.walkHold(name, down); node.classList.toggle('is-held', down); };
    node.addEventListener('pointerdown', set(true));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) node.addEventListener(ev, set(false));
    node.addEventListener('contextmenu', (e) => e.preventDefault());
    return node;
  }
  // the walk outside and the walk inside share the one set of controls: each clears only what it put there
  let hudKey = '', insideKey = '', walkOn = false, insideOn = false;
  function renderWalk(walk) {
    walkOn = walk.active;
    document.body.classList.toggle('is-walking', walkOn || insideOn);
    if (!walk.active) { if (hudKey) hud.replaceChildren(); hudKey = ''; return; }
    const stops = walk.stops;
    const key = `${walk.free}|${stops.map((s) => s.i).join()}`;
    if (key !== hudKey) {
      hudKey = key;
      insideKey = '';
      const lock = el('button', { type: 'button', class: `hud-lock ${walk.free ? 'is-on' : ''}`, 'aria-pressed': String(walk.free), title: walk.free ? 'Free mode is on. Lock to the path' : 'Locked to the path. Turn on free mode', onclick: () => actions.setFree(!walk.free) }, [
        el('span', { html: walk.free ? ICON.unlock : ICON.lock }),
        el('span', { text: 'Free mode' }),
      ]);
      hud.replaceChildren(
        el('div', { class: 'hud-top' }, [
          el('strong', { class: 'hud-label' }),
          el('button', { type: 'button', class: 'hud-exit', title: 'Leave the walk through', 'aria-label': 'Leave the walk through', html: ICON.close, onclick: () => actions.stopWalk() }),
        ]),
        el('div', { class: 'hud-row' }, [
          holdButton('left', ICON.left, 'Turn left'),
          holdButton('fwd', ICON.up, 'Forward'),
          holdButton('back', ICON.down, 'Back'),
          holdButton('right', ICON.right, 'Turn right'),
          walk.free ? holdButton('up', ICON.rise, 'Up') : null,
          walk.free ? holdButton('down', ICON.sink, 'Down') : null,
          lock,
        ]),
        el('div', { class: 'hud-stops' }, stops.map((s) => el('button', { type: 'button', class: 'hud-stop', text: s.name, onclick: () => actions.walkJump(s.i) }))),
      );
    }
    hud.querySelector('.hud-label').textContent = walk.label;
  }

  // Inside a building: where the walker is, the lift buttons and a small plan.
  function renderInside(inside) {
    insideOn = inside.active;
    document.body.classList.toggle('is-walking', walkOn || insideOn);
    document.body.classList.toggle('is-inside', inside.active);
    if (!inside.active) { if (insideKey) hud.replaceChildren(); insideKey = ''; inside.map.remove(); return; }
    if (insideKey !== inside.id) {
      insideKey = inside.id;
      hudKey = '';
      hud.replaceChildren(
        el('div', { class: 'hud-top' }, [
          el('div', { class: 'hud-where' }, [el('strong', { class: 'hud-label' }), el('span', { class: 'hud-place' })]),
          el('button', { type: 'button', class: 'hud-exit', title: 'Leave the building', 'aria-label': 'Leave the building', html: ICON.close, onclick: () => actions.stopInside() }),
        ]),
        el('div', { class: 'hud-row' }, [
          holdButton('left', ICON.left, 'Turn left'),
          holdButton('fwd', ICON.up, 'Forward'),
          holdButton('back', ICON.down, 'Back'),
          holdButton('right', ICON.right, 'Turn right'),
          el('div', { class: 'hud-floors', role: 'group', 'aria-label': 'Take the lift' }, inside.floors.map((f, i) => el('button', { type: 'button', class: 'hud-floor', text: f.code, title: `Lift to ${f.name}`, 'aria-label': `Lift to ${f.name}`, 'data-floor': String(i), onclick: () => actions.insideFloor(i) }))),
        ]),
      );
      root.appendChild(inside.map);
    }
    hud.querySelector('.hud-label').textContent = inside.floorName;
    hud.querySelector('.hud-place').textContent = inside.place;
    for (const b of hud.querySelectorAll('.hud-floor')) b.classList.toggle('is-on', Number(b.dataset.floor) === inside.floor);
  }

  return {
    renderInside,
    render(state) {
      if (state.building) renderBuilding(state); else renderCampus();
      panel.classList.toggle('has-building', !!state.building);
      renderFloorSwitch(state);
    },
    renderWalk,
    setCompass(azimuth, flat) {
      dial.style.transform = `rotate(${azimuth}rad)`;
      if (flat != null) tilt.textContent = flat ? '3D' : '2D';
    },
    hide() { root.classList.add('ui-hidden'); },
  };
}
