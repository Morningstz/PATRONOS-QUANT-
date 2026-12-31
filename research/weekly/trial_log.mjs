// The Day Trade Trial as James runs it (Dec 31 2026), its trades 2023-26 in dollars, for both.py. Needs research/data/*-1m.bin (node research/fetch-1m.mjs 1667260800000 <now>). The bot's own code.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepTrial, trialBest } from '../../bot/trial.mjs';
import { TRIAL, trialOf, trialRisk, trialRule } from '../../bot/spec.mjs';
import { nyDay } from '../../bot/engine.mjs';
const Z = { on: true, usd: 150, margin: 200, lev: 125, altLev: 50, rr: 4, trail: true, often: 2, chase: 1, one: true, gap: 15, month: false, losses: 10, maxOpen: 4 }, COINS = TRIAL.coins, M15 = 9e5;
const read = s => { const b = readFileSync(new URL(`../data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
if (!isMainThread) { const { coin, best } = workerData, m1 = read(coin), m15 = agg(m1, M15); if (!best) parentPort.postMessage(m15);
  else { const tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, G = { ...trialRule(trialOf(Z, coin)), losses: 1e9, trades: 1e9 };
    parentPort.postMessage(stepTrial(m1, tf, { engine: 'trial', lastT: m1[45 * 1440].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / M15)) }, G).closed.map(t => ({ s: coin, o: t.opened, t: t.t, d: t.dir, R: t.R, usd: trialRisk(trialOf(Z, coin), t.entry, t.sl0) * t.R }))); }
} else { const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d, resourceLimits: { maxOldGenerationSizeMb: 2600 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ coin: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))]));
  for (const c of m15.BTC) { const h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(c.t / M15 + 1, trialBest(h, c.t + M15)); }
  const all = (await Promise.all(COINS.map(coin => run({ coin, best })))).flat().sort((a, b) => a.o - b.o), open = [], out = [], day = {};
  for (const t of all) { for (let i = open.length; i--;) if (open[i].t <= t.o) { const x = open.splice(i, 1)[0], d = day[nyDay(x.t)] ||= { n: 0, l: 0 }; d.n++; if (x.R < -.5) d.l++; } const d = day[nyDay(t.o)]; if (open.length >= 4 || open.some(x => x.d !== t.d) || d && (d.l >= 10 || d.n >= TRIAL.trades)) continue; open.push(t); out.push(t); }
  writeFileSync(new URL('../data/trial-log.json', import.meta.url), JSON.stringify(out)); const n = (out.at(-1).t - out[0].o) / 864e5, s = out.reduce((a, t) => a + t.usd, 0); console.log(out.length, 'trades', (out.length / n).toFixed(2), 'a day', (s / n * 30.44).toFixed(0), '$ a month'); }
