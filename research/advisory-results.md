# Advisory forecast: what can and cannot be predicted

BTC, ETH, SOL, XRP · Binance spot · 1h candles to 2026-12-22 · tested on the last 12 months, which the model never saw. Brackets are 95% intervals (weeks resampled).

## Price range: works

Share of closes that landed inside the predicted band. A perfect band scores 50% and 80%.

| Ahead | 50% band | 80% band | 80% band, calm vs wild markets | Same test, last-24h volatility only |
|---|---|---|---|---|
| 4h | 51.6% | 79.7% (78.6% to 80.6%) | calm 79.0%, wild 80.2% | calm 71.6%, wild 85.9% |
| 24h | 50.5% | 81.0% (78.7% to 83.1%) | calm 79.8%, wild 83.1% | calm 68.6%, wild 89.8% |

## Direction over 4 hours: almost a coin flip

- Every hour: right 50.1% (49.1% to 51.0%).
- Only the surest calls (4.6% of hours): right 55.6% (51.7% to 60.1%), n = 1613; 52.7% in the calibration year. Average move in the called direction 0.073%, about the same as the 0.07% fees the bot assumes, so it is not a trade signal on its own.

## Day Trade setups: win chance to 4R

2111 filled setups in 3 years, any hour, plain 4R target, no break-even move. Average fee cost 0.16R, so 4R needs about 23.2% wins to break even. Reached 1R first: 50.2%, 2R: 33.8%.

| Group | Setups | Won | Net per trade |
|---|---|---|---|
| All | 2111 | 21.6% (19.8% to 23.6%) | -0.078R |
| Old panel score 80% | 1638 | 21.4% (19.2% to 23.5%) | -0.090R |
| Old panel score 55% | 473 | 22.4% (18.4% to 26.5%) | -0.037R |
| New York open only | 345 | 21.7% (16.9% to 26.5%) | -0.050R |

The old scores above are the score's fixed parts (4R, reaction, trend); news, open positions and losing streaks were not replayed. It did not separate winners from losers, so the panel no longer shows it as a confidence. It is now a rule score, and Gate mode still uses it exactly as before.
