// Walks every reachable part of a building's inside and reports what it found.
//
//   node scripts/check-inside.mjs [engineering] [main] [arena] [polymer] [mccormack] [htl] [maryward] [--plans <folder>]
//
// The dev server must be running (pnpm dev, port 5187). QUERY adds to the address
// of the page (QUERY=year=2027 for the HackAthlone plan). For each building it
// starts at every open outside door and floods outwards with the real walker (the
// same collision and stair code as the page), then prints how much floor it
// reached on each level, every staircase and whether it could be climbed, and
// every lift landing. A staircase that cannot be reached or climbed, or a
// floor with nothing reached, is an error. With --plans it also saves a plan
// of each floor with the reached places marked in green.

import { chromium } from 'playwright-core';

import fs from 'node:fs';

const argv = process.argv.slice(2);
const plansAt = argv.includes('--plans') ? argv.splice(argv.indexOf('--plans'), 2)[1] : null;
const ids = argv.filter((a) => !a.startsWith('--'));
if (!ids.length) ids.push('engineering', 'main', 'arena', 'polymer', 'mccormack', 'htl', 'maryward');
const QUERY = process.env.QUERY ? `&${process.env.QUERY}` : '';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const giveUp = setTimeout(() => { browser.close().finally(() => process.exit(2)); }, 480000);
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const id of ids) {
    await page.goto(`http://localhost:5187/?inside=${id}&ui=0&labels=0${QUERY}`, { waitUntil: 'load' });
    await page.waitForFunction('window.__campus && window.__campus.ready === true', null, { timeout: 60000 });
    const out = await page.evaluate((wantPlans) => {
      const inside = window.__campus.inside;
      if (!inside || !inside.active) return null;
      const { st, move, F, floorOf, cores, flights } = inside.debug;
      const STEP = 0.5;
      const [un, vn] = inside.debug.axes; // the grid follows the building's own two directions, or a turned building loses narrow lanes
      const key = (x, z, y) => `${Math.round((x * un[0] + z * un[1]) / STEP)}|${Math.round((x * vn[0] + z * vn[1]) / STEP)}|${Math.round(y / 0.4)}`;
      const seen = new Map();
      const queue = [];
      for (const door of inside.entrances) {
        inside.enter({ door: door.i });
        queue.push([st.x, st.z, st.y]);
        seen.set(key(st.x, st.z, st.y), [st.x, st.z, st.y]);
      }
      const dirs = [[un[0] * STEP, un[1] * STEP], [-un[0] * STEP, -un[1] * STEP], [vn[0] * STEP, vn[1] * STEP], [-vn[0] * STEP, -vn[1] * STEP]];
      for (let head = 0; head < queue.length && seen.size < 400000; head++) {
        const [x, z, y] = queue[head];
        for (const [dx, dz] of dirs) {
          st.x = x; st.z = z; st.y = y;
          // like holding the key down: a step that ends in a place already counted (pushed aside by a newel, say) carries on
          for (let hold = 0; hold < 3; hold++) {
            const bx = st.x, bz = st.z;
            move(dx, dz);
            if (Math.hypot(st.x - bx, st.z - bz) < STEP * 0.4) break;
            const k = key(st.x, st.z, st.y);
            if (seen.has(k)) continue;
            seen.set(k, [st.x, st.z, st.y]);
            queue.push([st.x, st.z, st.y]);
            break;
          }
        }
      }
      const perFloor = F.map(() => 0);
      for (const [, , y] of seen.values()) perFloor[floorOf(y)]++;
      const near = (x, z, y, r) => { for (const p of seen.values()) if (Math.abs(p[1] - z) < r && Math.abs(p[0] - x) < r && Math.abs(p[2] - y) < 0.3) return true; return false; };
      const stairs = (cores || []).map((c) => {
        const info = c.describe ? c.describe() : null;
        if (!info) return null;
        return { ...info, ends: info.ends.map((e) => ({ floor: e.floor, reached: near(e.x, e.z, e.y, 1.2) })) };
      }).filter(Boolean);
      const open = (flights || []).map((fl) => { const a = fl.at(-0.6, 0), b = fl.at(fl.run + 0.6, 0); return { floors: [fl.j, fl.j + 1], reached: [near(a[0], a[2], F[fl.j].y, 1.2), near(b[0], b[2], F[fl.j + 1].y, 1.2)] }; });
      const lifts = inside.debug.lifts ? inside.debug.lifts() : null;
      const images = !wantPlans ? [] : F.map((Fj, j) => {
        const c = document.createElement('canvas');
        const src = inside.debug.plans[j];
        c.width = src.width; c.height = src.height;
        const g = c.getContext('2d');
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(src, 0, 0);
        g.fillStyle = 'rgba(20, 160, 60, 0.75)';
        for (const [x, z, y] of seen.values()) { if (floorOf(y) !== j) continue; const [px, pz] = inside.debug.mapXY(x, z); g.fillRect(px - 0.7, pz - 0.7, 1.4, 1.4); }
        return c.toDataURL('image/png');
      });
      return { nodes: seen.size, perFloor, stairs, open, lifts, images, doors: inside.entrances, floors: inside.floors.map((f) => f.name) };
    }, !!plansAt);
    console.log(`\n== ${id}`);
    if (!out) { console.log('   no inside for this building'); failed = true; continue; }
    console.log(`   open doors at ${out.doors.map((d) => `${d.x.toFixed(1)}, ${d.z.toFixed(1)} (${d.w.toFixed(1)} m)`).join(' and ')}`);
    console.log(`   reached ${out.nodes} places: ${out.perFloor.map((n, i) => `${out.floors[i]} ${n}`).join(', ')}`);
    if (out.perFloor.some((n) => n === 0)) { console.log('   ERROR: a floor was never reached'); failed = true; }
    for (const s of out.stairs) {
      const bad = s.ends.some((e) => !e.reached);
      if (bad) failed = true;
      console.log(`   ${bad ? 'ERROR ' : ''}stairs ${s.name}: ${s.ends.map((e) => `${out.floors[e.floor]} ${e.reached ? 'ok' : 'NOT REACHED'}`).join(', ')}`);
    }
    for (const s of out.open) {
      const bad = s.reached.some((r) => !r);
      if (bad) failed = true;
      console.log(`   ${bad ? 'ERROR ' : ''}open stair ${out.floors[s.floors[0]]} to ${out.floors[s.floors[1]]}: ${s.reached.map((r) => (r ? 'ok' : 'NOT REACHED')).join(', ')}`);
    }
    out.images.forEach((url, j) => { const file = `${plansAt}/${id}-${j}.png`; fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); console.log(`   plan ${file}`); });
    if (out.lifts) console.log(`   lifts: ${out.lifts.map((l) => l.floors.map((j) => out.floors[j]).join(' + ')).join(' | ')}`);
  }
  if (errors.length) { failed = true; console.log('\nPage errors:\n' + [...new Set(errors)].join('\n')); }
} finally {
  clearTimeout(giveUp);
  await browser.close();
}
console.log(failed ? '\nFAILED' : '\nOK: every floor and every staircase can be reached on foot');
process.exit(failed ? 1 : 0);
