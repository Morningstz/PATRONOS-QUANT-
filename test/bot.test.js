'use strict';
const test = require('node:test'), assert = require('node:assert');
// The server bot must give the same trades as the desk's backtest when fed the same candles bar by bar.
test('server bot step: starts without trading, then advances only on new closed bars', async () => {
  const { stepSymbol } = await import('../bot/step.mjs');
  let t = Date.UTC(2026, 11, 1, 14, 0), p = 100; const cs = [], h = [];
  for (let i = 0; i < 400; i++) { const o = p; p = p * (1 + Math.sin(i / 7) * 0.003); cs.push({ t: t + i * 3e5, o, h: Math.max(o, p) * 1.001, l: Math.min(o, p) * 0.999, c: p, v: 1, tb: .5 }); }
  for (let i = 0; i < 60; i++) h.push({ t: t - 60 * 36e5 + i * 36e5, o: 100, h: 101, l: 99, c: 100, v: 1, tb: .5 });
  const a = stepSymbol(cs.slice(0, 300), h, null, { riskUsd: 100 });
  assert.equal(a.st.lastT, cs[299].t); assert.deepEqual(a.closed, []);
  const b = stepSymbol(cs, h, a.st, { riskUsd: 100 });
  assert.equal(b.st.lastT, cs[399].t);
  const again = stepSymbol(cs, h, b.st, { riskUsd: 100 });
  assert.equal(again.closed.length, 0); assert.deepEqual(again.events, []);
  b.closed.forEach(x => assert.ok(Number.isFinite(x.R) && x.pnl === +(x.R * 100).toFixed(2)));
});

test('server bot sizes by fixed margin x leverage, loss at stop capped', async () => {
  const { sizeRisk } = await import('../bot/step.mjs');
  // $100 margin x 5 = $500 position, stop 1% away -> $5 at risk
  assert.equal(sizeRisk({ marginUsd: 100, lev: 5, maxRiskUsd: 200 }, { entry: 100, sl: 99 }), 5);
  // capped by 2% of capital
  assert.equal(sizeRisk({ marginUsd: 10000, lev: 20, maxRiskUsd: 200 }, { entry: 100, sl: 95 }), 200);
  // no margin set -> old risk sizing
  assert.equal(sizeRisk({ riskUsd: 100 }, { entry: 100, sl: 99 }), 100);
});
