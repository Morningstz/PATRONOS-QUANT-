# $5,000, one week, stop at +100% / at the floor / after 7 days. Open positions marked every hour. Chosen on 2019-2022 weeks, judged on 2023-2026 weeks.
import engine as E, numpy as np, pandas as pd, itertools, sys
from numba import njit,prange
from pool import RULES,EXS,H0
P=np.load(E.D+'w-hourly.npy'); C2=E.COST
@njit(cache=True)
def week(t0,t1,s,e,sf,R,c,P,start,risk,mx,floor,goal,cost,levcap,slip,i0,hours=168):
    H=36e5; n=len(t0); eq0=1.; cash=1.; ps=np.full(12,-1); rk=np.zeros(12); np_=0; i=i0; nt=0
    for h in range(hours):
        te=start+(h+1)*H; hi=int((start-1543622400000)//H)+h
        while True:
            ent=i<n and t0[i]<te; lim=t0[i] if ent else te
            for z in range(mx):
                k=ps[z]
                if k>=0 and t1[k]<=lim: cash+=rk[z]*(R[k]-slip/sf[k]); ps[z]=-1
            if not ent: break
            free=-1; dup=False; lev=0.
            for z in range(mx):
                if ps[z]<0: free=z
                else:
                    lev+=rk[z]/sf[ps[z]]
                    if c[ps[z]]==c[i]: dup=True
            if free>=0 and not dup and cash>0:
                r=risk*cash; r=min(r,max(0.,levcap*cash-lev)*sf[i])
                if r>.1*risk*cash: ps[free]=i; rk[free]=r; nt+=1
            i+=1
        q=cash
        for z in range(mx):
            k=ps[z]
            if k>=0:
                p=P[min(hi,len(P)-1),c[k]]
                if p==p: q+=rk[z]*(s[k]*(p/e[k]-1)-cost-slip)/sf[k]
        if q<=floor or q<=0.02: return max(q,0.),nt,2
        if q>=1+goal: return q,nt,1
    return q,nt,0
@njit(parallel=True,cache=True)
def many(t0,t1,s,e,sf,R,c,P,st,risk,mx,floor,goal,cost,levcap,slip,hours=168):
    o=np.zeros((len(st),3))
    for j in prange(len(st)):
        q,k,w=week(t0,t1,s,e,sf,R,c,P,st[j],risk,mx,floor,goal,cost,levcap,slip,np.searchsorted(t0,st[j]),hours)
        o[j,0]=q; o[j,1]=k; o[j,2]=w
    return o
MON=1546214400000  # Monday 2018-12-31
ST=np.arange(MON+7*864e5,1798588800000-7*864e5,7*864e5).astype(float); OLD=ST<1672531200000
def arr(x): return [x[k].values.astype(float) for k in('t0','t1','s','e','sf','R')]+[x.c.values.astype(np.int64)]
def play(x,risk,mx,floor=0.,goal=1.,lev=20.,slip=0.,st=ST,hours=168): return many(*arr(x),P,st,risk,mx,floor,goal,C2,lev,slip,hours)
def summ(o): return dict(hit=(o[:,2]==1).mean(),half=(o[:,0]<=.5).mean(),gone=(o[:,0]<=.1).mean(),mean=o[:,0].mean()-1,med=np.median(o[:,0])-1,trades=o[:,1].mean())
if __name__=='__main__':
    d=pd.read_pickle(E.D+'pool.pkl'); rows=[]; SKIP={'macd','supertrend','bb_squeeze','obv_breakout'}; SKX={'pattern trail','ATR trail 3'}
    for (tf,r,x),g in d.groupby(['tf','rule','ex'],sort=False):
        if RULES[r] in SKIP or EXS[x] in SKX: continue
        for top in(10,40):
            y=g[g['rank']<=top]
            A=arr(y)
            for risk,mx,fl in itertools.product((.05,.1,.2,.33),(1,4),(0.,.5)):
                o=many(*A,P,ST,risk,mx,fl,1.,C2,20.,0.); a,b=summ(o[OLD]),summ(o[~OLD])
                rows.append(dict(tf=tf,rule=RULES[r],exit=EXS[x],top=top,risk=risk,mx=mx,floor=fl,**{k+'_o':v for k,v in a.items()},**{k+'_n':v for k,v in b.items()}))
    w=pd.DataFrame(rows); w.to_pickle(E.D+'week.pkl'); pd.set_option('display.width',250); pd.set_option('display.max_columns',40); print(len(w),'versions',OLD.sum(),(~OLD).sum(),'weeks')
    q=w[w.rule!='random']
    print('best by hit, old weeks'); print(q.sort_values('hit_o',ascending=False).head(15).round(3).to_string())
    print('best by mean, old'); print(q.sort_values('mean_o',ascending=False).head(10).round(3).to_string())
    print('top 100 old by hit -> avg'); print(q.sort_values('hit_o',ascending=False).head(100)[['hit_o','hit_n','half_o','half_n','gone_o','gone_n','mean_o','mean_n']].mean().round(3))
    print(q.groupby('risk')[['hit_o','hit_n','half_n','gone_n','mean_o','mean_n','med_n']].mean().round(3)); print('random entries'); print(w[w.rule=='random'].groupby('risk')[['hit_o','hit_n','half_n','gone_n','mean_o','mean_n']].mean().round(3)); print('random best',w[w.rule=='random'].sort_values('hit_o',ascending=False).head(3).round(3).to_string())
    print('best new (hindsight)'); print(q.sort_values('hit_n',ascending=False).head(3).round(3).to_string())
