'use strict';
/* /api/klines?symbol=BTCUSDT&interval=5m&days=30 — public Binance candles, paged server-side, for backtests and the learning job.
   Returns [[openTime, open, high, low, close, volume, takerBuyVolume], ...] oldest first (closed candles only). No keys involved. */
const { send } = require('../lib/http');

const MS = { '1m': 6e4, '3m': 18e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '1d': 864e5 };
const BASE = 'https://data-api.binance.vision/api/v3/klines';

async function pages(symbol, interval, bars, fetchImpl = globalThis.fetch) {
  let out = [], end = null;
  while (out.length < bars) {
    const r = await fetchImpl(`${BASE}?symbol=${symbol}&interval=${interval}&limit=1000${end ? '&endTime=' + end : ''}`);
    if (!r.ok) throw new Error(`Binance ${r.status}`);
    let k = await r.json();
    if (end == null) k = k.slice(0, -1); // drop the candle that is still forming
    if (!k.length) break;
    out = k.map(x => [x[0], +x[1], +x[2], +x[3], +x[4], +x[5], +x[9]]).concat(out);
    end = k[0][0] - 1;
    if (k.length < 900) break;
  }
  return out.slice(-bars);
}

async function handler(req, res, deps = {}) {
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  const u = new URL(req.url || '/', 'http://x');
  const symbol = String(u.searchParams.get('symbol') || '').toUpperCase();
  const interval = u.searchParams.get('interval') || '5m';
  const days = Math.max(1, Math.min(120, +u.searchParams.get('days') || 30));
  if (!/^[A-Z0-9]{2,15}USDT$/.test(symbol)) return send(res, 400, { error: 'symbol must look like BTCUSDT' });
  if (!MS[interval]) return send(res, 400, { error: `interval must be one of ${Object.keys(MS).join(', ')}` });
  const bars = Math.min(Math.round(days * 864e5 / MS[interval]), 60000);
  try { return send(res, 200, { symbol, interval, days, candles: await pages(symbol, interval, bars, deps.fetch) }); }
  catch (e) { return send(res, 502, { error: e.message }); }
}
module.exports = handler;
module.exports.pages = pages;
