// James, Dec 24: find a way to +100% to +300% in one month, compounding. Tested here: a one-month attempt with a separate part of the balance (the pot).
//   node research/month-attempt.mjs            ; add `double` for how long it takes to double (needs research/data/adv-<coin>-5m.json, see fetch-klines.mjs)
// The attempt compounds, stops and keeps the money once the target is reached, and can never lose more than the pot.
// The bot's 30m breakout with other ranges, stops, targets, hours, positions and sizes. Settings are CHOSEN on one half of the four years and JUDGED on the
// other half (both ways round), and on eight coins that no setting was ever chosen on. A window starts every day; there are only about 48 separate months.
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { aggregateTf, breakoutSignals, breakoutRule, normSpec, inHours } from '../bot/spec.mjs';
const MAIN = ['BTC', 'ETH', 'SOL', 'XRP'], NEW = [['BNB', 'DOGE', 'ADA', 'AVAX'], ['LINK', 'LTC', 'DOT', 'BCH']];
const DAY = 864e5, M5 = 3e5, T0 = Date.UTC(2022, 11, 24) + 6 * DAY, T1 = Date.UTC(2026, 11, 23), MID = Date.UTC(2024, 11, 24), LEN = 30 * DAY;
const LOOKS = [10, 20, 40, 80], STOPS = [2, 3], RRS = [2, 3, 4, 6, 8], HOURS = ['any', 'ny'], SLOTS = [1, 2, 4], RISKS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.33, 0.5], MODES = ['compound', 'fixed'];
const COSTS = [0.001, 0.002], TARGETS = [2, 4], LEV = 50; // 0.10% in and out as in the other tests; 0.20% = bad fills. LEV: all positions together at most 50 times the pot, above that Binance would liquidate before the stop

function load(coins) { return coins.map(s => { const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })); return { m, at: new Map(m.map((c, i) => [c.t, i])), m30: aggregateTf(m, M5, 18e5) }; }); }
/* Every signal with its own outcome, as if it was taken: k coin, o entry time, x exit time, stop and move in parts of the entry price. */
function signals(D, look, stopAtr, rrs) {
  const G = breakoutRule({ brk: { look, stopAtr, rr: 4 } }), ny = normSpec({ hours: 'ny' }), out = Object.fromEntries(rrs.map(r => [r, []]));
  D.forEach(({ m, at, m30 }, k) => { for (const [t, g] of breakoutSignals(m30, G)) { const i = at.get(t - M5); if (i == null || !g.lively) continue; const e = m[i].c, d = g.dir; if (G.fee * e / g.stop > G.maxCost) continue;
    const w = new Date(t).getUTCDay(), base = { k, o: t, stop: g.stop / e, ny: w > 0 && w < 6 && inHours(ny, t) }, sl = e - d * g.stop; let left = rrs.map(r => [r, e + d * r * g.stop]);
    for (let j = i + 1; j < m.length && left.length; j++) { const c = m[j], put = (r, px) => out[r].push({ ...base, x: c.t + M5, move: (px - e) * d / e, rr: r });
      if ((c.o - sl) * d <= 0 || (d > 0 ? c.l <= sl : c.h >= sl)) { const px = (c.o - sl) * d <= 0 ? c.o : sl; left.forEach(([r]) => put(r, px)); left = []; }
      else left = left.filter(([r, tp]) => { if (d > 0 ? c.h >= tp : c.l <= tp) { put(r, tp); return false; } return true; }); } } });
  for (const r of rrs) out[r].sort((a, b) => a.o - b.o || a.k - b.k); return out;
}
/* One attempt from `from`, starting with 1. Sized so that one win never takes more than is still needed; all open stops together never risk more than is left. */
function attempt(l, i, { risk, slots, mode, cost, target, len = LEN, floor = 0.1 }, from) {
  const to = from + len; let w = 1, open = [], at = 0, pos = 0; // at: money at the open stops, pos: size of the open positions
  const settle = t => { while (open.length) { let b = 0; for (let j = 1; j < open.length; j++) if (open[j].x < open[b].x) b = j; const p = open[b]; if (p.x > t) return 0; open.splice(b, 1); at -= p.r; pos -= p.n; w = Math.max(0, w + p.g); if (w >= target * 0.999) return p.x <= to ? 1 : 2; if (w < floor) return -1; } return 0; };
  for (; i < l.length && l[i].o < to; i++) { const g = l[i], s = settle(g.o); if (s) return { s, w }; if (open.length >= slots || open.some(p => p.k === g.k)) continue;
    const full = 1 + cost / g.stop, gain = g.rr - cost / g.stop; // loss and win per dollar at the stop, costs included
    const r = Math.min(risk * (mode === 'compound' ? w : 1), (w - at) / full, (target - w) / gain, (LEV * w - pos) * g.stop); if (r < 0.01) continue;
    open.push({ k: g.k, x: g.x, r: r * full, n: r / g.stop, g: r / g.stop * (g.move - cost) }); at += r * full; pos += r / g.stop; }
  const s = settle(Infinity); return { s: s === 2 ? 0 : s, w };
}
const starts = Array.from({ length: Math.floor((T1 - LEN - T0) / DAY) }, (_, i) => T0 + i * DAY);
function score(l, o) { let i = 0; const r = { all: [0, 0, 0, 0], a: [0, 0, 0, 0], b: [0, 0, 0, 0] }, list = []; // windows, reached, 90% lost, sum of the end
  for (const f of starts) { while (i < l.length && l[i].o < f) i++; const z = attempt(l, i, o, f), end = z.s === 1 ? o.target : z.w; list.push([z.s === 1, end]);
    for (const h of [r.all, f + LEN <= MID ? r.a : f >= MID ? r.b : null]) if (h) { h[0]++; if (z.s === 1) h[1]++; if (z.s === -1) h[2]++; h[3] += end; } }
  return { r, list }; }
if (!isMainThread) {
  const D = load(workerData.coins), out = [];
  for (const [look, stop] of workerData.jobs) { const S = signals(D, look, stop, RRS); for (const rr of RRS) for (const hours of HOURS) { const l = hours === 'any' ? S[rr] : S[rr].filter(g => g.ny);
    for (const slots of SLOTS) for (const risk of RISKS) for (const mode of MODES) for (const target of TARGETS) for (const cost of COSTS) { const { r, list } = score(l, { risk, slots, mode, cost, target });
      out.push({ id: [look, stop, rr, hours, slots, risk, mode].join('|'), target, cost, ...r, months: Array.from({ length: 48 }, (_, m) => m * 30).filter(m => list[m]).map(m => list[m]) }); } } }
  parentPort.postMessage(out);
} else if (process.argv[2] === 'double') {
  // How long until the balance doubles when nothing stops after a month: the New York rule on the whole balance, compounding.
  const md = ['# How long to double, compounding, New York hours', '', 'Range 20, stop 3 ATR, target 4R, 4 coins, up to 4 positions, no loss stop per day or week. Cells: doubled / halved first, of all start days that have the full time ahead of them.', '', '| Coins | Risk a trade | Cost | 1 month | 3 months | 6 months | 12 months |', '|---|---|---|---|---|---|---|'];
  for (const [n, c] of [['BTC ETH SOL XRP', MAIN], ...NEW.map(x => [x.join(' '), x])]) { const l = signals(load(c), 20, 3, [4])[4].filter(g => g.ny);
    for (const risk of [0.01, 0.02, 0.03, 0.05, 0.07, 0.1]) for (const cost of COSTS) md.push(`| ${n} | ${+(risk * 100).toFixed(1)}% | ${cost * 100}% | ` + [30, 91, 182, 365].map(d => { let i = 0, h = 0, b = 0, m = 0;
      for (let f = T0; f + d * DAY <= T1; f += DAY) { while (l[i].o < f) i++; const z = attempt(l, i, { risk, slots: 4, mode: 'compound', cost, target: 2, len: d * DAY, floor: 0.5 }, f); m++; if (z.s === 1) h++; if (z.s === -1) b++; } return `${(100 * h / m).toFixed(0)}% / ${(100 * b / m).toFixed(0)}%`; }).join(' | ') + ' |'); }
  writeFileSync(new URL('./month-double-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
} else if (process.argv[2] === 'beside') {
  // The version in the app (strategy.goal in bot/spec.mjs): Bot 1's rule, one position, sized so that one win is enough, next to a main bot on the same coins. The try takes a coin first; a coin the main bot holds is closed to it.
  const one = (l, i, held, { cost, floor, main }, from) => { const to = from + LEN; let w = 1, p = null; const h = { ...held }, settle = t => { if (p && p.x <= t) { const q = p; p = null; w = Math.max(0, w + q.g); if (w >= 1.999) return q.x <= to ? 1 : 2; } return 0; };
    for (; i < l.length && l[i].o < to; i++) { const g = l[i], s = settle(g.o); if (s) return { s, w }; const busy = h[g.k] > g.o;
      if (!p && g.ny && !busy) { const r = Math.min(Math.max(1, w) / 3, (w - floor) / (1 + cost / g.stop), (2 - w) / (g.rr - cost / g.stop), LEV * w * g.stop); if (r >= 0.02) { p = { k: g.k, x: g.x, g: r / g.stop * (g.move - cost) }; continue; } }
      if (!busy && !(p && p.k === g.k) && (main === 'any' || g.ny)) h[g.k] = g.x; }
    return { s: settle(Infinity) === 1 ? 1 : 0, w }; };
  const md = ['# The one-month try next to the main bot: +100% in 30 days', '', 'Cells: reached +100% / ended within 5 points of the floor / average result. 30-day windows, one starting each day, four years.', '', '| Main bot | Floor | Cost | BTC ETH SOL XRP | BNB DOGE ADA AVAX | LINK LTC DOT BCH | Reached, average |', '|---|---|---|---|---|---|---|'], S = [MAIN, ...NEW].map(c => signals(load(c), 20, 3, [4])[4]);
  for (const main of ['ny', 'any']) for (const floor of [0, 0.3, 0.5, 0.7]) for (const cost of COSTS) { const r = S.map(l => { let i = 0, h = 0, b = 0, m = 0; const held = {};
    for (const f of starts) { for (; i < l.length && l[i].o < f; i++) if (!(held[l[i].k] > l[i].o) && (main === 'any' || l[i].ny)) held[l[i].k] = l[i].x; const z = one(l, i, held, { cost, floor, main }, f), e = z.s === 1 ? 2 : z.w; h += z.s === 1; b += e <= floor + 0.05; m += e; } const n = starts.length; return [100 * h / n, 100 * b / n, 100 * m / n - 100]; });
    md.push(`| ${main === 'ny' ? 'New York' : '24 hours'} | ${floor * 100}% | ${cost * 100}% | ${r.map(x => x.map(v => v.toFixed(0) + '%').join(' / ')).join(' | ')} | ${(r.reduce((a, x) => a + x[0], 0) / 3).toFixed(0)}% |`); }
  writeFileSync(new URL('./month-beside-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
} else {
  const run = coins => { const jobs = LOOKS.flatMap(a => STOPS.map(b => [a, b])); return Promise.all([0, 1, 2, 3].map(n => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { coins, jobs: jobs.filter((_, i) => i % 4 === n) } }); w.on('message', ok); w.on('error', no); }))).then(x => x.flat()); };
  const res = {}; for (const [n, c] of [['main', MAIN], ['new1', NEW[0]], ['new2', NEW[1]]]) { res[n] = await run(c); console.error(n, res[n].length); }
  writeFileSync('/tmp/month-attempt.json', JSON.stringify(res));
  report(res);
}
function report(res) {
  const P = (x, i) => 100 * x[i] / x[0], avg = v => v.reduce((a, b) => a + b, 0) / v.length, key = r => `${r.id}/${r.target}/${r.cost}`, ix = Object.fromEntries(Object.entries(res).map(([n, l]) => [n, new Map(l.map(r => [key(r), r]))]));
  const at = (n, id, t, c) => ix[n].get(`${id}/${t}/${c}`), cell = v => `${avg(v.map(x => P(x, 1))).toFixed(0)}% / ${avg(v.map(x => P(x, 2))).toFixed(0)}% / ${(avg(v.map(x => P(x, 3))) - 100).toFixed(0)}%`;
  const md = ['# One-month attempt with a separate pot: +100% or +300%, then stop', '', 'Cells: reached the target / 90% of the pot lost / average result of the pot. 30-day windows, one starting each day (about 48 separate months, so plus or minus 14 points).',
    `Setting = range | stop ATR | target R | hours | positions | risk per trade | compound (of what is left) or fixed (of the starting pot). ${res.main.length / 4} settings searched. A fair coin toss without costs gives 50% for +100% and 25% for +300%.`];
  for (const t of TARGETS) { const M = res.main.filter(r => r.target === t && r.cost === 0.001);
    md.push('', `## +${(t - 1) * 100}%`, '', '| 50 best settings, chosen by | on | There | Other half | Other half, bad fills | 8 new coins | 8 new coins, bad fills |', '|---|---|---|---|---|---|---|');
    for (const [nm, i] of [['reached', 1], ['average result', 3]]) for (const [a, b, y] of [['a', 'b', 'years 1-2'], ['b', 'a', 'years 3-4']]) { const top = [...M].sort((p, q) => P(q[a], i) - P(p[a], i)).slice(0, 50), nw = c => top.flatMap(r => ['new1', 'new2'].map(n => at(n, r.id, t, c).all));
      md.push(`| ${nm} | ${y} | ${cell(top.map(r => r[a]))} | ${cell(top.map(r => r[b]))} | ${cell(top.map(r => at('main', r.id, t, 0.002)[b]))} | ${cell(nw(0.001))} | ${cell(nw(0.002))} |`); }
    md.push('', '| Single setting | Cost | 4 coins | BNB DOGE ADA AVAX | LINK LTC DOT BCH | Typical month (median) on the 3 sets | 48 separate months, pot refilled: months won / sum in pots |', '|---|---|---|---|---|---|---|');
    const all = M.map(r => { const v = Object.keys(res).map(n => at(n, r.id, t, 0.001).all); return { id: r.id, h: avg(v.map(x => P(x, 1))), m: avg(v.map(x => P(x, 3))) }; }), best = k => [...all].sort((p, q) => q[k] - p[k]).slice(0, 3).map(x => x.id);
    for (const id of [...new Set([...best('h'), ...best('m'), '20|3|4|any|4|0.05|compound', '20|3|4|ny|4|0.05|compound', '20|3|4|any|1|0.25|compound'])]) for (const c of COSTS) { const v = Object.keys(res).map(n => at(n, id, t, c));
      md.push(`| ${id.replaceAll('|', ' \u00b7 ')} | ${c * 100}% | ${v.map(r => cell([r.all])).join(' | ')} | ${v.map(r => ((r.months.map(m => m[1]).sort((p, q) => p - q)[r.months.length >> 1] - 1) * 100).toFixed(0) + '%').join(' ')} | ${v.map(r => `${r.months.filter(m => m[0]).length} / ${(r.months.reduce((s, m) => s + m[1] - 1, 0)).toFixed(1)}`).join(', ')} |`); } }
  writeFileSync(new URL('./month-attempt-results.md', import.meta.url), md.join('\n') + '\n'); console.log(md.join('\n'));
}
