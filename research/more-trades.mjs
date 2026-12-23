// Can the crypto bot trade more often and still survive its fees? Four years, BTC/ETH/SOL/XRP.
//   node research/fetch-klines.mjs 5m 1461 && node research/fetch-klines.mjs 1h 1461     (once: downloads the candles)
//   node research/more-trades.mjs
// Part 1: the bot's live rule, through its own engine. Part 2: a grid of simple rules on slower charts, chosen on the first
// two years and checked on the last two. Part 3: the shortlist under worse fills. One worker per coin.
// Costs: 0.10% of the position per round trip (Binance Futures market order in and out). The stop counts first inside a candle.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { backtestSpec, normSpec } from '../bot/spec.mjs';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], FEE = 0.001, M5 = 3e5, BAR_H = 1 / 12;
const TF = { '5m': 1, '15m': 3, '30m': 6, '1h': 12, '2h': 24, '4h': 48 };
const ENTRY = { pullback: 'EMA 20 pullback', reclaim: 'EMA 20 reclaim', rsi: 'RSI 30/70 reversal', fade: 'fade 2.5 ATR from EMA 20', br20: '20-candle breakout', br48: '48-candle breakout', br96: '96-candle breakout' };
const FILTER = { none: '', h1: 'with the 1h trend', h4: 'with the 4h trend' }, STOP = [1, 1.5, 2, 3], RR = [1, 1.5, 2, 3, 4];
const SHORT = ['30m br96 none 2 4', '30m br20 none 3 4', '1h br48 none 2 4', '1h br20 none 3 3'];
// normal; entry 5 minutes later; the same plus 0.04% slippage and longs paying 0.01% funding per 8 hours
const FILLS = { normal: {}, late: { late: 1 }, worst: { late: 1, fee: 0.0014, fund: 0.0001 } };

const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };
const load = (s, tf) => JSON.parse(readFileSync(new URL(`./data/adv-${s}-${tf}.json`, import.meta.url)));

function liveRule(s) { // in quarters, so the engine's own trade list stays short; a trade belongs to the quarter it opened in
  const map = x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], tb: x[6] }), m = load(s, '5m').map(map), h = load(s, '1h').map(map);
  const spec = normSpec({ tf: '5m', hours: 'any', entry: { type: 'daytrade' }, limits: { losses: 20, trades: 50, dayLossR: 50, beFree: true } }), out = [], Q = 91.3125 * 864e5;
  for (let a = m[0].t; a < m.at(-1).t; a += Q) {
    const cs = m.filter(c => c.t >= a - 140 * M5 && c.t < a + Q + 300 * M5), hh = h.filter(c => c.t >= a - 45 * 864e5 && c.t < a + Q + 2 * 864e5);
    if (cs.length < 500) continue;
    for (const t of backtestSpec(cs, hh, spec, { riskUsd: 100, sym: s })) if (t.opened < a + Q) { const c = t.entry / Math.abs(t.entry - t.sl0); out.push({ s, o: t.opened, t: t.t, d: t.dir, c, R: t.R + (0.0007 - FEE) * c }); }
  }
  return out;
}

function grid(s) {
  const raw = load(s, '5m'), T0 = raw[0][0], N = Math.round((raw.at(-1)[0] - T0) / M5) + 1, [o, h, l, c] = [0, 1, 2, 3].map(() => new Float64Array(N));
  for (let i = 0, j = 0; i < N; i++) { if (raw[j][0] === T0 + i * M5) { [, o[i], h[i], l[i], c[i]] = raw[j]; if (j < raw.length - 1) j++; } else o[i] = h[i] = l[i] = c[i] = c[i - 1]; }
  const agg = m => { const M = Math.floor(N / m), q = { o: new Float64Array(M), h: new Float64Array(M), l: new Float64Array(M), c: new Float64Array(M) };
    for (let b = 0; b < M; b++) { const e = (b + 1) * m; q.o[b] = o[b * m]; q.c[b] = c[e - 1]; q.h[b] = Math.max(...h.subarray(b * m, e)); q.l[b] = Math.min(...l.subarray(b * m, e)); } return q; };
  const trend = m => { const q = agg(m), a = ema(q.c, 20), b = ema(q.c, 50), e = ema(q.c, 200);
    return i => { const k = Math.floor((i + 1) / m) - 1; return k < 200 ? 0 : a[k] > b[k] && b[k] > e[k] ? 1 : a[k] < b[k] && b[k] < e[k] ? -1 : 0; }; };
  const tr = { h1: trend(12), h4: trend(48) }, stats = {}, short = {};
  const run = (sg, stop, rr, f = {}) => { const out = [], fee = f.fee || FEE; let free = 0;
    for (const [i0, d, atr] of sg) {
      const i = i0 + (f.late || 0); if (i < free || i >= N) continue;
      const R = stop * atr, e = o[i], sl = e - d * R, tp = e + d * rr * R; if (FEE * e / R > 0.25) continue;
      let x = null, k = i;
      for (; k < N; k++) { if (d > 0 ? l[k] <= sl : h[k] >= sl) { x = d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl); break; } if (d > 0 ? h[k] >= tp : l[k] <= tp) { x = tp; break; } }
      if (x == null) break;
      const cost = fee + (d > 0 ? (f.fund || 0) * (k - i) * BAR_H / 8 : 0);
      out.push({ s, o: T0 + i * M5, t: T0 + k * M5, d, c: e / R, R: (x - e) * d / R - cost * e / R }); free = k + 1;
    } return out; };
  for (const [tn, m] of Object.entries(TF)) {
    const q = agg(m), M = q.c.length, f = ema(q.c, 20), g = ema(q.c, 50), A = new Float64Array(M), rsi = new Float64Array(M); let up = 0, dn = 0; A[0] = q.h[0] - q.l[0];
    for (let i = 1; i < M; i++) { const p = q.c[i - 1], x = q.c[i] - p; A[i] = A[i - 1] + (Math.max(q.h[i] - q.l[i], Math.abs(q.h[i] - p), Math.abs(q.l[i] - p)) - A[i - 1]) / 14;
      up += (Math.max(x, 0) - up) / 14; dn += (Math.max(-x, 0) - dn) / 14; rsi[i] = 100 - 100 / (1 + up / (dn || 1e-12)); }
    const signal = { pullback: i => { const t = f[i] > g[i] ? 1 : -1; return (t > 0 ? q.l[i] <= f[i] && q.c[i] > f[i] && q.c[i] > q.o[i] && q.c[i - 1] > f[i - 1] : q.h[i] >= f[i] && q.c[i] < f[i] && q.c[i] < q.o[i] && q.c[i - 1] < f[i - 1]) ? t : 0; },
      reclaim: i => { const t = f[i] > g[i] ? 1 : -1; return (q.c[i - 1] - f[i - 1]) * t < 0 && (q.c[i] - f[i]) * t > 0 ? t : 0; },
      rsi: i => rsi[i - 1] < 30 && rsi[i] >= 30 ? 1 : rsi[i - 1] > 70 && rsi[i] <= 70 ? -1 : 0,
      fade: i => { const z = (q.c[i] - f[i]) / A[i]; return z < -2.5 ? 1 : z > 2.5 ? -1 : 0; } };
    const br = n => i => { let H = -Infinity, L = Infinity; for (let k = i - n; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } return q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; };
    for (const n of [20, 48, 96]) signal['br' + n] = br(n);
    for (const en of Object.keys(ENTRY)) { const all = []; for (let i = 250; i < M - 1; i++) { const d = signal[en](i); if (d) all.push([(i + 1) * m, d, A[i]]); }
      for (const fi of Object.keys(FILTER)) { const sg = fi === 'none' ? all : all.filter(x => tr[fi](x[0] - 1) === x[1]);
        for (const st of STOP) for (const rr of RR) { const id = [tn, en, fi, st, rr].join(' '), ts = run(sg, st, rr), y = [0, 0, 0, 0], n = [0, 0, 0, 0];
          for (const t of ts) { const k = Math.min(3, Math.floor((t.o - T0) / (365.25 * 864e5))); y[k] += t.R; n[k]++; } stats[id] = { y, n };
          if (SHORT.includes(id)) for (const w in FILLS) short[id + '|' + w] = run(sg, st, rr, FILLS[w]); } } }
  }
  return { stats, short };
}

// Hand-written notes at the end of more-trades-results.md are lost on a rerun: copy them back.
if (!isMainThread) parentPort.postMessage(workerData.part === 'live' ? { live: liveRule(workerData.s) } : grid(workerData.s));
else {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d }); w.on('message', ok); w.on('error', no); });
  const grids = await Promise.all(COINS.map(s => job({ s, part: 'grid' }))), live = (await Promise.all(COINS.map(s => job({ s, part: 'live' })))).flatMap(x => x.live);
  const T0 = load('BTC', '1h')[0][0], T1 = load('BTC', '1h').at(-1)[0], DAYS = (T1 - T0) / 864e5, YR = 365.25 * 864e5, f = v => (v >= 0 ? '+' : '') + v.toFixed(0), day = t => new Date(t).toISOString().slice(0, 10);
  const four = a => a.reduce((s, y) => s.map((v, i) => v + y[i]), [0, 0, 0, 0]), rows = Object.keys(grids[0].stats).map(id => { const y = four(grids.map(g => g.stats[id].y)), n = four(grids.map(g => g.stats[id].n)).reduce((a, b) => a + b); return { id, y, n, a: y[0] + y[1], b: y[2] + y[3], pd: n / DAYS }; });
  const name = id => { const [tn, en, fi, st, rr] = id.split(' '); return `${tn} · ${ENTRY[en]}${FILTER[fi] ? ' ' + FILTER[fi] : ''} · stop ${st} ATR · ${rr}R`; };
  function detail(label, ts) {
    ts.sort((a, b) => a.t - b.t); let e = 0, p = 0, dd = 0, w = 0, streak = 0, worst = 0; const y = [0, 0, 0, 0], W = {}, mo = {};
    for (const t of ts) { e += t.R; w += t.R > 0; streak = t.R > 0 ? 0 : streak + 1; worst = Math.max(worst, streak); p = Math.max(p, e); dd = Math.max(dd, p - e); y[Math.min(3, Math.floor((t.o - T0) / YR))] += t.R; (W[Math.floor(t.t / 6048e5)] ||= []).push(t.R); const k = Math.floor((t.t - T0) / (YR / 12)); mo[k] = (mo[k] || 0) + t.R; }
    const wk = Object.values(W), m = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; // resample whole weeks: the coins move together
    for (let i = 0; i < 2000; i++) { let s = 0, n = 0; for (let j = 0; j < wk.length; j++) for (const v of wk[Math.floor(rnd() * wk.length)]) { s += v; n++; } m.push(s / n); } m.sort((a, b) => a - b);
    const idle = 1 - new Set(ts.map(t => day(t.o))).size / DAYS, last = ts.filter(t => t.o >= T1 - YR), side = d => f(ts.filter(t => t.d === d).reduce((s, t) => s + t.R, 0)), stop = ts.map(t => 100 / t.c).sort((a, b) => a - b)[ts.length >> 1], hold = ts.map(t => (t.t - t.o) / 36e5).sort((a, b) => a - b)[ts.length >> 1];
    return `| ${label} | ${(ts.length / DAYS).toFixed(2)} (last year ${(last.length / 365.25).toFixed(2)}) | ${(idle * 100).toFixed(0)}% | ${(100 * w / ts.length).toFixed(0)}% | ${f(e)} | ${y.map(f).join(' / ')} | ${(e / ts.length).toFixed(3)} (${m[50].toFixed(2)} to ${m[1949].toFixed(2)}) | ${dd.toFixed(0)} | ${worst} | ${Object.values(mo).filter(v => v < 0).length}/48 | ${side(1)} / ${side(-1)} | ${stop.toFixed(2)}% | ${hold.toFixed(0)}h | ${COINS.map(s => f(ts.filter(t => t.s === s).reduce((q, t) => q + t.R, 0))).join(' / ')} |`;
  }
  const H = ['| Rule | Trades a day | Days without a new trade | Won | Total R | Per year | Average R (95% range) | Max DD | Longest losing run | Losing months | Long / short | Middle stop | Middle holding time | BTC / ETH / SOL / XRP |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const fam = (label, g) => { const pos = g.filter(r => r.a > 0); return `| ${label} | ${g.length} | ${pos.length} | ${pos.filter(r => r.b > 0).length} | ${g.filter(r => r.b > 0).length} | ${g.filter(r => r.y.every(v => v > 0)).length} | ${f(g.reduce((s, r) => s + r.b, 0) / (g.length || 1))} |`; };
  const row = r => `| ${name(r.id)} | ${r.pd.toFixed(2)} | ${f(r.a)} | ${f(r.b)} | ${r.y.map(f).join(' / ')} |`;
  const slow = r => /^(30m|1h|2h|4h) br/.test(r.id), often = rows.filter(r => r.pd >= live.length / DAYS);
  const md = [`# Trading more often: 4 years, ${day(T0)} → ${day(T1)}`, '', `${COINS.join(', ')} · Binance spot candles · ${FEE * 100}% cost per round trip · no daily limits · years run from 23 December.`, '',
    '## The live rule and the shortlist', '', ...H, detail('**Live rule: Day Trade 5m · 1h, 4R**', live), ...SHORT.map(id => detail(name(id), grids.flatMap(g => g.short[id + '|normal']))), '',
    `The live rule before any cost: ${f(live.reduce((s, t) => s + t.R + FEE * t.c, 0))}R; at 0.07%: ${f(live.reduce((s, t) => s + t.R + (FEE - 0.0007) * t.c, 0))}R.`, '',
    '## The shortlist with worse fills', '', '"Late" enters 5 minutes later. "Worst" is late, plus 0.04% slippage, plus longs paying 0.01% funding every 8 hours.', '', ...H, ...SHORT.flatMap(id => ['late', 'worst'].map(w => detail(name(id) + ' · ' + w, grids.flatMap(g => g.short[id + '|' + w])))), '',
    `## How often does a rule that worked in years 1-2 still work in years 3-4? (${rows.length} rules)`, '', '| Group | Rules | Made money in years 1-2 | of those, also in years 3-4 | Made money in years 3-4, any | Every year | Average R in years 3-4 |', '|---|---|---|---|---|---|---|',
    fam('Breakouts on 30m to 4h', rows.filter(slow)), fam('Everything else', rows.filter(r => !slow(r))), fam('As often as the live rule, or more', often), fam('… of which breakouts on 30m to 4h', often.filter(slow)), fam('3 or more trades a day', rows.filter(r => r.pd >= 3)), fam('5 or more trades a day', rows.filter(r => r.pd >= 5)), '',
    '## Best in years 1-2 among rules at least as frequent as the live rule', '', '| Rule | Trades a day | Years 1-2 | Years 3-4 | Per year |', '|---|---|---|---|---|', ...[...often].sort((x, y) => y.a - x.a).slice(0, 12).map(row), ''];
  writeFileSync(new URL('./more-trades-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
