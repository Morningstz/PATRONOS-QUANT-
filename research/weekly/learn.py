# Does learning from its own closed trades help? Everything is decided only with trades CLOSED before the decision.
import engine as E, numpy as np, pandas as pd, sys
from sklearn.ensemble import HistGradientBoostingRegressor as G
from pool import RULES,EXS
import week as W
d=pd.read_pickle(E.D+'pool.pkl'); WK=7*864e5; d['w']=((d.t0-W.MON)//WK).astype(int)
R=RULES.index; X=EXS.index; NEW=1672531200000; Y21=1609459200000
fam=[R(r) for r in RULES if r not in('random',)]
def rep(name,x,risk=.2,mx=4):
    x=x.sort_values('t0',kind='stable'); out=[name]
    for lo,hi in((Y21,NEW),(NEW,2e12)):
        y=x[(x.t0>=lo)&(x.t0<hi)]; g=y.groupby('w').R.sum(); st=W.ST[(W.ST>=lo)&(W.ST<hi)]
        if len(y)<30: out+=[len(y)]+[np.nan]*6; continue
        o=W.play(x,risk,mx,st=st); s=W.summ(o); wk=len(st)
        gg=g.reindex(sorted(set(((st-W.MON)//WK).astype(int)))).fillna(0); out+=[round(len(y)/wk,1),y.R.mean(),gg.mean()/gg.std()*np.sqrt(len(gg)),s['hit'],s['half'],s['gone'],s['mean']]
    return out
top=d[d['rank']<=20]; res=[]
bases={'strong_candle 1h 1:4':(60,R('strong_candle'),X('target 1:4')),'don20_volume 1h trail5':(60,R('don20_volume'),X('ATR trail 5')),'don20_lively 30m 1:4':(30,R('don20_lively'),X('target 1:4')),'momentum 30m 1:4':(30,R('momentum_roc'),X('target 1:4')),'donchian120 4h trail5':(240,R('donchian120'),X('ATR trail 5'))}
def cell(k,src=top): return src[(src.tf==k[0])&(src.rule==k[1])&(src.ex==k[2])]
def past(b,keycol,weeks,shr):   # shrunken mean R of the key's trades closed in the last `weeks` weeks before each trade's Monday
    c=b[[keycol,'t1','R']].sort_values('t1'); r=np.clip(c.R.values,-2,6); sc=np.zeros(len(b))
    for k,ix in b.groupby(keycol).indices.items():
        m=c[keycol].values==k; t=c.t1.values[m]; cs=np.r_[0,np.cumsum(r[m])]; mon=W.MON+b.w.values[ix]*WK
        i=np.searchsorted(t,mon); j=np.searchsorted(t,mon-weeks*WK); sc[ix]=(cs[i]-cs[j])/(i-j+shr)
    return sc
rng=np.random.default_rng(1)
for n,k in bases.items():
    b=cell(k); res.append(rep('FIXED '+n,b))
    for wks in(13,52): res.append(rep(f'  coins that won in last {wks}w',b[past(b,'c',wks,10)>0]))
    # stop after its last 2 closed trades on the coin lost
    b=b.sort_values('t0'); keep=np.ones(len(b),bool)
    for c,ix in b.groupby('c').indices.items():
        t1=b.t1.values[ix]; r=b.R.values[ix]
        for q in range(2,len(ix)): keep[ix[q]]=not(r[q-1]<0 and r[q-2]<0)
    res.append(rep('  skip coin after 2 losses',b[keep]))
    # best exit of the last 26 weeks for this entry
    e=top[(top.tf==k[0])&(top.rule==k[1])].copy(); cl=e.sort_values('t1'); pick={}
    for w in range(int(e.w.min())+8,int(e.w.max())+1):
        mon=W.MON+w*WK; q=cl[(cl.t1<mon)&(cl.t1>=mon-26*WK)]; 
        if len(q)>50: pick[w]=np.clip(q.R,-2,6).groupby(q.ex).mean().idxmax()
    res.append(rep('  way out that did best in last 26w',e[e.ex.values==e.w.map(pick).fillna(-1).values]))
# scoreboard: each week the best cells of everything
t=top[top.rule.isin(fam)].copy(); t['cell']=t.tf*10000+t.rule*100+t.ex; t['rc']=np.clip(t.R,-2,6); g=t.assign(cw=((t.t1-W.MON)//WK).astype(int)).groupby(['cell','cw']).rc.agg(['sum','count',lambda x:(x**2).sum()]); g.columns=['s','n','q']
al=range(0,int(t.w.max())+2); S,N,Q=[g[c].unstack(0).reindex(al).fillna(0).cumsum() for c in 'snq']
for wks in(4,13,26,52):
    a,b_,c_=[(z.shift(1)-z.shift(1+wks).fillna(0)) for z in(S,N,Q)]; ts=(a/np.sqrt(c_)).where(b_>=20)
    for m in(1,5):
        rk=ts.rank(axis=1,ascending=False); sel=(rk<=m)&(ts>0); ss=sel.stack(); ss=ss[ss]; key=pd.MultiIndex.from_arrays([t.w,t.cell]); res.append(rep(f'SCOREBOARD best {m} of {S.shape[1]} rules, last {wks}w',t[key.isin(ss.index)]))
# model that learns which setups lose: retrained every 13 weeks on every trade closed before
F=[c for c in d if c.startswith('f_')]+['tf','rule']
for exn in('target 1:4','ATR trail 5'):
    b=d[(d['rank']<=30)&(d.ex==X(exn))&d.rule.isin(fam)].copy(); b['p']=np.nan; b['th']=np.nan; y=np.clip(b.R.values,-2,6)
    for w in range(105,int(b.w.max())+1,13):
        mon=W.MON+w*WK; tr=(b.t1.values<mon); te=((b.w>=w)&(b.w<w+13)).values
        if not te.any(): continue
        ix=np.flatnonzero(tr); ix=ix if len(ix)<150000 else rng.choice(ix,150000,replace=False)
        m=G(max_iter=120,learning_rate=.04,max_leaf_nodes=15,min_samples_leaf=400,l2_regularization=10).fit(b[F].values[ix],y[ix]); b.loc[te,'p']=m.predict(b[F].values[te]); b.loc[te,'th']=np.quantile(m.predict(b[F].values[ix]),.8)
    v=b[b.p.notna()]; o=v[v.t0>=NEW]; print(exn,'model vs result, rank corr old/new',v[v.t0<NEW][['p','R']].corr('spearman').iloc[0,1].round(3),o[['p','R']].corr('spearman').iloc[0,1].round(3)); q=pd.qcut(o.p,5,labels=False); print('  mean R by prediction fifth, 2023-26',o.groupby(q).R.mean().round(3).tolist())
    for n,k in bases.items():
        if k[2]==X(exn):
            z=v[(v.tf==k[0])&(v.rule==k[1])]; res.append(rep('MODEL top fifth: '+n,z[z.p>z.th])); res.append(rep('   same rule, all its trades (rank<=30)',z)); res.append(rep('   random same share',z[rng.random(len(z))<(z.p>z.th).mean()]))
    res.append(rep(f'MODEL top fifth, all rules, {exn}',v[v.p>v.th])); res.append(rep('   random same share',v[rng.random(len(v))<(v.p>v.th).mean()]))
r=pd.DataFrame(res,columns=['version']+[a+b for b in('_21','_23') for a in('perwk','R','t','hit','half','gone','mean')]); r.to_pickle(E.D+'learn.pkl'); print(r.round(3).to_string())
