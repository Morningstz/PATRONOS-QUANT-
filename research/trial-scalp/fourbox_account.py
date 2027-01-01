# From $6,057, every month a new start, one year of the Trial's trades (SAVE=1 fourbox.mjs): how often is the account nearly empty? Fixed dollars a trade, 10% day stop. python3 fourbox_account.py a|b
import json,sys,numpy as np,glob
g=sys.argv[1]; B=6057.
def sim(T,k=1.):
    o=sorted(T,key=lambda t:t['o']); lo,hi=o[0]['o'],o[-1]['o']; out=[]
    s=lo
    while s+365*864e5<=hi:
        e=B; low=B; day={}
        for t in sorted((t for t in o if s<=t['o']<s+365*864e5),key=lambda t:t['t']):
            d=t['o']//864e5
            if day.get(d,0)<-.1*e: continue
            e+=t['usd']*k; day[t['t']//864e5]=day.get(t['t']//864e5,0)+t['usd']*k; low=min(low,e)
            if e<600: break
        out.append((s,e,low)); s+=30.44*864e5
    return np.array(out)
for f in sorted(glob.glob(f'/tmp/fourbox/{g}-*.json')):
    T=json.load(open(f))
    for k in ((1.,.5) if 'live.json' in f else (1.,)):
        r=sim(T,k)
        for n,m in(('starts 18-21',r[:,0]<1640995200000),('starts 22-25',r[:,0]>=1640995200000)):
            x=r[m]; print(f"{f.split('/')[-1][2:-5]:40} x{k} {n} {len(x)} starts | nearly empty {100*(x[:,1]<600).mean():.0f}% | fell below half {100*(x[:,2]<B/2).mean():.0f}% | middle end ${np.median(x[:,1]):,.0f} | in profit {100*(x[:,1]>B).mean():.0f}% | average ${x[:,1].mean():,.0f}")
