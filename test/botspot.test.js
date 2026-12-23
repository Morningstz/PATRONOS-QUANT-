'use strict';
const test = require('node:test'), assert = require('node:assert');
const signal = require('../api/signal'), account = require('../api/account');
const { positionsFrom, closedFrom } = require('../lib/botspot');
const { createSpotClient } = require('../lib/spot');
const { config } = require('../lib/config');
const DEMO = { BINANCE_DEMO_API_KEY: 'dk', BINANCE_DEMO_API_SECRET: 'ds' }, T = '0f0e0d0c-1111-2222-3333-444455556666';

/* A tiny spot exchange. The owner already holds 2 SOL and has his own sell order: the bot must never touch either. */
function exchange(over = {}) {
  const calls = [], open = [{ symbol: 'SOLUSDT', orderId: 1, clientOrderId: 'web_abc', side: 'SELL', type: 'LIMIT', price: '90', stopPrice: '0', origQty: '1', executedQty: '0' }]; let id = 10, coin = 2, cid = null;
  const x = { calls, open, get coin() { return +coin.toFixed(6); }, useCid: c => { cid = c; }, px: 57,
    symbolInfo: async () => ({ base: 'SOL', step: '0.001', minQty: 0.001, maxQty: 9000, tick: '0.01', minNotional: 5 }), price: async () => x.px, openOrders: async () => open.slice(),
    market: async (s, side, q) => { calls.push([side, q, cid]); cid = null; coin += side === 'BUY' ? q * 0.999 : -q; return { orderId: ++id, executedQty: String(q), cummulativeQuoteQty: String(q * x.px), fills: side === 'BUY' ? [{ commission: String(q * 0.001), commissionAsset: 'SOL' }] : [] }; },
    oco: async (s, q, tp, sl, ids) => { calls.push(['oco', q, tp, sl]); open.push({ symbol: s, orderId: ++id, orderListId: 5, clientOrderId: ids.above, side: 'SELL', type: 'LIMIT_MAKER', price: String(tp), stopPrice: '0', origQty: String(q), executedQty: '0' }, { symbol: s, orderId: ++id, orderListId: 5, clientOrderId: ids.below, side: 'SELL', type: 'STOP_LOSS', price: '0', stopPrice: String(sl), origQty: String(q), executedQty: '0' }); },
    stopLoss: async (s, q, sl, c) => { calls.push(['stop', q, sl]); open.push({ symbol: s, orderId: ++id, clientOrderId: c, side: 'SELL', price: '0', stopPrice: String(sl), origQty: String(q), executedQty: '0' }); },
    cancel: async (s, o) => { calls.push(['cancel', o]); for (let i = open.length; i--;) if (/^pqbot/.test(open[i].clientOrderId)) open.splice(i, 1); },
    cancelAll: async () => assert.fail('would cancel the owner\'s own orders') };
  return Object.assign(x, over);
}
async function bot(body, spot, env = DEMO) {
  const res = { setHeader() {}, end(b) { this.body = JSON.parse(b); } };
  await signal({ method: 'POST', headers: { 'x-bot-ticket': T }, body: { symbol: 'SOL', market: 'spot', ...body } }, res, { cfg: config(env), spot, client: { positions: () => assert.fail('futures used') }, fetch: async () => ({ ok: true, json: async () => true }), notify: async () => ({}) });
  return { code: res.statusCode, ...res.body };
}
const BUY = { action: 'buy', sl: 56.5, tp: 59, sizeUsd: 500, leverage: 5, id: 'bot-SOL-1' };

test('bot spot: buys the dollar size without leverage, rests stop + target for exactly what it received, closes only that', async () => {
  const x = exchange(), r = await bot(BUY, x);
  assert.equal(r.code, 200); assert.equal(x.calls[0][1], 8.771); assert.deepEqual(x.calls[1], ['oco', 8.762, 59, 56.5]);
  assert.deepEqual(positionsFrom(x.open).map(p => [p.symbol, p.qty, p.entry, p.sl, p.tp]), [['SOLUSDT', 8.762, 57, 56.5, 59]]);
  assert.equal((await bot(BUY, x)).code, 409);
  assert.equal((await bot({ action: 'close' }, x)).closed, true);
  assert.equal(x.open.length, 1); assert.ok(x.coin >= 2 && x.coin < 2.001); // the owner's 2 SOL and his order are still there
  const n = x.calls.length; assert.equal((await bot({ action: 'close' }, x)).closed, false); assert.equal(x.calls.length, n);
});
test('bot spot: never sells short, kill switch and real money switches hold', async () => {
  const x = exchange();
  assert.equal((await bot({ ...BUY, action: 'sell' }, x)).code, 400);
  assert.equal((await bot(BUY, x, { ...DEMO, KILL_SWITCH: 'on' })).code, 423);
  assert.equal((await bot(BUY, x, { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' })).dryRun, true);
  assert.equal((await bot(BUY, x, {})).code, 503); assert.equal(x.calls.length, 0);
});
test('bot spot: partial and moved stop keep the target; a failed stop sells the coins again', async () => {
  const x = exchange(); await bot(BUY, x);
  await bot({ action: 'reduce', pct: 50 }, x); assert.deepEqual(x.calls.slice(-1)[0], ['oco', 4.381, 59, 56.5]);
  x.px = 58; await bot({ action: 'move_stop', sl: 57 }, x); assert.deepEqual(x.calls.slice(-1)[0], ['oco', 4.381, 59, 57]);
  assert.equal((await bot({ action: 'move_stop', sl: 58.5 }, x)).code, 400);
  const y = exchange({ oco: async () => { throw new Error('no'); } }), r = await bot(BUY, y);
  assert.equal(r.flattened, true); assert.deepEqual(y.calls.map(c => c[0]), ['BUY', 'SELL']); assert.ok(y.coin >= 2);
});
test('bot spot: a stop that filled just before a close sells nothing more', async () => {
  const x = exchange(); await bot(BUY, x); x.cancel = async () => { throw Object.assign(new Error('Unknown order sent.'), { code: -2011 }); };
  const n = x.calls.length; assert.equal((await bot({ action: 'close' }, x)).closed, false); assert.equal(x.calls.length, n);
});
test('bot spot: results read back from order history; ids are valid for Binance', () => {
  const o = { symbol: 'SOLUSDT', side: 'SELL', clientOrderId: 'pqbot-t-57_32-abc', executedQty: '2', cummulativeQuoteQty: '118', updateTime: 5 };
  const c = closedFrom([o, { ...o, executedQty: '0' }, { ...o, clientOrderId: 'web_1' }]);
  assert.equal(c.length, 1); assert.deepEqual([c[0].symbol, c[0].time], ['SOLUSDT', 5]); assert.ok(Math.abs(c[0].pnl + c[0].fee - 3.36) < 1e-3 && c[0].fee > 0); // no fills: normal spot fee assumed
  for (const p of [97654.32109, 0.61234567, 2.5]) assert.match(require('../lib/botspot').botId('s', p), /^[a-zA-Z0-9-_]{1,36}$/);
});
test('spot client: OCO legs carry the ids', async () => {
  let u; const sx = createSpotClient(config(DEMO), async url => { u = new URL(url); return { ok: true, status: 200, text: async () => '{}' }; });
  await sx.oco('SOLUSDT', 1, 59, 56, { above: 'pqbot-t', below: 'pqbot-s' });
  assert.equal(u.host, 'demo-api.binance.com'); assert.equal(u.searchParams.get('aboveClientOrderId'), 'pqbot-t'); assert.equal(u.searchParams.get('belowClientOrderId'), 'pqbot-s');
});
test('/api/account spot&bot=1 lists the bot\'s open and closed spot trades', async () => {
  const x = exchange(); await bot(BUY, x); x.account = async () => ({ balances: [{ asset: 'USDT', free: '4500', locked: '0' }] }); x.allOrders = async s => (s === 'SOLUSDT' ? [{ symbol: s, side: 'SELL', clientOrderId: 'pqbot-s-57-abc', executedQty: '1', cummulativeQuoteQty: '56', updateTime: Date.now() }] : []);
  const res = { setHeader() {}, end(b) { this.body = JSON.parse(b); } };
  await account({ method: 'GET', url: '/api/account?market=spot&bot=1', headers: { 'x-exec-token': 't' } }, res, { cfg: config({ ...DEMO, EXEC_TOKEN: 't' }), spot: x });
  assert.deepEqual([res.body.bot[0].mark, res.body.bot[0].pnl, res.body.closed[0].pnl], [57, 0, -1.113]);
});
test('bot spot: set changes only the bot\'s own target and stop; a refused price puts the old pair back', async () => {
  const { run } = require('../lib/botspot'), x = exchange(), c = config(DEMO), cfg = Object.create(c, { signal: { value: { ...c.signal, dryRun: false } } }); await bot(BUY, x);
  assert.equal((await run({ action: 'set', tp: 60 }, 'SOLUSDT', cfg, x))[0], 200); assert.deepEqual(positionsFrom(x.open).map(p => [p.sl, p.tp, p.qty]), [[56.5, 60, 8.762]]);
  assert.equal((await run({ action: 'set', tp: 56 }, 'SOLUSDT', cfg, x))[0], 400); assert.equal((await run({ action: 'set' }, 'SOLUSDT', cfg, x))[0], 400);
  const oco = x.oco; x.oco = async (...a) => { if (a[2] === 61) throw new Error('filter'); return oco(...a); };
  assert.equal((await run({ action: 'set', tp: 61 }, 'SOLUSDT', cfg, x))[0], 502); assert.deepEqual(positionsFrom(x.open).map(p => p.tp), [60]);
});

test('bot spot: a closed trade is after the real fee of its own buy and sell', () => {
  const o = { symbol: 'SOLUSDT', orderId: 9, side: 'SELL', clientOrderId: 'pqbot-x-50-abc', executedQty: '9.99', cummulativeQuoteQty: String(9.99 * 51), updateTime: 100 };
  const buy = { symbol: 'SOLUSDT', orderId: 8, isBuyer: true, price: '50', qty: '10', commission: '0.01', commissionAsset: 'SOL', time: 50 }, other = { ...buy, orderId: 7, price: '49', commission: '5' };
  const sell = { symbol: 'SOLUSDT', orderId: 9, isBuyer: false, price: '51', qty: '9.99', commission: '0.50949', commissionAsset: 'USDT', time: 100 };
  const c = closedFrom([o], 0, [other, buy, sell])[0];
  assert.deepEqual([c.dir, c.qty, c.entry, c.exit, c.fee, c.pnl], [1, 9.99, 50, 51, 1.0095, 8.9805]); // = cash in 508.98051 - 500 paid
});
