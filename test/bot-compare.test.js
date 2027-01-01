'use strict';
// The table that puts the learning Breakout and the Day Trade Trial side by side counts Binance's closed trades, not the bots' own record.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../builder/trial.js'), 'utf8');
const part = src.slice(src.indexOf('const WK={at:0'), src.indexOf('/* Breakout (with its 4-hour trend) and the trial next to each other'));
const t0 = new Date(2027, 0, 1, 0, 0).getTime() - 3 * 36e5, H = 36e5;
async function table(rows, own) {
  const sb = { from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { t0, trades: own } }) }) }) };
  const make = new Function('T', 'SB', 'ACX', 'window', 'num0', 'Date', part + ';return weekCompare;');
  class D extends Date { constructor(...a) { super(...(a.length ? a : [t0 + 10 * H])); } static now() { return t0 + 10 * H; } }
  const f = make((id, en) => en, { TRIAL: { coins: ['BTC', 'ETH', 'SOL', 'XRP'] } }, () => ({ sb, user: { id: 'u' } }), { __demoClosed: () => rows }, v => String(Math.abs(Math.round(v))), D);
  f(); await new Promise(r => setTimeout(r, 5));
  return [...f().matchAll(/<tr><th scope="row">(.*?)<\/th>(.*?)<\/tr>/g)].map(m => [m[1], ...[...m[2].matchAll(/<td>(.*?)<\/td>/g)].map(x => x[1].replace(/<[^>]+>/g, ''))]);
}
const r = (sym, h, pnl) => ({ sym, t: t0 + h * H, pnl });
test('hand-closed trial trades count, Breakout coins go to Breakout, older trades and dust are left out', async () => {
  assert.deepEqual(await table([r('ETH', 9, 62.7), r('ETH', 4, -114.9), r('XRP', 1, 24.5), r('BTC', -2, 500), r('DOGE', 5, -40), r('SUI', 1, 20), r('ALGO', 2, -0.0001)], []),
    [['Breakout', '2', '50%', '−$40', '−$20'], ['Day Trade Trial', '3', '67%', '−$52', '−$28']]);
});
test('a trade that the Breakout record holds is Breakout\'s, also on a trial coin', async () => {
  const x = r('SOL', 6, 7);
  assert.deepEqual((await table([x], [{ c: 'SOL', t1: x.t }])).map(a => a[1]), ['1', '0']);
});
test('says that it is still reading when Binance has not answered', async () => assert.deepEqual(await table(null, []), []));
