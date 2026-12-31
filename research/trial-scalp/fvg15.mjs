// James, Dec 31 2026: "Test kalau FVG nya di 15 menit juga bacanya agar tidak terlalu dekat". The Trial with its entry gap (FVG) read on 15 (or 5) minute candles.
// 8 years, 1 minute candles, the bot's own code with one hook for the entry. node research/trial-scalp/fvg15.mjs [names]   B=1: BNB LTC ADA LINK, never used to choose
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { TRIAL, trialOf, trialRisk, trialRule } from '../../bot/spec.mjs';
import { nyDay, pxStrategy, htfContext, MODES } from '../../bot/engine.mjs';
const BOT = new URL('../../bot/', import.meta.url).href, M15 = 9e5, MID = 1671840000000, WARM = 45 * 864e5;
const COINS = process.env.B ? ['BNB', 'LTC', 'ADA', 'LINK'] : TRIAL.coins, SZ = c => ({ BNB: 'BTC', LTC: 'ETH', ADA: 'SOL', LINK: 'XRP' })[c] || c;
const Z = { ...TRIAL.sizes[TRIAL.sizes.length - 1], rr: 4, trail: true, often: 2, chase: 1 };
/* tf: the chart the gap is read on; kind full = the same turn + gap + pullback as on 1 minute, gap = any new gap with the trend; wait in minutes; ms = smallest stop */
export const V = {
  live: {}, 'stop 1%': { ms: .01 }, 'stop 1.5%': { ms: .015 },
  '15m full 5h': { tf: 15, kind: 'full', wait: 300 }, '15m full 24h': { tf: 15, kind: 'full', wait: 1440 }, '5m full 100m': { tf: 5, kind: 'full', wait: 100 }, '5m full 5h': { tf: 5, kind: 'full', wait: 300 },
  '15m gap 1h': { tf: 15, kind: 'gap', wait: 60 }, '15m gap 5h': { tf: 15, kind: 'gap', wait: 300 }, '15m gap 24h': { tf: 15, kind: 'gap', wait: 1440 },
  '15m gap 2h': { tf: 15, kind: 'gap', wait: 120 }, '15m gap 3h': { tf: 15, kind: 'gap', wait: 180 }, '15m gap 4h': { tf: 15, kind: 'gap', wait: 240 }, '15m gap 8h': { tf: 15, kind: 'gap', wait: 480 }, '15m gap 12h': { tf: 15, kind: 'gap', wait: 720 },
  '15m gap 5h stop 1%': { tf: 15, kind: 'gap', wait: 300, ms: .01 },
  '1m in 15m gap': { in15: 1 }, '1m, stop behind 15m gap': { in15: 1, sl15: 1 } };
const NAMES = process.argv[2] ? process.argv[2].split(',') : Object.keys(V);
const read = (s, from, to) => { const b = readFileSync(new URL(`../data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
const idx = (h, len, t) => { let lo = 0, hi = h.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h[m].t + len <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
if (!isMainThread) {
  const { coin, half, best, file } = workerData;
  if (!best) parentPort.postMessage(agg(read(coin, 0, Infinity), M15));
  else {
    const { stepTrial } = await import(file), m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, M15), m5 = agg(m1, 3e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200;
    const MODE = { ...MODES.percoco, fib: [.45, .72], minConf: 0, sweep: false, window: null, midEntry: true, gapStop: false, costMax: 0, needReact: false };
    const hook = v => !v.tf ? null : (now, cx, i, B) => { // called every minute without a position or order
      const len = v.tf * 6e4; if (now % len || !cx.trend || !B || B[cx.trend > 0 ? 0 : 1] !== coin) return; const h = v.tf === 15 ? m15 : m5, e = idx(h, len, now); if (e < 140 || h[e].t + len !== now) return;
      const d = cx.trend, ms = v.ms || trialRule(trialOf(Z, SZ(coin))).minStop;
      if (v.kind === 'full') { const s = pxStrategy(h.slice(e - 139, e + 1), 139, cx, MODE, { rr: 4, minStop: ms, anyHour: true }).setup; return s && s.dir === d ? { ...s, at: [4, 5] } : undefined; }
      const a = h[e], b = h[e - 2], top = d > 0 ? a.l : b.l, bot = d > 0 ? b.h : a.h; if (top - bot < .08 * cx.atr) return;
      const entry = (top + bot) / 2, w = h.slice(e - 2, e + 1); let sl = d > 0 ? Math.min(...w.map(c => c.l)) - .1 * cx.atr : Math.max(...w.map(c => c.h)) + .1 * cx.atr; if ((entry - sl) * d < ms * entry) sl = entry * (1 - d * ms);
      return { dir: d, entry, sl, R: Math.abs(entry - sl), beLevel: d > 0 ? Math.max(...w.map(c => c.h)) : Math.min(...w.map(c => c.l)), key: h[e].t, at: [4, 5] }; };
    const fix = v => !v.in15 ? null : (s, cx) => { const g = cx.fvgs.filter(g => g.dir === s.dir && s.entry <= g.top && s.entry >= g.bot).pop(); if (!g) return; if (!v.sl15) return s; const sl = s.dir > 0 ? Math.min(s.sl, g.bot - .1 * cx.atr) : Math.max(s.sl, g.top + .1 * cx.atr); return { ...s, sl, R: Math.abs(s.entry - sl) }; };
    parentPort.postMessage(NAMES.map(n => { const v = V[n], G = { ...trialRule(trialOf(Z, SZ(coin))), losses: 1e9, trades: 1e9, alt: hook(v), fix: fix(v), ...(v.wait ? { wait: v.wait } : {}), ...(v.ms ? { minStop: v.ms } : {}) };
      return stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, G).closed.map(t => ({ sym: coin, t: t.t, o: t.opened, R: t.R, e: t.entry, s: t.sl0, d: t.dir })); }));
  }
} else {
  let src = execSync('git show 58f214f:bot/trial.mjs', { cwd: new URL('.', import.meta.url), encoding: 'utf8' }); /* the bot's code before it had this itself */ const put = (a, b) => { if (src.split(a).length !== 2) throw new Error('hook ' + a); src = src.replace(a, b); };
  put("from './engine.mjs'", `from '${BOT}engine.mjs'`); put("from './spec.mjs'", `from '${BOT}spec.mjs'`);
  put('    if (!(c.l > q.h ||', '    if (!G.alt && !(c.l > q.h ||'); put('    const s = G.full ?', '    if (G.alt && now % 3e5) continue; let s = G.alt ? G.alt(now, cx, i, ctx.best(now)) : G.full ?'); put('    if (!s || used.includes(s.key)) continue;', '    if (s && G.fix) s = G.fix(s, cx);\n    if (!s || used.includes(s.key)) continue;');
  mkdirSync('/tmp/fvg15', { recursive: true }); const file = `/tmp/fvg15/trial-${process.pid}.mjs`; writeFileSync(file, src);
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
  const rows = NAMES.map((n, i) => [n, all[i]]); const L = NAMES.indexOf('live'); if (L >= 0 && !process.env.YEARS) NAMES.forEach((n, i) => { if (V[n].tf) rows.push(['live + ' + n, [...all[L], ...all[i]]]); });
  for (const [n, ts] of rows) { const l = limited(ts); console.log(n.padEnd(26), '18-22', st(l.filter(t => t.t < MID)), '\n'.padEnd(27), '22-26', st(l.filter(t => t.t >= MID))); if (process.env.YEARS) { const y = {}; for (const t of l) { const k = new Date(t.t).getUTCFullYear(); y[k] = (y[k] || 0) + trialRisk(trialOf(Z, SZ(t.sym)), t.e, t.s) * t.R; } console.log('   per year', Object.entries(y).map(([k, v]) => k + ' ' + Math.round(v)).join(', ')); } }
}
