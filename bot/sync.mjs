// Keeps the 24/7 bot's own record in step with Binance. When a position is closed by hand on Binance, the bot's paper trade would
// otherwise stay open until its stop or target, and the bot opens nothing new on that coin meanwhile.
// Pure: no network, no clock.

/* Right after a fill: remember when the order never reached Binance (refused, dry run, not sent). Such a trade is paper only and is
   never dropped here. An unclear answer (timeout) counts as sent: the position may be there. */
export const reached = (ex) => [ex?.fut, ex?.spot].some((x) => typeof x === 'string' && (x === 'sent' || x.startsWith('unreachable')));

/* Is this coin flat on Binance? true / false, or null when it cannot be known (a check failed, or the coin was not in the answer).
   fut and spot are the bodies of the two "check" calls. Any open futures position counts as open, whichever side it is on, so the bot
   never adds to or turns around something that is there. Spot counts only what the bot bought itself; needSpot = the trade was also sent to spot. */
export function flatOn(sym, fut, spot, needSpot) {
  const ok = (c) => c && c.ok === true && c.dryRun !== true && Array.isArray(c.open);
  if (!ok(fut) || !fut.settings?.[sym] || (needSpot && !ok(spot))) return null;
  return ![...fut.open, ...(needSpot ? spot.open : [])].some((p) => p.symbol === sym);
}

/* The bot's open position on Binance for one coin, from a futures "check" answer: { entry, px } in Binance's own prices, { flat: true } when there is none to
   that side, or null when it cannot be known. */
export function liveOn(sym, fut, dir) {
  if (!fut || fut.ok !== true || fut.dryRun === true || !Array.isArray(fut.open) || !fut.settings?.[sym]) return null;
  const p = fut.open.find((x) => x.symbol === sym && x.amt * dir > 0); if (!p) return { flat: true };
  return p.entry > 0 && isFinite(p.pnl) ? { entry: p.entry, px: p.entry + p.pnl / p.amt } : null;
}
/* After the trial's stop messages went out. ok = Binance accepted the last one. A stop it did not take (break-even or trailing) is undone, so the old stop counts again and
   the next minute tries once more; without this the bot would close the trade at a stop that was never there. */
export function beResult(st, evs, ok) {
  const p = st?.pos, k = evs.some((e) => e.k === 'partial') ? 'partial' : evs.some((e) => e.k === 'stop') ? 'stop' : null; if (!p || p.noEx || !k) return st;
  if (ok) return { ...st, pos: { ...p, exBe: true } };
  return k === 'stop' ? { ...st, pos: { ...p, ...(p.trail && p.was || { be: false, sl: p.sl0 }) } } : st;
}

/* One coin's state after the normal step. Drops the paper trade only when Binance is flat now, was flat on an earlier run, and the candle
   in which that was first seen has closed: a stop or target that filled on Binance is then already booked as such by the normal step.
   The dropped trade is not booked as a win or a loss (the real result is in the Binance history). Returns { st, changed, dropped }. */
export function syncFlat(st, flat, now, tfMs) {
  const p = st?.pos; if (!p || p.noEx || flat == null) return { st, changed: false, dropped: false };
  if (!flat) { if (!p.flatT) return { st, changed: false, dropped: false }; const { flatT: _f, ...pos } = p; return { st: { ...st, pos }, changed: true, dropped: false }; }
  if (!p.flatT) return { st: { ...st, pos: { ...p, flatT: now } }, changed: true, dropped: false };
  if (st.lastT + tfMs < p.flatT) return { st, changed: false, dropped: false };
  return { st: { ...st, pos: null }, changed: true, dropped: true };
}
