# Can the Day Trade Trial read the market better? (Dec 30 2026)

Asked by the owner: adapt to the market, read patterns, use the studied tricks, add quant methods. Start: the live setup of Dec 30 (BTC/ETH $200 x 125, SOL/XRP $200 x 50, $150 at most, lock from 1%, trailing from 4%, often 2).

- Group A = BTC ETH SOL XRP, the coins the live setup was chosen on. Group B = BNB LTC ADA LINK, never used before (BNB/LTC sized as BTC/ETH, ADA/LINK as SOL/XRP). 8 years of 1 minute candles. Both groups share the same years, so B is not fully independent.
- Code: research/trial-smart/ (gen.mjs writes the entries with 43 features and 8 ways out to /tmp/smart, the .py files judge them). Six filter candidates and one model were fixed before group B was opened.
- **Only one addition is better in both halves of both groups: trade only in the direction of the coin's own last 30 days** (strategy.trial.month). Dropping trades at random did as well in 0 of 300 (A) and 3 of 300 (B) tries. Lookbacks of 14 to 60 days are mostly similar, 90 days is not.
- Models (logistic, ridge, two kinds of boosted trees), each year scored by a model that saw only earlier trades: no reliable gain over the live setup, AUC 0.49 to 0.58.
- Candle patterns, volatility, volume, hours, room to the next level: none is better in both halves of both groups.
- **The live setup itself made about nothing on group B in 2022-26 (-$100 a month, deepest drop $46,993).** Its result on A is partly the luck of choosing.
- With the 30 days: still 29 of 85 starting months where $5,000 fell below $500 within a year (45 of 85 without). On B 59 against 72.
- Eight coins at once with the filter: 3 to 4 trades a day, no more money in 2022-26 than four coins.
- The bot's own code (trial-full.mjs), group A, a month 2018-22 / 2022-26: live +$2,357 / +$1,366, with 30 days +$2,844 / +$1,480, 1.9 / 1.7 trades a day, drop $13,170 / $17,027.

Columns: $ a month 2018-22, 2022-26 | the same at 0.18% cost | trades a day | deepest drop | % won | $ a month without the 10 best trades

## Group A
```
LIVE                                  2391    1754 | bad   1173    703 | n/d 3.00 2.68 | dd  17891  20544 | won  38  38 | top   -730   -562
no strongest rule                     1407     211 | bad   -884  -1764 | n/d 5.71 5.10 | dd  31302  50708 | won  37  37 | top  -2019  -2215
exit live                             2391    1754 | bad   1173    703 | n/d 3.00 2.68 | dd  17891  20544 | won  38  38 | top   -730   -562
exit nolock                           2032    2108 | bad   1005   1253 | n/d 2.50 2.15 | dd  20105  26706 | won  14  15 | top  -1107   -347
exit tr2                               588      14 | bad  -1000  -1363 | n/d 3.87 3.49 | dd  23089  41209 | won  37  37 | top  -1950  -1621
exit tr3                              1112     738 | bad   -362   -539 | n/d 3.60 3.25 | dd  15502  28394 | won  37  37 | top  -1491  -1311
exit tr8                              2004    1927 | bad    834    958 | n/d 2.85 2.45 | dd  18702  27215 | won  37  37 | top  -1116   -514
exit lock2                            2183    2261 | bad   1092   1355 | n/d 2.68 2.29 | dd  20482  19661 | won  24  24 | top   -906   -193
exit tight                            -874   -1562 | bad  -2755  -3251 | n/d 4.48 4.22 | dd  47182  86110 | won  37  37 | top  -2144  -2327
exit wide                             2295    1991 | bad   1257   1103 | n/d 2.54 2.23 | dd  19800  28392 | won  24  24 | top   -775   -463
vol busy (volr>1)                      366     761 | bad   -304    119 | n/d 1.61 1.58 | dd  26170  30142 | won  37  37 | top  -1716  -1121
vol quiet                             2445    1032 | bad   1656    344 | n/d 1.90 1.72 | dd  12730  19066 | won  37  37 | top   -136   -873
vol >1.3                              -493     464 | bad   -838    163 | n/d 0.85 0.75 | dd  24952  16644 | won  37  37 | top  -1132   -827
vol<.7                                1332     121 | bad   1007   -121 | n/d 0.78 0.60 | dd  13372   7639 | won  39  37 | top   -471   -533
last hour lively                      2392     508 | bad   1881    -59 | n/d 1.22 1.41 | dd   8172  17713 | won  38  37 | top   -432  -1336
last hour calm                        1234    1308 | bad    367    561 | n/d 2.10 1.84 | dd  14722  18516 | won  37  37 | top  -1123   -806
trending day er1>.1                   1775     715 | bad   1047     62 | n/d 1.72 1.64 | dd  13938  17316 | won  38  37 | top   -937  -1032
against day er1<0                      551    -362 | bad     98   -802 | n/d 1.11 1.05 | dd  20309  29347 | won  36  37 | top  -1166  -1200
trend 3d er3>.05                      2134    1090 | bad   1422    454 | n/d 1.65 1.55 | dd   8288  13193 | won  38  38 | top   -725   -989
trend 7d r7>0                         2772    1355 | bad   1914    573 | n/d 2.06 1.94 | dd  10865  20808 | won  39  37 | top   -379   -801
trend 30d r30>0                       2776    1862 | bad   2010   1188 | n/d 1.85 1.67 | dd  13052  15496 | won  38  36 | top   -230   -378
against 30d                           -365    -245 | bad  -1010   -865 | n/d 1.58 1.55 | dd  37544  34828 | won  37  37 | top  -1728  -1578
4h agrees                             2816    1723 | bad   1926    921 | n/d 2.13 2.03 | dd  10129  15675 | won  39  38 | top   -277   -544
1h agrees                             2232    1332 | bad   1233    435 | n/d 2.43 2.26 | dd  15112  18851 | won  38  37 | top   -784   -968
1d agrees                             1732    1034 | bad    976    384 | n/d 1.82 1.60 | dd  11581  16062 | won  38  37 | top   -919   -997
4h+1d agree                           2208    1255 | bad   1630    753 | n/d 1.36 1.25 | dd   8889  14822 | won  39  39 | top   -428   -776
volume up day                          -40    1064 | bad   -744    467 | n/d 1.68 1.48 | dd  26840  23043 | won  37  37 | top  -1867   -904
volume spike hr                       1698    1127 | bad   1292    679 | n/d 0.99 1.12 | dd   9663  16650 | won  39  37 | top   -527   -793
big break                             1447    1646 | bad    683    920 | n/d 1.82 1.79 | dd  19034  16860 | won  37  37 | top  -1390   -645
level 15m                             1328    1675 | bad    705   1084 | n/d 1.49 1.47 | dd  14934  16718 | won  39  39 | top  -1202   -310
swept                                 2299    1646 | bad   1234    693 | n/d 2.59 2.40 | dd  20503  20836 | won  37  38 | top   -729   -672
room 1:4 level                        -982    -352 | bad  -1563   -760 | n/d 1.44 1.00 | dd  49210  22993 | won  36  37 | top  -1885  -1161
engulf 15m                            1267     760 | bad   1044    507 | n/d 0.52 0.59 | dd  11079  11046 | won  37  37 | top   -651   -674
pin bar 15m                           1286     160 | bad   1030    -75 | n/d 0.59 0.57 | dd   9022  13354 | won  39  36 | top   -571   -744
stair HL/LH                           1780     614 | bad   1082    -27 | n/d 1.65 1.58 | dd  16549  24354 | won  37  36 | top  -1061  -1321
double bottom/top                     1490    1198 | bad    842    643 | n/d 1.54 1.38 | dd  14380  12689 | won  38  38 | top   -957   -694
squeeze                                911     912 | bad    334    413 | n/d 1.37 1.26 | dd  18108  18200 | won  37  39 | top  -1154   -837
expansion                              824    -208 | bad    562   -501 | n/d 0.62 0.69 | dd   6765  22683 | won  39  38 | top   -599   -897
discount pos1<.5                       852    -322 | bad    465   -692 | n/d 0.94 0.89 | dd   9841  27438 | won  36  36 | top  -1180  -1112
premium pos1>.8                       1812    1363 | bad   1110    753 | n/d 1.65 1.55 | dd  11258  16242 | won  38  38 | top   -662   -515
rsi<50                                 506     747 | bad    120    390 | n/d 0.89 0.86 | dd  15712  13866 | won  38  37 | top  -1048   -934
rsi>70                                1054      41 | bad    555   -431 | n/d 1.20 1.16 | dd  19244  24303 | won  39  36 | top   -770  -1133
spread>.4                             1401     793 | bad   1059    440 | n/d 0.89 0.89 | dd  13701  12856 | won  40  36 | top   -684   -899
BTC 24h agrees                        2003    1335 | bad   1097    549 | n/d 2.08 1.94 | dd  16971  23714 | won  37  38 | top   -542   -694
BTC 7d agrees                         1996    1485 | bad   1196    781 | n/d 1.85 1.70 | dd  16251  14384 | won  38  37 | top   -820   -581
London+NY 7-21utc                     2061    1520 | bad   1205    721 | n/d 2.11 2.00 | dd  11568  20099 | won  37  38 | top   -647   -576
NY 13-17utc                           1973     809 | bad   1620    436 | n/d 0.83 0.93 | dd   8270   9192 | won  36  38 | top   -500   -818
no weekend                            1351    1211 | bad    347    324 | n/d 2.44 2.25 | dd  19721  15844 | won  37  37 | top  -1136   -816
long                                  1751    1576 | bad    998    948 | n/d 1.72 1.57 | dd  23549  19628 | won  36  36 | top  -1324   -649
short                                   70    -422 | bad   -578  -1052 | n/d 1.68 1.58 | dd  29256  49292 | won  38  38 | top  -1265  -1482
```
## Group B
```
LIVE                                  1212    -100 | bad   -180  -1215 | n/d 3.53 2.68 | dd  46175  46993 | won  37  38 | top  -3179  -1774
no strongest rule                      923   -1253 | bad  -1842  -3383 | n/d 7.03 5.13 | dd  76156  70186 | won  37  37 | top  -4335  -3395
exit live                             1212    -100 | bad   -180  -1215 | n/d 3.53 2.68 | dd  46175  46993 | won  37  38 | top  -3179  -1774
exit nolock                           1479     -64 | bad    298   -982 | n/d 2.95 2.18 | dd  52653  43736 | won  13  13 | top  -3217  -2051
exit tr2                              -399    -980 | bad  -1995  -2353 | n/d 4.08 3.24 | dd  74951  69044 | won  36  38 | top  -2965  -1993
exit tr3                              -532    -400 | bad  -2075  -1672 | n/d 3.94 3.03 | dd  75077  46205 | won  36  38 | top  -3107  -1669
exit tr8                              1432     317 | bad    131   -684 | n/d 3.30 2.43 | dd  44671  34288 | won  37  38 | top  -2998  -1447
exit lock2                            1207     247 | bad    -54   -721 | n/d 3.18 2.31 | dd  44496  42859 | won  23  24 | top  -3274  -1783
exit tight                           -2187   -1618 | bad  -3935  -3245 | n/d 4.50 3.82 | dd 105626  83710 | won  36  37 | top  -2914  -2114
exit wide                             1543     378 | bad    325   -550 | n/d 3.04 2.22 | dd  40603  36994 | won  23  23 | top  -2939  -1663
vol busy (volr>1)                     -176     315 | bad   -875   -307 | n/d 1.82 1.48 | dd  47461  30280 | won  37  37 | top  -2268  -1151
vol quiet                             2526    -472 | bad   1714  -1144 | n/d 2.02 1.59 | dd  19841  37628 | won  36  37 | top  -1635  -1442
vol >1.3                              -628    -206 | bad   -978   -509 | n/d 0.93 0.70 | dd  44886  24238 | won  37  36 | top  -1272   -856
vol<.7                                  99     -57 | bad   -189   -265 | n/d 0.71 0.46 | dd  18684  11325 | won  37  39 | top   -737   -630
last hour lively                      1871     239 | bad   1362   -239 | n/d 1.34 1.14 | dd  27579  21479 | won  37  38 | top  -1659   -858
last hour calm                        -753     243 | bad  -1641   -498 | n/d 2.22 1.74 | dd  44845  28637 | won  36  37 | top  -2366  -1149
trending day er1>.1                   -563    -104 | bad  -1330   -723 | n/d 1.95 1.52 | dd  50367  17558 | won  35  38 | top  -2672  -1218
against day er1<0                     3522     -43 | bad   3132   -422 | n/d 1.00 0.84 | dd  11476  33610 | won  39  35 | top   -785  -1155
trend 3d er3>.05                       322    -353 | bad   -419   -957 | n/d 1.86 1.49 | dd  41001  37587 | won  36  39 | top  -2096  -1279
trend 7d r7>0                         1591     161 | bad    631   -605 | n/d 2.41 1.86 | dd  36690  33125 | won  37  39 | top  -2158  -1275
trend 30d r30>0                       2373     460 | bad   1547   -211 | n/d 2.11 1.61 | dd  28713  23789 | won  37  39 | top  -1732   -993
against 30d                          -1484    -725 | bad  -2178  -1333 | n/d 1.73 1.44 | dd  74572  45716 | won  37  37 | top  -2365  -1745
4h agrees                             1147    -212 | bad    152  -1025 | n/d 2.50 1.98 | dd  39103  31984 | won  36  39 | top  -2327  -1342
1h agrees                              708     153 | bad   -429   -757 | n/d 2.88 2.22 | dd  62727  39445 | won  37  38 | top  -3071  -1511
1d agrees                             1914     199 | bad   1149   -423 | n/d 1.95 1.50 | dd  34493  33387 | won  36  38 | top  -1883  -1197
4h+1d agree                           2032     -70 | bad   1457   -555 | n/d 1.46 1.18 | dd  22246  25635 | won  37  39 | top  -1257   -901
volume up day                          385     296 | bad   -298   -287 | n/d 1.77 1.38 | dd  33194  23592 | won  36  38 | top  -2182  -1063
volume spike hr                        379     222 | bad    -39   -163 | n/d 1.11 0.92 | dd  29471  14650 | won  37  38 | top  -1569   -792
big break                             2030    -167 | bad   1263   -875 | n/d 1.97 1.67 | dd  30437  31313 | won  36  37 | top  -2095  -1324
level 15m                             1972    1227 | bad   1374    665 | n/d 1.51 1.31 | dd  22314  14246 | won  37  37 | top  -1549   -770
swept                                  819      -1 | bad   -349   -957 | n/d 2.96 2.26 | dd  38873  35819 | won  37  38 | top  -3024  -1640
room 1:4 level                        2194    -122 | bad   1621   -520 | n/d 1.46 0.89 | dd  37658  42013 | won  38  36 | top  -1612  -1219
engulf 15m                            1880     -65 | bad   1690   -251 | n/d 0.50 0.43 | dd  15473  19002 | won  34  37 | top   -728   -678
pin bar 15m                           1304     231 | bad   1094     17 | n/d 0.53 0.48 | dd   9440  14597 | won  38  37 | top   -596   -665
stair HL/LH                           -961     118 | bad  -1637   -446 | n/d 1.73 1.35 | dd  66078  23017 | won  35  36 | top  -2208  -1094
double bottom/top                     1837    -289 | bad   1227   -849 | n/d 1.54 1.32 | dd  29739  39889 | won  38  38 | top  -1662  -1357
squeeze                               -472     288 | bad  -1021   -200 | n/d 1.38 1.15 | dd  39156  17803 | won  37  37 | top  -1491  -1208
expansion                             1076     -13 | bad    864   -252 | n/d 0.57 0.56 | dd  12276  10425 | won  37  40 | top   -806   -657
discount pos1<.5                       762     -57 | bad    440   -361 | n/d 0.82 0.67 | dd  19205  18925 | won  38  36 | top   -817   -824
premium pos1>.8                       -350     176 | bad  -1087   -461 | n/d 1.88 1.56 | dd  51176  27245 | won  35  38 | top  -2449  -1211
rsi<50                                -829    -234 | bad  -1171   -568 | n/d 0.86 0.77 | dd  44691  26830 | won  36  38 | top  -1128   -927
rsi>70                                 512      42 | bad     60   -382 | n/d 1.16 1.00 | dd  29223  14662 | won  36  37 | top  -1542  -1016
spread>.4                             1163     168 | bad    639   -257 | n/d 1.34 1.02 | dd  36378  16023 | won  36  38 | top  -1772   -793
BTC 24h agrees                       -1842    -564 | bad  -2784  -1349 | n/d 2.34 1.91 | dd  88430  34658 | won  35  38 | top  -2951  -1620
BTC 7d agrees                         1680      -5 | bad    850   -697 | n/d 2.06 1.67 | dd  42517  29896 | won  36  39 | top  -2171  -1127
London+NY 7-21utc                      247      10 | bad   -685   -796 | n/d 2.36 1.90 | dd  40111  42806 | won  37  39 | top  -2335  -1409
NY 13-17utc                           -209     398 | bad   -535     82 | n/d 0.85 0.74 | dd  27592  26875 | won  39  39 | top   -992   -655
no weekend                            1782     350 | bad    737   -525 | n/d 2.66 2.09 | dd  33212  39242 | won  37  38 | top  -2379  -1226
long                                  2729    -395 | bad   1971  -1056 | n/d 1.90 1.53 | dd  24397  37280 | won  36  35 | top  -1662  -1752
short                                -1797    -124 | bad  -2528   -727 | n/d 1.87 1.47 | dd  88608  38980 | won  38  39 | top  -2291  -1228
```
