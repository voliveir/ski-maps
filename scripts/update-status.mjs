// Collects open/closed status for every resort into site/status.json.
// Run: node scripts/update-status.mjs        If a site fails, its last good report is kept.
import { readFile, writeFile } from 'node:fs/promises';
import { parseHTML } from 'linkedom';
import { READERS } from './readers.mjs';
import { RESORTS } from './resorts.mjs';
import { track } from './changes.mjs';

const OUT = new URL('../site/status.json', import.meta.url);
const FEED = 'https://raw.githubusercontent.com/jacobschulman/ski-run-scraper/main/data/';
const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
// These sites turn away GitHub's servers or only work in a browser, so they are read twice a day in one instead (see README).
const DAILY = ['smuggs', 'whiteface', 'gore', 'belleayre', 'middlebury', 'dartmouth', 'titus', 'blueknob', 'patspeak'];
const CODE = { closed: 0, open: 1, hold: 2 };

async function get(url, json) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(45000) });
  if (!r.ok) throw Error('HTTP ' + r.status);
  return json ? r.json() : r.text();
}
// One row per name; a trail listed twice counts as open if either row is open.
function dedupe(rows) {
  const m = new Map();
  for (const r of rows) if (r[0]) { const o = m.get(r[0]); if (!o || (o[1] !== 1 && r[1] === 1)) m.set(r[0], r); }
  return [...m.values()];
}
export function epic(j) {
  const trails = [], lifts = [];
  for (const a of j.GroomingAreas) for (const t of a.Trails) trails.push([t.Name.trim(), t.IsOpen ? 1 : 0, t.IsGroomed ? 1 : 0, { Green: 'g', Blue: 'b', Black: 'k' }[t.Difficulty] || (/double/i.test(t.Difficulty) ? 'x' : ''), a.Name.trim()]);
  for (const l of j.Lifts || j.GroomingAreas.flatMap(a => a.Lifts || [])) lifts.push([l.Name.trim(), l.Status === 'Open' ? 1 : /hold|sched/i.test(l.Status) ? 2 : 0]);
  return { updated: j.sourceLastUpdated || j.Date, trails: dedupe(trails), lifts: dedupe(lifts) };
}
const dom = h => parseHTML(/<html/i.test(h) ? h : `<!DOCTYPE html><html><body>${h}</body></html>`).document;
export async function read(id) {
  const [, pass, , key, page] = RESORTS[id];
  if (key) return { page, ...epic(await get(FEED + key + '/terrain/latest.json', true)) };
  const r = READERS[id], raw = await get(r.url, r.json);
  const o = r.parse(r.json || r.text ? raw : dom(raw), dom);
  const time = Date.parse(o.updated);
  const row = ([n, s, g, d, area]) => [n, CODE[s] ?? 0, g ? 1 : 0, ...(area ? [d, area] : [])]; // a few resorts also give difficulty and area
  return { page: r.page || r.url, note: o.note || r.note, updated: time && /\dT\d/.test(o.updated) ? o.updated : undefined, trails: dedupe(o.trails.map(row)), lifts: dedupe(o.lifts.map(row)) };
}

if (process.argv[1]?.endsWith('update-status.mjs')) {
  const old = await readFile(OUT, 'utf8').then(JSON.parse, () => ({ resorts: {} }));
  const out = { resorts: { ...old.resorts }, days: { ...old.days } }, failed = [];
  await Promise.all(Object.keys(RESORTS).map(async id => {
    if (DAILY.includes(id)) {
      const r = await readFile(new URL(`../reports/${id}.json`, import.meta.url), 'utf8').then(JSON.parse, () => null);
      if (r) out.resorts[id] = r;
      console.log('day ', id, r ? 'checked ' + r.checked : 'no daily report yet');
      return;
    }
    try {
      const r = await read(id);
      if (!r.trails.length) throw Error('no trails found, the page may have changed');
      out.resorts[id] = { checked: new Date().toISOString(), ...r };
      console.log('ok  ', id, r.trails.filter(t => t[1] === 1).length + '/' + r.trails.length);
    } catch (e) {
      // Remember why, so the page can say that this report is not refreshing. A 403 means the resort refuses automated visits.
      if (out.resorts[id]) out.resorts[id] = { ...out.resorts[id], stuck: /HTTP 40[13]/.test(e.message) ? 'refused' : 'error' };
      failed.push(id); console.log('FAIL', id, e.message); }
  }));
  for (const id in out.resorts) { const d = track(out.days[id], out.resorts[id]); if (d) out.days[id] = d; }
  await writeFile(OUT, JSON.stringify(out));
  if (failed.length) console.log('Kept the previous report for: ' + failed.join(', '));
  if (failed.length === Object.keys(RESORTS).length - DAILY.length) process.exit(1);
}
