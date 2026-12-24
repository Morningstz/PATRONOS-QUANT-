'use strict';
const test = require('node:test');
const assert = require('node:assert');
const order = require('../api/order');
const { config } = require('../lib/config');

const ENV = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_TOKEN: 'tok', MAX_NOTIONAL_USD: '5000', MAX_LEVERAGE: '20' };
function fx({ pos = 0, marginType = 'isolated', hedge = false, avail = 1000 } = {}) {
  const calls = [];
  return {
    calls,
    symbolInfo: async () => ({ step: '0.001', minQty: 0.001, maxQty: 1000, tick: '0.1', minNotional: 5 }),
    markPrice: async () => 50000,
    positionMode: async () => ({ dualSidePosition: hedge }),
    positions: async () => [{ symbol: 'BTCUSDT', positionSide: 'BOTH', positionAmt: String(pos), marginType }],
    balances: async () => [{ asset: 'USDT', balance: String(avail), availableBalance: String(avail) }],
    leverageBracket: async () => [{ initialLeverage: 125, notionalFloor: 0, notionalCap: 1e9, maintMarginRatio: 0.004, cum: 0 }],
    setMarginType: async (s, m) => { calls.push(['margin', m]); },
    setLeverage: async (s, l) => { calls.push(['lev', l]); return { leverage: l }; },
    market: async (s, side, q, ro) => { calls.push(['market', side, q, !!ro]); return { orderId: 1, status: 'FILLED', executedQty: String(q), avgPrice: '50000' }; },
    limit: async (s, side, q, px, ro) => { calls.push(['limit', side, q, px, !!ro]); return { orderId: 2, status: 'NEW', executedQty: '0', avgPrice: '0' }; },
    conditional: async (s, side, type, px) => { calls.push(['cond', side, type, px]); return { algoId: 100 + calls.length }; },
    openAlgos: async () => [{ algoId: 9, orderType: 'STOP_MARKET' }],
    cancelAlgo: async id => { calls.push(['cancelAlgo', id]); },
    cancelOrder: async (s, id) => { calls.push(['cancelOrder', id]); },
    cancelAllAlgos: async () => { calls.push(['cancelAll']); },
  };
}
function fakeRes() { return { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } }; }
async function run(body, client = fx(), env = ENV) {
  const res = fakeRes();
  await order({ method: 'POST', headers: { 'x-exec-token': 'tok' }, body: { manual: true, symbol: 'BTCUSDT', ...body } }, res, { cfg: config(env), client });
  return { code: res.statusCode, body: res.body, calls: client.calls };
}

test('manual limit long with TP/SL sets margin and leverage first', async () => {
  const r = await run({ action: 'order', side: 'BUY', type: 'LIMIT', price: 49000, sizeUsd: 980, leverage: 10, marginType: 'CROSSED', sl: 48000, tp: 52000 });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual(r.calls.slice(0, 3).map(c => c[0]), ['margin', 'lev', 'limit']);
  assert.equal(r.calls[0][1], 'CROSSED');
  assert.deepEqual(r.calls[2].slice(1), ['BUY', 0.02, 49000, false]);
  assert.deepEqual(r.calls.filter(c => c[0] === 'cond').map(c => c[2]), ['STOP_MARKET', 'TAKE_PROFIT_MARKET']);
});

test('manual preview sends nothing', async () => {
  const r = await run({ action: 'order', side: 'SELL', type: 'MARKET', quantity: 0.01, leverage: 5, preview: true });
  assert.equal(r.code, 200);
  assert.equal(r.body.margin, 100);
  assert.equal(r.calls.length, 0);
});

test('opening the other side is refused; reduce-only is allowed', async () => {
  const c = fx({ pos: 0.02 });
  assert.equal((await run({ action: 'order', side: 'SELL', type: 'MARKET', quantity: 0.01 }, c)).code, 409);
  const r = await run({ action: 'order', side: 'SELL', type: 'MARKET', quantity: 0.5, reduceOnly: true }, c);
  assert.equal(r.code, 200);
  assert.deepEqual(c.calls.find(x => x[0] === 'market').slice(1), ['SELL', 0.02, true]); // never more than the position
});

test('adding to a position keeps its margin mode and does not try to change it', async () => {
  const c = fx({ pos: 0.01, marginType: 'cross' });
  const r = await run({ action: 'order', side: 'BUY', type: 'MARKET', quantity: 0.01, marginType: 'ISOLATED', leverage: 5 }, c);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.marginType, 'CROSSED');
  assert.ok(!c.calls.some(x => x[0] === 'margin'));
});

test('close 50% sends a reduce-only market order for half', async () => {
  const c = fx({ pos: -0.04 });
  const r = await run({ action: 'close', percent: 50 }, c);
  assert.equal(r.code, 200);
  assert.deepEqual(c.calls[0].slice(1), ['BUY', 0.02, true]);
});

test('tpsl replaces the old stop after placing the new one', async () => {
  const c = fx({ pos: 0.02 });
  const r = await run({ action: 'tpsl', sl: 49000 }, c);
  assert.equal(r.code, 200);
  assert.deepEqual(c.calls.map(x => x[0]), ['cond', 'cancelAlgo']);
  assert.equal((await run({ action: 'tpsl', sl: 51000 }, fx({ pos: 0.02 }))).code, 400);
});

test('cancel an order or a TP/SL', async () => {
  const c = fx();
  assert.equal((await run({ action: 'cancel', orderId: 55 }, c)).code, 200);
  assert.equal((await run({ action: 'cancel', algoId: 66 }, c)).code, 200);
  assert.deepEqual(c.calls, [['cancelOrder', 55], ['cancelAlgo', 66]]);
});

test('hedge mode refused for manual entries too', async () => {
  const r = await run({ action: 'order', side: 'BUY', type: 'MARKET', quantity: 0.01 }, fx({ hedge: true }));
  assert.equal(r.code, 409);
  assert.equal(r.calls.length, 0);
});

test('spot sell is limited to the free balance', async () => {
  const calls = [];
  const sx = {
    symbolInfo: async () => ({ base: 'BTC', step: '0.0001', minQty: 0.0001, maxQty: 100, tick: '0.01', minNotional: 5 }),
    price: async () => 50000, free: async () => ({ free: 0.003, locked: 0 }),
    market: async (s, side, q) => { calls.push(['market', side, q]); return { orderId: 3, status: 'FILLED', executedQty: String(q), cummulativeQuoteQty: String(q * 50000) }; },
    limit: async (s, side, q, px) => { calls.push(['limit', side, q, px]); return { orderId: 4, status: 'NEW', executedQty: '0' }; },
  };
  const res = fakeRes();
  await order({ method: 'POST', headers: { 'x-exec-token': 'tok' }, body: { manual: true, market: 'spot', action: 'order', symbol: 'BTCUSDT', side: 'SELL', type: 'LIMIT', price: 51000, quantity: 1 } }, res, { cfg: config(ENV), spot: sx });
  assert.equal(res.statusCode, 200, JSON.stringify(res.body));
  assert.deepEqual(calls[0], ['limit', 'SELL', 0.003, 51000]);
});

test('leverage "binance" uses the leverage and margin mode set on Binance', async () => {
  const c = fx(); c.symbolSettings = async () => ({ leverage: 7, marginType: 'CROSSED' });
  const r = await run({ action: 'order', side: 'BUY', type: 'MARKET', sizeUsd: 1000, leverage: 'binance', marginType: 'binance' }, c);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual(r.calls.slice(0, 2), [['margin', 'CROSSED'], ['lev', 7]]);
  assert.equal(r.body.leverage, 7);
});

test('leverage action sets leverage on Binance and refuses above the limit', async () => {
  const c = fx(); let cur = { leverage: 5, marginType: 'ISOLATED' };
  c.symbolSettings = async () => cur;
  c.setLeverage = async (s, l) => { c.calls.push(['lev', l]); cur = { ...cur, leverage: l }; return { leverage: l }; };
  const ok = await run({ action: 'leverage', leverage: 15 }, c);
  assert.equal(ok.code, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.leverage, 15);
  const bad = await run({ action: 'leverage', leverage: 50 }, c);
  assert.equal(bad.code, 400);
  assert.match(bad.body.error, /limit of 20x/);
});

test('margin mode change is refused while a position is open', async () => {
  const c = fx({ pos: 0.01 }); c.symbolSettings = async () => ({ leverage: 5, marginType: 'ISOLATED' });
  const r = await run({ action: 'leverage', marginType: 'CROSSED' }, c);
  assert.equal(r.code, 409);
});

test('add isolated margin goes to Binance; cross is refused', async () => {
  const c = fx({ pos: 0.01, marginType: 'isolated' }); c.positionMargin = async (s, a, t) => { c.calls.push(['pm', a, t]); return { code: 200 }; };
  const r = await run({ action: 'margin', amount: 25, type: 'add' }, c);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual(r.calls.find(x => x[0] === 'pm'), ['pm', 25, 1]);
  const big = await run({ action: 'margin', amount: 5000, type: 'add' }, c);
  assert.equal(big.code, 400);
  const x = fx({ pos: 0.01, marginType: 'cross' }); x.positionMargin = async () => ({});
  assert.equal((await run({ action: 'margin', amount: 10 }, x)).code, 409);
});

function fxSmart(opts) {
  const c = fx(opts);
  c.conditionalQty = async (s, side, type, px, q) => { c.calls.push(['condQty', side, type, px, q]); return { algoId: 200 + c.calls.length }; };
  c.trailing = async (s, side, q, rate, act) => { c.calls.push(['trail', side, q, rate, act]); return { algoId: 300 + c.calls.length }; };
  return c;
}

test('smart trade: risk sizing, 3 TP rungs that add up to the position, trailing stop', async () => {
  const r = await run({ action: 'order', side: 'BUY', type: 'MARKET', riskUsd: 50, sl: 49500, leverage: 10, marginType: 'ISOLATED',
    tps: [{ price: 51000, pct: 20 }, { price: 50500, pct: 50 }, { price: 52000, pct: 30 }], trail: { rate: 1.2 } }, fxSmart());
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const mkt = r.calls.find(c => c[0] === 'market');
  assert.equal(mkt[2], 0.1); // 50 USDT / 500 stop distance
  const rungs = r.calls.filter(c => c[0] === 'condQty');
  assert.deepEqual(rungs.map(c => c[3]), [50500, 51000, 52000]); // sorted nearest first
  assert.deepEqual(rungs.map(c => c[4]), [0.05, 0.02, 0.03]);
  assert.ok(r.calls.some(c => c[0] === 'cond' && c[2] === 'STOP_MARKET' && c[3] === 49500));
  const tr = r.calls.find(c => c[0] === 'trail');
  assert.deepEqual(tr.slice(1, 4), ['SELL', 0.1, 1.2]);
  assert.equal(r.body.tps.length, 3);
});

test('smart trade refuses rungs above 100% and a rung below the minimum quantity', async () => {
  let r = await run({ action: 'order', side: 'BUY', type: 'MARKET', sizeUsd: 500, leverage: 5, tps: [{ price: 51000, pct: 70 }, { price: 52000, pct: 40 }] }, fxSmart());
  assert.equal(r.code, 400); assert.match(r.body.error, /100%/);
  r = await run({ action: 'order', side: 'BUY', type: 'MARKET', sizeUsd: 100, leverage: 5, tps: [{ price: 51000, pct: 10 }, { price: 52000, pct: 90 }] }, fxSmart());
  assert.equal(r.code, 400); assert.match(r.body.error, /minimum/);
  assert.ok(!r.calls.some(c => c[0] === 'market'));
  r = await run({ action: 'order', side: 'SELL', type: 'MARKET', riskUsd: 20, leverage: 5 }, fxSmart());
  assert.equal(r.code, 400); assert.match(r.body.error, /stop loss/);
});

/* The desk owner's signed-in account, no EXEC_OWNERS / EXEC_TOKEN: may only manage open Demo positions. */
const JWT = 'x'.repeat(40), ME = '38831852-ee44-4874-b882-286ebe22755e', DEMO = { BINANCE_DEMO_API_KEY: 'dk', BINANCE_DEMO_API_SECRET: 'ds' };
async function mine(body, client = fx({ pos: 0.02 }), { env = DEMO, id = ME, tok = JWT + Math.random().toString(36).slice(2), spot } = {}) {
  const res = fakeRes();
  await order({ method: 'POST', headers: { authorization: 'Bearer ' + tok }, body: { manual: true, symbol: 'BTCUSDT', ...body } }, res, { cfg: config(env), client, spot, fetch: async () => ({ ok: true, json: async () => ({ id }) }) });
  return { code: res.statusCode, body: res.body, calls: client.calls };
}
test('manage on Demo: the owner account closes all or part and sets TP/SL, and nothing else', async () => {
  let r = await mine({ manage: true, action: 'close' }); assert.equal(r.code, 200, JSON.stringify(r.body)); assert.deepEqual(r.calls[0], ['market', 'SELL', 0.02, true]);
  r = await mine({ manage: true, action: 'close', percent: 50 }); assert.deepEqual(r.calls.filter(c => c[0] === 'market'), [['market', 'SELL', 0.01, true]]); assert.ok(!r.calls.some(c => c[0] === 'cancelAll'));
  r = await mine({ manage: true, action: 'tpsl', tp: 52000 }); assert.deepEqual(r.calls, [['cond', 'SELL', 'TAKE_PROFIT_MARKET', 52000]]);
  for (const b of [{ action: 'order', side: 'BUY', type: 'MARKET', quantity: 0.01 }, { manage: true, action: 'order', side: 'BUY', type: 'MARKET', quantity: 0.01 }, { manage: true, action: 'leverage', leverage: 125 }, { manage: true, action: 'close', symbol: 'PEPEUSDT' }, { manage: true, action: 'close', percent: 0 }]) {
    const x = await mine(b); assert.ok(x.code >= 400, JSON.stringify(b)); assert.equal(x.calls.length, 0); }
});
test('manage: other accounts and real money are refused', async () => {
  let r = await mine({ manage: true, action: 'close' }, undefined, { id: 'someone-else' }); assert.ok(r.code >= 400); assert.equal(r.calls.length, 0);
  r = await mine({ manage: true, action: 'close' }, undefined, { env: { ...DEMO, BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' } });
  assert.ok(r.code >= 400); assert.equal(r.calls.length, 0);
});
test('replacing a target when Binance allows only one close-all order: old one goes first, and comes back if the new one fails', async () => {
  const mk = fail => { const c = fx({ pos: 0.02 }); let on = 48000; c.openAlgos = async () => [{ algoId: 9, orderType: 'STOP_MARKET', triggerPrice: '48000' }];
    c.cancelAlgo = async () => { on = null; }; c.conditional = async (s, d, k, px) => { if (on != null) throw Object.assign(new Error('existing'), { code: -4130 }); if (px === fail) throw Object.assign(new Error('would trigger'), { code: -2021 }); on = px; return { algoId: 10 }; }; return [c, () => on]; };
  let [c, on] = mk(); assert.equal((await mine({ manage: true, action: 'tpsl', sl: 49000 }, c)).code, 200); assert.equal(on(), 49000);
  [c, on] = mk(49000); assert.ok((await mine({ manage: true, action: 'tpsl', sl: 49000 }, c)).code >= 400); assert.equal(on(), 48000);
});
