'use strict';
/* /api/kalshi — read-only Kalshi prediction markets from Kalshi's public API (no key, no trading).
   GET            → crypto price markets ("BTC above $K on date") in the desk's shape
   GET ?ticker=X  → one market, with result ('yes'|'no'|'') once settled
   GET ?q=words   → open markets whose title matches the words */
const { send } = require('../lib/http');

const BASE = 'https://api.elections.kalshi.com/trade-api/v2';
const SERIES = { KXBTCD: 'BTC', KXETHD: 'ETH', KXSOLD: 'SOL', KXXRPD: 'XRP' };

/* Kalshi sends prices as cents (yes_bid) and, newer, as dollar strings (yes_bid_dollars). */
const px = (m, k) => m[k + '_dollars'] != null && m[k + '_dollars'] !== '' ? +m[k + '_dollars'] : m[k] != null ? +m[k] / 100 : null;
const num = (m, k) => m[k + '_fp'] != null ? +m[k + '_fp'] : +(m[k] || 0);

function mapMarket(m, asset) {
  if (!m || !m.ticker) return null;
  const bid = px(m, 'yes_bid'), ask = px(m, 'yes_ask');
  const sub = m.yes_sub_title || m.subtitle || '';
  const out = {
    platform: 'Kalshi', id: m.ticker, q: [m.title, sub].filter(Boolean).join(' ').trim(),
    end: m.close_time || m.expected_expiration_time || '',
    bid: bid == null ? null : bid, ask: ask == null ? null : ask,
    vol: num(m, 'volume'), url: 'https://kalshi.com/markets/' + String(m.event_ticker || m.ticker).toLowerCase(),
  };
  if (asset && /^greater/.test(m.strike_type || '') && isFinite(+m.floor_strike)) { out.asset = asset; out.type = 'above'; out.K = +m.floor_strike; }
  if (m.result) out.result = String(m.result).toLowerCase();
  return out;
}

async function getJ(f, path) {
  const r = await f(BASE + path, { headers: { accept: 'application/json', 'user-agent': 'patronos-desk/1.0' } });
  if (!r.ok) throw new Error('Kalshi HTTP ' + r.status);
  return r.json();
}

async function cryptoMarkets(f) {
  const lists = await Promise.all(Object.keys(SERIES).map(s =>
    getJ(f, `/markets?series_ticker=${s}&status=open&limit=200`).then(j => (j.markets || []).map(m => mapMarket(m, SERIES[s]))).catch(() => [])));
  return lists.flat().filter(m => m && m.type === 'above' && m.bid != null && m.ask != null && m.ask > 0 && m.vol > 0)
    .sort((a, b) => b.vol - a.vol).slice(0, 120);
}

const words = s => String(s).toLowerCase().replace(/[^a-z0-9$. ]/g, ' ').split(/\s+/).filter(w => w.length > 2);
async function search(f, q) {
  const want = words(q); if (!want.length) return [];
  const j = await getJ(f, '/events?status=open&with_nested_markets=true&limit=200');
  const out = [];
  for (const e of j.events || []) {
    const t = (e.title + ' ' + (e.sub_title || '')).toLowerCase();
    const hit = want.filter(w => t.includes(w)).length;
    if (hit < Math.min(2, want.length)) continue;
    for (const m of (e.markets || []).slice(0, 6)) { const x = mapMarket(Object.assign({ title: e.title }, m), null); if (x && x.bid != null) out.push(Object.assign(x, { hit })); }
  }
  return out.sort((a, b) => b.hit - a.hit || b.vol - a.vol).slice(0, 15).map(({ hit, ...m }) => m);
}

async function handler(req, res, deps = {}) {
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  const f = deps.fetch || globalThis.fetch;
  const u = new URL(req.url || '/', 'http://x');
  try {
    const ticker = u.searchParams.get('ticker'), q = u.searchParams.get('q');
    if (ticker) {
      if (!/^[A-Z0-9.\-]{3,80}$/i.test(ticker)) return send(res, 400, { error: 'bad ticker' });
      const j = await getJ(f, '/markets/' + encodeURIComponent(ticker));
      const series = Object.keys(SERIES).find(s => ticker.toUpperCase().startsWith(s + '-'));
      return send(res, 200, mapMarket(j.market, series && SERIES[series]) || { error: 'not found' });
    }
    if (q) return send(res, 200, await search(f, q.slice(0, 120)));
    res.setHeader && res.setHeader('cache-control', 's-maxage=60');
    return send(res, 200, await cryptoMarkets(f));
  } catch (e) { return send(res, 502, { error: e.message }); }
}
module.exports = handler;
module.exports.mapMarket = mapMarket;
