# Six scouts, tested blind (Dec 31 2026)

After a prompt James found on X: one coin about to rise 50% within 10 days is hidden among 99 that will not (high below +20%), every chart cut at the close before the rise is counted. Luck hits 1 in 100; five hits in the last 50 rounds are needed. Rules were written once and not tuned.

Data: daily candles of every coin that traded against USDT on Binance spot, removed coins included (`fetch.mjs`), $300k a day or more at the median. Results: `scouts.json`, run `scouts.mjs`.

- Last 50 rounds: none of the six has 5 hits.
- $100 in the top pick every day of the last 3 years, sold after 10 days, 0.3% costs: see `avg3y`. Following strength, volume or momentum lost clearly more than the average coin.
- Averages before 2024 are bent by coins that changed their unit; use the 3-year numbers or the middle value.
- Days overlap, so these are descriptions, not independent samples. The blind rounds always contain a winner, so a hit there is not yet a profit.

# "Scan 100 markets every 15 minutes, open 20 trades" (Dec 31 2026)

From a post on X that claims $75 became $2,701 in 12 hours. The post does not state its rule, so `many.mjs` tries five plain rules (chase, fade, 4-hour trend, unusual volume, 24-hour breakout) and coin flips, each holding 15 minutes, 1 hour or 4 hours.

Data: 15-minute candles of the last 12 months, the 100 most traded coins chosen each day from the 30 days before it (310 coins in all, removed ones included), `many-fetch.mjs`. Results: `many.json`. Entry at the next open, 1/20 of the money per trade. Costs per trade in and out: 0.14% at market (fee 0.05% a side plus slippage), 0.04% with limit orders that always fill.

- Every rule loses at every holding time after costs, at market and with limit orders.
- Fading the last 15 minutes is the only rule with a gain before costs: 0.013% a trade when held 15 minutes, against 0.14% costs.
- 34,877 starting points of 12 hours per rule (they overlap), leverage 1 to 125: only the breakout rule at 125 times ever turned $75 into $2,701, from 31 starting points (0.09%); its middle outcome was $7. No other rule or leverage got there. See `half`.
- Not modelled: funding, liquidation inside a candle, whether each coin had a futures market. Prices are spot. The author's own rule may differ.
