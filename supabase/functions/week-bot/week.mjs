// PATRONOS KEJAR 100: the learning breakout with one goal, double the money within seven days, on paper.
// The same rules as research/weekly (engine.py, pool2.py, sizing.py): signals on closed candles, a model scores each one, a hard floor under the week.
// Pure functions only: candles in, decisions out. supabase/functions/week-bot runs them. It never sends an order anywhere.
export const RULES = ['don20_volume', 'momentum_roc', 'donchian120', 'donchian20', 'don20_lively', 'keltner', 'rsi_thrust', 'strong_candle', 'don55_trend200', 'obv_breakout', 'bb_squeeze', 'macd', 'supertrend'];
export const COST = 0.0010, FUND = 0.0003, STOP_ATR = 3, M15 = 9e5, WEEK = 7 * 864e5;
const N = NaN, mk = (n, v = N) => new Float64Array(n).fill(v);
export function ewm(x, a) { const o = mk(x.length); let y = x[0]; o[0] = y; for (let i = 1; i < x.length; i++) { y = a * x[i] + (1 - a) * y; o[i] = y; } return o; }
const ema = (x, n) => ewm(x, 2 / (n + 1)), rma = (x, n) => ewm(x, 1 / n);
/* Rolling values over the last n candles, NaN until n clean values are there (as pandas does). */
export function roll(x, n, f, from = 0) { const o = mk(x.length); for (let i = Math.max(n - 1, from); i < x.length; i++) { let ok = true; for (let j = i - n + 1; j <= i; j++) if (!Number.isFinite(x[j])) { ok = false; break; } if (ok) o[i] = f(x, i - n + 1, i); } return o; }
const mean = (x, a, b) => { let s = 0; for (let i = a; i <= b; i++) s += x[i]; return s / (b - a + 1); };
const std = (x, a, b) => { const m = mean(x, a, b); let s = 0; for (let i = a; i <= b; i++) s += (x[i] - m) ** 2; return Math.sqrt(s / (b - a)); };
const max = (x, a, b) => { let m = -Infinity; for (let i = a; i <= b; i++) if (x[i] > m) m = x[i]; return m; }, min = (x, a, b) => { let m = Infinity; for (let i = a; i <= b; i++) if (x[i] < m) m = x[i]; return m; };
const quant = q => (x, a, b) => { const s = Array.from(x.slice(a, b + 1)).sort((p, r) => p - r), k = (s.length - 1) * q, f = Math.floor(k); return s[f] + (s[Math.min(f + 1, s.length - 1)] - s[f]) * (k - f); };
const shift = (x, k = 1) => { const o = mk(x.length); for (let i = k; i < x.length; i++) o[i] = x[i - k]; return o; }, map = (n, f) => { const o = mk(n); for (let i = 0; i < n; i++) o[i] = f(i); return o; };
/* Every rule on one coin and time frame. b = {t,o,h,l,c,v (dollars),tb} of CLOSED candles. sig[rule][i] is +1 / -1 on the candle where the rule first turned true.
   last = how many of the newest candles must be right (0 = all). The server only acts on the newest one, and working out the other thousand each time is what its CPU limit does not allow. */
export function signals(b, last = 0) {
  const { o, h, l, c, v, tb } = b, n = c.length, R = (x, k, f, more = 0) => roll(x, k, f, last ? n - last - more : 0), pc = map(n, i => c[Math.max(0, i - 1)]), A = rma(map(n, i => Math.max(h[i] - l[i], Math.abs(h[i] - pc[i]), Math.abs(l[i] - pc[i]))), 14), sig = {};
  const edge = (u, d) => { const s = new Int8Array(n); for (let i = 250; i < n; i++) s[i] = (u(i) && !u(i - 1) ? 1 : 0) - (d(i) && !d(i - 1) ? 1 : 0); return s; };
  const hh = k => shift(R(h, k, max)), ll = k => shift(R(l, k, min)), don = k => { const a = hh(k), z = ll(k); return [i => c[i] > a[i], i => c[i] < z[i]]; }, both = (d, u, w = u) => edge(i => d[0](i) && u(i), i => d[1](i) && w(i));
  const d20 = don(20), d55 = don(55), d120 = don(120); sig.donchian20 = edge(...d20); sig.donchian120 = edge(...d120);
  const m = R(c, 20, mean, 200), s = R(c, 20, std, 200), bw = map(n, i => s[i] / m[i]), lo5 = R(bw, 5, min), q15 = R(bw, 120, quant(.15)); sig.bb_squeeze = both(d20, i => lo5[i] <= q15[i]);
  const e20 = ema(c, 20); sig.keltner = edge(i => c[i] > e20[i] + 2 * A[i], i => c[i] < e20[i] - 2 * A[i]);
  const A10 = rma(map(n, i => Math.max(h[i] - l[i], Math.abs(h[i] - pc[i]), Math.abs(l[i] - pc[i]))), 10), st = mk(n, 1); for (let i = 1, up = 0, dn = 0; i < n; i++) { const mid = (h[i] + l[i]) / 2, u = mid + 3 * A10[i], w = mid - 3 * A10[i]; up = i === 1 || u < up || c[i - 1] > up ? u : up; dn = i === 1 || w > dn || c[i - 1] < dn ? w : dn; st[i] = c[i] > up ? 1 : c[i] < dn ? -1 : st[i - 1]; } sig.supertrend = edge(i => st[i] > 0, i => st[i] < 0);
  const e12 = ema(c, 12), e26 = ema(c, 26), mc = map(n, i => e12[i] - e26[i]), sg = ema(mc, 9); sig.macd = edge(i => mc[i] > sg[i], i => mc[i] < sg[i]);
  const dc = map(n, i => i ? c[i] - c[i - 1] : 0), gu = rma(map(n, i => Math.max(dc[i], 0)), 14), gd = rma(map(n, i => Math.max(-dc[i], 0)), 14), rs = map(n, i => 100 - 100 / (1 + gu[i] / gd[i])); sig.rsi_thrust = edge(i => rs[i] > 70, i => rs[i] < 30);
  const up = map(n, i => i ? h[i] - h[i - 1] : 0), dw = map(n, i => i ? l[i - 1] - l[i] : 0), pd = rma(map(n, i => up[i] > dw[i] && up[i] > 0 ? up[i] : 0), 14), md = rma(map(n, i => dw[i] > up[i] && dw[i] > 0 ? dw[i] : 0), 14), adx = rma(map(n, i => { const a = Math.abs(pd[i] - md[i]) / (pd[i] + md[i]) * 100; return Number.isFinite(a) ? a : 0; }), 14);
  const v96 = shift(R(v, 96, mean)), rv = map(n, i => v[i] / v96[i]); sig.don20_volume = both(d20, i => rv[i] > 2.5);
  const a200 = R(A, 200, mean), aa = map(n, i => A[i] / a200[i]); sig.don20_lively = both(d20, i => aa[i] >= 1);
  const ob = mk(n); for (let i = 0, x = 0; i < n; i++) { x += Math.sign(dc[i]) * v[i]; ob[i] = x; } const oh = shift(R(ob, 55, max)), ol = shift(R(ob, 55, min)); sig.obv_breakout = edge(i => ob[i] > oh[i] && d20[0](i), i => ob[i] < ol[i] && d20[1](i));
  const roc = map(n, i => i >= 24 ? c[i] / c[i - 24] - 1 : N), rs3 = R(roc, 300, std), rz = map(n, i => roc[i] / rs3[i]); sig.momentum_roc = edge(i => rz[i] > 2, i => rz[i] < -2);
  const tr = ema(c, 200); sig.don55_trend200 = both(d55, i => c[i] > tr[i], i => c[i] < tr[i]);
  const big = i => Math.abs(c[i] - o[i]) > .7 * (h[i] - l[i]) && h[i] - l[i] > 1.5 * A[i]; sig.strong_candle = both(d20, big);
  const w200 = R(bw, 200, mean);
  const F = (i, dir) => ({ f_ext: (c[i] - e20[i]) / A[i] * dir, f_trend: (c[i] - tr[i]) / A[i] * dir, f_roc: rz[i] * dir, f_body: (c[i] - o[i]) / (h[i] - l[i]) * dir, f_flow: (tb[i] / v[i] - .5) * dir, f_rsi: (rs[i] - 50) * dir, f_adx: adx[i], f_relvol: rv[i], f_lively: aa[i], f_width: bw[i] / w200[i], f_long: dir });
  return { sig, A, F };
}
/* Volume profile of the n candles before candle i, in rows of price (research/weekly/vp.py): each candle's volume spread evenly from its low to its high. poc = point of control, the price where most was
   traded; pos = where it sits in that range seen in the direction of the trade (1 = right at the line that breaks, 0 = the far end); climb = how far the newest half's POC moved towards that line. */
export const VP = { look: 192, rows: 24, near: .6 }; // near: a breakout has the volume behind it when the POC sits in the 40% of the range next to the line it breaks
export function profile(b, i, dir, n = VP.look, rows = VP.rows) {
  if (i < n) return null; let hi = -Infinity, lo = Infinity; for (let j = i - n; j < i; j++) { if (b.h[j] > hi) hi = b.h[j]; if (b.l[j] < lo) lo = b.l[j]; }
  const w = (hi - lo) / rows; if (!(w > 0)) return null; const p = new Float64Array(rows), q = new Float64Array(rows), row = x => Math.floor(Math.min(rows - 1, (x - lo) / w));
  for (let j = i - n; j < i; j++) { const rg = b.h[j] - b.l[j]; for (let k = row(b.l[j]), z = row(b.h[j]); k <= z; k++) { const s = rg <= 0 ? 1 : Math.max(0, Math.min(b.h[j], lo + (k + 1) * w) - Math.max(b.l[j], lo + k * w)) / rg; p[k] += b.v[j] * s; if (j >= i - Math.floor(n / 2)) q[k] += b.v[j] * s; } }
  const top = a => a.reduce((m, x, k) => (x > a[m] ? k : m), 0), x = (top(p) + .5) / rows, y = (top(q) + .5) / rows; if (!(p[top(p)] > 0)) return null;
  return { poc: lo + x * (hi - lo), pos: dir > 0 ? x : 1 - x, climb: dir > 0 ? y - x : x - y };
}
/* Value area (research/weekly/balance.py): the prices around the POC that hold 70% of the volume of the 96 candles before candle i. A close inside it = price is still in balance, a close outside = the balance is over. */
export const VA = { look: 96, rows: 24, share: .7 };
export function value(b, i, n = VA.look, rows = VA.rows) {
  if (i < n) return null; let hi = -Infinity, lo = Infinity; for (let j = i - n; j < i; j++) { if (b.h[j] > hi) hi = b.h[j]; if (b.l[j] < lo) lo = b.l[j]; }
  const w = (hi - lo) / rows; if (!(w > 0)) return null; const p = new Float64Array(rows), row = x => Math.floor(Math.min(rows - 1, (x - lo) / w)); let sum = 0;
  for (let j = i - n; j < i; j++) { const rg = b.h[j] - b.l[j]; for (let k = row(b.l[j]), z = row(b.h[j]); k <= z; k++) p[k] += b.v[j] * (rg <= 0 ? 1 : Math.max(0, Math.min(b.h[j], lo + (k + 1) * w) - Math.max(b.l[j], lo + k * w)) / rg); }
  let m = 0; for (let k = 0; k < rows; k++) { sum += p[k]; if (p[k] > p[m]) m = k; } if (!(sum > 0)) return null;
  let a = m, z = m, s = p[m]; while (s < sum * VA.share && (a > 0 || z < rows - 1)) { const up = z < rows - 1 ? p[z + 1] : -1, dn = a > 0 ? p[a - 1] : -1; if (up >= dn) s += p[++z]; else s += p[--a]; }
  return { low: lo + a * w, poc: lo + (m + .5) * w, high: lo + (z + 1) * w };
}
export const outside = (b, i, dir) => { const a = value(b, i); return !!a && (dir > 0 ? b.c[i] > a.high : b.c[i] < a.low); };
/* The signals one account may use: only its coins, with vp 'poc' only breakouts that have the volume behind them, with vp 'value' only breakouts that closed outside the value area, with box only after a sweep, a break of structure and an open gap (boxes in spec.mjs). */
export const usable = (ideas, coins, vp, box) => ideas.filter(x => x.rule === 'rejection' || x.rule === 'fakeout' ? !coins || coins.includes(x.c) : (!box || x.box === true) && (!coins || coins.includes(x.c)) && (!vp || (vp === 'value' ? x.out === true : x.pos > VP.near)));
/* "Only on the retest, once the support is surely broken, or when price fails to break the resistance" (the owner, Jan 2 2027; research/weekly/retest.py). Seen on side dir, mirrored for shorts.
   level = the line of the 20 candles before candle i, when candle i CLOSED beyond it; else null. */
export const RT = { n: 20, wait: 12, touch: .25, near: .1, ema: 200, tfs: [60, 240] };
export function level(b, i, dir) { if (i < 60) return null; let x = -Infinity; for (let j = i - RT.n; j < i; j++) x = Math.max(x, dir > 0 ? b.h[j] : -b.l[j]); return dir * b.c[i] > x ? dir * x : null; }
/* A breakout that waits (w = {t, dir, lv}, t = open time of its candle): 'go' when the newest candle is the first that came back to the line and closed beyond it again in the direction of the trade,
   'gone' when a candle closed back through the line, when that moment has passed or after 12 candles; else 'wait'. */
export function retest(b, A, w) {
  const n = b.c.length, d = w.dir, lv = d * w.lv, i = b.t.indexOf(w.t); if (i < 0) return 'gone';
  for (let k = i + 1; k < n; k++) { if (k > i + RT.wait || d * b.c[k] < lv) return 'gone'; if ((d > 0 ? b.l[k] : -b.h[k]) <= lv + RT.touch * A[k] && d * (b.c[k] - b.o[k]) > 0) return k === n - 1 ? 'go' : 'gone'; }
  return n - 1 >= i + RT.wait ? 'gone' : 'wait'; }
/* Price failed to break the line: candle i touched the 20-candle low (high for a short), closed back in front of it, for the first time in five candles, and with the trend of the 200 EMA. */
export function rejects(b, A, i, dir, trend) {
  if (i < 250 || !(trend > 0)) return false; const L = j => (dir > 0 ? b.l[j] : -b.h[j]), C = j => dir * b.c[j]; let lv = Infinity; for (let j = i - RT.n; j < i - 4; j++) lv = Math.min(lv, L(j));
  for (let j = i - 4; j < i; j++) if (!(L(j) > lv)) return false; return L(i) <= lv + RT.near * A[i] && C(i) > lv && dir * (b.c[i] - b.o[i]) > 0 && C(i - 1) > lv; }
/* The ideas of this run for an account that waits for the retest. S.wait keeps the breakouts that were good enough when they came; bars['BTC:15'] = the candles just read, with A. */
export function patient(S, ideas, bars, px, t, min, mode) {
  const out = [], left = [];
  for (const w of S.wait || []) { const b = bars[w.c + ':' + w.tf], ms = w.tf * 6e4; if (t > w.t + (RT.wait + 1) * ms) continue; if (!b) { left.push(w); continue; } const r = retest(b, b.A, w); if (r === 'wait') left.push(w); else if (r === 'go' && px[w.c] > 0) out.push({ c: w.c, dir: w.dir, tf: w.tf, rule: w.rule, p: w.p, atr: w.atr, px: px[w.c], lv: w.lv, how: 'retest' }); }
  for (const x of ideas) if (x.rule !== 'rejection' && x.rule !== 'fakeout' && x.lv != null && x.p > min) { const k = left.findIndex(w => w.c === x.c && w.tf === x.tf && w.dir === x.dir && w.t === x.t), w = { c: x.c, dir: x.dir, tf: x.tf, rule: x.rule, p: +x.p.toFixed(4), atr: x.atr, lv: x.lv, t: x.t }; if (k < 0) left.push(w); else if (w.p > left[k].p) left[k] = w; }
  S.wait = left; if (mode === 'both') for (const x of ideas) if (x.rule === 'rejection') out.push({ ...x, p: min + 1e-6, how: 'rejection' }); return out; }
/* Fake breakout of the value area (the owner, Jan 2 2027; research/weekly/fakeout.py, fakeout_own.py), on 4 hour candles. Seen on side dir = the way price goes AFTER the fake: for a long a candle closes below the value area,
   within 12 candles one closes back inside, and with wait > 0 price then comes back to that edge and a candle closes up from it before the POC is reached. Value area frozen at the break. Returns the candles on which that was complete. */
export const FK = { tf: 240, in: 12, wait: 12, touch: .25, hold: 6, back: 72 };
export function fakes(b, A, dir, wait, va = new Map()) {
  const n = b.c.length, C = j => dir * b.c[j], L = j => (dir > 0 ? b.l[j] : -b.h[j]), H = j => (dir > 0 ? b.h[j] : -b.l[j]), at = i => { if (!va.has(i)) va.set(i, value(b, i)); return va.get(i); }, out = []; let i = Math.max(250, n - FK.back);
  while (i < n) {
    const a = at(i), V = a && (dir > 0 ? a.low : -a.high), P = a && dir * a.poc, F = a && (dir > 0 ? a.high : -a.low); if (!a || !(C(i) < V && C(i - 1) >= V && C(i - 1) <= F)) { i++; continue; }
    let k = i + 1; while (k < n && k - i <= FK.in && C(k) < V) k++; if (k >= n || k - i > FK.in || C(k) >= P) { i++; continue; }
    let x = k, ok = !wait; if (wait) for (x = k + 1; x < n && x <= k + wait; x++) { if (C(x) < V || H(x) >= P) break; if (L(x) <= V + FK.touch * A[x] && dir * (b.c[x] - b.o[x]) > 0) { ok = true; break; } }
    if (ok) out.push({ i: x, lv: dir * V }); i = Math.max(Math.min(x, k + (wait || 0)), i + 1);
  } return out; }
/* What an account remembers of it: after a fake break no trade in the direction that failed for 24 hours. S.fake = { at: the 4h close last read, l: [{ c, dir: the direction that failed, t, lv }] }; seen[c] = the newest list of that coin. */
export function caught(S, seen, t) { const old = S.fake?.l || [], l = [...old.filter(x => !seen[x.c]), ...Object.values(seen).flat()].filter(x => t >= x.t && t < x.t + FK.hold * FK.tf * 6e4); S.fake = { at: Math.floor(t / (FK.tf * 6e4)) * FK.tf * 6e4, l }; return x => l.some(f => f.c === x.c && f.dir === x.dir); }
/* The trained model: gradient boosted trees, exported by research/weekly/train.py. */
export function score(M, f) { let y = M.base; const x = M.features.map(k => { const z = f[k]; return z == null || !Number.isFinite(z) ? N : Math.fround(z); });
  for (const T of M.trees) { let i = 0; for (;;) { const k = T[i]; if (k.length === 1) { y += k[0]; break; } const z = x[k[0]]; i = Number.isNaN(z) ? (k[2] ? k[3] : k[4]) : z <= k[1] ? k[3] : k[4]; } } return y; }
/* One open trade over one closed 15m candle; `turn` = the candle that closed its own time frame. Stop first, then target; then the stop may move. Returns R when it closed. */
export function manage(p, k, turn) {
  const s = p.dir, r = p.r; if (s * (k.o - p.stop) <= 0) return exit(p, k.o, k.t); if (s > 0 ? k.l <= p.stop : k.h >= p.stop) return exit(p, p.stop, k.t);
  const ext = s > 0 ? k.h : k.l; if (p.tp != null && s * (ext - p.tp) >= 0) return exit(p, p.tp, k.t); if (s * (ext - p.best) > 0) p.best = ext;
  if (turn && p.tp == null) { const g = s * (p.best - p.e) / r, x = g >= 8 ? Math.max(4, .7 * g) : g >= 6 ? 3 : g >= 3 ? .1 : null; if (x != null) { const z = p.e + s * r * x; if (s * (z - p.stop) > 0) p.stop = z; } }
  p.t = k.t; return null;
}
export const costR = (p, t) => (COST + (p.dir > 0 ? FUND * Math.max(0, t - p.t0) / 864e5 : 0)) / (p.r / p.e);
function exit(p, px, t) { return { px, t: t + M15, R: p.dir * (px - p.e) / p.r - costR(p, t) }; }
export const openR = (p, px, t) => Math.max(-1.4, p.dir * (px - p.e) / p.r - costR(p, t));
/* How much of the week's starting money the next trade may lose, all in shares of that money. The floor always holds back what every open stop could still take. */
export function stake(C, eq, open, lev, sf) { let cu = eq - C.floor - open; let r = C.mode === 'share' ? C.a * eq : C.mode === 'cushion' ? C.a * cu : C.mode === 'deadline' ? Math.min(C.a * cu, (1 + C.goal - eq) / 3.8) : C.b + C.a * Math.max(0, eq - 1); r = Math.min(r, cu / 1.15, Math.max(0, C.lev * eq - lev) * sf); return r > .002 ? r : 0; }
/* The week itself. S = saved state in dollars; one round lasts seven days and ends early at the goal or at the floor. Then the bot waits for the seven days to pass. */
export const WB = { name: 'PATRONOS KEJAR 100', start: 6431, places: 30, tfs: [15, 30, 60, 240], goal: 1,
  // chosen on the weeks of 2021-22 among the setups with 9 or more trades a day (research/weekly/often.py), as James wants many trades: 0.75% of the week's start a trade, plus a tenth of the week's profit; at most 30% down in a week; target 1:4. day = no new trade once a UTC day has lost that share, 0 = off
  cfg: { mode: 'house', a: .1, b: .0075, mx: 24, floor: .7, day: 0, goal: 1, lev: 20, rr: 4 } };
export const fresh = (usd, t) => ({ cash: usd, base: usd, first: usd, round: 1, t0: t, over: null, pos: [], rounds: [], trades: [], curve: [[t, Math.round(usd)]], seen: {}, ideas: 0, taken: 0 });
export const risked = S => S.pos.reduce((a, p) => a + p.usd * Math.max(0, p.dir * (p.e - p.stop) / p.r + costR(p, p.t0)), 0); // what every open stop could still take, in dollars
export const equity = (S, px, t) => S.cash + S.pos.reduce((a, p) => a + (p.pnl ?? p.usd * openR(p, px[p.c] ?? p.last ?? p.e, t)), 0); // p.pnl: what Binance shows (week-demo.mjs)
function close(S, p, x, why) { const usd = p.usd * x.R; S.cash += usd; S.trades.unshift({ c: p.c, dir: p.dir, tf: p.tf, rule: p.rule, e: p.e, x: x.px, t0: p.t0, t1: x.t, R: +x.R.toFixed(3), usd: +usd.toFixed(2), risk: +p.usd.toFixed(2), p: p.p, why, best: p.best }); S.trades.length = Math.min(S.trades.length, 200); return { k: 'close', ...S.trades[0] }; }
/* Closed 15m candles for the open trades: candles[c] = [{t,o,h,l,c}] */
export function advance(S, candles) { const ev = []; for (const p of [...S.pos]) for (const k of candles[p.c] || []) { if (k.t < p.t0 || k.t <= p.t) continue; const x = manage(p, k, (k.t + M15) % (p.tf * 6e4) === 0); p.last = k.c; if (x) { S.pos = S.pos.filter(q => q !== p); ev.push(close(S, p, x, p.tp != null && x.R > 0 ? 'target' : p.stop === p.stop0 ? 'stop' : 'trail')); break; } } return ev; }
export const verdict = (S, C, q, t) => { const sh = q / S.base; return sh >= 1 + C.goal ? 'goal' : sh <= C.floor + .004 ? 'floor' : t >= S.t0 + WEEK ? 'time' : null; };
export function finish(S, why, t) { S.rounds.unshift({ n: S.round, from: S.t0, to: t, a: +S.base.toFixed(2), b: +S.cash.toFixed(2), why }); S.over = why; return { k: 'end', ...S.rounds[0] }; }
/* Goal, floor or seven days: everything is closed at the price now. */
export function settle(S, C, px, t) { const q = equity(S, px, t), ev = []; if (S.over) { if (t >= S.t0 + WEEK) { S.round++; S.t0 = t; S.base = S.cash; S.over = null; ev.push({ k: 'round', n: S.round, usd: S.base }); } return ev; }
  const why = verdict(S, C, q, t); if (!why) return ev;
  for (const p of [...S.pos]) { const z = px[p.c] ?? p.last ?? p.e; ev.push(close(S, p, { px: z, t, R: openR(p, z, t) }, why)); } S.pos = []; ev.push(finish(S, why, t)); if (why === 'time') ev.push(...settle(S, C, px, t)); return ev; }
/* The loss stop of a UTC day, measured from the balance at the first look of that day. */
export function dayStop(S, C, px, t) { const d = Math.floor(t / 864e5), q = equity(S, px, t); if (S.day?.d !== d) S.day = { d, q }; return C.day > 0 && q <= S.day.q * (1 - C.day); }
/* One signal -> the trade it would become, or null when there is no room or no money for it. */
export function plan(S, C, x, px, t) { if (!(x.p > C.min) || S.pos.length >= C.mx || S.pos.some(p => p.c === x.c)) return null;
    const r = Math.max(STOP_ATR * x.atr, x.px * .0015), sf = r / x.px; if (!(sf <= .6)) return null; const q = Math.min(equity(S, px, t), S.cash) / S.base, open = risked(S) / S.base, lev = S.pos.reduce((a, p) => a + p.usd / (p.r / p.e), 0) / S.base, f = stake(C, q, open, lev, sf); if (!f) return null;
    const p = { c: x.c, dir: x.dir, tf: x.tf, rule: x.rule, ...(x.how ? { how: x.how, lv: x.lv } : {}), p: +x.p.toFixed(3), e: x.px, r, stop: x.px - x.dir * r, tp: C.rr ? x.px + x.dir * r * C.rr : null, best: x.px, t0: t, t: t - 1, last: x.px, usd: f * S.base }; p.stop0 = p.stop; return p; }
/* New signals, best score first. ideas = [{c,dir,tf,rule,p,atr,px}] where px is the open of the candle that has just begun. */
export function enter(S, C, ideas, px, t) { const ev = []; if (S.over || dayStop(S, C, px, t)) return ev; for (const x of [...ideas].sort((a, b) => b.p - a.p)) { S.ideas++; const p = plan(S, C, x, px, t); if (!p) continue; S.pos.push(p); S.taken++; ev.push({ k: 'open', ...p }); } return ev; }
