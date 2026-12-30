// Portfolio scan: a misread screenshot or a wrong exit line would make somebody sell at the wrong price.
const test = require('node:test'), assert = require('node:assert'); const P = import('../folio/parse.mjs'), E = import('../folio/engine.mjs');
const px = { BTC: 48000, ETH: 1800, SOL: 90, XRP: 1.2, DOGE: .1, GAS: 3, ME: 1 }, idr = 18500, near = (a, b, m) => assert.ok(Math.abs(a / b - 1) < 1e-3, `${m || ''} ${a} vs ${b}`);
test('numbers in both notations', async () => { const { toNum, decimals } = await P;
  for (const [s, f, v] of [['1,234.56', 'en', 1234.56], ['1.234,56', 'id', 1234.56], ['0,0123', 'en', .0123], ['1,234', 'en', 1234], ['1.234', 'id', 1234], ['1.234', 'en', 1.234], ['Rp1.234.567', 'en', 1234567], ['−12.5', 'en', -12.5], ['1.2K', 'en', 1200], ['0.123', 'id', .123], ['88,123.4', 'en', 88123.4]]) assert.equal(toNum(s, f), v, s);
  assert.equal(decimals('BTC 0,0123 1.234,56'), 'id'); assert.equal(decimals('BTC 0.0123 1,234.56'), 'en'); });
test('spot wallet screenshot: amount checked against value, average price, cash', async () => { const { fromText, cashUsd } = await P;
  const r = fromText("Est. Total Value (USD)\n$2,512.40\nToday's PNL +$12.30 (+0.49%)\nCoin Amount\nBTC 0.02500000\nBitcoin $1,203.10\nAverage Cost $41,200.00\nToday's PNL +$5.10 (+0.4%)\nETH 0.50000000\nEthereum $899.00\nAverage Cost $2,100.50\nUSDT 410.30000000\nTetherUS $410.30", px, idr);
  assert.deepEqual(r.map(x => [x.coin, x.side, x.qty, x.avg, x.check]), [['BTC', 'spot', .025, 41200, false], ['ETH', 'spot', .5, 2100.5, false], ['USDT', 'cash', 410.3, null, false]]); assert.equal(cashUsd(r, idr), 410.3); });
test('Indonesian notation with rupiah values', async () => { const { fromText } = await P;
  const r = fromText('BTC 0,01250000\nBitcoin Rp11.100.000\nHarga rata-rata Rp740.000.000\nSOL 2,5\nSolana ≈ Rp4.162.500', px, idr); assert.deepEqual(r.map(x => [x.coin, x.qty, x.check]), [['BTC', .0125, false], ['SOL', 2.5, false]]); near(r[0].avg, 40000); });
test('futures position screenshot, size in USDT', async () => { const { fromText } = await P;
  const r = fromText('BTCUSDT Perp Cross 125x\nLong\nUnrealized PNL (USDT) ROI\n+125.00 +62.50%\nSize (USDT) Margin (USDT) Margin Ratio\n24,000.0 192.00 1.55%\nEntry Price (USDT) Mark Price (USDT) Lig. Price (USDT)\n47,750.0 48,000.0 41,300.5\nETHUSDT Perp Isolated 20x\nShort\nSize (ETH) Margin (USDT) Margin Ratio\n2.000 180.00 5.1%\nEntry Price (USDT) Mark Price (USDT) Liq. Price (USDT)\n1,850.00 1,800.00 1,930.00', px, idr);
  assert.equal(r.length, 2); near(r[0].qty, .5); assert.deepEqual([r[0].side, r[0].avg, r[0].lev, r[0].liq, r[0].margin], ['long', 47750, 125, 41300.5, 192]); assert.deepEqual([r[1].side, r[1].qty, r[1].avg, r[1].lev, r[1].liq], ['short', 2, 1850, 20, 1930]); });
test('screen words are not coins, unclear rows are marked', async () => { const { fromText } = await P;
  assert.equal(fromText('ALL PNL ROI\nTotal 100', px, idr).length, 0); const [x] = fromText('SOL\n12.5', px, idr); assert.equal(x.qty, 12.5); assert.equal(x.check, true); });
test('CSV: balances, positions, trades, account changes', async () => { const { fromCsv } = await P;
  assert.deepEqual(fromCsv('Coin,Total,Avg Price\nBTC,0.5,"41,000.00"\nUSDT,100,\nABCXYZ,5,1', px, idr).rows.map(x => [x.coin, x.side, x.qty, x.avg]), [['BTC', 'spot', .5, 41000], ['USDT', 'cash', 100, null]]);
  assert.deepEqual(fromCsv('Aset;Jumlah;Harga beli\nETH;1,5;1.750,25', px, idr).rows.map(x => [x.coin, x.qty, x.avg]), [['ETH', 1.5, 1750.25]]);
  const t = fromCsv('Date(UTC),Pair,Side,Price,Executed,Amount,Fee\n2026-01-01,BTCUSDT,BUY,40000,1.0BTC,40000USDT,0\n2026-02-01,BTCUSDT,BUY,50000,1.0BTC,50000USDT,0\n2026-03-01,BTCUSDT,SELL,60000,1.0BTC,60000USDT,0', px, idr); assert.equal(t.kind, 'trades'); assert.deepEqual([t.rows[0].qty, t.rows[0].avg], [1, 45000]);
  assert.equal(fromCsv('User_ID,UTC_Time,Account,Operation,Coin,Change,Remark\n1,x,Spot,Buy,SOL,3,\n1,x,Spot,Sell,SOL,-1,', px, idr).rows[0].qty, 2);
  assert.deepEqual(fromCsv('Symbol,Side,Size,Entry Price,Leverage,Liq Price\nBTCUSDT,Short,0.1,50000,10,54000', px, idr).rows.map(x => [x.coin, x.side, x.lev, x.liq]), [['BTC', 'short', 10, 54000]]);
  assert.equal(fromCsv('hello\nworld', px, idr).kind, null); });
const mk = f => Array.from({ length: 700 }, (_, i) => { const c = f(i); return { t: i * 864e5, o: c, h: c * 1.01, l: c * .99, c }; });
test('exit line uses only closed days and sits under the last 19 closes; the rule is out after a new 20-day low', async () => { const { plan, RULES } = await E;
  const up = mk(i => 100 + i), p = plan(up); assert.equal(p.state, 'in'); assert.equal(p.exit, up[700 - 19].c); assert.equal(p.back, up[699].c);
  // a next close exactly at the line ends the trend, just above does not
  for (const [d, on] of [[0, false], [.01, true]]) { const x = [...up, { t: 700 * 864e5, o: p.exit, h: 900, l: 1, c: p.exit + d }]; assert.equal(plan(x).state === 'in', on); }
  assert.equal(plan(mk(i => 1000 - i)).state, 'out'); assert.equal(plan(up.slice(0, 30)), null); });
test('no look-ahead: a signal is traded at the next open, fees are paid', async () => { const { run, RULES } = await E;
  const cs = mk(i => 100 + i); near(run(cs, 'hold').ret, (cs[699].c / cs[100].o) * .999 - 1); const a = run(cs, 'breakout', 100, 400), b = run(cs.map((c, i) => i > 400 ? { ...c, c: 1, o: 1 } : c), 'breakout', 100, 400); assert.equal(a.ret, b.ret); });
test('scan: weights, cash, futures value is margin plus result, liquidation before the exit line', async () => { const { scan, compare } = await E;
  const D = { BTC: mk(i => 100 + i), ETH: mk(i => 1000 - i) }, s = scan([{ coin: 'BTC', side: 'spot', qty: 1, avg: 500 }, { coin: 'BTC', side: 'long', qty: 1, avg: 790, lev: 100, liq: 785 }, { coin: 'ETH', side: 'spot', qty: 1, avg: 400 }, { coin: 'NOPE', side: 'spot', qty: 1 }], { BTC: 800, ETH: 300 }, D, 100);
  near(s.total, 800 + 17.9 + 300 + 100); near(s.rows.reduce((a, r) => a + r.weight, 0) + s.cashPct, 1); assert.deepEqual(s.unknown, ['NOPE']); assert.equal(s.danger.length, 1); assert.equal(s.danger[0].side, 'long'); assert.deepEqual(s.weak.map(r => r.coin), ['ETH']); near(s.pnl, 300 + 10 - 100);
  const big = scan([{ coin: 'BTC', side: 'long', qty: 1, avg: 800, lev: 125 }], { BTC: 800 }, D); assert.equal(big.danger.length, 1); assert.ok(big.rows[0].tooBig);
  const c = compare(s.rows, D); assert.ok(c.rules.breakout.dd < c.rules.hold.dd + 1e-9); assert.equal(c.t.length, c.rules.hold.curve.length); });
