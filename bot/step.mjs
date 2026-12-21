// Server bot: one symbol, advanced bar by bar. Same rules and fills as the desk's btStrategy() backtest
// (limit entry, stop, 4R target or half off at 4R + trailed runner, break-even after the leg extreme, 20-bar expiry,
// 2 losses / 3 trades a New York day). Pure: candles + state in, new state + closed trades out.
import { htfContext, isPiv, nyDay, pxStrategy, MODES } from './engine.mjs';

export const DEFAULT_OPT = { rr: 4, minStop: 0.0025, sessionOnly: false, htfMs: 36e5, ltfMs: 3e5, expiry: 20, runner: true, fee: 0.0007 };

/* Dollars lost at the stop for one trade. Fixed margin (ctx.marginUsd x ctx.lev = position) like the desk's Bot settings,
   capped at ctx.maxRiskUsd (2% of capital); otherwise ctx.riskUsd. */
export function sizeRisk(ctx, o) {
  if (ctx.marginUsd > 0 && o && o.entry > 0) {
    const notional = ctx.marginUsd * (ctx.lev || 5), risk = notional * Math.abs(o.entry - o.sl) / o.entry;
    return +Math.min(risk, ctx.maxRiskUsd > 0 ? ctx.maxRiskUsd : risk).toFixed(4);
  }
  return ctx.riskUsd || 0;
}

/* cs: closed entry candles {t,o,h,l,c,v,tb} oldest first; h: closed context candles; st: saved state or null;
   ctx: {riskUsd | marginUsd+lev+maxRiskUsd, tradesToday:[{t,R}], now}. Returns {st, closed:[...], events:[...]} */
export function stepSymbol(cs, h, st, ctx = {}, opt = DEFAULT_OPT, mode = MODES.percoco) {
  const closed = [], events = [];
  if (!cs || cs.length < 150) return { st, closed, events: ['not enough candles'] };
  if (!st || !st.lastT) return { st: { lastT: cs[cs.length - 1].t, order: null, pos: null, used: [] }, closed, events: ['started'] };
  st = JSON.parse(JSON.stringify(st));
  const used = new Set(st.used || []); let { order, pos } = st;
  const HP = opt.htfMs, feeP = opt.fee ?? 0.0007, history = [...(ctx.tradesToday || [])];
  const fin = (p, px, c, why) => { const gross = p.realR + p.size * (px - p.entry) * p.dir / p.R, R = gross - feeP * p.entry / p.R;
    const t = { t: c.t, dir: p.dir, entry: p.entry, exit: px, sl0: p.sl0, tp: p.tp, R: +R.toFixed(4), pnl: +(R * (p.riskUsd || 0)).toFixed(2), why: p.part ? why + ' (after 4R partial)' : why, opened: p.openT };
    closed.push(t); history.push({ t: c.t, R }); return t; };
  for (let e = 140; e < cs.length; e++) {
    const c = cs[e]; if (c.t <= st.lastT) continue;
    let hi = 0; while (hi < h.length && h[hi].t + HP <= c.t) hi++;
    const htf = hi >= 30 ? htfContext(h, hi - 1) : { trend: 0, fvgs: [] };
    const bars = t0 => Math.round((c.t - t0) / opt.ltfMs);
    if (order && !pos) { const d = order.dir;
      if (d > 0 ? c.l <= order.entry : c.h >= order.entry) {
        pos = { ...order, openT: c.t, be: false, part: false, size: 1, realR: 0, sl0: order.sl, riskUsd: sizeRisk(ctx, order) }; order = null; events.push(`filled ${d > 0 ? 'long' : 'short'} @ ${pos.entry}`);
        if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { fin(pos, pos.sl, c, 'Stop loss'); pos = null; } }
      else if ((c.h - order.tp) * d >= 0 || (d > 0 ? c.l <= order.sl : c.h >= order.sl) || bars(order.t0) > opt.expiry) { events.push('order cancelled'); order = null; }
    } else if (pos) { const d = pos.dir;
      if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { fin(pos, pos.sl, c, pos.be ? 'Break-even' : 'Stop loss'); pos = null; }
      else if (!pos.part && (d > 0 ? c.h >= pos.tp : c.l <= pos.tp)) {
        if (opt.runner) { pos.realR += .5 * pos.rr; pos.size = .5; pos.part = true; pos.sl = Math.max(pos.sl * d, (pos.entry + d * pos.R) * d) * d; events.push('half closed at 4R'); }
        else { fin(pos, pos.tp, c, 'Take profit 4R'); pos = null; } }
    }
    if (pos) { const d = pos.dir;
      if (!pos.be && (c.c - pos.beLevel) * d > 0) { pos.sl = d > 0 ? Math.max(pos.sl, pos.entry * 1.0004) : Math.min(pos.sl, pos.entry * .9996); pos.be = true; events.push('stop to break-even'); }
      if (pos.part) { const k = e - 2; if (isPiv(cs, k, d > 0 ? 'L' : 'H', e)) { const ns = d > 0 ? cs[k].l : cs[k].h; if ((ns - pos.sl) * d > 0 && (c.c - ns) * d > 0) pos.sl = ns; }
        if (hi > 0 && (d > 0 ? htf.rsi >= 70 : htf.rsi <= 30) && (c.t + opt.ltfMs) % HP === 0) { fin(pos, c.c, c, 'Runner: 1h RSI extreme'); pos = null; } }
    }
    if (!pos && !order) { const a = pxStrategy(cs, e, htf, mode, opt);
      if (a && a.setup && !used.has(a.setup.key)) { used.add(a.setup.key);
        const dk = nyDay(c.t), td = history.filter(t => nyDay(t.t) === dk);
        const ok = !mode.dayCap || (td.filter(t => t.R < 0).length < mode.dayCap[0] && td.length < mode.dayCap[1]);
        if (ok && ctx.canOpen !== false) { order = { ...a.setup, t0: c.t }; events.push(`limit ${a.setup.dir > 0 ? 'buy' : 'sell'} @ ${a.setup.entry}`); } } }
    st.lastT = c.t;
  }
  return { st: { lastT: st.lastT, order, pos, used: [...used].slice(-60) }, closed, events };
}

/* Binance kline rows -> candles */
export const toCandles = rows => rows.map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9] }));
