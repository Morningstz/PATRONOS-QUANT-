// Percoco's trading day: direction from the 15m chart, entries on 1m or 5m, several trades a day in every session, part of the
// profit taken early. Four years, BTC/ETH/SOL/XRP, stepped on 1m candles.
//   node research/fetch-klines.mjs 1m 1461 <endMs> 1m4y     (once: downloads the candles; endMs = end of the 5m files)
//   node research/percoco-day.mjs
// Entry: a strong candle closes above the last swing high and leaves a gap; limit at the middle of the gap for 20 candles; stop outside
// the gap candle; break-even once a candle closes above the leg. "Why now" comes from the 15m chart:
//   gap = price is back in an open 15m gap and its middle holds   sweep = yesterday's low was swept within 4 hours and price is back above
//   rsi = 15m RSI under 30 within 2 hours                          trend = 15m EMA 20 over 50
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { COINS, series, agg, flip, indicators, bigGaps } from './percoco-models.mjs';

const TFS = { '1m': 1, '5m': 5 }, WAIT = 20, FEES = { real: 0.001, maker: 0.0004, free: 0 }, CAP = 0.25;
const WHY = { all: 'any signal', gap: '15m gap holds (his core rule)', fib: '15m gap holds + 50-70% pullback', two: 'at least 2 reasons', three: 'at least 3 reasons' };
const EXIT = { tp4: 'all at 4R', part: 'half at 2R, rest until 15m RSI extreme', day: "half at 2R, rest at yesterday's high/low" };
const HOURS = { any: 'any hour', opens: 'first 2 hours of Asia, London, New York' };
const clock = {}, mins = (tz, t) => { const k = tz + Math.floor(t / 864e5), o = clock[k] ??= (() => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Math.floor(t / 864e5) * 864e5 + 432e5).split(':').map(Number); return h * 60 + m - 720; })(); return (((t / 6e4 + o) % 1440) + 1440) % 1440; };
const opens = t => [['Asia/Tokyo', 540], ['Europe/London', 480], ['America/New_York', 570]].some(([z, a]) => { const m = mins(z, t); return m >= a && m < a + 120; });
const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };

function find(q, m, T0) { // long side of chart q (m = candle length in minutes); only closed candles are used
  const { o, h, l, c, M } = q, x = indicators(q), r = 15 / m, Q = agg({ ...q, N: M }, r), X = indicators(Q), e1 = ema(Q.c, 20), e2 = ema(Q.c, 50), gaps = bigGaps(q, r, 60 / m), D = 1440 / m, dl = [], dh = [], out = [];
  for (let d = 0; d < Math.floor(M / D); d++) { let L = Infinity, H = -Infinity; for (let k = d * D; k < (d + 1) * D; k++) { L = Math.min(L, l[k]); H = Math.max(H, h[k]); } dl.push(L); dh.push(H); }
  for (let i = 300 * r; i < M - 1; i++) {
    const A = x.atr[i - 2], g0 = h[i - 2], g1 = l[i]; if (!(g1 - g0 > 0.1 * A && c[i - 1] - o[i - 1] > A)) continue;
    const a = x.nH[i]; if (!a) continue; const p = x.PH[a - 1]; if (!(p < i - 2 && c[i - 3] <= h[p] && c[i] > h[p])) continue;
    let top = -Infinity, bot = Infinity; for (let k = p; k <= i; k++) { top = Math.max(top, h[k]); bot = Math.min(bot, l[k]); }
    const b = Math.floor((i + 1) / r) - 1, d = Math.floor(i / D) - 1, px = (g0 + g1) / 2, f = (top - px) / (top - bot); let rsi = false, low = Infinity;
    for (let k = b - 7; k <= b; k++) if (X.rsi[k] < 30) rsi = true; for (let k = Math.max(0, i - 240 / m); k <= i; k++) low = Math.min(low, l[k]);
    const gap = !!gaps(i), n = gap + (low < dl[d] && c[i] > dl[d]) + rsi + (e1[b] > e2[b]);
    out.push({ i, px, sl: Math.min(l[i - 2], l[i - 1]) - 0.1 * A, be: top, day: dh[d], gap, fib: gap && f >= 0.5 && f <= 0.705, n, open: opens(T0 + (i + 1) * m * 6e4) });
  }
  return out;
}
function run(S, sg, m, q, rsi, exit, fee, cap) {
  const { o, h, l, N, T0 } = S, out = []; let free = 0;
  for (let n = 0; n < sg.length; n++) {
    const g = sg[n], d = g.d, i0 = (g.i + 1) * m; if (i0 < free) continue; const end = Math.min(N, i0 + WAIT * m, n + 1 < sg.length ? (sg[n + 1].i + 1) * m : N);
    let i = i0; for (; i < end; i++) if (d > 0 ? l[i] <= g.px : h[i] >= g.px) break; if (i >= end) continue;
    const e = d > 0 ? Math.min(o[i], g.px) : Math.max(o[i], g.px), R = (e - g.sl) * d, cost = fee * e / R; if (!(R > 0) || cost > cap) continue;
    const lvl = (g.day - e) * d / R; let sl = g.sl, tp = e + d * (exit === 'tp4' ? 4 : 2) * R, left = 1, got = 0, k = i, done = false;
    for (; k < N && !done; k++) {
      if (d > 0 ? l[k] <= sl : h[k] >= sl) { got += left * ((d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl)) - e) * d / R; done = true; break; }
      if (k > i && (d > 0 ? h[k] >= tp : l[k] <= tp)) { if (left === 1 && exit !== 'tp4') { got += 1; left = 0.5; tp = e + d * (exit === 'part' ? 15 : lvl > 3 && lvl < 15 ? lvl : 4) * R; } else { got += left * (tp - e) * d / R; done = true; break; } }
      if ((k + 1) % m === 0 && (q.c[(k + 1) / m - 1] - g.be) * d > 0) sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e);
      if (left < 1 && exit === 'part' && (k + 1) % 15 === 0) { const v = rsi[(k + 1) / 15 - 1]; if (d > 0 ? v > 70 : v < 30) { got += left * (S.c[k] - e) * d / R; done = true; break; } }
    }
    if (!done) break; out.push({ o: T0 + i * 6e4, t: T0 + k * 6e4, c: e / R, R: got - cost }); free = k + 1;
  }
  return out;
}
function coin(s) {
  const S = series(s, '1m4y', 6e4), rsi = indicators(agg(S, 15)).rsi, res = {};
  for (const [tn, m] of Object.entries(TFS)) {
    const q = agg(S, m), all = [1, -1].flatMap(d => find(d > 0 ? q : flip(q), m, S.T0).map(g => ({ ...g, d, px: g.px * d, sl: g.sl * d, be: g.be * d, day: g.day * d }))).sort((a, b) => a.i - b.i);
    const ok = { all: () => true, gap: g => g.gap, fib: g => g.fib, two: g => g.n >= 2, three: g => g.n >= 3 };
    for (const w in WHY) for (const hr in HOURS) { const sg = all.filter(g => ok[w](g) && (hr === 'any' || g.open)); for (const ex in EXIT) { const r = res[[tn, w, hr, ex].join(' ')] = {}; for (const f in FEES) r[f] = run(S, sg, m, q, rsi, ex, FEES[f], CAP); r.nocap = run(S, sg, m, q, rsi, ex, FEES.real, Infinity); } }
  }
  return { res, T0: S.T0, T1: S.T0 + S.N * 6e4 };
}
if (!isMainThread) parentPort.postMessage(coin(workerData.day));
else {
  const all = await Promise.all(COINS.map(day => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { day }, resourceLimits: { maxOldGenerationSizeMb: 3600 } }); w.on('message', ok); w.on('error', no); }))), { T0, T1 } = all[0], DAYS = (T1 - T0) / 864e5, f = v => (v >= 0 ? '+' : '') + v.toFixed(0);
  const st = ts => { ts.sort((a, b) => a.t - b.t); let e = 0, w = 0, be = 0, loss = 0; const y = [0, 0, 0, 0], c = ts.map(t => t.c).sort((a, b) => a - b)[ts.length >> 1] || 0; for (const t of ts) { e += t.R; const g = t.R + 0.001 * t.c; w += g > 0.01; be += Math.abs(g) <= 0.01; if (t.R < 0) loss -= t.R; y[Math.min(3, Math.floor((t.o - T0) / (365.25 * 864e5)))] += t.R; } return { n: ts.length, pd: ts.length / DAYS, e, w: 100 * w / (ts.length || 1), be: 100 * be / (ts.length || 1), y, stop: 100 / c, c, loss }; };
  const rows = Object.keys(all[0].res).map(id => { const g = k => st(all.flatMap(a => a.res[id][k])); return { id, real: g('real'), maker: g('maker'), free: g('free'), nocap: g('nocap') }; });
  const name = id => { const [t, w, h, e] = id.split(' '); return `${t} · ${WHY[w]} · ${HOURS[h]} · ${EXIT[e]}`; };
  const H = ['| Rule | Trades a day | Won / break-even | Middle stop | Cost per trade | No cost | 0.10%, all trades | 0.10%, cost cap | per year | 0.04%, cost cap (a day) |', '|---|---|---|---|---|---|---|---|---|---|'];
  const line = r => `| ${name(r.id)} | ${r.nocap.pd.toFixed(1)} | ${r.nocap.w.toFixed(0)}% / ${r.nocap.be.toFixed(0)}% | ${r.nocap.stop.toFixed(2)}% | ${(0.001 * r.nocap.c).toFixed(2)}R | ${f(r.free.e)} | ${f(r.nocap.e)} | ${f(r.real.e)} (${r.real.pd.toFixed(1)}) | ${r.real.y.map(f).join(' / ')} | ${f(r.maker.e)} (${r.maker.pd.toFixed(1)}) |`;
  const cnt = (k, g) => `| ${k} | ${g.length} | ${g.filter(r => r.free.e > 0).length} | ${g.filter(r => r.nocap.e > 0).length} | ${g.filter(r => r.real.e > 0).length} | ${g.filter(r => r.real.y.every(v => v > 0)).length} | ${g.filter(r => r.maker.e > 0).length} |`, skip = r => `- ${name(r.id)}: ${(100 * -r.nocap.e / r.nocap.loss).toFixed(0)}% of its losing trades would have to be skipped, without missing a winner, just to break even.`, core = ['1m gap any part', '5m gap any part'].map(id => rows.find(r => r.id === id));
  const md = ["# Percoco's trading day, 4 years", '', `${COINS.join(', ')} · ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)} · all totals in R. "Cost cap" skips a trade whose cost is over 0.25R.`, '', ...H, ...rows.map(line), '', '| Group | Rules | Positive with no cost | Positive, all trades | Positive, cost cap | Every year | Positive at 0.04% |', '|---|---|---|---|---|---|---|', cnt('All', rows), ...Object.keys(TFS).map(k => cnt(k, rows.filter(r => r.id.startsWith(k + ' ')))), ...Object.keys(WHY).map(k => cnt(WHY[k], rows.filter(r => r.id.split(' ')[1] === k))), '', '## How good would the eye have to be?', '', ...core.map(skip), ''].join('\n');
  writeFileSync(new URL('./percoco-day-results.md', import.meta.url), md); console.log(md);
}
