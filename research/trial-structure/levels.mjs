import { isPiv } from '../bot/engine.mjs';
const memo = new WeakMap();
// swing points (3 candles each side) of the last 160 closed candles, with how many of them lie within 0.3 ATR (touches)
function zones(h, i, atr) { let m = memo.get(h); if (!m) memo.set(h, m = new Map()); if (m.has(i)) return m.get(i); if (m.size > 300) m.clear(); const p = []; for (let k = Math.max(3, i - 160); k <= i - 3; k++) for (const t of ['H', 'L']) if (isPiv(h, k, t, i, 3)) p.push(t === 'H' ? h[k].h : h[k].l); const z = p.map(x => ({ p: x, n: p.filter(y => Math.abs(y - x) <= 0.3 * atr).length })); m.set(i, z); return z; }
const at = (h, len, t) => { let lo = 0, hi = h.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h[m].t + len <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
const A = (h, i) => { let s = 0; for (let k = i - 13; k <= i; k++) s += h[k].h - h[k].l; return s / 14; };
const bos = (s, c) => c.lastBreak?.type === 'BOS', fresh = n => (s, c, tf, i) => c.lastBreak && i - c.lastBreak.k <= n;
const near = (s, p, a) => { const lo = Math.min(s.ext, s.entry) - 0.3 * a, hi = Math.max(s.ext, s.entry) + 0.3 * a; return p >= lo && p <= hi; };
const flip = (s, c) => !!c.lastBreak && near(s, c.lastBreak.level, c.atr);                                   // the pullback comes back to the 15m level that broke: old resistance as support
const zone = n => (s, c, tf, i) => zones(tf.m15, i, c.atr).some(z => z.n >= n && near(s, z.p, c.atr));          // the pullback ends at a level with n touches
const zone1h = n => (s, c, tf, i, t) => { const k = at(tf.h1, 36e5, t); if (k < 170) return false; const a = A(tf.h1, k); return zones(tf.h1, k, a).some(z => z.n >= n && near(s, z.p, a)); };
const clear = r => (s, c, tf, i) => !zones(tf.m15, i, c.atr).some(z => z.n >= 2 && (z.p - s.entry) * s.dir > 0.3 * c.atr && (z.p - s.entry) * s.dir < r * s.R); // no level in the way before r times the stop
const not = f => (...a) => !f(...a), both = (f, g) => (...a) => f(...a) && g(...a), W = { ote: false, fib: [.3, .8] };
export const ALL = { live: {}, 'BOS only': { sr: bos }, 'CHoCH only': { sr: not(bos) }, 'break in last 2h': { sr: fresh(8) }, 'break in last 1h': { sr: fresh(4) }, 'break in last 1.5h': { sr: fresh(6) }, 'break in last 3h': { sr: fresh(12) }, 'break in last 4h': { sr: fresh(16) }, 'break in last 8h': { sr: fresh(32) }, 'flip retest': { sr: flip }, 'no flip retest': { sr: not(flip) }, 'at 2-touch level': { sr: zone(2) }, 'at 3-touch level': { sr: zone(3) }, 'at no 2-touch level': { sr: not(zone(2)) }, 'at 1h 2-touch level': { sr: zone1h(2) }, 'free road 1R': { sr: clear(1) }, 'free road 2R': { sr: clear(2) }, 'BOS + 2-touch': { sr: both(bos, zone(2)) },
  'live + wide pullback at flip': { xt: W, xs: flip }, 'live + wide pullback at 3-touch': { xt: W, xs: zone(3) }, 'live + wide pullback after BOS': { xt: W, xs: bos }, 'live + weak break at flip': { xt: { disp: false }, xs: flip } };
