# How often is "Turn and a new FVG" met, and would his exact way of measuring help? (Dec 31 2026)

**It is met.** With the bot's own code, counted without open positions, over 180 days: 13.7 complete setups a day over the 4 coins (2 to 30, median 14), usually 1 hour apart, longest wait 28.8 hours. Dec 30 had only 4. The tick shows only while the order waits, at most 20 minutes.

**Where breaks fail** (1 year of 1m candles, only the coin and side that may trade): 42 breaks a day. 18 complete (before the bot's own waiting and position rules), 10.5 weak candle, 8.6 gap too shallow (under half of the move), 4.2 no gap, 0.7 too deep, 0.1 stop size.

**Two differences from the transcripts.** He draws the pullback from the start to the end of the move once the move has ended, and picks among all gaps of that move. The bot measures in the first 3 candles after the break and looks only at the newest gap.

8 years, live settings with the 20-minute wait, $ a month 2018-22 / 2022-26:

| Rule | Setups a day | BTC ETH SOL XRP | BNB LTC ADA LINK (check) |
|---|---|---|---|
| Live | 13.7 | +$2,279 / +$1,963 | +$498 / -$24 |
| Any gap of the move in the zone | 16.3 | +$2,101 / +$1,914 | +$128 / +$54 |
| Same, measured up to 10 minutes while the move runs on | 19.8 | +$2,074 / +$1,497 | +$108 / -$78 |
| Any gap past the half | 16.4 | +$2,338 / +$1,603 | -$2,423 / -$136 |
| No pullback rule | more, 16-24% more trades | +$2,068 / +$2,265 | +$283 / -$564 |
| Newest gap, measured 5 / 10 / 20 minutes | | +$1,786 / +$1,654, +$2,145 / +$1,570, +$2,049 / +$1,586 | not run |

None is clearly better. An outside test of his method (pynesys.io, ETH, 8,791 trades) found 16.1% reaching 4R and no profit before fees.
Videos on YouTube and Instagram could not be opened (bot check, sign-in); sources were transcripts and articles.
