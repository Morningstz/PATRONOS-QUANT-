'use strict';
/* /api/calendar — this week's economic calendar for the desk's event guard.
   → [{ t:title, c:currency, d:ISO date, i:'High'|'Medium'|'Low'|'Holiday', f:forecast, p:previous }]
   The free feed answers "too many requests" (429) at times. So: ask it rarely (the CDN keeps an answer for 30 minutes and may
   serve it for a day while it refreshes), and when it refuses, answer with this server's last good copy (max 24 h old). */
const { send } = require('../lib/http');
const FEED = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json', KEEP = 24 * 36e5;
let last = null; // { at, rows }

function mapCalendar(rows) {
  return (Array.isArray(rows) ? rows : []).map(r => ({
    t: r.title, c: r.country, d: r.date, i: r.impact, f: r.forecast || '', p: r.previous || '',
  })).filter(r => r.t && r.d && isFinite(Date.parse(r.d)));
}

async function handler(req, res, deps = {}) {
  const now = deps.now ? deps.now() : Date.now();
  const reply = (rows, cache) => { res.statusCode = 200; res.setHeader('cache-control', cache); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(rows)); };
  try {
    const r = await (deps.fetch || fetch)(FEED, { headers: { 'user-agent': 'patronos-desk/1.0' }, signal: AbortSignal.timeout(deps.timeoutMs || 8000) });
    if (!r.ok) throw new Error('calendar feed HTTP ' + r.status);
    const out = mapCalendar(await r.json());
    if (!out.length) throw new Error('calendar feed is empty');
    last = { at: now, rows: out };
    reply(out, 'public, s-maxage=1800, stale-while-revalidate=86400, stale-if-error=86400');
  } catch (e) {
    if (last && now - last.at < KEEP) return reply(last.rows, 'public, s-maxage=300, stale-while-revalidate=86400');
    send(res, 502, { error: e.message });
  }
}
module.exports = handler;
module.exports.mapCalendar = mapCalendar;
