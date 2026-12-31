'use strict';
/* /api/signal — webhook for TradingView alerts (or any bot) to trade through Patronos.

   POST JSON (TradingView: Alert → Webhook URL = https://<your-app>/api/signal, Message = JSON like below):
     { "secret":"<SIGNAL_SECRET>", "symbol":"{{ticker}}", "action":"buy"|"sell"|"close",
       "sl": 61000, "tp": 66000            absolute prices, or
       "slPct": 1.2, "tpPct": 3            percent from the mark price
       "riskPct": 0.5 | "marginUsd": 20 | "sizeUsd": 100 | "quantity": 0.002   (default: SIGNAL_RISK_PCT % risk)
       "maxRiskPct": 1                    with marginUsd: most % of the wallet lost at the stop (can only lower MAX_RISK_PCT)
       "rules": { "lossUsd" | "lossPct", "dayLosses", "dayPct", "weekPct", "noExtra" }   the 24/7 bot on Binance Demo only: the owner's own risk settings (FREE below)
       "tpPart": 50                      with tp on futures: only this % of the position closes there, the stop keeps the rest
       "leverage": 5, "market": "futures"|"spot", "id": "optional alert id for the log" }
   The secret can also come in the x-signal-secret header. It is separate from EXEC_TOKEN because TradingView
   stores the alert text. Same safety rails as /api/order (testnet default, symbol whitelist, notional cap,
   leverage brackets, stop before liquidation, a stop is placed with every entry).
   Position management (sent by the Patronos 24/7 bot): "action":"reduce","pct":50 (futures, reduce-only market)
   and "action":"move_stop","sl":<price> (replace the stop: break-even / trailing).
   SIGNAL_DRY_RUN is on by default: the signal is checked and the plan returned, nothing is sent.
   The 24/7 bot signs in with a one-time ticket (x-bot-ticket, lib/ticket.js) instead of the secret. On Binance Demo its orders
   are sent unless SIGNAL_DRY_RUN is set; with real money it needs SIGNAL_DRY_RUN=false like every other signal.
   With "market":"spot" the bot's ticketed messages go through lib/botspot.js: buy only, and it only ever sells what it bought itself.
   "action":"check" (ticket only) reads the balance, position mode, open positions and the leverage per coin, and places nothing. */
const crypto = require('crypto');
const { config } = require('../lib/config');
const { send, readJson } = require('../lib/http');
const { createClient, normMargin } = require('../lib/binance');
const { createSpotClient } = require('../lib/spot');
const { notify } = require('../lib/notify');
const order = require('./order');
const { riskGate, withFills, closedFromIncome, withPrices, exitPrice, firstFills, moreFills, closeDetail, historyFrom, HISTORY_MS } = require('../lib/risk');
const { redeem } = require('../lib/ticket');
const botspot = require('../lib/botspot');
const spotdca = require('../lib/spotdca');
const limit = require('../lib/limit');

const BUY = new Set(['buy', 'long', 'enter_long']), SELL = new Set(['sell', 'short', 'enter_short']), CLOSE = new Set(['close', 'exit', 'flat', 'close_all']);

function same(a, b) {
  if (!a || !b) return false;
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
/* "BINANCE:BTCUSDT.P", "btcusdt", "BTCUSDTPERP", "BTC" → "BTCUSDT" */
function normSymbol(s) {
  let v = String(s || '').toUpperCase().trim();
  if (v.includes(':')) v = v.split(':').pop();
  v = v.replace(/\.P$/, '').replace(/PERP$/, '').replace(/[^A-Z0-9]/g, '');
  if (v && !v.endsWith('USDT')) v += 'USDT';
  return v;
}
/* The owner's own risk settings from the app menu, for Binance Demo only: the loss at the stop in dollars or percent, and the daily and weekly
   loss stops (0 = none). These bounds stay whatever the menu asks. With real money nothing of this applies: the server's normal limits do. */
const FREE = { maxRiskPct: 20, maxNotional: 100000 };
/* The stop costs exactly the asked amount from the price now, so an order that comes when the price is almost at its stop would become huge and lose
   mostly fees. planned = the bot's own position in dollars at its entry price: the order is never more than 1.5 times that (rules.noExtra: never more than that). */
function freeRules(cfg, rules, planned = 0) {
  const n = (v, lo, hi) => (numOrNull(v) == null ? null : Math.max(lo, Math.min(hi, +v))), usd = n(rules.lossUsd, 1, 1e6), pct = usd ? null : n(rules.lossPct, 0.1, FREE.maxRiskPct), day = n(rules.dayPct, 0, 90), week = n(rules.weekPct, 0, 90), lost = n(rules.dayLosses, 1, 19);
  const sizing = usd ? { mode: 'riskUsd', usd } : pct ? { mode: 'risk', pct } : null, set = { risk: { value: { ...cfg.risk, ...(day == null ? {} : { dailyLossPct: day }), ...(week == null ? {} : { weeklyLossPct: week }), ...(lost == null ? {} : { dailyLosses: Math.round(lost) }) } } };
  if (sizing) Object.assign(set, { ownSizing: { value: sizing }, maxRiskPct: { value: FREE.maxRiskPct }, maxNotional: { value: Math.min(Math.max(cfg.maxNotional, FREE.maxNotional), planned > 0 ? (rules.noExtra === true ? 1 : 1.5) * planned : Infinity) } });
  return Object.create(cfg, set);
}
const numOrNull = v => (v == null || v === '' || !isFinite(+v) ? null : +v);

/* Turns a webhook body into an /api/order body. Returns { error } or { kind, body }. */
async function translate(sig, cfg, client) {
  const symbol = normSymbol(sig.symbol || sig.ticker);
  if (!cfg.symbols.includes(symbol)) return { error: `Symbol ${symbol || '(none)'} is not allowed. Allowed: ${cfg.symbols.join(', ')}` };
  const act = String(sig.action || sig.side || '').toLowerCase();
  const market = sig.market === 'spot' ? 'spot' : 'futures';
  if (CLOSE.has(act) || (market === 'spot' && SELL.has(act))) return { kind: 'close', body: { market, symbol, action: 'close' } };
  // Position management from the Patronos 24/7 bot: take part of the profit, or move the stop (break-even / trailing).
  if (act === 'move_stop') {
    if (!(numOrNull(sig.sl) > 0)) return { error: 'move_stop needs sl (the new stop price).' };
    return { kind: 'manage', body: { market, symbol, action: 'move-stop', sl: +sig.sl } };
  }
  if (act === 'reduce') {
    if (market === 'spot') return { error: 'reduce is for futures; spot uses close.' };
    const pct = numOrNull(sig.pct); if (!(pct > 0 && pct < 100)) return { error: 'reduce needs pct between 0 and 100.' };
    return { kind: 'reduce', body: { market, symbol, pct } };
  }
  if (!BUY.has(act) && !SELL.has(act)) return { error: 'action must be buy, sell or close' };
  const side = BUY.has(act) ? 'BUY' : 'SELL', long = side === 'BUY';

  const needMark = sig.slPct != null || sig.tpPct != null || sig.sizeUsd != null;
  const mark = needMark ? (market === 'spot' ? await client.price(symbol) : await client.markPrice(symbol)) : null;
  let sl = numOrNull(sig.sl), tp = numOrNull(sig.tp);
  if (sl == null && numOrNull(sig.slPct) > 0) sl = mark * (1 + (long ? -1 : 1) * +sig.slPct / 100);
  if (tp == null && numOrNull(sig.tpPct) > 0) tp = mark * (1 + (long ? 1 : -1) * +sig.tpPct / 100);
  if (cfg.signal.requireSl && sl == null) return { error: 'This signal has no stop loss (sl or slPct). Patronos does not open positions without one (SIGNAL_REQUIRE_SL).' };

  const body = { market, symbol, side, action: sl != null ? 'bracket' : 'market', sl: sl != null ? sl : undefined, tp: tp != null ? tp : undefined };
  if (market === 'futures' && tp != null && +sig.tpPart > 0 && +sig.tpPart < 100) body.tpPart = +sig.tpPart;
  if (sig.leverage != null) body.leverage = +sig.leverage;
  if (sig.marginType) body.marginType = String(sig.marginType).toUpperCase();
  if (numOrNull(sig.quantity) > 0) body.quantity = +sig.quantity;
  else if (numOrNull(sig.sizeUsd) > 0) body.quantity = +sig.sizeUsd / mark;
  else if (market === 'spot') return { error: 'Spot signals need quantity or sizeUsd.' };
  else if (cfg.ownSizing) body.sizing = cfg.ownSizing;
  else if (numOrNull(sig.marginUsd) > 0) body.sizing = { mode: 'margin', usd: +sig.marginUsd, ...(numOrNull(sig.maxRiskPct) > 0 ? { maxRiskPct: +sig.maxRiskPct } : {}) };
  else if (sl != null) body.sizing = { mode: 'risk', pct: numOrNull(sig.riskPct) > 0 ? +sig.riskPct : cfg.signal.defaultRiskPct };
  else return { error: 'Give a size: riskPct (needs a stop), marginUsd, sizeUsd or quantity.' };
  return { kind: 'entry', body };
}

async function positionAmt(bx, symbol) {
  const rows = await bx.positions();
  const p = (rows || []).find(r => r.symbol === symbol && (r.positionSide || 'BOTH') === 'BOTH');
  return p ? +p.positionAmt : 0;
}

async function handler(req, res, deps = {}) {
  let cfg = deps.cfg || config();
  if (req.method === 'GET') return send(res, 200, { ready: !!(cfg.configured && cfg.signal.secret), dryRun: cfg.signal.dryRun, testnet: cfg.testnet, requireSl: cfg.signal.requireSl, symbols: cfg.symbols, telegram: !!(cfg.telegram.token && cfg.telegram.chat), botReady: cfg.hasKeys, botSends: cfg.hasKeys && (cfg.testnet && !cfg.signal.dryRunSet || !cfg.signal.dryRun) });
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const ticket = req.headers['x-bot-ticket'];
  if (!ticket && !cfg.signal.secret) return send(res, 503, { error: 'Signals are off. Set SIGNAL_SECRET in Vercel to turn them on.' });
  let sig;
  try { sig = await readJson(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON' }); }
  if (!sig || typeof sig !== 'object') return send(res, 400, { error: 'Invalid JSON' });
  if (ticket) {
    if (!(await redeem(ticket, sig, cfg, deps.fetch))) return send(res, 401, { error: 'Bot ticket is not valid any more.' });
    if (!cfg.hasKeys) return send(res, 503, { error: cfg.testnet ? 'No Binance Demo keys on the server yet (BINANCE_DEMO_API_KEY, BINANCE_DEMO_API_SECRET).' : 'No live Binance keys on the server.' });
    if (cfg.testnet && !cfg.signal.dryRunSet) cfg = Object.create(cfg, { signal: { value: { ...cfg.signal, dryRun: false } } });
    if (sig.learn && !cfg.testnet) return send(res, 403, { error: 'The learning breakout runs on Binance Demo only.', testnet: false });
    // the learning breakout (supabase/functions/week-bot) trades the most traded coins, also those outside the server's own list; Demo only
    if (sig.learn) cfg = Object.create(cfg, { symbols: { value: [...new Set([...cfg.symbols, ...(Array.isArray(sig.coins) ? sig.coins : [sig.symbol]).slice(0, 80).map(normSymbol).filter(s => /^[A-Z0-9]{2,15}USDT$/.test(s))])] } });
    if (sig.goal && !cfg.testnet) return send(res, 403, { error: 'The one-month try runs on Binance Demo only.', testnet: false });
    if (cfg.testnet && sig.rules && typeof sig.rules === 'object' && sig.market !== 'spot') cfg = freeRules(cfg, sig.rules, sig.marginUsd * sig.leverage);
  } else if (!same(sig.secret || req.headers['x-signal-secret'], cfg.signal.secret)) return send(res, 401, { error: 'Bad or missing signal secret.' });
  else if (!cfg.configured) return send(res, 503, { error: 'Execution is not configured. Set BINANCE_API_KEY, BINANCE_API_SECRET and EXEC_TOKEN.' });
  const spot = sig.market === 'spot';
  if (spot && !cfg.spotConfigured && !(ticket && cfg.spot.key && cfg.spot.secret)) return send(res, 503, { error: 'Spot is not configured.' });
  const client = spot ? (deps.spot || createSpotClient(cfg)) : (deps.client || createClient(cfg));
  const tag = `${cfg.testnet ? 'DEMO' : 'LIVE'}${cfg.signal.dryRun ? ' · DRY RUN' : ''}`;
  const say = t => (deps.notify || notify)(cfg, `Patronos signal ${sig.id ? '#' + sig.id + ' ' : ''}· ${tag}\n${t}`);
  try {
    if (ticket && spot && /^dca_/.test(String(sig.action))) { // SPOT DCA BOT ETH DAN BTC: own orders, own record (lib/spotdca.js)
      const [code, out] = await spotdca.run(sig, cfg, client);
      if (sig.action !== 'dca_check') await say(`Spot DCA ${sig.action.slice(4)} ${sig.symbol}: ${out.error || (out.dryRun ? 'dry run' : 'done')}`);
      return send(res, code, out);
    }
    if (ticket && spot) {
      if (sig.action === 'check') {
        const [acc, orders, closed] = await Promise.all([client.account(), client.openOrders(), client.allOrders ? botspot.closedWeek(client, cfg.symbols) : []]), u = (acc.balances || []).find(b => b.asset === 'USDT') || {};
        return send(res, 200, { ok: true, market: 'spot', testnet: cfg.testnet, dryRun: cfg.signal.dryRun, canTrade: !!acc.canTrade, available: +u.free || 0, open: botspot.positionsFrom(orders), closed });
      }
      const symbol = normSymbol(sig.symbol);
      if (!cfg.symbols.includes(symbol)) return send(res, 400, { error: `Symbol ${symbol || '(none)'} is not allowed.`, testnet: cfg.testnet });
      const [code, out] = await botspot.run(sig, symbol, cfg, client);
      await say(`Spot ${sig.action} ${symbol}: ${out.error || out.note || 'done'}`);
      return send(res, code, out);
    }
    if (ticket && sig.action === 'check' && sig.history) return send(res, 200, { ok: true, testnet: cfg.testnet, ...historyFrom(await client.income(Date.now() - HISTORY_MS)) });
    if (ticket && sig.action === 'check' && sig.trade) { // the same detail the app shows for one closed trade
      if (!cfg.symbols.includes(sig.trade)) return send(res, 400, { error: 'Unknown trade.' });
      return send(res, 200, { ok: true, testnet: cfg.testnet, ...await closeDetail(client, sig.trade, +sig.t, +sig.open || null) });
    }
    if (ticket && sig.action === 'check') {
      const since = Date.now() - 7 * 864e5;
      const [bal, mode, pos, algos, income, fast] = await Promise.all([client.balances(), client.positionMode(), client.positions(), client.openAlgos ? client.openAlgos().catch(() => []) : [],
        sig.closed && client.income ? client.income(since).catch(() => null) : null, sig.closed ? firstFills(client, cfg.symbols) : []]);
      const fills = sig.closed ? [...fast, ...await moreFills(client, cfg.symbols, income, pos)] : [];
      const settings = {}, open = []; // per coin: the leverage and margin mode set on Binance now, and what is open
      for (const p of pos || []) {
        if (!cfg.symbols.includes(p.symbol) || (p.positionSide || 'BOTH') !== 'BOTH') continue;
        settings[p.symbol] = { leverage: +p.leverage || null, marginType: normMargin(p.marginType) };
        if (+p.positionAmt) open.push({ symbol: p.symbol, amt: +p.positionAmt, entry: +p.entryPrice, pnl: +p.unRealizedProfit || 0, stops: (Array.isArray(algos) ? algos : algos.orders || []).filter(a => a.symbol === p.symbol).map(a => [a.orderType || a.type, +a.triggerPrice]) });
      }
      const books = {};
      if (sig.closed && client.depth) await Promise.all(cfg.symbols.map(async s => { const r = (pos || []).find(p => p.symbol === s), mark = r && +r.markPrice, b = await client.depth(s).catch(() => null); books[s] = { mark: mark || null, sell: mark && exitPrice(b, 5000 / mark), buy: mark && exitPrice(b, -5000 / mark), bid: b && b.bids[0] && +b.bids[0][0], ask: b && b.asks[0] && +b.asks[0][0] }; }));
      const u = (bal || []).find(b => b.asset === 'USDT') || {};
      return send(res, 200, { ok: true, testnet: cfg.testnet, dryRun: cfg.signal.dryRun, wallet: +u.balance || 0, available: +u.availableBalance || 0, oneWay: !mode.dualSidePosition, settings, open,
        // {closed: true}: the closed trades the app shows, how many rows Binance gave for them, and what $5,000 would sell / buy at now next to the mark
        ...(sig.closed ? { closed: withPrices(closedFromIncome(withFills(income, fills, since)), fills).slice(0, 50), rows: { income: income && income.length, fills: fills.length }, books } : {}) });
    }
    if (ticket && !spot && /^limit_(place|check|drop|probe)$/.test(String(sig.action))) { // the trial's waiting entry with its stop (lib/limit.js)
      if (!cfg.testnet) return send(res, 403, { error: 'Waiting limit orders run on Binance Demo only.', testnet: false });
      if (cfg.signal.dryRun) return send(res, 200, { dryRun: true, testnet: true });
      const symbol = normSymbol(sig.symbol), what = sig.action.slice(6), q = { symbol, dir: +sig.dir, px: numOrNull(sig.px), sl: numOrNull(sig.sl), id: sig.id, algoId: sig.algoId, qty: numOrNull(sig.qty), leverage: numOrNull(sig.leverage), marginType: String(sig.marginType || '').toUpperCase(), drop: what === 'drop', fill: sig.fill === true };
      if (!cfg.symbols.includes(symbol)) return send(res, 400, { error: `Symbol ${symbol || '(none)'} is not allowed.`, testnet: true });
      if (what === 'place') {
        q.sizing = cfg.ownSizing; if (!q.sizing) return send(res, 400, { error: 'A waiting order needs the loss at the stop (rules.lossUsd).', testnet: true });
        const blocked = await riskGate({ symbol, side: q.dir > 0 ? 'BUY' : 'SELL', action: 'bracket', sl: q.sl }, cfg, client, { spot });
        if (blocked) return send(res, blocked[0], { ...blocked[1], testnet: true });
      }
      const [code, out] = await (what === 'place' ? limit.place : what === 'probe' ? limit.probe : limit.check)(q, cfg, client);
      if (what !== 'check' || out.status === 'FILLED') await say(`Limit ${what} ${symbol}: ${out.error || out.status || 'done'}`);
      return send(res, code, { ...out, testnet: true });
    }
    const t = await translate(sig, cfg, client);
    if (t.error) { await say(`Rejected: ${t.error}`); return send(res, 400, { error: t.error, testnet: cfg.testnet }); }
    const run = b => (spot ? order.handleSpot(b, cfg, client) : order.handle(b, cfg, client));
    if (t.kind === 'reduce' || t.kind === 'manage') {
      const what = t.kind === 'reduce' ? `take ${t.body.pct}% off ${t.body.symbol}` : `move the ${t.body.symbol} stop to ${t.body.sl}`;
      if (cfg.signal.dryRun) { await say(`Would ${what}.`); return send(res, 200, { dryRun: true, would: t.body, testnet: cfg.testnet }); }
      let body = t.body;
      if (t.kind === 'reduce') {
        const amt = await positionAmt(client, t.body.symbol);
        if (!amt) { await say(`Nothing to reduce on ${t.body.symbol}.`); return send(res, 409, { error: 'No open position.', testnet: cfg.testnet }); }
        body = { symbol: t.body.symbol, side: amt > 0 ? 'SELL' : 'BUY', quantity: Math.abs(amt) * t.body.pct / 100, reduceOnly: true };
      }
      const [code, out] = await run(body);
      await say(code < 300 ? `Done: ${what}.` : `Could not ${what}: ${out.error}`);
      return send(res, code, { ...out, signal: t.kind });
    }
    if (t.kind === 'close') {
      if (cfg.signal.dryRun) { await say(`Would close ${t.body.symbol}.`); return send(res, 200, { dryRun: true, would: t.body, testnet: cfg.testnet }); }
      const [code, out] = await run(t.body);
      await say(code < 300 ? `Closed ${t.body.symbol}${out.executedQty ? ' · ' + out.executedQty : ''}.` : `Close ${t.body.symbol} failed: ${out.error}`);
      return send(res, code, { ...out, signal: 'close' });
    }
    let reversed = null;
    if (!spot) {
      const amt = await positionAmt(client, t.body.symbol);
      const opposite = amt && (amt > 0) !== (t.body.side === 'BUY');
      if (amt && !opposite) { await say(`Skipped ${t.body.side} ${t.body.symbol}: already in that position.`); return send(res, 409, { error: `Already ${amt > 0 ? 'long' : 'short'} ${t.body.symbol}; signal skipped.`, testnet: cfg.testnet }); }
      if (opposite && !cfg.signal.allowReverse) return send(res, 409, { error: `An opposite ${t.body.symbol} position is open and SIGNAL_ALLOW_REVERSE=false.` });
      if (opposite) reversed = amt;
    }
    if (cfg.signal.dryRun) {
      const [code, pv] = reversed ? [200, { note: 'Preview skipped: the opposite position would be closed first.' }] : await run({ ...t.body, action: spot ? 'market' : 'preview' }).catch(e => [400, { error: e.message }]);
      const plan = spot ? null : pv;
      await say(`Would ${reversed ? 'close the ' + (reversed > 0 ? 'long' : 'short') + ' and ' : ''}${t.body.side === 'BUY' ? 'buy' : 'sell'} ${t.body.symbol}${t.body.sl ? ' · SL ' + (+t.body.sl).toFixed(4) : ''}${t.body.tp ? ' · TP ' + (+t.body.tp).toFixed(4) : ''}${plan && plan.quantity ? ' · qty ' + plan.quantity : ''}${plan && plan.error ? ' · check failed: ' + plan.error : ''}`);
      return send(res, spot ? 200 : code, { dryRun: true, would: t.body, reverse: !!reversed, plan, testnet: cfg.testnet });
    }
    const blocked = await riskGate(t.body, cfg, client, { spot });
    if (blocked) { await say(`Blocked ${t.body.side} ${t.body.symbol}: ${blocked[1].error}`); return send(res, blocked[0], { ...blocked[1], testnet: cfg.testnet }); }
    if (reversed) await order.handle({ symbol: t.body.symbol, action: 'close' }, cfg, client);
    const [code, out] = await run(t.body);
    await say(code < 300 ? `${t.body.side === 'BUY' ? 'Bought' : 'Sold'} ${t.body.symbol} ${out.executedQty || ''}${out.avgPrice ? ' @ ' + out.avgPrice : ''}${out.sl ? ' · SL ' + out.sl.price : ''}${out.tp ? ' · TP ' + out.tp.price : ''}` : `Order ${t.body.symbol} failed: ${out.error}`);
    return send(res, code, { ...out, reversed: !!reversed, signal: t.body.side });
  } catch (e) {
    await say(`Error: ${e.message}`);
    return send(res, e.status && e.status < 500 ? 400 : 502, { error: e.message, code: e.code });
  }
}

module.exports = handler;
module.exports.translate = translate;
module.exports.normSymbol = normSymbol;
