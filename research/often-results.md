# More than 14 trades a week

Four coins, $5,000, four years, server loss stop on (`research/often.mjs`: 30, near, 15). Middle of 27 small variations.

| Setting (30m candles, volatility filter on) | Cap | Trades a week | Result | Drop | With bad fills (0.18%) |
|---|---|---|---|---|---|
| Bot 2: range 20, stop 3, target 4 | 1% | 8 | +365% | 38% | +198% |
| Target 2 | 1% | 15 | +238% | 44% | -4% |
| Range 10, stop 2, target 4 | 0.5% | 18 | +551% | 35% | +73% |
| Range 10, stop 2, target 2 | 0.5% | 30 | +5% | 50% | -89% |

- Range 10 / stop 2 / target 4 is partly luck: its ten neighbours (range 8 to 15, stop 1.75 to 2.5, target 3 to 5) give +70% to +320% at the same cap, and seven of the ten lose with bad fills.
- 15-minute candles: no version with more than 18 trades a week gave a clear profit, and all of them lose with bad fills.
