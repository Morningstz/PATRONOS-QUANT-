# Learning model on the honest universe. argv: exit index, number of places. Writes m2-<ex>-<top>.pkl
import engine as E, numpy as np, pandas as pd, sys
from model import walk,t
import week as W
ex,top=int(sys.argv[1]),int(sys.argv[2]); seed=int(sys.argv[3]) if len(sys.argv)>3 else 0
b=pd.read_pickle(E.D+f'pool2-{ex}.pkl'); b=b[(b.ex==ex)&(b['rank']<=top)].reset_index(drop=True); b['w']=((b.t0-W.MON)//(7*864e5)).astype(int); F=[c for c in b if c.startswith('f_')]+['tf','rule']
p,k=walk(b,F,seed=seed); b['p']=p; b['k']=k; b.to_pickle(E.D+f'm2-{ex}-{top}.pkl'); v=b[b.p.notna()]; yr=pd.to_datetime(v.t0,unit='ms').dt.year; o=v.k
z=v[o&(v.t0>=1672531200000)]; wk=z.groupby('w').R.sum().sort_values()
print('exit',ex,'places',top,'| kept R per year',v[o].groupby(yr).R.mean().round(3).to_dict(),'| all',v.groupby(yr).R.mean().round(3).to_dict(),'\n  per tf',z.groupby('tf').R.agg(['size','mean']).round(3).to_dict('index'),'t',round(t(z),2),'best 10 weeks',round(wk[-10:].sum()/wk.sum(),2),'cost 0.2/0.3%',[round((z.R-x/z.sf).mean(),3) for x in(.001,.002)])
