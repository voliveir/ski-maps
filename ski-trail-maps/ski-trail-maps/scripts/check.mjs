// Shows how well report names line up with the map. Run: node scripts/check.mjs [resort] 
import { readFileSync } from 'node:fs';
import '../site/match.js';
const S = JSON.parse(readFileSync(new URL('../site/status.json', import.meta.url))).resorts, only = process.argv[2];
let a = 0, b = 0, c = 0, d = 0;
for (const id in S) {
  if (only && id !== only) continue;
  const m = JSON.parse(readFileSync(new URL(`../site/maps/${id}.json`, import.meta.url))), s = S[id];
  const t = SkiMatch.link(m.trails.map(x => x[0]), s.trails, false, id), l = SkiMatch.link(m.lifts.map(x => x[0]), s.lifts, true, id);
  const no = m.trails.filter((x, i) => x[0] && !t.of[i].length).map(x => x[0]), miss = t.missing.map(i => s.trails[i][0] + (s.trails[i][1] === 1 ? ' [OPEN]' : ''));
  const lno = m.lifts.filter((x, i) => x[0] && !l.of[i].length).map(x => x[0]), lmiss = l.missing.map(i => s.lifts[i][0] + (s.lifts[i][1] === 1 ? ' [OPEN]' : ''));
  const open = s.trails.filter(x => x[1] === 1).length, om = miss.filter(x => /OPEN/.test(x)).length;
  a += s.trails.length; b += miss.length; c += open; d += om;
  console.log(`${id}: report ${s.trails.length - miss.length}/${s.trails.length} on map, open ${open - om}/${open}; lifts ${s.lifts.length - lmiss.length}/${s.lifts.length}`);
  if (process.env.F) for (const [i, o] of t.of.entries()) { const z = q => q.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^the/, '').replace(/s$/, ''); const a = m.trails[i][0]; if (o.length && !(o.length === 1 && z(a) === z(s.trails[o[0]][0]))) console.log('   ~', a, '=>', o.map(k => s.trails[k][0]).join(' + ')); }
  if (only || process.env.V) console.log('  map only:', no.join('; '), '\n  report only:', miss.join('; '), '\n  LIFTS map only:', lno.join('; '), '| report only:', lmiss.join('; '));
}
console.log(`TOTAL ${a - b}/${a} trails placed, ${c - d}/${c} open trails placed`);
