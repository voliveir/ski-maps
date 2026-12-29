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
const dispatch = d => {
  const out = { trails: [], lifts: [] }, open = e => /fa-check/.test(e.className) ? 'open' : 'closed';
  for (const k of all(d, '.accordion-item')) { // uphill routes and terrain parks have their own sections, which the resorts don't count as trails
    if (/uphill|hik|bike|park/i.test(k.querySelector('.accordion-header')?.textContent)) continue;
    for (const r of all(k, '.col-06')) { const n = r.querySelector('.col-6'), i = r.querySelector('.col-1 i'); if (n && i && !/uphill/i.test(n.textContent)) out.trails.push([clean(n.textContent), open(i)]); }
    for (const r of all(k, '.col-03')) { const i = r.querySelector('i'); if (i) out.lifts.push([clean(r.textContent), open(i)]); }
  }
  return out;
};
// Stoneham and Mont-Sainte-Anne send their report as a script that fills in the page.
const rcr = (js, dom) => {
  const out = { trails: [], lifts: [] };
  for (const [, id, html] of js.matchAll(/getElementById\('((?:trails|lifts)-[\w-]*day-element[\w-]*)'\)\.innerHTML\s*=\s*'((?:[^'\\]|\\.)*)'/g)) {
    if (/-(xc|ss|fb|sto)$/.test(id)) continue;
    const d = dom(html.replace(/\\(.)/g, '$1')), name = e => clean(e.textContent).replace(/^\w{1,3}\s?-\s/, '');
    for (const r of all(d, '.trail-column-row')) { const n = r.querySelector('.trail-name, .trail-name-list'), i = r.querySelector('.trail-open img'); if (n && i) out.trails.push([name(n), /open|partiel/.test(i.getAttribute('src')) ? 'open' : 'closed', !!r.querySelector('.trail-groom img')]); }
    for (const r of all(d, '.lift-column-row')) { const n = r.querySelector('.lift-name'); if (n) out.lifts.push([name(n), r.querySelector('.lift-open .icon-check') ? 'open' : 'closed']); }
  }
  out.updated = eastern((js.match(/20\d\d-\d\d-\d\d \d+:\d\d/) || [])[0]);
  return out;
};
// "2026-12-28 9:19", Eastern time
const eastern = s => { const m = s?.match(/(\d{4}-(\d\d)-(\d\d)) (\d+):(\d\d)/); return m && `${m[1]}T${m[4].padStart(2, '0')}:${m[5]}:00-0${+m[2] > 3 && +m[2] < 11 || (m[2] === '03' && +m[3] > 13) ? 4 : 5}:00`; };
// "December 29, 2026" with an hour, minutes and "p", Eastern time
const spoken = (date, h, min, ap) => { const x = new Date(date + ' 12:00 UTC'); return isNaN(x) ? undefined : eastern(`${x.toISOString().slice(0, 10)} ${+h % 12 + (/p/i.test(ap) ? 12 : 0)}:${min}`); };
const sutName = r => { const w = words(r.querySelector('.-status').previousElementSibling).filter(t => t[0] !== '['); const n = w[w.length - 1] || ''; return /\(haut/.test(n) ? 'Upper ' + n.replace(/ \(.*/, '') : /\(bas/.test(n) ? 'Lower ' + n.replace(/ \(.*/, '') : n; };
const title = s => s.toLowerCase().replace(/(^|[\s(+-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
// The visible words and picture labels of a page part, in order
const words = n => {
  const out = []; let buf = '';
  const flush = () => { const t = clean(buf); if (t) out.push(t); buf = ''; }; // the parser splits text at every &amp; or &#39;
  (function walk(e) {
    for (const c of e.childNodes) {
      if (c.nodeType === 3) { buf += c.textContent; continue; }
      if (c.nodeType !== 1) continue;
      flush();
      if (/^img$/i.test(c.tagName)) out.push('[' + clean(c.getAttribute('alt')) + ']'); else if (!/^(script|style|svg|noscript)$/i.test(c.tagName)) walk(c);
    }
    flush();
  })(n);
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
    for (const r of all(d, '.node--type-lift-trail')) { const s = r.querySelector('.status'); if (s && !/uphill/i.test(r.textContent)) out[r.querySelector('.level') ? 'trails' : 'lifts'].push([clean(r.querySelector('.title').textContent), st(s.textContent), /\bgroomed/i.test(r.querySelector('.conditions')?.textContent || '')]); }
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
    for (const r of all(d, '.gbr-trail-row')) if (!/uphill|nordic|snowshoe|fat ?bike|hiking/i.test(r.textContent + (r.closest('.gbr-trail-section')?.querySelector('.gbr-trail-trigger__label')?.textContent || ''))) out[/--lift/.test(r.className) ? 'lifts' : 'trails'].push([clean(r.querySelector('.gbr-trail-row__name').textContent), /--open/.test(r.className) ? 'open' : /--hold/.test(r.className) ? 'hold' : 'closed', !!r.querySelector('.gbr-trail-row__groomed')]);
    return out;
  } },
  blackme: { url: 'https://skiblackmountain.org/mountain-report', parse: d => {
    const t = all(d, 'table').find(x => /Day Status/.test(x.textContent)), rows = all(t, 'tr').map(r => all(r, 'td').map(c => clean(c.textContent).replace(/[♦\s]*♦\s*/g, ''))).filter(c => c.length > 2 && c[0]);
    return { trails: rows.filter(c => !/backcountry/i.test(c.join())).map(c => [c[0], /open/i.test(c[1]) ? 'open' : 'closed', /^(yes|x$|groomed)/i.test(c[2])]), lifts: [] };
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
    trails: all(d, '.trl_nm').filter(n => !/hike-out|(green|orange) route/i.test(n.textContent)).map(n => { const g = n.querySelector('span')?.textContent || ''; return [clean(n.textContent.replace(g, '')), /\bopen\b/i.test(n.nextElementSibling?.textContent) ? 'open' : 'closed', /GROOMED/.test(g) && !/NOT_/.test(g)]; }),
    lifts: all(d, 'li').filter(r => /chair|carpet|lift/i.test(r.querySelector('.condens_lgt')?.textContent || '') && r.querySelector('.condens_bld')).map(r => [clean(r.querySelector('.condens_lgt').textContent), st(r.querySelector('.condens_bld').textContent)]),
  }) },
  sutton: { url: 'https://montsutton.com/conditions/', parse: d => ({ trails: all(d, '.flexible_liste_des_pistes_list_row').filter(r => r.querySelector('.-status.-open, .-status.-closed')).map(r => [sutName(r), r.querySelector('.-status.-open') ? 'open' : 'closed', /^dam/i.test(clean(r.querySelector('.-surface')?.textContent))]), lifts: [] }) },
  owlshead: { url: 'https://owlshead.com/conditions-de-ski/', parse: d => ({ trails: all(d, '.table-row').filter(r => r.querySelector('.slope-state span')).map(r => [clean(r.querySelector('.name').textContent), /slope-open/.test(r.querySelector('.slope-state').innerHTML) ? 'open' : 'closed', !!r.querySelector('.icon-damee')]), lifts: all(d, '.section-piste .slope-name').filter(r => !/parc|randonn/i.test(r.textContent)).map(r => [clean(r.querySelector('.label-title')?.textContent).replace(/^\d+\. /, ''), r.querySelector('.section-open') ? 'open' : 'closed']), updated: eastern((d.body.textContent.match(/Dernière modification:\s*([\d-]+ [\d:]+)/) || [])[1]) }) },
  abram: { url: 'https://www.mtabram.com/winter/mountain-report/', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const t of all(d, '.trail-title')) { const v = all(t.closest('.g-cols'), '.w-post-elm-value').map(x => clean(x.textContent)), n = clean(t.textContent); if (v.length && !/uphill/i.test(n)) out[/chair|wayback|lift|t-bar|carpet|triple|double|tow/i.test(n) ? 'lifts' : 'trails'].push([n, st(v[0]), /yes/i.test(v[1])]); }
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
      if (!w.length || /^(lifts|carpets|trails|open|closed|scheduled|on hold|status)$/i.test(w[0])) continue;
      const lift = /\b(chair|carpet)\b/i.test(w[0]); if (!lift && !s || /tube|tubing/i.test(w[0])) continue;
      out[lift ? 'lifts' : 'trails'].push([title(w[0]).replace(/ \(.*/, '').replace(/ St$/, ' Street'), s ? st(s) : 'closed', w.some(t => /^groomed/i.test(t))]);
    }
    return out;
  } },
  stoneham: { url: 'https://ski-stoneham.com/refresh/refresh.php?lang=fr', page: 'https://ski-stoneham.com/montagne/conditions/conditions-generales/', text: true, parse: rcr },
  msa: { url: 'https://mont-sainte-anne.com/refresh/refresh.php?lang=fr', page: 'https://mont-sainte-anne.com/conditions-de-neige-ski-alpin/', text: true, parse: rcr },
  blacknh: { url: 'https://www.blackmt.com/conditions', parse: d => {
    // Columns of names are followed by columns of statuses. If the two ever differ in length, the page can't be trusted.
    const out = { trails: [], lifts: [] }, w = words(d.body); let names = [], stat = [], k = 'lifts';
    const pair = () => { if (stat.length !== names.length) throw Error('names and statuses do not line up'); names.forEach((n, i) => out[k].push([n, st(stat[i])])); names = []; stat = []; };
    for (const t of w.slice(w.findIndex(x => /^Trail & Lift Status/i.test(x)) + 1)) {
      if (!/[a-z0-9]/i.test(t)) continue;
      if (/^(open|closed|on hold|hold)$/i.test(t)) { stat.push(t); continue; }
      if (stat.length) pair();
      if (/^physical address/i.test(t)) break;
      if (/^lifts$/i.test(t)) continue;
      if (/^(beginner|intermediate|advanced|experts? only|extreme)/i.test(t)) k = 'trails'; else names.push(t);
    }
    return out;
  } },
  killington: { url: 'https://killington.com/lifts-and-trails-status', parse: d => {
    // Terrain parks and uphill routes are listed as trails too, but the resort doesn't count them.
    const trails = [], g = { green: 'g', blue: 'b', black: 'k', double_black: 'x' }, state = s => /^(open|hold)$/.test(s) ? s : 'closed';
    for (const s of all(d, '.area-section')) for (const r of all(s, '.trail-row')) if (r.getAttribute('data-type') === 'alpine_trail') trails.push([clean(r.querySelector('.trail-name').textContent), state(r.getAttribute('data-trail-status')), /feature::groomed/.test(r.getAttribute('data-filter-values')), g[r.getAttribute('data-difficulty')] || '', clean(s.querySelector('h2')?.textContent)]);
    return { trails, lifts: all(d, '.lift-row').map(r => { const n = r.querySelector('.lift-name').cloneNode(true); all(n, 'svg, .lift-type').forEach(x => x.remove()); return [clean(n.textContent), state(r.getAttribute('data-lift-status'))]; }) };
  } },
  camelback: { url: 'https://conditions.camelbackresort.com/conditions/', parse: d => {
    const out = snowReport(d), held = all(d, '.SnowReport-Lift').map(e => all(e, '.SnowReport-sr-label').some(l => /on hold/i.test(l.textContent)));
    out.lifts = out.lifts.map(([n, s, g], i) => [n, held[i] ? 'hold' : s, g]).filter(l => !/tubing/i.test(l[0])); // a lift can say both "Open" and "On Hold"
    const u = clean(d.body.textContent).match(/Updated:\s*(\d+):(\d\d)\s*([ap])m,\s*([A-Z]+ \d+, \d{4})/i), day = u && new Date(u[4] + ' 12:00 UTC');
    if (u && !isNaN(day)) out.updated = eastern(`${day.toISOString().slice(0, 10)} ${+u[1] % 12 + (/p/i.test(u[3]) ? 12 : 0)}:${u[2]}`);
    return out;
  } },
  plattekill: { url: 'https://plattekill.com/on-the-trail/', parse: d => {
    // One table holds everything: a heading row starts each part, and "MG" in the surface column means machine groomed.
    const out = { trails: [], lifts: [] }; let k;
    for (const r of all(d, 'table.tablepress tr')) {
      const c = [...r.children].map(x => clean(x.textContent)), date = c.length === 1 && c[0].match(/^\d+\/\d+\/\d{4}$/);
      if (date) out.note = `Plattekill’s report is dated ${date[0]}.`;
      if (c.length < 2) { if (/^(easiest|more difficult|most difficult|experts? only)$/i.test(c[0])) k = 'trails'; else if (/^lifts$/i.test(c[0])) k = 'lifts'; else if (/^snow$/i.test(c[0])) k = ''; }
      else if (k && /^(open|closed|partial|on hold|hold)/i.test(c[1]) && !/tubing|terrain park/i.test(c[0])) out[k].push([c[0].replace(/^(.*) \((lower|upper)\)$/i, '$2 $1'), st(c[1]), /\bMG/.test(c[2])]);
    }
    return out;
  } },
  mountaincreek: { url: 'https://mountaincreek.com/skiing-riding/mountain-report/snow-overview/', parse: d => {
    // Each peak has a lift table and a trail table; the status is the title of a picture.
    const rows = k => all(d, 'table.pt').filter(t => clean(t.querySelector('th')?.textContent) === k).flatMap(t => all(t, 'tbody tr')).map(r => all(r, 'td')).filter(c => c.length > 1).map(c => [clean(c[0].textContent), st(c[1].querySelector('img')?.getAttribute('title') || '')]);
    return { trails: rows('Trail'), lifts: rows('Lift') };
  } },
  mountpeter: { url: 'https://mtpeter.com/snow-report/', parse: d => {
    const rows = k => all(d, '.snow-report-table table').filter(t => k.test(clean(t.querySelector('th')?.textContent))).flatMap(t => all(t, 'tbody tr')).map(r => all(r, 'td').map(c => clean(c.textContent))).filter(c => c[0] && !/tubing/i.test(c[0]));
    const trails = rows(/^trail/i).map(c => [c[0].replace(/^(.*) (upper|lower)$/i, '$2 $1'), st(c[1]), /\bMG\b/.test(c[3])]), skiing = trails.some(t => t[1] === 'open');
    const date = (all(d, 'p').map(p => clean(p.textContent)).join(' ').match(/Report for:\s*([A-Z][a-z]+ \d+, \d{4})/) || [])[1];
    // The lift list can say "Open" before the season starts, so no lift counts as open while every trail is closed.
    return { trails, lifts: rows(/^lift/i).map(c => [c[0], skiing ? st(c[1]) : 'closed']), note: date && `Mount Peter’s report is dated ${date}.` };
  } },
  thunderridge: { url: 'https://thunderridgeski.com/the-mountain/snow-report/', parse: d => {
    const out = { trails: [], lifts: [] };
    for (const t of all(d, '.trail-title')) {
      const n = title(clean(t.textContent)), s = clean(t.parentElement.querySelector('.w-post-elm-value')?.textContent);
      if (n && s) out[/ (chair|lift)$/i.test(n) ? 'lifts' : 'trails'].push([n, st(s)]);
    }
    const u = clean(d.body.textContent).match(/Updated at\s*(\d{4}-\d\d-\d\d)\s*(\d+):(\d\d)\s*([ap])m/i);
    if (u) out.updated = eastern(`${u[1]} ${+u[2] % 12 + (/p/i.test(u[4]) ? 12 : 0)}:${u[3]}`);
    return out;
  } },
  windham: { url: 'https://www.windhammountainclub.com/mountain-report/', parse: d => {
    // The page repeats its lists in a pop-up, so only the main report counts. Terrain parks have their own list.
    const out = { trails: [], lifts: [] }; let k;
    for (const e of all(d, '.snow-dashboard--page .snow-dashboard__col-title, .snow-dashboard--page .snow-dashboard__status')) {
      if (/col-title/.test(e.className)) { k = { 'trail status': 'trails', 'lift status': 'lifts' }[clean(e.textContent).toLowerCase()]; continue; }
      if (k) out[k].push([clean(e.querySelector('.snow-dashboard__status-name').textContent).replace(/ \(\w-lift\)$/i, ''), st((e.querySelector('.circle-status')?.className || '').replace('circle-status', '')), /groomed/i.test(e.querySelector('.snow-dashboard__status-meta')?.textContent || '')]);
    }
    const u = clean(d.querySelector('.snow-dashboard--page .snow-dashboard__updated')?.textContent).match(/([A-Z][a-z]+ \d+, \d{4}) - (\d+):(\d\d) ([AP])M/); if (u) out.updated = spoken(...u.slice(1));
    return out;
  } },
  tenney: { url: 'https://skitenney.propapps.io/snow-report/', page: 'https://skitenney.com/snow-report/', parse: d => {
    const out = snowReport(d), text = clean(d.body.textContent), date = t => { const x = new Date(t + ' 12:00 UTC'); return isNaN(x) ? '' : x.toISOString().slice(0, 10); };
    out.trails = out.trails.filter(t => !/uphill/i.test(t[0]));
    const u = text.match(/Updated:\s*(\d+):(\d\d)\s*([ap])m,\s*([A-Z][a-z]+ \d+, \d{4})/i);
    if (u) out.updated = eastern(`${date(u[4])} ${+u[1] % 12 + (/p/i.test(u[3]) ? 12 : 0)}:${u[2]}`);
    // On a day the resort calls off, such as "suspending operations today, December 29th", the list can still show trails as open.
    const off = text.match(/(?:suspend\w*|cancel\w*) operations (?:for )?today,?\s*(?:[a-z]+day,?\s*)?([A-Z][a-z]+ \d+)/i), today = new Date().toLocaleString('sv', { timeZone: 'America/New_York' }).slice(0, 10);
    if (off && date(off[1] + ', ' + today.slice(0, 4)) === today) { out.note = 'Tenney says it is not operating today, so everything shows as closed.'; for (const r of [...out.trails, ...out.lifts]) r[1] = 'closed'; }
    return out;
  } },
  westmountain: { url: 'https://westmountain.com/trail-conditions/', parse: d => {
    // "Opening Jan. 2 (weather permitting)" is not open yet, so only the exact word counts.
    const rows = k => all(d, 'table.pp-table-content').filter(t => k.test(clean(t.querySelector('th')?.textContent))).flatMap(t => all(t, 'tbody tr')).map(r => all(r, 'td').map(c => clean(c.textContent))).filter(c => c[0]);
    const open = s => /^(partially )?open$/i.test(s) ? 'open' : /hold|delay/i.test(s) ? 'hold' : 'closed';
    const lifts = rows(/^lifts$/i).filter(c => !/tubing/i.test(c[0])).map(c => [c[0].replace(/ \(.*/, ''), open(c[1])]), running = lifts.some(l => l[1] !== 'closed');
    // Out of season a glade can stay marked open, so no trail counts as open while every lift is closed.
    return { trails: rows(/^trails$/i).map(c => [c[0], running ? open(c[2]) : 'closed', /\bMG\b/.test(c[3])]), lifts };
  } },
  massif: { url: 'https://massifdusud.net/fr/ouvertures', text: true, parse: t => {
    // The page carries its data as text. Summer bike trails are in the same place, so only the winter part counts.
    const w = t.replace(/\\"/g, '"').split('"seasonType":').find(p => p.startsWith('"winter"')) || '', trails = [];
    for (const k of w.split(/"slopeList":/).slice(1)) for (const m of k.matchAll(/"groomed":(true|false),"open":(true|false),"info":\{"name":"([^"]+)"/g)) if (!/ascension/i.test(m[3])) trails.push([clean(m[3]).replace(/ \(\w+\)$/, ''), m[2] === 'true' ? 'open' : 'closed', m[1] === 'true']);
    return { trails, lifts: [] };
  } },
};
