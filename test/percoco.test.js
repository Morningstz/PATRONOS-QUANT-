'use strict';
const test = require('node:test');
const assert = require('node:assert');
const P = require('../lib/percoco');

test('NY open window is 9:30–11:30 New York time, DST aware', () => {
  assert.equal(P.inWindow(Date.parse('2026-12-18T14:45:00Z')), true);   // 9:45 EST
  assert.equal(P.inWindow(Date.parse('2026-12-18T16:45:00Z')), false);  // 11:45 EST
  assert.equal(P.inWindow(Date.parse('2026-07-15T13:35:00Z')), true);   // 9:35 EDT
  assert.equal(P.inWindow(Date.parse('2026-07-15T13:25:00Z')), false);  // 9:25 EDT
});

test('liquidity sweep: the leg low must take out an earlier swing low', () => {
  const piv = [{ k: 10, t: 'L', p: 100 }, { k: 20, t: 'H', p: 110 }];
  assert.equal(P.sweptLiquidity(piv, 99.5, 30, 1), 100);
  assert.equal(P.sweptLiquidity(piv, 100.5, 30, 1), null);
  assert.equal(P.sweptLiquidity([{ k: 10, t: 'H', p: 120 }], 121, 30, -1), 120);
});

test('displacement rejects small or wicky breaks', () => {
  assert.equal(P.displacement({ o: 100, h: 102.1, l: 99.9, c: 102 }, 2), true);
  assert.equal(P.displacement({ o: 100, h: 103, l: 99, c: 100.5 }, 2), false); // mostly wick
  assert.equal(P.displacement({ o: 100, h: 100.6, l: 99.9, c: 100.5 }, 2), false); // too small
});

test('OTE: gap must overlap the 50–61.8% band', () => {
  // long leg from 100 to 110 → band 103.82–105
  assert.equal(P.oteOverlap({ top: 104.5, bot: 104 }, 100, 110), true);
  assert.equal(P.oteOverlap({ top: 108, bot: 107 }, 100, 110), false);
  // short leg from 110 down to 100 → band 105–106.18
  assert.equal(P.oteOverlap({ top: 106, bot: 105.5 }, 110, 100), true);
});

test('fixed dollar risk sizing rounds down', () => {
  assert.equal(P.sizeFixedRisk(100, 50000, 49800, 0.001), 0.5);
  assert.equal(P.sizeFixedRisk(100, 50000, 49700, 0.001), 0.333);
  assert.equal(P.sizeFixedRisk(100, 1, 1, 0.001), 0);
});

test('daily discipline stops after 2 losses or 3 trades', () => {
  const now = Date.parse('2026-12-18T16:00:00Z');
  assert.equal(P.dailyGate([{ t: now - 3600e3, R: -1 }], now).ok, true);
  assert.equal(P.dailyGate([{ t: now - 3600e3, R: -1 }, { t: now - 1800e3, R: -1 }], now).ok, false);
  assert.equal(P.dailyGate([{ t: now - 3, R: 4 }, { t: now - 2, R: -1 }, { t: now - 1, R: 4 }], now).ok, false);
  assert.equal(P.dailyGate([{ t: now - 86400e3, R: -1 }, { t: now - 86400e3, R: -1 }], now).ok, true); // yesterday
});
