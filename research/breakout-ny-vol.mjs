// The chosen Breakout (New York open, half out at 1:4, the rest behind 30m swings, $100 x 125, at most $100 at the stop) with and without the
// "lively market" filter, with the bot's own code, on both halves of the 1m files. Main coins only.      node research/breakout-ny-vol.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, applyPreset, normSpec, stepBreakout } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], MID = 1671840000000;
const V = { 'New York, half runs on, lively only': [true, 'ny', 1], 'New York, half runs on, no filter': [false, 'ny', 1], 'New York, all at 1:4, lively only': [true, 'ny', 0], 'New York, all at 1:4, no filter': [false, 'ny', 0], 'London + New York, all at 1:4, no filter (saved before)': [false, 'ln', 0], 'London + New York, half runs on, no filter': [false, 'ln', 1] };
const LN = { hours: 'sessions', sessions: ['london', 'newyork'], custom: { on: true, from: 660, to: 870 }, days: 'week' };
if (!isMainThread) {
  const b = readFileSync(new URL(`./data/${workerData}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), cs = []; let k;
  for (let i = 0; i < f.length; i += 6) {
    const t = Math.floor(f[i] / 3e5) * 3e5;
    if (!k || k.t !== t) cs.push(k = { t, o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] });
    else { k.h = Math.max(k.h, f[i + 2]); k.l = Math.min(k.l, f[i + 3]); k.c = f[i + 4]; k.v += f[i + 5]; }
  }
  const m30 = aggregateTf(cs, 3e5, 18e5), out = {};
  for (const n in V) {
    const [vol, h, run] = V[n], s = normSpec({ ...applyPreset({}, 'ny'), size: { cap: 100 }, vol: { on: vol }, ...(h === 'ln' ? LN : {}), ...(run ? { mng: { run: 1 } } : {}) });
    const r = stepBreakout(cs, m30, { engine: 'breakout', lastT: cs[0].t, pos: null }, s, { marginUsd: 100, lev: 125, canOpen: true });
    out[n] = r.closed.map(t => ({ t: t.t, v: t.pnl - (t.dir > 0 ? 1e-4 * (t.t - t.opened) / 288e5 * Math.min(12500, 100 * t.entry / Math.abs(t.entry - t.sl0)) : 0) }));
  }
  parentPort.postMessage(out);
} else {
  const all = await Promise.all(COINS.map(c => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: c }); w.on('message', ok); w.on('error', no); })));
  const $ = v => (v < 0 ? '-$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  const md = ['# Chosen Breakout with and without the lively filter', '', '$100 x 125, at most $100 at the stop, 0.10% cost, funding on longs, BTC ETH SOL XRP, without the 4h trend.', '', '| Version | Years | Trades a week | Won | Profit | A month | Deepest drop | Worst month | Losses in a row |', '|---|---|---|---|---|---|---|---|---|'];
  for (const n in V) for (const h of [false, true]) {
    const ts = all.flatMap(a => a[n]).filter(t => (t.t >= MID) === h).sort((a, b) => a.t - b.t); let e = 0, p = 0, d = 0, r = 0, w = 0; const m = {};
    for (const t of ts) { e += t.v; p = Math.max(p, e); d = Math.max(d, p - e); r = t.v < 0 ? r + 1 : 0; w = Math.max(w, r); const q = new Date(t.t).toISOString().slice(0, 7); m[q] = (m[q] || 0) + t.v; }
    md.push(`| ${n} | ${h ? '2022-26' : '2018-22'} | ${(ts.length / 208.7).toFixed(1)} | ${(100 * ts.filter(t => t.v > 0).length / ts.length).toFixed(0)}% | ${$(e)} | ${$(e / 48)} | $${Math.round(d)} | ${$(Math.min(...Object.values(m)))} | ${w} |`);
  }
  writeFileSync(new URL('./breakout-ny-vol-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
