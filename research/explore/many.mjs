// "Every 15 minutes scan 100 markets and open 20 trades" on real candles. See README. Output: many.json
// The post does not state its rule, so five plain rules plus coin flips. Each round uses 1/20 of the money per trade.
import { readFileSync, writeFileSync } from 'node:fs';
const D = new URL('../data/', import.meta.url), { list, top, N, W, t0 } = JSON.parse(readFileSync(new URL('m15.json', D)));
const b = readFileSync(new URL('m15.bin', D)), X = new Float32Array(b.buffer, b.byteOffset, b.length / 4), C = list.length, id = Object.fromEntries(list.map((n, i) => [n, i]));
const at = (c, i, k) => X[(c * N + i) * W + k]; // 0 open 1 high 2 low 3 close 4 dollars
// last known close, running 24h dollars, 24h high/low
const DAY = 96, vs = new Float64Array(C * N); for (let c = 0; c < C; c++) { let s = 0; for (let i = 0; i < N; i++) { s += at(c, i, 4) || 0; if (i >= DAY) s -= at(c, i - DAY, 4) || 0; vs[c * N + i] = s; } }
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const RULES = {
  chase: (c, i) => at(c, i, 3) / at(c, i, 0) - 1,                       // biggest moves of the last 15 minutes, same way
  fade: (c, i) => -(at(c, i, 3) / at(c, i, 0) - 1),                     // the same moves, the other way
  trend: (c, i) => at(c, i, 3) / at(c, i - 16, 3) - 1,                  // biggest 4-hour moves, same way
  volume: (c, i) => { const m = at(c, i, 3) / at(c, i, 0) - 1; return Math.sign(m) * at(c, i, 4) / (vs[c * N + i] / DAY + 1); }, // unusual volume, way of the candle
  breakout: (c, i) => { let h = -1, l = 1e18; for (let j = i - DAY; j < i; j++) { const a = at(c, j, 1), z = at(c, j, 2); if (a > h) h = a; if (z < l) l = z; } const p = at(c, i, 3); return p > h ? p / h - 1 : p < l ? p / l - 1 : 0; }, // out of the 24-hour range
  coinflip: () => rnd() - .5 };
const COST = { taker: .0014, maker: .0004, none: 0 }, HOLD = [1, 4, 16], S = DAY + 1, out = {}; let odd = 0;
const exit = (c, i) => { for (let j = i; j > i - 20; j--) { const p = j === i ? at(c, j, 0) : at(c, j, 3); if (p > 0) return p; } return NaN; };
for (const [rule, f] of Object.entries(RULES)) {
  const R = HOLD.map(() => new Float64Array(N).fill(NaN)), cnt = new Uint8Array(N); const win = HOLD.map(() => [0, 0]);
  for (let i = S; i < N - 18; i++) { const cand = [];
    for (const n of top[Math.floor((i + 1) / DAY)] || []) { const c = id[n]; if (!(at(c, i, 3) > 0 && at(c, i - 16, 3) > 0 && at(c, i + 1, 0) > 0)) continue; const s = f(c, i); if (s && isFinite(s)) cand.push([c, s]); }
    cand.sort((a, z) => Math.abs(z[1]) - Math.abs(a[1])); const pick = cand.slice(0, 20); cnt[i] = pick.length;
    HOLD.forEach((h, k) => { let r = 0; for (const [c, s] of pick) { const a = at(c, i + 1, 0), z = exit(c, i + 1 + h); let q = z / a - 1; if (!isFinite(q) || Math.abs(q) > .8) { odd++; q = 0; } q *= Math.sign(s); r += q; win[k][0]++; if (q > COST.taker) win[k][1]++; } R[k][i] = r / 20; }); }
  out[rule] = {}; HOLD.forEach((h, k) => { let t = 0; for (let i = S; i < N - 18; i++) t += cnt[i];
    const run = (cost, a, z) => { let sum = 0; for (let o = 0; o < h; o++) { let e = 100 / h; for (let i = a + o; i < z; i += h) if (R[k][i] === R[k][i]) e *= Math.max(0, 1 + R[k][i] - cost * cnt[i] / 20); sum += e; } return sum; };
    let g = 0; for (let i = S; i < N - 18; i++) g += R[k][i]; const mid = Math.floor(N * 2 / 3), o = out[rule]['h' + h] = { trades: t, grossPerTrade: g * 20 / t, wonAfterCost: win[k][1] / win[k][0] };
    for (const [n, c] of Object.entries(COST)) o[n] = { year: run(c, S, N - 18), days30: run(c, N - 18 - 2880, N - 18), day1: 100 * Math.pow(run(c, S, N - 18) / 100, 96 / (N - 18 - S)), first8m: run(c, S, mid), last4m: run(c, mid, N - 18) };
    if (h === 1) { o.half = {}; for (const L of [1, 10, 20, 50, 125]) { let hit = 0, w = 0, ruin = 0, best = 0; const all = []; for (let i = S; i < N - 18 - 48; i++) { let e = 1, dead = 0; for (let j = 0; j < 48; j++) { e *= Math.max(0, 1 + L * (R[k][i + j] - COST.taker * cnt[i + j] / 20)); } w++; all.push(e); if (e >= 2701 / 75) hit++; if (e < .5) ruin++; if (e > best) best = e; } all.sort((a, z) => a - z); o.half['x' + L] = { windows: w, hit, halved: ruin / w, best: 75 * best, middle: 75 * all[w >> 1] }; } } });
  console.log(rule, JSON.stringify(out[rule])); }
const res = { from: new Date(t0).toISOString().slice(0, 10), to: new Date(t0 + N * 9e5).toISOString().slice(0, 10), coins: C, cost: COST, odd, rules: out };
writeFileSync(new URL('many.json', import.meta.url), JSON.stringify(res, null, 1)); console.log(res.from, res.to, 'odd', odd);
