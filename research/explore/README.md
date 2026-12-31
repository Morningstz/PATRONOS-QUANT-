# Six scouts, tested blind (Dec 31 2026)

After a prompt James found on X: one coin about to rise 50% within 10 days is hidden among 99 that will not (high below +20%), every chart cut at the close before the rise is counted. Luck hits 1 in 100; five hits in the last 50 rounds are needed. Rules were written once and not tuned.

Data: daily candles of every coin that traded against USDT on Binance spot, removed coins included (`fetch.mjs`), $300k a day or more at the median. Results: `scouts.json`, run `scouts.mjs`.

- Last 50 rounds: none of the six has 5 hits.
- $100 in the top pick every day of the last 3 years, sold after 10 days, 0.3% costs: see `avg3y`. Following strength, volume or momentum lost clearly more than the average coin.
- Averages before 2024 are bent by coins that changed their unit; use the 3-year numbers or the middle value.
- Days overlap, so these are descriptions, not independent samples. The blind rounds always contain a winner, so a hit there is not yet a profit.

# "Scan 100 markets every 15 minutes, open 20 trades" (Dec 31 2026)

From a post on X that claims $75 became $2,701 in 12 hours. The post does not state its rule, so `many.mjs` tries five plain rules (chase, fade, 4-hour trend, unusual volume, 24-hour breakout) and coin flips, each holding 15 minutes, 1 hour or 4 hours.

Data: 15-minute candles of the last 12 months, the 100 most traded coins chosen each day from the 30 days before it (291 coins in all, tokenised stocks left out, removed ones included), `many-fetch.mjs`. Results: `many.json`. Entry at the next open, 1/20 of the money per trade. Costs per trade in and out: 0.14% at market (fee 0.05% a side plus slippage), 0.04% with limit orders that always fill.

- Every rule loses at every holding time after costs, at market and with limit orders.
- Fading the last 15 minutes is the only rule with a gain before costs: 0.013% a trade when held 15 minutes, against 0.14% costs.
- 34,877 starting points of 12 hours per rule (they overlap), leverage 1 to 125: only the breakout rule at 125 times ever turned $75 into $2,701, from 27 starting points (0.08%); its middle outcome was $8. No other rule or leverage got there. See `half`.
- Not modelled: funding, liquidation inside a candle, whether each coin had a futures market. Prices are spot. The author's own rule may differ.

# BrainAI's memecoin rules on coins new on Binance (Dec 31 2026)

From the article "Grok Bot: The Rules, 9 Prompts and the Math Behind Them" (@AI__Brain). Its size simulation assumes half of all trades win 60%. `brain.mjs` runs the exact rules on the first hour of every coin that opened against USDT on Binance spot since 2019 (467 coins, removed ones included, coins that already traded against BTC there left out, `new-fetch.mjs`). Entry: scan every 30 minutes, price under 3 times the launch price, more bought than sold in both of the last two 15-minute candles. Exit: half at +60%, stop to entry, rest at +150% or 25% under the high, stop -30%, closed after 6 hours when within 10%. Costs 0.3% in and out. Results: `brain.json`.

- 157 trades: 29% won, average -5.3%, also negative without costs. Only 5 reached +60%. 81% ended at the 6-hour rule.
- $100 at 20% a trade ends at $17, at 10% at $42, at 40% at $2.
- The entry filter did not help: without it the average is -5.2%.
- Re-entering for two weeks: 13,336 trades, average -0.75%.
- Not tested, because Binance does not show it: holders, dev wallet, locked liquidity, contract. New coins on Solana or Base cost more to trade and can go to zero, so this is not a test of that market.

# Ten student contest repos (Dec 31 2026)

The ten repos (listed in Explore until Dec 31 17:10 WIB, when James had that tab removed; IMC Prosperity, Jane Street ETC, UChicago) were downloaded and read, not run: they only talk to contest exchanges that are closed. Their ideas were written again from scratch in `contest.mjs` (prices: `contest-fetch.mjs`, and `contest-fetch.mjs old`). Results: `contest.json`. Costs: 0.07% a side at market, 0.02% with a waiting order, 0.1% on spot. Rules are chosen on the first part and judged on the last part.

- Pairs (45 pairs of 10 coins, 540 rules, hourly, 2021-23 / 2024-26): the ten best made $207 from $100, then $115, once down 29%. The same search on 12 sets of made-up random coins gives $117 to $124 in the middle (from $18 to $266), so $115 is not evidence of an edge.
- Around a rolling fair price (200 rules): $243, then $75.
- BTC leads, the coin lags (1 minute, 12 months): 0 of 40 rules cover the costs in the last 6 months.
- Jump comes back (16 rules): the best two made 0.01% to 0.07% a trade in the last 6 months. On 3 earlier years untouched: 15 minutes -0.03%, +0.33%, +0.43% a trade, but 5 crash days of 609 give 343 of the 350 points. Real fills on such days are not modelled.
- Market making, orders renewed every minute, filled only when the price trades through: best distance 0.4%, $118 then $90; 0.1% and tighter lose everything. A bot that renews orders faster was not tested.
- Triangles on the live spot book (3,334 loops, 150 snapshots in 5 minutes): the best gap is usually 0.047%, three fees of 0.1% cost 0.3%; 1 of 500,100 checks was above the fees.
- Ten most traded coins since 2021, chosen again every quarter: left alone $101, evenly every week $70, every month $94, by calmness $125, Black-Litterman with 60-day returns as the view $230 (2024-26: $110, BTC $113; once down 86%), BTC $171.
- Not modelled: funding, order queue, size.
