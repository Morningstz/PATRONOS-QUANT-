# Walk-forward test, 2025-12-22 → 2026-12-22 (365 days)

Coins BTC, ETH, SOL, XRP · Binance spot candles · 0.07% fees · bot/spec.mjs (the 24/7 bot's engine) · run 2026-12-22T01:04 UTC

## Out of sample (re-pick the best variant of the last 90 days, trade it for the next 30)

**541 trades · win rate 23% · total -137.74R · avg -0.26R · max drawdown 152.73R · PF 0.7** (with confidence sizing: -117.02R)

| Test month | Picked | Train R (n) | Test R (n) |
|---|---|---|---|
| 2026-03-22 → 2026-04-21 | pullback · regime · 4R | +56.96 (282) | -32.10 (95) |
| 2026-04-21 → 2026-05-21 | breakout · regime+4h · 4R | +11.68 (271) | -36.74 (76) |
| 2026-05-21 → 2026-06-20 | daytrade · none · 4R | -2.59 (19) | -4.78 (7) |
| 2026-06-20 → 2026-07-20 | daytrade · none · tp1+trail | -9.47 (19) | -3.37 (5) |
| 2026-07-20 → 2026-08-19 | pullback · regime · 4R | +18.59 (240) | -28.50 (64) |
| 2026-08-19 → 2026-09-18 | pullback · regime · tp1+trail | +15.34 (286) | +1.47 (103) |
| 2026-09-18 → 2026-10-18 | daytrade · none · 4R | +5.15 (19) | -9.30 (10) |
| 2026-10-18 → 2026-11-17 | breakout · regime+4h · 4R | +51.55 (220) | -4.47 (103) |
| 2026-11-17 → 2026-12-17 | breakout · regime · 4R | +56.11 (290) | -19.97 (78) |

## Every variant over the whole period (in sample, for reference only)

| Variant | Trades | Win | Total R | Avg R | Max DD | PF | Sized R |
|---|---|---|---|---|---|---|---|
| pullback · regime · 4R | 1053 | 24% | +91.35 | +0.09 | 79.92 | 1.1 | +110.77 |
| pullback · regime+4h · 4R | 1000 | 24% | +55.06 | +0.06 | 99.21 | 1.06 | +70.81 |
| daytrade · none · 4R | 85 | 18% | +1.81 | +0.02 | 20.73 | 1.03 | -0.22 |
| daytrade · regime+4h · 4R | 21 | 14% | -2.17 | -0.10 | 9.99 | 0.84 | -2.06 |
| daytrade · regime · 4R | 24 | 13% | -3.52 | -0.15 | 11.3 | 0.77 | -3.08 |
| daytrade · regime+4h · tp1+trail | 21 | 38% | -6.21 | -0.30 | 11.08 | 0.54 | -7.50 |
| daytrade · regime · tp1+trail | 24 | 42% | -6.37 | -0.27 | 11.26 | 0.57 | -7.39 |
| breakout · regime+4h · 4R | 995 | 22% | -10.31 | -0.01 | 115.61 | 0.99 | +6.21 |
| daytrade · none · tp1+trail | 85 | 47% | -15.53 | -0.18 | 22.1 | 0.69 | -19.29 |
| breakout · regime · 4R | 1130 | 22% | -31.13 | -0.03 | 128.22 | 0.97 | -21.63 |
| pullback · regime · tp1+trail | 1395 | 51% | -57.35 | -0.04 | 100.67 | 0.92 | -50.20 |
| pullback · regime+4h · tp1+trail | 1314 | 51% | -60.10 | -0.05 | 103.12 | 0.92 | -55.64 |
| breakout · regime+4h · tp1+trail | 1077 | 48% | -99.96 | -0.09 | 120.63 | 0.84 | -128.52 |
| pullback · none · 4R | 1845 | 21% | -114.68 | -0.06 | 201.15 | 0.93 | -64.51 |
| breakout · regime · tp1+trail | 1235 | 48% | -130.85 | -0.11 | 139.62 | 0.82 | -159.92 |
| breakout · none · 4R | 2278 | 21% | -169.49 | -0.07 | 257.01 | 0.92 | -160.91 |
| pullback · none · tp1+trail | 2650 | 50% | -272.88 | -0.10 | 284.6 | 0.82 | -232.68 |
| breakout · none · tp1+trail | 2736 | 48% | -361.31 | -0.13 | 363.36 | 0.78 | -404.04 |
