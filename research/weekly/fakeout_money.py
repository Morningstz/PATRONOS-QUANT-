# What the reel can do for the live Breakout (retest + failed break, value rule, no four boxes), in $ a week.
# exit A: a candle closes back inside the value area frozen at the signal -> out at the next open. exit B: closes back inside AND the retest from inside holds (all 4 steps against us) -> out.
# add: the reel's own trades on 4h with the 200 EMA trend (the only kind above zero in both periods), on top.
# python3 fakeout_money.py build | money old|new part
import sys; arg=sys.argv[1:]; sys.argv=['x','-']
import os; os.environ['LIST']='40'
import numpy as np, pandas as pd, engine as E
from numba import njit
from concurrent.futures import ProcessPoolExecutor
import retest as RT, fakeout as F
K=RT.AV.index((12,1,0,4.)); cols=['t0','t1','s','e','sf','R','c','p']
@njit(cache=True)
def early(J,I,edge,sf,t,o,h,l,c,O,H,L,C,A,nx,long,mode,cost):
    m=len(c); n=len(C); T=np.full((len(J),2),np.nan)
    for q in range(len(J)):
        j=J[q]; e=o[j]; r=sf[q]*abs(e); st=e-r; tp=e+4*r; b=I[q]; y=j; x=np.nan; ins=-1; V=edge[q]
        while b<n-1 and nx[b]<=j: b+=1
        while y<m:
            if o[y]<=st: x=o[y]
            elif l[y]<=st: x=st
            elif h[y]>=tp: x=tp
            if x==x: break
            if b<n and y==nx[b]-1:
                out=False
                if C[b]<V:
                    if mode==0: out=True
                    elif ins<0: ins=b
                    elif H[b]>=V-.25*A[b] and C[b]<O[b]: out=True
                else: ins=-1
                b+=1
                if out and y+1<m: y+=1; x=o[y]; break
            y+=1
        if y>=m: y=m-1; x=c[y]
        d=(t[y]-t[j])/864e5; T[q]=(t[y]+9e5,(x-e)/r-(cost+(.0003*d if long else 0.))/sf[q])
    return T
def coin(z):
    nm,x=z; a=E.load(nm); a15=dict(o=a[:,1],h=a[:,2],l=a[:,3],c=a[:,4]); tt=a[:,0].astype(float); out=[]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); A=E.atr(b); nx=b['nx'].astype(np.int64); Q=F.levels(b['h'],b['l'],b['v'],96)
        for s in(1,-1):
            g=x[(x.tf==tf)&(x.s==s)]
            if not len(g): continue
            B=F.flip(b,s); P=F.flip(a15,s); i=np.searchsorted(nx,np.searchsorted(a[:,0],g.t0.values)).astype(np.int64); J=np.searchsorted(a[:,0],g.z0.values).astype(np.int64)
            ed=(Q[i,2] if s>0 else -Q[i,0]); d={}
            for mo in(0,1): T=early(J,i,ed,g.zsf.values,tt,*P,*B,A,nx,s>0,mo,E.COST); d[f'x{mo}_t1']=T[:,0]; d[f'x{mo}_R']=T[:,1]
            out.append(pd.DataFrame(d,index=g.index))
    return pd.concat(out)
if __name__=='__main__':
    if arg[0]=='build':
        from vp_money import cs
        x=pd.read_pickle(E.D+'retest-a.pkl'); x=x[x.val&x[f'a{K}_R'].notna()].reset_index(drop=True)
        x=x[['c','tf','s','t0','p']].assign(**{'z'+k:x[f'a{K}_{k.replace("0","t0").replace("1","t1") if k in "01" else k}'] for k in('0','1','sf','R','e')})
        with ProcessPoolExecutor(4) as ex: o=pd.concat(ex.map(coin,[(cs[c],g) for c,g in x.groupby('c')]))
        x=x.join(o); x.to_pickle(E.D+'fakeout-exit.pkl'); u=x.sort_values('p',ascending=False).drop_duplicates(['c','tf','s','t0']); w=u.t0>=F.NEW0
        for n,k in(('as live','zR'),('A out at close inside','x0_R'),('B out after all 4 steps','x1_R')): print(n,[round(u[k][q].mean(),3) for q in(~w,w)],len(u))
        f=pd.read_pickle(E.D+'fakeout.pkl')
        for k in(36,37): 
            g=f[(f.tf==240)&(f.k==k)]
            for q in(~g.new,g.new): v=g[q].groupby('w').R.sum(); print('4h fade',F.VS[k],q.sum(),round(g[q].R.mean(),3),'t',round(v.mean()/v.std()*len(v)**.5,2),'| by coin',g[q].groupby('c').R.mean().round(2).to_dict())
    else:
        import vp_week as M
        from vp_money import cs
        x=pd.read_pickle(E.D+'fakeout-exit.pkl'); d=pd.read_pickle(E.D+'retest-b.pkl'); rj=d[(d.k==RT.BV.index((20,1,0,0,4.)))&(d.tf>=60)].assign(p=0.)[cols]
        mk=lambda t1,R:pd.concat([pd.DataFrame(dict(t0=x.z0,t1=x[t1],s=x.s,e=x.ze,sf=x.zsf,R=x[R],c=x.c,p=x.p)),rj],ignore_index=True)
        f=pd.read_pickle(E.D+'fakeout.pkl'); f=f[(f.tf==240)&(f.k==37)]; f=f.assign(s=f.s.astype(float),c=f.c.map(cs.index),p=1.); pr={c:E.load(c) for c in F.EIGHT}
        f['e']=[pr[cs[c]][np.searchsorted(pr[cs[c]][:,0],t),1] for c,t in zip(f.c,f.t0)]
        V={'live now':mk('z1','zR'),'out at close inside':mk('x0_t1','x0_R'),'out after all 4 steps':mk('x1_t1','x1_R'),'live + 4h fade':pd.concat([mk('z1','zR'),f[cols]],ignore_index=True)}
        n=list(V)[int(arg[2])]; M.b=V[n][cols].reset_index(drop=True); M.run(n,np.ones(len(M.b),bool),.0075,False,arg[1])
