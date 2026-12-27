'use strict';
const test = require('node:test'), assert = require('node:assert');
const M = 3e5, T = 1798013400000;
const st = () => ({ lastT: T, order: null, pos: { dir: 1, entry: 100, sl: 99, openT: T - 20 * M } });
const chk = (open = [], x = {}) => ({ ok: true, dryRun: false, settings: { BTCUSDT: {} }, open, ...x });

test('flatOn: only a full, successful answer counts', async () => {
  const { flatOn } = await import('../bot/sync.mjs');
  assert.equal(flatOn('BTCUSDT', chk(), chk(), true), true);
  assert.equal(flatOn('BTCUSDT', null, chk(), true), null);
  assert.equal(flatOn('BTCUSDT', chk(), null, true), null);
  assert.equal(flatOn('BTCUSDT', chk(), null, false), true);
  assert.equal(flatOn('XAUUSDT', chk(), null, false), null); // coin missing from the answer
  assert.equal(flatOn('BTCUSDT', chk([], { dryRun: true }), null, false), null);
  assert.equal(flatOn('BTCUSDT', chk([{ symbol: 'BTCUSDT', amt: -1 }]), null, false), false);
  assert.equal(flatOn('BTCUSDT', chk(), chk([{ symbol: 'BTCUSDT', qty: 1 }]), true), false); // spot part still open
  assert.equal(flatOn('BTCUSDT', chk([{ symbol: 'ETHUSDT', amt: 1 }]), null, false), true);
});

test('syncFlat: drops only after the candle where it was first seen flat has closed', async () => {
  const { syncFlat } = await import('../bot/sync.mjs');
  const now = T + M + 6e4, a = syncFlat(st(), true, now, M);
  assert.equal(a.dropped, false); assert.equal(a.st.pos.flatT, now);
  assert.equal(syncFlat(a.st, true, now + 6e4, M).dropped, false); // same candle still open
  const next = { ...a.st, lastT: T + M }, b = syncFlat(next, true, now + M, M);
  assert.equal(b.dropped, true); assert.equal(b.st.pos, null); assert.equal(b.st.lastT, T + M);
  assert.equal(syncFlat(next, null, now + M, M).changed, false); // unreadable: keep
  const back = syncFlat(next, false, now + M, M); assert.equal(back.dropped, false); assert.equal('flatT' in back.st.pos, false);
});

test('syncFlat: a trade that never reached Binance, or no trade, is left alone', async () => {
  const { syncFlat, reached } = await import('../bot/sync.mjs');
  const p = st(); p.pos.noEx = true; assert.equal(syncFlat(p, true, T, M).changed, false);
  assert.equal(syncFlat({ lastT: T, pos: null }, true, T, M).changed, false);
  assert.equal(reached({ fut: 'sent', spot: '' }), true); assert.equal(reached({ fut: 'refused: x', spot: 'sent' }), true);
  assert.equal(reached({ fut: 'unreachable: timeout' }), true);
  assert.equal(reached({ fut: 'refused: x', spot: '' }), false); assert.equal(reached({ fut: 'dry run' }), false);
});
test('liveOn: Binance\'s own entry and price, flat, or unknown', async () => {
  const { liveOn } = await import('../bot/sync.mjs'), p = { symbol: 'BTCUSDT', amt: 0.4, entry: 49288.7, pnl: -15.8 };
  const l = liveOn('BTCUSDT', chk([p]), 1); assert.equal(l.entry, 49288.7); assert.ok(Math.abs(l.px - 49249.2) < 1e-6);
  assert.ok(liveOn('BTCUSDT', chk([{ ...p, amt: -0.4 }]), -1).px > 49288.7); // a losing short: the price is above the entry
  assert.deepEqual(liveOn('BTCUSDT', chk(), 1), { flat: true }); assert.deepEqual(liveOn('BTCUSDT', chk([{ ...p, amt: -1 }]), 1), { flat: true });
  for (const c of [null, chk([], { dryRun: true }), chk([], { settings: {} }), chk([{ ...p, pnl: undefined }])]) assert.equal(liveOn('BTCUSDT', c, 1), null);
});
