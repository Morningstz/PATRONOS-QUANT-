'use strict';
// "Four boxes" (bot/spec.mjs boxes): sweep, break of structure by a close, open gap; used by the Trial and the learning Breakout.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), load = () => import('../bot/spec.mjs');
const bar = (l, h, c) => ({ l, h, c }), flat = n => Array.from({ length: n }, () => bar(100, 101, 100.5));
/* a low at 95, a rise to 103, a dip to 94 that closes back at 96 */
const sweep = [...flat(80), bar(98, 100, 98.5), bar(97, 99, 97.5), bar(96, 98, 96.5), bar(95, 97, 96.5), bar(96, 98, 97.5), bar(97, 100, 99), bar(99, 103, 102), bar(98, 102, 98.5), bar(96, 99, 96.5), bar(94, 97, 96)];
const mirror = h => h.map(c => bar(200 - c.h, 200 - c.l, 200 - c.c));
for (const [name, d, m] of [['long', 1, h => h], ['short', -1, mirror]]) {
  const at = async (extra, atr = true) => { const { boxes } = await load(), h = m([...sweep, ...extra]); return boxes(h, h.length - 1, d, atr ? h.map(() => 1) : undefined); }, px = x => d > 0 ? x : 200 - x;
  test(name + ': a dip under the last low counts only when the candle closes back', async () => { const s = await at([]); assert.ok(s); assert.equal(s.lo, px(94)); assert.equal(s.top, px(103)); assert.equal(s.brk, false); const { boxes } = await load(), h = m([...sweep.slice(0, -1), bar(94, 97, 94.5)]); assert.equal(boxes(h, h.length - 1, d), null); });
  test(name + ': a wick over the high is no break of structure, a close is', async () => { assert.equal((await at([bar(96, 104, 102)])).brk, false); assert.equal((await at([bar(96, 104, 103.5)])).brk, true); });
  test(name + ': the gap counts while no candle has closed it', async () => { const up = [bar(96, 98, 97.5), bar(97.5, 104, 103.5), bar(101, 106, 105)]; const g = await at(up); assert.ok(g.brk && g.gap); assert.equal((await at(up, false)).gap, false); assert.equal((await at([...up, bar(96.9, 105, 99)])).gap, false); });
  test(name + ': a new low under the sweep ends it, and so do 96 candles', async () => { const run = [bar(96, 104, 103.5)]; assert.equal(await at([...run, bar(93, 103, 93.5)]), null); const stay = n => Array.from({ length: n }, () => bar(103, 105, 104)); assert.ok(await at([...run, ...stay(95)])); assert.equal(await at([...run, ...stay(96)]), null); });
}
test('switches: off by default, kept by normSpec, and only with the 15 minute gap', async () => { const { normSpec, trialRule } = await load(), n = s => normSpec({ entry: { type: 'breakout30' }, ...s }); assert.equal(n({}).trial.box, false); assert.equal(n({}).learn.box, false); assert.equal(n({ learn: { on: true, box: true } }).learn.box, true); assert.equal(trialRule(n({ trial: { on: true, box: true, gap: 15 } }).trial).box, true); assert.ok(!trialRule(n({ trial: { on: true, box: true, gap: 1 } }).trial).box); });
test('the breakout follows the switches as they are saved', async () => { const { usable } = await import('../bot/week.mjs'), l = [{ c: 'A', out: true, box: true, pos: 0 }, { c: 'B', out: true, box: false, pos: .9 }, { c: 'C', out: false, box: true, pos: .9 }], go = (vp, box) => usable(l, null, vp, box).map(x => x.c).join('');
  assert.equal(go('value', true), 'A'); assert.equal(go('value', false), 'AB'); assert.equal(go('poc', false), 'BC'); assert.equal(go(false, true), 'AC');
  const s = fs.readFileSync(path.join(__dirname, '../supabase/functions/week-bot/index.ts'), 'utf8'); assert.ok(s.includes('usable(ideas, o.coins ?? null, o.vp || false, !!o.box)')); assert.ok(!/!!o\.vp/.test(s)); });
