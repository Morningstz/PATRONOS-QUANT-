'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), p = f => path.join(__dirname, '..', f);
const sayable = new Function('window', fs.readFileSync(p('lite/voice.js'), 'utf8') + ';return sayable;')({});
test('written news becomes words the voice can read', () => {
  assert.equal(sayable('Bitcoin holds $35,000 as $10.6 billion expiry nears'), 'Bitcoin holds 35,000 dollars as 10.6 billion dollars expiry nears');
  assert.equal(sayable('Theft at $13.6M, BTC near $47K, -1.2%'), 'Theft at 13.6 million dollars, Bitcoin near 47 thousand dollars, -1.2 percent');
  assert.equal(sayable('USD Core PCE m/m, 08:05.'), 'U S Core P C E month on month, 8 oh 5.');
  assert.equal(sayable('Open: ETH Long, 20:00'), "Open: Ethereum Long, 20 o'clock");
});
test('the voice files are complete and match the size the worker expects', () => {
  const size = +/SIZE = (\d+)/.exec(fs.readFileSync(p('public/vendor/voice-1/worker-2.js'), 'utf8'))[1]; assert.equal(fs.statSync(p('public/vendor/voice-1/voice.onnx')).size, size);
});
const aiLag = new Function('window', fs.readFileSync(p('lite/voice.js'), 'utf8') + ';return aiLag;')({});
test('speaking waits exactly as long as the phone needs to stay ahead', () => {
  const l = (...a) => a.map(([sec, ready]) => ({ sec, ready: !!ready }));
  assert.equal(aiLag(l([5, 1], [5, 1]), 2), 0); // all made: start now
  assert.equal(aiLag(l([10, 1], [5, 0]), 1), 0); // the next one is made while this one is heard
  assert.ok(Math.abs(aiLag(l([1, 1], [5, 0]), 1) - 3.8) < 1e-9); // five seconds of work, 1.2 seconds of cover
  assert.ok(aiLag(l([5, 0], [5, 0], [5, 0]), 1.5) > aiLag(l([5, 0], [5, 0], [5, 0]), 0.4));
});
test('every phrase that never changes has a ready-made file in both voices, and the briefing uses them', async () => {
  const READY = new Function('window', fs.readFileSync(p('lite/voice.js'), 'utf8') + ';return READY;')({}), { makeBrief, briefSpeech } = await import('../bot/brief.mjs');
  for (const v of ['jarvis', 'friday']) READY.forEach((_, i) => assert.ok(fs.statSync(p(`public/vendor/voice-1/ready/${v}-${i}.mp3`)).size > 3000));
  const now = Date.parse('2026-12-24T00:03:00Z'), iso = h => new Date(now + h * 36e5).toISOString(), S = briefSpeech(makeBrief({ now, tz: 'Asia/Jakarta', tickers: [{ symbol: 'BTCUSDT', lastPrice: '47012', priceChangePercent: '2' }], news: [{ t: 'Bitcoin ETF inflows rise', u: 'https://x.test/a', s: 'X', d: iso(-2) }, { t: 'Harga Bitcoin naik', u: 'https://x.test/b', s: 'CNBC Indonesia', d: iso(-1) }], cal: [{ t: 'GDP', c: 'USD', i: 'High', d: iso(5) }], trades: [], open: [] }), 'en');
  assert.deepEqual(S.filter(x => READY.includes(x.text)).map(x => x.k), ['hi', 'coin', 'news', 'ev', 'bot', 'bye']); assert.ok(!S.some(x => /Harga/.test(x.text)));
});
