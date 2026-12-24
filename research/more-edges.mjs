// Other strategies next to the live breakout: do they make money by themselves, on data they were not picked on, and together with it?
//   node research/more-edges.mjs     (candles: 5m for 14 coins, 5mold for 4, see percoco-1h-check.mjs)
// Picked only on BTC ETH SOL XRP 2022-12 to 2026-12; 2018-12 to 2022-12 and 10 other coins only confirm. $200 lost at the stop, one position per coin
// and strategy, 0.10% cost, longs also pay 0.01% funding per 8 hours. The stop counts first inside a 5m candle; signals use closed candles, entry at the next open.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { COINS, FEE, series, agg, flip, indicators } from './percoco-models.mjs';
import { RISK } from './percoco-one-coin.mjs';

const NEW = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], YR = 365.25 * 864e5, CAP = 0.25, FUND = 0.0001;
const fmt = {}, memo = {};
const clock = (t, tz) => { const k = tz + Math.floor(t / 18e5); if (memo[k] === undefined) { const f = fmt[tz] ||= new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), p = Object.fromEntries(f.formatToParts(Math.floor(t / 18e5) * 18e5).map(x => [x.type, x.value])); memo[k] = [+p.hour * 60 + +p.minute, !/Sat|Sun/.test(p.weekday)]; } return memo[k]; };
const inWin = (t, tz, a, b, week = true) => { const [m, w] = clock(t, tz); return (w || !week) && m >= a && m < b; };
const NY = t => inWin(t, 'America/New_York', 570, 690), LON = t => inWin(t, 'Europe/London', 480, 600), EVE = t => inWin(t, 'America/New_York', 840, 960);
const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };
const hiOf = (h, i, n) => { let H = -Infinity; for (let k = Math.max(0, i - n); k < i; k++) if (h[k] > H) H = h[k]; return H; };
const volOk = (atr, i, v = 1) => { let a = 0; for (let k = i - 200; k < i; k++) a += atr[k]; return atr[i] >= v * a / 200; };

// each rule: candle length in 5m steps, a long-side test on (chart, indicators, i, time of the close), the stop in ATR, the way out
const brk = (n, vol = 1) => (q, x, i) => q.c[i] > hiOf(q.h, i, n) && (!vol || volOk(x.atr, i, +vol));
const RULES = {
  'Bot now: 30m breakout, 24h, 1:4': { m: 6, sig: brk(20), st: 3, tp: 4 },
  'Bot New York: 1:4': { m: 6, sig: brk(20), at: NY, st: 3, tp: 4 },
  'Bot New York + half runs on': { m: 6, sig: brk(20), at: NY, st: 3, tp: 4, run: 1 },
  'Breakout at the London open': { m: 6, sig: brk(20), at: LON, st: 3, tp: 4 },
  'Breakout at the New York close': { m: 6, sig: brk(20), at: EVE, st: 3, tp: 4 },
  'Breakout 1h, 24h': { m: 12, sig: brk(20), st: 3, tp: 4 }, 'Breakout 2h, 24h': { m: 24, sig: brk(20), st: 3, tp: 4 }, 'Breakout 4h, 24h': { m: 48, sig: brk(20), st: 3, tp: 4 },
  'Trend 4h, 20 candles, trailing stop': { m: 48, sig: brk(20, 0), st: 3, trail: 3 }, 'Trend 4h, 55 candles, trailing stop': { m: 48, sig: brk(55, 0), st: 3, trail: 3 }, 'Trend 4h, 120 candles, trailing stop': { m: 48, sig: brk(120, 0), st: 3, trail: 3 },
  'Trend daily, 10 days, trailing stop': { m: 288, w: 60, sig: brk(10, 0), st: 2, trail: 2 }, 'Trend daily, 20 days, trailing stop': { m: 288, w: 60, sig: brk(20, 0), st: 2, trail: 2 }, 'Trend daily, 50 days, trailing stop': { m: 288, w: 60, sig: brk(50, 0), st: 2, trail: 2 },
  'Trend daily, 20 days, long only': { m: 288, w: 60, sig: brk(20, 0), st: 2, trail: 2, long: 1 }, 'Trend 4h, 55 candles, long only': { m: 48, sig: brk(55, 0), st: 3, trail: 3, long: 1 },
  'Opening range, first 30 min of New York': { m: 6, orb: 1, st: 0, tp: 4, bars: 0 }, 'Opening range, out at the close': { m: 6, orb: 1, st: 0, tp: 10, bars: 12 },
  'Squeeze then breakout, 30m': { m: 6, sig: (q, x, i) => q.c[i] > hiOf(q.h, i, 20) && x.sq[i - 1], st: 3, tp: 4 }, 'Squeeze then breakout, 1h': { m: 12, sig: (q, x, i) => q.c[i] > hiOf(q.h, i, 20) && x.sq[i - 1], st: 3, tp: 4 }, 'Squeeze then breakout, 4h': { m: 48, sig: (q, x, i) => q.c[i] > hiOf(q.h, i, 20) && x.sq[i - 1], st: 3, tp: 4 },
  'Dip in an uptrend, 1h RSI': { m: 12, sig: (q, x, i) => q.c[i] > x.e200[i] && x.r3[i] < 10 && x.r3[i - 1] >= 10, st: 3, tp: 2, bars: 24 }, 'Dip in an uptrend, 4h RSI': { m: 48, sig: (q, x, i) => q.c[i] > x.e200[i] && x.r3[i] < 10 && x.r3[i - 1] >= 10, st: 3, tp: 2, bars: 12 },
  'Overreaction, 1h: 3 ATR move turns back': { m: 12, sig: (q, x, i) => q.c[i - 1] < x.e20[i - 1] - 3 * x.atr[i - 1] && q.c[i] > q.o[i], st: 2, tp: 2, bars: 24 },
  'Momentum: last 28 days, held a week': { m: 288, w: 60, sig: (q, x, i) => i % 7 === 0 && q.c[i] > q.c[i - 28], st: 3, tp: 99, bars: 7 }, 'Day continues: last 24h up, New York open': { m: 6, sig: (q, x, i) => q.c[i] - q.c[i - 48] > 4 * x.atr[i], at: t => inWin(t, 'America/New_York', 570, 600), st: 3, tp: 4 },
  'Volume shock breakout, 30m': { m: 6, vol: 3, sig: brk(20), st: 3, tp: 4 }, 'Volume shock breakout, 1h': { m: 12, vol: 3, sig: brk(20), st: 3, tp: 4 },
};

const TREND = 'Trend 4h, 120 candles, trailing stop', NEARBY = Object.fromEntries([60, 90, 120, 150, 180, 240].flatMap(n => [2, 3, 4].map(k => [`${n} candles, trail ${k} ATR`, { m: 48, w: 260, sig: brk(n, 0), st: k, trail: k }])));

// With workerData.size (dollars) every trade has that same position, and the results are dollars instead of times the risk: see fixed-margin.mjs.
const FIXED = { ...Object.fromEntries([['24h', undefined], ['NY', NY]].flatMap(([h, at]) => [3, 4].flatMap(tp => [0, 1].map(run => [`${h} 1:${tp}${run ? ' half runs on' : ''}`, { m: 6, sig: brk(20), at, st: 3, tp, run }])))), 'trend, trailing stop': { m: 48, sig: brk(120, 0), st: 3, trail: 3 }, 'trend, 1:3': { m: 48, sig: brk(120, 0), st: 3, tp: 3 }, 'trend, 1:4': { m: 48, sig: brk(120, 0), st: 3, tp: 4 }, 'trend, trailing stop and 1:3': { m: 48, sig: brk(120, 0), st: 3, trail: 3, tp: 3 } };

// workerData.wins: the same entries with nearer and further targets, see win-rate.mjs.
const WINS = Object.fromEntries([0.5, 1, 1.5, 2, 3, 4].flatMap(tp => [[`NY 1:${tp}`, { m: 6, sig: brk(20), at: NY, st: 3, tp }], [`NY 1:${tp} half runs on`, { m: 6, sig: brk(20), at: NY, st: 3, tp, run: 1 }], [`trend 1:${tp}`, { m: 48, sig: brk(120, 0), st: 3, tp }]]));

// workerData.wins = 'often': the live breakout with a looser "market is lively" filter and longer hours, see trade-often.mjs.
const HOURS = { 'NY open': NY, 'London + NY open': t => NY(t) || LON(t), 'NY session': t => inWin(t, 'America/New_York', 570, 960), 'London open to NY close': t => inWin(t, 'Europe/London', 480, 1440) && inWin(t, 'America/New_York', 0, 960), 'London open to NY close all 7 days': t => inWin(t, 'Europe/London', 480, 1440, false) && inWin(t, 'America/New_York', 0, 960, false), 'London open to NY close + weekends 24h': t => HOURS['London open to NY close'](t) || !clock(t, 'America/New_York')[1], '24h weekdays': t => inWin(t, 'America/New_York', 0, 1440), '24h': undefined };
const OFTEN = { ...Object.fromEntries(Object.entries(HOURS).flatMap(([h, at]) => [1, 0.9, 0.8, 0.7, 0].flatMap(v => [0, 1].map(run => [`${h}|${v}|${run}`, { m: 6, sig: brk(20, v), at, st: 3, tp: 4, run }])))), trend: { m: 48, sig: brk(120, 0), st: 3, tp: 3 } };

function charts(S, m) {
  const q = agg(S, m), z = flip(q), mk = c => { const x = indicators(c); x.e20 = ema(c.c, 20); x.e200 = ema(c.c, 200); const n = c.M; x.r3 = new Float64Array(n).fill(50); let u = 0, d = 0; for (let i = 1; i < n; i++) { const y = c.c[i] - c.c[i - 1]; u += (Math.max(y, 0) - u) / 3; d += (Math.max(-y, 0) - d) / 3; x.r3[i] = 100 - 100 / (1 + u / (d || 1e-12)); }
    const w = new Float64Array(n); x.sq = new Uint8Array(n); for (let i = 20; i < n; i++) { let a = 0, b = 0; for (let k = i - 19; k <= i; k++) a += c.c[k]; a /= 20; for (let k = i - 19; k <= i; k++) b += (c.c[k] - a) ** 2; w[i] = Math.sqrt(b / 20) / Math.abs(a); if (i >= 140) { let less = 0; for (let k = i - 120; k < i; k++) less += w[k] < w[i]; x.sq[i] = less < 24; } } return x; };
  return { 1: { q, x: mk(q) }, '-1': { q: z, x: mk(z) } };
}
function play(S, side, r, fee = FEE, late = 0) {
  const { o, h, l, c, N, T0, ms } = S, m = r.m, out = [], sg = [], M = side[1].q.M;
  if (r.orb) { for (let i = 260; i < M - 1; i++) { const t = T0 + i * m * ms; if (!inWin(t, 'America/New_York', 570, 600)) continue; const H = side[1].q.h[i], L = side[1].q.l[i]; for (let j = i + 1; j < i + 4 && j < M - 1; j++) { const y = side[1].q.c[j], d = y > H ? 1 : y < L ? -1 : 0; if (d) { sg.push({ b: j, d, dist: Math.abs(y - (d > 0 ? L : H)) }); break; } } } }
  else for (const d of r.long ? [1] : [1, -1]) { const { q, x } = side[d]; for (let i = r.w || 260; i < M - 1; i++) { if (r.at && !r.at(T0 + (i + 1) * m * ms)) continue; if (!r.sig(q, x, i)) continue; if (r.vol && !(S.v30(m, i) >= r.vol)) continue; sg.push({ b: i, d, dist: r.st * x.atr[i] }); } }
  sg.sort((a, b) => a.b - b.b); let free = 0;
  for (const g of sg) {
    const d = g.d, i = (g.b + 1) * m + late; if (i < free || i >= N) continue; const e = o[i], R = g.dist, k0 = fee * e / R; if (!(R > 0) || k0 > CAP) continue;
    let sl = e - d * R, T = r.tp ? e + d * r.tp * R : null, got = 0, left = 1, k = i, done = false, ran = false, peak = e; const { q, x } = side[d], end = r.bars ? (g.b + 1 + r.bars) * m : Infinity;
    for (; k < N; k++) {
      if (d > 0 ? l[k] <= sl : h[k] >= sl) { got += left * ((d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl)) - e) * d / R; done = true; break; }
      if (T != null && !ran && (d > 0 ? h[k] >= T : l[k] <= T)) { if (r.run) { ran = true; got += 0.5 * r.tp; left = 0.5; sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e); } else { got += left * r.tp; done = true; break; } }
      if ((k + 1) % m === 0) { const b = (k + 1) / m - 1;
        if (r.trail) { peak = d > 0 ? Math.max(peak, c[k]) : Math.min(peak, c[k]); const s = peak - d * r.trail * x.atr[b]; sl = d > 0 ? Math.max(sl, s) : Math.min(sl, s); }
        if (ran) { const p = x.pivL[b]; if (p === p && p < q.c[b]) { const s = (p - 0.1 * x.atr[b]) * d; sl = d > 0 ? Math.max(sl, s) : Math.min(sl, s); } }
        if (k + 1 >= end) { got += left * (c[k] - e) * d / R; done = true; break; } }
    }
    if (!done) break; out.push(T0 + i * ms, T0 + k * ms, (got - k0 - (d > 0 ? FUND * (k - i) * ms / 288e5 * e / R : 0)) * (workerData?.size ? Math.min(workerData.size * R / e, workerData.cap || Infinity) : 1)); free = k + 1;
  }
  return Float64Array.from(out);
}
async function coin({ s, src }) {
  const S = series(s, src, 3e5), out = {}, ch = {}, { readFileSync } = await import('node:fs'), raw = JSON.parse(readFileSync(new URL(`./data/adv-${s}-${src}.json`, import.meta.url))), v = new Float64Array(S.N); for (const x of raw) v[Math.round((x[0] - S.T0) / S.ms)] = x[5];
  const V = {}; S.v30 = (m, i) => { if (!V[m]) { const a = V[m] = new Float64Array(Math.floor(S.N / m)); for (let b = 0; b < a.length; b++) for (let k = b * m; k < (b + 1) * m; k++) a[b] += v[k]; } const a = V[m]; let t = 0; for (let k = i - 20; k < i; k++) t += a[k]; return a[i] / (t / 20 || 1); };
  for (const [n, r] of Object.entries(workerData.wins === 'often' ? (COINS.includes(s) ? OFTEN : { trend: OFTEN.trend }) : workerData.wins ? WINS : workerData.size ? FIXED : { ...RULES, ...NEARBY })) { if (workerData.only && n !== 'trend' && !workerData.only.includes(n)) continue; const side = ch[r.m] ||= charts(S, r.m); out[n] = [play(S, side, r), play(S, side, r, 0.0014, 1)]; }
  return { out, T0: S.T0 };
}

if (!isMainThread) { if (workerData?.edge) parentPort.postMessage(await coin(workerData)); }
else {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { edge: 1, ...d } }); w.on('message', ok); w.on('error', no); });
  const load = async (l, src) => { const r = {}; for (let i = 0; i < l.length; i += 4) { const p = l.slice(i, i + 4), x = await Promise.all(p.map(s => job({ s, src }))); p.forEach((s, k) => { r[s] = x[k]; }); } return r; };
  const D = { pick: await load(COINS, '5m'), old: await load(COINS, '5mold'), other: await load(NEW, '5m') }, K = Object.keys(D);
  const trades = (set, ids, bad = 0) => Object.values(set).flatMap(x => ids.flatMap(id => { const a = x.out[id][bad], o = []; for (let i = 0; i < a.length; i += 3) o.push({ o: a[i], t: a[i + 1], g: a[i + 2] * RISK }); return o; })).sort((a, b) => a.t - b.t);
  const start = set => Math.min(...Object.values(set).map(x => x.T0)), month = (set, ids) => { const T0 = start(set), m = Array(48).fill(0); for (const t of trades(set, ids)) m[Math.min(47, Math.floor((t.t - T0) / (YR / 12)))] += t.g; return m; };
  const stat = (set, ids, bad = 0) => { let w = 0, p = 0, dd = 0, win = 0; const T0 = start(set), y = [0, 0, 0, 0], ts = trades(set, ids, bad); for (const t of ts) { w += t.g; p = Math.max(p, w); dd = Math.max(dd, p - w); win += t.g > 0; y[Math.min(3, Math.floor((t.o - T0) / YR))] += t.g; } return { n: ts.length, net: w, dd, y, win: 100 * win / (ts.length || 1) }; };
  const corr = (a, b) => { const A = a.reduce((x, y) => x + y) / 48, B = b.reduce((x, y) => x + y) / 48; let n = 0, p = 0, q = 0; a.forEach((v, i) => { n += (v - A) * (b[i] - B); p += (v - A) ** 2; q += (b[i] - B) ** 2; }); return n / Math.sqrt(p * q || 1); };
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), cell = r => `${$(r.net)} / $${Math.round(r.dd).toLocaleString('en-US')} (${r.n})`, ref = 'Bot New York + half runs on', ids = Object.keys(RULES);
  const md = ['# Other strategies next to the breakout', '', `$${RISK} at the stop, ${100 * FEE}% cost. Each cell: profit / deepest drop (trades). "Picked on" = BTC ETH SOL XRP 2022-2026.`, '', '| Strategy | Won | Picked on | 2018-2022 | 10 other coins | Per year, picked on | Bad fills | Moves with the bot (New York) |', '|---|---|---|---|---|---|---|---|',
    ...ids.map(id => { const r = K.map(k => stat(D[k], [id])); return `| ${id} | ${r[0].win.toFixed(0)}% | ${r.map(cell).join(' | ')} | ${r[0].y.map($).join(' ')} | ${$(stat(D.pick, [id], 1).net)} | ${corr(month(D.pick, [id]), month(D.pick, [ref])).toFixed(2)} |`; })];
  // a partner must make money in the picking group in both halves and with bad fills; then it is added to the New York breakout
  const pass = ids.slice(3).filter(id => { const r = stat(D.pick, [id]); return r.y[0] + r.y[1] > 0 && r.y[2] + r.y[3] > 0 && stat(D.pick, [id], 1).net > 0 && r.net / r.dd > 2; }), row = (n, l) => { const r = K.map(k => stat(D[k], l)); return `| ${n} | ${r.map(cell).join(' | ')} | ${r.map(x => (x.net / x.dd).toFixed(1)).join(' / ')} | ${K.map(k => month(D[k], l).filter(v => v > 0).length).join(' / ')} |`; };
  md.push('', '## Added to the New York breakout', '', `Passed on the picking group: ${pass.join('; ') || 'none'}.`, '', '| Together | Picked on | 2018-2022 | 10 other coins | Profit per dollar of drop | Months with profit of 48 |', '|---|---|---|---|---|---|', row('Bot now, 24h', [ids[0]]), row('New York breakout + half runs on', [ref]), ...pass.map(id => row('+ ' + id, [ref, id])), row('+ all that passed', [ref, ...pass]), '');
  // the slow trend next to the New York breakout: nearby settings, one shared position per coin (as the bot and Binance's one-way mode do), months, coins
  const one = (x, l) => { const o = []; for (const id of l) { const a = x.out[id][0]; for (let i = 0; i < a.length; i += 3) o.push([a[i], a[i + 1], a[i + 2], id]); } o.sort((a, b) => a[0] - b[0]); const r = []; let free = 0; for (const t of o) if (t[0] > free) { r.push(t); free = t[1]; } return r; };
  const share = (set, l) => Object.fromEntries(Object.entries(set).map(([s, x]) => [s, { T0: x.T0, out: { pair: [Float64Array.from(one(x, l).flatMap(t => t.slice(0, 3)))] } }]));
  const months = (set, l) => { const m = month(set, l), s = [...m].sort((a, b) => a - b); return `${$(m.reduce((a, b) => a + b) / 48)}, ${m.filter(v => v > 0).length} of 48 with profit, worst ${$(s[0])}, best ${$(s[47])}`; }, days = (set, id) => { const a = trades(set, [id]).map(t => (t.t - t.o) / 864e5).sort((x, y) => x - y); return a[a.length >> 1].toFixed(1); };
  const P = Object.fromEntries(K.map(k => [k, share(D[k], [ref, TREND])])), pr = (n, f) => `| ${n} | ${K.map(k => f(k)).join(' | ')} |`;
  md.push('## The slow trend rule: nearby settings', '', '| Setting | Picked on | 2018-2022 | 10 other coins |', '|---|---|---|---|', ...Object.keys(NEARBY).map(n => pr(n, k => cell(stat(D[k], [n])))), '',
    '## New York breakout and slow trend together', '', `A trend trade is usually open for ${days(D.pick, TREND)} days, a breakout for ${days(D.pick, ref)}.`, '', '| | Picked on | 2018-2022 | 10 other coins |', '|---|---|---|---|', pr('Both, each with its own position', k => cell(stat(D[k], [ref, TREND]))), pr('Both, one position per coin', k => cell(stat(P[k], ['pair']))), pr('Per year, own positions', k => stat(D[k], [ref, TREND]).y.map($).join(' ')), pr('Per month, bot now', k => months(D[k], [ids[0]])), pr('Per month, New York breakout alone', k => months(D[k], [ref])), pr('Per month, own positions', k => months(D[k], [ref, TREND])), pr('Per month, one position per coin', k => months(P[k], ['pair'])), '',
    '| Coin | Trend 2022-2026 | Trend 2018-2022 | Both 2022-2026 | Both 2018-2022 | Both 2022-2026 per month |', '|---|---|---|---|---|---|', ...COINS.map(s => { const a = { [s]: D.pick[s] }, b = { [s]: D.old[s] }; return `| ${s} | ${cell(stat(a, [TREND]))} | ${cell(stat(b, [TREND]))} | ${cell(stat(a, [ref, TREND]))} | ${cell(stat(b, [ref, TREND]))} | ${months(a, [ref, TREND])} |`; }), '');
  writeFileSync(new URL('./more-edges-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
