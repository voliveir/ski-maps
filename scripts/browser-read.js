// Run this in the browser console on one of the four browser-read report pages (listed in README.md). It reads the open page and returns a short summary.
(() => {
  const id = { 'smuggs.com': 'smuggs', 'whiteface.com': 'whiteface', 'goremountain.com': 'gore', 'belleayre.com': 'belleayre' }[location.hostname.replace(/^www\./, '')];
  const clean = s => (s || '').replace(/\s+/g, ' ').trim(), T = new Map(), L = new Map();
  const add = (m, n, s, g) => { const o = m.get(n); if (n && (!o || (s === 'open' && o[0] !== 'open'))) m.set(n, [s, g]); };
  const st = s => /open/i.test(s) && !/closed/i.test(s) ? 'open' : /hold|delay|sched/i.test(s) ? 'hold' : 'closed';
  let updated, expected, day, count;
  if (id === 'smuggs') {
    for (const r of document.querySelectorAll('.facility-report_item')) {
      const s = r.querySelector('.facility-report_status'), n = clean(r.querySelector('.facility-report_title')?.textContent).replace(/ open \d.*$/, '').replace(/’/g, "'");
      if (s && !/uphill access/i.test(n)) add(r.querySelector('.facility-report_difficulty') ? T : L, n, st(s.textContent), !!r.querySelector('[class*="--groomed"]'));
    }
    updated = (document.body.textContent.match(/Report Last Updated:\s*([\d/]+ [\d:]+ [ap]m)/i) || [])[1];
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
  return JSON.stringify({ id, updated: clean(updated), trails: T.size, lifts: L.size, open: names(T, 'open'), hold: names(T, 'hold'), groomed: [...T].filter(([, v]) => v[0] === 'open' && v[1]).map(([n]) => n), liftsOpen: names(L, 'open'), liftsHold: names(L, 'hold'), day, count, expected });
})()
