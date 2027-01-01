// Patronos Day Trade Trial: the owner's own trial of a top-down day trade, next to the main bot. Reads the chart from 1 day down to 1 minute.
//   1. Side: price comes back into an open 15 minute fair value gap (FVG) and no candle closes through its middle. An up gap that holds means long, a down
//      gap that holds means short, so both can happen on one day. TRIAL.dir can still ask for the 1 day and 4 hour charts to agree (until Dec 25 2026 it did).
//   2. The 1 day, 4 hour and 1 hour charts are read as information only.
//   3. Entry on 1 minute: a strong candle breaks the last swing (change of character) to that side and leaves a new FVG at the 50-61.8% pullback;
//      wait for price in the middle of that gap.
//   4. Stop outside the candles that made the gap, at least minStop away (trialRule: it follows the size). It stays there until the end (TRIAL.be false).
//   5. Take profit: all of it at 3 or 4 times the stop (strategy.trial.rr). TRIAL.exit 'levels' and be true are the older way, still used for research:
//      half at the first key level, the rest at the next one, stop to the entry price once a 1 minute candle closes beyond the move.
//      TRIAL.exit 'run' (research only, research/trial-manage.mjs): at the target half is closed and the stop goes to entry, or nothing with part 0; the rest runs
//      until its trailing stop: trail 'gap' = behind the candle that made the newest 1 minute gap, 'rsi' = out when a 15 minute candle closes with RSI(14) past 70 / 30.
//      lock: nothing is closed at the target; once a candle closes beyond it the stop goes to the target itself.
//   Since Dec 27 2026 the bot runs the fuller version (G.full, from trialRule): point 1 also takes a sweep of yesterday's high or low, the 15 minute trend has to
//   agree, the break has to be strong, and only the strongest of the coins is bought and the weakest sold (trialBest). Entry at the exact middle of the gap
//   with a limit order that waits on Binance with its stop next to it (since Dec 30 2026, bot/limit.mjs), stop a few candles wider. Half closes at rr times the stop, the rest at the next 15 minute level behind it, and the stop goes to the entry price once a
//   1 minute candle closes beyond the move.
//   Since Dec 27 2026 (12:48 WIB, the owner) the stop goes to the entry only while the trade really is in profit on Binance: ctx.live, see stepTrial.
//   With strategy.trial.trail (since Dec 27 2026, 16:34 WIB) none of point 5 applies: TRIAL.exit 'trail' has no target; once the best price was G.trail.from in profit the
//   stop keeps G.trail.keep of that best profit and follows it. Before that, once it was G.trail.lock[0] in profit, the stop goes to G.trail.lock[1] past the entry (Dec 30 2026).
//   The plan is saved with the position, so one that is already open keeps the way out it was opened with.
// Where the rules come from, and what they earned on old data: research/trial-results.md. Pure: candles + state in, new state + closed trades + events out.
import { isPiv, pivots, htfContext, nyDay, MODES, pxStrategy } from './engine.mjs';
import { TRIAL, boxes } from './spec.mjs';

const MODE = { ...MODES.percoco, fib: [.45, .72], minConf: 0, sweep: false, window: null, midEntry: true, gapStop: true, costMax: 0 };
const M15 = 9e5, H1 = 36e5, H4 = 144e5, D1 = 864e5;
/* index of the last candle of chart h that has closed at time t */
const closedAt = (h, len, t) => { let lo = 0, hi = h.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h[m].t + len <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const memo = new WeakMap(); // the higher charts change rarely, so what was read on a closed candle is kept
function read(h, i) { let m = memo.get(h); if (!m) memo.set(h, m = new Map()); if (!m.has(i)) { if (m.size > 400) m.clear(); m.set(i, htfContext(h, i)); } return m.get(i); }

/* Direction per chart at time t: 1 up, -1 down, 0 not known yet. tf: {d1, h4, h1, m15}, closed candles oldest first. */
export function trialBias(tf, t) {
  const g = (h, len) => { const i = closedAt(h, len, t); return i >= 30 ? read(h, i).trend || 0 : 0; };
  const d1 = g(tf.d1, D1), h4 = g(tf.h4, H4), h1 = g(tf.h1, H1);
  return { d1, h4, h1, day: d1 && d1 === h4 ? d1 : 0, most: Math.sign(d1 + h4 + h1) };
}
const allowed = (rule, b, d) => rule === 'none' || (rule === 'd1' ? b.d1 : rule === 'most' ? b.most : b.day) === d;

/* The two take profits, in times the stop: the first swing point on the 15 minute chart at least 2R away (else 3R), and the next
   key level behind it (the middle of an opposite 15 minute gap, or yesterday's high / low) between 4R and 10R (else 5R). */
export function trialTargets(m15, i, d, entry, R) {
  const at = p => (p - entry) * d / R, cx = read(m15, i), sw = [];
  for (let k = Math.max(2, i - 160); k <= i - 2; k++) if (isPiv(m15, k, d > 0 ? 'H' : 'L', i)) sw.push(at(d > 0 ? m15[k].h : m15[k].l));
  const a = Math.min(...sw.filter(x => x >= 2 && x <= 4)), b = Math.min(...[...cx.fvgs.filter(g => g.dir === -d).map(g => at(g.mid)), at(d > 0 ? cx.pdh ?? NaN : cx.pdl ?? NaN)].filter(x => x >= 4 && x <= 10));
  return [isFinite(a) ? a : 3, isFinite(b) ? b : 5];
}

/* The 1 minute entry (points 2 to 4 above) on the candle m1[e], or undefined. */
const setupAt = (m1, e, cx, G) => { const r = pxStrategy(m1.slice(e - 139, e + 1), 139, cx, G.mode ? { ...MODE, ...G.mode } : MODE, { rr: 4, minStop: G.minStop, anyHour: true });
  return G.mode && r.setup ? { ...r.setup, trend: r.htfTrend, cx, ext: r.ext, big: m1[e - 139 + r.brk.k].h - m1[e - 139 + r.brk.k].l >= 1.5 * r.atr && r.fvg.top - r.fvg.bot >= 0.25 * r.atr, swept: r.piv.some(p => p.t === (r.setup.dir > 0 ? 'L' : 'H') && p.k < r.extK && p.k >= r.extK - 60 && (r.ext - p.p) * r.setup.dir < 0) } : r.setup; }; // G.mode: research only

/* Which coin is the strongest and which the weakest at time t: the place of its last 15 minute close in its own range of the last 3 days.
   m15s: {coin: closed 15 minute candles}. Returns [strongest, weakest], or null while a coin is missing or short of candles. */
export function trialBest(m15s, t) {
  const at = {}, coins = Object.keys(m15s); for (const s of coins) { const h = m15s[s], i = closedAt(h, M15, t); if (i < 287 || t - h[i].t >= 2 * M15) return null; let a = -Infinity, b = Infinity; for (let k = i - 287; k <= i; k++) { a = Math.max(a, h[k].h); b = Math.min(b, h[k].l); } at[s] = (h[i].c - b) / (a - b); }
  coins.sort((a, b) => at[b] - at[a]); return coins.length > 1 ? [coins[0], coins[coins.length - 1]] : null;
}
/* Which way the coin itself went in the last 30 days at time t: 1 up, -1 down, 0 not known (too few 1 hour candles). For strategy.trial.month. */
export function trialMonth(h1, t) { const i = closedAt(h1, H1, t), k = closedAt(h1, H1, t - 30 * D1); return i < 0 || k < 0 || t - h1[i].t >= 3 * H1 ? 0 : Math.sign(h1[i].c - h1[k].c); }
/* The fuller entry on the candle m1[e]: the setup with its two targets (in times the stop), or undefined. best = trialBest at this moment. */
const EARLY = { midEntry: true, gapStop: false }; // midEntry: exactly the middle of the gap (Dec 30 2026, the owner's choice on a card: "Limit tepat di 50% FVG"); until then 10% of the gap before it
function fullSetup(m1, e, cx, G, best, sym, rr, h1) {
  if (!cx.trend || !best || best[cx.trend > 0 ? 0 : 1] !== sym || G.month && trialMonth(h1, m1[e].t + 6e4) !== cx.trend) return; // cheap checks first: only this side can trade now
  let s = setupAt(m1, e, cx, { ...G, mode: EARLY });
  if (!s) { s = setupAt(m1, e, cx, { ...G, mode: { ...EARLY, needReact: false } }); const l = s && (s.dir > 0 ? cx.pdl : cx.pdh); if (!s || !(G.often > 1) && (l == null || (s.ext - l) * s.dir > 0 || (s.entry - l) * s.dir <= 0)) return; }
  if (!s.big && !G.often || s.dir !== cx.trend) return; // G.often: strategy.trial.often in spec.mjs
  return { ...s, at: goals(cx, s, rr) };
}
const goals = (cx, s, rr) => { const next = [...cx.fvgs.filter(g => g.dir === -s.dir).map(g => g.mid), s.dir > 0 ? cx.pdh : cx.pdl].filter(x => x != null).map(x => (x - s.entry) * s.dir / s.R).filter(x => x >= rr).sort((a, b) => a - b)[0]; return [rr, +Math.max(Math.min(next ?? rr, 15), rr + 0.01).toFixed(4)]; };
/* strategy.trial.gap 15: the 15 minute candle that has just closed left a gap with the trend -> an order at its exact middle, stop just outside its three candles. Looked at for 3 minutes
   after the close, so a candle that arrives late or a run that was missed costs nothing; px = the price now, which must still be on the far side of the entry. The key keeps it to one order a gap. */
function gap15(h, i, now, px, cx, G, best, sym, rr, h1) {
  const d = cx.trend, a = h[i], b = h[i - 2]; if (!d || !best || best[d > 0 ? 0 : 1] !== sym || now - a.t - M15 > 12e4 || G.month && trialMonth(h1, now) !== d) return;
  const [top, bot] = d > 0 ? [a.l, b.h] : [b.l, a.h]; if (top - bot < 0.08 * cx.atr) return;
  const x = G.box ? boxes(h, i, d) : null; if (G.box && !(x && x.brk)) return; // G.box: only after a sweep and a break of structure, with the stop behind the sweep (boxes in spec.mjs)
  const entry = (top + bot) / 2, w = [b, h[i - 1], a], far = d > 0 ? Math.min(...w.map(c => c.l)) - 0.1 * cx.atr : Math.max(...w.map(c => c.h)) + 0.1 * cx.atr, near = (entry - far) * d < G.minStop * entry ? entry * (1 - d * G.minStop) : far, low = x ? x.lo - d * 0.1 * cx.atr : near, sl = (near - low) * d > 0 ? low : near;
  const s = { dir: d, entry, sl, R: Math.abs(entry - sl), beLevel: d > 0 ? Math.max(...w.map(c => c.h)) : Math.min(...w.map(c => c.l)), key: a.t };
  return (px - entry) * d > 0 ? { ...s, at: goals(cx, s, rr) } : undefined;
}
/* For the charts only: the 15 minute gaps on the side dir, like trialGaps. at = the time an order was prepared: only that order's gap (bot1). Without it: up to two gaps of the last 5 hours whose
   middle no candle has touched, for information; the bot takes a gap only at the moment it is new. m15: closed 15 minute candles, oldest first. */
export function trialGaps15(m15, dir, at) {
  const out = [], from = at ? closedAt(m15, M15, at) : m15.length - 1; if (from < 40 || !dir) return out;
  for (let k = from; k >= (at ? from : from - 19) && out.length < 2; k--) { const [top, bot] = dir > 0 ? [m15[k].l, m15[k - 2].h] : [m15[k - 2].l, m15[k].h], mid = (top + bot) / 2; if (top - bot < 0.08 * read(m15, k).atr) continue;
    if (at || !m15.slice(k + 1).some(c => (dir > 0 ? c.l <= mid : c.h >= mid))) out.unshift({ top, bot, mid, t: m15[k - 1].t, bot1: !!at, open: true, tf: '15m' }); }
  return out;
}

/* For the chart only, the bot itself does not use it: what the 1 minute chart still has to do before there is an entry price. dir = the side that may trade now (15 minute trend).
   {dir, px, broken}: px is the last lower high (long) or higher low (short), the same swing pxStrategy looks for. A candle closing beyond it is the turn; broken = that
   happened within the last 3 candles and only the new gap is missing. null = the swings do not form such a level now. m1: closed 1 minute candles. */
export function trialNext(m1, dir) {
  const e = m1.length - 1; if (e < 130 || !dir) return null;
  const P = pivots(m1, e - 130, e).filter(p => p.t === (dir > 0 ? 'H' : 'L')), level = b => { const a = P.filter(p => p.k <= b - 3), x = a[a.length - 1], y = a[a.length - 2]; return x && y && (y.p - x.p) * dir > 0 ? x.p : null; };
  for (let b = e; b >= e - 2; b--) { const v = level(b); if (v != null && (m1[b].c - v) * dir > 0 && (m1[b - 1].c - v) * dir <= 0) return { dir, px: v, broken: true }; }
  const v = level(e + 1); return v != null && (m1[e].c - v) * dir <= 0 ? { dir, px: v, broken: false } : null;
}

const JUDGE = { ...MODE, ...EARLY, needReact: false };
/* For the chart only: the 1 minute gaps (FVG) on the side that may trade, newest last, as {top, bot, t, bot1}. m1: closed 1 minute candles, oldest first.
   With at = the time an order was prepared: only the gap that order waits in (bot1 true). Without it: the gap of a complete setup in the last 3 candles (bot1 true, the order
   follows within a minute), else up to two gaps of the last hour that no candle has closed through (bot1 false, for information). mid = the exact middle, where the entry
   would be; open = the entry can still come: no candle has touched that middle since, or it is the bot's own gap. */
export function trialGaps(m1, dir, at) {
  let e = m1.length - 1; if (at) while (e >= 0 && m1[e].t + 6e4 > at) e--; if (e < 139 || !dir) return [];
  const w = m1.slice(e - 139, e + 1), r = pxStrategy(w, 139, { trend: dir, fvgs: [] }, JUDGE, { rr: 4, minStop: TRIAL.minStop, anyHour: true }), f = r && r.brk && r.brk.dir === dir && (at || r.setup) && r.fvg;
  const box = (top, bot, k, bot1) => { const mid = (top + bot) / 2; return { top, bot, mid, t: w[k - 1].t, bot1, open: bot1 || !w.slice(k + 1).some(c => (dir > 0 ? c.l <= mid : c.h >= mid)) }; };
  if (f) return [box(f.top, f.bot, f.k, true)]; if (at) return [];
  const out = [], atr = r ? r.atr : 0;
  for (let k = 139; k >= 80 && out.length < 2; k--) { const [top, bot] = dir > 0 ? [w[k].l, w[k - 2].h] : [w[k - 2].l, w[k].h]; if (top - bot < 0.08 * atr || top <= bot) continue; if (!w.slice(k + 1).some(c => (dir > 0 ? c.c < bot : c.c > top))) out.unshift(box(top, bot, k, false)); }
  return out;
}
/* For the chart and the checklist only: why the last break to this side in the last `mins` minutes gave no order. {t: the candle that broke, why: 'weak' (the candle was too small
   or closed far from its end), 'gap' (it left no gap), 'pull' (the gap sits at pull of the move, outside the pullback zone), 'risk' (the stop would be too close or too far)};
   why null = it did give a setup. null = no break in that time. */
export function trialMiss(m1, dir, mins = 120) {
  for (let e = m1.length - 1; e >= 139 && e >= m1.length - mins; e--) {
    const see = i => pxStrategy(m1.slice(i - 139, i + 1), 139, { trend: dir, fvgs: [] }, JUDGE, { rr: 4, minStop: TRIAL.minStop, anyHour: true }), r = see(e); if (!r?.brk || r.brk.dir !== dir) continue;
    const t = m1[e - 139 + r.brk.k].t, all = [r]; for (let i = e - 1; i >= 139 && m1[i].t >= t; i--) all.push(see(i));
    return { t, ...(all.some(x => x.setup) ? { why: null } : r.reject === 'weak break' ? { why: 'weak' } : !r.fvg ? { why: 'gap' } : !r.fibOk ? { why: 'pull', pull: r.retr } : { why: 'risk' }) };
  }
  return null;
}

/* For the charts only: the nearest support below and resistance above the price px (the last close when left out), and the last break of structure, on any time frame.
   A level = at least 2 swing points (3 candles each side) of the last 160 candles within 0.3 ATR of each other: {p: their average, n: how many, at: [{t, p}] the touches, oldest first}. bos = the last
   break (on 15 minute candles: the one the bot reads its side from): {dir, type 'BOS' (with the side before it) or 'CHoCH' (against it), level, t: the candle that closed beyond it}. cs: closed candles, oldest first. */
export function trialLevels(cs, px = cs[cs.length - 1]?.c) {
  const i = cs.length - 1; if (i < 40) return null; const cx = read(cs, i), w = 0.3 * cx.atr, P = [], out = { sup: null, res: null, bos: null };
  for (let k = Math.max(3, i - 160); k <= i - 3; k++) for (const t of ['H', 'L']) if (isPiv(cs, k, t, i, 3)) P.push({ t: cs[k].t, p: t === 'H' ? cs[k].h : cs[k].l });
  for (const q of P) { const g = P.filter(y => Math.abs(y.p - q.p) <= w), p = g.reduce((a, y) => a + y.p, 0) / g.length; if (g.length < 2) continue; const k = p < px ? 'sup' : 'res', o = out[k]; if (!o || Math.abs(p - px) < Math.abs(o.p - px)) out[k] = { p, n: g.length, at: g }; }
  const b = cx.lastBreak; if (b) out.bos = { dir: b.dir, type: b.type, level: b.level, t: cs[b.k].t };
  return out;
}

/* The position a filled order becomes: px = the fill price, riskUsd = what the first stop costs. */
export function openPos(order, px, t, riskUsd, G) {
  const d = order.dir, R = (px - order.sl) * d, [a, b] = order.at, both = G.exit === 'levels', trail = G.exit === 'trail';
  return { dir: d, entry: px, sl: order.sl, sl0: order.sl, R, tp: trail ? null : px + d * a * R, tp2: both ? px + d * b * R : null, leg: order.leg, openT: t, riskUsd, ...(trail ? { trail: G.trail } : {}) };
}

const rsis = new WeakMap(); // RSI(14) per closed 15 minute candle
function rsi(h, i) { let a = rsis.get(h); if (!a) { a = []; let u = 0, w = 0; for (let k = 1; k < h.length; k++) { const x = h[k].c - h[k - 1].c, n = Math.min(k, 14); u += (Math.max(x, 0) - u) / n; w += (Math.max(-x, 0) - w) / n; a[k] = u + w ? 100 * u / (u + w) : 50; } rsis.set(h, a); } return a[i]; }

/* m1: closed 1 minute candles; tf: closed candles {m15, h1, h4, d1}; st: saved state or null;
   ctx: {riskUsd | riskOf(entry, stop), tradesToday: [{t, R}], canOpen, slotFree, sides? (trialSides in spec.mjs), sym, rr?, now?, best?(time) for G.full, live?}. Events as in spec.mjs stepBreakout. */
/* live: the open position on Binance (liveOn in bot/sync.mjs), left out for a paper trade. Binance Demo can be 0.1% away from the candles read here, so with it the
   stop goes to Binance's own entry price plus fees, and only while the price there is already past that. pos.exBe = Binance accepted that stop: from then on
   Binance closes the trade there, and a candle that touches the entry here closes nothing while the position is still open. */
export function stepTrial(m1, tf, st, ctx = {}, G = TRIAL) {
  const closed = [], events = [], note = text => ({ st, closed, events: [{ k: 'note', text }] });
  if (!m1 || m1.length <= G.warm || !tf.m15 || tf.m15.length < 40) return note('not enough candles');
  if (!st || st.engine !== 'trial' || !st.lastT) return { ...note('started'), st: { engine: 'trial', tf: '1m', lastT: m1[m1.length - 1].t, order: null, pos: null, used: [] } };
  let { lastT, order, gone } = st, pos = st.pos ? { ...st.pos } : null; const used = [...(st.used || [])], history = [...(ctx.tradesToday || [])];
  const ev = (k, c, o) => events.push({ k, t: c.t, sym: ctx.sym, ...o });
  const shut = (c, px, why) => {
    const d = pos.dir, p = pos.took ? 0.5 : 0, R = +((p * (pos.took ? pos.took.at * pos.R : 0) + (1 - p) * (px - pos.entry) * d - G.fee * pos.entry) / pos.R).toFixed(4) + 0, pnl = +(R * pos.riskUsd).toFixed(2);
    closed.push({ t: c.t, dir: d, entry: pos.entry, exit: px, sl0: pos.sl0, tp: pos.tp2 || pos.tp, R, pnl, why, opened: pos.openT, conf: 0.5, mult: 1 }); history.push({ t: c.t, R, why });
    ev('close', c, { dir: d, px, R, pnl, why }); pos = null;
  };
  for (let e = G.warm; e < m1.length; e++) {
    const c = m1[e]; if (c.t <= lastT) continue; lastT = c.t; const now = c.t + 6e4;
    if (pos) {
      const d = pos.dir; let px = null, why = pos.be ? pos.trail ? 'Trailing stop' : 'Break-even' : 'Stop loss'; const hit = p => (d > 0 ? c.h >= p : c.l <= p), L = ctx.live, real = L?.entry ? L.entry * (1 + d * G.fee) : null, wait = L !== undefined && pos.be && pos.exBe && !L?.flat;
      if (!wait && (c.o - pos.sl) * d <= 0) px = c.o;
      else if (!wait && (d > 0 ? c.l <= pos.sl : c.h >= pos.sl)) px = pos.sl;
      else if (pos.trail) {
        const first = pos.lim && c.t <= pos.openT; pos.best = Math.max(pos.best || 0, first ? (c.c - pos.entry) * d : d > 0 ? c.h - pos.entry : pos.entry - c.l); /* first: that candle's far end can be from before the limit order filled */ const W = pos.trail, on = pos.best >= W.from * (W.r ? pos.R : pos.entry), k = W.lock;
        const step = (W.steps || []).filter(q => pos.best >= q[0] * pos.R).pop(), up = step ? step[1] * pos.R + (step[1] < 1 ? G.fee * pos.entry : 0) : 0; // strategy.trial.chase: steps in times the first risk
        const s = pos.entry + d * (W.steps ? Math.max(up, on ? pos.best * W.keep : 0) : on ? pos.best * W.keep : k ? k[1] * pos.entry : 0);
        if ((on || step || k && pos.best >= k[0] * pos.entry) && (s - pos.sl) * d > 2e-4 * pos.entry && (L === undefined || L?.entry && e === m1.length - 1)) {
          const at = L ? L.entry * s / pos.entry : s; // the same share of the profit, counted from Binance's own entry
          if ((c.c - s) * d > 0 && (!L || (L.px - at) * d > 0)) { pos.was = { sl: pos.sl, be: !!pos.be }; pos.be = true; pos.sl = s; ev('stop', c, { dir: d, sl: at, why: 'trailing' }); }
          else if ((c.c - s) * d <= 0 && !(L && pos.exBe) && (!L || (L.px - real) * d > 0)) { px = c.c; why = 'Trailing stop'; } // already back through it: out now, while that is still a profit
        }
        if (px == null && pos.trail.days && now - pos.openT >= pos.trail.days * D1) { px = c.c; why = 'Time exit'; }
      } else {
        const run = G.exit === 'run';
        if (run && G.lock && !pos.run) { if ((c.c - pos.tp) * d > 0) { pos.run = pos.be = true; pos.sl = pos.tp; } }
        else if (run && !pos.run && hit(pos.tp)) { pos.run = true; pos.be = true; if (G.part) pos.took = { pct: 50, at: +(Math.abs(pos.tp - pos.entry) / pos.R).toFixed(4) }; if ((pos.entry - pos.sl) * d > 0) pos.sl = pos.entry; }
        else if (run && pos.run) {
          if (G.trail === 'gap') { const p = m1[e - 1], q = m1[e - 2]; if (d > 0 ? c.l > q.h && p.l > pos.sl : c.h < q.l && p.h < pos.sl) pos.sl = d > 0 ? p.l : p.h; }
          else if (now % M15 === 0) { const i = closedAt(tf.m15, M15, now), x = rsi(tf.m15, i); if (d > 0 ? x >= 70 : x <= 30) { px = c.c; why = 'Trail'; } }
        }
        if (pos.tp2 && !pos.took && hit(pos.tp)) { pos.took = { pct: 50, at: +(Math.abs(pos.tp - pos.entry) / pos.R).toFixed(4) }; pos.be = true; if ((pos.entry - pos.sl) * d > 0) pos.sl = pos.entry; ev('partial', c, { dir: d, px: pos.tp, pct: 50, at: +pos.took.at.toFixed(1), sl: real ?? pos.sl, run: true }); }
        const last = pos.tp2 || pos.tp; if (!run && (!pos.tp2 || pos.took) && hit(last)) { px = last; why = `Take profit ${+(Math.abs(last - pos.entry) / pos.R).toFixed(1)}R`; }
        else if (G.be !== false && !pos.be && (c.c - pos.leg) * d > 0 && (L === undefined || real && e === m1.length - 1 && (L.px - real) * d > 0)) { const be = pos.entry * (1 + d * G.fee); if ((c.c - be) * d > 0) { pos.be = true; pos.sl = be; ev('stop', c, { dir: d, sl: real ?? be, why: 'break-even' }); } }
      }
      if (px != null) shut(c, px, why);
      continue;
    }
    const foe = !!order && !!ctx.sides?.open.includes(-order.dir), cold = foe || ctx.canOpen === false || ctx.slotFree === false || (ctx.now && ctx.now - now > G.late);
    if (order) {
      const d = order.dir, hit = d > 0 ? c.l <= order.entry : c.h >= order.entry, rest = G.limit && !order.late; // late: Binance did not take this one as a waiting order
      if (order.lim ? foe || ctx.canOpen === false || ctx.slotFree === false : hit) { // order.lim: it waits on Binance, which alone says when it filled (bot/limit.mjs)
        const px = !rest ? c.c : (c.o - order.entry) * d < 0 ? c.o : order.entry, R = (px - order.sl) * d; // without a waiting order: buys at the close of the candle that touched the price
        if (!cold && !order.lim && R >= G.minStop * px * 0.6) {
          pos = openPos(order, px, c.t, ctx.riskOf ? ctx.riskOf(px, order.sl) : ctx.riskUsd || 0, G);
          ev('fill', c, { dir: d, px, sl: pos.sl, tp: pos.tp, riskUsd: pos.riskUsd, conf: 0.5, mult: 1, ...(pos.tp2 ? { tpPart: 50, tp2: pos.tp2 } : {}) });
          if (rest && (d > 0 ? c.l <= pos.sl : c.h >= pos.sl)) shut(c, pos.sl, 'Stop loss'); // touched and stopped in one candle
        } else ev('cancel', c, { why: foe ? 'other direction open' : cold ? 'no room or paused' : 'price ran to the stop' });
        order = null; if (pos) continue;
      } else { const old = now - order.t0 > (order.wait || (G.gap ? TRIAL.wait : G.wait)) * 6e4; if (old || !G.hold && (c.c - order.leg) * d > 0 && now - order.t0 > 6e4 * 5) { gone = { dir: d, entry: order.entry, t0: order.t0, t: now, why: old ? 'time' : 'ran', ...(order.wait ? { wait: order.wait } : {}) }; order = null; } } // gone: for the charts, why the last order was taken away. G.hold: price running on does not end the wait
    }
    if (order || ctx.canOpen === false) continue;
    const p = m1[e - 1], q = m1[e - 2], r = m1[e - 3]; // cheap check first: a gap within the last candles
    if (G.gap ? now % M15 > 12e4 : !(c.l > q.h || c.h < q.l || p.l > r.h || p.h < r.l || q.l > m1[e - 4].h || q.h < m1[e - 4].l)) continue;
    const i = closedAt(tf.m15, M15, now); if (i < 40) continue; const cx = read(tf.m15, i); if (!cx.fvgs.length) continue;
    if (G.hoursOk && !G.hoursOk(now)) continue;
    const s = G.gap ? gap15(tf.m15, i, now, c.c, cx, G, ctx.best && ctx.best(now), ctx.sym, ctx.rr || 4, tf.h1) : G.full ? fullSetup(m1, e, cx, G, ctx.best && ctx.best(now), ctx.sym, ctx.rr || 4, tf.h1) : G.find ? G.find(c.t, () => setupAt(m1, e, cx, G)) : setupAt(m1, e, cx, G);
    if (!s || used.includes(s.key)) continue; used.push(s.key);
    const b = trialBias(tf, now); if (!allowed(G.dir, b, s.dir)) { ev('skip', c, { dir: s.dir, why: 'against the direction of the day' }); continue; }
    const day = nyDay(now), td = history.slice(-40).filter(t => now - t.t < 2 * D1 && nyDay(t.t) === day);
    if (td.filter(t => t.R < -0.5).length >= G.losses || td.length >= G.trades) { ev('skip', c, { dir: s.dir, why: 'daily trade limit' }); continue; }
    if (ctx.slotFree === false) { ev('skip', c, { dir: s.dir, why: 'max open positions' }); continue; }
    if (ctx.sides && (ctx.sides.open.includes(-s.dir) || !G.gap && ctx.sides.wait.includes(-s.dir))) { ev('skip', c, { dir: s.dir, why: 'other direction open' }); continue; }
    gone = null; order = { dir: s.dir, entry: s.entry, sl: s.sl, leg: s.beLevel, t0: now, at: s.at || (G.exit === 'levels' ? trialTargets(tf.m15, i, s.dir, s.entry, s.R) : [ctx.rr || 4]), ...(G.gap ? { gap: G.gap, wait: G.wait } : {}) }; // G.gap: two coins may wait on different sides for hours, the first to open takes the other's order away
    ev('order', c, { dir: s.dir, px: s.entry, sl: s.sl });
  }
  return { st: { engine: 'trial', tf: '1m', lastT, order, pos, used: used.slice(-60), ...(st.lim ? { lim: st.lim } : {}), ...(gone ? { gone } : {}) }, closed, events };
}
