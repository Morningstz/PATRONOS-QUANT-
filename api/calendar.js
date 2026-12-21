'use strict';
/* /api/calendar — this week's economic calendar for the desk's event guard.
   → [{ t:title, c:currency, d:ISO date, i:'High'|'Medium'|'Low'|'Holiday', f:forecast, p:previous }] */
const { send } = require('../lib/http');
const FEED = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';

function mapCalendar(rows) {
  return (Array.isArray(rows) ? rows : []).map(r => ({
    t: r.title, c: r.country, d: r.date, i: r.impact, f: r.forecast || '', p: r.previous || '',
  })).filter(r => r.t && r.d && isFinite(Date.parse(r.d)));
}

async function handler(req, res, deps = {}) {
  try {
    const r = await (deps.fetch || fetch)(FEED, { headers: { 'user-agent': 'patronos-desk/1.0' }, signal: AbortSignal.timeout(deps.timeoutMs || 8000) });
    if (!r.ok) throw new Error('calendar feed HTTP ' + r.status);
    res.setHeader('cache-control', 's-maxage=900, stale-while-revalidate=3600');
    const out = mapCalendar(await r.json());
    res.statusCode = 200; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(out));
  } catch (e) { send(res, 502, { error: e.message }); }
}
module.exports = handler;
module.exports.mapCalendar = mapCalendar;
