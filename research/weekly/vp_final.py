# The two choices James gets, with the rule as built (POC in the 40% of the range next to the line): python3 vp_final.py
import sys; sys.argv=['x','-']
from vp_week import *
V=b.kp&(b.pos192>.6)
for n,g in(('BTC ETH SOL XRP',four),('BNB DOGE ADA LINK',alt)):
    for e in('old','new'): run(n+', breakout alone',V&b.c.isin(g),.0075,False,e)
    run(n+', with Percoco',V&b.c.isin(g),.0075,True,'new')
    run(n+', with Percoco, no POC rule',b.kp&b.c.isin(g),.0075,True,'new')
