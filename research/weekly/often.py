# James wants the bot to trade often: a lower bar for the score (keep the best 20% to 60%), smaller bets, more places. Threshold = that share of the scores in the 26 weeks before each refit. Chosen on 2021-22, judged on 2023-26.
import numpy as np, pandas as pd, engine as E, sizing as Z, week as W
from sizing2 import ST,OLD
from chain import runs
b=pd.read_pickle(E.D+'m2-0-30.pkl'); b=b[b.p.notna()].sort_values(['t0','p'],ascending=[True,False],kind='stable').reset_index(drop=True)
wk=((b.t0-b.t0.min())//(7*864e5)).astype(int).values; q=wk//13
def kept(keep):
    th=np.full(q.max()+1,np.nan)
    for i in range(1,q.max()+1): th[i]=np.quantile(b.p.values[(q<i)&(q>=i-2)],1-keep)
    return b[b.p.values>th[q]]
if __name__=='__main__':
    rows=[]
    for keep in(.1,.2,.3,.4,.6):
        x=kept(keep); A=W.arr(x)
        for risk in(.005,.0075,.01,.015,.02):
            for a in(0.,.1,.2):
                for mx in(12,24):
                    r=dict(keep=keep,b=risk,a=a,mx=mx)
                    for sl,sf in((0.,''),(.001,'x')):
                        o=Z.go(A,ST,3,a,risk,mx,.7,sl)
                        for n,m in(('o',OLD),('n',~OLD)):
                            z=o[m]; w=np.maximum(z[:,0],.001); f=runs(w,12); days=np.minimum(z[:,4]+1,168)/24; r|={'day'+sf+n:z[:,3].sum()/days.sum(),'hit'+sf+n:(z[:,1]==1).mean(),'avg'+sf+n:w.mean()-1,'med'+sf+n:np.median(w)-1,'fl'+sf+n:(z[:,1]==2).mean(),'log'+sf+n:np.log(w).mean(),'m12'+sf+n:np.median(f),'half'+sf+n:(f<.5).mean()}
                    rows.append(r)
        print(keep,'R per trade 21-22/23-26',[round(float(x.R[(x.t0<Z.NEW)&(x.t0>ST[0])].mean()),3),round(float(x.R[x.t0>=Z.NEW].mean()),3)],flush=True)
    w=pd.DataFrame(rows); w.to_pickle(E.D+'often.pkl'); pd.set_option('display.width',250); pd.set_option('display.max_columns',40)
    c=['keep','b','a','mx','dayo','hito','avgo','m12o','dayn','hitn','avgn','medn','fln','m12n','halfn','avgxn','m12xn']
    for lo in(0,6,9,12,18,25): print('at least',lo,'a day'); print(w[w.dayo>=lo].sort_values('logo',ascending=False)[c].head(4).round(3).to_string())
