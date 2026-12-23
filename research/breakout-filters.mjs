// Does a filter make the 30m breakout (breakout30 in bot/spec.mjs) pick better setups? Four years, BTC/ETH/SOL/XRP.
//   node research/fetch-klines.mjs 5m 1461     (once: downloads the candles)
//   node research/breakout-filters.mjs
// Every filter is judged on years 1-2 first; years 3-4 only confirm. A skipped signal leaves the coin free for the next one.
// 0.10% cost per round trip; "bad fills" = entry 5 minutes later, 0.14% cost, longs paying 0.01% funding per 8 hours.
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, emaSeries, adxSeries, BREAKOUT as B } from '../bot/spec.mjs';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], M5 = 3e5, M30 = 18e5, H = 36e5, YR = 365.25 * 864e5, D = {};
const stacked = (cs, ms) => { const f = emaSeries(cs, 20), s = emaSeries(cs, 50), e = emaSeries(cs, 200), at = new Map(cs.map((c, i) => [c.t, i]));
  return t => { const i = at.get(Math.floor(t / ms) * ms - ms); return i == null || e[i] == null ? { st: 0, side: 0 } : { st: f[i] > s[i] && s[i] > e[i] ? 1 : f[i] < s[i] && s[i] < e[i] ? -1 : 0, side: Math.sign(cs[i].c - e[i]), fast: Math.sign(f[i] - s[i]) }; }; };
for (const s of COINS) {
  const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], tb: x[6] }));
  const q = aggregateTf(m, M5, M30), h1 = aggregateTf(m, M5, H), h4 = aggregateTf(m, M5, 4 * H), d1 = aggregateTf(m, M5, 24 * H), adx = adxSeries(h1, 14), at1 = new Map(h1.map((c, i) => [c.t, i]));
  D[s] = { m, q, idx: new Map(m.map((c, i) => [c.t, i])), t1: stacked(h1, H), t4: stacked(h4, 4 * H), td: (() => { const e = emaSeries(d1, 50), at = new Map(d1.map((c, i) => [c.t, i])); return t => { const i = at.get(Math.floor(t / 864e5) * 864e5 - 864e5); return i == null || e[i] == null ? 0 : Math.sign(d1[i].c - e[i]); }; })(),
    adx: t => { const i = at1.get(Math.floor(t / H) * H - H); return i == null || !adx[i] ? null : adx[i].adx; } };
}
const T0 = D.BTC.m[0].t, S = {};
for (const s of COINS) { const { q, m, idx, t1, t4, td, adx } = D[s]; let a = null; const A = []; S[s] = [];
  for (let i = 0; i < q.length; i++) {
    const c = q[i], p = i ? q[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / B.atr; A.push(a); if (i < B.warm) continue;
    let hi = -Infinity, lo = Infinity, v = 0, a200 = 0; for (let k = i - B.look; k < i; k++) { hi = Math.max(hi, q[k].h); lo = Math.min(lo, q[k].l); v += q[k].v; } for (let k = i - 200; k < i; k++) a200 += A[k]; const an = n => { let z = 0; for (let k = i - n; k < i; k++) z += A[k]; return a / (z / n); };
    const d = c.c > hi ? 1 : c.c < lo ? -1 : 0; if (!d) continue; const t = c.t + M30, j = idx.get(t); if (j == null) continue;
    S[s].push({ s, t, j, d, stop: B.stopAtr * a, adx: adx(t), h1: t1(t).st * d, h1f: t1(t).fast * d, h4: t4(t).st * d, h4s: t4(t).side * d, day: td(t) * d, btc: s === 'BTC' ? 1 : D.BTC.t1(t).fast * d, btc4: s === 'BTC' ? 1 : D.BTC.t4(t).side * d,
      vol: c.v / (v / B.look), body: Math.abs(c.c - c.o) / ((c.h - c.l) || 1e-9), close: (d > 0 ? c.c - c.l : c.h - c.c) / ((c.h - c.l) || 1e-9), size: (c.h - c.l) / A[i - 1], width: (hi - lo) / A[i - 1], atr: a / (a200 / 200), a100: an(100), a48: an(48), a240: an(240), flow: d > 0 ? c.tb / c.v : 1 - c.tb / c.v, fresh: i && !(d > 0 ? q[i - 1].c > Math.max(...q.slice(i - 1 - B.look, i - 1).map(x => x.h)) : q[i - 1].c < Math.min(...q.slice(i - 1 - B.look, i - 1).map(x => x.l))), hour: new Date(t).getUTCHours(), wd: new Date(t).getUTCDay(), cost: B.fee * c.c / (B.stopAtr * a) });
  } }
function run(ok, bad) { const out = [];
  for (const s of COINS) { const m = D[s].m; let free = 0;
    for (const g of S[s]) { const i = g.j + (bad ? 1 : 0); if (i < free || i >= m.length || g.cost > B.maxCost || !ok(g)) continue; const d = g.d, e = m[i].o, sl = e - d * g.stop, tp = e + d * B.rr * g.stop; let x = null, k = i;
      for (; k < m.length; k++) { const c = m[k]; if (d > 0 ? c.l <= sl : c.h >= sl) { x = d > 0 ? Math.min(c.o, sl) : Math.max(c.o, sl); break; } if (d > 0 ? c.h >= tp : c.l <= tp) { x = tp; break; } } if (x == null) break;
      out.push({ o: m[i].t, t: m[k].t, R: ((x - e) * d - e * ((bad ? 0.0014 : B.fee) + (bad && d > 0 ? 0.0001 * (k - i) / 96 : 0))) / g.stop }); free = k + 1; } }
  return out.sort((a, b) => a.t - b.t); }
const st = T => { let e = 0, p = 0, dd = 0, w = 0; const y = [0, 0, 0, 0], n = [0, 0, 0, 0]; for (const t of T) { e += t.R; w += t.R > 0; p = Math.max(p, e); dd = Math.max(dd, p - e); const k = Math.min(3, Math.floor((t.o - T0) / YR)); y[k] += t.R; n[k]++; } return { n: T.length, R: e, dd, w: 100 * w / T.length, y, a: (y[0] + y[1]) / (n[0] + n[1]), b: (y[2] + y[3]) / (n[2] + n[3]), aR: y[0] + y[1], bR: y[2] + y[3] }; };
const F = { 'none (live rule)': () => true, 'with 1h trend (EMA 20/50/200)': g => g.h1 > 0, '1h EMA 20 over 50': g => g.h1f > 0, 'with 4h trend': g => g.h4 > 0, 'right side of 4h EMA 200': g => g.h4s > 0, 'right side of daily EMA 50': g => g.day > 0, 'against daily EMA 50': g => g.day < 0,
  'BTC 1h trend agrees': g => g.btc > 0, 'BTC on right side of 4h EMA 200': g => g.btc4 > 0, 'long only': g => g.d > 0, 'fresh break only': g => g.fresh, 'weekdays only': g => g.wd > 0 && g.wd < 6, 'London + New York hours (07-20 UTC)': g => g.hour >= 7 && g.hour < 20, 'Asia hours (00-07 UTC)': g => g.hour < 7 };
for (const x of [15, 20, 25, 30]) F[`ADX 1h over ${x}`] = g => g.adx > x; F['ADX 1h under 25'] = g => g.adx <= 25;
for (const x of [1, 1.5, 2, 3]) F[`volume over ${x}x average`] = g => g.vol > x;
for (const x of [0.5, 0.7]) F[`body over ${Math.round(x * 100)}% of candle`] = g => g.body > x; for (const x of [0.7, 0.85]) F[`closes in outer ${Math.round((1 - x) * 100)}%`] = g => g.close > x;
for (const x of [1, 1.5, 2]) F[`candle over ${x} ATR`] = g => g.size > x; F['candle under 2.5 ATR'] = g => g.size < 2.5;
for (const x of [4, 5, 6]) F[`tight range before (under ${x} ATR)`] = g => g.width < x; F['wide range before (over 6 ATR)'] = g => g.width >= 6;
for (const x of [0.8, 1, 1.2]) { F[`volatility under ${x}x its norm`] = g => g.atr < x; F[`volatility over ${x}x its norm`] = g => g.atr >= x; } for (const x of [0.5, 0.55]) F[`order flow over ${Math.round(x * 100)}%`] = g => g.flow > x;
const DAYS = (D.BTC.m.at(-1).t - T0) / 864e5, f = v => (v >= 0 ? '+' : '') + v.toFixed(0), f3 = v => (v >= 0 ? '+' : '') + v.toFixed(3);
const row = (k, ok) => { const r = st(run(ok)), z = st(run(ok, 1)); return { k, r, z, l: `| ${k} | ${(r.n / DAYS).toFixed(2)} | ${r.w.toFixed(0)}% | ${f(r.R)} | ${f3(r.a)} | ${f3(r.b)} | ${r.y.map(f).join(' / ')} | ${r.dd.toFixed(0)} | ${f(z.R)} |` }; };
const HD = ['| Filter | Trades a day | Won | Total R | Average R, years 1-2 | Average R, years 3-4 | Per year | Max DD | Total R, bad fills |', '|---|---|---|---|---|---|---|---|---|'];
const one = Object.entries(F).map(([k, v]) => row(k, v)), base = one[0], rest = one.slice(1).sort((x, y) => y.r.a - x.r.a);
// pairs of the filters that beat the live rule in years 1-2 with enough trades left
const good = rest.filter(x => x.r.a > base.r.a && x.r.aR > 0.6 * base.r.aR && x.r.n > 0.5 * base.r.n).map(x => x.k), pairs = [];
for (let i = 0; i < good.length; i++) for (let j = i + 1; j < good.length; j++) pairs.push(row(good[i] + ' + ' + good[j], g => F[good[i]](g) && F[good[j]](g)));
pairs.sort((x, y) => y.r.a - x.r.a);
const conf = l => `${l.filter(x => x.r.a > base.r.a).length} of ${l.length} beat it in years 1-2; of those ${l.filter(x => x.r.a > base.r.a && x.r.b > base.r.b).length} also in years 3-4`;
// The volatility filter up close: neighbours, coins, and a placebo (the same filter fed with volatility from another moment, 4 weeks to 47 months away)
const near = []; for (const [n, key] of [[48, 'a48'], [100, 'a100'], [200, 'atr'], [240, 'a240']]) for (const x of [0.9, 1, 1.1]) near.push(row(`ATR over ${x}x its average of ${n} candles`, g => g[key] >= x));
const vol = g => g.atr >= 1, real = st(run(vol)), span = D.BTC.m.at(-1).t - T0, series = {}; for (const s of COINS) { const q = D[s].q; let a = null, sum = 0; const A = [], v = []; q.forEach((c, i) => { const p = i ? q[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / B.atr; v.push(i > 200 ? a / (sum / 200) : 1); A.push(a); sum += a - (i >= 200 ? A[i - 200] : 0); }); series[s] = v; }
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, fake = [];
for (let z = 0; z < 400; z++) { const off = Math.floor((28 * 864e5 + rnd() * (span - 56 * 864e5)) / M30); fake.push(st(run(g => { const v = series[g.s]; return v[(Math.floor((g.t - T0) / M30) + off) % v.length] >= 1; }))); }
const beat = fake.filter(x => x.R >= real.R).length, med = [...fake].sort((a, b) => a.R - b.R), hiVol = S, sig = ok => { const T = []; for (const s of COINS) for (const g of S[s]) if (ok(g)) T.push(g); return T.length; };
const extra = ['## The volatility filter up close', '', ...HD, ...near.map(x => x.l), '', `Per coin, live rule against filtered: ${COINS.map(s => `${s} ${f(st(run(g => g.s === s)).R)} / ${f(st(run(g => g.s === s && vol(g))).R)}`).join(', ')}.`, `Signals that pass: ${(100 * sig(vol) / sig(() => true)).toFixed(0)}%.`, `Placebo: 400 filters built from volatility at another moment gave ${f(med[20].R)} to ${f(med[379].R)}R (middle ${f(med[200].R)}R); ${beat} of 400 reached the real filter's ${f(real.R)}R. About 40 filters were tried, so allow for luck.`, ''];
const md = ['# Filters for the 30m breakout, 4 years', '', '0.10% cost. Sorted by the average per trade in years 1-2; years 3-4 confirm.', '', ...HD, base.l, ...rest.map(x => x.l), '', `Single filters against the live rule: ${conf(rest)}.`, '', '## Pairs, best 15 in years 1-2', '', ...HD, ...pairs.slice(0, 15).map(x => x.l), '', `Pairs against the live rule: ${conf(pairs)}.`, '', ...extra].join('\n');
writeFileSync(new URL('./breakout-filters-results.md', import.meta.url), md); console.log(md);
