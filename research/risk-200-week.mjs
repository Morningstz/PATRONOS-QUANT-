// $200 at the stop on ONE coin, one position, stop for the day after 3 losing trades: which weekly stop? node research/risk-200-week.mjs
import { signals, sim, COINS, T0, DAY, START } from './risk-200.mjs';
const f = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
console.log('| rule | coin | weekly stop | result | drop | bad fills | per year | bust of 36 starts |\n|---|---|---|---|---|---|---|---|');
for (const [n, a] of [['Bot 2', [20, 3, 4]], ['stop 2.5', [20, 2.5, 4]]]) { const all = signals(...a);
  COINS.forEach((c, k) => { const l = all.filter(g => g.k === k); for (const week of [0.06, 0.12, 0.2, null]) { const r = sim(l, { week }), b = sim(l, { week, cost: 0.0018 });
    const st = Array.from({ length: 36 }, (_, i) => sim(l, { week, from: T0 + i * 30.4 * DAY, to: T0 + (i + 12) * 30.4 * DAY })).filter(x => x.bust).length;
    console.log(`| ${n} | ${c} | ${week ? week * 100 + '%' : 'none'} | ${r.bust ? 'BUST ' : ''}${f(r.w - START)} | ${f(-r.dd)} | ${b.bust ? 'BUST ' : ''}${f(b.w - START)} | ${r.y.map(f).join(' / ')} | ${st} |`); } }); }
