# "CVD can hide a seller" (reel, Jan 1 2027): over the last L candles the net market buying is unusually strong but price stands still = a hidden seller -> short (mirror: hidden buyer -> long).
# z of the net buying and of the price change, both against their own last 500 candles. Variants: at once, or only when price then breaks the low/high of the last 5 candles ("the pushing stops, price drops through them").
import engine as E, numpy as np, pandas as pd, sys
from concurrent.futures import ProcessPoolExecutor
from vp import walk
def coin(c):
    a=E.load(c); out=[]
    for tf in(15,60,240):
        b=E.bars(a,tf); A=E.atr(b); d=2*b['tb']-b['v']; cl=b['c']; S=pd.Series
        for L in(8,20,48):
            D=S(d).rolling(L).sum(); P=S(cl).diff(L); zd=((D-D.rolling(500).mean())/D.rolling(500).std()).values; zp=(P/P.rolling(500).std()).values
            sell=(zd>1.5)&(zp<.25); buy=(zd<-1.5)&(zp>-.25); sig={'at once':E.edge(buy,sell)}
            rs=S(sell).rolling(5).max().fillna(0).values>0; rb=S(buy).rolling(5).max().fillna(0).values>0
            sig['after break']=E.edge(rb&(cl>E.hh(b['h'],5)),rs&(cl<E.ll(b['l'],5)))
            for n,s in sig.items():
                for side,q in((1,s),(-1,-s)):   # -1 = the opposite trade: go WITH the market orders
                    i=np.flatnonzero(q); i=i[b['nx'][i]<len(a)]
                    for rr in(1.5,4.):
                        T=walk(i,q[i],A*.667,np.full(len(i),np.nan),b['nx'],cl,a[:,0],a[:,1],a[:,2],a[:,3],a[:,4],E.COST,rr,0,2000)
                        x=pd.DataFrame(T,columns=['t0','t1','e','sf','R']); x['k']=f'{tf}m L{L} {n} {"as video" if side>0 else "opposite"} 1:{rr}'; x['c']=c; out.append(x[x.R.notna()])
    return pd.concat(out)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: d=pd.concat(ex.map(coin,sys.argv[1].split(',')))
    d['era']=np.where(d.t0<1672531200000,'2018-22','2023-26'); g=d.groupby(['k','era']).R.agg(['mean','size']).unstack(); g.columns=[f'{x} {y}' for x,y in g.columns]; d['raw']=d.R+E.COST/d.sf; g['before cost']=d.groupby('k').raw.mean(); pd.set_option('display.width',200)
    v=g[g.index.str.contains('video')]; print(v.round(3).to_string()); print('best opposite:'); print(g.drop(v.index).sort_values('mean 2018-22').tail(6).round(3).to_string())
