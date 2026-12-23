# Gold that trades more often

Every rule trades only with the 4h trend (EMA 20/50/200 stacked). PAXG Sep 2020 to 10 Dec 2025, XAUUSDT 11 Dec 2025 on. 0.10% cost per round trip, real funding on XAUUSDT.

## Chosen: 2h range breakout, live, stop 2 ATR, target 3R

- PAXG: 257 trades, 33% won, +48.0R, max drawdown 17R; long +73.2R, short -25.2R. Per year: 2020 -6.4, 2021 -2.1, 2022 -4.0, 2023 +4.6, 2024 +13.5, 2025 +42.4.
- XAUUSDT, the bot's own code: 69 trades in 11 months, 42% won, +36.4R, max drawdown 6R; long +9.8R, short +26.6R. With $100 x 20 the middle loss is $19, the middle win $54.
- Average per trade, 95% range: PAXG -0.05 to 0.42R, XAUUSDT 0.05 to 1.01R.
- 45 nearby settings (10 to 30 candles, stop 1.5 to 2.5 ATR, target 2 to 4R): 31 made money on PAXG, 45 on XAUUSDT.
- The rule was picked with both sets in view, out of about 300 variants, so neither set is a clean out-of-sample test. Expect less than these numbers.

## Rules compared, best total first

| Rule | Chart | Stop / target | PAXG a month | Win | Total R | Max DD | XAUUSDT a month | Win | Total R | Max DD |
|---|---|---|---|---|---|---|---|---|---|---|
| 20-candle breakout, live | 2h | 2 ATR / 3R | 4.2 | 33% | +48.0 | 17 | 6.8 | 43% | +42.0 | 6 |
| 20-candle breakout, at the candle close | 2h | 2 ATR / 3R | 3.9 | 32% | +38.5 | 18 | 5.7 | 44% | +36.6 | 7 |
| 20-candle breakout, at the candle close | 2h | 1.5 ATR / 2R | 5.6 | 41% | +19.3 | 30 | 9.4 | 49% | +34.1 | 7 |
| 20-candle breakout, live | 4h | 2 ATR / 3R | 2.6 | 32% | +30.0 | 21 | 3.7 | 41% | +22.2 | 5 |
| EMA 20 pullback | 4h | 2 ATR / 3R | 1.9 | 31% | +16.6 | 19 | 2.7 | 48% | +27.8 | 3 |
| 20-candle breakout, at the candle close | 2h | 2 ATR / 2R | 4.6 | 38% | +5.5 | 31 | 7.9 | 50% | +32.3 | 7 |
| 20-candle breakout, live | 2h | 2 ATR / 2R | 5.4 | 39% | +7.0 | 40 | 9.3 | 47% | +30.4 | 7 |
| EMA 20 pullback | 4h | 2 ATR / 2R | 2.6 | 41% | +21.7 | 14 | 3.6 | 46% | +14.5 | 4 |
| 20-candle breakout, at the candle close | 4h | 2 ATR / 3R | 2.3 | 31% | +19.8 | 18 | 3.3 | 39% | +16.3 | 5 |
| EMA 20 pullback | 4h | 1.5 ATR / 2R | 4.5 | 40% | +20.3 | 17 | 4.7 | 43% | +12.8 | 6 |
| 20-candle breakout, live | 4h | 1.5 ATR / 2R | 4.6 | 39% | +12.5 | 24 | 6.1 | 46% | +17.2 | 6 |
| 20-candle breakout, live | 2h | 1.5 ATR / 2R | 7.2 | 39% | -1.5 | 47 | 10.8 | 47% | +30.6 | 13 |
| RSI 40/60 dip | 2h | 2 ATR / 3R | 2.8 | 30% | +15.4 | 16 | 3.2 | 34% | +10.7 | 3 |
| 20-candle breakout, live | 4h | 2 ATR / 2R | 3.7 | 39% | +13.9 | 21 | 5.1 | 41% | +8.1 | 6 |
| EMA 20 pullback | 2h | 2 ATR / 3R | 4.3 | 28% | +1.9 | 23 | 6.3 | 35% | +19.9 | 8 |
| 20-candle breakout, at the candle close | 4h | 2 ATR / 2R | 3.0 | 38% | +8.8 | 26 | 4.9 | 43% | +10.9 | 5 |
| 20-candle breakout, live | 1h | 2 ATR / 3R | 7.3 | 28% | -32.9 | 70 | 9.4 | 43% | +52.4 | 7 |
| 20-candle breakout, at the candle close | 4h | 1.5 ATR / 2R | 3.8 | 39% | +7.8 | 23 | 5.7 | 42% | +10.0 | 6 |
| RSI 40/60 dip | 4h | 2 ATR / 3R | 1.1 | 28% | +3.1 | 12 | 1.0 | 45% | +9.0 | 4 |
| EMA 20 pullback | 2h | 2 ATR / 2R | 5.9 | 38% | +6.5 | 27 | 7.4 | 38% | +4.0 | 10 |
| RSI 40/60 dip | 4h | 2 ATR / 2R | 1.2 | 38% | +3.5 | 12 | 1.1 | 50% | +5.9 | 4 |
| RSI 40/60 dip | 4h | 1.5 ATR / 2R | 1.3 | 39% | +4.4 | 13 | 1.2 | 46% | +4.5 | 4 |
| 20-candle breakout, live | 1h | 2 ATR / 2R | 8.7 | 37% | -43.3 | 72 | 12.8 | 49% | +42.2 | 6 |
| 20-candle breakout, at the candle close | 1h | 2 ATR / 2R | 7.9 | 37% | -36.9 | 65 | 11.1 | 47% | +34.1 | 10 |
| 20-candle breakout, at the candle close | 1h | 2 ATR / 3R | 6.4 | 27% | -41.8 | 77 | 8.0 | 38% | +34.5 | 6 |
| RSI 40/60 dip | 2h | 2 ATR / 2R | 3.1 | 34% | -17.3 | 26 | 3.6 | 41% | +6.1 | 4 |
| EMA 20 pullback | 1h | 2 ATR / 3R | 6.3 | 28% | -21.8 | 44 | 11.0 | 29% | +1.8 | 16 |
| RSI 40/60 dip | 1h | 2 ATR / 3R | 5.5 | 25% | -49.7 | 54 | 6.9 | 31% | +8.7 | 9 |
| EMA 20 pullback | 2h | 1.5 ATR / 2R | 8.8 | 34% | -71.7 | 74 | 10.3 | 37% | -2.5 | 15 |
| RSI 40/60 dip | 2h | 1.5 ATR / 2R | 4.0 | 30% | -68.2 | 69 | 4.7 | 33% | -6.5 | 13 |
| RSI 40/60 dip | 1h | 2 ATR / 2R | 6.9 | 32% | -83.3 | 84 | 8.6 | 38% | +2.7 | 10 |
| 20-candle breakout, at the candle close | 1h | 1.5 ATR / 2R | 8.7 | 35% | -81.5 | 99 | 13.2 | 40% | -1.8 | 15 |
| EMA 20 pullback | 1h | 2 ATR / 2R | 8.8 | 34% | -85.8 | 95 | 14.3 | 34% | -16.9 | 27 |
| 20-candle breakout, live | 1h | 1.5 ATR / 2R | 10.1 | 34% | -133.5 | 139 | 16.7 | 44% | +22.8 | 15 |
| 20-candle breakout, at the candle close | 30m | 2 ATR / 3R | 9.8 | 25% | -141.6 | 158 | 14.9 | 34% | +29.6 | 14 |
| RSI 40/60 dip | 30m | 2 ATR / 3R | 10.7 | 25% | -134.8 | 148 | 14.1 | 27% | -9.8 | 29 |
| RSI 40/60 dip | 1h | 1.5 ATR / 2R | 8.9 | 32% | -134.0 | 135 | 9.4 | 35% | -12.0 | 17 |
| EMA 20 pullback | 30m | 2 ATR / 3R | 11.0 | 24% | -157.4 | 164 | 18.6 | 30% | +4.8 | 34 |
| 20-candle breakout, at the candle close | 30m | 2 ATR / 2R | 11.7 | 33% | -172.7 | 182 | 19.6 | 42% | +13.1 | 16 |
| RSI 40/60 dip | 30m | 2 ATR / 2R | 12.9 | 34% | -156.6 | 161 | 15.4 | 33% | -30.4 | 37 |
| 20-candle breakout, at the candle close | 30m | 1.5 ATR / 2R | 10.5 | 29% | -244.6 | 245 | 20.7 | 39% | -10.0 | 24 |
| RSI 40/60 dip | 30m | 1.5 ATR / 2R | 13.3 | 32% | -230.6 | 231 | 17.3 | 34% | -37.6 | 41 |
| EMA 20 pullback | 30m | 2 ATR / 2R | 15.1 | 31% | -253.7 | 254 | 21.6 | 36% | -20.9 | 31 |
| RSI 40/60 dip | 15m | 2 ATR / 3R | 14.0 | 24% | -259.5 | 261 | 21.9 | 28% | -29.2 | 34 |
| RSI 40/60 dip | 15m | 2 ATR / 2R | 16.9 | 33% | -257.6 | 258 | 24.5 | 35% | -51.5 | 54 |
| EMA 20 pullback | 1h | 1.5 ATR / 2R | 14.8 | 30% | -281.7 | 282 | 16.7 | 34% | -32.6 | 40 |
| 20-candle breakout, at the candle close | 15m | 1.5 ATR / 2R | 10.6 | 28% | -276.9 | 288 | 23.8 | 35% | -49.5 | 72 |
| RSI 40/60 dip | 15m | 1.5 ATR / 2R | 13.7 | 31% | -290.0 | 292 | 20.2 | 36% | -39.7 | 42 |
| 20-candle breakout, at the candle close | 15m | 2 ATR / 3R | 13.0 | 21% | -329.9 | 331 | 24.8 | 29% | -22.7 | 43 |
| 20-candle breakout, at the candle close | 15m | 2 ATR / 2R | 15.0 | 30% | -333.2 | 338 | 29.2 | 38% | -26.2 | 49 |
| EMA 20 pullback | 15m | 2 ATR / 3R | 19.5 | 22% | -454.5 | 456 | 27.4 | 26% | -50.6 | 72 |
| EMA 20 pullback | 30m | 1.5 ATR / 2R | 22.9 | 28% | -559.1 | 561 | 28.2 | 35% | -58.8 | 66 |
| EMA 20 pullback | 15m | 2 ATR / 2R | 25.2 | 30% | -549.3 | 550 | 35.2 | 34% | -78.2 | 88 |
| EMA 20 pullback | 15m | 1.5 ATR / 2R | 26.1 | 26% | -785.2 | 785 | 31.3 | 36% | -61.7 | 69 |
