'use strict';
// The Strategy checklist of the Day Trade Trial: everything ticked means the bot has its position open, never "still waiting".
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../onboard/server-bot.js'), 'utf8');
const i = src.indexOf('const PT={at:0'), j = src.indexOf('window.__srvCheck=sym=>', i);
assert.ok(i > 0 && j > i);
async function check({ states = {}, trades = [], read = { d1: 1, h4: -1, tr: -1, best: ['SOL', 'ETH'], pick: true, at: true }, held = [], on = true, sym = 'ETH', today = 0, loaded = true, losses = 3, maxOpen = 2, one = false, gap = 1, box = false } = {}) {
  const { TRIAL } = await import('../bot/spec.mjs');
  const { nyDay } = await import('../bot/engine.mjs');
  const rows = Object.entries(states).map(([s, state]) => ({ symbol: s + ':PT', state }));
  const q = { select: () => q, like: async () => ({ data: loaded ? rows : null }) };
  const A = { sb: { from: () => q }, user: { id: 'u' }, trades };
  const window = { __trialRead: () => read, __trialPlan: () => 'plan', __boxT: r => 'box ' + !!r.box, __demoOpen: () => held, __demoNav: () => ({ wallet: 5000 + today, pnl: { today } }), __obAcct: { trades: async () => {} } };
  const f = new Function('window', 'document', 'acc', 'SB', 'T', 'pfmt', 'nyDay', 'sends', 'size', src.slice(i, j) + '\nreturn trialCheck;')(window, { hidden: false }, () => A, { TRIAL }, (id, en) => en, String, nyDay, () => 'Demo', () => '$100');
  const B = { on, bx: true, trial: true, limits: { dayPct: 5 }, s: { trial: { losses, maxOpen, one, gap, box } } }; f(B, sym); await new Promise(r => setTimeout(r, 5));
  const c = f(B, sym); return { ...c, all: c.rows.every(r => r[0] === true), ok: c.rows.map(r => r[0]) };
}
const idle = { BTC: { pos: null, order: null }, ETH: { pos: null, order: null } };
const pos = { dir: 1, entry: 1590, sl: 1580, tp: 1620 }, order = { dir: 1, entry: 1588, sl: 1580, t0: Date.now() };
const stop = { r: -1.2, why: 'Stop loss · Day Trade Trial', closed_at: new Date().toISOString() };

test('price at a 15-minute level without the 1-minute turn is not fully ticked', async () => {
  const c = await check({ states: idle }); assert.equal(c.all, false); assert.equal(c.open, false);
  assert.deepEqual(c.ok, [true, true, true, false, false, true, true, true]);
});
test('no 15-minute trend, another coin that is stronger or weaker, and price away from a level each show as not met', async () => {
  const ok = async x => (await check({ states: idle, read: { d1: 1, h4: 1, tr: 1, best: ['ETH', 'SOL'], pick: true, at: true, ...x } })).ok.slice(0, 3);
  assert.deepEqual(await ok({}), [true, true, true]); assert.equal((await ok({ tr: 0, pick: false }))[0], false); assert.equal((await ok({ pick: false }))[1], false); assert.equal((await ok({ at: false }))[2], false); assert.equal((await ok({ best: null, pick: false }))[1], null);
});
test('a prepared order ticks the turn but still waits for the middle of the new FVG', async () => {
  const c = await check({ states: { ...idle, ETH: { order } } }); assert.deepEqual(c.ok, [true, true, true, true, false, true, true, true]); assert.equal(c.open, false);
});
test('everything is ticked once the position is open, also when the chart has moved on', async () => {
  const c = await check({ states: { ...idle, ETH: { pos } }, read: { d1: 1, h4: -1, tr: 0, best: null }, held: [{ s: 'ETH', dir: 1, entry: 1590 }] });
  assert.equal(c.all, true); assert.equal(c.open, true);
});
test('one direction only: a position or order the other way on another coin shows as not met', async () => {
  const row = async (o, tr = -1) => (await check({ states: { ...idle, ...o }, one: true, read: { d1: 1, h4: 1, tr, best: ['ETH', 'ETH'], pick: true, at: true } })).rows[2];
  assert.equal((await row({ BTC: { pos } }))[0], false); assert.match((await row({ BTC: { pos } }))[2], /BTC is still long, so the bot opens no short on ETH/); assert.match((await row({ BTC: { order } }))[2], /BTC is waiting for a long/);
  assert.equal((await row({ BTC: { pos } }, 1))[0], true); assert.equal((await row({ BTC: { pos: { ...pos, noEx: true } } }))[0], true); assert.equal((await row({}))[0], true); assert.equal((await row({ BTC: { pos }, ETH: { order: { ...order, dir: -1 } } }))[0], true);
});
test('15 minute gap: one row for the new gap, and the order may wait 5 hours', async () => {
  const c = await check({ states: idle, gap: 15 }); assert.equal(c.tf, '15m'); assert.equal(c.rows.length, 7); assert.equal(c.rows[2][1], 'A new FVG on 15 minutes'); assert.equal(c.rows[2][0], false); assert.match(c.rows[2][2], /15-minute candle that leaves an FVG/);
  const t0 = Date.now(), w = await check({ states: { ...idle, ETH: { order: { ...order, t0, gap: 15, wait: 300, lim: true } } }, gap: 15 }), end = new Date(t0 + 300 * 6e4).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); assert.equal(w.rows[2][0], true); assert.ok(w.rows[3][2].includes(`until ${end}`), w.rows[3][2]);
  const g = await check({ states: { ...idle, BTC: { order } }, gap: 15, one: true }); assert.equal(g.rows[2][0], true); // another coin's waiting order does not hold this one back
});
test('each limit of the bot shows as not met', async () => {
  const limit = async o => (await check(o)).ok[6];
  assert.equal(await limit({ states: { ...idle, BTC: { pos }, SOL: { pos } } }), false);
  assert.equal(await limit({ states: idle, trades: [stop, stop, stop] }), false);
  assert.equal(await limit({ states: idle, trades: [stop, stop, stop], losses: 5 }), true);
  assert.equal(await limit({ states: idle, trades: [stop], losses: 1 }), false);
  assert.equal(await limit({ states: idle, trades: Array(10).fill({ ...stop, r: 0 }) }), false);
  assert.equal(await limit({ states: idle, today: -260 }), false);
  assert.equal(await limit({ states: idle, trades: [stop, stop], today: -200 }), true);
});
test('a coin held by another position, a switched off bot and missing bot data are never ticked', async () => {
  assert.equal((await check({ states: idle, held: [{ s: 'ETH', dir: 1, entry: 1600 }] })).ok[5], false);
  assert.equal((await check({ states: idle, on: false })).ok[7], false);
  assert.equal((await check({ loaded: false })).ok[3], null);
  assert.equal((await check({ sym: 'DOGE' })).all, false);
});

const mi = src.indexOf('function trialMark(sym)'), mj = src.indexOf('window.__srvCheck=sym=>', mi);
async function mark(state, { trial = true, both = false, on = true, trades = [], sym = 'BTC' } = {}) {
  const { TRIAL } = await import('../bot/spec.mjs');
  const f = new Function('window', 'SB', 'PT', 'ptState', 'trialCheck', 'acc', 'asTrial', 'T', src.slice(mi, mj) + '\nreturn trialMark;');
  const st = { BTC: state };
  return f({ __srvBot: () => ({ trial, both, on, bx: true }) }, { TRIAL }, { st }, () => st, () => ({ rows: [[true], [false]] }), () => ({ trades }), B => B, (id, en) => en)(sym);
}
test('the chart shows the entry it waits for, with stop, both targets and the time it ends', async () => {
  const m = await mark({ order: { dir: -1, entry: 100, sl: 102, t0: 5, at: [3, 5] } });
  assert.deepEqual(m.order, { dir: -1, entry: 100, sl: 102, tps: [94, 90], t: 5, until: 5 + 20 * 6e4 }); assert.equal(m.pos, null); assert.equal(m.met, 1); assert.equal(m.of, 2);
  assert.equal((await mark({ order: { dir: 1, entry: 1, sl: 2, t0: 5, at: [3, 5] } }, { on: false })).order, null);
});
test('the chart shows an open position and the entries and exits of the last day', async () => {
  const p = { dir: 1, entry: 100, sl: 98, tp: 106, tp2: 110, openT: Date.now(), noEx: true }, iso = h => new Date(Date.now() - h * 36e5).toISOString();
  const t = (h, why, symbol = 'BTC') => ({ symbol, dir: 1, entry: 90, exit: 95, pnl: 40, opened_at: iso(h + 1), closed_at: iso(h), why });
  const m = await mark({ pos: p }, { trades: [t(2, 'Take profit 3R · Day Trade Trial'), t(3, 'Stop loss'), t(4, 'Stop loss · Day Trade Trial', 'ETH'), t(30, 'Stop loss · Day Trade Trial')] });
  assert.deepEqual(m.pos.tps, [106, 110]); assert.equal(m.pos.sim, true); assert.deepEqual(m.marks.map(k => [k.k, k.px]), [['in', 90], ['out', 95], ['in', 100]]);
  assert.deepEqual((await mark({ pos: { ...p, took: { pct: 50, at: 3 } } })).pos.tps, [110]);
});
test('with the trial off the chart shows nothing of it, unless it still holds a position', async () => {
  assert.equal(await mark({ pos: null }, { trial: false }), null); assert.equal(await mark({}, { sym: 'DOGE' }), null);
  assert.ok((await mark({ pos: { dir: 1, entry: 1, sl: 0.9, tp: 2, tp2: 3, openT: 1 } }, { trial: false })).pos);
});
test('with both bots on the chart still shows the trial', async () => {
  const m = await mark({ order: { dir: 1, entry: 100, sl: 98, t0: 5, at: [4, 6] } }, { trial: false, both: true }); assert.deepEqual(m.order.tps, [108, 112]); assert.equal(m.met, 1);
});

const wi = src.indexOf('const missOf='), wj = src.indexOf('/* Both bots on:', wi);
const say = (read, next, { on = true, often = 2, month = false, ok = true, st = {}, miss = null } = {}) => new Function('window', 'T', 'pfmt', 'SB', 'ptState', src.slice(wi, wj) + '\nreturn trialWait;')({ __trialRead: () => read, __trialNext: () => next, __trialMiss: () => miss }, (id, en) => en, String, { TRIAL: { wait: 20 } }, () => ({ BTC: st }))({ on, s: { trial: { often, month } } }, 'BTC', [[true], [true], [ok], [true], [on]]);
test('without an entry price the chart shows the level that has to break first, or why there is none', async () => {
  const r = { tr: 1, best: ['BTC', 'XRP'], pick: true, mo: -1 }, n = { dir: 1, px: 101, broken: false };
  assert.deepEqual(say(r, n), { gaps: [], dir: 1, next: n, say: 'Long is prepared above 101' });
  assert.match(say(r, { ...n, broken: true }).say, /trigger broken/);
  for (const [x, o] of [[{ tr: 0 }], [{ pick: false, best: ['SOL', 'XRP'] }], [{}, { month: true }], [{}, { often: 1 }], [{}, { on: false }]]) { const v = say({ ...r, ...x }, n, o); assert.equal(v.next, undefined); assert.ok(v.say); }
  assert.equal(say(r, null).next, undefined); assert.deepEqual(say(r, undefined), {}); assert.deepEqual(say(r, n, { ok: false }), {});
});
test('after an order was taken away the chart says so, until a later break or two hours', async () => {
  const r = { tr: 1, best: ['BTC', 'XRP'], pick: true, mo: 1 }, n = { dir: 1, px: 101, broken: false }, now = Date.now(), gone = { dir: 1, entry: 99.5, t0: now - 9e5, t: now - 6e5, why: 'ran' }, v = o => say(r, n, o);
  const a = v({ st: { gone } }); assert.equal(a.gone, 99.5); assert.match(a.miss, /^Order 99.5 ended \d\d:\d\d: price ran on$/); assert.match(v({ st: { gone: { ...gone, why: 'time' } } }).miss, /no touch in 20 min$/);
  assert.equal(v({ st: { gone }, miss: { t: now - 6e4, short: 'later' } }).miss, 'later'); assert.equal(v({ st: { gone }, miss: { t: now - 9e5, short: 'earlier' } }).gone, 99.5);
  for (const g of [{ ...gone, t: now - 8e6 }, { ...gone, dir: -1 }]) assert.equal(v({ st: { gone: g } }).miss, undefined); assert.equal(v({ st: { gone, order: {} } }).miss, undefined);
});
test('four boxes: one more condition, ticked only after the sweep and the break of structure', async () => { const read = { d1: 1, h4: -1, tr: -1, best: ['SOL', 'ETH'], pick: true, at: true }, go = (box, o = {}) => check({ states: idle, gap: 15, box: true, read: { ...read, box }, ...o });
  const plain = await check({ states: idle, gap: 15, read }); for (const [b, want] of [[null, false], [{ lo: 1, top: 2, brk: false }, false], [{ lo: 1, top: 2, brk: true }, true]]) { const c = await go(b); assert.equal(c.rows.length, plain.rows.length + 1); assert.equal(c.ok[2], want); assert.equal(c.all, false); }
  assert.equal((await go(null, { states: { ...idle, ETH: { pos, order: null } } })).ok[2], true); });
