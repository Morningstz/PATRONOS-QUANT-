// Gold (XAUUSDT, Binance USD-M futures) for the 24/7 bot: 4h trend pullback, long and short.
//   Trend: EMA 20 / 50 / 200 stacked in one direction on 4h candles.
//   Entry: a 4h candle dips to the EMA 20 and closes back on the trend's side of it, in the trend's direction. Entry at the next open.
//   Stop 2 x ATR(14), target 3R, nothing in between. Checked around the clock; about two or three trades a month.
// Chosen on five years of tokenised gold (PAXG) before XAUUSDT existed, then checked once on XAUUSDT: research/gold-results.md.
// Signals come from closed 4h candles; stop, target and entry are followed on 5m candles, so an entry is sent within minutes of the 4h close.
// Pure like spec.mjs: candles + state in, new state + closed trades + events out.
import { emaSeries, riskDollars } from './spec.mjs';

export const GOLD = { sym: 'XAU', name: 'Patronos Gold · 4h trend pullback', fast: 20, slow: 50, trend: 200, atr: 14, stopAtr: 2, rr: 3,
  fee: 0.001, maxCost: 0.35, late: 15 * 6e4 }; // fee: market in and out; skip when fees eat over 35% of the risk; late: never enter on an old signal
const H4 = 144e5;

/* Wilder ATR for every bar. */
function atrSeries(cs, n) {
  let a = null;
  return cs.map((c, i) => { const p = i ? cs[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / n; return a; });
}
/* Setup per closed 4h candle: Map(open time -> {dir, stop distance}). */
export function goldSignals(h4, G = GOLD) {
  const f = emaSeries(h4, G.fast), s = emaSeries(h4, G.slow), e = emaSeries(h4, G.trend), a = atrSeries(h4, G.atr), out = new Map();
  for (let i = G.trend; i < h4.length; i++) {
    const c = h4[i], d = f[i] > s[i] && s[i] > e[i] ? 1 : f[i] < s[i] && s[i] < e[i] ? -1 : 0; if (!d) continue;
    if (d > 0 ? c.l <= f[i] && c.c > f[i] && c.c > c.o : c.h >= f[i] && c.c < f[i] && c.c < c.o) out.set(c.t, { dir: d, stop: G.stopAtr * a[i] });
  }
  return out;
}
/* m5: closed 5m candles, h4: closed 4h candles (oldest first); st: saved state or null; ctx: {marginUsd, lev, maxRiskUsd, canOpen, now?}. */
export function stepGold(m5, h4, st, ctx = {}, G = GOLD) {
  const closed = [], events = [], note = text => ({ st, closed, events: [{ k: 'note', text }] });
  if (!m5 || !m5.length || !h4 || h4.length < G.trend + 50) return note('not enough gold candles');
  if (!st || st.engine !== 'gold' || !st.lastT) { st = { engine: 'gold', lastT: m5[m5.length - 1].t, pos: null }; return note('started'); }
  let pos = st.pos ? { ...st.pos } : null, lastT = st.lastT; const sig = goldSignals(h4, G);
  const ev = (k, c, o) => events.push({ k, t: c.t, sym: G.sym, ...o });
  for (const c of m5) {
    if (c.t <= lastT) continue; lastT = c.t;
    const s = !pos && c.t % H4 === 0 ? sig.get(c.t - H4) : null;
    if (s && ctx.canOpen !== false && !(ctx.now && ctx.now - c.t > G.late) && G.fee * c.o / s.stop <= G.maxCost) {
      const d = s.dir, sl = c.o - d * s.stop;
      pos = { dir: d, entry: c.o, sl, sl0: sl, R: s.stop, tp: c.o + d * G.rr * s.stop, openT: c.t, riskUsd: riskDollars(ctx, c.o, sl) };
      ev('fill', c, { dir: d, px: pos.entry, sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: 0.5, mult: 1 });
    }
    if (!pos) continue;
    const d = pos.dir; let px = null, why = '';
    if ((c.o - pos.sl) * d <= 0) { px = c.o; why = 'Stop loss'; } // opened past the stop
    else if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { px = pos.sl; why = 'Stop loss'; }
    else if (d > 0 ? c.h >= pos.tp : c.l <= pos.tp) { px = pos.tp; why = `Take profit ${G.rr}R`; }
    if (px == null) continue;
    const R = +(((px - pos.entry) * d - G.fee * pos.entry) / pos.R).toFixed(4), pnl = +(R * pos.riskUsd).toFixed(2);
    closed.push({ t: c.t, dir: d, entry: pos.entry, exit: px, sl0: pos.sl0, tp: pos.tp, R, pnl, why, opened: pos.openT, conf: 0.5, mult: 1 });
    ev('close', c, { dir: d, px, R, pnl, why }); pos = null;
  }
  return { st: { engine: 'gold', lastT, pos }, closed, events };
}
