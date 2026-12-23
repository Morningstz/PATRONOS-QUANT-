// Gold that trades more often than the 4h pullback: which rule still holds up?
//   node research/gold.mjs        (first: it downloads the candles)
//   node research/gold-often.mjs
// PAXG (tokenised gold, 15m candles, Sep 2020 to 10 Dec 2025) and XAUUSDT (5m candles, 11 Dec 2025 on, real funding). 0.10% per round trip.
// A "live" breakout is checked at every 5m (PAXG: 15m) close, a "closed" one only when its own candle closes. The stop counts first.
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, emaSeries } from '../bot/spec.mjs';
import { stepGold, GOLD } from '../bot/gold.mjs';

const H = 36e5, DAY = 864e5, CUT = Date.UTC(2025, 11, 11), FEE = GOLD.fee;
const rd = n => JSON.parse(readFileSync(new URL('./data/' + n, import.meta.url)));
const P = rd('gold-paxg-15m.json').filter(c => c.t < CUT), X = rd('gold-xau-5m.json'), F = rd('gold-funding.json');
const paid = (a, b, d) => F.reduce((s, [t, r]) => s + (t > a && t <= b ? r * d : 0), 0);

function agg(cs, ms) {
  const out = []; let c = null;
  for (const x of cs) {
    const b = Math.floor(x.t / ms) * ms;
    if (!c || c.t !== b) { if (c) out.push(c); c = { ...x, t: b }; }
    else { c.h = Math.max(c.h, x.h); c.l = Math.min(c.l, x.l); c.c = x.c; }
  }
  return out;
}
function atr(cs) {
  let a = null;
  return cs.map((c, i) => { const p = i ? cs[i - 1].c : c.o, t = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? t : a + (t - a) / 14; return a; });
}
/* 4h trend at time t (asked oldest first): EMA 20/50/200 stacked on closed candles. */
function trend4(D) {
  const h = agg(D, 4 * H), f = emaSeries(h, 20), s = emaSeries(h, 50), e = emaSeries(h, 200); let k = -1;
  return t => { while (k + 1 < h.length && h[k + 1].t + 4 * H <= t) k++; if (k < 200) return 0; return f[k] > s[k] && s[k] > e[k] ? 1 : f[k] < s[k] && s[k] < e[k] ? -1 : 0; };
}
function range(cs, from, to) { let h = -Infinity, l = Infinity; for (let k = from; k < to; k++) { h = Math.max(h, cs[k].h); l = Math.min(l, cs[k].l); } return [h, l]; }

/* Entry times: Map(open time of the entry candle -> {d, stop}). */
function liveSignals(D, o) {
  const S = new Map(), cs = agg(D, o.tf), A = atr(cs), tr = trend4(D), step = D[1].t - D[0].t; let j = -1, h = 0, l = 0;
  for (let i = 1; i < D.length; i++) {
    const c = D[i], j0 = j; while (j + 1 < cs.length && cs[j + 1].t + o.tf <= c.t) j++;
    if (j < 250) continue;
    if (j !== j0) [h, l] = range(cs, j - o.n + 1, j + 1);
    const p = D[i - 1].c, d = c.c > h && p <= h ? 1 : c.c < l && p >= l ? -1 : 0;
    if (d && d === tr(c.t + step)) S.set(c.t + step, { d, stop: o.st * A[j] });
  }
  return S;
}
function closeSignals(D, o) {
  const S = new Map(), cs = agg(D, o.tf), A = atr(cs), tr = trend4(D), f = emaSeries(cs, 20); let g = 0, q = 0, r = 50;
  for (let i = 1; i < cs.length; i++) {
    const c = cs[i], x = c.c - cs[i - 1].c, r0 = r; g += (Math.max(x, 0) - g) / 14; q += (Math.max(-x, 0) - q) / 14; r = 100 - 100 / (1 + g / (q || 1e-9));
    if (i < 250) continue;
    const t = tr(c.t + o.tf); if (!t) continue;
    let ok = false;
    if (o.k === 'pullback') ok = t > 0 ? c.l <= f[i] && c.c > f[i] && c.c > c.o : c.h >= f[i] && c.c < f[i] && c.c < c.o;
    if (o.k === 'rsi') ok = t > 0 ? r0 < 40 && r >= 40 : r0 > 60 && r <= 60;
    if (o.k === 'closed') { const [h, l] = range(cs, i - o.n, i); ok = t > 0 ? c.c > h : c.c < l; }
    if (ok) S.set(c.t + o.tf, { d: t, stop: o.st * A[i] });
  }
  return S;
}
function run(D, o, fund) {
  const S = o.k === 'live' ? liveSignals(D, o) : closeSignals(D, o), out = []; let p = null;
  for (const c of D) {
    if (!p) { const s = S.get(c.t); if (s && FEE * c.o / s.stop <= GOLD.maxCost) p = { d: s.d, e: c.o, sl: c.o - s.d * s.stop, R: s.stop, t: c.t, tp: c.o + s.d * o.rr * s.stop }; }
    if (!p) continue;
    const d = p.d; let x = null;
    if ((c.o - p.sl) * d <= 0) x = c.o; else if (d > 0 ? c.l <= p.sl : c.h >= p.sl) x = p.sl; else if (d > 0 ? c.h >= p.tp : c.l <= p.tp) x = p.tp;
    if (x != null) { out.push({ t: p.t, d, R: ((x - p.e) * d - (FEE + (fund ? paid(p.t, c.t, d) : 0)) * p.e) / p.R }); p = null; }
  }
  return out;
}
function sum(T) { let e = 0, p = 0, dd = 0, w = 0; for (const t of T) { e += t.R; w += t.R > 0; p = Math.max(p, e); dd = Math.max(dd, p - e); } return { n: T.length, R: e, dd, w: 100 * w / (T.length || 1) }; }
const months = D => (D.at(-1).t - D[0].t) / DAY / 30.44 - 1.4, pm = months(P), xm = months(X);
const f1 = v => (v >= 0 ? '+' : '') + v.toFixed(1), cell = (s, m) => `${(s.n / m).toFixed(1)} | ${s.w.toFixed(0)}% | ${f1(s.R)} | ${s.dd.toFixed(0)}`;

const V = [];
for (const [tn, tf] of [['15m', 9e5], ['30m', 18e5], ['1h', H], ['2h', 2 * H], ['4h', 4 * H]])
  for (const [st, rr] of [[1.5, 2], [2, 2], [2, 3]])
    for (const k of ['pullback', 'rsi', 'closed', 'live']) if (k !== 'live' || tf >= H) V.push({ k, tn, tf, n: 20, st, rr });
const NAME = { pullback: 'EMA 20 pullback', rsi: 'RSI 40/60 dip', closed: '20-candle breakout, at the candle close', live: '20-candle breakout, live' };
const rows = V.map(o => ({ o, a: sum(run(P, o)), b: sum(run(X, o, true)) })).sort((x, y) => y.a.R + y.b.R - x.a.R - x.b.R);

// the chosen rule: years, neighbours, uncertainty, and the bot's own code
const best = { k: 'live', tf: 2 * H, n: 20, st: 2, rr: 3 }, A = run(P, best), years = {};
for (const t of A) { const k = new Date(t.t).getUTCFullYear(); years[k] = (years[k] || 0) + t.R; }
let N = 0, okA = 0, okB = 0;
for (const n of [10, 15, 20, 25, 30]) for (const st of [1.5, 2, 2.5]) for (const rr of [2, 3, 4]) { const o = { ...best, n, st, rr }; N++; okA += sum(run(P, o)).R > 0; okB += sum(run(X, o, true)).R > 0; }
function ci(T) {
  let seed = 7; const m = [], rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 5000; i++) { let a = 0; for (let j = 0; j < T.length; j++) a += T[Math.floor(rnd() * T.length)].R; m.push(a / T.length); }
  m.sort((p, q) => p - q); return `${m[125].toFixed(2)} to ${m[4875].toFixed(2)}R`;
}
const h2 = aggregateTf(X, 3e5, 2 * H), from = h2[500].t;
const bot = stepGold(X, h2, { engine: 'gold', lastT: from - 1, pos: null }, { marginUsd: 100, lev: 20, maxRiskUsd: 200 }).closed
  .map(t => ({ ...t, d: t.dir, R: t.R - paid(t.opened, t.t, t.dir) * t.entry / Math.abs(t.entry - t.sl0) }));
const mid = a => a.sort((p, q) => p - q)[a.length >> 1].toFixed(0), split = T => `long ${f1(sum(T.filter(t => t.d > 0)).R)}R, short ${f1(sum(T.filter(t => t.d < 0)).R)}R`;
const a = sum(A), b = sum(bot);
const md = ['# Gold that trades more often', '', 'Every rule trades only with the 4h trend (EMA 20/50/200 stacked). PAXG Sep 2020 to 10 Dec 2025, XAUUSDT 11 Dec 2025 on. 0.10% cost per round trip, real funding on XAUUSDT.', '',
  '## Chosen: 2h range breakout, live, stop 2 ATR, target 3R', '',
  `- PAXG: ${a.n} trades, ${a.w.toFixed(0)}% won, ${f1(a.R)}R, max drawdown ${a.dd.toFixed(0)}R; ${split(A)}. Per year: ${Object.entries(years).map(([k, v]) => `${k} ${f1(v)}`).join(', ')}.`,
  `- XAUUSDT, the bot's own code: ${b.n} trades in ${((X.at(-1).t - from) / DAY / 30.44).toFixed(0)} months, ${b.w.toFixed(0)}% won, ${f1(b.R)}R, max drawdown ${b.dd.toFixed(0)}R; ${split(bot)}. With $100 x 20 the middle loss is $${mid(bot.filter(t => t.pnl < 0).map(t => -t.pnl))}, the middle win $${mid(bot.filter(t => t.pnl > 0).map(t => t.pnl))}.`,
  `- Average per trade, 95% range: PAXG ${ci(A)}, XAUUSDT ${ci(bot)}.`,
  `- ${N} nearby settings (10 to 30 candles, stop 1.5 to 2.5 ATR, target 2 to 4R): ${okA} made money on PAXG, ${okB} on XAUUSDT.`,
  '- The rule was picked with both sets in view, out of about 300 variants, so neither set is a clean out-of-sample test. Expect less than these numbers.', '',
  '## Rules compared, best total first', '', '| Rule | Chart | Stop / target | PAXG a month | Win | Total R | Max DD | XAUUSDT a month | Win | Total R | Max DD |', '|---|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map(({ o, a, b }) => `| ${NAME[o.k]} | ${o.tn} | ${o.st} ATR / ${o.rr}R | ${cell(a, pm)} | ${cell(b, xm)} |`), ''];
writeFileSync(new URL('./gold-often-results.md', import.meta.url), md.join('\n'));
console.log(md.join('\n'));
