# The learning model that helped, checked harder: per year, unseen coins, worse costs, no single feature doing it all, shuffled labels as placebo.
import engine as E, numpy as np, pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor as G
from pool import RULES,EXS
import week as W
WK=7*864e5; X=EXS.index(__import__('os').environ.get('EXIT','target 1:4')); NEW=1672531200000
def data(rank=30):
    d=pd.read_pickle(E.D+'pool.pkl'); d=d[(d.ex==X)&(d.rule!=RULES.index('random'))&(d['rank']<=rank)].reset_index(drop=True); d['w']=((d.t0-W.MON)//WK).astype(int); d['yr']=pd.to_datetime(d.t0,unit='ms').dt.year; return d
def walk(b,F,shuffle=False,trainmask=None,step=13,seed=0,q=.8):
    y=np.clip(b.R.values,-2,6).copy(); rng=np.random.default_rng(seed); p=np.full(len(b),np.nan); th=p.copy()
    for w in range(105,int(b.w.max())+1,step):
        tr=b.t1.values<W.MON+w*WK
        if trainmask is not None: tr&=trainmask
        te=((b.w>=w)&(b.w<w+step)).values; ix=np.flatnonzero(tr); ix=ix if len(ix)<80000 else rng.choice(ix,80000,replace=False)
        yy=rng.permutation(y[ix]) if shuffle else y[ix]
        m=G(max_iter=100,learning_rate=.05,max_leaf_nodes=15,min_samples_leaf=400,l2_regularization=10,random_state=seed).fit(b[F].values[ix],yy); p[te]=m.predict(b[F].values[te]); th[te]=np.quantile(m.predict(b[F].values[ix]),q)
    return p,p>th
def t(x): g=x.groupby('w').R.sum(); return g.mean()/g.std()*np.sqrt(len(g))
if __name__=='__main__':
    b=data(); F=[c for c in b if c.startswith('f_')]+['tf','rule']; p,k=walk(b,F); b['p']=p; b['k']=k; v=b[b.p.notna()]; b.to_pickle(E.D+'model.pkl')
    f=lambda x:pd.Series(dict(n=len(x),R=x.R.mean(),win=(x.R>0).mean(),stop=x.sf.median(),long=(x.s>0).mean(),days=((x.t1-x.t0)/864e5).median()))
    v=v.assign(q=pd.qcut(v.p,5,labels=False)); print(v.groupby('q').apply(f,include_groups=False).round(3)); print('kept / rest per year'); print(v.groupby(['yr','k']).R.agg(['size','mean']).unstack().round(3)); print('per tf',v[v.k&(v.t0>=NEW)].groupby('tf').R.agg(['size','mean']).round(3).to_dict('index')); z=v[v.k&(v.t0>=NEW)]; print('per dir',z.groupby('s').R.agg(['size','mean']).round(3).to_dict('index')); cm=z.groupby('c').R.agg(['size','mean']); print('coins positive',(cm['mean']>0).sum(),'of',len(cm)); print('kept t',t(z)); wk=z.groupby('w').R.sum().sort_values(); print('share of profit in best 10 weeks',wk[-10:].sum()/wk.sum(),'total',wk.sum())
    print('extra cost 0.10%/0.20%:',[(z.R-x/z.sf).mean().round(3) for x in(.001,.002)],'all trades',[(v[v.t0>=NEW].R-x/v[v.t0>=NEW].sf).mean().round(3) for x in(0,.001,.002)])
    new=v.t0>=NEW
    for n,kw in {'shuffled labels':dict(shuffle=True),'trained on even coins, judged on odd':dict(trainmask=(b.c%2==0).values)}.items():
        _,k2=walk(b,F,**kw); m=k2&(b.t0>=NEW)&((b.c%2==1) if 'even' in n else True); rest=(b.t0>=NEW)&((b.c%2==1) if 'even' in n else True); print(n,m.sum(),b.R[m].mean().round(3),'all',b.R[rest].mean().round(3))
    for g,fs in {'without stop size':['f_stop'],'without market+30d':['f_m30','f_btc24','f_btc4','f_long'],'without trend/ext/roc/rsi':['f_trend','f_ext','f_roc','f_rsi'],'without rel volume/flow/lively':['f_relvol','f_flow','f_lively','f_width'],'without time':['f_hour','f_dow'],'only stop size':[x for x in F if x!='f_stop']}.items():
        _,k2=walk(b,[x for x in F if x not in fs]); m=k2&(b.t0>=NEW); print(g,m.sum(),b.R[m].mean().round(3))
