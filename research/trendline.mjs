// Percoco's older video on trend lines: buy the third touch of a rising line, or the first retest of a broken falling line (short mirrored).
// Stop beyond the line (1 ATR14), then walked behind each new swing low once price closes beyond the last high; no target. $100 lost at the stop
// before fees, 0.10% cost, one position per coin. 15m, 1h and 4h candles from the 1m files.      node research/trendline.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { nyMinutes } from '../bot/engine.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], MID = 1671840000000, TF = { '15m': 9e5, '1h': 36e5, '4h': 144e5 }, K = 3, usd = v => (v < 0 ? '-$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const load = (s, ms) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; let k = null; for (let i = 0; i < f.length; i += 6) { const t = Math.floor(f[i] / ms) * ms; if (!k || k.t !== t) out.push(k = { t, o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4] }); else { k.h = Math.max(k.h, f[i + 2]); k.l = Math.min(k.l, f[i + 3]); k.c = f[i + 4]; } } return out; };
const flip = cs => cs.map(c => ({ t: c.t, o: -c.o, h: -c.l, l: -c.h, c: -c.c })); // a short is a long on the mirrored chart
function run(cs, kind, ny, late) { // late: enter at the next open after the touch candle closed back on the right side; else a limit order on the line
  const lows = [], highs = [], out = []; let atr = 0, pos = null, used = -1, broke = null;
  for (let i = 1; i < cs.length; i++) {
    const c = cs[i], line = (a, b, x) => a.p + (b.p - a.p) * (x - a.i) / (b.i - a.i);
    if (pos) { let px = null; if (c.o <= pos.sl) px = c.o; else if (c.l <= pos.sl) px = pos.sl;
      if (px != null) { out.push({ t: c.t, v: 100 * ((px - pos.e) - 0.001 * Math.abs(pos.e)) / pos.R, g: 100 * (px - pos.e) / pos.R }); pos = null; } }
    else if (i > 60) { let a, b, L = null, id;
      if (kind === 'touch' && lows.length > 1) { [a, b] = lows.slice(-2); if (b.p > a.p && highs.length && highs.at(-1).i > b.i) { L = line(a, b, i); id = b.i; } } // two rising lows with a high after them: this is the third touch
      if (kind === 'retest' && broke && i - broke.i <= 60) { L = line(broke.a, broke.b, i); id = broke.b.i; }
      const ok = L != null && id !== used && cs[i - 1].c > L && c.l <= L && (!ny || (m => m >= 570 && m < 960)(nyMinutes(c.t)));
      if (ok) { used = id; const e = late ? c.c : Math.min(c.o, L), sl = Math.min(late ? c.l : L, L) - atr; if (e - sl > 0 && (!late || c.c > L)) { pos = { e, sl, R: e - sl, top: highs.at(-1)?.p ?? Infinity }; if (!late && c.l <= sl) { out.push({ t: c.t, v: -100 - 0.1 * Math.abs(e) / pos.R, g: -100 }); pos = null; } } } }
    atr += (Math.max(c.h - c.l, Math.abs(c.h - cs[i - 1].c), Math.abs(c.l - cs[i - 1].c)) - atr) / Math.min(i, 14);
    const k = i - K; if (k > K) { let H = true, W = true; for (let j = k - K; j <= i; j++) if (j !== k) { if (cs[j].h >= cs[k].h) H = false; if (cs[j].l <= cs[k].l) W = false; } if (H) highs.push({ i: k, p: cs[k].h }); if (W) lows.push({ i: k, p: cs[k].l }); }
    if (highs.length > 1) { const [a, b] = highs.slice(-2); if (b.p < a.p && broke?.b !== b && c.c > line(a, b, i) && cs[i - 1].c <= line(a, b, i - 1)) broke = { a, b, i }; }
    if (pos && c.c > pos.top) { const w = lows.at(-1); if (w && w.p - 0.1 * atr > pos.sl && w.p < c.c) pos.sl = w.p - 0.1 * atr; pos.top = Math.max(pos.top, highs.at(-1).p); }
  } return out; }
const rows = []; for (const [name, ms] of Object.entries(TF)) { const data = COINS.map(s => load(s, ms)); for (const kind of ['touch', 'retest']) for (const late of [false, true]) for (const ny of name === '4h' ? [false] : [false, true]) {
  const ts = data.flatMap(cs => [cs, flip(cs)].flatMap(x => run(x, kind, ny, late))), f = q => { const a = ts.filter(q), s = k => a.reduce((x, y) => x + y[k], 0); return { net: s('v') / 48, g: s('g') / 48, n: a.length, w: 100 * a.filter(x => x.v > 0).length / a.length }; }; rows.push({ name, kind, late, ny, a: f(t => t.t < MID), b: f(t => t.t >= MID) }); } }
const md = ['# Trend lines from his older video, 8 years', '', `$100 at the stop, 0.10% cost, 4 coins, long and short. ${rows.length} versions, ${rows.filter(r => r.a.net > 0 && r.b.net > 0).length} positive in both halves.`, '', '| Candles | Setup | Entry | Hours | 2018-22 a month | 2022-26 a month | before fees | trades 22-26 | won |', '|---|---|---|---|---|---|---|---|---|', ...rows.map(r => `| ${r.name} | ${r.kind === 'touch' ? 'third touch' : 'broken line retested'} | ${r.late ? 'after the candle closes back' : 'limit on the line'} | ${r.ny ? 'New York' : '24 hours'} | ${usd(r.a.net)} | ${usd(r.b.net)} | ${usd(r.a.g)} / ${usd(r.b.g)} | ${r.b.n} | ${r.b.w.toFixed(0)}% |`), ''].join('\n');
writeFileSync(new URL('./trendline-results.md', import.meta.url), md); console.log(md);
