// SPOT DCA BOT ETH DAN BTC: long-term spot bot, buy low in steps and sell part high. Daily and weekly candles only, no leverage, no stop.
// Pure rules, used by the 24/7 bot (supabase/functions/bot-tick), the app (what it shows) and the test (research/spot-dca.mjs).
//   Buy   every 1, 7 or 14 days, a fixed amount per coin: double within one day's range (ATR 14) of a big support, nothing that close to a big resistance.
//   Sell  25% of the coin at a big resistance, only while the price is well above the average paid (gain), at most once in 14 days. The money goes back into the buys.
//   Never spends more than the set capital plus what the sells brought in.
export const DCA = { name: 'SPOT DCA BOT ETH DAN BTC', coins: ['BTC', 'ETH'], suffix: ':DCA', key: 'spotDca', near: 1, atSupport: 2, sellPct: 25, cool: 14, min: 6, days: 1000 };
const DAY = 864e5;
export const dayOf = t => Math.floor(t / DAY);
export function normDca(v) {
  v = v && typeof v === 'object' ? v : {}; const n = (x, lo, hi, d) => (x != null && x !== '' && isFinite(+x) ? Math.max(lo, Math.min(hi, +x)) : d);
  return { on: v.on === true, pot: n(v.pot, 100, 100000, 5000), usd: n(v.usd, 10, 1000, 50), every: [1, 7, 14].includes(+v.every) ? +v.every : 7, gain: [0.3, 0.5].includes(+v.gain) ? +v.gain : 0.5 };
}
/* Big levels from closed daily candles {t,o,h,l,c}, oldest first: weekly turning points of the last 2 years (3 weeks on each side) and daily ones of the last year
   (10 days on each side). Points within 4% are one level; a single daily point is not enough. */
export function dcaView(d) {
  const n = d.length; if (n < 200) return null; const x = d[n - 1]; let atr = d[0].h - d[0].l;
  const W = [], pts = [];
  for (let i = 0; i < n; i++) { const b = d[i], p = d[i - 1]; if (p) atr += (Math.max(b.h - b.l, Math.abs(b.h - p.c), Math.abs(b.l - p.c)) - atr) / 14;
    const id = Math.floor((dayOf(b.t) + 3) / 7), w = W[W.length - 1]; if (!w || w.id !== id) W.push({ id, h: b.h, l: b.l, n: 1 }); else { w.h = Math.max(w.h, b.h); w.l = Math.min(w.l, b.l); w.n++; } }
  const turns = (a, k, w, ok) => { for (let i = k; i + k < a.length; i++) { if (!ok(a[i + k])) continue; const s = a.slice(i - k, i + k + 1); if (a[i].h === Math.max(...s.map(z => z.h))) pts.push({ p: a[i].h, w }); if (a[i].l === Math.min(...s.map(z => z.l))) pts.push({ p: a[i].l, w }); } };
  const last = dayOf(x.t); turns(W.filter(w => w.n === 7), 3, 2, w => last - (w.id * 7 + 3) < 730); turns(d, 10, 1, b => last - dayOf(b.t) < 365);
  pts.sort((a, b) => a.p - b.p); const zones = [];
  for (const a of pts) { const z = zones[zones.length - 1]; if (z && a.p / z.lo < 1.04) { z.hi = a.p; z.w += a.w; z.s += a.p * a.w; } else zones.push({ lo: a.p, hi: a.p, w: a.w, s: a.p * a.w }); }
  const L = zones.filter(z => z.w >= 2).map(z => ({ p: z.s / z.w, lo: z.lo, hi: z.hi, w: z.w })), below = L.filter(z => z.p <= x.c), above = L.filter(z => z.p > x.c), sup = below[below.length - 1] || null, res = above[0] || null;
  const avg200 = d.slice(-200).reduce((s, b) => s + b.c, 0) / 200;
  return { t: x.t, price: x.c, atr, sup, res, avg200, up: x.c > avg200, atSup: !!sup && x.c - sup.p <= DCA.near * atr, atRes: !!res && res.p - x.c <= DCA.near * atr };
}
/* One decision per coin per closed day. hold = {qty, cost} bought by this bot; cash = what is left of the capital; st = {slot, sold}: day numbers of the last buying turn and the last sell. */
export function dcaDecide(v, hold, cash, cfg, st = {}) {
  const day = dayOf(v.t), avg = hold.qty > 0 ? hold.cost / hold.qty : 0;
  if (hold.qty > 0 && v.atRes && v.price > avg * (1 + cfg.gain) && !(day - st.sold < DCA.cool) && hold.qty * v.price * DCA.sellPct / 100 >= DCA.min) return { k: 'sell', pct: DCA.sellPct, why: 'resistance' };
  if (day - st.slot < cfg.every) return { k: 'wait', why: 'schedule' };
  if (v.atRes) return { k: 'skip', why: 'resistance' };
  const usd = Math.min(cash, cfg.usd * (v.atSup ? DCA.atSupport : 1));
  return usd >= DCA.min ? { k: 'buy', usd: Math.floor(usd * 100) / 100, why: v.atSup ? 'support' : 'schedule' } : { k: 'skip', why: 'cash' };
}
export const dcaNext = (d, day, st) => ({ ...st, day, slot: d.k === 'buy' || d.k === 'skip' ? day : st.slot, sold: d.k === 'sell' ? day : st.sold });
