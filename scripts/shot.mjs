// Screenshots of the running map, for checking models against photos.
//
//   node scripts/shot.mjs <out.png> "<query>" [<out2.png> "<query2>" ...] [--size 1400x900] [--wait 350]
//
// The dev server must be running (pnpm dev, port 5187). Query examples:
//   "b=engineering&az=135&el=25&dist=200&ui=0"     outside, from the south-east
//   "b=main&f=0&ui=0"                              ground floor plan
// az: 0 looks north (camera south of the target), 90 looks west (camera east),
// 180 looks south, -90 looks east. el: degrees above the horizon. dist: metres.
// tx, ty, tz move the point the camera looks at. labels=0 hides labels.
// Inside a building: "inside=<engineering|main|arena|polymer|mccormack|htl|maryward>&if=<floor>&ix=<x>&iz=<z>&iyaw=<deg>&ipitch=<deg>&ui=0"
// (leave out ix and iz to stand at the main entrance, or at the lift on another floor;
// a point nobody can stand on falls back to the entrance too).
// show=all draws every building in 3D, show=<id>,<id> only those as well as the three venues.

import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
let size = [1400, 900];
let wait = 350;
const jobs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--size') { size = args[++i].split('x').map(Number); continue; }
  if (args[i] === '--wait') { wait = Number(args[++i]); continue; }
  jobs.push([args[i], args[++i] ?? '']);
}
if (!jobs.length) { console.error('usage: node scripts/shot.mjs <out.png> "<query>" ...'); process.exit(1); }

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
// never leave a browser behind: close it whatever happens, and give up after two minutes
const giveUp = setTimeout(() => { browser.close().finally(() => process.exit(2)); }, 120000);
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (const [out, query] of jobs) {
    await page.goto(`http://localhost:5187/?${query}`, { waitUntil: 'load' });
    try {
      await page.waitForFunction('window.__campus && window.__campus.ready === true', null, { timeout: 30000 });
    } catch {
      console.error(`not ready: ${query}`);
    }
    await page.waitForTimeout(wait);
    await page.screenshot({ path: out });
    console.log(out);
  }
} finally {
  clearTimeout(giveUp);
  await browser.close();
}
if (errors.length) console.error('page errors:\n' + [...new Set(errors)].join('\n'));
