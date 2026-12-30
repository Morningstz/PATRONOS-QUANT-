# Portfolio exits and strategies

40 coins (BTC, ETH, SOL, XRP, BNB, DOGE, ADA, AVAX, LINK, DOT, TRX, LTC, BCH, NEAR, UNI, ATOM, MATIC, SHIB, FIL, ETC, XLM, ALGO, SAND, MANA, AXS, APE, ICP, LUNC, FTT, WAVES, XEM, OMG, EOS, SRM, HNT, DASH, ZEC, NEO, IOTA, VET), Binance daily candles up to 2026-12-29, fee 0.1% per side, traded at the next day's open.

## Strategy per coin, until 2022-12-30

| Rule | coins | median return | average drop from the top | worst drop | beats holding | loses less at worst |
|---|---|---|---|---|---|---|
| hold | 38 | 15.0% | 91.9% | 98.9% | 0 | 0 |
| trend | 38 | 216.8% | 75.6% | 92.2% | 31 | 37 |
| breakout | 38 | 253.2% | 63.6% | 89.5% | 32 | 37 |
| trail | 38 | 171.1% | 66.8% | 89.2% | 29 | 38 |
| dca | 38 | -43.2% | 85.7% | 98.0% | 16 | 38 |

## Strategy per coin, after 2022-12-30

| Rule | coins | median return | average drop from the top | worst drop | beats holding | loses less at worst |
|---|---|---|---|---|---|---|
| hold | 40 | -43.5% | 85.1% | 99.5% | 0 | 0 |
| trend | 40 | 14.8% | 66.8% | 92.3% | 30 | 39 |
| breakout | 40 | 49.7% | 58.4% | 87.4% | 32 | 39 |
| trail | 40 | 29.5% | 64.6% | 84.3% | 36 | 40 |
| dca | 40 | -47.3% | 76.9% | 96.2% | 18 | 40 |

## Does the best rule of the first half stay best?

Picking each coin's own best rule on the first half gives, in the second half: median 16.4%, average drop 65.8%. Same coins with one rule for all: hold -40.9% / 84.6%, trend 22.6% / 66.0%, breakout 54.1% / 58.0%, trail 29.5% / 64.4%, dca -47.1% / 76.8%. The first-half winner was again the best in 9 of 38 coins (chance: about 8).

## Exit after 180 days, until 2022-12-30, 55/20 rule IN the coin that day

| Exit | cases | average | median | worst 10% | best 10% |
|---|---|---|---|---|---|
| hold | 2381 | 152.1% | 10.4% | -59.6% | 327.8% |
| stop 3 ATR, never moved | 2381 | 122.4% | -21.8% | -39.6% | 271.4% |
| trail 3 ATR | 2381 | 63.0% | -4.5% | -29.9% | 166.9% |
| trail 5 ATR | 2381 | 105.9% | -10.4% | -41.2% | 204.7% |
| close at a new 20-day low (the app) | 2381 | 35.6% | -5.2% | -23.3% | 113.5% |
| half at +6 ATR, rest trail 3 ATR | 2381 | 39.0% | -4.0% | -29.9% | 121.6% |
| sell all at +6 ATR, stop 3 ATR | 2381 | 18.5% | 27.5% | -36.2% | 82.6% |

## Exit after 180 days, until 2022-12-30, 55/20 rule OUT of the coin that day

| Exit | cases | average | median | worst 10% | best 10% |
|---|---|---|---|---|---|
| hold | 5187 | 97.7% | -10.4% | -66.3% | 218.5% |
| stop 3 ATR, never moved | 5187 | 88.6% | -24.2% | -42.4% | 204.3% |
| trail 3 ATR | 5187 | 33.6% | -8.4% | -29.2% | 79.0% |
| trail 5 ATR | 5187 | 74.9% | -11.0% | -38.4% | 178.1% |
| close at a new 20-day low (the app) | 5187 | 14.3% | -3.8% | -16.3% | 36.9% |
| half at +6 ATR, rest trail 3 ATR | 5187 | 20.6% | -8.2% | -29.2% | 77.3% |
| sell all at +6 ATR, stop 3 ATR | 5187 | 11.8% | -20.2% | -41.3% | 86.7% |

## Exit after 180 days, after 2022-12-30, 55/20 rule IN the coin that day

| Exit | cases | average | median | worst 10% | best 10% |
|---|---|---|---|---|---|
| hold | 2259 | 0.1% | -19.0% | -56.5% | 55.8% |
| stop 3 ATR, never moved | 2259 | -0.6% | -18.3% | -30.8% | 42.7% |
| trail 3 ATR | 2259 | 3.4% | -7.4% | -23.3% | 37.2% |
| trail 5 ATR | 2259 | 1.7% | -12.0% | -31.7% | 42.6% |
| close at a new 20-day low (the app) | 2259 | 3.1% | -5.0% | -17.9% | 27.2% |
| half at +6 ATR, rest trail 3 ATR | 2259 | 2.8% | -7.4% | -23.3% | 41.6% |
| sell all at +6 ATR, stop 3 ATR | 2259 | 2.7% | -15.3% | -29.7% | 50.2% |

## Exit after 180 days, after 2022-12-30, 55/20 rule OUT of the coin that day

| Exit | cases | average | median | worst 10% | best 10% |
|---|---|---|---|---|---|
| hold | 6576 | 14.2% | -8.8% | -51.3% | 93.7% |
| stop 3 ATR, never moved | 6576 | 7.3% | -19.6% | -32.9% | 71.4% |
| trail 3 ATR | 6576 | 2.6% | -7.9% | -21.9% | 28.5% |
| trail 5 ATR | 6576 | 6.5% | -12.2% | -30.7% | 55.9% |
| close at a new 20-day low (the app) | 6576 | 1.1% | -3.3% | -12.1% | 11.7% |
| half at +6 ATR, rest trail 3 ATR | 6576 | 1.1% | -7.9% | -21.9% | 35.7% |
| sell all at +6 ATR, stop 3 ATR | 6576 | 1.0% | -17.8% | -32.7% | 51.6% |

