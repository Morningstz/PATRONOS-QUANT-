// Which target wins most often, and what does it earn? Same entries, targets from 1:0.5 to 1:4.
// $100 margin x 125, at most $100 lost at the stop, from $5,000, no compounding, 0.10% cost.
//   node research/win-rate.mjs     (candles: see trend-split.mjs; the rules are WINS in more-edges.mjs)
import { Worker } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], TEN = ['BNB', 'DOGE', 'NEAR', 'TRX', 'ADA', 'UNI', 'LINK', 'AVAX', 'LTC', 'BCH'], START = 5000, YR = 365.25 * 864e5;
const job = d => new Promise((ok, no) => { const w = new Worker(new URL('./more-edges.mjs', import.meta.url), { workerData: { edge: 1, size: 12500, cap: 100, wins: 1, ...d } }); w.on('message', ok); w.on('error', no); });
const D = { '2022-2026': {}, '2018-2022': {} }, todo = [...MAIN, ...TEN].flatMap(s => [['2022-2026', s, '5m'], ['2018-2022', s, '5mold']]);
await Promise.all([1, 2, 3, 4].map(async () => { for (let t; (t = todo.shift());) D[t[0]][t[1]] = await job({ s: t[1], src: t[2] }); }));
const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
function stat(set, parts, bad = 0) {
  const T0 = set.BTC.T0, ts = parts.flatMap(([id, l]) => l.flatMap(s => { const a = set[s].out[id][bad], o = []; for (let i = 0; i < a.length; i += 3) o.push([a[i], a[i + 1], a[i + 2]]); return o; })).sort((a, b) => a[1] - b[1]), m = Array(48).fill(0); let w = 0, p = 0, dd = 0, row = 0, rows = 0, empty = 0;
  for (const t of ts) { w += t[2]; p = Math.max(p, w); dd = Math.max(dd, p - w); row = t[2] < 0 ? row + 1 : 0; rows = Math.max(rows, row); m[Math.min(47, Math.floor((t[1] - T0) / (YR / 12)))] += t[2]; }
  for (let k = 0; k < 37; k++) { const a = T0 + k * YR / 12; let b = START; for (const t of ts) if (t[0] >= a && t[1] < a + YR && (b += t[2]) <= 0) { empty++; break; } }
  return { w, dd, rows, empty, n: ts.length, up: m.filter(v => v > 0).length, worst: Math.min(...m), win: 100 * ts.filter(t => t[2] > 0).length / ts.length, gain: mean(ts.filter(t => t[2] > 0).map(t => t[2])), loss: -mean(ts.filter(t => t[2] < 0).map(t => t[2])) };
}
const TP = [0.5, 1, 1.5, 2, 3, 4], ROWS = [
  ...TP.map(t => [`Both rules 1:${t}`, [[`NY 1:${t}`, MAIN], [`trend 1:${t}`, TEN]]]),
  ...TP.map(t => [`Breakout half at 1:${t}, rest trailed + trend 1:3`, [[`NY 1:${t} half runs on`, MAIN], ['trend 1:3', TEN]]]),
  ...TP.map(t => [`Breakout only, 1:${t}`, [[`NY 1:${t}`, MAIN]]]), ...TP.map(t => [`Breakout only, half at 1:${t}, rest trailed`, [[`NY 1:${t} half runs on`, MAIN]]]), ...TP.map(t => [`Trend only, 1:${t}`, [[`trend 1:${t}`, TEN]]])];
const md = ['# Winning more often: nearer targets on the same entries', '', '$100 margin x 125, position made smaller when the stop would lose more than $100, from $5,000, 0.10% cost. Breakout on BTC ETH SOL XRP at New York open, slow trend on ten other coins.', ''];
for (const [k, set] of Object.entries(D)) md.push(`## ${k}`, '', '| Rule | Trades a week | Won | Average win / loss | Profit | % | A month | Months with profit | Worst month | Deepest drop | Losses in a row | Bad fills | $5,000 gone within a year |', '|' + '---|'.repeat(13), ...ROWS.map(([n, p]) => { const r = stat(set, p); return `| ${n} | ${(r.n / 208.7).toFixed(1)} | ${r.win.toFixed(0)}% | $${r.gain.toFixed(0)} / $${r.loss.toFixed(0)} | ${$(r.w)} | ${(r.w / START * 100).toFixed(0)}% | ${$(r.w / 48)} | ${r.up} of 48 | ${$(r.worst)} | $${Math.round(r.dd).toLocaleString('en-US')} | ${r.rows} | ${$(stat(set, p, 1).w)} | ${r.empty} of 37 starts |`; }), '');
writeFileSync(new URL('./win-rate-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
