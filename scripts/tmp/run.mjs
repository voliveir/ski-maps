import { READERS } from '../readers.mjs'; import { parseHTML } from 'linkedom';
const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
const g = async u => { const r = await fetch(u, { headers: UA }); return [r.status, await r.text()]; };
const [s, t] = await g('https://massifdusud.net/fr/ouvertures'); const k = t.replace(/<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>/g, ''), n = k.replace(/<script[\s\S]*?<\/script>/g, '');
console.log('@@ massif', s, t.length); console.log('@@', n.replace(/<[^>]+>/g, '|').replace(/[|\s]*\|[|\s]*/g, '|').slice(600, 4500)); for (const w of ['Mistrale', 'Nouvelle', 'Chevreuil', 'Remontée']) { const i = n.lastIndexOf(w), j = k.lastIndexOf(w); console.log('@@ ' + w, i, j, (i > 0 ? n : k).slice(Math.max(0, (i > 0 ? i : j) - 700), (i > 0 ? i : j) + 700).replace(/\s+/g, ' ')); }
const b = (await g('https://www.blackmt.com/conditions'))[1], o = (() => { try { return READERS.blacknh.parse(parseHTML(b).document); } catch (e) { return e.message; } })(); console.log('@@ black', JSON.stringify(o).slice(0, 3500));
