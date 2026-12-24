const test = require('node:test'), assert = require('node:assert');
const M5 = 3e5, M30 = 18e5, ctx = { sym: 'BTC', riskUsd: 50 }, spec = { entry: { type: 'breakout30' }, hours: 'any', limits: { losses: 20, trades: 50, dayLossR: 50 } };
const bar = (t, c, h = c + 1, l = c - 1) => ({ t, o: c, h, l, c, v: 1, tb: 0 });
const flat = Array.from({ length: 300 }, (_, i) => bar(i * M30, 1000)), at = 300 * M30;
for (const d of [1, -1]) test(`30m breakout ${d > 0 ? 'long' : 'short'}: enters at the close, exits at 4R or the stop`, async () => {
  const { stepSpec } = await import('../bot/spec.mjs'), go = 1000 + d * 5, m30 = [...flat, bar(at, go, Math.max(go, 1000) + 1, Math.min(go, 1000) - 1)];
  const end = at + M30, st = stepSpec([bar(end - 2 * M5, 1000)], flat, null, spec, ctx).st, m5 = [bar(end - M5, go)];
  const r = stepSpec(m5, m30, st, spec, ctx), f = r.events[0]; assert.equal(f.k, 'fill'); assert.equal(f.dir, d); assert.equal(f.riskUsd, 50);
  assert.deepEqual(stepSpec(m5, m30, r.st, spec, ctx).events, []); // nothing twice
  const w = stepSpec([bar(end, f.tp)], m30, r.st, spec, ctx); assert.equal(w.closed[0].why, 'Take profit 4R'); assert.ok(w.closed[0].R > 3.7 && w.closed[0].R < 4);
  const both = stepSpec([bar(end, go, go + 900, go - 900)], m30, r.st, spec, ctx); assert.ok(both.closed[0].R < -1); // the stop counts first
  assert.equal(stepSpec(m5, m30, st, spec, { ...ctx, now: end + 20 * 6e4 }).st.pos, null); // too late
  assert.equal(stepSpec(m5, m30, st, spec, { ...ctx, canOpen: false }).st.pos, null);
  assert.equal(stepSpec(m5, flat, st, spec, ctx).st.pos, null); // no 30m close beyond the range
});
test('30m breakout: size, limits, side, and a clean start after another strategy', async () => {
  const { stepSpec, normSpec, specCtx, specEngine } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1050, 1051, 999)], m5 = [bar(end - M5, 1050)];
  const st = { engine: 'breakout', lastT: end - 2 * M5, pos: null }, size = { sym: 'BTC', marginUsd: 100, lev: 125, maxRiskUsd: 20 }, go = (x, c = size) => stepSpec(m5, m30, st, { ...spec, ...x }, c).st.pos;
  assert.equal(go({}).riskUsd, 20); const p = go({ size: { full: true } }); assert.ok(Math.abs(p.riskUsd - 12500 * p.R / p.entry) < 0.01); // full: the whole $100 margin, no cap
  assert.equal(go({ side: 'short' }), null); assert.ok(go({ side: 'long' }));
  assert.equal(go({ limits: { losses: 1, trades: 50, dayLossR: 50 } }, { ...size, tradesToday: [{ t: end - M5, R: -1 }] }), null);
  assert.equal(stepSpec(m5, m30, null, spec, size).events[0].text, 'started');
  const n = normSpec({ ...spec, tf: '15m' }); assert.equal(n.tf, '5m'); assert.equal(specCtx(n), '30m'); assert.equal(specEngine(n), 'breakout'); assert.equal(specCtx(normSpec({})), '1h');
});
test('30m breakout: the volatility filter skips a break in a quiet market and says so', async () => {
  const { stepSpec } = await import('../bot/spec.mjs'), end = at + M30, m5 = [bar(end - M5, 1005)], st = { engine: 'breakout', lastT: end - 2 * M5, pos: null }, last = bar(at, 1005, 1006, 999);
  const was = range => Array.from({ length: 300 }, (_, i) => bar(i * M30, 1000, 1000 + (i < 270 ? range : 1), 1000 - (i < 270 ? range : 1))); // busy or calm days before a calm evening
  const go = (range, on) => stepSpec(m5, [...was(range), last], st, { ...spec, vol: { on } }, ctx);
  assert.ok(go(1, true).st.pos); assert.ok(go(40, false).st.pos);
  const quiet = go(40, true); assert.equal(quiet.st.pos, null); assert.equal(quiet.events[0].why, 'market too quiet');
});
test('30m breakout: New York open only means entries 9:30 to 11:00 New York, Monday to Friday', async () => {
  const { stepSpec } = await import('../bot/spec.mjs');
  const go = (y, mo, d, h, mi) => { const end = Date.UTC(y, mo - 1, d, h, mi), m30 = Array.from({ length: 300 }, (_, i) => bar(end - (301 - i) * M30, 1000)).concat(bar(end - M30, 1005, 1006, 999));
    return !!stepSpec([bar(end - M5, 1005)], m30, { engine: 'breakout', lastT: end - 2 * M5, pos: null }, { ...spec, hours: 'ny' }, ctx).st.pos; };
  assert.deepEqual([[14, 0], [14, 30], [16, 0], [16, 30]].map(([h, m]) => go(2026, 12, 23, h, m)), [false, true, true, false]); // winter: 9:30 is 14:30 UTC
  assert.deepEqual([[13, 0], [13, 30], [15, 0], [15, 30]].map(([h, m]) => go(2026, 7, 22, h, m)), [false, true, true, false]); // summer: 13:30 UTC
  assert.equal(go(2026, 12, 26, 15, 0), false); assert.equal(go(2026, 12, 27, 15, 0), false); // weekend
});
test('the two ready-made bots: rule, hours and loss cap, with the user\'s own settings kept', async () => {
  const { applyPreset, presetOf, normSpec } = await import('../bot/spec.mjs');
  const mine = { entry: { type: 'breakout30' }, hours: 'any', spot: false, spotUsd: 300, fut: { margin: 'CROSSED' }, coins: ['BTC', 'ETH'], size: { full: true } };
  assert.equal(presetOf(mine), null); assert.equal(presetOf(null), null); assert.equal(normSpec(mine).size.maxPct, 2); assert.equal(normSpec({ size: { maxPct: 9 } }).size.maxPct, 2);
  const a = applyPreset(mine, 'ny'), b = applyPreset(a, 'any');
  assert.deepEqual([a.hours, a.size.maxPct, a.vol.on, a.size.full], ['ny', 2, true, false]); assert.deepEqual([b.hours, b.size.maxPct, b.vol.on], ['any', 1, true]);
  for (const s of [a, b]) { assert.equal(s.spot, false); assert.equal(s.spotUsd, 300); assert.equal(s.fut.margin, 'CROSSED'); assert.deepEqual(s.coins, ['BTC', 'ETH']); }
  assert.equal(presetOf(a), 'ny'); assert.equal(presetOf(JSON.parse(JSON.stringify(b))), 'any'); assert.equal(presetOf({ ...b, vol: { on: false } }), null);
});
test('limit on open positions: a signal is skipped while the places are taken, and the presets keep the choice', async () => {
  const { stepSpec, normSpec, applyPreset, presetOf, slotFree } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1005, 1006, 999)], m5 = [bar(end - M5, 1005)], st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const full = stepSpec(m5, m30, st, spec, { ...ctx, slotFree: false }); assert.equal(full.st.pos, null); assert.equal(full.events[0].why, 'max open positions'); assert.ok(stepSpec(m5, m30, st, spec, { ...ctx, slotFree: true }).st.pos);
  const coins = ['BTC', 'ETH', 'SOL', 'XRP'], n = k => normSpec({ limits: { maxOpen: k } }), pos = { pos: { dir: 1 } }, two = { BTC: pos, ETH: { pos: { dir: 1, noEx: true } }, XAU: pos };
  assert.deepEqual([undefined, 0, 2, 9].map(k => n(k).limits.maxOpen), [4, 1, 2, 4]);
  assert.equal(slotFree(n(1), coins, two, 'SOL', true), false); assert.equal(slotFree(n(2), coins, two, 'SOL', true), true); // ETH never reached Binance, gold is not counted
  assert.equal(slotFree(n(2), coins, two, 'SOL', false), false); assert.equal(slotFree(n(1), coins, { BTC: pos }, 'BTC', true), true); assert.equal(slotFree(n(1), coins, { BTC: { order: {} } }, 'ETH', true), false);
  assert.equal(slotFree(n(1), ['ETH', 'SOL'], { BTC: pos }, 'ETH', true), true); // a coin the user switched off takes no place
  const p = applyPreset({ limits: { maxOpen: 2 } }, 'any'); assert.equal(p.limits.maxOpen, 2); assert.equal(presetOf(p), 'any');
});
test('own range, stop and target: the bot uses them, Bot 2 stays as it was, and an open position keeps its own target', async () => {
  const { stepSpec, normSpec, applyPreset, presetOf, breakoutRule, BREAKOUT, describeSpec } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1005, 1006, 999)], m5 = [bar(end - M5, 1005)], st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const old = applyPreset({}, 'any'), bare = JSON.parse(JSON.stringify(old)); delete bare.brk; // saved before these settings existed
  assert.equal(presetOf(bare), 'any'); assert.deepEqual(breakoutRule(normSpec(bare)), BREAKOUT); assert.deepEqual(normSpec({ entry: { look: 48, stopAtr: 1.5 }, exit: { rr: 9 } }).brk, { look: 20, stopAtr: 3, rr: 4 }); // the older rules' fields do not leak in
  assert.deepEqual(normSpec({ brk: { look: 1, stopAtr: 99, rr: 'x' } }).brk, { look: 10, stopAtr: 5, rr: 4 });
  const go = brk => stepSpec(m5, m30, st, { ...spec, brk }, ctx).st.pos, a = go(), b = go({ look: 20, stopAtr: 2, rr: 3 });
  assert.ok(Math.abs((a.tp - a.entry) / a.R - 4) < 1e-9); assert.ok(Math.abs((b.tp - b.entry) / b.R - 3) < 1e-9); assert.ok(Math.abs(b.R / a.R - 2 / 3) < 1e-9);
  const mine = { ...old, brk: { look: 40, stopAtr: 2, rr: 3 } }; assert.equal(presetOf(mine), null); assert.equal(presetOf(applyPreset(mine, 'any')), 'any'); assert.match(describeSpec(mine), /range 40 candles · stop 2 ATR · target 3R/);
  const r = stepSpec([bar(end, 1005, a.tp + 1, 1004)], m30, { engine: 'breakout', lastT: end - M5, pos: a }, { ...spec, brk: { rr: 2 } }, ctx); assert.equal(r.closed[0].why, 'Take profit 4R'); assert.equal(r.closed[0].exit, a.tp);
});
test('the four-year numbers in the app cover every combination of the buttons', () => {
  const g = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../builder/grid.json'), 'utf8')); assert.equal(Object.keys(g).length, 3 * 4 * 4 * 3 * 2 * 3 * 2);
  for (const k of ['20|3|4|1|any|both|1', '20|3|4|2|ny|both|1']) assert.equal(g[k].length, 6); assert.ok(Object.values(g).every(v => v[1] <= v[0] && v[0] <= v[2]));
});
test('$200 a trade: one position, the same dollars at every stop, and leaving it restores the normal limits', async () => {
  const { stepSpec, normSpec, applyPreset, presetOf } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1005, 1006, 999)], m5 = [bar(end - M5, 1005)], st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const s = normSpec({ ...applyPreset({}, 'any'), size: { usd: 200, maxPct: 1 }, coins: ['SOL'], limits: { losses: 3, trades: 50, dayLossR: 50, beFree: true, maxOpen: 4 } });
  assert.equal(s.size.usd, 200); assert.equal(s.limits.maxOpen, 1); assert.equal(presetOf(s), null);
  assert.equal(stepSpec(m5, m30, st, s, { ...ctx, riskUsd: 10, marginUsd: 100, lev: 125, maxRiskUsd: 50 }).st.pos.riskUsd, 200);
  assert.equal(normSpec({ entry: { type: 'daytrade' }, size: { usd: 200 } }).size.usd, 0); assert.equal(applyPreset(s, 'any').size.usd, 0); assert.equal(applyPreset(s, 'any').limits.maxOpen, 4);
  const g = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../builder/grid-fixed.json'), 'utf8')); assert.equal(Object.keys(g).length, 3 * 4 * 4 * 2 * 4);
});
