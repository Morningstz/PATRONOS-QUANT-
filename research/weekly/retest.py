# "Only enter on the retest, once the support is surely broken; or when price fails to break the resistance" (owner, Jan 2 2027). Everything mirrored, so a long here is a short there.
# A) retest: the breakout's own ideas, but a candle must CLOSE beyond the 20-candle level, then price must come back to it within W candles. 'limit' = filled at the level; 'close' = a candle touches it and closes beyond it again, entry at the next open. A close back through the level cancels.
# B) rejection: a candle touches the N-candle support/resistance and closes back in front of it; on its own, or only with the 200 EMA trend.
# python3 retest.py build   then   retest.py R   then   retest.py money old|new [part]
import sys; arg=sys.argv[1:]; sys.argv=['x','-']
import os; os.environ['LIST']='40'
import numpy as np, pandas as pd, engine as E
from numba import njit
from concurrent.futures import ProcessPoolExecutor
EIGHT=['BNB','DOGE','ADA','LINK','BTC','ETH','SOL','XRP']
@njit(cache=True)
def trade(j,e,r,rr,t,o,h,l,c,long,inbar):   # from candle j; inbar = filled inside j by a resting order
    m=len(c); st=e-r; tp=e+rr*r; x=np.nan; y=j
    if inbar:
        if l[j]<=st: x=st
        else: y=j+1
    while x!=x and y<m:
        if o[y]<=st: x=o[y]
        elif l[y]<=st: x=st
        elif h[y]>=tp: x=tp
        else: y+=1
    if y>=m: y=m-1; x=c[y]
    d=(t[y]-t[j])/864e5; return t[j],t[y]+9e5,r/abs(e),(x-e)/r-(E.COST+(.0003*d if long else 0.))/(r/abs(e))
@njit(cache=True)
def level(i,H,N): return H[i-N:i].max()
@njit(cache=True)
def retest(idx,O,H,L,C,A,nx,t,o,h,l,c,long,W,mode,stop,rr,COST):
    n=len(C); m=len(c); T=np.full((len(idx),6),np.nan)
    for q in range(len(idx)):
        i=idx[q]
        if i<60: continue
        lv=H[i-20:i].max(); T[q,5]=C[i]>lv
        if not C[i]>lv: continue
        for b in range(i+1,min(n-1,i+W+1)):
            e=np.nan
            if mode==0:
                for j in range(nx[b-1],nx[b]):
                    if l[j]<=lv: e=min(o[j],lv); break
                if e!=e: continue
                ref=L[max(0,i-3):b].min(); ref=min(ref,lv-.5*A[i])
            else:
                if C[b]<lv: break
                if not(L[b]<=lv+.25*A[b] and C[b]>O[b]): continue
                j=nx[b]
                if j>=m: break
                e=o[j]; ref=L[i+1:b+1].min()
            r=3*A[i] if stop==0 else max(e-ref+.25*A[b],.7*A[b]); p=abs(e)
            if r<p*.0015: r=p*.0015
            if r<=.6*p:
                T[q,0],T[q,1],T[q,2],T[q,3]=trade(j,e,r,rr,t,o,h,l,c,long,mode==0); T[q,4]=p
            break
    return T
@njit(cache=True)
def reject(O,H,L,C,A,tr,nx,t,o,h,l,c,long,N,trend,wick,stop,rr):
    n=len(C); m=len(c); T=np.full((n,5),np.nan)
    for b in range(max(250,N+5),n-1):
        if trend and not C[b]>tr[b]: continue
        lv=L[b-N:b-4].min()
        if not(L[b]<=lv+.1*A[b] and C[b]>lv and C[b]>O[b] and C[b-1]>lv and L[b-4:b].min()>lv): continue
        if wick and not(min(O[b],C[b])-L[b]>=.5*(H[b]-L[b])): continue
        j=nx[b]
        if j>=m: break
        e=o[j]; p=abs(e); r=3*A[b] if stop==0 else max(e-L[b]+.25*A[b],.7*A[b]); r=max(r,p*.0015)
        if r<=.6*p: T[b,0],T[b,1],T[b,2],T[b,3]=trade(j,e,r,rr,t,o,h,l,c,long,False); T[b,4]=p
    return T
AV=[(W,m,s,rr) for W in(6,12,24) for m in(0,1) for s in(0,1) for rr in(4.,2.)]
BV=[(N,tr,w,s,rr) for N in(20,55,120) for tr in(0,1) for w in(0,1) for s in(0,1) for rr in(4.,2.)]
def flip(b,s): return (b['o'],b['h'],b['l'],b['c']) if s>0 else(-b['o'],-b['l'],-b['h'],-b['c'])
def coin(z):
    ci,nm,x=z; a=E.load(nm); oa,ob=[],[]; a15=dict(o=a[:,1],h=a[:,2],l=a[:,3],c=a[:,4]); tt=a[:,0].astype(float)
    for tf in(15,30,60,240):
        b=E.bars(a,tf); A=E.atr(b); nx=b['nx'].astype(np.int64); em=E.ema(b['c'],200)
        for s in(1,-1):
            B=flip(b,s); P=flip(a15,s); g=x[(x.tf==tf)&(x.s==s)]
            if len(g):
                i=np.searchsorted(nx,np.searchsorted(a[:,0],g.t0.values)).astype(np.int64); d={}
                for k,(W,m,sp,rr) in enumerate(AV):
                    T=retest(i,*B,A,nx,tt,*P,s>0,W,m,sp,rr,E.COST); d|={f'a{k}_t0':T[:,0],f'a{k}_t1':T[:,1],f'a{k}_sf':T[:,2],f'a{k}_R':T[:,3],f'a{k}_e':T[:,4]}
                    d['broke']=T[:,5]
                oa.append(pd.DataFrame(d,index=g.index))
            for k,(N,tr,w,sp,rr) in enumerate(BV):
                T=reject(*B,A,em*s,nx,tt,*P,s>0,N,tr,w,sp,rr); T=T[~np.isnan(T[:,0])]; ob.append(pd.DataFrame(dict(k=k,c=ci,tf=tf,s=float(s),t0=T[:,0],t1=T[:,1],sf=T[:,2],R=T[:,3],e=T[:,4])))
    return pd.concat(oa),pd.concat(ob)
NEW0=1672531200000; f=lambda y,w:f'{y.mean():+.3f} (n {len(y)}, t {tt(y,w):.1f})'
def tt(y,w): g=y.groupby(w).sum(); return g.mean()/g.std()*np.sqrt(len(g)) if len(g)>2 else 0
if __name__=='__main__':
    from vp_money import b,cs,names
    eight=[cs.index(c) for c in EIGHT]; x=b[b.kp&b.c.isin(eight)].join(pd.read_pickle(E.D+'boxes-pool.pkl')).join(pd.read_pickle(E.D+'balance-pool.pkl')[['hold96']])
    x['val']=x.hold96>=1; x['box']=(x.age<=96)&(x.bos>0)&(x.gp>0)
    if arg[0]=='build':
        with ProcessPoolExecutor(4) as ex: o=list(ex.map(coin,[(ci,cs[ci],x.loc[x.c==ci,['tf','s','t0']]) for ci in eight]))
        x=x[['c','tf','s','t0','t1','e','sf','R','p','val','box','w']].join(pd.concat([q[0] for q in o])); x.to_pickle(E.D+'retest-a.pkl'); pd.concat([q[1] for q in o],ignore_index=True).to_pickle(E.D+'retest-b.pkl'); print(len(x))
    if arg[0]=='R':
        x=pd.read_pickle(E.D+'retest-a.pkl').sort_values('p',ascending=False).drop_duplicates(['c','tf','s','t0']); N=x.t0>=NEW0
        for n,m in(('value rule',x.val),('value + boxes (live)',x.val&x.box)):
            print('\n'+n,'| R a trade 2021-22 | 2023-26'); print(f'{"enter at once, as live":34}',' | '.join(f(x.R[m&z],x.w[m&z]) for z in(~N,N))); q=m&(x.broke>0); print(f'{"at once, close beyond level":34}',' | '.join(f(x.R[q&z],x.w[q&z]) for z in(~N,N))); q=m&~(x.broke>0); print(f'{"at once, level not broken":34}',' | '.join(f(x.R[q&z],x.w[q&z]) for z in(~N,N)))
            for k,(W,mo,sp,rr) in enumerate(AV):
                y=x[f'a{k}_R']; o=[]
                for z in(~N,N): g=m&(x.broke>0)&z; u=g&y.notna(); o.append(f(y[u],x.w[u])+f' {100*u.sum()/g.sum():.0f}% filled; those at once {x.R[u].mean():+.2f}, never retested {x.R[g&y.isna()].mean():+.2f}')
                print(f'wait {W:2} {"limit" if mo==0 else "close"} {"3ATR " if sp==0 else "swing"} 1:{rr:.0f}'.ljust(34),' | '.join(o))
        d=pd.read_pickle(E.D+'retest-b.pkl'); d['w']=(d.t0//(7*864e5)).astype(int); print('\nrejection alone, 8 coins: 2018-22 | 2023-26')
        for k,g in d.groupby('k'):
            N,tr,w,sp,rr=BV[k]; z=g.t0>=NEW0; print(f'N{N:3} {"trend" if tr else "any  "} {"wick" if w else "    "} {"3ATR " if sp==0 else "swing"} 1:{rr:.0f}'.ljust(34),' | '.join(f(g.R[q],g.w[q]) for q in(~z,z)),' 1h+4h:',' | '.join(f(g.R[q&(g.tf>=60)],g.w[q&(g.tf>=60)]) for q in(~z,z)))
    if arg[0]=='money':
        import vp_week as M
        x=pd.read_pickle(E.D+'retest-a.pkl'); d=pd.read_pickle(E.D+'retest-b.pkl')
        def A(W,mo,m,rr=4.):
            k=AV.index((W,mo,0,rr)); y=x[m&x[f'a{k}_R'].notna()]; return pd.DataFrame(dict(t0=y[f'a{k}_t0'],t1=y[f'a{k}_t1'],s=y.s,e=y[f'a{k}_e'],sf=y[f'a{k}_sf'],R=y[f'a{k}_R'],c=y.c,p=y.p))
        live=x.val&x.box; rj=d[(d.k==BV.index((20,1,0,0,4.)))&(d.tf>=60)].assign(p=0.); cols=['t0','t1','s','e','sf','R','c','p']
        V={'enter at once (live)':x[live],'retest close, wait 6':A(6,1,live),'retest close, wait 12':A(12,1,live),'retest close 12, no 4 boxes':A(12,1,x.val),'retest limit at level, wait 12':A(12,0,live),'rejection 1h 4h with trend':rj,'retest close 12 + rejection':pd.concat([A(12,1,live),rj[cols]]),'retest 12 no boxes + rejection':pd.concat([A(12,1,x.val),rj[cols]]),'at once, no 4 boxes':x[x.val],'retest close 6, no 4 boxes':A(6,1,x.val),'retest close 24, no 4 boxes':A(24,1,x.val)}
        V={k:v for k,v in V.items() if os.environ.get('ONLY','') in k}
        for i,(n,q) in enumerate(V.items()):
            if len(arg)>2 and i%4!=int(arg[2]): continue
            M.b=q[cols].reset_index(drop=True); M.run(n,np.ones(len(M.b),bool),.0075,False,arg[1])
