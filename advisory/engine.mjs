// Advisory forecast engine. Pure: closed 1h candles in, forecast out. The same code trains the model
// (research/advisory-model.mjs) and runs in the desk (advisory/build.mjs injects it), so both see identical features.
//   range: where price should close 4h / 24h from now (50% and 80% bands), from recent volatility and hour of day
//   lean:  up/down over 4h, shown only when the model is unusually sure; otherwise "no clear direction"
export const HOUR = 36e5, WARM = 760;
export const FEATS = ['r1', 'r4', 'r12', 'r24', 'r72', 'r168', 'rsi', 'e20', 'e50', 'e200', 'p24', 'p168', 'tb4', 'tb24', 'vz', 'vr', 'hs', 'hc', 'b4', 'b24'];
const clip = (x, a) => Math.max(-a, Math.min(a, x));
/* Per-bar series for one coin. cs = closed 1h candles, oldest first. */
export function series(cs) {
  const n = cs.length, z = () => new Float64Array(n + 1), S2 = z(), UP = z(), DN = z(), V = z(), TB = z(), lc = new Float64Array(n);
  const E = { 20: new Float64Array(n), 50: new Float64Array(n), 200: new Float64Array(n) }, e = { 20: cs[0].c, 50: cs[0].c, 200: cs[0].c };
  for (let i = 0; i < n; i++) { const c = cs[i]; lc[i] = Math.log(c.c); const r = i ? lc[i] - lc[i - 1] : 0;
    S2[i + 1] = S2[i] + r * r; UP[i + 1] = UP[i] + Math.max(r, 0); DN[i + 1] = DN[i] + Math.max(-r, 0); V[i + 1] = V[i] + c.v; TB[i + 1] = TB[i] + (c.tb || 0);
    for (const k of [20, 50, 200]) { const a = 2 / (k + 1); e[k] = c.c * a + e[k] * (1 - a); E[k][i] = Math.log(e[k]); } }
  return { cs, n, lc, S2, UP, DN, V, TB, E };
}
const sum = (A, i, k) => A[i + 1] - A[i + 1 - k];
const sig = (s, i, k) => Math.sqrt(sum(s.S2, i, k) / k) || 1e-6;
const ret = (s, i, k) => clip((s.lc[i] - s.lc[i - k]) / (sig(s, i, 168) * Math.sqrt(k)), 4);
/* Direction features at bar i. btc/bi = the BTC series and its bar with the same time. */
export function features(s, i, btc, bi) {
  const c = s.cs[i], sg = sig(s, i, 168), pos = k => { let h = -Infinity, l = Infinity; for (let j = i - k + 1; j <= i; j++) { h = Math.max(h, s.cs[j].h); l = Math.min(l, s.cs[j].l); } return (c.c - l) / (h - l || 1e-9) - .5; };
  const u = sum(s.UP, i, 14), d = sum(s.DN, i, 14), hr = (c.t / HOUR) % 24, tb = k => 10 * (sum(s.TB, i, k) / (sum(s.V, i, k) || 1e-9) - .5);
  return [ret(s, i, 1), ret(s, i, 4), ret(s, i, 12), ret(s, i, 24), ret(s, i, 72), ret(s, i, 168), u / (u + d + 1e-12) - .5,
    ...[20, 50, 200].map(k => clip((s.lc[i] - s.E[k][i]) / (sg * Math.sqrt(k)), 4)), pos(24), pos(168), tb(4), tb(24),
    clip(Math.log(sum(s.V, i, 24) / 24 / (sum(s.V, i, 168) / 168 || 1e-9) || 1e-9), 2), clip(Math.log(sig(s, i, 24) / sg), 2),
    Math.sin(hr * Math.PI / 12), Math.cos(hr * Math.PI / 12), ret(btc, bi, 4), ret(btc, bi, 24)];
}
/* Volatility features at bar i (log variance over 4h, 1d, 1w, 30d, plus hour of day and weekend). */
export function volFeatures(s, i) {
  const t = s.cs[i].t, hr = (t / HOUR) % 24, wd = (Math.floor(t / 864e5) + 4) % 7, lv = k => Math.log(sum(s.S2, i, k) / k + 1e-10);
  return [1, lv(4), lv(24), lv(168), lv(720), Math.sin(hr * Math.PI / 12), Math.cos(hr * Math.PI / 12), Math.sin(hr * Math.PI / 6), Math.cos(hr * Math.PI / 6), wd === 0 || wd === 6 ? 1 : 0];
}
const dot = (a, b) => { let r = 0; for (let k = 0; k < a.length; k++) r += a[k] * b[k]; return r; };
/* Expected size of the move over h hours, as a log-return standard deviation. */
export const sigmaAt = (s, i, model, h) => Math.sqrt(Math.exp(dot(model.range[h].w, volFeatures(s, i))) * h);
export function probUp(x, model) { const m = model.lean; let z = m.b; for (let k = 0; k < x.length; k++) z += m.w[k] * (x[k] - m.mu[k]) / m.sd[k]; return 1 / (1 + Math.exp(-z)); }
/* The forecast made at the close of bar i. */
export function forecastAt(s, i, btc, bi, model) {
  if (i < WARM || bi < WARM) return null;
  const px = s.cs[i].c, t = s.cs[i].t + HOUR, out = { t, px, range: {} };
  for (const h of Object.keys(model.range)) { const m = model.range[h], sd = sigmaAt(s, i, model, +h);
    out.range[h] = { sd, lo50: px * Math.exp(-m.k50 * sd), hi50: px * Math.exp(m.k50 * sd), lo80: px * Math.exp(-m.k80 * sd), hi80: px * Math.exp(m.k80 * sd) }; }
  const p = probUp(features(s, i, btc, bi), model); out.p = p; out.lean = Math.abs(p - .5) >= model.lean.min ? (p > .5 ? 1 : -1) : 0;
  return out;
}
/* Replays the forecasts of the last `days` days on real candles and scores them. */
export function trackRecord(s, btc, model, days = 30) {
  const at = new Map(btc.cs.map((c, i) => [c.t, i])), r = { range: {}, lean: { n: 0, hit: 0 }, dots: [] };
  for (const h of Object.keys(model.range)) r.range[h] = { n: 0, in50: 0, in80: 0 };
  const from = Math.max(WARM, s.n - 1 - days * 24);
  for (let i = from; i < s.n - 4; i++) { const bi = at.get(s.cs[i].t); if (bi == null) continue; const f = forecastAt(s, i, btc, bi, model); if (!f) continue;
    for (const h of Object.keys(model.range)) { if (i + +h >= s.n) continue; const c = s.cs[i + +h].c, q = f.range[h], g = r.range[h]; g.n++; if (c >= q.lo50 && c <= q.hi50) g.in50++; if (c >= q.lo80 && c <= q.hi80) g.in80++; }
    if (f.lean) { r.lean.n++; if ((s.cs[i + 4].c > f.px) === (f.lean > 0)) r.lean.hit++; }
    if ((s.cs[i].t / HOUR + 1) % 4 === 0) { const q = f.range[4], c = s.cs[i + 4].c; r.dots.push({ t: f.t, lo: q.lo80, hi: q.hi80, c, ok: c >= q.lo80 && c <= q.hi80 }); } }
  return r;
}
/* Trade maths: win rate a target of rr needs just to pay for losses and fees. */
export function breakEven(entry, stop, rr, fee = .0007) { const cost = fee * entry / Math.abs(entry - stop); return { cost, need: Math.min(1, (1 + cost) / (1 + rr)) }; }
/* Did price reach the target or the stop first? candles after the review, stop first when both are in one candle. null = still open. */
export function resolve(cs, rec) { const d = rec.side === 'long' ? 1 : -1; let filled = false;
  for (const c of cs) { if (c.t <= rec.t) continue;
    let now = false; if (!filled) { if (d > 0 ? c.l <= rec.entry : c.h >= rec.entry) filled = now = true; else if (d > 0 ? c.h >= rec.tp : c.l <= rec.tp) return 'missed'; else continue; }
    if (d > 0 ? c.l <= rec.sl : c.h >= rec.sl) return 'loss'; if (!now && (d > 0 ? c.h >= rec.tp : c.l <= rec.tp)) return 'win'; }
  return null; }
