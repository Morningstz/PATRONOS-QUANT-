# Fixed size: $200 margin x 125

One position over BTC, ETH, SOL, XRP, whichever fills first, 24 hours, always $25,000, 0.1% cost ($25 a trade), 2022-12-24 to 2026-12-24. "Empty" = below the $200 margin. Totals in dollars are over all trades, without stopping when empty.

## As asked: gap + structure, 1:3, stop to entry

| Rule | Trades a week | Won | Middle stop | Usual loss | Before cost | After cost | Per year | $5,000 becomes | Deepest drop | Best day | Each coin alone | 10 other coins |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1m · BOS + CHoCH · no filter · stop gap · 1:3, stop to entry | 362.7 | 18% | 0.09% | $46 | -$42,827 | -$1,935,127 | -$410,524 / -$502,868 / -$531,308 / -$490,426 | empty 2022-12 | $4,821 | +$2,786 | BTC -$803,994, ETH -$810,199, SOL -$634,402, XRP -$638,139 | no 1m candles |
| 5m · BOS + CHoCH · no filter · stop gap · 1:3, stop to entry | 65.0 | 21% | 0.22% | $78 | -$6,070 | -$345,270 | -$68,930 / -$105,750 / -$81,322 / -$89,267 | empty 2023-01 | $4,841 | +$2,108 | BTC -$160,601, ETH -$154,321, SOL -$121,498, XRP -$118,991 | -$469,677 |
| 15m · BOS + CHoCH · no filter · stop gap · 1:3, stop to entry | 19.2 | 24% | 0.40% | $122 | +$31,620 | -$68,505 | -$15,632 / -$16,097 / -$25,882 / -$10,894 | empty 2023-01 | $5,985 | +$3,099 | BTC -$38,761, ETH -$25,650, SOL -$17,714, XRP -$24,940 | -$110,929 |
| 1h · BOS + CHoCH · no filter · stop gap · 1:3, stop to entry | 4.3 | 25% | 0.91% | $242 | +$31,502 | +$9,252 | -$9,162 / +$221 / +$15,512 / +$2,681 | empty 2023-02 | $4,889 | +$3,902 | BTC +$1,036, ETH -$14,794, SOL -$152, XRP +$21,497 | -$39,711 |

## The bot rule at the same size

| Rule | Trades a week | Won | Middle stop | Usual loss | Before cost | After cost | Per year | $5,000 becomes | Deepest drop | Best day | Each coin alone | 10 other coins |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 30m · Bot breakout · volatility filter · stop 3 ATR · 1:3 | 3.2 | 28% | 1.93% | $510 | +$40,918 | +$24,018 | -$4,741 / +$24,397 / -$2,170 / +$6,532 | empty 2023-04 | $13,175 | +$5,165 | BTC -$16,699, ETH +$19,419, SOL +$57,371, XRP -$35,837 | +$5,365 |
| 30m · Bot breakout · volatility filter · stop 3 ATR · 1:4 | 2.3 | 22% | 1.93% | $518 | +$16,441 | +$4,591 | -$9,404 / +$11,339 / -$11,555 / +$14,211 | empty 2023-02 | $8,810 | +$13,367 | BTC +$21,668, ETH +$25,072, SOL +$65,574, XRP -$7,872 | -$31,449 |

## If one had to run

| Rule | Trades | Profit at 0.18% cost | Longest losing run | Start months (of 37) with profit after a year | fell below $2,500 | empty |
|---|---|---|---|---|---|---|
| 1h · CHoCH · bigger chart agrees · stop swing · 1:3, stop to entry | 203 | +$15,785 | 11 | 37 | 3 | 0 |
| 1h · CHoCH · no filter · stop swing · 1:3, stop to entry | 364 | +$16,245 | 17 | 34 | 8 | 1 |
| 1h · BOS + CHoCH · bigger chart agrees · stop swing · 1:3, stop to entry | 502 | +$11,355 | 24 | 32 | 15 | 2 |
| 30m · Bot breakout · volatility filter · stop 3 ATR · 1:3 | 676 | +$10,498 | 19 | 17 | 27 | 20 |

## All 288 versions

| Group | Versions | Profit before cost | Profit after cost | and never empty | and profit on 10 other coins |
|---|---|---|---|---|---|
| All | 288 | 146 | 61 | 39 | 12 |
| 5m | 72 | 9 | 0 | 0 | 0 |
| 15m | 72 | 47 | 4 | 2 | 0 |
| 1h | 72 | 65 | 57 | 37 | 12 |
| 1m | 72 | 25 | 0 | 0 | 0 |
| BOS | 96 | 41 | 16 | 10 | 0 |
| CHoCH | 96 | 56 | 23 | 21 | 11 |
| BOS + CHoCH | 96 | 49 | 22 | 8 | 1 |
| no filter | 96 | 45 | 20 | 8 | 4 |
| bigger chart agrees | 96 | 53 | 23 | 15 | 3 |
| inside a bigger gap | 96 | 48 | 18 | 16 | 5 |
| stop gap | 144 | 71 | 32 | 21 | 8 |
| stop swing | 144 | 75 | 29 | 18 | 4 |
| 1:3, stop to entry | 72 | 33 | 15 | 11 | 4 |
| 1:3 | 72 | 34 | 15 | 8 | 4 |
| 1:4, stop to entry | 72 | 35 | 15 | 10 | 2 |
| 1:10, stop to entry | 72 | 44 | 16 | 10 | 2 |

## Best 8 at 1:3 in years 1-2, years 3-4 confirm

| Rule | Trades a week | Won | Middle stop | Usual loss | Before cost | After cost | Per year | $5,000 becomes | Deepest drop | Best day | Each coin alone | 10 other coins |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1h · BOS + CHoCH · bigger chart agrees · stop swing · 1:3 | 2.1 | 29% | 1.16% | $303 | +$32,912 | +$21,912 | -$1,567 / +$13,125 / +$1,337 / +$9,016 | empty 2023-12 | $9,879 | +$6,070 | BTC -$849, ETH +$7,336, SOL +$324, XRP +$20,380 | -$33,810 |
| 1h · BOS + CHoCH · bigger chart agrees · stop swing · 1:3, stop to entry | 2.4 | 25% | 1.13% | $267 | +$33,945 | +$21,395 | -$295 / +$11,301 / +$10,362 / +$27 | $26,395 | $6,678 | +$6,070 | BTC -$2,491, ETH +$2,605, SOL +$7,777, XRP +$21,698 | -$36,176 |
| 1h · CHoCH · no filter · stop swing · 1:3, stop to entry | 1.7 | 25% | 1.04% | $268 | +$32,625 | +$23,525 | +$4,152 / +$5,789 / +$17,337 / -$3,753 | $28,525 | $5,437 | +$3,363 | BTC +$2,408, ETH +$543, SOL +$10,715, XRP +$16,956 | -$1,492 |
| 1h · BOS · bigger chart agrees · stop swing · 1:3 | 1.6 | 26% | 1.24% | $323 | +$11,296 | +$2,796 | -$389 / +$8,133 / -$7,805 / +$2,858 | $7,796 | $14,605 | +$6,070 | BTC -$3,558, ETH -$463, SOL -$8,126, XRP +$10,232 | -$39,923 |
| 1h · BOS · bigger chart agrees · stop swing · 1:3, stop to entry | 1.8 | 23% | 1.21% | $292 | +$15,423 | +$5,998 | +$253 / +$6,883 / +$3,061 / -$4,199 | $10,998 | $9,446 | +$6,070 | BTC -$4,922, ETH -$1,659, SOL +$3,530, XRP +$10,086 | -$46,230 |
| 1h · CHoCH · bigger chart agrees · stop swing · 1:3, stop to entry | 1.0 | 30% | 0.99% | $251 | +$24,920 | +$19,845 | +$4,970 / +$1,838 / +$7,925 / +$5,111 | $24,845 | $4,689 | +$3,363 | BTC +$3,125, ETH +$7,361, SOL +$3,487, XRP +$11,518 | +$106 |
| 1h · BOS + CHoCH · no filter · stop swing · 1:3 | 3.2 | 28% | 1.15% | $301 | +$44,625 | +$27,675 | -$2,121 / +$8,538 / +$19,773 / +$1,486 | empty 2023-11 | $11,115 | +$6,070 | BTC -$2,350, ETH -$3,519, SOL -$4,233, XRP +$32,598 | -$50,315 |
| 1h · BOS + CHoCH · no filter · stop swing · 1:3, stop to entry | 3.8 | 23% | 1.14% | $280 | +$39,173 | +$19,273 | -$7,694 / +$13,238 / +$16,660 / -$2,930 | empty 2023-02 | $4,860 | +$6,070 | BTC +$1,003, ETH -$9,587, SOL -$2,231, XRP +$30,549 | -$31,791 |

## Best 8 over four years (picked with hindsight)

| Rule | Trades a week | Won | Middle stop | Usual loss | Before cost | After cost | Per year | $5,000 becomes | Deepest drop | Best day | Each coin alone | 10 other coins |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1h · BOS + CHoCH · no filter · stop swing · 1:4, stop to entry | 3.5 | 19% | 1.15% | $280 | +$55,924 | +$37,499 | -$4,665 / +$20,172 / +$24,234 / -$2,242 | empty 2023-10 | $9,551 | +$8,102 | BTC +$3,435, ETH -$9,939, SOL +$9,532, XRP +$45,386 | -$41,441 |
| 1h · BOS + CHoCH · no filter · stop gap · 1:4, stop to entry | 4.1 | 21% | 0.90% | $241 | +$56,956 | +$35,781 | -$2,943 / +$8,550 / +$21,753 / +$8,420 | empty 2023-02 | $5,010 | +$5,211 | BTC +$5,641, ETH -$10,517, SOL +$11,287, XRP +$32,816 | -$41,902 |
| 1h · CHoCH · no filter · stop swing · 1:4, stop to entry | 1.7 | 21% | 1.03% | $269 | +$42,563 | +$33,813 | +$5,509 / +$9,898 / +$21,515 / -$3,109 | $38,813 | $6,899 | +$4,493 | BTC +$2,872, ETH +$1,696, SOL +$17,449, XRP +$20,517 | -$11,174 |
| 1h · BOS + CHoCH · bigger chart agrees · stop gap · 1:4, stop to entry | 2.5 | 21% | 0.88% | $236 | +$45,053 | +$31,903 | +$4,154 / +$5,275 / +$13,085 / +$9,390 | $36,903 | $8,959 | +$5,211 | BTC -$2,300, ETH +$1,905, SOL +$21,647, XRP +$20,681 | -$42,195 |
| 1h · BOS + CHoCH · no filter · stop swing · 1:3 | 3.2 | 28% | 1.15% | $301 | +$44,625 | +$27,675 | -$2,121 / +$8,538 / +$19,773 / +$1,486 | empty 2023-11 | $11,115 | +$6,070 | BTC -$2,350, ETH -$3,519, SOL -$4,233, XRP +$32,598 | -$50,315 |
| 1h · BOS + CHoCH · bigger chart agrees · stop swing · 1:4, stop to entry | 2.3 | 20% | 1.17% | $268 | +$39,337 | +$27,487 | +$2,703 / +$14,112 / +$12,011 / -$1,339 | empty 2023-10 | $8,136 | +$8,102 | BTC -$3,301, ETH -$920, SOL +$12,448, XRP +$30,160 | -$47,151 |
| 1h · CHoCH · no filter · stop gap · 1:10, stop to entry | 1.5 | 9% | 0.88% | $241 | +$31,834 | +$24,059 | +$4,926 / -$4,411 / +$24,908 / -$1,364 | $29,059 | $11,101 | +$8,787 | BTC -$2,945, ETH -$1,043, SOL +$7,862, XRP +$12,451 | -$25,333 |
| 1h · CHoCH · no filter · stop swing · 1:3 | 1.7 | 28% | 1.04% | $272 | +$32,767 | +$24,017 | -$616 / +$4,909 / +$22,274 / -$2,549 | $29,017 | $5,593 | +$3,363 | BTC +$2,566, ETH +$8,031, SOL +$9,883, XRP +$17,811 | +$5,356 |
