'use strict';
/* /api/news — crypto and market headlines merged from public RSS feeds. A feed that does not answer is skipped.
   → [{ t:title, u:url, s:source, d:ISO date }] newest first */
const { send } = require('../lib/http');
const FEEDS = [
  ['CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/'],
  ['Cointelegraph', 'https://cointelegraph.com/rss'],
  ['Decrypt', 'https://decrypt.co/feed'],
  ['The Block', 'https://www.theblock.co/rss.xml'],
  ['Bitcoin Magazine', 'https://bitcoinmagazine.com/feed'],
  ['CryptoPotato', 'https://cryptopotato.com/feed/'],
  ['BeInCrypto', 'https://beincrypto.com/feed/'],
  ['U.Today', 'https://u.today/rss'],
  ['NewsBTC', 'https://www.newsbtc.com/feed/'],
  ['CNBC', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258'],
  ['MarketWatch', 'https://feeds.content.dowjones.io/public/rss/mw_topstories'],
  ['Federal Reserve', 'https://www.federalreserve.gov/feeds/press_all.xml'],
  ['CNBC Indonesia', 'https://www.cnbcindonesia.com/market/rss'],
  ['BeInCrypto Indonesia', 'https://id.beincrypto.com/feed/'],
];
const KEEP = {}; // the last good answer of each feed, for the minutes in which it says no
const UA = ['patronos-desk/1.0', 'Mozilla/5.0 (compatible; patronos-desk/1.0)'];
const unwrap = s => (s || '').replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&amp;/g, '&').replace(/&#(x?)([0-9a-f]+);/gi, (m, h, n) => { const c = parseInt(n, h ? 16 : 10); return c > 31 && c < 0x10ffff ? String.fromCodePoint(c) : ' '; }).replace(/&nbsp;/g, ' ').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? unwrap(m[1]) : ''; };

function parseRss(xml, source) {
  return (String(xml).match(/<item[\s>][\s\S]*?<\/item>/gi) || []).map(it => {
    const d = Date.parse(tag(it, 'pubDate') || tag(it, 'dc:date'));
    return { t: tag(it, 'title'), u: tag(it, 'link') || tag(it, 'guid'), s: source, d: isFinite(d) ? new Date(d).toISOString() : null };
  }).filter(x => x.t && x.u && /^https?:\/\//.test(x.u));
}

async function handler(req, res, deps = {}) {
  const f = deps.fetch || fetch;
  // some sites refuse one kind of name, some the other: a refused feed is asked once more under the second name
  const ask = async (u, i) => { const r = await f(u, { headers: { 'user-agent': UA[i] }, signal: AbortSignal.timeout(deps.timeoutMs || 5000) }); return r.ok ? r.text() : i ? '' : ask(u, 1); };
  const when = x => Date.parse(x.d) || 0, lists = await Promise.all(FEEDS.map(([s, u]) => ask(u, 0).then(x => parseRss(x, s).sort((a, b) => when(b) - when(a)).slice(0, 16)).catch(() => []).then(l => { if (l.length) KEEP[s] = { l, t: Date.now() }; return l.length || !KEEP[s] || Date.now() - KEEP[s].t > 6 * 36e5 ? l : KEEP[s].l; })));
  const seen = new Set();
  const out = lists.flat().filter(x => !seen.has(x.t) && seen.add(x.t)).sort((a, b) => when(b) - when(a)).slice(0, 220);
  if (!out.length) return send(res, 502, { error: 'No news feed reachable.' });
  res.setHeader('x-feeds', FEEDS.map(([s], i) => s + ' ' + lists[i].length).join(', '));
  res.setHeader('cache-control', 's-maxage=300, stale-while-revalidate=900');
  res.statusCode = 200; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(out));
}
module.exports = handler;
module.exports.parseRss = parseRss;
