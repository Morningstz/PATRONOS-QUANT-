# pool2's signals with the volume profile of vp.py next to them (kept: rank <= 30). Writes vp-pool.pkl. Run pool2.py first (it writes rank2.pkl and pool2-0.pkl).
import engine as E, pandas as pd, numpy as np, sys
from concurrent.futures import ProcessPoolExecutor
import vp
from pool2 import names,ranks
vp.LOOK=(96,192)
def f(z):
    d=vp.coin(z)
    if d is None: return None
    d=d[d.R.notna()].copy(); k=[x for x in d if x[:3] in('poc','pos','nea','cli','t1_','R_9','R_1','sf_')]
    for x in k: d[x]=d[x].astype(np.float64 if x[:3] in('poc','t1_') else np.float32)
    for x in('c','tf','rule'): d[x]=d[x].astype(np.int16)
    return d[['c','tf','rule','t0']+k]
if __name__=='__main__':
    cs=names(); rk=ranks(); b=pd.read_pickle(E.D+'pool2-0.pkl'); b=b[b['rank']<=30]; have=set(b.c.unique())
    with ProcessPoolExecutor(4) as ex: o=[x for x in ex.map(f,[(i,c,rk[i]) for i,c in enumerate(cs) if i in have],chunksize=4) if x is not None]
    v=pd.concat(o,ignore_index=True); m=b.merge(v,on=['c','tf','rule','t0'],how='left'); print(len(b),len(m),'without profile',m.pos192.isna().mean().round(4)); m.sort_values('t0',kind='stable').reset_index(drop=True).to_pickle(E.D+'vp-pool.pkl')
