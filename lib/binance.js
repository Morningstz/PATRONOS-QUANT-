'use strict';
/* Minimal Binance USD-M futures client (one-way mode).
   - Market orders:      POST /fapi/v1/order
   - Stop / take profit: POST /fapi/v1/algoOrder (conditional orders moved to the Algo service in Dec 2025)
   Docs: https://developers.binance.com/docs/derivatives/usds-margined-futures/trade/rest-api/New-Algo-Order */
const crypto = require('crypto');

class BinanceError extends Error {
  constructor(msg, code, status) { super(msg); this.code = code; this.status = status; }
}

function decimals(step) {
  const s = String(step);
  if (s.includes('e-')) return +s.split('e-')[1];
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.replace(/0+$/, '').length - i - 1;
}
/* Round DOWN to a step (quantity) so we never exceed the requested size. */
function floorStep(x, step) {
  const d = decimals(step), st = +step;
  const v = Math.floor((x + 1e-12) / st) * st;
  return +v.toFixed(d);
}
/* Round to the nearest tick (prices). */
function roundTick(x, tick) {
  const d = decimals(tick), t = +tick;
  return +(Math.round(x / t) * t).toFixed(d);
}

/* Signed REST caller shared by the futures and spot clients. */
function makeCall(base, key, secret, timePath, fetchImpl = globalThis.fetch) {
  let skew = 0;
  async function call(method, path, params = {}, signed = false, retry = true) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.append(k, String(v));
    const headers = {};
    if (signed) {
      q.append('recvWindow', '5000');
      q.append('timestamp', String(Date.now() + skew));
      q.append('signature', crypto.createHmac('sha256', secret).update(q.toString()).digest('hex'));
    }
    if (key) headers['X-MBX-APIKEY'] = key;
    const url = `${base}${path}${q.toString() ? '?' + q.toString() : ''}`;
    const r = await fetchImpl(url, { method, headers });
    const text = await r.text();
    let j; try { j = text ? JSON.parse(text) : {}; } catch (e) { j = { msg: text }; }
    if (!r.ok || (j && typeof j.code === 'number' && j.code < 0)) {
      if (j && j.code === -1021 && signed && retry) { // timestamp outside recvWindow: sync clock once
        const t = await call('GET', timePath);
        skew = t.serverTime - Date.now();
        return call(method, path, params, signed, false);
      }
      throw new BinanceError((j && j.msg) || `HTTP ${r.status}`, j && j.code, r.status);
    }
    return j;
  }
  return call;
}

/* positionRisk says 'isolated' / 'cross'; the order endpoints say ISOLATED / CROSSED. */
function normMargin(m) {
  const u = String(m || '').toUpperCase();
  return u === 'ISOLATED' ? 'ISOLATED' : u === 'CROSS' || u === 'CROSSED' ? 'CROSSED' : null;
}

function createClient(cfg, fetchImpl = globalThis.fetch) {
  const infoCache = { at: 0, map: null };
  const call = makeCall(cfg.base, cfg.key, cfg.secret, '/fapi/v1/time', fetchImpl);

  async function symbolInfo(symbol) {
    if (!infoCache.map || Date.now() - infoCache.at > 3600e3) {
      const j = await call('GET', '/fapi/v1/exchangeInfo');
      const map = {};
      for (const s of j.symbols || []) {
        const f = Object.fromEntries((s.filters || []).map(x => [x.filterType, x]));
        map[s.symbol] = {
          step: (f.MARKET_LOT_SIZE && +f.MARKET_LOT_SIZE.stepSize ? f.MARKET_LOT_SIZE : f.LOT_SIZE || {}).stepSize || '0.001',
          minQty: +((f.MARKET_LOT_SIZE || f.LOT_SIZE || {}).minQty || 0),
          maxQty: +((f.MARKET_LOT_SIZE || f.LOT_SIZE || {}).maxQty || Infinity),
          tick: (f.PRICE_FILTER || {}).tickSize || '0.01',
          minNotional: +((f.MIN_NOTIONAL || {}).notional || 5),
        };
      }
      infoCache.map = map; infoCache.at = Date.now();
    }
    const s = infoCache.map[symbol];
    if (!s) throw new BinanceError(`Unknown symbol ${symbol}`, -1121, 400);
    return s;
  }

  const markPrice = async symbol => +(await call('GET', '/fapi/v1/premiumIndex', { symbol })).markPrice;

  return {
    call, symbolInfo, markPrice,
    setLeverage: (symbol, leverage) => call('POST', '/fapi/v1/leverage', { symbol, leverage }, true),
    /* ISOLATED or CROSSED. Binance answers -4046 when it is already set: that is success. */
    setMarginType: (symbol, marginType) => call('POST', '/fapi/v1/marginType', { symbol, marginType }, true)
      .catch(e => { if (e.code === -4046) return { already: true }; throw e; }),
    positionMode: () => call('GET', '/fapi/v1/positionSide/dual', {}, true),
    /* Leverage brackets: max leverage and maintenance margin by position size. */
    leverageBracket: async symbol => {
      const j = await call('GET', '/fapi/v1/leverageBracket', { symbol }, true);
      const row = Array.isArray(j) ? j.find(x => x.symbol === symbol) || j[0] : j;
      return (row && row.brackets) || [];
    },
    /* Brackets of every symbol at once: { BTCUSDT: [...], ... } */
    allBrackets: async () => {
      const j = await call('GET', '/fapi/v1/leverageBracket', {}, true);
      return Object.fromEntries((Array.isArray(j) ? j : []).map(x => [x.symbol, x.brackets || []]));
    },
    /* The leverage and margin mode set on Binance for one symbol right now. */
    symbolSettings: async symbol => {
      const rows = await call('GET', '/fapi/v2/positionRisk', { symbol }, true);
      const p = (Array.isArray(rows) ? rows : []).find(r => r.symbol === symbol) || {};
      return { leverage: +p.leverage || null, marginType: normMargin(p.marginType) };
    },
    market: (symbol, side, quantity, reduceOnly) => call('POST', '/fapi/v1/order', {
      symbol, side, type: 'MARKET', quantity, reduceOnly: reduceOnly ? 'true' : undefined, newOrderRespType: 'RESULT',
    }, true),
    /* Close-all conditional (stop loss or take profit) that lives on the exchange, so it fires even if the desk is closed. */
    conditional: (symbol, side, type, triggerPrice, clientAlgoId) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type, triggerPrice, closePosition: 'true', workingType: 'MARK_PRICE', priceProtect: 'true', clientAlgoId,
    }, true),
    /* Partial take profit / stop for part of the position (reduce-only), e.g. one rung of a TP ladder. */
    conditionalQty: (symbol, side, type, triggerPrice, quantity) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type, triggerPrice, quantity, reduceOnly: 'true', workingType: 'MARK_PRICE', priceProtect: 'true',
    }, true),
    /* Trailing stop: follows the best price and closes when price pulls back callbackRate % (0.1-20). */
    trailing: (symbol, side, quantity, callbackRate, activatePrice) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type: 'TRAILING_STOP_MARKET', quantity, reduceOnly: 'true', callbackRate, activatePrice, workingType: 'MARK_PRICE',
    }, true),
    limit: (symbol, side, quantity, price, reduceOnly) => call('POST', '/fapi/v1/order', {
      symbol, side, type: 'LIMIT', timeInForce: 'GTC', quantity, price, reduceOnly: reduceOnly ? 'true' : undefined, newOrderRespType: 'RESULT',
    }, true),
    cancelOrder: (symbol, orderId) => call('DELETE', '/fapi/v1/order', { symbol, orderId }, true),
    openAlgos: symbol => call('GET', '/fapi/v1/openAlgoOrders', { symbol }, true),
    cancelAlgo: algoId => call('DELETE', '/fapi/v1/algoOrder', { algoId }, true),
    cancelAllAlgos: symbol => call('DELETE', '/fapi/v1/algoOpenOrders', { symbol }, true),
    cancelAllOrders: symbol => call('DELETE', '/fapi/v1/allOpenOrders', { symbol }, true),
    positions: () => call('GET', '/fapi/v2/positionRisk', {}, true),
    /* Account totals and per-position initial / maintenance margin (for the margin ratio). */
    accountInfo: () => call('GET', '/fapi/v2/account', {}, true),
    /* Isolated margin: type 1 adds, 2 removes. */
    positionMargin: (symbol, amount, type) => call('POST', '/fapi/v1/positionMargin', { symbol, amount, type }, true),
    balances: () => call('GET', '/fapi/v2/balance', {}, true),
    openOrders: () => call('GET', '/fapi/v1/openOrders', {}, true),
  };
}

module.exports = { createClient, normMargin, makeCall, floorStep, roundTick, decimals, BinanceError };
