// Which strategy should the 24/7 bot use for gold (XAUUSDT, Binance USD-M futures)?
//   node research/gold.mjs
// Step 1, choosing: rule families run on PAXG (tokenised gold, Binance spot), Sep 2020 to 10 Dec 2025. XAUUSDT did not exist yet.
// Step 2, checking: the same rules on XAUUSDT itself, 11 Dec 2025 to the end of the archive, with real funding.
// Step 3: the chosen rule through the bot's own code (bot/gold.mjs) on 5m candles, as the server runs it.
// Costs: 0.10% per round trip (market in and out). When stop and target fall in one candle, the stop counts.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { aggregateTf, emaSeries, normSpec, backtestSpec } from '../bot/spec.mjs';
import { stepGold, GOLD } from '../bot/gold.mjs';
const dir = new URL('./data/', import.meta.url); mkdirSync(dir, { recursive: true });
const M15 = 9e5, H = 36e5, CUT = Date.UTC(2025, 11, 11), S3 = 'https://s3-ap-northeast-1.amazonaws.com/data.binance.vision';
const pool = async (n, jobs) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; };
const get = async u => { for (let a = 0; ; a++) { try { const r = await fetch(u); if (r.ok) return r; if (a > 3) throw new Error(r.status + ' ' + u); } catch (e) { if (a > 3) throw e; } await new Promise(r => setTimeout(r, 1000 * (a + 1))); } };
const cache = async (name, make) => { const f = new URL(name, dir); if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8')); const v = await make(); writeFileSync(f, JSON.stringify(v)); return v; };
const bar = x => ({ t: +x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9] });
/* First (only) file of a small zip, as CSV rows with a numeric first column. */
const unzip = b => { const n = b.readUInt16LE(26) + b.readUInt16LE(28) + 30, m = b.readUInt16LE(8); const raw = b.subarray(n); return (m ? inflateRawSync(raw) : raw).toString().split('\n').map(l => l.split(',')).filter(p => /^\d+$/.test(p[0])); };
const keys = async p => { const t = await (await get(`${S3}?prefix=data/futures/um/${p}/`)).text(); return [...t.matchAll(/<Key>([^<]*\.zip)<\/Key>/g)].map(m => m[1]); };
const archive = async ks => (await pool(12, ks.map(k => async () => unzip(Buffer.from(await (await get(`${S3}/${k}`)).arrayBuffer()))))).flat();
const paxg = await cache('gold-paxg-15m.json', async () => {
  const at = []; for (let t = Date.UTC(2020, 8, 1); t < CUT; t += 1000 * M15) at.push(t);
  return (await pool(8, at.map(t => async () => (await (await get(`https://data-api.binance.vision/api/v3/klines?symbol=PAXGUSDT&interval=15m&limit=1000&startTime=${t}&endTime=${t + 1000 * M15 - 1}`)).json()).map(bar)))).flat(); });
const x5 = await cache('gold-xau-5m.json', async () => {
  const mo = await keys('monthly/klines/XAUUSDT/5m'), last = mo.at(-1).slice(-11, -4), day = (await keys('daily/klines/XAUUSDT/5m')).filter(k => k.slice(-14, -7) > last);
  const by = new Map((await archive([...mo, ...day])).map(p => [+p[0], bar(p)])); return [...by.values()].sort((a, b) => a.t - b.t); });
const fund = await cache('gold-funding.json', async () => (await archive(await keys('monthly/fundingRate/XAUUSDT'))).map(p => [+p[0], +p[2]]).sort((a, b) => a[0] - b[0]));
const x15 = aggregateTf(x5, 3e5, M15), D = {}; for (const [k, c] of [['PAXG', paxg], ['XAU', x15]]) D[k] = { '15m': c, '1h': aggregateTf(c, M15, H), '4h': aggregateTf(c, M15, 4 * H) };

const FEE = GOLD.fee, paid = (a, b, d) => fund.reduce((s, [t, r]) => s + (t > a && t <= b ? r * d : 0), 0);
function atrS(cs) { let a = null; return cs.map((c, i) => { const p = i ? cs[i - 1].c : c.o, t = Math.max(c.h - c.l, Math.abs(c.h - p), Math.abs(c.l - p)); a = a == null ? t : a + (t - a) / 14; return a; }); }
/* rule(cs, atr) -> {sig(i) -> {d, stop | sl} | null, exit?(i, pos)}; decided at the close of candle i, entered at the next open. */
function run(cs, rule, o = {}, funding = false) {
  const A = atrS(cs), S = rule(cs, A), out = []; let p = null, ord = null;
  for (let i = 250; i < cs.length; i++) { const c = cs[i];
    if (ord) { const sl = ord.sl ?? c.o - ord.d * ord.stop, R = (c.o - sl) * ord.d; if (R > 0 && FEE * c.o / R <= GOLD.maxCost) p = { d: ord.d, e: c.o, sl, R, t: c.t, pk: c.o }; ord = null; }
    if (p) { const d = p.d, tp = o.rr ? p.e + d * o.rr * p.R : null; let x = null;
      if ((c.o - p.sl) * d <= 0) x = c.o; else if (d > 0 ? c.l <= p.sl : c.h >= p.sl) x = p.sl; else if (tp && (d > 0 ? c.h >= tp : c.l <= tp)) x = tp; else if (S.exit && S.exit(i, p)) x = c.c;
      if (x != null) { out.push({ t: p.t, d, R: ((x - p.e) * d - (FEE + (funding ? paid(p.t, c.t, d) : 0)) * p.e) / p.R, stop: p.R / p.e }); p = null; }
      else if (o.trail) { p.pk = d > 0 ? Math.max(p.pk, c.c) : Math.min(p.pk, c.c); const n = p.pk - d * o.trail * A[i]; if ((n - p.sl) * d > 0) p.sl = n; } }
    if (!p) { const s = S.sig(i); if (s && (!o.long || s.d > 0)) ord = s; } }
  return out;
}
const minutes = (() => { const F = {}, off = {}; return (tz, t) => { const k = tz + Math.floor(t / 864e5);
  off[k] ??= (() => { F[tz] ??= new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); const p = F[tz].formatToParts(new Date(Math.floor(t / 864e5) * 864e5 + 432e5)); return +p.find(x => x.type === 'hour').value * 60 + +p.find(x => x.type === 'minute').value - 720; })();
  return (Math.floor(t / 6e4) % 1440 + off[k] + 1440) % 1440; }; })();
const donchian = (n, trend) => (cs, A) => { const e = emaSeries(cs, 200); return { sig(i) { let h = -Infinity, l = Infinity; for (let k = i - n; k < i; k++) { h = Math.max(h, cs[k].h); l = Math.min(l, cs[k].l); }
  const c = cs[i].c, d = c > h ? 1 : c < l ? -1 : 0; return d && (!trend || (c - e[i]) * d > 0) ? { d, stop: 2 * A[i] } : null; } }; };
const pullback = (fast, slow, stop) => (cs, A) => { const f = emaSeries(cs, fast), s = emaSeries(cs, slow), e = emaSeries(cs, 200); return { sig(i) { const c = cs[i], d = f[i] > s[i] && s[i] > e[i] ? 1 : f[i] < s[i] && s[i] < e[i] ? -1 : 0;
  return d && (d > 0 ? c.l <= f[i] && c.c > f[i] && c.c > c.o : c.h >= f[i] && c.c < f[i] && c.c < c.o) ? { d, stop: stop * A[i] } : null; } }; };
const momentum = n => (cs, A) => { const s = i => (i < n ? 0 : Math.sign(cs[i].c - cs[i - n].c)); return { sig: i => (s(i) && s(i) !== s(i - 1) ? { d: s(i), stop: 3 * A[i] } : null), exit: (i, p) => s(i) === -p.d }; };
const reversal = () => (cs, A) => { let g = 0, l = 0; const r = cs.map((c, i) => { if (!i) return 50; const x = c.c - cs[i - 1].c; g += (Math.max(x, 0) - g) / 14; l += (Math.max(-x, 0) - l) / 14; return 100 - 100 / (1 + g / (l || 1e-9)); });
  return { sig(i) { const d = r[i - 1] < 30 && r[i] >= 30 ? 1 : r[i - 1] > 70 && r[i] <= 70 ? -1 : 0; return d ? { d, stop: 2 * A[i] } : null; }, exit: (i, p) => (p.d > 0 ? r[i] >= 55 : r[i] <= 45) }; };
/* Break of the range formed between minutes a and b (city time), until `until`, flat at `flat`, stop on the other side. */
const session = (tz, a, b, until, flat) => cs => { let on = false, h, l, done; const G = cs.map(c => { const m = minutes(tz, c.t); if (m === a) { h = -Infinity; l = Infinity; done = false; on = true; }
  if (on && m >= a && m < b) { h = Math.max(h, c.h); l = Math.min(l, c.l); } if (!on || done || m < b || m >= until) return null; const d = c.c > h ? 1 : c.c < l ? -1 : 0; if (!d) return null; done = true; return { d, sl: d > 0 ? l : h }; });
  return { sig: i => G[i], exit: i => { const m = minutes(tz, cs[i].t + M15); return m >= flat && m < flat + 30; } }; };

const V = [];
for (const tf of ['4h', '1h']) {
  for (const n of [20, 55]) for (const tr of [false, true]) for (const k of [3, 5]) V.push([`Donchian ${n} breakout${tr ? ' + EMA 200' : ''}, ${k} ATR trail`, tf, donchian(n, tr), { trail: k }]);
  V.push(['EMA trend pullback, 3R', tf, pullback(20, 50, 2), { rr: 3 }], ['EMA trend pullback, 3 ATR trail', tf, pullback(20, 50, 2), { trail: 3 }], ['20-day momentum', tf, momentum(tf === '4h' ? 120 : 480), {}], ['RSI reversal', tf, reversal(), {}]);
}
for (const rr of [0, 2]) V.push([`London break of the Asian range${rr ? ', 2R' : ''}`, '15m', session('Europe/London', 0, 420, 660, 1200), { rr }], [`New York opening range${rr ? ', 2R' : ''}`, '15m', session('America/New_York', 480, 570, 690, 960), { rr }]);
const sum = T => { const n = T.length, R = T.reduce((a, t) => a + t.R, 0), m = R / (n || 1); let e = 0, p = 0, dd = 0; for (const t of T) { e += t.R; p = Math.max(p, e); dd = Math.max(dd, p - e); } return { n, R, m, dd, win: T.filter(t => t.R > 0).length / (n || 1), t: m / Math.sqrt(T.reduce((a, t) => a + (t.R - m) ** 2, 0) / (n || 1)) * Math.sqrt(n) }; };
const f1 = v => (v >= 0 ? '+' : '') + v.toFixed(1), cell = s => `${s.n} | ${(s.win * 100).toFixed(0)}% | ${f1(s.R)} | ${s.dd.toFixed(0)}`;
const train = (tf, r, o) => run(D.PAXG[tf], r, o).filter(t => t.t < CUT), test = (tf, r, o) => run(D.XAU[tf], r, o, true);
const rows = []; for (const [n, tf, r, o] of V) for (const long of [false, true]) rows.push({ n: `${n}${long ? ' (long only)' : ''}`, tf, a: sum(train(tf, r, { ...o, long })), b: sum(test(tf, r, { ...o, long })) });
rows.sort((p, q) => q.a.t - p.a.t);

// the chosen rule: neighbours, sides, uncertainty
let okA = 0, okB = 0, N = 0; for (const [f, s] of [[10, 30], [15, 40], [20, 50], [25, 60], [30, 80]]) for (const st of [1.5, 2, 2.5]) for (const rr of [2, 3, 4]) { N++; okA += sum(train('4h', pullback(f, s, st), { rr })).R > 0; okB += sum(test('4h', pullback(f, s, st), { rr })).R > 0; }
const ci = T => { let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, m = []; for (let i = 0; i < 5000; i++) { let a = 0; for (let j = 0; j < T.length; j++) a += T[Math.floor(rnd() * T.length)].R; m.push(a / T.length); } m.sort((a, b) => a - b); return `${m[125].toFixed(2)} to ${m[4875].toFixed(2)}`; };
const A = train('4h', pullback(20, 50, 2), { rr: 3 }), B = test('4h', pullback(20, 50, 2), { rr: 3 });
// the bot's own code on 5m candles
const h4 = aggregateTf(x5, 3e5, 4 * H), start = h4[250].t, ctx = { marginUsd: 100, lev: 20, maxRiskUsd: 200 };
const live = stepGold(x5, h4, { engine: 'gold', lastT: start - 1, pos: null }, ctx), L = live.closed.map(t => ({ ...t, R: t.R - paid(t.opened, t.t, t.dir) * t.entry / Math.abs(t.entry - t.sl0) })), stop = live.closed.map(t => Math.abs(t.entry - t.sl0) / t.entry).sort((a, b) => a - b);
let streak = 0, worst = 0; for (const t of L) { streak = t.R < 0 ? streak + 1 : 0; worst = Math.max(worst, streak); }
const old = Object.entries({ 'Day Trade 5m · 1h, 24 hours (the coins\' rule)': { tf: '5m', hours: 'any' }, 'Pullback 15m + trend filter': { tf: '15m', hours: 'any', entry: { type: 'pullback' }, regime: { on: true } }, 'Breakout 15m + trend + 4H filter': { tf: '15m', hours: 'any', entry: { type: 'breakout' }, regime: { on: true }, mtf: { on: true } } })
  .map(([k, s]) => `| ${k} | ${cell(sum(backtestSpec(s.tf === '5m' ? x5 : x15, D.XAU['1h'], normSpec(s), { riskUsd: 100 })))} |`);
const d = t => new Date(t).toISOString().slice(0, 10), y = {}; for (const t of A) { const k = d(t.t).slice(0, 4); y[k] = (y[k] || 0) + t.R; }
const line = (n, T) => `| ${n} | ${cell(sum(T))} |`, head = '| Trades | Win | Total R | Max DD |', md = [
  '# Gold (XAUUSDT) for the 24/7 bot', '', `Chosen on PAXG ${d(paxg[0].t)} → 2025-12-10, checked on XAUUSDT futures ${d(x5[0].t)} → ${d(x5.at(-1).t)}. 0.10% cost per round trip; real funding on XAUUSDT. The first 250 candles only warm up the averages.`, '',
  '## Chosen: 4h trend pullback, long and short, 2 ATR stop, 3R target', '', `| ${head}`, '|---|---|---|---|---|', line('PAXG, 5 years', A), line('PAXG long', A.filter(t => t.d > 0)), line('PAXG short', A.filter(t => t.d < 0)), line('XAUUSDT, 1 year', B), line('XAUUSDT long', B.filter(t => t.d > 0)), line('XAUUSDT short', B.filter(t => t.d < 0)), line("XAUUSDT, the bot's own code on 5m candles", L), '',
  `- PAXG per year: ${Object.entries(y).map(([k, v]) => `${k} ${f1(v)}R`).join(', ')}.`, `- Average per trade, 95% range: PAXG ${ci(A)}R, XAUUSDT ${ci(B)}R. The PAXG range includes zero, so five years do not prove an edge.`,
  `- ${N} nearby settings (EMA 10/30 to 30/80, stop 1.5 to 2.5 ATR, target 2 to 4R): ${okA} made money on PAXG, ${okB} on XAUUSDT.`, `- Bot code: longest losing streak ${worst}; stop distance ${(stop[0] * 100).toFixed(1)}% to ${(stop.at(-1) * 100).toFixed(1)}%, middle ${(stop[stop.length >> 1] * 100).toFixed(1)}%.`,
  '- Ranked on PAXG alone, the long-only version came first. Both directions was preferred by judgement: gold rose through most of those five years, which flatters long only, and the bot should also work when gold falls. That preference was made with the XAUUSDT results in view, so the XAUUSDT line is not a clean out-of-sample test.', '',
  '## Every rule tried, ranked on PAXG', '', '| Rule | Chart | PAXG trades | Win | Total R | Max DD | XAUUSDT trades | Win | Total R | Max DD |', '|---|---|---|---|---|---|---|---|---|---|', ...rows.map(r => `| ${r.n} | ${r.tf} | ${cell(r.a)} | ${cell(r.b)} |`), '',
  "## The bot's crypto rules on XAUUSDT (0.07% fees, no funding)", '', `| ${head}`, '|---|---|---|---|---|', ...old, ''];
writeFileSync(new URL('./gold-results.md', import.meta.url), md.join('\n')); console.log(md.join('\n'));
