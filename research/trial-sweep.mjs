// Two questions for the Day Trade Trial ($200 x 125, at most $100 lost, one coin at a time, 24 hours, 10 losses a day), asked by the owner on Dec 30 2026:
//   1. entries: next to the live 24 hour entry, also the liquidity sweep at the New York open. Price takes out the high or low made between midnight and 9:30 New York time
//      (or yesterday's), comes back, then the usual 1 minute turn with a new gap. Weekdays 9:30-11:30.
//   2. ways out: the profit lock and the trailing together (the live rule: +0.75% puts the stop at +0.2%, from 2% it keeps 40% of the best profit).
// Data: node research/fetch-1m.mjs 1545609600000 1798156800000      node research/trial-sweep.mjs      writes trial-sweep-results.md
// Its largest trade alone (+$58,184, 2018-22) makes the versions without a lock look good; the lock closes that one early.
// The entries are kept in research/data/sweep-entries.json; remove that file by hand after a change of the entry rules.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { trialBest } from '../bot/trial.mjs';
import { TRIAL, trialRisk, trialRule } from '../bot/spec.mjs';
import { nyDay, nyMinutes } from '../bot/engine.mjs';
import { walk } from './trial-secure.mjs';
const MID = 1671840000000, WARM = 45 * 864e5, COINS = TRIAL.coins, Z = { usd: 100, margin: 200, lev: 125, rr: 4, trail: true }, CACHE = new URL('./data/sweep-entries.json', import.meta.url), pc = x => +(x * 100).toFixed(2) + '%';
const SWEEP = { any: 'sweep of the pre-open high / low', big: 'the same + strong break', trend: 'the same + 15m trend agrees', best: 'the same + strongest / weakest coin', both: 'strong break + trend + coin', pd: "sweep of the pre-open or yesterday's high / low" };
/* ways out: lock [profit reached, stop moved to] can hold several steps */
const L0 = [0.0075, 0.002], W = [{ g: 'live', name: 'Live: lock 0.75% to +0.2%, trailing from 2% keeps 40%', lock: L0, tr: [[0.02, 0.4]] }];
for (const l of [null, [0.005, 0.0015], [0.005, 0.002], [0.0056, 0.002], [0.0075, 0.002], [0.0075, 0.003], [0.01, 0.002], [0.01, 0.003], [0.015, 0.002]]) for (const f of [0.02, 0.025, 0.03, 0.035, 0.04, 0.05]) for (const k of [0.3, 0.4, 0.5]) if (l !== L0 && !(l && l[0] === L0[0] && l[1] === L0[1] && f === 0.02 && k === 0.4)) W.push({ g: 'grid', l, f, k, name: `${l ? `Lock ${pc(l[0])} to +${pc(l[1])}` : 'No lock'}, trailing from ${pc(f)} keeps ${pc(k)}`, ...(l ? { lock: l } : {}), tr: [[f, k]] });
for (const p of [[0.0056, 0.25], [0.0056, 0.5], [0.01, 0.25], [0.02, 0.25], [0.03, 0.25], [0.03, 0.5]]) for (const f of [0.02, 0.03, 0.04]) W.push({ g: 'part', name: `${pc(p[1])} closed at ${pc(p[0])}, lock 0.75% to +0.2%, trailing from ${pc(f)} keeps 40%`, part: p, lock: L0, tr: [[f, 0.4]] });
/* a later start: around it to see whether it is one lucky cell, and with a small step in between */
for (const l of [null, L0, [0.01, 0.002]]) for (const f of [0.04, 0.05, 0.06, 0.07, 0.08]) for (const k of [0.1, 0.2, 0.25, 0.3, 0.35, 0.4]) W.push({ g: 'late', l, f, k, name: `${l ? `Lock ${pc(l[0])} to +${pc(l[1])}` : 'No lock'}, trailing from ${pc(f)} keeps ${pc(k)}`, ...(l ? { lock: l } : {}), tr: [[f, k]] });
for (const f of [0.02, 0.03, 0.04]) for (const k of [0.1, 0.15, 0.2, 0.25]) W.push({ g: 'step', name: `Lock 0.75% to +0.2%, from ${pc(f)} keeps ${pc(k)}, from 6% keeps 30%`, lock: L0, tr: [[f, k], [0.06, 0.3]] });
W.push({ g: 'part', name: 'All closed at 0.56%, about +$115 after fees', tp: 0.0056 });
const read = (s, from, to) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
const ny = {}, nyM = t => { const h = Math.floor(t / 36e5); return (ny[h] ??= nyMinutes(h * 36e5)) + (t / 6e4) % 60; }, OPEN = t => { const m = nyM(t), w = new Date(t).getUTCDay(); return m >= 570 && m < 690 && w > 0 && w < 6; };
if (!isMainThread && workerData?.job) {
  const { job, c0: coin, half, best } = workerData; // c0, not coin: trial-secure.mjs starts its own work in a worker that has coin
  if (job === 'm15') parentPort.postMessage(agg(read(coin, 0, Infinity), 9e5));
  if (job === 'enter') {
    // the bot's own code; a filled entry is written down and skipped, so no entry is hidden behind an open position
    const src = readFileSync(new URL('../bot/trial.mjs', import.meta.url), 'utf8').replaceAll("from './", `from '${new URL('../bot/', import.meta.url).href}`), cut = "          ev('fill', c,"; if (src.split(cut).length !== 2) throw new Error('trial.mjs changed');
    const { stepTrial } = await import('data:text/javascript;base64,' + Buffer.from(src.replace(cut, '          if (G.grab) { G.grab(pos); pos = null; order = null; continue; }\n' + cut)).toString('base64'));
    const m1 = read(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, 9e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, i0 = half ? m1.findIndex(c => c.t >= MID) : 200, res = {};
    const go = (name, G) => { const got = res[name] = []; stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4, sym: coin, best: t => best.get(Math.floor(t / 9e5)) }, { ...trialRule(Z), losses: 1e9, trades: 1e9, ...G, grab: p => got.push({ sym: coin, dir: p.dir, entry: p.entry, sl0: p.sl0, R: p.R, openT: p.openT }) }); };
    go('live', {});
    // high and low from midnight to 9:30 New York time, per New York day
    const pre = new Map(); for (const c of m15) if (nyM(c.t) < 570) { const k = nyDay(c.t), x = pre.get(k); if (!x) pre.set(k, { h: c.h, l: c.l }); else { x.h = Math.max(x.h, c.h); x.l = Math.min(x.l, c.l); } }
    const memo = new Map(), found = (t, f) => { if (!memo.has(t)) memo.set(t, f()); return memo.get(t); };
    const took = (s, l) => l != null && (s.ext - l) * s.dir < 0 && (s.entry - l) * s.dir > 0; // beyond the level and back inside
    const ok = { any: () => true, big: s => s.big, trend: s => s.trend === s.dir, best: (s, t) => { const b = best.get(Math.floor(t / 9e5)); return b && b[s.dir > 0 ? 0 : 1] === coin; } };
    ok.both = (s, t) => ok.big(s) && ok.trend(s) && ok.best(s, t); ok.pd = () => true;
    for (const k in SWEEP) go(k, { full: false, hoursOk: OPEN, mode: { midEntry: false, gapStop: false, needReact: false }, find: (t, f) => { const s = found(t, f); if (!s) return; const p = pre.get(nyDay(t)), a = p && took(s, s.dir > 0 ? p.l : p.h), y = k === 'pd' && took(s, s.dir > 0 ? s.cx.pdl : s.cx.pdh); return (a || y) && ok[k](s, t + 6e4) ? s : undefined; } });
    parentPort.postMessage(res);
  }
  if (job === 'walk') {
    const rows = read(coin, 0, Infinity).map(c => [c.t, c.o, c.h, c.l, c.c]), at = new Map(rows.map((c, i) => [c[0], i]));
    parentPort.postMessage(workerData.sets.map(ps => W.map(v => ps.map(p => { const i = at.get(p.openT), r = walk(p, v, k => rows[i + k]); return [p.openT, r.t, r.R, p.entry, p.sl0, r.best]; }))));
  }
} else if (isMainThread && process.argv[1]?.endsWith('trial-sweep.mjs')) {
  const run = d => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: d, resourceLimits: { maxOldGenerationSizeMb: 3500 } }); w.on('error', no); w.on('message', m => { ok(m); w.terminate(); }); });
  const NAMES = ['live', ...Object.keys(SWEEP)]; let ent;
  if (existsSync(CACHE)) ent = JSON.parse(readFileSync(CACHE)); else {
    const m15 = Object.fromEntries(await Promise.all(COINS.map(async c => [c, await run({ job: 'm15', c0: c })]))), best = new Map(), at = Object.fromEntries(COINS.map(c => [c, new Map(m15[c].map((x, i) => [x.t, i]))]));
    for (const c of m15.BTC) { const t = c.t + 9e5, h = {}; for (const s of COINS) { const i = at[s].get(c.t); if (i >= 287) h[s] = m15[s].slice(i - 287, i + 1); } best.set(t / 9e5, trialBest(h, t)); }
    const jobs = COINS.flatMap(c0 => [1, 0].map(half => ({ job: 'enter', c0, half, best }))); ent = Object.fromEntries(NAMES.map(n => [n, []]));
    await Promise.all([0, 1, 2].map(async () => { let j; while ((j = jobs.shift())) { const r = await run(j); for (const n of NAMES) ent[n].push(...r[n]); } })); writeFileSync(CACHE, JSON.stringify(ent));
  }
  const all = NAMES.map(() => W.map(() => [])), jobs = [...COINS];
  await Promise.all([0, 1].map(async () => { let coin; while ((coin = jobs.shift())) (await run({ job: 'walk', c0: coin, sets: NAMES.map(n => ent[n].filter(p => p.sym === coin)) })).forEach((a, i) => a.forEach((ts, w) => { for (const q of ts) all[i][w].push(q); })); }));
  const limited = ts => { let busy = null; const out = [], day = {}; for (const t of [...ts].sort((a, b) => a[0] - b[0])) { if (busy && busy[1] >= t[0]) continue; if (busy) { const d = day[nyDay(busy[1])] ||= { n: 0, l: 0 }; d.n++; if (busy[2] < -0.5) d.l++; busy = null; } const d = day[nyDay(t[0])]; if (d && (d.l >= 10 || d.n >= TRIAL.trades)) continue; busy = t; out.push(t); } return out; };
  const st = ts => { const m = {}; let net = 0, pk = 0, dd = 0, row = 0, worst = 0; const v = ts.map(t => { const x = trialRisk(Z, t[3], t[4]) * t[2], k = new Date(t[1]).toISOString().slice(0, 7); net += x; pk = Math.max(pk, net); dd = Math.max(dd, pk - net); row = x < -5 ? row + 1 : 0; worst = Math.max(worst, row); m[k] = (m[k] || 0) + x; return x; });
    return { n: v.length, net: Math.round(net / 48), won: v.length ? Math.round(100 * v.filter(x => x > 5).length / v.length) : 0, up: Object.values(m).filter(x => x > 0).length, dd: Math.round(dd), row: worst, big: Math.round(Math.max(0, ...v)), top: Math.round([...v].sort((a, b) => b - a).slice(0, 10).reduce((a, b) => a + b, 0) / 48) }; };
  const two = ts => { const x = limited(ts); return [st(x.filter(t => t[1] < MID)), st(x.filter(t => t[1] >= MID))]; }, $ = v => (v < 0 ? '-$' : '+$') + Math.abs(v).toLocaleString('en-US');
  const head = x => [`| ${x} | $ a month | Won | Trades | Months up of 49 | Deepest drop | Losses in a row | Without the 10 best trades |`, '|---|---|---|---|---|---|---|---|'], line = (n, [a, b]) => `| ${n} | ${$(a.net)} / ${$(b.net)} | ${a.won}% / ${b.won}% | ${a.n} / ${b.n} | ${a.up} / ${b.up} | $${a.dd.toLocaleString('en-US')} / $${b.dd.toLocaleString('en-US')} | ${a.row} / ${b.row} | ${$(a.net - a.top)} / ${$(b.net - b.top)} |`;
  const md = ['# The New York sweep and better profit taking on the Day Trade Trial', '', `$200 x 125, at most $100 lost, one coin, after fees of 0.10% a trade. First half 2018-22 / second half 2022-26. ${W.length} ways out.`];
  const far = W.findIndex(v => v.g === 'grid' && v.l?.[0] === 0.0075 && v.l[1] === 0.002 && v.f === 0.03 && v.k === 0.4);
  for (const w of [0, far]) md.push('', `## Entries, way out: ${W[w].name}`, '', ...head('Entry'), line('Live, 24 hours', two(all[0][w])), ...NAMES.slice(1).flatMap((n, i) => [line(`Only New York: ${SWEEP[n]}`, two(all[i + 1][w])), line(`Live 24 hours + New York: ${SWEEP[n]}`, two([...all[0][w], ...all[i + 1][w]]))]));
  const res = W.map((v, w) => ({ v, r: two(all[0][w]) })), min = q => Math.min(q.r[0].net, q.r[1].net), sum = q => q.r[0].net + q.r[1].net;
  md.push('', '## Ways out on the live entries: the live rule, then the best by their weaker half', '', ...head('Way out'), line(W[0].name, res[0].r), ...res.slice(1).sort((a, b) => min(b) - min(a)).slice(0, 20).map(q => line(q.v.name, q.r)));
  md.push('', '## The whole grid, average of both halves (first / second), keeps 40%', '', '| Lock | ' + [0.02, 0.025, 0.03, 0.035, 0.04, 0.05].map(f => 'from ' + pc(f)).join(' | ') + ' |', '|---|---|---|---|---|---|---|', ...[...new Set(res.filter(q => q.v.g === 'grid').map(q => JSON.stringify(q.v.l)))].map(l => `| ${l === 'null' ? 'none' : JSON.parse(l).map(pc).join(' to +')} | ${[0.02, 0.025, 0.03, 0.035, 0.04, 0.05].map(f => { const q = res.find(q => q.v.g === 'grid' && JSON.stringify(q.v.l) === l && q.v.f === f && q.v.k === 0.4) || res[0]; return `${$(Math.round(sum(q) / 2))} (${$(q.r[0].net)} / ${$(q.r[1].net)})`; }).join(' | ')} |`));
  md.push('', '## Part closed on the way', '', ...head('Way out'), ...res.filter(q => q.v.g === 'part').map(q => line(q.v.name, q.r)));
  md.push('', '## A later start of the trailing (first / second half)', '', '| Lock, share kept | ' + [0.04, 0.05, 0.06, 0.07, 0.08].map(f => 'from ' + pc(f)).join(' | ') + ' |', '|---|---|---|---|---|---|', ...[null, L0, [0.01, 0.002]].flatMap(l => [0.1, 0.2, 0.25, 0.3, 0.35, 0.4].map(k => `| ${l ? l.map(pc).join(' to +') : 'none'}, ${pc(k)} | ${res.filter(q => q.v.g === 'late' && JSON.stringify(q.v.l) === JSON.stringify(l) && q.v.k === k).map(q => `${$(q.r[0].net)} / ${$(q.r[1].net)}`).join(' | ')} |`)), '', ...head('Way out'), ...res.filter(q => q.v.g === 'late' && q.v.k === 0.3).map(q => line(`${q.v.name} (largest trade ${$(q.r[0].big)} / ${$(q.r[1].big)})`, q.r)), '', '## With a step in between', '', ...head('Way out'), ...res.filter(q => q.v.g === 'step').map(q => line(q.v.name, q.r)));
  writeFileSync(new URL('./trial-sweep-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
