# Why the BTC and ETH longs of Dec 31 2026 won

Binance Demo records (ticketed read-only check) and Binance spot candles. Closed by the owner by hand at 08:53 WIB (close reason "market" on both).

| | BTC | ETH |
|---|---|---|
| Filled, WIB | 06:02 | 05:42 |
| Entry, exit | 49,670.8, 50,761.5 | 1,586.77, 1,642.61 |
| Net, after fees and funding | +$537.79 | +$866.09 |
| In times the first risk | 4.4 | 7.0 |
| Worst point first | never below entry (+0.2R) | -0.94R, 0.03% above the stop |
| Stop when closed | 50,664.2 (1:4) | 1,618.51 (1:4) |
| Net if that stop had filled | +$489 | +$486 |
| Spot at 09:15 | 50,959 (+$637) | 1,646.4 (+$925) |

A replay with the bot's code gives the same two entries. BTC spot fell to 50,671.5 at 09:03, $7 above the stop.
BTC over the hour before entry: +1.7% and +1.8%. Before the three losing longs of Dec 28-29: -0.30%, -0.11%, -0.30%.

8 years, live rules, A = BTC ETH SOL XRP, $ a month 2018-22 / 2022-26 (trial-scalp/winners.py; its input is every live trade with its best point in R):
- all trades +2,278 / +1,962. About 25% reach 3R, 17% reach 4.4R.
- BTC 1% or more with the trade in the hour before: -509 / -121 (B: -262 / -74). A strong BTC move is no reason for a trade.
- everything closed at a target instead: 4.4R -1,451 / -1,225; 7R -1,416 / -993; 15R -725 / -561. B also negative at every target.
- trades that reach 8R: median end 3.9R, 77% end below 7R, average end 11.8R. A few very long ones pay for the rest; the best 5% of trades earn about 4 times the net result.
