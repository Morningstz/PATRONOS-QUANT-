# Patronos Day Trade Trial, 8 years of 1 minute candles

BTC, ETH, SOL, XRP · Dec 24 2018 (SOL from Aug 2020) to Dec 24 2026 · margin $100 x 125 = a $12,500 position, smaller when the stop and the fees would cost more than $100 · cost 0.10% of the position per trade · the bot's own limits (2 positions, 3 losses or 10 trades a day). The 5% daily loss stop of the account and slippage at the stop are not in it.

Of 60 versions, after fees: 0 positive in 2018-22, 0 in 2022-26. Until Dec 25 2026 the trial risked $100 before fees with stops from 0.25%, so its positions were up to about $40,000 and it lost $7,173 a month on average (commit 4d7e72a).

## The version in the app (1:4, and 1:3 as a choice)

| Smallest stop, target, stop rule, hours | 2018-22 a month | 2022-26 a month | 2022-26 before fees | Trades | Won / at entry | Middle win / loss | Months up |
|---|---|---|---|---|---|---|---|
| 0.70% · 1:4 · stop stays · 24 hours | -$997 | -$1,125 | +$63 | 4660 | 20% / 0% | +$332 / -$99 | 12 of 49 |
| 0.70% · 1:3 · stop stays · 24 hours | -$1,437 | -$1,131 | +$199 | 5219 | 26% / 0% | +$246 / -$99 | 9 of 49 |

## All versions

| Smallest stop, target, stop rule, hours | 2018-22 a month | 2022-26 a month | 2022-26 before fees | Trades | Won / at entry | Middle win / loss | Months up |
|---|---|---|---|---|---|---|---|
| 0.80% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$69 | -$205 | +$35 | 1026 | 28% / 0% | +$269 / -$100 | 19 of 49 |
| 0.70% · 1:4 · stop stays · New York 9:30-11:30 | -$78 | -$204 | +$62 | 1053 | 21% / 0% | +$331 / -$99 | 21 of 49 |
| 0.80% · 1:4 · stop stays · New York 9:30-11:30 | -$16 | -$267 | -$26 | 1034 | 20% / 0% | +$344 / -$100 | 18 of 49 |
| 0.80% · 1:3 · stop stays · New York 9:30-11:30 | -$105 | -$239 | +$7 | 1053 | 25% / 0% | +$255 / -$100 | 17 of 49 |
| 0.60% · 1:4 · stop stays · New York 9:30-11:30 | -$199 | -$208 | +$71 | 1080 | 21% / 0% | +$281 / -$87 | 13 of 49 |
| 0.70% · 1:4 · stop to entry · New York 9:30-11:30 | -$147 | -$264 | +$29 | 1155 | 7% / 60% | +$328 / -$97 | 16 of 49 |
| 0.80% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$162 | -$256 | +$12 | 1147 | 9% / 60% | +$147 / -$100 | 17 of 49 |
| 0.80% · 1:3 · stop to entry · New York 9:30-11:30 | -$175 | -$248 | +$22 | 1155 | 8% / 61% | +$255 / -$100 | 18 of 49 |
| 0.25% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$202 | -$240 | +$44 | 1094 | 29% / 0% | +$70 / -$44 | 10 of 49 |
| 0.70% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$145 | -$304 | -$39 | 1048 | 27% / 0% | +$242 / -$99 | 16 of 49 |
| 0.70% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$186 | -$268 | +$24 | 1151 | 10% / 56% | +$165 / -$97 | 14 of 49 |
| 0.80% · 1:4 · stop to entry · New York 9:30-11:30 | -$187 | -$269 | +$0 | 1151 | 6% / 63% | +$343 / -$100 | 17 of 49 |
| 0.70% · 1:3 · stop stays · New York 9:30-11:30 | -$181 | -$278 | -$7 | 1072 | 25% / 0% | +$245 / -$99 | 15 of 49 |
| 0.25% · 1:4 · stop stays · New York 9:30-11:30 | -$202 | -$259 | +$26 | 1098 | 21% / 0% | +$111 / -$44 | 8 of 49 |
| 0.70% · 1:3 · stop to entry · New York 9:30-11:30 | -$176 | -$290 | +$5 | 1163 | 8% / 58% | +$243 / -$97 | 11 of 49 |
| 0.60% · 1:4 · stop to entry · New York 9:30-11:30 | -$207 | -$269 | +$33 | 1168 | 7% / 57% | +$277 / -$85 | 13 of 49 |
| 0.25% · 1:4 · stop to entry · New York 9:30-11:30 | -$222 | -$254 | +$39 | 1126 | 11% / 38% | +$111 / -$43 | 8 of 49 |
| 0.25% · 1:3 · stop stays · New York 9:30-11:30 | -$213 | -$265 | +$23 | 1107 | 26% / 0% | +$81 / -$44 | 9 of 49 |
| 0.25% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$228 | -$253 | +$38 | 1123 | 17% / 31% | +$51 / -$43 | 10 of 49 |
| 0.25% · 1:3 · stop to entry · New York 9:30-11:30 | -$233 | -$249 | +$45 | 1131 | 15% / 33% | +$80 / -$43 | 8 of 49 |
| 0.60% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$189 | -$297 | -$19 | 1075 | 27% / 0% | +$203 / -$86 | 12 of 49 |
| 0.60% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$215 | -$281 | +$20 | 1165 | 11% / 54% | +$188 / -$85 | 15 of 49 |
| 0.60% · 1:3 · stop to entry · New York 9:30-11:30 | -$243 | -$299 | +$4 | 1173 | 9% / 55% | +$204 / -$85 | 9 of 49 |
| 0.40% · half at key level, rest at next · stop to entry · New York 9:30-11:30 | -$245 | -$301 | -$2 | 1153 | 13% / 42% | +$89 / -$61 | 7 of 49 |
| 0.40% · half at key level, rest at next · stop stays · New York 9:30-11:30 | -$227 | -$326 | -$38 | 1109 | 27% / 0% | +$124 / -$62 | 11 of 49 |
| 0.60% · 1:3 · stop stays · New York 9:30-11:30 | -$249 | -$312 | -$31 | 1089 | 25% / 0% | +$208 / -$87 | 13 of 49 |
| 0.40% · 1:4 · stop to entry · New York 9:30-11:30 | -$245 | -$321 | -$21 | 1158 | 8% / 47% | +$179 / -$61 | 10 of 49 |
| 0.40% · 1:4 · stop stays · New York 9:30-11:30 | -$225 | -$348 | -$61 | 1106 | 19% / 0% | +$183 / -$62 | 8 of 49 |
| 0.40% · 1:3 · stop stays · New York 9:30-11:30 | -$216 | -$362 | -$72 | 1120 | 23% / 0% | +$135 / -$62 | 9 of 49 |
| 0.40% · 1:3 · stop to entry · New York 9:30-11:30 | -$269 | -$340 | -$37 | 1166 | 10% / 44% | +$133 / -$61 | 2 of 49 |
| 0.80% · 1:4 · stop stays · 24 hours | -$824 | -$833 | +$178 | 4320 | 20% / 0% | +$344 / -$100 | 17 of 49 |
| 0.80% · 1:3 · stop stays · 24 hours | -$1,087 | -$682 | +$438 | 4794 | 26% / 0% | +$255 / -$100 | 21 of 49 |
| 0.80% · half at key level, rest at next · stop stays · 24 hours | -$1,058 | -$1,005 | +$19 | 4381 | 28% / 0% | +$278 / -$100 | 11 of 49 |
| 0.70% · 1:4 · stop stays · 24 hours | -$997 | -$1,125 | +$63 | 4660 | 20% / 0% | +$332 / -$99 | 12 of 49 |
| 0.70% · half at key level, rest at next · stop stays · 24 hours | -$1,267 | -$1,080 | +$148 | 4818 | 28% / 0% | +$248 / -$99 | 14 of 49 |
| 0.60% · 1:4 · stop stays · 24 hours | -$1,380 | -$1,062 | +$243 | 5031 | 21% / 0% | +$283 / -$87 | 14 of 49 |
| 0.60% · half at key level, rest at next · stop stays · 24 hours | -$1,450 | -$1,085 | +$260 | 5185 | 29% / 0% | +$207 / -$87 | 9 of 49 |
| 0.70% · 1:3 · stop stays · 24 hours | -$1,437 | -$1,131 | +$199 | 5219 | 26% / 0% | +$246 / -$99 | 9 of 49 |
| 0.25% · 1:4 · stop stays · 24 hours | -$1,301 | -$1,295 | +$226 | 5845 | 21% / 0% | +$109 / -$43 | 1 of 49 |
| 0.40% · 1:4 · stop stays · 24 hours | -$1,446 | -$1,179 | +$279 | 5604 | 21% / 0% | +$183 / -$62 | 4 of 49 |
| 0.60% · 1:3 · stop stays · 24 hours | -$1,472 | -$1,192 | +$243 | 5532 | 26% / 0% | +$209 / -$87 | 5 of 49 |
| 0.40% · half at key level, rest at next · stop stays · 24 hours | -$1,519 | -$1,195 | +$359 | 5972 | 29% / 0% | +$132 / -$62 | 3 of 49 |
| 0.40% · 1:3 · stop stays · 24 hours | -$1,457 | -$1,271 | +$302 | 6044 | 26% / 0% | +$134 / -$62 | 2 of 49 |
| 0.25% · 1:3 · stop stays · 24 hours | -$1,408 | -$1,432 | +$176 | 6179 | 26% / 0% | +$79 / -$43 | 1 of 49 |
| 0.25% · half at key level, rest at next · stop stays · 24 hours | -$1,497 | -$1,468 | +$151 | 6220 | 29% / 0% | +$71 / -$43 | 0 of 49 |
| 0.25% · 1:3 · stop to entry · 24 hours | -$1,948 | -$2,157 | +$346 | 9617 | 9% / 48% | +$78 / -$43 | 0 of 49 |
| 0.25% · 1:4 · stop to entry · 24 hours | -$1,973 | -$2,170 | +$330 | 9607 | 7% / 51% | +$107 / -$43 | 0 of 49 |
| 0.25% · half at key level, rest at next · stop to entry · 24 hours | -$2,013 | -$2,160 | +$338 | 9596 | 11% / 47% | +$58 / -$43 | 0 of 49 |
| 0.80% · 1:4 · stop to entry · 24 hours | -$2,393 | -$2,278 | +$434 | 11583 | 4% / 74% | +$343 / -$100 | 2 of 49 |
| 0.80% · half at key level, rest at next · stop to entry · 24 hours | -$2,472 | -$2,275 | +$379 | 11339 | 6% / 72% | +$262 / -$100 | 2 of 49 |
| 0.40% · 1:3 · stop to entry · 24 hours | -$2,303 | -$2,483 | +$355 | 10907 | 7% / 59% | +$131 / -$61 | 0 of 49 |
| 0.40% · 1:4 · stop to entry · 24 hours | -$2,405 | -$2,428 | +$398 | 10862 | 5% / 61% | +$178 / -$61 | 0 of 49 |
| 0.40% · half at key level, rest at next · stop to entry · 24 hours | -$2,407 | -$2,428 | +$378 | 10783 | 9% / 58% | +$104 / -$61 | 0 of 49 |
| 0.80% · 1:3 · stop to entry · 24 hours | -$2,555 | -$2,383 | +$404 | 11908 | 5% / 73% | +$254 / -$100 | 2 of 49 |
| 0.70% · half at key level, rest at next · stop to entry · 24 hours | -$2,572 | -$2,546 | +$385 | 11460 | 6% / 69% | +$210 / -$98 | 2 of 49 |
| 0.60% · half at key level, rest at next · stop to entry · 24 hours | -$2,601 | -$2,557 | +$425 | 11485 | 7% / 66% | +$130 / -$86 | 0 of 49 |
| 0.60% · 1:4 · stop to entry · 24 hours | -$2,584 | -$2,588 | +$429 | 11621 | 4% / 69% | +$277 / -$86 | 0 of 49 |
| 0.70% · 1:3 · stop to entry · 24 hours | -$2,586 | -$2,608 | +$429 | 11873 | 5% / 70% | +$242 / -$98 | 1 of 49 |
| 0.70% · 1:4 · stop to entry · 24 hours | -$2,590 | -$2,604 | +$371 | 11634 | 4% / 72% | +$326 / -$98 | 2 of 49 |
| 0.60% · 1:3 · stop to entry · 24 hours | -$2,627 | -$2,574 | +$477 | 11753 | 6% / 68% | +$205 / -$86 | 0 of 49 |
