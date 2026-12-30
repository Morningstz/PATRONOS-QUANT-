from lib import *; import lib
A=load('A')[1];B=load('B')[1]
def sim2(rows,mo=4,ex=0,stop=None,small=True):
    op=[];out=[];day={};dl={}
    for r in rows:
        t=r['t'];keep=[]
        for q in op:
            if q[0]<=t:
                k=int((q[0]-17*36e5)//864e5);d=day.setdefault(k,[0,0]);d[0]+=1;d[1]+=q[4]<-.5;dl[int(q[0]//864e5)]=dl.get(int(q[0]//864e5),0)+q[1]
            else: keep.append(q)
        op=keep
        if len(op)>=mo or any(q[3]==r['c'] for q in op): continue
        d=day.get(int((t-17*36e5)//864e5))
        if d and (d[0]>=10 or d[1]>=10): continue
        if stop and dl.get(int(t//864e5),0)<=-stop: continue
        big=r['c'] in ('BTC','ETH') or (not small and r['c'] in MAJ)
        pos=min(25000 if big else 10000,150/(r['f']['stop']+.001));q=(r['x'][2*ex],r['x'][2*ex+1]*pos,pos,r['c'],r['x'][2*ex+1]/r['f']['stop'],t,r);op.append(q);out.append(q)
    out.sort(key=lambda q:q[0]);return out
def ruin(ts):
    bad=0
    for m in range(85):
        s=T0+m*30.4375*864e5;b=5000
        for q in ts:
            if q[0]<s: continue
            if q[0]>s+365.25*864e5: break
            b+=q[1]
            if b<500: bad+=1;break
    return bad
PA=[r for r in A if r['f']['pass']];PB=[r for r in B if r['f']['pass']];g=lambda R:[r for r in R if r['f']['r30']>0]
AB=sorted(PA+PB,key=lambda r:r['t'])
for nm,q,mo in (('live',PA,4),('30d',g(PA),4),('8 coins 30d mo4',g(AB),4),('8 coins 30d mo8',g(AB),8),('B small live',PB,4),('B small 30d',g(PB),4)):
    for s in (None,500):
        x=sim2(q,mo,0,s);c=st(x);rows={}
        for z in x: rows[int((z[0]-T0)//(30.4375*864e5))]=rows.get(int((z[0]-T0)//(30.4375*864e5)),0)+z[1]
        run=w=0
        for z in x: run=0 if z[1]>0 else run+1; w=max(w,run)
        print(line(nm+(' daystop500' if s else ''),x),'ruin',ruin(x),'months up',sum(v>0 for v in rows.values()),'/96 lossrow',w)
