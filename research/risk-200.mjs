// James, Dec 24: $200 lost at the stop on every trade, one position at a time, stop for the day after 3 losing trades. $5,000, four years.
//   node research/risk-200.mjs
// Rule: the bot's 30m breakout (volatility filter on). Fixed dollars, so nothing compounds. A New York-free UTC day, as the server counts.
// bust = the balance fell below $1,000 (then a $200 trade no longer fits); starts = 36 start months, each running up to 12 months.
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, breakoutSignals, breakoutRule, normSpec, inHours } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], DAY = 864e5, M5 = 3e5, START = 5000, D = {}, ny = normSpec({ hours: 'ny' }); let T0 = Infinity, T1 = 0;
for (const s of COINS) { const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })); D[s] = { m, at: new Map(m.map((c, i) => [c.t, i])), m30: aggregateTf(m, M5, 18e5) }; T0 = Math.min(T0, m[0].t); T1 = Math.max(T1, m.at(-1).t); }
function signals(look, stopAtr, rr) { const G = breakoutRule({ brk: { look, stopAtr, rr } }), out = [];
  COINS.forEach((s, k) => { const { m, at, m30 } = D[s]; for (const [t, g] of breakoutSignals(m30, G)) { const i = at.get(t - M5); if (i == null || !g.lively) continue; const e = m[i].c, d = g.dir; if (G.fee * e / g.stop > G.maxCost) continue;
    const sl = e - d * g.stop, tp = e + d * rr * g.stop; let px = null, j = i + 1; for (; j < m.length; j++) { const c = m[j]; if ((c.o - sl) * d <= 0) px = c.o; else if (d > 0 ? c.l <= sl : c.h >= sl) px = sl; else if (d > 0 ? c.h >= tp : c.l <= tp) px = tp; if (px != null) break; }
    const w = new Date(t).getUTCDay(); if (px != null) out.push({ k, o: t, x: m[j].t + M5, stop: g.stop / e, move: (px - e) * d / e, ny: w > 0 && w < 6 && inHours(ny, t) }); } });
  return out.sort((a, b) => a.o - b.o || a.k - b.k); }
/* daily: '3' = after 3 losing trades, 'pct' = 3% of the balance; week: stop at 6% or null; cap: largest position in dollars */
function sim(list, { risk = 200, daily = '3', week = null, cap = 1e9, cost = 0.001, from = 0, to = Infinity } = {}) {
  let w = START, pk = w, dd = 0, D0, W0, wd = w, ww = w, dl = 0, wl = 0, lost = 0, free = 0, n = 0, win = 0, run = 0, worst = 0, bust = false, p = null, used = 0; const y = [];
  const roll = t => { const d = Math.floor(t / DAY), k = Math.floor((d + 3) / 7); if (d !== D0) { D0 = d; dl = 0; lost = 0; wd = w; } if (k !== W0) { W0 = k; wl = 0; ww = w; } const yr = Math.min(3, Math.floor((t - T0) / (365.25 * DAY))); while (y.length < yr) y.push(w); };
  const settle = () => { if (!p) return; roll(p.x); const g = p.q * (p.move - cost); w += g; dl += g; wl += g; n++; if (g > 0) { win++; run = 0; } else { lost++; worst = Math.max(worst, ++run); } pk = Math.max(pk, w); dd = Math.max(dd, pk - w); p = null; if (w < 1000) bust = true; };
  for (const g of list) { if (g.o < from || g.o > to) continue; if (p && p.x <= g.o) settle(); if (p || bust) continue; roll(g.o);
    if (daily === '3' ? lost >= 3 : dl <= -0.03 * wd) continue; if (week && wl <= -week * ww) continue; const q = Math.min(cap, risk / g.stop); used += q * g.stop; p = { ...g, q }; }
  settle(); y.push(w); return { w, dd, n, win, bust, worst, y: y.map((v, i) => Math.round(v - (i ? y[i - 1] : START))), risk: used / n }; }
const weeks = (T1 - T0) / DAY / 7;
export { signals, sim, COINS, T0, DAY, START, weeks };
const f = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
if (process.argv[1].endsWith('risk-200.mjs')) {
const md = ['# $200 at the stop, one position, stop after 3 losing trades a day', '', `$${START} at the start, ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)}, 0.10% cost.`];
for (const [name, a, hours] of [['Bot 2 rule, 24 hours', [20, 3, 4], 'any'], ['Bot 2 with stop 2.5, 24 hours', [20, 2.5, 4], 'any'], ['New York open', [20, 3, 4], 'ny'], ['24 hours, target 3', [20, 3, 3], 'any']]) {
  const all = signals(...a).filter(g => hours === 'any' || g.ny); md.push('', `## ${name}`, '', '| Coins | Limits | Trades a week | Won | Result | Drop | Losing run | Per year | Bad fills 0.18% | Lost $ at the stop | Of 36 starts, bust within a year | Ahead after a year |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [cn, k] of [['First of 4', null], ...COINS.map((c, i) => [c, i])]) { const l = k == null ? all : all.filter(g => g.k === k);
    for (const [ln, o] of k == null ? [['3 losses a day, no weekly stop', {}], ['3 losses a day, 6% weekly', { week: 0.06 }], ['3 losses a day, 15% weekly', { week: 0.15 }], ['3 losses a day, no weekly, position at most $15,000', { cap: 15000 }]] : [['3 losses a day, no weekly stop', {}]]) {
      const r = sim(l, o), b = sim(l, { ...o, cost: 0.0018 }), st = Array.from({ length: 36 }, (_, i) => sim(l, { ...o, from: T0 + i * 30.4 * DAY, to: T0 + (i + 12) * 30.4 * DAY }));
      md.push(`| ${cn} | ${ln} | ${(r.n / weeks).toFixed(1)} | ${(100 * r.win / r.n).toFixed(0)}% | ${r.bust ? 'BUST ' : ''}${f(r.w - START)} | ${f(-r.dd)} | ${r.worst} | ${r.y.map(f).join(' / ')} | ${b.bust ? 'BUST ' : ''}${f(b.w - START)} | $${r.risk.toFixed(0)} | ${st.filter(x => x.bust).length} | ${st.filter(x => x.w > START).length} |`); } } }
writeFileSync(new URL('./risk-200-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
