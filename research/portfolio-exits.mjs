// Which exit rule and which strategy helps somebody who already holds a coin? Daily Binance candles, all coins, fees included.
// NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=~/.ccr/ca-bundle.crt node research/portfolio-exits.mjs
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { RULES, run, dca, atr, loC, WARMUP, FEE } from '../folio/engine.mjs';
const DIR = process.env.D1 || '/tmp/d1/'; mkdirSync(DIR, { recursive: true });
// living and dead coins (LUNC, FTT and others collapsed or were delisted), so the test is not only about winners
const COINS = 'BTC ETH SOL XRP BNB DOGE ADA AVAX LINK DOT TRX LTC BCH NEAR UNI ATOM MATIC SHIB FIL ETC XLM ALGO SAND MANA AXS APE ICP LUNC FTT WAVES XEM OMG EOS SRM HNT DASH ZEC NEO IOTA VET'.split(' ');
async function get(s) { const f = DIR + s + '.json'; if (existsSync(f)) return JSON.parse(readFileSync(f)); let out = [], end = '';
  for (;;) { const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${s}USDT&interval=1d&limit=1000${end}`); if (!r.ok) { console.error(s, r.status); break; } const k = await r.json(); if (!k.length) break; out = k.concat(out); if (k.length < 1000) break; end = '&endTime=' + (k[0][0] - 1); }
  out = out.map(k => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4] })).filter(c => c.t < Date.now() - 864e5); writeFileSync(f, JSON.stringify(out)); return out; }
const D = {}; for (const c of COINS) { const x = await get(c); if (x.length > 500) D[c] = x; }
const med = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)], q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * p)], avg = a => a.reduce((x, y) => x + y, 0) / a.length, P = v => (v * 100).toFixed(1) + '%';
const cut = Date.UTC(2022, 11, 30), L = []; const say = s => { L.push(s); console.log(s); };
say(`# Portfolio exits and strategies\n\n${Object.keys(D).length} coins (${Object.keys(D).join(', ')}), Binance daily candles up to ${new Date(D.BTC.at(-1).t).toISOString().slice(0, 10)}, fee ${FEE * 100}% per side, traded at the next day's open.\n`);
for (const [nm, a, b] of [['until 2022-12-30', 0, cut], ['after 2022-12-30', cut, Infinity]]) {
  say(`## Strategy per coin, ${nm}\n\n| Rule | coins | median return | average drop from the top | worst drop | beats holding | loses less at worst |\n|---|---|---|---|---|---|---|`); const R = {};
  for (const [c, cs] of Object.entries(D)) { const f = Math.max(WARMUP, cs.findIndex(x => x.t >= a)); let t = cs.length - 1; while (t > 0 && cs[t].t >= b) t--; if (t - f < 200) continue; for (const r of [...Object.keys(RULES), 'dca']) (R[r] = R[r] || {})[c] = r === 'dca' ? dca(cs, f, t) : run(cs, r, f, t); }
  for (const r in R) { const k = Object.keys(R[r]), v = k.map(c => R[r][c]); say(`| ${r} | ${k.length} | ${P(med(v.map(x => x.ret)))} | ${P(avg(v.map(x => x.dd)))} | ${P(Math.max(...v.map(x => x.dd)))} | ${k.filter(c => R[r][c].ret > R.hold[c].ret).length} | ${k.filter(c => R[r][c].dd < R.hold[c].dd).length} |`); }
  say(''); (globalThis.H = globalThis.H || []).push(R);
}
{ const [A, B] = H, ks = Object.keys(A.hold).filter(c => B.hold[c]); const score = x => x.ret / Math.max(.05, x.dd), rs = Object.keys(A);
  const pick = ks.map(c => rs.reduce((m, r) => score(A[r][c]) > score(A[m][c]) ? r : m)); const pk = ks.map((c, i) => B[pick[i]][c]);
  say(`## Does the best rule of the first half stay best?\n\nPicking each coin's own best rule on the first half gives, in the second half: median ${P(med(pk.map(x => x.ret)))}, average drop ${P(avg(pk.map(x => x.dd)))}. Same coins with one rule for all: ${rs.map(r => `${r} ${P(med(ks.map(c => B[r][c].ret)))} / ${P(avg(ks.map(c => B[r][c].dd)))}`).join(', ')}. The first-half winner was again the best in ${ks.filter((c, i) => rs.every(r => score(B[r][c]) <= score(B[pick[i]][c]))).length} of ${ks.length} coins (chance: about ${Math.round(ks.length / rs.length)}).\n`); }
// exits: you own the coin on some day. What happened next, under each exit? Every 5th day, looked at after 180 days; sold money stays cash.
const states = cs => { const w = RULES.breakout(cs); return cs.map((c, i) => w(i)); };
const EX = {
  hold: () => () => 1,
  'stop 3 ATR, never moved': (cs, i, A) => { const s = cs[i].c - 3 * A[i]; let on = 1; return j => on && cs[j].c < s ? (on = 0) : on; },
  'trail 3 ATR': (cs, i, A) => { let top = cs[i].c, on = 1; return j => { top = Math.max(top, cs[j].c); return on && cs[j].c < top - 3 * A[j] ? (on = 0) : on; }; },
  'trail 5 ATR': (cs, i, A) => { let top = cs[i].c, on = 1; return j => { top = Math.max(top, cs[j].c); return on && cs[j].c < top - 5 * A[j] ? (on = 0) : on; }; },
  'close at a new 20-day low (the app)': cs => { let on = 1; return j => on && cs[j].c <= loC(cs, j, 20) ? (on = 0) : on; },
  'half at +6 ATR, rest trail 3 ATR': (cs, i, A) => { let top = cs[i].c, on = 1; const g = cs[i].c + 6 * A[i]; let half = false; return j => { top = Math.max(top, cs[j].c); if (cs[j].c >= g) half = true; if (cs[j].c < top - 3 * A[j]) on = 0; return on ? (half ? .5 : 1) : 0; }; },
  'sell all at +6 ATR, stop 3 ATR': (cs, i, A) => { const g = cs[i].c + 6 * A[i], s = cs[i].c - 3 * A[i]; let on = 1; return j => on && (cs[j].c >= g || cs[j].c < s) ? (on = 0) : on; },
};
for (const [nm, a, b] of [['until 2022-12-30', 0, cut], ['after 2022-12-30', cut, Infinity]]) for (const up of [true, false]) {
  say(`## Exit after 180 days, ${nm}, 55/20 rule ${up ? 'IN' : 'OUT of'} the coin that day\n\n| Exit | cases | average | median | worst 10% | best 10% |\n|---|---|---|---|---|---|`);
  for (const [e, mk] of Object.entries(EX)) { const v = [];
    for (const cs of Object.values(D)) { const A = atr(cs), M = states(cs); for (let i = WARMUP; i + 181 < cs.length; i += 5) { if (cs[i].t < a || cs[i + 181].t >= b || M[i] !== up) continue; const f = mk(cs, i, A); let part = 1, cash = 0; const p0 = cs[i].c; for (let j = i; j < i + 180 && part; j++) { const w = f(j); if (w < part) { cash += (part - w) * cs[j + 1].o * (1 - FEE); part = w; } } v.push((cash + part * cs[i + 180].c) / p0 - 1); } }
    say(`| ${e} | ${v.length} | ${P(avg(v))} | ${P(med(v))} | ${P(q(v, .1))} | ${P(q(v, .9))} |`); } say(''); }
writeFileSync(new URL('portfolio-exits-results.md', import.meta.url), L.join('\n') + '\n');
