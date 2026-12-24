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
