// More than 14 trades a week: does any version of the breakout still hold up? Four coins, $5,000, $100 x 125, server loss stop on.
//   node research/often.mjs 15 | 30 | near | bot2  (15m candles, 30m candles, the neighbours of the best frequent version; bot2 = Bot 2's own entry with other targets and stops)
// "middle" = middle of 27 small variations as in settings-grid.mjs; "bad fills" = 0.18% cost instead of 0.10%; years = result per year of the
// base run. Volatility filter on: 200 candles of the same timeframe.
import { readFileSync } from 'node:fs';
import { aggregateTf } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], DAY = 864e5, M5 = 3e5, START = 5000, mode = process.argv[2], TF = mode === '15' ? 9e5 : 18e5, D = {};
let T0 = Infinity, T1 = 0;
for (const s of COINS) {
  const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })), b = aggregateTf(m, M5, TF), atr = [], ok = []; let a = null, sum = 0;
  b.forEach((c, i) => { const p = i ? b[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / 14; ok.push(i >= 200 && a >= sum / 200); atr.push(a); sum += a - (i >= 200 ? atr[i - 200] : 0); });
  D[s] = { m, b, atr, ok, at: new Map(m.map((c, i) => [c.t, i])) }; T0 = Math.min(T0, m[0].t); T1 = Math.max(T1, m.at(-1).t);
}
function signals(look, stopAtr, rr, vol) {
  const out = [];
  COINS.forEach((s, k) => { const { m, b, atr, ok, at } = D[s];
    for (let n = 250; n < b.length; n++) {
      if (vol && !ok[n]) continue; let hi = -Infinity, lo = Infinity; for (let q = n - look; q < n; q++) { if (b[q].h > hi) hi = b[q].h; if (b[q].l < lo) lo = b[q].l; }
      const e = b[n].c, d = e > hi ? 1 : e < lo ? -1 : 0; if (!d) continue; const R = stopAtr * atr[n]; if (0.001 * e / R > 0.25) continue;
      const i = at.get(b[n].t + TF - M5); if (i == null) continue; const sl = e - d * R, tp = e + d * rr * R; let px = null, j = i + 1;
      for (; j < m.length; j++) { const c = m[j]; if ((c.o - sl) * d <= 0) px = c.o; else if (d > 0 ? c.l <= sl : c.h >= sl) px = sl; else if (d > 0 ? c.h >= tp : c.l <= tp) px = tp; if (px != null) break; }
      if (px != null) out.push({ k, o: b[n].t + TF, x: m[j].t + M5, stop: R / e, move: (px - e) * d / e });
    } });
  return out.sort((a, b) => a.o - b.o || a.k - b.k);
}
function sim(list, cap, e, lag, cost) {
  let w = START, pk = w, dd = 0, D0, W0, wd = w, ww = w, dl = 0, wl = 0, open = [], n = 0; const y = [];
  const roll = t => { const d = Math.floor(t / DAY), k = Math.floor((d + 3) / 7); if (d !== D0) { D0 = d; dl = 0; wd = w; } if (k !== W0) { W0 = k; wl = 0; ww = w; } const yr = Math.min(3, Math.floor((t - T0) / (365.25 * DAY))); while (y.length < yr) y.push(w); };
  const settle = t => { if (!open.some(p => p.x + lag <= t)) return; const done = open.filter(p => p.x + lag <= t).sort((a, b) => a.x - b.x); open = open.filter(p => p.x + lag > t);
    for (const p of done) { roll(p.x); if (!p.q) continue; const g = p.q * (p.move - cost); w += g; dl += g; wl += g; n++; pk = Math.max(pk, w); dd = Math.max(dd, (pk - w) / pk); } };
  for (const g of list) { settle(g.o); roll(g.o); if (open.some(p => p.k === g.k)) continue; open.push({ k: g.k, x: g.x, move: g.move, q: dl <= -(0.03 + e) * wd || wl <= -(0.06 + e) * ww ? 0 : Math.max(0, Math.min(12500, w * cap / 100 / g.stop)) }); }
  settle(Infinity); y.push(w); return { pct: 100 * (w / START - 1), dd: 100 * dd, n, y: y.map((v, i) => Math.round(v - (i ? y[i - 1] : START))) };
}
const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1], vars = []; for (const e of [-0.002, 0, 0.002]) for (const lag of [-M5, 0, M5]) for (const c of [0.00095, 0.001, 0.00105]) vars.push([e, lag, c]);
const sets = mode === '15' ? [10, 20, 48].flatMap(l => [2, 3, 4].flatMap(s => [2, 4].map(r => [l, s, r, 1]))) : mode === '30' ? [[20, 3, 4, 1], [20, 3, 2, 1], [10, 3, 2, 1], [20, 2, 4, 1], [10, 2, 4, 1], [20, 3, 2, 0], [20, 2, 2, 1], [10, 2, 2, 1]]
  : mode === 'bot2' ? [[20, 3, 4], [20, 3, 3.5], [20, 3, 3], [20, 3, 2.5], [20, 3, 2], [20, 2.75, 4], [20, 2.5, 4], [20, 2.5, 3], [20, 3.5, 3], [20, 3, 3, 0], [20, 3, 4, 0]].map(x => x.length > 3 ? x : [...x, 1])
  : [[8, 2, 4], [12, 2, 4], [15, 2, 4], [10, 1.75, 4], [10, 2.25, 4], [10, 2.5, 4], [10, 2, 3], [10, 2, 3.5], [10, 2, 4.5], [10, 2, 5]].map(x => [...x, 1]);
console.log('| candles, stop, target, filter | cap | trades a week | middle (low to high) | drop | bad fills | per year $ |\n|---|---|---|---|---|---|---|');
for (const [l, s, r, v] of sets) { const sig = signals(l, s, r, v); for (const cap of mode === '15' ? [0.25, 0.5, 1] : [0.5, 1]) { const z = vars.map(x => sim(sig, cap, ...x)), p = z.map(x => x.pct), b = sim(sig, cap, 0, 0, 0.001), f = sim(sig, cap, 0, 0, 0.0018);
  console.log(`| ${mode === '15' ? '15m' : '30m'} ${l}, ${s}, ${r}, ${v ? 'on' : 'off'} | ${cap}% | ${(mid(z.map(x => x.n)) / ((T1 - T0) / DAY / 7)).toFixed(1)} | ${mid(p).toFixed(0)}% (${Math.min(...p).toFixed(0)} to ${Math.max(...p).toFixed(0)}) | ${mid(z.map(x => x.dd)).toFixed(0)}% | ${f.pct.toFixed(0)}% | ${b.y.join(' / ')} |`); } }
