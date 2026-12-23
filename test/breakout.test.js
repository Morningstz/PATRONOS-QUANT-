const test = require('node:test'), assert = require('node:assert');
const M5 = 3e5, M30 = 18e5, ctx = { sym: 'BTC', riskUsd: 50 };
const bar = (t, c, h = c + 1, l = c - 1) => ({ t, o: c, h, l, c, v: 1, tb: 0 });
const flat = Array.from({ length: 300 }, (_, i) => bar(i * M30, 1000)), at = 300 * M30;
for (const d of [1, -1]) test(`30m breakout ${d > 0 ? 'long' : 'short'}: enters at the close, exits at 4R or the stop`, async () => {
  const { stepBreakout } = await import('../bot/breakout.mjs'), go = 1000 + d * 5, m30 = [...flat, bar(at, go, Math.max(go, 1000) + 1, Math.min(go, 1000) - 1)];
  const end = at + M30, st = stepBreakout([bar(end - 2 * M5, 1000)], flat, null, ctx).st, m5 = [bar(end - M5, go)];
  const r = stepBreakout(m5, m30, st, ctx), f = r.events[0]; assert.equal(f.k, 'fill'); assert.equal(f.dir, d); assert.equal(f.riskUsd, 50);
  assert.deepEqual(stepBreakout(m5, m30, r.st, ctx).events, []); // nothing twice
  const w = stepBreakout([bar(end, f.tp)], m30, r.st, ctx); assert.equal(w.closed[0].why, 'Take profit 4R'); assert.ok(w.closed[0].R > 3.7 && w.closed[0].R < 4);
  const both = stepBreakout([bar(end, go, go + 900, go - 900)], m30, r.st, ctx); assert.ok(both.closed[0].R < -1); // the stop counts first
  assert.equal(stepBreakout(m5, m30, st, { ...ctx, now: end + 20 * 6e4 }).st.pos, null); // too late
  assert.equal(stepBreakout(m5, m30, st, { ...ctx, canOpen: false }).st.pos, null);
  assert.equal(stepBreakout(m5, flat, st, ctx).st.pos, null); // no 30m close beyond the range
});
