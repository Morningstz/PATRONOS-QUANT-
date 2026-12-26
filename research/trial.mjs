// Patronos Day Trade Trial over 8 years of 1 minute candles, with the code the 24/7 bot runs (bot/trial.mjs).
//   node research/fetch-1m.mjs 1545609600000 1798156800000   (once)      node research/trial.mjs, then node research/trial-report.mjs
// 0.10% cost per trade (in and out), one position per coin, entry at the close of the candle that touched the gap, as the bot does it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepTrial } from '../bot/trial.mjs';
import { TRIAL } from '../bot/spec.mjs';
import { nyMinutes } from '../bot/engine.mjs';
const COINS = TRIAL.coins, MID = 1671840000000, ny = {}, nyM = t => { const h = Math.floor(t / 36e5); return (ny[h] ??= nyMinutes(h * 36e5)) + (t / 6e4) % 60; };
const HOURS = { any: null, ny: t => { const m = nyM(t), w = new Date(t).getUTCDay(); return m >= 570 && m < 960 && w > 0 && w < 6; }, open: t => { const m = nyM(t), w = new Date(t).getUTCDay(); return m >= 570 && m < 690 && w > 0 && w < 6; } };
export const VARIANTS = []; for (const minStop of [0.0025, 0.004, 0.006, 0.007, 0.008]) for (const exit of ['levels', '3R', '4R']) for (const be of [true, false]) for (const hours of ['any', 'open']) VARIANTS.push({ minStop, exit, be, hours });
const load = (s, from, to) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
const WARM = 45 * 864e5;
if (!isMainThread) { // one coin, one half of the 8 years; the second half starts 45 days early so the 1 day chart has a direction
  const { coin, half, variants } = workerData, m1 = load(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, 9e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, res = {}, seen = {}, i0 = half ? m1.findIndex(c => c.t >= MID) : 200;
  for (const v of variants) {
    const M = seen[v.minStop] ??= new Map(), G = { ...TRIAL, ...v, hoursOk: HOURS[v.hours], find: (t, f) => { if (!M.has(t)) M.set(t, f()); return M.get(t); } };
    const r = stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: v.exit === '3R' ? 3 : 4 }, G);
    res[JSON.stringify(v)] = r.closed.map(t => ({ t: t.t, o: t.opened, R: t.R, c: 0.001 * t.entry / Math.abs(t.entry - t.sl0), w: t.why, d: t.dir, e: t.entry, x: t.exit, s: t.sl0 }));
  }
  parentPort.postMessage({ coin, half, res });
} else if (process.argv[1].endsWith('trial.mjs')) {
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half, variants: VARIANTS }))), t0 = Date.now(), all = {};
  await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: j, resourceLimits: { maxOldGenerationSizeMb: 2600 } }); w.on('error', no); w.on('message', m => { const a = all[m.coin] ??= {}; for (const k in m.res) (a[k] ??= []).push(...m.res[k]); console.log(m.coin, m.half ? '2022-26' : '2018-22', ((Date.now() - t0) / 1000).toFixed(0) + 's'); w.terminate().then(ok); }); }); }));
  writeFileSync(new URL('./data/trial-all.json', import.meta.url), JSON.stringify(all));
}
