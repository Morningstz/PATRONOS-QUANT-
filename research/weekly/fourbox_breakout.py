# The four boxes on the learning Breakout's own ideas. A) as a filter: was there a sweep before the break, did the move leave a gap. B) "you just bought the very top": do not buy the break, wait for the pullback into the golden pocket.
import sys; sys.argv=sys.argv[:1]+['x']+sys.argv[1:]
from vp_money import *
import numpy as np, pandas as pd, engine as E
from fourbox import piv
from numba import njit
from concurrent.futures import ProcessPoolExecutor
@njit(cache=True)
def feat(idx,H,L,C,A,K,LB,N):
    n=len(C); P=piv(-L,K); sw=np.zeros(n); dead=np.zeros(n)
    for i in range(LB+K,n):
        for q in range(i-K,i-LB,-1):
            if P[q] and not dead[q]:
                if L[i]<L[q]:
                    dead[q]=1
                    if C[i]>L[q]: sw[i]=1
                break
    o=np.zeros((len(idx),3))
    for m in range(len(idx)):
        i=idx[m]
        for j in range(i-1,max(i-N,LB),-1):
            if sw[j] and C[j+1:i+1].min()>L[j]: o[m,0]=i-j; break
        a=i-int(o[m,0]) if o[m,0]>0 else i-N
        for k in range(max(a+1,2),i+1):
            if L[k]>H[k-2]+.08*A[k] and L[k:i+1].min()>H[k-2]: o[m,1]=1
        o[m,2]=C[i]>H[max(a-LB//2,0):i].max()
    return o
@njit(cache=True)
def pull(idx,H,L,C,A,nx,t,o,h,l,c,fib,N,W,stop,rr):
    m=len(c); n=len(C); T=np.full((len(idx),4),np.nan)
    for q in range(len(idx)):
        i=idx[q]; lo=L[max(0,i-N):i+1].min(); hi=H[i-2:i+1].max(); b=i; fin=False
        while b<min(n-2,i+W) and not fin:
            if H[b]>hi: hi=H[b]
            lim=hi-fib*(hi-lo)
            for j in range(nx[b],nx[b+1]):
                if l[j]<=lim:
                    e=min(o[j],lim); r=e-(lo-.1*A[b]) if stop==0 else 3*A[i]; fin=True
                    if r<=0 or r/abs(e)<.0015 or r/abs(e)>.6: break
                    st=e-r; tp=e+rr*r; y=j; x=np.nan
                    if l[j]<=st: x=st
                    while x!=x and y<m-1:
                        y+=1
                        if o[y]<=st: x=o[y]
                        elif l[y]<=st: x=st
                        elif h[y]>=tp: x=tp
                    if x!=x: x=c[y]
                    T[q]=(t[j],t[y]+9e5,r/abs(e),(x-e)/r-(E.COST+.00015*(t[y]-t[j])/864e5)/(r/abs(e))); break
            b+=1
    return T
PV=[(f,N,W,s) for f in(.382,.5,.634) for N in(24,) for W in(12,48) for s in(0,1)]
def coin(z):
    ci,x=z; a=E.load(cs[ci]); out=[]
    for (tf,s),g in x.groupby(['tf','s']):
        b=E.bars(a,int(tf)); A=E.atr(b); nx=np.r_[b['nx'],len(a)]; j=np.searchsorted(a[:,0],g.t0.values); i=np.searchsorted(b['nx'],j).astype(np.int64)
        H,L,C=(b['h'],b['l'],b['c']) if s>0 else(-b['l'],-b['h'],-b['c']); o,h,l,c=(a[:,1],a[:,2],a[:,3],a[:,4]) if s>0 else(-a[:,1],-a[:,3],-a[:,2],-a[:,4]); r=pd.DataFrame(index=g.index)
        for N in(24,60): r[[f'sweep{N}',f'gap{N}',f'bos{N}']]=feat(i,H,L,C,A,3,60,N)
        for k,(f,N,W,sp) in enumerate(PV): T=pull(i,H,L,C,A,nx,a[:,0],o,h,l,c,f,N,W,sp,4.); r[[f'pt0_{k}',f'pt1_{k}',f'psf_{k}',f'pR_{k}']]=T
        out.append(r)
    return pd.concat(out)
if __name__=='__main__':
    k=b[b.kp]
    with ProcessPoolExecutor(4) as ex: f=pd.concat(ex.map(coin,[(c,g[['tf','t0','s']]) for c,g in k.groupby('c')]))
    k=k.join(f).join(pd.read_pickle(E.D+'balance-pool.pkl')[['hold96']]); k.to_pickle(E.D+'fourbox-pool.pkl'); NEWk=k.t0>=Z.NEW
    G={'30 coins':k.c>=0,'BTC ETH SOL XRP':k.c.isin(four),'BNB DOGE ADA LINK':k.c.isin(alt)}; V=k.hold96>=1; F={'all kept ideas':k.c>=0,'value rule (live now)':V}
    for N in(24,60):
        s,g_,bo=k[f'sweep{N}']>0,k[f'gap{N}']>0,k[f'bos{N}']>0
        F|={f'sweep in last {N}':s,f'no sweep {N}':~s,f'sweep+gap {N}':s&g_,f'gap {N}':g_,f'sweep+bos+gap {N}':s&g_&bo,f'value+sweep {N}':V&s,f'value+gap {N}':V&g_,f'value+sweep+bos+gap {N}':V&s&g_&bo}
    for g,m in G.items():
        print('\n'+g)
        for n,f in F.items(): print(f'{n:28}',' | '.join(f'{x.R.mean():+.3f} (n {len(x)}, t {t(x):.1f})' for x in(k[m&f&~NEWk],k[m&f&NEWk])))
        print('-- pullback instead of buying the break (value rule ideas): fib, wait, stop | filled share, R a filled trade, R an idea | ideas filled: R if bought at once')
        for q,(fi,N,W,sp) in enumerate(PV):
            o=[]
            for era in(~NEWk,NEWk): x=k[m&V&era]; y=x[f'pR_{q}']; o.append(f'{100*y.notna().mean():.0f}% {y.mean():+.3f} idea {y.fillna(0).mean():+.3f} at once all {x.R.mean():+.3f} filled {x.R[y.notna()].mean():+.3f} missed {x.R[y.isna()].mean():+.3f}')
            print(f'{fi} wait {W:3} {"stop 3ATR" if sp else "stop under low"}',' | '.join(o))
