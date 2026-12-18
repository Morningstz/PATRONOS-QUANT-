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
