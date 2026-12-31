'use strict';
/* /api/order — the desk's execution endpoint (Binance USD-M futures, one-way mode).

   GET  → { configured, venue, testnet, liveBlocked, maxNotional, maxLeverage, symbols }
   POST (header x-exec-token) body:
     { symbol, side:'BUY'|'SELL', quantity, reduceOnly }                 market order (the desk's original contract)
     { action:'bracket', symbol, side, quantity, sl, tp, leverage }      market entry + exchange-side stop loss and take profit
     { action:'preview', symbol, side, sl, tp, leverage, marginType, sizing }  checks only, sends nothing: margin, liquidation, loss at stop
     sizing: { mode:'risk', pct } (from the real wallet) | { mode:'riskUsd', usd } | { mode:'margin', usd } | { mode:'marginPct', pct } (of the available balance) | omitted = quantity
     marginType: 'ISOLATED' | 'CROSSED' (default MARGIN_TYPE env, ISOLATED). One-way position mode required.
     manual:true → the order panel (see lib/manual.js): order (market/limit), tpsl, cancel, close with percent
     { action:'move-stop', symbol, sl }                                   replace the stop (break-even / trailing) — new stop first, then cancel the old one
     { action:'close', symbol }                                           flatten the position and cancel its stop/target
   Safety: testnet unless BINANCE_TESTNET=false AND LIVE_TRADING_CONFIRM=I_UNDERSTAND_REAL_MONEY;
           symbol whitelist; notional cap per entry; leverage cap; the stop must sit on the losing side of the mark price. */
const { config } = require('../lib/config');
const { send, readJson } = require('../lib/http');
const { allowed } = require('../lib/auth');
const { riskGate } = require('../lib/risk');
const { createClient, floorStep, roundTick, cidFrom, replaceConditional } = require('../lib/binance');
const { createSpotClient, avgFill } = require('../lib/spot');
const { plan, followBinance, sendWithin } = require('../lib/margin');
const manual = require('../lib/manual');
const botspot = require('../lib/botspot');
const spotdca = require('../lib/spotdca');

const SIDES = new Set(['BUY', 'SELL']);
const opposite = s => (s === 'BUY' ? 'SELL' : 'BUY');

function status(cfg) {
  return {
    hasKeys: cfg.hasKeys, configured: cfg.configured, spotConfigured: cfg.spotConfigured, venue: 'binance-usdm', markets: ['futures', 'spot'],
    testnet: cfg.testnet, liveBlocked: cfg.liveBlocked, maxNotional: cfg.maxNotional, maxLeverage: cfg.maxLeverage, symbols: cfg.symbols,
    marginType: cfg.marginType, maxRiskPct: cfg.maxRiskPct, accountLogin: cfg.owners.length > 0,
    risk: cfg.risk ? { killSwitch: cfg.risk.kill, maxDailyLossPct: cfg.risk.dailyLossPct, maxWeeklyLossPct: cfg.risk.weeklyLossPct } : null,
  };
}

/* Spot: long only. Entry = market BUY, then a resting SELL OCO (target + stop) or a lone stop. */
async function handleSpot(body, cfg, sx) {
  const symbol = String(body.symbol || '').toUpperCase();
  if (!cfg.symbols.includes(symbol)) return [400, { error: `Symbol ${symbol || '(none)'} is not allowed. Allowed: ${cfg.symbols.join(', ')}` }];
  const info = await sx.symbolInfo(symbol);
  const action = body.action || (body.reduceOnly ? 'reduce' : body.sl != null ? 'bracket' : 'market');
  const sellable = async () => floorStep((await sx.free(info.base)).free, info.step);

  if (action === 'close' || action === 'reduce') {
    await sx.cancelAll(symbol).catch(() => null);
    const px = await sx.price(symbol);
    let qty = await sellable();
    if (action === 'reduce') qty = Math.min(qty, floorStep(+body.quantity || 0, info.step));
    if (!(qty >= info.minQty) || qty * px < info.minNotional) return [200, { closed: false, executedQty: 0, note: 'Nothing sellable above the exchange minimum.', testnet: cfg.testnet }];
    const o = await sx.market(symbol, 'SELL', qty);
    return [200, { closed: true, orderId: o.orderId, executedQty: +o.executedQty, avgPrice: avgFill(o), testnet: cfg.testnet }];
  }

  if (action === 'move-stop') {
    const px = await sx.price(symbol), sl = roundTick(+body.sl, info.tick);
    if (!(sl > 0) || sl >= px) return [400, { error: `Stop ${sl} must be below the price ${px}.` }];
    await sx.cancelAll(symbol).catch(() => null);
    const qty = await sellable();
    if (!(qty >= info.minQty)) return [409, { error: 'No spot balance to protect.' }];
    const o = await sx.stopLoss(symbol, qty, sl);
    return [200, { sl, orderId: o.orderId, testnet: cfg.testnet }];
  }

  const side = String(body.side || '').toUpperCase();
  if (side !== 'BUY') return [400, { error: 'Spot can only buy (go long). Use the futures account to short.' }];
  const reqQty = +body.quantity;
  if (!(reqQty > 0)) return [400, { error: 'quantity must be a positive number' }];
  const px = await sx.price(symbol);
  const qty = floorStep(Math.min(reqQty, cfg.maxNotional / px, info.maxQty), info.step);
  if (!(qty >= info.minQty) || qty * px < info.minNotional) return [400, { error: `Order too small after the $${cfg.maxNotional} cap (exchange minimum $${info.minNotional}).` }];
  let sl = null, tp = null;
  if (action === 'bracket') {
    sl = roundTick(+body.sl, info.tick); tp = body.tp != null ? roundTick(+body.tp, info.tick) : null;
    if (!(sl > 0) || sl >= px) return [400, { error: `Stop ${sl} must be below the price ${px}.` }];
    if (tp != null && tp <= px) return [400, { error: `Target ${tp} must be above the price ${px}.` }];
  }
  const o = await sx.market(symbol, 'BUY', qty);
  const out = { orderId: o.orderId, executedQty: +o.executedQty, avgPrice: avgFill(o), capped: qty < reqQty, market: 'spot', testnet: cfg.testnet };
  if (action !== 'bracket') return [200, out];
  const held = Math.min(await sellable(), floorStep(+o.executedQty, info.step)); // fees may be taken in the base asset
  try {
    if (tp != null) { const r = await sx.oco(symbol, held, tp, sl); out.sl = { price: sl }; out.tp = { price: tp }; out.orderListId = r.orderListId; }
    else { const r = await sx.stopLoss(symbol, held, sl); out.sl = { price: sl, orderId: r.orderId }; }
  } catch (e) {
    await sx.market(symbol, 'SELL', held).catch(() => null);
    return [502, { error: `Stop loss was rejected (${e.message}); the buy was sold again.`, ...out, flattened: true }];
  }
  return [200, out];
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
    const old = (Array.isArray(before) ? before : before.orders || []).filter(a => (a.orderType || a.type) === 'STOP_MARKET');
    const stop = await replaceConditional(bx, symbol, amt > 0 ? 'SELL' : 'BUY', 'STOP_MARKET', sl, old);
    return [200, { sl, algoId: stop.algoId, replaced: old.length, testnet: cfg.testnet }];
  }

  const side = String(body.side || '').toUpperCase();
  if (!SIDES.has(side)) return [400, { error: 'side must be BUY or SELL' }];
  const reqQty = +body.quantity;
  const sizing = body.sizing && typeof body.sizing === 'object' ? body.sizing : null;
  if (!sizing && !(reqQty > 0)) return [400, { error: 'quantity must be a positive number' }];
  const reduceOnly = !!body.reduceOnly;
  const mark = await bx.markPrice(symbol);

  if (reduceOnly) {
    const qty = floorStep(reqQty, info.step);
    if (!(qty >= info.minQty) || qty <= 0) return [400, { error: `Quantity below the minimum ${info.minQty}.` }];
    const o = await bx.market(symbol, side, qty, true);
    if (!(await positionAmt(bx, symbol))) await bx.cancelAllAlgos(symbol).catch(() => null);
    return [200, { orderId: o.orderId, executedQty: +o.executedQty, avgPrice: +o.avgPrice, testnet: cfg.testnet }];
  }

  // Entry. Check the account the way the Binance order panel does, before anything is sent.
  const long = side === 'BUY';
  const isBracket = action === 'bracket' || action === 'preview';
  let sl = null, tp = null;
  if (isBracket && body.sl != null) {
    sl = roundTick(+body.sl, info.tick);
    tp = body.tp != null ? roundTick(+body.tp, info.tick) : null;
    if (!(sl > 0) || (long ? sl >= mark : sl <= mark)) return [400, { error: `Stop ${sl} must be ${long ? 'below' : 'above'} the mark price ${mark}.` }];
    if (tp != null && (long ? tp <= mark : tp >= mark)) return [400, { error: `Target ${tp} must be ${long ? 'above' : 'below'} the mark price ${mark}.` }];
  } else if (action === 'bracket') return [400, { error: 'A bracket needs a stop loss (sl).' }];

  const [modeRes, amt, balRows, brackets, fb] = await Promise.all([
    bx.positionMode(), positionAmt(bx, symbol), bx.balances(), bx.leverageBracket(symbol).catch(() => []), followBinance(bx, symbol, body),
  ]);
  if (modeRes && (modeRes.dualSidePosition === true || modeRes.dualSidePosition === 'true')) {
    return [409, { error: 'Your Binance Futures account is in Hedge mode. Patronos needs One-way mode: Binance Futures → ⚙ Preferences → Position mode → One-way.' }];
  }
  if (amt) return [409, { error: `There is already a ${amt > 0 ? 'long' : 'short'} ${symbol} position of ${Math.abs(amt)} on the exchange. Close it first; Patronos keeps one position per symbol.` }];
  const usdt = (balRows || []).find(b => b.asset === 'USDT') || {};
  const p = plan({ cfg, info, mark, long, sl, tp, reqQty, sizing, leverage: fb.leverage, marginType: fb.marginType,
    balance: { wallet: +usdt.balance || 0, available: +usdt.availableBalance || 0 }, brackets });
  if (action === 'preview') return [p.error ? 422 : 200, { preview: true, ok: !p.error, ...(p.plan || p), error: p.error, testnet: cfg.testnet }];
  if (p.error) return [400, { error: p.error, plan: p.plan, testnet: cfg.testnet }];
  const qty = p.quantity; let lev = p.leverage;

  // A target for part of an earlier position (tpPart) can outlive it. There is no position here (checked above), so it must not cut the new one.
  if (isBracket && bx.openAlgos) {
    const left = await bx.openAlgos(symbol).catch(() => []), old = (Array.isArray(left) ? left : left.orders || []).filter(a => (a.orderType || a.type) === 'TAKE_PROFIT_MARKET' && String(a.reduceOnly) === 'true' && String(a.closePosition) !== 'true');
    await Promise.all(old.map(a => bx.cancelAlgo(a.algoId).catch(() => null)));
  }

  // Apply margin mode and leverage on the exchange; if either fails, nothing is ordered.
  try {
    // -4047 "open orders exist": a stop or target left over from a closed position. There is no position here (checked above), so clear them once.
    await bx.setMarginType(symbol, p.marginType).catch(async e => { if (e.code !== -4047) throw e; await bx.cancelAllAlgos(symbol); await bx.setMarginType(symbol, p.marginType); });
  }
  catch (e) { return [400, { error: `Could not set ${p.marginType === 'ISOLATED' ? 'Isolated' : 'Cross'} margin on ${symbol}: ${e.message}`, code: e.code }]; }
  let levRes;
  try { levRes = await bx.setLeverage(symbol, lev); }
  catch (e) { return [400, { error: `Could not set ${lev}x leverage on ${symbol}: ${e.message}`, code: e.code }]; }
  if (levRes && levRes.leverage != null && +levRes.leverage !== lev) return [400, { error: `Binance set ${levRes.leverage}x instead of ${lev}x on ${symbol}; order not sent.` }];

  const o = await sendWithin(bx, symbol, p, brackets, () => bx.market(symbol, side, qty, false));
  if (p.leverage !== lev) { lev = p.leverage; p.liqPrice = null; } // the position list shows Binance's own liquidation price
  const out = { orderId: o.orderId, executedQty: +o.executedQty, avgPrice: +o.avgPrice, capped: p.capped.length > 0, cappedBy: p.capped, leverage: lev, marginType: p.marginType,
    margin: p.margin, liqPrice: p.liqPrice, lossAtStop: p.lossAtStop, testnet: cfg.testnet };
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
    const part = +body.tpPart > 0 && +body.tpPart < 100 ? floorStep((+o.executedQty || qty) * body.tpPart / 100, info.step) : 0; // too small to split: the whole position closes at the target
    try { const t = part >= info.minQty && part * tp >= info.minNotional ? await bx.conditionalQty(symbol, opposite(side), 'TAKE_PROFIT_MARKET', tp, part) : await bx.conditional(symbol, opposite(side), 'TAKE_PROFIT_MARKET', tp); out.tp = { price: tp, algoId: t.algoId, ...(part ? { part } : {}) }; }
    catch (e) { out.tpError = e.message; }
  }
  return [200, out];
}

/* { manage:true, market, action:'close'|'tpsl', symbol, percent?, sl?, tp? }: one open position. Futures = the whole position on the coin;
   spot = only what the bot bought (lib/botspot.js), never the owner's own coins.
   action:'dca', side, symbol, usd|percent, id: buy or sell BTC / ETH by hand inside the Spot DCA bot, Binance Demo only (lib/spotdca.js). */
async function manage(b, cfg, deps) {
  const symbol = String(b.symbol || '').toUpperCase(), pct = b.percent == null ? 100 : +b.percent;
  if (b.action === 'dca') return spotdca.byHand(b, Object.create(cfg, { signal: { value: { ...cfg.signal, dryRun: false } } }), deps.spot || createSpotClient(cfg));
  if (!['close', 'tpsl'].includes(b.action)) return [400, { error: 'Only close and tpsl are allowed here.' }];
  if (b.market !== 'spot' && cfg.testnet && !cfg.symbols.includes(symbol) && /^[A-Z0-9]{2,15}USDT$/.test(symbol) && await positionAmt(deps.client || createClient(cfg), symbol)) cfg = Object.create(cfg, { symbols: { value: [...cfg.symbols, symbol] } }); // Demo: the learning breakout trades coins outside the list; what is open there can be closed or get a new stop
  if (!cfg.symbols.includes(symbol)) return [400, { error: `Symbol ${symbol || '(none)'} is not allowed.` }];
  if (!(pct >= 1 && pct <= 100)) return [400, { error: 'percent must be between 1 and 100.' }];
  if (b.market !== 'spot') return manual.futures({ action: b.action, symbol, percent: pct, sl: b.sl, tp: b.tp }, cfg, deps.client || createClient(cfg));
  const c = Object.create(cfg, { signal: { value: { ...cfg.signal, dryRun: false } } });
  return botspot.run(b.action === 'tpsl' ? { action: 'set', sl: b.sl, tp: b.tp } : pct < 100 ? { action: 'reduce', pct } : { action: 'close' }, symbol, c, deps.spot || createSpotClient(cfg));
}

async function handler(req, res, deps = {}) {
  const cfg = deps.cfg || config();
  if (req.method === 'GET') return send(res, 200, status(cfg));
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  /* Demo only: the desk owner's signed-in account may manage what is already open there (close it, move its stop or target).
     The only thing it can buy this way is BTC or ETH for the Spot DCA bot, with practice money; with live keys the list is empty. */
  const owner = cfg.configured && (await allowed(req, cfg, deps.fetch)).ok, viewers = cfg.testnet ? cfg.demoViewers || [] : [];
  if (owner || (cfg.hasKeys && viewers.length && (await allowed(req, cfg, deps.fetch, viewers)).ok)) {
    let b; try { b = req.body = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
    if (b && b.manage) { try { const [code, out] = await manage(b, cfg, deps); return send(res, code, out); } catch (e) { return send(res, e.status && e.status < 500 ? 400 : 502, { error: e.message, code: e.code }); } }
  }
  if (!cfg.configured) return send(res, 503, { error: 'Execution is not configured. Set BINANCE_API_KEY, BINANCE_API_SECRET, and EXEC_OWNERS (owner account) or EXEC_TOKEN.' });
  if (!owner) return send(res, 401, { error: 'Sign in with an owner account, or add the execution token.' });
  let body;
  try { body = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
  const spot = body && body.market === 'spot';
  if (spot && !cfg.spotConfigured) return send(res, 503, { error: 'Spot is not configured. Set BINANCE_SPOT_API_KEY and BINANCE_SPOT_API_SECRET (practice mode uses BINANCE_DEMO_API_KEY and BINANCE_DEMO_API_SECRET).' });
  try {
    const client = spot ? deps.spot || createSpotClient(cfg) : deps.client || createClient(cfg);
    /* Same clientId again (a retry after a lost answer): report the order that already exists, send nothing. */
    const cid = cidFrom(body.clientId), symbol = String(body.symbol || '').toUpperCase();
    if (cid && /^[A-Z0-9]{2,20}$/.test(symbol) && client.orderByCid) {
      const prev = await client.orderByCid(symbol, cid);
      if (prev && prev.orderId != null) return send(res, 200, { duplicate: true, orderId: prev.orderId, status: prev.status, executedQty: +prev.executedQty || 0,
        avgPrice: +prev.avgPrice || (+prev.executedQty ? +prev.cummulativeQuoteQty / +prev.executedQty : 0), testnet: cfg.testnet,
        note: 'This order was already sent; nothing new was placed.' });
      if (client.useCid) client.useCid(cid);
    }
    const blocked = await riskGate(body, cfg, client, { spot });
    if (blocked) return send(res, blocked[0], blocked[1]);
    const [code, out] = body.manual
      ? (spot ? await manual.spot(body, cfg, client) : await manual.futures(body, cfg, client))
      : spot ? await handleSpot(body, cfg, client) : await handle(body, cfg, client);
    return send(res, code, out);
  } catch (e) {
    return send(res, e.status && e.status < 500 ? 400 : 502, { error: e.message, code: e.code });
  }
}

module.exports = handler;
module.exports.handle = handle;
module.exports.handleSpot = handleSpot;
