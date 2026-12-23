'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../onboard/results.js'), 'utf8').split('/* view */')[0];
const resMath = new Function(src + ';return resMath;')();
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
const d1 = new Date(2026, 11, 22, 12).getTime(), d2 = d1 + 864e5;

test('percent is net P&L over the capital before the trades, split into price and fees', () => {
  const m = resMath([{ t: d2 + 1, pnl: -20, fee: 5 }, { t: d2, pnl: 50, fee: 5 }, { t: d1, pnl: 100, fee: 10 }], 1130);
  near(m.base, 1000); near(m.pct, 13); near(m.gross, 150); near(m.feePct, 2); near(m.grossPct - m.feePct, m.pct);
  assert.equal(m.days.length, 2); near(m.days[1].pct, 10); near(m.days[0].pct, 30 / 1100 * 100);
  near(m.dd, 20 / 1150 * 100); near(m.avgW, 75); near(m.avgL, 20); near(m.needWr, 20 / 95 * 100);
});
test('a deposit moves the capital, never the profit', () => { near(resMath([{ t: d1, pnl: 100 }], 1600).net, 100); near(resMath([{ t: d1, pnl: 100 }], 1600).base, 1500); });
test('no fee split when a trade has no fee, nothing without trades or capital', () => {
  assert.equal(resMath([{ t: d1, pnl: 1, fee: 1 }, { t: d1, pnl: 1 }], 100).fee, null);
  assert.equal(resMath([], 100), null); assert.equal(resMath([{ t: d1, pnl: 100 }], 50), null);
});
