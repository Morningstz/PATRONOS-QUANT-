'use strict';
/* The 24/7 bot's waiting entry: a limit order at the middle of the gap with its stop loss already on Binance, so the position is protected from the
   moment it opens, also when the bot runs only once a minute. Binance Demo only (api/signal.js). One order per coin, named by the bot's id.
     place  → limit order, then the stop. A stop that Binance will not take means the limit order is taken away again.
     check  → what became of it. Filled (also in part): the rest is cancelled and the position gets the normal close-all stop, or it is closed at once.
     check with drop → takes the order away, with its stop. When it filled just before that, the answer says so and the position stays, protected.
   Two kinds of stop: 'all' = the close-all stop used everywhere else. Binance may refuse that one while there is no position yet (-4509); then 'qty' = a
   normal stop order of the same size. Both watch the price of the same contract, which has to pass the limit order before it can reach the stop, so it
   can only close. It is swapped for the close-all stop at the first check after the fill. */
const { floorStep, roundTick, cidFrom, replaceConditional } = require('./binance');
const { plan, sendWithin } = require('./margin');

const rows = a => (Array.isArray(a) ? a : (a && a.orders) || []);
const isStop = a => (a.orderType || a.type) === 'STOP_MARKET';
const closeAll = a => String(a.closePosition) === 'true';
const sideOf = d => (d > 0 ? 'BUY' : 'SELL');

async function amtOf(bx, symbol) {
  const p = rows(await bx.positions()).find(r => r.symbol === symbol && (r.positionSide || 'BOTH') === 'BOTH');
  return p ? +p.positionAmt : 0;
}
const ordersOf = async (bx, symbol) => rows(await bx.openOrders()).filter(o => o.symbol === symbol);

async function addStop(bx, symbol, dir, sl, qty) {
  const side = sideOf(-dir), tried = [];
  try { const r = await bx.conditional(symbol, side, 'STOP_MARKET', sl); return { kind: 'all', algoId: r.algoId, price: sl, tried }; } catch (e) { tried.push([e.code ?? null, e.message]); }
  try { const r = await bx.stopQty(symbol, side, sl, qty); return { kind: 'qty', algoId: r.algoId, price: sl, tried }; } catch (e) { tried.push([e.code ?? null, e.message]); }
  return { kind: null, tried };
}
/* Cancels the order and reads it back: it can fill while the cancel is on its way. */
async function cancel(bx, symbol, cid, o) {
  let err = null;
  for (let i = 0; i < 2; i++) {
    try { await bx.cancelOrder(symbol, o.orderId); err = null; } catch (e) { err = e; }
    const now = await bx.orderByCid(symbol, cid);
    if (!now || !['NEW', 'PARTIALLY_FILLED'].includes(now.status)) return now || { ...o, status: 'CANCELED' };
    o = now;
  }
  throw err || new Error('the limit order is still open');
}
async function flatten(bx, symbol, amt, info) {
  await bx.market(symbol, amt > 0 ? 'SELL' : 'BUY', floorStep(Math.abs(amt), info.step) || Math.abs(amt), true);
  await bx.cancelAllAlgos(symbol).catch(() => null);
}

/* q: {symbol, dir, px, sl, id, leverage, marginType, sizing}. Returns [http code, body]. */
async function place(q, cfg, bx) {
  const { symbol, dir } = q, cid = cidFrom(q.id), long = dir > 0;
  if (!cid) return [400, { error: 'The order needs an id.' }];
  if (dir !== 1 && dir !== -1) return [400, { error: 'dir must be 1 or -1.' }];
  if (await bx.orderByCid(symbol, cid)) return check(q, cfg, bx); // sent before: the answer got lost
  const info = await bx.symbolInfo(symbol), px = roundTick(+q.px, info.tick), sl = roundTick(+q.sl, info.tick);
  if (!(px > 0) || !(sl > 0) || (px - sl) * dir <= 0) return [400, { error: `Stop ${q.sl} is on the wrong side of the entry ${q.px}.` }];
  const [mode, amt, mine, bal, brackets, mark, algos] = await Promise.all([bx.positionMode(), amtOf(bx, symbol), ordersOf(bx, symbol), bx.balances(), bx.leverageBracket(symbol).catch(() => []), bx.markPrice(symbol), bx.openAlgos(symbol)]);
  if (mode && String(mode.dualSidePosition) === 'true') return [409, { error: 'Your Binance Futures account is in Hedge mode. Patronos needs One-way mode.' }];
  if (amt) return [409, { error: `There is already a ${amt > 0 ? 'long' : 'short'} ${symbol} position.` }];
  if (mine.length) return [409, { error: `There is already an open order on ${symbol}.` }];
  if ((mark - sl) * dir <= 0) return [409, { error: `The price ${mark} is already past the stop ${sl}.` }];
  const usdt = rows(bal).find(b => b.asset === 'USDT') || {};
  const p = plan({ cfg, info, mark: px, long, sl, tp: null, sizing: q.sizing, leverage: q.leverage, marginType: q.marginType, balance: { wallet: +usdt.balance || 0, available: +usdt.availableBalance || 0 }, brackets });
  if (p.error) return [400, { error: p.error }];
  // No position and no open order: a stop or target still here was left behind by something that is gone, and must not touch this trade.
  if (rows(algos).length) await bx.cancelAllAlgos(symbol);
  await bx.setMarginType(symbol, p.marginType);
  const lev = await bx.setLeverage(symbol, p.leverage);
  if (lev && lev.leverage != null && +lev.leverage !== p.leverage) return [400, { error: `Binance set ${lev.leverage}x instead of ${p.leverage}x; order not sent.` }];
  bx.useCid(cid);
  const o = await sendWithin(bx, symbol, p, brackets, () => bx.limit(symbol, sideOf(dir), p.quantity, px, false));
  const stop = await addStop(bx, symbol, dir, sl, p.quantity);
  const out = { orderId: o.orderId, price: px, quantity: p.quantity, leverage: p.leverage, margin: p.margin, cappedBy: p.capped, lossAtStop: p.lossAtStop };
  if (!stop.kind) {
    try {
      const end = await cancel(bx, symbol, cid, o);
      if (+end.executedQty > 0) { const left = await amtOf(bx, symbol); if (left * dir > 0) await flatten(bx, symbol, left, info); }
    } catch (e) { return [502, { error: `Binance took no stop and the limit order could not be cancelled: ${e.message}`, left: true, tried: stop.tried, ...out }]; }
    return [422, { error: `Binance took no stop next to the limit order (${stop.tried.map(t => t[0] ?? t[1]).join(', ')}); the order was cancelled.`, tried: stop.tried, ...out }];
  }
  return [200, { ok: true, status: o.status || 'NEW', executedQty: +o.executedQty || 0, stop, ...out }];
}

/* q: {symbol, dir, sl, id, drop}. status: NEW (waiting), FILLED (px, qty, t, open), GONE (nothing was bought, nothing is left). */
async function check(q, cfg, bx) {
  const { symbol, dir } = q, cid = cidFrom(q.id);
  if (!cid || (dir !== 1 && dir !== -1)) return [400, { error: 'id and dir are needed.' }];
  const info = await bx.symbolInfo(symbol), sl = roundTick(+q.sl, info.tick);
  let o = await bx.orderByCid(symbol, cid);
  const stops = async () => rows(await bx.openAlgos(symbol)).filter(isStop);
  const waiting = () => o && ['NEW', 'PARTIALLY_FILLED'].includes(o.status);
  if (waiting() && !q.drop && !(+o.executedQty > 0)) {
    if ((await stops()).length) return [200, { ok: true, status: 'NEW' }];
    const again = await addStop(bx, symbol, dir, sl, +o.origQty); // someone removed the stop: put it back, or give up the order
    if (again.kind) return [200, { ok: true, status: 'NEW', stop: again }];
  }
  if (waiting()) o = await cancel(bx, symbol, cid, o);
  const amt = await amtOf(bx, symbol), qty = o ? +o.executedQty || 0 : 0;
  if (qty > 0) {
    const out = { ok: true, status: 'FILLED', px: +o.avgPrice || +o.price, qty, t: +o.updateTime || null };
    if (amt * dir <= 0) { if (!amt) await bx.cancelAllAlgos(symbol).catch(() => null); return [200, { ...out, open: false }]; }
    const have = await stops();
    if (have.some(closeAll)) { await Promise.all(have.filter(a => !closeAll(a)).map(a => bx.cancelAlgo(a.algoId).catch(() => null))); return [200, { ...out, open: true, stop: 'all' }]; }
    try { await replaceConditional(bx, symbol, sideOf(-dir), 'STOP_MARKET', sl, have); return [200, { ...out, open: true, stop: 'all' }]; }
    catch (e) { // a position never stays without the stop that covers all of it
      const now = await amtOf(bx, symbol); if (now) await flatten(bx, symbol, now, info);
      return [200, { ...out, open: false, closed: `no stop: ${e.message}` }];
    }
  }
  // Nothing was bought. Take the stop away too, unless something else is on this coin.
  const left = await stops();
  if (amt && amt * dir < 0 && +Math.abs(amt) === +(q.qty || 0) && !left.length) await flatten(bx, symbol, amt, info); // the waiting stop fired in the moment between: undo it
  else if (!amt && !(await ordersOf(bx, symbol)).length) { if (left.length) await bx.cancelAllAlgos(symbol); }
  else if (q.algoId) await bx.cancelAlgo(q.algoId).catch(() => null);
  return [200, { ok: true, status: 'GONE', was: o ? o.status : null }];
}

/* One small real try on Binance Demo: does it take the stop next to a waiting limit order, and does the whole round work? Smallest size, closed again at the end.
   fill false: the limit order waits 3% away and is taken back. fill true: it is placed at the price now, so it fills. */
async function probe(q, cfg, bx) {
  const { symbol } = q, steps = [], info = await bx.symbolInfo(symbol), mark = await bx.markPrice(symbol), px = mark * (q.fill ? 1.002 : 0.97), sl = px * 0.99;
  if (await amtOf(bx, symbol) || (await ordersOf(bx, symbol)).length) return [409, { error: `${symbol} is in use.` }];
  const usd = Math.max(info.minNotional, info.minQty * px, 20) * 1.3, set = await bx.symbolSettings(symbol);
  const b = { symbol, dir: 1, px, sl, id: `probe-${symbol}-${Date.now()}`, leverage: 5, marginType: set.marginType || 'ISOLATED', sizing: { mode: 'margin', usd: usd / 5 } };
  const see = async (k, r) => { steps.push([k, r[0], r[1], { amt: await amtOf(bx, symbol), orders: (await ordersOf(bx, symbol)).length, stops: rows(await bx.openAlgos(symbol)).map(a => [a.orderType || a.type, String(a.closePosition), +a.quantity || 0, +a.triggerPrice]) }]); return r; };
  try { await see('place', await place(b, cfg, bx)); await see('check', await check(b, cfg, bx)); await see('drop', await check({ ...b, drop: true }, cfg, bx)); }
  catch (e) { steps.push(['error', e.code ?? null, e.message]); }
  const amt = await amtOf(bx, symbol); if (amt) await flatten(bx, symbol, amt, info);
  if (set.leverage) await bx.setLeverage(symbol, set.leverage).catch(() => null);
  steps.push(['end', { amt: await amtOf(bx, symbol), orders: (await ordersOf(bx, symbol)).length, stops: rows(await bx.openAlgos(symbol)).length }]);
  return [200, { ok: true, steps }];
}

module.exports = { place, check, probe };
