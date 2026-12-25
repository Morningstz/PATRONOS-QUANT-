'use strict';
/* Spot side of the 24/7 bot: buy only, same signals as futures.
   A spot account can already hold coins the owner bought himself, so the bot must never sell "everything". Every sell order it rests
   carries its own client id, pqbot-<t|s|x>-<entry price>-<time>, and those open orders are the only record of what the bot holds:
   no bot order on a coin = the bot has no spot position there (closed by the stop or target, or never opened). */
const { floorStep, roundTick, cidFrom } = require('./binance');
const { avgFill } = require('./spot');
const { SLOW } = require('./risk');

const FUTURES_ONLY = new Set(['XAUUSDT', ...SLOW]); // gold has no spot market on Binance; the slow trend's coins trade on Futures only
const ID = /^pqbot-([tsx])-(\d+(?:_\d+)?)-[a-z0-9]+$/;
const botId = (kind, entry) => `pqbot-${kind}-${String(+(+entry).toPrecision(8)).replace('.', '_')}-${Date.now().toString(36)}`;
const parse = o => { const m = ID.exec(o.clientOrderId || ''); return m && o.side === 'SELL' ? { kind: m[1], entry: +m[2].replace('_', '.') } : null; };

/* Open bot positions from a list of open orders: { symbol, qty, entry, sl, tp, orderId, time } */
function positionsFrom(orders) {
  const by = {};
  for (const o of orders || []) {
    const id = parse(o); if (!id || id.kind === 'x') continue;
    const p = by[o.symbol] = by[o.symbol] || { symbol: o.symbol, qty: 0, entry: id.entry, sl: null, tp: null, orderId: o.orderId, time: o.time };
    p.qty = Math.max(p.qty, +o.origQty - (+o.executedQty || 0));
    if (id.kind === 't') p.tp = +o.price; else p.sl = +o.stopPrice;
  }
  return Object.values(by);
}
/* Closed bot trades, newest first, after the exchange fees on both sides. fills = the account's own trade list (/api/v3/myTrades):
   the sell fee is read from the sell, the buy fee from the buy with the same average price. The buy fee is taken in the coin itself. */
const RATE = 0.001; // Binance spot fee, used only when a fill or its fee cannot be read
function feeOf(fs, quoteQty) {
  let fee = 0;
  for (const f of fs || []) {
    if (!/USDT$/.test(f.symbol)) return quoteQty * RATE;
    if (f.commissionAsset === 'USDT') fee += +f.commission; else if (f.symbol === f.commissionAsset + 'USDT') fee += +f.commission * +f.price; else return quoteQty * RATE;
  }
  return fs && fs.length ? fee : quoteQty * RATE;
}
function closedFrom(orders, since = 0, fills = []) {
  const by = {}; for (const f of fills) (by[f.symbol + f.orderId] = by[f.symbol + f.orderId] || []).push(f);
  const buys = Object.values(by).filter(fs => fs[0].isBuyer).map(fs => { const qty = fs.reduce((a, f) => a + +f.qty, 0), quote = fs.reduce((a, f) => a + +f.price * +f.qty, 0); return { symbol: fs[0].symbol, time: +fs[0].time, qty, avg: quote / qty, fee: feeOf(fs, quote) }; });
  return (orders || []).map(o => ({ o, id: parse(o) })).filter(x => x.id && +x.o.executedQty > 0 && +(x.o.updateTime || x.o.time) >= since)
    .map(({ o, id }) => {
      const qty = +o.executedQty, got = +o.cummulativeQuoteQty, time = +(o.updateTime || o.time), cost = id.entry * qty;
      const buy = buys.filter(b => b.symbol === o.symbol && b.time <= time && Math.abs(b.avg / id.entry - 1) < 1e-6).sort((a, b) => b.time - a.time)[0];
      const fee = feeOf(by[o.symbol + o.orderId], got) + (buy ? buy.fee * Math.min(1, qty / (buy.qty * (1 - RATE))) : cost * RATE);
      return { symbol: o.symbol, time, ...(buy ? { openT: buy.time } : {}), why: { t: 'tp', s: 'sl', x: 'market' }[id.kind], [id.kind === 't' ? 'tp' : 'sl']: +(id.kind === 't' ? o.price : o.stopPrice) || null, dir: 1, qty, entry: id.entry, exit: got / qty, fee: +fee.toFixed(4), pnl: +(got - cost - fee).toFixed(4) };
    }).sort((a, b) => b.time - a.time);
}
/* The last 7 days for these coins, read from Binance. */
async function closedWeek(sx, symbols) {
  symbols = symbols.filter(s => !FUTURES_ONLY.has(s));
  const all = await Promise.all(symbols.map(s => Promise.all([sx.allOrders(s).catch(() => []), sx.trades ? sx.trades(s).catch(() => []) : []])));
  return closedFrom(all.flatMap(x => x[0]), Date.now() - 7 * 864e5, all.flatMap(x => x[1])).slice(0, 50);
}

async function protect(sx, symbol, qty, entry, sl, tp) {
  return tp ? sx.oco(symbol, qty, tp, sl, { above: botId('t', entry), below: botId('s', entry) }) : sx.stopLoss(symbol, qty, sl, botId('s', entry));
}
async function sell(sx, symbol, qty, entry) { if (sx.useCid) sx.useCid(botId('x', entry)); return sx.market(symbol, 'SELL', qty); }

/* sig: the bot's message (api/signal.js). Returns [status, body]. */
async function run(sig, symbol, cfg, sx) {
  const act = String(sig.action || ''), base = { market: 'spot', testnet: cfg.testnet };
  if (!['buy', 'close', 'reduce', 'move_stop', 'set'].includes(act)) return [400, { error: 'Spot can only buy (go long).', ...base }];
  if (FUTURES_ONLY.has(symbol)) return [400, { error: `${symbol} only trades on Futures.`, ...base }];
  if (act === 'buy' && cfg.risk && cfg.risk.kill) return [423, { error: 'Kill switch is on (KILL_SWITCH): no new positions.', risk: 'kill', ...base }];
  const [info, px, open] = await Promise.all([sx.symbolInfo(symbol), sx.price(symbol), sx.openOrders(symbol)]);
  const pos = positionsFrom(open)[0];

  if (act === 'buy') {
    if (pos) return [409, { error: `The bot already holds ${symbol} on spot; signal skipped.`, ...base }];
    const sl = roundTick(+sig.sl, info.tick), tp = +sig.tp > 0 ? roundTick(+sig.tp, info.tick) : null;
    if (!(sl > 0) || sl >= px) return [400, { error: `Stop ${sl} must be below the price ${px}.`, ...base }];
    if (tp != null && tp <= px) return [400, { error: `Target ${tp} must be above the price ${px}.`, ...base }];
    const qty = floorStep(Math.min((+sig.sizeUsd || 0) / px, cfg.maxNotional / px, info.maxQty), info.step);
    // the stop is worth less than the entry: both must stay above the exchange minimum
    if (!(qty >= info.minQty) || qty * sl * 0.995 < info.minNotional) return [400, { error: `Order too small (exchange minimum $${info.minNotional}).`, ...base }];
    if (cfg.signal.dryRun) return [200, { dryRun: true, would: { symbol, side: 'BUY', quantity: qty, sl, tp }, ...base }];
    if (sx.useCid) sx.useCid(cidFrom(sig.id && sig.id + '-spot'));
    const o = await sx.market(symbol, 'BUY', qty), entry = avgFill(o) || px;
    const fee = (o.fills || []).reduce((s, f) => s + (f.commissionAsset === info.base ? +f.commission : 0), 0);
    const held = floorStep(+o.executedQty - fee, info.step), out = { ...base, orderId: o.orderId, executedQty: +o.executedQty, avgPrice: entry };
    try { await protect(sx, symbol, held, entry, sl, tp); }
    catch (e) { return flatten(e, held, entry, out); }
    return [200, { ...out, sl: { price: sl }, tp: tp ? { price: tp } : null }];
  }

  if (!pos) return act === 'close' ? [200, { closed: false, executedQty: 0, note: 'The bot has no open spot position here.', ...base }] : [409, { error: 'No open position.', ...base }];
  const given = v => v != null && v !== '', newSl = act === 'move_stop' || (act === 'set' && given(sig.sl)) ? roundTick(+sig.sl, info.tick) : pos.sl, newTp = act === 'set' && given(sig.tp) ? roundTick(+sig.tp, info.tick) : pos.tp;
  if (act === 'set' && !given(sig.sl) && !given(sig.tp)) return [400, { error: 'Give a stop loss, a take profit or both.', ...base }];
  if (act === 'set' && newTp != null && !(newTp > px)) return [400, { error: `Take profit ${newTp} must be above the price ${px}.`, ...base }];
  if (['move_stop', 'set'].includes(act) && (!(newSl > 0) || newSl >= px)) return [400, { error: `Stop ${newSl} must be below the price ${px}.`, ...base }];
  const part = act === 'reduce' ? floorStep(pos.qty * +sig.pct / 100, info.step) : 0;
  if (act === 'reduce' && (!(part >= info.minQty) || part * px < info.minNotional || (pos.qty - part) * pos.sl * 0.995 < info.minNotional)) return [400, { error: 'Too small to sell a part of it.', ...base }];
  if (cfg.signal.dryRun) return [200, { dryRun: true, would: { symbol, action: act, quantity: part || pos.qty, sl: newSl }, ...base }];
  // Cancelling one leg cancels the pair. "Unknown order" = the stop or target filled a moment ago.
  try { await sx.cancel(symbol, pos.orderId); }
  catch (e) { if (e.code === -2011) return [200, { closed: false, executedQty: 0, note: 'The stop or target already filled.', ...base }]; throw e; }
  if (act === 'close') { const o = await sell(sx, symbol, pos.qty, pos.entry); return [200, { closed: true, orderId: o.orderId, executedQty: +o.executedQty, avgPrice: avgFill(o), ...base }]; }
  let left = pos.qty;
  try { // the stop is off while this runs: any failure sells what is left
    if (part) { await sell(sx, symbol, part, pos.entry); left = floorStep(pos.qty - part, info.step); }
    await protect(sx, symbol, left, pos.entry, newSl, newTp);
  } catch (e) {
    if (act === 'set') try { await protect(sx, symbol, left, pos.entry, pos.sl, pos.tp); return [502, { error: `Binance refused the new prices (${e.message}). The old stop and target are back.`, ...base }]; } catch (x) { /* neither fits: sell below */ }
    return flatten(e, left, pos.entry, base); }
  return [200, { ...base, reduced: part || undefined, sl: newSl, tp: newTp }];

  async function flatten(e, qty, entry, out) {
    try { await sell(sx, symbol, qty, entry); return [502, { error: `Stop loss was rejected (${e.message}); the coins were sold again.`, ...out, flattened: true }]; }
    catch (x) { return [502, { error: `Stop loss was rejected (${e.message}) and selling failed too (${x.message}). Check ${symbol} on Binance spot now.`, ...out, flattened: false }]; }
  }
}
module.exports = { run, positionsFrom, closedFrom, closedWeek, botId };
