// Percoco's 2026 rules traded the way James asked: $200 lost at the stop, one coin, one position at a time, from $5,000. 4 years.
//   node research/percoco-one-coin.mjs     (candles: 5m and 1m4y, see percoco-models.mjs and percoco-day.mjs)
// 2026 model (videos of Jan 11, Apr 19, May 24, Jul 5, Aug 23, Oct 25, Nov 29, Dec 6): a downtrend breaks its last swing high (change of
// character); wait for the pullback into the middle of a fair value gap at 50% or deeper of that move; stop outside the gap's candle or the
// swing low; stop to entry once a candle closes beyond the swing high; 1:4. Best case it starts from an open gap of the bigger chart.
// Also: EMA 20/50/200 stacked + 50-61.8% pullback ("100x"), and the moving-average pullback at 1:3 (Aug 16; he gives no period, 20 is ours).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COINS, FEE, series, agg, flip, indicators, signals, bigGaps, run } from './percoco-models.mjs';

const START = 5000, RISK = 200, WAIT = 20, CAP = 0.25, YR = 365.25 * 864e5;
const TF = { '1m': ['1m4y', 1, 15], '5m': ['5m', 1, 12], '15m': ['5m', 3, 16], '1h': ['5m', 12, 24] };
const ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), memo = new Map();
const open = t => { const k = Math.floor(t / 18e5); if (!memo.has(k)) { const p = Object.fromEntries(ny.formatToParts(k * 18e5).map(x => [x.type, x.value])), m = +p.hour * 60 + +p.minute; memo.set(k, !/Sat|Sun/.test(p.weekday) && m >= 570 && m < 690); } return memo.get(k); };
const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };

function find(q, r, P = {}) { // long side; shorts use the mirrored chart. b = the candle whose close creates the order
  const { f0 = 0.5, f1 = 0.618, em = [20, 50, 200], lo: d0 = 0.5, hi: d1 = 0.8 } = P, x = indicators(q), { o, h, l, c, M } = q, { atr, PH, PL, nH, nL } = x, big = bigGaps(q, r), e20 = ema(c, em[0]), e50 = ema(c, em[1]), e200 = ema(c, em[2]), out = { choch: [], fib: [], ma: [] };
  let used = -1, leg = -1;
  for (let i = 250; i < M - 1; i++) {
    const a = nH[i], z = nL[i]; if (a < 2 || z < 2) continue;
    const p1 = PH[a - 2], p2 = PH[a - 1], l1 = PL[z - 2], l2 = PL[z - 1], A = atr[i];
    if (p2 !== used && c[i] > h[p2] && h[p2] < h[p1] && l[l2] < l[l1]) {
      used = p2; let lo = p2, top = -Infinity; for (let j = p2; j <= i; j++) if (l[j] <= l[lo]) lo = j; for (let j = lo; j <= i; j++) top = Math.max(top, h[j]);
      let best = null; for (let j = lo + 1; j <= i; j++) { const g0 = h[j - 2], g1 = l[j]; if (!(g1 - g0 > 0.1 * A)) continue; const mid = (g0 + g1) / 2, f = (top - mid) / (top - l[lo]); if (f >= d0 && f <= d1 && (!best || Math.abs(f - 0.618) < Math.abs(best.f - 0.618))) best = { f, mid, j }; }
      if (best) { let S = Infinity, prior = Infinity; for (let n = z - 1; n >= 0 && n >= z - 4; n--) if (PL[n] < lo) prior = Math.min(prior, l[PL[n]]);
        S = l[lo]; out.choch.push({ b: i, limit: true, px: best.mid, be: top, sl: { gap: Math.min(l[best.j - 2], l[best.j - 1]) - 0.1 * A, swing: S - 0.1 * A }, ctx: !!big(i), sweep: S < prior && c[i] > prior }); }
    }
    const up = e20[i] > e50[i] && e50[i] > e200[i];
    if (up && l2 < p2 && p2 !== leg && h[p2] > h[p1] && l[l2] > l[l1]) { const R = h[p2] - l[l2], a5 = h[p2] - f0 * R, a6 = h[p2] - f1 * R; if (l[i] <= a5 && c[i] > o[i] && c[i] > a6 && c[i] < h[p2]) { leg = p2; out.fib.push({ b: i, px: c[i], be: h[p2], sl: { swing: l[l2] - 0.1 * A } }); } }
    if (up && l[i] <= e20[i] && c[i] > e20[i] && c[i] > o[i] && l[i - 1] > e20[i - 1] && l[i - 2] > e20[i - 2]) out.ma.push({ b: i, px: c[i], be: Infinity, sl: { gap: l[i] - 0.1 * A } });
  }
  return out;
}
function go(S, sg, m, tfc, { sl: key, tp, be }, fee, cap) { // one position at a time; the stop counts first inside a candle; no target in the candle that fills a limit order
  const { o, h, l, N, T0, ms } = S, out = []; let free = 0;
  for (let n = 0; n < sg.length; n++) {
    const g = sg[n], d = g.d, i0 = (g.b + 1) * m; if (i0 < free || i0 >= N) continue; let i = i0, e = o[i];
    if (g.limit) { const nx = n + 1 < sg.length ? (sg[n + 1].b + 1) * m : N, end = Math.min(N, i0 + WAIT * m, nx); for (; i < end; i++) if (d > 0 ? l[i] <= g.px : h[i] >= g.px) break; if (i >= end) continue; e = d > 0 ? Math.min(o[i], g.px) : Math.max(o[i], g.px); }
    const R = (e - g.sl[key]) * d, k0 = fee * e / R; if (!(R > 0) || k0 > cap) continue;
    let stop = g.sl[key], k = i, got = null; const T = e + d * tp * R;
    for (; k < N; k++) { if (d > 0 ? l[k] <= stop : h[k] >= stop) { got = ((d > 0 ? Math.min(o[k], stop) : Math.max(o[k], stop)) - e) * d / R; break; } if (!(g.limit && k === i) && (d > 0 ? h[k] >= T : l[k] <= T)) { got = tp; break; } if (be && stop !== e && (k + 1) % m === 0 && (tfc[(k + 1) / m - 1] - g.be) * d > 0) stop = e; }
    if (got == null) break; out.push({ o: T0 + i * ms, t: T0 + k * ms, c: e / R, R: got - k0 }); free = k + 1;
  }
  return out;
}
const stat = (ts, T0) => { let w = START, p = w, dd = 0, win = 0, gross = 0, dead = 0, low = w; const y = [0, 0, 0, 0]; for (const t of ts) { const g = t.R * RISK; w += g; gross += g + (t.fee ?? FEE) * t.c * RISK; win += t.R > 0; p = Math.max(p, w); dd = Math.max(dd, p - w); low = Math.min(low, w); if (w <= 0 && !dead) dead = t.t; y[Math.min(3, Math.floor((t.o - T0) / YR))] += g; } const s = ts.map(t => t.c * RISK).sort((a, b) => a - b); let half = 0, lose = 0, worst = 0;
  for (const t of ts) { lose = t.R > 0 ? 0 : lose + 1; worst = Math.max(worst, lose); }
  for (let k = 0; k < 37; k++) { const a = T0 + k * YR / 12; let v = START; for (const t of ts) if (t.o >= a && t.o < a + YR) { v += t.R * RISK; if (v < START / 2) { half++; break; } } } // a year from every start month
  return { half, worst, n: ts.length, pnl: w - START, gross, dd, win: 100 * win / (ts.length || 1), y, dead, low, size: s[s.length >> 1] || 0 }; };

const EX = { 'BE 1:4': { tp: 4, be: 1 }, '1:4': { tp: 4, be: 0 }, 'BE 1:3': { tp: 3, be: 1 }, 'BE 1:8': { tp: 8, be: 1 } };
const FL = { none: () => true, 'bigger gap': g => g.ctx, sweep: g => g.sweep, 'bigger gap + sweep': g => g.ctx && g.sweep };
function coin(s, base) {
  const S = series(s, base, base === '5m' ? 3e5 : 6e4), rows = [];
  const add = (id, ts, extra) => rows.push({ id, s, ...stat(ts, S.T0), ...extra });
  for (const [tn, [b, m, r]] of Object.entries(TF)) { if (b !== base) continue; const q = agg(S, m), L = find(q, r), H = find(flip(q), r);
    const both = k => [...L[k].map(g => ({ ...g, d: 1 })), ...H[k].map(g => ({ ...g, d: -1, px: -g.px, be: -g.be, sl: Object.fromEntries(Object.entries(g.sl).map(([a, v]) => [a, -v])) }))].sort((a, b) => a.b - b.b);
    const ch = both('choch');
    for (const [fn, f] of Object.entries(FL)) for (const hr of ['any hour', 'NY open']) { const sg = ch.filter(g => f(g) && (hr === 'any hour' || open(S.T0 + (g.b + 1) * m * S.ms))); for (const sl of ['gap', 'swing']) for (const [en, e] of Object.entries(EX)) { const id = [tn, '2026 model', fn, hr, `stop ${sl}`, en].join(' · '); add(id, go(S, sg, m, q.c, { sl, ...e }, FEE, CAP), { grid: 1 });
      if (en === 'BE 1:4' && tn === '1m') { add(id + ' · every trade', go(S, sg, m, q.c, { sl, ...e }, FEE, Infinity)); add(id + ' · every trade, cost 0.04%', go(S, sg, m, q.c, { sl, ...e }, 0.0004, Infinity).map(t => ({ ...t, fee: 0.0004 }))); } } }
    for (const hr of ['any hour', 'NY open']) { const ok = g => hr === 'any hour' || open(S.T0 + (g.b + 1) * m * S.ms); for (const [en, e] of Object.entries(EX)) add([tn, 'EMA stack + fib', 'none', hr, 'stop swing', en].join(' · '), go(S, both('fib').filter(ok), m, q.c, { sl: 'swing', ...e }, FEE, CAP), { grid: 1 }); add([tn, 'MA pullback', 'none', hr, 'stop gap', '1:3'].join(' · '), go(S, both('ma').filter(ok), m, q.c, { sl: 'gap', tp: 3, be: 0 }, FEE, CAP), { grid: 1 }); }
  }
  if (base === '5m') { // for comparison: the bot's own rule and the earlier continuation setup
    const q = agg(S, 6), x = indicators(q), br = []; S.tfc = q.c;
    for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k]; if (x.atr[i] >= a / 200) br.push({ b: i, d, st: 3 * x.atr[i] }); }
    for (const [n, l] of [['Bot 2 · breakout + filter 24h', br], ['Bot 1 · breakout + filter NY open', br.filter(g => open(S.T0 + (g.b + 1) * 18e5))]]) { add(n, run(S, l, 6, null, 'fix', 0), { bad: stat(run(S, l, 6, null, 'fix', 1), S.T0).pnl }); }
    for (const [tn, m, r] of [['1h', 12, 24], ['4h', 48, 6]]) { const Q = agg(S, m), side = {}; S.tfc = Q.c; for (const d of [1, -1]) { const z = d > 0 ? Q : flip(Q), y = indicators(z); side[d] = { y, sig: signals(z, y, bigGaps(z, r)).cont }; } const all = [1, -1].flatMap(d => side[d].sig.map(g => ({ ...g, d, px: g.px * d, sl: g.sl * d, be: g.be * d }))).sort((a, b) => a.b - b.b); add(`Setup 1 · trend break continuation ${tn}`, run(S, all, m, { 1: side[1].y.gapL, '-1': side[-1].y.gapL }, 'trail', 0), { bad: stat(run(S, all, m, { 1: side[1].y.gapL, '-1': side[-1].y.gapL }, 'trail', 1), S.T0).pnl }); }
  }
  return rows;
}
export { find, TF, go, open, START, RISK };
if (!isMainThread && workerData?.one) parentPort.postMessage(coin(workerData.s, workerData.src));
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { one: 1, ...d }, resourceLimits: { maxOldGenerationSizeMb: 6000 } }); w.on('message', ok); w.on('error', no); });
  const rows = (await Promise.all(COINS.map(s => job({ s, src: '5m' })))).flat(); for (const s of COINS) rows.push(...await job({ s, src: '1m4y' }));
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), pc = v => `${v < 0 ? '' : '+'}${(100 * v / START).toFixed(0)}%`, H = ['| Coin | Rule | Trades | Won | Before cost | Profit | % | Per year | Deepest drop | Balance gone | Middle position |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const line = r => `| ${r.s} | ${r.id} | ${r.n} | ${r.win.toFixed(0)}% | ${$(r.gross)} | ${$(r.pnl)} | ${pc(r.pnl)} | ${r.y.map($).join(' / ')} | $${Math.round(r.dd).toLocaleString('en-US')} | ${r.dead ? new Date(r.dead).toISOString().slice(0, 7) : 'no'} | $${Math.round(r.size).toLocaleString('en-US')} |`;
  const grid = rows.filter(r => r.grid), by = {}; for (const r of grid) (by[r.id] ||= []).push(r);
  const agree = Object.entries(by).map(([id, v]) => ({ id, v, sum: v.reduce((a, r) => a + r.pnl, 0), n: v.reduce((a, r) => a + r.n, 0), pos: v.filter(r => r.pnl > 0).length, a: v.reduce((x, r) => x + r.y[0] + r.y[1], 0), b: v.reduce((x, r) => x + r.y[2] + r.y[3], 0) }));
  const fam = (k, g) => `| ${k} | ${g.length} | ${g.filter(x => x.sum > 0).length} | ${g.filter(x => x.pos === 4).length} | ${g.filter(x => x.a > 0).length} | ${g.filter(x => x.a > 0 && x.b > 0).length} |`, part = i => [...new Set(agree.map(x => x.id.split(' · ')[i]))].map(k => fam(k, agree.filter(x => x.id.split(' · ')[i] === k)));
  const lit = rows.filter(r => /^1m · 2026 model/.test(r.id) && /stop gap · BE 1:4/.test(r.id) && (/ · none · NY open/.test(r.id) || / · bigger gap · any hour/.test(r.id)));
  const md = ['# One coin, one position, $200 risk', '', `From $${START}, always $${RISK} lost at the stop, 0.10% cost per round trip. A trade is skipped when the cost is above 25% of the risk, unless it says "every trade". Four years to 2026-12-24.`, '', '## The bot and the continuation setup', '', ...H, ...rows.filter(r => r.bad !== undefined).sort((a, b) => a.id.localeCompare(b.id)).map(line), '',
    '| Coin | Rule | Lowest balance | Longest losing run | Start months (of 37) where the balance fell below half within a year |', '|---|---|---|---|---|', ...rows.filter(r => r.bad !== undefined).map(r => `| ${r.s} | ${r.id} | $${Math.round(r.low).toLocaleString('en-US')} | ${r.worst} | ${r.half} |`), '', 'With bad fills: ' +rows.filter(r => r.bad !== undefined).map(r => `${r.id.split(' · ')[0]}${/[14]h$/.test(r.id) && /Setup/.test(r.id) ? r.id.slice(-3) : ''} ${r.s} ${$(r.bad)}`).join('; ') + '.', '',
    '## His 2026 model as he says it (1m entry, middle of the gap, stop outside the gap candle, 1:4)', '', ...H, ...lit.sort((a, b) => a.id.localeCompare(b.id)).map(line), '',
    `## All ${agree.length} versions, four coins added up`, '', '| Group | Versions | Profit | Profit on all 4 coins | Profit years 1-2 | of those, also years 3-4 |', '|---|---|---|---|---|---|', fam('All', agree), ...part(0), ...part(1), ...part(2), ...part(3), ...part(5), '',
    '## Best 12 in years 1-2 (100+ trades over 4 coins), years 3-4 confirm', '', '| Rule | Trades | Years 1-2 | Years 3-4 | Each coin | ', '|---|---|---|---|---|', ...agree.filter(x => x.n >= 100).sort((a, b) => b.a - a.a).slice(0, 12).map(x => `| ${x.id} | ${x.n} | ${$(x.a)} | ${$(x.b)} | ${x.v.map(r => r.s + ' ' + $(r.pnl)).join(', ')} |`), '',
    '## Best 12 over all four years (picked with hindsight)', '', '| Rule | Trades | Total | Years 1-2 | Years 3-4 | Each coin |', '|---|---|---|---|---|---|', ...agree.filter(x => x.n >= 100).sort((a, b) => b.sum - a.sum).slice(0, 12).map(x => `| ${x.id} | ${x.n} | ${$(x.sum)} | ${$(x.a)} | ${$(x.b)} | ${x.v.map(r => r.s + ' ' + $(r.pnl)).join(', ')} |`), ''].join('\n');
  writeFileSync(new URL('./percoco-one-coin-results.md', import.meta.url), md); console.log(md);
}
