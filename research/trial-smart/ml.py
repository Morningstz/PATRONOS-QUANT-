import sys,warnings; warnings.filterwarnings('ignore'); from lib import *
from sklearn.linear_model import LogisticRegression,Ridge; from sklearn.preprocessing import StandardScaler; from sklearn.pipeline import make_pipeline; from sklearn.metrics import roc_auc_score; import lightgbm as lgb
tr=load('A')[1]; te=load(sys.argv[1])[1]; K=[k for k in tr[0]['f'] if k!='dir']
def M(R): return np.nan_to_num(np.clip(np.array([[r['f'][k] for k in K] for r in R],float),-1e3,1e3))
def Rm(R): return np.array([r['x'][1]/r['f']['stop'] for r in R])
MU={'logit':lambda:make_pipeline(StandardScaler(),LogisticRegression(C=.02)),'ridge':lambda:make_pipeline(StandardScaler(),Ridge(3000)),'lgbC':lambda:lgb.LGBMClassifier(n_estimators=150,learning_rate=.02,num_leaves=8,min_child_samples=400,subsample=.7,subsample_freq=1,colsample_bytree=.5,verbose=-1,reg_lambda=50),'lgbR':lambda:lgb.LGBMRegressor(n_estimators=150,learning_rate=.02,num_leaves=8,min_child_samples=400,subsample=.7,subsample_freq=1,colsample_bytree=.5,verbose=-1,reg_lambda=50)}
Y=365.25*864e5; print('walk forward: each year scored by a model that saw only earlier trades of group A; from year 3')
live=[r for r in te if r['f']['pass'] and r['t']>=T0+2*Y]; print(line('LIVE same years',sim(live)))
for pool in ('all','pass'):
  for n,mk in MU.items():
    sc={};auc=[];cut={}
    for y in range(2,8):
        a,b=T0+y*Y,T0+(y+1)*Y
        R=[r for r in tr if r['t']<a-31*864e5 and (pool=='all' or r['f']['pass'])]; E=[r for r in te if a<=r['t']<b]
        t=Rm(R); clf=n in('logit','lgbC'); m=mk().fit(M(R),(t>0.5).astype(int) if clf else np.clip(t,-1.5,10)); g=(lambda X:m.predict_proba(X)[:,1]) if clf else m.predict
        s=g(M(E)); s0=g(M([r for r in R if r['f']['pass']])); auc.append(roc_auc_score(Rm(E)>.5,s)); q=np.quantile(s0,[.25,.5,.75])
        for r,v in zip(E,s): sc[id(r)]=(v,q)
    print(pool,n,'AUC by year',[round(x,3) for x in auc])
    for i,w in enumerate(('best 75%','best 50%','best 25%')):
        print(line(f' {n} live pool {w}',sim([r for r in live if sc[id(r)][0]>sc[id(r)][1][i]])))
    if pool=='all':
        for i,w in ((1,'>median'),(2,'>top25')): print(line(f' {n} any coin {w}',sim([r for r in te if id(r) in sc and sc[id(r)][0]>sc[id(r)][1][i]])))
