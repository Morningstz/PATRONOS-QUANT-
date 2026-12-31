# Writes bot/week-model.json from every closed trade so far. argv: exit index, number of coins.
import engine as E, numpy as np, pandas as pd, sys, json, time
from sklearn.ensemble import HistGradientBoostingRegressor as G
ex,top=int(sys.argv[1]),int(sys.argv[2]); b=pd.read_pickle(E.D+f'pool2-{ex}.pkl'); b=b[(b.ex==ex)&(b['rank']<=top)].reset_index(drop=True); end=b.t1.max(); b=b[b.t1<end-1]
F=[c for c in b if c.startswith('f_')]+['tf','rule']; y=np.clip(b.R.values,-2,6); rng=np.random.default_rng(0); ix=np.arange(len(b)) if len(b)<80000 else rng.choice(len(b),80000,replace=False); X=b[F].values[ix].astype(np.float32)
m=G(max_iter=100,learning_rate=.05,max_leaf_nodes=15,min_samples_leaf=400,l2_regularization=10,random_state=0).fit(X,y[ix]); p=m.predict(X)
trees=[]
for (q,) in m._predictors:
    trees.append([[round(float(n['value']),6)] if n['is_leaf'] else [int(n['feature_idx']),float(n['num_threshold']),int(n['missing_go_to_left']),int(n['left']),int(n['right'])] for n in q.nodes])
# the bar a score has to pass: the best 30% of the honest scores (model2.py) of the last 26 weeks, as in often.py
z=pd.read_pickle(E.D+f'm2-{ex}-{top}.pkl')[['t0','p']].dropna(); w=(z.t0-z.t0.min())//(91*864e5); bar=float(np.quantile(z.p[w>=w.max()-1],.7))
M=dict(trained=int(end),trades=int(len(b)),places=top,exit=ex,base=float(np.ravel(m._baseline_prediction)[0]),min=bar,features=F,trees=trees)
json.dump(M,open('../../bot/week-model.json','w'),separators=(',',':')); t=rng.choice(len(X),300,replace=False)
json.dump([dict(x={f:(None if v!=v else float(v)) for f,v in zip(F,X[i])},p=float(p[i])) for i in t],open('../../test/week-model-check.json','w'),separators=(',',':')); print(len(b),'trades, keep above',M['min'],'trained to',time.strftime('%F %H:%M',time.gmtime(end/1e3)))
