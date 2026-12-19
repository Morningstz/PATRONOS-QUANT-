'use strict';
/* Manual trading from the Patronos order panel, the way the Binance order panel works.
   Futures (USD-M, one-way):
     { action:'order', symbol, side:'BUY'|'SELL', type:'MARKET'|'LIMIT', price?, quantity? | sizeUsd?, leverage?, marginType?, sl?, tp?, reduceOnly?, preview? }
     { action:'tpsl', symbol, sl?, tp? }              set or replace the position's stop loss / take profit
     { action:'cancel', symbol, orderId? | algoId? }  cancel an open order or a TP/SL
     { action:'close', symbol, percent? }             market-close all (default) or part of the position
     { action:'margin', symbol, amount, type:'add'|'reduce' }  add or remove isolated margin (moves the liquidation price)
     { action:'leverage', symbol, leverage?, marginType? }  change the symbol's leverage / margin mode on Binance, like Binance's leverage dialog
     leverage:'binance' and marginType:'binance' on an order use whatever is set on Binance for the symbol.
   Spot:
     { action:'order', symbol, side, type, price?, quantity? | sizeUsd? }  buy or sell; sells are limited to the free balance
     { action:'cancel', symbol, orderId }
   Every new futures position goes through the same checks as the strategy: one-way mode, margin mode, leverage,
   available margin and the stop against the liquidation price. Nothing is sent if a check fails. */
const { floorStep, roundTick } = require('./binance');
const { plan, followBinance } = require('./margin');

const SIDES = new Set(['BUY', 'SELL']);
const TYPES = new Set(['MARKET', 'LIMIT']);
const opposite = s => (s === 'BUY' ? 'SELL' : 'BUY');
const algoList = a => (Array.isArray(a) ? a : (a && a.orders) || []);

async function position(bx, symbol) {
  const rows = await bx.positions();
  const p = (rows || []).find(r => r.symbol === symbol && (r.positionSide || 'BOTH') === 'BOTH');
  return p ? { amt: +p.positionAmt, marginType: String(p.marginType || '').toUpperCase() === 'CROSS' ? 'CROSSED' : String(p.marginType || '').toUpperCase() } : { amt: 0 };
}

/* Place (or replace) the stop / target of a position. New order first, then the old one is cancelled. */
async function setTpSl(bx, symbol, closeSide, info, { sl, tp }) {
  const before = algoList(await bx.openAlgos(symbol).catch(() => []));
  const out = {};
  for (const [kind, px] of [['STOP_MARKET', sl], ['TAKE_PROFIT_MARKET', tp]]) {
    if (px == null) continue;
    const price = roundTick(+px, info.tick);
    const r = await bx.conditional(symbol, closeSide, kind, price);
    out[kind === 'STOP_MARKET' ? 'sl' : 'tp'] = { price, algoId: r.algoId };
    const old = before.filter(a => (a.orderType || a.type) === kind && a.algoId !== r.algoId);
    await Promise.all(old.map(a => bx.cancelAlgo(a.algoId).catch(() => null)));
  }
  return out;
}

async function futures(body, cfg, bx) {
  const symbol = String(body.symbol || '').toUpperCase();
  if (!cfg.symbols.includes(symbol)) return [400, { error: `Symbol ${symbol || '(none)'} is not allowed. Allowed: ${cfg.symbols.join(', ')}` }];
  const info = await bx.symbolInfo(symbol);
  const action = body.action;

  if (action === 'cancel') {
    if (body.algoId != null) { await bx.cancelAlgo(body.algoId); return [200, { cancelled: true, algoId: body.algoId, testnet: cfg.testnet }]; }
    if (body.orderId == null) return [400, { error: 'orderId or algoId is required.' }];
    await bx.cancelOrder(symbol, body.orderId);
    return [200, { cancelled: true, orderId: body.orderId, testnet: cfg.testnet }];
  }

  if (action === 'close') {
    const pct = Math.max(1, Math.min(100, +body.percent || 100));
    const { amt } = await position(bx, symbol);
    if (!amt) { if (pct === 100) await bx.cancelAllAlgos(symbol).catch(() => null); return [200, { closed: false, note: 'No open position.', testnet: cfg.testnet }]; }
    const qty = pct === 100 ? floorStep(Math.abs(amt), info.step) || Math.abs(amt) : floorStep(Math.abs(amt) * pct / 100, info.step);
    if (!(qty >= info.minQty)) return [400, { error: `${pct}% of the position is below the minimum ${info.minQty}.` }];
    const o = await bx.market(symbol, amt > 0 ? 'SELL' : 'BUY', qty, true);
    if (!(await position(bx, symbol)).amt) await bx.cancelAllAlgos(symbol).catch(() => null);
    return [200, { closed: true, percent: pct, executedQty: +o.executedQty, avgPrice: +o.avgPrice, testnet: cfg.testnet }];
  }

  if (action === 'leverage') {
    const out = {};
    if (body.marginType) {
      const mt = String(body.marginType).toUpperCase() === 'CROSSED' ? 'CROSSED' : 'ISOLATED';
      const { amt } = await position(bx, symbol);
      const cur = await bx.symbolSettings(symbol);
      if (cur.marginType !== mt) {
        if (amt) return [409, { error: `Binance cannot change the margin mode of ${symbol} while a position is open.` }];
        await bx.setMarginType(symbol, mt);
      }
      out.marginType = mt;
    }
    if (body.leverage != null) {
      const want = Math.floor(+body.leverage);
      const brackets = await bx.leverageBracket(symbol).catch(() => []);
      const exMax = Math.max(1, ...brackets.map(b => +b.initialLeverage || 0));
      const max = Math.min(cfg.maxLeverage, exMax);
      if (!(want >= 1)) return [400, { error: 'Leverage must be 1x or more.' }];
      if (want > max) return [400, { error: `${want}x is above the limit of ${max}x for ${symbol}${max === cfg.maxLeverage && exMax > max ? ' (server MAX_LEVERAGE)' : ' (Binance)'}.` }];
      const r = await bx.setLeverage(symbol, want);
      out.leverage = +r.leverage || want;
    }
    return [200, { ...out, ...(await bx.symbolSettings(symbol)), testnet: cfg.testnet }];
  }

  if (action === 'margin') {
    const amount = +body.amount, add = body.type !== 'reduce';
    if (!(amount > 0)) return [400, { error: 'Enter a margin amount above 0 USDT.' }];
    const rows = await bx.positions();
    const p = (rows || []).find(r => r.symbol === symbol && (r.positionSide || 'BOTH') === 'BOTH');
    if (!p || !+p.positionAmt) return [409, { error: `No open ${symbol} position.` }];
    if (String(p.marginType || '').toLowerCase() !== 'isolated') return [409, { error: 'Margin can only be added or removed on an Isolated position. Cross uses your whole futures balance.' }];
    if (add) {
      const usdt = ((await bx.balances()) || []).find(b => b.asset === 'USDT') || {};
      if (amount > +usdt.availableBalance) return [400, { error: `Only ${(+usdt.availableBalance || 0).toFixed(2)} USDT is available.` }];
    }
    await bx.positionMargin(symbol, +amount.toFixed(2), add ? 1 : 2);
    return [200, { symbol, added: add ? amount : 0, removed: add ? 0 : amount, testnet: cfg.testnet }];
  }

  if (action === 'tpsl') {
    const { amt } = await position(bx, symbol);
    if (!amt) return [409, { error: 'No open position to protect.' }];
    const mark = await bx.markPrice(symbol), long = amt > 0;
    const sl = body.sl != null && body.sl !== '' ? +body.sl : null, tp = body.tp != null && body.tp !== '' ? +body.tp : null;
    if (sl == null && tp == null) return [400, { error: 'Give a stop loss, a take profit or both.' }];
    if (sl != null && !(sl > 0 && (long ? sl < mark : sl > mark))) return [400, { error: `Stop ${sl} must be ${long ? 'below' : 'above'} the mark price ${mark}.` }];
    if (tp != null && !(tp > 0 && (long ? tp > mark : tp < mark))) return [400, { error: `Take profit ${tp} must be ${long ? 'above' : 'below'} the mark price ${mark}.` }];
    return [200, { ...(await setTpSl(bx, symbol, long ? 'SELL' : 'BUY', info, { sl, tp })), testnet: cfg.testnet }];
  }

  if (action !== 'order') return [400, { error: `Unknown action ${action}` }];
  const side = String(body.side || '').toUpperCase(), type = String(body.type || 'MARKET').toUpperCase();
  if (!SIDES.has(side)) return [400, { error: 'side must be BUY or SELL' }];
  if (!TYPES.has(type)) return [400, { error: 'type must be MARKET or LIMIT' }];
  const long = side === 'BUY', reduceOnly = !!body.reduceOnly;
  const mark = await bx.markPrice(symbol);
  const price = type === 'LIMIT' ? roundTick(+body.price, info.tick) : null;
  if (type === 'LIMIT' && !(price > 0)) return [400, { error: 'A limit order needs a price.' }];
  const entry = price || mark;
  const reqQty = body.quantity != null && body.quantity !== '' ? +body.quantity : (+body.sizeUsd || 0) / entry;
  if (!(reqQty > 0)) return [400, { error: 'Enter a size above 0.' }];

  const pos = await position(bx, symbol);
  if (reduceOnly) {
    if (!pos.amt || (pos.amt > 0) === long) return [409, { error: `Reduce-only needs an open ${long ? 'short' : 'long'} ${symbol} position.` }];
    const qty = floorStep(Math.min(reqQty, Math.abs(pos.amt)), info.step);
    if (!(qty >= info.minQty)) return [400, { error: `Quantity below the minimum ${info.minQty}.` }];
    if (body.preview) return [200, { preview: true, ok: true, reduceOnly: true, quantity: qty, notional: +(qty * entry).toFixed(2), mark, price, testnet: cfg.testnet }];
    const o = type === 'LIMIT' ? await bx.limit(symbol, side, qty, price, true) : await bx.market(symbol, side, qty, true);
    return [200, { orderId: o.orderId, status: o.status, executedQty: +o.executedQty, avgPrice: +o.avgPrice || null, reduceOnly: true, testnet: cfg.testnet }];
  }

  const modeRes = await bx.positionMode();
  if (modeRes && (modeRes.dualSidePosition === true || modeRes.dualSidePosition === 'true')) {
    return [409, { error: 'Your Binance Futures account is in Hedge mode. Patronos needs One-way mode: Binance Futures → ⚙ Preferences → Position mode → One-way.' }];
  }
  if (pos.amt && (pos.amt > 0) !== long) {
    return [409, { error: `You have an open ${pos.amt > 0 ? 'long' : 'short'} ${symbol}. Use Close or tick Reduce-only instead of opening the other side.` }];
  }
  const sl = body.sl != null && body.sl !== '' ? roundTick(+body.sl, info.tick) : null;
  const tp = body.tp != null && body.tp !== '' ? roundTick(+body.tp, info.tick) : null;
  if (sl != null && !(sl > 0 && (long ? sl < entry : sl > entry))) return [400, { error: `Stop ${sl} must be ${long ? 'below' : 'above'} the entry ${entry}.` }];
  if (tp != null && !(tp > 0 && (long ? tp > entry : tp < entry))) return [400, { error: `Take profit ${tp} must be ${long ? 'above' : 'below'} the entry ${entry}.` }];

  // Adding to a position keeps its margin mode (Binance cannot switch it while a position is open).
  const [balRows, brackets, fb] = await Promise.all([bx.balances(), bx.leverageBracket(symbol).catch(() => []), followBinance(bx, symbol, body)]);
  const marginType = pos.amt ? (pos.marginType || cfg.marginType) : fb.marginType;
  const usdt = (balRows || []).find(b => b.asset === 'USDT') || {};
  const p = plan({ cfg, info, mark: entry, long, sl, tp, reqQty, sizing: null, leverage: fb.leverage, marginType,
    balance: { wallet: +usdt.balance || 0, available: +usdt.availableBalance || 0 }, brackets });
  const extra = { type, price, adding: !!pos.amt, testnet: cfg.testnet };
  if (body.preview) return [p.error ? 422 : 200, { preview: true, ok: !p.error, ...(p.plan || p), ...extra, error: p.error }];
  if (p.error) return [400, { error: p.error, plan: p.plan, testnet: cfg.testnet }];

  if (!pos.amt) {
    try { await bx.setMarginType(symbol, p.marginType); }
    catch (e) { return [400, { error: `Could not set ${p.marginType === 'ISOLATED' ? 'Isolated' : 'Cross'} margin on ${symbol}: ${e.message}`, code: e.code }]; }
  }
  let levRes;
  try { levRes = await bx.setLeverage(symbol, p.leverage); }
  catch (e) { return [400, { error: `Could not set ${p.leverage}x leverage on ${symbol}: ${e.message}`, code: e.code }]; }
  if (levRes && levRes.leverage != null && +levRes.leverage !== p.leverage) return [400, { error: `Binance set ${levRes.leverage}x instead of ${p.leverage}x; order not sent.` }];

  const o = type === 'LIMIT' ? await bx.limit(symbol, side, p.quantity, price, false) : await bx.market(symbol, side, p.quantity, false);
  const out = { orderId: o.orderId, status: o.status, executedQty: +o.executedQty, avgPrice: +o.avgPrice || null, quantity: p.quantity,
    leverage: p.leverage, marginType: p.marginType, margin: p.margin, liqPrice: p.liqPrice, capped: p.capped, ...extra };
  if (sl != null || tp != null) {
    try { Object.assign(out, await setTpSl(bx, symbol, opposite(side), info, { sl, tp })); }
    catch (e) {
      // Never leave an unprotected entry behind when a stop was asked for.
      if (type === 'MARKET') await bx.market(symbol, opposite(side), floorStep(+o.executedQty || p.quantity, info.step), true).catch(() => null);
      else await bx.cancelOrder(symbol, o.orderId).catch(() => null);
      return [502, { error: `TP/SL was rejected (${e.message}); the ${type === 'MARKET' ? 'entry was closed again' : 'limit order was cancelled'}.`, ...out, undone: true }];
    }
  }
  return [200, out];
}

async function spot(body, cfg, sx) {
  const symbol = String(body.symbol || '').toUpperCase();
  if (!cfg.symbols.includes(symbol)) return [400, { error: `Symbol ${symbol || '(none)'} is not allowed. Allowed: ${cfg.symbols.join(', ')}` }];
  const info = await sx.symbolInfo(symbol);
  if (body.action === 'cancel') {
    if (body.orderId == null) return [400, { error: 'orderId is required.' }];
    await sx.cancel(symbol, body.orderId);
    return [200, { cancelled: true, orderId: body.orderId, testnet: cfg.testnet }];
  }
  if (body.action !== 'order') return [400, { error: `Unknown action ${body.action}` }];
  const side = String(body.side || '').toUpperCase(), type = String(body.type || 'MARKET').toUpperCase();
  if (!SIDES.has(side)) return [400, { error: 'side must be BUY or SELL' }];
  if (!TYPES.has(type)) return [400, { error: 'type must be MARKET or LIMIT' }];
  const px = await sx.price(symbol);
  const price = type === 'LIMIT' ? roundTick(+body.price, info.tick) : null;
  if (type === 'LIMIT' && !(price > 0)) return [400, { error: 'A limit order needs a price.' }];
  const entry = price || px;
  let qty = body.quantity != null && body.quantity !== '' ? +body.quantity : (+body.sizeUsd || 0) / entry;
  if (!(qty > 0)) return [400, { error: 'Enter a size above 0.' }];
  const capped = [];
  if (side === 'BUY' && qty * entry > cfg.maxNotional) { qty = cfg.maxNotional / entry; capped.push(`server cap $${cfg.maxNotional} per order`); }
  if (side === 'SELL') {
    const free = (await sx.free(info.base)).free;
    if (qty > free) { qty = free; capped.push(`free ${info.base} balance ${free}`); }
  }
  qty = floorStep(Math.min(qty, info.maxQty), info.step);
  if (!(qty >= info.minQty) || qty * entry < info.minNotional) return [400, { error: `Order too small: ${qty} ≈ $${(qty * entry).toFixed(2)} (exchange minimum $${info.minNotional}).` }];
  if (body.preview) return [200, { preview: true, ok: true, quantity: qty, notional: +(qty * entry).toFixed(2), price, mark: px, capped, testnet: cfg.testnet }];
  const o = type === 'LIMIT' ? await sx.limit(symbol, side, qty, price) : await sx.market(symbol, side, qty);
  const q = +o.executedQty || 0;
  return [200, { orderId: o.orderId, status: o.status, executedQty: q, avgPrice: q ? +o.cummulativeQuoteQty / q : null, quantity: qty, capped, market: 'spot', testnet: cfg.testnet }];
}

module.exports = { futures, spot, setTpSl };
