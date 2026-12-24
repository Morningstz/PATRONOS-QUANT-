// Percoco's New York open (9:30-11:30 New York, weekdays) next to the same setups at any hour. BTC/ETH/SOL/XRP, 0.10% cost.
//   node research/percoco-nyopen.mjs     (needs the candles of percoco-models.mjs, plus: node research/fetch-klines.mjs 1h 1461)
// Day Trade = the bot's own rule in its New York mode, through its own engine. Book = his 9:30 article: pre-market range 8:00-9:30,
// first gap made by the candles that break it, limit at its middle, stop outside the gap candle and the broken level, 4R, break-even.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { backtestSpec, normSpec } from '../bot/spec.mjs';
import { COINS, FEE, CTX, MODEL, OWN, series, agg, flip, indicators, signals, bigGaps, run } from './percoco-models.mjs';

const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }), off = {};
// New York minutes of the day; the clock changes on Sundays, which are skipped anyway
const ny = t => { const d = Math.floor(t / 864e5), o = off[d] ??= (+fmt.format(d * 864e5 + 432e5) - 12) * 60; const x = t / 6e4 + o; return { day: Math.floor(x / 1440), min: ((x % 1440) + 1440) % 1440 }; };
const work = t => { const w = new Date(ny(t).day * 864e5).getUTCDay(); return w > 0 && w < 6; }, open = t => { const m = ny(t).min; return work(t) && m >= 570 && m < 690; };

function book(S) {
  const step = S.ms / 6e4, out = []; let day = -1, H, L, done;
  const { o, h, l, c, N, T0 } = S;
  for (let i = 3; i < N - 1; i++) {
    const t = T0 + i * S.ms, { day: D, min } = ny(t); if (!work(t) || min < 480 || min >= 690) continue;
    if (D !== day) { day = D; H = -Infinity; L = Infinity; done = false; }
    if (min < 570) { H = Math.max(H, h[i]); L = Math.min(L, l[i]); continue; }
    if (done || min < 570 + 2 * step || !(H > L)) continue;
    const wait = Math.floor((690 - min) / step) - 1; if (wait < 1) continue;
    if (l[i] > h[i - 2] && c[i] > H && l[i - 2] <= H) { out.push({ b: i, d: 1, limit: true, px: (l[i] + h[i - 2]) / 2, sl: Math.min(l[i - 2], l[i - 1], H), be: Math.max(h[i], h[i - 1]), wait }); done = true; }
    else if (h[i] < l[i - 2] && c[i] < L && h[i - 2] >= L) { out.push({ b: i, d: -1, limit: true, px: (h[i] + l[i - 2]) / 2, sl: Math.max(h[i - 2], h[i - 1], L), be: Math.min(l[i], l[i - 1]), wait }); done = true; }
  }
  return out;
}
function dayTrade(s, hours) { // as in more-trades.mjs, with the bot's own daily limits
  const get = tf => JSON.parse(readFileSync(new URL(`./data/adv-${s}-${tf}.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5], tb: x[6] })), m = get('5m'), h = get('1h'), spec = normSpec({ tf: '5m', hours, entry: { type: 'daytrade' } }), out = [], Q = 91.3125 * 864e5;
  for (let a = m[0].t; a < m.at(-1).t; a += Q) { const cs = m.filter(c => c.t >= a - 140 * 3e5 && c.t < a + Q + 300 * 3e5), hh = h.filter(c => c.t >= a - 45 * 864e5 && c.t < a + Q + 2 * 864e5); if (cs.length < 500) continue;
    for (const t of backtestSpec(cs, hh, spec, { riskUsd: 100, sym: s })) if (t.opened < a + Q) { const c = t.entry / Math.abs(t.entry - t.sl0); out.push({ o: t.opened, t: t.t, d: t.dir, c, R: t.R + (0.0007 - FEE) * c }); } }
  return out;
}
function coin(s) {
  const out = {}, S = series(s, '5m'), add = (k, sg, m, tr, ex) => { out[k] = [run(S, sg, m, tr, ex, 0), run(S, sg, m, tr, ex, 1)]; };
  S.tfc = S.c; add('5m|Book: break of the 8:00-9:30 range, first gap, 4R', book(S), 1, null, 'tp4');
  const M = series(s, '1m'); M.tfc = M.c; const sg = book(M); out['1m|Book: break of the 8:00-9:30 range, first gap, 4R'] = [run(M, sg, 1, null, 'tp4', 0), run(M, sg, 1, null, 'tp4', 1)];
  for (const [tn, m] of [['5m', 1], ['15m', 3]]) { const q = agg(S, m), side = {}; S.tfc = q.c; for (const d of [1, -1]) { const z = d > 0 ? q : flip(q), x = indicators(z); side[d] = { x, sig: signals(z, x, bigGaps(z, CTX[tn])) }; }
    for (const mo in MODEL) { const all = [1, -1].flatMap(d => side[d].sig[mo].map(g => ({ ...g, d, px: g.px * d, sl: g.sl * d, be: g.be * d }))).sort((a, b) => a.b - b.b), key = mo === 'retest' ? 'pivL' : 'gapL', tr = { 1: side[1].x[key], '-1': side[-1].x[key] };
      add(`${tn}|${MODEL[mo]}`, all.filter(g => open(S.T0 + (g.b + 1) * m * S.ms)), m, tr, OWN[mo]); } }
  const q = agg(S, 6), x = indicators(q), br = []; S.tfc = q.c;
  for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (d) { let a = 0; for (let k = i - 200; k < i; k++) a += x.atr[k]; br.push({ b: i, d, st: 3 * x.atr[i], vol: x.atr[i] >= a / 200 }); } }
  add('30m|Breakout, any hour (live rule)', br, 6, null, 'fix'); add('30m|Breakout, New York open only', br.filter(g => open(S.T0 + (g.b + 1) * 6 * S.ms)), 6, null, 'fix');
  const at = g => S.T0 + (g.b + 1) * 6 * S.ms; add('30m|Breakout + volatility filter, any hour', br.filter(g => g.vol), 6, null, 'fix'); add('30m|Breakout + volatility filter, New York open only', br.filter(g => g.vol && open(at(g))), 6, null, 'fix');
  // is 9:30 special? the same two-hour window started at every other half hour of the New York day
  for (let w = 0; w < 48; w++) for (const v of [0, 1]) out[`win|${w}|${v}`] = [run(S, br.filter(g => { const n = ny(at(g)); return work(at(g)) && (n.min - w * 30 + 1440) % 1440 < 120 && (!v || g.vol); }), 6, null, 'fix', 0), null];
  for (const [h, k] of [['ny', 'New York open only'], ['any', 'any hour']]) out[`5m|Day Trade, ${k}`] = [dayTrade(s, h), null];
  return { out, T0: S.T0, T1: S.T0 + S.N * S.ms, M: (M.N * M.ms) / 864e5 };
}
if (!isMainThread) parentPort.postMessage(coin(workerData.s));
else {
  const all = await Promise.all(COINS.map(s => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { s } }); w.on('message', ok); w.on('error', no); }))), { T0, T1 } = all[0], f = v => (v >= 0 ? '+' : '') + v.toFixed(0), rows = [], win = [[], []];
  for (const k of Object.keys(all[0].out)) {
    if (k.startsWith('win|')) { const [, w, v] = k.split('|'), ts = all.flatMap(a => a.out[k][0]), half = T0 + 2 * 365.25 * 864e5, sum = l => l.reduce((s, t) => s + t.R, 0); win[v].push({ w: +w, R: sum(ts), a: sum(ts.filter(t => t.o < half)), b: sum(ts.filter(t => t.o >= half)) }); continue; } const ts = all.flatMap(a => a.out[k][0]).sort((a, b) => a.t - b.t), bad = all[0].out[k][1] && all.flatMap(a => a.out[k][1]).reduce((s, t) => s + t.R, 0), y = [0, 0, 0, 0]; let e = 0, p = 0, dd = 0, w = 0, g = 0; for (const t of ts) { e += t.R; g += t.R + FEE * t.c; w += t.R > 0; p = Math.max(p, e); dd = Math.max(dd, p - e); y[Math.min(3, Math.floor((t.o - T0) / (365.25 * 864e5)))] += t.R; }
    const [tf, n] = k.split('|'), one = tf === '1m'; rows.push(`| ${tf}${one ? ' (last 365 days)' : ''} | ${n} | ${ts.length} | ${(ts.length / (one ? all[0].M : (T1 - T0) / 864e5)).toFixed(2)} | ${(100 * w / (ts.length || 1)).toFixed(0)}% | ${f(g)} | ${f(e)} | ${one ? '-' : y.map(f).join(' / ')} | ${dd.toFixed(0)} | ${bad == null ? '-' : f(bad)} |`); }
  const md = ['# New York open (9:30-11:30, weekdays), 4 years', '', `${COINS.join(', ')} · 0.10% cost · ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)}. The four setups are New York open only here.`, '', '| Chart | Rule | Trades | A day | Won | Before cost | Total R | Per year | Max DD | Bad fills |', '|---|---|---|---|---|---|---|---|---|---|', ...rows, '', '## Is 9:30 special for the breakout?', '', 'The same two-hour window started at each half hour of the New York day (48 windows, weekdays).', '', ...win.flatMap((l, v) => { const s = [...l].sort((a, b) => b.R - a.R), clock = w => `${Math.floor(w / 2)}:${w % 2 ? '30' : '00'}`, me = l.find(x => x.w === 19), ra = l.filter(x => x.a > me.a).length + 1, rb = l.filter(x => x.b > me.b).length + 1; return [`- ${v ? 'With the volatility filter' : 'Plain breakout'}: 9:30 gives ${f(me.R)}R, rank ${s.indexOf(me) + 1} of 48 (years 1-2 rank ${ra}, years 3-4 rank ${rb}); middle ${f(s[24].R)}R; best five ${s.slice(0, 5).map(x => `${clock(x.w)} ${f(x.R)}`).join(', ')}; worst ${clock(s[47].w)} ${f(s[47].R)}.`, `  - By start time: ${l.filter(x => x.w % 2).map(x => `${clock(x.w)} ${f(x.R)}`).join(', ')}.`]; }), ''].join('\n');
  writeFileSync(new URL('./percoco-nyopen-results.md', import.meta.url), md); console.log(md);
}
