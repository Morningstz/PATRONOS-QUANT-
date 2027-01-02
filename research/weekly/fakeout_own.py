# The owner, Jan 2 2027: add the fake breakout to the present bot, take profit and stop as they are (3 ATR, 1:4), because it is often caught by fake breakouts.
# add = the reel's entry with the bot's own stop and target; block = after a fake break, no Breakout trade in the direction that just failed, for X candles of that time frame.
import sys; arg=sys.argv[1:]; sys.argv=['x','-']
import os; os.environ['LIST']='40'
import numpy as np, pandas as pd, engine as E, retest as RT, fakeout as F
from vp_money import cs
import vp_week as M
K=RT.AV.index((12,1,0,4.)); cols=['t0','t1','s','e','sf','R','c','p']; ix={v:k for k,v in enumerate(F.VS)}
x=pd.read_pickle(E.D+'fakeout-exit.pkl'); d=pd.read_pickle(E.D+'retest-b.pkl'); rj=d[(d.k==RT.BV.index((20,1,0,0,4.)))&(d.tf>=60)].assign(p=0.)
base=pd.concat([pd.DataFrame(dict(t0=x.z0,t1=x.z1,s=x.s,e=x.ze,sf=x.zsf,R=x.zR,c=x.c,p=x.p,tf=x.tf,kind=0)),rj[cols+['tf']].assign(kind=1)],ignore_index=True)
f=pd.read_pickle(E.D+'fakeout.pkl'); f=f[f.k.isin([ix[(96,W,2,2,tr,0.)] for W in(0,12) for tr in(0,1)])].copy(); f['s']=f.s.astype(float); f['c']=f.c.map(cs.index); f['p']=0.; f['kind']=2
pr={cs.index(c):E.load(c) for c in F.EIGHT}; f['e']=0.
for c,g in f.groupby('c'): f.loc[g.index,'e']=pr[c][np.searchsorted(pr[c][:,0],g.t0.values),1]
def add(tfs,W=12,tr=1): return f[(f.k==ix[(96,W,2,2,tr,0.)])&f.tf.isin(tfs)][cols+['tf','kind']]
def block(b,tfs,X,W=0):   # events: a close back inside value (W 0) or with the retest (W 12); fade direction -s blocks s
    ev=add(tfs,W,0); bad=np.zeros(len(b),bool)
    for tf in tfs:
        for (c,s),g in ev[ev.tf==tf].groupby(['c','s']):
            i=np.flatnonzero((b.c.values==c)&(b.s.values==-s)); T=np.sort(g.t0.values); j=np.searchsorted(T,b.t0.values[i],side='right')-1
            bad[i]|=(j>=0)&(b.t0.values[i]-T[np.maximum(j,0)]<X*tf*6e4)
    return b[~bad]
def bot():   # the bot's own moments (fakeout_parity.py), known at the time: 24 hours no trade in the failed direction, and the 4h entry with the trend
    z=pd.concat([pd.read_pickle(E.D+f'fkp-{c}.pkl') for c in F.EIGHT]); z['c']=z.c.map(cs.index); z['p']=0.; bad=np.zeros(len(base),bool)
    for (c,s),g in z[z.W==0].groupby(['c','s']):
        i=np.flatnonzero((base.c.values==c)&(base.s.values==-s)); T=np.sort(g.t0.values); j=np.searchsorted(T,base.t0.values[i],side='right')-1; bad[i]|=(j>=0)&(base.t0.values[i]-T[np.maximum(j,0)]<6*240*6e4)
    return J(base[~bad],z[(z.W==12)&z.trend][cols])
J=lambda *z:pd.concat(z,ignore_index=True)
V={'live now':lambda:base,
 'add 4h trend':lambda:J(base,add([240])),'add 1h+4h trend':lambda:J(base,add([60,240])),'add 4h any dir':lambda:J(base,add([240],12,0)),'add all tf trend':lambda:J(base,add([15,30,60,240])),
 'block 4h 6':lambda:block(base,[240],6),'block 4h 12':lambda:block(base,[240],12),'block 1h+4h 12':lambda:block(base,[60,240],12),'block 1h+4h 24':lambda:block(base,[60,240],24),'block all 12':lambda:block(base,[15,30,60,240],12),'block 1h+4h 12 after retest':lambda:block(base,[60,240],12,12),
 'as built in the bot':bot,'block 4h 6 + add 4h trend':lambda:J(block(base,[240],6),add([240])), 'block 1h+4h 12 + add 4h':lambda:J(block(base,[60,240],12),add([240])),'block 1h+4h 12 + add 1h+4h':lambda:J(block(base,[60,240],12),add([60,240]))}
if arg[0]=='R':
    for W in(0,12):
        for tr in(0,1):
            for tf in(15,30,60,240): g=add([tf],W,tr); n=g.t0>=F.NEW0; print(f'wait {W:2} trend {tr} {tf:3}m',' | '.join(f'{g.R[q].mean():+.3f} (n {q.sum()}, won {100*(g.R[q]>0).mean():.0f}%)' for q in(~n,n)))
    u=base.sort_values('p',ascending=False).drop_duplicates(['c','tf','s','t0'])
    for n in V:
        if n.startswith('block') and '+ add' not in n:
            k=u.index.isin(V[n]().index); w=u.t0>=F.NEW0; print(n.ljust(30),' | '.join(f'kept {u.R[k&q].mean():+.3f}, blocked {u.R[~k&q].mean():+.3f} ({100*(~k&q).sum()/q.sum():.0f}%)' for q in(~w,w)))
else:
    for i,n in enumerate(V):
        if (i%4==int(arg[1]) if len(arg)<3 else n==arg[2]): M.b=V[n]()[cols].reset_index(drop=True); M.run(n,np.ones(len(M.b),bool),.0075,False,arg[0])
