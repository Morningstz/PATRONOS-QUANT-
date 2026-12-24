// The live 30m breakout with the volatility filter on candles it was never tuned on: Dec 2018 to Dec 2022 (SOL from Aug 2020).
// $200 lost at the stop, one position per coin, 1:4, 0.10% cost, no compounding, no server loss stop.
//   node research/breakout-old.mjs     (older candles: see percoco-1h-check.mjs)
import { writeFileSync } from 'node:fs';
import { COINS, series, agg, indicators, run } from './percoco-models.mjs';
import { START, RISK, open } from './percoco-one-coin.mjs';

const YR = 365.25 * 864e5, $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
const md = ['# The breakout rule on older candles', '', `$${RISK} at the stop, from $${START} per coin, 0.10% cost.`, '', '| Period | Hours | Coin | Trades | Won | Profit | Per year | Deepest drop | Lowest balance | Bad fills |', '|' + '---|'.repeat(10)];
for (const [src, name] of [['5mold', '2018-12 to 2022-12'], ['5m', '2022-12 to 2026-12']]) {
  const T0 = series('BTC', src, 3e5).T0, rows = { '24 hours': [], 'New York open': [] };
  for (const s of COINS) {
    const S = series(s, src, 3e5), q = agg(S, 6), x = indicators(q), br = []; S.tfc = q.c;
    for (let i = 250; i < q.M - 1; i++) {
      let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); }
      const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k];
      if (x.atr[i] >= a / 200) br.push({ b: i, d, st: 3 * x.atr[i] });
    }
    for (const [hr, l] of [['24 hours', br], ['New York open', br.filter(g => open(S.T0 + (g.b + 1) * 18e5))]]) {
      const ts = run(S, l, 6, null, 'fix', 0), bad = run(S, l, 6, null, 'fix', 1).reduce((a, t) => a + t.R * RISK, 0); let w = START, p = w, dd = 0, low = w; const y = [0, 0, 0, 0];
      for (const t of ts) { const g = t.R * RISK; w += g; p = Math.max(p, w); dd = Math.max(dd, p - w); low = Math.min(low, w); y[Math.min(3, Math.floor((t.o - T0) / YR))] += g; }
      rows[hr].push({ net: w - START, line: `| ${name} | ${hr} | ${s} | ${ts.length} | ${(100 * ts.filter(t => t.R > 0).length / ts.length).toFixed(0)}% | ${$(w - START)} | ${y.map($).join(' / ')} | $${Math.round(dd).toLocaleString('en-US')} | ${$(low)} | ${$(bad)} |` });
    }
  }
  for (const [hr, l] of Object.entries(rows)) md.push(...l.map(r => r.line), `| ${name} | ${hr} | all four | | | ${$(l.reduce((a, r) => a + r.net, 0))} | | | | |`);
}
writeFileSync(new URL('./breakout-old-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
