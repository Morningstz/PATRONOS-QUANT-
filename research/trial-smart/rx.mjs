import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { readFileSync, writeFileSync } from 'node:fs';
// ways out in R (first stop distance): be = [at, to] ; tr = [start, gap behind best in R, or keep share if k] ; tp = fixed target
export const X = [['live', null]]; const N = 'none';
for (const be of [null, [1, .2], [1.5, .2], [2, .2], [2, 1]]) { const b = be ? `be${be[0]}>${be[1]} ` : 'nobe ';
  for (const [s, g] of [[2, 1], [3, 1], [3, 1.5], [4, 1], [4, 1.5], [4, 2], [5, 2], [6, 3]]) X.push([`${b}from${s}R gap${g}R`, { be, s, g }]);
  for (const [s, k] of [[3, .5], [3, .67], [4, .5], [4, .75], [6, .5]]) X.push([`${b}from${s}R keep${k}`, { be, s, k }]);
  for (const tp of [3, 4]) X.push([`${b}TP${tp}R`, { be, tp }]); }
const FEE = .001, MAX = 43200;
if (!isMainThread) { const { c, rows } = workerData, b = readFileSync(`/home/user/PATRONOS-QUANT-/research/data/${c}-1m.bin`), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), n = f.length / 6;
  const at = t => { let l = 0, h = n - 1; while (l < h) { const m = (l + h) >> 1; f[m * 6] < t ? l = m + 1 : h = m; } return l; };
  const out = rows.map(r => { const i0 = at(r.t), e = f[i0 * 6 + 4], d = r.d, R = r.stop * e, res = [];
    for (let q = 1; q < X.length; q++) { const o = X[q][1]; let sl = e - d * R, best = 0, x = null, i = i0 + 1; const end = Math.min(n - 1, i0 + MAX);
      for (; i <= end; i++) { const op = f[i * 6 + 1], hi = f[i * 6 + (d > 0 ? 2 : 3)], lo = f[i * 6 + (d > 0 ? 3 : 2)], cl = f[i * 6 + 4];
        if ((op - sl) * d <= 0) { x = op; break; } if ((lo - sl) * d <= 0) { x = sl; break; }
        const h = (hi - e) * d / R; if (o.tp && h >= o.tp) { x = e + d * o.tp * R; break; } if (h <= best) continue; best = h;
        let s = null; if (o.be && best >= o.be[0]) s = o.be[1] + (o.be[1] < 1 ? FEE * e / R : 0); if (o.s && best >= o.s) { const v = o.k ? best * o.k : best - o.g; s = s == null ? v : Math.max(s, v); }
        if (s == null) continue; const p = e + d * s * R; if ((p - sl) * d <= 0) continue; if ((cl - p) * d > 0) sl = p; else { x = cl; break; } }
      if (x == null) { i = Math.min(i, end); x = f[i * 6 + 4]; } res.push(f[i * 6], ((x - e) * d) / e - FEE); }
    return res; }); parentPort.postMessage(out); }
else { for (const g of ['A', 'B']) { const J = JSON.parse(readFileSync(g + '.json')), P = J.rows.filter(r => r.f.pass), by = {}; P.forEach((r, i) => (by[r.c] ||= []).push(i));
    await Promise.all(Object.entries(by).map(([c, ix]) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { c, rows: ix.map(i => ({ t: P[i].t, d: P[i].f.dir, stop: P[i].f.stop })) } }); w.on('error', no); w.on('message', o => { o.forEach((v, k) => { const r = P[ix[k]]; r.x = [r.x[0], r.x[1], ...v]; }); ok(); }); })));
    writeFileSync(`${g}x.json`, JSON.stringify({ ex: X.map(x => x[0]), rows: P })); console.log(g, P.length, Math.round(performance.now() / 1000) + 's'); } }
