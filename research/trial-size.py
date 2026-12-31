# What a bigger or smaller position does to the account. DUMP=/tmp/size/tr.json node research/trial-full.mjs, then python3 research/trial-size.py
# Live Trial rules (15m gap, one direction, 10% day stop, stop loss sizes as now), a year from every month start of 8 years, starting with today's balance.
import json, datetime as D, statistics as S
B0=6417.63; TR=json.load(open('/tmp/size/tr.json')); MAIN={'BTC','ETH'}; FEE=.001; DAY=864e5
def risk(t,m,cap,val):
    d=abs(t['e']-t['s'])/t['e']; n=val or m*(125 if t['sym'] in MAIN else 50); n=min(n,cap/(d+FEE)) if cap else n; return d*n, n/(125 if t['sym'] in MAIN else 50)
def run(T,m,cap,val,maxopen,days=365,daystop=.1):
    b=B0; t0=T[0]['o']; op=[]; peak=b; dd=0; low=b; n=0; day={}; start={}; worst=0; stopdays=set(); lost={}
    def close(x):
        nonlocal b,peak,dd,low,worst
        b+=x['v']; k=x['t']//DAY; day[k]=day.get(k,0)+x['v']; worst=min(worst,x['v']); peak=max(peak,b); dd=max(dd,peak-b); low=min(low,b)
        if x['v']<0: lost[k]=lost.get(k,0)+1
    dead=None
    for t in T:
        if t['o']-t0>days*DAY: break
        for x in sorted([x for x in op if x['t']<=t['o']],key=lambda x:x['t']): close(x); op.remove(x)
        k=t['o']//DAY; base=b-day.get(k,0)
        if daystop and -day.get(k,0)>=daystop*base: stopdays.add(k); continue
        if len(op)>=maxopen or any(x['d']!=t['d'] or x['sym']==t['sym'] for x in op) or lost.get(k,0)>=10: continue
        r,mg=risk(t,m,cap,val)
        if b-sum(x['mg'] for x in op)<mg or b<=r:
            if not op: dead=t['o']; break
            continue
        op.append({**t,'v':r*t['R'],'mg':mg}); n+=1
    for x in sorted(op,key=lambda x:x['t']): close(x)
    return dict(end=b,dd=dd,low=low,dead=dead is not None or b<500,n=n,worst=worst,stop=len(stopdays),t=dead and (dead-t0)/DAY)
starts=[]; y,mo=2019,2
while (y,mo)<=(2025,12): starts.append(D.datetime(y,mo,1,tzinfo=D.timezone.utc).timestamp()*1e3); mo+=1; y,mo=(y+1,1) if mo>12 else (y,mo)
q=lambda a,p:sorted(a)[int(p*(len(a)-1))]
import sys
if len(sys.argv)>1: # how much money a margin needs: python3 research/trial-size.py 2000
    M=float(sys.argv[1])
    for mxo in (1,4):
      for nm,cap in (('loss cap 75% of margin',M*.75),('no loss cap',0)):
        for mult in (3.2,5,10,15,20,25,30,40,50,75,100):
            B0=M*mult; R=[]
            for s in starts: R.append(run(TR[next(i for i,t in enumerate(TR) if t['o']>=s):],M,cap,0,mxo))
            e=[r['end'] for r in R]; dd=[r['dd'] for r in R]
            print(f"max {mxo} {nm:24s} start {B0:8.0f} | ran out {sum(r['dead'] for r in R):2d} | under half {sum(r['low']<B0/2 for r in R):2d} | under 70% {sum(r['low']<B0*.7 for r in R):2d} | loss year {sum(x<B0 for x in e)} | end median {S.median(e)/B0-1:+.0%} 10% {q(e,.1)/B0-1:+.0%} | drop median {S.median(dd):.0f} max {max(dd):.0f} worst trade {min(r['worst'] for r in R):.0f}")
    sys.exit()
CASES=[('$200 margin (now)',200,150,0),('$1000 margin, loss x5',1000,750,0),('$1000 margin, no loss cap',1000,0,0),('$1000 margin, max $150 lost',1000,150,0),('$1000 position',0,0,1000)]
q=lambda a,p:sorted(a)[int(p*(len(a)-1))]
for mxo in (1,4):
  for nm,m,cap,val in CASES:
    for lab,ss in (('all',starts),('2023+',[s for s in starts if s>=1672531200000])):
        R=[]
        for s in ss:
            i=next(i for i,t in enumerate(TR) if t['o']>=s); R.append(run(TR[i:],m,cap,val,mxo))
        e=[r['end'] for r in R]; dd=[r['dd'] for r in R]; dead=[r for r in R if r['dead']]
        print(f"max {mxo} {nm:28s}{lab:6s} n{len(R)} ran out {len(dead)} (median day {S.median([r['t'] or 365 for r in dead]) if dead else 0:.0f}) | end 10% {q(e,.1):.0f} median {S.median(e):.0f} 90% {q(e,.9):.0f} | below start {sum(x<B0 for x in e)} | fell under half {sum(r['low']<B0/2 for r in R)} | drop median {S.median(dd):.0f} max {max(dd):.0f} | trades {S.median([r['n'] for r in R]):.0f} worst {min(r['worst'] for r in R):.0f}")
