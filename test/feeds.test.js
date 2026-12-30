'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { mapCalendar } = require('../api/calendar');
const { parseRss } = require('../api/news');

test('calendar maps to the desk shape used by the event guard', () => {
  const out = mapCalendar([{ title: 'CPI m/m', country: 'USD', date: '2026-12-18T08:30:00-05:00', impact: 'High', forecast: '0.3%', previous: '0.2%' }, { title: 'x' }]);
  assert.deepEqual(out, [{ t: 'CPI m/m', c: 'USD', d: '2026-12-18T08:30:00-05:00', i: 'High', f: '0.3%', p: '0.2%' }]);
});

test('rss parser handles CDATA', () => {
  const xml = '<rss><channel><item><title><![CDATA[Bitcoin rallies &amp; more]]></title><link>https://x.test/a</link><pubDate>Fri, 18 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>';
  assert.deepEqual(parseRss(xml, 'X'), [{ t: 'Bitcoin rallies & more', u: 'https://x.test/a', s: 'X', d: '2026-12-18T10:00:00.000Z' }]);
});

test('calendar: a busy source gets the last good copy, never older than a day', async () => {
  const handler = require('../api/calendar'), rows = [{ title: 'CPI', country: 'USD', date: '2026-12-24T08:30:00-05:00', impact: 'High' }], t0 = Date.now();
  const call = async (res, now) => { const o = { h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.body = JSON.parse(b); } }; await handler({}, o, { fetch: async () => res, now: () => now }); return o; };
  const ok = { ok: true, json: async () => rows }, busy = { ok: false, status: 429 };
  assert.equal((await call(busy, t0)).statusCode, 502);
  const good = await call(ok, t0); assert.equal(good.statusCode, 200); assert.match(good.h['cache-control'], /stale-while-revalidate/);
  const kept = await call(busy, t0 + 36e5); assert.equal(kept.statusCode, 200); assert.deepEqual(kept.body, good.body);
  assert.equal((await call(busy, t0 + 25 * 36e5)).statusCode, 502);
});

test('demo candles: &demo=1 asks Binance Demo only, never the live exchange', async () => {
  const h = require('../api/klines'), asked = [], res = { setHeader() {}, writeHead(c) { this.statusCode = c; }, end(b) { this.body = b; } };
  await h({ method: 'GET', url: '/api/klines?market=futures&raw=1&demo=1&symbol=ETHUSDT&interval=5m&limit=10' }, res, { fetch: async u => { asked.push(u); return { ok: true, json: async () => [[1]] }; } });
  assert.equal(asked.length, 1); assert.match(asked[0], /^https:\/\/demo-fapi\.binance\.com\/fapi\/v1\/klines\?symbol=ETHUSDT/);
});

test('news: a feed that refuses the first name is asked under the second, a dead feed is skipped', async () => {
  const h = require('../api/news'), day = new Date().toUTCString(), item = t => `<item><title>${t}</title><link>https://x.test/${t}</link><pubDate>${day}</pubDate></item>`, res = { h: {}, setHeader(k, v) { this.h[k] = v; }, end(b) { this.body = JSON.parse(b); } };
  await h({}, res, { fetch: async (u, o) => { if (/coindesk/.test(u)) return { ok: true, text: async () => item('A') }; if (/theblock/.test(u)) return /Mozilla/.test(o.headers['user-agent']) ? { ok: true, text: async () => item('B') } : { ok: false }; throw new Error('down'); } });
  assert.deepEqual(res.body.map(x => x.s).sort(), ['CoinDesk', 'The Block']);
});
