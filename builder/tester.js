/* Four years of 30m breakout signals (research/pack-tests.mjs), replayed for any combination the menu allows. Pure functions, also used by the tests in Node.
   decodeTests(bytes) -> pack; runTest(pack, spec, opt) -> the middle of 45 small variations, because one run alone moves a lot by chance. */
function decodeTests(u8) {
  const len = new DataView(u8.buffer, u8.byteOffset, 4).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u8.subarray(4, 4 + len))), combos = head.stops.length * head.rrs.length, n = head.n;
  const t = new Float64Array(n), flags = new Uint8Array(n), atr = new Float64Array(n), ends = new Uint32Array(n * combos); let p = 4 + len, last = head.from;
  const get = () => { let v = 0, m = 1, b; do { b = u8[p++]; v += (b & 127) * m; m *= 128; } while (b > 127); return v; };
  for (let i = 0; i < n; i++) { last += get() * 18e5; t[i] = last; flags[i] = get(); atr[i] = get() / 1e6; for (let c = 0; c < combos; c++) ends[i * combos + c] = get(); }
  return { ...head, combos, t, flags, atr, ends };
}
/* The extra file: when 1 and 2 times the stop was reached, and the ends with the stop moved to the entry price. */
function decodeExtra(pack, u8) {
  const S = pack.stops.length, Q = pack.rrs.length, hit = new Uint32Array(pack.n * S * 2), be = new Uint32Array(pack.n * S * 2 * Q); let p = 0;
  const get = () => { let v = 0, m = 1, b; do { b = u8[p++]; v += (b & 127) * m; m *= 128; } while (b > 127); return v; };
  for (let i = 0; i < pack.n * S * 2; i++) { hit[i] = get(); if (hit[i]) for (let q = 0; q < Q; q++) be[i * Q + q] = get(); }
  pack.hit = hit; pack.be = be; return pack;
}
/* opt: {start, size: the largest position without exact sizing ($ margin x leverage), hoursOk(t), maxCost, fee} */
function runTest(pack, spec, opt) {
  const { stopAtr, rr } = spec.brk, a = pack.stops.indexOf(stopAtr), b = pack.rrs.indexOf(rr); if (a < 0 || b < 0 || pack.look !== spec.brk.look) return null; if (spec.mng && (spec.mng.be || spec.mng.part) && !pack.hit) return null;
  const DAY = 864e5, M5 = 3e5, START = opt.start || 5000, col = a * pack.rrs.length + b, list = [], L = spec.limits, M = spec.mng || {}, own = M.be || M.part, S2 = pack.stops.length * 2, exact = spec.size.usd > 0 || (!spec.size.cap && spec.size.maxPct > 2), coin = pack.coins.map(c => spec.coins.includes(c));
  for (let i = 0; i < pack.n; i++) {
    const f = pack.flags[i], k = f >> 2, up = (f & 2) > 0; let end = pack.ends[i * pack.combos + col]; if (!end || !coin[k] || (spec.vol.on && !(f & 1)) || (spec.side !== 'both' && (spec.side === 'long') !== up)) continue;
    const stop = pack.atr[i] * stopAtr; if (opt.fee / stop > opt.maxCost || !opt.hoursOk(pack.t[i])) continue; 
    let atBe = false, took = false; const row = i * S2 + a * 2;
    if (own) { const tb = M.be ? pack.hit[row + M.be - 1] : 0; if (tb) { end = pack.be[(row + M.be - 1) * pack.rrs.length + b]; atBe = !(end & 1); if (!end) continue; } const tp = M.part ? pack.hit[row + M.part - 1] : 0; took = tp > 0 && tp < (end >> 1); }
    const last = end & 1 ? stop * rr : atBe ? opt.fee : -stop, share = took ? M.pct / 100 : 0, move = share * M.part * stop + (1 - share) * last;
    list.push({ k, o: pack.t[i], x: pack.t[i] + (end >> 1) * M5, stop, move: took ? move : last, loss: (took ? move : last) < opt.fee * 0.99 });
  }
  const sim = (day, week, lag, cost, from = 0, to = Infinity) => {
    let w = START, pk = w, dd = 0, D0, W0, wd = w, ww = w, dl = 0, wl = 0, lost = 0, today = 0, open = [], n = 0, run = 0, worst = 0; const y = [];
    const roll = t => { const d = Math.floor(t / DAY), k = Math.floor((d + 3) / 7); if (d !== D0) { D0 = d; dl = 0; lost = 0; today = 0; wd = w; } if (k !== W0) { W0 = k; wl = 0; ww = w; } const yr = Math.min(3, Math.floor((t - pack.from) / (365.25 * DAY))); while (y.length < yr) y.push(w); };
    const settle = t => { let hit = false; for (const p of open) if (p.x + lag <= t) hit = true; if (!hit) return; const done = open.filter(p => p.x + lag <= t).sort((p, q) => p.x - q.x); open = open.filter(p => p.x + lag > t);
      for (const p of done) { roll(p.x); if (!p.q || w <= START * 0.1) continue; const g = Math.max(-w, p.q * (p.move - cost)); w += g; /* under 10% of the start = used up, nothing comes back */ dl += g; wl += g; n++; today++; if (p.loss) { lost++; worst = Math.max(worst, ++run); } else run = 0; if (w > pk) pk = w; dd = Math.max(dd, (pk - w) / pk); } };
    for (const g of list) { if (g.o < from) continue; if (g.o >= to) break; settle(g.o); if (w <= START * 0.1) break; roll(g.o); if (open.length >= L.maxOpen || open.some(p => p.k === g.k)) continue;
      const stopped = (day > 0 && dl <= -day * wd) || (week > 0 && wl <= -week * ww) || (L.losses < 20 && lost >= L.losses) || (L.trades < 50 && today >= L.trades);
      // exact sizing: these dollars or this percent at the stop, at most 20% of the balance and a $100,000 position; else the margin x leverage, made smaller to stay within maxPct
      const risk = spec.size.usd > 0 ? Math.min(spec.size.usd, w * 0.2) : spec.size.cap > 0 ? Math.min(spec.size.cap, w * 0.2) : w * spec.size.maxPct / 100;
      open.push({ k: g.k, x: g.x, move: g.move, loss: g.loss, q: stopped ? 0 : Math.max(0, Math.min(exact ? 100000 : spec.size.cap > 0 ? Math.min(100000, opt.size) : Math.min(15000, opt.size), risk / g.stop)) }); }
    settle(Infinity); y.push(w); return { w, dd, n, worst, bust: w <= START * 0.1, years: y.filter((v, i) => v > (i ? y[i - 1] : START)).length };
  };
  const mid = l => [...l].sort((p, q) => p - q)[l.length >> 1], D = L.dayPct / 100, W = L.weekPct / 100, runs = [], bad = [];
  for (const e of [-0.002, -0.001, 0, 0.001, 0.002]) for (const lag of [-M5, 0, M5]) { for (const c of [0.00095, 0.001, 0.00105]) runs.push(sim(D && D + e, W && W + e, lag, c)); bad.push(sim(D && D + e, W && W + e, lag, 0.0018)); }
  const starts = Array.from({ length: 36 }, (_, i) => sim(D, W, 0, 0.001, pack.from + i * 30.4 * DAY, pack.from + (i + 12) * 30.4 * DAY)), usd = r => r.w - START;
  const months = Array.from({ length: 48 }, (_, i) => sim(D, W, 0, 0.001, pack.from + i * 30.4 * DAY, pack.from + (i + 1) * 30.4 * DAY));
  return { usd: mid(runs.map(usd)), lo: Math.min(...runs.map(usd)), hi: Math.max(...runs.map(usd)), dd: Math.round(100 * mid(runs.map(r => r.dd))), run: mid(runs.map(r => r.worst)), years: mid(runs.map(r => r.years)),
    week: +(mid(runs.map(r => r.n)) / ((pack.to - pack.from) / DAY / 7)).toFixed(1), bad: mid(bad.map(usd)), bust: runs.filter(r => r.bust).length * 2 > runs.length, yearBust: starts.filter(r => r.bust).length, yearMid: Math.round(100 * (mid(starts.map(r => r.w)) / START - 1)), yearLow: Math.round(100 * (Math.min(...starts.map(r => r.w)) / START - 1)),
    doubled: months.filter(r => r.w >= START * 2).length, halved: months.filter(r => r.w <= START / 2).length };
}
