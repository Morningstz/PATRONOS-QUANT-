// Packs every 30m breakout signal of the last four years, with how each stop and target would have ended, so the app can test any combination itself.
//   node research/pack-tests.mjs     -> public/vendor/b30-4y-v1-<range>.bin (gzip), one per range, read by builder/tester.js
// Length (4 bytes), header (JSON): {from, to, coins, stops, rrs, look, n}. Per signal, sorted by time: minutes/30 since the previous (varint), then one
// varint (coin, direction, lively), the ATR as a share of the price (varint, 1e-6), then for every stop and target a varint: exit after n 5m candles * 2 + won.
// b30-4y-v1-<range>-x.bin (only loaded when the stop moves or part is taken): the same signals in the same order; per stop and for 1 and 2 times the stop:
// candles until that profit was reached before the stop (varint, 0 = never), and if reached, for every target the end * 2 + won with the stop moved to the entry price.
// A 5-minute candle that opens past the stop is counted as a stop at its price; that small difference is checked against settings-grid.json in the tests.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { aggregateTf, breakoutSignals, breakoutRule } from '../bot/spec.mjs';
const COINS = ['BTC', 'ETH', 'SOL', 'XRP'], LOOKS = [10, 20, 40, 80], STOPS = [2, 2.5, 3, 3.5, 4], RRS = [2, 3, 4, 5, 6], M5 = 3e5;
const D = COINS.map(s => { const m = JSON.parse(readFileSync(new URL(`./data/adv-${s}-5m.json`, import.meta.url))).map(x => ({ t: x[0], o: x[1], h: x[2], l: x[3], c: x[4], v: x[5] })); return { m, at: new Map(m.map((c, i) => [c.t, i])), m30: aggregateTf(m, M5, 18e5) }; });
const from = Math.min(...D.map(d => d.m[0].t)), to = Math.max(...D.map(d => d.m.at(-1).t));
let bytes, extra;
const into = (b, v) => { while (v > 127) { b.push(v & 127 | 128); v = Math.floor(v / 128); } b.push(v); }, put = v => into(bytes, v), FEE = breakoutRule({ brk: {} }).fee;
for (const look of LOOKS) {
  bytes = []; extra = [];
  const all = []; D.forEach((d, k) => { for (const [t, g] of breakoutSignals(d.m30, breakoutRule({ brk: { look, stopAtr: 2, rr: 4 } }))) { const i = d.at.get(t - M5); if (i != null) all.push({ k, t, i, d: g.dir, lively: g.lively, atr: g.stop / 2 }); } });
  all.sort((a, b) => a.t - b.t || a.k - b.k); let last = from;
  for (const g of all) {
    const m = D[g.k].m, e = m[g.i].c, up = g.d > 0; put(Math.round((g.t - last) / 18e5)); last = g.t; put(g.k * 4 + (up ? 2 : 0) + (g.lively ? 1 : 0)); put(Math.round(g.atr / e * 1e6));
    for (const st of STOPS) { const sl = e - g.d * st * g.atr, tps = RRS.map(r => e + g.d * r * st * g.atr), res = RRS.map(() => null); let left = RRS.length;
      for (let j = g.i + 1; j < m.length && left; j++) { const c = m[j], stop = (up ? c.l <= sl : c.h >= sl); if (stop) { res.forEach((v, n) => { if (v == null) res[n] = (j - g.i) * 2; }); left = 0; break; }
        for (let n = 0; n < tps.length; n++) if (res[n] == null && (up ? c.h >= tps[n] : c.l <= tps[n])) { res[n] = (j - g.i) * 2 + 1; left--; } }
      res.forEach(v => put(v == null ? 0 : v)); // 0 = still open when the data ends
      for (const r of [1, 2]) { const lv = e + g.d * r * st * g.atr, be = e * (1 + g.d * FEE); let t = 0;
        for (let j = g.i + 1; j < m.length; j++) { const c = m[j]; if (up ? c.l <= sl : c.h >= sl) break; if (up ? c.h >= lv : c.l <= lv) { t = j; break; } }
        into(extra, t ? t - g.i : 0); if (!t) continue;
        const out = tps.map(tp => (up ? m[t].h >= tp : m[t].l <= tp) ? (t - g.i) * 2 + 1 : null); let open = out.filter(v => v == null).length;
        for (let j = t + 1; j < m.length && open; j++) { const c = m[j]; if (up ? c.l <= be : c.h >= be) { out.forEach((v, n) => { if (v == null) out[n] = (j - g.i) * 2; }); break; }
          tps.forEach((tp, n) => { if (out[n] == null && (up ? c.h >= tp : c.l <= tp)) { out[n] = (j - g.i) * 2 + 1; open--; } }); }
        out.forEach(v => into(extra, v == null ? 0 : v)); } }
  }
  const head = Buffer.from(JSON.stringify({ from, to, coins: COINS, stops: STOPS, rrs: RRS, look, n: all.length })), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  const out = gzipSync(Buffer.concat([len, head, Buffer.from(bytes)]), { level: 9 }); writeFileSync(new URL(`../public/vendor/b30-4y-v1-${look}.bin`, import.meta.url), out); const x = gzipSync(Buffer.from(extra), { level: 9 }); writeFileSync(new URL(`../public/vendor/b30-4y-v1-${look}-x.bin`, import.meta.url), x); console.log(look, all.length, 'signals', out.length, 'bytes, extra', x.length);
}
