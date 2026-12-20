/* Patronos bot engine: Grid and DCA bots as pure state machines, plus a candle backtester.
   Used by the desk (paper bots at live prices, backtests on Binance candles) and by node tests. No DOM here. */
var BotEngine = (function () {
  'use strict';
  var FEE = 0.001; // 0.1% per fill, a conservative spot taker fee
  var r8 = function (x) { return +(+x).toPrecision(10); };

  /* ---------- Grid (spot, arithmetic, long only) ---------- */
  function gridLevels(lo, hi, n) { var st = (hi - lo) / n, out = []; for (var i = 0; i <= n; i++) out.push(r8(lo + st * i)); return out; }
  function gridCheck(c, p) {
    if (!(c.lo > 0) || !(c.hi > c.lo)) return 'Upper price must be above the lower price.';
    if (!(c.n >= 2 && c.n <= 150)) return 'Use 2 to 150 grids.';
    if (!(c.inv > 0)) return 'Enter an investment above 0 USDT.';
    if (p != null && !(p > c.lo && p < c.hi)) return 'The price (' + r8(p) + ') must be inside the range to start a grid.';
    if (c.inv / c.n < 5) return 'Each grid gets ' + (c.inv / c.n).toFixed(2) + ' USDT; use at least 5 USDT per grid (fewer grids or more money).';
    if (c.stop && c.stop >= c.lo) return 'The stop loss must be below the lower price.';
    if (c.take && c.take <= c.hi) return 'The take profit must be above the upper price.';
    var step = (c.hi - c.lo) / c.n, fee = c.fee == null ? FEE : c.fee;
    if (step / c.hi <= fee * 2) return 'Grids are too close: each grid earns less than the fees. Use fewer grids or a wider range.';
    return '';
  }
  /* profit of one round trip per grid after fees, as % of the grid's money, at the bottom and top of the range */
  function gridYield(c) { var step = (c.hi - c.lo) / c.n, fee = c.fee == null ? FEE : c.fee; return { low: (step / (c.hi - step) - fee * 2) * 100, high: (step / c.lo - fee * 2) * 100 }; }
  function gridInit(c, p, t) {
    var err = gridCheck(c, p); if (err) return { error: err };
    var fee = c.fee == null ? FEE : c.fee, L = gridLevels(c.lo, c.hi, c.n), per = c.inv / c.n, cells = [], buyQty = 0;
    for (var i = 0; i < c.n; i++) {
      var q = per / L[i];
      if (L[i] >= p) { cells.push({ i: i, q: q, st: 'sell', cost: p }); buyQty += q; } else cells.push({ i: i, q: q, st: 'buy', cost: null });
    }
    var spend = buyQty * p, f = spend * fee;
    return { kind: 'grid', c: c, L: L, cells: cells, usdt: c.inv - spend - f, base: buyQty, fees: f, gridProfit: 0, fills: buyQty ? 1 : 0, rounds: 0, p0: p, t0: t || 0, last: p, done: false, why: '' };
  }
  function gridSellAll(s, p, why, out) {
    var fee = s.c.fee == null ? FEE : s.c.fee, held = s.cells.filter(function (c) { return c.st === 'sell'; });
    if (s.base > 0) {
      var v = s.base * p, f = v * fee, q = 0, cost = 0;
      held.forEach(function (c) { q += c.q; cost += c.q * c.cost; });
      var pnl = q * p - cost - f - cost * fee;
      s.usdt += v - f; s.fees += f;
      out.push({ type: 'close', price: p, qty: s.base, entry: q ? cost / q : p, exit: p, pnl: pnl }); s.base = 0;
    }
    s.cells.forEach(function (c) { c.st = 'off'; }); s.done = true; s.why = why;
  }
  function gridClose(s, p, why) { var out = []; if (!s.done) gridSellAll(s, p, why || 'Stopped', out); return out; }
  /* one price point; opts.noBuys blocks new buys (risk guard). Returns events: fill / round / close */
  function gridStep(s, p, opts) {
    var out = []; if (s.done || !(p > 0)) return out; opts = opts || {};
    var fee = s.c.fee == null ? FEE : s.c.fee, L = s.L; s.last = p;
    if (s.c.stop && p <= s.c.stop) { gridSellAll(s, p, 'Stop loss hit at ' + r8(p), out); return out; }
    if (s.c.take && p >= s.c.take) { gridSellAll(s, p, 'Take profit hit at ' + r8(p), out); return out; }
    for (var k = 0; k < s.cells.length; k++) {
      var c = s.cells[k], lo = L[c.i], hi = L[c.i + 1];
      if (c.st === 'buy' && p <= lo && !opts.noBuys) {
        var cost = c.q * lo, f = cost * fee; if (s.usdt < cost + f - 1e-9) continue;
        s.usdt -= cost + f; s.fees += f; s.base += c.q; c.st = 'sell'; c.cost = lo; s.fills++; out.push({ type: 'fill', side: 'BUY', price: lo, qty: c.q });
      } else if (c.st === 'sell' && p >= hi) {
        var got = c.q * hi, f2 = got * fee, pnl = c.q * (hi - c.cost) - f2 - c.q * c.cost * fee;
        s.usdt += got - f2; s.fees += f2; s.base = Math.max(0, s.base - c.q); c.st = 'buy'; s.fills++; s.rounds++; s.gridProfit += pnl;
        out.push({ type: 'round', side: 'SELL', entry: c.cost, exit: hi, qty: c.q, pnl: pnl }); c.cost = null;
      }
    }
    return out;
  }
  function gridValue(s, p) { return s.usdt + s.base * (p || s.last); }

  /* ---------- DCA (long or short, safety orders) ---------- */
  function dcaPlan(c) {
    var rows = [], cum = 0, size = c.so;
    for (var k = 1; k <= c.maxSO; k++) { cum += c.dev * Math.pow(c.ss, k - 1); rows.push({ k: k, dev: cum, size: size }); size *= c.vs; }
    var cap = c.base + rows.reduce(function (a, r) { return a + r.size; }, 0);
    return { rows: rows, maxCapital: cap, maxDev: cum };
  }
  function dcaCheck(c) {
    if (c.dir !== 1 && c.dir !== -1) return 'Pick long or short.';
    if (!(c.base >= 5)) return 'Base order must be at least 5 USDT.';
    if (!(c.maxSO >= 0 && c.maxSO <= 25)) return 'Use 0 to 25 safety orders.';
    if (c.maxSO > 0 && !(c.so >= 5)) return 'Safety orders must be at least 5 USDT.';
    if (!(c.dev > 0 && c.dev <= 50)) return 'Price deviation must be between 0 and 50%.';
    if (!(c.ss >= 0.5 && c.ss <= 3) || !(c.vs >= 0.5 && c.vs <= 3)) return 'Step and volume scales must be 0.5 to 3.';
    if (!(c.tp > 0 && c.tp <= 100)) return 'Take profit must be between 0 and 100%.';
    var pl = dcaPlan(c);
    if (c.dir === 1 && pl.maxDev >= 95) return 'The last safety order sits ' + pl.maxDev.toFixed(1) + '% below the start; lower the deviation or the scale.';
    if (c.sl && c.sl <= pl.maxDev) return 'Stop loss (' + c.sl + '%) must be beyond the last safety order (' + pl.maxDev.toFixed(2) + '%).';
    return '';
  }
  function dcaInit(c, t) { var err = dcaCheck(c); if (err) return { error: err }; return { kind: 'dca', c: c, cy: null, cycles: 0, profit: 0, fees: 0, soUsed: 0, maxUsed: 0, t0: t || 0, last: null, done: false, why: '' }; }
  function dcaTrig(c, p0, k) { var cum = 0; for (var j = 0; j < k; j++) cum += c.dev * Math.pow(c.ss, j); return p0 * (1 - c.dir * cum / 100); }
  function dcaStep(s, p, opts) {
    var out = []; if (s.done || !(p > 0)) return out; opts = opts || {};
    var c = s.c, fee = c.fee == null ? FEE : c.fee, d = c.dir; s.last = p;
    if (!s.cy) {
      if (opts.noStart) return out;
      s.cy = { p0: p, qty: c.base / p, cost: c.base, fees: c.base * fee, k: 0, t: opts.t || 0 }; s.fees += c.base * fee;
      out.push({ type: 'fill', side: d > 0 ? 'BUY' : 'SELL', price: p, usd: c.base, k: 0 }); return out;
    }
    var cy = s.cy;
    while (cy.k < c.maxSO) {
      var tp = dcaTrig(c, cy.p0, cy.k + 1); if (!(d > 0 ? p <= tp : p >= tp)) break;
      var size = c.so * Math.pow(c.vs, cy.k); cy.qty += size / tp; cy.cost += size; cy.fees += size * fee; s.fees += size * fee; cy.k++; s.soUsed++;
      out.push({ type: 'fill', side: d > 0 ? 'BUY' : 'SELL', price: tp, usd: size, k: cy.k });
    }
    s.maxUsed = Math.max(s.maxUsed, cy.cost);
    var avg = cy.cost / cy.qty, tpx = avg * (1 + d * c.tp / 100), slx = c.sl ? cy.p0 * (1 - d * c.sl / 100) : null, exit = null, why = '';
    if (d > 0 ? p >= tpx : p <= tpx) { exit = tpx; why = 'take profit'; }
    else if (slx != null && (d > 0 ? p <= slx : p >= slx)) { exit = slx; why = 'stop loss'; }
    if (exit != null) {
      var ef = cy.qty * exit * fee, pnl = d * (exit * cy.qty - cy.cost) - cy.fees - ef; s.fees += ef; s.profit += pnl; s.cycles++;
      out.push({ type: 'round', side: d > 0 ? 'SELL' : 'BUY', entry: avg, exit: exit, qty: cy.qty, pnl: pnl, so: cy.k, why: why }); s.cy = null;
      if (why === 'stop loss') { s.done = true; s.why = 'Stop loss hit at ' + r8(exit); }
    }
    return out;
  }
  function dcaUnreal(s, p) { var cy = s.cy; if (!cy) return 0; return s.c.dir * ((p || s.last) * cy.qty - cy.cost); }
  function dcaInfo(s) { var cy = s.cy; if (!cy) return null; var avg = cy.cost / cy.qty; return { avg: avg, tp: avg * (1 + s.c.dir * s.c.tp / 100), next: cy.k < s.c.maxSO ? dcaTrig(s.c, cy.p0, cy.k + 1) : null, k: cy.k, cost: cy.cost }; }

  /* ---------- backtest on candles {t,o,h,l,c} ---------- */
  function path(k) { return k.c >= k.o ? [k.o, k.l, k.h, k.c] : [k.o, k.h, k.l, k.c]; }
  function backtest(kind, c, candles) {
    if (!candles || candles.length < 20) return { error: 'Not enough candles to test.' };
    var first = candles[0], lastC = candles[candles.length - 1], s = kind === 'grid' ? gridInit(c, first.o, first.t) : dcaInit(c, first.t);
    if (s.error) return { error: s.error };
    var capital = kind === 'grid' ? c.inv : dcaPlan(c).maxCapital, peak = capital, maxDD = 0, trades = [], curve = [];
    for (var i = 0; i < candles.length; i++) {
      var k = candles[i], pts = path(k);
      for (var j = 0; j < pts.length; j++) {
        var ev = kind === 'grid' ? gridStep(s, pts[j]) : dcaStep(s, pts[j], { t: k.t });
        ev.forEach(function (e) { if (e.type === 'round') trades.push({ t: k.t, entry: e.entry, exit: e.exit, qty: e.qty, pnl: e.pnl }); });
      }
      var eq = kind === 'grid' ? gridValue(s, k.c) : capital + s.profit + dcaUnreal(s, k.c);
      peak = Math.max(peak, eq); maxDD = Math.max(maxDD, (peak - eq) / peak * 100);
      if (i % Math.max(1, Math.floor(candles.length / 120)) === 0 || i === candles.length - 1) curve.push(+eq.toFixed(2));
      if (s.done) break;
    }
    var endEq = kind === 'grid' ? gridValue(s, lastC.c) : capital + s.profit + dcaUnreal(s, lastC.c);
    var days = Math.max(1 / 24, (lastC.t - first.t) / 864e5), pnl = endEq - capital;
    var hold = kind === 'grid' ? capital * (lastC.c / first.o - 1) : c.dir * capital * (lastC.c / first.o - 1);
    var wins = trades.filter(function (x) { return x.pnl > 0; }).length;
    return { kind: kind, days: days, capital: capital, pnl: pnl, pct: pnl / capital * 100, apr: pnl / capital * 100 / days * 365, maxDD: maxDD, hold: hold, holdPct: hold / capital * 100,
      rounds: trades.length, wins: wins, fills: kind === 'grid' ? s.fills : s.soUsed + s.cycles + (s.cy ? 1 : 0), realized: kind === 'grid' ? s.gridProfit : s.profit,
      open: kind === 'grid' ? s.base : (s.cy ? s.cy.k + 1 : 0), stopped: s.done ? s.why : '', curve: curve, trades: trades.slice(-200), maxUsed: kind === 'dca' ? s.maxUsed : capital };
  }

  return { FEE: FEE, gridLevels: gridLevels, gridCheck: gridCheck, gridYield: gridYield, gridInit: gridInit, gridStep: gridStep, gridClose: gridClose, gridValue: gridValue,
    dcaPlan: dcaPlan, dcaCheck: dcaCheck, dcaInit: dcaInit, dcaStep: dcaStep, dcaUnreal: dcaUnreal, dcaInfo: dcaInfo, backtest: backtest };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = BotEngine;
