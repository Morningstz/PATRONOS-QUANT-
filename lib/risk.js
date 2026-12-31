'use strict';
/* Server-side risk engine: runs before every NEW position, whatever sent it (desk, Trade panel, bot mirror, TradingView signal).
   Closing, reducing and moving stops are never blocked.
   - KILL_SWITCH=on            → no new positions at all
   - MAX_DAILY_LOSS_PCT  (3)   → realized loss today (UTC, incl. fees and funding) vs the wallet at the start of the day
   - MAX_WEEKLY_LOSS_PCT (6)   → same since Monday 00:00 UTC
   - cfg.risk.dailyLosses    → also stop after this many losing trades today (UTC); only set by api/signal.js on Demo
   If the loss cannot be checked (Binance down), new positions are refused: the engine fails closed. */
const CLOSERS = new Set(['close', 'move-stop', 'preview', 'reduce', 'cancel', 'leverage', 'margin', 'tpsl']);

function isEntry(body) {
  if (!body || body.reduceOnly) return false;
  const a = body.action;
  if (body.manual) return a === 'order';
  return !a || a === 'market' || a === 'bracket';
}

function windowStarts(now = Date.now()) {
  const d = new Date(now), day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return { day, week: day - dow * 864e5 };
}

/* income rows from /fapi/v1/income → { day, week } P&L in USDT */
function pnlFrom(rows, starts) {
  const keep = new Set(['REALIZED_PNL', 'COMMISSION', 'FUNDING_FEE']);
  let day = 0, week = 0;
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!keep.has(r.incomeType) || (r.asset && r.asset !== 'USDT')) continue;
    const v = +r.income || 0, t = +r.time || 0;
    if (t >= starts.week) week += v;
    if (t >= starts.day) day += v;
  }
  return { day, week };
}

/* Binance can add a new fill to the income list later than to the account's fills. Adds the rows that are still missing, made from the fills
   themselves (P&L and fee per fill), so a trade counts as soon as it is closed. rows may be null when the income list could not be read. */
function withFills(rows, fills, since = 0) {
  rows = Array.isArray(rows) ? rows : [];
  const seen = new Set(rows.map(r => [r.symbol, r.incomeType, r.tradeId ? 'id' + r.tradeId : 't' + r.time].join('|'))), extra = [];
  const add = (f, incomeType, income, asset) => {
    if (!income || [`id${f.id}`, `t${f.time}`].some(k => seen.has([f.symbol, incomeType, k].join('|')))) return;
    extra.push({ symbol: f.symbol, incomeType, income: String(income), asset, time: +f.time, tradeId: String(f.id) });
  };
  for (const f of fills || []) if (+f.time >= since) { add(f, 'REALIZED_PNL', +f.realizedPnl, 'USDT'); add(f, 'COMMISSION', -f.commission, f.commissionAsset || 'USDT'); }
  return rows.concat(extra);
}

/* income rows → closed trades, newest first. Fills of one close (same coin, same minute) are one trade;
   fees and funding since the coin's previous close belong to it, so the list adds up to the P&L above.
   funding (its part of pnl, below 0 = paid) is only there when the position paid or got any. */
function closedFromIncome(rows) {
  const by = new Map(), carry = {}, fund = {};
  for (const r of [...(Array.isArray(rows) ? rows : [])].sort((a, b) => a.time - b.time)) {
    const v = +r.income || 0, k = r.symbol + Math.floor(+r.time / 6e4), c = by.get(k);
    if (r.incomeType === 'REALIZED_PNL') { if (c) c.pnl += v; else { by.set(k, { symbol: r.symbol, time: +r.time, pnl: v + (carry[r.symbol] || 0), ...(fund[r.symbol] ? { funding: fund[r.symbol] } : {}) }); carry[r.symbol] = 0; fund[r.symbol] = 0; } }
    else if ((r.incomeType === 'COMMISSION' || r.incomeType === 'FUNDING_FEE') && r.symbol && (!r.asset || r.asset === 'USDT')) {
      if (c) c.pnl += v; else carry[r.symbol] = (carry[r.symbol] || 0) + v;
      if (r.incomeType === 'FUNDING_FEE') { if (c) c.funding = (c.funding || 0) + v; else fund[r.symbol] = (fund[r.symbol] || 0) + v; }
    }
  }
  return [...by.values()].map(c => ({ ...c, pnl: +c.pnl.toFixed(4), ...(c.funding ? { funding: +c.funding.toFixed(4) } : {}) })).sort((a, b) => b.time - a.time);
}

/* The futures account's P&L history from its income rows (Binance keeps 3 months): closed trades as in closedFromIncome with what fees and funding took,
   and every other balance change (deposits, withdrawals, transfers, credits), so the balance of any past day can be counted back from today's. */
function historyFrom(rows) {
  const usdt = (Array.isArray(rows) ? rows : []).filter(r => !r.asset || r.asset === 'USDT'), gross = {}, own = new Set(['REALIZED_PNL', 'COMMISSION', 'FUNDING_FEE']);
  for (const r of usdt) if (r.incomeType === 'REALIZED_PNL') { const k = r.symbol + Math.floor(+r.time / 6e4); gross[k] = (gross[k] || 0) + +r.income; }
  return {
    trades: closedFromIncome(usdt).map(c => ({ ...c, fee: +(gross[c.symbol + Math.floor(c.time / 6e4)] - c.pnl).toFixed(4) })),
    moves: usdt.filter(r => !own.has(r.incomeType) && +r.income).map(r => ({ time: +r.time, amt: +r.income, type: r.incomeType })),
  };
}
/* Fees and funding that open positions already took from the wallet. They belong to trades that are not closed yet. */
function openCosts(rows, symbols) {
  let sum = 0;
  for (const s of symbols) {
    const l = (Array.isArray(rows) ? rows : []).filter(r => r.symbol === s && (!r.asset || r.asset === 'USDT')), last = Math.max(-1, ...l.filter(r => r.incomeType === 'REALIZED_PNL').map(r => Math.floor(+r.time / 6e4)));
    for (const r of l) if ((r.incomeType === 'COMMISSION' || r.incomeType === 'FUNDING_FEE') && Math.floor(+r.time / 6e4) > last) sum -= +r.income;
  }
  return +sum.toFixed(4);
}
const HISTORY_MS = 89 * 864e5;

/* Follows each coin's position through its fills → closes: when the position behind each close was opened, by coin and minute; open: the same for what is open now.
   A close whose opening is older than the fills Binance gave has no opening time. */
function openTimes(fills) {
  const closes = {}, open = {}, r8 = x => +x.toFixed(8);
  for (const f of [...(fills || [])].sort((a, b) => a.time - b.time || a.id - b.id)) {
    const p = open[f.symbol], q = f.side === 'BUY' ? +f.qty : -f.qty, k = f.symbol + Math.floor(+f.time / 6e4);
    if (!p) { if (!+f.realizedPnl) open[f.symbol] = { t: +f.time, net: q }; continue; }
    if (p.net * q > 0) { p.net = r8(p.net + q); continue; }
    closes[k] = p.t; p.net = r8(p.net + q);
    if (!p.net) delete open[f.symbol]; else if (p.net * q > 0) p.t = +f.time; // turned around in one order
  }
  return { closes, open };
}

/* Adds direction, size, entry and exit price, opening time, and what fees and funding took (fee), to those closed trades, from the account's own fills. */
function withPrices(closed, fills) {
  const by = {}, { closes } = openTimes(fills);
  for (const f of fills || []) if (+f.realizedPnl) { const k = f.symbol + Math.floor(+f.time / 6e4), c = by[k] = by[k] || { dir: f.side === 'SELL' ? 1 : -1, qty: 0, quote: 0, gross: 0 }; c.qty += +f.qty; c.quote += +f.price * +f.qty; c.gross += +f.realizedPnl; }
  return closed.map(c => { const k = c.symbol + Math.floor(c.time / 6e4), x = by[k]; if (!x || !x.qty) return c; const exit = x.quote / x.qty; return { ...c, ...(closes[k] ? { openT: closes[k] } : {}), dir: x.dir, qty: +x.qty.toFixed(8), exit: +exit.toPrecision(8), entry: +(exit - x.dir * x.gross / x.qty).toPrecision(8), fee: +(x.gross - c.pnl).toFixed(4) }; });
}

/* Why one futures position closed, and the stop and target it had: from Binance's conditional orders and the order that closed it.
   why: sl | tp | trail | liq | adl | limit | market (a plain close order: by hand or by the bot) | null when Binance no longer says. */
async function closeDetail(client, symbol, t, openT, fills) {
  const min = Math.floor(t / 6e4), from = Math.max((openT || t - 864e5) - 6e4, t - 6.5 * 864e5), to = t + 6e4;
  const [algos, orders, mine] = await Promise.all([client.allAlgos(symbol, from, to).catch(() => null), client.allOrders(symbol, from, to).catch(() => null), fills || client.userTrades(symbol).catch(() => [])]);
  const list = (Array.isArray(algos) ? algos : (algos && algos.orders) || []).map(a => ({ ...a, type: a.orderType || a.type, at: +a.createTime || 0 })).sort((a, b) => a.at - b.at);
  const f = (mine || []).find(x => x.symbol === symbol && +x.realizedPnl && Math.floor(+x.time / 6e4) === min), id = f && String(f.orderId);
  const hit = id && list.find(a => String(a.actualOrderId) === id), o = id && (Array.isArray(orders) ? orders : []).find(x => String(x.orderId) === id), cid = (o && o.clientOrderId) || '';
  const kind = x => (/^TRAILING/.test(x || '') ? 'trail' : /^STOP/.test(x || '') ? 'sl' : /^TAKE/.test(x || '') ? 'tp' : null);
  const why = hit ? kind(hit.type) : /^autoclose-/.test(cid) ? 'liq' : /^adl_autoclose/.test(cid) ? 'adl' : o ? kind(o.origType) || (o.type === 'LIMIT' ? 'limit' : 'market') : null;
  // The prices in force at the close: the latest of each kind placed before it on the closing side.
  const last = k => { const a = list.filter(x => kind(x.type) === k && x.at <= t && (!f || x.side === f.side)).pop(), v = a && +a.triggerPrice; return v > 0 ? v : null; };
  return { why, sl: last('sl'), tp: last('tp') };
}

/* Reading one coin's fills costs a call each, so only the coins the bot always trades are read every time; the slow trend's coins only when they show up
   in the income list (their entry fee is there long before they close) or hold a position. first: the call made together with the others. */
const SLOW = new Set(['BNBUSDT', 'DOGEUSDT', 'NEARUSDT', 'TRXUSDT', 'ADAUSDT', 'UNIUSDT', 'LINKUSDT', 'AVAXUSDT', 'LTCUSDT', 'BCHUSDT']);
const fillsOf = async (client, symbols) => (client.userTrades ? (await Promise.all(symbols.map(s => client.userTrades(s).catch(() => [])))).flat() : []);
const firstFills = (client, symbols) => fillsOf(client, symbols.filter(s => !SLOW.has(s)));
const moreFills = (client, symbols, income, positions) => { const seen = new Set([...(income || []), ...(positions || []).filter(p => +p.positionAmt)].map(r => r.symbol)); return fillsOf(client, [...seen].filter(s => s && (SLOW.has(s) || !symbols.includes(s)))); }; // coins outside the list: the learning breakout trades them on Demo

/* The average price a market order would get now for closing amt (long > 0 sells into the bids, short < 0 buys from the asks).
   The Demo order book can sit well away from the mark price, so profit at the mark is not what a close pays. null = cannot be known. */
function exitPrice(book, amt) {
  const side = book && (amt > 0 ? book.bids : book.asks), want = Math.abs(amt); if (!Array.isArray(side) || !(want > 0)) return null;
  let left = want, quote = 0;
  for (const [p, q] of side) { const n = Math.min(left, +q); quote += n * +p; left -= n; if (left <= want * 1e-9) return +(quote / want).toPrecision(8); }
  return null;
}

/* → null when the order may go ahead, else [status, body] */
async function riskGate(body, cfg, client, opts = {}) {
  if (!isEntry(body)) return null;
  const r = cfg.risk || {};
  if (r.kill) return [423, { error: 'Kill switch is on (KILL_SWITCH): no new positions. Closing still works.', risk: 'kill' }];
  if (opts.spot || !client || !client.income) return null; // spot: kill switch only (no futures-style realized P&L feed)
  const starts = windowStarts(opts.now);
  let pnl, wallet, lost = [];
  try {
    const [rows, bal] = await Promise.all([client.income(starts.week), client.balances()]);
    pnl = pnlFrom(rows, starts);
    lost = closedFromIncome(rows).filter(c => c.time >= starts.day && c.pnl < 0).map(c => -c.pnl);
    const u = (Array.isArray(bal) ? bal : []).find(b => b.asset === 'USDT') || {};
    wallet = +u.balance || +u.crossWalletBalance || 0;
  } catch (e) {
    return [503, { error: `Could not check today's loss on Binance (${e.message}); no new position was opened.`, risk: 'unknown' }];
  }
  const dayStart = wallet - pnl.day, weekStart = wallet - pnl.week;
  const out = { pnlToday: +pnl.day.toFixed(2), pnlWeek: +pnl.week.toFixed(2) };
  lost = lost.filter(v => v > dayStart * 0.0015).length; // a close around the entry price (stop moved to break-even) is not a losing trade
  if (r.dailyLosses > 0 && lost >= r.dailyLosses)
    return [423, { error: `${lost} losing trades today (limit ${r.dailyLosses}). New positions resume tomorrow 00:00 UTC.`, risk: 'daily', ...out }];
  if (r.dailyLossPct > 0 && dayStart > 0 && -pnl.day >= dayStart * r.dailyLossPct / 100)
    return [423, { error: `Daily loss limit reached (${(-pnl.day).toFixed(2)} USDT, limit ${r.dailyLossPct}%). New positions resume tomorrow 00:00 UTC.`, risk: 'daily', ...out }];
  if (r.weeklyLossPct > 0 && weekStart > 0 && -pnl.week >= weekStart * r.weeklyLossPct / 100)
    return [423, { error: `Weekly loss limit reached (${(-pnl.week).toFixed(2)} USDT, limit ${r.weeklyLossPct}%). New positions resume Monday 00:00 UTC.`, risk: 'weekly', ...out }];
  return null;
}

module.exports = { SLOW, historyFrom, openCosts, HISTORY_MS, openTimes, closeDetail, firstFills, moreFills, exitPrice, withFills, closedFromIncome, withPrices, riskGate, isEntry, pnlFrom, windowStarts };
