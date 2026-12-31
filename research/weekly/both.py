# The Trial and the learning Breakout on one Demo account, week by week 2023-26 from $6,437. Breakout: the bot's own code without the Trial's coins (SKIP=BTC,ETH,SOL,XRP replay.py p 4 .7 .1);
# Trial: trial_log.mjs, fixed dollars a trade. The shared 10% day stop is applied to the Trial's own losses only, and an open Trial trade counts on the day it closes.
import json,sys,numpy as np
BASE=6437.; bo={}
for p in range(4):
    for x in json.loads(open(f'/tmp/rs-{p}.txt').read().strip().split('\n')[1]): bo[x[0]]=x[2]
al={}
for p in range(2):
    for x in json.loads(open(f'/tmp/rp-0.0075-{p}.txt').read().strip().split('\n')[1]) if len(sys.argv)>1 else []: al[x[0]]=x[2]
T=json.load(open('../data/trial-log.json')); W=7*864e5; wk=sorted(w for w in bo if w>=1672531200000 and w+W<=T[-1]['t'])
def trial(w):
    n=0; tot=0.; day={}; got=[]
    for t in T:
        if not w<=t['o']<w+W: continue
        d=t['o']//864e5
        if sum(u for (e,u) in got if e<=t['o'] and e//864e5==d)<=-.1*BASE: continue
        got.append((t['t'],t['usd'])); n+=1
    return sum(u for _,u in got),n
t=np.array([trial(w) for w in wk]); b=np.array([BASE*(bo[w]-1) for w in wk]); tr=t[:,0]
def show(n,x):
    r=x/BASE; ch=[]
    f=x/BASE if n!='trial' else None
    for i in range(len(x)-11):
        e=BASE
        for j in range(i,i+12):
            e+=(e*(b[j]/BASE) if n!='trial' else 0)+(tr[j] if n!='breakout' else 0)
            if e<400: e=max(e,0); break
        ch.append(e/BASE)
    ch=np.array(ch); print(f"{n:9} weeks {len(x)} avg ${x.mean():.0f} ({100*r.mean():+.1f}%) middle ${np.median(x):.0f} ({100*np.median(r):+.1f}%) in profit {100*(x>0).mean():.0f}% +100% {100*(r>=.95).mean():.0f}% worse than -30% {100*(r<-.31).mean():.0f}% worst ${x.min():.0f} best ${x.max():.0f} | 12 weeks middle {100*(np.median(ch)-1):+.0f}% below half {100*(ch<.5).mean():.0f}% nearly empty {100*(ch<.07).mean():.0f}% doubled {100*(ch>2).mean():.0f}%")
show('breakout',b); show('trial',tr); show('both',b+tr); print('correlation',np.corrcoef(b,tr)[0,1].round(2),'trial trades a day',(t[:,1].mean()/7).round(2))
y=np.array([int(np.datetime64(int(w),'ms').astype('datetime64[Y]').astype(int))+1970 for w in wk])
for k in sorted(set(y)): print(k,'breakout',round(b[y==k].mean()),'trial',round(tr[y==k].mean()),'both',round((b+tr)[y==k].mean()))
top=np.argmax(tr); print('both without the best Trial week: avg',round(np.delete(b+tr,top).mean()))
full=tr.copy()
for k in (.67,.5,.33): tr=full*k; show('both',b+tr); print('  Trial at',round(150*k),'$ at most')
