// Which extra coins should the 24/7 bot scan? Runs the same Day Trade rule (5m · 1h, 24h, bot/spec.mjs, 0.07% fees) on each candidate.
//   node research/coins.mjs [days=365]
// Three views, because one year per coin is a small sample and "keep last year's winners" is how backtests lie:
//   1. every coin alone, per half year;
//   2. does picking coins on the first half help in the second half? (selection check)
//   3. whole lists with the bot's real shared limits: 2 losses / 3 trades a day over ALL coins together, as bot-tick counts them.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { backtestSpec, normSpec, summarize } from '../bot/spec.mjs';
import { nyDay } from '../bot/engine.mjs';
const DAYS = +(process.argv[2] || 365), MS = { '5m': 3e5, '1h': 36e5 }, NOW = ['BTC', 'ETH', 'SOL', 'XRP'];
const CAND = ['BNB', 'ZEC', 'NEAR', 'HYPE', 'DOGE', 'ENA', 'TRX', 'ONDO', 'PEPE', 'WLD', 'ADA', 'UNI', 'SUI', 'LTC', 'TAO', 'LINK', 'AVAX', 'BCH', 'AAVE'];
const dir = new URL('./data/', import.meta.url);
mkdirSync(dir, { recursive: true });
const end = Math.floor(Date.now() / 864e5) * 864e5, start = end - DAYS * 864e5, mid = (start + end) / 2, WARM = 45 * 864e5;

async function page(s, tf, t) {
  const u = `https://data-api.binance.vision/api/v3/klines?symbol=${s}USDT&interval=${tf}&limit=1000&startTime=${t}&endTime=${Math.min(end, t + 1000 * MS[tf]) - 1}`;
  let r = null;
  for (let a = 0; a < 5; a++) {
    try { r = await fetch(u); if (r.ok) break; } catch (e) { r = null; }
    await new Promise(k => setTimeout(k, 1500 * (a + 1)));
  }
  if (!r || !r.ok) throw new Error(`Binance ${s} ${r ? r.status : 'unreachable'}`);
  return (await r.json()).map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9], q: +x[7] }));
}
async function klines(s, tf) {
  const f = new URL(`coins-${s}-${tf}-${DAYS}-${end}.json`, dir);
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  const at = [];
  for (let t = start - WARM; t < end; t += 1000 * MS[tf]) at.push(t);
  const parts = new Array(at.length);
  let n = 0;
  const worker = async () => { while (n < at.length) { const i = n++; parts[i] = await page(s, tf, at[i]); } };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  const out = parts.flat();
  writeFileSync(f, JSON.stringify(out));
  return out;
}

const base = { tf: '5m', hours: 'any', entry: { type: 'daytrade' } };
const real = normSpec(base), open = normSpec({ ...base, limits: { losses: 20, trades: 50, dayLossR: 50 } });
const R = {}, U = {}, info = {};
for (const s of [...NOW, ...CAND]) {
  const cs = await klines(s, '5m'), h = await klines(s, '1h');
  const run = spec => backtestSpec(cs, h, spec, { riskUsd: 100, sym: s }).filter(t => t.t >= start).map(t => ({ ...t, sym: s }));
  R[s] = run(real);
  U[s] = run(open);
  info[s] = { from: cs[0].t, full: cs[0].t <= start, vol: h.slice(-24 * 90).reduce((a, c) => a + c.q, 0) / 90 / 1e6 };
  const a = summarize(R[s]);
  console.error(s, a.n, a.R, `$${info[s].vol.toFixed(0)}M/day`, new Date(info[s].from).toISOString().slice(0, 10));
}

/* Joint run: a trade is taken only if, when it opened, fewer than 2 losses and 3 trades (any coin) had closed that New York day.
   Approximation: checked at the fill, not at the order up to 20 candles earlier. */
function joint(list) {
  const got = [];
  for (const t of list.flatMap(s => U[s]).sort((a, b) => a.opened - b.opened)) {
    const td = got.filter(x => x.t < t.opened && nyDay(x.t) === nyDay(t.opened));
    if (td.filter(x => x.R < 0).length >= 2 || td.length >= 3 || td.reduce((a, x) => a + x.R, 0) <= -3) continue;
    got.push(t);
  }
  return got;
}
const f1 = v => (v >= 0 ? '+' : '') + (+v).toFixed(1);
const halves = ts => [summarize(ts.filter(t => t.t < mid)), summarize(ts.filter(t => t.t >= mid))];
/* 95% range of the average R per trade, resampling whole weeks (coins move together, so trades in one week are not independent). */
function range(ts) {
  const w = {};
  ts.forEach(t => { const k = Math.floor(t.t / 6048e5); (w[k] = w[k] || []).push(t.R); });
  const W = Object.values(w), m = [];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2000; i++) {
    let s = 0, n = 0;
    for (let j = 0; j < W.length; j++) W[Math.floor(rnd() * W.length)].forEach(v => { s += v; n++; });
    m.push(s / n);
  }
  m.sort((a, b) => a - b);
  return [m[50], m[1949]];
}
const full = CAND.filter(s => info[s].full), h1 = Object.fromEntries(full.map(s => [s, halves(R[s])[0].R]));
const rank = [...full].sort((a, b) => h1[b] - h1[a]), half = Math.floor(full.length / 2);
const second = l => { const x = summarize(l.flatMap(s => R[s].filter(t => t.t >= mid))); return `${x.n} trades, ${f1(x.R)}R in total, ${x.avgR}R each`; };
const liquid = [...full].sort((a, b) => info[b].vol - info[a].vol);
const L = { 'Now': NOW, '+4 most traded': [...NOW, ...liquid.slice(0, 4)], '+8 most traded': [...NOW, ...liquid.slice(0, 8)], 'All': [...NOW, ...liquid] };
const d = t => new Date(t).toISOString().slice(0, 10), wk = DAYS / 7;
const md = [`# More coins for the 24/7 bot, ${d(start)} → ${d(end)}`, '', `Day Trade 5m · 1h, 24 hours, 4R, Binance spot candles, 0.07% fees. Halves split at ${d(mid)}.`, '',
  '## Each coin alone (its own 2 losses / 3 trades a day)', '', '| Coin | Traded per day (90d avg) | Trades | Win | Total R | 1st half | 2nd half |', '|---|---|---|---|---|---|---|'];
for (const s of [...NOW, ...CAND]) {
  const a = summarize(R[s]), [x, y] = halves(R[s]);
  md.push(`| ${s}${info[s].full ? '' : ` (data from ${d(info[s].from)})`} | $${info[s].vol.toFixed(0)}M | ${a.n} | ${(a.win * 100).toFixed(0)}% | ${f1(a.R)} | ${f1(x.R)} | ${f1(y.R)} |`);
}
md.push('', "## Does choosing last half-year's winners help in the next half?", '', `- Best ${half} of the 1st half (${rank.slice(0, half).join(', ')}): 2nd half ${second(rank.slice(0, half))}`,
  `- The rest (${rank.slice(half).join(', ')}): 2nd half ${second(rank.slice(half))}`, '',
  '## Whole lists', '', '| List | Limits | Trades | Per week | Days with a trade | Win | Total R | Avg R (95% range) | 1st / 2nd half | Max DD |', '|---|---|---|---|---|---|---|---|---|---|');
for (const [k, l] of Object.entries(L)) {
  for (const [lim, ts] of [['shared, 2 losses / 3 trades a day (real bot)', joint(l)], ['none', l.flatMap(s => U[s])]]) {
    const a = summarize(ts), [x, y] = halves(ts), c = range(ts), days = new Set(ts.map(t => nyDay(t.opened))).size;
    md.push(`| ${k}: ${l.join(' ')} | ${lim} | ${a.n} | ${(a.n / wk).toFixed(1)} | ${Math.round(days / DAYS * 100)}% | ${(a.win * 100).toFixed(0)}% | ${f1(a.R)} | ${a.avgR} (${c[0].toFixed(2)} to ${c[1].toFixed(2)}) | ${f1(x.R)} / ${f1(y.R)} | ${a.maxDD.toFixed(0)} |`);
  }
}
writeFileSync(new URL('./coins-results.md', import.meta.url), md.join('\n') + '\n');
console.log(md.join('\n'));
