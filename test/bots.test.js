'use strict';
const test = require('node:test');
const assert = require('node:assert');
const B = require('../upgrades/bots-engine.js');

function wave(n = 2000, mid = 100, amp = 10) {
  const cs = []; let p = mid;
  for (let i = 0; i < n; i++) { const o = p; p = mid + amp * Math.sin(i / 50) + Math.sin(i / 3); cs.push({ t: i * 3e5, o, h: Math.max(o, p) + 0.3, l: Math.min(o, p) - 0.3, c: p }); }
  return cs;
}

test('grid checks its settings', () => {
  assert.match(B.gridCheck({ lo: 110, hi: 100, n: 10, inv: 1000 }), /Upper price/);
  assert.match(B.gridCheck({ lo: 90, hi: 110, n: 10, inv: 1000 }, 120), /inside the range/);
  assert.match(B.gridCheck({ lo: 90, hi: 110, n: 150, inv: 500 }), /at least 5 USDT/);
  assert.match(B.gridCheck({ lo: 99.9, hi: 100.1, n: 20, inv: 2000 }), /less than the fees/);
  assert.equal(B.gridCheck({ lo: 90, hi: 110, n: 10, inv: 1000 }, 100), '');
});

test('grid buys the cells above the price at start and earns one step per round trip', () => {
  const s = B.gridInit({ lo: 90, hi: 110, n: 10, inv: 1000, fee: 0 }, 100, 0);
  assert.equal(s.cells.filter(c => c.st === 'sell').length, 5);
  assert.ok(Math.abs(B.gridValue(s, 100) - 1000) < 1e-9);
  B.gridStep(s, 97.5);  // fills the buy at 98
  assert.equal(s.cells.find(c => c.i === 4).st, 'sell');
  const ev = B.gridStep(s, 100.5); // sells it at 100
  const round = ev.find(e => e.type === 'round' && e.entry === 98);
  assert.ok(round); assert.ok(Math.abs(round.pnl - (100 - 98) * (100 / 98)) < 1e-9);
});

test('grid stop loss sells everything and stops; noBuys blocks new buys', () => {
  const s = B.gridInit({ lo: 90, hi: 110, n: 10, inv: 1000, stop: 85 }, 100, 0);
  const blocked = B.gridStep(s, 95, { noBuys: true });
  assert.equal(blocked.length, 0);
  const ev = B.gridStep(s, 84);
  assert.equal(s.done, true); assert.equal(s.base, 0); assert.ok(ev.find(e => e.type === 'close' && e.pnl < 0));
});

test('DCA plan, safety orders, take profit from the average', () => {
  const c = { dir: 1, base: 100, so: 100, maxSO: 2, dev: 2, ss: 1, vs: 2, tp: 1, fee: 0 };
  assert.equal(B.dcaPlan(c).maxCapital, 100 + 100 + 200);
  const s = B.dcaInit(c, 0);
  B.dcaStep(s, 100); // base order
  B.dcaStep(s, 97.9); // SO1 at 98
  const inf = B.dcaInfo(s); assert.equal(inf.k, 1);
  const avg = 200 / (1 + 100 / 98); assert.ok(Math.abs(inf.avg - avg) < 1e-9);
  const ev = B.dcaStep(s, avg * 1.011);
  const r = ev.find(e => e.type === 'round'); assert.ok(r && r.pnl > 0); assert.equal(s.cycles, 1); assert.equal(s.cy, null);
});

test('DCA short and stop loss beyond the last safety order', () => {
  assert.match(B.dcaCheck({ dir: 1, base: 20, so: 20, maxSO: 3, dev: 2, ss: 1, vs: 1, tp: 1, sl: 5 }), /beyond the last safety order/);
  const s = B.dcaInit({ dir: -1, base: 20, so: 20, maxSO: 1, dev: 2, ss: 1, vs: 1, tp: 1, sl: 5, fee: 0 }, 0);
  B.dcaStep(s, 100); B.dcaStep(s, 102.5); const ev = B.dcaStep(s, 106);
  assert.equal(s.done, true); assert.ok(ev.find(e => e.type === 'round' && e.pnl < 0 && e.why === 'stop loss'));
  const s2 = B.dcaInit({ dir: -1, base: 20, so: 20, maxSO: 1, dev: 2, ss: 1, vs: 1, tp: 1 }, 0);
  B.dcaStep(s2, 100); assert.equal(B.dcaStep(s2, 100, { noStart: true }).length, 0);
  assert.ok(B.dcaStep(s2, 98).find(e => e.type === 'round' && e.pnl > 0));
});

test('backtest reports P&L, drawdown, buy-and-hold and an equity curve', () => {
  const r = B.backtest('grid', { lo: 85, hi: 115, n: 20, inv: 1000 }, wave());
  assert.ok(r.rounds > 50); assert.ok(r.realized > 0); assert.ok(r.maxDD > 0 && r.maxDD < 50); assert.ok(r.curve.length > 10);
  const d = B.backtest('dca', { dir: 1, base: 20, so: 20, maxSO: 5, dev: 1.5, ss: 1.2, vs: 1.5, tp: 1.5 }, wave());
  assert.ok(d.rounds > 10 && d.wins === d.rounds);
  assert.match(B.backtest('grid', { lo: 85, hi: 115, n: 20, inv: 1000 }, wave().slice(0, 5)).error, /Not enough/);
});
