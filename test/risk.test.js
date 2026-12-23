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
