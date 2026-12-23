'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { allowed, _cache } = require('../lib/auth');
const { config } = require('../lib/config');

const cfg = config({ EXEC_TOKEN: 'secret-token', EXEC_OWNERS: 'Owner@Example.com, 11111111-2222-3333-4444-555555555555' });
const JWT = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiJ4In0.sig_abcdefghijklmnop';
const users = { [JWT]: { id: '99', email: 'owner@example.com' }, [JWT + 'x']: { id: '11111111-2222-3333-4444-555555555555', email: 'b@x.io' }, [JWT + 'y']: { id: '7', email: 'stranger@x.io' } };
const fetch = async (url, o) => { const t = o.headers.authorization.slice(7); return users[t] ? { ok: true, json: async () => users[t] } : { ok: false, json: async () => ({}) }; };
const req = h => ({ headers: h });

test('auth: execution token still works', async () => {
  assert.equal((await allowed(req({ 'x-exec-token': 'secret-token' }), cfg, fetch)).via, 'token');
  assert.equal((await allowed(req({ 'x-exec-token': 'nope' }), cfg, fetch)).ok, false);
});
test('auth: owner account by email or id; other accounts and bad tokens refused', async () => {
  _cache.clear();
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT }), cfg, fetch)).via, 'account');
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT + 'x' }), cfg, fetch)).ok, true);
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT + 'y' }), cfg, fetch)).ok, false);
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT + 'zzz' }), cfg, fetch)).ok, false);
  assert.equal((await allowed(req({ authorization: 'Basic abc' }), cfg, fetch)).ok, false);
});
test('auth: no owners listed → accounts cannot trade; configured needs keys plus a way in', async () => {
  const c2 = config({ EXEC_TOKEN: 't' });
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT }), c2, fetch)).ok, false);
  assert.equal(config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's' }).configured, false);
  assert.equal(config({ BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_OWNERS: 'a@b.c' }).configured, true);
});
test('auth: Supabase down → refused, not allowed', async () => {
  _cache.clear();
  assert.equal((await allowed(req({ authorization: 'Bearer ' + JWT }), cfg, async () => { throw new Error('down'); })).ok, false);
});

test('Binance Demo: the owner can read the account by signing in, cannot order with it, and gets nothing with live keys', async () => {
  const account = require('../api/account'), order = require('../api/order');
  const id = '38831852-ee44-4874-b882-286ebe22755e', T = JWT + 'demo'; users[T] = { id, email: 'o@x.io' };
  const now = Date.now(), inc = (income, time) => ({ incomeType: 'REALIZED_PNL', asset: 'USDT', symbol: 'SOLUSDT', income, time });
  const base = 6e4 * Math.floor(now / 6e4);
  const client = { balances: async () => [{ asset: 'USDT', balance: '5838.92', availableBalance: '5800' }], positions: async () => [], openAlgos: async () => [], openOrders: async () => [], positionMode: async () => ({ dualSidePosition: false }), income: async () => [inc('1.5', base), inc('2', base + 1000), inc('-3', base - 36e5)] };
  const call = async (h, env, tok, method = 'GET', body) => { _cache.clear(); const res = { setHeader() {}, end(b) { this.body = JSON.parse(b); } };
    await h({ method, url: '/api/account?market=futures', headers: { authorization: 'Bearer ' + tok }, body }, res, { cfg: config(env), client, fetch }); return res; };
  const demo = { BINANCE_DEMO_API_KEY: 'k', BINANCE_DEMO_API_SECRET: 's' };
  const r = await call(account, demo, T);
  assert.equal(r.statusCode, 200); assert.equal(r.body.testnet, true); assert.equal(r.body.balance.wallet, 5838.92);
  assert.deepEqual(r.body.closed.map(c => c.pnl), [3.5, -3]);
  assert.equal((await call(account, demo, JWT + 'y')).statusCode, 401);
  assert.equal((await call(account, {}, T)).statusCode, 503);
  assert.equal((await call(order, { ...demo, EXEC_TOKEN: 't' }, T, 'POST', { symbol: 'BTCUSDT', side: 'BUY' })).statusCode, 401);
  const live = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_TOKEN: 't', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' };
  assert.equal((await call(account, live, T)).statusCode, 401);
});

test('closed futures trades carry their own fees and add up to the realized P&L', () => {
  const { closedFromIncome, pnlFrom } = require('../lib/risk');
  const r = (incomeType, symbol, time, income) => ({ incomeType, symbol, time, income: String(income), asset: 'USDT' });
  const rows = [r('TRANSFER', '', 1, 5000), r('COMMISSION', 'SOLUSDT', 2, -0.25), r('COMMISSION', 'BTCUSDT', 3, -0.2), r('FUNDING_FEE', 'SOLUSDT', 4, -0.05),
    r('COMMISSION', 'SOLUSDT', 36e5, -0.25), r('REALIZED_PNL', 'SOLUSDT', 36e5, 1), r('REALIZED_PNL', 'SOLUSDT', 36e5 + 5, 0.5), r('REALIZED_PNL', 'BTCUSDT', 72e5, -1), r('COMMISSION', 'BTCUSDT', 72e5, -0.2)];
  const c = closedFromIncome(rows);
  assert.deepEqual(c.map(x => [x.symbol, x.pnl]), [['BTCUSDT', -1.4], ['SOLUSDT', 0.95]]);
  assert.ok(Math.abs(c.reduce((s, x) => s + x.pnl, 0) - pnlFrom(rows, { day: 0, week: 0 }).week) < 1e-9);
  assert.deepEqual(closedFromIncome(null), []);
});

test('closed futures trades get direction, entry and exit from the fills', () => {
  const { withPrices } = require('../lib/risk'), t = 6e4 * 9;
  const f = (side, qty, price, realizedPnl) => ({ symbol: 'BTCUSDT', time: t + 5, side, qty: String(qty), price: String(price), realizedPnl: String(realizedPnl) });
  const [a, b] = withPrices([{ symbol: 'BTCUSDT', time: t, pnl: 1 }, { symbol: 'ETHUSDT', time: t, pnl: 2 }], [f('SELL', 1, 110, 10), f('SELL', 1, 112, 12), f('BUY', 5, 90, 0)]);
  assert.deepEqual([a.dir, a.qty, a.entry, a.exit, a.pnl, a.fee], [1, 2, 100, 111, 1, 21]); assert.deepEqual(b, { symbol: 'ETHUSDT', time: t, pnl: 2 });
  assert.equal(withPrices([{ symbol: 'BTCUSDT', time: t, pnl: 1 }], [f('BUY', 1, 90, 10)])[0].entry, 100);
});
