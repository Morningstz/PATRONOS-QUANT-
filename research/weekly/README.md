# Breakout that learns, and +100% in one week (Dec 31 2026)

James: $5,000, +100% in one week, all indicators, trailing stop that reads patterns, a bot that learns from its mistakes, coins with potential.
Data: Binance spot 15m candles, 40 coins incl. fallen ones (LUNA, FTT, FTM, MATIC, EOS, WAVES), Dec 2018 to Dec 2026. Costs 0.10% round trip, longs pay 0.03% a day. Stop checked before target. Not modelled: order book depth beyond the extra-cost runs, liquidation fees, shorts' funding.

Run: `python3 fetch.py; python3 scan.py; python3 pool.py; python3 week.py; python3 learn.py; python3 model.py; python3 final.py; python3 exits.py 'target 1:4'` (needs numpy pandas numba scikit-learn; `EXIT` picks the way out in model.py).

1. scan: 28 entries x 16 exits x 3 time frames = 1,344 versions. 458 positive in all four checks (two coin groups, 2019-22 and 2023-26). Best entries: momentum burst, 20-candle breakout with 2.5x volume, 120-candle breakout. Reversal entries (RSI, stochastic) worst. Best exits wide: 5 ATR, 20-candle swing, steps at 3R/6R/8R. A trail that tightens on reversal candles, 1.5 ATR trails and 1:1.5 targets lose. 4h > 1h > 30m.
2. week: 7,680 versions, 416 weeks. Top 100 chosen on 2019-22 hit +100% in 44% of those weeks, 31% of 2023-26 weeks; halved 51%, 90% lost 19%, average week -6.7%. Random entries at the same bets: 18% on average (33% risk). So most of the hit rate is bet size.
3. learn: walk-forward, only closed trades. No help: coins that won lately, skipping a coin after two losses, best way out lately, scoreboard of 390 rules (4 to 52 weeks).
4. model (gradient boosting on 17 facts at entry + time frame + rule, refit every 13 weeks, top fifth kept, target 1:4): 2023-26 +0.254R a trade against +0.030R for all signals; every year positive; coins never trained on +0.230R; shuffled labels +0.008R; +0.175R at 0.30% cost. BUT 81% of the profit came from the best 10 weeks, and signals of related rules overlap.
5. final, one account, up to 6 positions, 30 largest coins, 2023-26: +100% in a week at 20% risk 30% of weeks, halved 39%, 90% lost 13%, average +0.2% (-4.4% with 0.10% extra cost). 10% risk: 25 / 30 / 1%, +3.9% (-1.5%). 5%: 12 / 14 / 0%, +3.2% (-0.2%).
   Left alone a year at 1% risk: median $8,086, 10% of starts lost money ($6,560 with extra cost, 13%). In 2021-22: median $4,878, 58% lost; there the bot without the model did better ($6,768). Starts overlap, so this is about 4 independent years, not 39.
6. exits with the model, 2023-26, R a trade: steps 0.312, target 1:4 0.254, swing 0.135, 5 ATR 0.106, target 1:2 0.086, pattern trail 0.046.

The model's design was run once and not tuned; the way out and coin count were compared on the same years, so expect less live.

## Second round: an honest coin list, betting under a floor, and the bot (Dec 31 2026)
- `universe.py` + `fetch.py universe`: 455 coins that were ever among the 40 most traded, 202 removed pairs were looked at too. A coin counts only while it is in the list.
- `pool2.py`, `model2.py`: every signal counts, also on 15 minutes. Kept fifth, result per trade in units of risk, target 1:4, 30 coins, 2021 to 2026: .231 .183 .086 .224 .147 .143; all signals together about 0. With twice the cost .094, three times .041. 74% of the profit comes from the best 10 weeks.
- `sizing.py`, `sizing2.py`, `chain.py`: ways to bet under a hard floor, also many weeks in a row. The setup was chosen on 2021-22 by growth over the weeks: 2% of the week's start a trade plus a fifth of the week's profit, 12 trades at most, target 1:4.
- `parity.py`, `replay.py`, `test/week-bot.test.js`: bot/week.mjs gives the same signals, scores and, over 311 weeks, the same money as the research code.
- `train.py`: writes bot/week-model.json. Refit every 13 weeks.

The bot's own code, one week each, 2023-26 (207 weeks, not used to choose anything):

| most it can lose in a week | reached +100% | weeks with profit | average week | middle week | ended at the floor | 12 weeks in a row, middle | 12 weeks: below half |
|---|---|---|---|---|---|---|---|
| 30% (used) | 12% | 32% | +5.6% | -13% | 21% | -33% | 41% |
| 50% | 16% | 44% | +8.0% | -9% | 7% | -34% | 44% |

With 0.10% worse fills the average week falls to about +1.7% (30%) and +1.3% (50%). In 2021-22, where it was chosen, 21% of weeks doubled: expect the lower figure.
A fair coin-flip game that stops at -30% or +100% doubles 23% of the time only if nobody stops the clock and nothing costs money.

## Trading often, on Binance Demo (Dec 31 2026)
James wants many trades. `often.py` lowers the score a signal needs and shrinks each bet with it. Chosen on 2021-22 among setups with at least 9 trades a day: best 30% of the signals, 0.75% of the week's start plus a tenth of the week's profit, 24 places. Keeping more signals makes each one worth less: average result per trade 0.17R at the best 10%, 0.15R at 20%, 0.13R at 30%, 0.11R at 40%, 0.07R at 60%.

The bot's own code with the 10% day stop, 207 weeks of 2023-26: +100% in 9% of weeks, profit in 41%, average +6.0%, middle -5%, at the 30% floor in 4%, about 77 trades a week. 12 weeks in a row: middle -11%, below half 26%, doubled 24%. With 0.10% worse fills the average is about +2.6%.
`bot/week-demo.mjs` sends the same decisions to Binance Demo; not every coin of the list exists there, so expect somewhat fewer trades. Switch: `strategy.learn` in bot_config.

More risk for a better chance of +100% (`odds.py`; the bot's own code through `RISK=.015 replay.py`, 10% day stop, 2023-26): 1.5% a trade with a 50% floor reached +100% in 17% of weeks, average +9.5%, middle -7%, 12 weeks in a row below half 37%; 3% with a 50% floor 24%, +9.2%, -20%, 53%. replay.py needs much memory: two parts at a time.

Both bots together (`trial_log.mjs`, `both.py`), James's settings of Dec 31 2026, 207 separate weeks 2023-26 from $6,437, the Trial's four coins left out of the Breakout: average +$806 (+12.5%), middle -$659 (-10.2%), profit in 38%, +100% in 11%, worse than -30% in 16%, worst -$4,242. 12 weeks in a row: middle +35%, below half 37%, nearly empty 30%, doubled 39%. Breakout alone without those coins +$255 / middle -$451; Trial alone +$551 / middle -$280, one XRP trade of 2024 made $35,158 of its $114,000 and without its ten best trades it loses. Simplified: shared 10% day stop only on the Trial's own losses.

## Volume profile and order flow, Jan 1 2027 (three POC reels and one CVD reel)
- `vp*.py`: POC next to the line that breaks (pos > .6 over 192 candles) on the learned breakout. `LIST=40` must be the same everywhere, or coin numbers shift.
- `balance.py`: the balanced-profile fade of the third reel (poke outside the value area, close back inside, stop past the wick, half at the POC, half at the far edge). 48 versions, 8 coins, 2018-22 and 2023-26: every one loses after costs (-0.06 to -0.28R a trade; about +0.04R before costs). Not in the bot.
- `balance_pool.py`, `balance_money.py`: the other half of that reel on the breakout's own ideas: nothing inside the value area (70% of the volume of 96 candles). $ a week from $6,437 at 0.75%: BNB DOGE ADA LINK 2021-22 +81, 2023-26 +40, worst week -951 (POC rule +51 / -14 / -1136; no rule +80 / +25 / -1403). BTC ETH SOL XRP +37 / +83 / -1358 (POC rule +83 / +89 / -857). `value_parity.py`: bot and research agree on 11,680 of 11,680 candles.
- `cvd.py`, `cvd_control.py`: hidden seller / hidden buyer (net buying z > 1.5 over 20 candles, price z < .25). 15m loses; 1h after the last 5 candles break, 1:4: +0.07R 2018-22, +0.12R 2023-26, t about 1, about 3 trades a week on 4 coins. Too thin to trade; shown on the chart as information (flow/flow.js).

## "Four boxes, or no trade", Jan 1 2027 (a reel the owner sent; stills only, sound not heard)
Rule: 1 liquidity sweep (dip under the last swing low, close back above), 2 break of structure (a CLOSE above the high before the sweep), 3 fair value gap, 4 wait for the 0.618-0.65 pullback in that gap; stop under the sweep, risk 1%, target 1:2. Mirrored for shorts. Shared code: boxes() in bot/spec.mjs.
- `fourbox.py`: the four boxes on their own, 8 coins, 2018-22 / 2023-26, 0.10% cost: 15m 1:2 -0.08 / -0.16R, 1h -0.03 / -0.08, 4h -0.05 / -0.05. About break-even before costs. Not a strategy by itself.
- `fourbox_breakout.py`: box 4 on the breakout (wait for the pullback) halves the trades and misses the good ones: missed ideas +1.1R, filled ones -0.7R. Left out.
- `boxes_pool.py [old|new]`: boxes 1-3 as a filter on top of the value area, $ a week from $6,437, 2021-22 / 2023-26, worst week: BNB DOGE ADA LINK without +81 / +40 (-799 / -951, 14 to 16 trades), with +52 / +36 (-600 / -963, 10 to 12 trades). BTC ETH SOL XRP +37 / +83 -> +19 / +72. Slightly less money, fewer trades. strategy.learn.box.
- `boxes_parity.py`: bot and research agree on 245,384 of 245,384 candles.
- `../trial-scalp/fourbox.mjs`, `fourbox_account.py`, `boxes_parity.mjs`: the same boxes on the Trial's 15m gap, sweep at most 96 candles old, stop behind the sweep (strategy.trial.box). BTC ETH SOL XRP, a month 2018-22 / 2022-26: +669 / +869 (drop 5,929 / 5,752) against +2,155 / +2,374 (16,145 / 15,370); 0.35 trades a day against 1.4. One year from $6,057: nearly empty 0% / 8% against 19% / 69%.
  Coins not used to choose (BNB DOGE ADA LINK): +806 / -245 against +1,372 / +739; nearly empty 0% / 42% against 71% / 69%. So fewer wipe-outs everywhere, but the profit is not proven: it lost money on those coins in 2022-26.

## Entry on the retest, or when price fails to break, Jan 2 2027 (the owner's request)
Rule A: a candle CLOSES beyond the 20-candle line, price comes back to within 0.25 ATR of it inside 12 candles and a candle closes beyond it again; stop 3 ATR, 1:4. Rule B, on 1h and 4h: a candle touches the 20-candle low (high) and closes back in front of it, with the 200 EMA trend. `retest.py build`, `R`, `money old|new`; `retest_parity.py`: bot and research agree on 59,840 breaks and 623,992 candles.
$ a week from $6,437 at 0.75%, 8 coins, 2021-22 / 2023-26, worst week, trades a week: at the breakout with four boxes +58 / +160 (-1,551, 25); at the breakout without +52 / +140 (-1,906, 33); A with boxes -5 / +83 (-1,067, 15); A without boxes +80 / +142 (-1,438, 23); A + B with boxes +1 / +87 (-1,066, 17); A + B without boxes +81 / +130 (-1,343, 23); B alone +5 / -11.
A resting order at the line itself is worse: it fills on every break that fails (ideas that never come back earned +0.9R, filled ones -0.1R). A stop behind the retest instead of 3 ATR loses in both periods. B on every time frame or without the trend loses.

## Fake breakout of the value area with the retest, Jan 2 2027 (a reel the owner sent; stills only, sound not heard)
Rule: a candle closes below VAL, a candle closes back inside, price retests VAL and holds; stop under VAL, target the POC. Mirrored for shorts. `fakeout.py`, 8 coins, 0.10% cost, 2018-22 / 2023-26.
- As shown in the reel (96 candles, no filter): 15m -0.24 / -0.31R a trade, 30m -0.19 / -0.22, 1h -0.19 / -0.16, 4h -0.02 / -0.07. Before costs about zero or below. Waiting for the retest (step 4) gains only 0.01 to 0.03R on 15m and 30m, nothing on 1h; on 4h it goes from -0.12 / -0.07 to about zero.
- 720 versions: 13 above zero in both periods. Best chosen on 2018-22: 4h with the 200 EMA trend, target the far edge, at least 1:2: +0.55 (182 trades) / +0.12 (204 trades, t 0.7), about one trade a week on 8 coins.
- `fakeout_money.py`, on the live Breakout (retest + failed break, value rule, no four boxes), $ a week from $6,437 at 0.75%, 2021-22 / 2023-26, worst week: as live +81 / +130 (-1,592 / -1,343); out when a candle closes back inside value +27 / +112 (-1,268 / -1,028); out after all 4 steps +61 / +119 (-1,379 / -1,107); live + the best 4h version +86 / +126 (-1,592 / -1,343). Nothing better, so not in the bot.
- With the bot's own stop and target (3 ATR, 1:4; the owner: "add it, because it is often caught by fake breakouts, take profit and stop as now"), `fakeout_own.py`: the 4h entry with the trend +0.34R (199) / -0.13R (247). Breakout trades in the direction that just failed on 4h, within 24 hours: -0.06R 2018-22, +0.12R 2023-26, against +0.09 / +0.13 for the rest. Blocking on 1h as well, or longer, costs money.
- BUILT, strategy.learn.fake: 24 hours no trade in the direction that failed on 4h, and the 4h entry the other way with the trend. $ a week 2021-22 / 2023-26: +94 / +110 (without +81 / +130), worst week -1,475 / -1,203 (without -1,592 / -1,343), 21 to 22 trades a week. So milder worst weeks, not more money.
- `fakeout_parity.py`: the bot finds every moment of the research (5,444 of 5,444) and 275 more, where the research used candles that had not come yet; the dollars above are with the bot's own moments.
