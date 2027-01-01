# $ a week of the learning breakout on 4 coins with "only outside the value area" (balance over), next to the POC rule. Run: python3 balance_money.py other|main old|new
import sys, vp_week as M, numpy as np
from vp_week import *
f=pd.read_pickle(E.D+'balance-pool.pkl')[['hold96','hold192']]; b=M.b=M.b.join(f)
if __name__=='__main__':
    m=b.c.isin(alt if sys.argv[1]=='other' else four); K=m&b.kp; V=K&(b.pos192>.6); e=sys.argv[2]; print(sys.argv[1])
    for n,x in(('no rule',K),('POC rule (live now)',V),('outside value 96',K&(b.hold96>=1)),('outside value 192',K&(b.hold192>=1)),('outside 96 or POC',K&((b.hold96>=1)|(b.pos192>.6))),('outside 96 and POC',V&(b.hold96>=1))): run(n,x,.0075,False,e)
