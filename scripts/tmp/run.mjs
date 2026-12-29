import { execSync } from 'node:child_process';
const run = c => execSync(c + ' 2>&1 || true', { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').forEach(l => console.log('@@ ' + l));
run('node scripts/update-status.mjs'); run('V=1 node scripts/check.mjs');
const S = JSON.parse((await import('node:fs')).readFileSync('site/status.json')).resorts; console.log('@@STATUS ' + JSON.stringify(Object.fromEntries('berkshireeast catamount kingpine ragged saskadena whaleback powderhorn granby blackme bearcreek bigrock mohawk powderridge sunlight sutton owlshead abram camden bousquet stoneham msa blacknh'.split(' ').map(i => [i, S[i]]))));
const r = await fetch('https://massifdusud.net'), t = await r.text(); const L = [...new Set([...t.matchAll(/href="([^"]+)"/g)].map(x => x[1]))]; console.log('@@ massif ' + L.filter(x => /carte|cond|piste|ouvert/i.test(x)).join(' '), L.length, L.slice(0, 40).join(' '));
