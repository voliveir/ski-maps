// Remembers which trails and lifts were open on the latest report day and on the one before it, so the site can list what was added or removed.
const eastern = t => new Date(t).toLocaleString('sv', { timeZone: 'America/New_York' }); // "2026-12-29 07:40:00"
const join = (a, b) => [...new Set([...(a || []), ...b])];

// log: { day, open, lifts, count, prev, prevLifts, prevDay, prevCount } or undefined. r: one resort's report. Returns the new log.
// lifts is left out on a day when the resort has not listed its lifts yet.
export function track(log, r, now = Date.now()) {
  const open = r.trails.filter(t => t[1] === 1).map(t => t[0]);
  if (!open.length || r.stuck) return log; // many resorts mark everything closed overnight
  const day = r.day || eastern(r.updated || r.checked).slice(0, 10), clock = eastern(now), count = r.count || undefined;
  if (log && day < log.day) return log;
  // Outside 9 AM to 4 PM a list can be half closed or not filled in yet, so a big drop then is not news. Lifts in Colorado start at 11 AM Eastern.
  const late = clock >= day + ' 16', quiet = late || clock < day + ' 09';
  if (log && quiet && open.length < log.open.length / 2) return log;
  const up = (r.lifts || []).filter(l => l[1]).map(l => l[0]), known = log?.lifts || []; // a lift on hold still counts
  const lifts = !up.length || ((late || clock < day + ' 11') && up.length < known.length / 2) ? undefined : up;
  if (!log) return { day, open, lifts, count };
  if (day > log.day) return { day, open, lifts, count, prev: log.open, prevLifts: log.lifts, prevDay: log.day, prevCount: log.count };
  if (late) return { ...log, open: join(log.open, open), lifts: lifts ? join(log.lifts, lifts) : log.lifts, count: Math.max(count || 0, log.count || 0) || undefined }; // closing for the night, so only add
  return { ...log, open, lifts: lifts || log.lifts, count };
}
