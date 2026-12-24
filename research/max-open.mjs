// How many positions at the same time? Bot 1 and Bot 2 (bot/spec.mjs) with at most 1, 2, 3 or 4 coins open, four years, in dollars.
//   node research/fetch-klines.mjs 5m 1461     (once: downloads the candles)
//   node research/max-open.mjs
// Signals are taken in time order, at the same moment in the bot's order (BTC, ETH, SOL, XRP); a skipped signal leaves its coin free for the next one.
// Size as in lib/margin.js ($100 x 125, loss at the stop capped at the bot's own percent), 0.10% cost. The server's loss stop (3% a day,
// 6% a week) refuses an order; the bot then keeps a paper trade on that coin that takes no place (noEx), as live.
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, normSpec, applyPreset, breakoutSignals, stepBreakout } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], DAY = 864e5, M5 = 3e5, M30 = 18e5, START = 5000, D = {};
for (const s of COINS) {
  const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })), m30 = aggregateTf(m, M5, M30);
  D[s] = { m, m30, at: new Map(m.map((c, i) => [c.t, i])), at30: new Map(m30.map((c, i) => [c.t, i])) };
}
const T0 = Math.min(...COINS.map(s => D[s].m[0].t)), T1 = Math.max(...COINS.map(s => D[s].m.at(-1).t));

/* Every signal the bot's own stepper accepts with nothing open, each with its own exit (stop first, then target, as in stepBreakout). */
function signals(id) {
  const spec = normSpec(applyPreset({}, id)), out = [];
  for (const s of COINS) {
    const { m, m30, at, at30 } = D[s];
    for (const [t, g] of breakoutSignals(m30)) {
      const i = at.get(t - M5), k = at30.get(t - M30); if (!g.lively || i == null || k == null) continue;
      const p = stepBreakout([m[i]], m30.slice(Math.max(0, k - 700), k + 1), { engine: 'breakout', lastT: m[i].t - 1, pos: null }, spec, { riskUsd: 100 }).st.pos; if (!p) continue;
      const d = p.dir; let px = null, j = i + 1;
      for (; j < m.length; j++) {
        const c = m[j];
        if ((c.o - p.sl) * d <= 0) px = c.o; else if (d > 0 ? c.l <= p.sl : c.h >= p.sl) px = p.sl; else if (d > 0 ? c.h >= p.tp : c.l <= p.tp) px = p.tp;
        if (px != null) break;
      }
      if (px != null) out.push({ s, o: t, x: m[j].t + M5, stop: p.R / p.entry, move: (px - p.entry) * d / p.entry });
    }
  }
  return out.sort((a, b) => a.o - b.o || COINS.indexOf(a.s) - COINS.indexOf(b.s));
}
function sim(sig, max, pct, { cost = 0.001, brake = true, from = 0 } = {}) {
  let w = START, pk = w, dd = 0, day, week, wd = w, ww = w, dl = 0, wl = 0, n = 0, win = 0, run = 0, streak = 0, full = 0, open = []; const y = [];
  const roll = t => {
    const d = Math.floor(t / DAY), k = Math.floor((d + 3) / 7); if (d !== day) { day = d; dl = 0; wd = w; } if (k !== week) { week = k; wl = 0; ww = w; }
    const yr = Math.min(3, Math.floor((t - T0) / (365.25 * DAY))); while (y.length < yr) y.push(w);
  };
  const settle = t => {
    const done = open.filter(p => p.x <= t).sort((a, b) => a.x - b.x); open = open.filter(p => p.x > t);
    for (const p of done) {
      roll(p.x); if (!p.q) continue;
      const g = p.q * (p.move - cost); w += g; dl += g; wl += g; n++;
      if (g > 0) { win++; streak = 0; } else run = Math.max(run, ++streak);
      pk = Math.max(pk, w); dd = Math.max(dd, (pk - w) / pk);
    }
  };
  for (const g of sig) {
    if (g.o < from) continue;
    settle(g.o); roll(g.o);
    if (open.some(p => p.s === g.s)) continue;
    if (open.filter(p => p.q).length >= max) { full++; continue; }
    open.push({ ...g, q: brake && (dl <= -0.03 * wd || wl <= -0.06 * ww) ? 0 : Math.min(12500, w * pct / 100 / g.stop) });
  }
  settle(Infinity); y.push(w);
  return { w, n, win, dd, run, full, y: y.map((v, i) => v - (i ? y[i - 1] : START)) };
}
const f = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), weeks = (T1 - T0) / DAY / 7, iso = t => new Date(t).toISOString().slice(0, 10);
const md = ['# Positions at the same time', '', `Start $${START}, ${iso(T0)} to ${iso(T1)}.`];
for (const [id, pct, name] of [['any', 1, 'Bot 2, 24 hours'], ['ny', 2, 'Bot 1, New York open']]) {
  const sig = signals(id);
  md.push('', `## ${name}`, '', '| At most | Trades a week | Won | Result | % | Deepest drop | Losing run | Per year | Signals skipped, no place | Server loss stop off | Bad fills (0.18%) | 12 start months: % a year, middle (low to high), middle drop |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const k of [1, 2, 3, 4]) {
    const r = sim(sig, k, pct), o = sim(sig, k, pct, { brake: false }), b = sim(sig, k, pct, { cost: 0.0018 });
    const g = Array.from({ length: 12 }, (_, i) => { const from = T0 + i * 30.4 * DAY, z = sim(sig, k, pct, { from }); return [100 * ((Math.max(z.w, 1) / START) ** (365.25 * DAY / (T1 - from)) - 1), z.dd * 100]; });
    const a = g.map(v => v[0]).sort((x, z) => x - z), d = g.map(v => v[1]).sort((x, z) => x - z), mid = l => ((l[5] + l[6]) / 2).toFixed(0);
    md.push(`| ${k} | ${(r.n / weeks).toFixed(1)} | ${(100 * r.win / r.n).toFixed(0)}% | ${f(r.w - START)} | ${((r.w / START - 1) * 100).toFixed(0)}% | ${(r.dd * 100).toFixed(0)}% | ${r.run} | ${r.y.map(f).join(' / ')} | ${r.full} | ${f(o.w - START)}, drop ${(o.dd * 100).toFixed(0)}% | ${f(b.w - START)} | ${mid(a)}% (${a[0].toFixed(0)} to ${a[11].toFixed(0)}), ${mid(d)}% |`);
  }
}
writeFileSync(new URL('./max-open-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
