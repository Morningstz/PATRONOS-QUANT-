// Tests the Dec 2026 "smarter bot" add-ons on one year of Binance candles (research/data, from walkforward.mjs's downloader).
//   node research/upgrade.mjs [days=365]
// Every variant runs through bot/spec.mjs (the 24/7 bot's own engine, 0.07% fees). Reports the full year and each half,
// so an add-on only counts as better if it helps in both halves, not just on the whole.
import { readFileSync, writeFileSync } from 'node:fs';
import { backtestSpec, normSpec, summarize, inHours } from '../bot/spec.mjs';
const DAYS = +(process.argv[2] || 365), COINS = ['BTC', 'ETH', 'SOL', 'XRP'];
const load = (s, tf) => JSON.parse(readFileSync(new URL(`./data/${s}-${tf}-${DAYS}.json`, import.meta.url), 'utf8'));
const data = {}; for (const s of COINS) data[s] = { '5m': load(s, '5m'), '1h': load(s, '1h') };
const end = Math.min(...COINS.map(s => data[s]['5m'].at(-1).t)), start = end - DAYS * 864e5, mid = start + (end - start) / 2;
const base = { tf: '5m', hours: 'any', limits: { losses: 2, trades: 3, dayLossR: 3 } };
const V = {
  'Day Trade · 24h (now)': {},
  'Day Trade · NY open': { hours: 'ny' },
  '+ runner 50%': { exit: { runner: { on: true, pct: 50 } } },
  '+ BTC trend filter': { btc: { on: true } },
  '+ runner + BTC': { exit: { runner: { on: true, pct: 50 } }, btc: { on: true } },
  'Trend retest only': { entry: { type: 'retest' } },
  'Trend retest + runner': { entry: { type: 'retest' }, exit: { runner: { on: true, pct: 50 } } },
  'Day Trade + retest': { entry: { type: 'combo' } },
  'Day Trade + retest + runner': { entry: { type: 'combo' }, exit: { runner: { on: true, pct: 50 } } },
  'Day Trade + retest + runner + BTC': { entry: { type: 'combo' }, exit: { runner: { on: true, pct: 50 } }, btc: { on: true } },
  'Sessions: London + New York': { hours: 'sessions', sessions: ['london', 'newyork'] },
  'Sessions: Asia': { hours: 'sessions', sessions: ['asia'] },
  'Sessions: New York': { hours: 'sessions', sessions: ['newyork'] },
};
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] || {}, b[k]) : b[k]; return o; };
const rows = [], f2 = v => (v >= 0 ? '+' : '') + (+v).toFixed(1);
for (const [id, v] of Object.entries(V)) {
  const spec = normSpec(merge(base, v)), all = [];
  for (const s of COINS) all.push(...backtestSpec(data[s]['5m'], data[s]['1h'], spec, { riskUsd: 100, sym: s, btcH: data.BTC['1h'] }).map(t => ({ ...t, sym: s })));
  const ts = all.filter(t => t.t >= start).sort((a, b) => a.t - b.t), a = summarize(ts), h1 = summarize(ts.filter(t => t.t < mid)), h2 = summarize(ts.filter(t => t.t >= mid));
  rows.push({ id, n: a.n, win: a.win, R: a.R, pf: a.pf, dd: a.maxDD, h1: h1.R, h2: h2.R, coins: Object.fromEntries(COINS.map(s => [s, +ts.filter(t => t.sym === s).reduce((x, t) => x + t.R, 0).toFixed(1)])) });
  console.error(id, a.n, a.R.toFixed(1), h1.R.toFixed(1), h2.R.toFixed(1));
}
const d = t => new Date(t).toISOString().slice(0, 10);
const md = [`# Smarter-bot add-ons, ${d(start)} → ${d(end)} (${DAYS} days)`, '', `5m entries, 1h context, ${COINS.join('/')}, 0.07% fees, 2 losses / 3 trades / −3R a day. Halves: ${d(start)}→${d(mid)} and ${d(mid)}→${d(end)}.`, '',
  '| Variant | Trades | Win | Total R | 1st half | 2nd half | PF | Max DD | BTC / ETH / SOL / XRP |', '|---|---|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.id} | ${r.n} | ${(r.win * 100).toFixed(0)}% | ${f2(r.R)} | ${f2(r.h1)} | ${f2(r.h2)} | ${r.pf === Infinity ? '∞' : (+r.pf).toFixed(2)} | ${(+r.dd).toFixed(1)} | ${COINS.map(s => f2(r.coins[s])).join(' / ')} |`)];
writeFileSync(new URL('./upgrade-results.md', import.meta.url), md.join('\n') + '\n');
console.log(md.join('\n'));
