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
