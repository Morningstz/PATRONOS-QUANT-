// The rules the Day Trade Trial runs since Dec 27 2026 (TRIAL_FULL: all of the transcripts together, 24 hours), over 8 years of 1 minute candles with the bot's own code.
// Data: node research/fetch-1m.mjs 1545609600000 1798156800000      node research/trial-full.mjs      writes trial-full-results.md and trial.json (the numbers in the app)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepTrial, trialBest } from '../bot/trial.mjs';
import { TRIAL, trialOf, trialRisk, trialRule } from '../bot/spec.mjs';
import { nyDay } from '../bot/engine.mjs';
const MID = 1671840000000, WARM = 45 * 864e5, COINS = TRIAL.coins, SETS = TRIAL.sizes.flatMap(z => [4, 3].map(rr => ({ usd: 100, ...z, rr }))).concat([0, 1, 2].flatMap(often => TRIAL.sizes.map(z => ({ usd: 100, ...z, rr: 4, trail: true, often }))), TRIAL.sizes.map(z => ({ usd: 100, ...z, rr: 4, trail: true, often: 2, month: true })), [1, 2, 3].flatMap(chase => [false, true].map(month => ({ ...TRIAL.sizes[TRIAL.sizes.length - 1], rr: 4, trail: true, often: 2, month, chase })))).flatMap(z => z.chase ? [z, { ...z, one: true }, { ...z, gap: 15 }, { ...z, one: true, gap: 15 }, { ...z, gap: 15, box: true }, { ...z, one: true, gap: 15, box: true }] : [z]).filter(z => !process.env.ONE || z.one && !z.gap).filter(z => !process.env.GAP || z.gap && !z.box).filter(z => !process.env.BOX || z.box).filter(z => !process.env.CHASE || z.chase === +process.env.CHASE);
const bin = (f, u = new URL(`./data/${f}-1m.bin`, import.meta.url)) => { const b = readFileSync(u); return new Float64Array(b.buffer, b.byteOffset, b.length / 8); }; // LONG=1: research/data/long holds the years before data/
const read = (s, from, to) => { const out = []; let last = 0; for (const f of [...(process.env.LONG ? [bin('long/' + s)] : []), bin(s)]) for (let i = 0; i < f.length; i += 6) if (f[i] >= Math.max(from, 1545609600000) && f[i] < to && f[i] > last) out.push({ t: last = f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
if (!isMainThread) {
  const { coin, half, best } = workerData;
  if (!best) parentPort.postMessage(agg(read(coin, 0, Infinity), 9e5));
  else {
    const m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, 9e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200;
    const one = z => stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: z.rr, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, { ...trialRule(trialOf(z, coin)), losses: 1e9, trades: 1e9 }).closed.map(t => ({ sym: coin, t: t.t, o: t.opened, R: t.R, e: t.entry, s: t.sl0, d: t.dir }));
    parentPort.postMessage(SETS.map(one));
  }
} else {
  const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d, resourceLimits: { maxOldGenerationSizeMb: 2600 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ coin: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))]));
  for (const c of m15.BTC) { const t = c.t + 9e5, h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(t / 9e5, trialBest(h, t)); }
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half, best }))), all = SETS.map(() => []);
  await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) (await run(j)).forEach((ts, i) => all[i].push(...ts)); }));
  // the bot's own limits over the four coins
  const limited = (ts, maxOpen, losses, one) => {
    const open = [], out = [], day = {};
    for (const t of [...ts].sort((a, b) => a.o - b.o)) {
      for (let i = open.length; i--;) if (open[i].t <= t.o) { const x = open.splice(i, 1)[0], d = day[nyDay(x.t)] ||= { n: 0, l: 0 }; d.n++; if (x.R < -0.5) d.l++; }
      const d = day[nyDay(t.o)]; if (open.length >= maxOpen || (one && open.some(x => x.d !== t.d)) || (d && (d.l >= losses || d.n >= TRIAL.trades))) continue; open.push(t); out.push(t);
    }
    return out; };
  const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 0;
  const st = (ts, z) => {
    const m = {}; let net = 0, gross = 0, pk = 0, dd = 0, row = 0, worst = 0;
    const v = [...ts].sort((a, b) => a.t - b.t).map(t => { const r = trialRisk(trialOf(z, t.sym), t.e, t.s), v = r * t.R, fee = r * TRIAL.fee * t.e / Math.abs(t.e - t.s), k = new Date(t.t).toISOString().slice(0, 7); net += v; gross += v + fee; pk = Math.max(pk, net); dd = Math.max(dd, pk - net); row = v < 0 ? row + 1 : 0; worst = Math.max(worst, row); m[k] = (m[k] || 0) + v; return { v, fee, R: t.R }; });
    const pc = f => Math.round(100 * v.filter(f).length / v.length), months = Object.values(m);
    return { n: v.length, net: Math.round(net / 48), gross: Math.round(gross / 48), fee: +mid(v.map(x => x.fee)).toFixed(1), won: pc(x => x.R > 0.3), be: pc(x => Math.abs(x.R) <= 0.3), win: Math.round(mid(v.filter(x => x.R > 0.3).map(x => x.v))), loss: Math.round(mid(v.filter(x => x.R < -0.3).map(x => x.v))), up: months.filter(x => x > 0).length, months: months.length, dd: Math.round(dd), row: worst, low: Math.round(Math.min(...months)) }; };
  const $ = v => (v < 0 ? '-$' : '+$') + Math.abs(v).toLocaleString('en-US'), out = {};
  const md = ['# The Day Trade Trial with all of the transcript rules, 24 hours', '', 'At most $100 lost unless the row says otherwise, fees 0.10% a trade. Per month over 48 months.', '', '| Size, first target, limits | Years | A month | Before fees | Trades | Won / at entry | Months up | Deepest drop | Worst month | Losses in a row |', '|---|---|---|---|---|---|---|---|---|---|'];
  SETS.forEach((z, i) => { for (const [mo, lo] of z.often ? [[4, 10], [1, 10]] : [[TRIAL.maxOpen, TRIAL.losses], [1, 10]]) {
    const ts = limited(all[i], mo, lo, z.one), a = st(ts.filter(t => t.t < MID), z), b = st(ts.filter(t => t.t >= MID), z); if (mo > 1) out[`${z.margin}x${z.lev}${z.altLev ? 'x' + z.altLev : ''}-${z.trail ? 'trail' : z.rr}${z.often ? '-o' + z.often : ''}${z.month ? '-m' : ''}${z.chase ? '-c' + z.chase : ''}${z.one ? '-1d' : ''}${z.gap ? '-g15' : ''}${z.box ? '-box' : ''}`] = { last4: b, first4: a, ...(z.often ? { losses: lo, open: mo } : {}) };
    for (const [y, x] of [['2018-22', a], ['2022-26', b]]) md.push(`| $${z.margin} x ${z.lev}${z.altLev ? ' / ' + z.altLev + ', at most $' + z.usd + ' lost' : ''}, ${z.trail ? 'trailing stop' : '1:' + z.rr}${['', ', weak breaks too', ', weak breaks too, no 15m level'][z.often || 0]}${z.month ? ', 30-day direction' : ''}${['', ', in steps', ', 1:3 locked at 1:4', ', in steps from 1:1.5'][z.chase || 0]}${z.one ? ', one direction' : ''}${z.gap ? ', 15m gap' : ''}${z.box ? ', after sweep and break' : ''}, ${mo} coin${mo > 1 ? 's' : ''}, ${lo} losses a day | ${y} | ${$(x.net)} | ${$(x.gross)} | ${x.n} | ${x.won}% / ${x.be}% | ${x.up} of ${x.months} | $${x.dd.toLocaleString('en-US')} | ${$(x.low)} | ${x.row} |`); } });
  const old = f => readFileSync(new URL(f, import.meta.url), 'utf8'); // CHASE=n or ONE=1 or GAP=1 or BOX=1: only those rows, added to the files as they are
  if (process.env.CHASE || process.env.ONE || process.env.GAP || process.env.BOX) { writeFileSync(new URL('./trial-full-results.md', import.meta.url), old('./trial-full-results.md') + md.slice(6).join('\n') + '\n'); writeFileSync(new URL('./trial.json', import.meta.url), JSON.stringify({ ...JSON.parse(old('./trial.json')), ...out }) + '\n'); console.log(md.join('\n')); process.exit(0); }
  writeFileSync(new URL('./trial-full-results.md', import.meta.url), md.join('\n') + '\n'); writeFileSync(new URL('./trial.json', import.meta.url), JSON.stringify(out) + '\n'); console.log(md.join('\n'));
}
