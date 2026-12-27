// Trailing stops on the entries of the Day Trade Trial (the live rules, TRIAL_FULL, $200 x 100, at most $100 lost), 8 years of 1 minute candles.
// Every entry of the bot is kept; only the way out changes. The stop moves on closed 1 minute candles and counts from the next one, as the bot would do it.
// Data: node research/fetch-1m.mjs 1545609600000 1798156800000      node research/trial-trail.mjs      writes trial-trail-results.md
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { trialBest } from '../bot/trial.mjs';
import { TRIAL, trialRisk, trialRule } from '../bot/spec.mjs';
import { nyDay } from '../bot/engine.mjs';
const MID = 1671840000000, WARM = 45 * 864e5, COINS = TRIAL.coins, Z = { usd: 100, margin: 200, lev: 100, rr: 4 }, FEE = TRIAL.fee, MAX = 30 * 1440;
/* the ways out. at = profit at which the trailing starts (share of the price, or R: times the stop); trail: pct | atr (15m or 1h) | swing (last low / high) | keep (share of the best profit).
   be: the bot's own move to the entry before that; tp: 'now' = today's targets, 'half' = half at 4R and the rest trails, 4 = all at 4R, 0 = none */
const V = [{ name: 'Today: stop to entry, half at 1:4, rest at the next level', be: true, tp: 'now' }, { name: 'Stop never moves, all at 1:4', tp: 4 }, { name: 'Stop never moves, half at 1:4, rest at the next level', tp: 'now' }];
const START = [{ s: 'at once', p: 0 }, { s: '0.3%', p: 0.003 }, { s: '0.5%', p: 0.005 }, { s: '1%', p: 0.01 }, { s: '1.5%', p: 0.015 }, { s: '2%', p: 0.02 }, { s: '2.5%', p: 0.025 }, { s: '3%', p: 0.03 }, { s: '1R', r: 1 }, { s: '2R', r: 2 }, { s: '4R', r: 4 }];
const HOW = [...[0.2, 0.3, 0.5, 0.75, 1, 1.5, 2, 3, 5].map(x => ({ s: `${x}%`, k: 'pct', x: x / 100 })), ...[1, 2, 3, 5].map(x => ({ s: `${x} ATR 15m`, k: 'a15', x })), ...[2, 3].map(x => ({ s: `${x} ATR 1h`, k: 'a60', x })), { s: 'swing 5m', k: 's5' }, { s: 'swing 15m', k: 's15' }, { s: 'swing 1h', k: 's60' }, ...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map(x => ({ s: `keeps ${Math.round(x * 100)}% of the best profit`, k: 'keep', x }))];
for (const a of START) for (const h of HOW) for (const tp of [0, 'half', 'now']) for (const be of [false, true]) V.push({ name: `${h.s} from ${a.s}`, a, h, tp, be });
/* A check on luck: the same number of entries at random moments and to a random side, with the same stop distances and the same way out. */
const PICK = V.map((v, i) => i).filter(i => { const v = V[i]; return i === 0 || (v.tp === 0 && !v.be && ((v.h.s.startsWith('keeps 40%') && ['2%', '3%'].includes(v.a.s)) || (v.h.s.startsWith('keeps 50%') && v.a.s === '2%') || (v.h.s === '3%' && v.a.s === '2%'))); }), SEEDS = 12;
const read = (s, from, to) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
if (!isMainThread) {
  const { coin, half, best } = workerData;
  if (!best) parentPort.postMessage(agg(read(coin, 0, Infinity), 9e5));
  else {
    // the bot's own code, with one change: a filled entry is written down and dropped, so no entry is hidden behind an open position
    const src = readFileSync(new URL('../bot/trial.mjs', import.meta.url), 'utf8').replaceAll("from './", `from '${new URL('../bot/', import.meta.url).href}`), cut = "          ev('fill', c,"; if (src.split(cut).length !== 2) throw new Error('trial.mjs changed');
    const { stepTrial } = await import('data:text/javascript;base64,' + Buffer.from(src.replace(cut, '          if (G.grab) { G.grab(pos); pos = null; order = null; continue; }\n' + cut)).toString('base64'));
    const m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m5 = agg(m1, 3e5), m15 = agg(m1, 9e5), h1 = agg(m15, 36e5), tf = { m15, h1, h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200, got = [];
    stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, { ...trialRule(Z), losses: 1e9, trades: 1e9, grab: p => got.push(p) });
    const n = m1.length, T = new Float64Array(n), O = new Float64Array(n), H = new Float64Array(n), L = new Float64Array(n), C = new Float64Array(n), at = new Map(); m1.forEach((c, i) => { T[i] = c.t; O[i] = c.o; H[i] = c.h; L[i] = c.l; C[i] = c.c; at.set(c.t, i); });
    /* per 1 minute candle: the newest value known when it closes */
    const spread = (h, len, val) => { const out = new Float64Array(n).fill(NaN); let j = 0, v = NaN; for (let i = 0; i < n; i++) { while (j < h.length && h[j].t + len <= T[i] + 6e4) { const x = val(h, j); if (x === x) v = x; j++; } out[i] = v; } return out; };
    const atr = () => { let a = NaN; return (h, j) => { if (!j) return NaN; const r = Math.max(h[j].h, h[j - 1].c) - Math.min(h[j].l, h[j - 1].c); a = a === a ? a + (r - a) / 14 : r; return j > 14 ? a : NaN; }; };
    const piv = up => (h, j) => { const k = j - 2; if (k < 2) return NaN; const x = q => (up ? h[q].h : -h[q].l), y = x(k); return y > x(k - 1) && y > x(k - 2) && y >= x(k + 1) && y >= x(k + 2) ? (up ? h[k].h : h[k].l) : NaN; };
    const A = { a15: spread(m15, 9e5, atr()), a60: spread(h1, 36e5, atr()) }, S = {}; for (const [k, h, len] of [['s5', m5, 3e5], ['s15', m15, 9e5], ['s60', h1, 36e5]]) S[k] = { 1: spread(h, len, piv(false)), '-1': spread(h, len, piv(true)) };
    let x = 12345 + half * 77 + coin.charCodeAt(0); const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647, first = at.get(got[0].openT), luck = [];
    for (let q = 0; q < SEEDS; q++) luck.push(got.map(p => { const i = first + Math.floor(rnd() * (n - first - 1500)), d = rnd() < 0.5 ? 1 : -1, e = C[i], R = e * p.R / p.entry; return { dir: d, entry: e, R, sl: e - d * R, sl0: e - d * R, openT: T[i], leg: e + d * R * Math.abs(p.leg - p.entry) / p.R, tp2: e + d * R * Math.abs(p.tp2 - p.entry) / p.R }; }).sort((a, b) => a.openT - b.openT));
    const sim = (got, V) => { const out = V.map(() => []);
    for (const p of got) {
      const i0 = at.get(p.openT), d = p.dir, e = p.entry, R = p.R;
      V.forEach((v, vi) => {
        let sl = p.sl, best = 0, on = false, took = 0, px = null, i = i0 + 1, moved = false; const end = Math.min(n - 1, i0 + MAX), go = v.a ? (v.a.r ? v.a.r * R : v.a.p * e) : Infinity, halfAt = v.tp === 'half' || v.tp === 'now' ? 4 * R : Infinity, last = v.tp === 'now' ? (p.tp2 - e) * d : v.tp === 4 ? 4 * R : Infinity;
        for (; i <= end; i++) {
          const hi = d > 0 ? (H[i] - e) : (e - L[i]), lo = d > 0 ? L[i] : H[i];
          if ((O[i] - sl) * d <= 0) { px = O[i]; break; } if ((lo - sl) * d <= 0) { px = sl; break; }
          if (!took && hi >= halfAt) { took = 4; if ((e - sl) * d > 0) sl = e; }
          if ((took || v.tp === 4) && hi >= last) { px = e + d * last; break; }
          if (hi > best) best = hi;
          const now = (C[i] - e) * d;
          if (v.be && !moved && (C[i] - p.leg) * d > 0 && now > FEE * e) { moved = true; const b = e * (1 + d * FEE); if ((b - sl) * d > 0) sl = b; }
          if (v.a && best >= go && best > 0) {
            const h = v.h, peak = e + d * best; let s;
            if (h.k === 'pct') s = peak * (1 - d * h.x); else if (h.k === 'keep') s = e + d * best * h.x; else if (h.k[0] === 'a') s = peak - d * h.x * A[h.k][i]; else s = S[h.k][d][i];
            if ((s - sl) * d > 0) { if ((C[i] - s) * d > 0) sl = s; else { px = C[i]; break; } } // already through the new stop: out at the close
          }
        }
        if (px == null) { i = Math.min(i, end); px = C[i]; }
        const x = ((px - e) * d) / R, r = (took ? 0.5 * took + 0.5 * x : x) - FEE * e / R;
        out[vi].push([T[i], p.openT, r, e, p.sl0, best / e, d]);
      });
    }
    return out; };
    parentPort.postMessage({ out: sim(got, V), luck: luck.map(g => sim(g, PICK.map(i => V[i]))) });
  }
} else {
  const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d, resourceLimits: { maxOldGenerationSizeMb: 3000 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ coin: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))]));
  for (const c of m15.BTC) { const t = c.t + 9e5, h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(t / 9e5, trialBest(h, t)); }
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half, best }))), all = V.map(() => []), lucky = Array.from({ length: SEEDS }, () => PICK.map(() => []));
  await Promise.all([0, 1, 2].map(async () => { let j; while ((j = jobs.shift())) { const c = j.coin; const m = await run(j), put = (a, ts) => { for (const t of ts) a.push({ sym: c, t: t[0], o: t[1], R: t[2], e: t[3], s: t[4], best: t[5], d: t[6] }); }; m.out.forEach((ts, i) => put(all[i], ts)); m.luck.forEach((q, k) => q.forEach((ts, i) => put(lucky[k][i], ts))); } }));
  // James's limits: one position over the four coins, 10 stop losses or 10 trades a New York day
  const limited = ts => { let busy = null; const out = [], day = {}; for (const t of [...ts].sort((a, b) => a.o - b.o)) { if (busy && busy.t >= t.o) continue; if (busy) { const d = day[nyDay(busy.t)] ||= { n: 0, l: 0 }; d.n++; if (busy.R < -0.5) d.l++; busy = null; } const d = day[nyDay(t.o)]; if (d && (d.l >= 10 || d.n >= TRIAL.trades)) continue; busy = t; out.push(t); } return out; };
  const st = ts => { const m = {}; let net = 0, gross = 0, pk = 0, dd = 0; const v = ts.map(t => { const r = trialRisk(Z, t.e, t.s), x = r * t.R, fee = r * FEE * t.e / Math.abs(t.e - t.s), k = new Date(t.t).toISOString().slice(0, 7); net += x; gross += x + fee; pk = Math.max(pk, net); dd = Math.max(dd, pk - net); m[k] = (m[k] || 0) + x; return x; }), w = v.filter(x => x > 5), l = v.filter(x => x < -5), avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    return { n: v.length, net: Math.round(net / 48), gross: Math.round(gross / 48), won: Math.round(100 * w.length / v.length), avgW: Math.round(avg(w)), avgL: Math.round(avg(l)), up: Object.values(m).filter(x => x > 0).length, dd: Math.round(dd), top: Math.round([...v].sort((a, b) => b - a).slice(0, 10).reduce((a, b) => a + b, 0) / 48) }; };
  const ny = t => { const p = new Date(new Date(t).toLocaleString('en-US', { timeZone: 'America/New_York' })), m = p.getHours() * 60 + p.getMinutes(); return m >= 570 && m < 690 && p.getDay() % 6 !== 0; }, nyOk = new Map(); for (const t of all[0]) nyOk.set(t.o, ny(t.o + 6e4));
  const res = V.map((v, i) => { const ts = limited(all[i]); return { v, a: st(ts.filter(t => t.t < MID)), b: st(ts.filter(t => t.t >= MID)), hold: ts.map(t => (t.t - t.o) / 36e5).sort((x, y) => x - y)[ts.length >> 1], mean: ts.reduce((q, t) => q + (t.t - t.o) / 36e5, 0) / ts.length, ny: (q => [st(q.filter(t => t.t < MID)), st(q.filter(t => t.t >= MID))])(limited(all[i].filter(t => nyOk.get(t.o)))) }; });
  const $ = v => (v < 0 ? '-$' : '+$') + Math.abs(v).toLocaleString('en-US'), T = { 0: 'none', half: 'half at 1:4', now: 'half at 1:4, rest at the next level', 4: 'all at 1:4' };
  const head = ['| Way out | Targets | Stop to entry first | 2018-22 a month | 2022-26 a month | Before fees | Trades | Won | Average win / loss | Months up of 49 | Deepest drop |', '|---|---|---|---|---|---|---|---|---|---|---|'], row = ({ v, a, b }) => `| ${v.name} | ${T[v.tp]} | ${v.be ? 'yes' : 'no'} | ${$(a.net)} | ${$(b.net)} | ${$(a.gross)} / ${$(b.gross)} | ${a.n} / ${b.n} | ${a.won}% / ${b.won}% | ${$(b.avgW)} / ${$(b.avgL)} | ${a.up} / ${b.up} | $${a.dd.toLocaleString('en-US')} / $${b.dd.toLocaleString('en-US')} |`;
  const tr = res.slice(3), byA = [...tr].sort((x, y) => y.a.net - x.a.net), byB = [...tr].sort((x, y) => y.b.net - x.b.net), sum = [...tr].sort((x, y) => y.a.net + y.b.net - x.a.net - x.b.net);
  const md = ['# Trailing stops on the Day Trade Trial', '', `${tr.length} trailing versions, same entries, one coin at a time, 24 hours, fees 0.10% a trade. ${all[0].filter(t => t.t < MID).length} / ${all[0].filter(t => t.t >= MID).length} entries in the two halves. Positive in both halves after fees: ${tr.filter(x => x.a.net > 0 && x.b.net > 0).length}; in 2018-22: ${tr.filter(x => x.a.net > 0).length}; in 2022-26: ${tr.filter(x => x.b.net > 0).length}. Before fees positive in both: ${tr.filter(x => x.a.gross > 0 && x.b.gross > 0).length}.`, '', '## Without trailing', '', ...head, ...res.slice(0, 3).map(row), '', '## Best over all 8 years', '', ...head, ...sum.slice(0, 12).map(row), '', '## Best in 2018-22, and what they did next', '', ...head, ...byA.slice(0, 8).map(row), '', '## Best in 2022-26', '', ...head, ...byB.slice(0, 8).map(row), '', '## The trailing distance in percent (starts at 0.5% profit; no target, no stop to entry first)', '', ...head, ...tr.filter(x => x.v.h.k === 'pct' && x.v.a.s === '0.5%' && x.v.tp === 0 && !x.v.be).map(row), '', '## When it starts (1% behind the best price)', '', ...head, ...tr.filter(x => x.v.h.s === '1%' && x.v.tp === 0 && !x.v.be).map(row), '', '## Other methods (starts at 1R)', '', ...head, ...tr.filter(x => x.v.h.k !== 'pct' && x.v.a.s === '1R' && x.v.tp === 0 && !x.v.be).map(row)];
  const keep = tr.filter(x => x.v.h.k === 'keep' && x.v.tp === 0 && !x.v.be && /%$/.test(x.v.a.s) && x.v.a.p >= 0.01);
  md.push('', '## Around the best version: a share of the best profit is kept', '', 'Average of both halves, a month.', '', '| Keeps | ' + [...new Set(keep.map(x => 'from ' + x.v.a.s))].join(' | ') + ' |', '|---|---|---|---|---|---|', ...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map(k => `| ${Math.round(k * 100)}% | ${keep.filter(x => x.v.h.x === k).map(x => $(Math.round((x.a.net + x.b.net) / 2)) + ` (${$(x.a.net)} / ${$(x.b.net)})`).join(' | ')} |`));
  const pick = [res[0], res[1], ...tr.filter(x => /^keeps [45]0%/.test(x.v.h.s) && x.v.a.s === '2%'), ...tr.filter(x => x.v.h.s === '1.5%' && x.v.a.s === '2%'), ...tr.filter(x => x.v.h.s === '1%' && x.v.a.s === '2%')];
  md.push('', '## With and without the stop to entry and the targets; and only at the New York open', '', '| Way out | Targets | Stop to entry first | 24 hours 2018-22 / 2022-26 | New York open 2018-22 / 2022-26 (trades) | Hours open, half of the trades / average | Without the 10 best trades 2022-26 |', '|---|---|---|---|---|---|---|', ...pick.map(x => `| ${x.v.name} | ${T[x.v.tp]} | ${x.v.be ? 'yes' : 'no'} | ${$(x.a.net)} / ${$(x.b.net)} | ${$(x.ny[0].net)} / ${$(x.ny[1].net)} (${x.ny[0].n} / ${x.ny[1].n}) | ${x.hold.toFixed(1)} / ${x.mean.toFixed(1)} | ${$(x.b.net - x.b.top)} |`));
  // funding: about 0.01% of the position every 8 hours, paid by longs and received by shorts
  const fund = ts => Math.round(ts.reduce((q, t) => q - t.d * trialRisk(Z, t.e, t.s) * t.e / Math.abs(t.e - t.s) * 0.0001 * (Math.floor(t.t / 288e5) - Math.floor(t.o / 288e5)), 0) / 48), two = ts => [ts.filter(t => t.t < MID), ts.filter(t => t.t >= MID)];
  md.push('', '## Luck check', '', `${SEEDS} runs with random entries and the same way out. Half 1 / half 2, dollars a month.`, '', '| Way out | The bot | Funding | Without its 10 best trades | Hours open, average | Random entries: average | Random entries: best run | Random runs that beat the bot |', '|---|---|---|---|---|---|---|---|', ...PICK.map((i, k) => { const ts = limited(all[i]), [a, b] = two(ts), x = [st(a), st(b)], l = lucky.map(q => two(limited(q[k])).map(st)), m = h => Math.round(l.reduce((s, q) => s + q[h].net, 0) / l.length); return `| ${V[i].name} | ${x.map(y => $(y.net)).join(' / ')} | ${$(fund(a))} / ${$(fund(b))} | ${x.map(y => $(y.net - y.top)).join(' / ')} | ${res[i].mean.toFixed(1)} | ${$(m(0))} / ${$(m(1))} | ${[0, 1].map(h => $(Math.max(...l.map(q => q[h].net)))).join(' / ')} | ${[0, 1].map(h => l.filter(q => q[h].net >= x[h].net).length).join(' / ')} of ${SEEDS} |`; }));
  // how far trades run: the best profit seen before today's rules close them
  const now = all[2]; md.push('', '## How far the entries run before the first stop or the last target (stop never moves, targets as today)', '', ...[0.003, 0.005, 0.01, 0.02, 0.03].map(x => `- at least ${x * 100}% in profit: ${Math.round(100 * now.filter(t => t.best >= x).length / now.length)}% of the entries`));
  writeFileSync(new URL('./trial-trail-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
