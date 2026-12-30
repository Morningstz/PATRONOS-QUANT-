'use strict';
const test = require('node:test'), assert = require('node:assert');
const now = Date.parse('2026-12-24T00:03:00Z'), ago = h => new Date(now - h * 36e5).toISOString(), N = (t, h, u = 'https://x.test/a') => ({ t, u, s: 'X', d: ago(h) });
const load = () => import('../bot/brief.mjs');

test('headlines: market movers first, no features, no old ones, no repeats', async () => {
  const { pickNews } = await load();
  const r = pickNews([N('Five fun crypto gifts', 1), N('Bitcoin trades near $47K as US inflation fuels rate hike expectations', 7), N('Live updates: Bitcoin slips back to $47,000 as inflation data points to more rate hikes', 11),
    N('Bitcoin hack inflation', 1, 'https://x.test/magazine/a'), N('Bitcoin ETF record inflow', 40), N('Paribu wallet theft', 12), { t: 'Bitcoin', u: 'javascript:alert(1)', d: ago(1) }], now, 5);
  assert.deepEqual(r.map(x => x.t), ['Bitcoin trades near $47K as US inflation fuels rate hike expectations', 'Paribu wallet theft', 'Five fun crypto gifts']);
});
test('events: next 24 hours only, in time order', async () => {
  const { pickEvents } = await load(), e = (t, c, i, h) => ({ t, c, i, d: new Date(now + h * 36e5).toISOString() });
  assert.deepEqual(pickEvents([e('GDP', 'USD', 'High', 13), e('Ueda', 'JPY', 'High', 1), e('CPI', 'JPY', 'Medium', 2), e('Later', 'USD', 'High', 30), e('Past', 'USD', 'High', -2)], now).map(x => x.t), ['Ueda', 'GDP']);
});
test('notification: greeting, prices, headlines, bot; unread parts are left out, never shown as zero', async () => {
  const { makeBrief, briefPush, briefSpeech } = await load(), tz = 'Asia/Jakarta';
  const d = { news: [N('Bitcoin ETF inflows rise', 2)], cal: [], now, tz, tickers: [{ symbol: 'BTCUSDT', lastPrice: '47012.3', priceChangePercent: '-1.24' }], trades: [{ pnl: '-3.75', closed_at: ago(17) }, { pnl: 9, closed_at: ago(30) }], states: [{ symbol: 'ETH', state: { pos: { dir: 1, entry: 1528.85, sl: 1498 } } }, { symbol: 'BTC', state: {} }] };
  const p = briefPush(makeBrief(d), 'en');
  assert.equal(p.title, 'Good Morning, Sir');
  assert.equal(p.body, 'BTC $47,012 -1.2%\n• Bitcoin ETF inflows rise\nBot: 1 trade closed in 24 hours, 0 won, result -$3.75. Open: ETH Long');
  assert.ok(briefSpeech(makeBrief(d), 'id').some(x => x.lang === 'id' && /rugi 3,75 dolar/.test(x.text)));
  assert.equal(briefPush(makeBrief({ now, tz }), 'id').body, 'Berita belum bisa dimuat. Buka Patronos untuk mencoba lagi.');
});
test('due once a day at the chosen hour, up to 3 hours late, in the phone\'s own time zone', async () => {
  const { briefDue } = await load();
  assert.deepEqual(briefDue({}, undefined, now), { tz: 'Asia/Jakarta', day: '2026-12-24' });
  assert.equal(briefDue({}, '2026-12-24', now), null); assert.equal(briefDue({ brief: false }, undefined, now), null); assert.equal(briefDue({ briefH: 8 }, undefined, now), null);
  assert.equal(briefDue({}, undefined, now + 3 * 36e5), null); assert.ok(briefDue({}, undefined, now + 2 * 36e5)); assert.equal(briefDue({ tz: 'Nope/Bad' }, undefined, now).tz, 'Asia/Jakarta');
});
test('bot numbers from Binance: Futures and Spot after fees, and nothing when one of them could not be read', async () => {
  const { fromBinance, makeBrief, botLine } = await load(), tz = 'Asia/Jakarta';
  const fut = { ok: true, dryRun: false, open: [{ symbol: 'ETHUSDT', amt: -4.3, entry: 1528.85 }], closed: [{ symbol: 'ETHUSDT', time: now - 36e5, pnl: 12.5 }, { symbol: 'BTCUSDT', time: now - 30 * 36e5, pnl: 40 }] };
  const spot = { ok: true, dryRun: false, open: [{ symbol: 'SOLUSDT', qty: 9, entry: 59.7, sl: 58 }], closed: [{ symbol: 'SOLUSDT', time: now - 2 * 36e5, pnl: -2.25 }] };
  assert.equal(botLine(makeBrief({ now, tz, ...fromBinance(fut, spot) }), 'id'), '2 trade ditutup dalam 24 jam, 1 untung, hasil +$10.25. Terbuka: ETH Short, SOL Spot');
  for (const bad of [null, { ok: true, dryRun: true, open: [], closed: [] }, { ok: false, error: 'x' }, { ok: true, open: [] }]) { assert.equal(fromBinance(fut, bad), null); assert.equal(fromBinance(bad, spot), null); }
  assert.equal(botLine(makeBrief({ now, tz }), 'id'), '');
});
test('a bot that only trades on paper is marked as a simulation; a flat price is not "down 0.0"', async () => {
  const { makeBrief, botLine, briefSpeech } = await load(), b = makeBrief({ now, tz: 'Asia/Jakarta', trades: [], states: [], sim: true, tickers: [{ symbol: 'BTCUSDT', lastPrice: '47012', priceChangePercent: '-0.02' }] });
  assert.match(botLine(b, 'id'), /\(simulasi\)$/); assert.ok(briefSpeech(b, 'id').some(x => /Bitcoin hampir tidak berubah/.test(x.text)));
});
test('news topics: one subject per headline, Indonesian sources on their own', async () => {
  const { topicOf } = await load(), k = (t, s = 'X') => topicOf({ t, s });
  assert.deepEqual([k('Bitcoin exchange hacked for $5M'), k('SEC sues a Bitcoin fund'), k('Fed holds rates as Bitcoin slips'), k('Bitcoin near $47K'), k('Solana jumps'), k('Harga Bitcoin naik', 'CNBC Indonesia'), k('A quiet day')], ['safe', 'law', 'macro', 'btc', 'alt', 'id', 'more']);
});
