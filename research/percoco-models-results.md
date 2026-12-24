# Percoco setups beyond the New York open

BTC, ETH, SOL, XRP · Binance spot candles · 0.10% cost per round trip · any hour · 2022-12-24 to 2026-12-24.

## Each setup with his own exit, no added filter

| Rule | Trades | A day | Won | Before cost | Total R | Per year | Average R (95% range) | Max DD | Losing run | Bad fills |
|---|---|---|---|---|---|---|---|---|---|---|
| 30m breakout (live rule) | 2350 | 1.61 | 23% | +295 | +167 | +45 / +27 / +69 / +25 | 0.071 (-0.04 to 0.18) | 72 | 30 | +127 |
| 30m breakout + volatility filter | 1909 | 1.31 | 24% | +411 | +320 | +83 / +60 / +84 / +93 | 0.167 (0.04 to 0.29) | 43 | 24 | +245 |
| 5m · Big gap reversal · no filter · BE, half at 4R, trail the rest | 2966 | 2.03 | 7% | -30 | -307 | -94 / -62 / -106 / -46 | -0.104 (-0.15 to -0.06) | 322 | 69 | -410 |
| 15m · Big gap reversal · no filter · BE, half at 4R, trail the rest | 908 | 0.62 | 9% | -1 | -51 | +1 / -6 / -39 / -7 | -0.056 (-0.14 to 0.03) | 71 | 68 | -84 |
| 30m · Big gap reversal · no filter · BE, half at 4R, trail the rest | 728 | 0.50 | 9% | -15 | -48 | -20 / -6 / +4 / -27 | -0.067 (-0.17 to 0.05) | 54 | 52 | -65 |
| 1h · Big gap reversal · no filter · BE, half at 4R, trail the rest | 181 | 0.12 | 4% | -13 | -17 | -4 / -6 / -0 / -7 | -0.094 (-0.24 to 0.06) | 21 | 52 | -21 |
| 4h · Big gap reversal · no filter · BE, half at 4R, trail the rest | 120 | 0.08 | 9% | -6 | -8 | -2 / -5 / +2 / -3 | -0.065 (-0.30 to 0.17) | 11 | 21 | -11 |
| 5m · Trend break, continuation · no filter · BE, trailing stop only | 5580 | 3.82 | 28% | +94 | -761 | -179 / -167 / -221 / -194 | -0.136 (-0.17 to -0.10) | 768 | 23 | -609 |
| 15m · Trend break, continuation · no filter · BE, trailing stop only | 2517 | 1.72 | 30% | +139 | -148 | -87 / -15 / -2 / -44 | -0.059 (-0.12 to 0.01) | 171 | 18 | -209 |
| 30m · Trend break, continuation · no filter · BE, trailing stop only | 1331 | 0.91 | 29% | +90 | -28 | +2 / +23 / +4 / -57 | -0.021 (-0.11 to 0.07) | 69 | 17 | -92 |
| 1h · Trend break, continuation · no filter · BE, trailing stop only | 706 | 0.48 | 33% | +72 | +28 | -28 / -12 / +35 / +34 | 0.040 (-0.08 to 0.17) | 61 | 13 | +19 |
| 4h · Trend break, continuation · no filter · BE, trailing stop only | 202 | 0.14 | 35% | +38 | +32 | +3 / -7 / +42 / -5 | 0.158 (-0.07 to 0.39) | 13 | 19 | +32 |
| 5m · Broken level retest · no filter · BE, trailing stop only | 902 | 0.62 | 19% | -91 | -263 | -86 / -73 / -47 / -57 | -0.291 (-0.42 to -0.15) | 266 | 20 | -93 |
| 15m · Broken level retest · no filter · BE, trailing stop only | 1137 | 0.78 | 20% | +87 | -110 | -3 / -79 / -33 / +5 | -0.097 (-0.25 to 0.06) | 153 | 23 | -124 |
| 30m · Broken level retest · no filter · BE, trailing stop only | 980 | 0.67 | 17% | -11 | -166 | +58 / -94 / -53 / -78 | -0.169 (-0.32 to 0.00) | 232 | 57 | -208 |
| 1h · Broken level retest · no filter · BE, trailing stop only | 592 | 0.41 | 18% | +0 | -74 | +8 / +3 / -39 / -45 | -0.125 (-0.34 to 0.11) | 97 | 27 | -100 |
| 4h · Broken level retest · no filter · BE, trailing stop only | 191 | 0.13 | 14% | -17 | -29 | +13 / +4 / -23 / -23 | -0.153 (-0.45 to 0.20) | 57 | 19 | -63 |
| 5m · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 1723 | 1.18 | 14% | -25 | -322 | -31 / -125 / -112 / -55 | -0.187 (-0.28 to -0.08) | 339 | 36 | -233 |
| 15m · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 1155 | 0.79 | 14% | -31 | -200 | -41 / -68 / -37 / -53 | -0.173 (-0.28 to -0.07) | 233 | 39 | -199 |
| 30m · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 732 | 0.50 | 15% | -14 | -107 | -6 / -38 / -15 / -47 | -0.146 (-0.27 to -0.01) | 139 | 31 | -102 |
| 1h · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 389 | 0.27 | 16% | +55 | +19 | +5 / +34 / +28 / -48 | 0.048 (-0.20 to 0.29) | 71 | 52 | +17 |
| 4h · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 112 | 0.08 | 14% | -0 | -5 | +16 / -15 / +8 / -14 | -0.043 (-0.38 to 0.33) | 27 | 27 | -8 |

## His own 1-minute chart, last 365 days

| Rule | Trades | Won | Before cost | Total R | Bad fills |
|---|---|---|---|---|---|
| 1m · Trend break, continuation · no filter · BE, trailing stop only | 1547 (4.2 a day) | 29% | -47 | -330 | -148 |
| 1m · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 234 (0.6 a day) | 15% | +17 | -28 | -17 |
| 1m · Broken level retest · no filter · BE, trailing stop only | 44 (0.1 a day) | 14% | +4 | -5 | -2 |
| 1m · Big gap reversal · no filter · BE, half at 4R, trail the rest | 2671 (7.3 a day) | 6% | -19 | -405 | -340 |

## Next to the bot

| Traded | A day | Total R | Per year | Max DD | Return per DD |
|---|---|---|---|---|---|
| 30m breakout (live rule) | 1.61 | +167 | +45 / +27 / +69 / +25 | 72 | 2.3 |
| 30m breakout + volatility filter | 1.31 | +320 | +83 / +60 / +84 / +93 | 43 | 7.5 |
| Continuation 1h + 4h | 0.62 | +60 | -26 / -19 / +77 / +28 | 62 | 1.0 |
| Live rule + continuation 1h + 4h | 2.23 | +227 | +20 / +8 / +146 / +53 | 107 | 2.1 |
| Volatility filter + continuation 1h + 4h | 1.93 | +380 | +57 / +40 / +160 / +122 | 55 | 6.9 |

Monthly correlation of the continuation setup with the filtered breakout: -0.25.

## All 320 combinations

| Group | Rules | Made money years 1-2 | of those, also years 3-4 | Every year | Positive before cost | Positive with bad fills |
|---|---|---|---|---|---|---|
| All | 320 | 103 | 15 | 4 | 154 | 57 |
| Trend break, continuation | 80 | 28 | 9 | 4 | 74 | 37 |
| Trend break, gap midpoint | 80 | 26 | 4 | 0 | 33 | 13 |
| Broken level retest | 80 | 23 | 0 | 0 | 17 | 2 |
| Big gap reversal | 80 | 26 | 2 | 0 | 30 | 5 |
| 5m | 64 | 8 | 0 | 0 | 30 | 2 |
| 15m | 64 | 21 | 2 | 1 | 38 | 4 |
| 30m | 64 | 30 | 4 | 1 | 28 | 7 |
| 1h | 64 | 22 | 5 | 2 | 35 | 24 |
| 4h | 64 | 22 | 4 | 0 | 23 | 20 |
| no filter | 80 | 19 | 1 | 1 | 37 | 12 |
| RSI extreme first | 80 | 31 | 8 | 3 | 35 | 14 |
| 50-70% pullback | 80 | 20 | 1 | 0 | 37 | 19 |
| BTC trend agrees | 80 | 33 | 5 | 0 | 45 | 12 |
| no BE, all out at 4R | 80 | 24 | 6 | 4 | 38 | 11 |
| BE, all out at 4R | 80 | 23 | 4 | 0 | 37 | 13 |
| BE, trailing stop only | 80 | 31 | 2 | 0 | 44 | 17 |
| BE, half at 4R, trail the rest | 80 | 25 | 3 | 0 | 35 | 16 |

## Best 15 in years 1-2 (at least 100 trades), years 3-4 confirm

| Rule | Trades | A day | Won | Before cost | Total R | Per year | Average R (95% range) | Max DD | Losing run | Bad fills |
|---|---|---|---|---|---|---|---|---|---|---|
| 1h · Trend break, gap midpoint · no filter · BE, trailing stop only | 396 | 0.27 | 29% | +73 | +36 | +7 / +46 / +22 / -40 | 0.090 (-0.17 to 0.38) | 56 | 15 | +32 |
| 5m · Trend break, gap midpoint · BTC trend agrees · BE, trailing stop only | 717 | 0.49 | 30% | +74 | -53 | +42 / +4 / -69 / -30 | -0.073 (-0.30 to 0.21) | 108 | 13 | -73 |
| 1h · Trend break, gap midpoint · BTC trend agrees · BE, trailing stop only | 156 | 0.11 | 28% | +73 | +57 | +9 / +36 / +23 / -10 | 0.366 (-0.12 to 1.02) | 18 | 8 | +55 |
| 15m · Big gap reversal · BTC trend agrees · no BE, all out at 4R | 432 | 0.30 | 20% | +8 | -16 | +30 / +15 / -42 / -19 | -0.037 (-0.26 to 0.19) | 71 | 22 | -33 |
| 15m · Trend break, continuation · RSI extreme first · no BE, all out at 4R | 662 | 0.45 | 24% | +138 | +70 | +20 / +23 / +22 / +5 | 0.106 (-0.07 to 0.28) | 55 | 31 | +55 |
| 1h · Broken level retest · BTC trend agrees · BE, trailing stop only | 251 | 0.17 | 16% | +28 | -3 | +34 / +8 / -44 / -1 | -0.012 (-0.40 to 0.48) | 78 | 36 | -38 |
| 30m · Trend break, continuation · RSI extreme first · BE, half at 4R, trail the rest | 393 | 0.27 | 14% | +69 | +38 | +20 / +19 / -12 / +10 | 0.096 (-0.07 to 0.27) | 22 | 29 | +4 |
| 1h · Trend break, gap midpoint · no filter · BE, half at 4R, trail the rest | 389 | 0.27 | 16% | +55 | +19 | +5 / +34 / +28 / -48 | 0.048 (-0.20 to 0.29) | 71 | 52 | +17 |
| 5m · Trend break, continuation · BTC trend agrees · BE, half at 4R, trail the rest | 2484 | 1.70 | 12% | +252 | -141 | +17 / +21 / -124 / -55 | -0.057 (-0.13 to 0.02) | 205 | 46 | -167 |
| 30m · Trend break, continuation · RSI extreme first · BE, trailing stop only | 406 | 0.28 | 35% | +57 | +24 | +21 / +16 / -17 / +4 | 0.059 (-0.09 to 0.23) | 30 | 9 | +5 |
| 30m · Trend break, continuation · no filter · BE, half at 4R, trail the rest | 1248 | 0.85 | 13% | +104 | -7 | +1 / +33 / +10 / -51 | -0.006 (-0.10 to 0.09) | 64 | 43 | -67 |
| 30m · Trend break, continuation · 50-70% pullback · BE, half at 4R, trail the rest | 258 | 0.18 | 20% | +53 | +27 | +8 / +23 / +8 / -12 | 0.105 (-0.14 to 0.37) | 22 | 25 | +10 |
| 30m · Trend break, continuation · 50-70% pullback · BE, all out at 4R | 258 | 0.18 | 20% | +53 | +27 | +4 / +25 / +2 / -5 | 0.104 (-0.12 to 0.35) | 20 | 25 | +7 |
| 1h · Trend break, gap midpoint · BTC trend agrees · BE, half at 4R, trail the rest | 154 | 0.11 | 19% | +46 | +31 | +7 / +21 / +15 / -12 | 0.202 (-0.19 to 0.66) | 17 | 22 | +28 |
| 30m · Big gap reversal · BTC trend agrees · BE, trailing stop only | 549 | 0.38 | 46% | +49 | +24 | +13 / +15 / +7 / -10 | 0.044 (-0.07 to 0.16) | 26 | 14 | +2 |
