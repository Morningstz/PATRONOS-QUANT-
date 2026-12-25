'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { riskGate, isEntry, pnlFrom, windowStarts } = require('../lib/risk');

const NOW = Date.UTC(2026, 11, 23, 15, 0); // Wednesday
const S = windowStarts(NOW);
const cfg = (risk = {}) => ({ risk: Object.assign({ kill: false, dailyLossPct: 3, weeklyLossPct: 6 }, risk) });
const client = (rows, wallet = 1000) => ({ income: async () => rows, balances: async () => [{ asset: 'USDT', balance: String(wallet) }] });
const row = (income, t, type = 'REALIZED_PNL') => ({ incomeType: type, income: String(income), asset: 'USDT', time: t });
const entry = { symbol: 'BTCUSDT', side: 'BUY', quantity: 0.01 };

test('risk: windows start at UTC midnight and Monday', () => {
  assert.equal(new Date(S.day).toISOString(), '2026-12-23T00:00:00.000Z');
  assert.equal(new Date(S.week).toISOString(), '2026-12-21T00:00:00.000Z');
});
test('risk: what counts as a new position', () => {
  assert.ok(isEntry(entry)); assert.ok(isEntry({ ...entry, action: 'bracket' })); assert.ok(isEntry({ manual: true, action: 'order', side: 'BUY' }));
  for (const b of [{ action: 'close' }, { action: 'move-stop' }, { action: 'preview' }, { ...entry, reduceOnly: true }, { manual: true, action: 'tpsl' }, { manual: true, action: 'order', reduceOnly: true }]) assert.ok(!isEntry(b), JSON.stringify(b));
});
test('risk: kill switch blocks entries, never closes', async () => {
  assert.equal((await riskGate(entry, cfg({ kill: true }), client([])))[0], 423);
  assert.equal(await riskGate({ symbol: 'BTCUSDT', action: 'close' }, cfg({ kill: true }), client([])), null);
  assert.equal((await riskGate(entry, cfg({ kill: true }), null, { spot: true }))[0], 423);
});
test('risk: daily limit includes fees; yesterday does not count for the day', async () => {
  // wallet 970 now; today -30 (=-28 pnl, -2 fees) → start 1000 → 3% hit
  const rows = [row(-28, S.day + 1000), row(-2, S.day + 2000, 'COMMISSION'), row(-500, S.day - 1000)];
  assert.deepEqual(pnlFrom(rows, S), { day: -30, week: -530 });
  const r = await riskGate(entry, cfg({ weeklyLossPct: 0 }), client(rows.slice(0, 2), 970), { now: NOW });
  assert.equal(r[0], 423); assert.equal(r[1].risk, 'daily');
  assert.equal(await riskGate(entry, cfg({ weeklyLossPct: 0 }), client([row(-20, S.day + 1)], 980), { now: NOW }), null);
});
test('risk: weekly limit', async () => {
  const r = await riskGate(entry, cfg(), client([row(-70, S.week + 1)], 930), { now: NOW });
  assert.equal(r[1].risk, 'weekly');
});
test('risk: cannot check → fail closed', async () => {
  const r = await riskGate(entry, cfg(), { income: async () => { throw new Error('down'); }, balances: async () => [] }, { now: NOW });
  assert.equal(r[0], 503);
});

test('income: reads past the first 1000 rows, so the newest trades are never cut off', async () => {
  const { createClient } = require('../lib/binance');
  const all = Array.from({ length: 2500 }, (_, i) => ({ symbol: 'BTCUSDT', incomeType: 'COMMISSION', asset: 'USDT', income: '-1', time: 1000 + Math.floor(i / 7), tranId: i, tradeId: String(i) }));
  let calls = 0;
  const f = async url => { const u = new URL(url), from = +u.searchParams.get('startTime'); calls++;
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => all.filter(r => r.time >= from).slice(0, 1000), text: async () => JSON.stringify(all.filter(r => r.time >= from).slice(0, 1000)) }; };
  const rows = await createClient({ base: 'https://x.test', key: 'k', secret: 's' }, f).income(1000);
  assert.equal(rows.length, 2500); assert.equal(rows[rows.length - 1].tranId, 2499); assert.equal(calls, 3);
});

test('a fresh close counts from its fills when the income list is late, and is never counted twice', () => {
  const { withFills, closedFromIncome, withPrices } = require('../lib/risk'), t = 6e4 * 50;
  const fill = (id, time, side, price, realizedPnl, commission) => ({ id, symbol: 'ETHUSDT', time, side, qty: '2', price: String(price), realizedPnl: String(realizedPnl), commission: String(commission), commissionAsset: 'USDT' });
  const fills = [fill(1, t, 'SELL', 1500, 0, 1.5), fill(2, t + 36e4, 'BUY', 1490, 20, 1.49)];
  const inc = (incomeType, income, f) => ({ symbol: 'ETHUSDT', incomeType, income: String(income), asset: 'USDT', time: f.time, tradeId: String(f.id) });
  const full = [inc('COMMISSION', -1.5, fills[0]), inc('REALIZED_PNL', 20, fills[1]), inc('COMMISSION', -1.49, fills[1])];
  for (const rows of [null, full.slice(0, 1), full, full.map(({ tradeId, ...r }) => r)]) {
    const c = withPrices(closedFromIncome(withFills(rows, fills)), fills);
    assert.deepEqual(c.map(x => [x.dir, x.entry, x.exit, x.pnl]), [[-1, 1500, 1490, 17.01]]);
  }
  assert.equal(closedFromIncome(withFills(null, fills, t + 1))[0].pnl, 18.51);
});

test('exit price: walks the order book for the size, on the right side', () => {
  const { exitPrice } = require('../lib/risk'), book = { bids: [['100', '1'], ['99', '3']], asks: [['101', '2'], ['103', '2']] };
  assert.equal(exitPrice(book, 2), 99.5); assert.equal(exitPrice(book, -4), 102); assert.equal(exitPrice(book, 10), null);
  assert.equal(exitPrice(null, 1), null); assert.equal(exitPrice(book, 0), null);
});

test('trade detail: opening time follows the position, funding is split from the trading fee', () => {
  const { openTimes, closedFromIncome, withPrices } = require('../lib/risk'), m = 6e4;
  const f = (id, time, side, qty, realizedPnl = 0) => ({ id, symbol: 'ETHUSDT', time, side, qty: String(qty), price: '100', realizedPnl: String(realizedPnl) });
  const fills = [f(1, m, 'SELL', 9, 4), f(2, 2 * m, 'SELL', 0.1), f(3, 3 * m, 'SELL', 0.2), f(4, 5 * m, 'BUY', 0.1, 1), f(5, 7 * m, 'BUY', 0.2, 1), f(6, 9 * m, 'BUY', 1)];
  const o = openTimes(fills);
  assert.deepEqual(o.closes, { ETHUSDT5: 2 * m, ETHUSDT7: 2 * m }); assert.equal(o.open.ETHUSDT.t, 9 * m);
  const r = (incomeType, time, income) => ({ incomeType, symbol: 'ETHUSDT', time, income: String(income), asset: 'USDT' });
  const c = withPrices(closedFromIncome([r('COMMISSION', 2 * m, -0.5), r('FUNDING_FEE', 4 * m, -0.2), r('REALIZED_PNL', 5 * m, 1), r('COMMISSION', 5 * m, -0.1), r('REALIZED_PNL', 7 * m, 1)]), fills);
  assert.deepEqual(c.map(x => [x.openT, x.pnl, x.funding, x.fee]), [[2 * m, 1, undefined, 0], [2 * m, 0.2, -0.2, 0.8]]);
});

test('trade detail: names the order that closed the position and the stop and target it had', async () => {
  const { closeDetail } = require('../lib/risk'), t = 6e4 * 100, fill = { symbol: 'ETHUSDT', time: t + 9, side: 'BUY', realizedPnl: '-180', orderId: 77 };
  const algo = (orderType, triggerPrice, createTime, actualOrderId = '') => ({ orderType, side: 'BUY', triggerPrice: String(triggerPrice), createTime, actualOrderId });
  const c = (algos, orders) => ({ allAlgos: async () => algos, allOrders: async () => orders, userTrades: async () => [fill] });
  const list = [algo('STOP_MARKET', 1590, t - 9e5), algo('STOP_MARKET', 1580, t - 6e5, '77'), algo('TAKE_PROFIT_MARKET', 1400, t - 9e5), algo('STOP_MARKET', 1700, t + 5e4)];
  assert.deepEqual(await closeDetail(c(list, []), 'ETHUSDT', t, t - 9e5), { why: 'sl', sl: 1580, tp: 1400 });
  const by = async (clientOrderId, type = 'MARKET') => (await closeDetail(c([], [{ orderId: 77, clientOrderId, type, origType: type }]), 'ETHUSDT', t, null)).why;
  assert.equal(await by('web_x'), 'market'); assert.equal(await by('autoclose-1'), 'liq'); assert.equal(await by('adl_autoclose'), 'adl'); assert.equal(await by('x', 'LIMIT'), 'limit');
  assert.deepEqual(await closeDetail({ allAlgos: async () => { throw new Error('x'); }, allOrders: async () => { throw new Error('x'); }, userTrades: async () => [] }, 'ETHUSDT', t, null), { why: null, sl: null, tp: null });
});

test('3-month history: trades with fees, deposits apart, and the costs of positions still open', () => {
  const { historyFrom, openCosts } = require('../lib/risk'), m = 6e4, r = (incomeType, symbol, time, income) => ({ incomeType, symbol, time, income: String(income), asset: 'USDT' });
  const rows = [r('TRANSFER', '', 1, 5000), r('COMMISSION', 'BTCUSDT', m, -2), r('FUNDING_FEE', 'BTCUSDT', 2 * m, -0.5), r('REALIZED_PNL', 'BTCUSDT', 3 * m, 30), r('COMMISSION', 'BTCUSDT', 3 * m, -2), r('COMMISSION', 'BTCUSDT', 5 * m, -3), r('COMMISSION', 'ETHUSDT', 5 * m, -4)];
  const h = historyFrom(rows); assert.deepEqual(h.moves, [{ time: 1, amt: 5000, type: 'TRANSFER' }]);
  assert.deepEqual(h.trades, [{ symbol: 'BTCUSDT', time: 3 * m, pnl: 25.5, funding: -0.5, fee: 4.5 }]);
  assert.equal(openCosts(rows, ['BTCUSDT', 'ETHUSDT']), 7); assert.equal(openCosts(rows, []), 0); assert.equal(openCosts(null, ['X']), 0);
});
