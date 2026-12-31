// Daily candles of every coin that ever traded against USDT on Binance spot, coins that were taken off included.
// Node's fetch needs NODE_USE_ENV_PROXY=1 behind a proxy. Output: research/data/daily.json (not in git).
import { writeFileSync, mkdirSync } from 'node:fs';
import { isCoin } from '../../explore/engine.mjs';
const B = 'https://data-api.binance.vision/api/v3/', dir = new URL('../data/', import.meta.url); mkdirSync(dir, { recursive: true });
const get = async p => { for (let a = 0; ; a++) { try { const r = await fetch(B + p); if (r.ok) return await r.json(); if (r.status === 400) return []; throw new Error(r.status); } catch (e) { if (a > 5) throw e; await new Promise(k => setTimeout(k, 2000 * (a + 1))); } } };
const info = await get('exchangeInfo?permissions=SPOT&showPermissionSets=false');
let all = info.symbols.filter(s => s.quoteAsset === 'USDT').map(s => [s.baseAsset, s.status]);
if (!all.some(x => x[1] !== 'TRADING')) { const i2 = await get('exchangeInfo?symbolStatus=BREAK&permissions=SPOT'); all = all.concat((i2.symbols || []).filter(s => s.quoteAsset === 'USDT').map(s => [s.baseAsset, s.status])); }
const list = all.filter(([b]) => isCoin(b)), out = {}; let n = 0;
await Promise.all(Array.from({ length: 10 }, async () => { while (n < list.length) { const [b, st] = list[n++]; let t = 0, rows = [];
  for (;;) { const r = await get(`klines?symbol=${b}USDT&interval=1d&limit=1000&startTime=${t}`); rows.push(...r); if (r.length < 1000) break; t = r.at(-1)[0] + 1; }
  // day number, open, high, low, close, volume in dollars, dollars bought at market
  out[b] = { st, k: rows.filter(x => x[6] < Date.now()).map(x => [x[0] / 864e5, +x[1], +x[2], +x[3], +x[4], +x[7], +x[10]]) }; } }));
writeFileSync(new URL('daily.json', dir), JSON.stringify(out));
console.log(list.length, 'coins,', list.filter(x => x[1] !== 'TRADING').length, 'no longer traded,', Object.values(out).reduce((a, x) => a + x.k.length, 0), 'days');
