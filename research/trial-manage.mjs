// How the trade is managed after the entry: stop that stays, stop to entry after a close beyond the move, 1:4 all at once, or half at 1:4 and let the rest run.
// Same entries, size ($200 x 100, at most $100 lost) and limits as the live trial. Data: node research/fetch-1m.mjs 1545609600000 1798156800000
//   node research/trial-manage.mjs      writes research/trial-manage-results.md
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepTrial } from '../bot/trial.mjs';
import { TRIAL, trialRisk } from '../bot/spec.mjs';
import { nyMinutes, nyDay } from '../bot/engine.mjs';
const MID = 1671840000000, WARM = 45 * 864e5, COINS = TRIAL.coins, ny = {}, nyM = t => { const h = Math.floor(t / 36e5); return (ny[h] ??= nyMinutes(h * 36e5)) + (t / 6e4) % 60; };
const OPEN = t => { const m = nyM(t), w = new Date(t).getUTCDay(); return m >= 570 && m < 690 && w > 0 && w < 6; };
const MAN = { 'all at 1:4, stop stays (live)': { be: false }, 'all at 1:4, stop to entry after a close beyond the move': { be: true },
  'half at 1:4, rest behind each new 1m gap, stop to entry': { be: true, exit: 'run', part: 1, trail: 'gap' }, 'half at 1:4, rest until 15m RSI 70/30, stop to entry': { be: true, exit: 'run', part: 1, trail: 'rsi' },
  'nothing at 1:4, all behind each new 1m gap, stop to entry': { be: true, exit: 'run', part: 0, trail: 'gap' }, 'half at 1:4, rest until 15m RSI 70/30, stop stays until 1:4': { be: false, exit: 'run', part: 1, trail: 'rsi' } };
const load = (s, from, to) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
if (!isMainThread) {
  const { coin, half } = workerData, m1 = load(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, 9e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, res = {}, M = new Map(), i0 = half ? m1.findIndex(c => c.t >= MID) : 200;
  for (const hours of ['any', 'open']) for (const k in MAN) {
    const G = { ...TRIAL, ...MAN[k], hoursOk: hours === 'open' ? OPEN : null, find: (t, f) => { if (!M.has(t)) M.set(t, f()); return M.get(t); } };
    res[hours + '|' + k] = stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4 }, G).closed.map(t => ({ t: t.t, o: t.opened, R: t.R, e: t.entry, s: t.sl0 }));
  }
  parentPort.postMessage({ coin, res });
} else {
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half }))), all = {}, t0 = Date.now();
  await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: j, resourceLimits: { maxOldGenerationSizeMb: 2600 } }); w.on('error', no); w.on('message', m => { for (const k in m.res) ((all[k] ??= {})[m.coin] ??= []).push(...m.res[k]); console.log(m.coin, ((Date.now() - t0) / 1000).toFixed(0) + 's'); w.terminate().then(ok); }); }); }));
  const Z = { usd: 100, margin: 200, lev: 100 }, usd = v => (v < 0 ? '-$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  const limited = by => { const open = [], out = [], day = {}; for (const t of COINS.flatMap(c => by[c]).sort((a, b) => a.o - b.o)) {
    for (let i = open.length; i--;) if (open[i].t <= t.o) { const x = open.splice(i, 1)[0], d = day[nyDay(x.t)] ||= { n: 0, l: 0 }; d.n++; if (x.R < -0.5) d.l++; }
    const d = day[nyDay(t.o)]; if (open.length >= TRIAL.maxOpen || (d && (d.l >= TRIAL.losses || d.n >= TRIAL.trades))) continue; open.push(t); out.push(t); } return out; };
  const st = ts => { let net = 0, gross = 0, win = 0, w = 0, be = 0, loss = 0, l = 0, max = 0, big = 0; const m = {}; for (const t of ts) { const r = trialRisk(Z, t.e, t.s), v = r * t.R, fee = r * TRIAL.fee * t.e / Math.abs(t.e - t.s); net += v; gross += v + fee; max = Math.max(max, v); const k = new Date(t.t).toISOString().slice(0, 7); m[k] = (m[k] || 0) + v; if (t.R > 0.3) { w++; win += v; if (t.R > 5) big++; } else if (t.R < -0.5) { l++; loss += v; } else be++; }
    const n = ts.length; return { n, net: net / 48, gross: gross / 48, per: net / n, w: 100 * w / n, be: 100 * be / n, l: 100 * l / n, win: win / w, loss: loss / l, max, big, up: Object.values(m).filter(x => x > 0).length, of: Object.keys(m).length }; };
  const md = ['# Managing the trade after the entry, 8 years of 1 minute candles', '', '$200 x 100, at most $100 lost, 0.4% smallest stop, 0.10% fees a trade, at most 2 positions and 3 losses a day. Per month over 48 months. "At entry" = closed between -0.5R and +0.3R.', ''];
  for (const [h, name] of [['any', '24 hours'], ['open', 'New York 9:30-11:30']]) { md.push(`## ${name}`, '', '| Management | 2018-22 a month | 2022-26 a month | % of $5,000 | before fees | trades | $ a trade | won / at entry / lost | average win / loss | best trade | above 5R | months up |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const k in MAN) { const ts = limited(all[h + '|' + k]), a = st(ts.filter(t => t.t < MID)), b = st(ts.filter(t => t.t >= MID)); md.push(`| ${k} | ${usd(a.net)} | ${usd(b.net)} | ${(b.net / 50).toFixed(1)}% | ${usd(b.gross)} | ${b.n} | ${b.per.toFixed(2)} | ${b.w.toFixed(0)}% / ${b.be.toFixed(0)}% / ${b.l.toFixed(0)}% | ${usd(b.win)} / ${usd(b.loss)} | ${usd(b.max)} | ${b.big} | ${b.up} of ${b.of} |`); } md.push(''); }
  writeFileSync(new URL('./trial-manage-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
