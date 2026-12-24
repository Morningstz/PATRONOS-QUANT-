// One coin instead of four, and a bigger fixed margin: Bot 2 (30m breakout, volatility filter, 24 hours) in dollars, four years.
//   node research/fetch-klines.mjs 5m 1461     (once: downloads the candles)
//   node research/one-coin.mjs
// Trades come from the bot's own engine (bot/spec.mjs). Sizes follow lib/margin.js: margin x leverage, made smaller when the loss at the
// stop would pass the cap. The server's loss stop (lib/risk.js: 3% a day, 6% a week, UTC) blocks new positions; the bot still waits
// for its own paper trade on that coin to end, as live. Cost 0.10% a round trip; "bad fills" 0.18%.
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, normSpec, applyPreset, stepBreakout } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], START = 5000, DAY = 864e5, T = {}, spec = normSpec(applyPreset({}, 'any'));
let T0 = Infinity, T1 = 0;
for (const s of COINS) {
  const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] }));
  T0 = Math.min(T0, m[0].t); T1 = Math.max(T1, m.at(-1).t);
  T[s] = stepBreakout(m, aggregateTf(m, 3e5, 18e5), { engine: 'breakout', lastT: m[0].t, pos: null }, spec, { riskUsd: 100 }).closed
    .map(t => ({ s, o: t.opened, t: t.t, stop: Math.abs(t.entry - t.sl0) / t.entry, move: (t.exit - t.entry) * t.dir / t.entry }));
}
/* v: {margin, cap (% of the balance lost at the stop, 0 = none), max (largest position), brake (server loss stop)} */
function sim(trades, v, cost = 0.001) {
  const ev = trades.flatMap(x => [{ t: x.o, open: 1, x }, { t: x.t + 1, x }]).sort((a, b) => a.t - b.t || (a.open || 0) - (b.open || 0)), size = new Map(), y = [START], loss = [];
  let w = START, pk = START, dd = 0, low = START, n = 0, win = 0, streak = 0, run = 0, day = -1, week = -1, wd = w, ww = w, dl = 0, wl = 0, skip = 0, bust = null;
  for (const e of ev) {
    const D = Math.floor(e.t / DAY), W = Math.floor((D + 3) / 7); if (D !== day) { day = D; dl = 0; wd = w; } if (W !== week) { week = W; wl = 0; ww = w; }
    const yr = Math.min(3, Math.floor((e.t - T0) / (365.25 * DAY))); while (y.length <= yr) y.push(w);
    if (e.open) {
      if (bust) continue;
      if (w < 50) { bust = e.t; continue; }
      if (v.brake && (dl <= -0.03 * wd || wl <= -0.06 * ww)) { skip++; continue; }
      let q = Math.min(v.margin * 125, v.max); if (v.cap) q = Math.min(q, w * v.cap / 100 / e.x.stop);
      if (q / 125 + q * 0.001 > w) { bust = e.t; continue; }
      size.set(e.x, q);
    } else if (size.has(e.x) && !bust) {
      const g = size.get(e.x) * (e.x.move - cost); w += g; dl += g; wl += g; n++; if (w <= 0) { w = 0; bust = e.t; } // liquidated
      if (g > 0) { win++; streak = 0; } else { streak++; run = Math.max(run, streak); loss.push(-g); }
      pk = Math.max(pk, w); dd = Math.max(dd, (pk - w) / pk); low = Math.min(low, w);
    }
  }
  y.push(w); loss.sort((a, b) => a - b);
  return { w, n, win, dd, low, run, worst: loss.at(-1) || 0, mid: loss[loss.length >> 1] || 0, skip, bust, y: y.slice(1).map((z, i) => z - y[i]) };
}
const f = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), of = c => c.flatMap(s => T[s]), SETS = [['All four', COINS], ...COINS.map(s => [s, [s]])], weeks = (T1 - T0) / DAY / 7;
const V = [['Now: $100, loss capped at 1%', { margin: 100, cap: 1, max: 15000, brake: 1 }], ['Now, server loss stop off', { margin: 100, cap: 1, max: 15000 }], ['$200, loss capped at 1%', { margin: 200, cap: 1, max: 15000, brake: 1 }], ['$200, loss capped at 2%', { margin: 200, cap: 2, max: 15000, brake: 1 }],
  ['$200, always full', { margin: 200, cap: 0, max: 25000, brake: 1 }], ['$200, always full, server loss stop off', { margin: 200, cap: 0, max: 25000 }]];
const md = ['# One coin, bigger margin', '', `Start $${START}, ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)}, Bot 2, 0.10% cost.`];
for (const [k, v] of V) {
  md.push('', `## ${k}`, '', '| Coins | Trades a week | Won | Result | % | Deepest drop | Lowest balance | Usual loss | Biggest loss | Losing run | Per year | Skipped by the loss stop | Broke | Bad fills |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [n, c] of SETS) { const r = sim(of(c), v), b = sim(of(c), v, 0.0018);
    md.push(`| ${n} | ${(r.n / weeks).toFixed(1)} | ${(100 * r.win / r.n).toFixed(0)}% | ${f(r.w - START)} | ${((r.w / START - 1) * 100).toFixed(0)}% | ${(r.dd * 100).toFixed(0)}% | $${Math.round(r.low)} | $${Math.round(r.mid)} | $${Math.round(r.worst)} | ${r.run} | ${r.y.map(f).join(' / ')} | ${r.skip} | ${r.bust ? new Date(r.bust).toISOString().slice(0, 10) : '-'} | ${f(b.w - START)} |`); }
}
// How much of the full-size result is luck of the starting month: start in each of 36 months, look at the next 12
md.push('', '## $200 always full, started in each of 36 different months, after 12 months', '', '| Coins | Server loss stop | Fell below half | Lost money | Middle result | Worst | Best |', '|---|---|---|---|---|---|---|');
for (const [n, c] of SETS) for (const brake of [1, 0]) {
  const l = Array.from({ length: 36 }, (_, k) => { const a = T0 + k * 30.4 * DAY; return sim(of(c).filter(t => t.o >= a && t.o < a + 365 * DAY), { margin: 200, cap: 0, max: 25000, brake }); }), g = l.map(r => r.w - START).sort((a, b) => a - b);
  md.push(`| ${n} | ${brake ? 'on' : 'off'} | ${l.filter(r => r.bust || r.low < START / 2).length} of 36 | ${g.filter(x => x < 0).length} of 36 | ${f((g[17] + g[18]) / 2)} | ${f(g[0])} | ${f(g[35])} |`);
}
// The compounding results move a lot with small changes in which trades are skipped, so: the same sizes from 12 start days a month apart
md.push('', '## Same sizes, result per year when started in each of 12 months (middle, lowest, highest)', '', '| Coins | ' + V.map(v => v[0]).join(' | ') + ' |', '|---|' + V.map(() => '---|').join(''));
for (const [n, c] of SETS) md.push(`| ${n} | ` + V.map(([, v]) => { const g = Array.from({ length: 12 }, (_, k) => { const a = T0 + k * 30.4 * DAY, r = sim(of(c).filter(t => t.o >= a), v), Y = (T1 - a) / DAY / 365.25; return [r.w > 0 ? 100 * ((r.w / START) ** (1 / Y) - 1) : -100, r.dd * 100]; }), a = g.map(x => x[0]).sort((x, y) => x - y), d = g.map(x => x[1]).sort((x, y) => x - y); return `${((a[5] + a[6]) / 2).toFixed(0)}% (${a[0].toFixed(0)} to ${a[11].toFixed(0)}), drop ${((d[5] + d[6]) / 2).toFixed(0)}%`; }).join(' | ') + ' |');
md.push('', 'Middle stop distance, and the loss there on a $25,000 position: ' + COINS.map(s => { const a = T[s].map(t => t.stop).sort((x, y) => x - y), z = a[a.length >> 1]; return `${s} ${(z * 100).toFixed(2)}% (${f(-25000 * (z + 0.001))})`; }).join(', ') + '.');
writeFileSync(new URL('./one-coin-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
