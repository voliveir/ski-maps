import { READERS } from '../readers.mjs';
import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
import '../../site/match.js';
const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
const get = async u => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(40000) }); return [r.status, await r.text(), r.url]; } catch (e) { return [e.message, '', u]; } };
const c = t => t.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/ (srcset|sizes|decoding|loading|width|height|style|xmlns|data-src|src)="[^"]*"/g, '').replace(/\s+/g, ' ');
const at = (id, t, re, before, len, n = 1) => { const m = [...t.matchAll(re)]; console.log(`@@ ${id} ${re} matches ${m.length}`); for (const x of m.slice(0, n)) console.log('@@    ' + t.slice(Math.max(0, x.index - before), x.index + len)); };
const page = {};
for (const id of (process.env.IDS || 'berkshireeast catamount kingpine ragged saskadena whaleback powderhorn granby blackme bearcreek bigrock mohawk powderridge sunlight sutton owlshead abram camden bousquet').split(' ')) {
  const r = READERS[id], [s, t] = await get(r.url); page[id] = t;
  try { const o = r.parse(r.json || r.text ? t : parseHTML(t).document), m = JSON.parse(readFileSync(`site/maps/${id}.json`)), row = a => a.map(x => [x[0], { open: 1, hold: 2 }[x[1]] || 0, 0]);
    const T = SkiMatch.link(m.trails.map(x => x[0]), row(o.trails), false, id), L = SkiMatch.link(m.lifts.map(x => x[0]), row(o.lifts), true, id), f = a => a.map(x => x[0] + (x[1] === 'closed' ? '' : ':' + x[1]) + (x[2] ? '*' : '')).join('; ');
    console.log(`@@ == ${id} ${s} trails ${o.trails.length} open ${o.trails.filter(x => x[1] === 'open').length} on map ${o.trails.length - T.missing.length}; lifts ${o.lifts.length} on map ${o.lifts.length - L.missing.length}`);
    console.log('@@    T:', f(o.trails)); console.log('@@    L:', f(o.lifts)); console.log('@@    map only:', m.trails.filter((x, i) => x[0] && !T.of[i].length).map(x => x[0]).join('; '), '| report only:', T.missing.map(i => o.trails[i][0]).join('; '), '| map lifts:', m.lifts.filter((x, i) => !L.of[i].length).map(x => x[0]).join('; '), '| report lifts:', L.missing.map(i => o.lifts[i][0]).join('; '));
  } catch (e) { console.log('@@ == ' + id, s, 'ERROR', e.stack.split('\n').slice(0, 3).join(' ')); }
}
if (process.env.IDS) process.exit();
let s, t;
at('ph', c(page.powderhorn), /pgri-groom__feats/g, 500, 400, 2); at('ph', c(page.powderhorn), /pgri-clist--lifts/g, 0, 700);
at('sutton lift', c(page.sutton), /remont/gi, 100, 700, 4); at('owl', c(page.owlshead).replace(/<svg[\s\S]*?<\/svg>/g, ''), /1\. Sommet/g, 500, 700, 2); at('abram', c(page.abram), /<h4[^>]*>[^<]*(?:Chair|Lift|T-Bar|Carpet)[^<]*/gi, 300, 1200, 2);
for (const x of ['https://ski-stoneham.com', 'https://mont-sainte-anne.com']) { [s, t] = await get(x + '/refresh/refresh.php?lang=fr'); at('rcr trails', t, /getElementById\('trails-day-element[^']*'\)\.innerHTML/g, 0, 2600); at('rcr lifts', t, /getElementById\('lifts-day-element[^']*'\)\.innerHTML/g, 0, 1500, 2); console.log('@@ imgs', JSON.stringify((t.match(/[\w-]+\.(png|svg|gif)/g) || []).reduce((a, y) => (a[y] = (a[y] || 0) + 1, a), {}))); }
[s, t] = await get('https://massifdusud.net'); console.log('@@ massif', s, t.length, [...new Set([...t.matchAll(/href="([^"]+)"/g)].map(x => x[1]))].filter(x => /cond|piste|neige|trail/i.test(x)).join(' '), c(t).replace(/<[^>]+>/g, '|').replace(/[|\s]*\|[|\s]*/g, '|').slice(0, 800));
[s, t] = await get('https://www.mcintyreskiarea.com/hours-mountain-report/trail-map/'); console.log('@@ mc', s, c(t).replace(/<[^>]+>/g, '|').replace(/[|\s]*\|[|\s]*/g, '|').match(/.{0,300}(Queen|Quarry)[\s\S]{0,900}/)?.[0]);
