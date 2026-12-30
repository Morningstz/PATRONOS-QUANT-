from lib import *; import random
A=load('A')[1];B=load('B')[1]; C={}
def closes(c):
    if c not in C:
        a=np.fromfile(f'/home/user/PATRONOS-QUANT-/research/data/{c}-1m.bin').reshape(-1,6); C[c]=(a[:,0],a[:,4])
    return C[c]
LB=[3,7,14,20,30,45,60,90]
for R in (A,B):
    for c in {r['c'] for r in R}:
        t,p=closes(c); q=[r for r in R if r['c']==c]; T=np.array([r['t'] for r in q])-9e5; i=np.searchsorted(t,T); 
        for L in LB:
            T2=T-L*864e5; j=np.searchsorted(t,T2); j=np.minimum(j,len(p)-1)
            for r,x,y,z in zip(q,p[np.minimum(i,len(p)-1)],p[j],T2): r['f'][f'm{L}']=(x/y-1)*r['f']['dir'] if z>=t[0] else 0
W=8; full=lambda ts:sum(q[1] for q in ts)/96
def ruin(ts,start=5000):
    ev=sorted((q[0],q[1]) for q in ts); bad=0;n=0
    for m in range(0,85):
        s=T0+m*30.4375*864e5; b=start; n+=1
        for t,v in ev:
            if t<s: continue
            if t>s+365.25*864e5: break
            b+=v
            if b<500: bad+=1;break
    return f'{bad}/{n}'
for g,R in (('A',A),('B',B)):
    P=[r for r in R if r['f']['pass']]; print(g); base=sim(P); print(line('LIVE',base),'ruin',ruin(base))
    for L in LB:
        for e in (0,5): s=sim([r for r in P if r['f'][f'm{L}']>0],e); print(line(f'{L}d'+(' lock2' if e else ''),s),'ruin',ruin(s))
    f=[r for r in P if r['f']['m30']>0]; k=len(f)/len(P); v=st(sim(f)); random.seed(1); w=[]
    for _ in range(300): w.append(st(sim([r for r in P if random.random()<k])))
    print('30d filter keeps',round(k,2),'a month',round(v['sum']/96),'random drop mean',round(np.mean([x['sum'] for x in w])/96),'random as good:',sum(x['sum']>=v['sum'] for x in w),'/300; smaller dd:',sum(x['dd']<=v['dd'] for x in w))
    for y in range(8):
        a,b=T0+y*365.25*864e5,T0+(y+1)*365.25*864e5; print(2019+y,'live',round(st(base,a,b).get('sum',0)/12),'30d',round(st(sim(f),a,b).get('sum',0)/12),'30d lock2',round(st(sim(f,5),a,b).get('sum',0)/12))
print('8 coins, two groups of 4'); AB=sorted([r for r in A+B if r['f']['pass']],key=lambda r:r['t'])
for mo in (4,8):
    for nm,q in (('live',AB),('30d',[r for r in AB if r['f']['m30']>0])):
        for e in (0,5): s=sim(q,e,mo); print(line(f'{nm} mo{mo} ex{e}',s),'ruin',ruin(s))
