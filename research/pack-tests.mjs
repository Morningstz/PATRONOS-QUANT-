// Packs every 30m breakout signal of the last four years, with how each stop and target would have ended, so the app can test any combination itself.
//   node research/pack-tests.mjs     -> public/vendor/b30-4y-v1-<range>.bin (gzip), one per range, read by builder/tester.js
// Length (4 bytes), header (JSON): {from, to, coins, stops, rrs, look, n}. Per signal, sorted by time: minutes/30 since the previous (varint), then one
// varint (coin, direction, lively), the ATR as a share of the price (varint, 1e-6), then for every stop and target a varint: exit after n 5m candles * 2 + won.
// A 5-minute candle that opens past the stop is counted as a stop at its price; that small difference is checked against settings-grid.json in the tests.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { aggregateTf, breakoutSignals, breakoutRule } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], LOOKS = [10, 20, 40, 80], STOPS = [2, 2.5, 3, 3.5, 4], RRS = [2, 3, 4, 5, 6], M5 = 3e5;
const D = COINS.map(s => { const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })); return { m, at: new Map(m.map((c, i) => [c.t, i])), m30: aggregateTf(m, M5, 18e5) }; });
const from = Math.min(...D.map(d => d.m[0].t)), to = Math.max(...D.map(d => d.m.at(-1).t));
let bytes;
const put = v => { while (v > 127) { bytes.push(v & 127 | 128); v = Math.floor(v / 128); } bytes.push(v); };
for (const look of LOOKS) {
  bytes = [];
  const all = []; D.forEach((d, k) => { for (const [t, g] of breakoutSignals(d.m30, breakoutRule({ brk: { look, stopAtr: 2, rr: 4 } }))) { const i = d.at.get(t - M5); if (i != null) all.push({ k, t, i, d: g.dir, lively: g.lively, atr: g.stop / 2 }); } });
  all.sort((a, b) => a.t - b.t || a.k - b.k); let last = from;
  for (const g of all) {
    const m = D[g.k].m, e = m[g.i].c, up = g.d > 0; put(Math.round((g.t - last) / 18e5)); last = g.t; put(g.k * 4 + (up ? 2 : 0) + (g.lively ? 1 : 0)); put(Math.round(g.atr / e * 1e6));
    for (const st of STOPS) { const sl = e - g.d * st * g.atr, tps = RRS.map(r => e + g.d * r * st * g.atr), res = RRS.map(() => null); let left = RRS.length;
      for (let j = g.i + 1; j < m.length && left; j++) { const c = m[j], stop = (up ? c.l <= sl : c.h >= sl); if (stop) { res.forEach((v, n) => { if (v == null) res[n] = (j - g.i) * 2; }); left = 0; break; }
        for (let n = 0; n < tps.length; n++) if (res[n] == null && (up ? c.h >= tps[n] : c.l <= tps[n])) { res[n] = (j - g.i) * 2 + 1; left--; } }
      res.forEach(v => put(v == null ? 0 : v)); } // 0 = still open when the data ends
  }
  const head = Buffer.from(JSON.stringify({ from, to, coins: COINS, stops: STOPS, rrs: RRS, look, n: all.length })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  const out = gzipSync(Buffer.concat([len, head, Buffer.from(bytes)]), { level: 9 }); writeFileSync(new URL(`../public/vendor/b30-4y-v1-${look}.bin`, import.meta.url), out); console.log(look, all.length, 'signals', out.length, 'bytes');
}
