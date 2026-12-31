# A bot that adapts: learned and self-choosing trailing on the Trial (Dec 31 2026)

James: "Bagaimana bisa membuat robot yang bisa adaptasi dan pintar belajar pattern bisa membaca market otomatis mengikuti trailing saat profit jadi mengunci profit dengan smart".

Script: research/trial-scalp/adapt.py, live entries, sizes, limits and fees. Columns: Jan 2021 to Dec 2022, then Dec 2022 to Dec 2026. The first two years are only for learning; every decision uses trades closed before it, models refit every half year.
- "model closes": gradient boosting on 27 facts (momentum over 5 spans, RSI, distance to 3 averages, volatility, volume, candle shape, BTC, profit now and at best, age), read at every 15 minute close; it closes when holding looks worth less than the limit.
- "best way out of last N days": the way out with the best average lately. "model picks the way out": from the market at entry.
- Baseline chosen on these same years, so it is flattered on the first group; the second group (BNB LTC ADA LINK) was never used to choose.
- Early closing would allow a new entry on that coin sooner; not counted.

BTC ETH SOL XRP:
```
same result as the bot 0.997 mean 0.31 0.315 rows 499439
live steps                            1461/mo +0.317R won 13% drop  15795 |    2398/mo +0.598R won 12% drop  15367
keep 30% from 4R                      1376/mo +0.352R won 21% drop  15101 |     980/mo +0.233R won 21% drop  15679
keep 40% from 3R                      1515/mo +0.311R won 27% drop  16254 |    -229/mo -0.057R won 25% drop  26841
keep 60% from 3R                      -346/mo -0.063R won 27% drop  18006 |    -785/mo -0.126R won 25% drop  52289
2R behind from 2R                     -404/mo -0.062R won 29% drop  19164 |    -933/mo -0.153R won 27% drop  54857
1R behind from 1.5R                   -431/mo -0.060R won 41% drop  15900 |    -842/mo -0.135R won 40% drop  43662
target 1:4                            -196/mo -0.038R won 22% drop  11794 |    -875/mo -0.152R won 20% drop  47466
target 1:8                             -24/mo -0.010R won 12% drop  13408 |    -717/mo -0.147R won 11% drop  38072
4 ATR behind from 3R                  -367/mo -0.063R won 22% drop  14986 |    -944/mo -0.159R won 22% drop  56140
does the model know when to close: rank correlation 0.028 share it would close at once 0.48 mean later result in its lowest / highest fifth 11.44 11.35
model closes < 0.5R, best >= 1R       -813/mo -0.111R won 43% drop  22967 |    -731/mo -0.129R won 41% drop  44216
model closes < 0.5R, best >= 3R       -101/mo -0.033R won 26% drop  16607 |    -739/mo -0.125R won 23% drop  50685
model closes < 0R, best >= 1R         -476/mo -0.074R won 41% drop  18320 |    -466/mo -0.097R won 33% drop  35142
model closes < 0R, best >= 3R           17/mo -0.022R won 25% drop  16181 |    -326/mo -0.060R won 22% drop  34360
model closes < -0.25R, best >= 1R     -593/mo -0.089R won 38% drop  20733 |    -203/mo -0.059R won 28% drop  32719
model closes < -0.25R, best >= 3R      -90/mo -0.036R won 25% drop  17658 |    -202/mo -0.047R won 19% drop  37124
model closes < -0.5R, best >= 1R      -316/mo -0.062R won 35% drop  20820 |    -106/mo -0.030R won 22% drop  36009
model closes < -0.5R, best >= 3R       169/mo -0.006R won 24% drop  17331 |    -187/mo -0.041R won 17% drop  39259
model closes < -1R, best >= 1R          55/mo -0.007R won 27% drop  20201 |    -108/mo -0.023R won 14% drop  33872
model closes < -1R, best >= 3R         105/mo -0.006R won 22% drop  19428 |     -90/mo -0.020R won 13% drop  32926
best way out of last 60 days            14/mo +0.009R won 23% drop  11280 |   -1238/mo -0.227R won 23% drop  70484
best way out of last 180 days         -842/mo -0.165R won 17% drop  29341 |    -573/mo -0.110R won 18% drop  36368
best way out of last 365 days          208/mo +0.145R won 17% drop  15795 |     540/mo +0.118R won 14% drop  15367
model picks the way out                 61/mo -0.021R won 23% drop  21937 |     448/mo +0.067R won 21% drop  15967
```

BNB LTC ADA LINK:
```
same result as the bot 0.995 mean 0.085 0.09 rows 461617
live steps                            2093/mo +0.252R won 13% drop  21853 |     254/mo +0.088R won 12% drop  22632
keep 30% from 4R                      2365/mo +0.348R won 24% drop  12369 |    -350/mo -0.006R won 20% drop  31130
keep 40% from 3R                      2307/mo +0.290R won 28% drop  17268 |     -46/mo +0.043R won 27% drop  28918
keep 60% from 3R                      -415/mo -0.059R won 27% drop  17940 |    -769/mo -0.099R won 26% drop  37689
2R behind from 2R                     -663/mo -0.082R won 29% drop  20141 |    -871/mo -0.109R won 27% drop  43596
1R behind from 1.5R                   -565/mo -0.084R won 41% drop  16475 |    -981/mo -0.117R won 41% drop  47828
target 1:4                            -183/mo -0.028R won 22% drop  15664 |    -761/mo -0.107R won 21% drop  37531
target 1:8                            -387/mo -0.068R won 12% drop  22167 |    -820/mo -0.122R won 11% drop  46266
4 ATR behind from 3R                  -659/mo -0.073R won 23% drop  22147 |   -1101/mo -0.150R won 23% drop  54251
does the model know when to close: rank correlation -0.028 share it would close at once 0.56 mean later result in its lowest / highest fifth 14.58 3.12
model closes < 0.5R, best >= 1R       -429/mo -0.063R won 46% drop  12695 |   -1047/mo -0.128R won 44% drop  52860
model closes < 0.5R, best >= 3R       -218/mo -0.044R won 25% drop  15526 |    -933/mo -0.123R won 25% drop  45443
model closes < 0R, best >= 1R         -258/mo -0.042R won 42% drop  10322 |    -778/mo -0.098R won 40% drop  41727
model closes < 0R, best >= 3R           13/mo -0.022R won 25% drop  16598 |    -882/mo -0.123R won 24% drop  43476
model closes < -0.25R, best >= 1R     -227/mo -0.041R won 38% drop  12059 |    -916/mo -0.125R won 33% drop  45606
model closes < -0.25R, best >= 3R       76/mo -0.010R won 24% drop  14901 |    -886/mo -0.134R won 21% drop  46525
model closes < -0.5R, best >= 1R       190/mo +0.004R won 34% drop  14083 |   -1096/mo -0.169R won 26% drop  54432
model closes < -0.5R, best >= 3R       136/mo -0.001R won 21% drop  14006 |    -987/mo -0.150R won 18% drop  53671
model closes < -1R, best >= 1R          21/mo -0.008R won 23% drop  20453 |    -690/mo -0.106R won 14% drop  38329
model closes < -1R, best >= 3R          76/mo -0.008R won 17% drop  17653 |    -731/mo -0.112R won 13% drop  40573
best way out of last 60 days          2414/mo +0.279R won 23% drop  12952 |   -1046/mo -0.149R won 24% drop  50468
best way out of last 180 days         2096/mo +0.262R won 20% drop  23412 |    -596/mo -0.089R won 24% drop  33010
best way out of last 365 days         2563/mo +0.339R won 21% drop  12199 |     -96/mo +0.039R won 24% drop  33603
model picks the way out                 89/mo -0.010R won 22% drop  22092 |     -47/mo +0.078R won 22% drop  24767
```

The model cannot tell which open trade will run (rank correlation 0.03 and -0.03). Nothing here beats the steps. Learning did help at the entry of another strategy: research/weekly on claude/project-thread-yjpuph.
