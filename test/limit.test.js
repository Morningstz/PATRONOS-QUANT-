'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { place, check, probe } = require('../lib/limit');
const { config } = require('../lib/config');
const signal = require('../api/signal');

const err = (code, message = 'no') => Object.assign(new Error(message), { code, status: 400 });
/* A small Binance: one coin, limit orders, stops and a position. opt: flatAll (takes a close-all stop without a position), qty (takes the plain stop). */
function fake(opt = {}) {
  const x = { pos: 0, mark: 50500, orders: [], algos: [], calls: [], n: 0, settings: { leverage: 20, marginType: 'ISOLATED' } }, o = { flatAll: true, qty: true, ...opt };
  const fill = (ord, q = ord.origQty - ord.executedQty) => { ord.executedQty = +(ord.executedQty + q).toFixed(6); ord.status = ord.executedQty >= ord.origQty ? 'FILLED' : 'PARTIALLY_FILLED'; ord.avgPrice = ord.price; ord.updateTime = 777; x.pos = +(x.pos + (ord.side === 'BUY' ? q : -q)).toFixed(6); };
  const open = () => x.orders.filter(r => ['NEW', 'PARTIALLY_FILLED'].includes(r.status)); let cid = null;
  return Object.assign(x, { fill, o, open,
    symbolInfo: async () => ({ step: '0.001', minQty: 0.001, maxQty: 1000, tick: '0.1', minNotional: 5 }), markPrice: async () => x.mark,
    positionMode: async () => ({ dualSidePosition: false }), positions: async () => [{ symbol: 'BTCUSDT', positionSide: 'BOTH', positionAmt: String(x.pos) }],
    openOrders: async () => open(), openAlgos: async () => x.algos.slice(), balances: async () => [{ asset: 'USDT', balance: '5000', availableBalance: '5000' }], income: async () => o.income || [],
    leverageBracket: async () => [{ initialLeverage: 125, notionalFloor: 0, notionalCap: 1e9, maintMarginRatio: 0.004, cum: 0 }], symbolSettings: async () => x.settings,
    setMarginType: async () => {}, setLeverage: async (s, l) => { x.calls.push(['lev', l]); return { leverage: l }; }, useCid: c => { cid = c; },
    orderByCid: async (s, c) => { const r = x.orders.find(k => k.cid === c); return r ? { ...r } : null; },
    limit: async (s, side, q, price) => { const r = { symbol: s, orderId: ++x.n, cid, side, origQty: q, executedQty: 0, price, status: 'NEW' }; x.orders.push(r); x.calls.push(['limit', side, q, price]); if (o.atOnce) fill(r, o.atOnce === true ? undefined : o.atOnce); return { ...r }; },
    cancelOrder: async (s, id) => { x.calls.push(['cancel', id]); if (o.cancelFails) throw err(-1001, 'lost'); const r = x.orders.find(k => k.orderId === id); if (o.fillOnCancel) { fill(r); throw err(-2011); } if (!open().includes(r)) throw err(-2011); r.status = 'CANCELED'; },
    conditional: async (s, side, type, px) => { x.calls.push(['all', side, px]); if (o.noStop || (!x.pos && !o.flatAll)) throw err(-4509); const a = { algoId: ++x.n, type, side, triggerPrice: px, closePosition: true }; x.algos.push(a); return a; },
    stopQty: async (s, side, px, q) => { x.calls.push(['qty', side, px, q]); if (!o.qty) throw err(-2022); const a = { algoId: ++x.n, type: 'STOP_MARKET', side, triggerPrice: px, quantity: q, closePosition: false }; x.algos.push(a); return a; },
    cancelAlgo: async id => { x.algos = x.algos.filter(a => a.algoId !== id); }, cancelAllAlgos: async () => { x.calls.push(['cancelAlgos']); x.algos = []; },
    market: async (s, side, q) => { x.calls.push(['market', side, q]); x.pos = +(x.pos + (side === 'BUY' ? q : -q)).toFixed(6); return { orderId: ++x.n, executedQty: q, avgPrice: x.mark }; } });
}
const cfg = Object.create(config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's' }), { maxNotional: { value: 100000 }, maxRiskPct: { value: 20 }, maxLeverage: { value: 125 } });
const q = { symbol: 'BTCUSDT', dir: 1, px: 50000, sl: 49700, id: 'lim-BTC-1', leverage: 125, marginType: 'CROSSED', sizing: { mode: 'riskUsd', usd: 150 } };

test('limit: the order rests at the exact price, sized from there, with its stop next to it', async () => {
  for (const flatAll of [true, false]) {
    const b = fake({ flatAll }), [code, r] = await place(q, cfg, b); assert.equal(code, 200); assert.equal(r.stop.kind, flatAll ? 'all' : 'qty');
    assert.equal(b.orders[0].price, 50000); assert.equal(b.orders[0].origQty, 0.5); assert.equal(b.algos.length, 1); assert.equal(+b.algos[0].triggerPrice, 49700); assert.equal(b.algos[0].side, 'SELL');
    const again = await place(q, cfg, b); assert.equal(again[1].status, 'NEW'); assert.equal(b.orders.length, 1); // the same id never orders twice
    b.fill(b.orders[0]); const [, f] = await check(q, cfg, b); assert.deepEqual(f, { ok: true, status: 'FILLED', px: 50000, qty: 0.5, t: 777, open: true, stop: 'all' });
    assert.equal(b.algos.length, 1); assert.equal(b.algos[0].closePosition, true); assert.equal(b.pos, 0.5);
  }
});
test('limit: a short is the mirror image', async () => {
  const b = fake({ flatAll: false }); b.mark = 49500; const [code] = await place({ ...q, dir: -1, sl: 50300 }, cfg, b); assert.equal(code, 200); assert.equal(b.orders[0].side, 'SELL'); assert.equal(b.algos[0].side, 'BUY');
});
test('limit: no stop possible means no order', async () => {
  const b = fake({ flatAll: false, qty: false }), [code, r] = await place(q, cfg, b); assert.equal(code, 422); assert.match(r.error, /-4509, -2022/); assert.equal(b.open().length, 0); assert.equal(b.pos, 0);
  const c = fake({ noStop: true, qty: false, atOnce: true }), [k] = await place(q, cfg, c); assert.equal(k, 422); assert.equal(c.pos, 0); // it filled at once: closed again
  const d = fake({ flatAll: false, qty: false, cancelFails: true }), [m, s] = await place(q, cfg, d); assert.equal(m, 502); assert.equal(s.left, true); // the bot has to come back for this one
});
test('limit: nothing is sent over a position, another order, a passed stop or a stop on the wrong side; leftovers go first', async () => {
  let b = fake(); b.pos = 1; assert.equal((await place(q, cfg, b))[0], 409); assert.equal(b.orders.length, 0);
  b = fake(); b.orders.push({ symbol: 'BTCUSDT', orderId: 9, status: 'NEW', cid: 'mine' }); assert.equal((await place(q, cfg, b))[0], 409); assert.equal(b.orders.length, 1);
  b = fake(); b.mark = 49600; assert.equal((await place(q, cfg, b))[0], 409); assert.equal(b.orders.length, 0);
  b = fake(); assert.equal((await place({ ...q, sl: 50100 }, cfg, b))[0], 400);
  b = fake(); b.algos.push({ algoId: 5, type: 'STOP_MARKET', triggerPrice: 1 }); await place(q, cfg, b); assert.equal(b.algos.length, 1); assert.equal(+b.algos[0].triggerPrice, 49700);
});
test('limit: dropping takes order and stop away, also when it fills at that moment', async () => {
  for (const flatAll of [true, false]) {
    let b = fake({ flatAll }); await place(q, cfg, b); let r = (await check({ ...q, drop: true }, cfg, b))[1]; assert.equal(r.status, 'GONE'); assert.equal(b.open().length + b.algos.length + b.pos, 0);
    assert.equal((await check({ ...q, drop: true }, cfg, b))[1].status, 'GONE');
    b = fake({ flatAll, fillOnCancel: true }); await place(q, cfg, b); r = (await check({ ...q, drop: true }, cfg, b))[1]; assert.equal(r.status, 'FILLED'); assert.equal(r.open, true); assert.equal(b.algos.length, 1); assert.equal(b.algos[0].closePosition, true);
  }
  const b = fake(); b.o.cancelFails = false; await place(q, cfg, b); b.o.cancelFails = true; await assert.rejects(check({ ...q, drop: true }, cfg, b)); assert.equal(b.algos.length, 1); // still there: the stop stays with it
});
test('limit: a part that filled is kept and protected, the rest is cancelled', async () => {
  const b = fake({ flatAll: false }); await place(q, cfg, b); b.fill(b.orders[0], 0.2); const [, r] = await check(q, cfg, b); assert.equal(r.qty, 0.2); assert.equal(r.open, true); assert.equal(b.open().length, 0); assert.equal(b.algos.length, 1); assert.equal(b.algos[0].closePosition, true);
});
test('limit: filled and stopped out before the next look; order taken away by hand; stop taken away by hand', async () => {
  let b = fake({ flatAll: false }); await place(q, cfg, b); b.fill(b.orders[0]); b.pos = 0; b.algos = []; let r = (await check(q, cfg, b))[1]; assert.equal(r.status, 'FILLED'); assert.equal(r.open, false);
  b = fake(); await place(q, cfg, b); b.orders[0].status = 'CANCELED'; r = (await check(q, cfg, b))[1]; assert.equal(r.status, 'GONE'); assert.equal(b.algos.length, 0);
  b = fake(); await place(q, cfg, b); b.algos = []; r = (await check(q, cfg, b))[1]; assert.equal(r.status, 'NEW'); assert.equal(b.algos.length, 1);
  b = fake(); await place(q, cfg, b); b.algos = []; b.o.flatAll = b.o.qty = false; r = (await check(q, cfg, b))[1]; assert.equal(r.status, 'GONE'); assert.equal(b.open().length, 0);
});
test('limit: a position that gets no close-all stop is closed; other things on the coin are left alone', async () => {
  let b = fake({ flatAll: false }); await place(q, cfg, b); b.fill(b.orders[0]); b.o.noStop = true; const r = (await check(q, cfg, b))[1]; assert.equal(r.open, false); assert.match(r.closed, /no stop/); assert.equal(b.pos, 0); assert.equal(b.algos.length, 0);
  b = fake(); const p = (await place(q, cfg, b))[1]; b.orders[0].status = 'CANCELED'; b.pos = 3; b.algos.push({ algoId: 99, type: 'STOP_MARKET', closePosition: true }); await check({ ...q, drop: true, algoId: p.stop.algoId }, cfg, b); assert.equal(b.pos, 3); assert.deepEqual(b.algos.map(a => a.algoId), [99]);
});
test('limit: the small try on Demo leaves nothing behind', async () => {
  for (const o of [{}, { flatAll: false }, { flatAll: false, qty: false }]) for (const fill of [false, true]) { const b = fake({ ...o, atOnce: fill }), [, r] = await probe({ symbol: 'BTCUSDT', fill }, cfg, b); assert.deepEqual(r.steps[r.steps.length - 1], ['end', { amt: 0, orders: 0, stops: 0 }], JSON.stringify(r.steps)); }
});
test('limit: only with a bot ticket, only on Demo, and the day limit counts', async () => {
  const send = async (env, body, client = fake(), ok = true) => { const res = { setHeader() {}, end(t) { this.body = JSON.parse(t); } };
    await signal({ method: 'POST', headers: ok ? { 'x-bot-ticket': '00000000-0000-0000-0000-000000000000' } : {}, body }, res, { cfg: config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', SIGNAL_SECRET: 'sig', EXEC_TOKEN: 'tok', ...env }), client, notify: async () => {}, fetch: async () => ({ ok: true, json: async () => true }) }); return [res.statusCode, res.body, client]; };
  const m = { symbol: 'BTC', action: 'limit_place', dir: 1, px: 50000, sl: 49700, leverage: 125, marginUsd: 200, marginType: 'CROSSED', rules: { lossUsd: 150, noExtra: true, dayPct: 10 }, id: 'lim-BTC-1' };
  const [c, r, b] = await send({}, m); assert.equal(c, 200, JSON.stringify(r)); assert.equal(b.open().length, 1); assert.ok(b.orders[0].origQty <= 0.5);
  assert.equal((await send({}, { ...m, secret: 'sig' }, fake(), false))[0], 400);
  const [d, , e] = await send({}, m, fake({ income: [{ incomeType: 'REALIZED_PNL', income: '-600', time: Date.now(), symbol: 'BTCUSDT', tranId: 1 }] })); assert.equal(d, 423); assert.equal(e.orders.length, 0);
});
