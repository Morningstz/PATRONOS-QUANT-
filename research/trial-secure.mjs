// Ways to secure a profit earlier on the Day Trade Trial, at the size in use since Dec 27 2026 ($200 x 125, at most $100 lost, one coin at a time, 10 losses a day).
// Every entry of the bot is kept; only the way out changes. Stops move on closed 1 minute candles and count from the next one, as the bot does it. Fees 0.10% a trade.
// Data: node research/fetch-1m.mjs 1545609600000 1798156800000      node research/trial-secure.mjs      writes trial-secure-results.md
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { trialBest } from '../bot/trial.mjs';
import { TRIAL, trialRisk, trialRule } from '../bot/spec.mjs';
import { nyDay } from '../bot/engine.mjs';
const MID = 1671840000000, WARM = 45 * 864e5, COINS = TRIAL.coins, Z = { usd: 100, margin: 200, lev: 125, rr: 4, trail: true }, FEE = TRIAL.fee, MAX = 30 * 1440;
/* tr: [[profit reached, share of the best profit kept], ...], the last step reached counts; lock: [profit reached, profit the stop is moved to];
   part: [profit, share closed there]; tp: all closed there. Profits are shares of the price. */
const NOW = [[0.02, 0.4]], V = [{ g: 'now', name: 'Now: trailing from 2%, keeps 40%', tr: NOW }], pc = x => +(x * 100).toFixed(2) + '%';
for (const f of [0.005, 0.0075, 0.01, 0.0125, 0.015, 0.02, 0.025, 0.03, 0.04]) for (const k of [0.3, 0.4, 0.5, 0.6, 0.7]) if (f !== 0.02 || k !== 0.4) V.push({ g: 'start', name: `Trailing from ${pc(f)}, keeps ${pc(k)}`, tr: [[f, k]] });
for (const f of [0.005, 0.0075, 0.01, 0.0125, 0.015]) for (const l of [0.001, 0.002, 0.004]) V.push({ g: 'lock', name: `At ${pc(f)} the stop goes to +${pc(l)}, then as now`, tr: NOW, lock: [f, l] });
for (const f of [0.005, 0.0075, 0.01, 0.0125, 0.015, 0.02]) for (const s of [0.25, 0.5, 0.75]) for (const be of [false, true]) V.push({ g: 'part', name: `${pc(s)} closed at ${pc(f)}${be ? ', stop to entry' : ', stop stays'}, rest as now`, tr: NOW, part: [f, s], ...(be ? { lock: [f, 0.001] } : {}) });
for (const f of [0.005, 0.0075, 0.01, 0.0125, 0.015, 0.02, 0.03, 0.04, 0.05]) V.push({ g: 'tp', name: `All closed at ${pc(f)}`, tp: f });
for (const [a, b] of [[0.01, 0.2], [0.01, 0.3], [0.0125, 0.3], [0.015, 0.2], [0.015, 0.3]]) V.push({ g: 'step', name: `Trailing keeps ${pc(b)} from ${pc(a)}, 40% from 2%`, tr: [[a, b], ...NOW] });
const read = (s, from, to) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
/* one trade with one way out. at(i) = [t, o, h, l, c] of minute i after the entry, or nothing at the end of the data. */
export function walk(p, v, at) {
  const d = p.dir, e = p.entry; let sl = p.sl0, best = 0, took = 0, x = null, c, last = null;
  for (let i = 1; i <= MAX && (c = at(i)); i++) {
    last = c; const hi = d > 0 ? c[2] - e : e - c[3], lo = d > 0 ? c[3] : c[2];
    if ((c[1] - sl) * d <= 0) { x = c[1]; break; }
    if ((lo - sl) * d <= 0) { x = sl; break; }
    if (v.tp && hi >= v.tp * e) { x = e * (1 + d * v.tp); break; }
    if (v.part && !took && hi >= v.part[0] * e) took = 1;
    if (hi > best) best = hi;
    let s = null; const up = q => { if (s == null || (q - s) * d > 0) s = q; };
    if (v.lock && best >= v.lock[0] * e) up(e * (1 + d * v.lock[1]));
    const st = v.tr && v.tr.filter(q => best >= q[0] * e).pop(); if (st) up(e + d * best * st[1]);
    if (s != null && (s - sl) * d > 0) { if ((c[4] - s) * d > 0) sl = s; else { x = c[4]; break; } } // already back through the new stop: out at the close
  }
  if (x == null) x = last ? last[4] : e;
  const w = took ? v.part[1] : 0, r = ((w ? w * v.part[0] * e : 0) + (1 - w) * (x - e) * d - FEE * e) / p.R;
  return { t: last ? last[0] : p.openT, R: r, best: best / e };
}
export { V, Z };
if (!isMainThread && workerData?.coin) {
  const { coin, half, best } = workerData;
  if (!best) parentPort.postMessage(agg(read(coin, 0, Infinity), 9e5));
  else {
    // the bot's own code, with one change: a filled entry is written down and skipped, so no entry is hidden behind an open position
    const src = readFileSync(new URL('../bot/trial.mjs', import.meta.url), 'utf8').replaceAll("from './", `from '${new URL('../bot/', import.meta.url).href}`), cut = "          ev('fill', c,"; if (src.split(cut).length !== 2) throw new Error('trial.mjs changed');
    const { stepTrial } = await import('data:text/javascript;base64,' + Buffer.from(src.replace(cut, '          if (G.grab) { G.grab(pos); pos = null; order = null; continue; }\n' + cut)).toString('base64'));
    const m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, 9e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200, got = [], at = new Map(m1.map((c, i) => [c.t, i]));
    stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, { ...trialRule(Z), losses: 1e9, trades: 1e9, grab: p => got.push(p) });
    const rows = m1.map(c => [c.t, c.o, c.h, c.l, c.c]);
    parentPort.postMessage(V.map(v => got.map(p => { const i = at.get(p.openT), r = walk(p, v, k => rows[i + k]); return { sym: coin, o: p.openT, t: r.t, R: r.R, best: r.best, e: p.entry, s: p.sl0 }; })));
  }
} else if (isMainThread && process.argv[1]?.endsWith('trial-secure.mjs')) {
  const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d, resourceLimits: { maxOldGenerationSizeMb: 3500 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ coin: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))]));
  for (const c of m15.BTC) { const t = c.t + 9e5, h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(t / 9e5, trialBest(h, t)); }
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half, best }))), all = V.map(() => []);
  await Promise.all([0, 1, 2].map(async () => { let j; while ((j = jobs.shift())) (await run(j)).forEach((ts, i) => all[i].push(...ts)); }));
  const limited = ts => { let busy = null; const out = [], day = {}; for (const t of [...ts].sort((a, b) => a.o - b.o)) { if (busy && busy.t >= t.o) continue; if (busy) { const d = day[nyDay(busy.t)] ||= { n: 0, l: 0 }; d.n++; if (busy.R < -0.5) d.l++; busy = null; } const d = day[nyDay(t.o)]; if (d && (d.l >= 10 || d.n >= TRIAL.trades)) continue; busy = t; out.push(t); } return out; };
  const st = ts => {
    const m = {}; let net = 0, pk = 0, dd = 0, row = 0, worst = 0;
    const v = ts.map(t => { const x = trialRisk(Z, t.e, t.s) * t.R, k = new Date(t.t).toISOString().slice(0, 7); net += x; pk = Math.max(pk, net); dd = Math.max(dd, pk - net); row = x < -5 ? row + 1 : 0; worst = Math.max(worst, row); m[k] = (m[k] || 0) + x; return x; });
    const near = v.filter((x, i) => ts[i].best >= 0.0075), avg = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
    return { n: v.length, net: Math.round(net / 48), won: Math.round(100 * v.filter(x => x > 5).length / v.length), w: avg(v.filter(x => x > 5)), l: avg(v.filter(x => x < -5)), back: near.length ? Math.round(100 * near.filter(x => x < -5).length / near.length) : 0, up: Object.values(m).filter(x => x > 0).length, dd: Math.round(dd), row: worst, top: Math.round([...v].sort((a, b) => b - a).slice(0, 10).reduce((a, b) => a + b, 0) / 48) };
  };
  const $ = v => (v < 0 ? '-$' : '+$') + Math.abs(v).toLocaleString('en-US'), res = V.map((v, i) => { const ts = limited(all[i]); return { v, a: st(ts.filter(t => t.t < MID)), b: st(ts.filter(t => t.t >= MID)) }; });
  const md = ['# Securing a profit earlier on the Day Trade Trial', '', `$200 x 125, at most $100 lost, one coin, 24 hours, after fees. ${V.length} versions; first half 2018-22 / second half 2022-26. "Given back" = trades that were 0.75% or more in profit and still closed at a loss.`];
  for (const [g, h] of [['now', 'Today'], ['start', 'Trailing that starts at another profit or keeps another share'], ['step', 'Trailing in two steps'], ['lock', 'Stop to a small profit first'], ['part', 'Part closed early'], ['tp', 'Fixed target']]) md.push('', `## ${h}`, '', '| Way out | $ a month | Won | Average win / loss | Given back | Trades | Months up of 49 | Deepest drop | Losses in a row | Without the 10 best trades |', '|---|---|---|---|---|---|---|---|---|---|', ...res.filter(r => r.v.g === g).map(({ v, a, b }) => `| ${v.name} | ${$(a.net)} / ${$(b.net)} | ${a.won}% / ${b.won}% | ${$(b.w)} / ${$(b.l)} | ${a.back}% / ${b.back}% | ${a.n} / ${b.n} | ${a.up} / ${b.up} | $${a.dd.toLocaleString('en-US')} / $${b.dd.toLocaleString('en-US')} | ${a.row} / ${b.row} | ${$(a.net - a.top)} / ${$(b.net - b.top)} |`));
  writeFileSync(new URL('./trial-secure-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
