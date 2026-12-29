const UA = { 'user-agent': 'personal-trail-map (updates a private ski map a few times a day)' };
const t = await (await fetch('https://massifdusud.net/fr/ouvertures', { headers: UA })).text();
const i = t.indexOf('La Familiale'); console.log('@@ row', t.slice(i - 900, i + 900).replace(/<path[^>]*>/g, ''));
for (const w of ['La mistrale', 'La Familiale']) { const j = t.lastIndexOf(w); console.log('@@ data', j, t.slice(j - 900, j + 900).replace(/\s+/g, ' ')); }
console.log('@@ keys', JSON.stringify((t.match(/\\"(status|state|open|isOpen|opening|groomed|type)[A-Za-z_]*\\":(\\"[^"\\]*\\"|\w+)/g) || []).reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {})).slice(0, 1500));
