// James's question: Percoco's fair value gap + break of structure, scanned 24 hours, one position at a time, 1:3, always $200 margin x 125 = $25,000.
// The size is fixed, so the loss follows the stop distance. From $5,000, 0.10% cost ($25 a trade), 4 years.
//   node research/percoco-fixed-size.mjs     (candles: 5m for 14 coins and 1m4y for 4, see percoco-one-check.mjs)
// BOS: in an uptrend (higher highs and lows) a candle closes above the last swing high; limit in the middle of the newest gap of that push.
// CHoCH: the 2026 reversal model of percoco-one-coin.mjs. "Bigger chart agrees": its last break of structure points the same way.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COINS, FEE, series, agg, flip, indicators, bigGaps } from './percoco-models.mjs';
import { find, go, START } from './percoco-one-coin.mjs';

const NEW = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], POS = 25000, MARGIN = 200, YR = 365.25 * 864e5;
const TF = { '1m': ['1m4y', 1, 15], '5m': ['5m', 1, 12], '15m': ['5m', 3, 16], '1h': ['5m', 12, 24] };
const EX = { '1:3, stop to entry': { tp: 3, be: 1 }, '1:3': { tp: 3, be: 0 }, '1:4, stop to entry': { tp: 4, be: 1 }, '1:10, stop to entry': { tp: 10, be: 1 } };
const FL = { 'no filter': () => true, 'bigger chart agrees': g => g.up, 'inside a bigger gap': g => g.ctx };

function bos(q, x) { // long side, closed candles only
  const { h, l, c, M } = q, { atr, PH, PL, nH, nL } = x, out = []; let used = -1;
  for (let i = 250; i < M - 1; i++) {
    const a = nH[i], z = nL[i]; if (a < 2 || z < 2) continue; const p1 = PH[a - 2], p2 = PH[a - 1], l1 = PL[z - 2], l2 = PL[z - 1];
    if (p2 === used || !(c[i] > h[p2] && h[p2] > h[p1] && l[l2] > l[l1])) continue; used = p2;
    let lo = p2; for (let j = p2; j <= i; j++) if (l[j] <= l[lo]) lo = j;
    for (let j = i; j >= Math.max(lo + 1, 2); j--) if (l[j] - h[j - 2] > 0.1 * atr[i]) { let top = -Infinity; for (let k = lo; k <= i; k++) top = Math.max(top, h[k]); out.push({ b: i, limit: true, px: (h[j - 2] + l[j]) / 2, be: top, sl: { gap: Math.min(l[j - 2], l[j - 1]) - 0.1 * atr[i], swing: l[lo] - 0.1 * atr[i] } }); break; }
  }
  return out;
}
function trend(q, r) { // direction of the last break of structure on the bigger chart, known at the close of candle i
  const Q = agg({ ...q, N: q.M }, r), x = indicators(Q), d = new Int8Array(Q.M); for (let b = 1; b < Q.M; b++) { const a = x.nH[b], z = x.nL[b]; d[b] = a && Q.c[b] > Q.h[x.PH[a - 1]] ? 1 : z && Q.c[b] < Q.l[x.PL[z - 1]] ? -1 : d[b - 1]; }
  return i => { const b = Math.floor((i + 1) / r) - 1; return b < 0 ? 0 : d[b]; };
}
export { trend };
const pack = ts => { const a = new Float64Array(ts.length * 4); ts.forEach((t, i) => a.set([t.o, t.t, t.R, t.c], i * 4)); return a; };
function coin({ s, src }) {
  const S = series(s, src, src === '5m' ? 3e5 : 6e4), out = {};
  for (const [tn, [from, m, r]] of Object.entries(TF)) {
    if (from !== src) continue; const q = agg(S, m), z = flip(q), tr = trend(q, r), sig = {};
    const one = (Q, d) => { const x = indicators(Q), big = bigGaps(Q, r), y = g => ({ ...g, d, px: g.px * d, be: g.be * d, sl: { gap: g.sl.gap * d, swing: g.sl.swing * d }, up: tr(g.b) === d, ctx: g.ctx ?? !!big(g.b) }); return { BOS: bos(Q, x).map(y), CHoCH: find(Q, r).choch.map(y) }; };
    const A = one(q, 1), B = one(z, -1), by = (a, b) => a.b - b.b; for (const k of ['BOS', 'CHoCH']) sig[k] = [...A[k], ...B[k]].sort(by); sig['BOS + CHoCH'] = [...sig.BOS, ...sig.CHoCH].sort(by);
    for (const [k, l] of Object.entries(sig)) for (const [fn, f] of Object.entries(FL)) for (const sl of ['gap', 'swing']) for (const [en, e] of Object.entries(EX)) out[[tn, k, fn, `stop ${sl}`, en].join(' | ')] = pack(go(S, l.filter(f), m, q.c, { sl, ...e }, FEE, Infinity));
  }
  if (src === '5m') { // the bot's own rule at the same size
    const q = agg(S, 6), x = indicators(q), br = [];
    for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k]; if (x.atr[i] >= a / 200) br.push({ b: i, d, sl: { gap: q.c[i] - d * 3 * x.atr[i] } }); }
    for (const tp of [3, 4]) out[`30m | Bot breakout | volatility filter | stop 3 ATR | 1:${tp}`] = pack(go(S, br, 6, q.c, { sl: 'gap', tp, be: 0 }, FEE, Infinity));
  }
  return { out, T0: S.T0 };
}

if (!isMainThread) { if (workerData?.fix) parentPort.postMessage(coin(workerData)); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { fix: 1, ...d }, resourceLimits: { maxOldGenerationSizeMb: 5000 } }); w.on('message', ok); w.on('error', no); });
  const all = [...COINS, ...NEW], res = Object.fromEntries(all.map(s => [s, {}])); let T0;
  const batch = async (list, src) => (await Promise.all(list.map(s => job({ s, src })))).forEach((r, i) => { T0 ??= r.T0; Object.assign(res[list[i]], r.out); });
  for (let i = 0; i < all.length; i += 4) await batch(all.slice(i, i + 4), '5m');
  for (let i = 0; i < 4; i += 2) await batch(COINS.slice(i, i + 2), '1m4y');
  const list = (l, id) => l.flatMap(s => { const a = res[s][id], o = []; for (let i = 0; i < a.length; i += 4) o.push({ o: a[i], t: a[i + 1], R: a[i + 2], c: a[i + 3] }); return o; }).sort((a, b) => a.o - b.o);
  const first = (l, id) => { const out = []; let free = 0; for (const t of list(l, id)) if (t.o > free) { out.push(t); free = t.t; } return out; }; // one position over all coins, whichever fills first
  const stat = ts => {
    let w = START, p = w, dd = 0, bust = null, net = 0, gross = 0, best = 0; const y = [0, 0, 0, 0], day = {}, loss = [], stop = [];
    for (const t of ts) { const g = t.R * POS / t.c; net += g; gross += g + FEE * POS; y[Math.min(3, Math.floor((t.o - T0) / YR))] += g; stop.push(100 / t.c); if (g < -FEE * POS - 1) loss.push(-g); const d = Math.floor(t.t / 864e5); day[d] = (day[d] || 0) + g; if (!bust) { w += g; p = Math.max(p, w); dd = Math.max(dd, p - w); if (w < MARGIN) bust = t.t; } }
    best = Math.max(0, ...Object.values(day)); const mid = a => a.sort((x, z) => x - z)[a.length >> 1] || 0; return { n: ts.length, net, gross, y, bust, dd, w, best, loss: mid(loss), stop: mid(stop), win: 100 * ts.filter(t => t.R > 0).length / (ts.length || 1) };
  };
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), weeks = 4 * 365.25 / 7;
  const rows = Object.keys(res.BTC).map(id => ({ id, r: stat(first(COINS, id)), n: id.startsWith('1m') ? null : stat(first(NEW, id)), each: COINS.map(s => stat(list([s], id)).net) }));
  const H = ['| Rule | Trades a week | Won | Middle stop | Usual loss | Before cost | After cost | Per year | $5,000 becomes | Deepest drop | Best day | Each coin alone | 10 other coins |', '|' + '---|'.repeat(13)];
  const line = ({ id, r, n, each }) => `| ${id.replaceAll(' | ', ' · ')} | ${(r.n / weeks).toFixed(1)} | ${r.win.toFixed(0)}% | ${r.stop.toFixed(2)}% | $${r.loss.toFixed(0)} | ${$(r.gross)} | ${$(r.net)} | ${r.y.map($).join(' / ')} | ${r.bust ? 'empty ' + new Date(r.bust).toISOString().slice(0, 7) : '$' + Math.round(r.w).toLocaleString('en-US')} | $${Math.round(r.dd).toLocaleString('en-US')} | ${$(r.best)} | ${each.map((v, i) => COINS[i] + ' ' + $(v)).join(', ')} | ${n ? $(n.net) : 'no 1m candles'} |`;
  const his = rows.filter(x => !x.id.includes('Bot')), ask = his.filter(x => / \| 1:3/.test(x.id)), half = x => x.r.y[0] + x.r.y[1], fam = (k, g) => `| ${k} | ${g.length} | ${g.filter(x => x.r.gross > 0).length} | ${g.filter(x => x.r.net > 0).length} | ${g.filter(x => !x.r.bust && x.r.net > 0).length} | ${g.filter(x => x.r.net > 0 && x.n?.net > 0).length} |`, part = i => [...new Set(his.map(x => x.id.split(' | ')[i]))].map(k => fam(k, his.filter(x => x.id.split(' | ')[i] === k)));
  const main = id => rows.find(x => x.id === id), pickMain = Object.keys(TF).map(t => main(`${t} | BOS + CHoCH | no filter | stop gap | 1:3, stop to entry`));
  // the least bad 1:3 version: dearer fills, and a fresh $5,000 from every start month
  const trial = id => { const ts = first(COINS, id), n = ts.length, net = stat(ts).net; let empty = 0, half = 0, up = 0, lose = 0, worst = 0; for (const t of ts) { lose = t.R > 0 ? 0 : lose + 1; worst = Math.max(worst, lose); }
    for (let k = 0; k < 37; k++) { const a = T0 + k * YR / 12; let w = START, h = false, e = false; for (const t of ts) if (t.o >= a && t.o < a + YR && !e) { w += t.R * POS / t.c; h ||= w < START / 2; e = w < MARGIN; } empty += e; half += h; up += w > START; }
    return `| ${id.replaceAll(' | ', ' · ')} | ${n} | ${$(net - 0.0008 * POS * n)} | ${worst} | ${up} | ${half} | ${empty} |`; };
  const TRIAL = ['1h | CHoCH | bigger chart agrees | stop swing | 1:3, stop to entry', '1h | CHoCH | no filter | stop swing | 1:3, stop to entry', '1h | BOS + CHoCH | bigger chart agrees | stop swing | 1:3, stop to entry', '30m | Bot breakout | volatility filter | stop 3 ATR | 1:3'];
  const md = ['# Fixed size: $200 margin x 125', '', `One position over BTC, ETH, SOL, XRP, whichever fills first, 24 hours, always $${POS.toLocaleString('en-US')}, ${100 * FEE}% cost ($${FEE * POS} a trade), ${new Date(T0).toISOString().slice(0, 10)} to 2026-12-24. "Empty" = below the $${MARGIN} margin. Totals in dollars are over all trades, without stopping when empty.`, '',
    '## As asked: gap + structure, 1:3, stop to entry', '', ...H, ...pickMain.map(line), '', '## The bot rule at the same size', '', ...H, ...rows.filter(x => x.id.includes('Bot')).map(line), '',
    '## If one had to run', '', '| Rule | Trades | Profit at 0.18% cost | Longest losing run | Start months (of 37) with profit after a year | fell below $2,500 | empty |', '|---|---|---|---|---|---|---|', ...TRIAL.map(trial), '',
    `## All ${his.length} versions`, '', '| Group | Versions | Profit before cost | Profit after cost | and never empty | and profit on 10 other coins |', '|---|---|---|---|---|---|', fam('All', his), ...[0, 1, 2, 3, 4].flatMap(part), '',
    '## Best 8 at 1:3 in years 1-2, years 3-4 confirm', '', ...H, ...ask.filter(x => x.r.n >= 100).sort((a, b) => half(b) - half(a)).slice(0, 8).map(line), '', '## Best 8 over four years (picked with hindsight)', '', ...H, ...his.filter(x => x.r.n >= 100).sort((a, b) => b.r.net - a.r.net).slice(0, 8).map(line), ''].join('\n');
  writeFileSync(new URL('./percoco-fixed-size-results.md', import.meta.url), md); console.log(md);
}
