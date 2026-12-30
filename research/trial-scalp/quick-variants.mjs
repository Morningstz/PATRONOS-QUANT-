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

import { readFileSync } from 'node:fs';
let B; const btc = () => { if (!B) { const b = readFileSync(new URL('./data/BTC-1m.bin', import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8); B = new Map(); for (let i = 0; i < f.length; i += 6) if ((f[i] + 6e4) % 3e5 === 0) B.set((f[i] + 6e4) / 3e5, f[i + 4]); } return B; };
const move = (t, m) => { const b = btc(), k = Math.floor(t / 3e5), a = b.get(k), z = b.get(k - m / 5); return a && z ? a / z - 1 : 0; };   // BTC over the last m minutes
const S = [[6, 3], [8, 4]], Q = (o, first = [[1.5, .2]]) => ({ trail: { r: 1, from: 8, keep: .3, days: 30, steps: [...first, ...S], move, ...o } }), L = (o, f = [[3, .2]]) => Q(o, f);
const any = r => (s, c, tf, i) => !zones(tf.m15, i, c.atr).some(z => (z.p - s.entry) * s.dir > 0 && (z.p - s.entry) * s.dir < r * s.R);          // any swing point counts
const lvl = r => (s, c, tf, i) => !zones(tf.m15, i, c.atr).some(z => z.n >= 2 && (z.p - s.entry) * s.dir > 0 && (z.p - s.entry) * s.dir < r * s.R); // 2 touches
const rng = (n, f) => (s, c, tf, i) => { let a = -1 / 0, b = 1 / 0; for (let k = i - n + 1; k <= i; k++) { a = Math.max(a, tf.m15[k].h); b = Math.min(b, tf.m15[k].l); } const p = (s.entry - b) / (a - b); return s.dir > 0 ? p <= 1 - f : p >= f; };  // not in the last part of the range
const bt = (m, x) => (s, c, tf, i, t) => move(t, m) * s.dir > -x;
export const ALL = { live: {}, quick: Q(),
 'q stop.3': { ...Q(), minStop: .003 }, 'q stop.4': { ...Q(), minStop: .004 }, 'q stop.5': { ...Q(), minStop: .005 }, 'live stop.4': { minStop: .004 }, 'live stop.5': { minStop: .005 },
 'q .75>-.5': Q({}, [[.75, -.5], [1.5, .2]]), 'q 1>-.5': Q({}, [[1, -.5], [1.5, .2]]), 'q 1>-.3': Q({}, [[1, -.3], [1.5, .2]]), 'live 1.5>-.5': L({}, [[1.5, -.5], [3, .2]]), 'live 2>-.5': L({}, [[2, -.5], [3, .2]]),
 'q lvl.5': { ...Q(), sr: lvl(.5) }, 'q lvl1': { ...Q(), sr: lvl(1) }, 'q any.5': { ...Q(), sr: any(.5) }, 'q any1': { ...Q(), sr: any(1) }, 'live lvl.5': { sr: lvl(.5) }, 'live lvl1': { sr: lvl(1) }, 'live any1': { sr: any(1) },
 'q day.1': { ...Q(), sr: rng(96, .1) }, 'q day.2': { ...Q(), sr: rng(96, .2) }, 'q day.3': { ...Q(), sr: rng(96, .3) }, 'live day.1': { sr: rng(96, .1) }, 'live day.2': { sr: rng(96, .2) }, 'live day.3': { sr: rng(96, .3) },
 'q btc60': { ...Q(), sr: bt(60, 0) }, 'live btc60': { sr: bt(60, 0) }, 'live btc60 .3': { sr: bt(60, .003) }, 'live btc15': { sr: bt(15, .001) },
 'q flip': Q({ flip: true }), 'live flip': L({ flip: true }), 'live btcout.5': L({ btc: .005 }), 'live btcout1': L({ btc: .01, mins: 60 }) };
Object.assign(ALL, { 'live f7': { fee: .0007 }, 'quick f7': { ...Q(), fee: .0007 }, 'q stop.5 f7': { ...Q(), minStop: .005, fee: .0007 }, 'q stop.4 f7': { ...Q(), minStop: .004, fee: .0007 }, 'q stop.3 f7': { ...Q(), minStop: .003, fee: .0007 } });
Object.assign(ALL, { 'b60 .1': { sr: bt(60, .001) }, 'b60 .2': { sr: bt(60, .002) }, 'b60 .4': { sr: bt(60, .004) }, 'b60 .5': { sr: bt(60, .005) }, 'b30 .3': { sr: bt(30, .003) }, 'b120 .3': { sr: bt(120, .003) }, 'b120 .5': { sr: bt(120, .005) }, 'b15 .2': { sr: bt(15, .002) }, 'q b60 .3': { ...Q(), sr: bt(60, .003) } });
