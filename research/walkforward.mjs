// 1-year walk-forward test of the strategy builder's building blocks on real Binance candles.
//   node research/walkforward.mjs [days=365]
// Downloads public klines (data-api.binance.vision, no keys) into research/data/ (cached, git-ignored), runs every variant
// below over the whole year with bot/spec.mjs (the 24/7 bot's own engine, 0.07% fees), then walks forward:
// pick the variant with the best total R over the previous 90 days, trade only it for the next 30 days, repeat.
// The joined 30-day slices are the out-of-sample result: what you would really have got by re-choosing every month.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { backtestSpec, normSpec, summarize, walkForward } from '../bot/spec.mjs';
const DAYS = +(process.argv[2] || 365), COINS = ['BTC', 'ETH', 'SOL', 'XRP'], MS = { '5m': 3e5, '15m': 9e5, '1h': 36e5 };
const dir = new URL('./data/', import.meta.url); mkdirSync(dir, { recursive: true });
async function klines(sym, tf, days) {
  const f = new URL(`${sym}-${tf}-${days}.json`, dir); if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  const need = Math.round(days * 864e5 / MS[tf]) + 400; let out = [], end = null;
  while (out.length < need) {
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=${sym}USDT&interval=${tf}&limit=1000${end ? '&endTime=' + end : ''}`;
    let r; for (let a = 0; a < 4; a++) { try { r = await fetch(u); if (r.ok) break; } catch (e) { r = null; } await new Promise(s => setTimeout(s, 1000 * (a + 1))); }
    if (!r || !r.ok) throw new Error('Binance ' + (r ? r.status : 'unreachable') + ' ' + u);
    let k = (await r.json()).map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9] }));
    if (end == null) k = k.slice(0, -1); if (!k.length) break; out = k.concat(out); end = k[0].t - 1; if (k.length < 900) break;
  }
  out = out.slice(-need); writeFileSync(f, JSON.stringify(out)); return out;
}
const ENTRIES = { daytrade: { entry: { type: 'daytrade' }, tf: '5m', hours: 'ny' }, pullback: { entry: { type: 'pullback' }, tf: '15m', hours: 'any' }, breakout: { entry: { type: 'breakout', look: 48, stopAtr: 1.5 }, tf: '15m', hours: 'any' } };
const FILTERS = { none: { regime: { on: false }, mtf: { on: false } }, regime: { regime: { on: true }, mtf: { on: false } }, 'regime+4h': { regime: { on: true }, mtf: { on: true } } };
const EXITS = { '4R': { exit: { rr: 4, partial: { on: false }, be: false, trail: { on: false }, legBe: true } }, 'tp1+trail': { exit: { rr: 4, partial: { on: true, at: 1, pct: 50 }, be: true, trail: { on: true, atr: 2.5 }, legBe: true } } };
const variants = {};
for (const [a, A] of Object.entries(ENTRIES)) for (const [b, B] of Object.entries(FILTERS)) for (const [c, C] of Object.entries(EXITS))
  variants[`${a} · ${b} · ${c}`] = normSpec({ ...A, ...B, ...C, size: { conf: { on: true } }, limits: { losses: 2, trades: 3, dayLossR: 3 } });

const t0 = Date.now(), data = {};
for (const s of COINS) { data[s] = {}; for (const tf of ['5m', '15m', '1h']) data[s][tf] = await klines(s, tf, DAYS); console.error(`${s} loaded`); }
const end = Math.min(...COINS.map(s => data[s]['5m'].at(-1).t)), start = end - DAYS * 864e5;
const runs = {}, runsW = {};
for (const [id, spec] of Object.entries(variants)) {
  const all = [];
  for (const s of COINS) all.push(...backtestSpec(data[s][spec.tf], data[s]['1h'], spec, { riskUsd: 100 }).map(t => ({ ...t, sym: s })));
  runs[id] = all.filter(t => t.t >= start).sort((a, b) => a.t - b.t);
  runsW[id] = runs[id].map(t => ({ ...t, R: t.R * (t.mult || 1) })); // confidence-sized
  console.error(id, runs[id].length, summarize(runs[id]).R);
}
const wf = walkForward(runs, start, end, 90 * 864e5, 30 * 864e5), wfW = walkForward(runsW, start, end, 90 * 864e5, 30 * 864e5);
const full = Object.entries(runs).map(([id, ts]) => ({ id, ...summarize(ts), sized: summarize(runsW[id]).R })).sort((a, b) => b.R - a.R);
const out = { at: new Date().toISOString(), days: DAYS, from: new Date(start).toISOString().slice(0, 10), to: new Date(end).toISOString().slice(0, 10), coins: COINS,
  walkForward: { folds: wf.folds, sum: wf.sum }, walkForwardSized: { sum: wfW.sum }, fullYear: full.map(({ coins, best, worst, ...r }) => ({ ...r, coins })) };
writeFileSync(new URL('./walkforward-results.json', import.meta.url), JSON.stringify(out, null, 1));
const f2 = v => (v >= 0 ? '+' : '') + (+v).toFixed(2), d = t => new Date(t).toISOString().slice(0, 10);
const md = [`# Walk-forward test, ${out.from} → ${out.to} (${DAYS} days)`, '', `Coins ${COINS.join(', ')} · Binance spot candles · 0.07% fees · bot/spec.mjs (the 24/7 bot's engine) · run ${out.at.slice(0, 16)} UTC`, '',
  '## Out of sample (re-pick the best variant of the last 90 days, trade it for the next 30)', '',
  `**${wf.sum.n} trades · win rate ${(wf.sum.win * 100).toFixed(0)}% · total ${f2(wf.sum.R)}R · avg ${f2(wf.sum.avgR)}R · max drawdown ${wf.sum.maxDD}R · PF ${wf.sum.pf}** (with confidence sizing: ${f2(wfW.sum.R)}R)`, '',
  '| Test month | Picked | Train R (n) | Test R (n) |', '|---|---|---|---|',
  ...wf.folds.map(f => `| ${d(f.test[0])} → ${d(f.test[1])} | ${f.pick || '— (none had enough trades)'} | ${f.trainR == null ? '—' : f2(f.trainR) + ' (' + f.trainN + ')'} | ${f2(f.testR)} (${f.testN}) |`), '',
  '## Every variant over the whole period (in sample, for reference only)', '', '| Variant | Trades | Win | Total R | Avg R | Max DD | PF | Sized R |', '|---|---|---|---|---|---|---|---|',
  ...full.map(r => `| ${r.id} | ${r.n} | ${(r.win * 100).toFixed(0)}% | ${f2(r.R)} | ${f2(r.avgR)} | ${r.maxDD} | ${r.pf === Infinity ? '∞' : r.pf} | ${f2(r.sized)} |`)];
writeFileSync(new URL('./walkforward-results.md', import.meta.url), md.join('\n') + '\n');
console.log(md.join('\n')); console.error(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
