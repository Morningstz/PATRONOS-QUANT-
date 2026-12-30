import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { readFileSync, writeFileSync } from 'node:fs';
// ways out in R (first stop distance): be = [at, to] ; tr = [start, gap behind best in R, or keep share if k] ; tp = fixed target
export const X = [['live', null]]; const N = 'none';
const L=(n,l,s,k,h)=>X.push([n,{l,s,k,h}]);
const Z={'2>.2 5>3':[[2,.2],[5,3]],'2>.2 5>3 8>4':[[2,.2],[5,3],[8,4]],'2>.2 6>3':[[2,.2],[6,3]],'2>.2 6>3 8>4':[[2,.2],[6,3],[8,4]],'2>.2 4>3':[[2,.2],[4,3]],'2>.2 4>2 6>3':[[2,.2],[4,2],[6,3]],'2>.2 5>3 6>4':[[2,.2],[5,3],[6,4]],'2>.2 7>3':[[2,.2],[7,3]],'2>.2 7>4':[[2,.2],[7,4]],'3>.2 5>3':[[3,.2],[5,3]],'3>.2 5>3 8>4':[[3,.2],[5,3],[8,4]],'3>.2 6>3 8>4':[[3,.2],[6,3],[8,4]],'3>.2 6>4':[[3,.2],[6,4]],'2>.2 6>4':[[2,.2],[6,4]],'4>3':[[4,3]],'6>4':[[6,4]],'6>3 8>4':[[6,3],[8,4]]};
for (const n in Z) for (const [s,k] of [[8,.3],[8,.4],[12,.4]]) L(`${n} trail${s}/${k}`,Z[n],s,k,0);
const FEE = .001, MAX = 43200;
if (!isMainThread) { const { c, rows } = workerData, b = readFileSync(`/home/user/PATRONOS-QUANT-/research/data/${c}-1m.bin`), f = new Float64Array(b.buffer, b.byteOffset, b.length / 8), n = f.length / 6;
  const at = t => { let l = 0, h = n - 1; while (l < h) { const m = (l + h) >> 1; f[m * 6] < t ? l = m + 1 : h = m; } return l; };
  const out = rows.map(r => { const i0 = at(r.t), e = f[i0 * 6 + 4], d = r.d, R = r.stop * e, res = [];
    for (let q = 1; q < X.length; q++) { const o = X[q][1]; let sl = e - d * R, best = 0, x = null, took=false, i = i0 + 1; const end = Math.min(n - 1, i0 + MAX);
      for (; i <= end; i++) { const op = f[i * 6 + 1], hi = f[i * 6 + (d > 0 ? 2 : 3)], lo = f[i * 6 + (d > 0 ? 3 : 2)], cl = f[i * 6 + 4];
        if ((op - sl) * d <= 0) { x = op; break; } if ((lo - sl) * d <= 0) { x = sl; break; }
        const h = (hi - e) * d / R; if (o.h && h >= o.h) took = true; if (o.tp && h >= o.tp) { x = e + d * o.tp * R; break; } if (h <= best) continue; best = h;
        let s = null; for (const [q0,q1] of o.l) if (best >= q0) s = q1 + (q1 < 1 ? FEE * e / R : 0); if (o.s && best >= o.s) { const v = o.k ? best * o.k : best - o.g; s = s == null ? v : Math.max(s, v); }
        if (s == null) continue; const p = e + d * s * R; if ((p - sl) * d <= 0) continue; if ((cl - p) * d > 0) sl = p; else { x = cl; break; } }
      if (x == null) { i = Math.min(i, end); x = f[i * 6 + 4]; } const g0=((x - e) * d) / e; res.push(f[i * 6], (took ? (g0 + o.h * R / e) / 2 : g0) - FEE); }
    return res; }); parentPort.postMessage(out); }
else { for (const g of ['A', 'B']) { const J = JSON.parse(readFileSync(g + '.json')), P = J.rows.filter(r => r.f.pass), by = {}; P.forEach((r, i) => (by[r.c] ||= []).push(i));
    await Promise.all(Object.entries(by).map(([c, ix]) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { c, rows: ix.map(i => ({ t: P[i].t, d: P[i].f.dir, stop: P[i].f.stop })) } }); w.on('error', no); w.on('message', o => { o.forEach((v, k) => { const r = P[ix[k]]; r.x = [r.x[0], r.x[1], ...v]; }); ok(); }); })));
    writeFileSync(`${g}z.json`, JSON.stringify({ ex: X.map(x => x[0]), rows: P })); console.log(g, P.length, Math.round(performance.now() / 1000) + 's'); } }
