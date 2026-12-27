// The rules Percoco gives in two full transcripts James sent on Dec 27 2026: his entry and stop, the extra reasons he stacks, and how he lets a winner run.
// Size ($200 x 100, at most $100 lost) and limits as the live trial. Data: node research/fetch-1m.mjs 1545609600000 1798156800000
//   node research/trial-transcript.mjs      writes research/trial-transcript-results.md
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepTrial } from '../bot/trial.mjs';
import { TRIAL, trialRisk } from '../bot/spec.mjs';
import { nyMinutes, nyDay, isPiv } from '../bot/engine.mjs';
const MID = 1671840000000, WARM = 45 * 864e5, COINS = TRIAL.coins, ny = {}, nyM = t => { const h = Math.floor(t / 36e5); return (ny[h] ??= nyMinutes(h * 36e5)) + (t / 6e4) % 60; };
const OPEN = t => { const m = nyM(t), w = new Date(t).getUTCDay(); return m >= 570 && m < 690 && w > 0 && w < 6; };
const lon = {}, lonM = t => { const h = Math.floor(t / 36e5); if (lon[h] == null) lon[h] = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' }).format(h * 36e5) * 60; return lon[h] + (t / 6e4) % 60; };
const OPENS = t => { const w = new Date(t).getUTCDay(), u = (t / 6e4) % 1440, l = lonM(t); return w > 0 && w < 6 && (u < 120 || (l >= 480 && l < 600)) || OPEN(t); }; // first two hours of Tokyo (09:00), London (08:00) and New York (09:30)
const HOURS = { any: ['24 hours', null], opens: ['First two hours of Asia, London and New York', OPENS], ny: ['New York 9:30-11:30', OPEN] };
const HIS = { midEntry: false, gapStop: false }, S = { b: 'his entry', i: 'his entry + broken 15m level retested', s: 'his entry + sweep first', t: 'his entry + 15m trend agrees', all: 'his entry + level, sweep and trend' };
const EXIT = { 'all at 1:4, stop stays': { be: false }, 'all at 1:4, stop to entry': { be: true }, 'half at 1:4, rest to 15m RSI extreme': { be: true, exit: 'run', part: 1, trail: 'rsi' }, 'keep all, stop to 1:4 once passed, out at 15m RSI extreme': { be: true, exit: 'run', part: 0, trail: 'rsi', lock: true } };
const load = (s, from, to) => { const b = readFileSync(new URL(`./data/${s}-1m.bin`, import.meta.url)), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), out = []; for (let i = 0; i < f.length; i += 6) if (f[i] >= from && f[i] < to) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4], v: f[i + 5] }); return out; };
const agg = (cs, ms) => { const out = []; let k = null; for (const c of cs) { const b = Math.floor(c.t / ms) * ms; if (!k || k.t !== b) out.push(k = { t: b, o: c.o, h: c.h, l: c.l, c: c.c, v: c.v }); else { k.h = Math.max(k.h, c.h); k.l = Math.min(k.l, c.l); k.c = c.c; k.v += c.v; } } return out; };
if (!isMainThread) {
  const { coin, half } = workerData, m1 = load(coin, half ? MID - WARM : 0, half ? Infinity : MID), m15 = agg(m1, 9e5), tf = { m15, h1: agg(m15, 36e5), h4: agg(m15, 144e5), d1: agg(m15, 864e5) }, res = {}, live = new Map(), his = new Map(), i0 = half ? m1.findIndex(c => c.t >= MID) : 200, T0 = new Map(m15.map((c, i) => [c.t, i]));
  // a 15m swing level that price could not pass, then closed beyond, with the entry on its other side (within 0.3 ATR)
  const level = (t, s) => { const i = (T0.get(Math.floor((t + 6e4) / 9e5) * 9e5) ?? m15.length) - 1, d = s.dir, tol = 0.3 * s.cx.atr; for (let k = Math.max(2, i - 160); k <= i - 3; k++) { const p = d > 0 ? m15[k].h : m15[k].l; if (Math.abs(p - s.entry) > tol || !isPiv(m15, k, d > 0 ? 'H' : 'L', i)) continue; for (let j = k + 3; j <= i; j++) if ((m15[j].c - p) * d > 0) return true; } return false; };
  const get = (M, t, f) => { if (!M.has(t)) M.set(t, f()); return M.get(t); }, lv = (t, s) => s.level ??= level(t, s), OK = { b: () => true, i: lv, s: (t, s) => s.swept, t: (t, s) => s.trend === s.dir, all: (t, s) => s.swept && s.trend === s.dir && lv(t, s) };
  for (const h in HOURS) for (const f of ['live', ...Object.keys(S)]) for (const x in EXIT) {
    const G = { ...TRIAL, ...EXIT[x], hoursOk: HOURS[h][1], ...(f === 'live' ? { find: (t, g) => get(live, t, g) } : { mode: HIS, find: (t, g) => { const s = get(his, t, g); return s && OK[f](t, s) ? s : undefined; } }) };
    res[[h, f, x].join('|')] = stepTrial(m1, tf, { engine: 'trial', lastT: m1[i0].t, order: null, pos: null, used: [] }, { riskUsd: 100, rr: 4 }, G).closed.map(t => ({ t: t.t, o: t.opened, R: t.R, e: t.entry, s: t.sl0 }));
  }
  parentPort.postMessage({ coin, res });
} else {
  const jobs = COINS.flatMap(coin => [1, 0].map(half => ({ coin, half }))), all = {}, t0 = Date.now();
  await Promise.all([0, 1, 2, 3].map(async () => { let j; while ((j = jobs.shift())) await new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: j, resourceLimits: { maxOldGenerationSizeMb: 2600 } }); w.on('error', no); w.on('message', m => { for (const k in m.res) ((all[k] ??= {})[m.coin] ??= []).push(...m.res[k]); console.log(m.coin, ((Date.now() - t0) / 1000).toFixed(0) + 's'); w.terminate().then(ok); }); }); }));
  const Z = { usd: 100, margin: 200, lev: 100 }, usd = v => (v < 0 ? '-$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  const limited = by => { const open = [], out = [], day = {}; for (const t of COINS.flatMap(c => by[c]).sort((a, b) => a.o - b.o)) {
    for (let i = open.length; i--;) if (open[i].t <= t.o) { const x = open.splice(i, 1)[0], d = day[nyDay(x.t)] ||= { n: 0, l: 0 }; d.n++; if (x.R < -0.5) d.l++; }
    const d = day[nyDay(t.o)]; if (open.length >= TRIAL.maxOpen || (d && (d.l >= TRIAL.losses || d.n >= TRIAL.trades))) continue; open.push(t); out.push(t); } return out; };
  const st = ts => { let net = 0, gross = 0, win = 0, w = 0, be = 0, loss = 0, l = 0, max = 0, big = 0; const m = {}; for (const t of ts) { const r = trialRisk(Z, t.e, t.s), v = r * t.R, fee = r * TRIAL.fee * t.e / Math.abs(t.e - t.s); net += v; gross += v + fee; max = Math.max(max, v); const k = new Date(t.t).toISOString().slice(0, 7); m[k] = (m[k] || 0) + v; if (t.R > 0.3) { w++; win += v; if (t.R > 5) big++; } else if (t.R < -0.5) { l++; loss += v; } else be++; }
    const n = ts.length; return { n, net: net / 48, gross: gross / 48, per: net / n, w: 100 * w / n, be: 100 * be / n, l: 100 * l / n, win: win / w, loss: loss / l, max, big, up: Object.values(m).filter(x => x > 0).length, of: Object.keys(m).length }; };
  const rows = Object.keys(all).map(k => { const [h, f, x] = k.split('|'), ts = limited(all[k]); return { h, f, x, a: st(ts.filter(t => t.t < MID)), b: st(ts.filter(t => t.t >= MID)) }; });
  const md = ['# His two transcripts as rules, 8 years of 1 minute candles', '', `$200 x 100, at most $100 lost, 0.4% smallest stop, 0.10% fees a trade, at most 2 positions and 3 losses a day. Per month over 48 months. "At entry" = closed between -0.5R and +0.3R. ${rows.length} versions: ${rows.filter(r => r.a.net > 0).length} positive in 2018-22, ${rows.filter(r => r.b.net > 0).length} in 2022-26, ${rows.filter(r => r.a.net > 0 && r.b.net > 0).length} in both.`, ''];
  for (const h in HOURS) { md.push(`## ${HOURS[h][0]}`, '', '| Entry | Exit | 2018-22 a month | 2022-26 a month | % of $5,000 | before fees 18-22 / 22-26 | trades | $ a trade | won / at entry / lost | average win / loss | best trade | months up |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of rows.filter(r => r.h === h)) { const { a, b } = r; md.push(`| ${r.f === 'live' ? 'live bot' : S[r.f]} | ${r.x} | ${usd(a.net)} | ${usd(b.net)} | ${(b.net / 50).toFixed(1)}% | ${usd(a.gross)} / ${usd(b.gross)} | ${b.n} | ${b.per.toFixed(2)} | ${b.w.toFixed(0)}% / ${b.be.toFixed(0)}% / ${b.l.toFixed(0)}% | ${usd(b.win)} / ${usd(b.loss)} | ${usd(b.max)} | ${b.up} of ${b.of} |`); } md.push(''); }
  writeFileSync(new URL('./trial-transcript-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
}
