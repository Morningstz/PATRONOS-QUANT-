'use strict';
const test = require('node:test'), assert = require('node:assert');
const klines = require('../api/klines'), { config } = require('../lib/config'), botspot = require('../lib/botspot');
const H2 = 72e5, M5 = 3e5, T0 = Date.UTC(2026, 0, 1);
/* A steady trend on the 2h chart; edge = the high (low) of the last 20 candles, which a 5m close has to break. */
function trend(d, n = 640) {
  const h2 = []; let p = 3000;
  for (let i = 0; i < n; i++) { const o = p; p += d * 2; h2.push({ t: T0 + i * H2, o, h: Math.max(o, p) + 3, l: Math.min(o, p) - 3, c: p, v: 1 }); }
  return { h2, at: h2[n - 1].t + H2, px: p, edge: p + d * 3 };
}
/* One flat 5m candle before `at`, then one candle per [close, high, low]. */
const m5 = (at, px, moves) => [[px, px, px], ...moves].map(([c, h = c, l = c], i) => ({ t: at + (i - 1) * M5, o: c, h, l, c, v: 1 }));
const ctx = { marginUsd: 100, lev: 20, maxRiskUsd: 200 };

test('gold: a 5m close beyond the 2h range goes with the trend at once, stop 2 ATR, target 3R; downtrend mirrors it', async () => {
  const { stepGold } = await import('../bot/gold.mjs');
  for (const d of [1, -1]) {
    const { h2, at, px, edge } = trend(d), a = stepGold(m5(at, px, []), h2, null, ctx); assert.equal(a.events[0].text, 'started');
    const wick = stepGold(m5(at, px, [[edge, edge + d * 5, edge]].map(([c, x, y]) => [c, Math.max(x, y), Math.min(x, y)])), h2, a.st, ctx); assert.equal(wick.st.pos, null); // a wick is not a break
    const go = edge + d, b = stepGold(m5(at, px, [[go]]), h2, a.st, ctx), f = b.events[0];
    assert.equal(b.events.length, 1); assert.equal(f.k, 'fill'); assert.equal(f.dir, d); assert.equal(f.px, go); assert.ok((go - f.sl) * d > 0);
    assert.ok(Math.abs(Math.abs(go - f.sl) - 16) < 0.1); // every candle's range is 8, so 2 ATR = 16
    assert.ok(Math.abs((f.tp - go) * d - 3 * (go - f.sl) * d) < 1e-9); assert.ok(Math.abs(f.riskUsd - 2000 * Math.abs(go - f.sl) / go) < 1e-3); // $100 x 20 = $2,000 position
    assert.deepEqual(stepGold(m5(at, px, [[go]]), h2, b.st, ctx).events, []); // nothing twice
    const w = stepGold(m5(at, px, [[go], [f.tp]]), h2, b.st, ctx); assert.equal(w.closed.length, 1); assert.ok(w.closed[0].R > 2.7 && w.closed[0].R < 3); assert.equal(w.closed[0].why, 'Take profit 3R'); assert.equal(w.st.pos, null);
    const both = stepGold(m5(at, px, [[go], [go, go + 900, go - 900]]), h2, b.st, ctx); assert.ok(both.closed[0].R < -1); // stop counts first
    const against = px - d * 60; assert.equal(stepGold(m5(at, px, [[against]]), h2, a.st, ctx).st.pos, null); // a break against the trend
  }
});
test('gold: no entry on an old signal, when paused, without a trend, or with too little history', async () => {
  const { stepGold } = await import('../bot/gold.mjs'), { h2, at, px, edge } = trend(1), st = { engine: 'gold', lastT: at - M5, pos: null }, c = m5(at, px, [[edge + 1]]);
  assert.equal(stepGold(c, h2, st, { ...ctx, now: at + M5 + 20 * 6e4 }).st.pos, null);
  assert.ok(stepGold(c, h2, st, { ...ctx, now: at + M5 + 6e4 }).st.pos);
  assert.equal(stepGold(c, h2, st, { ...ctx, canOpen: false }).st.pos, null);
  assert.equal(stepGold(c, h2.map(x => ({ ...x, o: 3000, h: 3001, l: 2999, c: 3000 })), st, ctx).st.pos, null);
  assert.equal(stepGold(c, h2.slice(-100), st, ctx).events[0].text, 'not enough gold candles');
});
test('gold settings: off by default, clamped, and kept by normSpec', async () => {
  const { normSpec } = await import('../bot/spec.mjs');
  assert.deepEqual(normSpec(null).gold, { on: false, marginUsd: 100, lev: 20, mode: 'swing' });
  assert.deepEqual(normSpec({ gold: { on: true, marginUsd: 1, lev: 999, mode: 'swing' } }).gold, { on: true, marginUsd: 5, lev: 125, mode: 'swing' });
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

test('gold daily mode: 15m momentum, 1R target, one position at a time, off unless chosen', async () => {
  const { stepGold, goldRule, GOLD, GOLD_DAILY } = await import('../bot/gold.mjs'), { normSpec } = await import('../bot/spec.mjs');
  assert.equal(goldRule(normSpec({}).gold.mode), GOLD); assert.equal(goldRule(normSpec({ gold: { mode: 'daily' } }).gold.mode), GOLD_DAILY);
  const t0 = Date.UTC(2026, 11, 1), m5 = [], h2 = [];
  for (let i = 0; i < 600; i++) h2.push({ t: t0 - (600 - i) * 72e5, o: 100, h: 101, l: 99, c: 100, v: 1 });
  let p = 100; for (let i = 0; i < 400; i++) { const o = p; p += 0.1; m5.push({ t: t0 + i * 3e5, o, h: p + 0.3, l: o - 0.3, c: p, v: 1 }); }
  const ctx = { marginUsd: 100, lev: 20, maxRiskUsd: 200 }, st = { engine: 'gold', lastT: m5[200].t, pos: null };
  const r = stepGold(m5, h2, st, ctx, GOLD_DAILY), f = r.events.filter(e => e.k === 'fill'); assert.ok(f.length > 1);
  assert.ok(f.every(e => e.dir === 1 && (e.t + 3e5) % 9e5 === 0 && Math.abs((e.tp - e.px) - (e.px - e.sl)) < 1e-9));
  assert.ok(r.closed.every(c => c.why === 'Take profit 1R')); assert.ok(Math.abs(f.length - r.closed.length) <= 1);
  assert.equal(stepGold(m5, h2, st, ctx).closed.length, 0);
});
