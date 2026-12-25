'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../onboard/trade-chart.js'), 'utf8').split('shotDraw=')[0], { range } = new Function('window', src + ';return tradeChart;')({});

test('best and worst moment: only what happened while the position was open', () => {
  const c = (t, h, l) => ({ t, h, l }), x = { ms: 10, dir: -1, entry: 100, exit: 104, openT: 15, closeT: 45, c: [c(10, 150, 50), c(20, 102, 97), c(30, 106, 101), c(40, 200, 90)] };
  assert.deepEqual(range(x, 2), { good: 97, bad: 106, best: 6, worst: -12 });
  assert.deepEqual(range({ ...x, c: [] }, 2), { good: 100, bad: 104, best: -0 + 0, worst: -8 });
  assert.equal(range({ ...x, openT: null }, 2), null);
});
