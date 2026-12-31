# The way out from the post James recorded (Dec 31 2026)

James: "Pelajari dan tiru cara trailing stop nya", with a 48 second screen recording (no sound) of a post by @AI__Brain about buying new tokens on spot. Read from still frames. Its exit: sell 50% at +60%, then stop to the entry, the rest at +150% or 25% under the high, hard stop -30%, close after 6 hours when still within 10%. The post calls its example trade simulated, fees not included.

Script: research/trial-scalp/video-exit.mjs (B=1: BNB LTC ADA LINK), the live entries (15m gap), sizes, limits and 0.10% fees, 1 minute candles. The first stop stands for the post's 30%, so +60% = 1:2 and +150% = 1:5. "percent of margin" takes the numbers as a futures app shows them.
In one candle that reaches both, the stop counts first.

BTC ETH SOL XRP, $ a month:
```
live                       18-22   2368 /mo | w/o best 10   -502 | 1.51/day | stop 0.70% | won 14% stopped 73% | dd  16145 row 26 | hold 3.1h 
                           22-26   2396 /mo | w/o best 10   -265 | 1.37/day | stop 0.70% | won 12% stopped 75% | dd  15370 row 21 | hold 4.0h
post                       18-22   -908 /mo | w/o best 10  -1012 | 3.72/day | stop 0.70% | won 31% stopped 58% | dd  43977 row 20 | hold 2.0h 
                           22-26  -1323 /mo | w/o best 10  -1426 | 3.64/day | stop 0.70% | won 28% stopped 54% | dd  66985 row 17 | hold 2.8h
post, percent of margin    18-22  -2242 /mo | w/o best 10  -2284 | 4.91/day | stop 0.24% | won 34% stopped 64% | dd 107771 row 20 | hold 0.4h 
                           22-26  -2284 /mo | w/o best 10  -2326 | 4.60/day | stop 0.60% | won 32% stopped 63% | dd 110097 row 21 | hold 0.9h
post, no time stop         18-22   -730 /mo | w/o best 10   -834 | 3.42/day | stop 0.70% | won 36% stopped 64% | dd  35622 row 17 | hold 2.0h 
                           22-26  -1129 /mo | w/o best 10  -1232 | 3.17/day | stop 0.70% | won 34% stopped 66% | dd  60345 row 17 | hold 2.6h
post, no target            18-22   -857 /mo | w/o best 10  -1082 | 3.64/day | stop 0.70% | won 31% stopped 58% | dd  41759 row 21 | hold 2.1h 
                           22-26  -1218 /mo | w/o best 10  -1423 | 3.54/day | stop 0.70% | won 28% stopped 54% | dd  61646 row 17 | hold 2.9h
post, no time stop or target 18-22   -698 /mo | w/o best 10   -910 | 3.32/day | stop 0.70% | won 36% stopped 64% | dd  33939 row 18 | hold 2.0h 
                           22-26  -1117 /mo | w/o best 10  -1318 | 3.07/day | stop 0.70% | won 34% stopped 66% | dd  58797 row 22 | hold 2.7h
trail only                 18-22   -756 /mo | w/o best 10  -1129 | 3.32/day | stop 0.70% | won 36% stopped 64% | dd  36956 row 18 | hold 2.0h 
                           22-26  -1017 /mo | w/o best 10  -1375 | 3.07/day | stop 0.70% | won 34% stopped 66% | dd  55994 row 22 | hold 2.7h
trail only, wider 40%      18-22    274 /mo | w/o best 10  -1148 | 2.41/day | stop 0.70% | won 24% stopped 64% | dd  21464 row 21 | hold 2.6h 
                           22-26    501 /mo | w/o best 10   -842 | 2.09/day | stop 0.70% | won 23% stopped 66% | dd  28592 row 18 | hold 3.4h
twice as far (4R, 10R)     18-22   -780 /mo | w/o best 10   -983 | 2.60/day | stop 0.70% | won 21% stopped 79% | dd  45952 row 37 | hold 2.6h 
                           22-26   -528 /mo | w/o best 10   -729 | 2.48/day | stop 0.70% | won 22% stopped 78% | dd  35923 row 31 | hold 3.6h
twice as far, no target    18-22   -738 /mo | w/o best 10  -1055 | 2.56/day | stop 0.70% | won 21% stopped 79% | dd  45262 row 37 | hold 2.6h 
                           22-26   -544 /mo | w/o best 10   -839 | 2.43/day | stop 0.70% | won 22% stopped 78% | dd  36003 row 31 | hold 3.6h
live + time stop           18-22   2101 /mo | w/o best 10   -834 | 1.91/day | stop 0.70% | won 11% stopped 60% | dd  14450 row 17 | hold 3.2h 
                           22-26   2161 /mo | w/o best 10   -401 | 1.83/day | stop 0.70% | won 9% stopped 56% | dd  15009 row 17 | hold 4.3h
live + half at 2R          18-22    980 /mo | w/o best 10   -479 | 1.51/day | stop 0.70% | won 34% stopped 65% | dd  15471 row 21 | hold 3.1h 
                           22-26    875 /mo | w/o best 10   -477 | 1.37/day | stop 0.70% | won 30% stopped 67% | dd  10951 row 21 | hold 4.0h
live + half at 3R          18-22   1083 /mo | w/o best 10   -389 | 1.51/day | stop 0.70% | won 27% stopped 73% | dd  16039 row 26 | hold 3.1h 
                           22-26    810 /mo | w/o best 10   -555 | 1.37/day | stop 0.70% | won 25% stopped 75% | dd  14459 row 21 | hold 4.0h
```

BNB LTC ADA LINK (never used to choose):
```
live                       18-22   1982 /mo | w/o best 10  -1276 | 1.86/day | stop 0.76% | won 13% stopped 74% | dd  23557 row 38 | hold 2.5h 
                           22-26    243 /mo | w/o best 10  -1547 | 1.68/day | stop 0.70% | won 12% stopped 73% | dd  22806 row 25 | hold 3.3h
post                       18-22  -1036 /mo | w/o best 10  -1141 | 4.13/day | stop 0.79% | won 32% stopped 60% | dd  51378 row 14 | hold 1.7h 
                           22-26  -1986 /mo | w/o best 10  -2088 | 3.75/day | stop 0.70% | won 29% stopped 59% | dd 100888 row 18 | hold 2.3h
post, no time stop         18-22  -1020 /mo | w/o best 10  -1125 | 3.78/day | stop 0.79% | won 34% stopped 66% | dd  50543 row 17 | hold 1.7h 
                           22-26  -1677 /mo | w/o best 10  -1780 | 3.39/day | stop 0.70% | won 34% stopped 66% | dd  84664 row 19 | hold 2.3h
trail only, wider 40%      18-22   -615 /mo | w/o best 10  -1505 | 2.79/day | stop 0.79% | won 24% stopped 65% | dd  41996 row 27 | hold 2.2h 
                           22-26   -958 /mo | w/o best 10  -1721 | 2.45/day | stop 0.70% | won 22% stopped 66% | dd  57869 row 36 | hold 2.8h
live + half at 2R          18-22    733 /mo | w/o best 10   -919 | 1.86/day | stop 0.76% | won 33% stopped 66% | dd  15898 row 15 | hold 2.5h 
                           22-26   -146 /mo | w/o best 10  -1063 | 1.68/day | stop 0.70% | won 34% stopped 64% | dd  20051 row 19 | hold 3.3h
```

The way out wins more often (about 30% against 13%) but cuts the few long trades that pay for the stops. Nothing built.
