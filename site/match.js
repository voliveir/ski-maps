// Links names in a resort's report to lines on the map. Shared by the page and scripts/check.mjs.
globalThis.SkiMatch = (() => {
  const ALIAS = { // map name -> report name, per resort, for pairs that no rule can guess
    killington: { 'Skyeship Express Gondola Stage 1': 'Skyeship Express Gondola Stage I', 'Skyeship Express Gondola Stage 2': 'Skyeship Express Gondola Stage II', 'Snowdon Triple': 'Snowdon Quad', 'Learn To Snowboard Carpet': 'Learn To Carpet', 'Snowplay Carpet I': 'Progression Carpet I', 'Learn To Ski And Ride Area': 'Learn-to-Ski & Snowboard Area', 'Treezy Zone': 'Treezy' },
    mountpeter: { 'Basin Carpet': 'Carpet Lift (Snowbasin)' },
    windham: { 'Upper Wall ST': 'Upper Wall Street', 'K Lift': 'Willpower Triple', 'Whispter Run Upper Carpet': 'Whisper Run Carpet' },
    camelback: { Bactrain: 'Bactrian' },
    plattekill: { 'Cat Track, Lower Ridge Run': 'Cat Track', Twist: 'Upper Twist', 'Ridge Run': 'Upper Ridge Run', Northface: 'Upper Northface', Plunge: 'Upper Plunge' },
    middlebury: { 'Magic Carpet': 'Disco Carpet' },
    titus: { 'Sugar Lou': 'Sweet Sugar Lou', 'Tussyville Express': 'Titusville Express', 'Teddy\'s Magic Carpet': 'Magic carpet' },
    blueknob: { 'Terrain Park': 'Playground' },
    westmountain: { 'Holy Mackerel': 'Holy Makerel' },
    blacknh: { Raceway: 'Race Way' },
    saskadena: { '2000\' Quad Chair 1': 'Chair 1' },
    owlshead: { 'Blue Chair': 'Bleue', 'Lake Chair': 'du Lac' },
    abram: { 'Upper Wassomatta U': 'Wassomata U', 'Lower Wassomatta U': 'Wassomata U' },
    bearcreek: { Homerun: 'Home Run' },
    roundtop: { 'Upper Lafeyette Leap': 'Upper Lafayette', 'Lower Lafeyette Leap': 'Lower Lafayette' },
    parkcity: { '100 turns': 'One Hundred Turns', '002': 'OO2', 'Ninety-Nine 90 Express': '9990 Express' },
    crestedbutte: { 'The High Lift': 'High Lift T-Bar' },
    whiteface: { 'L. Valley': 'Lower Valley', 'U. Valley': 'Upper Valley', 'Bobcat Shoot': 'Bobcat Chute', 'Slide 1': 'The Slides', 'Slide 2': 'The Slides', 'Slide 3': 'The Slides', 'Slide 4': 'The Slides', 'Slide 5': 'The Slides', 'Slide 6': 'The Slides' },
    greekpeak: { 'Lower Zerus': 'Lower Zeus' },
    magic: { 'Red Chair': 'Red Summit Chair', 'Black Line Quad': 'Black Summit Quad' },
    smuggs: { 'Gary B\'s Northwest Passage': 'Gary B\'s NW Passage', 'Madonna 1 Lift': 'Madonna I Lift', 'Madonna 2 Lift': 'Madonna II Lift' },
    cannon: { 'Mittersill Lift Line': 'Lift Line', 'MH Cut Thru': 'Middle Hardscrabble Cut-Thru' },
    bigbear: { 'Whispering Run': 'Whispering Run to Little Bear Chair', 'Lower Thunder': 'Lower Thundercloud', 'Upper Thunder': 'Upper Thundercloud' },
    shawnee: { Tecumesh: 'Tecumseh', 'B Quad': 'B. Arrowhead - Quad', 'C High Speed Quad': 'C. Tomahawk - Express', 'D Double': 'D. Tecumseh - Double', 'E Double': 'E. Lookout - Double', 'F Double': 'F. Bushkill - Double', 'G Double': 'G. Little Chief - Double', 'H Carpet': 'H. Little Chief - Carpet', 'I Carpet': 'I. Learning Center - Carpet' },
    saddleback: { Ghat: 'Gnat', 'Col. Bates': 'Colonel Bates', 'Wooly Bugger': 'Woolly Bugger', 'Bee Wee Pass': 'Bea Wee Pass' },
    belleayre: { Winisook: 'Winnisook' },
    hunter: { 'Sleepy Hallow': 'Sleepy Hollow', 'Heuga Express': 'Jimmie Heuga' },
    jackfrost: { 'Ski School Discovery Slope': 'Ski School', 'D-Lift II': 'D2 Lift' },
    stowe: { 'Main Street Headwall': 'Main St. Headwall', 'Gondola Skyride': 'Mansfield Gondola' },
    beavercreek: { 'Beaver Creek Mountain Expressway': 'BC Expressway', 'Lower Beaver Creek Mountain Express Lift': 'Lower BC Mtn Express', 'Upper Beaver Creek Mountain Express Lift': 'Upper BC Mtn Express', Kestral: 'Kestrel', 'Centennial (Willy\'s Face)': 'Centennial - Willy\'s Face', 'Anderson Skiway': 'not in the report', 'Rihubarb Skiway': 'Rhubarb' },
  };
  const base = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)/g, ' ').replace(/['’‘`.]/g, '').replace(/&/g, ' and ')
    .replace(/\bupr\b/g, 'upper').replace(/\blwr\b/g, 'lower').replace(/\bmid\b/g, 'middle').replace(/\bso\b/g, 'south').replace(/\bno\b(?=\s+[a-z])/g, 'north').replace(/\bmtn?\b/g, 'mountain').replace(/\bst\b/g, 'saint')
    .replace(/#/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const DROP = new Set(['the', 'trail', 'trails', 'run', 'glade', 'glades', 'gladed', 'tree', 'trees', 'ski', 'and', 'terrain', 'park', 'skiway', 'race', 'teaching', 'learning', 'area']);
  const VAGUE = new Set(['connector', 'escape', 'headwall', 'bowl', 'link', 'chute', 'crossover', 'cutoff', 'road', 'liftline', 'ridge']);
  const LDROP = new Set(['the', 'lift', 'chair', 'chairlift', 'quad', 'triple', 'double', 'express', 'high', 'speed', 'hsq', 'six', 'pack', 'gondola', 'tram', 'tramway', 'aerial', 'carpet', 'magic', 'conveyor', 'surface', 'tow', 'bar', 't', 'j', 'platter', 'poma', 'detachable', 'fixed', 'grip', 'and', 'ski', 'super', 'handle', 'rope', 'area']);
  const POS = /^(upper|lower|middle)$/;
  const parse = (s, lift) => {
    const all = base(s).split(' ').filter(Boolean), pos = all.filter(t => POS.test(t)).sort().join(' ');
    let core = all.filter(t => !POS.test(t) && !(lift ? LDROP : DROP).has(t));
    if (!core.length) core = all.filter(t => !POS.test(t));
    return { full: [...all].sort().join(' '), core: core.join('').replace(/s$/, ''), kind: /glade|tree|woods/.test(s.toLowerCase()) ? 'glade' : /park/.test(s.toLowerCase()) ? 'park' : '', pos };
  };
  const dist = (a, b) => { // edit distance, small strings only
    if (Math.abs(a.length - b.length) > 2) return 9;
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
    return p[b.length];
  };
  // Returns, for each map name, the indexes of the report rows that describe it.
  function link(mapNames, rows, lift, id) {
    const R = rows.map((r, i) => ({ i, ...parse(r[0], lift) })), used = new Set(), out = mapNames.map(() => []);
    const M = mapNames.map((n, i) => ({ i, n, ...parse((ALIAS[id] || {})[n] || (id === 'sutton' ? n.replace(/^\d+\w? /, '') : n), lift) })); // Mont Sutton's map numbers its trails
    const take = (m, rs) => { if (rs.length) { out[m.i] = rs.map(r => r.i); rs.forEach(r => used.add(r.i)); } };
    const left = () => M.filter(m => m.n && !out[m.i].length);
    for (const m of left()) take(m, R.filter(r => r.full === m.full).slice(0, 1));
    const step = f => { for (const m of left()) { const c = R.filter(r => f(m, r)); if (c.length) { const free = c.filter(r => !used.has(r.i)); take(m, (free.length ? free : c).slice(0, 1)); } } };
    step((m, r) => r.core === m.core && r.pos === m.pos && r.kind === m.kind);
    step((m, r) => r.core === m.core && r.pos === m.pos && !used.has(r.i) && !R.some(q => q !== r && q.core === m.core && q.kind === m.kind && !used.has(q.i)));
    step((m, r) => m.core.length > 5 && r.pos === m.pos && r.kind === m.kind && !/\d/.test(m.core) && dist(m.core, r.core) <= (m.core.length > 8 ? 2 : 1) && !used.has(r.i));
    // One line on the map, several parts in the report (or the other way round).
    for (const m of left()) take(m, R.filter(r => r.core === m.core && r.kind === m.kind && (!m.pos || !r.pos)));
    if (!lift) {
      // Parts the map does not draw separately: "Upper X", "X - Flats", "X 2" all belong to line X.
      const onMap = new Set(M.map(m => m.core + '|' + m.pos + '|' + m.kind));
      for (const r of R) {
        if (used.has(r.i)) continue;
        const cut = rows[r.i][0].match(/^(.{3,}?)\s*-\s*\S/), pre = cut && parse(cut[1], lift).core, num = r.core.replace(/\d+$/, '').replace(/s$/, '');
        const hit = M.filter(m => m.n && !m.pos && ((r.pos && r.core === m.core && r.kind === m.kind && !onMap.has(r.core + '|' + r.pos + '|' + r.kind)) || (pre === m.core && r.kind === m.kind) || (num.length > 3 && num !== r.core && num === m.core)));
        if (hit.length) { hit.forEach(m => out[m.i].push(r.i)); used.add(r.i); }
      }
      // Shortened names, only when there is exactly one candidate each way.
      for (const m of left()) {
        if (m.core.length < 5 || VAGUE.has(m.core)) continue;
        const f = (a, b) => a.pos === b.pos && a.kind === b.kind && (a.core.startsWith(b.core) || a.core.endsWith(b.core) || b.core.startsWith(a.core) || b.core.endsWith(a.core));
        const c = R.filter(r => !used.has(r.i) && r.core.length > 4 && !VAGUE.has(r.core) && f(m, r));
        if (c.length === 1 && left().filter(x => f(x, c[0])).length === 1) take(m, c);
      }
    }
    if (lift) for (const m of left()) { const c = R.filter(r => !used.has(r.i) && m.core.length > 3 && r.core.length > 3 && (r.core.includes(m.core) || m.core.includes(r.core))); if (c.length === 1) take(m, c); }
    return { of: out, missing: rows.map((_, i) => i).filter(i => !used.has(i)) };
  }
  // Several report rows on one line: open if all are open, "part" if only some are.
  const state = (idx, rows) => { if (!idx.length) return 'none'; const s = idx.map(i => rows[i][1]); return s.every(x => x === 1) ? 'open' : s.some(x => x === 1) ? 'part' : s.some(x => x === 2) ? 'hold' : 'closed'; };
  return { link, state };
})();
