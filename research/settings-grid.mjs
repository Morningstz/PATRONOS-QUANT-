// Every combination of the strategy buttons in the app, four years, in dollars: what the panel shows when another choice is tapped.
//   node research/fetch-klines.mjs 5m 1461     (once: downloads the candles)
//   node research/settings-grid.mjs 10         (then 20 and 40; can run side by side)
//   node research/settings-grid.mjs merge
// Same method as max-open-spread.mjs (signals in time order, server loss stop, $5,000, $100 x 125, four coins, four positions).
// Each number is the middle of 75 small variations (loss stop within 0.2 points, 5 minutes, cost 0.095% to 0.105%), because one run alone
// moves a lot by chance. Output: research/settings-grid.json, which the tests compare with the app's own calculation (builder/tester.js).
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, normSpec, breakoutSignals, breakoutRule, inHours } from '../bot/spec.mjs';
const LOOK = [10, 20, 40], STOP = [2, 2.5, 3, 4], RR = [2, 3, 4, 5], CAP = [0.5, 1, 2], HOURS = ['any', 'ny'], SIDE = ['both', 'long', 'short'], VOL = [1, 0];
const tmp = l => `/tmp/settings-grid-${l}.json`, arg = process.argv[2];

function merge() {
  const g = Object.assign({}, ...LOOK.map(l => JSON.parse(readFileSync(tmp(l)))));
  writeFileSync(new URL('./settings-grid.json', import.meta.url), JSON.stringify(g));
  const base = { look: 20, stop: 3, rr: 4, cap: 1, hours: 'any', side: 'both', vol: 1 }, get = o => { const x = { ...base, ...o }; return g[[x.look, x.stop, x.rr, x.cap, x.hours, x.side, x.vol].join('|')]; };
  const row = (n, o) => { const [m, lo, hi, dd, y, w] = get(o); return `| ${n} | ${m < 0 ? '-' : '+'}$${Math.abs(m * 50).toLocaleString('en-US')} | ${m}% (${lo} to ${hi}) | ${dd}% | ${y} of 4 | ${w} |`; };
  const one = [['**Bot 2 as it is**', {}], ['Range 10 candles', { look: 10 }], ['Range 40 candles', { look: 40 }], ['Stop 2 ATR', { stop: 2 }], ['Stop 4 ATR', { stop: 4 }], ['Target 2 times', { rr: 2 }], ['Target 3 times', { rr: 3 }], ['Target 5 times', { rr: 5 }],
    ['Long only', { side: 'long' }], ['Short only', { side: 'short' }], ['Quiet markets too', { vol: 0 }], ['New York open', { hours: 'ny' }], ['Loss cap 0.5%', { cap: 0.5 }], ['Loss cap 2%', { cap: 2 }], ['Bot 1 (New York open, cap 2%)', { hours: 'ny', cap: 2 }]];
  const all = Object.values(g).map(v => v[0]).sort((a, b) => a - b), b2 = get({})[0];
  const md = ['# The strategy buttons, one change at a time from Bot 2', '', 'From $5,000 over four years, middle of 75 small variations (lowest to highest). Not a promise: with this many combinations some look good by luck.', '',
    '| Setting | Result | % | Deepest drop | Years with profit | Trades a week |', '|---|---|---|---|---|---|', ...one.map(([n, o]) => row(n, o)), '',
    `All ${all.length} combinations: ${all.filter(v => v > 0).length} end with a profit, middle ${all[all.length >> 1]}%, lowest ${all[0]}%, highest ${all.at(-1)}%. Bot 2 is better than ${Math.round(100 * all.filter(v => v < b2).length / all.length)}% of them.`];
  writeFileSync(new URL('./settings-grid-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}

function run(look) {
  const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], DAY = 864e5, M5 = 3e5, START = 5000, D = {}, ny = normSpec({ hours: 'ny' }), nyC = new Map();
  const isNy = t => { let v = nyC.get(t); if (v == null) { const d = new Date(t).getUTCDay(); v = d > 0 && d < 6 && inHours(ny, t); nyC.set(t, v); } return v; };
  let T0 = Infinity, T1 = 0;
  for (const s of COINS) {
    const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] }));
    D[s] = { m, at: new Map(m.map((c, i) => [c.t, i])), m30: aggregateTf(m, M5, 18e5) }; T0 = Math.min(T0, m[0].t); T1 = Math.max(T1, m.at(-1).t);
  }
  /* every signal with its own exit: stop first, then target, as in stepBreakout */
  const signals = (stopAtr, rr) => {
    const G = breakoutRule({ brk: { look, stopAtr, rr } }), out = [];
    COINS.forEach((s, k) => {
      const { m, at, m30 } = D[s];
      for (const [t, g] of breakoutSignals(m30, G)) {
        const i = at.get(t - M5); if (i == null) continue; const e = m[i].c, d = g.dir; if (G.fee * e / g.stop > G.maxCost) continue;
        const sl = e - d * g.stop, tp = e + d * rr * g.stop; let px = null, j = i + 1;
        for (; j < m.length; j++) { const c = m[j]; if ((c.o - sl) * d <= 0) px = c.o; else if (d > 0 ? c.l <= sl : c.h >= sl) px = sl; else if (d > 0 ? c.h >= tp : c.l <= tp) px = tp; if (px != null) break; }
        if (px != null) out.push({ k, o: t, x: m[j].t + M5, stop: g.stop / e, move: (px - e) * d / e, d, lively: g.lively, ny: isNy(t) });
      }
    });
    return out.sort((a, b) => a.o - b.o || a.k - b.k);
  };
  const sim = (list, cap, day, week, lag, cost) => {
    let w = START, pk = w, dd = 0, D0, W0, wd = w, ww = w, dl = 0, wl = 0, open = [], n = 0; const y = [];
    const roll = t => { const d = Math.floor(t / DAY), k = Math.floor((d + 3) / 7); if (d !== D0) { D0 = d; dl = 0; wd = w; } if (k !== W0) { W0 = k; wl = 0; ww = w; } const yr = Math.min(3, Math.floor((t - T0) / (365.25 * DAY))); while (y.length < yr) y.push(w); };
    const settle = t => {
      if (!open.some(p => p.x + lag <= t)) return; const done = open.filter(p => p.x + lag <= t).sort((a, b) => a.x - b.x); open = open.filter(p => p.x + lag > t);
      for (const p of done) { roll(p.x); if (!p.q) continue; const g = p.q * (p.move - cost); w += g; dl += g; wl += g; n++; if (w > pk) pk = w; dd = Math.max(dd, (pk - w) / pk); }
    };
    for (const g of list) {
      settle(g.o); roll(g.o); if (open.some(p => p.k === g.k)) continue; // one per coin, so never more than four
      open.push({ k: g.k, x: g.x, move: g.move, q: dl <= -day * wd || wl <= -week * ww ? 0 : Math.max(0, Math.min(12500, w * cap / 100 / g.stop)) });
    }
    settle(Infinity); y.push(w); return { pct: 100 * (w / START - 1), dd: 100 * dd, n, years: y.filter((v, i) => v > (i ? y[i - 1] : START)).length };
  };
  const mid = l => [...l].sort((a, b) => a - b)[l.length >> 1], out = {}, vars = [];
  for (const e of [-0.002, -0.001, 0, 0.001, 0.002]) for (const lag of [-M5, 0, M5]) for (const c of [0.00095, 0.000975, 0.001, 0.001025, 0.00105]) vars.push([0.03 + e, 0.06 + e, lag, c]);
  for (const stop of STOP) for (const rr of RR) {
    const sig = signals(stop, rr);
    for (const hours of HOURS) for (const side of SIDE) for (const vol of VOL) {
      const list = sig.filter(g => (!vol || g.lively) && (hours === 'any' || g.ny) && (side === 'both' || (side === 'long') === (g.d > 0)));
      for (const cap of CAP) {
        const r = vars.map(v => sim(list, cap, ...v)), p = r.map(x => x.pct);
        out[[look, stop, rr, cap, hours, side, vol].join('|')] = [mid(p), Math.min(...p), Math.max(...p), mid(r.map(x => x.dd)), mid(r.map(x => x.years))].map(Math.round).concat(+(mid(r.map(x => x.n)) / ((T1 - T0) / DAY / 7)).toFixed(1));
      }
    }
  }
  writeFileSync(tmp(look), JSON.stringify(out)); console.log(look, Object.keys(out).length);
}
if (arg === 'merge') merge(); else run(+arg);
