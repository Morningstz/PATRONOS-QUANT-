'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
// Advisory forecast engine: runs on the bundled real candles with the shipped model.
const load = async () => { const E = await import('../advisory/engine.mjs'); const w = {}; new Function('window', fs.readFileSync(__dirname + '/../public/vendor/advisory-sample.js', 'utf8'))(w); const D = w.__advSample;
  const S = s => E.series(D[s].map((r, i) => ({ t: D.t0 + i * 36e5, o: r[0], h: r[1], l: r[2], c: r[3], v: r[4], tb: r[5] }))); return { E, S, model: JSON.parse(fs.readFileSync(__dirname + '/../advisory/model.json')) }; };
test('forecast bands are ordered, wider for 24h, and finite', async () => { const { E, S, model } = await load(), b = S('BTC');
  for (const s of ['BTC', 'ETH', 'SOL', 'XRP']) { const x = S(s), f = E.forecastAt(x, x.n - 1, b, b.n - 1, model), r = f.range;
    for (const h of [4, 24]) assert.ok(r[h].lo80 < r[h].lo50 && r[h].lo50 < f.px && f.px < r[h].hi50 && r[h].hi50 < r[h].hi80);
    assert.ok(r[24].hi80 > r[4].hi80); assert.ok(f.p > 0 && f.p < 1); assert.equal(f.lean, Math.abs(f.p - .5) < model.lean.min ? 0 : Math.sign(f.p - .5)); } });
test('a forecast never uses candles after its own bar', async () => { const { E, S, model } = await load(), b = S('BTC'), x = S('SOL'), i = 1000, cut = q => E.series(q.cs.slice(0, i + 1));
  assert.deepEqual(E.forecastAt(x, i, b, i, model), E.forecastAt(cut(x), i, cut(b), i, model)); });
test('too little history gives no forecast', async () => { const { E, S, model } = await load(), b = S('BTC'); assert.equal(E.forecastAt(b, 100, b, 100, model), null); });
test('break-even win rate includes fees', async () => { const { E } = await load(); assert.ok(Math.abs(E.breakEven(100, 99.5, 4).need - .228) < 1e-9); });
test('trade outcome: stop first when both are hit, missed when never filled', async () => { const { E } = await load(), r = { t: 0, side: 'long', entry: 100, sl: 99, tp: 104 }, c = (t, h, l) => ({ t, h, l });
  assert.equal(E.resolve([c(1, 101, 100), c(2, 104, 101)], r), 'win'); assert.equal(E.resolve([c(1, 101, 100), c(2, 105, 98)], r), 'loss');
  assert.equal(E.resolve([c(1, 104, 101)], r), 'missed'); assert.equal(E.resolve([c(1, 101, 100)], r), null); });
