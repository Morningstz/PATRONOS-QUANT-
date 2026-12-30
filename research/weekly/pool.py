# All trades of the candidate rules with features at entry, volume rank (known the day before), saved for learn.py and week.py
import engine as E, numpy as np, pandas as pd
from concurrent.futures import ProcessPoolExecutor
RULES='don20_volume momentum_roc donchian120 donchian20 don20_lively keltner rsi_thrust strong_candle don55_trend200 obv_breakout bb_squeeze macd supertrend random'.split()
EXS=['target 1:1.5','target 1:2','target 1:4','ATR trail 3','ATR trail 5','swing trail 20','percent trail 5%','steps 3-6-8 (chase)','pattern trail','tightening trail']
H0=1543622400000
def one(z):
    ci,c=z; a=E.load(c); out=[]
    dv=pd.Series(a[:,5],index=(a[:,0]//864e5).astype(int)).groupby(level=0).sum().rolling(30,min_periods=10).mean().shift(1)
    hr=((a[:,0]-H0)//36e5).astype(int); p=pd.Series(a[:,4]).groupby(hr).last()
    dy=pd.Series(a[:,4],index=(a[:,0]//864e5).astype(int)).groupby(level=0).last(); m30=(dy/dy.shift(30)-1).shift(1)
    for tf in(30,60,240):
        b=E.bars(a,tf); sg,A,F=E.signals(b,tf); rs=np.random.default_rng(ci*10+tf)
        n=len(A); q=np.zeros(n,np.int8); k=rs.choice(np.arange(250,n),max(1,int((sg['don20_volume']!=0).sum())),replace=False); q[k]=rs.choice([-1,1],len(k)); sg['random']=q
        for r in RULES:
            for x in EXS:
                T=E.trades(a,b,sg[r],A,x); i=T[:,6].astype(int); s=T[:,2]
                d=pd.DataFrame(dict(t0=T[:,0],t1=T[:,1],s=s,e=T[:,3],sf=T[:,4],R=T[:,5],c=ci,tf=tf,rule=RULES.index(r),ex=EXS.index(x)))
                for f in('ext','trend','roc','body','flow'): d['f_'+f]=(F[f][i]*s).astype(np.float32)
                d['f_rsi']=((F['rsi'][i]-50)*s).astype(np.float32)
                for f in('adx','relvol','lively','width'): d['f_'+f]=F[f][i].astype(np.float32)
                d['f_m30']=(m30.reindex((T[:,0]//864e5).astype(int)).values*s).astype(np.float32); d['f_hour']=(T[:,0]//36e5%24).astype(np.float32); d['f_dow']=((T[:,0]//864e5+4)%7).astype(np.float32); d['f_long']=s.astype(np.float32); d['f_stop']=T[:,4].astype(np.float32)
                out.append(d)
    return pd.concat(out),dv,p
if __name__=='__main__':
    cs=E.coins()
    with ProcessPoolExecutor(4) as ex: o=list(ex.map(one,enumerate(cs)))
    V=pd.DataFrame({i:x[1] for i,x in enumerate(o)}); rk=V.rank(axis=1,ascending=False).ffill(limit=2)
    P=pd.DataFrame({i:x[2] for i,x in enumerate(o)}); P=P.reindex(range(0,P.index.max()+1)).ffill(limit=48); np.save(E.D+'w-hourly.npy',P.values)
    d=pd.concat([x[0] for x in o],ignore_index=True); day=(d.t0//864e5).astype(int); r=rk.stack(); d['rank']=r.reindex(pd.MultiIndex.from_arrays([day,d.c])).values; d=d.dropna(subset=['rank']).sort_values('t0',kind='stable').reset_index(drop=True)
    b=d[(d.c==cs.index('BTC'))]; bt=P[cs.index('BTC')]; h=((d.t0-H0)//36e5).astype(int).values; bv=bt.values; g=lambda n:np.where(h>n,bv[np.maximum(h-1,0)]/bv[np.maximum(h-1-n,0)]-1,0)
    d['f_btc24']=(g(24)*d.s).astype(np.float32); d['f_btc4']=(g(4)*d.s).astype(np.float32); d['f_rank']=d['rank'].astype(np.float32)
    d.to_pickle(E.D+'pool.pkl'); print(len(d),d.memory_usage().sum()/1e9)
