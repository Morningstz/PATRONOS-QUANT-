# Volume profile and point of control (POC) on the breakout signals, after the two reels James sent on Jan 1 2027.
# Profile = the volume of the N candles BEFORE the signal candle, each candle's volume spread evenly over its low to high, in 24 rows.
# pos  = where the POC sits in that range, seen in the direction of the trade: 1 = right at the line that breaks ("it has company"), 0 = the other end ("nobody else is up here").
# exit = "breakout off": a candle of the signal's time frame that closes back beyond the POC ends the trade at the next open.
import engine as E, numpy as np, pandas as pd, sys, os, json
from concurrent.futures import ProcessPoolExecutor
from numba import njit
from pool import RULES,H0
LOOK=(48,96,192); ROWS=24; KEEP=40
@njit(cache=True)
def profile(h,l,v,i,n,rows):
    hi=-1e300; lo=1e300
    for j in range(i-n,i):
        if h[j]>hi: hi=h[j]
        if l[j]<lo: lo=l[j]
    w=(hi-lo)/rows; p=np.zeros(rows); q=np.zeros(rows)
    if not w>0: return lo,hi,p,p
    for j in range(i-n,i):
        a=int(min(rows-1,(l[j]-lo)/w)); b=int(min(rows-1,(h[j]-lo)/w)); rg=h[j]-l[j]
        for k in range(a,b+1):
            s=1. if rg<=0 else max(0.,min(h[j],lo+(k+1)*w)-max(l[j],lo+k*w))/rg
            p[k]+=v[j]*s
            if j>=i-n//2: q[k]+=v[j]*s
    return lo,hi,p,q
@njit(cache=True)
def one_sig(idx,sg,h,l,v,n,rows):
    o=np.full((len(idx),4),np.nan)   # poc price, pos, share of volume in the third next to the break, how far the POC moved towards it from the whole range to its newest half
    for m in range(len(idx)):
        i=idx[m]
        if i<n: continue
        lo,hi,p,q=profile(h,l,v,i,n,rows)
        if not hi>lo or p.sum()<=0: continue
        k=int(np.argmax(p)); poc=lo+(k+.5)*(hi-lo)/rows; x=(k+.5)/rows; y=(int(np.argmax(q))+.5)/rows; t=rows//3; up=p[rows-t:].sum()/p.sum(); dn=p[:t].sum()/p.sum()
        o[m]=(poc,x,up,y-x) if sg[m]>0 else (poc,1-x,dn,x-y)
    return o
@njit(cache=True)
def walk(idx,sg,A,poc,nx,bc,t,o,h,l,c,cost,rr,mode,maxb):
    n=len(nx); m=len(c); T=np.full((len(idx),5),np.nan)   # t0 t1 entry sf R ; mode 0 = as live, 1 = out when a candle closes back beyond the POC, 2 = the stop itself just beyond the POC
    for q in range(len(idx)):
        i=idx[q]
        if nx[i]>=m or not A[i]>0: continue
        s=float(sg[q]); j=nx[i]; e=o[j]; r=max(3*A[i],e*.0015); z=poc[q]; has=z==z and s*(e-z)>0
        if mode==2 and has: r=min(r,max(s*(e-z)+.1*A[i],.7*A[i],e*.0015))
        if r/e>.6: continue
        st=e-s*r; tp=e+s*rr*r; b=i+1; x=0.; done=False
        while j<m:
            if s*(o[j]-st)<=0: x=o[j]; done=True
            elif (s>0 and l[j]<=st) or (s<0 and h[j]>=st): x=st; done=True
            elif (s>0 and h[j]>=tp) or (s<0 and l[j]<=tp): x=tp; done=True
            if done: break
            if b<n and j==nx[b]-1:
                if (mode==1 and has and s*(bc[b]-z)<0) or b-i>maxb:
                    j=min(j+1,m-1); x=o[j]; break
                b+=1
            j+=1
        if j>=m: j=m-1; x=c[j]
        d=(t[j]-t[nx[i]])/864e5; T[q]=(t[nx[i]],t[j]+9e5,e,r/e,s*(x-e)/r-(cost+(.0003*d if s>0 else 0.))/(r/e))
    return T
def coin(z):
    ci,c,rk=z; a=E.load(c)
    if len(a)<1500: return None
    out=[]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); sg,A,F=E.signals(b,tf); day=((np.r_[b['t'][1:],b['t'][-1]+tf*6e4])//864e5).astype(int); ok=np.ones(len(day),bool) if rk is None else rk.reindex(day).values<=KEEP
        for r in RULES[:-1]:
            s0=np.where(ok,sg[r],0); i=np.flatnonzero(s0); i=i[b['nx'][i]<len(a)]
            if not len(i): continue
            d=dict(c=np.full(len(i),ci),tf=tf,rule=RULES.index(r),s=s0[i].astype(float)); arg=(a[:,0],a[:,1],a[:,2],a[:,3],a[:,4],E.COST,4.)
            T=walk(i,s0[i],A,np.full(len(i),np.nan),b['nx'],b['c'],*arg,0,2000); d|=dict(t0=T[:,0],t1=T[:,1],e=T[:,2],sf=T[:,3],R=T[:,4])
            for n in LOOK:
                v=one_sig(i,s0[i],b['h'],b['l'],b['v'],n,ROWS); d|={f'poc{n}':v[:,0],f'pos{n}':v[:,1],f'near{n}':v[:,2],f'climb{n}':v[:,3]}
                for m in(1,2): T=walk(i,s0[i],A,v[:,0],b['nx'],b['c'],*arg,m,2000); d|={f't1_{n}_{m}':T[:,1],f'sf_{n}_{m}':T[:,3],f'R_{n}_{m}':T[:,4]}
            out.append(pd.DataFrame(d))
    return pd.concat(out)
if __name__=='__main__':
    cs=sys.argv[1].split(',')
    with ProcessPoolExecutor(4) as ex: d=pd.concat(ex.map(coin,[(i,c,None) for i,c in enumerate(cs)]),ignore_index=True)
    d=d[d.R.notna()].sort_values('t0',kind='stable').reset_index(drop=True); d.to_pickle(E.D+sys.argv[2]); print(len(d),'signals')
