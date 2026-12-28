// Remembers which trails were open on the latest report day and on the one before it, so the site can list what was added or removed.
const eastern = t => new Date(t).toLocaleString('sv', { timeZone: 'America/New_York' }); // "2026-12-29 07:40:00"

// log: { day, open, count, prev, prevDay, prevCount } or undefined. r: one resort's report. Returns the new log.
export function track(log, r, now = Date.now()) {
  const open = r.trails.filter(t => t[1] === 1).map(t => t[0]);
  if (!open.length || r.stuck) return log; // many resorts mark everything closed overnight
  const day = r.day || eastern(r.updated || r.checked).slice(0, 10), clock = eastern(now), count = r.count || undefined;
  if (log && day < log.day) return log;
  // Outside 9 AM to 4 PM a list can be half closed or not filled in yet, so a big drop then is not news.
  const quiet = clock < day + ' 09' || clock >= day + ' 16';
  if (log && quiet && open.length < log.open.length / 2) return log;
  if (!log) return { day, open, count };
  if (day > log.day) return { day, open, count, prev: log.open, prevDay: log.day, prevCount: log.count };
  if (clock >= day + ' 16') return { ...log, open: [...new Set([...log.open, ...open])], count: Math.max(count || 0, log.count || 0) || undefined }; // trails close for the night, so only add
  return { ...log, open, count };
}
