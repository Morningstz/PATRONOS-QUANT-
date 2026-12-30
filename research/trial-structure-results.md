# Support, resistance and break of structure on top of the Trial (Dec 31 2026)

Asked by the owner. The Trial already needs structure twice: the 15 minute trend is the last break of a swing high or low (BOS/CHoCH), and the entry needs a 1 minute change of character.
21 additions were tried with the bot's own code, live settings, the full 20 minute wait. The rules are in trial-structure/levels.mjs (a level = 15 minute swing points of the last 160 candles within 0.3 ATR of each other; a flip = the pullback returns to the 15 minute level that broke).
Group A = BTC ETH SOL XRP. Group B = BNB LTC ADA LINK, never used to choose, run only for the few rules listed. $ a month 2018-22 / 2022-26 (trades per 4 years; largest drop).

| Addition | Group A | Group B |
|---|---|---|
| Live | +2,279 / +1,963 (4,792/4,023; 21,125/22,457) | +498 / -24 |
| 15m break at most 1h old | +2,014 / +1,357 | |
| at most 1.5h | +2,830 / +1,867 (3,566/3,141; 15,632/16,573) | -665 / -428 |
| at most 2h | +2,548 / +2,017 (3,978/3,417; 19,467/19,580) | -1,293 / -222 |
| at most 3h | +2,308 / +2,285 (4,454/3,696; 20,610/17,784) | +800 / -255 |
| at most 4h | +2,338 / +1,997 (4,612/3,885; 20,033/19,473) | +629 / +20 |
| at most 8h | +2,290 / +1,975 | |
| BOS only / CHoCH only | +1,168 / +1,268, +1,967 / +557 | |
| Flip retest only | +1,954 / +1,328 (2,370/2,179; 11,673/13,961) | -61 / -511 |
| No flip retest | +2,192 / +1,250 | |
| At a level with 2 touches | +1,636 / +2,138 (3,117/2,619; 17,917/14,442) | -491 / -497 |
| 3 touches | +1,273 / +1,393 | |
| No level | +1,772 / +1,440 | |
| At a 1h level | +1,026 / +930 | |
| No level in the way before 1R / 2R | +762 / +1,783, +1,302 / +1,930 | |
| BOS and 2 touches | +1,062 / +1,462 | |
| Extra entries, pullback 30-80%: at a flip / 3 touches / after a BOS | +2,073 / +1,946, +2,328 / +1,753, +1,855 / +2,295 | |
| Extra entries, weak break at a flip | +2,050 / +1,775 | |

Conclusion: nothing is clearly better. Fresh breaks (1.5 to 4 hours) look a little better on A and do not repeat on B. The bot was not changed.
