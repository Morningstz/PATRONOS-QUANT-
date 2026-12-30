'use strict';
const test = require('node:test');
const assert = require('node:assert');
const order = require('../api/order');
const { config } = require('../lib/config');
const { floorStep, roundTick, createClient } = require('../lib/binance');

const ENV = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_TOKEN: 'tok', MAX_NOTIONAL_USD: '200' };

function mockClient(over = {}) {
  const calls = [];
  let pos = 0;
  const c = {
    calls,
    symbolInfo: async () => ({ step: '0.001', minQty: 0.001, maxQty: 1000, tick: '0.1', minNotional: 5 }),
    markPrice: async () => 50000,
    setLeverage: async (s, l) => { calls.push(['lev', s, l]); return { leverage: l }; },
    setMarginType: async (s, m) => { calls.push(['margin', s, m]); },
    positionMode: async () => ({ dualSidePosition: false }),
    balances: async () => [{ asset: 'USDT', balance: '1000', availableBalance: '1000' }],
    leverageBracket: async () => [{ initialLeverage: 125, notionalFloor: 0, notionalCap: 50000, maintMarginRatio: 0.004, cum: 0 }, { initialLeverage: 100, notionalFloor: 50000, notionalCap: 250000, maintMarginRatio: 0.005, cum: 50 }],
    market: async (s, side, q, ro) => { calls.push(['market', s, side, q, ro]); pos += (side === 'BUY' ? 1 : -1) * q; if (Math.abs(pos) < 1e-9) pos = 0; return { orderId: 1, executedQty: String(q), avgPrice: '50000' }; },
    conditional: async (s, side, type, px) => { calls.push(['cond', s, side, type, px]); return { algoId: calls.length }; },
    openAlgos: async () => [{ algoId: 7, orderType: 'STOP_MARKET' }],
    cancelAlgo: async id => { calls.push(['cancel', id]); },
    cancelAllAlgos: async s => { calls.push(['cancelAll', s]); },
    positions: async () => [{ symbol: 'BTCUSDT', positionSide: 'BOTH', positionAmt: String(pos) }],
    ...over,
  };
  return c;
}
function fakeRes() { return { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } }; }
async function run(body, { env = ENV, token = 'tok', client = mockClient() } = {}) {
  const res = fakeRes();
  await order({ method: 'POST', headers: { 'x-exec-token': token }, body }, res, { cfg: config(env), client });
  return { code: res.statusCode, body: res.body, client };
}

test('testnet unless both live switches are set', () => {
  assert.equal(config({}).testnet, true);
  assert.equal(config({ BINANCE_TESTNET: 'false' }).testnet, true);
  assert.equal(config({ BINANCE_TESTNET: 'false' }).liveBlocked, true);
  assert.equal(config({ BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' }).testnet, false);
  assert.match(config({}).base, /demo-fapi/);
});

test('rejects a bad token and unknown symbols', async () => {
  assert.equal((await run({ symbol: 'BTCUSDT', side: 'BUY', quantity: 0.001 }, { token: 'nope' })).code, 401);
  assert.equal((await run({ symbol: 'PEPEUSDT', side: 'BUY', quantity: 1 })).code, 400);
});

test('legacy market order still works and is capped at MAX_NOTIONAL_USD', async () => {
  const r = await run({ symbol: 'BTCUSDT', side: 'BUY', quantity: 1, reduceOnly: false });
  assert.equal(r.code, 200);
  const m = r.client.calls.find(c => c[0] === 'market');
  assert.equal(m[3], 0.004); // $200 / $50,000
  assert.equal(r.body.capped, true);
});

test('bracket places an exchange-side stop and target on the opposite side', async () => {
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500, tp: 52000 });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const conds = r.client.calls.filter(c => c[0] === 'cond');
  assert.deepEqual(conds.map(c => [c[2], c[3], c[4]]), [['SELL', 'STOP_MARKET', 49500], ['SELL', 'TAKE_PROFIT_MARKET', 52000]]);
});

test('bracket refuses a stop on the wrong side before sending anything', async () => {
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 50100, tp: 52000 });
  assert.equal(r.code, 400);
  assert.equal(r.client.calls.length, 0);
});

test('if the stop is rejected the entry is flattened', async () => {
  const client = mockClient({ conditional: async () => { throw new Error('rejected'); } });
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'SELL', quantity: 0.002, sl: 50500 }, { client });
  assert.equal(r.code, 502);
  assert.equal(r.body.flattened, true);
  const mk = client.calls.filter(c => c[0] === 'market');
  assert.deepEqual(mk[1].slice(2), ['BUY', 0.002, true]);
});

test('move-stop places the new stop before cancelling the old one', async () => {
  const client = mockClient();
  await run({ symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002 }, { client });
  const r = await run({ action: 'move-stop', symbol: 'BTCUSDT', sl: 49990 }, { client });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const seq = client.calls.filter(c => c[0] === 'cond' || c[0] === 'cancel').map(c => c[0]);
  assert.deepEqual(seq, ['cond', 'cancel']);
});

test('rounding helpers', () => {
  assert.equal(floorStep(0.0049999, '0.001'), 0.004);
  assert.equal(floorStep(12.9, '1'), 12);
  assert.equal(roundTick(49999.96, '0.1'), 50000);
});

test('entry sets isolated margin and leverage before the order', async () => {
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500, leverage: 3 });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const kinds = r.client.calls.map(c => c[0]);
  assert.ok(kinds.indexOf('margin') < kinds.indexOf('lev') && kinds.indexOf('lev') < kinds.indexOf('market'));
  assert.deepEqual(r.client.calls.find(c => c[0] === 'margin').slice(2), ['ISOLATED']);
  assert.equal(r.body.marginType, 'ISOLATED');
  assert.equal(r.body.leverage, 3);
});

test('cross margin can be chosen per order', async () => {
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'SELL', quantity: 0.002, sl: 50500, marginType: 'CROSSED' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.client.calls.find(c => c[0] === 'margin')[2], 'CROSSED');
});

test('hedge mode is refused before anything is sent', async () => {
  const client = mockClient({ positionMode: async () => ({ dualSidePosition: true }) });
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500 }, { client });
  assert.equal(r.code, 409);
  assert.match(r.body.error, /One-way/);
  assert.equal(client.calls.length, 0);
});

test('an existing position blocks a second entry', async () => {
  const client = mockClient({ positions: async () => [{ symbol: 'BTCUSDT', positionSide: 'BOTH', positionAmt: '0.003' }] });
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500 }, { client });
  assert.equal(r.code, 409);
  assert.equal(client.calls.length, 0);
});

test('not enough margin is refused with the numbers', async () => {
  const client = mockClient({ balances: async () => [{ asset: 'USDT', balance: '10', availableBalance: '10' }] });
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.004, sl: 49500, leverage: 1 }, { client });
  assert.equal(r.code, 400);
  assert.match(r.body.error, /Not enough margin/);
  assert.equal(client.calls.length, 0);
});

test('a stop beyond the liquidation price is refused', async () => {
  const env = { ...ENV, MAX_LEVERAGE: '50' };
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 48000, leverage: 50 }, { env });
  assert.equal(r.code, 400);
  assert.match(r.body.error, /liquidation/);
  assert.equal(r.client.calls.length, 0);
});

test('risk sizing uses the real wallet and the stop distance', async () => {
  const env = { ...ENV, MAX_NOTIONAL_USD: '100000' };
  const r = await run({ action: 'preview', symbol: 'BTCUSDT', side: 'BUY', sl: 49500, leverage: 5, sizing: { mode: 'risk', pct: 1 } }, { env });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.quantity, 0.02); // $10 risk / $500 stop
  assert.equal(r.body.margin, 200);    // $1,000 notional / 5x
  assert.ok(r.body.liqPrice > 0 && r.body.liqPrice < 49500);
  assert.equal(r.client.calls.length, 0); // preview sends nothing
});

test('margin sizing: fixed USDT margin times leverage', async () => {
  const env = { ...ENV, MAX_NOTIONAL_USD: '100000' };
  const r = await run({ action: 'preview', symbol: 'BTCUSDT', side: 'SELL', sl: 50500, leverage: 4, sizing: { mode: 'margin', usd: 50 } }, { env });
  assert.equal(r.body.quantity, 0.004); // $200 / $50,000
  assert.equal(r.body.margin, 50);
});

test('marginPct sizing: % of the available balance times leverage, loss at stop kept to MAX_RISK_PCT', async () => {
  const env = { ...ENV, MAX_NOTIONAL_USD: '100000', MAX_RISK_PCT: '2' };
  const r = await run({ action: 'preview', symbol: 'BTCUSDT', side: 'BUY', sl: 49500, leverage: 5, sizing: { mode: 'marginPct', pct: 10 } }, { env });
  assert.equal(r.body.ok, true);
  assert.ok(r.body.quantity > 0);
  const far = await run({ action: 'preview', symbol: 'BTCUSDT', side: 'BUY', sl: 40000, leverage: 2, sizing: { mode: 'marginPct', pct: 100 } }, { env });
  assert.ok(far.body.lossAtStop == null || far.body.lossAtStop <= 1000 * 0.02 * 1.05 + 1);
  assert.ok((far.body.capped || []).some(c => /loss at the stop/.test(c)));
});

test('riskUsd sizing: fixed dollars at the stop, capped by MAX_RISK_PCT', async () => {
  const env = { ...ENV, MAX_NOTIONAL_USD: '100000', MAX_RISK_PCT: '1' };
  const r = await run({ action: 'preview', symbol: 'BTCUSDT', side: 'BUY', sl: 49500, leverage: 5, sizing: { mode: 'riskUsd', usd: 500 } }, { env });
  assert.equal(r.body.riskUsd, 10);
});

test('risk per trade is capped by MAX_RISK_PCT', async () => {
  const env = { ...ENV, MAX_NOTIONAL_USD: '100000', MAX_RISK_PCT: '1' };
  const r = await run({ action: 'preview', symbol: 'BTCUSDT', side: 'BUY', sl: 49500, leverage: 5, sizing: { mode: 'risk', pct: 5 } }, { env });
  assert.equal(r.body.riskUsd, 10);
});

test('practice mode uses the Binance Demo keys and hosts; live mode never does', () => {
  const both = { BINANCE_DEMO_API_KEY: 'dk', BINANCE_DEMO_API_SECRET: 'ds', BINANCE_API_KEY: 'lk', BINANCE_API_SECRET: 'ls', BINANCE_SPOT_API_KEY: 'sk', BINANCE_SPOT_API_SECRET: 'ss', EXEC_TOKEN: 't' };
  const d = config(both);
  assert.deepEqual([d.testnet, d.key, d.secret, d.spot.key, d.spot.secret], [true, 'dk', 'ds', 'dk', 'ds']);
  assert.equal(d.base, 'https://demo-fapi.binance.com'); assert.equal(d.spot.base, 'https://demo-api.binance.com');
  assert.equal(config({ ...both, BINANCE_TESTNET: 'false' }).key, 'dk'); // one switch alone is not live
  const l = config({ ...both, BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' });
  assert.deepEqual([l.testnet, l.key, l.secret, l.spot.key], [false, 'lk', 'ls', 'sk']); assert.equal(l.base, 'https://fapi.binance.com');
  assert.equal(config({ BINANCE_DEMO_API_KEY: 'dk', BINANCE_DEMO_API_SECRET: 'ds', EXEC_TOKEN: 't', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' }).configured, false);
});

test('order: a market entry refused for its size at this leverage goes in lower; the client id is kept for the second try', async () => {
  const c = mockClient(); let lev = 0; const set = c.setLeverage, market = c.market;
  c.setLeverage = async (s, l) => { lev = l; return set(s, l); }; c.market = async (...a) => { if (!a[3] && lev > 10) throw Object.assign(new Error('Exceeded'), { code: -2027 }); return market(...a); };
  const cfg = Object.create(config(ENV), { maxLeverage: { value: 25 } });
  const [code, r] = await order.handle({ symbol: 'BTCUSDT', side: 'BUY', sl: 49000, quantity: 0.004, leverage: 25 }, cfg, c); assert.equal(code, 200, r.error); assert.equal(r.leverage, 10); assert.equal(r.executedQty, 0.004); assert.equal(r.margin, 20);
  const sent = [], bx = createClient(config(ENV), async (u, o) => { const x = String(u) + '&' + (o && o.body || ''); if (/\/time/.test(x)) return { ok: true, status: 200, json: async () => ({ serverTime: Date.now() }), text: async () => JSON.stringify({ serverTime: Date.now() }) };
    sent.push(/newClientOrderId=([^&]+)/.exec(x)?.[1]); const bad = sent.length === 1, j = bad ? { code: -2027, msg: 'Exceeded' } : { orderId: 1 }; return { ok: !bad, status: bad ? 400 : 200, json: async () => j, text: async () => JSON.stringify(j) }; });
  bx.useCid('pq_abc'); await assert.rejects(bx.limit('BTCUSDT', 'BUY', 1, 1, false)); await bx.limit('BTCUSDT', 'BUY', 1, 1, false); assert.deepEqual(sent, ['pq_abc', 'pq_abc']);
});
