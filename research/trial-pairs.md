# Two coins open at once, one long and one short (Dec 31 2026)

Asked after ETH long and XRP short were open together. The bot buys the strongest coin and sells the weakest, each with its own 15m trend, so this is by design.
Every live-rule trade of 8 years (trial-scalp/pairs.py, three scripts one after the other), A = BTC ETH SOL XRP, B = BNB LTC ADA LINK. $ a month 2018-22 / 2022-26; largest drop.

| Rule | A | drop A | B |
|---|---|---|---|
| Live, up to 4, both sides allowed | +2,279 / +1,963 | 21,125 / 22,457 | +498 / -24 |
| Same direction only | +1,631 / +2,161 | 29,637 / 19,713 | +1,721 / -475 |
| One position at a time | +1,644 / +849 | 20,490 / 18,689 | +1,727 / -295 |
| At most 2 | +2,371 / +1,187 | 19,931 / 27,595 | +576 / +35 |
| Half size while the opposite side is open | +1,866 / +1,886 | 19,644 / 19,417 | -403 / +38 |
| Never bigger than the opposite position | +1,316 / +1,563 | 27,593 / 22,245 | -850 / +349 |
| Pure pair, $10,000 long strongest and short weakest over 7 days, daily | +897 / +383 | | +618 / -158 |

Opposite pairs opened within an hour of each other (276 on A): both win 1-2%, one wins 45%, none 54%; average +$159 / +$69 a pair, median below zero.
Literature: in crypto the evidence for long winners / short losers is weak, for following a coin's own trend strong (Time Series and Cross Sectional Momentum in the Cryptocurrency Market, acfr.aut.ac.nz 918729).

## Built on Dec 31 2026

`strategy.trial.one`: nothing opens against the side another coin holds or waits for, and a waiting order is taken away once the other side is open. Its numbers in trial.json come from `ONE=1 node research/trial-full.mjs`: +$1,624 a month in 2018-22 and +$2,162 in 2022-26, deepest drop $30,267 and $19,487. That run compares filled trades only. The live bot also holds back a setup while another coin's order waits the other way, so it can trade a little less.
