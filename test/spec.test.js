'use strict';
const test = require('node:test'), assert = require('node:assert');
// Strategy builder engine (bot/spec.mjs): the same file runs in the desk, the 24/7 bot and the walk-forward test.
function series(n, drift = 0, seed = 7) {
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const t0 = Date.UTC(2026, 5, 1), cs = []; let p = 100;
  for (let i = 0; i < n; i++) { const o = p; p = p * (1 + r() * 0.006 + drift); cs.push({ t: t0 + i * 3e5, o, h: Math.max(o, p) * (1 + Math.abs(r()) * 0.002), l: Math.min(o, p) * (1 - Math.abs(r()) * 0.002), c: p, v: 1 + Math.abs(r()), tb: 0.5 }); }
  return cs;
}

test('normSpec clamps bad input and keeps risk caps', async () => {
  const S = await import('../bot/spec.mjs');
  const s = S.normSpec({ entry: { type: 'hack' }, size: { conf: { on: true, min: 0, max: 99 } }, exit: { rr: -5, partial: { pct: 500 } }, coins: ['DOGE', 'BTC'], tf: '3m' });
  assert.equal(s.entry.type, 'daytrade'); assert.equal(s.size.conf.min, 0.25); assert.equal(s.size.conf.max, 2);
  assert.equal(s.exit.rr, 0); assert.equal(s.exit.partial.pct, 90); assert.deepEqual(s.coins, ['BTC']); assert.equal(s.tf, '5m');
  assert.deepEqual(S.normSpec(null), S.normSpec(S.DEFAULT_SPEC));
});

test('ADX and EMA behave: strong trend gives high ADX, flat market low', async () => {
  const S = await import('../bot/spec.mjs');
  const up = Array.from({ length: 200 }, (_, i) => ({ t: i, o: 100 + i, h: 101 + i, l: 99.5 + i, c: 100.8 + i, v: 1 }));
  const flat = Array.from({ length: 200 }, (_, i) => ({ t: i, o: 100, h: 101, l: 99, c: 100 + (i % 2 ? 0.5 : -0.5), v: 1 }));
  assert.ok(S.adxSeries(up)[199].adx > 40); assert.ok(S.adxSeries(flat)[199].adx < 20);
  const e = S.emaSeries(up, 20); assert.equal(e[18], null); assert.ok(e[199] < up[199].c && e[199] > up[150].c);
  const h4 = S.aggregateTf(Array.from({ length: 10 }, (_, i) => ({ t: i * 36e5, o: i, h: i + 1, l: i - 1, c: i + 0.5, v: 1 })), 36e5, 144e5);
  assert.equal(h4.length, 2); assert.deepEqual([h4[0].o, h4[0].h, h4[0].l, h4[0].c], [0, 4, -1, 3.5]);
});

test('every entry type backtests, results are finite, no edge on a random walk', async () => {
  const S = await import('../bot/spec.mjs');
  const cs = series(8000), h = S.aggregateTf(cs, 3e5, 36e5);
  for (const type of Object.keys(S.ENTRY_TYPES)) {
    const tr = S.backtestSpec(cs, h, { entry: { type }, hours: 'any', regime: { on: false }, mtf: { on: false } });
    tr.forEach(t => { assert.ok(Number.isFinite(t.R)); assert.ok(t.R > -1.6, `loss beyond the stop: ${t.R}`); });
    if (type !== 'daytrade') assert.ok(tr.length > 10, type + ' should trade');
  }
});

test('stepper: incremental runs give the same trades as one backtest, and never repeat', async () => {
  const S = await import('../bot/spec.mjs');
  const cs = series(5000, 0.0002), h = S.aggregateTf(cs, 3e5, 36e5), spec = { entry: { type: 'breakout' }, hours: 'any', regime: { on: false } };
  const all = S.backtestSpec(cs, h, spec);
  let st = { lastT: cs[S.SPEC_OPT.warm].t, order: null, pos: null, used: [] }; const got = [];
  for (let end = 1000; end <= cs.length; end += 250) { const r = S.stepSpec(cs.slice(0, end), h, st, spec, { riskUsd: 100, tradesToday: got.map(t => ({ t: t.t, R: t.R })) }); st = r.st; got.push(...r.closed); }
  assert.deepEqual(got.map(t => [t.t, t.R]), all.map(t => [t.t, t.R]));
  assert.ok(all.length > 5); assert.equal(S.stepSpec(cs, h, st, spec, { riskUsd: 100 }).closed.length, 0);
});

test('partial take profit then break-even: a trade that hits 1R and comes back keeps half (less fees)', async () => {
  const S = await import('../bot/spec.mjs');
  const cs = series(400), h = S.aggregateTf(cs, 3e5, 36e5), last = cs[cs.length - 1];
  const spec = S.normSpec({ entry: { type: 'breakout' }, hours: 'any', exit: { rr: 4, partial: { on: true, at: 1, pct: 50 }, be: true, trail: { on: false }, legBe: false } });
  const st = { lastT: last.t, order: null, used: [], pos: { dir: 1, entry: 100, sl: 99, sl0: 99, R: 1, tp: 104, openT: last.t, be: false, part: false, size: 1, realR: 0, peak: 100, riskUsd: 100 } };
  const t = last.t + 3e5, bars = [{ t, o: 100, h: 101.2, l: 100.1, c: 101, v: 1 }, { t: t + 3e5, o: 101, h: 101, l: 99.9, c: 100, v: 1 }];
  const r = S.stepSpec(cs.concat(bars), h, st, spec, { riskUsd: 100 });
  assert.ok(r.events.some(e => e.k === 'partial')); assert.equal(r.closed.length, 1);
  assert.equal(r.closed[0].why, 'Break-even (after partial)'); // +0.5R from the half at 1R, + a hair from the break-even buffer, - 0.07% fees on a 1% stop
  assert.ok(Math.abs(r.closed[0].R - 0.45) < 0.01, String(r.closed[0].R));
});

test('confidence sizing stays under the 2% cap; daily kill switch halts new trades', async () => {
  const S = await import('../bot/spec.mjs');
  assert.equal(S.riskDollars({ riskUsd: 100, maxRiskUsd: 120 }, 100, 99, 1.5), 120);
  assert.equal(S.riskDollars({ riskUsd: 100, maxRiskUsd: 200 }, 100, 99, 0.5), 50);
  assert.equal(S.riskDollars({ marginUsd: 100, lev: 5, maxRiskUsd: 200 }, 100, 99, 1), 5);
  const spec = S.normSpec({ size: { conf: { on: true } } }); assert.equal(S.sizeMult(spec, 0), 0.5); assert.equal(S.sizeMult(spec, 1), 1.5);
  assert.equal(S.sizeMult(S.normSpec({}), 1), 1);
  const cs = series(3000, 0.0003), h = S.aggregateTf(cs, 3e5, 36e5), now = cs[cs.length - 1].t;
  const st = { lastT: cs[2000].t, order: null, pos: null, used: [] };
  const r = S.stepSpec(cs, h, st, { entry: { type: 'breakout' }, hours: 'any', regime: { on: false }, mtf: { on: false }, limits: { dayLossR: 1, trades: 50, losses: 20 } },
    { riskUsd: 100, tradesToday: Array.from({ length: 3 }, (_, i) => ({ t: cs[2000].t + i, R: -1 })) });
  const firstDay = r.events.filter(e => S.normSpec({}) && e.k === 'order' && Math.abs(e.t - cs[2000].t) < 3 * 36e5);
  assert.equal(firstDay.length, 0); assert.ok(r.events.some(e => e.k === 'halt'));
  void now;
});

test('weekly report and walk-forward', async () => {
  const S = await import('../bot/spec.mjs');
  const now = Date.UTC(2026, 11, 21), d = 864e5;
  const tr = [{ t: now - d, R: 2, pnl: 20, sym: 'BTC' }, { t: now - 2 * d, R: -1, pnl: -10, sym: 'ETH' }, { t: now - 3 * d, R: -1, pnl: -10, sym: 'BTC' }, { t: now - 20 * d, R: 5, pnl: 50, sym: 'SOL' }];
  const txt = S.weeklyText(tr, now);
  assert.match(txt, /Trades: 3/); assert.match(txt, /Win rate: 33%/); assert.match(txt, /Total: \+0\.00R/); assert.match(txt, /Best coin: BTC/); assert.match(txt, /Worst coin: ETH/);
  assert.match(S.weeklyText([], now), /No closed trades/);
  const runs = { a: [], b: [] };
  for (let i = 0; i < 120; i++) { runs.a.push({ t: i * d, R: i < 60 ? 1 : -1 }); runs.b.push({ t: i * d, R: i < 60 ? -0.5 : 0.5 }); }
  const wf = S.walkForward(runs, 0, 120 * d, 30 * d, 30 * d, 5);
  assert.equal(wf.folds.length, 3); assert.equal(wf.folds[0].pick, 'a'); assert.equal(wf.folds[2].pick, 'b'); assert.equal(wf.oos.length, 90);
  assert.equal(S.eventText({ k: 'skip' }), null); assert.match(S.eventText({ k: 'halt', why: 'x', sym: 'BTC' }), /KILL SWITCH/);
});

test('1m entries use 15m context; 4h trend built from 15m', async () => {
  const S = await import('../bot/spec.mjs');
  assert.equal(S.ctxTf('1m'), '15m'); assert.equal(S.ctxTf('5m'), '1h'); assert.equal(S.normSpec({ tf: '1m' }).tf, '1m');
  let s = 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const cs = []; let p = 100; for (let i = 0; i < 6000; i++) { const o = p; p *= 1 + r() * 0.002; cs.push({ t: Date.UTC(2026, 5, 1) + i * 6e4, o, h: Math.max(o, p) * 1.0008, l: Math.min(o, p) * 0.9992, c: p, v: 1 }); }
  const h = S.aggregateTf(cs, 6e4, 9e5);
  const tr = S.backtestSpec(cs, h, { tf: '1m', entry: { type: 'breakout' }, hours: 'any', regime: { on: true }, mtf: { on: false } });
  tr.forEach(t => assert.ok(Number.isFinite(t.R)));
  const cx = S.prepContext(h, S.normSpec({ regime: { on: true } }), 9e5); assert.ok(cx.h4.length >= 20);
});
