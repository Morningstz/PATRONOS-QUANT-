import json,numpy as np
MID=1671840000000
for S in 'AB':
    tr=json.load(open(f'/tmp/today/tr{S}.json')); tr.sort(key=lambda x:x['o'])
    val=lambda x:x['R']*x['usd']
    def stats(L):
        r=[]
        for h in (0,1):
            q=sorted([x for x in L if (x['t']>=MID)==bool(h)],key=lambda x:x['t']); v=np.array([val(x)*x.get('w',1) for x in q]); c=np.cumsum(v); pk=np.maximum.accumulate(np.maximum(c,0)); r.append(f"{v.sum()/48:+6.0f}/mo n{len(q)} avg{v.mean() if len(v) else 0:+.0f} dd{(pk-c).max() if len(v) else 0:.0f} win{100*(v>0).mean():.0f}%")
        return ' | '.join(r)
    def rule(f):
        op=[];out=[]
        for x in tr:
            op=[y for y in op if y['t']>x['o']]
            w=f(x,op)
            if w: z={**x,'w':w}; op.append(z); out.append(z)
        return out
    print('==',S,'live',stats(tr))
    print('one at a time',stats(rule(lambda x,o:not o)))
    print('max 2',stats(rule(lambda x,o:len(o)<2)))
    print('same direction only',stats(rule(lambda x,o:all(y['d']==x['d'] for y in o))))
    print('opposite only',stats(rule(lambda x,o:all(y['d']!=x['d'] for y in o))))
    print('half size when opposite open',stats(rule(lambda x,o:.5 if any(y['d']!=x['d'] for y in o) else 1)))
    print('max 1 per direction',stats(rule(lambda x,o:all(y['d']!=x['d'] for y in o))))
    # classify live trades
    a=[];b=[];c=[];first=[]
    for i,x in enumerate(tr):
        o=[y for y in tr[max(0,i-60):i] if y['t']>x['o']]
        (a if not o else b if any(y['d']!=x['d'] for y in o) else c).append(x)
    print('opened alone',stats(a));print('opened while opposite open',stats(b));print('opened while same side open',stats(c))
    # overlapping opposite pairs: outcomes
    P=[(x,y) for i,x in enumerate(tr) for y in tr[max(0,i-60):i] if y['t']>x['o'] and y['d']!=x['d']]
    for h in(0,1):
        q=[(val(x),val(y)) for x,y in P if (x['t']>=MID)==bool(h)]; q=np.array(q); s=q.sum(1); W=(q>20)
        print('opp pairs',h,len(q),'both win %.0f one %.0f none %.0f'%tuple(100*np.mean(W.sum(1)==k) for k in(2,1,0)),'sum avg %.0f median %.0f sum>0 %.0f%%'%(s.mean(),np.median(s),100*(s>0).mean()),'corr %.2f'%np.corrcoef(q.T)[0,1])
    P=[(x,y) for i,x in enumerate(tr) for y in tr[max(0,i-60):i] if y['t']>x['o'] and y['d']==x['d']]
    q=np.array([(val(x),val(y)) for x,y in P]); s=q.sum(1);W=q>20
    print('same pairs',len(q),'both win %.0f one %.0f none %.0f'%tuple(100*np.mean(W.sum(1)==k) for k in(2,1,0)),'sum avg %.0f >0 %.0f%% corr %.2f'%(s.mean(),100*(s>0).mean(),np.corrcoef(q.T)[0,1]))
import json,numpy as np
MID=1671840000000
for S in 'AB':
    tr=json.load(open(f'/tmp/today/tr{S}.json')); tr.sort(key=lambda x:x['o']); val=lambda x:x['R']*x['usd']
    for same in (0,1):
        used=set();P=[]
        for i,x in enumerate(tr):
            for j in range(i-1,max(-1,i-20),-1):
                y=tr[j]
                if x['o']-y['o']>36e5: break
                if y['t']>x['o'] and (y['d']==x['d'])==bool(same) and j not in used and y['sym']!=x['sym']: P.append((x,y));used|={i,j};break
        for h in (0,1):
            q=np.array([(val(x),val(y)) for x,y in P if (x['t']>=MID)==bool(h)]);s=q.sum(1);W=(q>20).sum(1); G=(q>250).sum(1)
            print(S,'same' if same else 'opp',h,len(q),'both+ %.0f one %.0f none %.0f'%tuple(100*np.mean(W==k) for k in(2,1,0)),'sum avg %.0f median %.0f sum>0 %.0f%% std %.0f worst %.0f corr %.2f'%(s.mean(),np.median(s),100*(s>0).mean(),s.std(),s.min(),np.corrcoef(np.clip(q,-500,2000).T)[0,1]))
    # matched size/net exposure by year for same-dir-only vs live
    import datetime
    yr=lambda x:datetime.datetime.fromtimestamp(x['t']/1e3).year
    op=[];ss=[]
    for x in tr:
        op=[y for y in op if y['t']>x['o']]
        if all(y['d']==x['d'] for y in op): op.append(x);ss.append(x)
    print(S,{y:(int(sum(val(x) for x in tr if yr(x)==y)),int(sum(val(x) for x in ss if yr(x)==y))) for y in range(2019,2027)})
import json,numpy as np
MID=1671840000000; D='/home/user/PATRONOS-QUANT-/research/data/'
for S,C in (('A',['BTC','ETH','SOL','XRP']),('B',['BNB','LTC','ADA','LINK'])):
    tr=json.load(open(f'/tmp/today/tr{S}.json')); tr.sort(key=lambda x:x['o'])
    val=lambda x:x['R']*x['usd']*x.get('w',1); no=lambda x:x['usd']/(abs(x['e']-x['s'])/x['e'])*x.get('w',1)
    def stats(L):
        r=[]
        for h in (0,1):
            q=sorted([x for x in L if (x['t']>=MID)==bool(h)],key=lambda x:x['t']); v=np.array([val(x) for x in q]);c=np.cumsum(v);pk=np.maximum.accumulate(np.maximum(c,0)); r.append(f"{v.sum()/48:+.0f}/mo n{len(q)} dd{(pk-c).max():.0f}")
        return ' | '.join(r)
    op=[];out=[]
    for x in tr:
        op=[y for y in op if y['t']>x['o']]; z={**x}; o=[no(y) for y in op if y['d']!=x['d']]
        if o: z['w']=min(1,min(o)/no(x))
        op.append(z);out.append(z)
    print(S,'live',stats(tr),' new one never bigger than the opposite one',stats(out))
    # all sizes equal notional 10k
    print(S,'every trade $10,000',stats([{**x,'w':10000/no(x)} for x in tr]))
    P={}
    for c in C:
        a=np.fromfile(D+c+'-1m.bin').reshape(-1,6); P[c]=dict(zip((a[::1,0]//36e5).astype(int)[(a[:,0]%36e5)==0],a[(a[:,0]%36e5)==0,1]))
    H=sorted(set.intersection(*[set(p) for p in P.values()])); H0,H1=H[0],H[-1]
    M=np.full((H1-H0+1,4),np.nan)
    for j,c in enumerate(C):
        for h,v in P[c].items():
            if H0<=h<=H1: M[h-H0,j]=v
    for i in range(1,len(M)): 
        k=np.isnan(M[i]); M[i,k]=M[i-1,k]
    mid=int(MID/36e5)-H0
    for look in (24,72,168,720):
        for hold in (24,168):
            r=[];tt=[];last=None
            for i in range(look,len(M)-hold,hold):
                m=M[i]/M[i-look]-1; a,b=int(m.argmax()),int(m.argmin()); g=M[i+hold]/M[i]-1; cost=.002*(1 if (a,b)!=last else 0); last=(a,b); r.append((g[a]-g[b]-cost)*10000);tt.append(i)
            r=np.array(r);tt=np.array(tt); print(S,'pair $10k each, strongest vs weakest over',look,'h, held',hold,'h: %+.0f / %+.0f a month'%(r[tt<mid].sum()/(mid/730),r[tt>=mid].sum()/((len(M)-mid)/730)))
