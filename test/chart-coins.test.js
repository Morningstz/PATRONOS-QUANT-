const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
test('every coin of the slow trend can be shown on the top chart, and none of them joins the engine coins', async () => {
  const { TREND } = await import('../bot/spec.mjs'), h = fs.readFileSync(__dirname + '/../public/index.html', 'utf8');
  const list = re => h.match(re)[1].replace(/'/g, '').split(',');
  const x = list(/const XCOINS=\[([^\]]+)\]/), syms = list(/const SYMS=\[([^\]]+)\]/);
  assert.deepEqual([...x].sort(), [...TREND.coins].sort());
  assert.ok(!x.some(s => syms.includes(s)));
});
