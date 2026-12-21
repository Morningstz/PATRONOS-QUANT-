'use strict';
/* /api/news — crypto headlines merged from public RSS feeds.
   → [{ t:title, u:url, s:source, d:ISO date }] newest first */
const { send } = require('../lib/http');
const FEEDS = [
  ['CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/'],
  ['Cointelegraph', 'https://cointelegraph.com/rss'],
  ['Decrypt', 'https://decrypt.co/feed'],
];
const unwrap = s => (s || '').replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? unwrap(m[1]) : ''; };

function parseRss(xml, source) {
  return (String(xml).match(/<item[\s>][\s\S]*?<\/item>/gi) || []).map(it => {
    const d = Date.parse(tag(it, 'pubDate') || tag(it, 'dc:date'));
    return { t: tag(it, 'title'), u: tag(it, 'link') || tag(it, 'guid'), s: source, d: isFinite(d) ? new Date(d).toISOString() : null };
  }).filter(x => x.t && x.u && /^https?:\/\//.test(x.u));
}

async function handler(req, res, deps = {}) {
  const f = deps.fetch || fetch;
  const lists = await Promise.all(FEEDS.map(([s, u]) => f(u, { headers: { 'user-agent': 'patronos-desk/1.0' }, signal: AbortSignal.timeout(deps.timeoutMs || 6000) })
    .then(r => (r.ok ? r.text() : '')).then(x => parseRss(x, s)).catch(() => [])));
  const seen = new Set();
  const out = lists.flat().filter(x => !seen.has(x.t) && seen.add(x.t)).sort((a, b) => (Date.parse(b.d) || 0) - (Date.parse(a.d) || 0)).slice(0, 60);
  if (!out.length) return send(res, 502, { error: 'No news feed reachable.' });
  res.setHeader('cache-control', 's-maxage=300, stale-while-revalidate=900');
  res.statusCode = 200; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(out));
}
module.exports = handler;
module.exports.parseRss = parseRss;
