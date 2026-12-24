// Why do the four-year results of the same bot differ between tables (+368%, +413%, +578%)? Bot 2, four coins, $5,000.
// The trades are the same; this changes only small modelling details (when a closed trade counts for the loss stop, the exact loss-stop
// level, the cost, the start day) and shows how far the end result moves, for 1 to 4 positions at the same time.
//   node research/max-open-spread.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, normSpec, applyPreset, breakoutSignals, stepBreakout } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], DAY = 864e5, M5 = 3e5, M30 = 18e5, START = 5000, spec = normSpec(applyPreset({}, 'any')), sig = [], own = [];
for (const s of COINS) {
  const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })), m30 = aggregateTf(m, M5, M30), at = new Map(m.map((c, i) => [c.t, i])), at30 = new Map(m30.map((c, i) => [c.t, i]));
  own.push(...stepBreakout(m, m30, { engine: 'breakout', lastT: m[0].t, pos: null }, spec, { riskUsd: 100 }).closed.map(t => ({ s, o: t.opened + M5, x: t.t + M5, stop: Math.abs(t.entry - t.sl0) / t.entry, move: (t.exit - t.entry) * t.dir / t.entry })));
  for (const [t, g] of breakoutSignals(m30)) {
    const i = at.get(t - M5), k = at30.get(t - M30); if (!g.lively || i == null || k == null) continue;
    const p = stepBreakout([m[i]], m30.slice(Math.max(0, k - 700), k + 1), { engine: 'breakout', lastT: m[i].t - 1, pos: null }, spec, { riskUsd: 100 }).st.pos; if (!p) continue;
    const d = p.dir; let px = null, j = i + 1;
    for (; j < m.length; j++) { const c = m[j]; if ((c.o - p.sl) * d <= 0) px = c.o; else if (d > 0 ? c.l <= p.sl : c.h >= p.sl) px = p.sl; else if (d > 0 ? c.h >= p.tp : c.l <= p.tp) px = p.tp; if (px != null) break; }
    if (px != null) sig.push({ s, o: t, x: m[j].t + M5, stop: p.R / p.entry, move: (px - p.entry) * d / p.entry });
  }
}
const order = l => l.sort((a, b) => a.o - b.o || COINS.indexOf(a.s) - COINS.indexOf(b.s)); order(sig); order(own);
/* lag: minutes later (+) or earlier (-) that a closed trade counts; day/week: loss-stop levels */
function sim(list, max, { cost = 0.001, day = 0.03, week = 0.06, brake = true, from = 0, lag = 0 } = {}) {
  let w = START, pk = w, dd = 0, D, W, wd = w, ww = w, dl = 0, wl = 0, open = [], R = 0, n = 0, refused = 0;
  const roll = t => { const d = Math.floor(t / DAY), k = Math.floor((d + 3) / 7); if (d !== D) { D = d; dl = 0; wd = w; } if (k !== W) { W = k; wl = 0; ww = w; } };
  const settle = t => { const done = open.filter(p => p.x + lag <= t).sort((a, b) => a.x - b.x); open = open.filter(p => p.x + lag > t);
    for (const p of done) { roll(p.x); if (!p.q) continue; const g = p.q * (p.move - cost); w += g; dl += g; wl += g; R += (p.move - cost) / p.stop; n++; pk = Math.max(pk, w); dd = Math.max(dd, (pk - w) / pk); } };
  for (const g of list) { if (g.o < from) continue; settle(g.o); roll(g.o); if (open.some(p => p.s === g.s)) continue; if (open.filter(p => p.q).length >= max) continue;
    const no = brake && (dl <= -day * wd || wl <= -week * ww); if (no) refused++; open.push({ ...g, q: no ? 0 : Math.min(12500, w / 100 / g.stop) }); }
  settle(Infinity); return { pct: 100 * (w / START - 1), R, n, refused, dd: 100 * dd };
}
const f = v => (v < 0 ? '' : '+') + v.toFixed(0) + '%', md = ['# How far the same bot\'s result moves', '', 'Bot 2, $5,000, four years. The result changes only through which trades the server\'s loss stop refuses, and compounding enlarges that.', ''];
const same = sim(own, 4, { brake: false }), mine = sim(sig, 4, { brake: false });
md.push(`Loss stop off: trades straight from the bot's engine ${f(same.pct)} (${same.n} trades, ${same.R.toFixed(0)}R); this table's own list ${f(mine.pct)} (${mine.n} trades, ${mine.R.toFixed(0)}R).`, '');
md.push('| Change | 1 | 2 | 3 | 4 |', '|---|---|---|---|---|');
const cases = [['As in max-open.mjs', {}], ['A closed trade counts 5 minutes earlier', { lag: -M5 }], ['A closed trade counts 5 minutes later', { lag: M5 }], ['Loss stop 2.8% / 5.8%', { day: 0.028, week: 0.058 }], ['Loss stop 3.2% / 6.2%', { day: 0.032, week: 0.062 }], ['Cost 0.09%', { cost: 0.0009 }], ['Cost 0.11%', { cost: 0.0011 }], ['Loss stop off', { brake: false }]];
for (const [k, o] of cases) md.push(`| ${k} | ` + [1, 2, 3, 4].map(m => { const r = sim(sig, m, o); return `${f(r.pct)} (${r.R.toFixed(0)}R)`; }).join(' | ') + ' |');
// many small variations together: 5 loss-stop levels x 3 lags x 5 costs around 0.10%, whole four years
const all = [1, 2, 3, 4].map(m => []); for (const e of [-0.002, -0.001, 0, 0.001, 0.002]) for (const lag of [-M5, 0, M5]) for (const c of [0.00095, 0.000975, 0.001, 0.001025, 0.00105]) [1, 2, 3, 4].forEach((m, i) => all[i].push(sim(sig, m, { day: 0.03 + e, week: 0.06 + e, lag, cost: c }).pct));
const at = (l, q) => [...l].sort((a, b) => a - b)[Math.round(q * (l.length - 1))];
md.push('', '75 small variations of those details (loss stop within 0.2 points, 5 minutes, cost 0.095% to 0.105%):', '', '| At most | Middle | Lowest | Highest |', '|---|---|---|---|'); all.forEach((l, i) => md.push(`| ${i + 1} | ${f(at(l, 0.5))} | ${f(at(l, 0))} | ${f(at(l, 1))} |`));
md.push('', `3 positions beat 4 in ${all[2].filter((v, i) => v > all[3][i]).length} of 75.`);
writeFileSync(new URL('./max-open-spread-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
