# Every entry x time frame x exit. Choose on 2019-2022 (coins group A); judge on 2023-2026 and on group B, never used to choose.
import engine as E, numpy as np, pandas as pd
from concurrent.futures import ProcessPoolExecutor
CUT=1672531200000
def one(c):
    a=E.load(c); out=[]
    for tf in(30,60,240):
        b=E.bars(a,tf); sg,A,_=E.signals(b,tf)
        for k,s in sg.items():
            for x in E.EX:
                T=E.trades(a,b,s,A,x)
                for p,m in(('old',T[:,0]<CUT),('new',T[:,0]>=CUT)):
                    r=T[m,5]; out.append((c,tf,k,x,p,len(r),r.sum(),(r**2).sum(),(r>0).sum(),np.clip(r,None,20).sum()))
    return out
if __name__=='__main__':
    cs=E.coins()
    with ProcessPoolExecutor(4) as ex: d=pd.DataFrame([r for o in ex.map(one,cs) for r in o],columns='c tf rule exit per n R R2 win R20'.split())
    d['grp']=np.where(d.c.map({c:i for i,c in enumerate(cs)})%2==0,'A','B'); d.to_pickle(E.D+'scan.pkl')
    g=d.groupby(['tf','rule','exit','grp','per'])[['n','R','R2','win']].sum().unstack(['grp','per'])
    m=lambda q,p:g['R'][q][p]/g['n'][q][p]; t=lambda q,p:g['R'][q][p]/np.sqrt(g['R2'][q][p])
    o=pd.DataFrame(dict(n=g['n'].sum(axis=1),Aold=m('A','old'),tA=t('A','old'),Anew=m('A','new'),Bold=m('B','old'),Bnew=m('B','new'),tnew=(g['R']['A']['new']+g['R']['B']['new'])/np.sqrt(g['R2']['A']['new']+g['R2']['B']['new']),win=g['win'].sum(axis=1)/g['n'].sum(axis=1)))
    o.to_pickle(E.D+'scan-sum.pkl'); pd.set_option('display.width',200); pd.set_option('display.max_rows',400)
    print('coins',cs,'versions',len(o)); print(o.sort_values('tA',ascending=False).head(30).round(3))
    print('positive in all four:',((o[['Aold','Anew','Bold','Bnew']]>0).all(axis=1)).sum(),'positive Aold',(o.Aold>0).sum())
    print(o.groupby('rule')[['Aold','Anew','Bold','Bnew']].mean().sort_values('Bnew').round(3)); print(o.groupby('exit')[['Aold','Anew','Bold','Bnew','win']].mean().sort_values('Bnew').round(3)); print(o.groupby('tf')[['Aold','Anew','Bold','Bnew']].mean().round(3))
