// Binance's one-way mode keeps one position per coin, so the slow trend rule gets its own coins: breakout on BTC ETH SOL XRP, trend on the most traded others.
//   node research/trend-split.mjs     (5m and 5mold candles for all 14 coins, see percoco-1h-check.mjs; the rules are in more-edges.mjs)
// The trend coins are chosen by trading volume in dollars over the last 365 days, never by result.
import { Worker } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], REST = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], RISK = 200, YR = 365.25 * 864e5, BRK = 'Bot New York + half runs on', NOW = 'Bot now: 30m breakout, 24h, 1:4', TREND = 'Trend 4h, 120 candles, trailing stop';
const vol = s => { const r = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))), from = r.at(-1)[0] - 365 * 864e5; let v = 0; for (let i = r.length - 1; i >= 0 && r[i][0] >= from; i--) v += r[i][5] * r[i][4]; return v; };
const rank = REST.map(s => [s, vol(s)]).sort((a, b) => b[1] - a[1]);
const job = d => new Promise((ok, no) => { const w = new Worker(new URL('./more-edges.mjs', import.meta.url), { workerData: { edge: 1, ...d } }); w.on('message', ok); w.on('error', no); });
const load = async src => { const r = {}, l = [...MAIN, ...REST]; for (let i = 0; i < l.length; i += 4) { const p = l.slice(i, i + 4), x = await Promise.all(p.map(s => job({ s, src }))); p.forEach((s, k) => { r[s] = x[k]; }); } return r; };
const D = { '2022-2026': await load('5m'), '2018-2022': await load('5mold') };
const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
function stat(set, parts, bad = 0) { // parts: [rule, coins, dollars at the stop]
  const T0 = set.BTC.T0, ts = parts.flatMap(([id, l, risk]) => l.flatMap(s => { const a = set[s].out[id][bad], o = []; for (let i = 0; i < a.length; i += 3) o.push([a[i], a[i + 1], a[i + 2] * risk]); return o; })).sort((a, b) => a[1] - b[1]), m = Array(48).fill(0), y = [0, 0, 0, 0]; let w = 0, p = 0, dd = 0;
  for (const t of ts) { w += t[2]; p = Math.max(p, w); dd = Math.max(dd, p - w); m[Math.min(47, Math.floor((t[1] - T0) / (YR / 12)))] += t[2]; y[Math.min(3, Math.floor((t[0] - T0) / YR))] += t[2]; }
  return { w, dd, n: ts.length, y, m, worst: Math.min(...m), best: Math.max(...m), up: m.filter(v => v > 0).length };
}
const top = n => rank.slice(0, n).map(x => x[0]), ROWS = [['Bot now, 24h', [[NOW, MAIN, RISK]]], ['New York breakout + half runs on', [[BRK, MAIN, RISK]]], ...[4, 6, 10].flatMap(n => [[`Trend alone on ${top(n).join(' ')}`, [[TREND, top(n), RISK]]], [`Breakout + trend on ${n} other coins`, [[BRK, MAIN, RISK], [TREND, top(n), RISK]]]]), ['Breakout on ETH + trend on 4 other coins, $50 each', [[BRK, ['ETH'], 50], [TREND, top(4), 50]]], ['Breakout + trend on 4 other coins, $50 each', [[BRK, MAIN, 50], [TREND, top(4), 50]]]];
const md = ['# The slow trend rule on its own coins', '', `$${RISK} at the stop unless it says otherwise, one position per coin, 0.10% cost, funding on longs.`, '', `Dollar volume, last 365 days: ${rank.map(([s, v]) => `${s} $${(v / 1e9).toFixed(1)}bn`).join(', ')}.`, ''];
for (const [k, set] of Object.entries(D)) md.push(`## ${k}`, '', '| Traded | Trades | Profit | Per year | Deepest drop | A month | Months with profit | Worst / best month | Bad fills |', '|---|---|---|---|---|---|---|---|---|', ...ROWS.map(([n, p]) => { const r = stat(set, p); return `| ${n} | ${r.n} | ${$(r.w)} | ${r.y.map($).join(' ')} | $${Math.round(r.dd).toLocaleString('en-US')} | ${$(r.w / 48)} | ${r.up} of 48 | ${$(r.worst)} / ${$(r.best)} | ${$(stat(set, p, 1).w)} |`; }), '', `Trend per coin: ${rank.map(([s]) => `${s} ${$(stat(set, [[TREND, [s], RISK]]).w)}`).join(', ')}.`, '');
writeFileSync(new URL('./trend-split-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
