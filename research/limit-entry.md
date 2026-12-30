# Entry at the exact middle of the 1 minute gap with a waiting limit order (Dec 30 2026)

The owner chose this on a card ("Limit tepat di 50% FVG"). Before: the bot bought at the close of the 1 minute candle that touched a price 10% of the gap before the middle.

- Binance Demo refuses the close-all stop while there is no position (-4509) and accepts a normal stop order of the same size next to the waiting limit order. Both tried for real
  with a small XRP order on Dec 30 2026 (`{limitTest: "XRP"}` to bot-tick). After the fill the stop is swapped for the close-all one at the next minute's check.
- 8 years, bot's own code, live settings, 0.10% fees, $ a month 2018-22 / 2022-26: before +$1,988 / +$1,792, now +$1,842 / +$1,945; largest drop $20,345 / $17,472, 12 to 13% clear wins,
  up to 24 / 25 losses in a row. No clear difference in result: the reason for the change is that the entry follows the method.
- Test assumption: the order fills when a candle touches its price. A real order can miss a bare touch.
