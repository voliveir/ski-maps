import { execSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const run = c => execSync(c + ' 2>&1 || true', { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').forEach(l => console.log('@@ ' + l));
run('node scripts/update-status.mjs'); run('V=1 node scripts/check.mjs');
const S = JSON.parse(readFileSync('site/status.json')), b = Buffer.from(JSON.stringify(S)).toString('base64'); for (let i = 0; i < b.length; i += 8000) console.log('@@S ' + b.slice(i, i + 8000));
