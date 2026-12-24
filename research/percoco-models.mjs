// Craig Percoco's setups beyond the New York open, written as fixed rules and tested any hour of the day. BTC/ETH/SOL/XRP.
//   node research/fetch-klines.mjs 5m 1461 && node research/fetch-klines.mjs 1m 365     (once: downloads the candles)
//   node research/percoco-models.mjs
// Same cost (0.10% per round trip), cost cap (0.25R) and candles as more-trades.mjs, so the 30m breakout is directly comparable.
// Pivots count only once confirmed; the stop counts first inside a candle; a limit order never hits its target in the candle that fills it.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], FEE = 0.001, MAXC = 0.25, PIV = 3, WAIT = 20;
const SETS = { '5m': { ms: 3e5, tf: { '5m': 1, '15m': 3, '30m': 6, '1h': 12, '4h': 48 }, h1: 12 }, '1m': { ms: 6e4, tf: { '1m': 1 }, h1: 60 } };
const CTX = { '1m': 15, '5m': 12, '15m': 16, '30m': 8, '1h': 24, '4h': 6 }; // the bigger chart, in candles of the small one
const MODEL = { cont: 'Trend break, continuation', rev: 'Trend break, gap midpoint', retest: 'Broken level retest', big: 'Big gap reversal' };
const FILTER = { none: 'no filter', rsi: 'RSI extreme first', fib: '50-70% pullback', btc: 'BTC trend agrees' };
const EXIT = { fix: 'no BE, all out at 4R', tp4: 'BE, all out at 4R', trail: 'BE, trailing stop only', half: 'BE, half at 4R, trail the rest' };
const OWN = { cont: 'trail', rev: 'half', retest: 'trail', big: 'half' }; // the exit closest to his own description
const BAD = { fee: 0.0014, fund: 0.0001, thru: 0.0002 }; // dearer, longs pay funding, a limit fills only if price trades 0.02% through it, a market order fills one candle late

const load = (s, tf) => JSON.parse(readFileSync(new URL(`./data/adv-${s}-${tf}.json`, import.meta.url)));
const ema = (x, p) => { const r = new Float64Array(x.length), k = 2 / (p + 1); r[0] = x[0]; for (let i = 1; i < x.length; i++) r[i] = x[i] * k + r[i - 1] * (1 - k); return r; };
function series(s, base, ms = SETS[base].ms) {
  const raw = load(s, base), T0 = raw[0][0], N = Math.round((raw.at(-1)[0] - T0) / ms) + 1, [o, h, l, c] = [0, 1, 2, 3].map(() => new Float64Array(N));
  for (let i = 0, j = 0; i < N; i++) { if (raw[j][0] === T0 + i * ms) { [, o[i], h[i], l[i], c[i]] = raw[j]; if (j < raw.length - 1) j++; } else o[i] = h[i] = l[i] = c[i] = c[i - 1]; }
  return { o, h, l, c, N, T0, ms };
}
function agg({ o, h, l, c, N }, m) {
  const M = Math.floor(N / m), q = { o: new Float64Array(M), h: new Float64Array(M), l: new Float64Array(M), c: new Float64Array(M), M };
  for (let b = 0; b < M; b++) { let H = -Infinity, L = Infinity; for (let k = b * m; k < (b + 1) * m; k++) { if (h[k] > H) H = h[k]; if (l[k] < L) L = l[k]; } q.o[b] = o[b * m]; q.c[b] = c[(b + 1) * m - 1]; q.h[b] = H; q.l[b] = L; }
  return q;
}
// A short is the long rule on the mirrored chart, so every rule below is written once, for longs.
const flip = q => ({ o: q.o.map(x => -x), c: q.c.map(x => -x), h: q.l.map(x => -x), l: q.h.map(x => -x), M: q.M });

function indicators(q) {
  const { o, h, l, c, M } = q, atr = new Float64Array(M), rsi = new Float64Array(M).fill(50), gapL = new Float64Array(M).fill(NaN), pivL = new Float64Array(M).fill(NaN), PH = [], PL = [], nH = new Int32Array(M), nL = new Int32Array(M);
  let up = 0, dn = 0; atr[0] = h[0] - l[0];
  for (let i = 1; i < M; i++) {
    const p = c[i - 1], x = c[i] - p; atr[i] = atr[i - 1] + (Math.max(h[i] - l[i], Math.abs(h[i] - p), Math.abs(l[i] - p)) - atr[i - 1]) / 14;
    up += (Math.max(x, 0) - up) / 14; dn += (Math.max(-x, 0) - dn) / 14; rsi[i] = 100 - 100 / (1 + up / (dn || 1e-12));
    if (i >= 2 && l[i] > h[i - 2]) gapL[i] = l[i - 2];
    const k = i - PIV; if (k >= PIV) { let H = true, L = true; for (let j = k - PIV; j <= i; j++) if (j !== k) { if (h[j] >= h[k]) H = false; if (l[j] <= l[k]) L = false; } if (H) PH.push(k); if (L) { PL.push(k); pivL[i] = l[k]; } }
    nH[i] = PH.length; nL[i] = PL.length;
  }
  return { atr, rsi, gapL, pivL, PH, PL, nH, nL };
}

function signals(q, x, big) { // b = the candle whose close creates the order
  const { o, h, l, c, M } = q, { atr, rsi, PH, PL, nH, nL } = x, out = { cont: [], rev: [], retest: [], big: [] };
  const push = (k, b, s) => { let r = false; for (let j = Math.max(0, s.i - 20); j <= s.i; j++) if (rsi[j] < 30) r = true; const f = (s.top - s.px) / (s.top - s.bot); out[k].push({ b, limit: s.limit, px: s.px, sl: s.sl, be: s.top, rsi: r, fib: f >= 0.5 && f <= 0.705 }); };
  for (let i = 250; i < M - 1; i++) {
    const g0 = h[i - 2], g1 = l[i], A = atr[i - 2]; // fresh gap up made by a strong candle
    if (!(g1 - g0 > 0.1 * A && c[i - 1] - o[i - 1] > A)) continue;
    const a = nH[i], z = nL[i]; if (a < 2 || z < 2) continue;
    const p1 = PH[a - 2], p2 = PH[a - 1], l1 = PL[z - 2], l2 = PL[z - 1], down = h[p2] < h[p1] && l[l2] < l[l1];
    let bot = Infinity, top = -Infinity; for (let j = Math.min(p2, i - 2); j <= i; j++) { bot = Math.min(bot, l[j]); top = Math.max(top, h[j]); }
    const mid = (g0 + g1) / 2, base = Math.min(l[i - 2], l[i - 1]) - 0.1 * A, line = j => h[p2] + (h[p2] - h[p1]) / (p2 - p1) * (j - p2);
    if (down && p2 < i - 2 && c[i - 3] <= line(i - 3) && c[i] > line(i)) {
      const tl = line(i); if (tl >= g0 - 0.25 * A && tl <= g1 + 0.25 * A) push('rev', i, { i, limit: true, px: mid, sl: base, top, bot });
      let T = top, lo = Infinity; // continuation: the first candle that comes back to the gap and closes away from it
      for (let j = i + 1; j <= i + WAIT && j < M - 1; j++) { if (c[j] < base) break; lo = Math.min(lo, l[j]); if (l[j] <= g1 && c[j] > o[j] && c[j] > mid) { push('cont', j, { i, limit: false, px: c[j], sl: Math.min(base, lo - 0.1 * A), top: T, bot }); break; } T = Math.max(T, h[j]); }
    }
    if (down && p2 < i - 2 && c[i - 3] <= h[p2] && c[i] > h[p2] && c[i] > h[p2] + 0.1 * A) push('retest', i, { i, limit: true, px: h[p2], sl: h[p2] - A, top, bot });
    const G = big(i); if (G && c[i] > h[p2] && c[i - 3] <= h[p2] && mid > G.lo) push('big', i, { i, limit: true, px: mid, sl: Math.min(base, G.lo - 0.1 * A), top, bot });
  }
  return out;
}
// Big gap: price came back into an open gap of the bigger chart within the last 24 candles and no candle closed beyond its middle.
function bigGaps(q, r, near = 24) {
  const { l, h, c, M } = q, Q = { h: [], l: [], c: [], o: [] }, B = Math.floor(M / r), at = new Array(M).fill(null); let open = [];
  for (let b = 0; b < B; b++) { let H = -Infinity, L = Infinity; for (let k = b * r; k < (b + 1) * r; k++) { H = Math.max(H, h[k]); L = Math.min(L, l[k]); } Q.h.push(H); Q.l.push(L); }
  for (let i = 0; i < M; i++) {
    const b = Math.floor(i / r) - 1; if (i % r === 0 && b >= 2 && Q.l[b] - Q.h[b - 2] > 0.0005 * Math.abs(Q.l[b])) { open.push({ lo: Q.h[b - 2], hi: Q.l[b], hit: -1 }); if (open.length > 12) open.shift(); }
    open = open.filter(g => c[i] >= (g.lo + g.hi) / 2); let best = null;
    for (const g of open) { if (l[i] <= g.hi) g.hit = i; if (g.hit >= 0 && i - g.hit <= near) best = g; } at[i] = best && { lo: best.lo };
  }
  return i => at[i];
}

function run(S, sg, m, tr, exit, bad) { // S: base candles, sg: orders by time, tr: trailing levels per side
  const { o, h, l, N, T0, ms } = S, out = [], fee = bad ? BAD.fee : FEE; let free = 0;
  for (let n = 0; n < sg.length; n++) {
    const g = sg[n], d = g.d, i0 = (g.b + 1) * m + (bad && !g.limit ? 1 : 0); if (i0 < free || i0 >= N) continue;
    let i = i0, e = o[i];
    if (g.limit) { const nx = n + 1 < sg.length ? (sg[n + 1].b + 1) * m : N, end = Math.min(N, i0 + (g.wait || WAIT) * m, nx), want = g.px * (1 - (bad ? d * BAD.thru : 0)); // a newer setup replaces an unfilled order
      for (; i < end; i++) if (d > 0 ? l[i] <= want : h[i] >= want) break; if (i >= end) continue; e = d > 0 ? Math.min(o[i], g.px) : Math.max(o[i], g.px); }
    const stop = g.st ? e - d * g.st : g.sl, R = (e - stop) * d; if (!(R > 0) || fee * e / R > MAXC) continue;
    let sl = stop, tp = exit === 'trail' ? null : e + d * 4 * R, left = 1, got = 0, k = i, done = false, be = false;
    for (; k < N; k++) {
      if (d > 0 ? l[k] <= sl : h[k] >= sl) { got += left * ((d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl)) - e) * d / R; done = true; break; }
      if (tp != null && !(g.limit && k === i) && (d > 0 ? h[k] >= tp : l[k] <= tp)) { if (exit === 'tp4' || exit === 'fix') { got += 4; done = true; break; } got += 2; left = 0.5; tp = null; }
      if ((k + 1) % m === 0) { const b = (k + 1) / m - 1; if (!be && exit !== 'fix' && (S.tfc[b] - g.be) * d > 0) { be = true; sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e); }
        if (exit !== 'tp4' && exit !== 'fix' && (exit === 'trail' ? be : tp == null)) { const v = tr[d][b]; if (v === v) sl = d > 0 ? Math.max(sl, v) : Math.min(sl, -v); } }
    }
    if (!done) break;
    out.push({ o: T0 + i * ms, t: T0 + k * ms, d, c: e / R, R: got - (fee + (bad && d > 0 ? BAD.fund * (k - i) * ms / 288e5 : 0)) * e / R }); free = k + 1;
  }
  return out;
}

function coin(s, base) {
  const S = series(s, base), set = SETS[base], bt = agg(series('BTC', base), set.h1), e1 = ema(bt.c, 20), e2 = ema(bt.c, 50), res = [];
  const btc = i => { const k = Math.floor(i / set.h1) - 1; return k < 50 ? 0 : Math.sign(e1[k] - e2[k]); };
  for (const [tn, m] of Object.entries(set.tf)) {
    const q = agg(S, m), side = {}; S.tfc = q.c;
    for (const d of [1, -1]) { const z = d > 0 ? q : flip(q), x = indicators(z); side[d] = { x, sig: signals(z, x, bigGaps(z, CTX[tn])) }; }
    for (const mo of Object.keys(MODEL)) {
      const all = [1, -1].flatMap(d => side[d].sig[mo].map(g => ({ ...g, d, px: g.px * d, sl: g.sl * d, be: g.be * d }))).sort((a, b) => a.b - b.b);
      const key = mo === 'retest' ? 'pivL' : 'gapL', tr = { 1: side[1].x[key], '-1': side[-1].x[key] };
      for (const f of Object.keys(FILTER)) { const sg = f === 'none' ? all : all.filter(g => f === 'btc' ? btc((g.b + 1) * m) === g.d : g[f]);
        for (const ex of Object.keys(EXIT)) for (const bad of [0, 1]) res.push({ id: [tn, mo, f, ex].join(' '), bad, s, ts: run(S, sg, m, tr, ex, bad) }); }
    }
    if (tn === '30m') { // the bot's live rule, same candles and costs
      const x = side[1].x, br = [], cal = [];
      for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k];
        const g = { b: i, d, limit: false, st: 3 * x.atr[i], be: d * Infinity }; br.push(g); if (x.atr[i] >= a / 200) cal.push(g); }
      for (const [n, l] of [['live', br], ['livevol', cal]]) for (const bad of [0, 1]) res.push({ id: '30m ' + n, bad, s, ts: run(S, l, m, null, 'fix', bad) });
    }
  }
  return { res, T0: S.T0, T1: S.T0 + S.N * S.ms };
}

export { COINS, FEE, SETS, CTX, MODEL, OWN, series, agg, flip, indicators, signals, bigGaps, run };
if (!isMainThread && workerData.base) parentPort.postMessage(coin(workerData.s, workerData.base));
else if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d }); w.on('message', ok); w.on('error', no); });
  const f = v => (v >= 0 ? '+' : '') + v.toFixed(0), all = {}, span = {};
  for (const base of ['5m', '1m']) for (const r of await Promise.all(COINS.map(s => job({ s, base })))) { span[base] = r; for (const x of r.res) ((all[base] ||= {})[x.id] ||= [[], []])[x.bad].push(...x.ts.map(t => ({ ...t, s: x.s }))); }
  const T0 = span['5m'].T0, YR = 365.25 * 864e5, D4 = (span['5m'].T1 - T0) / 864e5, D1 = (span['1m'].T1 - span['1m'].T0) / 864e5;
  const st = ts => { ts.sort((a, b) => a.t - b.t); let e = 0, p = 0, dd = 0, w = 0, gross = 0, run = 0, worst = 0; const y = [0, 0, 0, 0]; for (const t of ts) { e += t.R; gross += t.R + FEE * t.c; w += t.R > 0; run = t.R > 0 ? 0 : run + 1; worst = Math.max(worst, run); p = Math.max(p, e); dd = Math.max(dd, p - e); y[Math.min(3, Math.floor((t.o - T0) / YR))] += t.R; } return { n: ts.length, e, gross, dd, worst, w: 100 * w / (ts.length || 1), y, a: y[0] + y[1], b: y[2] + y[3] }; };
  const ci = ts => { const W = {}; for (const t of ts) (W[Math.floor(t.t / 6048e5)] ||= []).push(t.R); const wk = Object.values(W), m = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 1000; i++) { let s = 0, n = 0; for (let j = 0; j < wk.length; j++) for (const v of wk[Math.floor(rnd() * wk.length)]) { s += v; n++; } m.push(s / n); } m.sort((a, b) => a - b); return `${m[25].toFixed(2)} to ${m[974].toFixed(2)}`; };
  const rows = Object.entries(all['5m']).map(([id, [n, b]]) => ({ id, ts: n, r: st(n), z: st(b) })), grid = rows.filter(r => !r.id.includes(' live')), name = id => { const [t, m, fi, ex] = id.split(' '); return m === 'live' ? '30m breakout (live rule)' : m === 'livevol' ? '30m breakout + volatility filter' : `${t} · ${MODEL[m]} · ${FILTER[fi]} · ${EXIT[ex]}`; };
  const H = ['| Rule | Trades | A day | Won | Before cost | Total R | Per year | Average R (95% range) | Max DD | Losing run | Bad fills |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const line = x => `| ${name(x.id)} | ${x.r.n} | ${(x.r.n / D4).toFixed(2)} | ${x.r.w.toFixed(0)}% | ${f(x.r.gross)} | ${f(x.r.e)} | ${x.r.y.map(f).join(' / ')} | ${(x.r.e / (x.r.n || 1)).toFixed(3)} (${x.ts.length ? ci(x.ts) : '-'}) | ${x.r.dd.toFixed(0)} | ${x.r.worst} | ${f(x.z.e)} |`;
  const own = grid.filter(x => { const [, m, fi, ex] = x.id.split(' '); return fi === 'none' && ex === OWN[m]; }).sort((a, b) => a.id.split(' ')[1].localeCompare(b.id.split(' ')[1]));
  const fam = (k, g) => { const p = g.filter(x => x.r.a > 0); return `| ${k} | ${g.length} | ${p.length} | ${p.filter(x => x.r.b > 0).length} | ${g.filter(x => x.r.y.every(v => v > 0)).length} | ${g.filter(x => x.r.gross > 0).length} | ${g.filter(x => x.z.e > 0).length} |`; };
  const part = (i, o) => Object.entries(o).map(([k, v]) => fam(v, grid.filter(x => x.id.split(' ')[i] === k)));
  // His most promising setup next to the live rule: does it add anything, and do they win in the same months?
  const get = id => rows.find(x => x.id === id).ts, addOn = [...get('1h cont none trail'), ...get('4h cont none trail')], best = get('30m livevol'), month = ts => { const m = Array(48).fill(0); for (const t of ts) m[Math.min(47, Math.floor((t.o - T0) / (YR / 12)))] += t.R; return m; };
  const corr = (a, b) => { const A = a.reduce((x, y) => x + y) / 48, B = b.reduce((x, y) => x + y) / 48; let n = 0, p = 0, q = 0; a.forEach((v, i) => { n += (v - A) * (b[i] - B); p += (v - A) ** 2; q += (b[i] - B) ** 2; }); return n / Math.sqrt(p * q); };
  const mix = (k, ts) => { const r = st([...ts]); return `| ${k} | ${(r.n / D4).toFixed(2)} | ${f(r.e)} | ${r.y.map(f).join(' / ')} | ${r.dd.toFixed(0)} | ${(r.e / r.dd).toFixed(1)} |`; };
  const md = ['# Percoco setups beyond the New York open', '', `${COINS.join(', ')} · Binance spot candles · 0.10% cost per round trip · any hour · ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(span['5m'].T1).toISOString().slice(0, 10)}.`, '',
    '## Each setup with his own exit, no added filter', '', ...H, ...rows.filter(x => x.id.includes(' live')).map(line), ...own.map(line), '',
    '## His own 1-minute chart, last 365 days', '', '| Rule | Trades | Won | Before cost | Total R | Bad fills |', '|---|---|---|---|---|---|', ...Object.entries(all['1m']).filter(([id]) => { const [, m, fi, ex] = id.split(' '); return fi === 'none' && ex === OWN[m]; }).map(([id, [n, b]]) => { const r = st(n); return `| ${name(id)} | ${r.n} (${(r.n / D1).toFixed(1)} a day) | ${r.w.toFixed(0)}% | ${f(r.gross)} | ${f(r.e)} | ${f(st(b).e)} |`; }), '',
    '## Next to the bot', '', '| Traded | A day | Total R | Per year | Max DD | Return per DD |', '|---|---|---|---|---|---|', mix('30m breakout (live rule)', get('30m live')), mix('30m breakout + volatility filter', best), mix('Continuation 1h + 4h', addOn), mix('Live rule + continuation 1h + 4h', [...get('30m live'), ...addOn]), mix('Volatility filter + continuation 1h + 4h', [...best, ...addOn]), '', `Monthly correlation of the continuation setup with the filtered breakout: ${corr(month(addOn), month(best)).toFixed(2)}.`, '',
    `## All ${grid.length} combinations`, '', '| Group | Rules | Made money years 1-2 | of those, also years 3-4 | Every year | Positive before cost | Positive with bad fills |', '|---|---|---|---|---|---|---|', fam('All', grid), ...part(1, MODEL), ...part(0, Object.fromEntries(Object.keys(SETS['5m'].tf).map(k => [k, k]))), ...part(2, FILTER), ...part(3, EXIT), '',
    '## Best 15 in years 1-2 (at least 100 trades), years 3-4 confirm', '', ...H, ...grid.filter(x => x.r.n >= 100).sort((a, b) => b.r.a - a.r.a).slice(0, 15).map(line), ''].join('\n');
  writeFileSync(new URL('./percoco-models-results.md', import.meta.url), md); console.log(md);
}
