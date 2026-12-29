// Run this in the browser console on one of the browser-read report pages (listed in README.md). It reads the open page and returns a short summary.
await (async () => {
  const id = { 'smuggs.com': 'smuggs', 'whiteface.com': 'whiteface', 'goremountain.com': 'gore', 'belleayre.com': 'belleayre', 'ski-middlebury.app.alpinemedia.com': 'middlebury', 'dartmouth-skiway.app.alpinemedia.com': 'dartmouth', 'www-titusmountain-com.filesusr.com': 'titus', 'blueknob.com': 'blueknob', 'patspeak.com': 'patspeak' }[location.hostname.replace(/^www\./, '')];
  const clean = s => (s || '').replace(/\s+/g, ' ').trim(), T = new Map(), L = new Map();
  const add = (m, n, s, g) => { const o = m.get(n); if (n && (!o || (s === 'open' && o[0] !== 'open'))) m.set(n, [s, g]); };
  const st = s => /open/i.test(s) && !/closed/i.test(s) ? 'open' : /hold|delay|sched/i.test(s) ? 'hold' : 'closed';
  let updated, expected, day, count;
  const own = ['middlebury', 'dartmouth', 'titus', 'blueknob', 'patspeak'].includes(id), stop = error => JSON.stringify({ id, error }); // these also return every name
  const until = async f => { for (let i = 0; i < 40 && !f(); i++) await new Promise(r => setTimeout(r, 500)); return f(); };
  if (id === 'smuggs') {
    for (const r of document.querySelectorAll('.facility-report_item')) {
      const s = r.querySelector('.facility-report_status'), n = clean(r.querySelector('.facility-report_title')?.textContent).replace(/ open \d.*$/, '').replace(/’/g, "'");
      if (s && !/uphill access/i.test(n)) add(r.querySelector('.facility-report_difficulty') ? T : L, n, st(s.textContent), !!r.querySelector('[class*="--groomed"]'));
    }
    updated = (document.body.textContent.match(/Report Last Updated:\s*([\d/]+ [\d:]+ [ap]m)/i) || [])[1];
  } else if (id === 'middlebury' || id === 'dartmouth') {
    // A green status icon is open (easy trails have a green symbol too, so look only at the icon's tint). The page's own totals, such as "3 of 6 trails open", must agree with what was read.
    const sum = /^(\d+) of (\d+) (lift|trail)s? open$/i, texts = () => [...document.querySelectorAll('[dir=auto]')];
    if (!await until(() => texts().some(e => /trails? open$/i.test(clean(e.textContent))))) return stop('the trail list did not load');
    await new Promise(r => setTimeout(r, 1500));
    const say = { lift: [0, 0], trail: [0, 0] }, got = { lift: [0, 0], trail: [0, 0] }; let k;
    for (const e of texts()) {
      const m = clean(e.textContent).match(sum); if (m) { k = m[3].toLowerCase(); say[k][0] += +m[1]; say[k][1] += +m[2]; continue; }
      const row = e.closest('[style*="height: 50px"]'); if (!k || !row || row.querySelector('[dir=auto]') !== e) continue;
      const n = clean(e.textContent).replace(/’|‘/g, "'"), open = /flood-color="#148F3B"/i.test(row.innerHTML); got[k][0] += open; got[k][1]++;
      if (!/uphill/i.test(n)) add(k === 'lift' ? L : T, n, open ? 'open' : 'closed', /groomed/i.test(row.textContent.replace(e.textContent, '')));
    }
    if (String(Object.values(say)) !== String(Object.values(got))) return stop('totals do not match: page ' + JSON.stringify(say) + ', read ' + JSON.stringify(got));
    count = say.trail[0];
  } else if (id === 'titus') {
    // The page starts with an old saved report and then loads the live one, which it marks "cms".
    if (!await until(() => document.documentElement.dataset.source === 'cms' && document.querySelector('.card.trail'))) return stop('the live report did not load');
    for (const c of document.querySelectorAll('.card.trail, .card.lift')) {
      const n = clean(c.querySelector('.tname')?.textContent), s = clean(c.querySelector('.st')?.textContent);
      if (!/tubing/i.test(n)) add(c.className.includes('lift') ? L : T, n, st(s), false);
    }
    const t = clean(document.body.innerText), u = t.match(/\d+\/\d+\/(\d{4}) · Reported (\d+\/\d+) at (\d+:\d\d) ([ap])\.?m/i); updated = u && `${u[2]}/${u[1]} ${u[3]} ${u[4]}m`;
    count = +(t.match(/Open Trails (\d+) \/ \d+/i) || [])[1] || undefined;
  } else if (id === 'patspeak') {
    if (!await until(() => document.querySelector('.trail-row') && document.querySelector('.lift-row'))) return stop('the trail list did not load');
    for (const r of document.querySelectorAll('.trail-row, .lift-row')) {
      const n = clean(r.querySelector('strong')?.textContent), b = r.querySelector('.badge')?.className || '';
      if (!/park$/i.test(n)) add(r.className.includes('lift-row') ? L : T, n, /badge-open/.test(b) ? 'open' : /hold/.test(b) ? 'hold' : 'closed', !!r.querySelector('[alt="Grooming Icon"]'));
    }
    count = +(clean(document.body.innerText).match(/(\d+) Trails Open/i) || [])[1] || undefined;
  } else if (id === 'blueknob') {
    for (const c of document.querySelectorAll('.column.trail')) {
      const w = c.closest('.wrap'); if (!w.querySelector('.opentrail')) continue; // weather and summary rows
      const v = q => clean(w.querySelector(q)?.parentElement.textContent).replace(/^\w+:\s*/, ''), n = clean(c.textContent), o = v('.opentrail');
      if (!/^(yes|no|open|closed|partial)/i.test(o)) return stop(`unknown status "${o}" for ${n}`);
      add(T, n, /^(yes|open|partial)/i.test(o) ? 'open' : 'closed', /^yes/i.test(v('.groomedtrail')));
    }
    day = (clean(document.body.textContent).match(/Updated:\s*[A-Z][a-z]+day,\s*([A-Z][a-z]+ \d+)/) || [])[1];
  } else {
    for (const c of document.querySelectorAll('.data-name')) {
      const src = c.nextElementSibling?.querySelector('img')?.getAttribute('src') || '', lift = c.className.includes('lift'), n = clean(c.textContent).replace(/’|‘/g, "'");
      if (/uphill|hike park|ride \|/i.test(n)) continue;
      add(lift ? L : T, n, st((src.match(/icon-([\w-]+)\.svg/) || [])[1] || ''), !lift && /icon-groom/i.test(c.parentElement.innerHTML));
    }
    // textContent, because the "Updated:" label is hidden in narrow windows
    const u = document.body.textContent.match(/Updated:\s*(\d+:\d\d [AP]M)\s*,\s*([A-Z][a-z]+ \d+, \d{4})/i); updated = u && u[2] + ' at ' + u[1];
    // Some reports say what they expect to open, such as "Today, we're expecting 7 lifts and 20 trails". Only the dated report text counts.
    const text = clean(document.querySelector('.intro-content-text')?.textContent);
    day = (text.match(/report for:?\s*(?:[a-z]+day,?\s*)?([A-Z][a-z]+ \d+)/i) || [])[1]; // the day the report is for
    count = +(clean(document.body.textContent).match(/Trails (\d+) of \d+/) || [])[1] || undefined; // the resort's own count
    const line = text.split(/[.!?]\s/).find(s => /expect|anticipat|plan|looking forward|kick|start/i.test(s) && /\d+ trails/i.test(s) && /\d+ lifts/i.test(s));
    if (day && line) expected = { day, trails: +line.match(/(\d+) trails/i)[1], lifts: +line.match(/(\d+) lifts/i)[1] };
  }
  const names = (m, s) => [...m].filter(([, v]) => v[0] === s).map(([n]) => n);
  return JSON.stringify({ id, updated: clean(updated), trails: T.size, lifts: L.size, open: names(T, 'open'), hold: names(T, 'hold'), groomed: [...T].filter(([, v]) => v[0] === 'open' && v[1]).map(([n]) => n), liftsOpen: names(L, 'open'), liftsHold: names(L, 'hold'), day, count, expected, ...(own && { all: [...T.keys()], allLifts: [...L.keys()] }) });
})()
