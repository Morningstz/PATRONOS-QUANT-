// One open position at a time over all four coins, all out at 3R, the way James describes Percoco's trading. His videos are titled
// "... Risking $2k": $2,000 is what he loses at the stop, not the margin or the position. Four years, BTC/ETH/SOL/XRP, 0.10% cost.
//   node research/fetch-klines.mjs 1m 1461 <endMs> 1m4y     (once: downloads the candles)
//   node research/percoco-one.mjs
// His entry (rules of percoco-day.mjs): 15m chart gives the reason, a strong 1m or 5m candle closes above the last swing high and leaves
// a gap, limit at the middle of the gap for 20 candles, stop outside the gap candle. Bot = the 30m breakout with the volatility filter.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { COINS, series, agg, flip, indicators, bigGaps } from './percoco-models.mjs';

const WAIT = 20, FEE = 0.001, CAP = 0.25, RR = [3, 4], DAY = 864e5, off = {};
const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' });
const nyMin = t => { const d = Math.floor(t / DAY), o = off[d] ??= (+fmt.format(d * DAY + 432e5) - 12) * 60; return (((t / 6e4 + o) % 1440) + 1440) % 1440; };
const open = t => { const m = nyMin(t), w = new Date(t).getUTCDay(); return w > 0 && w < 6 && m >= 570 && m < 690; };
const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };

function find(q, m) { // long side of chart q (m = candle length in minutes), as in percoco-day.mjs; only closed candles are used
  const { o, h, l, c, M } = q, x = indicators(q), r = 15 / m, Q = agg({ ...q, N: M }, r), X = indicators(Q), e1 = ema(Q.c, 20), e2 = ema(Q.c, 50), gaps = bigGaps(q, r, 60 / m), D = 1440 / m, dl = [], out = [];
  for (let d = 0; d < Math.floor(M / D); d++) { let L = Infinity; for (let k = d * D; k < (d + 1) * D; k++) L = Math.min(L, l[k]); dl.push(L); }
  for (let i = 300 * r; i < M - 1; i++) {
    const A = x.atr[i - 2], g0 = h[i - 2], g1 = l[i]; if (!(g1 - g0 > 0.1 * A && c[i - 1] - o[i - 1] > A)) continue;
    const a = x.nH[i]; if (!a) continue; const p = x.PH[a - 1]; if (!(p < i - 2 && c[i - 3] <= h[p] && c[i] > h[p])) continue;
    let top = -Infinity; for (let k = p; k <= i; k++) top = Math.max(top, h[k]);
    const b = Math.floor((i + 1) / r) - 1, d = Math.floor(i / D) - 1; let rsi = false, low = Infinity;
    for (let k = b - 7; k <= b; k++) if (X.rsi[k] < 30) rsi = true; for (let k = Math.max(0, i - 240 / m); k <= i; k++) low = Math.min(low, l[k]);
    const gap = !!gaps(i), n = gap + (low < dl[d] && c[i] > dl[d]) + rsi + (e1[b] > e2[b]);
    out.push({ i, px: (g0 + g1) / 2, sl: Math.min(l[i - 2], l[i - 1]) - 0.1 * A, be: top, gap, n });
  }
  return out;
}
/* Every signal played out on its own; which ones are really taken is decided later, over all coins together. */
function play(S, sg, m, q, rr, be) {
  const { o, h, l, N, T0 } = S, out = [];
  for (let n = 0; n < sg.length; n++) {
    const g = sg[n], d = g.d, i0 = (g.i + 1) * m; let i = i0, e;
    if (g.st) { if (i0 >= N) continue; e = o[i0]; }
    else { const end = Math.min(N, i0 + WAIT * m, n + 1 < sg.length ? (sg[n + 1].i + 1) * m : N); for (; i < end; i++) if (d > 0 ? l[i] <= g.px : h[i] >= g.px) break; if (i >= end) continue; e = d > 0 ? Math.min(o[i], g.px) : Math.max(o[i], g.px); }
    const R = g.st || (e - g.sl) * d; if (!(R > 0) || FEE * e / R > CAP) continue;
    let sl = e - d * R, k = i, got = null; const tp = e + d * rr * R;
    for (; k < N; k++) {
      if (d > 0 ? l[k] <= sl : h[k] >= sl) { got = ((d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl)) - e) * d / R; break; }
      if ((g.st || k > i) && (d > 0 ? h[k] >= tp : l[k] <= tp)) { got = rr; break; }
      if (be && !g.st && (k + 1) % m === 0 && (q.c[(k + 1) / m - 1] - g.be) * d > 0) sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e);
    }
    if (got != null) out.push({ o: T0 + i * 6e4, t: T0 + k * 6e4, c: e / R, g: got });
  }
  return out;
}
function coin(s) {
  const S = series(s, '1m4y', 6e4), res = {};
  for (const [tn, m] of [['1m', 1], ['5m', 5]]) {
    const q = agg(S, m), all = [1, -1].flatMap(d => find(d > 0 ? q : flip(q), m).map(g => ({ ...g, d, px: g.px * d, sl: g.sl * d, be: g.be * d }))).sort((a, b) => a.i - b.i), at = g => S.T0 + (g.i + 1) * m * 6e4;
    for (const [w, ok] of [['15m gap holds', g => g.gap], ['at least 2 reasons', g => g.n >= 2]]) for (const [hr, hk] of [['New York open', g => open(at(g))], ['any hour', () => true]]) for (const rr of RR) for (const be of [1, 0]) res[`His entry ${tn} · ${w}|${hr}|${rr}|${be ? 'yes' : 'no'}`] = play(S, all.filter(g => ok(g) && hk(g)), m, q, rr, be);
  }
  const q = agg(S, 30), x = indicators(q), br = [];
  for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k]; if (x.atr[i] >= a / 200) br.push({ i, d, st: 3 * x.atr[i] }); }
  for (const [hr, hk] of [['New York open', g => open(S.T0 + (g.i + 1) * 18e5)], ['any hour', () => true]]) for (const rr of RR) res[`Bot breakout 30m|${hr}|${rr}|no`] = play(S, br.filter(hk), 30, q, rr, 0);
  return { res, T0: S.T0, T1: S.T0 + S.N * 6e4 };
}
if (!isMainThread) parentPort.postMessage(coin(workerData.one));
else {
  const all = []; for (let i = 0; i < 4; i += 2) all.push(...await Promise.all(COINS.slice(i, i + 2).map(one => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { one }, resourceLimits: { maxOldGenerationSizeMb: 3600 } }); w.on('message', ok); w.on('error', no); }))));
  const { T0, T1 } = all[0], YR = 365.25 * DAY, weeks = (T1 - T0) / DAY / 7, f = v => (v >= 0 ? '+' : '') + v.toFixed(0), $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
  // slot: 'one' = one position over all coins; 'day' = also at most one trade a New York day; 'coin' = one per coin (four at once)
  const pick = (id, slot) => { const byCoin = all.map((a, n) => a.res[id].map(t => ({ ...t, n }))), out = []; let free = 0, last = -1; const fr = [0, 0, 0, 0];
    for (const t of byCoin.flat().sort((a, b) => a.o - b.o)) { const d = Math.floor((t.o - 4 * 36e5) / DAY); if (slot === 'coin' ? t.o <= fr[t.n] : t.o <= free || (slot === 'day' && d === last)) continue; free = fr[t.n] = t.t; last = d; out.push(t); } return out.sort((a, b) => a.t - b.t); };
  const st = (ts, fee = FEE) => { let e = 0, p = 0, dd = 0, w = 0, w1 = 5000, p1 = 5000, d1 = 0, run = 0, max = 0, b2 = 5000, bust = null; const y = [0, 0, 0, 0];
    for (const t of ts) { const R = t.g - fee * t.c; e += R; w += t.g > 0.01; p = Math.max(p, e); dd = Math.max(dd, p - e); y[Math.min(3, Math.floor((t.o - T0) / YR))] += R; w1 *= 1 + R / 100; p1 = Math.max(p1, w1); d1 = Math.max(d1, 1 - w1 / p1); if (R < 0) max = Math.max(max, ++run); else run = 0; if (!bust) { b2 += 2000 * R; if (b2 < 2000) bust = t; } }
    return { n: ts.length, e, dd, w: 100 * w / (ts.length || 1), y, w1: w1 - 5000, d1: 100 * d1, max, bust, b2 }; };
  const rows = [], line = (id, slot) => { const ts = pick(id, slot), r = st(ts), z = st(ts, 0), stops = ts.map(t => 100 / t.c).sort((a, b) => a - b), [n, hr, rr, be] = id.split('|'); rows.push({ slot, id, r });
    return `| ${n} | ${hr} | 1:${rr} | ${be} | ${(r.n / weeks).toFixed(1)} | ${r.w.toFixed(0)}% | ${(stops[stops.length >> 1] || 0).toFixed(2)}% | ${f(z.e)}R | ${f(r.e)}R | ${r.y.map(f).join(' / ')} | ${r.dd.toFixed(0)}R | ${r.max} | ${$(r.w1)} (${f(r.w1 / 50)}%) | ${r.d1.toFixed(0)}% | ${r.bust ? new Date(r.bust.t).toISOString().slice(0, 10) + `, trade ${ts.indexOf(r.bust) + 1}` : 'no'} |`; };
  const H = ['| Rule | Hours | Target | Stop to entry | Trades a week | Won | Middle stop | Before cost | After 0.10% cost | Per year | Deepest drop | Losing run | $5,000 at 1% risk | Drop | $5,000 at $2,000 risk: too small for the next trade |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'], ids = Object.keys(all[0].res);
  const md = ['# One position at a time', '', `${COINS.join(', ')} · ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)}. R = the amount lost at the stop.`, ''];
  for (const [slot, name] of [['one', 'One position over all four coins'], ['day', 'One position, and at most one trade a day'], ['coin', 'For comparison: one position per coin (as the bot does now)']]) md.push(`## ${name}`, '', ...H, ...ids.map(id => line(id, slot)), '');
  writeFileSync(new URL('./percoco-one-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
