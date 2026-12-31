# What a bot that starts again every Monday with what is left does to an account: the sizing2 choices, weeks in a row.
import numpy as np, pandas as pd, engine as E, sizing as Z, sys
from sizing2 import load,ST,OLD,GRID
def runs(x,n): return np.array([np.prod(x[i:i+n]) for i in range(len(x)-n+1)])
if __name__=='__main__':
    ex,top=int(sys.argv[1]),int(sys.argv[2]); A=load(ex,top); rows=[]
    for fl in(0.,.3,.5,.7,.8):
        for g in GRID:
            r=dict(ex=ex,top=top,floor=fl,way=g[0],a=g[2],b=g[3],mx=g[4])
            for sl,sf in((0.,''),(.001,'x')):
                o=Z.go(A,ST,g[1],g[2],g[3],g[4],fl,sl)
                for k,m in(('o',OLD),('n',~OLD)):
                    w=np.maximum(o[m][:,0],.001); q=runs(w,12); f=runs(w,4); r|={'hit'+sf+k:(o[m][:,1]==1).mean(),'log'+sf+k:np.log(w).mean(),'m4'+sf+k:np.median(f),'m12'+sf+k:np.median(q),'half12'+sf+k:(q<.5).mean(),'dead12'+sf+k:(q<.1).mean(),'dbl12'+sf+k:(q>=2).mean(),'any12'+sf+k:np.mean([(o[m][i:i+12,1]==1).any() for i in range(m.sum()-11)])}
            rows.append(r)
    pd.DataFrame(rows).to_pickle(E.D+f'chain-{ex}-{top}.pkl')
