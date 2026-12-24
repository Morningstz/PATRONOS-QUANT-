# One coin, one position, $200 risk

From $5000, always $200 lost at the stop, 0.10% cost per round trip. A trade is skipped when the cost is above 25% of the risk, unless it says "every trade". Four years to 2026-12-24.

## The bot and the continuation setup

| Coin | Rule | Trades | Won | Before cost | Profit | % | Per year | Deepest drop | Balance gone | Middle position |
|---|---|---|---|---|---|---|---|---|---|---|
| BTC | Bot 1 · breakout + filter NY open | 277 | 27% | +$18,600 | +$14,640 | +293% | +$570 / +$8,364 / +$2,229 / +$3,477 | $3,762 | no | $13,667 |
| ETH | Bot 1 · breakout + filter NY open | 233 | 26% | +$13,400 | +$10,975 | +219% | +$1,422 / +$5,307 / +$1,836 / +$2,410 | $2,654 | no | $10,016 |
| SOL | Bot 1 · breakout + filter NY open | 217 | 29% | +$18,600 | +$16,940 | +339% | +$5,369 / +$5,469 / +$5,966 / +$135 | $4,004 | no | $7,530 |
| XRP | Bot 1 · breakout + filter NY open | 192 | 25% | +$9,600 | +$7,783 | +156% | +$286 / -$675 / +$1,689 / +$6,483 | $4,340 | no | $9,460 |
| BTC | Bot 2 · breakout + filter 24h | 493 | 24% | +$20,400 | +$13,978 | +280% | +$5,069 / +$2,297 / +$1,662 / +$4,950 | $4,421 | no | $12,465 |
| ETH | Bot 2 · breakout + filter 24h | 505 | 25% | +$25,000 | +$20,054 | +401% | +$6,666 / -$181 / +$6,916 / +$6,652 | $6,310 | no | $9,621 |
| SOL | Bot 2 · breakout + filter 24h | 472 | 25% | +$22,600 | +$19,297 | +386% | +$7,814 / +$6,515 / +$6,537 / -$1,568 | $4,518 | no | $6,594 |
| XRP | Bot 2 · breakout + filter 24h | 439 | 23% | +$14,200 | +$10,614 | +212% | -$2,912 / +$3,278 / +$1,615 / +$8,633 | $7,470 | 2024-06 | $7,714 |
| BTC | Setup 1 · trend break continuation 1h | 175 | 29% | +$1,228 | -$1,575 | -31% | -$1,983 / -$582 / +$1,578 / -$588 | $4,019 | no | $13,820 |
| ETH | Setup 1 · trend break continuation 1h | 177 | 32% | +$7,443 | +$4,973 | +99% | -$1,285 / -$617 / +$3,008 / +$3,867 | $3,871 | no | $12,053 |
| SOL | Setup 1 · trend break continuation 1h | 197 | 34% | +$2,463 | +$730 | +15% | -$872 / +$236 / +$919 / +$446 | $2,908 | no | $7,925 |
| XRP | Setup 1 · trend break continuation 1h | 157 | 38% | +$3,241 | +$1,505 | +30% | -$1,522 / -$1,397 / +$1,417 / +$3,007 | $3,613 | no | $10,031 |
| BTC | Setup 1 · trend break continuation 4h | 58 | 34% | +$1,322 | +$894 | +18% | +$135 / -$541 / +$1,938 / -$639 | $1,040 | no | $6,684 |
| ETH | Setup 1 · trend break continuation 4h | 53 | 42% | +$5,107 | +$4,812 | +96% | +$841 / -$998 / +$4,912 / +$58 | $1,084 | no | $5,233 |
| SOL | Setup 1 · trend break continuation 4h | 50 | 38% | +$3,988 | +$3,770 | +75% | +$620 / +$208 / +$2,001 / +$941 | $824 | no | $3,730 |
| XRP | Setup 1 · trend break continuation 4h | 41 | 24% | -$2,883 | -$3,082 | -62% | -$1,096 / -$130 / -$427 / -$1,429 | $3,082 | no | $4,216 |

| Coin | Rule | Lowest balance | Longest losing run | Start months (of 37) where the balance fell below half within a year |
|---|---|---|---|---|
| BTC | Bot 2 · breakout + filter 24h | $4,771 | 16 | 11 |
| BTC | Bot 1 · breakout + filter NY open | $3,430 | 12 | 7 |
| BTC | Setup 1 · trend break continuation 1h | $981 | 14 | 5 |
| BTC | Setup 1 · trend break continuation 4h | $4,390 | 7 | 0 |
| ETH | Bot 2 · breakout + filter 24h | $5,000 | 14 | 8 |
| ETH | Bot 1 · breakout + filter NY open | $4,772 | 10 | 0 |
| ETH | Setup 1 · trend break continuation 1h | $1,449 | 14 | 1 |
| ETH | Setup 1 · trend break continuation 4h | $4,580 | 6 | 0 |
| SOL | Bot 2 · breakout + filter 24h | $4,795 | 19 | 4 |
| SOL | Bot 1 · breakout + filter NY open | $5,000 | 13 | 2 |
| SOL | Setup 1 · trend break continuation 1h | $2,457 | 12 | 0 |
| SOL | Setup 1 · trend break continuation 4h | $5,000 | 7 | 0 |
| XRP | Bot 2 · breakout + filter 24h | $-1,514 | 20 | 10 |
| XRP | Bot 1 · breakout + filter NY open | $2,200 | 16 | 8 |
| XRP | Setup 1 · trend break continuation 1h | $1,934 | 10 | 2 |
| XRP | Setup 1 · trend break continuation 4h | $1,918 | 11 | 0 |

With bad fills: Bot 2 BTC +$7,196; Bot 1 BTC +$9,782; Setup 1 1h BTC -$865; Setup 1 4h BTC +$650; Bot 2 ETH +$18,508; Bot 1 ETH +$11,948; Setup 1 1h ETH +$3,718; Setup 1 4h ETH +$5,321; Bot 2 SOL +$13,207; Bot 1 SOL +$14,880; Setup 1 1h SOL -$363; Setup 1 4h SOL +$3,469; Bot 2 XRP +$10,115; Bot 1 XRP +$7,277; Setup 1 1h XRP +$1,256; Setup 1 4h XRP -$3,041.

## His 2026 model as he says it (1m entry, middle of the gap, stop outside the gap candle, 1:4)

| Coin | Rule | Trades | Won | Before cost | Profit | % | Per year | Deepest drop | Balance gone | Middle position |
|---|---|---|---|---|---|---|---|---|---|---|
| BTC | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 | 9 | 0% | -$1,200 | -$1,543 | -31% | +$0 / -$756 / -$475 / -$312 | $1,543 | no | $37,761 |
| ETH | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 | 14 | 29% | +$1,800 | +$1,222 | +24% | -$50 / +$1,552 / -$571 / +$291 | $1,049 | no | $41,126 |
| SOL | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 | 60 | 15% | -$200 | -$2,704 | -54% | +$626 / -$2,281 / -$511 / -$538 | $5,213 | no | $43,653 |
| XRP | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 | 41 | 5% | -$4,200 | -$5,732 | -115% | -$737 / -$2,700 / -$1,063 / -$1,233 | $5,732 | 2026-02 | $37,416 |
| BTC | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade | 1431 | 16% | +$5,000 | -$637,409 | -12748% | -$161,967 / -$130,071 / -$148,420 / -$196,952 | $637,967 | 2023-01 | $306,164 |
| ETH | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade | 1614 | 14% | -$27,202 | -$623,358 | -12467% | -$232,483 / -$121,977 / -$85,040 / -$183,859 | $623,925 | 2022-12 | $248,254 |
| SOL | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade | 1341 | 18% | +$14,327 | -$219,974 | -4399% | -$24,904 / -$41,131 / -$64,337 / -$89,603 | $223,368 | 2023-04 | $139,621 |
| XRP | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade | 1308 | 18% | +$6,722 | -$289,128 | -5783% | -$48,032 / -$55,862 / -$68,914 / -$116,321 | $289,128 | 2023-02 | $179,817 |
| BTC | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade, cost 0.04% | 1431 | 18% | +$5,000 | -$251,964 | -5039% | -$62,507 / -$52,388 / -$54,448 / -$82,621 | $253,387 | 2023-02 | $306,164 |
| ETH | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade, cost 0.04% | 1614 | 16% | -$27,202 | -$265,665 | -5313% | -$101,633 / -$50,711 / -$30,536 / -$82,785 | $269,372 | 2023-01 | $248,254 |
| SOL | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade, cost 0.04% | 1341 | 18% | +$14,327 | -$79,393 | -1588% | -$7,445 / -$9,972 / -$28,258 / -$33,718 | $83,476 | 2023-08 | $139,621 |
| XRP | 1m · 2026 model · bigger gap · any hour · stop gap · BE 1:4 · every trade, cost 0.04% | 1308 | 18% | +$6,722 | -$111,618 | -2232% | -$13,093 / -$23,217 / -$27,805 / -$47,503 | $112,964 | 2023-05 | $179,817 |
| BTC | 1m · 2026 model · none · NY open · stop gap · BE 1:4 | 11 | 9% | -$400 | -$856 | -17% | +$512 / -$291 / -$41 / -$1,036 | $1,612 | no | $43,768 |
| ETH | 1m · 2026 model · none · NY open · stop gap · BE 1:4 | 24 | 29% | +$2,400 | +$1,420 | +28% | +$0 / +$2,550 / -$714 / -$416 | $1,200 | no | $43,470 |
| SOL | 1m · 2026 model · none · NY open · stop gap · BE 1:4 | 75 | 19% | +$1,200 | -$1,741 | -35% | -$775 / -$2,095 / +$3,515 / -$2,386 | $4,386 | no | $42,158 |
| XRP | 1m · 2026 model · none · NY open · stop gap · BE 1:4 | 34 | 21% | +$1,200 | -$150 | -3% | -$558 / +$77 / +$2,557 / -$2,226 | $2,507 | no | $41,476 |
| BTC | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade | 658 | 18% | +$2,000 | -$134,815 | -2696% | -$59,084 / -$21,725 / -$23,968 / -$30,039 | $134,815 | 2023-01 | $163,426 |
| ETH | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade | 647 | 17% | +$2,000 | -$107,264 | -2145% | -$50,340 / -$22,064 / -$12,106 / -$22,754 | $108,530 | 2023-01 | $129,221 |
| SOL | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade | 530 | 19% | +$7,192 | -$43,334 | -867% | -$10,537 / -$10,041 / -$5,100 / -$17,657 | $44,358 | 2023-10 | $85,601 |
| XRP | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade | 555 | 16% | -$7,823 | -$82,282 | -1646% | -$30,270 / -$12,846 / -$11,771 / -$27,395 | $82,282 | 2023-02 | $120,384 |
| BTC | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade, cost 0.04% | 658 | 18% | +$2,000 | -$52,726 | -1055% | -$27,473 / -$9,410 / -$5,507 / -$10,336 | $53,973 | 2023-03 | $163,426 |
| ETH | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade, cost 0.04% | 647 | 17% | +$2,000 | -$41,706 | -834% | -$22,296 / -$9,066 / -$1,723 / -$8,621 | $43,561 | 2023-02 | $129,221 |
| SOL | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade, cost 0.04% | 530 | 19% | +$7,192 | -$13,018 | -260% | -$5,179 / -$2,336 / +$2,880 / -$8,383 | $14,748 | 2023-12 | $85,601 |
| XRP | 1m · 2026 model · none · NY open · stop gap · BE 1:4 · every trade, cost 0.04% | 555 | 16% | -$7,823 | -$37,607 | -752% | -$16,548 / -$2,392 / -$2,308 / -$16,358 | $37,607 | 2023-02 | $120,384 |

## All 296 versions, four coins added up

| Group | Versions | Profit | Profit on all 4 coins | Profit years 1-2 | of those, also years 3-4 |
|---|---|---|---|---|---|
| All | 296 | 85 | 8 | 87 | 32 |
| 5m | 74 | 5 | 0 | 14 | 1 |
| 15m | 74 | 14 | 2 | 16 | 4 |
| 1h | 74 | 51 | 6 | 37 | 27 |
| 1m | 74 | 15 | 0 | 20 | 0 |
| 2026 model | 256 | 71 | 3 | 71 | 24 |
| EMA stack + fib | 32 | 11 | 2 | 12 | 5 |
| MA pullback | 8 | 3 | 3 | 4 | 3 |
| none | 104 | 31 | 7 | 25 | 13 |
| bigger gap | 64 | 23 | 1 | 32 | 6 |
| sweep | 64 | 17 | 0 | 13 | 5 |
| bigger gap + sweep | 64 | 14 | 0 | 17 | 8 |
| any hour | 148 | 41 | 5 | 41 | 26 |
| NY open | 148 | 44 | 3 | 46 | 6 |
| BE 1:4 | 72 | 24 | 0 | 21 | 8 |
| 1:4 | 72 | 26 | 3 | 22 | 11 |
| BE 1:3 | 72 | 19 | 1 | 15 | 3 |
| BE 1:8 | 72 | 13 | 1 | 25 | 7 |
| 1:3 | 8 | 3 | 3 | 4 | 3 |

## Best 12 in years 1-2 (100+ trades over 4 coins), years 3-4 confirm

| Rule | Trades | Years 1-2 | Years 3-4 | Each coin | 
|---|---|---|---|---|
| 15m · EMA stack + fib · none · NY open · stop swing · 1:4 | 430 | +$16,605 | -$5,541 | BTC +$1,728, ETH +$4,293, SOL +$4,207, XRP +$837 |
| 15m · EMA stack + fib · none · NY open · stop swing · BE 1:4 | 458 | +$10,801 | -$8,113 | BTC -$1,948, ETH +$1,605, SOL +$691, XRP +$2,341 |
| 1h · MA pullback · none · any hour · stop gap · 1:3 | 760 | +$10,067 | +$135 | BTC +$531, ETH +$4,686, SOL +$4,302, XRP +$684 |
| 5m · 2026 model · bigger gap · any hour · stop swing · BE 1:8 | 331 | +$9,538 | -$5,559 | BTC -$127, ETH -$5,216, SOL +$2,504, XRP +$6,819 |
| 15m · MA pullback · none · NY open · stop gap · 1:3 | 202 | +$9,347 | +$3,625 | BTC +$571, ETH +$2,025, SOL +$3,900, XRP +$6,477 |
| 1h · EMA stack + fib · none · any hour · stop swing · 1:4 | 961 | +$8,758 | +$14,073 | BTC +$8,465, ETH +$2,131, SOL +$10,116, XRP +$2,118 |
| 15m · 2026 model · sweep · any hour · stop gap · BE 1:8 | 415 | +$8,510 | -$7,399 | BTC +$3,846, ETH -$6,309, SOL +$5,381, XRP -$1,808 |
| 5m · EMA stack + fib · none · NY open · stop swing · 1:4 | 1000 | +$8,327 | +$3,246 | BTC +$3,953, ETH +$3,369, SOL +$5,237, XRP -$986 |
| 1h · 2026 model · none · any hour · stop swing · 1:4 | 409 | +$6,067 | +$15,929 | BTC +$2,514, ETH +$4,956, SOL +$3,193, XRP +$11,334 |
| 15m · EMA stack + fib · none · NY open · stop swing · BE 1:3 | 464 | +$5,985 | -$1,418 | BTC -$1,148, ETH +$530, SOL +$1,491, XRP +$3,694 |
| 1h · 2026 model · none · any hour · stop swing · BE 1:8 | 401 | +$5,785 | +$5,285 | BTC +$130, ETH +$921, SOL +$2,825, XRP +$7,195 |
| 1h · MA pullback · none · NY open · stop gap · 1:3 | 119 | +$5,186 | +$8,147 | BTC +$4,406, ETH +$5,568, SOL +$1,718, XRP +$1,642 |

## Best 12 over all four years (picked with hindsight)

| Rule | Trades | Total | Years 1-2 | Years 3-4 | Each coin |
|---|---|---|---|---|---|
| 1h · EMA stack + fib · none · any hour · stop swing · 1:4 | 961 | +$22,830 | +$8,758 | +$14,073 | BTC +$8,465, ETH +$2,131, SOL +$10,116, XRP +$2,118 |
| 1h · 2026 model · none · any hour · stop swing · 1:4 | 409 | +$21,997 | +$6,067 | +$15,929 | BTC +$2,514, ETH +$4,956, SOL +$3,193, XRP +$11,334 |
| 1h · EMA stack + fib · none · any hour · stop swing · BE 1:8 | 1051 | +$15,596 | +$4,266 | +$11,331 | BTC +$6,767, ETH +$2,149, SOL +$6,818, XRP -$137 |
| 1h · MA pullback · none · NY open · stop gap · 1:3 | 119 | +$13,333 | +$5,186 | +$8,147 | BTC +$4,406, ETH +$5,568, SOL +$1,718, XRP +$1,642 |
| 15m · MA pullback · none · NY open · stop gap · 1:3 | 202 | +$12,972 | +$9,347 | +$3,625 | BTC +$571, ETH +$2,025, SOL +$3,900, XRP +$6,477 |
| 1h · 2026 model · none · any hour · stop swing · BE 1:4 | 418 | +$12,761 | +$1,840 | +$10,921 | BTC +$1,062, ETH -$361, SOL +$2,553, XRP +$9,506 |
| 1h · EMA stack + fib · none · any hour · stop swing · BE 1:4 | 1197 | +$12,262 | +$3,899 | +$8,364 | BTC +$5,198, ETH +$1,380, SOL +$8,227, XRP -$2,542 |
| 5m · EMA stack + fib · none · NY open · stop swing · 1:4 | 1000 | +$11,573 | +$8,327 | +$3,246 | BTC +$3,953, ETH +$3,369, SOL +$5,237, XRP -$986 |
| 1h · 2026 model · none · any hour · stop swing · BE 1:8 | 401 | +$11,070 | +$5,785 | +$5,285 | BTC +$130, ETH +$921, SOL +$2,825, XRP +$7,195 |
| 15m · EMA stack + fib · none · NY open · stop swing · 1:4 | 430 | +$11,064 | +$16,605 | -$5,541 | BTC +$1,728, ETH +$4,293, SOL +$4,207, XRP +$837 |
| 1h · 2026 model · sweep · any hour · stop gap · BE 1:8 | 138 | +$10,969 | +$657 | +$10,313 | BTC -$1,356, ETH +$4,204, SOL -$1,542, XRP +$9,664 |
| 1h · MA pullback · none · any hour · stop gap · 1:3 | 760 | +$10,202 | +$10,067 | +$135 | BTC +$531, ETH +$4,686, SOL +$4,302, XRP +$684 |
