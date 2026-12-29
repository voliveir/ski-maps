import { READERS } from '../readers.mjs';
import { parseHTML } from 'linkedom';
import { readFileSync } from 'node:fs';
import '../../site/match.js';
const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
const get = async u => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(40000) }); return [r.status, await r.text(), r.url]; } catch (e) { return [e.message, '', u]; } };
const c = t => t.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/ (srcset|sizes|decoding|loading|width|height|style|xmlns|data-src|src)="[^"]*"/g, '').replace(/\s+/g, ' ');
const at = (id, t, re, before, len, n = 1) => { const m = [...t.matchAll(re)]; console.log(`@@ ${id} ${re} matches ${m.length}`); for (const x of m.slice(0, n)) console.log('@@    ' + t.slice(Math.max(0, x.index - before), x.index + len)); };
const page = {};
for (const id of (process.env.IDS || 'berkshireeast catamount kingpine ragged saskadena whaleback powderhorn granby blackme bearcreek bigrock mohawk powderridge sunlight sutton owlshead abram camden bousquet stoneham msa').split(' ')) {
  const r = READERS[id], [s, t] = await get(r.url); page[id] = t;
  try { const o = r.parse(r.json || r.text ? t : parseHTML(t).document, h => parseHTML(`<!DOCTYPE html><html><body>${h}</body></html>`).document), m = JSON.parse(readFileSync(`site/maps/${id}.json`)), row = a => a.map(x => [x[0], { open: 1, hold: 2 }[x[1]] || 0, 0]);
    const T = SkiMatch.link(m.trails.map(x => x[0]), row(o.trails), false, id), L = SkiMatch.link(m.lifts.map(x => x[0]), row(o.lifts), true, id), f = a => a.map(x => x[0] + (x[1] === 'closed' ? '' : ':' + x[1]) + (x[2] ? '*' : '')).join('; ');
    console.log(`@@ == ${id} ${s} trails ${o.trails.length} open ${o.trails.filter(x => x[1] === 'open').length} on map ${o.trails.length - T.missing.length}; updated ${o.updated}; lifts ${o.lifts.length} on map ${o.lifts.length - L.missing.length}`);
    console.log('@@    T:', f(o.trails)); console.log('@@    L:', f(o.lifts)); console.log('@@    map only:', m.trails.filter((x, i) => x[0] && !T.of[i].length).map(x => x[0]).join('; '), '| report only:', T.missing.map(i => o.trails[i][0]).join('; '), '| map lifts:', m.lifts.filter((x, i) => !L.of[i].length).map(x => x[0]).join('; '), '| report lifts:', L.missing.map(i => o.lifts[i][0]).join('; '));
  } catch (e) { console.log('@@ == ' + id, s, 'ERROR', e.stack.split('\n').slice(0, 3).join(' ')); }
}

let s, t; const flat = h => c(h).replace(/<[^>]+>/g, '|').replace(/[|\s]*\|[|\s]*/g, '|');
for (const i of ['catamount', 'berkshireeast']) console.log('@@ heads', i, [...c(page[i]).matchAll(/accordion-header[\s\S]*?<\/h2>/g)].map(x => flat(x[0])).join(' '), (flat(page[i]).match(/(Lifts|Trails)\|\d+\/\d+/g) || []).join());
console.log('@@ granby', [...page.granby.matchAll(/gbr-trail-trigger__label">([^<]+)/g)].map(x => x[1]).join(';'), flat(page.granby).match(/Snow Report[\s\S]{0,500}/i)?.[0]);
at('sutton', c(page.sutton), /list_row/g, 0, 1500, 2);
for (const i of ['stoneham', 'msa']) console.log('@@ n', i, page[i].match(/'dropheadertrailsopenday'\)\.innerHTML= '(\d+)/)?.[1], page[i].match(/'dropheaderliftsopenday'\)\.innerHTML= '(\d+)/)?.[1]);
[s, t] = await get('https://shop.massifdusud.net/fr/conditions-generales'); console.log('@@ massif', s, t.length, flat(t).slice(0, 6000)); at('massif', c(t), /La Mistrale|Mistrale/g, 900, 900, 1);
[s, t] = await get('https://www.blackmt.com/conditions'); { const x = flat(t); console.log('@@ blacknh', x.slice(x.indexOf('Trail &amp; Lift Status')).slice(0, 3500)); }
