'use strict';
/* /api/account — read-only view of the connected futures account (header x-exec-token).
   → { testnet, settings:{SYM:{leverage,marginType,max}}, balance:{asset,wallet,available,unrealized}, positions:[{symbol,amt,entry,mark,pnl,leverage,liq}], stops:[{symbol,type,trigger,algoId}] } */
const { config } = require('../lib/config');
const { send } = require('../lib/http');
const { allowed } = require('../lib/auth');
const { createClient, normMargin } = require('../lib/binance');
const { createSpotClient } = require('../lib/spot');
const { pnlFrom, windowStarts, closedFromIncome, withPrices, withFills, exitPrice, firstFills, moreFills, openTimes, closeDetail, historyFrom, openCosts, HISTORY_MS } = require('../lib/risk');
const { positionsFrom, closedWeek } = require('../lib/botspot');
const spotdca = require('../lib/spotdca');

async function handler(req, res, deps = {}) {
  const cfg = deps.cfg || config();
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  const viewers = cfg.testnet ? cfg.demoViewers || [] : []; // Demo only: the owner sees the account by signing in
  if (!cfg.configured && !(cfg.hasKeys && viewers.length)) return send(res, 503, { error: 'Account is not configured.' });
  if (!(await allowed(req, cfg, deps.fetch, viewers)).ok) return send(res, 401, { error: 'Sign in with an owner account, or add the execution token.' });
  const spot = /[?&]market=spot\b/.test(req.url || '');
  if (spot) {
    if (!cfg.spotConfigured && !(cfg.testnet && cfg.spot.key && cfg.spot.secret)) return send(res, 503, { error: 'Spot is not configured.' });
    try {
      const sx = deps.spot || createSpotClient(cfg);
      const [acc, open] = await Promise.all([sx.account(), sx.openOrders().catch(() => [])]);
      const bal = (acc.balances || []).map(b => ({ asset: b.asset, free: +b.free, locked: +b.locked })).filter(b => b.free + b.locked > 0);
      const usdt = bal.find(b => b.asset === 'USDT') || { free: 0, locked: 0 };
      let bot, closed, dca; // &bot=1: only what the 24/7 bot bought (lib/botspot.js), with prices
      if (/[?&]bot=1\b/.test(req.url)) {
        const [hist, dc, pos] = await Promise.all([closedWeek(sx, cfg.symbols), cfg.testnet && sx.allOrders ? spotdca.state(sx).catch(() => null) : null,
          Promise.all(positionsFrom(open).map(async p => { const [mark, book] = await Promise.all([sx.price(p.symbol), sx.depth ? sx.depth(p.symbol).catch(() => null) : null]); return { ...p, mark, exit: exitPrice(book, p.qty), pnl: +((mark - p.entry) * p.qty).toFixed(2), notional: +(mark * p.qty).toFixed(2) }; }))]);
        bot = pos; closed = hist;
        if (dc) { dca = Object.fromEntries(Object.entries(dc).map(([c, { closed: _c, ...b }]) => [c, { ...b, log: b.log.slice(-200) }])); closed = [...hist, ...spotdca.closedOf(dc)].sort((a, b) => b.time - a.time); } // coins the Spot DCA bot holds, and its sells
      }
      return send(res, 200, {
        testnet: cfg.testnet, market: 'spot', bot, closed, dca,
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
  // ?trade=ETHUSDT&t=<close>&open=<opening>: why that one position closed. Asked when the owner opens a trade, not on every refresh.
  const q = new URL(req.url || '/', 'http://x').searchParams;
  // ?history=1: closed trades and deposits of the last 3 months, for the P&L history.
  if (q.get('history')) {
    try { return send(res, 200, { testnet: cfg.testnet, ...historyFrom(await bx.income(Date.now() - HISTORY_MS)) }); } catch (e) { return send(res, 502, { error: e.message, code: e.code }); }
  }
  if (q.get('trade')) {
    const sym = q.get('trade'), t = +q.get('t'), open = +q.get('open') || null;
    if (!(cfg.symbols.includes(sym) || cfg.testnet && /^[A-Z0-9]{2,15}USDT$/.test(sym)) || !(t > 0) || (open && open > t)) return send(res, 400, { error: 'Unknown trade.' });
    try { return send(res, 200, { testnet: cfg.testnet, ...await closeDetail(bx, sym, t, open) }); } catch (e) { return send(res, 502, { error: e.message, code: e.code }); }
  }
  try {
    const starts = windowStarts(), last7 = Date.now() - 7 * 864e5;
    const [bal, pos, algos, orders, mode, brk, acc, income, fast] = await Promise.all([
      bx.balances(), bx.positions(), bx.openAlgos().catch(() => []), bx.openOrders().catch(() => []), bx.positionMode().catch(() => null),
      bx.allBrackets ? bx.allBrackets().catch(() => ({})) : {}, bx.accountInfo ? bx.accountInfo().catch(() => null) : null,
      bx.income ? bx.income(Math.min(starts.week, last7)).catch(() => null) : null,
      firstFills(bx, cfg.symbols),
    ]);
    const fills = [...fast, ...await moreFills(bx, cfg.symbols, income, pos)];
    const all = withFills(income, fills, Math.min(starts.week, last7));
    const pnl = income ? pnlFrom(all, starts) : null;
    const closed = withPrices(closedFromIncome(all), fills).slice(0, 50); // last 7 days, after fees
    const open = (pos || []).filter(p => +p.positionAmt);
    const since = openTimes(fills).open, paid = (sym, t) => (income || []).reduce((s, r) => s + (r.incomeType === 'FUNDING_FEE' && r.symbol === sym && +r.time >= t ? +r.income : 0), 0);
    const exits = Object.fromEntries(await Promise.all(open.map(async p => [p.symbol, bx.depth ? exitPrice(await bx.depth(p.symbol).catch(() => null), +p.positionAmt) : null])));
    const accPos = sym => ((acc && acc.positions) || []).find(x => x.symbol === sym && (x.positionSide || 'BOTH') === 'BOTH') || {};
    // Margin ratio the way Binance shows it: maintenance margin / margin balance.
    // Isolated: per position (isolated wallet + unrealized PNL). Cross: shared by all cross positions.
    const isIso = p => String(p.marginType || '').toLowerCase() === 'isolated';
    let crossMaint = 0, isoBalance = 0;
    for (const p of open) {
      const mm = +accPos(p.symbol).maintMargin || 0;
      if (isIso(p)) isoBalance += (+p.isolatedWallet || 0) + (+p.unRealizedProfit || 0); else crossMaint += mm;
    }
    const marginBalance = acc ? +acc.totalMarginBalance || 0 : null;
    const crossBalance = marginBalance != null ? marginBalance - isoBalance : null;
    const crossRatio = crossBalance > 0 ? crossMaint / crossBalance * 100 : null;
    const r2 = x => (x == null || !isFinite(x) ? null : +x.toFixed(2));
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
      // Realized P&L incl. fees and funding (UTC day / week from Monday) and the server's loss limits, as the risk engine sees them.
      pnl: pnl ? { today: +pnl.day.toFixed(2), week: +pnl.week.toFixed(2) } : null,
      closed, openFees: openCosts(all, open.map(p => p.symbol)),
      risk: cfg.risk ? { killSwitch: cfg.risk.kill, maxDailyLossPct: cfg.risk.dailyLossPct, maxWeeklyLossPct: cfg.risk.weeklyLossPct } : null,
      account: { marginBalance: r2(marginBalance), maintMargin: acc ? r2(+acc.totalMaintMargin) : null, initialMargin: acc ? r2(+acc.totalInitialMargin) : null, marginRatio: r2(crossRatio) },
      positions: open.map(p => {
        const amt = +p.positionAmt, entry = +p.entryPrice, lev = +p.leverage || 1, pnl = +p.unRealizedProfit, a = accPos(p.symbol);
        const iso = isIso(p), notional = Math.abs(amt * +p.markPrice), maint = +a.maintMargin || null;
        const initMargin = +a.initialMargin || notional / lev;
        const isoMargin = (+p.isolatedWallet || 0) + pnl;
        const margin = iso ? isoMargin : initMargin;
        const ratio = iso ? (isoMargin > 0 && maint ? maint / isoMargin * 100 : null) : crossRatio;
        return { symbol: p.symbol, amt, entry, breakEven: +p.breakEvenPrice || null, mark: +p.markPrice, exit: exits[p.symbol], pnl, leverage: lev, liq: +p.liquidationPrice,
          marginType: p.marginType, margin: r2(margin), maintMargin: r2(maint), marginRatio: r2(ratio), notional: r2(notional),
          openT: (since[p.symbol] || {}).t || null, funding: since[p.symbol] && income ? r2(paid(p.symbol, since[p.symbol].t)) : null,
          roe: initMargin ? r2(pnl / (iso ? (+p.isolatedWallet || initMargin) : initMargin) * 100) : 0 };
      }),
      orders: (orders || []).map(o => ({ symbol: o.symbol, orderId: o.orderId, side: o.side, type: o.type, price: +o.price, qty: +o.origQty, filled: +o.executedQty, reduceOnly: !!o.reduceOnly, time: o.time })),
      stops: (Array.isArray(algos) ? algos : algos.orders || []).map(a => ({ symbol: a.symbol, side: a.side, type: a.orderType || a.type, trigger: +a.triggerPrice || +a.activatePrice || null, qty: +a.quantity || null, callbackRate: +a.callbackRate || null, algoId: a.algoId })),
    });
  } catch (e) {
    return send(res, 502, { error: e.message, code: e.code });
  }
}
module.exports = handler;
