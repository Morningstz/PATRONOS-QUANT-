// Can a gold rule trade about three times a day and still make money? Runs the bot's own code (bot/gold.mjs) for both modes on XAUUSDT.
//   node research/gold.mjs         (first: it downloads the candles)
//   node research/gold-daily.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf } from '../bot/spec.mjs';
import { stepGold, goldRule } from '../bot/gold.mjs';

const rd = n => JSON.parse(readFileSync(new URL('./data/' + n, import.meta.url)));
const X = rd('gold-xau-5m.json'), F = rd('gold-funding.json'), h2 = aggregateTf(X, 3e5, 72e5);
const from = h2[500].t, days = (X.at(-1).t - from) / 864e5, mid = from + days / 2 * 864e5;
const paid = (a, b, d) => F.reduce((s, [t, r]) => s + (t > a && t <= b ? r * d : 0), 0);
const f = v => (v >= 0 ? '+' : '') + v.toFixed(0), sum = (a, k) => a.reduce((s, t) => s + t[k], 0);

const md = ['swing', 'daily'].map(mode => {
  const G = goldRule(mode), st = { engine: 'gold', lastT: from - 1, pos: null };
  const T = stepGold(X, h2, st, { marginUsd: 100, lev: 20, maxRiskUsd: 200 }, G).closed.map(t => {
    const fund = paid(t.opened, t.t, t.dir); // share of the position
    return { ...t, R: t.R - fund * t.entry / Math.abs(t.entry - t.sl0), usd: t.pnl - fund * 2000 };
  });
  let e = 0, p = 0, dd = 0;
  for (const t of T) { e += t.usd; p = Math.max(p, e); dd = Math.max(dd, p - e); }
  const win = 100 * T.filter(t => t.R > 0).length / T.length, half = [T.filter(t => t.t < mid), T.filter(t => t.t >= mid)].map(a => f(sum(a, 'usd'))).join(' / ');
  return `- ${G.name}: ${T.length} trades in ${days.toFixed(0)} days (${(T.length / days).toFixed(1)} a day), ${win.toFixed(0)}% won, ${f(sum(T, 'R'))}R, $${f(sum(T, 'usd'))} at $100 x 20 after $${(T.length * 2000 * G.fee).toFixed(0)} fees, max drawdown $${dd.toFixed(0)}; halves ${half}.`;
});
const out = ['# Gold three times a day', '', 'XAUUSDT 5m candles, 0.10% cost per round trip, real funding, the bot\'s own code.', '', ...md, '',
  'Search before it (Dec 23 2026): 508 rules that trade 2.5 times a day or more on 5m, 15m, 30m and 1h candles (breakouts, EMA pullback and cross, RSI, Bollinger fade, momentum; no trend filter, 4h or 1h trend; stops 1.5 to 3 ATR; targets 0.7 to 3R).',
  'None made money after costs on XAUUSDT. The 15m, 30m and 1h ones were also run on PAXG 2020 to 2025: none made money on both.', ''];
writeFileSync(new URL('./gold-daily-results.md', import.meta.url), out.join('\n'));
console.log(out.join('\n'));
