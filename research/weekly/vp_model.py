# Does the volume profile help the learning model? Walk-forward scores (argv: p = as live, pv = with the profile's numbers as extra facts). Kept = the best 30% as live (often.py).
import engine as E, numpy as np, pandas as pd, sys
from model import walk
import week as W
n=sys.argv[1]; b=pd.read_pickle(E.D+'vp-pool.pkl'); b['w']=((b.t0-W.MON)//(7*864e5)).astype(int)
F=[c for c in b if c.startswith('f_')]+['tf','rule']+(['pos96','near96','climb96','pos192','near192','climb192'] if n=='pv' else [])
p,_=walk(b,F); ok=~np.isnan(p); wk=((b.t0-b.t0[ok].min())//(7*864e5)).values; q=(wk//13).astype(int); k=np.zeros(len(b),bool)
for i in range(1,q.max()+1):
    x=p[(q<i)&(q>=i-2)&ok]
    if len(x): k|=(q==i)&(p>np.quantile(x,.7))
np.savez(E.D+f'vp-model-{n}.npz',p=p,k=k)
