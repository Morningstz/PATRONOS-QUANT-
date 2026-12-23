'use strict';
const test = require('node:test'), assert = require('node:assert');
const klines = require('../api/klines'), { config } = require('../lib/config'), botspot = require('../lib/botspot');
const H4 = 144e5, M5 = 3e5, T0 = Date.UTC(2026, 0, 1);
/* A steady 4h trend; the last candle dips to the EMA 20 and closes back in the trend's direction. */
function trend(d, n = 320) {
  const h4 = []; let p = 3000;
  for (let i = 0; i < n; i++) { const o = p; p += d * 4; h4.push({ t: T0 + i * H4, o, h: Math.max(o, p) + 3, l: Math.min(o, p) - 3, c: p, v: 1 }); }
  const c = h4[n - 1]; if (d > 0) c.l = p - 60; else c.h = p + 60;
  return { h4, at: c.t + H4, px: p };
}
const m5 = (at, px, moves) => [{ t: at - M5, o: px, h: px, l: px, c: px, v: 1 }, ...moves.map(([h, l], i) => ({ t: at + i * M5, o: px, h, l, c: px, v: 1 }))];
const ctx = { marginUsd: 100, lev: 20, maxRiskUsd: 200 };

test('gold: a dip in an uptrend buys at the next open, stop 2 ATR, target 3R; downtrend mirrors it', async () => {
  const { stepGold } = await import('../bot/gold.mjs');
  for (const d of [1, -1]) {
    const { h4, at, px } = trend(d), a = stepGold(m5(at, px, []), h4, null, ctx); assert.equal(a.events[0].text, 'started');
    const b = stepGold(m5(at, px, [[px + 1, px - 1]]), h4, a.st, ctx), f = b.events[0];
    assert.equal(f.k, 'fill'); assert.equal(f.dir, d); assert.equal(f.px, px); assert.ok((px - f.sl) * d > 0);
    assert.ok(Math.abs((f.tp - px) * d - 3 * (px - f.sl) * d) < 1e-9);
    assert.ok(Math.abs(f.riskUsd - 2000 * Math.abs(px - f.sl) / px) < 1e-3); // $100 x 20 = $2,000 position
    const again = stepGold(m5(at, px, [[px + 1, px - 1]]), h4, b.st, ctx); assert.deepEqual(again.events, []); // nothing twice
    const far = d > 0 ? [f.tp + 1, px] : [px, f.tp - 1], w = stepGold(m5(at, px, [[px + 1, px - 1], far]), h4, b.st, ctx);
    assert.equal(w.closed.length, 1); assert.ok(w.closed[0].R > 2.8 && w.closed[0].R < 3); assert.equal(w.st.pos, null);
    const both = stepGold(m5(at, px, [[px + 1, px - 1], [px + 900, px - 900]]), h4, b.st, ctx); assert.ok(both.closed[0].R < -1); // stop counts first
  }
});
test('gold: no entry on an old signal, when paused, without a trend, or with too little history', async () => {
  const { stepGold } = await import('../bot/gold.mjs'), { h4, at, px } = trend(1), st = { engine: 'gold', lastT: at - M5, pos: null }, c = m5(at, px, [[px + 1, px - 1]]);
  assert.equal(stepGold(c, h4, st, { ...ctx, now: at + 20 * 6e4 }).st.pos, null);
  assert.ok(stepGold(c, h4, st, { ...ctx, now: at + 6 * 6e4 }).st.pos);
  assert.equal(stepGold(c, h4, st, { ...ctx, canOpen: false }).st.pos, null);
  assert.equal(stepGold(c, h4.map(x => ({ ...x, o: 3000, h: 3001, l: 2999, c: 3000 })), st, ctx).st.pos, null);
  assert.equal(stepGold(c, h4.slice(-100), st, ctx).events[0].text, 'not enough gold candles');
});
test('gold settings: off by default, clamped, and kept by normSpec', async () => {
  const { normSpec } = await import('../bot/spec.mjs');
  assert.deepEqual(normSpec(null).gold, { on: false, marginUsd: 100, lev: 20 });
  assert.deepEqual(normSpec({ gold: { on: true, marginUsd: 1, lev: 999 } }).gold, { on: true, marginUsd: 5, lev: 125 });
});
test('gold trades on futures only: allowed on the server, refused on spot and left out of the spot history', async () => {
  assert.ok(config({}).symbols.includes('XAUUSDT'));
  const [code, out] = await botspot.run({ action: 'buy', sl: 1, sizeUsd: 100 }, 'XAUUSDT', config({}), {}); assert.equal(code, 400); assert.match(out.error, /Futures/);
  const asked = []; await botspot.closedWeek({ allOrders: async s => { asked.push(s); return []; } }, ['BTCUSDT', 'XAUUSDT']); assert.deepEqual(asked, ['BTCUSDT']);
});
test('klines market=futures: live exchange first, then Demo, never spot', async () => {
  const run = async (url, fetch) => { const res = { setHeader() {}, end(b) { this.body = JSON.parse(b); } }; await klines({ method: 'GET', url }, res, { fetch }); return res; };
  const row = t => [t, '1', '2', '0.5', '1.5', '9', t + 1, '9', 1, '4', '4', '0'], seen = [];
  const r = await run('/api/klines?symbol=XAUUSDT&interval=4h&days=30&market=futures', async u => { seen.push(new URL(u).hostname); return /demo/.test(u) ? { ok: true, json: async () => [row(1), row(2)] } : { ok: false, status: 451 }; });
  assert.equal(r.statusCode, 200); assert.equal(r.body.source, 'demo-fapi.binance.com'); assert.equal(r.body.candles.length, 1); assert.deepEqual(seen, ['fapi.binance.com', 'demo-fapi.binance.com']);
  const raw = await run('/api/klines?symbol=XAUUSDT&interval=5m&limit=2&endTime=x&market=futures&raw=1', async u => { assert.match(u, /limit=2$/); return { ok: true, json: async () => [row(1), row(2)] }; }); assert.equal(raw.body.length, 2);
  assert.equal((await run('/api/klines?symbol=XAUUSDT&interval=5m&market=futures', async () => ({ ok: false, status: 400 }))).statusCode, 502);
});
