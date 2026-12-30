# The learning breakout as one bot: weekly odds of +100%, and what it does when left to run at small risk.
import engine as E, numpy as np, pandas as pd
import week as W
b=pd.read_pickle(E.D+'model.pkl'); NEW=1672531200000; b=b[b.p.notna()]; ST=W.ST[W.ST>=1609459200000]; o=ST<NEW; rng=np.random.default_rng(3); rows=[]
S={'learning':b[b.k],'all signals':b,'random fifth':b[rng.random(len(b))<b.k.mean()]}
for n,x in S.items():
    for top in(10,30):
        y=x[x['rank']<=top]
        for risk in(.02,.05,.1,.2,.33):
            for mx in(1,3,6):
                for slip in(0.,.001):
                    q=W.play(y,risk,mx,st=ST,slip=slip); A,B=W.summ(q[o]),W.summ(q[~o]); rows.append(dict(set=n,top=top,risk=risk,mx=mx,slip=slip,**{k+'_o':v for k,v in A.items()},**{k+'_n':v for k,v in B.items()}))
w=pd.DataFrame(rows); w.to_pickle(E.D+'final.pkl'); print('weeks',o.sum(),(~o).sum()); print(w[w.slip==0].sort_values('hit_o',ascending=False).groupby('set').head(4).round(3).to_string()); print(w[(w.set=='learning')].round(3).drop(columns=['med_o','gone_o']).to_string())
print('left alone for 52 weeks, no target; start every 4 weeks')
for n,x in S.items():
    for top in(10,30):
        for risk in(.005,.01,.02,.05):
            for slip in(0.,.001):
                z=[]
                for lo,hi in((1609459200000,NEW),(NEW,ST[-1]-51*W.WKMS if hasattr(W,'WKMS') else ST[-1]-51*7*864e5)):
                    s=ST[(ST>=lo)&(ST<hi)][::4]; q=W.play(x[x['rank']<=top],risk,6,goal=1e9,st=s,slip=slip,hours=168*52)[:,0]; z+=[np.median(q)*5000,np.quantile(q,.1)*5000,(q>=2).mean(),(q<1).mean(),(q<.5).mean()]
                print(f'{n:13} top{top} risk {risk:.1%} slip {slip:.2%} | 21-22 med ${z[0]:.0f} bad10% ${z[1]:.0f} x2 {z[2]:.0%} loss {z[3]:.0%} half {z[4]:.0%} | 23-26 med ${z[5]:.0f} bad10% ${z[6]:.0f} x2 {z[7]:.0%} loss {z[8]:.0%} half {z[9]:.0%}')
