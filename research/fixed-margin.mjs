// James's size: always $100 margin x 125 = a $12,500 position, 1:3. The loss follows the stop distance. From $5,000, no compounding.
//   node research/fixed-margin.mjs [100]     (candles: see trend-split.mjs; the rules are FIXED in more-edges.mjs)
// With a number, the position is made smaller when the stop would lose more than that many dollars (before cost).
import { Worker } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], OWN = ['BNB', 'DOGE', 'NEAR', 'TRX'], POS = 12500, START = 5000, YR = 365.25 * 864e5, CAP = +process.argv[2] || 0;
const job = d => new Promise((ok, no) => { const w = new Worker(new URL('./more-edges.mjs', import.meta.url), { workerData: { edge: 1, size: POS, cap: CAP, ...d } }); w.on('message', ok); w.on('error', no); });
const load = async src => { const r = {}; for (const l of [MAIN, OWN]) { const x = await Promise.all(l.map(s => job({ s, src }))); l.forEach((s, k) => { r[s] = x[k]; }); } return r; };
const D = { '2022-2026': await load('5m'), '2018-2022': await load('5mold') }, $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), mid = a => a.sort((x, y) => x - y)[a.length >> 1] || 0;
function stat(set, parts, bad = 0) {
  const T0 = set.BTC.T0, ts = parts.flatMap(([id, l]) => l.flatMap(s => { const a = set[s].out[id][bad], o = []; for (let i = 0; i < a.length; i += 3) o.push([a[i], a[i + 1], a[i + 2]]); return o; })).sort((a, b) => a[1] - b[1]), m = Array(48).fill(0), y = [0, 0, 0, 0]; let w = 0, p = 0, dd = 0, low = 0, empty = 0;
  for (const t of ts) { w += t[2]; p = Math.max(p, w); dd = Math.max(dd, p - w); low = Math.min(low, w); m[Math.min(47, Math.floor((t[1] - T0) / (YR / 12)))] += t[2]; y[Math.min(3, Math.floor((t[0] - T0) / YR))] += t[2]; }
  for (let k = 0; k < 37; k++) { const a = T0 + k * YR / 12; let b = START; for (const t of ts) if (t[0] >= a && t[1] < a + YR && (b += t[2]) <= 0) { empty++; break; } }
  return { w, dd, low, empty, n: ts.length, y, worst: Math.min(...m), best: Math.max(...m), up: m.filter(v => v > 0).length, win: 100 * ts.filter(t => t[2] > 0).length / ts.length, loss: -mid(ts.filter(t => t[2] < 0).map(t => t[2])), gain: mid(ts.filter(t => t[2] > 0).map(t => t[2])) };
}
const T = 'trend, trailing stop', B = Object.keys(D['2022-2026'].BTC.out).filter(k => !k.startsWith('trend'));
const ROWS = [...B.map(b => [`Breakout ${b}`, [[b, MAIN]]]), ...[T, 'trend, 1:3', 'trend, 1:4', 'trend, trailing stop and 1:3'].map(t => [`Slow ${t}, on ${OWN.join(' ')}`, [[t, OWN]]]), ...['NY 1:3', 'NY 1:3 half runs on', 'NY 1:4', 'NY 1:4 half runs on'].flatMap(b => [T, 'trend, 1:3', 'trend, 1:4'].map(t => [`Breakout ${b} + slow ${t}`, [[b, MAIN], [t, OWN]]])), ...MAIN.flatMap(s => ['24h 1:3', 'NY 1:3', 'NY 1:4'].map(b => [`${s} alone, breakout ${b}`, [[b, [s]]]]))];
const md = ['# $100 margin x 125 on every trade', '', `Position $${POS.toLocaleString('en-US')}, from $${START}, 0.10% cost ($12.50 on a full position), funding on longs, one position per coin.${CAP ? ` Position made smaller when the stop would lose more than $${CAP}, before cost.` : ''}`, ''];
for (const [k, set] of Object.entries(D)) md.push(`## ${k}`, '', '| Rule | Trades a week | Won | Usual loss / win | Profit | % | Per year | Deepest drop | Lowest balance | A month | Months with profit | Worst / best month | Bad fills | $5,000 gone within a year |', '|' + '---|'.repeat(14), ...ROWS.map(([n, p]) => { const r = stat(set, p); return `| ${n} | ${(r.n / 208.7).toFixed(1)} | ${r.win.toFixed(0)}% | $${r.loss.toFixed(0)} / $${r.gain.toFixed(0)} | ${$(r.w)} | ${(r.w / START * 100).toFixed(0)}% | ${r.y.map($).join(' ')} | $${Math.round(r.dd).toLocaleString('en-US')} | ${$(START + r.low)} | ${$(r.w / 48)} | ${r.up} of 48 | ${$(r.worst)} / ${$(r.best)} | ${$(stat(set, p, 1).w)} | ${r.empty} of 37 starts |`; }), '');
writeFileSync(new URL(CAP ? `./fixed-margin-cap${CAP}-results.md` : './fixed-margin-results.md', import.meta.url), md.join('\n'));
console.log(md.filter(l => !l.includes(' alone,')).join('\n'));
