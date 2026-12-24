// The one-month try (strategy.goal, $500, floor 50%) next to James's setup of Dec 24 2026: breakout at the New York open with half running on, plus the slow 4h trend.
//   node research/goal-beside.mjs      (candles as in trend-beside.mjs)
// Asked: does the longer holding of the main bot lower the odds of the try, and what does the try cost the main bot (coins it takes first, and the shared 5% daily stop)?
import { readFileSync, writeFileSync } from 'node:fs';
import { aggregateTf, applyPreset, breakoutRule, breakoutSignals, breakoutHours, goalRisk, normSpec, stepTrend, swingStops, TREND } from '../bot/spec.mjs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], DAY = 864e5, M5 = 3e5, LEN = 30 * DAY, WALLET = 5900, FUND = 0.0001, CAP = 100, NOTIONAL = 12500;
const read = s => JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5] }));
const spec = normSpec({ ...applyPreset({}, 'ny'), size: { cap: CAP }, trend: { on: true, rr: 3 }, mng: { run: 1 } }), G = breakoutRule(spec), sig = [], trend = [];
let T0, T1;
/* Every breakout signal with both outcomes: px, x = the whole trade closes at 1:4 (the try); end, gx = half runs on (the main bot). */
MAIN.forEach((s, k) => {
  const m = read(s), at = new Map(m.map((c, i) => [c.t, i])), m30 = aggregateTf(m, M5, 18e5), sw = swingStops(m30, G); T0 = m[0].t; T1 = m.at(-1).t;
  for (const [t, g] of breakoutSignals(m30, G)) {
    const i = at.get(t - M5); if (i == null || !g.lively || !breakoutHours(spec, t)) continue;
    const e = m[i].c, d = g.dir; if (G.fee * e / g.stop > G.maxCost) continue;
    const sl = e - d * g.stop, tp = e + d * 4 * g.stop, usd = Math.min(CAP, NOTIONAL * g.stop / e); let px = null, x = 0, ran = false, st = sl, end = null, gx = 0;
    for (let j = i + 1; j < m.length && end == null; j++) {
      const c = m[j], hit = d > 0 ? c.h >= tp : c.l <= tp;
      if ((c.o - st) * d <= 0 || (d > 0 ? c.l <= st : c.h >= st)) { end = (c.o - st) * d <= 0 ? c.o : st; gx = c.t + M5; if (px == null) { px = end; x = gx; } }
      else { if (!ran && hit) { ran = true; st = e; px = tp; x = c.t + M5; } const n = ran && (sw.get(c.t + M5) || {})[d]; if (n && (n - st) * d > 0) st = n; }
    }
    if (end == null) continue;
    const R = ((ran ? 2 * g.stop : 0) + (ran ? 0.5 : 1) * (end - e) * d - G.fee * e) / g.stop;
    sig.push({ k, o: t, e, sl, stop: g.stop / e, x, move: (px - e) * d / e, gx, g: R * usd - (d > 0 ? FUND * (gx - t) / 288e5 * usd * e / g.stop : 0) });
  }
});
for (const s of TREND.coins) {
  const cs = read(s), r = stepTrend(cs, aggregateTf(cs, M5, TREND.tf), { engine: 'breakout', lastT: cs[0].t, pos: null }, spec, { marginUsd: 100, lev: 125, canOpen: true });
  for (const t of r.closed) trend.push({ tr: 1, k: 9, o: t.opened + M5, gx: t.t + M5, g: t.pnl });
}
const all = [...sig, ...trend].sort((a, b) => a.o - b.o || a.k - b.k);
/* 30 days from `from`: the main bot with or without the try. held: when the main bot is done with a coin it holds already. */
function month(i, held, from, goal, cost) {
  const to = from + LEN, open = [], h = { ...held }; let w = 500, p = null, done = goal ? '' : 'off', cash = 0, n = 0, skip = 0, big = 0, day = -1, d0 = WALLET, dl = 0;
  const roll = t => { const d = Math.floor(t / DAY); if (d !== day) { day = d; d0 = WALLET + cash + w - 500; dl = 0; } };
  const settle = t => {
    for (;;) {
      const next = open.filter(y => y.gx <= t).sort((a, b) => a.gx - b.gx)[0], mine = p && p.x <= t && (!next || p.x <= next.gx); if (!mine && !next) return;
      const q = mine ? p : next; roll(mine ? q.x : q.gx); dl -= q.g;
      if (mine) { w += q.g; p = null; big = Math.min(big, q.g); if (w >= 980) done = q.x <= to ? 'hit' : 'late'; else if (w <= 260) done = 'floor'; }
      else { cash += q.g; open.splice(open.indexOf(q), 1); }
    }
  };
  for (; i < all.length && all[i].o < to; i++) {
    const g = all[i]; settle(g.o); roll(g.o); const busy = !g.tr && h[g.k] > g.o;
    if (!g.tr && !done && !p && !busy) { const r = goalRisk({ usd: 500, floor: 50 }, w, g.e, g.sl); if (r > 1) { p = { k: g.k, x: g.x, g: r / g.stop * (g.move - cost) }; n++; continue; } }
    if (busy || (!g.tr && p && p.k === g.k)) continue;
    if (dl >= d0 * 0.05) { skip++; continue; }
    if (!g.tr) h[g.k] = g.gx; open.push(g);
  }
  settle(Infinity); return { done, w, cash, n, skip, big };
}
const usd = v => (v < 0 ? '-' : '+') + '$' + Math.abs(Math.round(v)), pc = (v, n) => (100 * v / n).toFixed(0) + '%', starts = []; for (let f = T0 + 50 * DAY; f + LEN < T1; f += DAY) starts.push(f);
const md = ['# The $500 one-month try next to the New York breakout (half runs on) and the 4h trend', '',
  `${new Date(T0).toISOString().slice(0, 10)} to ${new Date(T1).toISOString().slice(0, 10)}, a 30-day window starting every day, floor 50%, wallet $${WALLET}, shared 5% daily stop (the try itself is not stopped by it).`, '',
  '| Cost of the try | +100% | At the floor | Neither | Try, average | Trades of the try | Worst single loss | Main bot without the try | Main bot with it | Months where the day stop blocked more trades |', '|' + '---|'.repeat(10)];
for (const cost of [0.001, 0.002]) {
  let i = 0; const held = {}, s = { hit: 0, floor: 0, w: 0, n: 0, big: 0, a: 0, b: 0, sk: 0 }, n = starts.length;
  for (const f of starts) {
    for (; i < all.length && all[i].o < f; i++) if (!all[i].tr && !(held[all[i].k] > all[i].o)) held[all[i].k] = all[i].gx;
    const y = month(i, held, f, true, cost), z = month(i, held, f, false, cost);
    s.hit += y.done === 'hit'; s.floor += y.done === 'floor'; s.w += y.w - 500; s.n += y.n; s.big = Math.min(s.big, y.big); s.a += z.cash; s.b += y.cash; s.sk += y.skip > z.skip;
  }
  md.push(`| ${cost * 100}% | ${pc(s.hit, n)} | ${pc(s.floor, n)} | ${pc(n - s.hit - s.floor, n)} | ${usd(s.w / n)} | ${(s.n / n).toFixed(1)} | ${usd(s.big)} | ${usd(s.a / n)} | ${usd(s.b / n)} | ${pc(s.sk, n)} |`);
}
writeFileSync(new URL('./goal-beside-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
