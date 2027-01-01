# The best CVD version (1h, break of the last 5 candles, 1:4): per coin group, clustered by week, and against the same break WITHOUT the CVD condition.
from cvd import *
def f(c):
    a=E.load(c); b=E.bars(a,60); A=E.atr(b); d=2*b['tb']-b['v']; cl=b['c']; S=pd.Series; o=[]
    for L in(20,48):
        D=S(d).rolling(L).sum(); P=S(cl).diff(L); zd=((D-D.rolling(500).mean())/D.rolling(500).std()).values; zp=(P/P.rolling(500).std()).values
        r=lambda x:S(x).rolling(5).max().fillna(0).values>0; up=cl>E.hh(b['h'],5); dn=cl<E.ll(b['l'],5)
        for n,(bu,se) in {'hidden seller/buyer':((zd<-1.5)&(zp>-.25),(zd>1.5)&(zp<.25)),'same price, normal CVD':((abs(zd)<.5)&(zp>-.25)&(zp<.6),(abs(zd)<.5)&(zp<.25)&(zp>-.6)),'same price, any CVD':((zp>-.25)&(zp<.6),(zp<.25)&(zp>-.6))}.items():
            q=E.edge(r(bu)&up,r(se)&dn); i=np.flatnonzero(q); i=i[b['nx'][i]<len(a)]; T=walk(i,q[i],A*.667,np.full(len(i),np.nan),b['nx'],cl,a[:,0],a[:,1],a[:,2],a[:,3],a[:,4],E.COST,4.,0,2000); x=pd.DataFrame(T,columns=['t0','t1','e','sf','R']); x['k']=f'L{L} {n}'; x['c']=c; o.append(x[x.R.notna()])
    return pd.concat(o)
if __name__=='__main__':
    with ProcessPoolExecutor(4) as ex: d=pd.concat(ex.map(f,'BTC,ETH,SOL,XRP,BNB,DOGE,ADA,LINK'.split(',')))
    d['w']=d.t0//(7*864e5)
    for g in(['BTC','ETH','SOL','XRP'],['BNB','DOGE','ADA','LINK']):
        for k,x in d[d.c.isin(g)].groupby('k'):
            o=[]
            for e in(x.t0<1672531200000,x.t0>=1672531200000): y=x[e]; w=y.groupby('w').R.sum(); o.append(f'{y.R.mean():+.3f} n{len(y)} t{w.mean()/w.std()*len(w)**.5:.1f} win{(y.R>0).mean():.0%}')
            print(g[0],k.ljust(30),' | '.join(o))
