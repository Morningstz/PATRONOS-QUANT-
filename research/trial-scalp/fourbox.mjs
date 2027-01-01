// "Four boxes, or no trade" (reel, Jan 1 2027) on the Trial as it runs: 15m FVG, 15m trend, strongest / weakest coin, steps trailing, one direction. 1 minute candles, the bot's own code with one hook for the order.
//   node research/trial-scalp/fourbox.mjs ['name;name']    B=1: BNB DOGE ADA LINK (never used to choose)    data in research/data/long
// sweep = a 15m candle dips under the last swing low and closes back above it; bos = a close above the highest point between that swing low and the sweep, sweep's low still unbroken;
// pocket = 0.618-0.65 of the move from the sweep's low to its high. Mirrored for shorts.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { TRIAL, trialOf, trialRisk, trialRule } from '../../bot/spec.mjs';
import { nyDay } from '../../bot/engine.mjs';
const BOT = new URL('../../bot/', import.meta.url).href, M15 = 9e5, MID = 1671840000000, WARM = 45 * 864e5, COINS = process.env.B ? ['BNB', 'DOGE', 'ADA', 'LINK'] : TRIAL.coins, SZ = c => ({ BNB: 'BTC', DOGE: 'ETH', ADA: 'SOL', LINK: 'XRP' })[c] || c;
const Z = { on: true, usd: 150, margin: 200, lev: 125, altLev: 50, rr: 4, trail: true, often: 2, chase: 1, one: true, gap: 15, month: false, losses: 10, maxOpen: 4 };
export const V = { live: {},
  'sweep 24': { f: 'sweep', n: 24 }, 'sweep 48': { f: 'sweep', n: 48 }, 'sweep 96': { f: 'sweep', n: 96 }, 'no sweep 48': { f: 'nosweep', n: 48 },
  'sweep+bos 48': { f: 'bos', n: 48 }, 'sweep+bos 96': { f: 'bos', n: 96 }, 'sweep+bos 96, stop under sweep': { f: 'bos', n: 96, sl: 1 },
  'gap at 0.634 instead of 0.5': { deep: .634 }, 'gap at 0.4': { deep: .4 }, 'gap at 0.75': { deep: .75 }, 'gap at 0.9': { deep: .9 }, 'gap at 0.634 + sweep+bos 96, stop under sweep': { deep: .634, f: 'bos', n: 96, sl: 1 }, 'sweep+bos 48, stop under sweep': { f: 'bos', n: 48, sl: 1 }, 'sweep+bos 192, stop under sweep': { f: 'bos', n: 192, sl: 1 }, 'sweep 96, stop under sweep': { f: 'sweep', n: 96, sl: 1 }, 'live, stop under sweep if there is one': { f: 'soft', n: 96, sl: 1 }, 'boxes 96, trend+best': { box: 1, n: 96 }, 'boxes 96, trend only': { box: 1, n: 96, any: 1 }, 'boxes 192, trend only': { box: 1, n: 192, any: 1 }, 'boxes 96, no trend': { box: 1, n: 96, any: 2 }, 'boxes 96, trend only, 15m stop': { box: 1, n: 96, any: 1, near: 1 } };
const NAMES = process.argv[2] ? process.argv[2].split(';') : Object.keys(V);
const file1 = (d, s) => { const u = new URL(`../data/${d}${s}-1m.bin`, import.meta.url); if (!existsSync(u)) return []; const b = readFileSync(u), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8); return [f]; };
const read = (s, from, to) => { const out = []; let last = 0; for (const f of [...file1('long/', s), ...(process.env.B ? [] : file1('', s))]) for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to && f[i] > last) out.push({ t: last = f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
/* for each closed candle: the newest sweep still standing {i, lo, top, brk, hi} or null, side d; nothing from later candles is used */
function sweeps(h, d, K = 3, LB = 60) {
  const L = h.map(c => d > 0 ? c.l : -c.h), H = h.map(c => d > 0 ? c.h : -c.l), C = h.map(c => d * c.c), dead = new Uint8Array(h.length), piv = new Uint8Array(h.length), out = new Array(h.length).fill(null); let s = null;
  for (let i = K; i < h.length - K; i++) { let ok = 1; for (let j = 1; j <= K; j++) if (L[i - j] <= L[i] || L[i + j] < L[i]) { ok = 0; break; } piv[i] = ok; }
  for (let i = LB + K; i < h.length; i++) {
    if (s) { if (C[i] < s.lo) s = null; else { s = { ...s, lo: s.brk ? s.lo : Math.min(s.lo, L[i]), hi: Math.max(s.hi, H[i]) }; if (!s.brk && C[i] > s.top) s.brk = i; if (s.brk && L[i] < s.lo) s = null; } }
    let p = -1; for (let q = i - K; q > i - LB; q--) if (piv[q] && !dead[q]) { p = q; break; }
    if (p >= 0 && L[i] < L[p]) { dead[p] = 1; if (C[i] > L[p]) { let top = -Infinity; for (let q = p; q <= i; q++) top = Math.max(top, H[q]); s = { i, lo: L[i], top, brk: 0, hi: H[i] }; } }
    out[i] = s;
  }
  return out;
}
if (!isMainThread) {
  const { coin, half, best, file } = workerData;
  if (!best) parentPort.postMessage(agg(read(coin, 0, Infinity), M15));
  else {
    const { stepTrial } = await import(file), m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, M15), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200, SW = { 1: sweeps(m15, 1), '-1': sweeps(m15, -1) };
    const fix = (v, ms) => (s, i, now, px, cx, goal) => {
      const a = m15[i];
      if (v.box) { // the whole strategy: a limit at 0.618 while the gap and the pocket are the same spot, placed again after every 15m candle because the move's high can still grow
        if (now - a.t - M15 > 6e4) return;
        for (const d of v.any === 2 ? [1, -1] : [cx.trend]) { if (!d) continue; const B = goal.best; if (!v.any && (!B || B[d > 0 ? 0 : 1] !== coin)) continue;
          const w = SW[d][i]; if (!w || !w.brk || i - w.i > v.n) continue; const g = w.hi - w.lo, x = w.hi - .618 * g, z = w.hi - .65 * g; if (d * px <= x) continue; let ok = false;
          for (let k = w.i + 1; k <= i && !ok; k++) { const top = d > 0 ? m15[k].l : -m15[k].h, bot = d > 0 ? m15[k - 2].h : -m15[k - 2].l; ok = top - bot >= .08 * cx.atr && top >= z && bot <= x; }
          if (!ok) continue; const entry = d * x; let sl = d * (w.lo - .1 * cx.atr); if (v.near) sl = entry - d * Math.min(Math.abs(entry - sl), Math.max(ms * entry, 1.5 * cx.atr)); if ((entry - sl) * d < ms * entry) sl = entry * (1 - d * ms);
          return { dir: d, entry, sl, R: Math.abs(entry - sl), beLevel: d * w.hi, key: a.t, at: [4, 5], wait: 15 }; }
        return; }
      if (!s) return;
      if (v.deep) { const e = s.top0 - s.dir * v.deep * Math.abs(s.top0 - s.bot0); if ((px - e) * s.dir <= 0) return; const far = s.far, sl = (e - far) * s.dir < ms * e ? e * (1 - s.dir * ms) : far; s = { ...s, entry: e, sl, R: Math.abs(e - sl) }; }
      if (v.f) { const w = SW[s.dir][i], on = w && i - w.i <= v.n; if (v.f === 'nosweep' ? on : v.f !== 'soft' && (!on || v.f === 'bos' && !w.brk)) return; if (v.sl && on) { const sl = s.dir * (w.lo - .1 * cx.atr); if ((s.sl - sl) * s.dir > 0) return { ...s, sl, R: Math.abs(s.entry - sl) }; } }
      return s; };
    parentPort.postMessage(NAMES.map(n => { const G = { ...trialRule(trialOf(Z, SZ(coin))), losses: 1e9, trades: 1e9 }; if (n !== 'live') G.fix = fix(V[n], G.minStop);
      return stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, G).closed.map(t => ({ s: coin, sym: coin, t: t.t, o: t.opened, R: t.R, e: t.entry, sl: t.sl0, d: t.dir, usd: trialRisk(trialOf(Z, SZ(coin)), t.entry, t.sl0) * t.R })); }));
  }
} else {
  let src = readFileSync(new URL('../../bot/trial.mjs', import.meta.url), 'utf8'); const put = (a, b) => { if (src.split(a).length !== 2) throw new Error('hook ' + a); src = src.replace(a, b); };
  put("from './engine.mjs'", `from '${BOT}engine.mjs'`); put("from './spec.mjs'", `from '${BOT}spec.mjs'`);
  put("const s = { dir: d, entry, sl, R: Math.abs(entry - sl), beLevel: d > 0 ? Math.max(...w.map(c => c.h)) : Math.min(...w.map(c => c.l)), key: a.t };", "const s = { dir: d, entry, sl, R: Math.abs(entry - sl), beLevel: d > 0 ? Math.max(...w.map(c => c.h)) : Math.min(...w.map(c => c.l)), key: a.t, top0: d > 0 ? top : bot, bot0: d > 0 ? bot : top, far };");
  put('    const s = G.gap ? gap15(', '    let s = G.gap ? gap15('); put('    if (!s || used.includes(s.key)) continue;', '    if (G.fix) s = G.fix(s, i, now, c.c, cx, { best: ctx.best(now) });\n    if (!s || used.includes(s.key)) continue;'); put('wait: G.wait } : {})', 'wait: s.wait || G.wait } : {})');
  mkdirSync('/tmp/fourbox', { recursive: true }); const file = `/tmp/fourbox/trial-${process.pid}.mjs`; writeFileSync(file, src);
  const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { ...d, file }, argv: process.argv.slice(2), resourceLimits: { maxOldGenerationSizeMb: 3000 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ coin: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))])), { trialBest } = await import(file);
  for (const c of m15[COINS[0]]) { const t = c.t + M15, h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(t / 9e5, trialBest(h, t)); }
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half, best }))), all = NAMES.map(() => []);
  await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) (await run(j)).forEach((ts, i) => all[i].push(...ts)); }));
  const limited = ts => { const open = [], out = [], day = {}; for (const t of [...ts].sort((a, b) => a.o - b.o)) { for (let i = open.length; i--;) if (open[i].t <= t.o) { const x = open.splice(i, 1)[0], d = day[nyDay(x.t)] ||= { n: 0, l: 0 }; d.n++; if (x.R < -.5) d.l++; }
    const d = day[nyDay(t.o)]; if (open.length >= 4 || open.some(x => x.d !== t.d || x.sym === t.sym) || d && (d.l >= 10 || d.n >= TRIAL.trades)) continue; open.push(t); out.push(t); } return out; };
  const md = a => [...a].sort((x, y) => x - y)[a.length >> 1] || 0, st = ts => { if (!ts.length) return 'none'; let net = 0, pk = 0, dd = 0, row = 0, worst = 0; const v = [...ts].sort((a, b) => a.t - b.t).map(t => { const x = t.usd; net += x; pk = Math.max(pk, net); dd = Math.max(dd, pk - net); row = x < 0 ? row + 1 : 0; worst = Math.max(worst, row); return x; }), top = [...v].sort((a, b) => b - a).slice(0, 10).reduce((a, x) => a + x, 0), mo = Math.max(1, (ts.at(-1).o - ts[0].o) / 864e5 / 30.44), m = net / v.length, sd = Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / v.length);
    return `${(net / mo).toFixed(0).padStart(6)} /mo | w/o best 10 ${((net - top) / mo).toFixed(0).padStart(6)} | ${(v.length / mo / 30.44).toFixed(2)}/day | ${m.toFixed(1).padStart(6)} $/trade t ${(m / sd * Math.sqrt(v.length)).toFixed(1)} | stop ${(100 * md(ts.map(t => Math.abs(t.e - t.sl) / t.e))).toFixed(2)}% | won ${(100 * ts.filter(t => t.R > .3).length / ts.length).toFixed(0)}% | dd ${dd.toFixed(0).padStart(6)} row ${worst}`; };
  const rows = NAMES.map((n, i) => [n, all[i]]), L = NAMES.indexOf('live'); if (L >= 0) NAMES.forEach((n, i) => { if (V[n].box) rows.push(['live + ' + n, [...all[L], ...all[i]]]); });
  for (const [n, ts] of rows) { const l = limited(ts); console.log(n.padEnd(38), '18-22', st(l.filter(t => t.t < MID)), '\n'.padEnd(39), '22-26', st(l.filter(t => t.t >= MID))); if (process.env.SAVE) writeFileSync(`/tmp/fourbox/${process.env.B ? 'b' : 'a'}-${n.replace(/\W+/g, '_')}.json`, JSON.stringify(l)); }
}
