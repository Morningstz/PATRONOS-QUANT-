'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { createClient, cidFrom } = require('../lib/binance');
const { createSpotClient } = require('../lib/spot');

const cfg = { base: 'https://fapi.test', key: 'k', secret: 's', spot: { base: 'https://spot.test', key: 'k', secret: 's' } };
const resp = (status, j) => ({ ok: status < 400, status, text: async () => JSON.stringify(j) });

test('cidFrom: stable, Binance-valid, rejects junk', () => {
  const a = cidFrom('desk-1797784793051-abc'), b = cidFrom('desk-1797784793051-abc');
  assert.equal(a, b); assert.ok(a.length <= 36); assert.match(a, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(a, cidFrom('desk-1797784793051-abd'));
  assert.equal(cidFrom('x'), null); assert.equal(cidFrom('a b c d e f'), null); assert.equal(cidFrom(null), null);
});

test('futures: entry carries the client id once; the safety flatten does not', async () => {
  const posts = [];
  const c = createClient(cfg, async (url, o) => { if (o.method === 'POST') posts.push(new URL(url).searchParams); return resp(200, { orderId: 1, executedQty: '1', avgPrice: '100' }); });
  c.useCid('pq_X');
  await c.market('BTCUSDT', 'BUY', 1, false);
  await c.market('BTCUSDT', 'SELL', 1, true);
  await c.market('BTCUSDT', 'BUY', 1, false);
  assert.equal(posts[0].get('newClientOrderId'), 'pq_X');
  assert.equal(posts[1].get('newClientOrderId'), null);
  assert.equal(posts[2].get('newClientOrderId'), null);
});

test('futures: lost answer → order found by client id, not sent again', async () => {
  let posts = 0;
  const c = createClient(cfg, async (url, o) => {
    if (o.method === 'POST') { posts++; throw new TypeError('fetch failed'); }
    if (url.includes('origClientOrderId=pq_Y')) return resp(200, { orderId: 77, status: 'FILLED', executedQty: '1', avgPrice: '100' });
    return resp(404, {});
  });
  c.useCid('pq_Y');
  const o = await c.market('BTCUSDT', 'BUY', 1, false);
  assert.equal(o.orderId, 77); assert.equal(o.recovered, true); assert.equal(posts, 1);
});

test('futures: Binance -1007 (status unknown) and nothing found → error is raised', async () => {
  const c = createClient(cfg, async (url, o) => o.method === 'POST' ? resp(503, { code: -1007, msg: 'Timeout waiting for response' }) : resp(400, { code: -2013, msg: 'Order does not exist.' }));
  c.useCid('pq_Z');
  await assert.rejects(c.market('BTCUSDT', 'BUY', 1, false), /Timeout/);
});

test('futures: a plain rejection is not retried or looked up', async () => {
  let gets = 0;
  const c = createClient(cfg, async (url, o) => { if (o.method === 'GET') gets++; return resp(400, { code: -2019, msg: 'Margin is insufficient.' }); });
  c.useCid('pq_W');
  await assert.rejects(c.market('BTCUSDT', 'BUY', 1, false), /insufficient/);
  assert.equal(gets, 0);
});

test('/api/order: same clientId twice → second answer is the existing order, nothing placed', async () => {
  const handler = require('../api/order');
  let placed = 0;
  const known = new Set();
  const client = {
    orderByCid: async (s, cid) => known.has(cid) ? { orderId: 5, status: 'FILLED', executedQty: '0.01', avgPrice: '100000' } : null,
    useCid: cid => { client.cid = cid; },
  };
  const deps = { cfg: { configured: true, token: 't', testnet: true, symbols: ['BTCUSDT'] }, client };
  const req = () => ({ method: 'POST', headers: { 'x-exec-token': 't' }, body: { symbol: 'BTCUSDT', side: 'BUY', quantity: 0.01, clientId: 'desk-abc-123' } });
  const res = () => { const r = { headers: {}, setHeader(k, v) { r.headers[k] = v; }, end(b) { r.body = JSON.parse(b); } }; return r; };
  // first call: no order yet → the cid is armed for the entry (handle() itself is covered elsewhere; here it fails on the bare mock)
  const r1 = res(); await handler(req(), r1, deps);
  assert.equal(client.cid, cidFrom('desk-abc-123'));
  known.add(client.cid);
  const r2 = res(); await handler(req(), r2, deps);
  assert.equal(r2.statusCode, 200); assert.equal(r2.body.duplicate, true); assert.equal(r2.body.orderId, 5);
});

test('spot: entry uses the client id; lookup by id', async () => {
  const seen = [];
  const s = createSpotClient(cfg, async (url, o) => { seen.push([o.method, new URL(url)]); return resp(200, { orderId: 3, executedQty: '1', cummulativeQuoteQty: '100' }); });
  s.useCid('pq_S');
  await s.market('BTCUSDT', 'BUY', 1);
  assert.equal(seen[0][1].searchParams.get('newClientOrderId'), 'pq_S');
  await s.orderByCid('BTCUSDT', 'pq_S');
  assert.equal(seen[1][1].pathname, '/api/v3/order'); assert.equal(seen[1][1].searchParams.get('origClientOrderId'), 'pq_S');
});
