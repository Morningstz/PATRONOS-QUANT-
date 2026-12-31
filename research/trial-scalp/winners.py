import json,numpy as np
MID=1671840000000; D='/home/user/PATRONOS-QUANT-/research/data/'
cl={}
def load(s):
    if s not in cl:
        a=np.fromfile(D+s+'-1m.bin').reshape(-1,6); cl[s]=(a[:,0],a[:,4])
    return cl[s]
def mom(s,t,n):
    T,c=load(s); i=np.searchsorted(T,t)-1; 
    return np.where((i-n>=0), c[i]/c[np.maximum(i-n,0)]-1,0)*100
for S in 'AB':
    tr=json.load(open(f'/tmp/today/tr{S}.json')); 
    o=np.array([x['o'] for x in tr]);d=np.array([x['d'] for x in tr]);R=np.array([x['R'] for x in tr]);u=np.array([x['usd'] for x in tr]);b=np.array([x['b'] for x in tr]);e=np.array([x['e'] for x in tr]);s=np.array([x['s'] for x in tr]);sym=np.array([x['sym'] for x in tr]);t=np.array([x['t'] for x in tr])
    h=t>=MID; v=u*R; fee=.001*e/abs(e-s)
    def st(m,v=v):
        o_=[]
        for k in (~h,h):
            q=m&k; o_.append(f'{int(v[q].sum()/48):+6d}/mo n{q.sum():5d} avg${v[q].mean() if q.any() else 0:+6.1f} R>=3 {100*(b[q]>=3).mean() if q.any() else 0:.0f}% R>=4.4 {100*(b[q]>=4.4).mean() if q.any() else 0:.0f}%')
        return ' | '.join(o_)
    bt=np.zeros(len(tr)); 
    m1=mom('BTC',o,60)*d; own=np.zeros(len(tr)); own4=own.copy()
    for c in set(sym):
        k=sym==c; own[k]=(mom(c,o[k],60)*d[k]); own4[k]=mom(c,o[k],240)*d[k]
    print('==',S,'all',st(np.ones(len(tr),bool)))
    for n,x in (('BTC1h',m1),('own1h',own),('own4h',own4)):
        ed=[-99,-.2,0,.2,.5,1,1.5,99]
        for a,z in zip(ed,ed[1:]): print(n,f'{a:>5}..{z:<4}',st((x>=a)&(x<z)))
    al=np.array([((o<o[i])&(t>o[i])&(d==d[i])&(o>o[i]-36e5)).any() for i in range(len(tr))]); print('another same side opened <1h ago',st(al))
    print('BTC1h>=1 long',st((m1>=1)&(d>0)),' short',st((m1>=1)&(d<0)))
    for cap in (3,4,4.4,6,7,8,10,15): print('target',cap,st(np.ones(len(tr),bool),u*np.where(b>=cap,cap-fee,R)))
    g8=b>=8; g=g8; print('reached 8R:',g.sum(), 'final R median',np.median(R[g]),'mean',R[g].mean(),'p>7.04 at the end',(R[g]>7).mean(), 'reached 4.4',(b>=4.4).sum(),'mean final R',R[b>=4.4].mean())
    for a in (.5,1): 
        for k in (~h,h): q=v[k]; w=np.sort(q)[::-1]; print('top 5% of trades give', int(w[:len(w)//20].sum()/48),'of',int(q.sum()/48)); 
        break
