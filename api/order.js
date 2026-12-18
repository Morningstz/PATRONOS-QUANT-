'use strict';
/* /api/order — the desk's execution endpoint (Binance USD-M futures, one-way mode).

   GET  → { configured, venue, testnet, liveBlocked, maxNotional, maxLeverage, symbols }
   POST (header x-exec-token) body:
     { symbol, side:'BUY'|'SELL', quantity, reduceOnly }                 market order (the desk's original contract)
     { action:'bracket', symbol, side, quantity, sl, tp, leverage }      market entry + exchange-side stop loss and take profit
     { action:'move-stop', symbol, sl }                                   replace the stop (break-even / trailing) — new stop first, then cancel the old one
     { action:'close', symbol }                                           flatten the position and cancel its stop/target
   Safety: testnet unless BINANCE_TESTNET=false AND LIVE_TRADING_CONFIRM=I_UNDERSTAND_REAL_MONEY;
           symbol whitelist; notional cap per entry; leverage cap; the stop must sit on the losing side of the mark price. */
const { config } = require('../lib/config');
const { send, readJson, authorized } = require('../lib/http');
const { createClient, floorStep, roundTick } = require('../lib/binance');

const SIDES = new Set(['BUY', 'SELL']);
const opposite = s => (s === 'BUY' ? 'SELL' : 'BUY');

function status(cfg) {
  return {
    configured: cfg.configured, venue: 'binance-usdm', testnet: cfg.testnet, liveBlocked: cfg.liveBlocked,
    maxNotional: cfg.maxNotional, maxLeverage: cfg.maxLeverage, symbols: cfg.symbols,
  };
}

async function positionAmt(bx, symbol) {
  const rows = await bx.positions();
  const p = (rows || []).find(r => r.symbol === symbol && (r.positionSide || 'BOTH') === 'BOTH');
  return p ? +p.positionAmt : 0;
}

async function handle(body, cfg, bx) {
  const symbol = String(body.symbol || '').toUpperCase();
  if (!cfg.symbols.includes(symbol)) return [400, { error: `Symbol ${symbol || '(none)'} is not allowed. Allowed: ${cfg.symbols.join(', ')}` }];
  const action = body.action || (body.sl != null && !body.reduceOnly ? 'bracket' : 'market');
  const info = await bx.symbolInfo(symbol);

  if (action === 'close') {
    const amt = await positionAmt(bx, symbol);
    let o = null;
    if (amt) o = await bx.market(symbol, amt > 0 ? 'SELL' : 'BUY', floorStep(Math.abs(amt), info.step) || Math.abs(amt), true);
    await bx.cancelAllAlgos(symbol).catch(() => null);
    return [200, { closed: !!amt, orderId: o && o.orderId, executedQty: o ? +o.executedQty : 0, avgPrice: o ? +o.avgPrice : null, testnet: cfg.testnet }];
  }

  if (action === 'move-stop') {
    const amt = await positionAmt(bx, symbol);
    if (!amt) return [409, { error: 'No open position to protect.' }];
    const mark = await bx.markPrice(symbol), sl = roundTick(+body.sl, info.tick);
    if (!(sl > 0) || (amt > 0 ? sl >= mark : sl <= mark)) return [400, { error: `Stop ${sl} is on the wrong side of the mark price ${mark}.` }];
    const before = await bx.openAlgos(symbol).catch(() => []);
    const stop = await bx.conditional(symbol, amt > 0 ? 'SELL' : 'BUY', 'STOP_MARKET', sl);
    const old = (Array.isArray(before) ? before : before.orders || []).filter(a => (a.orderType || a.type) === 'STOP_MARKET' && a.algoId !== stop.algoId);
    await Promise.all(old.map(a => bx.cancelAlgo(a.algoId).catch(() => null)));
    return [200, { sl, algoId: stop.algoId, replaced: old.length, testnet: cfg.testnet }];
  }

  const side = String(body.side || '').toUpperCase();
  if (!SIDES.has(side)) return [400, { error: 'side must be BUY or SELL' }];
  const reqQty = +body.quantity;
  if (!(reqQty > 0)) return [400, { error: 'quantity must be a positive number' }];
  const reduceOnly = !!body.reduceOnly;
  const mark = await bx.markPrice(symbol);

  if (reduceOnly) {
    const qty = floorStep(reqQty, info.step);
    if (!(qty >= info.minQty) || qty <= 0) return [400, { error: `Quantity below the minimum ${info.minQty}.` }];
    const o = await bx.market(symbol, side, qty, true);
    if (!(await positionAmt(bx, symbol))) await bx.cancelAllAlgos(symbol).catch(() => null);
    return [200, { orderId: o.orderId, executedQty: +o.executedQty, avgPrice: +o.avgPrice, testnet: cfg.testnet }];
  }

  // Entry: cap the notional, then validate the bracket before sending anything.
  const qty = floorStep(Math.min(reqQty, cfg.maxNotional / mark, info.maxQty), info.step);
  if (!(qty >= info.minQty) || qty * mark < info.minNotional) {
    return [400, { error: `Order too small after the $${cfg.maxNotional} cap: ${qty} ${symbol} ≈ $${(qty * mark).toFixed(2)} (exchange minimum $${info.minNotional}).` }];
  }
  const long = side === 'BUY';
  let sl = null, tp = null;
  if (action === 'bracket') {
    sl = roundTick(+body.sl, info.tick);
    tp = body.tp != null ? roundTick(+body.tp, info.tick) : null;
    if (!(sl > 0) || (long ? sl >= mark : sl <= mark)) return [400, { error: `Stop ${sl} must be ${long ? 'below' : 'above'} the mark price ${mark}.` }];
    if (tp != null && (long ? tp <= mark : tp >= mark)) return [400, { error: `Target ${tp} must be ${long ? 'above' : 'below'} the mark price ${mark}.` }];
  }
  const lev = Math.max(1, Math.min(cfg.maxLeverage, Math.floor(+body.leverage || cfg.maxLeverage)));
  await bx.setLeverage(symbol, lev).catch(() => null);

  const o = await bx.market(symbol, side, qty, false);
  const out = { orderId: o.orderId, executedQty: +o.executedQty, avgPrice: +o.avgPrice, capped: qty < reqQty, leverage: lev, testnet: cfg.testnet };
  if (action !== 'bracket') return [200, out];

  try {
    const s = await bx.conditional(symbol, opposite(side), 'STOP_MARKET', sl);
    out.sl = { price: sl, algoId: s.algoId };
  } catch (e) {
    // Never leave a position without a stop: flatten immediately.
    await bx.market(symbol, opposite(side), floorStep(+o.executedQty || qty, info.step), true).catch(() => null);
    return [502, { error: `Stop loss was rejected (${e.message}); the entry was closed again.`, ...out, flattened: true }];
  }
  if (tp != null) {
    try { const t = await bx.conditional(symbol, opposite(side), 'TAKE_PROFIT_MARKET', tp); out.tp = { price: tp, algoId: t.algoId }; }
    catch (e) { out.tpError = e.message; }
  }
  return [200, out];
}

async function handler(req, res, deps = {}) {
  const cfg = deps.cfg || config();
  if (req.method === 'GET') return send(res, 200, status(cfg));
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  if (!cfg.configured) return send(res, 503, { error: 'Execution is not configured. Set BINANCE_API_KEY, BINANCE_API_SECRET and EXEC_TOKEN.' });
  if (!authorized(req, cfg.token)) return send(res, 401, { error: 'Bad or missing execution token.' });
  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
  try {
    const [code, out] = await handle(body, cfg, deps.client || createClient(cfg));
    return send(res, code, out);
  } catch (e) {
    return send(res, e.status && e.status < 500 ? 400 : 502, { error: e.message, code: e.code });
  }
}

module.exports = handler;
module.exports.handle = handle;
