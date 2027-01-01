# "Balanced profile" (third POC reel, Jan 1 2027): the range is a bell, price pokes out of the value area (70% of the volume) and CLOSES BACK INSIDE
# -> trade back in. Stop past the wick of the poke. Target 1 = POC (half), target 2 = the far edge of the value area (half).
# Price that holds outside (HOLD closes) = balance over, no fade. Bell = POC in the middle and the last N candles crossed it at least CROSS times.
import engine as E, numpy as np, pandas as pd, sys
from concurrent.futures import ProcessPoolExecutor
from numba import njit
from vp import profile
ROWS=24
@njit(cache=True)
def value(lo,hi,p,share=.7):
    n=len(p); k=int(np.argmax(p)); a=b=k; s=p[k]; T=p.sum()*share
    while s<T and (a>0 or b<n-1):
        up=p[b+1] if b<n-1 else -1.; dn=p[a-1] if a>0 else -1.
        if up>=dn: b+=1; s+=up
        else: a-=1; s+=dn
    w=(hi-lo)/n; return lo+a*w,lo+(k+.5)*w,lo+(b+1)*w,(k+.5)/n
@njit(cache=True)
def fades(o,h,l,c,v,A,N,hold,mid,cross):
    R=[]; n=len(c); i=N
    while i<n-1:
        lo,hi,p,q=profile(h,l,v,i,N,ROWS)
        if not hi>lo or p.sum()<=0: i+=1; continue
        va,poc,vb,pos=value(lo,hi,p)
        s=0
        if h[i]>vb and c[i-1]<=vb and c[i-1]>=va: s=-1
        elif l[i]<va and c[i-1]>=va and c[i-1]<=vb: s=1
        if s==0: i+=1; continue
        x=0
        for j in range(i-N+1,i): x+=(c[j]>poc)!=(c[j-1]>poc)
        ok=abs(pos-.5)<=mid and x>=cross
        ext=h[i] if s<0 else l[i]; j=i
        while j<n-1 and j-i<hold and ((c[j]>vb) if s<0 else (c[j]<va)):
            j+=1; ext=max(ext,h[j]) if s<0 else min(ext,l[j])
        inside=c[j]<=vb and c[j]>=va
        if ok and inside: R.append((j,s,ext,poc,va if s<0 else vb,j-i,x,pos))
        i=j+1
    return R
@njit(cache=True)
def run(R,A,nx,t,o,h,l,c,cost,be,ms,minr):
    T=np.full((len(R),5),np.nan); m=len(c)
    for q in range(len(R)):
        i,s,ext,poc,far,_,_,_=R[q]; i=int(i); j=nx[i]
        if j>=m: continue
        e=o[j]; st=ext-s*.1*A[i]; r=s*(e-st)
        if r<e*.0015: r=e*.0015; st=e-s*r
        if s*(poc-e)<minr*r or s*(far-poc)<=0: continue
        half=False; g=0.; j0=j; end=min(m-1,j+ms)
        while True:
            x=0.; d=False
            if s*(o[j]-st)<=0: x=o[j]; d=True
            elif (s>0 and l[j]<=st) or (s<0 and h[j]>=st): x=st; d=True
            else:
                if not half and ((s>0 and h[j]>=poc) or (s<0 and l[j]<=poc)): half=True; g=.5*s*(poc-e)/r; st=e if be else st
                if half and ((s>0 and h[j]>=far) or (s<0 and l[j]<=far)): x=far; d=True
            if not d and j>=end: x=c[j]; d=True
            if d: break
            j+=1
        g+=(.5 if half else 1.)*s*(x-e)/r; dy=(t[j]-t[j0])/864e5
        T[q]=(t[j0],t[j]+9e5,e,r/e,g-(cost+(.0003*dy if s>0 else 0.))/(r/e))
    return T
def coin(z):
    c,V=z; a=E.load(c); out=[]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); A=E.atr(b)
        for N in(48,96,192):
            for hold in(1,6):
                for bell in(0,1):
                    R=fades(b['o'],b['h'],b['l'],b['c'],b['v'],A,N,hold,.2 if bell else 9.,4 if bell else 0)
                    if not len(R): continue
                    for be in(0,1):
                        T=run(R,A,b['nx'],a[:,0],a[:,1],a[:,2],a[:,3],a[:,4],E.COST,be,2000,.5)
                        d=pd.DataFrame(T,columns=['t0','t1','e','sf','R']); d['s']=[float(x[1]) for x in R]; d=d[d.R.notna()]; d['c']=c; d['k']=f'{tf}m N{N} hold{hold} bell{bell} be{be}'; out.append(d)
    return pd.concat(out)
if __name__=='__main__':
    cs=sys.argv[1].split(',')
    with ProcessPoolExecutor(4) as ex: d=pd.concat(ex.map(coin,[(c,0) for c in cs]),ignore_index=True)
    d['y']=pd.to_datetime(d.t0,unit='ms').dt.year; d.to_pickle(E.D+'balance.pkl'); d['o']=d.y<2023
    d['m']='other'; d.loc[d.c.isin(['BTC','ETH','SOL','XRP']),'m']='main'
    g=d.groupby(['k','m','o']).R.agg(['size','mean']).unstack(['m','o']); g.columns=[f'{a}-{b}-{"<23" if o else ">=23"}' for a,b,o in g.columns]; pd.set_option('display.width',250); pd.set_option('display.max_rows',200)
    print(g.round(3).sort_index())
    print('before cost, all:', (d.R+E.COST/d.sf).groupby(d.k).mean().round(3).sort_values().tail(8))
