# Quick lock, closer stops, shorts near support and fast trading (Dec 31 2026)

Asked by the owner after an XRP short that BTC's bounce would have stopped out. The bot's own entries, live sizes, 8 years, 0.10% fees; $ a month 2018-22 / 2022-26 (trades; largest drop). A = BTC ETH SOL XRP, B = BNB LTC ADA LINK (check only). About 45 versions, so the best of them is partly luck.

| Version | A | B |
|---|---|---|
| Live (steps) | +2,279 / +1,963 (4,792/4,023; 21,125/22,457) | +498 / -24 (dd 55,509/52,028) |
| Quick lock 1:1.5 | +1,807 / +1,202 | -399 / -591 |
| Quick lock, first stop at least 0.5% / 0.4% / 0.3% | +1,266 / +1,236, +220 / +618, -1,157 / -511 | |
| Live way out, first stop at least 0.5% / 0.4% | +2,237 / +1,762 (dd 20,422/21,253), +1,631 / +979 | |
| Quick lock, stop halved at 1:0.75 / 1:1; to -0.3R at 1:1 | +1,675 / +902, +1,729 / +966, +1,788 / +494 | |
| Live, stop halved at 1:1.5 / 1:2 | +2,340 / +1,225, +2,252 / +1,366 | |
| No 2-touch 15m level within 0.5R / 1R: quick | +1,181 / +1,018, +641 / +614 | |
| same, live | +1,578 / +1,759 (3,879/3,267), +1,209 / +1,846 | |
| No swing point at all within 1R: live | +935 / +278 | |
| Not in the last 10 / 20 / 30% of the 24h range: live | +2,197 / +1,554 (dd 15,198/19,574), +1,783 / +837, +1,391 / +966 | |
| same, quick | +1,866 / +1,179, +1,194 / +539, +910 / +711 | |
| BTC not against the trade over 1 hour by 0% / 0.2% / 0.3% / 0.4% / 0.5%: live | +1,920 / +1,317, **+2,450 / +1,956 (4,089/3,664; 17,769/19,437)**, +2,319 / +2,175, +2,201 / +2,069, +2,577 / +2,035 | 0.2%: +1,052 / +28 (dd 42,300/41,919); 0.3%: -1,495 / +9; 0.4%: -1,541 / +73; 0.5%: -1,589 / +100 |
| over 15 min 0.1% / 0.2%, 30 min 0.3%, 2 hours 0.3% | +1,853 / +2,177, +1,926 / +1,784, +2,231 / +1,856, +1,768 / +1,702 | 0.2% in 15 min: +820 / -91; 0.3% in 30 min: -1,446 / +275 |
| BTC 0.3% filter with quick lock | +1,509 / +1,300 | |
| Out when the coin's 15m trend turns | -2,428 / -2,679 | |
| Out when BTC moves 0.5% in 30 min / 1% in 1 hour against it | -2,543 / -2,337, -1,687 / -1,287 | |
| Fee 0.07% (limit entry as maker): live, quick, quick with 0.5% stop | +2,780 / +2,362, +2,369 / +1,783, +1,888 / +1,914 | |

The BTC filter at 0.2% keeps the money, makes the drop smaller in all four halves, and costs 9-15% of the trades. B in 2018-22 hangs on a few very large trades (0.3% misses one and turns negative).
The XRP short of 03:29 WIB would have been refused by it: BTC was +0.29% over the hour before.

**Fast trading** (trial-scalp/fast.mjs, last 4 years, fading a 2 or 3 sigma move over 1, 5, 15 and 60 minutes): won 50-59%, but the average gain before fees is mostly 0 to 1 hundredth of a percent a trade. The round trip costs 0.04% (both maker) to 0.10% (both taker).
