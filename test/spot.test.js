'use strict';
const test = require('node:test');
const assert = require('node:assert');
const order = require('../api/order');
const { config } = require('../lib/config');
const ENV = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_TOKEN: 'tok', MAX_NOTIONAL_USD: '200' };

function mockSpot(over = {}) {
  const calls = []; let held = 0;
  return { calls,
    symbolInfo: async () => ({ base: 'BTC', step: '0.00001', minQty: 0.00001, maxQty: 1000, tick: '0.01', minNotional: 5 }),
    price: async () => 50000,
    free: async () => ({ free: held, locked: 0 }),
    market: async (s, side, q) => { calls.push(['market', side, q]); held += side === 'BUY' ? q * 0.999 : -q; return { orderId: 1, executedQty: String(q), cummulativeQuoteQty: String(q * 50000) }; },
    oco: async (s, q, tp, sl) => { calls.push(['oco', q, tp, sl]); return { orderListId: 9 }; },
    stopLoss: async (s, q, sl) => { calls.push(['stop', q, sl]); return { orderId: 2 }; },
    cancelAll: async () => { calls.push(['cancelAll']); },
    ...over };
}
function fakeRes() { return { setHeader() {}, end(b) { this.body = JSON.parse(b); } }; }
async function run(body, spot = mockSpot()) {
  const res = fakeRes();
  await order({ method: 'POST', headers: { 'x-exec-token': 'tok' }, body: { market: 'spot', ...body } }, res, { cfg: config(ENV), spot });
  return { code: res.statusCode, body: res.body, spot };
}

test('spot refuses to short', async () => {
  const r = await run({ symbol: 'BTCUSDT', side: 'SELL', quantity: 0.001 });
  assert.equal(r.code, 400);
  assert.match(r.body.error, /futures/);
});

test('spot bracket buys then rests an OCO sized to what is actually held', async () => {
  const r = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500, tp: 52000 });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const oco = r.spot.calls.find(c => c[0] === 'oco');
  assert.deepEqual(oco, ['oco', 0.00199, 52000, 49500]); // 0.002 minus a 0.1% fee taken in BTC
});

test('spot with the runner on rests only a stop, and a rejected stop sells back', async () => {
  const ok = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500 });
  assert.ok(ok.spot.calls.some(c => c[0] === 'stop'));
  const bad = await run({ action: 'bracket', symbol: 'BTCUSDT', side: 'BUY', quantity: 0.002, sl: 49500 }, mockSpot({ stopLoss: async () => { throw new Error('no'); } }));
  assert.equal(bad.code, 502);
  assert.equal(bad.body.flattened, true);
});

test('spot entry is capped at MAX_NOTIONAL_USD', async () => {
  const r = await run({ symbol: 'BTCUSDT', side: 'BUY', quantity: 1 });
  assert.equal(r.spot.calls[0][2], 0.004);
});
