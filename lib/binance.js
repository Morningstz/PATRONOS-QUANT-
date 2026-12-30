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
    const r = await fetchImpl(url, { method, headers, signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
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

  /* The entry of this request gets the client id once; exits and safety flattens never reuse it. */
  let nextCid = null;
  const takeCid = reduceOnly => { if (reduceOnly) return undefined; const c = nextCid; nextCid = null; return c || undefined; };
  const ORDER = '/fapi/v1/order';
  // refused for its size at this leverage (-2027): the same entry may be sent again at a lower leverage, under the same id
  const enter = p => placeIdem(call, ORDER, ORDER, p).catch(e => { if (e.code === -2027 && p.newClientOrderId) nextCid = p.newClientOrderId; throw e; });

  return {
    call, symbolInfo, markPrice,
    useCid: cid => { nextCid = cid || null; },
    orderByCid: (symbol, cid) => orderByCid(call, ORDER, symbol, cid),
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
    market: (symbol, side, quantity, reduceOnly) => enter({
      symbol, side, type: 'MARKET', quantity, reduceOnly: reduceOnly ? 'true' : undefined, newOrderRespType: 'RESULT', newClientOrderId: takeCid(reduceOnly),
    }),
    /* Close-all conditional (stop loss or take profit) that lives on the exchange, so it fires even if the desk is closed. */
    conditional: (symbol, side, type, triggerPrice, clientAlgoId) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type, triggerPrice, closePosition: 'true', workingType: 'MARK_PRICE', priceProtect: 'true', clientAlgoId,
    }, true),
    /* Partial take profit / stop for part of the position (reduce-only), e.g. one rung of a TP ladder. */
    conditionalQty: (symbol, side, type, triggerPrice, quantity) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type, triggerPrice, quantity, reduceOnly: 'true', workingType: 'MARK_PRICE', priceProtect: 'true',
    }, true),
    /* Stop order of a fixed size that is not reduce-only, for a limit order that still waits (lib/limit.js): it watches the contract's own price, like the limit order. */
    stopQty: (symbol, side, triggerPrice, quantity) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type: 'STOP_MARKET', triggerPrice, quantity, workingType: 'CONTRACT_PRICE',
    }, true),
    /* Trailing stop: follows the best price and closes when price pulls back callbackRate % (0.1-20). */
    trailing: (symbol, side, quantity, callbackRate, activatePrice) => call('POST', '/fapi/v1/algoOrder', {
      algoType: 'CONDITIONAL', symbol, side, type: 'TRAILING_STOP_MARKET', quantity, reduceOnly: 'true', callbackRate, activatePrice, workingType: 'MARK_PRICE',
    }, true),
    limit: (symbol, side, quantity, price, reduceOnly) => enter({
      symbol, side, type: 'LIMIT', timeInForce: 'GTC', quantity, price, reduceOnly: reduceOnly ? 'true' : undefined, newOrderRespType: 'RESULT', newClientOrderId: takeCid(reduceOnly),
    }),
    cancelOrder: (symbol, orderId) => call('DELETE', '/fapi/v1/order', { symbol, orderId }, true),
    openAlgos: symbol => call('GET', '/fapi/v1/openAlgoOrders', { symbol }, true),
    /* History of one coin (max 7 days per call): conditional orders, and plain orders. */
    allAlgos: (symbol, startTime, endTime) => call('GET', '/fapi/v1/allAlgoOrders', { symbol, startTime, endTime, limit: 500 }, true),
    allOrders: (symbol, startTime, endTime) => call('GET', '/fapi/v1/allOrders', { symbol, startTime, endTime, limit: 500 }, true),
    cancelAlgo: algoId => call('DELETE', '/fapi/v1/algoOrder', { algoId }, true),
    cancelAllAlgos: symbol => call('DELETE', '/fapi/v1/algoOpenOrders', { symbol }, true),
    cancelAllOrders: symbol => call('DELETE', '/fapi/v1/allOpenOrders', { symbol }, true),
    positions: () => call('GET', '/fapi/v2/positionRisk', {}, true),
    /* Account totals and per-position initial / maintenance margin (for the margin ratio). */
    accountInfo: () => call('GET', '/fapi/v2/account', {}, true),
    /* Isolated margin: type 1 adds, 2 removes. */
    positionMargin: (symbol, amount, type) => call('POST', '/fapi/v1/positionMargin', { symbol, amount, type }, true),
    balances: () => call('GET', '/fapi/v2/balance', {}, true),
    /* Realized P&L, fees and funding since startTime (for the server risk engine). */
    userTrades: symbol => call('GET', '/fapi/v1/userTrades', { symbol, limit: 1000 }, true), // last 7 days, newest 1000 fills
    /* Every fill is its own row (one for the P&L, one for the fee), so a few market orders can pass Binance's 1000 rows per answer,
       which start at the oldest. Reads on from the last row until the newest one is in. */
    income: async startTime => {
      const rows = new Map(); let from = startTime;
      for (let page = 0; page < 10; page++) {
        const got = await call('GET', '/fapi/v1/income', { startTime: from, limit: 1000 }, true);
        if (!Array.isArray(got)) break;
        for (const r of got) rows.set([r.symbol, r.incomeType, r.tranId, r.tradeId, r.time, r.income].join('|'), r);
        if (got.length < 1000) break;
        const last = Math.max(...got.map(r => +r.time)); from = last > from ? last : from + 1;
      }
      return [...rows.values()];
    },
    openOrders: () => call('GET', '/fapi/v1/openOrders', {}, true),
    depth: symbol => call('GET', '/fapi/v1/depth', { symbol, limit: 100 }),
  };
}

/* Idempotent orders. The desk sends a clientId per order intent; it becomes Binance's newClientOrderId,
   so a retried request can be recognised. cidFrom() turns any desk id into a valid one (max 36 chars). */
function cidFrom(id) {
  if (id == null || !/^[A-Za-z0-9_.:-]{6,80}$/.test(String(id))) return null;
  return 'pq_' + crypto.createHash('sha256').update(String(id)).digest('base64url').slice(0, 30);
}
/* Place an order; when the answer is lost (network error, timeout, Binance -1007 "status unknown", 5xx),
   look the order up by its client id before reporting a failure, so the caller never sends it twice. */
async function placeIdem(call, path, queryPath, params) {
  try { return await call('POST', path, params, true); }
  catch (e) {
    const unknown = !(e instanceof BinanceError) || e.code === -1007 || (e.status >= 500);
    if (!params.newClientOrderId || !unknown) throw e;
    const found = await call('GET', queryPath, { symbol: params.symbol, origClientOrderId: params.newClientOrderId }, true).catch(() => null);
    if (found && found.orderId != null) return Object.assign(found, { recovered: true });
    throw e;
  }
}
/* Look an order up by client id; null when Binance has no such order (-2013). */
async function orderByCid(call, queryPath, symbol, cid) {
  try { return await call('GET', queryPath, { symbol, origClientOrderId: cid }, true); }
  catch (e) { if (e.code === -2013) return null; throw e; }
}

/* Replace a close-all stop or target. New order first, then the old one goes, so the position is never bare. When Binance refuses a
   second close-all order on the same side (-4130), the old one is cancelled first and put back if the new one fails. old: open algo orders of this kind. */
async function replaceConditional(bx, symbol, side, kind, price, old) {
  const drop = list => Promise.all(list.map(a => bx.cancelAlgo(a.algoId).catch(() => null)));
  try { const r = await bx.conditional(symbol, side, kind, price); await drop(old.filter(a => a.algoId !== r.algoId)); return r; }
  catch (e) {
    if (e.code !== -4130 || !old.length) throw e;
    await drop(old);
    try { return await bx.conditional(symbol, side, kind, price); }
    catch (e2) {
      const back = +old[0].triggerPrice;
      try { if (!(back > 0)) throw e2; await bx.conditional(symbol, side, kind, back); }
      catch (e3) { throw new Error(`${e2.message}. The old ${kind === 'STOP_MARKET' ? 'stop loss' : 'take profit'} could not be put back: check ${symbol} on Binance now.`); }
      throw e2;
    }
  }
}

module.exports = { replaceConditional, cidFrom, placeIdem, orderByCid, createClient, normMargin, makeCall, floorStep, roundTick, decimals, BinanceError };
