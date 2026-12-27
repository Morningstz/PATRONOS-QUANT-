// Does the broken trend line retest (research/trendline.mjs) hold? One net position per coin, long or short, funding 0.03% a day on longs, 0.10% cost,
// $100 lost at the stop before cost. Nearby settings, ten coins it was not chosen on, and random entries with the same exit as a control.
//   node research/fetch-1h.mjs, then node research/trendline-check.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const A = ['BTC', 'ETH', 'SOL', 'XRP'], B = ['BNB', 'DOGE', 'NEAR', 'TRX', 'ADA', 'UNI', 'LINK', 'AVAX', 'LTC', 'BCH'], MID = 1671840000000, H = 36e5;
const usd = v => (v < 0 ? '-$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const agg = (rows, ms) => {
  const out = []; let k;
  for (const [t0, o, h, l, c] of rows) { const t = Math.floor(t0 / ms) * ms; if (!k || k.t !== t) out.push(k = { t, o, h, l, c }); else { k.h = Math.max(k.h, h); k.l = Math.min(k.l, l); k.c = c; } }
  return out;
};
const m1 = s => {
  const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = [];
  for (let i = 0; i < f.length; i += 6) { const t = Math.floor(f[i] / H) * H, k = out.at(-1); if (!k || k[0] !== t) out.push([t, f[i + 1], f[i + 2], f[i + 3], f[i + 4]]); else { k[2] = Math.max(k[2], f[i + 2]); k[3] = Math.min(k[3], f[i + 3]); k[4] = f[i + 4]; } }
  return out;
};
const raw = {};
for (const s of A) raw[s] = m1(s);
for (const s of B) raw[s] = JSON.parse(readFileSync(new URL(`./data/${s}-1h.json`, import.meta.url)));

function run(cs, o, coin) {
  const { K = 3, m = 1, late = false, wait = 60, rnd = 0, cost = 0.001 } = o;
  let seed = 1 + rnd * 7919 + coin.charCodeAt(0) * 31 + coin.charCodeAt(1);
  const rand = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  const S = [1, -1].map(d => ({ d, x: cs.map(c => d > 0 ? c : { t: c.t, o: -c.o, h: -c.l, l: -c.h, c: -c.c }), lows: [], highs: [], used: -1, broke: null })), out = [];
  let atr = 0, pos = null;
  const line = (a, b, x) => a.p + (b.p - a.p) * (x - a.i) / (b.i - a.i);
  const close = (px, i, t) => {
    const p = pos, days = (i - p.i) * (cs[1].t - cs[0].t) / 864e5, g = (px - p.e) / p.R;
    out.push({ t, o: cs[p.i].t, d: p.s.d, g: 100 * g, v: 100 * (g - (cost * Math.abs(p.e) + (p.s.d > 0 ? 0.0003 * days * p.e : 0)) / p.R), size: 100 * Math.abs(p.e) / p.R }); pos = null;
  };
  for (let i = 1; i < cs.length; i++) {
    if (pos) { const c = pos.s.x[i]; if (c.o <= pos.sl) close(c.o, i, c.t); else if (c.l <= pos.sl) close(pos.sl, i, c.t); }
    else if (i > 60) for (const s of S) {
      const c = s.x[i], w = s.broke; let L = null;
      if (rnd) { if (rand() > o.rate) continue; L = c.o; }
      else { if (!w || i - w.i > wait || w.b.i === s.used) continue; L = line(w.a, w.b, i); if (!(s.x[i - 1].c > L && c.l <= L)) continue; s.used = w.b.i; }
      if (late && c.c <= L) continue;
      const e = late ? c.c : Math.min(c.o, L), sl = (late ? Math.min(c.l, L) : L) - m * atr; if (e <= sl) continue;
      pos = { s, i, e, sl, R: e - sl, top: s.highs.at(-1)?.p ?? Infinity };
      if (!late && c.l <= sl) close(sl, i, c.t);
      break;
    }
    const a = cs[i], p = cs[i - 1]; atr += (Math.max(a.h - a.l, Math.abs(a.h - p.c), Math.abs(a.l - p.c)) - atr) / Math.min(i, 14);
    for (const s of S) {
      const x = s.x, k = i - K;
      if (k > K) { let hi = true, lo = true; for (let j = k - K; j <= i; j++) if (j !== k) { if (x[j].h >= x[k].h) hi = false; if (x[j].l <= x[k].l) lo = false; } if (hi) s.highs.push({ i: k, p: x[k].h }); if (lo) s.lows.push({ i: k, p: x[k].l }); }
      if (s.highs.length > 1) { const [u, v] = s.highs.slice(-2); if (v.p < u.p && s.broke?.b !== v && x[i].c > line(u, v, i) && x[i - 1].c <= line(u, v, i - 1)) s.broke = { a: u, b: v, i }; }
    }
    if (pos) { const s = pos.s, c = s.x[i]; if (c.c > pos.top) { const w = s.lows.at(-1); if (w && w.p - 0.1 * atr > pos.sl && w.p < c.c) pos.sl = w.p - 0.1 * atr; pos.top = Math.max(pos.top, s.highs.at(-1).p); } }
  }
  return out;
}
const sum = a => a.reduce((x, t) => x + t.v, 0);
function stat(ts) {
  ts.sort((a, b) => a.t - b.t); let e = 0, pk = 0, dd = 0, row = 0, worst = 0; const mo = {};
  for (const t of ts) { e += t.v; pk = Math.max(pk, e); dd = Math.max(dd, pk - e); row = t.v < 0 ? row + 1 : 0; worst = Math.max(worst, row); const k = new Date(t.t).toISOString().slice(0, 7); mo[k] = (mo[k] || 0) + t.v; }
  const W = ts.filter(t => t.v > 0), L = ts.filter(t => t.v <= 0), top = [...ts].sort((a, b) => b.v - a.v).slice(0, 10), mv = Object.values(mo);
  return { n: ts.length, m: e / 48, dd, w: 100 * W.length / ts.length, aw: sum(W) / W.length, al: sum(L) / L.length, up: mv.filter(v => v > 0).length, of: mv.length, worst: Math.min(...mv), row: worst, notop: (e - sum(top)) / 48, long: sum(ts.filter(t => t.d > 0)) / 48, size: ts.map(t => t.size).sort((a, b) => a - b)[ts.length >> 1] };
}
const T = {}; for (const [n, h] of [['1h', 1], ['2h', 2], ['4h', 4], ['1d', 24]]) { T[n] = {}; for (const s in raw) T[n][s] = agg(raw[s], h * H); }
const groups = (tf, o) => {
  const r = {}; for (const s in raw) r[s] = run(T[tf][s], o, s);
  const g = (cs, late) => stat(cs.flatMap(s => r[s].filter(t => late ? t.t >= MID : t.t < MID)));
  return { r, a0: g(A, 0), a1: g(A, 1), b0: g(B, 0), b1: g(B, 1) };
};
const out = ['# Broken trend line, retested: does it hold?', '', 'Net $ a month with $100 at the stop. A = BTC ETH SOL XRP (seen), B = ten coins not used for choosing.', '', '| Version | A 2018-22 | A 2022-26 | B 2018-22 | B 2022-26 |', '|---|---|---|---|---|'];
const row = (n, x) => out.push(`| ${n} | ${[x.a0, x.a1, x.b0, x.b1].map(s => usd(s.m)).join(' | ')} |`);
const base = {}; for (const late of [false, true]) { base[late] = groups('4h', { late }); row(`**4h, ${late ? 'after close' : 'limit on the line'}**`, base[late]); }
let n = 0, good = 0;
for (const tf of ['1h', '2h', '4h', '1d']) for (const late of [false, true]) for (const K of [2, 3, 5]) for (const m of [0.5, 1, 2]) {
  const x = groups(tf, { late, K, m }); row(`${tf}, ${late ? 'close' : 'limit'}, swing ${K}, stop ${m} ATR`, x);
  if (tf === '4h') { n++; good += [x.a0, x.a1, x.b0, x.b1].every(s => s.m > 0); }
}
row('4h limit, waits 20 candles', groups('4h', { wait: 20 })); row('4h limit, cost 0.20%', groups('4h', { cost: 0.002 }));
const sims = []; for (let k = 1; k <= 60; k++) sims.push(groups('4h', { rnd: k, rate: 0.055 }));
const q = key => { const v = sims.map(x => x[key].m).sort((a, b) => a - b), mine = base[false][key].m; return `${usd(v[30])} (best of 60 ${usd(v[59])}, ${v.filter(z => z >= mine).length} beat it, ${sims[0][key].n} trades)`; };
out.push(`| random entries, same exit, 60 runs | ${['a0', 'a1', 'b0', 'b1'].map(q).join(' | ')} |`);
out.push('', `4h: ${good} of ${n} nearby settings positive in all four groups.`, '', '| 4h, group | trades | a month | deepest drop | won | average win / loss | months up | worst month | losses in a row | without the 10 best trades | from longs | usual position |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const late of [false, true]) for (const [k, name] of [['a0', 'A 2018-22'], ['a1', 'A 2022-26'], ['b0', 'B 2018-22'], ['b1', 'B 2022-26']]) { const s = base[late][k]; out.push(`| ${late ? 'close' : 'limit'}, ${name} | ${s.n} | ${usd(s.m)} | ${usd(-s.dd)} | ${s.w.toFixed(0)}% | ${usd(s.aw)} / ${usd(s.al)} | ${s.up} of ${s.of} | ${usd(s.worst)} | ${s.row} | ${usd(s.notop)} | ${usd(s.long)} | $${Math.round(s.size)} |`); }
out.push('', '| Coin (4h limit) | 2018-22 a month | 2022-26 a month |', '|---|---|---|');
for (const s of [...A, ...B]) { const r = base[false].r[s]; out.push(`| ${s} | ${usd(sum(r.filter(t => t.t < MID)) / 48)} | ${usd(sum(r.filter(t => t.t >= MID)) / 48)} |`); }
writeFileSync(new URL('./trendline-check-results.md', import.meta.url), out.join('\n') + '\n'); console.log(out.join('\n'));
