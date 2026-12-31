# James, Dec 31 2026: "robot yang bisa adaptasi dan pintar belajar pattern ... trailing saat profit ... mengunci profit dengan smart".
# 1) a model that looks at every 15 minute close of an open Trial trade and closes it when holding on is worth less than taking the profit now
# 2) the bot picks its own way of trailing from what worked best lately, or by a model from the market at entry
# Learns only from trades closed before. DUMP=/tmp/ad/A.json node video-exit.mjs live (B=1 ... B.json), then python3 adapt.py A|B
import json, sys, numpy as np, numba as nb
from concurrent.futures import ProcessPoolExecutor
from sklearn.ensemble import HistGradientBoostingRegressor as GB
G=sys.argv[1]; FEE=.001; H=3600000; D=24*H; MID=1671840000000; ROOT=__file__.rsplit('/',2)[0]+'/data/'
SZ={'BNB':'BTC','LTC':'ETH','ADA':'SOL','LINK':'XRP'}
TR=[t for t in json.load(open(f'/tmp/ad/{G}.json'))]; COINS=sorted({t['sym'] for t in TR})
# exits: (kind, a, b, c)   0 steps 3/6/8 then keep a from 8R; 1 keep a from b R; 2 a R behind the best from b R; 3 target a R; 4 a ATR behind the best from b R
EX=[('live steps',0,.3,8),('keep 30% from 4R',1,.3,4),('keep 40% from 3R',1,.4,3),('keep 60% from 3R',1,.6,3),('2R behind from 2R',2,2,2),('1R behind from 1.5R',2,1,1.5),('target 1:4',3,4,0),('target 1:8',3,8,0),('4 ATR behind from 3R',4,4,3)]
@nb.njit(cache=True)
def sim(h,l,c,i0,d,e,R,atr,kind,a,b,fee,maxn):
    sl=-R; best=0.
    for i in range(i0,min(i0+maxn,len(c))):
        lo=(l[i]-e) if d>0 else (e-h[i]); hi=(h[i]-e) if d>0 else (e-l[i]); cl=(c[i]-e)*d
        if i>i0 and lo<=sl or i==i0 and cl<=sl: return sl/R-fee*e/R,i
        if i==i0: hi=cl
        if hi>best: best=hi
        s=sl
        if kind==0:
            if best>=3*R: s=.2*R+fee*e
            if best>=6*R: s=3*R
            if best>=8*R: s=max(4*R,best*a)
        elif kind==1:
            if best>=b*R: s=best*a
        elif kind==2:
            if best>=b*R: s=best-a*R
        elif kind==3:
            if best>=a*R: return a-fee*e/R,i
        else:
            if best>=b*R: s=best-a*atr
        if s>sl:
            if cl<=s: return cl/R-fee*e/R,i
            sl=s
    i=min(i0+maxn,len(c))-1; return (c[i]-e)*d/R-fee*e/R,i
def load(s):
    f=np.fromfile(ROOT+s+'-1m.bin').reshape(-1,6); return f
def ema(x,n):
    a=2/(n+1); o=np.empty_like(x); o[0]=x[0]
    return _ema(x,a,o)
@nb.njit(cache=True)
def _ema(x,a,o):
    for i in range(1,len(x)): o[i]=o[i-1]+a*(x[i]-o[i-1])
    return o
def bars(f):
    k=(f[:,0]//900000).astype(np.int64); st=np.flatnonzero(np.r_[True,k[1:]!=k[:-1]]); en=np.r_[st[1:],len(k)]-1
    o=f[st,1]; h=np.maximum.reduceat(f[:,2],st); l=np.minimum.reduceat(f[:,3],st); c=f[en,4]; v=np.add.reduceat(f[:,5],st)
    pc=np.r_[c[0],c[:-1]]; tr=np.maximum(h,pc)-np.minimum(l,pc); atr=ema(tr,14); dc=np.r_[0,np.diff(c)]; up=ema(np.maximum(dc,0),27); dn=ema(np.maximum(-dc,0),27); rsi=100*up/(up+dn+1e-12)
    F={'atr':atr/c,'atrq':ema(tr,14)/ema(tr,480),'rsi':rsi-50,'e20':(c-ema(c,20))/atr,'e80':(c-ema(c,80))/atr,'e400':(c-ema(c,400))/atr,'vol':v/(ema(v,96)+1e-9),'body':(c-o)/atr,'up':(h-np.maximum(o,c))/atr,'lo':(np.minimum(o,c)-l)/atr}
    for n in (1,4,16,96,672): F[f'm{n}']=np.r_[np.zeros(n),c[n:]-c[:-n]]/atr
    return k[st]*900000+900000,F,atr,en
SIGN={'rsi','e20','e80','e400','body','m1','m4','m16','m96','m672'}
def coin(s):
    f=load(s); T,h,l,c=f[:,0],f[:,2],f[:,3],f[:,4]; bt,F,atr,en=bars(f); b=bars(load('BTC')); names=list(F)
    rows=[];ex=[];own=[]; mine=[(n,t) for n,t in enumerate(TR) if t['sym']==s]
    for n,t in mine:
        i0=int(np.searchsorted(T,t['o'])); d=t['d']; e=t['e']; R=abs(e-t['s']); k=int(np.searchsorted(bt,t['o'],'right'))-1
        out=[sim(h,l,c,i0,d,e,R,atr[k],x[1],x[2],x[3],FEE,43200) for x in EX]
        def feat(k,tm):
            sg=lambda F,k,nm: (F[nm][k]*(d if nm in SIGN else 1)); j=min(int(np.searchsorted(b[0],tm,'right'))-1,len(b[0])-1)
            u,w=F['up'][k],F['lo'][k]
            return [sg(F,k,nm) for nm in names if nm not in('up','lo')]+[u if d>0 else w,w if d>0 else u,sg(b[1],j,'m4'),sg(b[1],j,'m16'),sg(b[1],j,'e80'),R/e,d]
        own.append((n,feat(k,t['o']))); ex.append((n,[(o[0],T[o[1]]) for o in out]))
        # every 15 minute close while the live way out keeps it open
        fin,iend=out[0]; q=k+1; best=0.; pi=i0+1
        while q<len(bt) and en[q]<iend and q-k<2880:
            j=en[q]
            if j>pi: seg=(h[pi:j+1].max()-e) if d>0 else (e-l[pi:j+1].min()); best=max(best,seg); pi=j+1
            cur=(c[j]-e)*d/R
            if best>=1*R and cur>FEE*e/R: rows.append([n,bt[q],cur-FEE*e/R,fin]+[cur,best/R,cur/(best/R),(q-k)]+feat(q,bt[q]))
            q+=1
    return own,ex,np.array(rows)
if __name__=='__main__':
    sim(np.ones(3),np.ones(3),np.ones(3),0,1,1.,.1,.1,0,.3,8.,.001,3)
    with ProcessPoolExecutor(4) as P: res=list(P.map(coin,COINS))
    N=len(TR); O=np.zeros((N,len(EX)));C=np.zeros((N,len(EX)));E=[None]*N
    for own,ex,_ in res:
        for n,x in ex: O[n]=[a for a,_ in x]; C[n]=[b for _,b in x]
        for n,x in own: E[n]=x
    E=np.array(E); rows=np.vstack([r[2] for r in res]); o=np.array([t['o'] for t in TR])
    def money(t):
        s=SZ.get(t['sym'],t['sym']); d=abs(t['e']-t['s'])/t['e']; return d*min(200*(125 if s in('BTC','ETH') else 50),150/(d+FEE))
    RK=np.array([money(t) for t in TR]); START=1609459200000 # Jan 2021: two years to learn first
    def rep(nm,r,cl):
        op=[];tk=[]
        for n in range(N):
            op=[x for x in op if cl[x]>o[n]]
            if o[n]<START or len(op)>=4 or any(TR[x]['d']!=TR[n]['d'] or TR[x]['sym']==TR[n]['sym'] for x in op): continue
            op.append(n); tk.append(n)
        tk=np.array(tk); v=r[tk]*RK[tk]; a=cl[tk]; out=[]
        for lo,hi in ((START,MID),(MID,9e15)):
            m=(a>=lo)&(a<hi); w=v[m][np.argsort(a[m])]; mo=(min(hi,a.max())-lo)/D/30.44; eq=np.cumsum(w); out.append(f"{w.sum()/mo:7.0f}/mo {r[tk][m].mean():+.3f}R won {100*(r[tk][m]>.3).mean():2.0f}% drop {np.max(np.maximum.accumulate(np.r_[0,eq])-np.r_[0,eq]):6.0f}")
        print(f"{nm:34s}",' | '.join(out),flush=True)
    chk=np.array([t['R'] for t in TR]); print('same result as the bot',f"{np.mean(np.abs(chk-O[:,0])<.05):.3f}",'mean',chk.mean().round(3),O[:,0].mean().round(3),'rows',len(rows))
    for j,x in enumerate(EX): rep(x[0],O[:,j],C[:,j])
    Q=[START+i*182*D for i in range(14)]; n_=rows[:,0].astype(int); y=rows[:,3]-rows[:,2]; X=rows[:,4:]; w=1/(1+X[:,3]); w/=w.mean(); pr=np.full(len(rows),np.nan); 
    pe=np.full((N,len(EX)),np.nan)
    kw=dict(max_iter=150,learning_rate=.05,max_leaf_nodes=15,min_samples_leaf=300,l2_regularization=10)
    for a,b in zip(Q,Q[1:]):
        tr=(C[n_,0]<a)&(X[:,3]%4==0); te=(o[n_]>=a)&(o[n_]<b)
        if te.any(): pr[te]=GB(**kw).fit(X[tr],np.minimum(y[tr],40),w[tr]).predict(X[te])
        T2=(o>=a)&(o<b)
        for j in range(len(EX)):
            t2=C[:,j]<a
            if T2.any(): pe[T2,j]=GB(**{**kw,'min_samples_leaf':100,'max_iter':80}).fit(E[t2],np.minimum(O[t2,j],40)).predict(E[T2])
    ok=~np.isnan(pr); print('does the model know when to close: rank correlation',np.corrcoef(np.argsort(np.argsort(pr[ok])),np.argsort(np.argsort(y[ok])))[0,1].round(3),'share it would close at once',(pr[ok]<0).mean().round(2),'mean later result in its lowest / highest fifth',y[ok][pr[ok]<=np.quantile(pr[ok],.2)].mean().round(2),y[ok][pr[ok]>=np.quantile(pr[ok],.8)].mean().round(2))
    for th in (.5,0,-.25,-.5,-1):
        for mb in (1,3):
            r=O[:,0].copy();cl=C[:,0].copy();done=set()
            for i in np.flatnonzero(ok&(pr<th)&(X[:,1]>=mb)):
                if n_[i] not in done: done.add(n_[i]); r[n_[i]]=rows[i,2]; cl[n_[i]]=rows[i,1]
            rep(f'model closes < {th}R, best >= {mb}R',r,cl)
    for days in (60,180,365):
        r=O[:,0].copy();cl=C[:,0].copy()
        for i in range(N):
            if o[i]<START: continue
            m=(o>o[i]-days*D)&(o<o[i]); s=[O[m&(C[:,j]<o[i]),j].mean() if (m&(C[:,j]<o[i])).sum()>20 else 0 for j in range(len(EX))]; j=int(np.argmax(s)); r[i],cl[i]=O[i,j],C[i,j]
        rep(f'best way out of last {days} days',r,cl)
    I=np.arange(N); g=~np.isnan(pe[:,0]); j=np.where(g,np.argmax(np.nan_to_num(pe),1),0); rep('model picks the way out',O[I,j],C[I,j])
