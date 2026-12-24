// How to trade more often: a looser "market is lively" filter (30m ATR14 against its 200-candle average) and longer hours for the live breakout.
// The slow trend rule (1:3, ten other coins) stays the same. $100 margin x 125, at most $100 lost at the stop, from $5,000, no compounding, 0.10% cost.
//   node research/trade-often.mjs [margin, also the most lost at the stop] [start balance] [only these: hours|filter|runner,...]     (candles: see trend-split.mjs; the rules are OFTEN in more-edges.mjs)
import { Worker } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], TEN = ['BNB', 'DOGE', 'NEAR', 'TRX', 'ADA', 'UNI', 'LINK', 'AVAX', 'LTC', 'BCH'], MAX = +process.argv[2] || 100, START = +process.argv[3] || 5000, ONLY = process.argv[4]?.split(','), YR = 365.25 * 864e5;
const job = d => new Promise((ok, no) => { const w = new Worker(new URL('./more-edges.mjs', import.meta.url), { workerData: { edge: 1, size: MAX * 125, cap: MAX, only: ONLY, wins: 'often', ...d } }); w.on('message', ok); w.on('error', no); });
const D = { '2022-2026': {}, '2018-2022': {} }, todo = [...MAIN, ...TEN].flatMap(s => [['2022-2026', s, '5m'], ['2018-2022', s, '5mold']]);
await Promise.all([1, 2, 3, 4].map(async () => { for (let t; (t = todo.shift());) D[t[0]][t[1]] = await job({ s: t[1], src: t[2] }); }));
const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
function stat(set, parts, bad = 0) {
  const T0 = set.BTC.T0, ts = parts.flatMap(([id, l]) => l.flatMap(s => { const a = set[s].out[id][bad], o = []; for (let i = 0; i < a.length; i += 3) o.push([a[i], a[i + 1], a[i + 2]]); return o; })).sort((a, b) => a[1] - b[1]), m = Array(48).fill(0), y = [0, 0, 0, 0]; let w = 0, p = 0, dd = 0, empty = 0;
  for (const t of ts) { w += t[2]; p = Math.max(p, w); dd = Math.max(dd, p - w); m[Math.min(47, Math.floor((t[1] - T0) / (YR / 12)))] += t[2]; y[Math.min(3, Math.floor((t[0] - T0) / YR))] += t[2]; }
  for (let k = 0; k < 37; k++) { const a = T0 + k * YR / 12; let b = START; for (const t of ts) if (t[0] >= a && t[1] < a + YR && (b += t[2]) <= 0) { empty++; break; } }
  return { w, dd, empty, y, n: ts.length, worst: Math.min(...m), win: 100 * ts.filter(t => t[2] > 0).length / ts.length };
}
const F = { 1: 'as now', 0.9: '90%', 0.8: '80%', 0.7: '70%', 0: 'no filter' }, md = ['# Trading more often: looser filter and longer hours for the breakout', '', `Filter: 30m ATR14 at least this share of its 200-candle average. "All" is the breakout plus the unchanged slow trend rule. $${MAX} margin x 125, at most $${MAX} lost at the stop, from $${START}, 0.10% cost.`, ''];
for (const [k, set] of Object.entries(D)) {
  md.push(`## ${k}`, '', '| Breakout hours | Filter | Exit | Breakouts a week | Breakout won | Breakout profit | All: trades a week | All: profit | % | A month | Per year | Deepest drop | Worst month | Bad fills | Balance gone within a year |', '|' + '---|'.repeat(15));
  for (const id of Object.keys(set.BTC.out).filter(x => x !== 'trend')) { const [h, v, run] = id.split('|'), b = stat(set, [[id, MAIN]]), all = [[id, MAIN], ['trend', TEN]], r = stat(set, all); md.push(`| ${h} | ${F[v]} | ${+run ? 'half at 1:4, rest trailed' : 'all at 1:4'} | ${(b.n / 208.7).toFixed(1)} | ${b.win.toFixed(0)}% | ${$(b.w)} | ${(r.n / 208.7).toFixed(1)} | ${$(r.w)} | ${(r.w / START * 100).toFixed(0)}% | ${$(r.w / 48)} | ${r.y.map($).join(' ')} | $${Math.round(r.dd).toLocaleString('en-US')} | ${$(r.worst)} | ${$(stat(set, all, 1).w)} | ${r.empty} of 37 starts |`); }
  md.push('');
}
writeFileSync(new URL(process.argv[2] ? `./trade-often-${MAX}-results.md` : './trade-often-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
