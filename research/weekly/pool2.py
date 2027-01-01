# Honest universe (universe.py): every coin only counts while it is among the most traded, also coins removed later. Adds the 15m time frame and more places.
import engine as E, numpy as np, pandas as pd, json, os, sys
from concurrent.futures import ProcessPoolExecutor
from pool import RULES,H0
EXS=['target 1:4','steps 3-6-8 (chase)','ATR trail 5']; KEEP=40; EXI=int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 0
def names():   # LIST=40: only fetch.py's own 40 coins, chosen with hindsight but quick to download
    if os.environ.get('LIST')=='40': return sorted(open(os.path.join(os.path.dirname(__file__),'fetch.py')).read().split("C='")[1].split("'")[0].split())
    return sorted(c for c in set(json.load(open(E.D+'universe.json')))-{'MUB'} if os.path.exists(E.D+f'w15-{c}.npy'))
def ranks():
    f=E.D+'rank2.pkl'
    if os.path.exists(f): return pd.read_pickle(f)
    V={}
    for i,c in enumerate(names()):
        a=E.load(c); V[i]=pd.Series(a[:,5],index=(a[:,0]//864e5).astype(int)).groupby(level=0).sum()
    r=pd.DataFrame(V).rolling(30,min_periods=10).mean().shift(1).rank(axis=1,ascending=False); r.to_pickle(f); return r
def one(z):
    ci,c,rk=z; a=E.load(c)
    if len(a)<1500: return None,None
    out=[]; hr=((a[:,0]-H0)//36e5).astype(int); p=pd.Series(a[:,4]).groupby(hr).last(); dy=pd.Series(a[:,4],index=(a[:,0]//864e5).astype(int)).groupby(level=0).last(); m30=(dy/dy.shift(30)-1).shift(1)
    for tf in(15,30,60,240):
        b=E.bars(a,tf); sg,A,F=E.signals(b,tf); et=np.r_[b['t'][1:],b['t'][-1]+tf*6e4]; day=(et//864e5).astype(int); r0=rk.reindex(day).values; ok=r0<=KEEP
        for r in RULES[:-1]:
            s0=np.where(ok,sg[r],0)
            for x in [EXS[EXI]]:
                T=E.trades(a,b,s0,A,x,every=True)   # every signal counts by itself, as the live bot sees them
                if not len(T): continue
                i=T[:,6].astype(int); s=T[:,2]
                d=pd.DataFrame(dict(t0=T[:,0],t1=T[:,1],s=s,e=T[:,3],sf=T[:,4],R=T[:,5],c=ci,tf=tf,rule=RULES.index(r),ex=EXS.index(x)))
                for f in('ext','trend','roc','body','flow'): d['f_'+f]=(F[f][i]*s).astype(np.float32)
                d['f_rsi']=((F['rsi'][i]-50)*s).astype(np.float32)
                for f in('adx','relvol','lively','width'): d['f_'+f]=F[f][i].astype(np.float32)
                d['f_m30']=(m30.reindex((T[:,0]//864e5).astype(int)).values*s).astype(np.float32); d['f_hour']=(T[:,0]//36e5%24).astype(np.float32); d['f_dow']=((T[:,0]//864e5+4)%7).astype(np.float32); d['f_long']=s.astype(np.float32); d['f_stop']=T[:,4].astype(np.float32); d['rank']=r0[i].astype(np.float32); d['f_rank']=d['rank']
                for q in('s','sf','R'): d[q]=d[q].astype(np.float32)
                for q in('c','tf','rule','ex'): d[q]=d[q].astype(np.int16)
                out.append(d)
    return (pd.concat(out) if out else None),p
if __name__=='__main__':
    cs=names(); rk=ranks()
    with ProcessPoolExecutor(4) as ex: o=list(ex.map(one,[(i,c,rk[i]) for i,c in enumerate(cs)],chunksize=4))
    P=pd.DataFrame({i:x[1] for i,x in enumerate(o) if x[1] is not None}).reindex(columns=range(len(cs))); P=P.reindex(range(0,P.index.max()+1)).ffill(limit=48); np.save(E.D+'w2-hourly.npy',P.values.astype(np.float64))
    d=pd.concat([x[0] for x in o if x[0] is not None],ignore_index=True).sort_values('t0',kind='stable').reset_index(drop=True)
    bv=P[cs.index('BTC')].values; h=((d.t0-H0)//36e5).astype(int).values; g=lambda n:np.where(h>n,bv[np.maximum(h-1,0)]/bv[np.maximum(h-1-n,0)]-1,0)
    d['f_btc24']=(g(24)*d.s).astype(np.float32); d['f_btc4']=(g(4)*d.s).astype(np.float32); d.to_pickle(E.D+f'pool2-{EXI}.pkl'); print(len(cs),'coins',len(d),'trades'); print(d.groupby(['ex','tf']).R.agg(['size','mean']).round(3))
