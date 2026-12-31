// Blind test of the six scouts, after the prompt James sent: one coin that is about to rise 50% within 10 days among 99 that will not,
// every chart cut at the close before the rise is counted. Luck hits 1 in 100. Then the question the blind test cannot answer:
// what 10 days in each scout's top pick really paid, every day, against the average coin.
import { readFileSync, writeFileSync } from 'node:fs';
import { isCoin, scout, JOBS, NEED, rnd } from '../../explore/engine.mjs';
const D = JSON.parse(readFileSync(new URL('../data/daily.json', import.meta.url))), H = 10, WIN = 1.5, DULL = 1.2, COST = .003;
for (const c in D) if (!isCoin(c)) delete D[c];
const btc = new Map(D.BTC.k.map((x, i) => [x[0], i])), days = new Map();
for (const c in D) { const k = D[c].k; let hot = -99; for (let i = NEED - 1; i < k.length; i++) { if (k[i][0] - k[i - NEED + 1][0] !== NEED - 1) continue; const j = btc.get(k[i][0]); if (j == null || j < NEED - 1) continue;
  const s = scout(k.slice(i - NEED + 1, i + 1), D.BTC.k.slice(j - NEED + 1, j + 1)); if (!s) continue; let hi = 0, e = i; while (e + 1 < k.length && k[e + 1][0] <= k[i][0] + H) { e++; hi = Math.max(hi, k[e][2]); }
  const up = hi / k[i][4], first = up >= WIN && k[i][0] - hot > 20; if (up >= WIN) hot = k[i][0]; const d = k[i][0]; if (!days.has(d)) days.set(d, []); days.get(d).push({ c, s: JOBS.map(x => s[x].s), up, first, r: e > i ? k[e][4] / k[i][4] - 1 : null }); } }
const lastDay = D.BTC.k.at(-1)[0] - H, all = [...days.keys()].filter(d => d <= lastDay).sort((a, b) => a - b), R = rnd(2026), rounds = [], pay = [];
const top = (l, j) => l.reduce((a, b) => b.s[j] > a.s[j] ? b : a);
for (const d of all) { const l = days.get(d), dull = l.filter(x => x.up < DULL);
  if (dull.length >= 99) for (const w of l.filter(x => x.first)) { const p = [...dull]; for (let i = 0; i < 99; i++) { const j = i + Math.floor(R() * (p.length - i)); [p[i], p[j]] = [p[j], p[i]]; } const t = [...p.slice(0, 99), w]; rounds.push({ d, c: w.c, hit: JOBS.map((_, j) => top(t, j) === w ? 1 : 0) }); }
  const x = l.filter(y => y.r != null); if (x.length >= 30) pay.push({ d, mkt: x.reduce((a, y) => a + y.r, 0) / x.length, r: JOBS.map((_, j) => top(x, j).r - COST) }); }
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, med = a => [...a].sort((x, y) => x - y)[a.length >> 1], iso = d => new Date(d * 864e5).toISOString().slice(0, 10), last50 = rounds.slice(-50), out = {};
JOBS.forEach((j, i) => { const h = rounds.reduce((a, x) => a + x.hit[i], 0); let bestOther = 0; const recent = pay.filter(x => x.d > lastDay - 1096), py = f => pay.filter(f).map(x => x.r[i]);
  out[j] = { hits: h, rounds: rounds.length, last50: last50.reduce((a, x) => a + x.hit[i], 0), avg: mean(py(() => 1)), mid: med(py(() => 1)), won: mean(py(() => 1).map(x => +(x > 0))), avg3y: mean(recent.map(x => x.r[i])), mid3y: med(recent.map(x => x.r[i])) }; });
const recent = pay.filter(x => x.d > lastDay - 1096), sum = { from: iso(rounds[0].d), to: iso(rounds.at(-1).d), last50from: iso(last50[0].d), coins: Object.keys(D).length, gone: Object.values(D).filter(x => x.st !== 'TRADING').length, payFrom: iso(pay[0].d), days: pay.length, market: mean(pay.map(x => x.mkt)), market3y: mean(recent.map(x => x.mkt)), scouts: out };
writeFileSync(new URL('./scouts.json', import.meta.url), JSON.stringify(sum, null, 1)); console.log(JSON.stringify(sum, null, 1));
for (let y = 2019; y <= 2026; y++) { const r = rounds.filter(x => iso(x.d).startsWith(y)); if (r.length) console.log(y, r.length, JOBS.map((j, i) => j + ' ' + r.reduce((a, x) => a + x.hit[i], 0)).join('  ')); }
