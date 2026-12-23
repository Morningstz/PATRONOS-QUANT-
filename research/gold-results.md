# Gold (XAUUSDT) for the 24/7 bot

Chosen on PAXG 2020-09-01 → 2025-12-10, checked on XAUUSDT futures 2025-12-11 → 2026-12-21. 0.10% cost per round trip; real funding on XAUUSDT. The first 250 candles only warm up the averages.

## Chosen: 4h trend pullback, long and short, 2 ATR stop, 3R target

| | Trades | Win | Total R | Max DD |
|---|---|---|---|---|
| PAXG, 5 years | 116 | 31% | +17.7 | 18 |
| PAXG long | 72 | 38% | +29.7 | 10 |
| PAXG short | 44 | 20% | -12.0 | 13 |
| XAUUSDT, 1 year | 29 | 48% | +27.7 | 3 |
| XAUUSDT long | 11 | 36% | +5.0 | 3 |
| XAUUSDT short | 18 | 56% | +22.7 | 2 |
| XAUUSDT, the bot's own code on 5m candles | 29 | 48% | +27.8 | 3 |

- PAXG per year: 2020 +0.5R, 2021 -13.6R, 2022 +7.9R, 2023 +1.6R, 2024 +15.4R, 2025 +5.8R.
- Average per trade, 95% range: PAXG -0.16 to 0.50R, XAUUSDT 0.25 to 1.68R. The PAXG range includes zero, so five years do not prove an edge.
- 45 nearby settings (EMA 10/30 to 30/80, stop 1.5 to 2.5 ATR, target 2 to 4R): 44 made money on PAXG, 44 on XAUUSDT.
- Bot code: longest losing streak 3; stop distance 0.9% to 4.0%, middle 1.5%.
- Ranked on PAXG alone, the long-only version came first. Both directions was preferred by judgement: gold rose through most of those five years, which flatters long only, and the bot should also work when gold falls. That preference was made with the XAUUSDT results in view, so the XAUUSDT line is not a clean out-of-sample test.

## Every rule tried, ranked on PAXG

| Rule | Chart | PAXG trades | Win | Total R | Max DD | XAUUSDT trades | Win | Total R | Max DD |
|---|---|---|---|---|---|---|---|---|---|
| EMA trend pullback, 3R (long only) | 4h | 75 | 39% | +34.6 | 10 | 11 | 36% | +5.0 | 3 |
| Donchian 20 breakout, 5 ATR trail (long only) | 4h | 91 | 40% | +64.8 | 6 | 31 | 16% | -14.7 | 17 |
| Donchian 20 breakout + EMA 200, 5 ATR trail (long only) | 4h | 82 | 37% | +49.6 | 9 | 18 | 17% | -5.5 | 9 |
| EMA trend pullback, 3 ATR trail (long only) | 4h | 117 | 47% | +24.6 | 12 | 13 | 23% | -2.0 | 6 |
| Donchian 20 breakout, 3 ATR trail (long only) | 4h | 133 | 44% | +27.1 | 15 | 34 | 29% | -11.4 | 13 |
| Donchian 20 breakout + EMA 200, 3 ATR trail (long only) | 4h | 120 | 43% | +21.6 | 17 | 21 | 24% | -4.7 | 8 |
| 20-day momentum (long only) | 4h | 213 | 27% | +25.8 | 11 | 27 | 26% | +0.6 | 4 |
| EMA trend pullback, 3R | 4h | 116 | 31% | +17.7 | 18 | 29 | 48% | +27.7 | 3 |
| Donchian 55 breakout + EMA 200, 5 ATR trail (long only) | 4h | 72 | 28% | +20.6 | 21 | 12 | 25% | -2.6 | 7 |
| Donchian 55 breakout, 5 ATR trail (long only) | 4h | 75 | 27% | +17.7 | 23 | 15 | 20% | -5.7 | 8 |
| Donchian 55 breakout + EMA 200, 3 ATR trail (long only) | 4h | 91 | 38% | +7.3 | 22 | 14 | 21% | -2.8 | 8 |
| Donchian 55 breakout, 3 ATR trail (long only) | 4h | 94 | 38% | +4.8 | 24 | 17 | 18% | -5.0 | 8 |
| EMA trend pullback, 3R (long only) | 1h | 248 | 30% | +6.6 | 44 | 59 | 31% | -0.0 | 15 |
| Donchian 20 breakout + EMA 200, 5 ATR trail | 4h | 162 | 30% | +7.4 | 21 | 46 | 28% | -0.0 | 8 |
| Donchian 20 breakout, 5 ATR trail | 4h | 175 | 29% | +5.0 | 24 | 60 | 27% | -8.0 | 12 |
| 20-day momentum (long only) | 1h | 477 | 16% | +0.8 | 55 | 68 | 18% | -0.6 | 8 |
| Donchian 55 breakout + EMA 200, 5 ATR trail | 4h | 130 | 25% | -7.5 | 38 | 28 | 43% | +6.7 | 5 |
| Donchian 55 breakout, 5 ATR trail | 4h | 133 | 24% | -8.7 | 39 | 31 | 39% | +3.7 | 6 |
| 20-day momentum | 4h | 426 | 25% | -7.5 | 27 | 55 | 42% | +18.9 | 2 |
| Donchian 20 breakout + EMA 200, 3 ATR trail | 4h | 214 | 33% | -11.7 | 35 | 54 | 30% | +0.8 | 9 |
| EMA trend pullback, 3 ATR trail | 4h | 202 | 40% | -9.2 | 23 | 48 | 35% | +16.0 | 5 |
| Donchian 20 breakout, 3 ATR trail | 4h | 251 | 33% | -16.7 | 40 | 72 | 31% | -6.5 | 11 |
| Donchian 55 breakout + EMA 200, 5 ATR trail (long only) | 1h | 272 | 26% | -29.6 | 100 | 60 | 28% | -7.8 | 24 |
| Donchian 55 breakout, 3 ATR trail | 4h | 161 | 32% | -18.9 | 40 | 33 | 36% | +11.0 | 5 |
| Donchian 20 breakout + EMA 200, 5 ATR trail (long only) | 1h | 360 | 29% | -38.5 | 107 | 73 | 32% | -8.5 | 28 |
| Donchian 55 breakout + EMA 200, 3 ATR trail | 4h | 157 | 31% | -19.6 | 41 | 30 | 37% | +12.3 | 5 |
| Donchian 55 breakout, 5 ATR trail (long only) | 1h | 286 | 26% | -41.0 | 108 | 71 | 24% | -19.0 | 34 |
| RSI reversal (long only) | 4h | 101 | 50% | -12.3 | 21 | 33 | 52% | -0.3 | 8 |
| EMA trend pullback, 3R | 1h | 434 | 26% | -48.0 | 89 | 131 | 28% | -6.7 | 29 |
| Donchian 20 breakout, 5 ATR trail (long only) | 1h | 418 | 27% | -63.9 | 138 | 104 | 27% | -24.3 | 46 |
| Donchian 55 breakout + EMA 200, 3 ATR trail (long only) | 1h | 329 | 28% | -60.3 | 119 | 75 | 29% | -14.3 | 28 |
| 20-day momentum | 1h | 954 | 15% | -110.2 | 137 | 140 | 19% | +8.1 | 10 |
| Donchian 55 breakout, 3 ATR trail (long only) | 1h | 343 | 28% | -65.8 | 121 | 87 | 28% | -22.8 | 36 |
| EMA trend pullback, 3 ATR trail (long only) | 1h | 455 | 31% | -71.3 | 110 | 80 | 26% | -7.0 | 24 |
| Donchian 20 breakout + EMA 200, 3 ATR trail (long only) | 1h | 459 | 28% | -81.9 | 138 | 92 | 30% | -17.9 | 35 |
| Donchian 55 breakout + EMA 200, 5 ATR trail | 1h | 481 | 24% | -120.2 | 166 | 132 | 27% | +0.7 | 30 |
| Donchian 20 breakout, 3 ATR trail (long only) | 1h | 529 | 28% | -110.7 | 164 | 125 | 30% | -25.4 | 44 |
| Donchian 55 breakout, 5 ATR trail | 1h | 508 | 23% | -140.5 | 179 | 146 | 25% | -7.1 | 37 |
| Donchian 20 breakout + EMA 200, 5 ATR trail | 1h | 644 | 24% | -174.2 | 207 | 162 | 27% | +1.9 | 31 |
| RSI reversal | 4h | 266 | 45% | -59.6 | 65 | 54 | 48% | -5.2 | 11 |
| Donchian 55 breakout + EMA 200, 3 ATR trail | 1h | 573 | 25% | -148.9 | 186 | 155 | 32% | -3.5 | 24 |
| Donchian 55 breakout, 3 ATR trail | 1h | 605 | 25% | -163.2 | 196 | 171 | 31% | -9.4 | 32 |
| Donchian 20 breakout, 5 ATR trail | 1h | 718 | 23% | -222.0 | 232 | 196 | 24% | -14.7 | 47 |
| RSI reversal (long only) | 1h | 299 | 47% | -78.4 | 82 | 128 | 41% | -28.5 | 31 |
| EMA trend pullback, 3 ATR trail | 1h | 835 | 29% | -202.2 | 228 | 181 | 27% | -22.7 | 40 |
| Donchian 20 breakout + EMA 200, 3 ATR trail | 1h | 820 | 25% | -224.4 | 249 | 193 | 33% | -1.8 | 24 |
| London break of the Asian range, 2R (long only) | 15m | 482 | 37% | -124.9 | 126 | 70 | 50% | -0.7 | 6 |
| Donchian 20 breakout, 3 ATR trail | 1h | 962 | 25% | -284.6 | 286 | 241 | 33% | -13.7 | 37 |
| London break of the Asian range (long only) | 15m | 482 | 35% | -147.9 | 149 | 70 | 50% | -0.4 | 6 |
| RSI reversal | 1h | 724 | 46% | -199.4 | 201 | 219 | 42% | -41.0 | 48 |
| New York opening range, 2R (long only) | 15m | 521 | 35% | -157.9 | 158 | 90 | 34% | -23.8 | 26 |
| London break of the Asian range, 2R | 15m | 898 | 36% | -233.3 | 234 | 142 | 56% | +14.6 | 6 |
| New York opening range (long only) | 15m | 521 | 35% | -162.9 | 164 | 90 | 33% | -27.1 | 27 |
| London break of the Asian range | 15m | 898 | 34% | -272.3 | 273 | 142 | 56% | +15.5 | 6 |
| New York opening range, 2R | 15m | 1018 | 34% | -289.1 | 289 | 202 | 39% | -38.6 | 42 |
| New York opening range | 15m | 1018 | 34% | -308.2 | 308 | 202 | 38% | -39.6 | 46 |

## The bot's crypto rules on XAUUSDT (0.07% fees, no funding)

| | Trades | Win | Total R | Max DD |
|---|---|---|---|---|
| Day Trade 5m · 1h, 24 hours (the coins' rule) | 30 | 3% | -21.9 | 24 |
| Pullback 15m + trend filter | 156 | 26% | +18.8 | 10 |
| Breakout 15m + trend + 4H filter | 168 | 20% | -33.4 | 40 |
