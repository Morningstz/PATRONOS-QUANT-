# The learning breakout on 4 coins with the volume profile: R per trade and $ a week from $6,437. 2021-22 chooses, 2023-26 judges.
import os; os.environ['LIST']='40'   # the same coin numbers as vp_pool.py was run with
import engine as E, numpy as np, pandas as pd, sizing as Z, week as W, sys
from pool2 import names
b=pd.read_pickle(E.D+'vp-pool.pkl'); b['w']=((b.t0-W.MON)//(7*864e5)).astype(int)
for n in('p','pv'): z=np.load(E.D+f'vp-model-{n}.npz'); b[n]=z['p']; b['k'+n]=z['k']
cs=names(); four=[cs.index(x) for x in('BTC','ETH','SOL','XRP')]; alt=[cs.index(x) for x in('BNB','DOGE','ADA','LINK')]
b=b[b.p.notna()]; ST=Z.ST[Z.ST<W.ST[-1]]; OLD=ST<Z.NEW; NEW=b.t0>=Z.NEW
def t(x): g=x.groupby('w').R.sum(); return g.mean()/g.std()*np.sqrt(len(g))
if __name__=='__main__':
    allc=b.c>=0; G={'30 coins':allc,'BTC ETH SOL XRP':b.c.isin(four),'BNB DOGE ADA LINK':b.c.isin(alt)}; hi=b.tf>=30
    F={'kept, as live':b.kp,'kept, model knows profile':b.kpv,'kept + climb>0':b.kp&(b.climb192>0),'kept + climb>.02':b.kp&(b.climb192>.02),'kept + pos>.6':b.kp&(b.pos192>.6),'kept + pos<=.4':b.kp&(b.pos192<=.4),'kept + near>.4':b.kp&(b.near192>.4),'kept + climb96>0':b.kp&(b.climb96>0),'kept + pos96>.6':b.kp&(b.pos96>.6),'kept 30m+':b.kp&hi,'kept 30m+ climb>.02':b.kp&hi&(b.climb192>.02),'all + climb>.02, 30m+':hi&(b.climb192>.02),'all, 30m+':hi}
    for g,m in G.items():
        print('\n'+g)
        for n,f in F.items():
            o=[]
            for era in(~NEW,NEW):
                x=b[m&f&era]; o.append(f'{x.R.mean():+.3f} (n {len(x)}, t {t(x):.1f}) exit at POC {x.R_192_1.mean():+.3f}')
            print(f'{n:28}',' | '.join(o))
