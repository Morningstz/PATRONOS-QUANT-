// Tests SPOT DCA BOT ETH DAN BTC (bot/dca.mjs, the bot's own code) on Binance daily candles since 2017, fees 0.1% a side, orders at the next day's open.
//   node research/spot-dca.mjs [--json]      needs research/data/dca-BTC.json and dca-ETH.json (downloaded on the first run)
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dcaView, dcaDecide, dcaNext, normDca, DCA } from '../bot/dca.mjs';
const dir = new URL('./data/', import.meta.url), DAY = 864e5, FEE = 0.001; mkdirSync(dir, { recursive: true });
export function load(s) { const f = new URL(`dca-${s}.json`, dir); if (!existsSync(f)) { let t = Date.UTC(2017, 7, 1), out = []; for (;;) { const r = JSON.parse(execFileSync('curl', ['-sS', '--fail', '--retry', '4', `https://data-api.binance.vision/api/v3/klines?symbol=${s}USDT&interval=1d&limit=1000&startTime=${t}`], { maxBuffer: 1e9 })); out.push(...r.map(k => k.slice(0, 5).map(Number))); if (r.length < 1000) break; t = r.at(-1)[0] + DAY; } out.pop(); writeFileSync(f, JSON.stringify(out)); }
  return JSON.parse(readFileSync(f)).map(k => ({ t: k[0], o: k[1], h: k[2], l: k[3], c: k[4] })); }
const D = Object.fromEntries(DCA.coins.map(s => [s, load(s)])), N = D.BTC.length;
const V = Object.fromEntries(DCA.coins.map(s => [s, D[s].map((_, i) => (i < 199 ? null : dcaView(D[s].slice(Math.max(0, i + 1 - DCA.days), i + 1))))]));
const PLAIN = v => ({ ...v, atSup: false, atRes: false }); // the same schedule without reading any level: buys only
export function run(cfg, i0, i1, plain = false) {
  const H = Object.fromEntries(DCA.coins.map(s => [s, { qty: 0, cost: 0, st: {} }])); let cash = cfg.pot, peak = cash, low = cash, dd = 0, buys = 0, sells = 0, won = 0;
  for (let i = i0; i < i1; i++) { for (const s of DCA.coins) { const h = H[s], v = plain ? PLAIN(V[s][i]) : V[s][i], d = dcaDecide(v, h, cash, cfg, h.st), px = D[s][i + 1].o; h.st = dcaNext(d, Math.floor(v.t / DAY), h.st);
      if (d.k === 'buy') { h.qty += d.usd * (1 - FEE) / px; h.cost += d.usd; cash -= d.usd; buys++; }
      if (d.k === 'sell') { const f = d.pct / 100, got = h.qty * f * px * (1 - FEE); cash += got; won += got > h.cost * f; h.qty *= 1 - f; h.cost *= 1 - f; sells++; } }
    const eq = cash + DCA.coins.reduce((a, s) => a + H[s].qty * D[s][i + 1].c, 0); peak = Math.max(peak, eq); low = Math.min(low, eq); dd = Math.max(dd, 1 - eq / peak); if (i === i1 - 1) return { usd: eq - cfg.pot, pct: (eq / cfg.pot - 1) * 100, dd: dd * 100, low, buys, sells, won, cash }; } }
const at = (y, m, d = 1) => D.BTC.findIndex(x => x.t >= Date.UTC(y, m, d)), a = at(2018, 2, 10), mid = at(2022, 6), e = N - 1, med = l => [...l].sort((x, y) => x - y)[l.length >> 1];
export function table(cfg, plain) { const w = []; for (let i = a; i + 730 <= e; i += 30) w.push(run(cfg, i, i + 730, plain)); return { first: run(cfg, a, mid, plain), second: run(cfg, mid, e, plain), two: { n: w.length, up: w.filter(x => x.pct > 0).length, mid: med(w.map(x => x.usd)), worst: Math.min(...w.map(x => x.usd)), best: Math.max(...w.map(x => x.usd)), dd: med(w.map(x => x.dd)) } }; }
if (process.argv[1].endsWith('spot-dca.mjs')) {
  const $ = v => (v < 0 ? '-$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US'), row = (n, r) => `| ${n} | ${$(r.first.usd)} (${r.first.pct.toFixed(0)}%), drop ${r.first.dd.toFixed(0)}% | ${$(r.second.usd)} (${r.second.pct.toFixed(0)}%), drop ${r.second.dd.toFixed(0)}% | ${$(r.two.mid)} | ${$(r.two.worst)} | ${r.two.up} of ${r.two.n} | ${r.first.sells + r.second.sells} |`;
  const rows = [], add = (n, c, p) => rows.push(row(n, table(normDca(c), p)));
  add('Plain DCA, same schedule, never sells', {}, true); add('THE BOT: $50 per coin a week, sells above +50%', {});
  add('sells above +30%', { gain: 0.3 }); add('every day $10', { every: 1, usd: 10 }); add('every 2 weeks $100', { every: 14, usd: 100 }); add('$25 a week', { usd: 25 }); add('$100 a week', { usd: 100 }); add('$25 a week, +30%', { usd: 25, gain: 0.3 }); add('$100 a week, +30%', { usd: 100, gain: 0.3 });
  console.log(`# SPOT DCA BOT ETH DAN BTC, test\n\nMade by research/spot-dca.mjs with the bot's own code (bot/dca.mjs). Capital $5,000 for BTC + ETH together, ${new Date(D.BTC[a].t).toISOString().slice(0, 10)} to ${new Date(D.BTC[e].t).toISOString().slice(0, 10)}, after fees (0.1% a side), orders at the next day's open. "drop" = deepest fall from a peak. 2 years = the result of starting on any of ${table(normDca({})).two.n} dates, 30 days apart.\n\n| Version | Mar 2018 - Jun 2022 | Jul 2022 - now | 2 years, middle result | 2 years, worst start | 2-year starts in profit | sells |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}`);
  console.log('\nNow:', DCA.coins.map(s => { const v = V[s].at(-1); return `${s} ${v.price} support ${v.sup && v.sup.p.toFixed(0)} resistance ${v.res && v.res.p.toFixed(0)} avg200 ${v.avg200.toFixed(0)} atSup ${v.atSup} atRes ${v.atRes}`; }).join(' · '));
  // every choice in the app menu, in percent of the capital: [2 years middle, worst, starts in profit %, first half, second half, deepest drop]
  if (process.argv.includes('--json')) { const o = {}, r1 = x => Math.round(x * 10) / 10; for (const pot of [1000, 2500, 5000]) for (const usd of [10, 25, 50, 100]) for (const every of [1, 7, 14]) for (const gain of [0.3, 0.5]) { const r = table(normDca({ pot, usd, every, gain })); o[[pot, usd, every, gain].join('|')] = [r.two.mid / pot * 100, r.two.worst / pot * 100, r.two.up / r.two.n * 100, r.first.pct, r.second.pct, Math.max(r.first.dd, r.second.dd)].map(r1); }
    writeFileSync(new URL('./spot-dca.json', import.meta.url), JSON.stringify(o)); }
}
