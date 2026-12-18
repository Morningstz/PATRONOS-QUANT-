'use strict';
/* /api/account — read-only view of the connected futures account (header x-exec-token).
   → { testnet, balance:{asset,wallet,available,unrealized}, positions:[{symbol,amt,entry,mark,pnl,leverage,liq}], stops:[{symbol,type,trigger,algoId}] } */
const { config } = require('../lib/config');
const { send, authorized } = require('../lib/http');
const { createClient } = require('../lib/binance');

async function handler(req, res, deps = {}) {
  const cfg = deps.cfg || config();
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  if (!cfg.configured) return send(res, 503, { error: 'Account is not configured.' });
  if (!authorized(req, cfg.token)) return send(res, 401, { error: 'Bad or missing execution token.' });
  const bx = deps.client || createClient(cfg);
  try {
    const [bal, pos, algos] = await Promise.all([
      bx.balances(), bx.positions(), bx.openAlgos().catch(() => []),
    ]);
    const usdt = (bal || []).find(b => b.asset === 'USDT') || {};
    return send(res, 200, {
      testnet: cfg.testnet,
      balance: { asset: 'USDT', wallet: +usdt.balance || 0, available: +usdt.availableBalance || 0, unrealized: +usdt.crossUnPnl || 0 },
      positions: (pos || []).filter(p => +p.positionAmt).map(p => ({
        symbol: p.symbol, amt: +p.positionAmt, entry: +p.entryPrice, mark: +p.markPrice, pnl: +p.unRealizedProfit, leverage: +p.leverage, liq: +p.liquidationPrice,
      })),
      stops: (Array.isArray(algos) ? algos : algos.orders || []).map(a => ({ symbol: a.symbol, type: a.orderType || a.type, trigger: +a.triggerPrice, algoId: a.algoId })),
    });
  } catch (e) {
    return send(res, 502, { error: e.message, code: e.code });
  }
}
module.exports = handler;
