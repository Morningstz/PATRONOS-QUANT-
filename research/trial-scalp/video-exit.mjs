// James, Dec 31 2026: "Pelajari dan tiru cara trailing stop nya", a screen recording of a post with an exit rule for spot tokens:
// sell half at +60%, then stop to the entry, the rest at +150% or 25% under the high, hard stop -30%, closed after 6 hours when still within 10%.
// The live Trial (15m gap) with that way out. node research/trial-scalp/video-exit.mjs [names, split by ;]   B=1: BNB LTC ADA LINK
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { TRIAL, trialOf, trialRisk, trialRule } from '../../bot/spec.mjs';
import { nyDay } from '../../bot/engine.mjs';
const BOT = new URL('../../bot/', import.meta.url).href, M15 = 9e5, MID = 1671840000000, WARM = 45 * 864e5;
const COINS = process.env.B ? ['BNB', 'LTC', 'ADA', 'LINK'] : TRIAL.coins, SZ = c => ({ BNB: 'BTC', LTC: 'ETH', ADA: 'SOL', LINK: 'XRP' })[c] || c;
const Z = { ...TRIAL.sizes[TRIAL.sizes.length - 1], rr: 4, trail: true, often: 2, chase: 1, gap: 15 };
/* all in shares of what the post calls 100%. unit R: the first stop stands for the post's 30%, so +60% = 2R, +150% = 5R. unit margin: percent of the margin, as a futures app shows it. */
const P = { unit: 'R', tp1: .6, half: 1, tp2: 1.5, drop: .25, hrs: 6, flat: .1 }, X = o => ({ trail: { vid: { ...P, ...o } } });
const S = [[3, .2], [6, 3], [8, 4]], ST = o => ({ trail: { r: 1, from: 8, keep: .3, days: 30, steps: S, ...o } });
export const V = { live: {}, post: X(), 'post, percent of margin': X({ unit: 'margin' }), 'post, no time stop': X({ hrs: 0 }), 'post, no target': X({ tp2: 1e9 }), 'post, no time stop or target': X({ hrs: 0, tp2: 1e9 }),
  'trail only': X({ half: 0, hrs: 0, tp2: 1e9 }), 'trail only, wider 40%': X({ half: 0, hrs: 0, tp2: 1e9, drop: .4 }), 'twice as far (4R, 10R)': X({ tp1: 1.2, tp2: 3, hrs: 0 }), 'twice as far, no target': X({ tp1: 1.2, tp2: 1e9, hrs: 0 }),
  'live + time stop': ST({ flat: [6, 1 / 3] }), 'live + half at 2R': ST({ half2: 2 }), 'live + half at 3R': ST({ half2: 3 }) };
const NAMES = process.argv[2] ? process.argv[2].split(';') : Object.keys(V);
const read = (s, from, to) => { const b = readFileSync(new URL(`../data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
const idx = (h, len, t) => { let lo = 0, hi = h.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h[m].t + len <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
if (!isMainThread) {
  const { coin, half, best, file } = workerData;
  if (!best) parentPort.postMessage(agg(read(coin, 0, Infinity), M15));
  else {
    const { stepTrial } = await import(file), m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, M15), m5 = agg(m1, 3e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200;
    const fix = v => v.trail?.vid?.unit !== 'margin' ? null : s => { const R = s.entry * .3 / trialOf(Z, SZ(coin)).lev; return { ...s, R, sl: s.entry - s.dir * R }; };
    parentPort.postMessage(NAMES.map(n => { const v = V[n], g = trialRule(trialOf(Z, SZ(coin))), G = { ...g, losses: 1e9, trades: 1e9, lev: trialOf(Z, SZ(coin)).lev, fix: fix(v), ...(v.trail ? { trail: v.trail } : {}), ...(fix(v) ? { minStop: 0 } : {}) };
      return stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, G).closed.map(t => ({ sym: coin, t: t.t, o: t.opened, R: t.R, e: t.entry, s: t.sl0, d: t.dir })); }));
  }
} else {
  let src = readFileSync(new URL('../../bot/trial.mjs', import.meta.url), 'utf8'); const put = (a, b) => { if (src.split(a).length !== 2) throw new Error('hook ' + a); src = src.replace(a, b); };
  put("from './engine.mjs'", `from '${BOT}engine.mjs'`); put("from './spec.mjs'", `from '${BOT}spec.mjs'`);
  put('    if (!s || used.includes(s.key)) continue;', '    if (s && G.fix) s = G.fix(s, cx);\n    if (!s || used.includes(s.key)) continue;'); put('    const s = G.gap ?', '    let s = G.gap ?');
  put('      else if (pos.trail) {', `      else if (pos.trail?.vid) {
        const W = pos.trail.vid, U = W.unit === 'R' ? pos.R / .3 : pos.entry / G.lev, first = pos.lim && c.t <= pos.openT, up = first ? (c.c - pos.entry) * d : d > 0 ? c.h - pos.entry : pos.entry - c.l; pos.best = Math.max(pos.best || 0, up);
        if (!pos.on && up >= W.tp1 * U) { pos.on = pos.be = true; pos.sl = pos.entry; if (W.half) pos.took = { pct: 50, at: W.tp1 * U / pos.R }; }
        if (pos.on && up >= W.tp2 * U) { px = pos.entry + d * W.tp2 * U; why = 'Take profit'; }
        else if (pos.on) { const q = pos.entry + d * (pos.best - W.drop * (U + pos.best)); if ((q - pos.sl) * d > 0) { if ((c.c - q) * d <= 0) { px = c.c; why = 'Trailing stop'; } else pos.sl = q; } }
        else if (W.hrs && now - pos.openT >= W.hrs * 36e5 && Math.abs(c.c - pos.entry) < W.flat * U) { px = c.c; why = 'Time exit'; }
        if (px == null && now - pos.openT >= 30 * D1) { px = c.c; why = 'Time exit'; }
      } else if (pos.trail) {
        if (pos.trail.half2 && !pos.took && !(pos.lim && c.t <= pos.openT) && hit(pos.entry + d * pos.trail.half2 * pos.R)) pos.took = { pct: 50, at: pos.trail.half2 };
        if (pos.trail.flat && !pos.be && now - pos.openT >= pos.trail.flat[0] * 36e5 && Math.abs(c.c - pos.entry) < pos.trail.flat[1] * pos.R) { px = c.c; why = 'Time exit'; }`);
  mkdirSync('/tmp/vidx', { recursive: true }); const file = `/tmp/vidx/trial-${process.pid}.mjs`; writeFileSync(file, src);
  const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { ...d, file }, argv: process.argv.slice(2), resourceLimits: { maxOldGenerationSizeMb: 2600 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ coin: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))])), { trialBest } = await import(file);
  for (const c of m15[COINS[0]]) { const t = c.t + M15, h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(t / 9e5, trialBest(h, t)); }
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half, best }))), all = NAMES.map(() => []);
  await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) (await run(j)).forEach((ts, i) => all[i].push(...ts)); }));
  // the bot's limits: 4 positions, one per coin, one direction (live since Dec 31 2026), 10 losses or trades a day
  const limited = ts => { const open = [], out = [], day = {}; for (const t of [...ts].sort((a, b) => a.o - b.o)) { for (let i = open.length; i--;) if (open[i].t <= t.o) { const x = open.splice(i, 1)[0], d = day[nyDay(x.t)] ||= { n: 0, l: 0 }; d.n++; if (x.R < -.5) d.l++; }
    const d = day[nyDay(t.o)]; if (open.length >= 4 || open.some(x => x.d !== t.d || x.sym === t.sym) || d && (d.l >= 10 || d.n >= TRIAL.trades)) continue; open.push(t); out.push(t); } return out; };
  const md = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 0, st = ts => { let net = 0, pk = 0, dd = 0, row = 0, worst = 0; const v = [...ts].sort((a, b) => a.t - b.t).map(t => { const x = trialRisk(trialOf(Z, SZ(t.sym)), t.e, t.s) * t.R; net += x; pk = Math.max(pk, net); dd = Math.max(dd, pk - net); row = x < 0 ? row + 1 : 0; worst = Math.max(worst, row); return x; }), top = [...v].sort((a, b) => b - a).slice(0, 10).reduce((a, x) => a + x, 0);
    return `${(net / 48).toFixed(0).padStart(6)} /mo | w/o best 10 ${((net - top) / 48).toFixed(0).padStart(6)} | ${(v.length / 1461).toFixed(2)}/day | stop ${(100 * md(ts.map(t => Math.abs(t.e - t.s) / t.e))).toFixed(2)}% | won ${(100 * ts.filter(t => t.R > .3).length / ts.length).toFixed(0)}% stopped ${(100 * ts.filter(t => t.R < -.5).length / ts.length).toFixed(0)}% | dd ${dd.toFixed(0).padStart(6)} row ${worst} | hold ${(md(ts.map(t => t.t - t.o)) / 36e5).toFixed(1)}h`; };
  if (process.env.DUMP) { writeFileSync(process.env.DUMP, JSON.stringify(all[0].sort((a, b) => a.o - b.o))); process.exit(0); }
  const rows = NAMES.map((n, i) => [n, all[i]]); 
  for (const [n, ts] of rows) { const l = limited(ts); console.log(n.padEnd(26), '18-22', st(l.filter(t => t.t < MID)), '\n'.padEnd(27), '22-26', st(l.filter(t => t.t >= MID))); if (process.env.YEARS) { const y = {}; for (const t of l) { const k = new Date(t.t).getUTCFullYear(); y[k] = (y[k] || 0) + trialRisk(trialOf(Z, SZ(t.sym)), t.e, t.s) * t.R; } console.log('   per year', Object.entries(y).map(([k, v]) => k + ' ' + Math.round(v)).join(', ')); } }
}
