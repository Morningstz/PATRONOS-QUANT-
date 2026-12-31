// 15-minute candles, 12 months, of every coin that was among the 100 most traded on any day (chosen from the 30 days before that day).
// Needs research/data/daily.json (fetch.mjs). Output: research/data/m15.bin + m15.json (not in git).
import { readFileSync, writeFileSync } from 'node:fs';
import { isCoin } from '../../explore/engine.mjs';
const D = new URL('../data/', import.meta.url), daily = JSON.parse(readFileSync(new URL('daily.json', D)));
const END = Math.floor(Date.now() / 864e5), START = END - 365, B = 'https://data-api.binance.vision/api/v3/', Q = 9e5;
const names = Object.keys(daily).filter(isCoin), vol = names.map(n => { const a = new Float64Array(END + 1 - START + 31); for (const r of daily[n].k) { const i = r[0] - START + 31; if (i >= 0 && i < a.length) a[i] = r[5]; } return a; });
const top = [], used = new Set();
for (let d = 0; d < 365; d++) { const s = names.map((n, i) => { let v = 0, c = 0; for (let j = 1; j <= 30; j++) { const x = vol[i][d + 31 - j]; if (x) { v += x; c++; } } return [i, c >= 30 ? v : 0]; }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 100).map(x => names[x[0]]); top.push(s); s.forEach(x => used.add(x)); }
const list = [...used], N = 365 * 96, W = 5, buf = new Float32Array(list.length * N * W).fill(NaN), t0 = START * 864e5;
const get = async p => { for (let a = 0; ; a++) { try { const r = await fetch(B + p); if (r.ok) return await r.json(); if (r.status === 400) return []; throw new Error(r.status); } catch (e) { if (a > 6) throw e; await new Promise(k => setTimeout(k, 3000 * (a + 1))); } } };
const jobs = []; list.forEach((n, c) => { for (let s = 0; s < N; s += 1000) jobs.push([n, c, s]); }); let j = 0; console.log(list.length, 'coins', jobs.length, 'requests');
await Promise.all(Array.from({ length: 16 }, async () => { while (j < jobs.length) { const [n, c, s] = jobs[j++], e = Math.min(N, s + 1000);
  for (const k of await get(`klines?symbol=${n}USDT&interval=15m&limit=1000&startTime=${t0 + s * Q}&endTime=${t0 + e * Q - 1}`)) { const i = Math.round((k[0] - t0) / Q); if (i >= 0 && i < N) buf.set([+k[1], +k[2], +k[3], +k[4], +k[7]], (c * N + i) * W); } } }));
writeFileSync(new URL('m15.bin', D), Buffer.from(buf.buffer)); writeFileSync(new URL('m15.json', D), JSON.stringify({ list, top, N, W, t0 }));
let ok = 0; for (let i = 0; i < buf.length; i += W) if (buf[i] > 0) ok++; console.log('candles', ok);
