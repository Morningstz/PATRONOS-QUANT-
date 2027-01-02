# Fake breakout of the value area WITH the retest (the owner's reel of Jan 2 2027; stills only). Mirrored for shorts.
# 1 a candle closes below VAL  2 within 12 candles  3 a candle closes back inside  4 price returns to VAL within W candles and a candle closes above it again -> next open.
# No trade if price reaches the POC before the retest or closes below VAL again. VAL, POC, VAH are frozen at the break. Target POC (the reel), the far edge, or 1:4 with a 3 ATR stop (the bot's own way out).
# python3 fakeout.py      choose on 2018-22, judge on 2023-26
import engine as E, numpy as np, pandas as pd
from concurrent.futures import ProcessPoolExecutor
from numba import njit
from vp import profile
from balance import value
EIGHT=['BNB','DOGE','ADA','LINK','BTC','ETH','SOL','XRP']; NEW0=1672531200000
@njit(cache=True)
def levels(h,l,v,N):
    n=len(h); Q=np.full((n,3),np.nan)
    for i in range(N,n):
        lo,hi,p,q=profile(h,l,v,i,N,24)
        if hi>lo and p.sum()>0: Q[i]=value(lo,hi,p)[:3]
    return Q
@njit(cache=True)
def walk(j,e,st,tp,t,o,h,l,c,long,cost):
    m=len(c); r=e-st; y=j; x=np.nan
    while y<m:
        if o[y]<=st: x=o[y]
        elif l[y]<=st: x=st
        elif h[y]>=tp: x=tp
        if x==x: break
        y+=1
    if y>=m: y=m-1; x=c[y]
    d=(t[y]-t[j])/864e5; sf=r/abs(e); return t[j],t[y]+9e5,sf,(x-e)/r-(cost+(.0003*d if long else 0.))/sf,(tp-e)/r
# stop 0 = half an ATR under VAL, 1 = under the low of the fake break, 2 = 3 ATR; target 0 = POC, 1 = far edge, 2 = 1:4. wait 0 = enter at the close back inside (no step 4)
@njit(cache=True)
def setups(O,H,L,C,A,va,poc,vb,tr,nx,t,o,h,l,c,long,W,stop,target,trend,minr,cost):
    n=len(C); m=len(c); R=[]; i=250
    while i<n-1:
        V=va[i]; P=poc[i]; F=vb[i]
        if not(C[i]<V and C[i-1]>=V and C[i-1]<=F): i+=1; continue
        k=i+1
        while k<n-1 and k-i<=12 and C[k]<V: k+=1
        if k>=n-1 or k-i>12 or C[k]>=P: i+=1; continue
        b=k; ok=W==0
        if W>0:
            for b in range(k+1,min(n-1,k+W+1)):
                if C[b]<V or H[b]>=P: break
                if L[b]<=V+.25*A[b] and C[b]>O[b]: ok=True; break
        i0=i; i=max(b,i+1)
        if not ok or (trend and not C[b]>tr[b]) or nx[b]>=m: continue
        j=nx[b]; e=o[j]; p=abs(e)
        st=min(V-.5*A[b],e-.5*A[b]) if stop==0 else (L[i0:b+1].min()-.1*A[b] if stop==1 else e-3*A[b]); r=max(e-st,p*.0015); st=e-r
        tp=P if target==0 else (F if target==1 else e+4*r)
        if r>.6*p or tp-e<minr*r: continue
        R.append(walk(j,e,st,tp,t,o,h,l,c,long,cost))
    return R
VS=[(N,W,s,g,tr,mr) for N in(96,192) for W in(0,12,24) for s in(0,1,2) for g in(0,1,2) for tr in(0,1) for mr in(0.,2.) if not(g==2 and mr)]
def flip(b,s): return (b['o'],b['h'],b['l'],b['c']) if s>0 else(-b['o'],-b['l'],-b['h'],-b['c'])
def coin(nm):
    a=E.load(nm); a15=dict(o=a[:,1],h=a[:,2],l=a[:,3],c=a[:,4]); tt=a[:,0].astype(float); out=[]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); A=E.atr(b); em=E.ema(b['c'],200); nx=b['nx'].astype(np.int64); Q={N:levels(b['h'],b['l'],b['v'],N) for N in(96,192)}
        for s in(1,-1):
            B=flip(b,s); P=flip(a15,s)
            for k,(N,W,sp,g,tr,mr) in enumerate(VS):
                q=Q[N]; z=(q[:,0],q[:,1],q[:,2]) if s>0 else(-q[:,2],-q[:,1],-q[:,0])
                R=setups(*B,A,z[0].copy(),z[1].copy(),z[2].copy(),em*s,nx,tt,*P,s>0,W,sp,g,tr,mr,E.COST)
                if len(R): d=pd.DataFrame(R,columns=['t0','t1','sf','R','rr']); d['k']=k; d['tf']=tf; d['s']=s; d['c']=nm; out.append(d)
    return pd.concat(out)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: d=pd.concat(ex.map(coin,EIGHT),ignore_index=True)
    d['new']=d.t0>=NEW0; d['raw']=d.R+E.COST/d.sf; d['w']=(d.t0//(7*864e5)).astype(int); d.to_pickle(E.D+'fakeout.pkl')
    g=d.groupby(['tf','k','new']).agg(n=('R','size'),R=('R','mean'),raw=('raw','mean'),win=('R',lambda x:(x>0).mean())).unstack('new')
    g.columns=[f'{a}{"23-26" if b else "18-22"}' for a,b in g.columns]; g=g.reset_index(); v=pd.DataFrame([VS[k] for k in g.k],columns=['N','wait','stop','target','trend','minr']); g=pd.concat([g,v],axis=1)
    pd.set_option('display.width',250); pd.set_option('display.max_columns',30)
    print('versions',len(g),'| profit in both periods, >=100 trades each:',((g['R18-22']>0)&(g['R23-26']>0)&(g['n18-22']>=100)&(g['n23-26']>=100)).sum())
    print('\nTHE REEL (wait 12 or 24, stop under VAL, target POC, no filter)\n',g[(g.wait>0)&(g.stop==0)&(g.target==0)&(g.trend==0)].round(3).to_string())
    print('\nmean R by step 4 and time frame\n',g.groupby(['tf','wait'])[['R18-22','R23-26','raw18-22','raw23-26']].mean().round(3))
    print('\nbest 12 chosen on 2018-22\n',g[(g['n18-22']>=100)].sort_values('R18-22',ascending=False).head(12).round(3).to_string())
