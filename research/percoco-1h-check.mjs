// A second, harder test of the one version offered for Demo: 1h change of character + gap with the daily direction, $25,000 fixed, 1:3, 24 hours.
//   node research/percoco-1h-check.mjs     (older candles, per coin: COINS=BTC node research/fetch-klines.mjs 5m 1461 1671840000000 5mold)
// Older candles (Dec 2018 to Dec 2022, SOL from Aug 2020) were never looked at when the version was chosen.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { COINS, FEE, series, agg, flip } from './percoco-models.mjs';
import { find, go, START } from './percoco-one-coin.mjs';
import { trend } from './percoco-fixed-size.mjs';

const NEW = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], POS = 25000, YR = 365.25 * 864e5, ROUNDS = 200;
const BASE = { tp: 3, be: 1, sl: 'swing', r: 24, P: {}, off: 0, up: 1 };
const V = {
  'As offered': {}, 'Without the daily direction': { up: 0 }, 'Against the daily direction': { up: -1 },
  'Target 1:2': { tp: 2 }, 'Target 1:2.5': { tp: 2.5 }, 'Target 1:3.5': { tp: 3.5 }, 'Target 1:4': { tp: 4 }, 'Stop never moves': { be: 0 }, 'Stop behind the gap candle': { sl: 'gap' },
  'Gap at 38-80%': { P: { lo: 0.382 } }, 'Gap at 50-70%': { P: { hi: 0.7 } }, 'Gap at 60-80%': { P: { lo: 0.6 } }, 'Bigger chart 12h': { r: 12 }, 'Bigger chart 16h': { r: 16 }, 'Bigger chart 2 days': { r: 48 },
  'Day starts 6h later': { off: 72 }, 'Day starts 12h later': { off: 144 }, 'Day starts 18h later': { off: 216 }, 'Hour starts at :30': { off: 6 },
};
const dice = s => { let seed = s; return () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; };

function cut(S, k) { return k ? { ...S, o: S.o.subarray(k), h: S.h.subarray(k), l: S.l.subarray(k), c: S.c.subarray(k), N: S.N - k, T0: S.T0 + k * S.ms } : S; }
function coin({ s, src }) {
  const S0 = series(s, src, 3e5), out = {}, memo = {};
  const prep = (off, r, P) => {
    const key = off + JSON.stringify([r, P]); if (memo[key]) return memo[key];
    const S = cut(S0, off), q = agg(S, 12), tr = trend(q, r), L = find(q, r, P).choch.map(g => ({ ...g, d: 1 })), Z = find(flip(q), r, P).choch.map(g => ({ ...g, d: -1, px: -g.px, be: -g.be, sl: { gap: -g.sl.gap, swing: -g.sl.swing } }));
    return memo[key] = { S, q, sg: [...L, ...Z].map(g => ({ ...g, up: tr(g.b) * g.d })).sort((a, b) => a.b - b.b) };
  };
  for (const [n, v] of Object.entries(V)) { const x = { ...BASE, ...v }, { S, q, sg } = prep(x.off, x.r, x.P); out[n] = go(S, sg.filter(g => !x.up || g.up === x.up), 12, q.c, x, FEE, Infinity); }
  // random entries: the same number, sides and stop distances, at random hours
  const { S, q, sg } = prep(0, 24, {}), rnd = dice(7 + s.charCodeAt(0) * 31 + s.charCodeAt(1)), mine = sg.filter(g => g.up === 1).map(g => [g.d, Math.abs(g.px - g.sl.swing) / Math.abs(g.px)]), rnds = [];
  for (let i = 0; i < ROUNDS; i++) {
    const l = mine.map(([d, w]) => { const b = 250 + Math.floor(rnd() * (q.M - 252)), px = q.c[b]; return { b, d, px, be: d * Infinity, sl: { swing: px * (1 - d * w) } }; }).sort((a, b) => a.b - b.b);
    rnds.push(go(S, l, 12, q.c, { ...BASE, be: 0 }, FEE, Infinity));
  }
  return { out, rnds, T0: S.T0 };
}

if (!isMainThread) { if (workerData?.hr) parentPort.postMessage(coin(workerData)); }
else {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { hr: 1, ...d } }); w.on('message', ok); w.on('error', no); });
  const load = async (l, src) => { const r = {}; for (let i = 0; i < l.length; i += 4) { const part = l.slice(i, i + 4), x = await Promise.all(part.map(s => job({ s, src }))); part.forEach((s, k) => { r[s] = x[k]; }); } return r; };
  const sets = { new4: await load(COINS, '5m'), old4: await load(COINS, '5mold'), other: await load(NEW, '5m') };
  const NAME = { new4: 'BTC ETH SOL XRP, 2022-12 to 2026-12 (chosen on these)', old4: 'BTC ETH SOL XRP, 2018-12 to 2022-12 (never seen)', other: '10 other coins, 2022-12 to 2026-12 (never seen)' }, T0 = { new4: sets.new4.BTC.T0, old4: sets.old4.BTC.T0, other: sets.new4.BTC.T0 };
  const pick = l => { const o = []; let free = 0; for (const t of l.sort((a, b) => a.o - b.o)) if (t.o > free) { o.push(t); free = t.t; } return o; }; // one position over all coins, whichever fills first
  const usd = t => t.R * POS / t.c, sum = ts => ts.reduce((a, t) => a + usd(t), 0), T = (set, n) => pick(Object.entries(sets[set]).flatMap(([s, x]) => x.out[n].map(t => ({ ...t, s }))));
  const stat = (ts, t0) => {
    let w = START, p = w, dd = 0, low = w, lose = 0, worst = 0; const y = [0, 0, 0, 0];
    for (const t of ts) { const g = usd(t); w += g; p = Math.max(p, w); dd = Math.max(dd, p - w); low = Math.min(low, w); lose = g > 0 ? 0 : lose + 1; worst = Math.max(worst, lose); y[Math.min(3, Math.floor((t.o - t0) / YR))] += g; }
    return { n: ts.length, net: w - START, dd, low, worst, y, win: 100 * ts.filter(t => t.R > 0).length / ts.length };
  };
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
  const row = k => {
    const r = stat(T(k, 'As offered'), T0[k]), rn = Array.from({ length: ROUNDS }, (_, i) => sum(pick(Object.values(sets[k]).flatMap(x => x.rnds[i])))).sort((a, b) => a - b);
    return `| ${NAME[k]} | ${r.n} | ${r.win.toFixed(0)}% | ${$(r.net)} | ${r.y.map($).join(' / ')} | $${Math.round(r.dd).toLocaleString('en-US')} | ${$(r.low)} | ${r.worst} | ${$(r.net - 0.0008 * POS * r.n)} | ${rn.filter(v => v >= r.net).length} of ${ROUNDS} (middle ${$(rn[ROUNDS / 2])}) |`;
  };
  const each = k => Object.entries(sets[k]).map(([s, x]) => `${s} ${$(sum(x.out['As offered']))} (${x.out['As offered'].length})`).join(', ');
  const range = k => { const ts = T(k, 'As offered').map(usd), rnd = dice(5), m = []; for (let i = 0; i < 4000; i++) { let a = 0; for (let j = 0; j < ts.length; j++) a += ts[Math.floor(rnd() * ts.length)]; m.push(a); } m.sort((a, b) => a - b); return `${$(m[100])} to ${$(m[3899])}`; };
  const last = T('new4', 'As offered').slice(-8).map(t => `| ${t.s} | ${new Date(t.o).toISOString().slice(0, 16)} | ${new Date(t.t).toISOString().slice(0, 16)} | ${(100 / t.c).toFixed(2)}% | ${t.R.toFixed(2)} | ${$(usd(t))} |`);
  const md = ['# Second test of the 1-hour version', '', `$${POS.toLocaleString('en-US')} a trade, ${100 * FEE}% cost, one position over all coins of the group, from $${START}.`, '',
    '| Group | Trades | Won | Profit | Per year | Deepest drop | Lowest balance | Losing run | Profit at 0.18% cost | Random entries that did as well |', '|' + '---|'.repeat(10), ...Object.keys(NAME).map(row), '',
    `95% range of the total: chosen ${range('new4')}; older ${range('old4')}; other coins ${range('other')}.`, '', `Each coin alone (trades): chosen ${each('new4')}. Older ${each('old4')}. Other ${each('other')}.`, '',
    '## Small changes to the rule', '', '| Version | Chosen | Older | Other coins |', '|---|---|---|---|', ...Object.keys(V).map(n => `| ${n} | ${$(sum(T('new4', n)))} | ${$(sum(T('old4', n)))} | ${$(sum(T('other', n)))} |`), '',
    '## Last 8 trades', '', '| Coin | In (UTC) | Out (UTC) | Stop | R after cost | Dollars |', '|---|---|---|---|---|---|', ...last, ''].join('\n');
  writeFileSync(new URL('./percoco-1h-check-results.md', import.meta.url), md); console.log(md);
}
