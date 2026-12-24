// The "$200 a trade" setting in the app: one coin, one position, stop for the day after 3 losing trades, week stop 20%, positions up to $15,000.
//   node research/fixed-grid.mjs      -> builder/grid-fixed.json, read by the builder
// Key look|stop|target|hours|coin. Value [result $ from $5,000, deepest drop $, years with profit, trades a week, longest losing run,
// starts of 36 that fell below $1,000 within a year, result $ with bad fills (0.18% cost), 1 = balance used up before the four years ended].
import { writeFileSync } from 'node:fs';
import { signals, sim, COINS, T0, DAY, START, weeks } from './risk-200.mjs';
const out = {}, o = { week: 0.2, cap: 15000 };
for (const look of [10, 20, 40]) for (const stop of [2, 2.5, 3, 4]) for (const rr of [2, 3, 4, 5]) { const all = signals(look, stop, rr);
  for (const hours of ['any', 'ny']) COINS.forEach((c, k) => { const l = all.filter(g => g.k === k && (hours === 'any' || g.ny)), r = sim(l, o), b = sim(l, { ...o, cost: 0.0018 });
    const starts = Array.from({ length: 36 }, (_, i) => sim(l, { ...o, from: T0 + i * 30.4 * DAY, to: T0 + (i + 12) * 30.4 * DAY })).filter(x => x.bust).length;
    out[[look, stop, rr, hours, c].join('|')] = [Math.round((r.w - START) / 50) * 50, Math.round(r.dd / 50) * 50, r.y.filter(v => v > 0).length, +(r.n / weeks).toFixed(1), r.worst, starts, Math.round((b.w - START) / 50) * 50, r.bust ? 1 : 0]; }); }
writeFileSync(new URL('../builder/grid-fixed.json', import.meta.url), JSON.stringify(out));
const v = Object.values(out); console.log(v.length, 'settings,', v.filter(x => x[7]).length, 'used up the balance,', v.filter(x => x[0] > 0).length, 'ended with a profit');
for (const s of [3, 2.5]) for (const c of COINS) console.log(s, c, out[`20|${s}|4|any|${c}`].join(' '));
