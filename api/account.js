'use strict';
/* /api/account — read-only view of the connected futures account (header x-exec-token).
   → { testnet, settings:{SYM:{leverage,marginType,max}}, balance:{asset,wallet,available,unrealized}, positions:[{symbol,amt,entry,mark,pnl,leverage,liq}], stops:[{symbol,type,trigger,algoId}] } */
const { config } = require('../lib/config');
const { send, authorized } = require('../lib/http');
const { createClient, normMargin } = require('../lib/binance');
const { createSpotClient } = require('../lib/spot');

async function handler(req, res, deps = {}) {
  const cfg = deps.cfg || config();
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  if (!cfg.configured) return send(res, 503, { error: 'Account is not configured.' });
  if (!authorized(req, cfg.token)) return send(res, 401, { error: 'Bad or missing execution token.' });
  const spot = /[?&]market=spot\b/.test(req.url || '');
  if (spot) {
    if (!cfg.spotConfigured) return send(res, 503, { error: 'Spot is not configured.' });
    try {
      const sx = deps.spot || createSpotClient(cfg);
      const [acc, open] = await Promise.all([sx.account(), sx.openOrders().catch(() => [])]);
      const bal = (acc.balances || []).map(b => ({ asset: b.asset, free: +b.free, locked: +b.locked })).filter(b => b.free + b.locked > 0);
      const usdt = bal.find(b => b.asset === 'USDT') || { free: 0, locked: 0 };
      return send(res, 200, {
        testnet: cfg.testnet, market: 'spot',
        balance: { asset: 'USDT', wallet: usdt.free + usdt.locked, available: usdt.free, unrealized: 0 },
        holdings: bal.filter(b => b.asset !== 'USDT'),
        positions: [],
        stops: (open || []).map(o => ({ symbol: o.symbol, type: o.type, trigger: +(o.stopPrice || o.price), algoId: o.orderId })),
        orders: (open || []).map(o => ({ symbol: o.symbol, orderId: o.orderId, side: o.side, type: o.type, price: +o.price, stop: +o.stopPrice || null, qty: +o.origQty, filled: +o.executedQty, time: o.time })),
        symbols: cfg.symbols, maxNotional: cfg.maxNotional,
      });
    } catch (e) { return send(res, 502, { error: e.message, code: e.code }); }
  }
  const bx = deps.client || createClient(cfg);
  try {
    const [bal, pos, algos, orders, mode, brk] = await Promise.all([
      bx.balances(), bx.positions(), bx.openAlgos().catch(() => []), bx.openOrders().catch(() => []), bx.positionMode().catch(() => null),
      bx.allBrackets ? bx.allBrackets().catch(() => ({})) : {},
    ]);
    // Leverage and margin mode as set on Binance for each allowed symbol (positionRisk lists every symbol, open or not).
    const settings = {};
    for (const sym of cfg.symbols) {
      const r = (pos || []).find(p => p.symbol === sym && (p.positionSide || 'BOTH') === 'BOTH');
      const exMax = Math.max(0, ...((brk && brk[sym]) || []).map(b => +b.initialLeverage || 0)) || null;
      settings[sym] = { leverage: r ? +r.leverage || null : null, marginType: r ? normMargin(r.marginType) : null, exchangeMax: exMax, max: Math.min(cfg.maxLeverage, exMax || cfg.maxLeverage) };
    }
    const usdt = (bal || []).find(b => b.asset === 'USDT') || {};
    return send(res, 200, {
      testnet: cfg.testnet,
      symbols: cfg.symbols, maxLeverage: cfg.maxLeverage, maxNotional: cfg.maxNotional, marginType: cfg.marginType,
      settings,
      oneWay: mode ? !(mode.dualSidePosition === true || mode.dualSidePosition === 'true') : null,
      balance: { asset: 'USDT', wallet: +usdt.balance || 0, available: +usdt.availableBalance || 0, unrealized: +usdt.crossUnPnl || 0 },
      positions: (pos || []).filter(p => +p.positionAmt).map(p => {
        const amt = +p.positionAmt, entry = +p.entryPrice, lev = +p.leverage || 1;
        const margin = +p.isolatedMargin || Math.abs(amt) * entry / lev;
        return { symbol: p.symbol, amt, entry, mark: +p.markPrice, pnl: +p.unRealizedProfit, leverage: lev, liq: +p.liquidationPrice,
          marginType: p.marginType, margin: +margin.toFixed(2), notional: +Math.abs(amt * +p.markPrice).toFixed(2), roe: margin ? +(+p.unRealizedProfit / margin * 100).toFixed(2) : 0 };
      }),
      orders: (orders || []).map(o => ({ symbol: o.symbol, orderId: o.orderId, side: o.side, type: o.type, price: +o.price, qty: +o.origQty, filled: +o.executedQty, reduceOnly: !!o.reduceOnly, time: o.time })),
      stops: (Array.isArray(algos) ? algos : algos.orders || []).map(a => ({ symbol: a.symbol, side: a.side, type: a.orderType || a.type, trigger: +a.triggerPrice, algoId: a.algoId })),
    });
  } catch (e) {
    return send(res, 502, { error: e.message, code: e.code });
  }
}
module.exports = handler;
