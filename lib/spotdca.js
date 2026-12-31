'use strict';
/* Order side of SPOT DCA BOT ETH DAN BTC (rules: bot/dca.mjs). Binance Demo only.
   Its orders carry their own client id, pqdca-<b|s>-<day>, at most one buy and one sell per coin per day. A buy or sell the owner taps himself in the app is
   pqdca-m<b|s>-<time of the tap> and counts in the same book, so the bot knows about it. Those filled orders are the only record of what
   the bot holds, so it can never sell coins the owner bought himself or that the futures bot's spot side (lib/botspot.js) holds. */
const { floorStep } = require('./binance');
const { avgFill } = require('./spot');
const COINS = ['BTC', 'ETH'], ID = /^pqdca-m?[bs]-\d+$/, MAX_BUY = 2000;
/* What the bot holds, from its own filled orders in time order: [{side, qty, quote, time}]. Average cost, exchange fee included on both sides. */
function dcaBook(orders, rate = 0.001) {
  const b = { qty: 0, cost: 0, spent: 0, got: 0, realized: 0, buys: 0, sells: 0, closed: [], log: [], first: null };
  for (const o of [...orders].sort((x, y) => x.time - y.time)) {
    const buy = o.side === 'BUY', cash = o.quote * (buy ? 1 : 1 - rate); // log: what each order did to the coins (net) and the money, newest last
    b.log.push({ t: o.time, k: buy ? 'buy' : 'sell', qty: o.qty, net: buy ? o.qty * (1 - rate) : o.qty, px: o.quote / o.qty, usd: o.quote, cash, ...(o.man ? { man: true } : {}) });
    if (buy) { b.qty += o.qty * (1 - rate); b.cost += o.quote; b.spent += o.quote; b.buys++; b.first ??= o.time; }
    else { const part = b.qty > 0 ? Math.min(1, o.qty / b.qty) : 0, cost = b.cost * part, got = o.quote * (1 - rate), pnl = got - cost; b.closed.push({ time: o.time, man: !!o.man, qty: o.qty, entry: cost / o.qty, exit: o.quote / o.qty, fee: o.quote * rate, pnl }); b.cost -= cost; b.qty = Math.max(0, b.qty - o.qty); b.got += got; b.realized += pnl; b.sells++; } }
  return b;
}

async function book(sx, coin) {
  const all = await sx.allOrders(coin + 'USDT', 1000); // Binance gives the latest 1000 orders of a coin
  return dcaBook((all || []).filter(o => ID.test(o.clientOrderId || '') && +o.executedQty > 0).map(o => ({ side: o.side, qty: +o.executedQty, quote: +o.cummulativeQuoteQty, time: +(o.time || o.updateTime), man: /^pqdca-m/.test(o.clientOrderId) })));
}
/* {BTC: {qty, cost, spent, got, realized, buys, sells, price, value, pnl}, ETH: …}: read from Binance, places nothing. */
async function state(sx) {
  const list = await Promise.all(COINS.map(async c => { const [b, price] = await Promise.all([book(sx, c), sx.price(c + 'USDT')]); return [c, { ...b, price, value: b.qty * price, pnl: b.qty * price - b.cost }]; }));
  return Object.fromEntries(list);
}
const closedOf = coins => Object.entries(coins).flatMap(([c, b]) => b.closed.map(x => ({ symbol: c + 'USDT', time: x.time, openT: b.first, why: x.man ? 'dcam' : 'dca', dir: 1, qty: x.qty, entry: x.entry, exit: x.exit, fee: +x.fee.toFixed(4), pnl: +x.pnl.toFixed(4) })));

/* sig: {action: 'dca_check'} | {action: 'dca_buy', symbol, usd, day} | {action: 'dca_sell', symbol, pct, day}. By hand: id (ms of the tap) instead of day. Returns [status, body]. */
async function run(sig, cfg, sx) {
  const base = { market: 'spot', testnet: cfg.testnet };
  if (!cfg.testnet) return [403, { error: 'The Spot DCA bot runs on Binance Demo only.', ...base }];
  if (sig.action === 'dca_check') { const [coins, usdt] = await Promise.all([state(sx), sx.free('USDT')]); return [200, { ok: true, coins, free: usdt.free, ...base }]; }
  const coin = String(sig.symbol || '').toUpperCase().replace(/USDT$/, ''), symbol = coin + 'USDT', buy = sig.action === 'dca_buy', man = sig.id != null, day = Math.floor(+(man ? sig.id : sig.day));
  if (!buy && sig.action !== 'dca_sell') return [400, { error: 'Unknown Spot DCA action.', ...base }];
  if (!COINS.includes(coin)) return [400, { error: 'The Spot DCA bot only trades BTC and ETH.', ...base }];
  if (man ? !(Math.abs(day - Date.now()) < 6e5) : !(Math.abs(day - Date.now() / 864e5) < 3)) return [400, { error: 'Order day is missing or too old.', ...base }];
  if (buy && cfg.risk && cfg.risk.kill) return [423, { error: 'Kill switch is on (KILL_SWITCH): no new buys.', risk: 'kill', ...base }];
  const cid = `pqdca-${man ? 'm' : ''}${buy ? 'b' : 's'}-${day}`, done = o => [200, { ok: true, side: o.side, qty: +o.executedQty, price: avgFill(o), quote: +o.cummulativeQuoteQty, orderId: o.orderId, ...base }];
  const had = await sx.orderByCid(symbol, cid); if (had && +had.executedQty > 0) return done(had); // asked again after a lost answer
  const [info, px] = await Promise.all([sx.symbolInfo(symbol), sx.price(symbol)]); let qty;
  if (buy) {
    const usd = +sig.usd; if (!(usd > 0) || usd > MAX_BUY) return [400, { error: `A buy must be between $0 and $${MAX_BUY}.`, ...base }];
    const { free } = await sx.free('USDT'); if (free < usd) return [409, { error: `Not enough USDT on Spot (${free.toFixed(2)} free, ${usd.toFixed(2)} needed).`, ...base }];
    qty = floorStep(usd / px, info.step);
  } else {
    const pct = +sig.pct; if (!(pct > 0 && pct <= 100)) return [400, { error: 'pct must be between 0 and 100.', ...base }];
    const [b, w] = await Promise.all([book(sx, coin), sx.free(info.base)]); qty = floorStep(Math.min(b.qty * pct / 100, w.free), info.step);
  }
  if (!(qty >= info.minQty) || qty * px < info.minNotional) return [400, { error: `Order too small (exchange minimum $${info.minNotional}).`, ...base }];
  if (cfg.signal.dryRun) return [200, { dryRun: true, would: { symbol, side: buy ? 'BUY' : 'SELL', quantity: qty }, ...base }];
  sx.useCid(cid); const o = await sx.market(symbol, buy ? 'BUY' : 'SELL', qty);
  return +o.executedQty > 0 ? done({ ...o, side: buy ? 'BUY' : 'SELL' }) : [502, { error: 'Binance took the order but filled nothing.', ...base }];
}
/* A buy or sell the owner taps in the app (api/order.js): {side: 'buy'|'sell', symbol, usd | percent, id}. */
const byHand = (b, cfg, sx) => (['buy', 'sell'].includes(b.side) && b.id != null ? run({ action: 'dca_' + b.side, symbol: b.symbol, usd: b.usd, pct: b.percent, id: b.id }, cfg, sx) : [400, { error: 'side and id are needed.', market: 'spot', testnet: cfg.testnet }]);
module.exports = { run, byHand, dcaBook, state, book, closedOf, COINS };
