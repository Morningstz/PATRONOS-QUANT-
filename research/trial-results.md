# Patronos Day Trade Trial, 8 years of 1 minute candles

BTC, ETH, SOL, XRP · Dec 24 2018 (SOL from Aug 2020) to Dec 24 2026 · margin $200 x 100 = a $20,000 position, smaller when the stop and the fees would cost more than $100 · cost 0.10% of the position per trade · the bot's own limits (2 positions, 3 losses or 10 trades a day). The 5% daily loss stop of the account and slippage at the stop are not in it.

Of 60 versions, after fees: 0 positive in 2018-22, 0 in 2022-26. Until Dec 25 2026 the trial risked $100 before fees with stops from 0.25%, so its positions were up to about $40,000 and it lost $7,173 a month on average (commit 4d7e72a).

## The version in the app: $200 x 100 at 1:4, and the other buttons

| Smallest stop, target, stop rule, hours | 2018-22 a month | 2022-26 a month | 2022-26 before fees | Trades | Won / at entry | Middle win / loss | Months up |
|---|---|---|---|---|---|---|---|
| $200 x 100 · 0.40% · 1:4 · stop stays · 24 hours | -$2,197 | -$1,832 | +$432 | 5604 | 21% / 0% | +$293 / -$99 | 4 of 49 |
| $200 x 100 · 0.40% · 1:3 · stop stays · 24 hours | -$2,223 | -$1,987 | +$456 | 6044 | 26% / 0% | +$215 / -$98 | 2 of 49 |
| $100 x 125 · 0.70% · 1:4 · stop stays · 24 hours | -$997 | -$1,125 | +$63 | 4660 | 20% / 0% | +$332 / -$99 | 12 of 49 |
| $100 x 125 · 0.70% · 1:3 · stop stays · 24 hours | -$1,437 | -$1,131 | +$199 | 5219 | 26% / 0% | +$246 / -$99 | 9 of 49 |

## All versions

| Smallest stop, target, stop rule, hours | 2018-22 a month | 2022-26 a month | 2022-26 before fees | Trades | Won / at entry | Middle win / loss | Months up |
|---|---|---|---|---|---|---|---|
| 0.70% · 1:4 · stop stays · New York 9:30-11:30 | -$57 | -$206 | +$75 | 1053 | 21% / 0% | +$336 / -$100 | 20 of 49 |
| 0.80% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$64 | -$204 | +$38 | 1026 | 28% / 0% | +$280 / -$100 | 20 of 49 |
| 0.80% · 1:4 · stop stays · New York 9:30-11:30 | -$10 | -$262 | -$18 | 1034 | 20% / 0% | +$344 / -$100 | 18 of 49 |
| 0.80% · 1:3 · stop stays · New York 9:30-11:30 | -$101 | -$237 | +$12 | 1053 | 25% / 0% | +$255 / -$100 | 17 of 49 |
| 0.70% · 1:4 · stop to entry · New York 9:30-11:30 | -$140 | -$276 | +$33 | 1155 | 7% / 60% | +$336 / -$100 | 18 of 49 |
| 0.80% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$160 | -$256 | +$15 | 1147 | 9% / 60% | +$147 / -$100 | 16 of 49 |
| 0.80% · 1:3 · stop to entry · New York 9:30-11:30 | -$175 | -$248 | +$26 | 1155 | 8% / 61% | +$255 / -$100 | 18 of 49 |
| 0.70% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$132 | -$317 | -$38 | 1048 | 27% / 0% | +$264 / -$100 | 16 of 49 |
| 0.60% · 1:4 · stop stays · New York 9:30-11:30 | -$218 | -$234 | +$95 | 1080 | 21% / 0% | +$327 / -$100 | 16 of 49 |
| 0.80% · 1:4 · stop to entry · New York 9:30-11:30 | -$186 | -$267 | +$5 | 1151 | 6% / 63% | +$343 / -$100 | 17 of 49 |
| 0.70% · 1:3 · stop stays · New York 9:30-11:30 | -$169 | -$287 | -$2 | 1072 | 25% / 0% | +$249 / -$100 | 14 of 49 |
| 0.70% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$182 | -$282 | +$25 | 1151 | 10% / 56% | +$229 / -$100 | 16 of 49 |
| 0.70% · 1:3 · stop to entry · New York 9:30-11:30 | -$174 | -$304 | +$6 | 1163 | 8% / 58% | +$249 / -$100 | 13 of 49 |
| 0.60% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$205 | -$339 | -$12 | 1075 | 27% / 0% | +$264 / -$100 | 13 of 49 |
| 0.60% · 1:4 · stop to entry · New York 9:30-11:30 | -$231 | -$316 | +$41 | 1168 | 7% / 57% | +$326 / -$100 | 12 of 49 |
| 0.60% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$240 | -$333 | +$23 | 1165 | 11% / 54% | +$265 / -$100 | 13 of 49 |
| 0.60% · 1:3 · stop to entry · New York 9:30-11:30 | -$275 | -$352 | +$6 | 1173 | 9% / 55% | +$241 / -$100 | 10 of 49 |
| 0.60% · 1:3 · stop stays · New York 9:30-11:30 | -$275 | -$357 | -$26 | 1089 | 25% / 0% | +$242 / -$100 | 14 of 49 |
| 0.25% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$320 | -$388 | +$60 | 1094 | 29% / 0% | +$105 / -$70 | 8 of 49 |
| 0.25% · 1:4 · stop stays · New York 9:30-11:30 | -$317 | -$420 | +$30 | 1098 | 21% / 0% | +$177 / -$70 | 9 of 49 |
| 0.25% · 1:4 · stop to entry · New York 9:30-11:30 | -$351 | -$405 | +$57 | 1126 | 11% / 38% | +$177 / -$69 | 6 of 49 |
| 0.25% · 1:3 · stop stays · New York 9:30-11:30 | -$335 | -$423 | +$31 | 1107 | 26% / 0% | +$129 / -$70 | 8 of 49 |
| 0.25% · 1:3 · stop to entry · New York 9:30-11:30 | -$366 | -$395 | +$68 | 1131 | 15% / 33% | +$128 / -$69 | 6 of 49 |
| 0.25% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$357 | -$406 | +$54 | 1123 | 17% / 31% | +$80 / -$69 | 7 of 49 |
| 0.40% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$367 | -$464 | -$6 | 1153 | 13% / 42% | +$135 / -$97 | 7 of 49 |
| 0.40% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$343 | -$495 | -$54 | 1109 | 27% / 0% | +$198 / -$99 | 11 of 49 |
| 0.40% · 1:4 · stop to entry · New York 9:30-11:30 | -$370 | -$493 | -$33 | 1158 | 8% / 47% | +$287 / -$97 | 9 of 49 |
| 0.40% · 1:4 · stop stays · New York 9:30-11:30 | -$336 | -$534 | -$95 | 1106 | 19% / 0% | +$293 / -$99 | 9 of 49 |
| 0.40% · 1:3 · stop stays · New York 9:30-11:30 | -$329 | -$548 | -$104 | 1120 | 23% / 0% | +$216 / -$99 | 11 of 49 |
| 0.40% · 1:3 · stop to entry · New York 9:30-11:30 | -$407 | -$522 | -$59 | 1166 | 10% / 44% | +$213 / -$97 | 2 of 49 |
| 0.80% · 1:4 · stop stays · 24 hours | -$830 | -$832 | +$185 | 4320 | 20% / 0% | +$344 / -$100 | 17 of 49 |
| 0.80% · 1:3 · stop stays · 24 hours | -$1,097 | -$680 | +$446 | 4794 | 26% / 0% | +$255 / -$100 | 21 of 49 |
| 0.80% · half at key level, rest at next · stop stays · 24 hours | -$1,069 | -$1,004 | +$26 | 4381 | 28% / 0% | +$282 / -$100 | 11 of 49 |
| 0.70% · 1:4 · stop stays · 24 hours | -$1,048 | -$1,148 | +$87 | 4660 | 20% / 0% | +$337 / -$100 | 12 of 49 |
| 0.70% · half at key level, rest at next · stop stays · 24 hours | -$1,337 | -$1,111 | +$166 | 4818 | 28% / 0% | +$272 / -$100 | 14 of 49 |
| 0.70% · 1:3 · stop stays · 24 hours | -$1,510 | -$1,158 | +$225 | 5219 | 26% / 0% | +$249 / -$100 | 9 of 49 |
| 0.60% · 1:4 · stop stays · 24 hours | -$1,634 | -$1,219 | +$304 | 5031 | 21% / 0% | +$328 / -$100 | 13 of 49 |
| 0.60% · half at key level, rest at next · stop stays · 24 hours | -$1,676 | -$1,241 | +$331 | 5185 | 29% / 0% | +$263 / -$100 | 11 of 49 |
| 0.60% · 1:3 · stop stays · 24 hours | -$1,707 | -$1,367 | +$309 | 5532 | 26% / 0% | +$242 / -$100 | 6 of 49 |
| 0.40% · 1:4 · stop stays · 24 hours | -$2,197 | -$1,832 | +$432 | 5604 | 21% / 0% | +$293 / -$99 | 4 of 49 |
| 0.25% · 1:4 · stop stays · 24 hours | -$2,053 | -$2,053 | +$371 | 5845 | 21% / 0% | +$175 / -$69 | 1 of 49 |
| 0.40% · half at key level, rest at next · stop stays · 24 hours | -$2,313 | -$1,866 | +$544 | 5972 | 29% / 0% | +$211 / -$99 | 3 of 49 |
| 0.40% · 1:3 · stop stays · 24 hours | -$2,223 | -$1,987 | +$456 | 6044 | 26% / 0% | +$215 / -$98 | 2 of 49 |
| 0.25% · 1:3 · stop stays · 24 hours | -$2,225 | -$2,279 | +$284 | 6179 | 26% / 0% | +$126 / -$69 | 1 of 49 |
| 0.80% · 1:4 · stop to entry · 24 hours | -$2,412 | -$2,275 | +$449 | 11583 | 4% / 74% | +$343 / -$100 | 2 of 49 |
| 0.25% · half at key level, rest at next · stop stays · 24 hours | -$2,357 | -$2,344 | +$235 | 6220 | 29% / 0% | +$108 / -$69 | 0 of 49 |
| 0.80% · half at key level, rest at next · stop to entry · 24 hours | -$2,493 | -$2,277 | +$389 | 11339 | 6% / 72% | +$269 / -$100 | 2 of 49 |
| 0.80% · 1:3 · stop to entry · 24 hours | -$2,578 | -$2,386 | +$414 | 11908 | 5% / 73% | +$254 / -$100 | 2 of 49 |
| 0.70% · half at key level, rest at next · stop to entry · 24 hours | -$2,668 | -$2,625 | +$411 | 11460 | 6% / 69% | +$253 / -$100 | 2 of 49 |
| 0.70% · 1:4 · stop to entry · 24 hours | -$2,687 | -$2,690 | +$393 | 11634 | 4% / 72% | +$336 / -$100 | 2 of 49 |
| 0.70% · 1:3 · stop to entry · 24 hours | -$2,683 | -$2,701 | +$446 | 11873 | 5% / 70% | +$249 / -$100 | 1 of 49 |
| 0.60% · half at key level, rest at next · stop to entry · 24 hours | -$3,028 | -$2,969 | +$513 | 11485 | 7% / 66% | +$143 / -$100 | 0 of 49 |
| 0.60% · 1:4 · stop to entry · 24 hours | -$3,016 | -$3,004 | +$519 | 11621 | 4% / 69% | +$326 / -$100 | 0 of 49 |
| 0.60% · 1:3 · stop to entry · 24 hours | -$3,059 | -$2,997 | +$567 | 11753 | 6% / 68% | +$241 / -$100 | 0 of 49 |
| 0.25% · 1:3 · stop to entry · 24 hours | -$3,072 | -$3,432 | +$557 | 9617 | 9% / 48% | +$124 / -$68 | 0 of 49 |
| 0.25% · 1:4 · stop to entry · 24 hours | -$3,104 | -$3,441 | +$543 | 9607 | 7% / 51% | +$172 / -$68 | 0 of 49 |
| 0.25% · half at key level, rest at next · stop to entry · 24 hours | -$3,159 | -$3,431 | +$548 | 9596 | 11% / 47% | +$92 / -$68 | 0 of 49 |
| 0.40% · 1:3 · stop to entry · 24 hours | -$3,514 | -$3,854 | +$566 | 10907 | 7% / 59% | +$209 / -$97 | 0 of 49 |
| 0.40% · 1:4 · stop to entry · 24 hours | -$3,641 | -$3,755 | +$646 | 10862 | 5% / 61% | +$285 / -$97 | 0 of 49 |
| 0.40% · half at key level, rest at next · stop to entry · 24 hours | -$3,655 | -$3,768 | +$602 | 10783 | 9% / 58% | +$157 / -$97 | 0 of 49 |
