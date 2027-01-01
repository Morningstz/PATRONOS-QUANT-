# Would the volume profile improve the Percoco FVG 15m Trial? Its trades (trial_log.mjs) split by where the POC of the 15m candles before the entry sits. Two halves of time; $ a trade.
import json,numpy as np,pandas as pd,engine as E
from vp import one_sig
T=pd.DataFrame(json.load(open(E.D+'trial-log.json'))); o=[]
for s,g in T.groupby('s'):
    a=E.load(s); i=np.searchsorted(a[:,0],g.o.values//900000*900000); d=g.d.values.astype(np.int8); px=a[i,1]
    for n in(48,96,192,384):
        v=one_sig(i,d,a[:,2],a[:,3],a[:,5],n,24); g[f'pos{n}']=v[:,1]; g[f'climb{n}']=v[:,3]; g[f'side{n}']=(px-v[:,0])*d/px   # >0: price is beyond the POC in the direction of the trade
    o.append(g)
T=pd.concat(o); mid=np.median(T.o); h=[T.o<mid,T.o>=mid]; f=lambda m:' | '.join(f"n {int((m&x).sum()):4} ${T.usd[m&x].mean():+6.1f} a trade, total ${T.usd[m&x].sum():+8.0f}, R {T.R[m&x].mean():+.3f}" for x in h)
print('all',f(T.o>0))
for n in(48,96,192,384):
    print(n,'price past the POC (with the trade)',f(T[f'side{n}']>0)); print(n,'price behind the POC            ',f(T[f'side{n}']<=0)); print(n,'POC climbs with the trade',f(T[f'climb{n}']>0)); print(n,'POC does not            ',f(T[f'climb{n}']<=0))
