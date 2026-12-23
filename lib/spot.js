'use strict';
/* Binance Spot client. Spot can only go long (no shorting without margin), so the desk routes shorts to futures.
   Protection: after a market buy, a SELL OCO (take-profit LIMIT_MAKER above, STOP_LOSS below) or a lone STOP_LOSS
   rests on the exchange. Docs: https://developers.binance.com/docs/binance-spot-api-docs/rest-api/trading-endpoints */
const { makeCall, BinanceError, placeIdem, orderByCid } = require('./binance');

function createSpotClient(cfg, fetchImpl = globalThis.fetch) {
  const call = makeCall(cfg.spot.base, cfg.spot.key, cfg.spot.secret, '/api/v3/time', fetchImpl);
  const infoCache = {};
  async function symbolInfo(symbol) {
    const hit = infoCache[symbol];
    if (hit && Date.now() - hit.at < 3600e3) return hit.v;
    const j = await call('GET', '/api/v3/exchangeInfo', { symbol });
    const s = (j.symbols || [])[0];
    if (!s) throw new BinanceError(`Unknown symbol ${symbol}`, -1121, 400);
    const f = Object.fromEntries((s.filters || []).map(x => [x.filterType, x]));
    const v = {
      base: s.baseAsset,
      step: (f.LOT_SIZE || {}).stepSize || '0.00001',
      minQty: +((f.LOT_SIZE || {}).minQty || 0),
      maxQty: +((f.LOT_SIZE || {}).maxQty || Infinity),
      tick: (f.PRICE_FILTER || {}).tickSize || '0.01',
      minNotional: +((f.NOTIONAL || f.MIN_NOTIONAL || {}).minNotional || 5),
    };
    infoCache[symbol] = { at: Date.now(), v };
    return v;
  }
  let nextCid = null;
  const takeCid = () => { const c = nextCid; nextCid = null; return c || undefined; };
  const ORDER = '/api/v3/order';
  return {
    call, symbolInfo,
    useCid: cid => { nextCid = cid || null; },
    orderByCid: (symbol, cid) => orderByCid(call, ORDER, symbol, cid),
    depth: symbol => call('GET', '/api/v3/depth', { symbol, limit: 100 }),
    price: async symbol => +(await call('GET', '/api/v3/ticker/price', { symbol })).price,
    market: (symbol, side, quantity) => placeIdem(call, ORDER, ORDER, { symbol, side, type: 'MARKET', quantity, newOrderRespType: 'FULL', newClientOrderId: takeCid() }),
    limit: (symbol, side, quantity, price) => placeIdem(call, ORDER, ORDER, { symbol, side, type: 'LIMIT', timeInForce: 'GTC', quantity, price, newOrderRespType: 'FULL', newClientOrderId: takeCid() }),
    cancel: (symbol, orderId) => call('DELETE', '/api/v3/order', { symbol, orderId }, true),
    stopLoss: (symbol, quantity, stopPrice, cid) => call('POST', '/api/v3/order', { symbol, side: 'SELL', type: 'STOP_LOSS', quantity, stopPrice, newClientOrderId: cid }, true),
    oco: (symbol, quantity, tp, sl, ids = {}) => call('POST', '/api/v3/orderList/oco', {
      symbol, side: 'SELL', quantity, aboveType: 'LIMIT_MAKER', abovePrice: tp, belowType: 'STOP_LOSS', belowStopPrice: sl,
      aboveClientOrderId: ids.above, belowClientOrderId: ids.below,
    }, true),
    cancelAll: symbol => call('DELETE', '/api/v3/openOrders', { symbol }, true),
    openOrders: symbol => call('GET', '/api/v3/openOrders', symbol ? { symbol } : {}, true),
    allOrders: (symbol, limit = 100) => call('GET', '/api/v3/allOrders', { symbol, limit }, true),
    trades: (symbol, limit = 500) => call('GET', '/api/v3/myTrades', { symbol, limit }, true),
    account: () => call('GET', '/api/v3/account', { omitZeroBalances: 'true' }, true),
    async free(asset) {
      const a = await call('GET', '/api/v3/account', { omitZeroBalances: 'true' }, true);
      const b = (a.balances || []).find(x => x.asset === asset);
      return b ? { free: +b.free, locked: +b.locked } : { free: 0, locked: 0 };
    },
  };
}
/* Average fill price from a FULL market response. */
function avgFill(o) {
  const q = +o.executedQty || 0;
  return q ? +o.cummulativeQuoteQty / q : null;
}
module.exports = { createSpotClient, avgFill };
