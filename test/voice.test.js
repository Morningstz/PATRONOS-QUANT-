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
  const size = +/SIZE = (\d+)/.exec(fs.readFileSync(p('public/vendor/voice-1/worker.js'), 'utf8'))[1]; assert.equal(fs.statSync(p('public/vendor/voice-1/voice.onnx')).size, size);
});
