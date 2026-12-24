// Can Percoco's ideas improve the live 30m breakout (20 candles, volatility filter, stop 3 ATR, 1:4)? Each idea alone, then the ones that helped together.
//   node research/breakout-plus.mjs     (candles: 5m for 14 coins, 5mold for 4, see percoco-1h-check.mjs)
// Ideas are picked only on BTC ETH SOL XRP 2022-12 to 2026-12; 2018-12 to 2022-12 and 10 other coins only confirm.
// $200 at the stop, one position per coin, 0.10% cost. The stop counts first inside a 5m candle; swing points count once confirmed (3 candles).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { COINS, FEE, series, agg, flip, indicators, bigGaps } from './percoco-models.mjs';
import { open, RISK } from './percoco-one-coin.mjs';
import { trend } from './percoco-fixed-size.mjs';

const NEW = ['BNB', 'DOGE', 'ADA', 'LINK', 'AVAX', 'LTC', 'BCH', 'UNI', 'NEAR', 'TRX'], YR = 365.25 * 864e5, M = 6, CAP = 0.25;
const FILTER = {
  'gap: the breakout leaves a fair value gap': g => g.gap, 'strong candle: body above 1 ATR': g => g.body, 'structure: 30m highs and lows already agree': g => g.hhhl, 'structure: 4h agrees': g => g.t4, 'structure: daily agrees': g => g.t24,
  'sweep: the other side was swept first': g => g.sweep, 'EMA 20/50/200 in order': g => g.ema, 'beyond the previous day high or low': g => g.pd, 'starts from a 4h gap': g => g.big, 'not stretched: within 3 ATR of the 20 EMA': g => g.near,
};
const CHANGE = {
  'entry: limit in the middle of the gap': { entry: 'gap' }, 'entry: limit at the broken level': { entry: 'level' }, 'stop: behind the last swing': { stop: 'swing' }, 'stop: behind the gap candle': { stop: 'gap' },
  'stop to entry at 1R': { be: 1 }, 'stop to entry at 2R': { be: 2 }, 'stop to entry after the next structure break': { be: 'bos' }, 'half out at 2R': { part: 2 }, 'trail behind swings, no target': { tp: 99, trail: 1 }, 'half at 4R, trail the rest': { run: 1 },
  'target 1:3': { tp: 3 }, 'target 1:5': { tp: 5 }, 'target 1:6': { tp: 6 }, 'target 1:8': { tp: 8 },
};

function find(q, r4 = 8, r24 = 48) { // long side; shorts use the mirrored chart
  const x = indicators(q), { o, h, l, c, M: N } = q, { atr, PH, PL, nH, nL } = x, e = p => { const r = new Float64Array(N), k = 2 / (p + 1); r[0] = c[0]; for (let i = 1; i < N; i++) r[i] = c[i] * k + r[i - 1] * (1 - k); return r; }, e20 = e(20), e50 = e(50), e200 = e(200), t4 = trend(q, r4), t24 = trend(q, r24), big = bigGaps(q, r4), out = [];
  let sum = 0; for (let i = 50; i < 250; i++) sum += atr[i];
  for (let i = 250; i < N - 1; i++) {
    const avg = sum / 200; sum += atr[i] - atr[i - 200]; let H = -Infinity; for (let k = i - 20; k < i; k++) H = Math.max(H, h[k]); if (!(c[i] > H && atr[i] >= avg)) continue;
    const a = nH[i], z = nL[i], A = atr[i]; if (a < 2 || z < 3) continue; const p1 = PH[a - 2], p2 = PH[a - 1], l0 = PL[z - 3], l1 = PL[z - 2], l2 = PL[z - 1];
    let gap = null; for (let j = i; j > i - 3 && !gap; j--) if (l[j] - h[j - 2] > 0.1 * A) gap = { mid: (l[j] + h[j - 2]) / 2, sl: Math.min(l[j - 2], l[j - 1]) - 0.1 * A };
    const D = Math.floor(i / 48) * 48; let pd = -Infinity; for (let k = D - 48; k < D; k++) pd = Math.max(pd, h[k]);
    let low = Infinity; for (let k = i - 20; k <= i; k++) low = Math.min(low, l[k]); // a swing low older than the range, taken out inside it
    const old = [l0, l1, l2].filter(k => k < i - 20).map(k => l[k]);
    out.push({ b: i, px: c[i], A, level: H, gapAt: gap, swing: l[l2] - 0.1 * A, gap: !!gap, body: c[i] - o[i] > A, hhhl: h[p2] > h[p1] && l[l2] > l[l1], t4: t4(i) > 0, t24: t24(i) > 0, sweep: old.some(v => low < v), ema: e20[i] > e50[i] && e50[i] > e200[i], pd: c[i] > pd, big: !!big(i), near: c[i] - e20[i] < 3 * A });
  }
  return { sg: out, x };
}
function play(S, sg, side, v, fee = FEE, late = 0) {
  const { o, h, l, c, N, T0, ms } = S, { tp = 4, entry, stop, be, part, trail, run } = v, out = []; let free = 0;
  for (let n = 0; n < sg.length; n++) {
    const g = sg[n], d = g.d, i0 = (g.b + 1) * M + late; if (i0 < free || i0 >= N) continue; let i = i0, e = o[i];
    const want = entry === 'gap' ? g.gapAt?.mid : entry === 'level' ? g.level : null;
    if (entry) { if (want == null) continue; const p = want * d, end = Math.min(N, i0 + 20 * M, n + 1 < sg.length ? (sg[n + 1].b + 1) * M : N); for (; i < end; i++) if (d > 0 ? l[i] <= p : h[i] >= p) break; if (i >= end) continue; e = d > 0 ? Math.min(o[i], p) : Math.max(o[i], p); }
    const sl0 = stop === 'swing' ? g.swing * d : stop === 'gap' ? (g.gapAt ? g.gapAt.sl * d : NaN) : e - d * 3 * g.A, R = (e - sl0) * d, k0 = fee * e / R; if (!(R > 0) || k0 > CAP) continue;
    let sl = sl0, got = 0, left = 1, T = e + d * tp * R, k = i, done = false, half = false, ran = false, top = 0; const x = side[d].x, q = side[d].q, b0 = Math.floor(i / M);
    for (; k < N; k++) {
      if (d > 0 ? l[k] <= sl : h[k] >= sl) { got += left * ((d > 0 ? Math.min(o[k], sl) : Math.max(o[k], sl)) - e) * d / R; done = true; break; }
      const ok = !(entry && k === i);
      if (ok && part && !half && (d > 0 ? h[k] >= e + part * R : l[k] <= e - part * R)) { half = true; got += 0.5 * part; left = 0.5; }
      if (ok && !ran && (d > 0 ? h[k] >= T : l[k] <= T)) { if (run) { ran = true; got += 0.5 * tp; left = 0.5; sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e); } else { got += left * tp; done = true; break; } }
      if (ok && typeof be === 'number' && (d > 0 ? h[k] >= e + be * R : l[k] <= e - be * R)) sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e);
      if ((k + 1) % M === 0) { const b = (k + 1) / M - 1;
        if (be === 'bos' || trail) { const a = x.nH[b]; if (a && x.PH[a - 1] > b0 && q.c[b] > q.h[x.PH[a - 1]]) top = 1; if (top) sl = d > 0 ? Math.max(sl, e) : Math.min(sl, e); }
        if ((trail && top) || ran) { const p = x.pivL[b]; if (p === p && p < q.c[b]) { const s = (p - 0.1 * x.atr[b]) * d; sl = d > 0 ? Math.max(sl, s) : Math.min(sl, s); } } }
    }
    if (!done) break; out.push(T0 + i * ms, T0 + k * ms, got - k0); free = k + 1;
  }
  return Float64Array.from(out);
}
function coin({ s, src, list }) {
  const S = series(s, src, 3e5), q = agg(S, M), z = flip(q), side = { 1: { q, ...find(q) }, '-1': { q: z, ...find(z) } }, all = [...side[1].sg.map(g => ({ ...g, d: 1 })), ...side[-1].sg.map(g => ({ ...g, d: -1 }))].sort((a, b) => a.b - b.b), out = {};
  for (const [hr, hk] of [['24h', () => true], ['NY', g => open(S.T0 + (g.b + 1) * M * S.ms)]]) for (const v of list) { const sg = all.filter(g => hk(g) && v.f.every(n => FILTER[n](g))), x = Object.assign({}, ...v.c.map(n => CHANGE[n])); out[hr + '|' + v.id] = [play(S, sg, side, x), play(S, sg, side, x, 0.0014, v.c.some(n => /limit/.test(n)) ? 0 : 1)]; }
  return { out, T0: S.T0 };
}

if (!isMainThread) { if (workerData?.plus) parentPort.postMessage(coin(workerData)); }
else {
  const job = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { plus: 1, ...d } }); w.on('message', ok); w.on('error', no); });
  const load = async (l, src, list) => { const r = {}; for (let i = 0; i < l.length; i += 4) { const p = l.slice(i, i + 4), x = await Promise.all(p.map(s => job({ s, src, list }))); p.forEach((s, k) => { r[s] = x[k]; }); } return r; };
  const SETS = { pick: [COINS, '5m'], old: [COINS, '5mold'], other: [NEW, '5m'] };
  const stat = (set, id, bad = 0) => {
    const ts = Object.values(set).flatMap(x => { const a = x.out[id][bad], o = []; for (let i = 0; i < a.length; i += 3) o.push({ o: a[i], t: a[i + 1], g: a[i + 2] * RISK }); return o; }).sort((a, b) => a.t - b.t), T0 = Math.min(...Object.values(set).map(x => x.T0)); let w = 0, p = 0, dd = 0, win = 0; const y = [0, 0, 0, 0];
    for (const t of ts) { w += t.g; p = Math.max(p, w); dd = Math.max(dd, p - w); win += t.g > 0; y[Math.min(3, Math.floor((t.o - T0) / YR))] += t.g; } return { n: ts.length, net: w, dd, y, win: 100 * win / (ts.length || 1), avg: w / (ts.length || 1), pos: Object.values(set).filter(x => { let a = 0; const r = x.out[id][bad]; for (let i = 2; i < r.length; i += 3) a += r[i]; return a > 0; }).length };
  };
  const $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), cell = r => `${$(r.net)} / $${Math.round(r.dd).toLocaleString('en-US')} (${r.n})`;
  const all = async list => Object.fromEntries(await Promise.all(Object.entries(SETS).map(async ([k, [l, src]]) => [k, await load(l, src, list)]))), md = ['# Breakout plus Percoco\'s ideas', '', `$${RISK} at the stop, one position per coin, ${100 * FEE}% cost. Each cell: profit / deepest drop (trades). "Picked on" = BTC ETH SOL XRP 2022-2026; the other two were not used to choose.`];
  const one = [{ id: 'Breakout as it is', f: [], c: [] }, ...Object.keys(FILTER).map(n => ({ id: n, f: [n], c: [] })), ...Object.keys(CHANGE).map(n => ({ id: n, f: [], c: [n] }))], A = await all(one), H = ['| Version | Picked on | 2018-2022 | 10 other coins | Profit per trade, three groups | Coins with profit | Bad fills, picked on |', '|---|---|---|---|---|---|---|'];
  const line = (D, id, name) => { const r = Object.keys(SETS).map(k => stat(D[k], id)); return `| ${name} | ${r.map(cell).join(' | ')} | ${r.map(x => $(x.avg)).join(' / ')} | ${r[0].pos}/4, ${r[1].pos}/4, ${r[2].pos}/10 | ${$(stat(D.pick, id, 1).net)} |`; };
  const combos = [], good = {};
  for (const hr of ['24h', 'NY']) {
    md.push('', `## ${hr === 'NY' ? 'New York open' : '24 hours'}: one idea at a time`, '', ...H, ...one.map(v => line(A, `${hr}|${v.id}`, v.id)));
    // helped = more profit per dollar of deepest drop, and at least 80% of the profit, in the picking group only
    const b = stat(A.pick, `${hr}|Breakout as it is`), g = good[hr] = one.slice(1).filter(v => { const r = stat(A.pick, `${hr}|${v.id}`); return r.net / r.dd > b.net / b.dd && r.net > 0.8 * b.net; }).sort((x, y) => { const f = v => { const r = stat(A.pick, `${hr}|${v.id}`); return r.net / r.dd; }; return f(y) - f(x); });
    md.push('', `Helped on the picking group: ${g.map(v => v.id).join('; ') || 'none'}.`);
    for (let i = 0; i < Math.min(5, g.length); i++) for (let j = i + 1; j < Math.min(5, g.length); j++) combos.push({ hr, id: g[i].id + ' + ' + g[j].id, f: [...g[i].f, ...g[j].f], c: [...g[i].c, ...g[j].c] });
  }
  if (combos.length) { const B = await all(combos); for (const hr of ['24h', 'NY']) { const l = combos.filter(v => v.hr === hr); if (l.length) md.push('', `## ${hr === 'NY' ? 'New York open' : '24 hours'}: two ideas together`, '', ...H, ...l.map(v => line(B, `${hr}|${v.id}`, v.id))); } }
  md.push('', '## Per year', '', '| Version | Picked on | 2018-2022 | 10 other coins |', '|---|---|---|---|', ...['24h', 'NY'].flatMap(hr => ['Breakout as it is', ...good[hr].map(v => v.id)].map(id => `| ${hr} · ${id} | ${Object.keys(SETS).map(k => stat(A[k], `${hr}|${id}`).y.map($).join(' ')).join(' | ')} |`)), '');
  // the winner per coin, and how sure the difference is (weeks drawn at random, 95% range of new minus old)
  const base = 'NY|Breakout as it is', plus = 'NY|half at 4R, trail the rest', one1 = (x, id) => stat({ s: x }, id), weeks = (set, id) => { const w = {}; for (const x of Object.values(set)) { const a = x.out[id][0]; for (let i = 0; i < a.length; i += 3) { const k = Math.floor(a[i + 1] / 6048e5); w[k] = (w[k] || 0) + a[i + 2] * RISK; } } return w; };
  const sure = set => { const a = weeks(set, base), b = weeks(set, plus), k = [...new Set([...Object.keys(a), ...Object.keys(b)])], d = k.map(x => (b[x] || 0) - (a[x] || 0)), m = []; let seed = 3; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; for (let i = 0; i < 4000; i++) { let s = 0; for (let j = 0; j < d.length; j++) s += d[Math.floor(rnd() * d.length)]; m.push(s); } m.sort((x, y) => x - y); return `${$(m[100])} to ${$(m[3899])}`; };
  md.push('## New York open, half at 4R and trail the rest: per coin', '', '| Coin | 2022-2026 now | 2022-2026 new | 2018-2022 now | 2018-2022 new |', '|---|---|---|---|---|', ...COINS.map(s => `| ${s} | ${[A.pick, A.old].flatMap(D => [base, plus].map(id => cell(one1(D[s], id)))).join(' | ')} |`), '', `New minus old, 95% range: picked on ${sure(A.pick)}; 2018-2022 ${sure(A.old)}; other coins ${sure(A.other)}.`, '');
  writeFileSync(new URL('./breakout-plus-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
