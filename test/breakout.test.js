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
  // the Day Trade next to the breakout: one position per coin over both, and both count towards the limit
  assert.equal(slotFree(n(4), coins, { BTC: pos }, 'BTC:DT', true), false); assert.equal(slotFree(n(4), coins, { 'BTC:DT': pos }, 'BTC', true), false); assert.equal(slotFree(n(4), coins, { 'BTC:DT': pos }, 'BTC:DT', true), true);
  assert.equal(slotFree(n(4), coins, { 'BTC:DT': { order: {} } }, 'BTC', true), true); assert.equal(slotFree(n(4), coins, { 'BTC:DT': { pos: { noEx: true } } }, 'BTC', true), true);
  assert.equal(slotFree(n(1), coins, { 'BTC:DT': pos }, 'ETH', true), false); assert.equal(slotFree(n(2), coins, { 'BTC:DT': pos, BTC: { pos: null } }, 'ETH:DT', true), true); assert.equal(slotFree(n(2), ['ETH'], { 'BTC:DT': pos, 'SOL:DT': pos }, 'ETH', true), false);
  const x = normSpec({ ...applyPreset({}, 'any'), px: { on: true, pct: 9 } }); assert.deepEqual(x.px, { on: true, pct: 5, usd: 0 }); assert.equal(presetOf(x), 'any'); assert.equal(normSpec({ px: { on: true } }).px.on, false); assert.equal(n(4).px.on, false);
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
test('own risk: dollars or more than 2% are lost at the stop exactly, and Bot 2 puts the normal limits back', async () => {
  const { stepSpec, normSpec, applyPreset, presetOf } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1005, 1006, 999)], m5 = [bar(end - M5, 1005)], st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const b2 = applyPreset({}, 'any'), mk = (size, limits = {}) => normSpec({ ...b2, vol: { on: false }, size: { ...b2.size, ...size }, limits: { ...b2.limits, ...limits } }), lose = (s, max) => stepSpec(m5, m30, st, s, { ...ctx, marginUsd: 100, lev: 125, maxRiskUsd: max }).st.pos.riskUsd;
  assert.equal(lose(mk({ usd: 200 }), 50), 200); assert.equal(lose(mk({ maxPct: 10 }), 1000), 1000); assert.ok(lose(mk({ maxPct: 2 }), 1000) < 1000); // 2% or less stays the $100 x 125 margin
  const own = mk({ usd: 200 }, { losses: 3, dayPct: 0, weekPct: 20, maxOpen: 1 }); assert.equal(presetOf(own), null); assert.deepEqual([own.limits.dayPct, own.limits.weekPct, own.limits.losses], [0, 20, 3]);
  const back = applyPreset(own, 'any'); assert.deepEqual([back.size.usd, back.limits.dayPct, back.limits.weekPct, back.limits.losses], [0, 3, 6, 20]);
  const old = normSpec({ entry: { type: 'daytrade' }, size: { usd: 200, maxPct: 20 }, limits: { dayPct: 50 } }); assert.deepEqual([old.size.usd, old.size.maxPct, old.limits.dayPct], [0, 2, 3]); // only the 30m breakout has these
  assert.deepEqual([mk({ maxPct: 90, usd: 9e9 }).size.maxPct, mk({ usd: 9e9 }).size.usd], [20, 2000]);
});
test('the 4-year test in the app gives the same numbers as the research run', async () => {
  const fs = require('fs'), path = f => require('path').join(__dirname, '..', f), S = await import('../bot/spec.mjs'), { decodeTests, runTest } = new Function(fs.readFileSync(path('builder/tester.js'), 'utf8') + '\nreturn { decodeTests, runTest };')();
  const g = JSON.parse(fs.readFileSync(path('research/settings-grid.json'), 'utf8')), pack = decodeTests(new Uint8Array(require('zlib').gunzipSync(fs.readFileSync(path('public/vendor/b30-4y-v1-20.bin')))));
  const run = (brk, x = {}) => { const b = S.applyPreset({}, 'any'), s = S.normSpec({ ...b, brk: { look: 20, ...brk }, ...x, size: { ...b.size, ...x.size }, limits: { ...b.limits, ...x.limits } }); return runTest(pack, s, { size: 12500, hoursOk: t => S.breakoutHours(s, t), fee: S.BREAKOUT.fee, maxCost: S.BREAKOUT.maxCost }); };
  for (const [key, r] of [['20|3|4|1|any|both|1', run({ stopAtr: 3, rr: 4 })], ['20|2.5|4|0.5|any|both|1', run({ stopAtr: 2.5, rr: 4 }, { size: { maxPct: 0.5 } })], ['20|2|2|1|any|short|1', run({ stopAtr: 2, rr: 2 }, { side: 'short' })]]) {
    assert.ok(Math.abs(r.usd / 50 - g[key][0]) < 12, key + ' ' + r.usd / 50); assert.ok(Math.abs(r.dd - g[key][3]) <= 1); assert.ok(Math.abs(r.week - g[key][5]) < 0.2); }
  const wild = run({ stopAtr: 3, rr: 4 }, { size: { maxPct: 20 }, limits: { dayPct: 0, weekPct: 0 } }); assert.ok(wild.yearBust > 20 && wild.dd > 90, JSON.stringify(wild)); assert.equal(run({ stopAtr: 3.3, rr: 4 }), null);
});
test('stop to the entry price and part of the profit: the bot sends both, and a break-even close is not a loss', async () => {
  const { stepSpec, normSpec, applyPreset, presetOf } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1005, 1006, 999)], first = bar(end - M5, 1005), st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const s = normSpec({ ...applyPreset({}, 'any'), vol: { on: false }, mng: { be: 1, part: 1, pct: 50 } }), size = { ...ctx, marginUsd: 100, lev: 125, maxRiskUsd: 100 }; assert.equal(presetOf(s), null);
  const o = stepSpec([first], m30, st, s, size).st.pos, up = bar(end, o.entry + 1.2 * o.R, o.entry + 1.3 * o.R, o.entry), r = stepSpec([first, up], m30, st, s, size);
  assert.deepEqual(r.events.map(e => e.k), ['fill', 'partial', 'stop']); assert.equal(r.events[1].pct, 50); assert.ok(r.st.pos.sl > o.entry);
  const back = stepSpec([first, up, bar(end + M5, o.entry, o.entry + 1, o.entry - 1)], m30, st, s, size).closed[0]; assert.equal(back.why, 'Break-even'); assert.ok(back.R > 0.3 && back.R < 0.5, String(back.R)); // half at 1R, the rest at entry, fees paid
  const only = stepSpec([first, up, { ...bar(end + M5, o.entry, o.entry + o.R, o.entry - 1), o: o.entry + o.R }], m30, st, { ...s, mng: { be: 1 } }, size).closed[0]; assert.ok(only.R === 0, String(only.R));
  assert.deepEqual(normSpec({ entry: { type: 'daytrade' }, mng: { be: 1, part: 2, run: 1 } }).mng, { run: 0, be: 0, part: 0, pct: 50 }); assert.equal(normSpec({ entry: { type: 'breakout30' }, mng: { be: 7 } }).mng.be, 0);
});
test('the one-month try: its own money, sized to the floor and the target, one position, and it ends for good', async () => {
  const { normSpec, applyPreset, presetOf, goalSpec, goalState, goalRisk, slotFree, GOAL, stepSpec } = await import('../bot/spec.mjs');
  const on = goal => normSpec({ ...applyPreset({}, 'any'), goal }).goal, g = on({ on: true, usd: 500, floor: 50, start: 1000 });
  assert.deepEqual(g, { on: true, usd: 500, floor: 50, start: 1000 }); assert.equal(on({ on: true, usd: 9e9, floor: 12 }).usd, 2000); assert.equal(on({ floor: 12 }).floor, 50); assert.equal(on({ floor: 0 }).floor, 0);
  assert.equal(normSpec({ goal: { on: true } }).goal.on, false); assert.equal(presetOf(normSpec({ ...applyPreset({}, 'any'), goal: g })), 'any'); assert.equal(presetOf(goalSpec()), 'ny');
  const t = (pnl, opened = 2000, why = 'Stop loss' + GOAL.tag) => ({ why, opened, pnl }), st = (l, now = 5000) => goalState(g, l, now);
  assert.equal(st([]).left, 500); assert.equal(st([t(-90), t(40, 2000, 'Stop loss'), t(-300, 10)]).left, 410); assert.equal(st([t(-90)]).done, null);
  assert.equal(st([t(495)]).done, 'hit'); assert.equal(st([t(-245)]).done, 'floor'); assert.equal(st([], 1000 + 30 * 864e5).done, 'time');
  // stop 1% away: fees are 0.1 of the risk
  assert.equal(goalRisk(g, 500, 100, 99), +(500 / 3.9).toFixed(4)); assert.equal(goalRisk({ ...g, floor: 0 }, 300, 100, 98), +(500 / 3).toFixed(4)); assert.equal(goalRisk(g, 350, 100, 99), +(100 / 1.1).toFixed(4)); assert.equal(goalRisk(g, 900, 100, 99), +(100 / 3.9).toFixed(4));
  assert.equal(goalRisk(g, 500, 100, 99.8), 50); assert.equal(goalRisk(g, 250, 100, 99), 0); // at most 50 times the money; nothing below the floor
  const p = { pos: { dir: 1 } }, coins = ['BTC', 'ETH', 'SOL', 'XRP'], s = normSpec({ limits: { maxOpen: 2 } });
  assert.equal(slotFree(s, coins, { 'BTC:GO': p }, 'ETH:GO', true), false); assert.equal(slotFree(s, coins, { BTC: p }, 'BTC:GO', true), false); assert.equal(slotFree(s, coins, { BTC: p, ETH: p }, 'SOL:GO', true), true);
  assert.equal(slotFree(s, coins, { 'BTC:GO': p }, 'BTC', true), false); assert.equal(slotFree(s, coins, { 'BTC:GO': p }, 'BTC:DT', true), false); assert.equal(slotFree(s, coins, { 'BTC:GO': p, ETH: p }, 'SOL', true), true);
  assert.equal(typeof stepSpec, 'function');
});
test('margin with a dollar cap: the full position with a near stop, never more than the cap with a far one', async () => {
  const { stepSpec, normSpec, applyPreset, presetOf, exactRisk } = await import('../bot/spec.mjs'), end = at + M30, m30 = [...flat, bar(at, 1005, 1006, 999)], m5 = [bar(end - M5, 1005)], st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const mk = size => normSpec({ ...applyPreset({}, 'any'), vol: { on: false }, size }), go = (cap, x = {}) => stepSpec(m5, m30, st, mk({ cap, ...x }), { ...ctx, marginUsd: 100, lev: 125, maxRiskUsd: 5 }).st.pos, full = go(2000);
  assert.ok(Math.abs(full.riskUsd - 12500 * full.R / full.entry) < 0.01); assert.equal(go(50).riskUsd, 50); // 1% of the paper balance ($5 here) no longer counts
  assert.equal(exactRisk(mk({ cap: 100, maxPct: 10 })), false); assert.deepEqual([mk({ usd: 200, cap: 100 }).size.cap, mk({ cap: 9e9 }).size.cap], [0, 2000]); assert.equal(presetOf(mk({ cap: 100 })), null); assert.equal(applyPreset(mk({ cap: 100 }), 'ny').size.cap, 0);
});
test('half runs on: half out at the target, stop to entry, then behind the swing points, never backwards', async () => {
  const { stepSpec, normSpec, applyPreset, swingStops } = await import('../bot/spec.mjs'), end = at + M30, base = [...flat, bar(at, 1005, 1006, 999)], first = bar(end - M5, 1005), st = { engine: 'breakout', lastT: end - 2 * M5, pos: null };
  const s = normSpec({ ...applyPreset({}, 'any'), vol: { on: false }, mng: { run: 1 } }), o = stepSpec([first], base, st, s, ctx), p = o.st.pos; assert.equal(o.events[0].tpPart, 50);
  const hit = bar(end, p.tp + 1), r = stepSpec([hit], base, o.st, s, ctx); assert.deepEqual(r.events.map(e => [e.k, e.pct, e.run]), [['partial', 50, true]]); assert.equal(r.st.pos.sl, p.entry); assert.equal(r.closed.length, 0);
  assert.deepEqual(stepSpec([bar(end + M5, p.tp + 5)], base, r.st, s, ctx).events, []); // the target counts once
  const flatOut = stepSpec([{ ...bar(end + M5, p.entry), o: p.tp, l: p.entry - 1 }], base, r.st, s, ctx).closed[0]; assert.equal(flatOut.why, 'Trailing stop'); assert.ok(flatOut.R > 1.5 && flatOut.R < 2);
  const px = [60, 55, 50, 35, 45, 50, 60].map(x => p.tp + x), after = px.map((v, i) => bar(end + i * M30, v, v + 1, v - 1)), m30 = [...base, ...after], done = end + 7 * M30; // a low at the fourth candle, confirmed by the seventh
  const sw = swingStops(m30).get(done), t = stepSpec([bar(done - M5, p.tp + 60)], m30, { ...r.st, lastT: done - 2 * M5 }, s, ctx); assert.ok(sw[1] < p.tp + 34 && sw[1] > p.entry); assert.equal(sw[-1], undefined);
  assert.deepEqual(t.events.map(e => [e.k, e.sl]), [['stop', sw[1]]]); assert.deepEqual(stepSpec([bar(done - M5, p.tp + 60)], m30, { ...t.st, lastT: done - 2 * M5, pos: { ...t.st.pos, sl: sw[1] + 1 } }, s, ctx).events, []);
  const out = stepSpec([{ ...bar(done, sw[1] - 1), o: p.tp + 60 }], m30, t.st, s, ctx).closed[0]; assert.ok(out.R > 3.5, String(out.R)); assert.equal(out.exit, sw[1]);
});
test('slow 4h trend: 120 candles, stop 3 ATR, target 3 times the stop, on its own coins and size', async () => {
  const { stepTrend, normSpec, applyPreset, TREND, trendSpec, presetOf } = await import('../bot/spec.mjs'), H4 = 144e5, cs = Array.from({ length: 300 }, (_, i) => bar(i * H4, i === 185 ? 1003 : 1000)), t = 300 * H4, end = t + H4;
  const s = normSpec({ ...applyPreset({}, 'ny'), size: { cap: 40 }, trend: { on: true } }), c = { ...ctx, marginUsd: 100, lev: 125, maxRiskUsd: 1 }, go = v => stepTrend([bar(end - M5, v)], [...cs, bar(t, v, Math.max(v, 1000) + 1, Math.min(v, 1000) - 1)], { engine: 'breakout', lastT: end - 2 * M5, pos: null }, s, c).st.pos;
  assert.equal(go(1003.5), null); // candle 185 is one of the last 120 and was higher
  const p = go(1010); assert.equal(p.dir, 1); assert.equal(p.riskUsd, 40); assert.ok(Math.abs((p.tp - p.entry) / p.R - 3) < 1e-9); assert.equal(go(990).dir, -1); assert.equal(p.mng, undefined);
  assert.equal(s.trend.rr, 3); assert.equal(normSpec({ trend: { on: true } }).trend.on, false); assert.equal(trendSpec(s).hours, 'any'); assert.equal(TREND.coins.length, 10); assert.ok(!TREND.coins.some(k => ['BTC', 'ETH', 'SOL', 'XRP'].includes(k))); assert.equal(presetOf(normSpec({ ...applyPreset({}, 'ny'), trend: { on: true } })), 'ny');
  const allowed = require('../lib/config').config({}).symbols; assert.ok(TREND.coins.every(k => allowed.includes(k + 'USDT')));
});
