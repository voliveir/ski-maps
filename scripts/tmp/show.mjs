import { readFileSync } from 'node:fs';
const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
const P = JSON.parse(readFileSync('scripts/tmp/pages.json'));
const norm = s => s.replace(/&#0?39;|&#8217;|&rsquo;|’|‘/g, "'").replace(/&amp;/g, '&').replace(/&#8211;/g, '-');
for (const [id, u] of P) {
  let t = '', s = 0; try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(40000) }); s = r.status; t = await r.text(); } catch (e) { t = ''; s = e.message; }
  const names = [...new Set(JSON.parse(readFileSync(`site/maps/${id}.json`)).trails.map(x => x[0]).filter(n => n.length > 4))];
  const raw = norm(t), h = raw.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '').replace(/<path[^>]*>/g, '').replace(/\s+/g, ' '), noS = h.replace(/<script[\s\S]*?<\/script>/g, '');
  const hit = x => names.filter(n => x.toLowerCase().includes(n.toLowerCase())), A = hit(noS), B = hit(h), body = A.length >= B.length * .6 ? noS : h;
  console.log(`@@ ${id} ${s} ${u} len ${t.length} names ${A.length}/${names.length} (with scripts ${B.length})`);
  const seen = []; for (const n of (body === noS ? A : B)) { const i = body.toLowerCase().lastIndexOf(n.toLowerCase()); if (seen.every(j => Math.abs(i - j) > 1500)) { seen.push(i); if (seen.length > 2) break; console.log(`@@   [${n}] ` + body.slice(Math.max(0, i - 450), i + 550)); } }
  if (!B.length) { console.log('@@   iframes ' + [...raw.matchAll(/<iframe[^>]+src="([^"]+)/g)].map(m => m[1]).join(' ')); console.log('@@   text ' + noS.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1200)); }
}
