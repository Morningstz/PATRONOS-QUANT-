'use strict';
const test = require('node:test');
const assert = require('node:assert');
const load = () => Promise.all([import('../bot/trial.mjs'), import('../bot/spec.mjs')]);
/* A seeded random walk with trends, so gaps, breaks and stops all happen. */
function walk(n, seed = 7) {
  let x = seed; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, g = () => rnd() + rnd() + rnd() - 1.5, cs = []; let p = 100, drift = 0;
  for (let i = 0; i < n; i++) { if (i % 700 === 0) drift = g() * 0.0001; const o = p, big = rnd() < 0.04 ? 4 : 1; p = o * (1 + drift + g() * 0.0009 * big); const w = 0.0003 * o; cs.push({ t: i * 6e4, o, h: Math.max(o, p) + rnd() * w, l: Math.min(o, p) - rnd() * w, c: p, v: 1 }); }
  return cs;
}
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; } } return out; };
const M1 = walk(60 * 24 * 50), F = { m15: agg(M1, 9e5), h1: agg(M1, 36e5), h4: agg(M1, 144e5), d1: agg(M1, 864e5) };
const from = i => ({ engine: 'trial', tf: '1m', lastT: M1[i].t, order: null, pos: null, used: [] });

test('trial: trades on a long walk are consistent: stop on the right side, two targets, results that add up', async () => {
  const [{ stepTrial }, { TRIAL }] = await load(), G = { ...TRIAL, minStop: 0.0025, exit: 'levels', be: true }, r = stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC' }, G);
  assert.ok(r.closed.length > 5, 'some trades: ' + r.closed.length);
  for (const e of r.events.filter(e => e.k === 'fill')) { assert.ok((e.px - e.sl) * e.dir > 0); assert.ok((e.tp - e.px) * e.dir > 0); assert.ok((e.tp2 - e.tp) * e.dir > 0); assert.equal(e.riskUsd, 25); assert.equal(e.tpPart, 50); }
  for (const t of r.closed) { assert.ok(Math.abs(t.pnl - t.R * 25) < 0.02); assert.ok(t.R > -2.2); assert.ok(t.t >= t.opened); if (/^Break-even$/.test(t.why)) assert.ok(t.R > -1); }
  assert.equal(r.events.filter(e => e.k === 'partial').every(e => e.run === true), true);
});
test('trial: minute by minute with saved state gives the same trades as one long run', async () => {
  const [{ stepTrial }, { TRIAL }] = await load(), G = { ...TRIAL, minStop: 0.0025, exit: 'levels', be: true }, a = 68400, all = stepTrial(M1.slice(0, a + 3000), F, from(a), { riskUsd: 25 }, G);
  let st = from(a), closed = [];
  for (let i = a + 1; i < a + 3000; i++) { const now = M1[i].t + 6e4, cut = (h, len, n) => h.filter(c => c.t + len <= now).slice(-n);
    const r = stepTrial(M1.slice(i - 999, i + 1), { m15: cut(F.m15, 9e5, 1000), h1: cut(F.h1, 36e5, 1000), h4: cut(F.h4, 144e5, 500), d1: cut(F.d1, 864e5, 400) }, JSON.parse(JSON.stringify(st)), { riskUsd: 25, now: now + 2000, tradesToday: closed.map(t => ({ t: t.t, R: t.R })) }, G); st = r.st; closed.push(...r.closed); }
  assert.ok(closed.length > 0); assert.deepEqual(closed, all.closed);
});
test('trial: takes longs and shorts; the 1 day and 4 hour rule still works when asked; paused or full means no new position', async () => {
  const [{ stepTrial, trialBias }, { TRIAL }] = await load(), r = stepTrial(M1, F, from(60000), { riskUsd: 25 }, { ...TRIAL, dir: 'day' }), live = stepTrial(M1, F, from(60000), { riskUsd: 25 });
  assert.equal(TRIAL.dir, 'none'); assert.deepEqual([...new Set(live.events.filter(e => e.k === 'order').map(e => e.dir))].sort(), [-1, 1]); assert.ok(!live.events.some(e => /direction of the day/.test(e.why || '')));
  for (const e of r.events.filter(e => e.k === 'order')) assert.equal(trialBias(F, e.t + 6e4).day, e.dir);
  const G = { ...TRIAL, dir: 'none' }; for (const c of [{ canOpen: false }, { slotFree: false }]) assert.equal(stepTrial(M1, F, from(60000), { riskUsd: 25, ...c }, G).closed.length, 0);
});
test('trial: settings, one position per coin, and its own limit of positions', async () => {
  const [, { normSpec, slotFree, applyPreset, TRIAL }] = await load(), s = normSpec({ ...applyPreset({}, 'any'), trial: { on: true, usd: 9999, rr: 3 } }), c = ['BTC', 'ETH', 'SOL', 'XRP'], p = { pos: {} };
  assert.deepEqual(s.trial, { on: true, usd: 500, margin: 200, lev: 100, rr: 3, losses: 3, maxOpen: 2, beside: false, since: 0, trail: true, often: 0, altLev: 0, month: false, chase: 0, one: false, gap: 1, box: false }); assert.deepEqual(normSpec({ ...s, trial: { on: true } }).trial, { on: true, usd: 100, margin: 200, lev: 100, rr: 4, losses: 3, maxOpen: 2, beside: false, since: 0, trail: true, often: 0, altLev: 0, month: false, chase: 0, one: false, gap: 1, box: false }); assert.equal(normSpec({ trial: { on: true } }).trial.on, false); assert.equal(normSpec({}).trial.on, false);
  const k = x => x + TRIAL.suffix;
  assert.equal(slotFree(s, c, { BTC: p }, k('BTC'), true), false); assert.equal(slotFree(s, c, { [k('BTC')]: p }, 'BTC', true), false); assert.equal(slotFree(s, c, { [k('BTC')]: p }, 'BTC:DT', true), false);
  assert.equal(slotFree(s, c, { [k('BTC')]: p }, 'ETH', true), true); assert.equal(slotFree(s, c, { [k('BTC')]: p }, k('ETH'), true), true); assert.equal(slotFree(s, c, { [k('BTC')]: p, [k('ETH')]: p }, k('SOL'), true), false);
  assert.equal(slotFree(s, c, { [k('BTC')]: { pos: { noEx: true } } }, 'BTC', true), true); assert.equal(slotFree(s, c, { [k('BTC')]: p }, k('BTC'), true), true);
});
test('trial: strategy.trial.one opens nothing against the side another coin holds or waits for', async () => {
  const [{ stepTrial }, { normSpec, trialSides, TRIAL }] = await load(), z = one => normSpec({ entry: { type: 'breakout30' }, trial: { on: true, one } }), k = c => c + TRIAL.suffix, on = z(true);
  assert.equal(z(undefined).trial.one, false); assert.equal(trialSides(z(false), { [k('ETH')]: { pos: { dir: 1 } } }, k('BTC'), true), null);
  const all = { [k('BTC')]: { pos: { dir: -1 } }, [k('ETH')]: { pos: { dir: 1 } }, [k('SOL')]: { pos: { dir: -1, noEx: true } }, [k('XRP')]: { lim: { order: { dir: -1 } }, order: { dir: -1 } }, ETH: { pos: { dir: -1 } } };
  assert.deepEqual(trialSides(on, all, k('BTC'), true), { open: [1], wait: [-1] }); assert.deepEqual(trialSides(on, all, k('BTC'), false), { open: [1, -1], wait: [-1] }); assert.deepEqual(trialSides(on, { [k('BTC')]: null }, k('ETH'), true), { open: [], wait: [] });
  const run = sides => stepTrial(M1, F, from(60000), { riskUsd: 25, sides }, { ...TRIAL, losses: 1e9, trades: 1e9 }).events, dirs = ev => [...new Set(ev.filter(e => e.k === 'order').map(e => e.dir))].sort();
  assert.deepEqual(dirs(run({ open: [], wait: [] })), [-1, 1]); assert.deepEqual(run({ open: [], wait: [] }), run(null));
  for (const x of [{ open: [1], wait: [] }, { open: [], wait: [1] }]) { const e = run(x); assert.deepEqual(dirs(e), [1]); assert.ok(e.filter(q => q.k === 'skip' && q.why === 'other direction open').every(q => q.dir === -1)); }
  assert.deepEqual(dirs(run({ open: [1, -1], wait: [] })), []); // both sides are open already: nothing new until one side is closed
  const last = M1[M1.length - 1], st = lim => ({ ...from(60000), lastT: M1[M1.length - 2].t, order: { dir: -1, entry: last.c * (lim ? 1.05 : 0.999), sl: last.c * 1.1, leg: last.c * 0.5, t0: last.t, at: [4], ...(lim ? { lim: true } : {}) } }), go = (lim, sides) => stepTrial(M1, F, st(lim), { riskUsd: 25, sides });
  for (const lim of [true, false]) { const r = go(lim, { open: [1], wait: [] }); assert.equal(r.st.order, null); assert.equal(r.st.pos, null); assert.equal(r.events[0].why, 'other direction open'); }
  assert.ok(go(true, { open: [-1], wait: [1] }).st.order); // the same side, or the other one still waiting: it stays
});
test('trial: strategy.trial.gap 15 waits up to 5 hours at the middle of a new 15 minute gap', async () => {
  const [{ stepTrial, trialGaps15 }, { trialRule, normSpec }] = await load(), z = gap => normSpec({ entry: { type: 'breakout30' }, trial: { on: true, often: 2, gap } }).trial, G = { ...trialRule(z(15)), losses: 1e9, trades: 1e9 }, ctx = { riskUsd: 25, sym: 'BTC', best: () => ['BTC', 'BTC'] };
  assert.equal(z(undefined).gap, 1); assert.equal(z(7).gap, 1); assert.equal(G.wait, 300); assert.equal(trialRule(z(1)).wait, 20); assert.equal(trialRule(z(1)).gap, undefined);
  const all = stepTrial(M1, F, from(60000), ctx, G).events.filter(e => e.k === 'order'); assert.ok(all.length > 20); assert.deepEqual([...new Set(all.map(e => e.dir))].sort(), [-1, 1]);
  for (const o of all) { const t = o.t + 6e4, k = Math.floor(t / 9e5) * 9e5, i = F.m15.findIndex(c => c.t + 9e5 === k), a = F.m15[i], b = F.m15[i - 2]; assert.ok(t - k <= 12e4); assert.equal(o.px, o.dir > 0 ? (a.l + b.h) / 2 : (b.l + a.h) / 2); assert.ok((o.dir > 0 ? a.l > b.h : a.h < b.l) && (o.px - o.sl) * o.dir >= G.minStop * o.px * 0.999);
    const g = trialGaps15(F.m15.slice(0, i + 1), o.dir, t); assert.equal(g.length, 1); assert.equal(g[0].mid, o.px); assert.ok(g[0].bot1); }
  assert.equal(new Set(all.map(o => Math.floor((o.t + 6e4) / 9e5))).size, all.length); // one order a gap
  const e = M1.length - 1, go = (mins, ord, H = G) => stepTrial(M1, F, { ...from(60000), lastT: M1[e - 1].t, order: { dir: 1, entry: M1[e].l * 0.9, sl: M1[e].l * 0.8, leg: M1[e].h * 2, at: [4, 5], t0: M1[e].t + 6e4 - mins * 6e4, lim: true, ...ord } }, ctx, H).st;
  const o15 = { gap: 15, wait: 300 }, one = trialRule(z(1)); assert.ok(go(300, o15).order); assert.equal(go(301, o15).gone.wait, 300); assert.ok(go(300, o15, one).order); // it keeps the wait it was made with
  assert.ok(go(20, {}).order); assert.equal(go(21, {}).gone.why, 'time'); // an order from the 1 minute gap still ends after 20 minutes
  const waits = stepTrial(M1, F, from(60000), { ...ctx, sides: { open: [], wait: [1, -1] } }, G).events, held = stepTrial(M1, F, from(60000), { ...ctx, sides: { open: [1], wait: [] } }, G).events; assert.ok(waits.some(x => x.k === 'order' && x.dir > 0) && waits.some(x => x.k === 'order' && x.dir < 0)); assert.ok(held.filter(x => x.k === 'order').every(x => x.dir > 0));
  for (const x of trialGaps15(F.m15, 1)) assert.ok(x.top > x.bot && !x.bot1); assert.deepEqual(trialGaps15(F.m15.slice(0, 20), 1), []);
});
test('trial: margin x leverage, at most the set loss with fees, and one target at 3 or 4 times the stop', async () => {
  const [{ stepTrial }, { trialRisk, trialRule, TRIAL }] = await load(), Z = m => ({ usd: 100, ...m });
  assert.deepEqual(TRIAL.sizes.map(z => trialRule(Z(z)).minStop), [0.004, 0.007, 0.003, 0.005]); assert.equal(trialRule({ usd: 20, margin: 200, lev: 100 }).minStop, 0.0025); assert.equal(trialRisk(Z(TRIAL.sizes[0]), 100, 100), 0);
  for (const m of TRIAL.sizes) for (const rr of [3, 4]) {
    const z = Z(m), G = { ...trialRule(z), full: false, exit: 'fixed', be: false }, pos = z.margin * z.lev, size = d => trialRisk(z, 100, 100 - 100 * d) / d; assert.ok(Math.abs(size(G.minStop) - pos) < 0.05); assert.ok(Math.abs(size(0.02) * 0.021 - z.usd) < 0.01);
    const r = stepTrial(M1, F, from(60000), { riskOf: (e, sl) => trialRisk(z, e, sl), rr }, G), f = r.events.filter(e => e.k === 'fill'); assert.ok(f.length > 0 && r.closed.length > 0);
    for (const e of f) { const d = Math.abs(e.px - e.sl) / e.px; assert.ok(d >= G.minStop * 0.6); assert.ok(e.riskUsd / d <= pos + 0.1); assert.ok(e.riskUsd + e.riskUsd / d * G.fee <= z.usd + 0.1); assert.ok(Math.abs((e.tp - e.px) * e.dir / Math.abs(e.px - e.sl) - rr) < 1e-6); assert.equal(e.tpPart, undefined); }
    assert.ok(!r.events.some(e => e.k === 'stop' || e.k === 'partial')); for (const t of r.closed) assert.match(t.why, /^(Stop loss|Take profit [34]R)$/);
  }
});

test('trial: the fuller rule trades only the strongest coin long and the weakest short, with the 15 minute trend, half at the target and the rest further on', async () => {
  const [{ stepTrial }, { trialRule }] = await load(), { htfContext } = await import('../bot/engine.mjs'), G = trialRule({ usd: 100, margin: 200, lev: 100 }), go = best => stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC', rr: 4, best }, G);
  assert.equal(G.full, true); const r = go(() => ['BTC', 'BTC']), fills = r.events.filter(e => e.k === 'fill'), orders = r.events.filter(e => e.k === 'order'); assert.ok(fills.length > 0, 'some trades');
  for (const e of fills) { const R = Math.abs(e.px - e.sl); assert.ok(Math.abs((e.tp - e.px) * e.dir / R - 4) < 1e-6); assert.ok((e.tp2 - e.tp) * e.dir > 0); assert.equal(e.tpPart, 50); }
  for (const e of orders) assert.equal(htfContext(F.m15, F.m15.findIndex(c => c.t + 9e5 > e.t + 6e4) - 1).trend, e.dir);
  assert.ok(go(() => ['BTC', 'ETH']).events.filter(e => e.k === 'order').every(e => e.dir === 1)); assert.ok(go(() => ['ETH', 'BTC']).events.filter(e => e.k === 'order').every(e => e.dir === -1));
  for (const b of [() => ['ETH', 'SOL'], () => null, undefined]) assert.equal(go(b).closed.length, 0);
});
test('trial: strongest and weakest coin come from the last 3 days, and nothing is compared while a coin is missing', async () => {
  const [{ trialBest }] = await load(), T = 400 * 9e5, h = last => Array.from({ length: 400 }, (_, i) => ({ t: i * 9e5, o: 100, h: 110, l: 90, c: i === 399 ? last : 100, v: 1 }));
  assert.deepEqual(trialBest({ BTC: h(100), ETH: h(108), SOL: h(92) }, T), ['ETH', 'SOL']); assert.equal(trialBest({ BTC: h(100), ETH: h(108).slice(0, 200) }, T), null); assert.equal(trialBest({ BTC: h(100), ETH: h(108).slice(0, 390) }, T), null);
});
test('trial: next to the main strategy neither stands down, but one coin still has one position', async () => {
  const [, { normSpec, slotFree, trialSolo }] = await load(), s = b => normSpec({ entry: { type: 'breakout30' }, trial: { on: true, beside: b } }), c = ['BTC', 'ETH', 'SOL', 'XRP'], p = { pos: {} };
  assert.equal(trialSolo(s(false)), true); assert.equal(trialSolo(s(true)), false); assert.equal(trialSolo(normSpec({ entry: { type: 'breakout30' } })), false);
  assert.equal(slotFree(s(true), c, { 'BTC:PT': p }, 'BTC', true), false); assert.equal(slotFree(s(true), c, { BTC: p }, 'BTC:PT', true), false); assert.equal(slotFree(s(true), c, { BTC: p }, 'ETH:PT', true), true); assert.equal(slotFree(s(true), c, { 'BTC:PT': p }, 'ETH', true), true);
});

test('trial: the stop goes to the entry only while the trade is in profit on Binance, and Binance closes it there', async () => {
  const [{ stepTrial }, { trialRule }] = await load(), { beResult } = await import('../bot/sync.mjs'), G = trialRule({ usd: 100, margin: 200, lev: 100 }), n = M1.length;
  // the real trade of Dec 27 2026: bought at 49,247.33 on the candles, at 49,288.7 on Binance Demo
  const pos = { dir: 1, entry: 49247.33, sl: 49053.2, sl0: 49053.2, R: 194.13, tp: 50023.7, tp2: 50400, leg: 49300, openT: 1, riskUsd: 80 }, bar = (k, o, h, l, c) => ({ t: M1[n - 1].t + k * 6e4, o, h, l, c, v: 1 });
  const up = bar(1, 49266, 49306.46, 49266, 49306.45), down = bar(2, 49306, 49306, 49240, 49277), st = (p = pos) => ({ engine: 'trial', tf: '1m', lastT: M1[n - 1].t, order: null, pos: { ...p }, used: [] });
  const step = (cs, s, live) => stepTrial([...M1.slice(-400), ...cs], F, s, { riskUsd: 80, sym: 'BTC', ...(live === undefined ? {} : { live }) }, G);
  for (const live of [{ entry: 49288.7, px: 49249.11 }, { entry: 49288.7, px: 49320 }, null, { flat: true }]) { const r = step([up], st(), live); assert.ok(!r.events.some(e => e.k === 'stop')); assert.equal(r.st.pos.sl, 49053.2); }
  const won = step([up], st(), { entry: 49288.7, px: 49350 }), ev = won.events.find(e => e.k === 'stop'); assert.ok(Math.abs(ev.sl - 49288.7 * 1.001) < 1e-6); assert.ok(ev.sl < 49350);
  // refused: the old stop counts again, and the next candle does not close the trade
  const undone = beResult(won.st, won.events, false); assert.equal(undone.pos.be, false); assert.equal(undone.pos.sl, 49053.2); assert.equal(step([up, down], undone, { entry: 49288.7, px: 49260 }).closed.length, 0);
  // accepted: an open position is left to the stop on Binance; once it is flat the trade is booked
  const set = beResult(won.st, won.events, true); assert.equal(set.pos.exBe, true);
  for (const live of [{ entry: 49288.7, px: 49345 }, null]) assert.equal(step([up, down], set, live).closed.length, 0);
  assert.equal(step([up, down], set, { flat: true }).closed[0].why, 'Break-even');
  // several candles at once: only the newest one may move the stop, and the first stop still works
  assert.ok(!step([up, down], st(), { entry: 49288.7, px: 49350 }).events.some(e => e.k === 'stop'));
  assert.equal(step([bar(1, 49200, 49200, 49000, 49010)], st(), { entry: 49288.7, px: 49050 }).closed[0].why, 'Stop loss');
  assert.ok(step([up], st()).events.some(e => e.k === 'stop')); // paper only: as before
});

test('trial: a stop to +0.2% at 0.75% in profit, then the trailing stop, keeps 40% of the best profit, never moves back, and follows the position on Binance', async () => {
  const [{ stepTrial }, { trialRule, normSpec, TRIAL_TRAIL }] = await load(), { beResult } = await import('../bot/sync.mjs'), G = trialRule(normSpec({ entry: { type: 'breakout30' }, trial: { on: true } }).trial), n = M1.length, T0 = M1[n - 1].t;
  assert.deepEqual(TRIAL_TRAIL, { from: 0.04, keep: 0.3, days: 30, lock: [0.01, 0.002] }); assert.equal(G.trail, TRIAL_TRAIL); assert.equal(G.exit, 'trail'); assert.equal(trialRule({ usd: 100, margin: 200, lev: 100 }).exit, 'levels');
  for (const d of [1, -1]) {
    const y = v => 100 + d * v, bar = (k, o, best, worst, c) => ({ t: T0 + k * 6e4, o: y(o), h: Math.max(y(best), y(worst)), l: Math.min(y(best), y(worst)), c: y(c), v: 1 });
    const pos = { dir: d, entry: 100, sl: y(-0.5), sl0: y(-0.5), R: 0.5, tp: null, tp2: null, leg: y(0.3), openT: T0, riskUsd: 80, trail: { from: 0.02, keep: 0.4, days: 30, lock: [0.0075, 0.002] } }, st = (p = {}) => ({ engine: 'trial', tf: '1m', lastT: T0, order: null, pos: { ...pos, ...p }, used: [] });
    const go = (cs, s, live) => stepTrial([...M1.slice(-400), ...cs], F, s, { riskUsd: 80, ...(live === undefined ? {} : { live }) }, G), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
    assert.equal(go([bar(1, 0, 0.7, 0, 0.6)], st()).events.length, 0); // nothing moves before 0.75%
    const k = go([bar(1, 0, 0.98, 0, 0.9)], st()); near(k.st.pos.sl, y(0.2)); assert.equal(k.events.filter(e => e.k === 'stop').length, 1);
    const kept = go([bar(2, 0.9, 1.9, 0.8, 1.8)], k.st); near(kept.st.pos.sl, y(0.2)); assert.equal(kept.events.length, 0); // stays there until 2%
    const small = go([bar(2, 0.9, 0.9, -1, -0.9)], k.st).closed[0]; near(small.exit, y(0.2)); assert.ok(small.pnl > 0); near(go([bar(2, 0.9, 3, 0.8, 2.9)], k.st).st.pos.sl, y(1.2));
    assert.ok(!go([bar(1, 0, 0.98, 0, 0.9)], st(), { entry: y(0.1), px: y(-0.1) }).events.length); // on Binance it is losing: the stop stays
    near(go([bar(1, 0, 0.98, 0, 0.9)], st(), { entry: y(0.1), px: y(0.9) }).events.find(e => e.k === 'stop').sl, y(0.1) * y(0.2) / 100);
    near(go([bar(1, 3, 3.9, 3, 3.8)], st({ trail: TRIAL_TRAIL })).st.pos.sl, y(0.2)); near(go([bar(1, 4, 6.5, 4, 6.4)], st({ trail: TRIAL_TRAIL })).st.pos.sl, y(1.95)); // the live numbers: 30% from 4%
    near(go([bar(1, 0, 0.98, 0, 0.9)], st({ trail: { from: 0.02, keep: 0.4, days: 30 } })).st.pos.sl, y(-0.5)); // opened under the older plan
    const a = go([bar(1, 1, 3, 0.9, 2.9)], st()); near(a.st.pos.sl, y(1.2)); assert.equal(a.closed.length, 0);
    near(go([bar(2, 2.9, 2.9, 1.5, 2)], a.st).st.pos.sl, y(1.2)); // it only moves forward
    const out = go([bar(2, 2.9, 2.9, 1, 1.1)], a.st).closed[0]; assert.equal(out.why, 'Trailing stop'); near(out.exit, y(1.2)); assert.ok(out.pnl > 0);
    assert.equal(go([bar(1, 0, 0, -1, -0.8)], st()).closed[0].why, 'Stop loss');
    // on Binance: counted from its own entry, only when the price there is past it; a refused move keeps the stop before it
    const live = go([bar(1, 1, 3, 0.9, 2.9)], st(), { entry: y(0.1), px: y(2.9) }), ev = live.events.find(e => e.k === 'stop'); near(ev.sl, y(0.1) * y(1.2) / 100);
    assert.ok(!go([bar(1, 1, 3, 0.9, 2.9)], st(), { entry: y(0.1), px: y(1) }).events.length); assert.ok(!go([bar(1, 1, 3, 0.9, 2.9)], st(), null).events.length);
    near(beResult(live.st, live.events, false).pos.sl, y(-0.5)); assert.equal(beResult(live.st, live.events, false).pos.be, false);
    const held = beResult(live.st, live.events, true), next = go([bar(2, 2.9, 4, 2.8, 3.9)], held, { entry: y(0.1), px: y(3.9) }), back = beResult(next.st, next.events, false); near(back.pos.sl, y(1.2)); assert.equal(back.pos.exBe && back.pos.be, true);
    assert.equal(go([bar(2, 2.9, 2.9, 1, 1.1)], held, { entry: y(0.1), px: y(1.3) }).closed.length, 0); assert.equal(go([bar(2, 2.9, 2.9, 1, 1.1)], held, { flat: true }).closed[0].why, 'Trailing stop');
    assert.equal(go([bar(1, 1, 1.1, 0.9, 1)], st({ openT: T0 - 31 * 864e5 })).closed[0].why, 'Time exit');
    // a position opened with targets keeps them
    const old = st({ tp: y(2), tp2: y(3), trail: undefined }); assert.ok(go([bar(1, 0.1, 2.1, 0.1, 2.05)], old).events.some(e => e.k === 'partial'));
  }
  const r = stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC', rr: 4, best: () => ['BTC', 'BTC'] }, G), f = r.events.filter(e => e.k === 'fill'); assert.ok(f.length > 0); for (const e of f) { assert.equal(e.tp, null); assert.equal(e.tpPart, undefined); }
});
test('trial: strategy.trial.often drops the strong break (1) and also the 15 minute level (2), never the trend or the coin', async () => {
  const [{ stepTrial }, { trialRule, normSpec }] = await load(), { htfContext } = await import('../bot/engine.mjs'), z = often => normSpec({ entry: { type: 'breakout30' }, trial: { on: true, often } }).trial;
  assert.deepEqual([undefined, 0, 1, 2, 7, 'x'].map(o => z(o).often), [0, 0, 1, 2, 2, 0]);
  const orders = (o, best = () => ['BTC', 'BTC']) => stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC', rr: 4, best }, { ...trialRule(z(o)), losses: 1e9, trades: 1e9 }).events.filter(e => e.k === 'order'), n = [0, 1, 2].map(o => orders(o).length);
  assert.ok(n[0] > 0 && n[1] > n[0] && n[2] > n[1], n.join(' '));
  for (const e of orders(2)) assert.equal(htfContext(F.m15, F.m15.findIndex(c => c.t + 9e5 > e.t + 6e4) - 1).trend, e.dir);
  assert.equal(orders(2, () => ['ETH', 'SOL']).length, 0);
});
test('trial: strategy.trial.month only trades the way the coin went in the last 30 days', async () => {
  const [{ trialMonth, stepTrial }, { trialRule, normSpec }] = await load(), H = 36e5, h = f => Array.from({ length: 900 }, (_, i) => ({ t: i * H, o: 1, h: 1, l: 1, c: f(i), v: 1 })), t = 900 * H;
  assert.equal(trialMonth(h(i => 100 + i), t), 1); assert.equal(trialMonth(h(i => 2000 - i), t), -1); assert.equal(trialMonth(h(i => (i < 179 ? 500 : i === 179 ? 100 : 101)), t), 1); // compared with exactly 30 days before
  assert.equal(trialMonth(h(i => i).slice(300), t), 0); assert.equal(trialMonth([], t), 0); assert.equal(trialMonth(h(i => i), t + 5 * H), 0); // too short, empty, stale
  const z = m => normSpec({ entry: { type: 'breakout30' }, trial: { on: true, often: 2, month: m } }).trial; assert.equal(z(true).month, true); assert.equal(z(undefined).month, false);
  const end = M1[M1.length - 1].t, h1 = up => Array.from({ length: 1200 }, (_, i) => ({ t: Math.floor(end / H) * H - (1199 - i) * H, o: 1, h: 1, l: 1, c: up ? 100 + i : 5000 - i, v: 1 }));
  const dirs = (m, up) => stepTrial(M1, { ...F, h1: h1(up) }, from(60000), { riskUsd: 25, sym: 'BTC', rr: 4, best: () => ['BTC', 'BTC'] }, { ...trialRule(z(m)), losses: 1e9, trades: 1e9 }).events.filter(e => e.k === 'order').map(e => e.dir);
  const off = dirs(false, true), up = dirs(true, true), dn = dirs(true, false); assert.ok(off.includes(1) && off.includes(-1)); assert.ok(up.length && up.every(d => d === 1)); assert.ok(dn.length && dn.every(d => d === -1));
});
test('trial: strategy.trial.chase moves the stop in steps of the first risk and never back', async () => {
  const [{ stepTrial }, { trialRule, normSpec, TRIAL_CHASE }] = await load(), z = c => normSpec({ entry: { type: 'breakout30' }, trial: { on: true, chase: c } }).trial, n = M1.length, T0 = M1[n - 1].t;
  assert.deepEqual([undefined, 0, 1, 2, 3, 9].map(c => z(c).chase), [0, 0, 1, 2, 3, 3]); assert.equal(trialRule(z(1)).trail, TRIAL_CHASE[1]); assert.equal(trialRule(z(2)).trail, TRIAL_CHASE[2]); assert.ok(trialRule(z(0)).trail.lock);
  for (const d of [1, -1]) for (const [chase, best, want] of [[1, 2.9, -1], [1, 3.1, 0.4], [1, 5.9, 0.4], [1, 6.1, 3], [1, 8.1, 4], [1, 20, 6], [2, 3.9, -1], [2, 4.1, 3], [2, 9, 3], [2, 20, 6], [3, 1.4, -1], [3, 1.6, 0.4], [3, 5.9, 0.4], [3, 6.1, 3], [3, 8.1, 4], [3, 20, 6]]) {
    const E = 100, R = 0.5, y = v => E + d * v * R, c = { t: T0 + 6e4, o: y(best - 0.3), h: Math.max(y(best), y(best - 0.4)), l: Math.min(y(best), y(best - 0.4)), c: y(best - 0.1), v: 1 };
    const pos = { dir: d, entry: E, sl: y(-1), sl0: y(-1), R, tp: null, tp2: null, leg: E, openT: T0, riskUsd: 100, trail: TRIAL_CHASE[chase] }, go = (bars, p) => stepTrial([...M1.slice(1), ...bars], F, { engine: 'trial', lastT: T0, order: null, pos: p, used: [] }, { riskUsd: 100, sym: 'BTC' }, trialRule(z(chase)));
    const r = go([c], pos); assert.ok(Math.abs((r.st.pos.sl - E) * d / R - want) < 1e-6, `${d} ${chase} ${best}: ${(r.st.pos.sl - E) * d / R}`);
    if (want > 0) { const b = { t: T0 + 12e4, o: y(want + 0.1), h: Math.max(y(want + 0.2), y(want - 0.2)), l: Math.min(y(want + 0.2), y(want - 0.2)), c: y(want), v: 1 }, q = go([c, b], pos); assert.equal(q.closed.length, 1); assert.equal(q.closed[0].why, 'Trailing stop'); assert.ok(Math.abs(q.closed[0].R - (want - 0.2)) < 1e-3, 'after 0.1% fees = 0.2R'); }
  }
});
test('trial: SOL and XRP can have their own leverage, with their own stop and size', async () => {
  const [, { trialOf, trialRule, trialRisk, normSpec }] = await load(), z = normSpec({ entry: { type: 'breakout30' }, trial: { on: true, usd: 150, margin: 200, lev: 125, altLev: 50 } }).trial, pos = (c, d) => trialRisk(trialOf(z, c), 100, 100 * (1 - d)) / d;
  for (const [c, lev, stop, size] of [['BTC', 125, 0.005, 25000], ['ETH', 125, 0.005, 25000], ['SOL', 50, 0.007, 10000], ['XRP', 50, 0.007, 10000]]) { assert.equal(trialOf(z, c).lev, lev); assert.equal(trialRule(trialOf(z, c)).minStop, stop); assert.ok(Math.abs(pos(c, stop) - size) < 0.5, c + pos(c, stop)); }
  assert.ok(Math.abs(pos('BTC', 0.009) * 0.01 - 150) < 0.1); assert.equal(trialOf({ ...z, altLev: 0, month: false, chase: 0 }, 'SOL').lev, 125);
});

test('trial: every prepared entry comes after the level the chart shows has broken', async () => {
  const [{ stepTrial, trialNext }, { TRIAL, TRIAL_FULL }] = await load(), G = { ...TRIAL, ...TRIAL_FULL, minStop: 0.0025, often: 2 }, all = [1, -1].flatMap(up => stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC', best: () => (up > 0 ? ['BTC', 'X'] : ['X', 'BTC']) }, G).events.filter(e => e.k === 'order'));
  assert.ok(all.length > 20); let shown = 0;
  for (const o of all) { const e = o.t / 6e4, at = k => trialNext(M1.slice(k - 139, k + 1), o.dir), n = at(e); assert.ok(n && n.broken && n.dir === o.dir); let k = e; while (k > e - 5 && at(k)?.broken) k--; const b = at(k); if (b && !b.broken) { shown++; assert.ok((M1[k].c - b.px) * o.dir <= 0); } }
  assert.ok(shown > all.length / 2, `${shown} of ${all.length}`); assert.equal(trialNext(M1.slice(0, 100), 1), null); assert.equal(trialNext(M1, 0), null);
});

test('trial: the marked gap is the one the prepared entry lies in', async () => {
  const [{ stepTrial, trialGaps }, { TRIAL, TRIAL_FULL }] = await load(), G = { ...TRIAL, ...TRIAL_FULL, minStop: 0.0025, often: 2 }, all = stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC', best: () => ['BTC', 'X'] }, G).events.filter(e => e.k === 'order');
  assert.ok(all.length > 10);
  for (const o of all) { const e = o.t / 6e4, g = trialGaps(M1.slice(e - 180, e + 10), o.dir, o.t + 6e4); assert.equal(g.length, 1); assert.ok(g[0].bot1 && o.px > g[0].bot && o.px < g[0].top); }
  for (let e = 60000; e < 60400; e++) for (const g of trialGaps(M1.slice(e - 180, e + 1), 1)) { assert.ok(g.top > g.bot); if (!g.bot1) assert.ok(!M1.slice(g.t / 6e4 + 2, e + 1).some(c => c.c < g.bot)); }
  assert.deepEqual(trialGaps(M1.slice(0, 50), 1), []);
});

test('trial: the marked gap carries its exact middle, a tick only for a complete setup, and a missed break has a reason', async () => {
  const [{ stepTrial, trialGaps, trialMiss }, { TRIAL, TRIAL_FULL }] = await load(), G = { ...TRIAL, ...TRIAL_FULL, often: 2 }, all = stepTrial(M1, F, from(60000), { riskUsd: 25, sym: 'BTC', best: () => ['BTC', 'X'] }, G).events.filter(e => e.k === 'order');
  assert.ok(all.length > 3);
  for (const o of all) { const e = o.t / 6e4, w = M1.slice(e - 180, e + 1); assert.equal(trialGaps(w, o.dir, o.t + 6e4)[0].mid, o.px); const g = trialGaps(w, o.dir)[0]; assert.ok(g.bot1); assert.equal(g.mid, o.px); assert.ok(g.open); assert.equal(trialMiss(w, o.dir).why, null); }
  const seen = new Set(); let ticks = 0;
  for (let e = 60000; e < 61500; e++) { const w = M1.slice(e - 180, e + 1), m = trialMiss(w, 1, 30); if (m) { assert.ok(m.t <= M1[e].t && m.t > M1[e].t - 33 * 6e4); seen.add(m.why); if (m.why === 'pull') assert.ok(m.pull > 0); } for (const g of trialGaps(w, 1)) if (g.bot1) { ticks++; assert.equal(trialMiss(w, 1).why, null); } }
  assert.ok(seen.has('weak')); assert.ok(ticks < 200); assert.equal(trialMiss(M1.slice(0, 50), 1), null);
});

test('an order that was taken away is remembered with its reason; hold keeps it for the full wait', async () => {
  const [{ stepTrial }, { trialRule, normSpec, TRIAL }] = await load(), G = trialRule(normSpec({ entry: { type: 'breakout30' }, trial: { on: true } }).trial), early = { ...G, hold: false }, T0 = M1[M1.length - 1].t;
  const go = (n, g, bar) => stepTrial([...M1.slice(1), ...Array.from({ length: n }, (_, k) => ({ t: T0 + (k + 1) * 6e4, v: 1, ...bar }))], F, { engine: 'trial', lastT: T0, order: { dir: -1, entry: 100, sl: 101, leg: 99, t0: T0 + 6e4, at: [4], lim: true }, pos: null, used: [], lim: { id: 'x' } }, { riskUsd: 80, sym: 'BTC' }, g).st;
  const past = { o: 98, h: 98, l: 98, c: 98 }, near = { o: 99.5, h: 99.5, l: 99.5, c: 99.5 };
  assert.equal(G.hold, true); assert.ok(go(5, early, past).order); const ran = go(6, early, past); assert.equal(ran.order, null); assert.deepEqual(ran.gone, { dir: -1, entry: 100, t0: T0 + 6e4, t: T0 + 7 * 6e4, why: 'ran' }); assert.equal(ran.lim.id, 'x');
  assert.ok(go(TRIAL.wait, G, near).order); assert.equal(go(TRIAL.wait + 1, G, near).gone.why, 'time');
  assert.ok(go(TRIAL.wait, G, past).order); assert.equal(go(TRIAL.wait + 1, G, past).gone.why, 'time');
});

test('the charts show the nearest levels of a time frame on their own side of the price, and the break the bot reads its side from', async () => {
  const [{ trialLevels }] = await load(), { htfContext, ATR } = await import('../bot/engine.mjs'), M15 = F.m15; let n = 0;
  for (let e = 400; e < M15.length; e += 37) { const h = M15.slice(e - 399, e + 1), v = trialLevels(h), px = h[399].c, cx = htfContext(h, 399);
    if (v.sup) { n++; assert.ok(v.sup.p < px && v.sup.n >= 2); assert.ok(h.slice(236).some(c => Math.abs(c.l - v.sup.p) <= 0.31 * ATR(h, 399) || Math.abs(c.h - v.sup.p) <= 0.31 * ATR(h, 399))); } if (v.res) { n++; assert.ok(v.res.p >= px && v.res.n >= 2); }
    if (cx.lastBreak) { assert.equal(v.bos.dir, cx.trend); assert.equal(v.bos.level, cx.lastBreak.level); const c = h.find(x => x.t === v.bos.t).c; assert.ok((c - v.bos.level) * v.bos.dir > 0); } }
  assert.ok(n > 20); assert.equal(trialLevels(M15.slice(0, 20)), null); assert.equal(trialLevels([]), null);
  /* any time frame, and against the price now instead of the last close; every touch lies on the level */
  for (const h of [M1.slice(-400), F.h1.slice(-400)]) { const top = Math.max(...h.map(c => c.h)) * 1.01, v = trialLevels(h, top); assert.equal(v.res, null); assert.ok(v.sup.p < top); assert.equal(v.sup.at.length, v.sup.n); for (const q of v.sup.at) { const c = h.find(x => x.t === q.t); assert.ok(c.h === q.p || c.l === q.p); } }
});
