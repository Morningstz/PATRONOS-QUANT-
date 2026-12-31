// The BrainAI rules (post on X, Nov 2026) on coins new on Binance. Exact numbers from the article; what Binance cannot show (holders, dev wallet, locked liquidity) is left out.
import { readFileSync, writeFileSync } from 'node:fs';
const d = JSON.parse(readFileSync(new URL('../data/new.json', import.meta.url))), COST = .003, H6 = 24; // 0.3% in and out, 6 hours
// sell half at +60%, then stop at entry; the rest at +150% or 25% under the high; stop -30%; after 6 hours still within 10% = close. Stop first when a candle touches both.
export function exit(k, i) { const p = k[i][1]; let half = false, got = 0, hi = p;
  for (let j = i; j < k.length; j++) { const [, o, h, l, c] = k[j];
    const stop = half ? Math.max(p, hi * .75) : p * .7; if (l <= stop) { const x = Math.min(o, stop) / p - 1; return { r: half ? got + x / 2 : x, j, w: half ? 'trail' : 'stop' }; }
    if (!half && h >= p * 1.6) { half = true; got = .3; } if (half && h >= p * 2.5) return { r: got + .75, j, w: 'tp2' };
    hi = Math.max(hi, h); if (!half && j - i + 1 >= H6 && Math.abs(c / p - 1) <= .1) return { r: c / p - 1, j, w: 'time' }; }
  const x = k.at(-1)[4] / p - 1; return { r: half ? got + x / 2 : x, j: k.length - 1, w: 'end' }; }
const buys = c => c[6] > c[5] - c[6], ok = (k, i) => k[i - 1][4] < 3 * k[0][1] && buys(k[i - 1]) && buys(k[i - 2]);
const hold = n => (k, i) => { const j = Math.min(k.length - 1, i + n - 1); return { r: k[j][4] / k[i][1] - 1, j, w: 'hold' }; };
function trades(pass, last, out, again) { const t = []; for (const [n, k] of Object.entries(d)) for (let i = 2; i <= last && i < k.length; i += 2) { if (!pass(k, i)) continue; const x = out(k, i); t.push({ n, a: k[i][0], z: k[x.j][0] + 9e5, r: x.r - COST, w: x.w }); if (!again) break; i = x.j + 1 - (x.j + 1) % 2 - (x.j % 2 ? 2 : 0); if (i < 2) i = 2; } return t.sort((a, b) => a.a - b.a); }
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
function sum(t) { const by = {}, y = {}; let win = 0, g = 0; for (const x of t) { by[x.w] = (by[x.w] || 0) + 1; if (x.r > 0) win++; g += x.r; const q = new Date(x.a).getUTCFullYear(); (y[q] = y[q] || []).push(x.r); }
  const s = Math.sqrt(t.reduce((a, x) => a + (x.r - g / t.length) ** 2, 0) / t.length / t.length); return { n: t.length, won: +(win / t.length).toFixed(3), avg: +(g / t.length).toFixed(4), err: +s.toFixed(4), mid: +med(t.map(x => x.r)).toFixed(4), by, years: Object.fromEntries(Object.entries(y).map(([k, v]) => [k, [v.length, +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(3)]])) }; }
// one bank, at most 3 open, no new trade on a day that is 20% down
function bank(t, size) { let b = 100, low = 100, n = 0, open = [], day = -1, start = 100; const shut = until => { open.sort((x, y) => x.z - y.z); while (open.length && open[0].z <= until) { const o = open.shift(), q = Math.floor(o.z / 864e5); if (q !== day) { day = q; start = b; } b += o.s * o.r; low = Math.min(low, b); } };
  for (const x of t) { shut(x.a); const q = Math.floor(x.a / 864e5); if (q !== day) { day = q; start = b; } if (open.length >= 3 || b < start * .8 || b <= 1) continue; const free = b - open.reduce((a, o) => a + o.s, 0), s = Math.min(free, b * size); if (s <= 0) continue; open.push({ ...x, s }); n++; } shut(Infinity); return { end: +b.toFixed(1), low: +low.toFixed(1), n }; }
const any = () => true, R = {}, sets = { firstHour: trades(ok, 4, exit), firstHourNoFilter: trades(any, 4, exit), firstHour24h: trades(ok, 4, hold(96)), twoWeeks: trades(ok, 1340, exit, true), twoWeeksNoFilter: trades(any, 1340, exit, true) };
for (const [k, t] of Object.entries(sets)) R[k] = { ...sum(t), bank: Object.fromEntries([.1, .2, .4, .8].map(s => [s, bank(t, s)])) };
R.coins = Object.keys(d).length; writeFileSync(new URL('brain.json', import.meta.url), JSON.stringify(R, null, 1)); for (const k in R) console.log(k, JSON.stringify(R[k]));
