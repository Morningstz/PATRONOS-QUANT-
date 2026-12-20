'use strict';
/* /api/memes?chain=solana — trending Solana meme pools and the wallets trading them, from GeckoTerminal's
   free public API (no key). Shape matches the desk's Meme radar:
   { at, chain, window:{from,to}, pools:[...], wallets:[...], recent:[...], source }
   Wallet P&L is estimated only from the trades GeckoTerminal returns for the top pools (its last ~300 per pool),
   so it is a short-window view, not a wallet's full history. */
const BASE = 'https://api.geckoterminal.com/api/v2';
const SOL = 'So11111111111111111111111111111111111111112';
const TOP_POOLS = 6;
let cache = null; // { at, data } kept while this server instance is warm

const n = v => (v == null || v === '' || !isFinite(+v)) ? 0 : +v;
const tokenId = id => String(id || '').replace(/^solana_/, '');

function mapPool(p) {
  const a = p.attributes || {}, r = p.relationships || {};
  const tx = (a.transactions || {}).h24 || {};
  return {
    addr: a.address, name: a.name || '', base: tokenId(r.base_token && r.base_token.data && r.base_token.data.id),
    quote: tokenId(r.quote_token && r.quote_token.data && r.quote_token.data.id), price: n(a.base_token_price_usd),
    liq: n(a.reserve_in_usd), vol24: n((a.volume_usd || {}).h24), chg1h: n((a.price_change_percentage || {}).h1),
    chg24: n((a.price_change_percentage || {}).h24), created: a.pool_created_at || '', fdv: n(a.fdv_usd), mcap: n(a.market_cap_usd),
    buys24: n(tx.buys), sells24: n(tx.sells), dex: tokenId(r.dex && r.dex.data && r.dex.data.id),
  };
}

function mapTrade(t, pool) {
  const a = t.attributes || {}, buy = a.kind === 'buy';
  const sym = (pool.name.split(' / ')[0] || '').trim();
  return {
    wallet: a.tx_from_address, kind: buy ? 'buy' : 'sell', token: pool.base, sym, pool: pool.addr,
    usd: n(a.volume_in_usd), qty: n(buy ? a.to_token_amount : a.from_token_amount),
    price: n(buy ? a.price_to_in_usd : a.price_from_in_usd), ts: Date.parse(a.block_timestamp) || 0, tx: a.tx_hash,
  };
}

/* Per wallet, per token: average-cost P&L from the trades we saw, open part marked at the pool price. */
function walletsFrom(trades, priceOf) {
  const W = new Map();
  for (const t of trades) {
    if (!t.wallet || !t.qty) continue;
    let w = W.get(t.wallet); if (!w) W.set(t.wallet, w = { addr: t.wallet, tok: new Map(), trades: 0, volume: 0, last: 0, ts: [] });
    w.trades++; w.volume += t.usd; w.last = Math.max(w.last, t.ts); w.ts.push(t.ts);
    let k = w.tok.get(t.token); if (!k) w.tok.set(t.token, k = { sym: t.sym, token: t.token, bq: 0, cost: 0, sq: 0, proceeds: 0 });
    if (t.kind === 'buy') { k.bq += t.qty; k.cost += t.usd; } else { k.sq += t.qty; k.proceeds += t.usd; }
  }
  const out = [];
  for (const w of W.values()) {
    let realized = 0, unrealized = 0, cost = 0, closed = 0, wins = 0; const positions = [];
    for (const k of w.tok.values()) {
      if (!k.bq) continue; // sells of tokens bought before the window: cost unknown, skip
      const avg = k.cost / k.bq, sold = Math.min(k.sq, k.bq), soldUsd = k.sq ? k.proceeds * (sold / k.sq) : 0;
      const r = soldUsd - avg * sold, held = k.bq - sold, u = held * (priceOf(k.token) || 0) - avg * held;
      const isClosed = held <= k.bq * 0.01;
      realized += r; unrealized += u; cost += k.cost;
      if (isClosed) { closed++; if (r > 0) wins++; }
      positions.push({ sym: k.sym, token: k.token, pnl: +(r + u).toFixed(2), cost: +k.cost.toFixed(2), state: isClosed ? 'closed' : 'holding' });
    }
    if (!cost) continue;
    w.ts.sort((a, b) => a - b);
    const gaps = w.ts.slice(1).map((t, i) => t - w.ts[i]), fast = gaps.filter(g => g < 4000).length;
    const bot = w.trades >= 40 || (gaps.length >= 6 && fast / gaps.length > 0.5);
    const pnl = realized + unrealized;
    positions.sort((a, b) => b.pnl - a.pnl);
    out.push({
      addr: w.addr, pnl: +pnl.toFixed(2), realized: +realized.toFixed(2), unrealized: +unrealized.toFixed(2), roi: +(pnl / cost).toFixed(4),
      cost: +cost.toFixed(2), tokens: positions.length, closed, wins, trades: w.trades, volume: +w.volume.toFixed(2), bot,
      score: +(pnl * (1 + wins / Math.max(1, closed)) * (bot ? 0 : 1)).toFixed(2), last: w.last, positions,
    });
  }
  return out.filter(w => w.pnl > 0 && !w.bot).sort((a, b) => b.score - a.score).slice(0, 60);
}

async function scan(f) {
  const get = async path => {
    const r = await f(BASE + path, { headers: { accept: 'application/json;version=20230302', 'user-agent': 'patronos-desk/1.0' } });
    if (!r.ok) throw new Error('GeckoTerminal HTTP ' + r.status);
    return r.json();
  };
  const tj = await get('/networks/solana/trending_pools?page=1');
  const pools = (tj.data || []).map(mapPool).filter(p => p.addr && p.base && p.base !== SOL).slice(0, 20);
  const top = pools.slice(0, TOP_POOLS);
  const lists = await Promise.all(top.map(p => get(`/networks/solana/pools/${p.addr}/trades`).then(j => (j.data || []).map(t => mapTrade(t, p))).catch(() => [])));
  const recent = lists.flat().filter(t => t.wallet && t.ts).sort((a, b) => b.ts - a.ts);
  const price = new Map(pools.map(p => [p.base, p.price]));
  const ts = recent.map(t => t.ts), now = Date.now();
  return {
    at: now, chain: 'solana', window: { from: ts.length ? Math.min(...ts) : now, to: ts.length ? Math.max(...ts) : now },
    pools, wallets: walletsFrom(recent, t => price.get(t)), recent: recent.slice(0, 200).map(({ qty, ...t }) => t),
    source: 'GeckoTerminal public API · wallet P&L estimated from the last trades of the top ' + top.length + ' pools',
  };
}

module.exports = async function handler(req, res, deps = {}) {
  const send = (s, b) => { res.statusCode = s; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(b)); };
  if (req.method !== 'GET') return send(405, { error: 'Method not allowed' });
  const u = new URL(req.url || '/', 'http://x');
  if ((u.searchParams.get('chain') || 'solana') !== 'solana') return send(400, { error: 'Only chain=solana is supported' });
  try {
    if (!deps.fetch && cache && Date.now() - cache.at < 60e3) return send(200, cache.data);
    const data = await scan(deps.fetch || globalThis.fetch);
    if (!deps.fetch) cache = { at: Date.now(), data };
    return send(200, data);
  } catch (e) { return send(502, { error: e.message }); }
};
module.exports.mapPool = mapPool;
module.exports.walletsFrom = walletsFrom;
module.exports.scan = scan;
