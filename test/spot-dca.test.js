'use strict';
// SPOT DCA BOT ETH DAN BTC: rules (bot/dca.mjs), orders (lib/spotdca.js) and the app's own copy of the rules.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const signal = require('../api/signal'), account = require('../api/account'), { config } = require('../lib/config'), { dcaBook } = require('../lib/spotdca');
const DEMO = { BINANCE_DEMO_API_KEY: 'dk', BINANCE_DEMO_API_SECRET: 'ds' }, T = '0f0e0d0c-1111-2222-3333-444455556666', today = Math.floor(Date.now() / 864e5), DAY = 864e5;
const rules = () => import('../bot/dca.mjs');

/* A tiny Spot exchange. The owner already holds 1 BTC, bought by hand: the bot must never sell it. */
function exchange(over = {}) {
  const orders = [{ symbol: 'BTCUSDT', orderId: 1, clientOrderId: 'web_x', side: 'BUY', executedQty: '1', cummulativeQuoteQty: '40000', time: 1 }], w = { USDT: 5000, BTC: 1, ETH: 0 }; let cid = null, id = 1;
  const x = { orders, w, px: { BTCUSDT: 50000, ETHUSDT: 2000 }, useCid: c => { cid = c; },
    symbolInfo: async s => ({ base: s.slice(0, 3), step: '0.00001', minQty: 0.00001, maxQty: 9000, tick: '0.01', minNotional: 5 }), price: async s => x.px[s], free: async a => ({ free: w[a] || 0, locked: 0 }),
    allOrders: async s => orders.filter(o => o.symbol === s), orderByCid: async (s, c) => orders.find(o => o.symbol === s && o.clientOrderId === c) || null,
    market: async (s, side, q) => { const o = { symbol: s, orderId: ++id, clientOrderId: cid, side, executedQty: String(q), cummulativeQuoteQty: String(q * x.px[s]), time: Date.now() + id }, a = s.slice(0, 3); cid = null; orders.push(o); w[a] += side === 'BUY' ? q * 0.999 : -q; w.USDT += (side === 'BUY' ? -1 : 0.999) * q * x.px[s]; return o; },
    account: async () => ({ canTrade: true, balances: Object.entries(w).map(([asset, free]) => ({ asset, free, locked: 0 })) }), openOrders: async () => [] };
  return Object.assign(x, over);
}
const res = () => ({ setHeader() {}, end(b) { this.body = JSON.parse(b); } });
async function bot(body, spot, env = DEMO) { const r = res();
  await signal({ method: 'POST', headers: { 'x-bot-ticket': T }, body: { market: 'spot', ...body } }, r, { cfg: config(env), spot, client: { positions: () => assert.fail('futures used') }, fetch: async () => ({ ok: true, json: async () => true }), notify: async () => ({}) });
  return { code: r.statusCode, ...r.body }; }

test('spot dca orders: buys the dollar amount once a day, a repeated message never buys twice', async () => {
  const x = exchange(), a = await bot({ action: 'dca_buy', symbol: 'BTC', usd: 50, day: today }, x); assert.equal(a.code, 200); assert.equal(a.qty, 0.001);
  const b = await bot({ action: 'dca_buy', symbol: 'BTC', usd: 50, day: today }, x); assert.equal(b.orderId, a.orderId); assert.equal(x.orders.length, 2);
  const c = await bot({ action: 'dca_check' }, x); assert.ok(Math.abs(c.coins.BTC.qty - 0.000999) < 1e-9); assert.equal(c.coins.BTC.cost, 50); assert.equal(c.coins.ETH.qty, 0);
});
test("spot dca orders: sells only a part of what it bought itself, never the owner's own coins", async () => {
  const x = exchange(); assert.equal((await bot({ action: 'dca_sell', symbol: 'BTC', pct: 25, day: today }, x)).code, 400);
  await bot({ action: 'dca_buy', symbol: 'BTC', usd: 1000, day: today }, x); x.px.BTCUSDT = 80000;
  const s = await bot({ action: 'dca_sell', symbol: 'BTC', pct: 25, day: today }, x); assert.equal(s.qty, 0.00499); assert.ok(x.w.BTC > 1);
  const c = (await bot({ action: 'dca_check' }, x)).coins.BTC; assert.ok(c.realized > 145 && c.realized < 150); assert.equal(c.sells, 1);
  const r = res(); await account({ method: 'GET', url: '/api/account?market=spot&bot=1', headers: { 'x-exec-token': 'tok' } }, r, { cfg: config({ ...DEMO, EXEC_TOKEN: 'tok' }), spot: x });
  assert.equal(r.statusCode, 200); assert.ok(r.body.dca.BTC.qty > 0.0149); assert.equal(r.body.closed[0].why, 'dca'); assert.equal(r.body.closed[0].pnl, +c.realized.toFixed(4)); assert.deepEqual(r.body.bot, []);
});
test('spot dca orders: refused with real money, on other coins, without the USDT, for an old day, and with the kill switch', async () => {
  const x = exchange(), B = { action: 'dca_buy', symbol: 'BTC', usd: 50, day: today };
  assert.equal((await bot(B, x, { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY', SIGNAL_DRY_RUN: 'false' })).code, 403);
  assert.equal((await bot({ ...B, symbol: 'SOL' }, x)).code, 400); assert.equal((await bot({ ...B, usd: 5001 }, x)).code, 400); assert.equal((await bot({ ...B, day: today - 9 }, x)).code, 400); assert.equal((await bot(B, x, { ...DEMO, KILL_SWITCH: 'on' })).code, 423);
  x.w.USDT = 20; assert.equal((await bot(B, x)).code, 409); assert.equal(x.orders.length, 1);
});
test('spot dca book: average cost, fees on both sides, realized profit', () => {
  const b = dcaBook([{ side: 'SELL', qty: 1, quote: 300, time: 3 }, { side: 'BUY', qty: 1, quote: 100, time: 1 }, { side: 'BUY', qty: 1, quote: 200, time: 2 }]);
  assert.ok(Math.abs(b.qty - 0.998) < 1e-9); assert.equal(b.spent, 300); assert.ok(Math.abs(b.realized - (299.7 - 300 / 1.998)) < 1e-9); assert.ok(Math.abs(b.cost + 300 / 1.998 - 300) < 1e-9);
});
test('spot dca rules: schedule, double at support, no buy at resistance, sell only far enough in profit, never past the capital', async () => {
  const { dcaDecide, dcaNext, normDca } = await rules(), cfg = normDca({ on: true }), v = (o = {}) => ({ t: 1000 * DAY, price: 100, atSup: false, atRes: false, ...o }), none = { qty: 0, cost: 0 }, held = { qty: 10, cost: 600 };
  assert.deepEqual(dcaDecide(v(), none, 5000, cfg), { k: 'buy', usd: 50, why: 'schedule' }); assert.equal(dcaDecide(v({ atSup: true }), none, 5000, cfg).usd, 100); assert.equal(dcaDecide(v({ atSup: true }), none, 70, cfg).usd, 70);
  assert.equal(dcaDecide(v(), none, 3, cfg).why, 'cash'); assert.equal(dcaDecide(v({ atRes: true }), none, 5000, cfg).k, 'skip'); assert.equal(dcaDecide(v(), none, 5000, cfg, { slot: 994 }).k, 'wait'); assert.equal(dcaDecide(v(), none, 5000, cfg, { slot: 993 }).k, 'buy');
  assert.deepEqual(dcaDecide(v({ atRes: true }), held, 0, cfg), { k: 'sell', pct: 25, why: 'resistance' }); assert.notEqual(dcaDecide(v({ atRes: true }), { qty: 10, cost: 700 }, 0, cfg).k, 'sell'); assert.equal(dcaDecide(v({ atRes: true }), { qty: 10, cost: 700 }, 0, normDca({ gain: 0.3 })).k, 'sell');
  assert.notEqual(dcaDecide(v({ atRes: true }), held, 0, cfg, { sold: 990 }).k, 'sell'); assert.notEqual(dcaDecide(v(), held, 0, cfg).k, 'sell');
  assert.deepEqual(dcaNext({ k: 'sell' }, 5, { slot: 1, sold: 2 }), { slot: 1, sold: 5, day: 5 }); assert.equal(normDca({ on: 'yes', every: 3, gain: 9, usd: -1, pot: 1e9 }).on, false);
  assert.deepEqual(normDca({ every: 3, gain: 9, usd: -1, pot: 1e9 }), { on: false, pot: 100000, usd: 10, every: 7, gain: 0.5 });
});
test('spot dca levels: a range has support below and resistance above, and only closed candles after the turn count', async () => {
  const { dcaView } = await rules(), d = Array.from({ length: 700 }, (_, i) => { const c = 100 + 20 * Math.sin(i / 700 * Math.PI * 20); return { t: (18000 + i) * DAY, o: c, h: c + 1, l: c - 1, c }; }), v = dcaView(d);
  assert.ok(v.sup.p > 78 && v.sup.p < 84, 'support ' + v.sup.p); assert.ok(v.res.p > 116 && v.res.p < 122, 'resistance ' + v.res.p); assert.equal(dcaView(d.slice(0, 150)), null);
  const hi = d.findIndex((x, i) => i > 300 && x.h === Math.max(...d.slice(i - 10, i + 11).map(y => y.h))), lo = dcaView(d.slice(0, hi + 1)); assert.equal(lo.atRes, true);
});
test('every choice in the app menu has a test number, and the bot-tick copy of the rules is current', async () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, '../research/spot-dca.json'))); assert.equal(Object.keys(j).length, 72); assert.ok(j['5000|50|7|0.5']);
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'); assert.equal(rd('bot/dca.mjs'), rd('supabase/functions/bot-tick/dca.mjs')); assert.ok(rd('public/index.html').includes('const SDCA=(()=>{'));
});
const order = require('../api/order');
async function hand(body, spot, env = DEMO, user = '38831852-ee44-4874-b882-286ebe22755e') { const r = res();
  await order({ method: 'POST', headers: { authorization: 'Bearer ' + 'a'.repeat(30) + user.slice(0, 4) }, body: { manage: true, market: 'spot', action: 'dca', ...body } }, r, { cfg: config(env), spot, client: { positions: () => assert.fail('futures used') }, fetch: async () => ({ ok: true, json: async () => ({ id: user, email: 'a@b.c' }) }) });
  return { code: r.statusCode, ...r.body }; }
test('spot dca by hand: buy and sell land in the same book, one tap is one order, the owner\'s own coins stay', async () => {
  const x = exchange(), id = Date.now(), a = await hand({ side: 'buy', symbol: 'BTCUSDT', usd: 100, id }, x); assert.equal(a.code, 200); assert.equal(a.qty, 0.002);
  const b = await hand({ side: 'buy', symbol: 'BTCUSDT', usd: 100, id }, x); assert.equal(b.orderId, a.orderId); assert.equal(x.orders.length, 2);
  await bot({ action: 'dca_buy', symbol: 'BTC', usd: 50, day: today }, x); x.px.BTCUSDT = 60000;
  const c = (await bot({ action: 'dca_check' }, x)).coins.BTC; assert.equal(c.buys, 2); assert.equal(c.cost, 150); assert.deepEqual(c.log.map(l => !!l.man), [true, false]);
  const s = await hand({ side: 'sell', symbol: 'BTCUSDT', percent: 100, id: id + 1 }, x); assert.equal(s.code, 200); assert.equal(s.qty, 0.00299); assert.ok(x.w.BTC >= 1);
  const r = res(); await account({ method: 'GET', url: '/api/account?market=spot&bot=1', headers: { 'x-exec-token': 'tok' } }, r, { cfg: config({ ...DEMO, EXEC_TOKEN: 'tok' }), spot: x }); assert.equal(r.body.closed[0].why, 'dcam'); assert.equal(r.body.dca.BTC.log.length, 3);
});
test('spot dca by hand: refused for strangers, real money, other coins, an old tap, too much, and nothing to sell', async () => {
  const x = exchange(), B = { side: 'buy', symbol: 'BTCUSDT', usd: 50, id: Date.now() }, LIVE = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', BINANCE_SPOT_API_KEY: 'k', BINANCE_SPOT_API_SECRET: 's', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY', EXEC_OWNERS: 'a@b.c' };
  assert.ok((await hand(B, x, DEMO, '99999999-ee44-4874-b882-286ebe22755e')).code >= 401); assert.equal((await hand(B, x, LIVE)).code, 403);
  for (const o of [{ symbol: 'SOLUSDT' }, { id: Date.now() - 36e5 }, { id: undefined }, { usd: 2001 }, { usd: -5 }, { usd: 1 }, { side: 'short' }, { side: 'sell', percent: 100 }, { side: 'sell', percent: 101 }]) assert.equal((await hand({ ...B, ...o }, x)).code, 400, JSON.stringify(o));
  assert.equal(x.orders.length, 1);
});
