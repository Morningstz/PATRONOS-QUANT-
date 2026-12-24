// Is the best 1-hour version real? Later entry + dearer cost, nearby settings, random entries, and 10 coins it was not chosen on.
//   node research/percoco-one-check.mjs     (after percoco-one-coin.mjs; 5m candles for the extra coins: see breakout-coins.mjs)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { COINS, series, agg, flip, indicators, run } from './percoco-models.mjs';
import { find, go, RISK } from './percoco-one-coin.mjs';

const NEW = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], YR = 365.25 * 864e5;
const RULE = { fib: ['EMA 20/50/200 + 50-61.8% pullback', { sl: 'swing', tp: 4, be: 0 }], choch: ['2026 model on 1h, stop at the swing', { sl: 'swing', tp: 4, be: 0 }] };
const FRAMES = { '30m candles': [{}, {}, 6], '2h candles': [{}, {}, 24], '4h candles': [{}, {}, 48] }, TARGETS = { 'target 1:3': [{}, { tp: 3 }], 'target 1:5': [{}, { tp: 5 }] };
const NEAR = {
  fib: { ...TARGETS, '38-61.8%': [{ f0: 0.382 }], '50-70.5%': [{ f1: 0.705 }], '61.8-78.6%': [{ f0: 0.618, f1: 0.786 }], 'EMA 10/30/100': [{ em: [10, 30, 100] }], 'EMA 30/75/300': [{ em: [30, 75, 300] }], ...FRAMES },
  choch: { ...TARGETS, 'gap at 38% or deeper': [{ lo: 0.382 }], 'gap at 50-70%': [{ hi: 0.7 }], ...FRAMES },
};

function work(s) {
  const S = series(s, '5m'), Q = {}, out = {};
  const qs = m => { if (!Q[m]) { const z = agg(S, m); Q[m] = [z, flip(z)]; } return Q[m]; };
  const sig = (k, m, P) => {
    const [a, b] = qs(m), L = find(a, 24, P)[k], H = find(b, 24, P)[k];
    return [...L.map(g => ({ ...g, d: 1 })), ...H.map(g => ({ ...g, d: -1, px: -g.px, be: -g.be, sl: { swing: -g.sl.swing } }))].sort((x, y) => x.b - y.b);
  };
  const sum = ts => {
    const y = [0, 0, 0, 0]; let w = 0, p = 0, dd = 0;
    for (const t of ts) { const g = t.R * RISK; w += g; p = Math.max(p, w); dd = Math.max(dd, p - w); y[Math.min(3, Math.floor((t.o - S.T0) / YR))] += g; }
    return { n: ts.length, p: w, dd, y, size: ts.map(t => t.c * RISK).sort((a, b) => a - b)[ts.length >> 1] || 0 };
  };
  for (const [k, [, ex]] of Object.entries(RULE)) {
    const g = sig(k, 12, {}), q = qs(12)[0], T = (sg, e = ex, fee = 0.001, m = 12) => go(S, sg, m, qs(m)[0].c, e, fee, 0.25);
    const o = out[k] = { base: sum(T(g)), long: sum(T(g.filter(x => x.d > 0))), short: sum(T(g.filter(x => x.d < 0))), bad: sum(T(k === 'fib' ? g.map(x => ({ ...x, b: x.b + 1 })) : g, ex, 0.0014)), near: {}, rnd: [] };
    for (const [n, [P, e, m = 12]] of Object.entries(NEAR[k])) o.near[n] = sum(T(sig(k, m, P), { ...ex, ...e }, 0.001, m)).p;
    // random entries: the same number of orders, sides and stop distances, at random hours
    let seed = 11; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }, dist = g.map(x => [x.d, Math.abs(x.px - x.sl.swing) / x.px]);
    for (let r = 0; r < 200; r++) {
      const sg = dist.map(([d, w]) => { const b = 250 + Math.floor(rnd() * (q.M - 252)), px = q.c[b]; return { b, d, px, sl: { swing: px * (1 - d * w) } }; }).sort((x, y) => x.b - y.b);
      o.rnd.push(sum(T(sg)).p);
    }
    const cut = Math.floor(q.M * 0.6), z = { M: cut }; for (const f of ['o', 'h', 'l', 'c']) z[f] = q[f].slice(0, cut);
    o.look = JSON.stringify(find(z, 24)[k]) === JSON.stringify(find(q, 24)[k].filter(x => x.b < cut - 1));
  }
  const q = qs(6)[0], x = indicators(q), br = [];
  for (let i = 250; i < q.M - 1; i++) {
    let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); }
    const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue;
    for (let k = i - 200; k < i; k++) a += x.atr[k];
    if (x.atr[i] >= a / 200) br.push({ b: i, d, st: 3 * x.atr[i] });
  }
  S.tfc = q.c; out.bot = { base: sum(run(S, br, 6, null, 'fix', 0)) };
  return { s, out };
}

if (!isMainThread) { if (workerData?.chk) parentPort.postMessage(workerData.chk.map(work)); }
else {
  const all = [...COINS, ...NEW], W = 4;
  const job = chk => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { chk } }); w.on('message', ok); w.on('error', no); });
  const res = (await Promise.all(Array.from({ length: W }, (_, i) => job(all.filter((_, j) => j % W === i))))).flat();
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), get = (l, f) => l.map(s => f(res.find(r => r.s === s).out)), add = a => a.reduce((x, y) => x + y, 0);
  const md = ['# Checking the 1-hour versions', '', `$${RISK} risk, one position per coin, 0.10% cost, four years. "Old" = BTC ETH SOL XRP (chosen on these), "new" = ${NEW.join(' ')}.`];
  for (const [k, [n]] of Object.entries(RULE)) {
    const line = (t, f) => `| ${t} | ${$(add(get(COINS, f)))} | ${$(add(get(NEW, f)))} | ${get(NEW, f).filter(v => v > 0).length} of 10 |`;
    const rand = l => { const t = Array.from({ length: 200 }, (_, i) => add(get(l, o => o[k].rnd[i]))), b = add(get(l, o => o[k].base.p)); return `${t.filter(v => v >= b).length} of 200 (middle ${$(t.sort((x, y) => x - y)[100])})`; };
    md.push('', `## ${n}`, '', `No lookahead: ${res.every(r => r.out[k].look)}. Random entries that did as well: old ${rand(COINS)}, new ${rand(NEW)}.`, '',
      '| | Old 4 coins | New 10 coins | New coins with profit |', '|---|---|---|---|', line('As tested', o => o[k].base.p), line('Long only', o => o[k].long.p), line('Short only', o => o[k].short.p), line('Bad fills', o => o[k].bad.p),
      ...[0, 1, 2, 3].map(i => line('Year ' + (i + 1), o => o[k].base.y[i])), ...Object.keys(NEAR[k]).map(x => line(x, o => o[k].near[x])),
      '', '| Coin | Trades | Profit | Per year | Deepest drop | Middle position |', '|---|---|---|---|---|---|',
      ...all.map(s => { const b = res.find(r => r.s === s).out[k].base; return `| ${s} | ${b.n} | ${$(b.p)} | ${b.y.map($).join(' / ')} | $${Math.round(b.dd)} | $${Math.round(b.size)} |`; }));
  }
  const bot = o => o.bot.base.p;
  md.push('', '## Bot 2 for comparison', '', `Old ${$(add(get(COINS, bot)))}, new ${$(add(get(NEW, bot)))} (${get(NEW, bot).filter(v => v > 0).length} of 10 coins with profit).`, '');
  writeFileSync(new URL('./percoco-one-check-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
