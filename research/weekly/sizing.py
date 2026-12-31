# One week, $6,431, goal +100%, with a hard floor: which way of betting reaches the goal most often for a given worst week? Chosen on 2021-22, judged on 2023-26.
import engine as E, numpy as np, pandas as pd, sys, itertools
import week as W
from numba import njit,prange
P=W.P; NEW=1672531200000; H0=1543622400000
# mode 0 fixed share of equity a; 1 share a of what is above the floor (cushion); 2 deadline: enough that one full win reaches the goal, at most share a of the cushion; 3 share b of start plus a of the profit
@njit(cache=True)
def wk(t0,t1,s,e,sf,R,c,P,start,mode,a,b,mx,floor,goal,cost,slip,levcap,i0,hours):
    n=len(t0); cash=1.; ps=np.full(24,-1); rk=np.zeros(24); i=i0; hi0=int((start-1543622400000)//36e5); q=1.; low=1.; nt=0
    for h in range(hours):
        te=start+(h+1)*36e5
        while True:
            ent=i<n and t0[i]<te; lim=t0[i] if ent else te
            for z in range(mx):
                k=ps[z]
                if k>=0 and t1[k]<=lim: cash+=rk[z]*(R[k]-slip/sf[k]); ps[z]=-1
            if not ent: break
            free=-1; dup=False; lev=0.; opn=0.
            for z in range(mx):
                if ps[z]<0: free=z
                else: lev+=rk[z]/sf[ps[z]]; opn+=rk[z]; dup=dup or c[ps[z]]==c[i]
            if free>=0 and not dup:
                eq=min(q,cash); cu=eq-floor-opn   # what may still be lost if every open stop is hit
                if mode==0: r=a*eq
                elif mode==1: r=a*cu
                elif mode==2: r=min(a*cu,(1+goal-eq)/3.8)
                else: r=b+a*max(0.,eq-1.)
                r=min(r,cu/1.15); r=min(r,max(0.,levcap*eq-lev)*sf[i])
                if r>.002: ps[free]=i; rk[free]=r; nt+=1
            i+=1
        q=cash
        for z in range(mx):
            k=ps[z]
            if k>=0:
                p=P[min(hi0+h,len(P)-1),c[k]]
                if p==p: q+=rk[z]*max(-1.4,(s[k]*(p/e[k]-1)-cost-slip)/sf[k])
        low=min(low,q)
        if q>=1+goal: return q,1,low,nt,h
        if q<=floor+.004: return q,2,low,nt,h
    return q,0,low,nt,hours
@njit(parallel=True,cache=True)
def many(t0,t1,s,e,sf,R,c,P,st,mode,a,b,mx,floor,goal,cost,slip,levcap,hours):
    o=np.zeros((len(st),5))
    for j in prange(len(st)):
        q,w,l,n,h=wk(t0,t1,s,e,sf,R,c,P,st[j],mode,a,b,mx,floor,goal,cost,slip,levcap,np.searchsorted(t0,st[j]),hours); o[j,0]=q;o[j,1]=w;o[j,2]=l;o[j,3]=n;o[j,4]=h
    return o
def go(A,st,mode,a,b,mx,floor,slip=0.,goal=1.,hours=168,lev=20.): return many(*A,P,st,mode,a,b,mx,floor,goal,E.COST,slip,lev,hours)
ST=W.ST[W.ST>=1609459200000]; OLD=ST<NEW
if __name__=='__main__':
    b=pd.read_pickle(E.D+(sys.argv[1] if len(sys.argv)>1 else 'model.pkl')); b=b[b.p.notna()].sort_values('t0',kind='stable'); rows=[]
    D={'learning':b[b.k&(b['rank']<=30)],'all signals':b[b['rank']<=30]}
    for n,x in D.items():
        A=W.arr(x)
        for fl in(0.,.3,.5,.7,.8):
            G=[(0,a,0.,m) for a in(.02,.05,.1,.2,.33) for m in(3,6,12)]+[(1,a,0.,m) for a in(.1,.2,.33,.5,.8) for m in(3,6,12)]+[(2,a,0.,m) for a in(.2,.33,.5,.8) for m in(3,6,12)]+[(3,a,bb,m) for a in(.2,.5) for bb in(.02,.05,.1) for m in(3,6,12)]
            for g in G:
                for sl in(0.,.001):
                    o=go(A,ST,g[0],g[1],g[2],g[3],fl,sl); r=dict(set=n,floor=fl,mode=g[0],a=g[1],b=g[2],mx=g[3],slip=sl)
                    for k,m in(('o',OLD),('n',~OLD)): z=o[m]; r|={'hit_'+k:(z[:,1]==1).mean(),'mean_'+k:z[:,0].mean()-1,'med_'+k:np.median(z[:,0])-1,'worst_'+k:z[:,0].min()-1,'floor_'+k:(z[:,1]==2).mean(),'n_'+k:z[:,3].mean()}
                    rows.append(r)
    w=pd.DataFrame(rows); w.to_pickle(E.D+'sizing.pkl'); w0=w[w.slip==0]
    for n in D:
        print(n); q=w0[w0.set==n]
        print(q.sort_values('hit_o',ascending=False).groupby('floor').head(2).sort_values('floor').round(3).to_string()); print(' mean of the best 10 chosen on old:'); print(q.sort_values('hit_o',ascending=False).groupby('floor').head(10).groupby('floor')[['hit_o','hit_n','floor_n','mean_o','mean_n','med_n','worst_n']].mean().round(3).to_string())
    print('fair game ceiling per floor',{f:round((1-f)/(2-f),3) for f in(0,.3,.5,.7,.8)})
