// Downloads Binance spot 1m candles (public, no keys) into research/data/<coin>-1m.bin (git-ignored): Float64 rows t,o,h,l,c,v.
//   node research/fetch-1m.mjs <fromMs> <toMs>        COINS=BTC,ETH picks coins
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
const COINS = (process.env.COINS || 'BTC,ETH,SOL,XRP').split(','), day = 864e5, from = Math.floor(+process.argv[2] / day) * day, to = Math.floor(+process.argv[3] / day) * day, dir = new URL('./data/', import.meta.url); mkdirSync(dir, { recursive: true });
for (const s of COINS) {
  const f = new URL(`${s}-1m.bin`, dir); if (existsSync(f)) continue;
  const at = []; for (let t = from; t < to; t += 6e7) at.push(t);
  const parts = new Array(at.length); let n = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (n < at.length) { const i = n++;
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=${s}USDT&interval=1m&limit=1000&startTime=${at[i]}&endTime=${Math.min(to, at[i] + 6e7) - 1}`; let r = null;
    for (let a = 0; a < 8; a++) { try { r = await fetch(u); if (r.ok) { parts[i] = (await r.json()).map(x => [x[0], +x[1], +x[2], +x[3], +x[4], +x[5]]); break; } } catch (e) { r = null; } await new Promise(k => setTimeout(k, 5000 * (a + 1))); }
    if (!parts[i]) throw new Error(`Binance ${r ? r.status : 'unreachable'}`); } }));
  const rows = parts.flat(); writeFileSync(f, Buffer.from(Float64Array.from(rows.flat()).buffer)); console.log(s, rows.length, new Date(rows[0][0]).toISOString(), new Date(rows.at(-1)[0]).toISOString());
}
