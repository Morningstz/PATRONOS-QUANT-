'use strict';
/* Percoco refinements for the Patronos Strategy (the desk's pxStrategy runs the same rules in the browser).

   What Craig Percoco teaches, in the parts that can be made mechanical:
   1. Trade the New York open: 9:30 to about 11:30 New York time. Outside that window, stand aside.
   2. Liquidity first: price takes out a recent swing low (for a long) and rejects it.
   3. Change of character confirmed by a candle CLOSE through the last lower high, not a wick.
   4. The break must be decisive (displacement). Weak, overlapping breaks are chop: skip them.
   5. Entry at the 50% of the fair value gap the move left behind, where that gap overlaps the
      50%–61.8% retracement of the leg.
   6. Stop beyond the candles that formed the gap; target at least 4R.
   7. Break-even only after a candle CLOSES beyond the prior swing (break of structure).
   8. Fixed dollar risk per trade: units = risk $ / stop distance, rounded down.
   9. Discipline: at most 2 losses or 3 trades per day, then stop.
   He reports a win rate in the high 30s to 40s; the edge comes from 1:4 or better targets. */

let fmt = null;
function nyMinutes(t) {
  fmt = fmt || new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = fmt.formatToParts(new Date(t));
  return (+p.find(x => x.type === 'hour').value) * 60 + (+p.find(x => x.type === 'minute').value);
}
const NY_OPEN = [570, 690]; // 9:30–11:30
const inWindow = (t, w = NY_OPEN) => { const m = nyMinutes(t); return m >= w[0] && m < w[1]; };

/* 2 · the leg extreme took out an earlier swing (pivot list items {k,t:'H'|'L',p}) */
function sweptLiquidity(piv, ext, extK, dir, lookback = 60) {
  const want = dir > 0 ? 'L' : 'H';
  const hit = piv.filter(p => p.t === want && p.k < extK && p.k >= extK - lookback && (dir > 0 ? ext < p.p : ext > p.p));
  if (!hit.length) return null;
  return hit[hit.length - 1].p;
}

/* 4 · decisive break: big body, real range */
function displacement(c, atr, minBody = 0.5, minRange = 0.8) {
  const range = c.h - c.l, body = Math.abs(c.c - c.o);
  return range > 0 && body / range >= minBody && range >= minRange * atr;
}

/* 5 · the gap overlaps the 50%–61.8% retracement band of the leg (ext → legX) */
function oteOverlap(fvg, ext, legX) {
  const leg = legX - ext; // signed: positive for longs
  const a = legX - 0.5 * leg, b = legX - 0.618 * leg;
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return fvg.top >= lo && fvg.bot <= hi;
}

/* 8 · fixed dollar risk sizing, rounded down to the lot step */
function sizeFixedRisk(riskUsd, entry, sl, step = 0.001) {
  const dist = Math.abs(entry - sl);
  if (!(dist > 0) || !(riskUsd > 0)) return 0;
  const units = Math.floor(riskUsd / dist / step + 1e-9) * step;
  return +units.toFixed(Math.max(0, Math.ceil(-Math.log10(step))));
}

/* 9 · daily discipline. trades: [{t, R}] closed today (New York date) */
function nyDate(t) { return new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); }
function dailyGate(trades, now, maxLosses = 2, maxTrades = 3) {
  const today = nyDate(now), td = (trades || []).filter(x => nyDate(x.t) === today);
  const losses = td.filter(x => x.R < 0).length;
  if (losses >= maxLosses) return { ok: false, why: `${losses} losses today` };
  if (td.length >= maxTrades) return { ok: false, why: `${td.length} trades today` };
  return { ok: true, losses, trades: td.length };
}

module.exports = { nyMinutes, inWindow, NY_OPEN, sweptLiquidity, displacement, oteOverlap, sizeFixedRisk, dailyGate, nyDate };
