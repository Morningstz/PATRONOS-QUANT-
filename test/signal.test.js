'use strict';
const test = require('node:test');
const assert = require('node:assert');
const signal = require('../api/signal');
const { config } = require('../lib/config');
const { notify } = require('../lib/notify');

const BASE = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', EXEC_TOKEN: 'tok', SIGNAL_SECRET: 'sig' };

function mockClient(startPos = 0) {
  const calls = [];
  let pos = startPos;
  return {
    calls,
    symbolInfo: async () => ({ step: '0.001', minQty: 0.001, maxQty: 1000, tick: '0.1', minNotional: 5 }),
    markPrice: async () => 50000,
    setLeverage: async (s, l) => { calls.push(['lev', s, l]); return { leverage: l }; },
    setMarginType: async (s, m) => { calls.push(['margin', s, m]); },
    positionMode: async () => ({ dualSidePosition: false }),
    balances: async () => [{ asset: 'USDT', balance: '1000', availableBalance: '1000' }],
    leverageBracket: async () => [{ initialLeverage: 125, notionalFloor: 0, notionalCap: 1e9, maintMarginRatio: 0.004, cum: 0 }],
    positionRisk: async () => [],
    market: async (s, side, q, ro) => { calls.push(['market', s, side, q, ro]); pos += (side === 'BUY' ? 1 : -1) * q; if (Math.abs(pos) < 1e-9) pos = 0; return { orderId: 1, executedQty: String(q), avgPrice: '50000' }; },
    conditional: async (s, side, type, px) => { calls.push(['cond', s, side, type, px]); return { algoId: calls.length }; },
    cancelAllAlgos: async s => { calls.push(['cancelAll', s]); },
    positions: async () => [{ symbol: 'BTCUSDT', positionSide: 'BOTH', positionAmt: String(pos) }],
  };
}
function fakeRes() { return { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } }; }
async function run(body, { env = {}, client = mockClient(), headers = {} } = {}) {
  const res = fakeRes(), said = [];
  await signal({ method: 'POST', headers, body }, res, { cfg: config({ ...BASE, ...env }), client, notify: async (c, t) => { said.push(t); return { sent: true }; } });
  return { code: res.statusCode, body: res.body, client, said };
}

test('symbol names from TradingView are normalised', () => {
  assert.equal(signal.normSymbol('BINANCE:BTCUSDT.P'), 'BTCUSDT');
  assert.equal(signal.normSymbol('ethusdt'), 'ETHUSDT');
  assert.equal(signal.normSymbol('SOL'), 'SOLUSDT');
  assert.equal(signal.normSymbol('XRPUSDTPERP'), 'XRPUSDT');
});

test('signals are off without SIGNAL_SECRET and need the right secret', async () => {
  const res = fakeRes();
  await signal({ method: 'POST', headers: {}, body: { secret: 'x' } }, res, { cfg: config({ ...BASE, SIGNAL_SECRET: '' }) });
  assert.equal(res.statusCode, 503);
  assert.equal((await run({ secret: 'nope', symbol: 'BTCUSDT', action: 'buy', sl: 49000 })).code, 401);
  assert.equal((await run({ symbol: 'BTCUSDT', action: 'buy', sl: 49000 }, { headers: { 'x-signal-secret': 'sig' } })).code, 200);
});

test('dry run is the default: plan returned, nothing sent', async () => {
  const r = await run({ secret: 'sig', symbol: 'BINANCE:BTCUSDT.P', action: 'buy', sl: 49000, tp: 53000, riskPct: 1 });
  assert.equal(r.code, 200);
  assert.equal(r.body.dryRun, true);
  assert.equal(r.body.would.action, 'bracket');
  assert.deepEqual(r.body.would.sizing, { mode: 'risk', pct: 1 });
  assert.equal(r.client.calls.filter(c => c[0] === 'market').length, 0);
  assert.match(r.said[0], /DRY RUN/);
});

test('an entry without a stop is refused unless SIGNAL_REQUIRE_SL=false', async () => {
  assert.equal((await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'buy', sizeUsd: 100 })).code, 400);
  const r = await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'buy', sizeUsd: 100 }, { env: { SIGNAL_REQUIRE_SL: 'false', SIGNAL_DRY_RUN: 'false' } });
  assert.equal(r.code, 200);
  assert.equal(r.client.calls.find(c => c[0] === 'market')[3], 0.002);
});

test('live signal places entry plus exchange stop, slPct and tpPct from the mark price', async () => {
  const r = await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'sell', slPct: 2, tpPct: 4, marginUsd: 20, leverage: 5 }, { env: { SIGNAL_DRY_RUN: 'false' } });
  assert.equal(r.code, 200);
  const conds = r.client.calls.filter(c => c[0] === 'cond');
  assert.equal(conds[0][3], 'STOP_MARKET'); assert.equal(conds[0][4], 51000);
  assert.equal(conds[1][3], 'TAKE_PROFIT_MARKET'); assert.equal(conds[1][4], 48000);
});

test('opposite position is closed first (reverse); same side is skipped', async () => {
  const r = await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'buy', sl: 49000 }, { env: { SIGNAL_DRY_RUN: 'false' }, client: mockClient(-0.002) });
  assert.equal(r.code, 200); assert.equal(r.body.reversed, true);
  const mk = r.client.calls.filter(c => c[0] === 'market');
  assert.deepEqual(mk[0].slice(2), ['BUY', 0.002, true]);
  const same = await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'buy', sl: 49000 }, { env: { SIGNAL_DRY_RUN: 'false' }, client: mockClient(0.002) });
  assert.equal(same.code, 409);
  const off = await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'buy', sl: 49000 }, { env: { SIGNAL_DRY_RUN: 'false', SIGNAL_ALLOW_REVERSE: 'false' }, client: mockClient(-0.002) });
  assert.equal(off.code, 409);
});

test('close signal flattens; disallowed symbols are refused', async () => {
  const r = await run({ secret: 'sig', symbol: 'BTCUSDT', action: 'close' }, { env: { SIGNAL_DRY_RUN: 'false' }, client: mockClient(0.004) });
  assert.equal(r.code, 200); assert.equal(r.body.closed, true);
  assert.equal((await run({ secret: 'sig', symbol: 'PEPEUSDT', action: 'buy', sl: 1 })).code, 400);
});

test('telegram notify is skipped when not configured and never throws', async () => {
  assert.equal((await notify(config({}), 'hi')).sent, false);
  const cfg = config({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '1' });
  let url = null;
  assert.equal((await notify(cfg, 'hi', { fetch: async u => { url = u; return { ok: true }; } })).sent, true);
  assert.match(url, /api\.telegram\.org\/bott\/sendMessage/);
  assert.equal((await notify(cfg, 'hi', { fetch: async () => { throw new Error('down'); } })).sent, false);
});

test('bot position management: reduce takes a share off, move_stop replaces the stop, dry run sends nothing', async () => {
  const live = { SIGNAL_DRY_RUN: 'false' };
  const c1 = mockClient(0.01);
  const a = await run({ secret: 'sig', symbol: 'BTC', action: 'reduce', pct: 50 }, { env: live, client: c1 });
  assert.equal(a.code, 200);
  const m = c1.calls.find(x => x[0] === 'market');
  assert.deepEqual(m.slice(0, 3), ['market', 'BTCUSDT', 'SELL']); assert.equal(m[3], 0.005); assert.equal(m[4], true);
  const c2 = mockClient(0.01); c2.openAlgos = async () => []; c2.cancelAlgo = async () => null;
  const b = await run({ secret: 'sig', symbol: 'BTC', action: 'move_stop', sl: 49000 }, { env: live, client: c2 });
  assert.equal(b.code, 200); assert.ok(c2.calls.some(x => x[0] === 'cond' && x[3] === 'STOP_MARKET' && x[4] === 49000));
  const c3 = mockClient(0.01);
  const d = await run({ secret: 'sig', symbol: 'BTC', action: 'reduce', pct: 50 }, { client: c3 });
  assert.equal(d.body.dryRun, true); assert.equal(c3.calls.length, 0);
  const bad = await run({ secret: 'sig', symbol: 'BTC', action: 'reduce', pct: 150 }, { env: live });
  assert.equal(bad.code, 400);
  const none = await run({ secret: 'sig', symbol: 'BTC', action: 'reduce', pct: 50 }, { env: live, client: mockClient(0) });
  assert.equal(none.code, 409);
});

const T = '11111111-2222-4333-8444-555555555555';
function ticketFetch(good = true) { let used = false; return async (url, o) => { assert.match(url, /signal_ticket_use$/); const ok = good && !used; used = true; ticketFetch.last = JSON.parse(o.body); return { ok: true, json: async () => ok }; }; }
async function bot(body, { env = {}, client = mockClient(), fetch = ticketFetch(), ticket = T } = {}) {
  const res = fakeRes();
  await signal({ method: 'POST', headers: { 'x-bot-ticket': ticket }, body }, res, { cfg: config(env), client, fetch, notify: async () => ({}) });
  return { code: res.statusCode, body: res.body, client };
}
const DEMO = { BINANCE_DEMO_API_KEY: 'k', BINANCE_DEMO_API_SECRET: 's' };
const LIVE = { BINANCE_API_KEY: 'k', BINANCE_API_SECRET: 's', BINANCE_TESTNET: 'false', LIVE_TRADING_CONFIRM: 'I_UNDERSTAND_REAL_MONEY' };
const BUY = { symbol: 'BTC', action: 'buy', sl: 49500, tp: 52000, sizeUsd: 500, leverage: 5 };
const orders = r => r.client.calls.filter(c => c[0] === 'market').length;

test('bot ticket: only the two demo keys are needed, order and stop are sent on demo', async () => {
  const r = await bot(BUY, { env: DEMO });
  assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(orders(r), 1);
  assert.equal(r.client.calls.find(c => c[0] === 'market')[3], 0.01); // $500, not cut to the live $200 cap
  assert.ok(r.client.calls.some(c => c[0] === 'cond' && c[3] === 'STOP_MARKET'));
  assert.equal(ticketFetch.last.h, require('node:crypto').createHash('sha256').update(JSON.stringify(BUY)).digest('hex'));
});
test('bot ticket: used, malformed or missing-key requests send nothing', async () => {
  const f = ticketFetch(); await bot(BUY, { env: DEMO, fetch: f });
  const again = await bot(BUY, { env: DEMO, fetch: f }); assert.equal(again.code, 401); assert.equal(orders(again), 0);
  assert.equal((await bot(BUY, { env: DEMO, ticket: 'x' })).code, 401);
  assert.equal((await bot(BUY, { env: {} })).code, 503);
});
test('bot ticket: real money still needs SIGNAL_DRY_RUN=false on top of both live switches', async () => {
  const r = await bot({ ...BUY, sizeUsd: 100 }, { env: LIVE });
  assert.equal(r.body.dryRun, true); assert.equal(orders(r), 0);
  const demoDry = await bot(BUY, { env: { ...DEMO, SIGNAL_DRY_RUN: 'true' } });
  assert.equal(demoDry.body.dryRun, true); assert.equal(orders(demoDry), 0);
});
test('bot ticket: check reads the account and places nothing; the plain secret cannot use it', async () => {
  const r = await bot({ action: 'check' }, { env: DEMO });
  assert.deepEqual(r.body, { ok: true, testnet: true, dryRun: false, wallet: 1000, available: 1000, oneWay: true, settings: { BTCUSDT: { leverage: null, marginType: null } }, open: [] }); assert.equal(r.client.calls.length, 0);
  assert.equal((await run({ secret: 'sig', action: 'check' })).code, 400);
});
test('bot ticket: cross margin, leverage and margin size go through; the loss at the stop stays within 2% of the wallet', async () => {
  const m = { symbol: 'BTC', action: 'buy', sl: 49500, tp: 52000, marginUsd: 100, leverage: 20, marginType: 'CROSSED' };
  const r = await bot(m, { env: DEMO }); assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.ok(r.client.calls.some(c => c[0] === 'margin' && c[2] === 'CROSSED')); assert.equal(r.body.leverage, 20);
  assert.equal(r.client.calls.find(c => c[0] === 'market')[3], 0.04); // $100 x 20 = $2000
  const big = await bot({ ...m, leverage: 125 }, { env: DEMO }); assert.equal(big.code, 200, JSON.stringify(big.body));
  assert.equal(big.client.calls.find(c => c[0] === 'market')[3], 0.04); // $12,500 would lose $125 of a $1000 wallet: cut to $20
});
test('entry: a leftover stop that blocks the margin mode is cleared once', async () => {
  const client = mockClient(), real = client.setMarginType; let n = 0, cleared = 0;
  client.setMarginType = async (...a) => { if (!n++) throw Object.assign(new Error('open orders exist'), { code: -4047 }); return real(...a); };
  client.cancelAllAlgos = async () => { cleared++; };
  assert.equal((await bot({ ...BUY, marginType: 'CROSSED' }, { env: DEMO, client })).code, 200); assert.equal(cleared, 1);
});
test('bot ticket: maxRiskPct lowers the loss at the stop on the real order, and can never raise it', async () => {
  const lossPct = async maxRiskPct => { const client = mockClient(), r = await bot({ symbol: 'BTC', action: 'buy', sl: 49000, tp: 54000, marginUsd: 1000, leverage: 5, maxRiskPct }, { env: { ...DEMO, MAX_NOTIONAL_USD: '1000000' }, client });
    assert.equal(r.code, 200, JSON.stringify(r.body)); const wallet = +(await client.balances()).find(b => b.asset === 'USDT').balance; return client.calls.find(c => c[0] === 'market')[3] * 1000 / wallet * 100; };
  const one = await lossPct(1), two = await lossPct(2), none = await lossPct(undefined), five = await lossPct(5);
  assert.ok(one > 0.8 && one <= 1, String(one)); assert.ok(two > 1.8 && two <= 2, String(two)); assert.equal(none, two); assert.equal(five, two);
});
test('bot ticket: the owner\'s own risk settings size the order on Demo only, up to 20% of the wallet', async () => {
  const sig = (rules, x = {}) => ({ symbol: 'BTC', action: 'buy', sl: 49000, tp: 54000, marginUsd: 40, leverage: 50, marginType: 'CROSSED', maxRiskPct: 2, rules, ...x }), qty = r => r.client.calls.find(c => c[0] === 'market')[3];
  const demo = async (rules, marginUsd = 40) => { const r = await bot(sig(rules, { marginUsd }), { env: DEMO }); assert.equal(r.code, 200, JSON.stringify(r.body)); return qty(r); };
  assert.equal(await demo({ lossUsd: 40 }), 0.04); assert.equal(await demo({ lossPct: 5 }), 0.05); // $1,000 wallet, stop $1,000 away
  assert.equal(await demo({ lossUsd: 900 }, 400), 0.2); assert.equal(await demo({ lossPct: 80 }, 400), 0.2); assert.equal(await demo({ dayPct: 0 }), 0.02); assert.equal(await demo('x'), 0.02);
  assert.equal(await demo({ lossUsd: 900 }), 0.06); // the price came close to the stop: never more than 1.5 times the bot's own position ($2,000)
  assert.equal(await demo({ lossUsd: 900, noExtra: true }), 0.04); // the trial: never more than the bot's own position
  const live = await bot(sig({ lossUsd: 40, dayPct: 0 }), { env: { ...LIVE, SIGNAL_DRY_RUN: 'false', MAX_NOTIONAL_USD: '1000000' } }); assert.equal(live.code, 200, JSON.stringify(live.body)); assert.equal(qty(live), 0.02);
  const web = await run({ secret: 'sig', ...sig({ lossUsd: 40 }) }, { env: { BINANCE_DEMO_API_KEY: 'k', BINANCE_DEMO_API_SECRET: 's', SIGNAL_DRY_RUN: 'false' } }); assert.equal(web.code, 200, JSON.stringify(web.body)); assert.equal(qty(web), 0.02); // only the bot's ticket can ask for it
});
test('bot ticket: own loss stops replace 3% a day and 6% a week on Demo, never with real money', async () => {
  const go = (rules, n, each, env = DEMO) => { const client = mockClient(); client.income = async () => ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'].slice(0, n).map((symbol, i) => ({ symbol, incomeType: 'REALIZED_PNL', asset: 'USDT', income: String(-each), time: Date.now(), tradeId: String(i) }));
    return bot({ symbol: 'BTC', action: 'buy', sl: 49000, tp: 54000, marginUsd: 40, leverage: 50, marginType: 'CROSSED', rules }, { env, client }); };
  const own = { lossUsd: 40, dayLosses: 3, dayPct: 0, weekPct: 20 }; assert.equal((await go(own, 2, 40)).code, 200); // 7% down, but only two losses
  const three = await go(own, 3, 40); assert.equal(three.code, 423); assert.equal(three.body.risk, 'daily'); assert.equal(orders(three), 0);
  assert.equal((await go(own, 2, 150)).body.risk, 'weekly'); assert.equal((await go({ ...own, weekPct: 0 }, 2, 150)).code, 200); assert.equal((await go({ dayPct: 10 }, 2, 40)).body.risk, 'weekly');
  assert.equal((await go(undefined, 2, 40)).body.risk, 'daily'); assert.equal((await go(own, 2, 40, { ...LIVE, SIGNAL_DRY_RUN: 'false' })).body.risk, 'daily');
});
test('the one-month try is refused with real money and sized in dollars on Demo, whatever the day lost so far', async () => {
  const sig = { symbol: 'BTC', action: 'buy', sl: 49000, tp: 54000, marginUsd: 40, leverage: 125, marginType: 'CROSSED', goal: true, rules: { lossUsd: 100, dayPct: 0, weekPct: 0 } }, client = mockClient();
  client.income = async () => [{ symbol: 'ETHUSDT', incomeType: 'REALIZED_PNL', asset: 'USDT', income: '-150', time: Date.now(), tradeId: '1' }];
  const demo = await bot(sig, { env: { ...DEMO }, client }); assert.equal(demo.code, 200, JSON.stringify(demo.body)); assert.equal(demo.client.calls.find(c => c[0] === 'market')[3], 0.1);
  const live = await bot(sig, { env: { ...LIVE, SIGNAL_DRY_RUN: 'false' } }); assert.equal(live.code, 403); assert.equal(orders(live), 0);
});
test('tpPart: the target closes only half, the stop holds the whole coin, and an old part target is cleared first', async () => {
  const client = mockClient(); client.conditionalQty = async (s, side, type, px, q) => { client.calls.push(['part', s, side, type, px, q]); return { algoId: 9 }; }; client.cancelAlgo = async id => { client.calls.push(['cancel', id]); };
  client.openAlgos = async () => [{ algoId: 5, orderType: 'TAKE_PROFIT_MARKET', reduceOnly: true, closePosition: false }, { algoId: 6, orderType: 'TAKE_PROFIT_MARKET', reduceOnly: true, closePosition: true }];
  const r = await bot({ symbol: 'BTC', action: 'buy', sl: 49000, tp: 54000, tpPart: 50, marginUsd: 40, leverage: 125, marginType: 'CROSSED', rules: { lossUsd: 100 } }, { env: DEMO, client }); assert.equal(r.code, 200, JSON.stringify(r.body));
  const k = r.client.calls; assert.deepEqual(k.filter(c => c[0] === 'cancel'), [['cancel', 5]]); assert.deepEqual(k.find(c => c[0] === 'part'), ['part', 'BTCUSDT', 'SELL', 'TAKE_PROFIT_MARKET', 54000, 0.05]); assert.deepEqual(k.filter(c => c[0] === 'cond').map(c => c[3]), ['STOP_MARKET']);
});
test('fills of the slow trend coins are read only when they traded or are open', async () => {
  const { firstFills, moreFills } = require('../lib/risk'), asked = [], c = { userTrades: async s => { asked.push(s); return [{ symbol: s }]; } }, all = require('../lib/config').config({}).symbols;
  await firstFills(c, all); assert.equal(asked.length, 5); asked.length = 0;
  const got = await moreFills(c, all, [{ symbol: 'BNBUSDT' }, { symbol: 'BTCUSDT' }], [{ symbol: 'ADAUSDT', positionAmt: '5' }, { symbol: 'LTCUSDT', positionAmt: '0' }]); assert.deepEqual(asked, ['BNBUSDT', 'ADAUSDT']); assert.equal(got.length, 2);
});
