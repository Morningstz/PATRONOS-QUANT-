'use strict';
// Bot settings (builder/bot-menu.js): each control changes only its own setting, and everything the menu does not show keeps its saved value.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../builder/bot-menu.js'), 'utf8');
const load = async () => { const SB = await import('../bot/spec.mjs'), i = src.indexOf('/* London open'), j = src.indexOf('const same=', i), k = src.indexOf('const EXTRA='), m = src.indexOf('const extras=', k);
  return { SB, ...new Function('SB', 'T', src.slice(i, j) + src.slice(k, m) + '\nreturn { apply, hourOf, PUT };')(SB, (id, en) => en) }; };
const saved = SB => ({ b: { margin_usd: 200, leverage: 125 }, s: SB.normSpec({ entry: { type: 'breakout30' }, name: 'Patronos Breakout', hours: 'sessions', sessions: ['london', 'newyork'], custom: { on: true, from: 660, to: 870 }, days: 'week', spot: false, fut: { margin: 'CROSSED' },
  size: { cap: 200 }, trend: { on: true }, trial: { on: true, usd: 100, margin: 200, lev: 100, rr: 4 }, limits: { losses: 20, trades: 50, dayLossR: 50, beFree: true, maxOpen: 4, dayPct: 10, weekPct: 0 } }) });
const paths = (a, b, p = '') => [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k => a[k] && typeof a[k] === 'object' && b[k] && !Array.isArray(a[k]) ? paths(a[k], b[k], p + k + '.') : JSON.stringify(a[k]) === JSON.stringify(b[k]) ? [] : [p + k]);

test('each control changes only its own setting', async () => {
  const { SB, apply } = await load(), c = saved(SB), was = apply(c, {}), ch = e => paths(was, apply(c, e)).sort();
  assert.deepEqual(was, { s: c.s, b: c.b });
  for (const [e, want] of [[{ loss: 100 }, ['s.size.cap']], [{ margin: 100 }, ['b.margin_usd']], [{ lev: 50 }, ['b.leverage']], [{ rr: 3 }, ['s.brk.rr']], [{ open: 2 }, ['s.limits.maxOpen']], [{ losses: 3 }, ['s.limits.losses']], [{ x_trend: '0' }, ['s.trend.on']],
    [{ hours: 'any' }, ['s.days', 's.hours']], [{ hours: 'ny' }, ['s.hours']], [{ hours: 'ln' }, []], [{ tmargin: '150' }, ['s.trial.margin']], [{ tlev: 33.4 }, ['s.trial.lev']], [{ trr: '3' }, ['s.trial.rr']], [{ tout: '0' }, ['s.trial.trail']], [{ tloss: '5' }, ['s.trial.losses']], [{ topen: '4' }, ['s.trial.maxOpen']], [{ tone: '1' }, ['s.trial.one']], [{ tgap: '15' }, ['s.trial.gap']], [{ tbox: '1' }, ['s.trial.box']], [{ day: 5 }, ['s.limits.dayPct']], [{ week: 20 }, ['s.limits.weekPct']], [{ use: 'main' }, ['s.trial.on']], [{ use: 'both' }, ['s.trial.beside', 's.trial.since']], [{ use: 'trial' }, []]])
    assert.deepEqual(ch(e), want, JSON.stringify(e));
});
test('the hours that are saved show as one of the choices', async () => {
  const { SB, apply, hourOf } = await load(), c = saved(SB); assert.equal(hourOf(c.s), 'ln');
  for (const h of ['any', 'ny', 'ln']) assert.equal(hourOf(apply(c, { hours: h }).s), h);
  assert.equal(hourOf(SB.normSpec({ ...c.s, custom: { on: false } })), 'own');
});
test('a strategy hidden from the menu can be switched off while it is on', async () => {
  const { SB, apply } = await load(), c = saved(SB); c.s = SB.normSpec({ ...c.s, gold: { ...c.s.gold, on: true } });
  assert.deepEqual(paths(apply(c, {}), apply(c, { x_gold: '0' })), ['s.gold.on']);
});
test("the trial's own number of losses a day: 3 when nothing is saved, and the bot follows it", async () => {
  const { SB } = await load(); assert.equal(SB.normSpec({ entry: { type: 'breakout30' }, trial: { on: true } }).trial.losses, 3);
  assert.equal(SB.trialRule({ usd: 100, margin: 200, lev: 100 }).losses, 3); assert.equal(SB.trialRule({ usd: 100, margin: 200, lev: 100, losses: 5 }).losses, 5);
  for (const [v, w] of [[0, 1], [99, 10], ['x', 3]]) assert.equal(SB.normSpec({ entry: { type: 'breakout30' }, trial: { losses: v } }).trial.losses, w);
});
test("the trial's own number of coins at the same time: 2 when nothing is saved, 1 to 4", async () => {
  const { SB } = await load(), pt = (...c) => Object.fromEntries(c.map(k => [k + ':PT', { pos: { dir: 1 } }])), coins = ['BTC', 'ETH', 'SOL', 'XRP'], s = n => SB.normSpec({ entry: { type: 'breakout30' }, trial: { on: true, maxOpen: n } });
  assert.deepEqual([undefined, 0, 1, 3, 4, 9].map(n => s(n).trial.maxOpen), [2, 1, 1, 3, 4, 4]);
  for (const n of [1, 2, 3, 4]) for (let held = 0; held < 4; held++) assert.equal(SB.slotFree(s(n), coins, pt(...coins.slice(0, held)), 'XRP:PT', true), held < n, `${n} allowed, ${held} open`);
});
test('both bots together: the comparison starts when they are switched on, and saving something else does not restart it', async () => {
  const { SB, apply } = await load(), c = saved(SB), t0 = Date.now(), r = apply(c, { use: 'both' }); assert.equal(r.s.trial.on && r.s.trial.beside, true); assert.ok(r.s.trial.since >= t0);
  const d = { ...c, s: SB.normSpec({ ...c.s, trial: { ...c.s.trial, on: true, beside: true, since: 5 } }) }; assert.equal(apply(d, { use: 'both', trr: '3' }).s.trial.since, 5);
  assert.equal(SB.trialSolo(apply(d, { use: 'trial' }).s), true); assert.equal(apply(d, { use: 'main' }).s.trial.on, false);
});
test("any margin and leverage on the trial: the two tested sizes keep their rule, a small position keeps a normal stop, and no trade loses more than $100", async () => {
  const { SB, apply } = await load(), c = saved(SB), z = (tmargin, tlev) => apply(c, { tmargin, tlev }).s.trial, stop = (m, l) => SB.trialRule(z(m, l)).minStop;
  assert.deepEqual([[200, 100], [100, 125], [400, 50], [50, 20], [5, 1], [1000, 125]].map(x => stop(...x)), [0.004, 0.007, 0.004, 0.007, 0.007, 0.0025]);
  assert.deepEqual([z(9999, 500).margin, z(9999, 500).lev, z(1, 0).margin, z(1, 0).lev], [1000, 125, 5, 1]);
  for (const m of [5, 50, 150, 200, 500, 1000]) for (const l of [1, 20, 33, 100, 125]) for (const d of [0.0025, 0.004, 0.007, 0.02, 0.05]) {
    const t = z(m, l), size = SB.trialRisk(t, 100, 100 - 100 * d) / d; assert.ok(size <= m * l + 0.1); assert.ok(size * (d + SB.TRIAL.fee) <= 100.1); }
});
test('the learning breakout: its switch and its two sizes change nothing else, and it only counts with the 30 minute breakout', async () => {
  const { SB, apply } = await load(), c = saved(SB), was = apply(c, {}); assert.equal(was.s.learn.on, false); assert.deepEqual(paths(was, apply(c, { learn: '1' })), ['s.learn.on']);
  const on = { ...c, s: SB.normSpec({ ...c.s, learn: { on: true } }) }, l = on.s.learn; assert.deepEqual([l.on, l.risk, l.floor], [true, 0.75, 30]);
  assert.deepEqual(paths(apply(on, {}), apply(on, { lrisk: '1.5' })), ['s.learn.risk']); assert.deepEqual(paths(apply(on, {}), apply(on, { lfloor: '20' })), ['s.learn.floor']); assert.deepEqual(paths(apply(on, {}), apply(on, { lcoins: 'other' })), ['s.learn.coins']); assert.deepEqual(paths(apply(on, {}), apply(on, { lvp: 'value' })), ['s.learn.vp']); assert.deepEqual(paths(apply(on, {}), apply(on, { lbox: '1' })), ['s.learn.box']); assert.deepEqual(paths(apply(on, {}), apply(on, { lentry: 'both' })), ['s.learn.entry']); assert.deepEqual(paths(apply(on, {}), apply(on, { lfake: '1' })), ['s.learn.fake']); assert.equal(SB.normSpec({ ...on.s, learn: { on: true, entry: 'x' } }).learn.entry, 'now'); assert.equal(SB.normSpec({ entry: { type: 'cross' }, learn: { on: true } }).learn.on, false);
});
test('the page really has the helpers that its bot texts use', () => { const h = fs.readFileSync(path.join(__dirname, '../public/index.html'), 'utf8'), out = h.match(/\nreturn \{(\w+(?:,\w+){20,})\};\n\}\)\(\);/)[1].split(','); for (const n of new Set([...(src + fs.readFileSync(path.join(__dirname, '../onboard/server-bot.js'), 'utf8')).matchAll(/\bSB\.(\w+)/g)].map(m => m[1]))) assert.ok(out.includes(n), n); });
