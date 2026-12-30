# The Day Trade Trial with many trades a day (asked by the owner on Dec 30 2026)

12 sets of entry conditions x 12 ways out x 1, 2 or 4 coins at once = 432 versions, 8 years of 1 minute candles, $200 x 125, at most $100 lost, 0.10% cost, 10 losses or trades a day.
324 versions reach about 2 trades a day (1.8 or more) in both halves; 8 of them end above zero in both. At 0.18% cost every version with about 3 trades a day loses.

| Version (lock 0.75%, trailing from 6% keeps 30%) | Trades a day, 2018-22 / 2022-26 | $ a month | Deepest drop | At 0.18% cost | One-year starts from $5,000 that fall below $500, of 85 |
|---|---|---|---|---|---|
| live: all conditions, 1 coin | 0.75 / 0.73 | +192 / +504 | 14,442 / 8,871 | -214 / +85 | 29 |
| weak breaks too, 1 coin | 1.31 / 1.11 | +382 / +405 | 16,585 / 17,457 | -336 / -233 | 51 |
| weak breaks too, no 15 minute level, 2 coins | 3.52 / 2.91 | +813 / +265 | 36,836 / 46,514 | -1,077 / -1,399 | 66 |
| weak breaks too, no 15 minute trend, 2 coins | 2.60 / 2.25 | +98 / +194 | 32,572 / 38,775 | -1,330 / -1,101 | 67 |

$50 x 125 with at most $25 lost is a quarter of every dollar figure; the balance then falls below $500 in 0 (live), 0 (weak breaks, 1 coin) and 21 (no level, 2 coins) of 85 starts.
The bot's own code (research/trial-full.mjs, where an open position hides later entries of the same coin): no level, 2 coins +$984 / +$320.

## Sizes of Dec 30 2026: BTC and ETH $200 x 125, SOL and XRP $200 x 50 (the owner)

27,000 combinations: 3 sets of conditions, smallest stop 0.3 to 0.9% for each pair of coins, 6 locks, 10 trailings, 1, 2 or 4 coins at once, full size or $100 at most. Median of the weaker half per setting: stop 0.3% loses or is near zero, 0.5% to 0.7% is best; lock from 1% beats 0.75%.

| At most lost | Trades a day | $ a month 2018-22 / 2022-26 | Deepest drop | At 0.18% cost | Starts from $5,000 below $500 within a year, of 85 |
|---|---|---|---|---|---|
| $150, no level, weak breaks too, 4 coins (chosen) | 3.08 / 2.71 | +2,296 / +1,388 | 18,059 / 21,823 | +1,046 / +327 | 42 |
| $150, weak breaks too, 4 coins | 1.53 / 1.49 | +1,700 / +1,715 | 16,461 / 15,087 | +1,059 / +1,118 | 31 |
| $100 (stop 0.3% on BTC and ETH), no level, 4 coins | 3.37 / 3.05 | +1,857 / +447 | 21,772 / 37,357 | +477 / -803 | 52 |

The chosen one with the bot's own code: +$2,357 / +$1,366. The account's 10% day stop is not in these tests. Without the 10 best trades of each half every version loses.
