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

// Berkshire East and Catamount share one status widget: a check mark is open, a cross is closed.
const dispatch = d => ({
  trails: all(d, '.col-06').filter(r => r.querySelector('.col-6') && r.querySelector('.col-1 i')).map(r => [clean(r.querySelector('.col-6').textContent), /fa-check/.test(r.querySelector('.col-1 i').className) ? 'open' : 'closed']),
  lifts: all(d, '.col-03').filter(r => r.querySelector('i')).map(r => [clean(r.textContent), /fa-check/.test(r.querySelector('i').className) ? 'open' : 'closed']),
});
const title = s => s.toLowerCase().replace(/(^|[\s(+-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
// The visible words and picture labels of a page part, in order
const words = n => { const out = []; (function walk(e) { for (const c of e.childNodes) { if (c.nodeType === 3) { const t = clean(c.textContent); if (t) out.push(t); } else if (c.nodeType === 1 && !/^(script|style|svg|noscript)$/i.test(c.tagName)) { if (/^img$/i.test(c.tagName)) out.push('[' + clean(c.getAttribute('alt')) + ']'); else walk(c); } } })(n); return out; };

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
  berkshireeast: { url: 'https://www.berkshireeast.com/winter/mountain-conditions', parse: dispatch },
  catamount: { url: 'https://catamountski.com/lift-status?tmpl=component', page: 'https://catamountski.com/winter/the-mountain/mountain-conditions', parse: dispatch },
  kingpine: { url: 'https://conditions.kingpine.com/conditions/snow-report/', page: 'https://www.kingpine.com/the-mountain/snow-report/', parse: snowReport },
  ragged: { url: 'https://www.raggedmountainresort.com/mountain-report-cams/', parse: d => {
    // Every status cell has the class "closed", so only the tick or cross picture counts.
    const rows = k => all(d, `td[data-title="${k}"]`).map(n => { const q = t => n.parentElement.querySelector(`td[data-title="${t}"]`); return [clean(n.textContent), /tick/.test(q('Status')?.querySelector('img')?.getAttribute('src') || '') ? 'open' : 'closed', /groomed/i.test(q('Conditions')?.textContent || '') && !/un-?groomed/i.test(q('Conditions').textContent)]; });
    return { trails: rows('Run Name'), lifts: rows('Lift Name') };
  } },
  saskadena: { url: 'https://www.saskadenasix.com/winter/conditions', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const r of all(d, '.node--type-lift-trail')) { const s = r.querySelector('.status'); if (s) out[r.querySelector('.level') ? 'trails' : 'lifts'].push([clean(r.querySelector('.title').textContent), st(s.textContent), /\bgroomed/i.test(r.querySelector('.conditions')?.textContent || '')]); }
    return out;
  } },
  whaleback: { url: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vTfwVYiMuY-cJ5JnFm4pJm1Xs94I7Yfl2KJsCsBGOgTP99octXx3JxyYIur1xQCZKn4r8zOx14JXU2k/pub?single=true&output=csv&gid=0', page: 'https://www.whaleback.com/trail-report', text: true, parse: t => {
    const out = { trails: [], lifts: [] }; let k; // O open, G groomed, X closed, R closed for racing
    for (const c of t.split(/\r?\n|\r/).map(l => l.split(',').map(clean))) {
      if (/^Rating/i.test(c[0])) k = 'trails'; else if (/^Lifts$/i.test(c[1])) k = 'lifts'; else if (/^Key$/i.test(c[1])) break;
      else if (k && c[1] && /^[OGXR]$/i.test(c[2]) && !/hike park/i.test(c[1])) out[k].push([c[1], /[OG]/i.test(c[2]) ? 'open' : 'closed', k === 'trails' && (/G/i.test(c[2]) || /^[GO]$/i.test(c[4]))]);
    }
    return out;
  } },
  powderhorn: { url: 'https://www.powderhorn.com/conditions/', parse: d => {
    const name = (r, q, drop) => { const n = r.querySelector(q).cloneNode(true); all(n, drop).forEach(x => x.remove()); return clean(n.textContent); };
    return { trails: all(d, '.pgri-groom__run').map(r => [name(r, '.pgri-groom__name', '.pgri-groom__dg'), r.querySelector('.pgri-groom__status--open') ? 'open' : 'closed', /groomed/i.test(r.querySelector('.pgri-groom__feats')?.innerHTML || '')]), lifts: all(d, '.pgri-clist--lifts .pgri-clist__row').map(r => [name(r, '.pgri-clist__name', 'none'), st(r.querySelector('.pgri-clist__pill')?.textContent)]) };
  } },
  granby: { url: 'https://granbyranch.com/mountain-info/', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const r of all(d, '.gbr-trail-row')) out[/--lift/.test(r.className) ? 'lifts' : 'trails'].push([clean(r.querySelector('.gbr-trail-row__name').textContent), /--open/.test(r.className) ? 'open' : /--hold/.test(r.className) ? 'hold' : 'closed', !!r.querySelector('.gbr-trail-row__groomed')]);
    return out;
  } },
  blackme: { url: 'https://skiblackmountain.org/mountain-report', note: 'Black Mountain leaves a trail blank when it is not open.', parse: d => {
    const t = all(d, 'table').find(x => /Day Status/.test(x.textContent)), rows = all(t, 'tr').map(r => all(r, 'td').map(c => clean(c.textContent).replace(/[♦\s]*♦\s*/g, ''))).filter(c => c.length > 2 && c[0]);
    return { trails: rows.filter(c => !/backcountry/i.test(c.join())).map(c => [c[0], /open/i.test(c[1]) || /open/i.test(c[4]) ? 'open' : 'closed', /yes|x|groomed|✓|✔/i.test(c[2])]), lifts: [] };
  } },
  bearcreek: { url: 'https://www.bcmountainresort.com/activities/ski-snowboarding/ski-conditions/', parse: d => {
    const out = { trails: [], lifts: [] }, w = words(d.body); let k = 'lifts', o;
    for (const t of w.slice(w.indexOf('Trail and Lift Status') + 1)) {
      if (/^legend$/i.test(t)) break;
      if (/^lifts$/i.test(t)) k = 'lifts'; else if (/^(beginner|more difficult|most difficult|terrain parks?)$/i.test(t)) k = 'trails';
      else if (t[0] !== '[') out[k].push(o = [title(t).replace(/ \(.*/, ''), 'closed', false]);
      else if (o) { if (/^\[(open|on hold)/i.test(t)) o[1] = st(t); if (/^\[groomed/i.test(t)) { o[1] = 'open'; o[2] = true; } }
    }
    out.lifts = out.lifts.filter(l => !/tubing/i.test(l[0]));
    return out;
  } },
  bigrock: { url: 'https://bigrockmaine.com/mountain/trail-report/', parse: d => {
    const cell = (r, n) => clean(r.querySelector('td.column-' + n)?.textContent), rows = i => all(d, `.tablepress-id-${i} tbody tr`);
    return { trails: rows(1).map(r => [cell(r, 2), st(cell(r, 4)), /groomed/i.test(cell(r, 5))]), lifts: rows(2).map(r => [cell(r, 3), st(cell(r, 4))]) };
  } },
  mohawk: { url: 'https://www.mohawkmtn.com/snow-report/', parse: d => {
    const cells = r => all(r, '.cell').map(c => clean(c.textContent)), yes = t => /yes/i.test(t);
    return { trails: all(d, '.trail').map(cells).filter(c => c.length > 5).map(c => [c[0], yes(c[2]) ? 'open' : 'closed', yes(c[5])]), lifts: all(d, '.lift').map(cells).filter(c => c.length > 2).map(c => [c[0], yes(c[2]) ? 'open' : 'closed']) };
  } },
  powderridge: { url: 'https://powderridgepark.com/trail-report/', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const r of all(d, '.sc-rs-cardv')) {
      const n = r.querySelector('.sc-rs-cardv__name').cloneNode(true), name = (all(n, '.sc-rs-diff').forEach(x => x.remove()), clean(n.textContent));
      const lift = /lift/i.test(r.closest('.sc-rs-section')?.querySelector('.sc-rs-section__summary')?.textContent || '');
      if (!/tubing/i.test(name)) out[lift ? 'lifts' : 'trails'].push([name, st(r.querySelector('.sc-rs-pill')?.textContent), all(r, '.sc-rs-feat').some(x => /groomed/i.test(x.getAttribute('title')))]);
    }
    return out;
  } },
  sunlight: { url: 'https://sunlightmtn.com/explore/mountain-status/', parse: d => ({
    trails: all(d, '.trl_nm').map(n => { const g = n.querySelector('span')?.textContent || ''; return [clean(n.textContent.replace(g, '')), /\bopen\b/i.test(n.nextElementSibling?.textContent) ? 'open' : 'closed', /GROOMED/.test(g) && !/NOT_/.test(g)]; }),
    lifts: all(d, 'li').filter(r => /chair|carpet|lift/i.test(r.querySelector('.condens_lgt')?.textContent || '') && r.querySelector('.condens_bld')).map(r => [clean(r.querySelector('.condens_lgt').textContent), st(r.querySelector('.condens_bld').textContent)]),
  }) },
  sutton: { url: 'https://montsutton.com/conditions/', parse: d => ({ trails: all(d, '.flexible_liste_des_pistes_list_row').filter(r => r.querySelector('.-status.-open, .-status.-closed')).map(r => [words(r.querySelector('.flexible_liste_des_pistes_list_cell')).filter(t => t[0] !== '[').join(' '), r.querySelector('.-status.-open') ? 'open' : 'closed', /^dam/i.test(clean(r.querySelector('.-surface')?.textContent))]), lifts: [] }) },
  owlshead: { url: 'https://owlshead.com/conditions-de-ski/', parse: d => ({ trails: all(d, '.table-row').filter(r => r.querySelector('.slope-state span')).map(r => [clean(r.querySelector('.name').textContent), /slope-open/.test(r.querySelector('.slope-state').innerHTML) ? 'open' : 'closed', !!r.querySelector('.icon-damee')]), lifts: [] }) },
  abram: { url: 'https://www.mtabram.com/winter/mountain-report/', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const t of all(d, '.trail-title')) { const v = all(t.closest('.g-cols'), '.w-post-elm-value').map(x => clean(x.textContent)), n = clean(t.textContent); if (v.length) out[/chair|lift|t-bar|carpet|triple|double|tow/i.test(n) ? 'lifts' : 'trails'].push([n, st(v[0]), /yes/i.test(v[1])]); }
    return out;
  } },
  camden: { url: 'https://camdensnowbowl.com/current-conditions/', parse: d => {
    // Trails are listed under a heading that says OPEN or CLOSED.
    const out = { trails: [], lifts: [] }, w = words(d.body), a = w.lastIndexOf('Lifts:'), b = w.lastIndexOf('Trails:'); let s = 'closed';
    w.slice(a, b).forEach((t, i, l) => { if (/^(OPEN|CLOSED|ON HOLD)$/i.test(t) && i > 1) out.lifts.push([title(l[i - 2]), st(t)]); });
    for (const t of w.slice(b + 1)) {
      if (/^web cam/i.test(t)) break;
      if (/:$|^(beginner|intermediate|expert)$/i.test(t)) s = 'closed'; else if (/^(open|closed|on hold)$/i.test(t)) s = st(t); else if (t[0] !== '[') out.trails.push([t, s]);
    }
    return out;
  } },
  bousquet: { url: 'https://bousquetmountain.com/lift-trail-status/', parse: d => {
    // The page holds both an OPEN and a CLOSED label for each row and hides the one that is not true.
    all(d, '.elementor-hidden-desktop.elementor-hidden-mobile').forEach(e => e.remove());
    const out = { trails: [], lifts: [] };
    for (const r of all(d, '.elementor-inner-section')) {
      const w = words(r).filter(t => t[0] !== '['), s = w.slice(1).find(t => /^(open|closed|scheduled|on hold|hold)$/i.test(t));
      if (!w.length || /^(lifts|carpets|trails|open|closed|status)$/i.test(w[0])) continue;
      const lift = /\b(chair|carpet)\b/i.test(w[0]); if (!lift && !s || /tube|tubing/i.test(w[0])) continue;
      out[lift ? 'lifts' : 'trails'].push([title(w[0]).replace(/ \(.*/, ''), s ? st(s) : 'closed', w.some(t => /^groomed/i.test(t))]);
    }
    return out;
  } },
};
