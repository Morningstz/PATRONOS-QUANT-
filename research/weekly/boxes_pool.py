# The one shared rule (bot/boxes.mjs) on the Breakout's ideas: sweep that still stands, then a close above the high before it (bos), then an open gap. python3 boxes_pool.py  then  boxes_pool.py old|new
import sys; arg=sys.argv[1:]; sys.argv=['x','-']
import numpy as np, pandas as pd, engine as E
from numba import njit
from concurrent.futures import ProcessPoolExecutor
@njit(cache=True)
def state(H,L,C,K=3,LB=60):
    n=len(C); piv=np.zeros(n); dead=np.zeros(n); si=np.full(n,-1); sb=np.zeros(n); sl=np.full(n,np.nan)
    for i in range(K,n-K):
        ok=True
        for j in range(1,K+1):
            if L[i-j]<=L[i] or L[i+j]<L[i]: ok=False; break
        piv[i]=ok
    on=False; a=0; lo=0.; top=0.; brk=0
    for i in range(LB+K,n):
        if on:
            if C[i]<lo: on=False
            else:
                if not brk: lo=min(lo,L[i])
                if not brk and C[i]>top: brk=i
                if brk and L[i]<lo: on=False
        p=-1
        for q in range(i-K,i-LB,-1):
            if piv[q] and not dead[q]: p=q; break
        if p>=0 and L[i]<L[p]:
            dead[p]=1
            if C[i]>L[p]: on=True; a=i; lo=L[i]; top=H[p:i+1].max(); brk=0
        if on: si[i]=a; sb[i]=brk>0; sl[i]=lo
    return si,sb,sl
@njit(cache=True)
def gap(idx,si,H,L,A):
    o=np.zeros(len(idx))
    for m in range(len(idx)):
        i=idx[m]
        if si[i]<0: continue
        for k in range(si[i]+1,i+1):
            if L[k]>H[k-2]+.08*A[k] and L[k:i+1].min()>H[k-2]: o[m]=1; break
    return o
def coin(z):
    c,x=z; a=E.load(c); out=[]
    for (tf,s),g in x.groupby(['tf','s']):
        b=E.bars(a,int(tf)); A=E.atr(b); i=np.searchsorted(b['nx'],np.searchsorted(a[:,0],g.t0.values)).astype(np.int64); H,L,C=(b['h'],b['l'],b['c']) if s>0 else(-b['l'],-b['h'],-b['c'])
        si,sb,sl=state(H,L,C); out.append(pd.DataFrame(dict(age=np.where(si[i]>=0,i-si[i],9999),bos=sb[i],gp=gap(i,si,H,L,A)),index=g.index))
    return pd.concat(out)
if __name__=='__main__':
    import vp_week as M
    from vp_week import *
    if not arg:
        k=b[b.kp]
        with ProcessPoolExecutor(4) as ex: f=pd.concat(ex.map(coin,[(cs[c],g[['tf','t0','s']]) for c,g in k.groupby('c')]))
        f.to_pickle(E.D+'boxes-pool.pkl'); k=k.join(f).join(pd.read_pickle(E.D+'balance-pool.pkl')[['hold96']]); N=k.t0>=Z.NEW; V=k.hold96>=1
        for g,m in(('30 coins',k.c>=0),('BTC ETH SOL XRP',k.c.isin(four)),('BNB DOGE ADA LINK',k.c.isin(alt))):
            print(g)
            for n,x in(('value rule',V),*((f'value + boxes {q}',V&(k.age<=q)&(k.bos>0)&(k.gp>0)) for q in(48,60,96,192))): print(f'{n:24}',' | '.join(f'{y.R.mean():+.3f} (n {len(y)}, t {t(y):.1f})' for y in(k[m&x&~N],k[m&x&N])))
    else:
        b=M.b=M.b.join(pd.read_pickle(E.D+'boxes-pool.pkl')).join(pd.read_pickle(E.D+'balance-pool.pkl')[['hold96']]); V=b.kp&(b.hold96>=1)
        for gn,gs in(('BNB DOGE ADA LINK',alt),('BTC ETH SOL XRP',four)):
            print(gn)
            for n,x in(('value rule',V),*((f'value + boxes {q}',V&(b.age<=q)&(b.bos>0)&(b.gp>0)) for q in(48,96,192))): run(n,x&b.c.isin(gs),.0075,False,arg[0])
