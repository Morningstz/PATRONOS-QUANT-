// Downloads Binance spot candles (public, no keys) into research/data/ (git-ignored).
//   node research/fetch-klines.mjs <tf> <days> [endMs] [name]     COINS=BNB,DOGE picks other coins; name replaces <tf> in the file name
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
export const COINS = process.env.COINS ? process.env.COINS.split(',') : ['BTC', 'ETH', 'SOL', 'XRP'], MS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5 };
const [tf, days] = [process.argv[2] || '1h', +(process.argv[3] || 1095)], dir = new URL('./data/', import.meta.url); mkdirSync(dir, { recursive: true });
const end = Math.floor((+process.argv[4] || Date.now()) / 36e5) * 36e5, start = end - days * 864e5;
for (const s of COINS) {
  const f = new URL(`adv-${s}-${process.argv[5] || tf}.json`, dir); if (existsSync(f)) continue;
  const at = []; for (let t = start; t < end; t += 1000 * MS[tf]) at.push(t);
  const parts = new Array(at.length); let n = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (n < at.length) { const i = n++;
    const u = `https://data-api.binance.vision/api/v3/klines?symbol=${s}USDT&interval=${tf}&limit=1000&startTime=${at[i]}&endTime=${Math.min(end, at[i] + 1000 * MS[tf]) - 1}`;
    let r = null; for (let a = 0; a < 5; a++) { try { r = await fetch(u); if (r.ok) break; } catch (e) { r = null; } await new Promise(k => setTimeout(k, 1500 * (a + 1))); }
    if (!r || !r.ok) throw new Error('Binance ' + (r ? r.status : 'unreachable'));
    parts[i] = (await r.json()).map(x => [x[0], +x[1], +x[2], +x[3], +x[4], +x[5], +x[9]]); } }));
  const out = parts.flat(); writeFileSync(f, JSON.stringify(out)); console.log(s, tf, out.length, new Date(out[0][0]).toISOString(), new Date(out.at(-1)[0]).toISOString());
}
