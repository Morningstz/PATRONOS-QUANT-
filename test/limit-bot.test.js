'use strict';
/* The bot's side of the waiting limit order (bot/limit.mjs) against the server's side (lib/limit.js) and a small fake Binance. */
const test = require('node:test');
const assert = require('node:assert');
const lib = require('../lib/limit');
const { config } = require('../lib/config');
const { fake } = require('./helpers/fake-binance');
const cfg = Object.create(config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's' }), { maxNotional: { value: 100000 }, maxRiskPct: { value: 20 }, maxLeverage: { value: 125 } });
const load = async () => ({ ...await import('../bot/limit.mjs'), ...await import('../bot/trial.mjs'), ...await import('../bot/spec.mjs') });
const T0 = 1798600000000, order = { dir: 1, entry: 50000, sl: 49700, leg: 50600, t0: T0, at: [4, 5] }, plan = { engine: 'trial', tf: '1m', lastT: T0 - 6e4, order, pos: null, used: [1] };
async function kit(o = {}) {
  const m = await load(), b = fake({ flatAll: false, ...o }), G = m.trialRule(m.normSpec({ trial: { on: true, usd: 150, trail: true, chase: 1 } }).trial), saved = [], sent = []; let net = true;
  const send = async x => { sent.push(x.action); if (net === false) return null; const q = { ...x, symbol: 'BTCUSDT', leverage: 125, marginType: 'CROSSED', sizing: { mode: 'riskUsd', usd: 150 }, drop: x.action === 'limit_drop' };
    try { const [code, body] = await (x.action === 'limit_place' ? lib.place : lib.check)(q, cfg, b); if (net === 'lost') { net = true; return null; } return { code, body }; } catch (e) { return { code: 502, body: { error: e.message } }; } };
  return { ...m, b, G, saved, sent, send, net: v => { net = v; }, after: (st, now = T0 + 2e3, how = () => ({})) => m.limitAfter(st, 'BTC', send, async x => { saved.push(x); }, how, G, now), before: (st, drop) => m.limitBefore(st, send, G, T0 + 6e4, drop) };
}
test('bot limit: placed once, written down before it is sent, and only Binance says when it fills', async () => {
  const k = await kit(); let { st, text } = await k.after(plan); assert.deepEqual(text, ['limit placed with its stop']); assert.equal(k.saved.length, 1); assert.equal(k.saved[0].lim.id, `lim-BTC-${T0}`); assert.equal(st.order.lim, true); assert.ok(st.lim.algoId);
  let r = await k.after(st); assert.equal(r.st, st); assert.equal(k.b.orders.length, 1); // nothing twice
  r = await k.before(st); assert.equal(r.st, st); assert.equal(r.events.length, 0);
  k.b.fill(k.b.orders[0]); r = await k.before(st); const p = r.st.pos; assert.equal(r.st.lim, undefined); assert.equal(r.st.order, null); assert.equal(p.entry, 50000); assert.equal(p.sl, 49700); assert.equal(p.R, 300); assert.equal(p.riskUsd, 150); assert.ok(p.trail.steps);
  assert.deepEqual(r.events.map(e => [e.k, e.px, e.onEx]), [['fill', 50000, true]]); assert.equal(k.b.algos.length, 1); assert.equal(k.b.algos[0].closePosition, true);
});
test('bot limit: candles touching the price do nothing while the order waits, and no room or a pause takes it back', async () => {
  const k = await kit(), { M1, F } = candles(), n = M1.length, t = M1[n - 1].t, e = M1[n - 1].c, st = { ...plan, lastT: M1[n - 2].t, order: { ...order, lim: true, entry: e * 1.001, sl: e * 0.99, leg: e * 1.01, t0: t }, lim: { id: 'lim-BTC-1', sym: 'BTC', order: {} } };
  let r = k.stepTrial(M1, F, st, { sym: 'BTC' }, k.G); assert.equal(r.st.pos, null); assert.equal(r.st.order.lim, true); assert.ok(r.st.lim);
  r = k.stepTrial(M1, F, st, { sym: 'BTC', canOpen: false }, k.G); assert.equal(r.st.order, null); assert.ok(r.st.lim); // the bot still has to cancel it
  r = k.stepTrial(M1, F, st, { sym: 'BTC', slotFree: false }, k.G); assert.equal(r.st.order, null);
  r = k.stepTrial(M1, F, { ...st, order: { ...st.order, t0: t - 25 * 6e4 } }, { sym: 'BTC' }, k.G); assert.equal(r.st.order, null);
  // without Binance: in at the exact price; touched and stopped in one candle is a loss; not taken by Binance = in at the close
  const paper = o => k.stepTrial(M1, F, { ...st, lim: undefined, order: { ...st.order, lim: false, ...o } }, { sym: 'BTC', riskUsd: 100 }, k.G), c = M1[n - 1], mid = (c.h + c.l) / 2;
  r = paper({ entry: mid, sl: c.l * 0.99 }); assert.ok(Math.abs(r.st.pos.entry - Math.min(mid, c.o)) < 1e-9);
  r = paper({ entry: mid, sl: c.l * 0.99, late: true }); assert.equal(r.st.pos.entry, c.c);
  r = paper({ entry: c.h, sl: c.h * (1 - 1e-6), leg: c.h * 2 }); assert.equal(r.st.pos, null);
});
test('bot limit: a plan that ended is taken away; filled at that moment it is a position after all', async () => {
  let k = await kit(), { st } = await k.after(plan), r = await k.after({ ...st, order: null }); assert.equal(r.st.lim, undefined); assert.equal(k.b.open().length + k.b.algos.length, 0);
  k = await kit({ fillOnCancel: true }); st = (await k.after(plan)).st; r = await k.after({ ...st, order: null }); assert.equal(r.st.pos.entry, 50000); assert.equal(r.events[0].k, 'fill'); assert.equal(k.b.algos.length, 1);
  k = await kit(); st = (await k.after(plan)).st; k.b.o.cancelFails = true; r = await k.after({ ...st, order: { ...order, t0: T0 + 6e4 } }); assert.ok(r.st.lim); assert.equal(k.b.orders.length, 1); // not confirmed: nothing new yet
  k.b.o.cancelFails = false; r = await k.after(r.st, T0 + 7e4); assert.equal(k.b.open().length, 1); assert.equal(r.st.lim.order.t0, T0 + 6e4); assert.equal(k.b.algos.length, 1);
  k = await kit(); st = (await k.after(plan)).st; r = await k.before(st, true); assert.equal(r.st.order, null); assert.equal(r.st.lim, undefined); assert.equal(k.b.open().length, 0); // the bot was switched off
});
test('bot limit: refused, old, or without an answer', async () => {
  let k = await kit({ qty: false }), r = await k.after(plan); assert.equal(r.st.lim, undefined); assert.equal(r.st.order.late, true); assert.equal(k.b.open().length, 0); assert.match(r.text[0], /refused/); assert.equal((await k.after(r.st)).st, r.st); // the old way takes over, no second try
  k = await kit(); r = await k.after(plan, T0 + 2e5); assert.equal(r.st.order.late, true); assert.equal(k.sent.length, 0);
  k = await kit(); k.net('lost'); r = await k.after(plan); assert.equal(k.b.orders.length, 1); assert.ok(r.st.lim); assert.equal(r.st.order.lim, true); // it was placed, only the answer got lost
  k = await kit(); k.net(false); r = await k.after(plan); assert.ok(r.st.lim); assert.match(r.text[0], /unclear/); let q = await k.before(r.st); assert.ok(q.st.lim); k.net(true); q = await k.before(r.st); assert.equal(q.st.lim, undefined); assert.equal(q.st.order.late, true); // it never arrived
  k = await kit(); r = await k.after(plan); k.b.orders[0].status = 'CANCELED'; q = await k.before(r.st); assert.equal(q.st.order, null); assert.equal(q.st.pos, null); // taken away by hand
  k = await kit(); r = await k.after(plan, T0, null); assert.equal(k.sent.length, 0); // Binance is off
});
test('bot limit: filled at once, and filled and stopped before the next look', async () => {
  let k = await kit({ atOnce: true }), r = await k.after(plan); assert.equal(r.st.pos.entry, 50000); assert.equal(r.events.length, 1); assert.equal(k.b.algos.length, 1);
  k = await kit(); r = await k.after(plan); k.b.fill(k.b.orders[0]); k.b.pos = 0; k.b.algos = []; r = await k.before(r.st); assert.ok(r.st.pos); assert.match(r.text, /already closed/);
});
test('bot limit: a waiting order holds its place', async () => {
  const { slotFree, normSpec } = await load(), s = normSpec({ trial: { on: true, maxOpen: 1 } }), C = ['BTC', 'ETH'], w = { 'BTC:PT': { lim: {}, order: {}, pos: null } };
  assert.equal(slotFree(s, C, w, 'ETH:PT', true), false); assert.equal(slotFree(s, C, w, 'BTC:PT', true), true); assert.equal(slotFree(s, C, w, 'BTC', true), false); assert.equal(slotFree(s, C, {}, 'ETH:PT', true), true);
});
function candles() { // a quiet market, only used to walk the step function
  const mk = (n, len, end) => Array.from({ length: n }, (_, i) => { const t = end - (n - i) * len, c = 50000 + 80 * Math.sin(i / 9); return { t, o: c - 5, h: c + 15, l: c - 15, c, v: 1, tb: .5 }; }), end = 1798599600000;
  return { M1: mk(400, 6e4, end), F: { m15: mk(400, 9e5, end), h1: mk(400, 36e5, end), h4: mk(200, 144e5, end), d1: mk(200, 864e5, end) } };
}
