# One account, 4 coins: the learning breakout and the Percoco FVG 15m Trial (trial_log.mjs, $150 at most a trade), one position a coin, first come first served. $ a week from $6,437, 2023-26.
import json,bisect
from vp_money import *
BASE=6437.; T=json.load(open(E.D+'trial-log.json')); P=np.load(E.D+'w2-hourly.npy'); H0=1543622400000; WK=7*864e5; name={cs[i]:i for i in range(len(cs))}
def one(x,w,risk,trial,floor=.7,only=False):
    ev=[] if only else [(r[0],1,r) for r in x]
    if trial: ev+=[(t['o'],0,t) for t in T if w<=t['o']<w+WK]
    ev.sort(key=lambda z:(z[0],z[1])); pos={}; tp={}; cash=1.; tu=0.; nb=nt=0; over=False; day=[-1,1.]; h=w; i=0
    def book(now):
        nonlocal cash
        for c in [c for c,p in pos.items() if p[1]<=now]: p=pos.pop(c); cash+=p[9]*p[5]
        for c in [c for c,e in tp.items() if e<=now]: tp.pop(c)
    def eq(now):
        k=min(int((now-H0)//36e5)-1,len(P)-1); q=cash
        for c,p in pos.items():
            z=P[k,c]
            if z==z: q+=p[9]*max(-1.4,(p[2]*(z/p[3]-1)-E.COST)/p[4])
        return q
    while h<w+WK:
        h+=36e5
        while i<len(ev) and ev[i][0]<h:
            t0,k,r=ev[i]; i+=1; book(t0)
            if k==0:
                c=name[r['s']]
                if c not in pos: tp[c]=r['t']; tu+=r['usd']; nt+=1
            elif not over and r[6] not in pos and r[6] not in tp and day[1]*.9<cash:
                q=min(cash,cash); op=sum(p[9] for p in pos.values()); cu=q-floor-op; f=min(risk+.1*max(0,q-1),cu/1.15)
                if f>.002: pos[r[6]]=(*r,0,f)[:8]+(0,f); nb+=1
        book(h)
        if not over:
            q=eq(h); d=int(h//864e5)
            if d!=day[0]: day=[d,q]
            if q>=2 or q<=floor+.004: cash=q; pos={}; over=True
    q=eq(w+WK) if not over else cash
    return (q-1)*BASE,tu,nb,nt
def run(name_,f,risk,trial,era,only=False):
    d=b[f].sort_values(['t0','p'],ascending=[True,False],kind='stable'); t0=d.t0.values; A=d[['t0','t1','s','e','sf','R','c']].values.astype(float); A=[(r[0],r[1],r[2],r[3],r[4],r[5],int(r[6])) for r in A]; ws=ST[~OLD] if era=='new' else ST[OLD]
    o=np.array([one(A[bisect.bisect_left(t0,w):bisect.bisect_left(t0,w+WK)],w,risk,trial,only=only) for w in ws if w+WK<=T[-1]['t']]); x=o[:,0]*(not only)+o[:,1]
    ch=[]
    for i in range(len(x)-11):
        e=BASE
        for j in range(i,i+12): e=max(e+e*o[j,0]/BASE*(not only)+o[j,1],0) if e>400 else e
        ch.append(e/BASE)
    ch=np.array(ch); print(f'{name_:44} {era} avg ${x.mean():+.0f} ({100*x.mean()/BASE:+.1f}%) [breakout {o[:,0].mean()*(not only):+.0f}, trial {o[:,1].mean():+.0f}] middle ${np.median(x):+.0f} profit weeks {100*(x>0).mean():.0f}% +100% {100*(x>=.95*BASE).mean():.1f}% worst ${x.min():.0f} | trades/week {o[:,2].mean():.1f}+{o[:,3].mean():.1f} | 12 weeks middle {100*(np.median(ch)-1):+.0f}% below half {100*(ch<.5).mean():.0f}%',flush=True)
if __name__=='__main__':
    m=b.c.isin(four); K=m&b.kp; V=K&(b.pos192>.6); J=sys.argv[1]
    if J=='0':
        for r in(.0075,.015,.02):
            for n,f in(('live rule',K),('+ POC near the line',V)):
                for e in('old','new'): run(f'4 coins {n} {100*r}%',f,r,False,e)
    if J=='1':
        run('Trial alone',V,.0075,True,'new',only=True)
        for r in(.0075,.015,.02):
            for n,f in(('live rule',K),('+ POC near the line',V)): run(f'both, {n} {100*r}%',f,r,True,'new')
    if J=='2':
        for r in(.0075,):
            for e in('old','new'): run('30 coins (4 or fewer a coin) live rule',b.kp,r,False,e)
