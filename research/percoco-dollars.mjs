// The candidate rules in dollars and percent, sized like the live bot: $100 margin x 125 = at most $12,500 a position, and at most
// RISK% of the Futures balance lost at the stop. Starts at $5,000 (James's Demo Futures wallet, estimated from his real order sizes).
//   node research/percoco-dollars.mjs     (candles: see percoco-models.mjs). The server's daily and weekly loss pause is not included.
import { writeFileSync } from 'node:fs';
import { COINS, series, agg, flip, indicators, signals, bigGaps, run } from './percoco-models.mjs';
const START = 5000, MAX = 12500, ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const open = t => { const p = Object.fromEntries(ny.formatToParts(t).map(x => [x.type, x.value])), m = +p.hour * 60 + +p.minute; return !/Sat|Sun/.test(p.weekday) && m >= 570 && m < 690; };
const T = { 'Breakout 30m (now)': [[], []], 'Breakout + filter, 24h': [[], []], 'Breakout + filter, New York open': [[], []], 'Percoco setup 1 (1h + 4h)': [[], []] }, K = Object.keys(T); let T0, T1;
for (const s of COINS) {
  const S = series(s, '5m'); T0 = S.T0; T1 = T0 + S.N * S.ms; const q = agg(S, 6), x = indicators(q), br = []; S.tfc = q.c;
  for (let i = 250; i < q.M - 1; i++) { let H = -Infinity, L = Infinity, a = 0; for (let k = i - 20; k < i; k++) { H = Math.max(H, q.h[k]); L = Math.min(L, q.l[k]); } const d = q.c[i] > H ? 1 : q.c[i] < L ? -1 : 0; if (!d) continue; for (let k = i - 200; k < i; k++) a += x.atr[k]; br.push({ b: i, d, st: 3 * x.atr[i], vol: x.atr[i] >= a / 200 }); }
  const sets = [br, br.filter(g => g.vol), br.filter(g => g.vol && open(T0 + (g.b + 1) * 18e5))];
  for (const bad of [0, 1]) sets.forEach((l, i) => T[K[i]][bad].push(...run(S, l, 6, null, 'fix', bad)));
  for (const [m, r] of [[12, 24], [48, 6]]) { const Q = agg(S, m), side = {}; S.tfc = Q.c; for (const d of [1, -1]) { const z = d > 0 ? Q : flip(Q), y = indicators(z); side[d] = { y, sig: signals(z, y, bigGaps(z, r)).cont }; }
    const all = [1, -1].flatMap(d => side[d].sig.map(g => ({ ...g, d, px: g.px * d, sl: g.sl * d, be: g.be * d }))).sort((a, b) => a.b - b.b); for (const bad of [0, 1]) T[K[3]][bad].push(...run(S, all, m, { 1: side[1].y.gapL, '-1': side[-1].y.gapL }, 'trail', bad)); }
}
function money(ts, pct, grow = true) { // sized on the balance when the trade opens; paid out when it closes
  const ev = ts.flatMap(t => [{ t: t.o, open: 1, x: t }, { t: t.t + 1, x: t }]).sort((a, b) => a.t - b.t || (a.open || 0) - (b.open || 0)), size = new Map(); let w = START, p = START, dd = 0, ddp = 0, low = START, streak = 0, worst = 0, loss = []; const y = [START];
  for (const e of ev) { const yr = Math.floor((e.t - T0) / (365.25 * 864e5)); while (y.length <= Math.min(3, yr)) y.push(w);
    if (e.open) size.set(e.x, Math.min(Math.max(0, grow ? w : START) * pct / 100, MAX / e.x.c)); else { const g = size.get(e.x) * e.x.R; w += g; if (g < 0) loss.push(-g); streak = g > 0 ? 0 : streak + 1; worst = Math.max(worst, streak); p = Math.max(p, w); dd = Math.max(dd, p - w); ddp = Math.max(ddp, (p - w) / p); low = Math.min(low, w); } }
  y.push(w); loss.sort((a, b) => a - b); return { w, dd, ddp, low, worst, loss: loss[loss.length >> 1], y: y.slice(1).map((v, i) => [v - y[i], (v / y[i] - 1) * 100]) };
}
const f = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US'), md = ['# In dollars and percent', '', `Start $${START}. Position at most $${MAX}. 0.10% cost. ${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)}.`];
for (const [pct, grow, n] of [[2, true, 'Live sizing: at most 2% of the balance lost per trade'], [1, true, 'Half size: 1% of the balance'], [2, false, 'Fixed size: always 2% of the starting balance ($100), no compounding']]) md.push('', `## ${n}`, '', '| Rule | End balance | Profit | % | Per year | Max DD $ | Max DD % | Lowest balance | Middle loss | Losing run | Bad fills |', '|---|---|---|---|---|---|---|---|---|---|---|', ...K.map(k => { const m = money(T[k][0], pct, grow), b = money(T[k][1], pct, grow); return `| ${k} | $${Math.round(m.w).toLocaleString('en-US')} | ${f(m.w - START)} | ${((m.w / START - 1) * 100).toFixed(0)}% | ${m.y.map(([d, p]) => `${f(d)} (${p.toFixed(0)}%)`).join(' / ')} | $${Math.round(m.dd).toLocaleString('en-US')} | ${(100 * m.ddp).toFixed(0)}% | $${Math.round(m.low).toLocaleString('en-US')} | $${m.loss.toFixed(0)} | ${m.worst} | ${f(b.w - START)} (${((b.w / START - 1) * 100).toFixed(0)}%) |`; }));
writeFileSync(new URL('./percoco-dollars-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
