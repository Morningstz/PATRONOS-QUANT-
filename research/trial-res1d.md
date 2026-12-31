# Shorting a coin that rose into daily resistance (Dec 31 2026)

James: "Pelajari saat eth naik banyak dan menyentuh resistance di 1 Day seperti trade terakhir yang membuat rugi apa bisa membuat posisi short?" Scripts: research/trial-scalp/res1d.mjs (B=1 for BNB LTC ADA LINK), res1d_touch.py.

The trade: ETH long 1,650.51 at 13:37 WIB, stopped at 1,642.25 at 13:52, -$140.06 after fees. ETH had risen from 1,533.89 (Dec 30 low) to 1,659.90 at about 08:15 WIB. The daily high of Dec 3, the last one before the crash, is 1,670.97. The day made a second, lower top at 1,656.15 (13:00), went to 1,638.56 (14:00) and was back at 1,647 at 14:32.
The bot could not short ETH: it was the strongest of the four coins, and the bot shorts only the weakest while the 15m trend is down.

First touch of a daily swing high of the last 120 days, 8 years: falls 2% before it rises 2%

| | all | up 3% or more in 24h | up 6% or more |
|---|---|---|---|
| ETH | 44% of 277 | 44% of 183 | 54% of 74 |
| BTC ETH SOL XRP | 43% of 1,083 | 42% of 672 | 44% of 299 |
| BNB LTC ADA LINK | 46% of 1,118 | 47% of 745 | 52% of 359 |

Shorts with the bot's sizes, exits and fees, $ a month 2018-22 / 2022-26 (first the four coins, then the unseen four):

| Short | BTC ETH SOL XRP | BNB LTC ADA LINK |
|---|---|---|
| limit at the level, coin up 3% | -772 / -354 | -768 / -520 |
| 15m candle through and closed back, up 3% | -435 / -141 | -254 / -591 |
| 15m trend turned down first, up 3% | -399 / +304 | -648 / -438 |
| the 50-day average instead, turn first, up 3% | +105 / +129 | -209 / +32 |
| the opposite: BUY the 15m close above the level | +284 / +1,535 | -4 / +600 |

Added to the live rules, the turn version (up 3%) gave +2,820 / +2,490 instead of +2,491 / +2,218, but on the unseen coins +1,612 / -56 instead of +2,180 / +43. No long within 1% under a level: +2,489 / +2,331; within 2%: +1,660 / +2,103; within 4%: +975 / +1,843.
Not robust: nothing built.

Sources: Osler, New York Fed (trends stopped at published levels 60.8% of the time against 56.2% at arbitrary ones, currencies): https://www.newyorkfed.org/medialibrary/media/research/epr/00v06n2/0007osle.html ; arXiv 2101.07410 (more earlier bounces make another more likely, it fades with time); sweep reversals wait for a 15m close back through the structure: https://dailypriceaction.com/blog/liquidity-sweep-reversals/ ; ETH levels of the day: https://thecryptobasic.com/2026/12/31/ethereum-futures-positions-hit-a-weekly-high-as-eth-closes-in-on-1660/
