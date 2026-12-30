# Scalping ways out on the Trial's entries (Dec 31 2026)

Asked after the owner closed an XRP short by hand at +$29. Same entries, live sizes, 0.10% fees, 8 years of 1m candles; $ a month 2018-22 / 2022-26. "won" = clearly more than zero. In a trade both ways out in one candle count as the stop, a target never in the candle of the fill.
Variants in trial-scalp/variants.mjs: `part` (half closed at n R) and `tp` (all closed at n R) were added to the trail exit of a scratch copy of bot/trial.mjs, not to the bot.

| Way out | BTC ETH SOL XRP | won | BNB LTC ADA LINK (check) |
|---|---|---|---|
| Live, trailing in steps | +$2,279 / +$1,963 | 12-13% | +$498 / -$24 |
| All at 1:0.5 | -$4,641 / -$4,344 | 65% above zero or near it | |
| All at 1:1 | -$3,926 / -$3,636 | 49% | -$4,020 / -$3,085 |
| All at 1:1.5 | -$3,594 / -$3,122 | 40% | |
| All at 1:2 | -$2,998 / -$3,093 | 33-34% | |
| Trailing from 1:0.5, keeps 50% / 70% | -$3,831 / -$3,407, -$4,168 / -$3,748 | 21-29% | |
| Trailing from 1:1, keeps 50% / 70% | -$2,801 / -$2,746, -$3,443 / -$3,144 | 48-49% | |
| Trailing from 1:2, keeps 50% | -$1,127 / -$2,334 | 33% | |
| Small profit locked at 1:1, then steps | +$615 / +$114 | 6-7% | -$1,408 / -$959 |
| Small profit locked at 1:1.5, then steps | +$1,807 / +$1,202 | 9% | -$399 / -$591 |
| Small profit locked at 1:2, then steps | +$2,305 / +$1,193 | 10-11% | -$658 / -$495 |
| Half at 1:0.5, rest in steps | +$102 / +$182 | | -$1,014 / -$807 |
| Half at 1:1, rest in steps | +$139 / +$228 | 25-26% | -$1,031 / -$696 |
| Half at 1:2 / 1:3, rest in steps | +$247 / +$205, +$390 / +$264 | 25-30% | 1:3: -$958 / -$544 |

Small targets are about zero before fees (-$757 to +$310 a month), and the fees of about 200 trades a month (-$3,300 to -$3,900) finish them. Everything that secures earlier costs money; nothing is better than the live way out in both halves.
