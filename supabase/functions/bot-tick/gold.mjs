// Gold (XAUUSDT, Binance USD-M futures) for the 24/7 bot: 2h range breakout with the 4h trend, long and short.
//   Trend: EMA 20 / 50 / 200 stacked in one direction on closed 4h candles.
//   Entry: a 5m candle closes beyond the high (low) of the last 20 closed 2h candles, in the trend's direction. Every 5m candle is
//   checked, around the clock, so an entry does not wait for a 2h or 4h candle to close. About seven trades a month.
//   Stop 2 x ATR(14) of the 2h chart, target 3R, nothing in between.
// It replaced the 4h pullback (two to three trades a month) when James asked for more trades: research/gold-results.md.
// Pure like spec.mjs: candles + state in, new state + closed trades + events out.
import { aggregateTf, emaSeries, riskDollars } from './spec.mjs';

export const GOLD = { sym: 'XAU', name: 'Patronos Gold · 2h breakout, 4h trend', fast: 20, slow: 50, trend: 200, look: 20, atr: 14, stopAtr: 2, rr: 3,
  fee: 0.001, maxCost: 0.35, late: 15 * 6e4 }; // fee: market in and out; skip when fees eat over 35% of the risk; late: never enter on an old signal
/* The busy rule (strategy.gold.mode 'daily'), for about three trades a day: whenever gold is flat and a 15m candle closes, go the way price has
   moved over both the last 12 and the last 48 of them. Stop 3 x ATR(14) of the 15m chart, target 1R.
   It LOST money in the test after costs, like every rule tried at this pace (research/gold-daily-results.md). Only on when the owner asks for it. */
export const GOLD_DAILY = { ...GOLD, name: 'Patronos Gold · 15m momentum', daily: true, near: 12, far: 48, stopAtr: 3, rr: 1 };
export const goldRule = mode => (mode === 'daily' ? GOLD_DAILY : GOLD);
const M5 = 3e5, M15 = 9e5, H2 = 72e5, H4 = 144e5;

/* Wilder ATR for every bar. */
function atrSeries(cs, n) {
  let a = null;
  return cs.map((c, i) => { const p = i ? cs[i - 1].c : c.o, tr = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? tr : a + (tr - a) / n; return a; });
}
/* Returns at(candle, previous close) -> {dir, stop distance} | null for closed 5m candles, asked oldest first. h2: closed 2h candles. */
export function goldSignals(h2, G = GOLD) {
  const h4 = aggregateTf(h2, H2, H4), f = emaSeries(h4, G.fast), s = emaSeries(h4, G.slow), e = emaSeries(h4, G.trend), a = atrSeries(h2, G.atr);
  let i = -1, j = -1, hi = 0, lo = 0; // i: last 4h candle closed when the 5m candle closes, j: last 2h candle closed before it opened
  return (c, prev) => {
    while (i + 1 < h4.length && h4[i + 1].t + H4 <= c.t + M5) i++;
    let moved = false; while (j + 1 < h2.length && h2[j + 1].t + H2 <= c.t) { j++; moved = true; }
    if (i < G.trend || j < G.look) return null;
    if (moved) { hi = -Infinity; lo = Infinity; for (let k = j - G.look + 1; k <= j; k++) { hi = Math.max(hi, h2[k].h); lo = Math.min(lo, h2[k].l); } }
    const d = c.c > hi && prev <= hi ? 1 : c.c < lo && prev >= lo ? -1 : 0, trend = f[i] > s[i] && s[i] > e[i] ? 1 : f[i] < s[i] && s[i] < e[i] ? -1 : 0;
    return d && d === trend ? { dir: d, stop: G.stopAtr * a[j] } : null;
  };
}
/* Same shape for the busy rule; m5: closed 5m candles. */
export function goldDailySignals(m5, G = GOLD_DAILY) {
  const cs = aggregateTf(m5, M5, M15), a = atrSeries(cs, G.atr), at = new Map(cs.map((c, i) => [c.t + M15, i]));
  return c => {
    const i = at.get(c.t + M5); if (i == null || i < G.far) return null;
    const d = Math.sign(cs[i].c - cs[i - G.near].c);
    return d && d === Math.sign(cs[i].c - cs[i - G.far].c) ? { dir: d, stop: G.stopAtr * a[i] } : null;
  };
}
/* m5: closed 5m candles, h2: closed 2h candles (oldest first); st: saved state or null; ctx: {marginUsd, lev, maxRiskUsd, canOpen, now?}. */
export function stepGold(m5, h2, st, ctx = {}, G = GOLD) {
  const closed = [], events = [], note = text => ({ st, closed, events: [{ k: 'note', text }] });
  if (!m5 || !m5.length || !h2 || h2.length < 2 * G.trend + 100) return note('not enough gold candles');
  if (!st || st.engine !== 'gold' || !st.lastT) { st = { engine: 'gold', lastT: m5[m5.length - 1].t, pos: null }; return note('started'); }
  let pos = st.pos ? { ...st.pos } : null, lastT = st.lastT; const signal = G.daily ? goldDailySignals(m5, G) : goldSignals(h2, G);
  const ev = (k, c, o) => events.push({ k, t: c.t, sym: G.sym, ...o });
  for (let i = 0; i < m5.length; i++) {
    const c = m5[i]; if (c.t <= lastT) continue; lastT = c.t;
    if (pos) {
      const d = pos.dir; let px = null, why = '';
      if ((c.o - pos.sl) * d <= 0) { px = c.o; why = 'Stop loss'; } // opened past the stop
      else if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { px = pos.sl; why = 'Stop loss'; }
      else if (d > 0 ? c.h >= pos.tp : c.l <= pos.tp) { px = pos.tp; why = `Take profit ${+(Math.abs(pos.tp - pos.entry) / pos.R).toFixed(1)}R`; }
      if (px != null) {
        const R = +(((px - pos.entry) * d - G.fee * pos.entry) / pos.R).toFixed(4), pnl = +(R * pos.riskUsd).toFixed(2);
        closed.push({ t: c.t, dir: d, entry: pos.entry, exit: px, sl0: pos.sl0, tp: pos.tp, R, pnl, why, opened: pos.openT, conf: 0.5, mult: 1 });
        ev('close', c, { dir: d, px, R, pnl, why }); pos = null;
      }
    }
    const s = i ? signal(c, m5[i - 1].c) : null;
    if (pos || !s || ctx.canOpen === false || (ctx.now && ctx.now - c.t - M5 > G.late) || G.fee * c.c / s.stop > G.maxCost) continue;
    const d = s.dir, sl = c.c - d * s.stop; // market order right after this candle's close
    pos = { dir: d, entry: c.c, sl, sl0: sl, R: s.stop, tp: c.c + d * G.rr * s.stop, openT: c.t, riskUsd: riskDollars(ctx, c.c, sl) };
    ev('fill', c, { dir: d, px: pos.entry, sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: 0.5, mult: 1 });
  }
  return { st: { engine: 'gold', lastT, pos }, closed, events };
}
