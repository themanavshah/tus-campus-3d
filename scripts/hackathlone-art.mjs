// Makes the pictures the HackAthlone version hangs up: the real posters and room
// signs, plus banners, flags, desk cloths and screens drawn here in the brand.
//
//   node scripts/hackathlone-art.mjs [folder]
//
// `folder` is the HackAthlone workspace with one-pagers/, decks/ and web/ in it
// (the folder above this one by default). Run it again when the artwork changes.
// Out come public/hackathlone/*.webp, atlas.json (where each picture sits on
// which sheet) and photos/ (the cards in the panel).

import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(process.argv[2] || join(here, '../..'));
const out = join(here, '../public/hackathlone');
const tmp = mkdtempSync(join(tmpdir(), 'hackathlone-art-'));
mkdirSync(join(out, 'photos'), { recursive: true });

const url = (p) => {
  const full = join(root, p);
  if (!existsSync(full)) throw new Error(`missing: ${p}`);
  return pathToFileURL(full).href;
};
const FINAL = 'one-pagers/final', KIT = 'one-pagers/src/kit', GALLERY = 'web/public/gallery/2026';

// ------------------------------------------------------------------ the slides on the screens
const DECK = 'decks/opening-ceremony/SpaceApps_Athlone_2026_opening_ceremony.pdf';
const slide = (page) => {
  execFileSync('pdftoppm', ['-png', '-r', '60', '-f', String(page), '-l', String(page), '-singlefile', join(root, DECK), join(tmp, `slide-${page}`)]);
  return pathToFileURL(join(tmp, `slide-${page}.png`)).href;
};

// ------------------------------------------------------------------ pieces
const img = (src, fit = 'cover') => `<img src="${src}" style="width:100%;height:100%;object-fit:${fit};display:block">`;
const HACK = `<img class="hack" src="${url(`${KIT}/logos/same-margin/HackAthlone-Logo-DarkBg.svg`)}">`;
const HACK_L = `<img class="hack" src="${url(`${KIT}/logos/same-margin/HackAthlone-Logo-LightBg.svg`)}">`;
const APPS = `<img class="apps" src="${url(`${KIT}/logos/same-margin/NASA-Space-Apps-Athlone-Long-DarkBg.svg`)}">`;
const APPS_L = `<img class="apps" src="${url(`${KIT}/logos/same-margin/NASA-Space-Apps-Athlone-Long-LightBg.svg`)}">`;
const TUS = `<img class="tus" src="${url(`${KIT}/partners/tus.svg`)}">`;
const XR4U = `<img class="xr4u" src="${url(`${KIT}/partners/xr4u.svg`)}">`;
const ORBIT = `<svg class="orbit" viewBox="0 0 460 300"><g fill="none" transform="rotate(-14 230 150)"><ellipse cx="230" cy="150" rx="215" ry="78" stroke="#5f8bd2" stroke-width="3"/><ellipse cx="230" cy="150" rx="170" ry="56" stroke="#9db9e6" stroke-width="3" stroke-dasharray="10 9"/><ellipse cx="230" cy="150" rx="112" ry="36" stroke="#d3e1f6" stroke-width="3"/></g><circle cx="252" cy="138" r="36" fill="#ff883e"/><circle cx="252" cy="138" r="46" fill="none" stroke="#ffb88a" stroke-width="3"/><circle cx="74" cy="186" r="10" fill="#eafe07"/></svg>`;
const icon = (name) => `<img class="icon" src="${url(`${KIT}/icons/${name}.svg`)}">`;

/** A solid foot with battlements along its top, across the width of a piece. */
const WALL = (n = 9, color = '#002f78') => {
  const teeth = [];
  for (let i = 0; i < n; i++) teeth.push(`<rect x="${(i * 200) / n}" y="0" width="${(200 / n) * 0.58}" height="12"/>`);
  return `<svg class="wall" viewBox="0 0 200 30" preserveAspectRatio="none" fill="${color}">${teeth.join('')}<rect x="0" y="11" width="200" height="19"/></svg>`;
};

const tall = (inner, cls = '') => `<div class="p tall ${cls}"><i class="stars"></i>${inner}</div>`;
const cloth = (title, ic) => `<div class="p cloth"><i class="stars"></i>${WALL(15)}<div class="row"><span class="dot">${icon(ic)}</span><b>${title}</b></div></div>`;
const rollup = (title, ic, line = '') => `<div class="p roll"><i class="stars"></i><div class="mark">${HACK}</div><span class="dot">${icon(ic)}</span><b>${title}</b>${line ? `<em>${line}</em>` : ''}${ORBIT}${WALL(5)}</div>`;
const lamp = (dow, num, what) => `<div class="p lamp"><i class="stars"></i><span class="dow">${dow}</span><span class="num">${num}</span><span class="what">${what}</span>${WALL(5)}</div>`;
const flag = (cls, logo) => `<div class="p flag ${cls}"><div class="mark">${logo}</div><b><span>HackAthlone</span></b></div>`;
const hang = (title, ic) => `<div class="p hang"><span class="dot">${icon(ic)}</span><b>${title}</b></div>`;

// the plan for 2027: zone letters over the team tables, signs for the Arena's rooms, the way to it, and a guide to the labs
const letter = (l) => `<div class="p letter"><i class="stars"></i><b>${l}</b></div>`;
const door = (title, line, ic, hex) => `<div class="p door"><div class="logos">${HACK_L}${APPS_L}</div><div class="card" style="background:${hex}"><span class="dot">${icon(ic)}</span><b>${title}</b>${line ? `<em>${line}</em>` : ''}</div>${WALL(17, '#0042a6')}</div>`;
const way = (right) => `<div class="p way ${right ? '' : 'left'}"><i class="stars"></i><div class="logos">${HACK}${APPS}</div><span class="dot">${icon('rocket')}</span><b>Hackathon<br>Venue</b><em>International Arena</em><svg class="arrow" viewBox="0 0 100 60"><path d="${right ? 'M0 20h60V0l40 30-40 30V40H0Z' : 'M100 20H40V0L0 30l40 30V40h60Z'}" fill="#eafe07"/></svg>${WALL(27)}</div>`;
const GUIDE = `<div class="p guide"><i class="stars"></i><div class="logos">${HACK}${APPS}</div><h1>Engineering Building</h1>${[['bed-double', 'Second floor', 'Sleeping areas'], ['flask-conical', 'First floor', 'Labs, mentor room and pantry'], ['wrench', 'Ground floor', 'Control Desk, workspaces, makerspace and workshops']].map(([ic, floor, what]) => `<div class="row"><span class="dot">${icon(ic)}</span><p><b>${floor}</b>${what}</p></div>`).join('')}${WALL(27)}</div>`;
const PLAIN = `<div class="p plain"><i class="stars"></i>${HACK}${APPS}${WALL(31)}</div>`;

const codeLines = () => {
  const c = ['#eafe07', '#9db9e6', '#ff883e', '#7fe0b0', '#d3e1f6'];
  let s = '', seed = 11;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 17; i++) { const ind = Math.floor(r() * 4) * 6; s += `<p style="margin-left:${ind}%">`; for (let k = 0; k < 1 + r() * 3; k++) s += `<u style="width:${6 + r() * 20}%;background:${c[Math.floor(r() * c.length)]}"></u>`; s += '</p>'; }
  return s;
};
const LAPTOPS = {
  'laptop-1': `<div class="p lap code">${codeLines()}</div>`,
  'laptop-2': `<div class="p lap map"><svg viewBox="0 0 160 100" preserveAspectRatio="none"><rect width="160" height="100" fill="#0b2b5c"/><path d="M0 30 30 18 58 34 70 22 104 30 130 14 160 24V70L132 62 108 80 76 66 48 84 20 70 0 80Z" fill="#2f8f6b"/><path d="M30 40 60 48 74 38 100 48 124 40 120 58 88 62 60 70 34 60Z" fill="#8fce6f"/><circle cx="64" cy="52" r="5" fill="#ff883e"/><circle cx="104" cy="44" r="4" fill="#eafe07"/><rect x="112" y="6" width="42" height="26" rx="3" fill="#fff"/><path d="M117 26 126 18 134 22 148 11" stroke="#0042a6" stroke-width="2.4" fill="none"/></svg></div>`,
  'laptop-3': `<div class="p lap chart"><svg viewBox="0 0 160 100" preserveAspectRatio="none"><rect width="160" height="100" fill="#fff"/><rect width="160" height="14" fill="#0042a6"/>${[30, 52, 41, 66, 58, 74].map((h, i) => `<rect x="${14 + i * 15}" y="${90 - h}" width="10" height="${h}" fill="${i === 5 ? '#ff883e' : '#4c86d8'}"/>`).join('')}<circle cx="130" cy="52" r="20" fill="none" stroke="#d3e1f6" stroke-width="9"/><path d="M130 32a20 20 0 0 1 17 30" fill="none" stroke="#0042a6" stroke-width="9"/></svg></div>`,
  'laptop-4': `<div class="p lap slides"><div>${HACK}</div></div>`,
};
const note = (x, y, c, r) => `<i class="note" style="left:${x}%;top:${y}%;background:${c};transform:rotate(${r}deg)"><s></s><s></s><s style="width:46%"></s></i>`;
const N = ['#fff27a', '#9fd8ff', '#ffc59a', '#b9f0c8'];
const BOARD_1 = `<div class="p board"><b>Problem</b><b style="left:37%">Idea</b><b style="left:69%">Build</b><span style="left:34%"></span><span style="left:66%"></span>${[[4, 20, 0, -3], [18, 24, 0, 2], [5, 50, 1, 2], [19, 56, 0, -2], [37, 20, 1, 2], [51, 26, 2, -3], [38, 52, 3, -2], [69, 22, 2, 2], [83, 28, 3, -2], [70, 55, 1, 3], [84, 60, 2, -2]].map(([x, y, c, r]) => note(x, y, N[c], r)).join('')}</div>`;
const BOARD_2 = `<div class="p board"><svg viewBox="0 0 300 200"><g fill="none" stroke="#0042a6" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><rect x="22" y="36" width="62" height="38" rx="5"/><rect x="118" y="36" width="62" height="38" rx="5"/><rect x="216" y="36" width="62" height="38" rx="5"/><path d="M86 55h28M106 49l8 6-8 6M182 55h30M204 49l8 6-8 6M149 76v30M143 98l6 8 6-8"/><ellipse cx="149" cy="134" rx="46" ry="24"/><path d="M36 150c14-30 26 10 40-18M36 168h44M220 110l40 60M220 170l40-60" stroke="#d1462f"/><circle cx="240" cy="140" r="36" stroke="#d1462f"/></g></svg></div>`;

/** A photo of the gallery by its name, whichever day it is filed under. */
const shot = (name, size) => {
  const day = ['day-1', 'day-2', 'day-3'].find((d) => existsSync(join(root, GALLERY, d, `${name}-${size}.webp`)));
  if (!day) throw new Error(`no photo called ${name}`);
  return join(GALLERY, day, `${name}-${size}.webp`);
};
const photo = (name) => img(url(shot(name, 'large')));
const WALL_PHOTOS = ['dsc06090', 'dscf2851', 'dsc06230', 'img-6576', 'img-6498', 'dsc06399', 'img-6737', 'dsc06357', 'img-6546', 'dsc06296', 'dsc06710', 'img-7976'];

// ------------------------------------------------------------------ the sheets: [name, width, height, html]
const SIGNS = ['control-desk', 'atrium-u', 'U103', 'U104', 'U105', 'V103', 'V105', 'W106', 'W108', 'X103', 'Y103', 'atrium-y', 'Z104', 'Z105', 'V203', 'V206', 'V207', 'W202', 'W203', 'W205', 'W207', 'X203', 'X205', 'X206', 'X207', 'Y202', 'Y203', 'Y206', 'Y207', 'V305', 'V306', 'Y305', 'Y306'];
const nth = (base, i) => `${base}${i ? `_${i + 1}` : ''}.png`;
const VENUE = `${FINAL}/venue-posters`;
const SHEETS = {
  signs: {
    w: 2048, h: 2048,
    items: [
      ...SIGNS.map((n, i) => [`sign-${n}`, 240, 340, img(url(`${FINAL}/room-signs/${nth('hackathlone_2026_room_signs', i)}`))]),
      ['dir-registration-right', 420, 297, img(url(`${FINAL}/direction-signs/hackathlone_2026_direction_signs_a3.png`))],
      ['dir-registration-left', 420, 297, img(url(`${FINAL}/direction-signs/hackathlone_2026_direction_signs_a3_2.png`))],
      ['dir-engineering-right', 420, 297, img(url(`${FINAL}/direction-signs/hackathlone_2026_direction_signs_a3_3.png`))],
      ['dir-engineering-left', 420, 297, img(url(`${FINAL}/direction-signs/hackathlone_2026_direction_signs_a3_4.png`))],
      ...Array.from({ length: 84 }, (_, i) => [`team-${i + 1}`, 84, 54, `<div class="p number ${i % 2 ? 'white' : ''}">${i + 1}</div>`]),
    ],
  },
  posters: {
    w: 2048, h: 2048,
    items: [
      ['standee-top', 474, 670, img(url(`${VENUE}/hackathlone_2026_standee_2x_a0.png`))],
      ['standee-bottom', 474, 670, img(url(`${VENUE}/hackathlone_2026_standee_2x_a0_2.png`))],
      ['mentors', 474, 670, img(url(`${VENUE}/hackathlone_2026_mentors_a0_v2.png`))],
      ['prizes', 474, 670, img(url(`${VENUE}/hackathlone_2026_prizes_a0.png`))],
      ['welcome', 474, 670, img(url(`${VENUE}/hackathlone_2026_venue_welcome_a3.png`))],
      ['schedule', 474, 670, img(url(`${VENUE}/hackathlone_2026_venue_schedule_a3.png`))],
      ['help', 474, 670, img(url(`${VENUE}/hackathlone_2026_venue_help_a3.png`))],
      ['challenges', 474, 670, img(url(`${FINAL}/hackathlone_2026_challenges_poster.png`))],
      ['map', 946, 669, img(url(`${FINAL}/hackathlone_2026_venue_map_a0.png`))],
      ['cloth-registration', 520, 160, cloth('Registration Check-in', 'id-card')],
      ['cloth-control', 520, 160, cloth('Control Desk', 'circle-help')],
      ['cloth-mentors', 520, 160, cloth('Mentors', 'users')],
      ['cloth-help', 520, 160, cloth('Help', 'life-buoy')],
      ['cloth-tech', 520, 160, cloth('Tech support', 'wrench')],
      ['cloth-aid', 520, 160, cloth('First aid', 'hand-helping')],
      ['cloth-food', 520, 160, cloth('Food', 'utensils')],
      ['cloth-volunteers', 520, 160, cloth('Volunteers', 'shirt')],
    ],
  },
  walls: {
    w: 2048, h: 2048,
    items: [
      ...Array.from({ length: 14 }, (_, i) => [`challenge-${i + 1}`, 498, 352, img(url(`${FINAL}/challenges-a2/${nth('hackathlone_2026_challenges_a2', i)}`))]),
      ['laptop-1', 240, 150, LAPTOPS['laptop-1']], ['laptop-2', 240, 150, LAPTOPS['laptop-2']],
      ['laptop-3', 240, 150, LAPTOPS['laptop-3']], ['laptop-4', 240, 150, LAPTOPS['laptop-4']],
      ['board-1', 496, 331, BOARD_1], ['board-2', 496, 331, BOARD_2],
      ...WALL_PHOTOS.map((p, i) => [`photo-${i + 1}`, 280, 187, photo(p)]),
    ],
  },
  screens: {
    w: 2048, h: 2048,
    items: [
      ['slide-title', 1000, 563, img(slide(1))], ['slide-schedule', 1000, 563, img(slide(8))],
      ['slide-pitch', 1000, 563, img(slide(38))], ['slide-prizes', 1000, 563, img(slide(35))],
      ['roll-registration', 290, 682, rollup('Registration Check-in', 'id-card')],
      ['roll-control', 290, 682, rollup('Control Desk', 'circle-help')],
      ['roll-mentor', 290, 682, rollup('Mentor Room', 'users')],
      ['roll-hosts', 290, 682, `<div class="p roll white"><div class="mark">${HACK_L}</div><small>Hosted by</small><div class="hosts">${TUS}${XR4U}</div><div class="apps-row">${APPS_L}</div>${WALL(5, '#0042a6')}</div>`],
      ['backdrop', 700, 420, `<div class="p backdrop"><div class="pair">${APPS}<span>x</span>${TUS}</div><h1><em>HackAthlone</em></h1><p><strong>NASA</strong> International Space Apps Challenge</p></div>`],
      ['hang-registration', 340, 128, hang('Registration', 'id-card')],
      ['hang-control', 340, 128, hang('Control Desk', 'circle-help')],
    ],
  },
  plan: {
    w: 2048, h: 1536,
    items: [
      ['slide-plain', 1000, 563, PLAIN],
      ['guide', 900, 563, GUIDE],
      ...[...'ABCDEFGH'].map((l) => [`letter-${l}`, 240, 240, letter(l)]),
      ['door-showers', 240, 340, door('Showers', 'Changing rooms', 'door-open', '#a3d4dc')],
      ['door-aid', 240, 340, door('First Aid', 'Medical Room', 'hand-helping', '#ff9d7a')],
      ['door-stores', 240, 340, door('Stores', 'Merch, kit and food', 'shirt', '#ffd97a')],
      ['door-control', 240, 340, door('Event Control', 'Operations, radios, IT and live stream', 'monitor', '#b9c9ee')],
      ['door-mentors', 240, 340, door('Mentor Room', '', 'users', '#7fc9b8')],
      ['door-workshops', 240, 340, door('Workshops', '', 'presentation', '#c9e07d')],
      ['dir-arena-right', 420, 297, way(true)], ['dir-arena-left', 420, 297, way(false)],
      ['cloth-support', 520, 160, cloth('Support desk', 'life-buoy')],
      ['cloth-snacks', 520, 160, cloth('Snacks and drinks', 'coffee')],
      ['cloth-partners', 520, 160, cloth('Partners', 'building-2')],
    ],
  },
  outside: {
    w: 2048, h: 2048,
    items: [
      ['facade-blue', 500, 1000, tall(`<div class="mark">${HACK}</div>${ORBIT}<div class="words"><b>HackAthlone</b><em>NASA Space Apps Challenge Athlone</em></div>${WALL(5)}`, 'blue')],
      ['facade-white', 500, 1000, tall(`<div class="mark big">${HACK_L}</div><div class="words ink"><em>NASA Space Apps Challenge Athlone</em></div>${WALL(5, '#0042a6')}`, 'white')],
      ['flag-blue', 190, 760, flag('blue', HACK)], ['flag-white', 190, 760, flag('white', HACK_L)], ['flag-black', 190, 760, flag('black', HACK)],
      ['lamp-fri', 240, 560, lamp('Fri', '13', 'Team formation')], ['lamp-sat', 240, 560, lamp('Sat', '14', 'Build day')], ['lamp-sun', 240, 560, lamp('Sun', '15', 'Pitch day')],
      ['wide', 1180, 295, `<div class="p wide"><i class="stars"></i>${WALL(27)}<div class="mark">${HACK}</div><b>HackAthlone<em>NASA Space Apps Challenge Athlone</em></b></div>`],
      ['arch', 1180, 210, `<div class="p arch"><i class="stars"></i><div class="mark">${HACK}</div><b>Welcome to HackAthlone</b></div>`],
      ['truck', 620, 150, '<div class="p truck"><b>Food truck</b></div>'],
      ['arrow', 250, 250, '<div class="p arrow"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#0042a6"/><path d="M50 18 78 48H61v34H39V48H22Z" fill="#eafe07"/></svg></div>'],
    ],
  },
};

const CSS = `
@font-face { font-family: Overpass; src: url(${url(`${KIT}/fonts/Overpass-Variable.ttf`)}); font-weight: 100 900; }
@font-face { font-family: Inter; src: url(${url(`${KIT}/fonts/Inter-Variable.ttf`)}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; padding: 0; }
body { position: relative; overflow: hidden; background: #0042a6; }
.cell { position: absolute; overflow: hidden; container-type: size; }
.cell.bleed { filter: none; }
.p { position: relative; width: 100cqw; height: 100cqh; overflow: hidden; background: #0042a6; color: #fff; font-family: Overpass; }
.p img { display: block; }
.stars { position: absolute; inset: 0; background: url(${url(`${KIT}/stars.svg`)}) center/ max(100cqw, 133cqh) auto; }
.wall { position: absolute; left: 0; bottom: -1px; width: 100%; }
.dot { display: grid; place-items: center; border-radius: 50%; background: #eafe07; flex: none; }
.icon { filter: brightness(0); }
/* desk cloths */
.cloth .wall { height: 26cqh; }
.cloth .row { position: absolute; left: 6cqw; right: 4cqw; top: 8cqh; height: 66cqh; display: flex; align-items: center; gap: 4cqw; }
.cloth .dot { width: 44cqh; height: 44cqh; } .cloth .icon { width: 24cqh; }
.cloth b { font: 900 33cqh/0.95 Overpass; letter-spacing: -0.03em; padding-top: 4cqh; }
/* roll-ups */
.roll { padding: 10cqw 9cqw; }
.roll .mark .hack { width: 54cqw; margin-left: -3cqw; }
.roll .dot { width: 25cqw; height: 25cqw; margin-top: 12cqw; position: relative; } .roll .icon { width: 14cqw; }
.roll b { display: block; position: relative; margin-top: 6cqw; font: 900 14.6cqw/1 Overpass; letter-spacing: -0.03em; }
.roll .orbit { position: absolute; width: 120cqw; left: 10cqw; bottom: 24cqw; }
.roll .wall { height: 21cqw; }
.roll.white { background: #fff; color: #111; text-align: center; }
.roll.white .mark .hack { width: 74cqw; margin: 2cqw auto 0; }
.roll.white small { display: block; margin-top: 13cqw; font: 800 8cqw/1 Overpass; color: #444; }
.roll.white .hosts { display: flex; justify-content: center; align-items: center; gap: 7cqw; margin-top: 6cqw; } .roll.white .tus { height: 15cqw; } .roll.white .xr4u { height: 12cqw; }
.roll.white .apps-row { margin-top: 15cqw; } .roll.white .apps { width: 74cqw; margin: 0 auto; }
.roll.white .wall { height: 34cqw; }
/* black backdrop */
.backdrop { background: #0c0d12; text-align: center; }
.backdrop .pair { display: flex; justify-content: center; align-items: center; gap: 4cqw; margin-top: 9cqh; } .backdrop .apps { height: 15cqh; } .backdrop .tus { height: 12cqh; filter: brightness(0) invert(1); } .backdrop .pair span { font: 700 8cqh Overpass; }
.backdrop h1 { font: 900 25cqh/1 Overpass; letter-spacing: -0.03em; color: #eafe07; margin-top: 10cqh; } .backdrop em { font-style: normal; }
.backdrop p { font: 600 7cqh Overpass; margin-top: 2cqh; } .backdrop strong { color: #ff5a43; font-weight: 800; }
.number { display: grid; place-items: center; font: 900 66cqh/1 Overpass; letter-spacing: -0.03em; padding-top: 8cqh; } .number.white { background: #fff; color: #0042a6; }
.hang { display: flex; align-items: center; justify-content: center; gap: 4cqw; } .hang .dot { width: 46cqh; height: 46cqh; } .hang .icon { width: 26cqh; } .hang b { font: 900 31cqh/1 Overpass; letter-spacing: -0.03em; padding-top: 5cqh; }
/* facade banners */
.tall .mark { position: absolute; left: 9cqw; top: 4cqh; } .tall .mark .hack { width: 62cqw; }
.tall .orbit { position: absolute; width: 116cqw; left: -4cqw; top: 25cqh; }
.tall .words { position: absolute; left: 10cqw; right: 8cqw; bottom: 16cqh; }
.tall .words b { display: block; font: 900 14.2cqw/0.95 Overpass; letter-spacing: -0.03em; white-space: nowrap; }
.tall .words em { display: block; margin-top: 1.4cqh; font: 800 8.4cqw/1.15 Overpass; color: #eafe07; }
.tall.blue .wall, .tall.white .wall { height: 12cqh; }
.tall.white { background: #fff; } .tall.white .stars { display: none; }
.tall .mark.big { left: 8cqw; right: 8cqw; top: 9cqh; } .tall .mark.big .hack { width: 84cqw; }
.tall .words.ink em { color: #0042a6; font-size: 11.5cqw; text-align: center; }
.tall .words.ink { bottom: 20cqh; }
/* flags, read up the pole */
.flag .mark { position: absolute; left: 8cqw; right: 8cqw; top: 3.2cqh; } .flag .hack { width: 84cqw; }
.flag b { position: absolute; left: 0; top: 24cqh; width: 100cqw; height: 72cqh; display: grid; place-items: center; }
.flag b span { writing-mode: vertical-rl; transform: rotate(180deg); font: 900 50cqw/1 Overpass; letter-spacing: -0.02em; }
.flag.white { background: #fff; color: #0042a6; } .flag.black { background: #111318; color: #eafe07; }
/* lamp-post banners */
.lamp { text-align: center; background: #0042a6; } .lamp span { position: relative; display: block; }
.lamp .dow { margin-top: 12cqh; font: 900 26cqw/1 Overpass; text-transform: uppercase; letter-spacing: 0.06em; color: #eafe07; }
.lamp .num { font: 900 66cqw/0.95 Overpass; letter-spacing: -0.03em; margin-top: 1cqh; }
.lamp .what { font: 800 12.5cqw/1.1 Overpass; margin-top: 1cqh; } .lamp .wall { height: 18cqh; }
/* long banners */
.wide .wall { height: 24cqh; } .wide .mark { position: absolute; left: 4cqw; top: 10cqh; } .wide .hack { height: 66cqh; }
.wide b { position: absolute; left: 25cqw; top: 12cqh; font: 900 40cqh/1 Overpass; letter-spacing: -0.03em; } .wide em { display: block; font: 800 14.6cqh/1 Overpass; letter-spacing: 0; color: #eafe07; margin-top: -1cqh; padding-left: 0.5cqw; }
.arch { display: flex; align-items: center; justify-content: center; gap: 3cqw; } .arch .hack { height: 78cqh; } .arch b { font: 900 40cqh/1 Overpass; letter-spacing: -0.03em; position: relative; padding-top: 6cqh; white-space: nowrap; }
.truck { background: #1c2250; display: grid; place-items: center start; padding-left: 5cqw; } .truck b { font: 900 60cqh/1 Overpass; letter-spacing: -0.02em; padding-top: 8cqh; color: #f2c46b; }
.arrow { background: #0042a6; }
/* the plan for 2027 */
.letter { display: grid; place-items: center; border: 4cqw solid #fff; } .letter b { position: relative; font: 900 84cqh/1 Overpass; letter-spacing: -0.03em; padding-top: 14cqh; color: #eafe07; }
.logos { position: relative; display: flex; align-items: center; gap: 3cqw; }
.door { background: #fff; color: #111; } .door .logos { justify-content: center; height: 15cqh; } .door .logos .hack { height: 9cqh; } .door .logos .apps { height: 7cqh; }
.door .card { position: absolute; left: 7cqw; right: 7cqw; top: 15cqh; bottom: 14cqh; padding: 8cqw; display: flex; flex-direction: column; justify-content: center; }
.door .dot { width: 22cqw; height: 22cqw; background: #fff; } .door .icon { width: 12cqw; }
.door b { margin-top: 7cqw; font: 900 15cqw/0.98 Overpass; letter-spacing: -0.03em; } .door em { margin-top: 3cqw; font: 700 7cqw/1.15 Overpass; font-style: normal; } .door .wall { height: 11cqh; }
.way { padding: 6cqw 5cqw; } .way .hack { height: 9cqh; } .way .apps { height: 8cqh; } .way .dot { position: relative; width: 12cqh; height: 12cqh; margin-top: 9cqh; } .way .icon { width: 6.4cqh; }
.way b { display: block; position: relative; margin-top: 3cqh; font: 900 13.6cqh/0.94 Overpass; letter-spacing: -0.02em; } .way em { display: block; position: relative; margin-top: 2.4cqh; font: 800 7.6cqh/1 Overpass; color: #eafe07; white-space: nowrap; }
.way svg.arrow { position: absolute; background: none; right: 6cqw; top: 36cqh; width: 29cqw; } .way .wall { height: 15cqh; }
.way.left { padding-left: 45cqw; } .way.left svg.arrow { right: auto; left: 6cqw; }
.guide { padding: 4.4cqw 5cqw; } .guide .hack { height: 10cqh; } .guide .apps { height: 8cqh; } .guide h1 { position: relative; margin: 5cqh 0 4.6cqh; font: 900 13.4cqh/1 Overpass; letter-spacing: -0.03em; }
.guide .row { position: relative; display: flex; align-items: center; gap: 3cqw; margin-bottom: 3.2cqh; } .guide .dot { width: 12.6cqh; height: 12.6cqh; } .guide .icon { width: 7cqh; }
.guide p { font: 700 5.2cqh/1.15 Overpass; white-space: nowrap; } .guide p b { display: block; font: 900 6.4cqh/1.1 Overpass; color: #eafe07; } .guide .wall { height: 12cqh; }
.plain { display: grid; place-items: center; align-content: center; gap: 6cqh; } .plain .hack { position: relative; height: 44cqh; } .plain .apps { position: relative; height: 13cqh; margin-bottom: 8cqh; } .plain .wall { height: 15cqh; }
/* laptops and whiteboards */
.lap.code { background: #111a2c; padding: 5cqh 5cqw; } .lap.code p { display: flex; gap: 2cqw; margin-bottom: 2.1cqh; } .lap.code u { height: 3.1cqh; border-radius: 2cqh; }
.lap svg { width: 100%; height: 100%; display: block; } .lap.slides > div { position: absolute; inset: 0; display: grid; place-items: center; } .lap.slides .hack { height: 78cqh; }
.board { background: #fdfdfb; color: #0042a6; } .board b { position: absolute; left: 4%; top: 5%; font: 800 9cqh/1 Overpass; color: #111; } .board span { position: absolute; top: 5%; bottom: 5%; width: 2px; background: #cfd6e0; }
.board svg { width: 100%; height: 100%; } .note { position: absolute; width: 12.4%; aspect-ratio: 1; padding: 1.6%; } .note s { display: block; height: 10%; margin-bottom: 14%; background: rgba(0,0,0,.45); }
`;

// ------------------------------------------------------------------ draw each sheet
const GAP = 8;
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const atlas = { sheets: {}, art: {} };
for (const [name, sheet] of Object.entries(SHEETS)) {
  // each picture goes as high up the sheet as it fits, over whatever is already there
  const sky = new Array(sheet.w).fill(GAP);
  let used = 0, cells = '';
  for (const [id, w, h, html] of sheet.items) {
    let x = -1, y = Infinity;
    for (let at = GAP; at + w + GAP <= sheet.w; at += 2) {
      let top = 0;
      for (let k = at; k < at + w && top < y; k++) top = Math.max(top, sky[k]);
      if (top < y) { x = at; y = top; }
    }
    if (x < 0 || y + h + GAP > sheet.h) throw new Error(`${name} is full at ${id}`);
    for (let k = Math.max(0, x - GAP); k < Math.min(sheet.w, x + w + GAP); k++) sky[k] = y + h + GAP;
    used = Math.max(used, y + h);
    atlas.art[id] = [name, x, y, w, h];
    // drawn twice: a slightly larger copy underneath carries the edge colours past the edge
    cells += `<div class="cell" style="left:${x - 3}px;top:${y - 3}px;width:${w + 6}px;height:${h + 6}px">${html}</div>`;
    cells += `<div class="cell" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${html}</div>`;
  }
  const file = join(tmp, `${name}.html`);
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${CSS} body{width:${sheet.w}px;height:${sheet.h}px}</style>${cells}`);
  const page = await browser.newPage({ viewport: { width: sheet.w, height: sheet.h } });
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => { throw new Error(i.src); }))]));
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(tmp, `${name}.png`) });
  await page.close();
  execFileSync('cwebp', ['-quiet', '-q', '84', '-m', '6', '-sharp_yuv', join(tmp, `${name}.png`), '-o', join(out, `${name}.webp`)]);
  atlas.sheets[name] = [sheet.w, sheet.h];
  console.log(name, `used ${Math.round((used / sheet.h) * 100)}% of its height`);
}
// the logo by itself: painted on the grass and flown over the campus (mark.webp), stood up in 3D and shown in the panel (mark.svg)
{
  const svg = `${KIT}/logos/same-margin/HackAthlone-Logo-DarkBg.svg`;
  const page = await browser.newPage({ viewport: { width: 1024, height: 1040 } });
  await page.setContent(`<style>*{margin:0}body{background:transparent}img{display:block;width:1024px;height:1040px}</style><img src="data:image/svg+xml;base64,${readFileSync(join(root, svg)).toString('base64')}">`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(tmp, 'mark.png'), omitBackground: true });
  execFileSync('cwebp', ['-quiet', '-q', '88', '-alpha_q', '90', '-m', '6', join(tmp, 'mark.png'), '-o', join(out, 'mark.webp')]);
  copyFileSync(join(root, svg), join(out, 'mark.svg'));
}
await browser.close();
writeFileSync(join(out, 'atlas.json'), JSON.stringify(atlas));

// ------------------------------------------------------------------ the photo cards
const CARDS = {
  registration: 'dsc06090', ceremony: 'dscf2851', pizza: 'dsc06230', canteen: 'dsc06357', control: 'dscf3412',
  atrium: 'img-6576', atrium2: 'img-6498', build: 'img-6737', labs: 'img-6546', maker: 'dsc06618', sleep: 'dsc06296',
  finals: 'dsc06710', truck: 'img-7976', crowd: 'img-8232', coffee: 'dsc06399',
};
for (const f of readdirSync(join(out, 'photos'))) rmSync(join(out, 'photos', f));
for (const [id, name] of Object.entries(CARDS)) {
  execFileSync('cwebp', ['-quiet', '-q', '78', '-resize', '480', '0', join(root, shot(name, 'thumb')), '-o', join(out, 'photos', `${id}.webp`)]);
}
rmSync(tmp, { recursive: true, force: true });
