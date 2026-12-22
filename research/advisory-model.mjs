// Trains and tests the Advisory panel's forecast. Needs: node research/fetch-klines.mjs 1h 1825 && node research/fetch-klines.mjs 5m 1095
//   node research/advisory-model.mjs     -> advisory/model.json + research/advisory-results.md
// Three separate periods, so the reported numbers are from data the model never saw:
//   train (first ~3 years) → calibrate band widths and the "sure enough" threshold (next year) → test (last 12 months).
import { readFileSync, writeFileSync } from 'node:fs';
import { series, features, volFeatures, breakEven, WARM, HOUR, FEATS } from '../advisory/engine.mjs';
import { htfContext, nyMinutes, MODES, pxStrategy } from '../bot/engine.mjs';
const C = ['BTC', 'ETH', 'SOL', 'XRP'], rd = (s, tf) => JSON.parse(readFileSync(new URL(`./data/adv-${s}-${tf}.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], tb: x[6] }));
const S = Object.fromEntries(C.map(s => [s, series(rd(s, '1h'))])), btcAt = new Map(S.BTC.cs.map((c, i) => [c.t, i]));
const end = S.BTC.cs.at(-1).t, TEST = end - 365 * 864e5, CAL = TEST - 365 * 864e5, HS = [4, 24];
function solve(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]];
  for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; if (f) for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } } return M.map((r, i) => r[n] / r[i]); }
const zeros = n => Array.from({ length: n }, () => new Array(n).fill(0));
const rows = []; // {t,sym,x,v,fw:{4,24},rv:{4,24}}
for (const s of C) { const q = S[s]; for (let i = WARM; i < q.n - 4; i++) { const bi = btcAt.get(q.cs[i].t); if (bi == null || bi < WARM) continue;
  const o = { t: q.cs[i].t, s, x: features(q, i, S.BTC, bi), v: volFeatures(q, i), fw: {}, rv: {} };
  for (const h of HS) if (i + h < q.n) { o.fw[h] = q.lc[i + h] - q.lc[i]; o.rv[h] = Math.log((q.S2[i + h + 1] - q.S2[i + 1]) / h + 1e-10); } rows.push(o); } }
const fitRange = (h, to) => { const n = rows[0].v.length, A = zeros(n), b = new Array(n).fill(0); for (const r of rows) if (r.t < to - h * HOUR && r.rv[h] != null) for (let i = 0; i < n; i++) { b[i] += r.v[i] * r.rv[h]; for (let j = 0; j < n; j++) A[i][j] += r.v[i] * r.v[j]; } return solve(A, b); };
const fitLean = to => { const T = rows.filter(r => r.t < to - 4 * HOUR && r.fw[4] != null), n = FEATS.length, mu = [], sd = [];
  for (let k = 0; k < n; k++) { let m = 0, q = 0; for (const r of T) { m += r.x[k]; q += r.x[k] ** 2; } m /= T.length; mu.push(m); sd.push(Math.sqrt(q / T.length - m * m)); }
  const w = new Array(n + 1).fill(0), lam = 1000;
  for (let it = 0; it < 6; it++) { const A = zeros(n + 1), g = new Array(n + 1).fill(0), z = new Array(n + 1);
    for (const r of T) { z[n] = 1; let e = w[n]; for (let k = 0; k < n; k++) { z[k] = (r.x[k] - mu[k]) / sd[k]; e += w[k] * z[k]; } const p = 1 / (1 + Math.exp(-e)), d = p - (r.fw[4] > 0 ? 1 : 0), u = p * (1 - p); for (let i = 0; i <= n; i++) { g[i] += d * z[i]; for (let j = 0; j <= i; j++) A[i][j] += u * z[i] * z[j]; } }
    for (let i = 0; i <= n; i++) for (let j = i + 1; j <= n; j++) A[i][j] = A[j][i]; for (let k = 0; k < n; k++) { g[k] += lam * w[k]; A[k][k] += lam; } solve(A, g).forEach((v, k) => { w[k] -= v; }); }
  return { mu, sd, w: w.slice(0, n), b: w[n] }; };
const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0), sd = (w, r, h) => Math.sqrt(Math.exp(dot(w, r.v)) * h), P = (m, r) => { let z = m.b; for (let k = 0; k < r.x.length; k++) z += m.w[k] * (r.x[k] - m.mu[k]) / m.sd[k]; return 1 / (1 + Math.exp(-z)); };
const quant = (a, q) => { a = Float64Array.from(a).sort(); return a[Math.floor(q * (a.length - 1))]; };
let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ci = (list, B = 1000) => { const g = new Map(); for (const [t, v] of list) { const k = Math.floor(t / 6048e5), a = g.get(k) || [0, 0]; a[0] += v; a[1]++; g.set(k, a); } const G = [...g.values()], o = []; for (let b = 0; b < B; b++) { let s = 0, n = 0; for (let i = 0; i < G.length; i++) { const x = G[Math.floor(rnd() * G.length)]; s += x[0]; n += x[1]; } o.push(s / n); } return [quant(o, .025), quant(o, .975)]; };
const mean = a => a.reduce((s, v) => s + v, 0) / a.length, model = { v: 1, trainedTo: new Date(TEST).toISOString().slice(0, 10), range: {}, lean: null, test: {} }, cal = rows.filter(r => r.t >= CAL && r.t < TEST - 24 * HOUR), test = rows.filter(r => r.t >= TEST);
const pc = v => (v * 100).toFixed(1) + '%', md = [];
for (const h of HS) { const w0 = fitRange(h, CAL), z = cal.map(r => Math.abs(r.fw[h]) / sd(w0, r, h)), w = fitRange(h, TEST), k50 = quant(z, .5), k80 = quant(z, .8), t = test.filter(r => r.fw[h] != null), hit = k => t.map(r => [r.t, Math.abs(r.fw[h]) <= k * sd(w, r, h) ? 1 : 0]);
  const a = hit(k50), b = hit(k80), zn = cal.map(r => Math.abs(r.fw[h]) / Math.sqrt(Math.exp(r.v[2]) * h)), kn = quant(zn, .8), byCalm = f => { const ss = t.map(f), lo = quant(ss, .25), hi = quant(ss, .75); return [lo, hi]; };
  const nv = r => Math.sqrt(Math.exp(r.v[2]) * h), split = (f, k) => { const [lo, hi] = byCalm(f); return [t.filter(r => f(r) <= lo), t.filter(r => f(r) >= hi)].map(g => mean(g.map(r => (Math.abs(r.fw[h]) <= k * f(r) ? 1 : 0)))); };
  const m80 = split(r => sd(w, r, h), k80), n80 = split(nv, kn);
  model.range[h] = { w, k50, k80 }; model.test['range' + h] = { n: t.length, in50: mean(a.map(x => x[1])), in80: mean(b.map(x => x[1])) };
  md.push(`| ${h}h | ${pc(model.test['range' + h].in50)} | ${pc(model.test['range' + h].in80)} (${ci(b).map(pc).join(' to ')}) | calm ${pc(m80[0])}, wild ${pc(m80[1])} | calm ${pc(n80[0])}, wild ${pc(n80[1])} |`); }
{ const m0 = fitLean(CAL), min = quant(cal.map(r => Math.abs(P(m0, r) - .5)), .9), m = fitLean(TEST), all = test.map(r => [r.t, (P(m, r) > .5) === (r.fw[4] > 0) ? 1 : 0]), T = test.filter(r => Math.abs(P(m, r) - .5) >= min), sure = T.map(r => [r.t, (P(m, r) > .5) === (r.fw[4] > 0) ? 1 : 0]);
  const cs = cal.filter(r => Math.abs(P(m0, r) - .5) >= min), calHit = mean(cs.map(r => ((P(m0, r) > .5) === (r.fw[4] > 0) ? 1 : 0))), bps = mean(T.map(r => (P(m, r) > .5 ? 1 : -1) * r.fw[4])) * 1e4;
  model.lean = { ...m, min }; model.test.lean = { n: T.length, share: T.length / test.length, hit: mean(sure.map(x => x[1])), ci: ci(sure), bps, allHit: mean(all.map(x => x[1])), allCi: ci(all), calHit };
}
// Day Trade setups at any hour, 3 years of 5m candles: did price reach 1R / 2R / 4R before the stop?
const sets = []; for (const s of C) { const cs = rd(s, '5m'), h = S[s].cs, used = new Set(); let hi = 0, last = -1, htf = null;
  while (hi < h.length && h[hi].t + HOUR <= cs[140].t) hi++;
  for (let e = 140; e < cs.length - 1; e++) { const c = cs[e]; while (hi < h.length && h[hi].t + HOUR <= c.t) hi++; if (hi !== last) { htf = htfContext(h.slice(hi - 200, hi), 199); last = hi; }
    const a = pxStrategy(cs, e, htf, MODES.percoco, { rr: 4, minStop: .0025, anyHour: true }); if (!a || !a.setup || used.has(a.setup.key)) continue; used.add(a.setup.key);
    const q = a.setup, d = q.dir; let f = -1; for (let k = e + 1; k <= Math.min(e + 21, cs.length - 1); k++) { if (d > 0 ? cs[k].l <= q.entry : cs[k].h >= q.entry) { f = k; break; } if (d > 0 ? cs[k].h >= q.tp : cs[k].l <= q.tp) break; } if (f < 0) continue;
    const y = {}; for (const rr of [1, 2, 4]) { const tp = q.entry + d * rr * q.R; for (let k = f; k < cs.length && k < f + 2016; k++) { if (d > 0 ? cs[k].l <= q.sl : cs[k].h >= q.sl) { y[rr] = 0; break; } if (k > f && (d > 0 ? cs[k].h >= tp : cs[k].l <= tp)) { y[rr] = 1; break; } } }
    if (y[1] == null || y[2] == null || y[4] == null) continue; const m = nyMinutes(c.t); sets.push({ t: c.t, s, y, cost: .0007 * q.entry / q.R, score: 70 + (htf.trend === d ? 10 : htf.trend === -d ? -15 : 0), ny: m >= 570 && m < 690 }); } }
const win = (g, rr) => mean(g.map(x => x.y[rr])), net = g => mean(g.map(x => (x.y[4] ? 4 : -1) - x.cost)), cost = mean(sets.map(x => x.cost));
model.setups = { n: sets.length, years: 3, cost, win: Object.fromEntries([1, 2, 4].map(rr => [rr, +win(sets, rr).toFixed(4)])), ci4: ci(sets.map(x => [x.t, x.y[4]])).map(v => +v.toFixed(4)) };
const rnd6 = (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? +v.toPrecision(7) : v);
writeFileSync(new URL('../advisory/model.json', import.meta.url), JSON.stringify(model, rnd6));
const L = model.test.lean, line = (n, g) => `| ${n} | ${g.length} | ${pc(win(g, 4))} (${ci(g.map(x => [x.t, x.y[4]])).map(pc).join(' to ')}) | ${net(g) >= 0 ? '+' : ''}${net(g).toFixed(3)}R |`;
const out = `# Advisory forecast: what can and cannot be predicted

BTC, ETH, SOL, XRP · Binance spot · 1h candles to ${new Date(end).toISOString().slice(0, 10)} · tested on the last 12 months, which the model never saw. Brackets are 95% intervals (weeks resampled).

## Price range: works

Share of closes that landed inside the predicted band. A perfect band scores 50% and 80%.

| Ahead | 50% band | 80% band | 80% band, calm vs wild markets | Same test, last-24h volatility only |
|---|---|---|---|---|
${md.join('\n')}

## Direction over 4 hours: almost a coin flip

- Every hour: right ${pc(L.allHit)} (${L.allCi.map(pc).join(' to ')}).
- Only the surest calls (${pc(L.share)} of hours): right ${pc(L.hit)} (${L.ci.map(pc).join(' to ')}), n = ${L.n}; ${pc(L.calHit)} in the calibration year. Average move in the called direction ${(L.bps / 100).toFixed(3)}%, about the same as the 0.07% fees the bot assumes, so it is not a trade signal on its own.

## Day Trade setups: win chance to 4R

${sets.length} filled setups in 3 years, any hour, plain 4R target, no break-even move. Average fee cost ${cost.toFixed(2)}R, so 4R needs about ${pc((1 + cost) / 5)} wins to break even. Reached 1R first: ${pc(win(sets, 1))}, 2R: ${pc(win(sets, 2))}.

| Group | Setups | Won | Net per trade |
|---|---|---|---|
${line('All', sets)}
${line('Old panel score 80%', sets.filter(x => x.score === 80))}
${line('Old panel score 55%', sets.filter(x => x.score === 55))}
${line('New York open only', sets.filter(x => x.ny))}

The old scores above are the score's fixed parts (4R, reaction, trend); news, open positions and losing streaks were not replayed. It did not separate winners from losers, so the panel no longer shows it as a confidence. It is now a rule score, and Gate mode still uses it exactly as before.
`;
writeFileSync(new URL('./advisory-results.md', import.meta.url), out); console.log(out, JSON.stringify(model.setups), 'lean.min', model.lean.min, cal.length, breakEven(100, 99.5, 4));
