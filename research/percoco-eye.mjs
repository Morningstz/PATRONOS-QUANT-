// What Percoco decides by eye, turned into numbers. Writes every possible entry (1m, 5m, 15m chart) with the things he points at in his
// example trades, and how the trade ended, to research/data/percoco-eye.csv. percoco-eye.py then tests whether they pick better trades.
//   node research/percoco-eye.mjs && python3 research/percoco-eye.py     (candles: see percoco-day.mjs; Python needs numpy, scikit-learn)
// Entry, stop and break-even as in percoco-day.mjs. Trades whose cost is over 0.25R are left out. Only closed candles feed the features.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createWriteStream } from 'node:fs';
import { COINS, series, agg, flip, indicators, bigGaps } from './percoco-models.mjs';

const TFS = { 1: 15, 5: 15, 15: 60 }, WAIT = 20, FEE = 0.001, CAP = 0.25; // entry chart: the bigger chart, in minutes
const LIST = ['gap', 'push', 'fib', 'line', 'place', 'room', 'stretched', 'opens', 'clean']; // his checklist, 1 or 0 each
const NUM = ['tf', 'dir', 'cost', 'gapSize', 'body', 'pull', 'range24', 'toDay', 'to24', 'rsiBig', 'rsiLow', 'rsiSmall', 'er', 'trendBig', 'trendDay', 'btc', 'volat', 'legAtr', 'legBars', 'dropAtr', 'swept', 'lineGap', 'force', 'hour', 'weekday'];
export const HEAD = ['coin', 'order', 'open', 'close4', 'close2', 'r4', 'r2', ...LIST, ...NUM];
const clock = {}, mins = (tz, t) => { const k = tz + Math.floor(t / 864e5), o = clock[k] ??= (() => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Math.floor(t / 864e5) * 864e5 + 432e5).split(':').map(Number); return h * 60 + m - 720; })(); return (((t / 6e4 + o) % 1440) + 1440) % 1440; };
const opens = t => [['Asia/Tokyo', 540], ['Europe/London', 480], ['America/New_York', 570]].some(([z, a]) => { const m = mins(z, t); return m >= a && m < a + 120; });
const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };
const slope = (q, s) => { const a = ema(q.c, 20), b = ema(q.c, 50), x = indicators(q).atr; return i => (i < 60 ? 0 : s * (a[i] - b[i]) / x[i]); };

function sim(S, i0, m, d, px, sl, be, rsi, half) { // one trade on its own; half: 2R then until the 15m RSI is stretched
  const { o, h, l, c, N } = S; let i = i0; const end = Math.min(N, i0 + WAIT * m); for (; i < end; i++) if (d > 0 ? l[i] <= px : h[i] >= px) break; if (i >= end) return null;
  const e = d > 0 ? Math.min(o[i], px) : Math.max(o[i], px), R = (e - sl) * d, cost = FEE * e / R; if (!(R > 0) || cost > CAP) return null;
  let tp = e + d * (half ? 2 : 4) * R, left = 1, got = 0;
  for (let k = i; k < N; k++) {
    if (d > 0 ? l[k] <= sl : h[k] >= sl) return { i, k, R: got + left * ((d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl)) - e) * d / R - cost };
    if (k > i && (d > 0 ? h[k] >= tp : l[k] <= tp)) { if (half && left === 1) { got = 1; left = 0.5; tp = e + d * 15 * R; } else return { i, k, R: got + left * (tp - e) * d / R - cost }; }
    if ((k + 1) % m === 0 && (c[k] - be) * d > 0) sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e);
    if (left < 1 && (k + 1) % 15 === 0) { const v = rsi[(k + 1) / 15 - 1]; if (d > 0 ? v > 70 : v < 30) return { i, k, R: got + left * (c[k] - e) * d / R - cost }; }
  }
  return null;
}
function coin(s) {
  const S = series(s, '1m4y', 6e4), rsi15 = indicators(agg(S, 15)).rsi, B = s === 'BTC' ? S : series('BTC', '1m4y', 6e4), btc = slope(agg(B, 60), 1), rows = [];
  for (const [m, big] of Object.entries(TFS).map(([a, b]) => [+a, b])) for (const d of [1, -1]) {
    const q0 = agg(S, m), q = d > 0 ? q0 : flip(q0), { o, h, l, c, M } = q, x = indicators(q), r = big / m, Q = agg({ ...q, N: M }, r), X = indicators(Q), D = 1440 / m, day = agg({ ...q, N: M }, D), H1 = agg({ ...q, N: M }, 60 / m), tb = slope(Q, 1), t1 = slope(day, 1), gaps = bigGaps(q, r, Math.max(4, 60 / m)), slow = ema(x.atr, 200);
    for (let i = Math.max(300 * r, 60 * D); i < M - 1; i++) {
      const A = x.atr[i - 2], g0 = h[i - 2], g1 = l[i]; if (!(g1 - g0 > 0.1 * A && c[i - 1] - o[i - 1] > A)) continue;
      const a = x.nH[i], z = x.nL[i]; if (a < 2 || z < 2) continue; const p = x.PH[a - 1], p0 = x.PH[a - 2]; if (!(p < i - 2 && c[i - 3] <= h[p] && c[i] > h[p])) continue;
      const px = (g0 + g1) / 2, sl = Math.min(l[i - 2], l[i - 1]) - 0.1 * A, R = px - sl; if (!(R > 0) || FEE * Math.abs(px) / R > CAP) continue;
      let top = -Infinity, bot = Infinity, lowAt = i; for (let k = p; k <= i; k++) { top = Math.max(top, h[k]); if (l[k] < bot) { bot = l[k]; lowAt = k; } }
      let H = -Infinity, L = Infinity, path = 0; for (let k = i - D + 1; k <= i; k++) { H = Math.max(H, h[k]); L = Math.min(L, l[k]); }
      const b = Math.floor((i + 1) / r) - 1, dd = Math.floor((i + 1) / D) - 1; for (let k = b - 15; k <= b; k++) path += Math.abs(Q.c[k] - Q.c[k - 1]);
      let rl = 100, low4 = Infinity; for (let k = b - 7; k <= b; k++) rl = Math.min(rl, X.rsi[k]); for (let k = Math.max(0, i - 240 / m); k <= i; k++) low4 = Math.min(low4, l[k]);
      const line = k => h[p] + (h[p] - h[p0]) / (p - p0) * (k - p), lineGap = Math.min(Math.abs(px - line(i)) / A, 10), pull = (top - px) / (top - bot), t = S.T0 + (i + 1) * m * 6e4, er = Math.abs(Q.c[b] - Q.c[b - 16]) / (path || 1e-12), body = (c[i - 1] - o[i - 1]) / A, r24 = (px - L) / (H - L || 1e-12), toDay = (day.h[dd] - px) / R, to24 = (H - px) / R;
      const f4 = sim(S, (i + 1) * m, m, d, px * d, sl * d, top * d, rsi15, false); if (!f4) continue; const f2 = sim(S, (i + 1) * m, m, d, px * d, sl * d, top * d, rsi15, true); if (!f2) continue;
      const clip = (v, w = 20) => +Math.max(-w, Math.min(w, v)).toFixed(4), w = new Date(t);
      rows.push([s, t, S.T0 + f4.i * 6e4, S.T0 + f4.k * 6e4, S.T0 + f2.k * 6e4, +f4.R.toFixed(4), +f2.R.toFixed(4),
        +!!gaps(i), +(body >= 1.5), +(pull >= 0.5 && pull <= 0.705), +(h[p] < h[p0] && c[i - 3] <= line(i - 3) && c[i] > line(i)), +(r24 < 0.5), +(Math.max(toDay, to24) >= 4), +(rl < 30), +opens(t), +(er >= 0.3),
        m, d, clip(FEE * Math.abs(px) / R), clip((g1 - g0) / A), clip(body), clip(pull), clip(r24), clip(toDay), clip(to24), clip(X.rsi[b], 100), clip(rl, 100), clip(x.rsi[i], 100), clip(er), clip(tb(b)), clip(t1(dd)), clip(d * btc(Math.floor((i + 1) * m / 60) - 1)), clip(x.atr[i] / slow[i]), clip((top - bot) / A, 50), clip(i - lowAt, 200), clip((h[p0] - bot) / A, 50), +(low4 < day.l[dd] && c[i] > day.l[dd]), clip(lineGap), clip(body * (g1 - g0) / A), w.getUTCHours(), w.getUTCDay()].join(','));
    }
  }
  return rows;
}
if (!isMainThread) parentPort.postMessage(coin(workerData.eye));
else {
  const all = await Promise.all(COINS.map(eye => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { eye }, resourceLimits: { maxOldGenerationSizeMb: 3600 } }); w.on('message', ok); w.on('error', no); })));
  const f = createWriteStream(new URL('./data/percoco-eye.csv', import.meta.url)); f.write(HEAD.join(',') + '\n'); for (const r of all) f.write(r.join('\n') + '\n'); f.end(); console.log('entries', all.map(r => r.length).join(' / '));
}
