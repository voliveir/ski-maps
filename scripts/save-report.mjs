// Saves one browser summary (from browser-read.js) as reports/<id>.json, after checking that it makes sense.
// Run: node scripts/save-report.mjs summary.json [more.json ...]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const root = new URL('../', import.meta.url), IDS = ['smuggs', 'whiteface', 'gore', 'belleayre', 'middlebury', 'dartmouth', 'titus', 'blueknob', 'patspeak'];
const status = JSON.parse(await readFile(new URL('site/status.json', root), 'utf8')).resorts;
await mkdir(new URL('reports/', root), { recursive: true });
// "Monday, Dec 28, 2026 at 01:46 pm" or "12/28/2026 5:55 am", Eastern time
function when(s) {
  const m = s?.match(/(?:([A-Z][a-z]{2})[a-z]* (\d+), (\d{4}) at|(\d+)\/(\d+)\/(\d{4})) (\d+):(\d+) ([ap])m/i); if (!m) return;
  const mo = m[1] ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1]) / 3 : m[4] - 1, h = (+m[7] % 12) + (/p/i.test(m[9]) ? 12 : 0);
  const utc = Date.UTC(+(m[3] || m[6]), mo, +(m[2] || m[5]), h, +m[8]);
  const off = tz => Date.parse(new Date(utc).toLocaleString('en-US', { timeZone: tz }) + ' UTC');
  return new Date(utc + off('UTC') - off('America/New_York')).toISOString();
}
// "December 29" is the date nearest to today, kept only for yesterday to two days ahead
function near(d) {
  if (!d) return; // no date in the report (Date.parse would read "undefined" as January 1)
  const now = Date.now(), y = new Date(now).getUTCFullYear();
  const t = [y - 1, y, y + 1].map(v => Date.parse(`${d}, ${v} 12:00 UTC`)).filter(Boolean).sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
  return t && t > now - 1.5 * 864e5 && t < now + 2.5 * 864e5 ? new Date(t).toISOString().slice(0, 10) : undefined;
}
// The expected count is kept only if it fits the mountain
function expect(e, trails, lifts) {
  if (!e || !(e.trails > 0 && e.trails <= trails) || !(e.lifts > 0 && e.lifts <= lifts)) return;
  const day = near(e.day);
  return day && { day, trails: e.trails, lifts: e.lifts };
}
const PAGE = { smuggs: 'https://www.smuggs.com/conditions/winter-report/', whiteface: 'https://whiteface.com/mountain/conditions/', gore: 'https://goremountain.com/the-mountain/conditions/', belleayre: 'https://www.belleayre.com/mountain/conditions/', middlebury: 'https://middleburysnowbowl.com/conditions/', dartmouth: 'https://dartmouthskiway.com/mountain-2/', titus: 'https://www.titusmountain.com/conditions', blueknob: 'https://blueknob.com/trail-map-conditions/', patspeak: 'https://www.patspeak.com/the-mountain/mountain-info/snow-report/' };
let bad = 0;
for (const f of process.argv.slice(2)) {
  try {
    const s = JSON.parse(await readFile(f, 'utf8')), old = status[s.id];
    if (!IDS.includes(s.id)) throw Error('unknown mountain ' + s.id);
    if (s.error) throw Error(s.id + ': ' + s.error);
    if (!s.trails || (!old && !s.all)) throw Error('no trails found');
    if (old && s.trails < old.trails.length * .6) throw Error(`only ${s.trails} trails found, expected about ${old.trails.length}`);
    const key = n => n.toLowerCase().replace(/[’‘]/g, "'"), rows = (prev, open, hold, groomed = []) => {
      const O = new Set(open.map(key)), H = new Set(hold.map(key)), G = new Set(groomed.map(key)), have = new Set(prev.map(r => key(r[0])));
      const names = [...prev.map(r => r[0]), ...[...open, ...hold].filter(n => !have.has(key(n)))];
      return names.map(n => [n, O.has(key(n)) ? 1 : H.has(key(n)) ? 2 : 0, G.has(key(n)) ? 1 : 0]);
    };
    const out = { checked: new Date().toISOString(), page: PAGE[s.id], updated: when(s.updated), daily: true, day: near(s.day), count: s.count, expected: expect(s.expected, s.trails, s.lifts), trails: rows(s.all ? s.all.map(n => [n]) : old.trails, s.open, s.hold, s.groomed), lifts: rows(s.allLifts ? s.allLifts.map(n => [n]) : old.lifts, s.liftsOpen, s.liftsHold) };
    await writeFile(new URL(`reports/${s.id}.json`, root), JSON.stringify(out));
    console.log('saved', s.id, `${s.open.length} trails and ${s.liftsOpen.length} lifts open, reported ${out.updated || 'at an unknown time'}${out.expected ? `, expects ${out.expected.trails} trails and ${out.expected.lifts} lifts on ${out.expected.day}` : ''}`);
  } catch (e) { bad++; console.log('SKIPPED', f, e.message); }
}
process.exit(bad ? 1 : 0);
