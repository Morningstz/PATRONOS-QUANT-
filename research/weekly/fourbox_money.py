# $ a week of the Breakout on BNB DOGE ADA LINK with the four boxes as a filter (fourbox_breakout.py first). python3 fourbox_money.py old|new
import sys; e=sys.argv[1]; sys.argv=['x','-']
import vp_week as M
from vp_week import *
f=pd.read_pickle(E.D+'fourbox-pool.pkl')[['hold96','sweep24','gap24','sweep60','gap60','bos60']]; b=M.b=M.b.join(f); K=b.kp&b.c.isin(alt); V=K&(b.hold96>=1); s=b.sweep60>0
for n,x in(('value rule (live)',V),('value + sweep 60',V&s),('value + sweep+bos+gap 60',V&s&(b.gap60>0)&(b.bos60>0)),('sweep+bos+gap 60, no value rule',K&s&(b.gap60>0)&(b.bos60>0)),('value + gap 60',V&(b.gap60>0))): run(n,x,.0075,False,e)
