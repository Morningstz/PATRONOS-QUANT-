// Coin breakout for the 24/7 bot: a 30m candle closes beyond the high (low) of the 20 candles before it. Long and short, around the clock.
//   Entry at market right after that candle closes, stop 3 x ATR(14) of the 30m chart, target 4R, nothing in between.
// Steps on 5m candles, so an entry goes out within one bot run and exits are seen as they happen (stepSpec fills a market order
// only once the next candle has closed, which on 30m is too late to send to Binance).
// Why this rule: research/more-trades-results.md. Pure like spec.mjs: candles + state in, new state + closed trades + events out.
import { riskDollars } from './spec.mjs';

export const BREAKOUT = { name: 'Patronos Breakout · 30m', look: 20, atr: 14, stopAtr: 3, rr: 4, warm: 250,
  fee: 0.001, maxCost: 0.25, late: 15 * 6e4 }; // fee: market in and out; skip when fees eat over 25% of the risk; late: never enter on an old signal
const M5 = 3e5, M30 = 18e5;

/* Map(time a 30m candle closes -> {dir, stop distance}) from closed 30m candles, oldest first. */
export function breakoutSignals(m30, G = BREAKOUT) {
  const out = new Map(); let a = null;
  for (let i = 0; i < m30.length; i++) {
    const c = m30[i], p = i ? m30[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / G.atr;
    if (i < G.warm) continue;
    let hi = -Infinity, lo = Infinity; for (let k = i - G.look; k < i; k++) { hi = Math.max(hi, m30[k].h); lo = Math.min(lo, m30[k].l); }
    const d = c.c > hi ? 1 : c.c < lo ? -1 : 0; if (d) out.set(c.t + M30, { dir: d, stop: G.stopAtr * a });
  }
  return out;
}
/* m5: closed 5m candles, m30: closed 30m candles; st: saved state or null; ctx: {sym, riskUsd | marginUsd+lev, maxRiskUsd, canOpen, now?}. */
export function stepBreakout(m5, m30, st, ctx = {}, G = BREAKOUT) {
  const closed = [], events = [], note = text => ({ st, closed, events: [{ k: 'note', text }] });
  if (!m5 || !m5.length || !m30 || m30.length <= G.warm) return note('not enough candles');
  if (!st || st.engine !== 'breakout' || !st.lastT) { st = { engine: 'breakout', lastT: m5[m5.length - 1].t, pos: null }; return note('started'); }
  let pos = st.pos ? { ...st.pos } : null, lastT = st.lastT; const signals = breakoutSignals(m30, G);
  const ev = (k, c, o) => events.push({ k, t: c.t, sym: ctx.sym, ...o });
  for (const c of m5) {
    if (c.t <= lastT) continue; lastT = c.t;
    if (pos) {
      const d = pos.dir; let px = null, why = 'Stop loss';
      if ((c.o - pos.sl) * d <= 0) px = c.o; // opened past the stop
      else if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) px = pos.sl;
      else if (d > 0 ? c.h >= pos.tp : c.l <= pos.tp) { px = pos.tp; why = `Take profit ${G.rr}R`; }
      if (px != null) {
        const R = +(((px - pos.entry) * d - G.fee * pos.entry) / pos.R).toFixed(4), pnl = +(R * pos.riskUsd).toFixed(2);
        closed.push({ t: c.t, dir: d, entry: pos.entry, exit: px, sl0: pos.sl0, tp: pos.tp, R, pnl, why, opened: pos.openT, conf: 0.5, mult: 1 });
        ev('close', c, { dir: d, px, R, pnl, why }); pos = null;
      }
    }
    const s = signals.get(c.t + M5);
    if (pos || !s || ctx.canOpen === false || (ctx.now && ctx.now - c.t - M5 > G.late) || G.fee * c.c / s.stop > G.maxCost) continue;
    const d = s.dir, sl = c.c - d * s.stop;
    pos = { dir: d, entry: c.c, sl, sl0: sl, R: s.stop, tp: c.c + d * G.rr * s.stop, openT: c.t, riskUsd: riskDollars(ctx, c.c, sl) };
    ev('fill', c, { dir: d, px: pos.entry, sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: 0.5, mult: 1 });
  }
  return { st: { engine: 'breakout', lastT, pos }, closed, events };
}
