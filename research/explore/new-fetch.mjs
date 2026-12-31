// The first 14 days, in 15-minute candles, of every coin when its USDT pair opened on Binance spot (2019 on). Needs daily.json.
// A coin that already traded against BTC on Binance more than 2 days earlier is not new and is left out. Output: research/data/new.json
import { readFileSync, writeFileSync } from 'node:fs';
import { isCoin } from '../../explore/engine.mjs';
const D = new URL('../data/', import.meta.url), daily = JSON.parse(readFileSync(new URL('daily.json', D))), B = 'https://data-api.binance.vision/api/v3/klines?';
const get = async p => { for (let a = 0; ; a++) { try { const r = await fetch(B + p); if (r.ok) return await r.json(); if (r.status === 400) return []; throw new Error(r.status); } catch (e) { if (a > 6) throw e; await new Promise(k => setTimeout(k, 2000 * (a + 1))); } } };
const from = Date.UTC(2019, 0, 1) / 864e5, list = Object.entries(daily).filter(([n, x]) => isCoin(n) && x.k.length > 15 && x.k[0][0] >= from).map(([n, x]) => [n, x.k[0][0]]), out = {}; let i = 0, old = 0;
await Promise.all(Array.from({ length: 16 }, async () => { while (i < list.length) { const [n, d] = list[i++], b = await get(`symbol=${n}BTC&interval=1d&startTime=0&limit=1`);
  if (b.length && b[0][0] / 864e5 < d - 2) { old++; continue; } let t = d * 864e5, r = []; for (let j = 0; j < 2; j++) { const x = await get(`symbol=${n}USDT&interval=15m&startTime=${t}&limit=1000`); r.push(...x); if (x.length < 1000) break; t = x.at(-1)[0] + 1; }
  out[n] = r.slice(0, 1344).map(k => [k[0], +k[1], +k[2], +k[3], +k[4], +k[7], +k[10]]); } }));
writeFileSync(new URL('new.json', D), JSON.stringify(out)); console.log(list.length, 'pairs since 2019,', old, 'not new,', Object.keys(out).length, 'kept');
