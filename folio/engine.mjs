// Portfolio advisor maths. Pure: closed daily candles and holdings in, numbers out.
// The same code runs in the app (folio/build.mjs injects it) and in research/portfolio-exits.mjs, so what the app shows is what was tested.
export const FEE = 0.001; // spot fee + slippage per side
export function sma(cs, n) { const o = new Array(cs.length).fill(null); let s = 0; for (let i = 0; i < cs.length; i++) { s += cs[i].c; if (i >= n) s -= cs[i - n].c; if (i >= n - 1) o[i] = s / n; } return o; }
export function atr(cs, n = 22) { const o = new Array(cs.length).fill(null); let a = 0; for (let i = 1; i < cs.length; i++) { const p = cs[i - 1].c, tr = Math.max(cs[i].h - cs[i].l, Math.abs(cs[i].h - p), Math.abs(cs[i].l - p)); if (i <= n) { a += tr / n; if (i === n) o[i] = a; } else { a = (a * (n - 1) + tr) / n; o[i] = a; } } return o; }
export const hiC = (cs, i, n) => { let m = -Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) m = Math.max(m, cs[j].c); return m; };
export const loC = (cs, i, n) => { let m = Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) m = Math.min(m, cs[j].c); return m; };
/* Each rule answers, at the close of day i: in the coin (true) or in cash (false)? It is traded at the next day's open. */
export const RULES = {
  hold: () => () => true,
  trend: cs => { const m = sma(cs, 100); return i => m[i] != null && cs[i].c > m[i]; },
  breakout: cs => { let on = false; return i => { if (!on && i >= 55 && cs[i].c >= hiC(cs, i, 55)) on = true; else if (on && cs[i].c <= loC(cs, i, 20)) on = false; return on; }; },
  trail: cs => { let on = true, top = cs[0].c; return i => { const c = cs[i].c; if (on) { top = Math.max(top, c); if (c < top * .75) on = false; } else if (c >= hiC(cs, i, 50)) { on = true; top = c; } return on; }; },
};
export const WARMUP = 100;
/* Run one rule over cs[from..to]. Money starts at 1. */
export function run(cs, rule, from = WARMUP, to = cs.length - 1, fee = FEE) {
  const want = RULES[rule](cs); let cash = 1, qty = 0, top = 1, dd = 0, trades = 0, days = 0, w = false; const curve = [];
  for (let i = 0; i < from; i++) w = want(i);
  for (let i = from; i <= to; i++) {
    const c = cs[i];
    if (w && !qty) { qty = cash * (1 - fee) / c.o; cash = 0; trades++; } else if (!w && qty) { cash = qty * c.o * (1 - fee); qty = 0; trades++; }
    const v = cash + qty * c.c; top = Math.max(top, v); dd = Math.max(dd, 1 - v / top); if (qty) days++; curve.push(v);
    w = want(i);
  }
  return { ret: cash + qty * cs[to].c - 1, dd, trades, inPct: days / (to - from + 1), curve };
}
/* Weekly buying with the same total budget, spread over the whole window. */
export function dca(cs, from = WARMUP, to = cs.length - 1, fee = FEE) {
  const n = Math.floor((to - from) / 7) + 1; let cash = 1, qty = 0, top = 1, dd = 0; const curve = [];
  for (let i = from; i <= to; i++) { if ((i - from) % 7 === 0) { const b = Math.min(cash, 1 / n); cash -= b; qty += b * (1 - fee) / cs[i].o; } const v = cash + qty * cs[i].c; top = Math.max(top, v); dd = Math.max(dd, 1 - v / top); curve.push(v); }
  return { ret: cash + qty * cs[to].c - 1, dd, trades: n, inPct: 1, curve };
}

/* ---------- the exit plan of one coin ---------- */
export const OUT_DAYS = 20;
export const IN_DAYS = 55;
export const MIN_DAYS = 60;
/* cs = closed daily candles. exit: a daily close at or under it ends the trend. back: a daily close at or over it starts a new one. */
export function plan(cs, side = 'long') {
  const n = cs.length; if (n < MIN_DAYS) return null;
  const a = atr(cs, 22)[n - 1];
  if (side === 'short') return { state: null, since: null, exit: hiC(cs, n - 1, OUT_DAYS - 1), back: null, atr: a };
  const w = RULES.breakout(cs); let on = false, since = null;
  for (let i = 0; i < n; i++) { const x = w(i); if (x !== on || i === 0) { on = x; since = i ? cs[i].t : null; } }
  return { state: on ? 'in' : 'out', since, exit: loC(cs, n - 1, OUT_DAYS - 1), back: hiC(cs, n - 1, IN_DAYS - 1), atr: a };
}
const rets = cs => { const m = new Map(); for (let i = 1; i < cs.length; i++) m.set(cs[i].t, cs[i].c / cs[i - 1].c - 1); return m; };
/* How a coin moves with BTC over the last `days` days: beta (move per 1% of BTC) and correlation. */
export function withBtc(cs, btc, days = 90) {
  const b = rets(btc), xs = [], ys = []; for (const [t, r] of [...rets(cs.slice(-days - 1))]) if (b.has(t)) { xs.push(b.get(t)); ys.push(r); }
  const n = xs.length; if (n < 30) return null; const mx = xs.reduce((a, v) => a + v, 0) / n, my = ys.reduce((a, v) => a + v, 0) / n; let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < n; i++) { xy += (xs[i] - mx) * (ys[i] - my); xx += (xs[i] - mx) ** 2; yy += (ys[i] - my) ** 2; }
  return xx && yy ? { beta: xy / xx, corr: xy / Math.sqrt(xx * yy) } : null;
}
/* Holdings in, checked portfolio out.
   h = {coin, side:'spot'|'long'|'short', qty, avg, lev, liq, margin}; px = live price per coin; D = closed daily candles per coin; cash in USD. */
export function scan(list, px, D, cash = 0) {
  const rows = [];
  for (const h of list) {
    const p = px[h.coin]; if (!(p > 0) || !(h.qty > 0)) { rows.push({ ...h, px: null }); continue; }
    const fut = h.side !== 'spot', dir = h.side === 'short' ? -1 : 1, size = h.qty * p, pnl = h.avg > 0 ? (p - h.avg) * h.qty * dir : null;
    // what the holder owns: the coin itself, or for futures the margin plus the open result
    const margin = fut ? (h.margin > 0 ? h.margin : (h.avg > 0 ? h.avg : p) * h.qty / Math.max(1, h.lev || 1)) : null, value = fut ? Math.max(0, margin + (pnl || 0)) : size;
    const cs = D[h.coin], pl = cs ? plan(cs, h.side === 'short' ? 'short' : 'long') : null, r = { ...h, px: p, size, value, pnl, pnlPct: pnl == null ? null : pnl / (fut ? margin : h.avg * h.qty), margin, plan: pl, btc: cs && D.BTC ? withBtc(cs, D.BTC) : null };
    if (pl) { r.toExit = (pl.exit / p - 1); r.broken = dir > 0 ? p <= pl.exit : p >= pl.exit; r.atExit = r.broken ? 0 : (pl.exit - p) * h.qty * dir; r.resultAtExit = h.avg > 0 ? (pl.exit - h.avg) * h.qty * dir : null;
      r.tooBig = fut && -r.atExit > value; // the loss at the exit line is more than this position is worth
      if (fut && h.liq > 0) { r.toLiq = Math.abs(h.liq / p - 1); r.liqFirst = dir > 0 ? h.liq >= pl.exit : h.liq <= pl.exit; r.liqDays = Math.abs(p - h.liq) / pl.atr; } }
    rows.push(r);
  }
  const ok = rows.filter(r => r.px), total = ok.reduce((s, r) => s + r.value, 0) + cash;
  for (const r of ok) { r.weight = total ? r.value / total : 0; r.riskPct = r.plan && total ? -Math.max(-r.value, r.atExit) / total : null; }
  ok.sort((a, b) => b.value - a.value);
  const by = {}; for (const r of ok) by[r.coin] = (by[r.coin] || 0) + r.value; const big = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  const known = ok.filter(r => r.pnl != null), drop = ok.reduce((s, r) => s + (r.side === 'short' ? -1 : 1) * r.size * Math.max(-1, -.2 * (r.coin === 'BTC' ? 1 : r.btc ? r.btc.beta : 1)), 0);
  return { rows: ok, unknown: rows.filter(r => !r.px).map(r => r.coin), total, cash, cashPct: total ? cash / total : 0, exposure: ok.reduce((s, r) => s + r.size, 0),
    pnl: known.length ? known.reduce((s, r) => s + r.pnl, 0) : null, pnlOf: known.length, top: big ? { coin: big[0], pct: big[1] / (total || 1) } : null,
    weak: ok.filter(r => r.plan && r.side !== 'short' && (r.plan.state === 'out' || r.broken)), strong: ok.filter(r => r.plan && r.plan.state === 'in' && !r.broken),
    risk: total ? ok.reduce((s, r) => s + (r.riskPct || 0), 0) : 0, btcDrop: total ? Math.max(-1, drop / total) : 0, danger: ok.filter(r => r.liqFirst || r.tooBig) };
}
/* What each rule would have done with this mix of coins (weights by value, no re-balancing). Coins need at least a year after the warm-up. */
export function compare(rows, D, maxDays = 1460) {
  const w = {}; for (const r of rows) if (r.side !== 'short') w[r.coin] = (w[r.coin] || 0) + r.size;
  const all = Object.keys(w), use = all.filter(c => D[c] && D[c].length >= WARMUP + 365), skipped = all.filter(c => !use.includes(c)); if (!use.length) return { rules: null, skipped };
  const end = Math.min(...use.map(c => D[c].at(-1).t)), from = Math.max(end - (maxDays - 1) * 864e5, ...use.map(c => D[c][WARMUP].t)), sum = use.reduce((s, c) => s + w[c], 0), rules = {}; let t = null;
  for (const k of [...Object.keys(RULES), 'dca']) {
    let tot = null;
    for (const c of use) { const cs = D[c], a = cs.findIndex(x => x.t >= from); let b = cs.length - 1; while (cs[b].t > end) b--; const r = k === 'dca' ? dca(cs, a, b) : run(cs, k, a, b);
      if (!tot) tot = new Array(r.curve.length).fill(0); if (!t) t = cs.slice(a, b + 1).map(x => x.t); for (let i = 0; i < tot.length; i++) tot[i] += w[c] / sum * (r.curve[i] ?? r.curve.at(-1)); }
    const half = Math.floor(tot.length / 2), stat = (a, b) => { let top = 0, dd = 0; const base = a ? tot[a - 1] : 1; for (let i = a; i < b; i++) { top = Math.max(top, tot[i], base); dd = Math.max(dd, 1 - tot[i] / top); } return { ret: tot[b - 1] / base - 1, dd }; };
    rules[k] = { ...stat(0, tot.length), h1: stat(0, half), h2: stat(half, tot.length), curve: tot };
  }
  return { rules, t, from, end, used: use, skipped };
}
