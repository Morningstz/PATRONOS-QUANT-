import json,lib; from lib import *
from multiprocessing import Pool
def go(a):
    g,fl=a; ex,rows=load(g); out=[]
    if fl==1: rows=[r for r in rows if r['f']['r30']>0]
    for i,e in enumerate(ex):
        s=sim(rows,i); w=[q[1]/ (q[2]*(q[6]['f']['stop']+.001)) for q in s if q[1]>0]; big=[x for x in w if x>1.5]; out.append((e,line(g+' '+e,s)+f' | avg win {np.mean(w):.1f}R, >=2R {100*len([x for x in w if x>=2])/len(s):.0f}%',st(s,None,MID)['sum']/48,st(s,MID)['sum']/48))
    return out
if __name__=='__main__':
    with Pool(2) as p: a,b=[None]*2
    with Pool(4) as p: R=p.map(go,[('A',0),('B',0),('A',1),('B',1)])
    for i in range(len(R[0])):
        v=[R[k][i] for k in range(4)]; print(f"{v[0][0]:36s} A {v[0][2]:6.0f} {v[0][3]:6.0f} | B {v[1][2]:6.0f} {v[1][3]:6.0f} || 30d A {v[2][2]:6.0f} {v[2][3]:6.0f} | B {v[3][2]:6.0f} {v[3][3]:6.0f} | "+v[0][1][v[0][1].index('n/d'):])
