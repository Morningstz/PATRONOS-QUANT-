// James, Dec 24: +100% to +300% in a month at 1:3 to 1:4. How often does a 30-day window get there, and how often is the balance halved or lost first?
//   node research/month-target.mjs
// The bot's own 30m breakout. Risk = % of the balance at entry lost at the stop. No server loss stop, no $15,000 position cap (both would have to go).
// A window starts every day (they overlap, so they are far fewer than that many independent months). Stops trading once +100% (or +300%) is reached, or 90% is gone.
// Balance counts closed trades only; real drops on the way are deeper. Trades still open after 30 days are followed to their end.
import { writeFileSync } from 'node:fs';
import { signals, T0, DAY } from './risk-200.mjs';
const T1 = Date.UTC(2026, 11, 23), pc = (n, d) => (100 * n / d).toFixed(n && 100 * n / d < 1 ? 1 : 0) + '%';
/* From day `from` for `days`: { hit, half, bust, end } with the balance starting at 1. */
export function go(list, { risk, slots, cost, from, days, target }) {
  const to = from + days * DAY; let w = 1, half = false, open = [], i = lower(list, from);
  const close = t => { open.sort((a, b) => a.x - b.x); while (open.length && open[0].x <= t) { const p = open.shift(); w += p.q * (p.move - cost); if (w <= 0.5) half = true; if (w <= 0.1) return 'bust'; if (w >= target) return 'hit'; } return null; };
  for (; i < list.length && list[i].o < to; i++) { const g = list[i], r = close(g.o); if (r) return { [r]: true, half, w: Math.max(0, w) };
    if (open.length >= slots || open.some(p => p.k === g.k)) continue; open.push({ ...g, q: w * risk / g.stop }); }
  const r = close(Infinity); return { ...(r ? { [r]: true } : {}), half, w: Math.max(0, w) };
}
const lower = (l, t) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; l[m].o < t ? a = m + 1 : b = m; } return a; };
if (process.argv[1].endsWith('month-target.mjs')) {
  const md = ['# +100% or +300% in 30 days: the odds', '', 'Share of 30-day windows, one starting each day, over four years. "Year" = 12 months in a row of the same risk, no target: 36 starts.', '',
    '| Target | Hours | Positions | Risk a trade | Cost | Reached +100% | Halved first or without it | 90% lost | Median end | Reached +300% | 90% lost (+300% try) | Year: 90% lost | Year: median |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const n = Math.floor((T1 - T0) / DAY) - 31;
  for (const rr of [3, 4]) { const all = signals(20, 3, rr); for (const hours of ['any', 'ny']) { const l = hours === 'any' ? all : all.filter(g => g.ny);
    for (const slots of [4, 1]) for (const risk of [0.01, 0.034, 0.05, 0.1, 0.2, 0.3]) for (const cost of [0.001, 0.0018]) {
      const run = (target, days = 30, starts = n, step = 1) => Array.from({ length: starts }, (_, i) => go(l, { risk, slots, cost, from: T0 + i * step * DAY, days, target }));
      const a = run(2), b = run(4), y = run(Infinity, 365, 36, 30.4), med = v => v.map(x => x.w).sort((p, q) => p - q)[v.length >> 1];
      md.push(`| ${rr}R | ${hours === 'any' ? '24h' : 'NY'} | ${slots} | ${+(risk * 100).toFixed(1)}% | ${cost * 100}% | ${pc(a.filter(x => x.hit).length, n)} | ${pc(a.filter(x => x.half && !x.hit).length, n)} | ${pc(a.filter(x => x.bust).length, n)} | ${((med(a) - 1) * 100).toFixed(0)}% | ${pc(b.filter(x => x.hit).length, n)} | ${pc(b.filter(x => x.bust).length, n)} | ${y.filter(x => x.bust).length} of 36 | ${((med(y) - 1) * 100).toFixed(0)}% |`); } } }
  writeFileSync(new URL('./month-target-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
