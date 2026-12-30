import json,lib; from lib import *
from multiprocessing import Pool
def go(g):
    ex,rows=load(g); out=[]
    for i,e in enumerate(ex):
        s=sim(rows,i); w=[q[1]/ (q[2]*(q[6]['f']['stop']+.001)) for q in s if q[1]>0]; big=[x for x in w if x>1.5]; out.append((e,line(g+' '+e,s)+f' | avg win {np.mean(w):.1f}R, >=2R {100*len([x for x in w if x>=2])/len(s):.0f}%',st(s,None,MID)['sum']/48,st(s,MID)['sum']/48))
    return out
if __name__=='__main__':
    with Pool(2) as p: a,b=p.map(go,'AB')
    for x,y in zip(a,b): print(x[1]); print(y[1])
