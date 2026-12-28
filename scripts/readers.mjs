// One reader per resort site. Each parse() takes a DOM document (or JSON) and returns
// { trails: [[name, status, groomed]], lifts: [[name, status]], updated }
// status is "open", "closed" or "hold".
const clean = s => (s || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();
const st = s => /partial|open|green|check/i.test(s) && !/closed/i.test(s) ? 'open' : /hold|clock|schedul|triangle/i.test(s) ? 'hold' : 'closed';
const all = (n, q) => [...n.querySelectorAll(q)];

// Bolton Valley, Jay Peak and Waterville Valley share one snow-report system.
const snowReport = d => {
  const row = e => {
    const labels = all(e, '.SnowReport-item-status .SnowReport-sr-label').map(x => x.textContent.trim());
    return [clean(e.querySelector('.SnowReport-feature-title').textContent), st(labels.find(l => /open|closed|hold|sched/i.test(l)) || 'closed'), labels.some(l => /^groomed/i.test(l))];
  };
  return { trails: all(d, '.SnowReport-Trail').map(row), lifts: all(d, '.SnowReport-Lift').map(row) };
};
// Belleayre, Gore and Whiteface share one conditions page.
const orda = d => {
  const out = { trails: [], lifts: [] };
  for (const n of all(d, '.data-name')) { // a row can hold several lifts, so go cell by cell
    const src = n.nextElementSibling?.querySelector('img')?.getAttribute('src') || '';
    const lift = n.className.includes('lift');
    out[lift ? 'lifts' : 'trails'].push([clean(n.textContent), st((src.match(/icon-([\w-]+)\.svg/) || [])[1] || ''), !lift && /groom/i.test(n.parentElement.innerHTML)]);
  }
  out.updated = (d.body.textContent.match(/Conditions for\s+([^\n]*?\d{4} at \d+:\d+ [ap]m)/i) || [])[1];
  return out;
};

export const READERS = {
  loveland: { url: 'https://skiloveland.com/trail-lift-report/', note: 'Loveland does not update this page for daily weather or mechanical closures.', parse: d => {
    const seen = {};
    for (const r of all(d, 'tr')) {
      const n = r.querySelector('.column-3'), i = r.querySelector('.column-2 img');
      if (n && i) seen[clean(n.textContent)] = [clean(n.textContent), st((i.getAttribute('src').match(/([\w-]+)\.png/) || [])[1] || ''), /grooming/.test(r.querySelector('.column-4')?.innerHTML || '')];
    }
    const lifts = all(d, '.tablepress-table-name').map(e => clean(e.textContent)).map(t => { const p = t.split(/\s[-–]\s|\s*[-–]\s*(?=open|closed)/i); return [p[0], st(p.slice(1).join(' '))]; });
    return { trails: Object.values(seen), lifts };
  } },
  greekpeak: { url: 'https://www.greekpeak.net/ski-ride/current-conditions/', parse: d => {
    const row = r => { const t = all(r, 'td'); return t.length < 3 ? null : [clean(t[0].textContent), /-open/.test(t[1].className + t[2].className) ? 'open' : 'closed', !!t[0].querySelector('[aria-label=Groomed]')]; };
    return { trails: all(d, '#gp-trail-table tr').map(row).filter(Boolean), lifts: all(d, '#gp-lift-table tr').map(row).filter(Boolean) };
  } },
  magic: { url: 'https://www.magicmtn.com/snow-report', parse: d => {
    const [lift, ...rest] = all(d, 'table').map(t => all(t, 'tr').slice(1).map(r => all(r, 'td').map(c => c.textContent.trim())).filter(c => c.length));
    return { trails: rest.flat().map(c => [clean(c[0]), c[1] ? 'open' : 'closed', !!c[2]]), lifts: lift.map(c => [clean(c[0]).replace(/\s*[\d,]+'$/, ''), c[1] ? 'open' : 'closed']) };
  } },
  bolton: { url: 'https://snow.boltonvalley.com/snow-report/snow/printable-report/', parse: snowReport },
  jay: { url: 'https://digital.jaypeakresort.com/conditions/snow-report/snow-report/', parse: snowReport },
  waterville: { url: 'https://features.waterville.com/propsnow/', parse: snowReport },
  smuggs: { url: 'https://www.smuggs.com/conditions/winter-report/', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const r of all(d, '.facility-report_item')) {
      const s = r.querySelector('.facility-report_status');
      const name = clean(r.querySelector('.facility-report_title').textContent).replace(/ open \d.*$/, '');
      if (s && !/uphill access/i.test(name)) out[r.querySelector('.facility-report_difficulty') ? 'trails' : 'lifts'].push([name, st(s.textContent), !!r.querySelector('.--groomed')]);
    }
    out.updated = (d.body.textContent.match(/Report Last Updated:\s*([\d/]+ [\d:]+ [ap]m)/i) || [])[1];
    return out;
  } },
  burke: { url: 'https://www.skiburke.com/the-mountain/weather-conditions', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const t of all(d, 'table')) {
      const head = t.querySelector('thead')?.textContent || '';
      if (!/Trail Name|Lift Name/.test(head)) continue;
      for (const r of all(t, 'tbody tr')) {
        const icons = all(r, '[uk-icon]').map(e => e.getAttribute('uk-icon'));
        const name = all(r, 'td').map(c => clean(c.textContent)).find(Boolean);
        if (name) out[/Lift Name/.test(head) ? 'lifts' : 'trails'].push([name, icons.some(i => /circle-check/.test(i)) ? 'open' : 'closed', icons.some(i => /snowplow/.test(i))]);
      }
    }
    return out;
  } },
  cannon: { url: 'https://www.cannonmt.com/trails-lifts', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const r of all(d, 'tr')) {
      const t = all(r, 'td'), i = t[0]?.querySelector('[aria-label]');
      if (!i || t.length < 2) continue;
      const name = clean(t.slice(1).map(c => c.textContent).find(x => x.trim())).replace(/\s*\d+(:\d+)? [ap]\.m\..*$/, '');
      out[t.length > 2 ? 'trails' : 'lifts'].push([name, st(i.getAttribute('aria-label')), /groomer/.test(r.innerHTML)]);
    }
    return out;
  } },
  bigbear: { url: 'https://ski-bigbear.com/conditions-trail-map', parse: d => {
    const out = { trails: [], lifts: [] }, none = /no trails are open|closed for the season/i.test(d.body.textContent);
    for (const r of all(d, 'tr')) {
      const n = clean(r.querySelector('th')?.textContent), s = clean(r.querySelector('td')?.textContent);
      if (!n || /^(forecast|snow surface|snowmaking|base depth|recent snowfall)$/i.test(n) || !/^(open|closed|groomed|tbd|first priority|second priority|third priority)/i.test(s)) continue;
      out[/(chair|carpet)( \d)?$/i.test(n) && !/ to /i.test(n) ? 'lifts' : 'trails'].push([n, !none && /^(open|groomed)/i.test(s) ? 'open' : 'closed', /groomed/i.test(s)]);
    }
    return out;
  } },
  montage: { url: 'https://www.montagemountainresorts.com/trails', note: 'Montage does not say when it last updated this list.', parse: d => {
    const out = { trails: [], lifts: [] }; let k = 'trails';
    for (const r of all(d, 'tr')) {
      const c = [...r.children].map(x => clean(x.textContent));
      if (c[1] === 'TRAIL' || c[1] === 'LIFT') { k = c[1] === 'LIFT' ? 'lifts' : 'trails'; continue; }
      if (c[1]) out[k].push([c[1], st(c[2]), !!c[3]]);
    }
    return out;
  } },
  shawnee: { url: 'https://www.shawneemt.com/wp-json/shawnee-widget/v1/weather/', page: 'https://www.shawneemt.com/mountain/snow-report/', json: true, parse: j => {
    const row = t => [t.friendly, t.open ? 'open' : 'closed', !!t.groomed];
    return { trails: Object.values(j.addtl.trails).flatMap(g => Object.values(g)).filter(t => t?.friendly).map(row), lifts: Object.values(j.addtl.lifts).map(row), updated: j.addtl.last_updated };
  } },
  saddleback: { url: 'https://saddlebackapi.netlify.app/.netlify/functions/getAll', page: 'https://www.saddlebackmaine.com/mountain-report/', json: true, parse: j => {
    const out = { trails: [], lifts: [], updated: j.data.respTimestamp }, seen = new Set();
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (o.name && o.openingStatus && !seen.has(o.id)) { seen.add(o.id); if (o.type === 'SKI_LIFT' || o.type === 'TRAIL') out[o.type === 'SKI_LIFT' ? 'lifts' : 'trails'].push([clean(o.name), o.openingStatus === 'OPEN' ? 'open' : /DELAY|HOLD|FORECAST/.test(o.openingStatus) ? 'hold' : 'closed', /^(GROOMED|true)/.test(String(o.groomingStatus ?? o.groomed))]); }
      Object.values(o).forEach(walk);
    })(j.data);
    return out;
  } },
  whiteface: { url: 'https://whiteface.com/mountain/conditions/print/', parse: orda },
  gore: { url: 'https://goremountain.com/the-mountain/conditions/print/', parse: orda },
  belleayre: { url: 'https://www.belleayre.com/mountain/conditions/print/', parse: orda },
};
