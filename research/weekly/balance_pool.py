# The other half of the third POC reel, on the learning breakout's own ideas: "price holds outside value = balance over", "no trade in the middle".
# For every kept idea: the value area (70%) of the N candles before the signal candle -> is it outside, for how many closes, was the range a bell, how much volume was already built outside.
from vp_money import *
from balance import value,ROWS
from vp import profile
from numba import njit
from concurrent.futures import ProcessPoolExecutor
@njit(cache=True)
def feat(idx,sg,h,l,c,v,A,N):
    o=np.full((len(idx),5),np.nan)
    for m in range(len(idx)):
        i=idx[m]; s=sg[m]
        if i<N+1: continue
        lo,hi,p,q=profile(h,l,v,i,N,ROWS)
        if not hi>lo or p.sum()<=0: continue
        va,poc,vb,pos=value(lo,hi,p); ed=vb if s>0 else va; k=0
        while k<48 and s*(c[i-k]-ed)>0: k+=1
        x=0; nv=0.; tv=0.
        for j in range(i-N+1,i):
            x+=(c[j]>poc)!=(c[j-1]>poc); tv+=v[j]
            if s*(c[j]-ed)>0: nv+=v[j]
        o[m]=np.array([float(k),float(x) if abs(pos-.5)<=.2 else 0.,s*(c[i]-ed)/A[i],nv/tv,(vb-va)/A[i]])
    return o
def coin(z):
    ci,x=z; a=E.load(cs[ci]); out=[]
    for tf,g in x.groupby('tf'):
        b=E.bars(a,int(tf)); A=E.atr(b); nx=b['nx']; j=np.searchsorted(a[:,0],g.t0.values); i=np.searchsorted(nx,j); assert (nx[i]==j).mean()>.99
        r=pd.DataFrame(index=g.index)
        for N in(96,192):
            f=feat(i.astype(np.int64),g.s.values.astype(float),b['h'],b['l'],b['c'],b['v'],A,N); r[[f'{n}{N}' for n in('hold','bell','deep','newv','width')]]=f
        out.append(r)
    return pd.concat(out)
if __name__=='__main__':
    k=b[b.kp]; print('kept',len(k))
    with ProcessPoolExecutor(4) as ex: f=pd.concat(ex.map(coin,[(c,g[['tf','t0','s']]) for c,g in k.groupby('c')]))
    k=k.join(f); k.to_pickle(E.D+'balance-pool.pkl'); NEWk=k.t0>=Z.NEW
    G={'30 coins':k.c>=0,'BTC ETH SOL XRP':k.c.isin(four),'BNB DOGE ADA LINK':k.c.isin(alt)}; P=k.pos192>.6
    F={'kept':k.c>=0,'POC rule (live)':P}
    for N in(96,192):
        h,be,d,nv=k[f'hold{N}'],k[f'bell{N}'],k[f'deep{N}'],k[f'newv{N}']
        F|={f'N{N} inside value':h==0,f'N{N} outside, 1st close':h==1,f'N{N} held 2+':h>=2,f'N{N} held 4+':h>=4,f'N{N} bell before':be>=4,f'N{N} bell, held 2+':(be>=4)&(h>=2),f'N{N} new volume >10%':nv>.1,f'N{N} new volume >20%':nv>.2,f'N{N} held2+ & POC rule':P&(h>=2),f'N{N} held4+ & POC rule':P&(h>=4)}
    for g,m in G.items():
        print('\n'+g)
        for n,f in F.items():
            o=[]
            for era in(~NEWk,NEWk): x=k[m&f&era]; o.append(f'{x.R.mean():+.3f} (n {len(x)}, t {t(x):.1f})' if len(x)>20 else 'few')
            print(f'{n:28}',' | '.join(o))
