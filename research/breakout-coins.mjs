// The live 30m breakout on more coins: does it trade more often without losing its edge? Four years, 0.10% cost.
//   COINS=BNB,DOGE,ADA,LINK,AVAX,LTC,BCH,UNI,NEAR,TRX node research/fetch-klines.mjs 5m 1461 <endMs> && node research/breakout-coins.mjs
// Coins = the bot's four plus the ten largest others with four years of data; none was dropped for its result. "Bad fills" = 5 minutes late, 0.14%, funding.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { series, agg, indicators, run } from './percoco-models.mjs';
const FOUR = ['BTC', 'ETH', 'SOL', 'XRP'], MORE = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], KEY = ['plain', 'vol'];
function coin(s) {
  const S = series(s, '5m'), q = agg(S, 6), x = indicators(q), br = []; S.tfc = q.c;
  for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k]; br.push({ b: i, d, st: 3 * x.atr[i], vol: x.atr[i] >= a / 200 }); }
  return { T0: S.T0, T1: S.T0 + S.N * S.ms, r: Object.fromEntries(KEY.map(k => [k, [0, 1].map(bad => run(S, br.filter(g => k === 'plain' || g.vol), 6, null, 'fix', bad).map(t => ({ ...t, s })))])) };
}
if (!isMainThread) parentPort.postMessage(workerData.coins.map(coin));
else {
  const ALL = [...FOUR, ...MORE], res = (await Promise.all([0, 1, 2, 3].map(w => new Promise((ok, no) => { const k = new Worker(new URL(import.meta.url), { workerData: { coins: ALL.filter((_, i) => i % 4 === w) } }); k.on('message', ok); k.on('error', no); })))).flat(), { T0, T1 } = res[0], DAYS = (T1 - T0) / 864e5, f = v => (v >= 0 ? '+' : '') + v.toFixed(0);
  const T = Object.fromEntries(KEY.map(k => [k, [0, 1].map(b => res.flatMap(r => r.r[k][b]))]));
  const st = ts => { ts = [...ts].sort((a, b) => a.t - b.t); let e = 0, p = 0, dd = 0, w = 0; const y = [0, 0, 0, 0]; for (const t of ts) { e += t.R; w += t.R > 0; p = Math.max(p, e); dd = Math.max(dd, p - e); y[Math.min(3, Math.floor((t.o - T0) / (365.25 * 864e5)))] += t.R; } const ev = ts.flatMap(t => [[t.o, 1], [t.t, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let n = 0, mx = 0; for (const [, v] of ev) { n += v; mx = Math.max(mx, n); } const by = {}; for (const t of ts) { const d = Math.floor(t.o / 864e5); by[d] = (by[d] || 0) + 1; } return { n: ts.length, e, dd, w: 100 * w / (ts.length || 1), y, mx, three: 100 * Object.values(by).filter(v => v >= 3).length / DAYS, idle: 100 * (1 - Object.keys(by).length / DAYS) }; };
  // at most n open at once: later signals are skipped (a skipped coin could have taken its next signal sooner, so this slightly undercounts)
  const cap = (ts, n) => { const open = []; return [...ts].sort((a, b) => a.o - b.o || a.s.localeCompare(b.s)).filter(t => { for (let i = open.length - 1; i >= 0; i--) if (open[i] < t.o) open.splice(i, 1); return open.length < n && open.push(t.t); }); };
  const row = (n, k, c, max = 99) => { const pick = b => cap(T[k][b].filter(t => c.includes(t.s)), max), r = st(pick(0)); return `| ${n} | ${(r.n / DAYS).toFixed(1)} | ${r.three.toFixed(0)}% | ${r.idle.toFixed(0)}% | ${r.w.toFixed(0)}% | ${f(r.e)} | ${(r.e / r.n).toFixed(3)} | ${r.y.map(f).join(' / ')} | ${r.dd.toFixed(0)} | ${(r.e / r.dd).toFixed(1)} | ${r.mx} | ${f(st(pick(1)).e)} |`; };
  const H = ['| Traded | A day | Days with 3+ trades | Days without | Won | Total R | Average R | Per year | Max DD | Return per DD | Most open at once | Bad fills |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const md = ['# 30m breakout on more coins, 4 years', '', `${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)} · 0.10% cost · no daily limit.`, ...KEY.flatMap(k => ['', k === 'plain' ? '## Live rule' : '## With the volatility filter', '', ...H, row('Bot\'s 4 coins', k, FOUR), row('10 more coins alone', k, MORE), row('All 14', k, ALL), ...[4, 6, 8].map(n => row(`All 14, at most ${n} open`, k, ALL, n)), ...ALL.map(c => row(c, k, [c]))]), ''].join('\n');
  writeFileSync(new URL('./breakout-coins-results.md', import.meta.url), md); console.log(md);
}
