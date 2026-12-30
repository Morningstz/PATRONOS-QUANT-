# Same learning model with other ways out: R per trade, $5,000 for a year at 1% risk, and one week chasing +100% at 20% risk.
import sys,os; os.environ['EXIT']=sys.argv[1]
import model as M, week as W, numpy as np, pandas as pd
b=M.data(); F=[c for c in b if c.startswith('f_')]+['tf','rule']; p,k=M.walk(b,F); v=b[~np.isnan(p)]; x=v.assign(k=k[~np.isnan(p)]); x=x[x.k]; NEW=M.NEW; L=W.ST[-1]-51*7*864e5; o=[sys.argv[1]]
for lo,hi in((1609459200000,NEW),(NEW,2e12)):
    y=x[(x.t0>=lo)&(x.t0<hi)]; a=v[(v.t0>=lo)&(v.t0<hi)]; st=W.ST[(W.ST>=lo)&(W.ST<hi)]; o+=[f'R {y.R.mean():.3f} (all {a.R.mean():.3f}) win {(y.R>0).mean():.0%}']
    for sl in(0,.001):
        q=W.play(x,.01,6,goal=1e9,st=st[st<=L][::4],slip=sl,hours=8736)[:,0]; g=W.summ(W.play(x,.2,6,st=st,slip=sl)); o+=[f'year ${np.median(q)*5000:.0f} loss {(q<1).mean():.0%} | week hit {g["hit"]:.0%} half {g["half"]:.0%} gone {g["gone"]:.0%} avg {g["mean"]:.1%}']
print('\n   '.join(o))
