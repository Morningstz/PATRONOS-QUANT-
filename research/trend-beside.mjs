// James's setup of Dec 24 2026, run with the bot's own code: 30m breakout at the New York open plus the slow 4h trend on ten other coins,
// position = the smaller of $12,500 ($100 x 125) and $100 at the stop. From $5,000, no compounding, with and without the 5% daily loss stop.
//   node research/trend-beside.mjs     (candles: COINS=... node research/fetch-klines.mjs 5m 1461; first 260 four-hour candles only warm up)
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, applyPreset, normSpec, stepBreakout, stepTrend, TREND } from '../bot/spec.mjs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], START = 5000, DAY = 864e5, FUND = 0.0001, $ = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
const read = s => { const r = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))); return r.map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] })); };
const spec = (rr, run) => normSpec({ ...applyPreset({}, 'ny'), size: { cap: 100 }, trend: { on: true, rr }, ...(run ? { mng: { run: 1 } } : {}) }), ctx = { marginUsd: 100, lev: 125, canOpen: true }, own = {};
let T0 = 0, END = 0; const fund = (t, l) => t.pnl - (t.dir > 0 ? FUND * (t.t - t.opened) / 288e5 * Math.min(12500, 100 / (Math.abs(t.entry - t.sl0) / t.entry)) : 0);
for (const s of [...MAIN, ...TREND.coins]) { const cs = read(s), tr = TREND.coins.includes(s); T0 = cs[0].t; END = cs.at(-1).t; const st = { engine: 'breakout', lastT: cs[0].t, pos: null };
  const run = (rr, on) => (tr ? stepTrend(cs, aggregateTf(cs, 3e5, TREND.tf), st, spec(rr), ctx) : stepBreakout(cs, aggregateTf(cs, 3e5, 18e5), st, spec(rr, on), ctx)).closed.map(t => ({ s, o: t.opened + 3e5, x: t.t, g: fund(t) }));
  own[s] = tr ? { 4: run(4), 3: run(3) } : { 4: run(4), run: run(4, true) }; }
/* stop: percent of the balance at the start of the UTC day; trades opened after it is reached are skipped, as on the server. */
function stat(l, stop = 0) {
  l = [...l].sort((a, b) => a.o - b.o); let w = START, p = w, dd = 0, day = -1, d0 = w, dl = 0, n = 0, won = 0, skip = 0, open = []; const m = Array(48).fill(0), y = [0, 0, 0, 0], roll = t => { const d = Math.floor(t / DAY); if (d !== day) { day = d; d0 = w; dl = 0; } };
  const settle = t => { for (const x of open.filter(x => x.x <= t).sort((a, b) => a.x - b.x)) { roll(x.x); w += x.g; dl += x.g; n++; won += x.g > 0; p = Math.max(p, w); dd = Math.max(dd, p - w); m[Math.min(47, Math.floor((x.x - T0) / (365.25 * DAY / 12)))] += x.g; y[Math.min(3, Math.floor((x.o - T0) / (365.25 * DAY)))] += x.g; } open = open.filter(x => x.x > t); };
  for (const x of l) { settle(x.o); roll(x.o); if (stop && -dl >= d0 * stop / 100) { skip++; continue; } open.push(x); } settle(Infinity);
  return `${(n / 208.7).toFixed(1)} | ${(100 * won / n).toFixed(0)}% | ${$(w - START)} (${((w - START) / START * 100).toFixed(0)}%) | $${Math.round(dd).toLocaleString('en-US')} | ${y.map($).join(' ')} | ${$((w - START) / 48)} | ${m.filter(v => v > 0).length} of 48 | ${$(Math.min(...m))} / ${$(Math.max(...m))} | ${skip}`;
}
const facts = (l, stop) => { const p = stat(l, stop).split(' | '), n = v => Math.abs(+v.split(' ')[0].replace(/[^0-9.]/g, '')); return { usd: n(p[2]), drop: n(p[3]), won: parseInt(p[1]), week: +p[0], worst: n(p[7]) }; };
const main = k => MAIN.flatMap(s => own[s][k]), tr = (rr, l = TREND.coins) => l.flatMap(s => own[s][rr]), ALL = [...main('run'), ...tr(3)];
const busy = [...ALL].sort((a, b) => a.o - b.o).reduce((m, x, i, l) => Math.max(m, l.filter(y => y.o <= x.o && y.x > x.o).length), 0);
const md = ['# New York breakout with $100 x 125 and at most $100 lost, plus the slow 4h trend', '', `The bot's own code, ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(END).toISOString().slice(0, 10)}, from $5,000, 0.10% cost, 0.01% funding per 8 hours on longs. Last row but one is what the bot runs. At most ${busy} positions were open together.`, '', '| Rule | Trades a week | Won | Profit | Deepest drop | Per year | A month | Months with profit | Worst / best month | Skipped by the day stop |', '|' + '---|'.repeat(10),
  `| Breakout 1:4 | ${stat(main(4))} |`, `| Breakout 1:4, half runs on | ${stat(main('run'))} |`, `| Trend 1:3, BNB DOGE NEAR TRX | ${stat(tr(3, TREND.coins.slice(0, 4)))} |`, `| Trend 1:3, 10 coins | ${stat(tr(3))} |`, `| Trend 1:4, 10 coins | ${stat(tr(4))} |`,
  `| Half runs on + trend 1:3 | ${stat(ALL)} |`, `| Same, 3% daily stop | ${stat(ALL, 3)} |`, `| Same, 5% daily stop | ${stat(ALL, 5)} |`, `| Half runs on + trend 1:4 | ${stat([...main('run'), ...tr(4)])} |`, ''].join('\n');
writeFileSync(new URL('./trend-beside-results.md', import.meta.url), md); console.log(md);
// for the app (builder/build.mjs); usd is a profit in every one of these rows
writeFileSync(new URL('./trend-beside.json', import.meta.url), JSON.stringify({ run: { ...facts(main('run')), years: 4 }, rr3: facts(tr(3)), rr4: facts(tr(4)), both: facts(ALL) }));
