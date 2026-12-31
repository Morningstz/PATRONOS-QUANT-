# The final choice on the honest universe: exit, number of coins, way of betting, floor. Chosen on 2021-22, judged on 2023-26. Best scored signal first when several come together.
import engine as E, numpy as np, pandas as pd, sys
import week as W, sizing as Z
Z.P=np.load(E.D+'w2-hourly.npy'); ST=Z.ST[Z.ST<W.ST[-1]]; OLD=ST<Z.NEW
def load(ex,top,learn=True):
    b=pd.read_pickle(E.D+f'm2-{ex}-{top}.pkl'); b=b[b.p.notna()]; b=b[b.k] if learn else b; return W.arr(b.sort_values(['t0','p'],ascending=[True,False],kind='stable'))
GRID=[('share',0,a,0.,m) for a in(.02,.05,.1,.2,.33) for m in(3,6,12,20)]+[('cushion',1,a,0.,m) for a in(.1,.2,.33,.5) for m in(3,6,12,20)]+[('deadline',2,a,0.,m) for a in(.2,.33,.5,.8) for m in(3,6,12)]+[('house',3,a,b,m) for a in(.2,.5) for b in(.02,.05,.1) for m in(3,6,12,20)]
if __name__=='__main__':
    ex,top=int(sys.argv[1]),int(sys.argv[2]); rows=[]
    for learn in(True,False):
        A=load(ex,top,learn)
        for fl in(0.,.3,.5,.7,.8):
            for g in GRID:
                r=dict(learn=learn,ex=ex,top=top,floor=fl,way=g[0],a=g[2],b=g[3],mx=g[4])
                for sl,sf in((0.,''),(.001,'x')):
                    o=Z.go(A,ST,g[1],g[2],g[3],g[4],fl,sl)
                    for k,m in(('o',OLD),('n',~OLD)): z=o[m]; r|={'hit'+sf+k:(z[:,1]==1).mean(),'avg'+sf+k:z[:,0].mean()-1,'med'+sf+k:np.median(z[:,0])-1,'fl'+sf+k:(z[:,1]==2).mean(),'low'+sf+k:z[:,0].min()-1,'n'+sf+k:z[:,3].mean()}
                rows.append(r)
    pd.DataFrame(rows).to_pickle(E.D+f's2-{ex}-{top}.pkl')
