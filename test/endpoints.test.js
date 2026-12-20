'use strict';
const test = require('node:test');
const assert = require('node:assert');

function mockRes() {
  const r = { statusCode: 0, headers: {}, body: '' };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; };
  r.end = b => { r.body = b; };
  r.json = () => JSON.parse(r.body);
  return r;
}
const ok = j => ({ ok: true, status: 200, json: async () => j });

test('kalshi: crypto markets mapped to desk shape (cents and dollar fields)', async () => {
  const kalshi = require('../api/kalshi');
  const fetch = async url => {
    if (url.includes('series_ticker=KXBTCD')) return ok({ markets: [
      { ticker: 'KXBTCD-26DEC2117-T99999.99', event_ticker: 'KXBTCD-26DEC2117', title: 'Bitcoin price on Dec 21, 2026?', yes_sub_title: '$100,000 or above',
        strike_type: 'greater', floor_strike: 99999.99, yes_bid: 41, yes_ask: 44, volume: 1200, close_time: '2026-12-21T22:00:00Z' },
      { ticker: 'KXBTCD-26DEC2117-B1', event_ticker: 'KXBTCD-26DEC2117', title: 'x', strike_type: 'between', floor_strike: 1, cap_strike: 2, yes_bid: 1, yes_ask: 2 }] });
    if (url.includes('series_ticker=KXETHD')) return ok({ markets: [
      { ticker: 'KXETHD-26DEC2117-T3999.99', event_ticker: 'KXETHD-26DEC2117', title: 'Ethereum price?', strike_type: 'greater_or_equal', floor_strike: 3999.99,
        yes_bid_dollars: '0.2500', yes_ask_dollars: '0.2700', volume_fp: '50.00', close_time: '2026-12-21T22:00:00Z' }] });
    return ok({ markets: [] });
  };
  const res = mockRes();
  await kalshi({ method: 'GET', url: '/api/kalshi' }, res, { fetch });
  const j = res.json();
  assert.equal(res.statusCode, 200);
  assert.equal(j.length, 2);
  const btc = j.find(m => m.asset === 'BTC');
  assert.deepEqual([btc.type, btc.K, btc.bid, btc.ask, btc.platform], ['above', 99999.99, 0.41, 0.44, 'Kalshi']);
  assert.equal(btc.url, 'https://kalshi.com/markets/kxbtcd-26dec2117');
  const eth = j.find(m => m.asset === 'ETH');
  assert.deepEqual([eth.bid, eth.ask, eth.vol], [0.25, 0.27, 50]);
});

test('kalshi: ticker lookup returns settlement result; bad ticker rejected', async () => {
  const kalshi = require('../api/kalshi');
  const fetch = async () => ok({ market: { ticker: 'KXBTCD-26DEC2117-T99999.99', title: 't', result: 'yes', yes_bid: 99, yes_ask: 100 } });
  let res = mockRes();
  await kalshi({ method: 'GET', url: '/api/kalshi?ticker=KXBTCD-26DEC2117-T99999.99' }, res, { fetch });
  assert.equal(res.json().result, 'yes');
  res = mockRes();
  await kalshi({ method: 'GET', url: '/api/kalshi?ticker=../../x' }, res, { fetch });
  assert.equal(res.statusCode, 400);
});

test('kalshi: upstream failure is a 502, never fake data', async () => {
  const kalshi = require('../api/kalshi');
  const res = mockRes();
  await kalshi({ method: 'GET', url: '/api/kalshi?q=bitcoin price' }, res, { fetch: async () => ({ ok: false, status: 503 }) });
  assert.equal(res.statusCode, 502);
});

test('kalshi-order, confirm and ask report "not configured" and refuse POST', async () => {
  for (const [name, extra] of [['kalshi-order', { maxContracts: 0 }], ['confirm', {}], ['ask', {}]]) {
    const h = require('../api/' + name);
    let res = mockRes(); await h({ method: 'GET' }, res);
    assert.equal(res.json().configured, false, name);
    for (const k in extra) assert.equal(res.json()[k], extra[k]);
    res = mockRes(); await h({ method: 'POST' }, res);
    assert.ok(res.statusCode >= 400, name);
  }
});

test('memes: pools mapped, wallet P&L from trades, bots and losers dropped', async () => {
  const memes = require('../api/memes');
  const pool = { id: 'solana_P1', attributes: { address: 'P1', name: 'DOG / SOL', base_token_price_usd: '2', reserve_in_usd: '50000',
    volume_usd: { h24: '900000' }, price_change_percentage: { h1: '5', h24: '120' }, pool_created_at: '2026-12-19T00:00:00Z', fdv_usd: '1000000', market_cap_usd: null,
    transactions: { h24: { buys: 10, sells: 5 } } },
    relationships: { base_token: { data: { id: 'solana_DOGMINT' } }, quote_token: { data: { id: 'solana_So11111111111111111111111111111111111111112' } }, dex: { data: { id: 'raydium' } } } };
  const T = (w, kind, qty, px, s) => ({ attributes: { tx_from_address: w, kind, volume_in_usd: String(qty * px), to_token_amount: String(qty), from_token_amount: String(qty),
    price_to_in_usd: String(px), price_from_in_usd: String(px), block_timestamp: new Date(Date.UTC(2026, 11, 20, 10, 0, s)).toISOString(), tx_hash: w + s } });
  const trades = [T('WIN', 'buy', 100, 1, 0), T('WIN', 'sell', 50, 3, 60), T('LOSE', 'buy', 100, 3, 10), T('LOSE', 'sell', 100, 1.5, 70)];
  for (let i = 0; i < 45; i++) trades.push(T('BOT', i % 2 ? 'sell' : 'buy', 1, 1 + i / 100, 100 + i));
  const fetch = async url => url.includes('trending_pools') ? ok({ data: [pool] }) : ok({ data: trades });
  const d = await memes.scan(fetch);
  assert.equal(d.pools[0].name, 'DOG / SOL'); assert.equal(d.pools[0].base, 'DOGMINT'); assert.equal(d.pools[0].mcap, 0); assert.equal(d.pools[0].dex, 'raydium');
  assert.deepEqual(d.wallets.map(w => w.addr), ['WIN']);
  const w = d.wallets[0];
  // bought 100 @1 ($100), sold 50 @3 ($150): realized 150-50 = 100; holding 50 marked @2 vs cost 50: +50
  assert.equal(w.realized, 100); assert.equal(w.unrealized, 50); assert.equal(w.pnl, 150); assert.equal(w.positions[0].state, 'holding');
  assert.ok(d.recent.length > 0 && d.recent[0].ts >= d.recent[d.recent.length - 1].ts);
  assert.ok(!('qty' in d.recent[0]));
  assert.match(d.source, /GeckoTerminal/);
});

test('confirm: Gemini answer is cleaned, hard rules can only make it stricter, needs auth', async () => {
  const confirm = require('../api/confirm');
  const llm = { configured: true, key: 'k', model: 'gemini-test' };
  const cfg = { token: 'tok', owners: [] };
  let sent;
  const fetch = async (url, o) => { sent = { url, o }; return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: '{"decision":"approve","confidence":91,"summary":"ok","reasons":["trend"],"risks":[]}' }] } }] }) }; };
  const ctx = { symbol: 'BTCUSDT', side: 'long', rewardToRisk: 4, eventRisk: { highImpactNext12h: [] }, checklist: {} };
  let res = mockRes();
  await confirm({ method: 'POST', headers: { 'x-exec-token': 'tok' }, body: ctx }, res, { llm, cfg, fetch });
  assert.equal(res.statusCode, 200); assert.equal(res.json().decision, 'approve'); assert.equal(res.json().confidence, 91);
  assert.match(sent.url, /gemini-test:generateContent$/); assert.equal(sent.o.headers['x-goog-api-key'], 'k');
  res = mockRes();
  await confirm({ method: 'POST', headers: { 'x-exec-token': 'tok' }, body: { ...ctx, eventRisk: { highImpactNext12h: [{ title: 'CPI', minutesFromNow: 20 }] } } }, res, { llm, cfg, fetch });
  assert.equal(res.json().decision, 'reject'); assert.ok(res.json().confidence <= 20); assert.match(res.json().risks[0], /CPI/);
  res = mockRes();
  await confirm({ method: 'POST', headers: {}, body: ctx }, res, { llm, cfg, fetch });
  assert.equal(res.statusCode, 401);
});

test('ask: answer text from Gemini', async () => {
  const ask = require('../api/ask');
  const res = mockRes();
  await ask({ method: 'POST', headers: { 'x-exec-token': 'tok' }, body: { agent: { name: 'Risk' }, question: 'How are we?' } }, res,
    { llm: { configured: true, key: 'k', model: 'm' }, cfg: { token: 'tok', owners: [] }, fetch: async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: 'All calm.' }] } }] }) }) });
  assert.equal(res.json().answer, 'All calm.');
});
