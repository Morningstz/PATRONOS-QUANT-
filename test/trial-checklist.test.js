'use strict';
// The Strategy checklist of the Day Trade Trial: everything ticked means the bot has its position open, never "still waiting".
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../onboard/server-bot.js'), 'utf8');
const i = src.indexOf('const PT={at:0'), j = src.indexOf('window.__srvCheck=sym=>', i);
assert.ok(i > 0 && j > i);
async function check({ states = {}, trades = [], read = { day: 1, d1: 1, h4: 1, inside: true }, held = [], on = true, sym = 'ETH', today = 0, loaded = true } = {}) {
  const { TRIAL } = await import('../bot/spec.mjs');
  const { nyDay } = await import('../bot/engine.mjs');
  const rows = Object.entries(states).map(([s, state]) => ({ symbol: s + ':PT', state }));
  const q = { select: () => q, like: async () => ({ data: loaded ? rows : null }) };
  const A = { sb: { from: () => q }, user: { id: 'u' }, trades };
  const window = { __trialRead: () => read, __trialPlan: () => 'plan', __demoOpen: () => held, __demoNav: () => ({ wallet: 5000 + today, pnl: { today } }), __obAcct: { trades: async () => {} } };
  const f = new Function('window', 'document', 'acc', 'SB', 'T', 'pfmt', 'nyDay', 'sends', 'size', src.slice(i, j) + '\nreturn trialCheck;')(window, { hidden: false }, () => A, { TRIAL }, (id, en) => en, String, nyDay, () => 'Demo', () => '$100');
  const B = { on, bx: true, trial: true, limits: { dayPct: 5 } }; f(B, sym); await new Promise(r => setTimeout(r, 5));
  const c = f(B, sym); return { ...c, all: c.rows.every(r => r[0] === true), ok: c.rows.map(r => r[0]) };
}
const idle = { BTC: { pos: null, order: null }, ETH: { pos: null, order: null } };
const pos = { dir: 1, entry: 1590, sl: 1580, tp: 1620 }, order = { dir: 1, entry: 1588, sl: 1580, t0: Date.now() };
const stop = { r: -1.2, why: 'Stop loss · Day Trade Trial', closed_at: new Date().toISOString() };

test('price in the 15-minute gap without the 1-minute turn is not fully ticked', async () => {
  const c = await check({ states: idle }); assert.equal(c.all, false); assert.equal(c.open, false);
  assert.deepEqual(c.ok, [true, true, false, false, true, true, true]);
});
test('a prepared order ticks the turn but still waits for the middle of the new FVG', async () => {
  const c = await check({ states: { ...idle, ETH: { order } } }); assert.deepEqual(c.ok, [true, true, true, false, true, true, true]); assert.equal(c.open, false);
});
test('everything is ticked once the position is open, also when the chart has moved on', async () => {
  const c = await check({ states: { ...idle, ETH: { pos } }, read: { day: 0, d1: 1, h4: -1 }, held: [{ s: 'ETH', dir: 1, entry: 1590 }] });
  assert.equal(c.all, true); assert.equal(c.open, true);
});
test('each limit of the bot shows as not met', async () => {
  const limit = async o => (await check(o)).ok[5];
  assert.equal(await limit({ states: { ...idle, BTC: { pos }, SOL: { pos } } }), false);
  assert.equal(await limit({ states: idle, trades: [stop, stop, stop] }), false);
  assert.equal(await limit({ states: idle, trades: Array(10).fill({ ...stop, r: 0 }) }), false);
  assert.equal(await limit({ states: idle, today: -260 }), false);
  assert.equal(await limit({ states: idle, trades: [stop, stop], today: -200 }), true);
});
test('a coin held by another position, a switched off bot and missing bot data are never ticked', async () => {
  assert.equal((await check({ states: idle, held: [{ s: 'ETH', dir: 1, entry: 1600 }] })).ok[4], false);
  assert.equal((await check({ states: idle, on: false })).ok[6], false);
  assert.equal((await check({ loaded: false })).ok[2], null);
  assert.equal((await check({ sym: 'DOGE' })).all, false);
});
