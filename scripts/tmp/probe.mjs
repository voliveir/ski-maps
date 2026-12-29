import { readFileSync, writeFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
const W = Function('return ' + readFileSync('site/index.html', 'utf8').match(/const W=(\{.*?\});/)[1])();
const EPIC = ['roundtop','crotched','sunapee','attitash','wildcat','crestedbutte','telluride','parkcity'];
const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
const get = async u => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }); return { s: r.status, u: r.url, t: await r.text() }; } catch (e) { return { s: 0, u, t: '', e: String(e.cause?.code || e.message) }; } };
const out = {};
await Promise.all(Object.keys(W).filter(i => !EPIC.includes(i)).map(async id => {
  const h = await get('https://' + W[id]), rb = await get(new URL('/robots.txt', h.u).href), o = out[id] = { home: [h.s, h.u, h.t.length, h.e], robots: rb.s === 200 ? rb.t.split('\n').filter(l => /user-agent|disallow|crawl/i.test(l)).slice(0, 25).join(' | ').slice(0, 700) : rb.s, pages: [] };
  if (h.s !== 200) return;
  const d = parseHTML(h.t).document, L = new Map();
  for (const a of d.querySelectorAll('a[href]')) { let u; try { u = new URL(a.getAttribute('href'), h.u); } catch { continue; } u.hash = ''; const t = a.textContent.replace(/\s+/g, ' ').trim(); if (/^http/.test(u.protocol) && /condition|snow.?report|trail|lift|report|status|grooming|mountain-info|etat|pistes|neige/i.test(u.href + ' ' + t) && !/\.(pdf|jpe?g|png)$|bike|hik|summer|facebook|instagram/i.test(u.href)) L.set(u.href, t.slice(0, 50)); }
  for (const [u, t] of [...L].slice(0, 9)) { const p = await get(u); const x = p.t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ''), b = x.replace(/<[^>]+>/g, ' ');
    o.pages.push([t, u, p.s, p.t.length, 'open:' + (b.match(/\bopen(ed)?\b|ouvert/gi) || []).length, 'closed:' + (b.match(/\bclosed\b|fermé/gi) || []).length, 'attr:' + (x.match(/(class|src|alt|title|aria-label)="[^"]*(open|closed)[^"]*"/gi) || []).length, [...new Set((p.t.match(/<iframe[^>]+src="[^"]+"/gi) || []).map(s => s.match(/src="([^"]+)/i)[1]))].filter(s => !/googletag|youtube|vimeo/.test(s)).slice(0, 5).join(' '), [...new Set(p.t.match(/https?:[^"'\s<>]*(?:snow|report|condition|trail|lift|feed|api)[^"'\s<>]*\.(?:json|php|js)[^"'\s<>]*|https?:[^"'\s<>]*\/(?:api|wp-json)\/[^"'\s<>]*/gi) || [])].slice(0, 5).join(' ').slice(0, 500)]); }
}));
writeFileSync('scripts/tmp/probe.json', JSON.stringify(out, null, 1));
