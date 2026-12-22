// Patronos strategy builder engine. A strategy is a small JSON "spec" the user builds in the desk
// (entry type, filters, exits, sizing, limits). The same code runs in three places:
//   - the desk (builder backtest; injected by builder/build.mjs inside the desk script, where ATR, pxStrategy... exist),
//   - the 24/7 server bot (supabase/functions/bot-tick, copied there by bot/extract.mjs),
//   - research/walkforward.mjs (1-year walk-forward test).
// Pure: candles + state in, new state + closed trades + events out. No network, no clock (ctx.now only).
import { ATR, RSIat, isPiv, htfContext, nyMinutes, nyDay, MODES, pxStrategy } from './engine.mjs';

/* ---------- the spec ---------- */
export const ENTRY_TYPES = {
  daytrade: { label: 'Patronos Day Trade', note: 'Gap reaction at the New York open: sweep, change of character, limit at the new gap, 4R.' },
  pullback: { label: 'Trend pullback', note: 'Trend up (fast EMA above slow EMA), price dips to the fast EMA and closes back above it. Mirror for shorts.' },
  breakout: { label: 'Range breakout', note: 'Close beyond the highest high / lowest low of the last N candles. Stop a set number of ATRs away.' },
  reversal: { label: 'RSI reversal', note: 'RSI leaves oversold (long) or overbought (short). Best with the regime filter off.' },
};
export const DEFAULT_SPEC = {
  v: 1, name: 'Patronos Day Trade',
  entry: { type: 'daytrade', fast: 20, slow: 50, look: 48, rsiLo: 30, rsiHi: 70, stopAtr: 1.5 },
  tf: '5m', hours: 'ny', coins: ['BTC', 'ETH', 'SOL', 'XRP'], side: 'both',
  // Defaults = the original Day Trade bot. The 1-year walk-forward (research/walkforward-results.md, Dec 2026) found the
  // trend filter, 4H filter, partial TP and trailing did not improve it, so they start off and are the user's choice.
  regime: { on: false, adx: 20, ema: 200 },         // 1h ADX(14) >= adx and price on the trade's side of the 1h EMA
  mtf: { on: false, ema: 50 },                       // 4h close and 4h EMA slope agree with the trade
  exit: { rr: 4, partial: { on: false, at: 1, pct: 50 }, be: true, trail: { on: false, atr: 2.5 }, legBe: true, maxBars: 0 },
  size: { conf: { on: false, min: 0.5, max: 1.5 } },
  limits: { losses: 2, trades: 3, dayLossR: 3 },
};
const num = (v, d, lo, hi) => { v = +v; if (!Number.isFinite(v)) v = d; return Math.max(lo, Math.min(hi, v)); };
const bool = (v, d) => (typeof v === 'boolean' ? v : d);
/* Fills in defaults and clamps every number, so a bad or old spec can never break the bot or break the risk caps. */
export function normSpec(s) {
  s = s && typeof s === 'object' ? s : {}; const D = DEFAULT_SPEC, e = s.entry || {}, x = s.exit || {}, p = x.partial || {}, tr = x.trail || {};
  const r = s.regime || {}, m = s.mtf || {}, c = (s.size && s.size.conf) || {}, l = s.limits || {};
  const coins = Array.isArray(s.coins) ? s.coins.filter(k => D.coins.includes(k)) : D.coins;
  const lo = num(c.min, D.size.conf.min, 0.25, 1), hi = num(c.max, D.size.conf.max, 1, 2);
  return {
    v: 1, name: String(s.name || D.name).slice(0, 60),
    entry: { type: ENTRY_TYPES[e.type] ? e.type : 'daytrade', fast: Math.round(num(e.fast, 20, 3, 100)), slow: Math.round(num(e.slow, 50, 5, 300)),
      look: Math.round(num(e.look, 48, 5, 300)), rsiLo: num(e.rsiLo, 30, 5, 45), rsiHi: num(e.rsiHi, 70, 55, 95), stopAtr: num(e.stopAtr, 1.5, 0.5, 5) },
    tf: ['1m', '15m'].includes(s.tf) ? s.tf : '5m', hours: s.hours === 'any' ? 'any' : 'ny', coins: coins.length ? coins : D.coins.slice(),
    side: ['long', 'short'].includes(s.side) ? s.side : 'both',
    regime: { on: bool(r.on, D.regime.on), adx: num(r.adx, 20, 5, 50), ema: Math.round(num(r.ema, 200, 20, 400)) },
    mtf: { on: bool(m.on, D.mtf.on), ema: Math.round(num(m.ema, 50, 10, 200)) },
    exit: { rr: num(x.rr, 4, 0, 20), partial: { on: bool(p.on, D.exit.partial.on), at: num(p.at, 1, 0.3, 10), pct: num(p.pct, 50, 10, 90) },
      be: bool(x.be, true), trail: { on: bool(tr.on, D.exit.trail.on), atr: num(tr.atr, 2.5, 0.5, 10) }, legBe: bool(x.legBe, true), maxBars: Math.round(num(x.maxBars, 0, 0, 2000)) },
    size: { conf: { on: bool(c.on, D.size.conf.on), min: lo, max: hi } },
    limits: { losses: Math.round(num(l.losses, 2, 1, 20)), trades: Math.round(num(l.trades, 3, 1, 50)), dayLossR: num(l.dayLossR, 3, 0.5, 50) },
  };
}
/* One line a person can read, for lists, notes and Telegram. */
export function describeSpec(s) {
  s = normSpec(s); const x = s.exit, bits = [ENTRY_TYPES[s.entry.type].label, s.tf];
  if (s.regime.on) bits.push(`trend filter ADX ${s.regime.adx}+ / EMA ${s.regime.ema}`);
  if (s.mtf.on) bits.push('with the 4H trend');
  bits.push(x.rr ? `target ${x.rr}R` : 'no fixed target');
  if (x.partial.on) bits.push(`${x.partial.pct}% off at ${x.partial.at}R`);
  if (x.trail.on) bits.push(`trail ${x.trail.atr} ATR`);
  if (s.size.conf.on) bits.push(`size ${s.size.conf.min}–${s.size.conf.max}x by confidence`);
  bits.push(s.hours === 'ny' ? 'NY open only' : '24h');
  return bits.join(' · ');
}

/* ---------- indicators ---------- */
export function emaSeries(cs, n) { const out = new Array(cs.length), k = 2 / (n + 1); let e = null;
  for (let i = 0; i < cs.length; i++) { e = e == null ? cs[i].c : cs[i].c * k + e * (1 - k); out[i] = i >= n - 1 ? e : null; } return out; }
/* Wilder ADX(n) for every bar (null until it is ready). */
export function adxSeries(cs, n = 14) {
  const out = new Array(cs.length).fill(null); if (cs.length < 2 * n + 2) return out;
  let tr = 0, pdm = 0, ndm = 0, adx = null; const dxs = [];
  for (let i = 1; i < cs.length; i++) {
    const a = cs[i], b = cs[i - 1], up = a.h - b.h, dn = b.l - a.l;
    const t = Math.max(a.h - a.l, Math.abs(a.h - b.c), Math.abs(a.l - b.c)), p = up > dn && up > 0 ? up : 0, m = dn > up && dn > 0 ? dn : 0;
    if (i <= n) { tr += t; pdm += p; ndm += m; if (i < n) continue; } else { tr = tr - tr / n + t; pdm = pdm - pdm / n + p; ndm = ndm - ndm / n + m; }
    const pdi = tr ? 100 * pdm / tr : 0, ndi = tr ? 100 * ndm / tr : 0, dx = pdi + ndi ? 100 * Math.abs(pdi - ndi) / (pdi + ndi) : 0;
    if (adx == null) { dxs.push(dx); if (dxs.length === n) adx = dxs.reduce((s, v) => s + v, 0) / n; else continue; } else adx = (adx * (n - 1) + dx) / n;
    out[i] = { adx, pdi, ndi };
  }
  return out;
}
/* Higher-timeframe candles from lower ones (e.g. 4h from 1h), only complete buckets. */
export function aggregateTf(cs, fromMs, toMs) {
  const out = [], need = Math.round(toMs / fromMs); let cur = null;
  for (const c of cs) { const b = Math.floor(c.t / toMs) * toMs;
    if (!cur || cur.t !== b) { if (cur && cur.n === need) out.push(cur); cur = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v, tb: c.tb || 0, n: 1 }; }
    else { cur.h = Math.max(cur.h, c.h); cur.l = Math.min(cur.l, c.l); cur.c = c.c; cur.v += c.v; cur.tb += c.tb || 0; cur.n++; } }
  if (cur && cur.n === need) out.push(cur);
  return out;
}
/* Everything the filters need, computed once per call: 1h EMA + ADX, 4h candles + EMA. */
export function prepContext(h, spec, htfMs = 36e5) {
  const s4 = aggregateTf(h, htfMs, 144e5);
  return { h, emaH: emaSeries(h, spec.regime.ema), adxH: adxSeries(h, 14), h4: s4, ema4: emaSeries(s4, spec.mtf.ema), htfMs };
}
const lastIdx = (arr, t, len) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].t + len <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

/* Trend regime on the 1h chart at time t (only fully closed candles). dir = +1 long / -1 short. */
export function regimeAt(cx, t, dir, spec) { // on the context chart (1h, or 15m for 1m entries)
  const i = lastIdx(cx.h, t, cx.htfMs); if (i < 0) return { ok: false, adx: null, why: 'no 1h data' };
  const a = cx.adxH[i], e = cx.emaH[i]; if (!a || e == null) return { ok: false, adx: a ? a.adx : null, why: 'trend filter warming up' };
  const side = (cx.h[i].c - e) * dir > 0, strong = a.adx >= spec.regime.adx, di = dir > 0 ? a.pdi >= a.ndi : a.ndi >= a.pdi;
  return { ok: side && strong && di, adx: a.adx, why: !strong ? `sideways (ADX ${a.adx.toFixed(0)})` : !side ? `price on the wrong side of the 1h EMA ${spec.regime.ema}` : !di ? 'trend points the other way' : '' };
}
/* 4h trend: close on the trade's side of the 4h EMA and the EMA moving that way over the last 3 candles. */
export function mtfAt(cx, t, dir) {
  const i = lastIdx(cx.h4, t, 144e5); if (i < 3 || cx.ema4[i] == null || cx.ema4[i - 3] == null) return { ok: false, why: '4H trend warming up' };
  const ok = (cx.h4[i].c - cx.ema4[i]) * dir > 0 && (cx.ema4[i] - cx.ema4[i - 3]) * dir > 0;
  return { ok, why: ok ? '' : 'against the 4H trend' };
}

/* ---------- entries: each returns a setup {dir, entry, sl, R, key, market, beLevel?, conf?} or null ---------- */
function entrySignal(cs, e, cx, htf, spec, ser) {
  const E = spec.entry, c = cs[e], atr = ATR(cs, e, 14);
  if (E.type === 'daytrade') {
    const a = pxStrategy(cs, e, htf, MODES.percoco, { rr: spec.exit.rr || 4, minStop: 0.0025, anyHour: spec.hours === 'any' });
    if (!a || !a.setup) return null; const s = a.setup;
    return { dir: s.dir, entry: s.entry, sl: s.sl, R: s.R, key: s.key, market: false, beLevel: s.beLevel, q: (s.conf || 0) / 4 };
  }
  if (spec.hours === 'ny') { const m = nyMinutes(c.t); if (m < 570 || m >= 810) return null; }
  const stop = (d, ref) => ref - d * E.stopAtr * atr;
  if (E.type === 'pullback') {
    const f = ser.fast[e], s = ser.slow[e], fp = ser.fast[e - 1]; if (f == null || s == null || fp == null) return null;
    const d = f > s ? 1 : f < s ? -1 : 0; if (!d) return null;
    const touched = d > 0 ? c.l <= f : c.h >= f, closedBack = d > 0 ? c.c > f && c.c > c.o : c.c < f && c.c < c.o, prevAway = d > 0 ? cs[e - 1].c > fp : cs[e - 1].c < fp;
    if (!(touched && closedBack && prevAway)) return null;
    let ext = c.c; for (let k = e - 5; k <= e; k++) ext = d > 0 ? Math.min(ext, cs[k].l) : Math.max(ext, cs[k].h);
    const sl = ext - d * 0.25 * atr; const R = Math.abs(c.c - sl); if (R < 0.3 * atr || R > 4 * atr) return null;
    return { dir: d, entry: c.c, sl, R, key: c.t, market: true, q: Math.min(1, Math.abs(c.c - c.o) / ((c.h - c.l) || 1e-9)) };
  }
  if (E.type === 'breakout') {
    if (e < E.look + 1) return null; let hh = -Infinity, ll = Infinity;
    for (let k = e - E.look; k < e; k++) { hh = Math.max(hh, cs[k].h); ll = Math.min(ll, cs[k].l); }
    const d = c.c > hh && cs[e - 1].c <= hh ? 1 : c.c < ll && cs[e - 1].c >= ll ? -1 : 0; if (!d) return null;
    const sl = stop(d, c.c); return { dir: d, entry: c.c, sl, R: Math.abs(c.c - sl), key: c.t, market: true, q: Math.min(1, (c.h - c.l) / (1.5 * atr)) };
  }
  if (E.type === 'reversal') {
    const r0 = RSIat(cs, e - 1, 14), r1 = RSIat(cs, e, 14);
    const d = r0 < E.rsiLo && r1 >= E.rsiLo ? 1 : r0 > E.rsiHi && r1 <= E.rsiHi ? -1 : 0; if (!d) return null;
    const sl = stop(d, c.c); return { dir: d, entry: c.c, sl, R: Math.abs(c.c - sl), key: c.t, market: true, q: d > 0 ? Math.min(1, (E.rsiLo - Math.min(r0, E.rsiLo)) / 10 + 0.3) : Math.min(1, (Math.max(r0, E.rsiHi) - E.rsiHi) / 10 + 0.3) };
  }
  return null;
}

/* Confidence 0..1 from the trend strength, 4H agreement, the entry's own quality and volume. */
export function confidence(cs, e, sig, reg, mtf) {
  const adxPart = reg && reg.adx != null ? Math.max(0, Math.min(1, (reg.adx - 15) / 25)) : 0.5;
  const mtfPart = mtf ? (mtf.ok ? 1 : 0) : 0.5;
  let v = 0, n = 0; for (let k = Math.max(0, e - 20); k < e; k++) { v += cs[k].v; n++; }
  const volPart = n && v ? Math.max(0, Math.min(1, (cs[e].v / (v / n) - 0.8) / 1.2)) : 0.5;
  const q = Math.max(0, Math.min(1, sig.q == null ? 0.5 : sig.q));
  return +(0.3 * adxPart + 0.25 * mtfPart + 0.3 * q + 0.15 * volPart).toFixed(3);
}
export const sizeMult = (spec, score) => (spec.size.conf.on ? +(spec.size.conf.min + (spec.size.conf.max - spec.size.conf.min) * score).toFixed(3) : 1);

/* Dollars lost at the stop: base risk (fixed margin x leverage, or risk $) times the confidence multiplier,
   never above ctx.maxRiskUsd (2% of capital). */
export function riskDollars(ctx, entry, sl, mult = 1) {
  let base = ctx.riskUsd || 0;
  if (ctx.marginUsd > 0 && entry > 0) base = ctx.marginUsd * (ctx.lev || 5) * Math.abs(entry - sl) / entry;
  const r = base * mult; return +Math.min(r, ctx.maxRiskUsd > 0 ? ctx.maxRiskUsd : r).toFixed(4);
}

/* ---------- the bot, bar by bar ----------
   cs: closed entry-timeframe candles oldest first; h: closed context candles (ctxTf: 15m for 1m entries, else 1h); st: saved state or null;
   ctx: {riskUsd | marginUsd+lev, maxRiskUsd, tradesToday:[{t,R}], canOpen, sym}. Returns {st, closed, events}.
   events: {k:'order'|'fill'|'partial'|'stop'|'close'|'cancel'|'halt'|'skip', t, ...} for notes, Telegram and Binance. */
export const SPEC_OPT = { fee: 0.0007, expiry: 20, warm: 140 };
/* Context (higher) timeframe for an entry timeframe: 1m entries read 15m context (like the desk's 1m · 15m preset), others 1h. */
export const ctxTf = tf => (tf === '1m' ? '15m' : '1h');
export const TF_MS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5 };
export function stepSpec(cs, h, st, spec, ctx = {}, opt = SPEC_OPT) {
  spec = normSpec(spec); const closed = [], events = [], ltfMs = TF_MS[spec.tf], htfMs = TF_MS[ctxTf(spec.tf)];
  if (!cs || cs.length < opt.warm + 10) return { st, closed, events: [{ k: 'note', text: 'not enough candles' }] };
  if (!st || !st.lastT) return { st: { lastT: cs[cs.length - 1].t, order: null, pos: null, used: [], halt: null }, closed, events: [{ k: 'note', text: 'started' }] };
  st = JSON.parse(JSON.stringify(st)); const used = new Set(st.used || []); let { order, pos } = st; let halt = st.halt || null;
  const cx = prepContext(h, spec, htfMs), feeP = opt.fee ?? 0.0007, history = [...(ctx.tradesToday || [])], X = spec.exit;
  const ser = spec.entry.type === 'pullback' ? { fast: emaSeries(cs, spec.entry.fast), slow: emaSeries(cs, spec.entry.slow) } : null;
  const ev = (k, c, o) => events.push(Object.assign({ k, t: c.t, sym: ctx.sym }, o));
  const fin = (p, px, c, why) => {
    const gross = p.realR + p.size * (px - p.entry) * p.dir / p.R, R = gross - feeP * p.entry / p.R;
    const t = { t: c.t, dir: p.dir, entry: p.entry, exit: px, sl0: p.sl0, tp: p.tp, R: +R.toFixed(4), pnl: +(R * (p.riskUsd || 0)).toFixed(2), why: p.part ? why + ' (after partial)' : why,
      opened: p.openT, conf: p.conf, mult: p.mult };
    closed.push(t); history.push({ t: c.t, R }); ev('close', c, { dir: p.dir, px, R: t.R, pnl: t.pnl, why: t.why }); return t; };
  let hi = 0;
  for (let e = opt.warm; e < cs.length; e++) {
    const c = cs[e]; if (c.t <= st.lastT) continue;
    while (hi < h.length && h[hi].t + cx.htfMs <= c.t) hi++;
    const htf = hi >= 30 ? htfContext(h, hi - 1) : { trend: 0, fvgs: [] };
    const bars = t0 => Math.round((c.t - t0) / ltfMs);
    // 1. pending order: market orders fill at this candle's open, limits when touched
    if (order && !pos) { const d = order.dir;
      let px = null;
      if (order.market) { px = c.o; if ((px - order.sl) * d <= 0) { ev('cancel', c, { why: 'gapped past the stop' }); order = null; } }
      else if (d > 0 ? c.l <= order.entry : c.h >= order.entry) px = order.entry;
      else if ((order.tp != null && (c.h - order.tp) * d >= 0) || (d > 0 ? c.l <= order.sl : c.h >= order.sl) || bars(order.t0) > opt.expiry) { ev('cancel', c, { why: 'setup expired' }); order = null; }
      if (order && px != null) {
        const R = Math.abs(px - order.sl), tp = X.rr ? px + d * X.rr * R : null;
        pos = { dir: d, entry: px, sl: order.sl, sl0: order.sl, R, tp, beLevel: order.beLevel, openT: c.t, be: false, part: false, size: 1, realR: 0, peak: px,
          conf: order.conf, mult: order.mult, riskUsd: riskDollars(ctx, px, order.sl, order.mult) };
        order = null; ev('fill', c, { dir: d, px, sl: pos.sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: pos.conf, mult: pos.mult });
        if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { fin(pos, pos.sl, c, 'Stop loss'); pos = null; }
      }
    } else if (pos) { const d = pos.dir;
      // 2. open position: stop first (conservative), then the partial, then the final target
      if (d > 0 ? c.l <= pos.sl : c.h >= pos.sl) { fin(pos, pos.sl, c, pos.trailed ? 'Trailing stop' : pos.be ? 'Break-even' : 'Stop loss'); pos = null; }
      else {
        const tp1 = pos.entry + d * X.partial.at * pos.R;
        if (X.partial.on && !pos.part && (d > 0 ? c.h >= tp1 : c.l <= tp1)) {
          const px = tp1, f = X.partial.pct / 100;
          pos.realR += f * X.partial.at; pos.size = +(1 - f).toFixed(4); pos.part = true;
          if (X.be) { const be = d > 0 ? pos.entry * 1.0004 : pos.entry * 0.9996; if ((be - pos.sl) * d > 0) { pos.sl = be; pos.be = true; } }
          ev('partial', c, { dir: d, px, pct: X.partial.pct, at: X.partial.at, sl: pos.sl });
        }
        if (pos.tp != null && (d > 0 ? c.h >= pos.tp : c.l <= pos.tp)) { fin(pos, pos.tp, c, `Take profit ${X.rr}R`); pos = null; }
        else if (X.maxBars && bars(pos.openT) >= X.maxBars) { fin(pos, c.c, c, 'Time exit'); pos = null; }
      }
    }
    // 3. after the candle closes: break-even on the leg extreme (Day Trade rule) and the ATR trail
    if (pos) { const d = pos.dir, old = pos.sl;
      pos.peak = d > 0 ? Math.max(pos.peak, c.c) : Math.min(pos.peak, c.c);
      if (X.legBe && pos.beLevel != null && !pos.be && (c.c - pos.beLevel) * d > 0) { const be = d > 0 ? pos.entry * 1.0004 : pos.entry * 0.9996; if ((be - pos.sl) * d > 0) pos.sl = be; pos.be = true; }
      const armed = X.partial.on ? pos.part : (pos.peak - pos.entry) * d >= pos.R;
      if (X.trail.on && armed) { const ns = pos.peak - d * X.trail.atr * ATR(cs, e, 14); if ((ns - pos.sl) * d > 0 && (c.c - ns) * d > 0) { pos.sl = ns; pos.trailed = true; } }
      if (pos.sl !== old) ev('stop', c, { dir: d, sl: pos.sl, why: pos.trailed ? 'trail' : 'break-even' });
    }
    // 4. new setup
    if (!pos && !order) {
      let sig = entrySignal(cs, e, cx, htf, spec, ser);
      // stops so tight that fees eat over a quarter of the risk are skipped (same rule as the Day Trade costMax)
      if (sig && feeP * sig.entry / sig.R > 0.25) sig = null;
      if (sig && !used.has(sig.key)) { used.add(sig.key);
        const d = sig.dir, dk = nyDay(c.t), td = history.filter(t => nyDay(t.t) === dk), dayR = td.reduce((s, t) => s + t.R, 0);
        let why = '';
        if (spec.side !== 'both' && (spec.side === 'long') !== (d > 0)) why = spec.side + ' only';
        const reg = spec.regime.on ? regimeAt(cx, c.t, d, spec) : null, mt = spec.mtf.on ? mtfAt(cx, c.t, d) : null;
        if (!why && reg && !reg.ok) why = reg.why; if (!why && mt && !mt.ok) why = mt.why;
        if (!why && dayR <= -spec.limits.dayLossR) { why = 'daily loss limit'; if (halt !== dk) { halt = dk; ev('halt', c, { why: `Daily loss limit hit (${dayR.toFixed(2)}R). No new trades until tomorrow (New York day).` }); } }
        if (!why && (td.filter(t => t.R < 0).length >= spec.limits.losses || td.length >= spec.limits.trades)) why = 'daily trade limit';
        if (!why && ctx.canOpen === false) why = 'bot paused';
        if (why) { if (events.length < 50) ev('skip', c, { dir: d, why }); }
        else {
          const conf = confidence(cs, e, sig, reg || regimeAt(cx, c.t, d, spec), mt || mtfAt(cx, c.t, d)), mult = sizeMult(spec, conf);
          order = { dir: d, entry: sig.entry, sl: sig.sl, tp: X.rr ? sig.entry + d * X.rr * sig.R : null, beLevel: sig.beLevel, market: sig.market, t0: c.t, conf, mult };
          ev('order', c, { dir: d, px: sig.entry, sl: sig.sl, market: sig.market, conf, mult });
        }
      }
    }
    st.lastT = c.t;
  }
  return { st: { lastT: st.lastT, order, pos, used: [...used].slice(-80), halt }, closed, events };
}

/* Whole-history backtest of one coin: the same stepper, started at the warm-up bar. */
export function backtestSpec(cs, h, spec, ctx = { riskUsd: 100 }) {
  if (!cs || cs.length < SPEC_OPT.warm + 20) return [];
  const st0 = { lastT: cs[SPEC_OPT.warm].t, order: null, pos: null, used: [], halt: null };
  return stepSpec(cs, h, st0, spec, ctx).closed;
}

/* ---------- reports ---------- */
/* trades: [{t, R, pnl, sym}] -> win rate, R, P&L, max drawdown (R), best/worst coin, profit factor. */
export function summarize(trades) {
  const n = trades.length, w = trades.filter(t => t.R > 0).length, R = trades.reduce((s, t) => s + t.R, 0), pnl = trades.reduce((s, t) => s + (+t.pnl || 0), 0);
  let eq = 0, pk = 0, dd = 0; [...trades].sort((a, b) => a.t - b.t).forEach(t => { eq += t.R; pk = Math.max(pk, eq); dd = Math.max(dd, pk - eq); });
  const gw = trades.filter(t => t.R > 0).reduce((s, t) => s + t.R, 0), gl = -trades.filter(t => t.R < 0).reduce((s, t) => s + t.R, 0);
  const by = {}; trades.forEach(t => { const k = t.sym || '?'; (by[k] = by[k] || { sym: k, n: 0, R: 0 }); by[k].n++; by[k].R += t.R; });
  const coins = Object.values(by).sort((a, b) => b.R - a.R).map(c => ({ ...c, R: +c.R.toFixed(2) }));
  return { n, wins: w, win: n ? w / n : 0, R: +R.toFixed(2), avgR: n ? +(R / n).toFixed(3) : 0, pnl: +pnl.toFixed(2), maxDD: +dd.toFixed(2), pf: gl ? +(gw / gl).toFixed(2) : gw ? Infinity : 0,
    best: coins[0] || null, worst: coins.length > 1 ? coins[coins.length - 1] : null, coins };
}
export function weeklyText(trades, now, label = 'Patronos weekly report') {
  const since = now - 7 * 864e5, wk = trades.filter(t => t.t >= since && t.t <= now), s = summarize(wk);
  const f = v => (v >= 0 ? '+' : '') + v.toFixed(2);
  const lines = [`${label} · ${new Date(since).toISOString().slice(0, 10)} → ${new Date(now).toISOString().slice(0, 10)}`];
  if (!s.n) { lines.push('No closed trades this week.'); return lines.join('\n'); }
  lines.push(`Trades: ${s.n} · Win rate: ${(s.win * 100).toFixed(0)}% (${s.wins}/${s.n})`, `Total: ${f(s.R)}R · P&L: ${s.pnl >= 0 ? '+' : '-'}$${Math.abs(s.pnl).toFixed(2)}`,
    `Max drawdown: ${s.maxDD.toFixed(2)}R · Profit factor: ${s.pf === Infinity ? '∞' : s.pf}`);
  if (s.best) lines.push(`Best coin: ${s.best.sym} ${f(s.best.R)}R (${s.best.n})`);
  if (s.worst) lines.push(`Worst coin: ${s.worst.sym} ${f(s.worst.R)}R (${s.worst.n})`);
  return lines.join('\n');
}
/* Telegram text for one bot event. */
export function eventText(ev, spec, mode = 'Paper') {
  const side = ev.dir > 0 ? 'LONG' : 'SHORT', p = v => (v == null ? '—' : (+v).toPrecision(6).replace(/\.?0+$/, ''));
  const head = `Patronos bot · ${mode} · ${ev.sym || ''}`;
  if (ev.k === 'fill') return `${head}\nOPEN ${side} @ ${p(ev.px)}\nSL ${p(ev.sl)}${ev.tp != null ? ' · TP ' + p(ev.tp) : ''}\nRisk $${(+ev.riskUsd || 0).toFixed(2)} · confidence ${Math.round((ev.conf || 0) * 100)}% (${ev.mult}x)\n${spec ? spec.name : ''}`;
  if (ev.k === 'partial') return `${head}\nTP1: ${ev.pct}% closed at ${ev.at}R (${p(ev.px)}). Stop now ${p(ev.sl)}.`;
  if (ev.k === 'close') return `${head}\n${ev.R > 0 ? 'WIN' : ev.R < 0 ? 'LOSS' : 'FLAT'} ${side} closed @ ${p(ev.px)} · ${ev.R >= 0 ? '+' : ''}${(+ev.R).toFixed(2)}R ($${(+ev.pnl || 0).toFixed(2)})\n${ev.why}`;
  if (ev.k === 'halt') return `${head}\nKILL SWITCH: ${ev.why}`;
  return null;
}

/* ---------- walk-forward ----------
   runs: {variantId: [{t, R, sym}...]} each variant's trades over the whole period (from backtestSpec).
   Rolling: choose the best variant on `train` ms of history (by total R, at least minTrades), then take only its trades in the
   next `test` ms. Out-of-sample result = all the test slices joined. */
export function walkForward(runs, start, end, train, test, minTrades = 8) {
  const folds = [], oos = [];
  for (let t0 = start; t0 + train + test <= end + 1; t0 += test) {
    const tr = [t0, t0 + train], te = [t0 + train, t0 + train + test];
    let best = null;
    for (const [id, ts] of Object.entries(runs)) { const a = ts.filter(x => x.t >= tr[0] && x.t < tr[1]); if (a.length < minTrades) continue;
      const R = a.reduce((s, x) => s + x.R, 0); if (!best || R > best.R) best = { id, R, n: a.length }; }
    const got = best ? runs[best.id].filter(x => x.t >= te[0] && x.t < te[1]) : [];
    oos.push(...got); folds.push({ train: tr, test: te, pick: best && best.id, trainR: best ? +best.R.toFixed(2) : null, trainN: best ? best.n : 0, testR: +got.reduce((s, x) => s + x.R, 0).toFixed(2), testN: got.length });
  }
  return { folds, oos, sum: summarize(oos) };
}
