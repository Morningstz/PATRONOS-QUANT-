# Shared engine: 15m candles, signals decided on closed 30m/1h/4h candles, filled at the next 15m open,
# stop checked before target inside a candle, 0.10% round trip + 0.01% funding per 8h for longs.
import numpy as np, pandas as pd, os, glob
from numba import njit
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../data/')
COST=float(os.environ.get('COST','0.0010'))
MS=60000
def coins(): return sorted(os.path.basename(f)[4:-4] for f in glob.glob(D+'w15-*.npy'))
def load(c):
    a=np.load(D+f'w15-{c}.npy'); a=a[a[:,4]>0]; _,i=np.unique(a[:,0],return_index=True); a=a[i]
    if c=='LUNA': a=a[a[:,0]<1652300000000]   # old LUNA only: trading stopped 2022-05-13; the new coin reuses the name
    return a
def bars(a,tf):
    b=(a[:,0]//(tf*MS)).astype(np.int64); s=np.r_[0,np.flatnonzero(np.diff(b))+1]; e=np.r_[s[1:],len(a)]
    t=b[s]*tf*MS
    return dict(t=t,o=a[s,1],h=np.maximum.reduceat(a[:,2],s),l=np.minimum.reduceat(a[:,3],s),c=a[e-1,4],v=np.add.reduceat(a[:,5],s),tb=np.add.reduceat(a[:,6],s),nx=e)
S=pd.Series
ema=lambda x,n:S(x).ewm(span=n,adjust=False).mean().values
rma=lambda x,n:S(x).ewm(alpha=1/n,adjust=False).mean().values
sma=lambda x,n:S(x).rolling(n).mean().values
sd=lambda x,n:S(x).rolling(n).std().values
hh=lambda x,n:S(x).rolling(n).max().shift(1).values
ll=lambda x,n:S(x).rolling(n).min().shift(1).values
def atr(b,n=14):
    pc=np.r_[b['c'][0],b['c'][:-1]]; tr=np.maximum(b['h']-b['l'],np.maximum(abs(b['h']-pc),abs(b['l']-pc))); return rma(tr,n)
@njit(cache=True)
def supert(h,l,c,a,m):
    n=len(c); d=np.ones(n); up=dn=0.
    for i in range(1,n):
        mid=(h[i]+l[i])/2; u=mid+m*a[i]; w=mid-m*a[i]
        up=u if (i==1 or u<up or c[i-1]>up) else up; dn=w if (i==1 or w>dn or c[i-1]<dn) else dn
        d[i]=1 if c[i]>up else (-1 if c[i]<dn else d[i-1])
    return d
@njit(cache=True)
def psar(h,l):
    n=len(h); d=np.ones(n); sar=l[0]; ep=h[0]; af=.02
    for i in range(1,n):
        sar=sar+af*(ep-sar)
        if d[i-1]>0:
            if l[i]<sar: d[i]=-1; sar=ep; ep=l[i]; af=.02
            else:
                d[i]=1
                if h[i]>ep: ep=h[i]; af=min(.2,af+.02)
        else:
            if h[i]>sar: d[i]=1; sar=ep; ep=h[i]; af=.02
            else:
                d[i]=-1
                if l[i]<ep: ep=l[i]; af=min(.2,af+.02)
    return d
def edge(up,dn):
    up=np.nan_to_num(up).astype(bool); dn=np.nan_to_num(dn).astype(bool)
    f=lambda x:x&~np.r_[False,x[:-1]]
    return f(up).astype(np.int8)-f(dn).astype(np.int8)
def signals(b,tf):
    o,h,l,c,v,tb=[b[k] for k in('o','h','l','c','v','tb')]; A=atr(b); r={}
    with np.errstate(all='ignore'):
        def don(n): return c>hh(h,n),c<ll(l,n)
        d20=don(20); d55=don(55); d120=don(120)
        r['donchian20']=edge(*d20); r['donchian55']=edge(*d55); r['donchian120']=edge(*d120)
        m,s=sma(c,20),sd(c,20); r['bollinger']=edge(c>m+2*s,c<m-2*s)
        bw=s/m; sq=S(bw).rolling(5).min().values<=S(bw).rolling(120).quantile(.15).values
        r['bb_squeeze']=edge(d20[0]&sq,d20[1]&sq)
        e20=ema(c,20); r['keltner']=edge(c>e20+2*A,c<e20-2*A)
        k=supert(h,l,c,atr(b,10),3.); r['supertrend']=edge(k>0,k<0)
        k=psar(h,l); r['parabolic_sar']=edge(k>0,k<0)
        mc=ema(c,12)-ema(c,26); sg=ema(mc,9); r['macd']=edge(mc>sg,mc<sg)
        e50=ema(c,50); r['ema20_50']=edge(e20>e50,e20<e50)
        dc=np.r_[0,np.diff(c)]; rs=100-100/(1+rma(np.maximum(dc,0),14)/rma(np.maximum(-dc,0),14)); r['rsi_thrust']=edge(rs>70,rs<30); r['rsi_reversal']=edge(rs<30,rs>70)
        up=np.r_[0,np.diff(h)]; dw=-np.r_[0,np.diff(l)]; pd_=rma(np.where((up>dw)&(up>0),up,0),14)/A*100; md=rma(np.where((dw>up)&(dw>0),dw,0),14)/A*100
        adx=rma(abs(pd_-md)/(pd_+md)*100,14); r['adx_di']=edge((adx>25)&(pd_>md),(adx>25)&(md>pd_))
        rv=v/S(v).rolling(96).mean().shift(1).values; r['don20_volume']=edge(d20[0]&(rv>2.5),d20[1]&(rv>2.5))
        im=tb/v; r['don20_orderflow']=edge(d20[0]&(im>.56),d20[1]&(im<.44))
        aa=A/S(A).rolling(200).mean().values; r['don20_lively']=edge(d20[0]&(aa>=1),d20[1]&(aa>=1))
        tp=(h+l+c)/3; day=b['t']//864e5; g=pd.DataFrame(dict(d=day,p=tp*v,v=v,q=tp*tp*v)).groupby('d').cumsum(); vw=(g.p/g.v).values; vs=np.sqrt(np.maximum((g.q/g.v).values-vw**2,0))
        r['vwap_band']=edge(c>vw+2*vs,c<vw-2*vs)
        t9=(S(h).rolling(9).max()+S(l).rolling(9).min())/2; k26=(S(h).rolling(26).max()+S(l).rolling(26).min())/2; sa=((t9+k26)/2).shift(26).values; sb=((S(h).rolling(52).max()+S(l).rolling(52).min())/2).shift(26).values
        r['ichimoku']=edge((c>np.fmax(sa,sb))&(t9>k26).values,(c<np.fmin(sa,sb))&(t9<k26).values)
        cc=(tp-sma(tp,20))/(.015*S(tp).rolling(20).std().values); r['cci']=edge(cc>100,cc<-100)
        st=(c-S(l).rolling(14).min().values)/(S(h).rolling(14).max().values-S(l).rolling(14).min().values)*100; sk=sma(st,3); r['stochastic_reversal']=edge(sk<20,sk>80)
        ob=np.cumsum(np.sign(dc)*v); r['obv_breakout']=edge((ob>hh(ob,55))&d20[0],(ob<ll(ob,55))&d20[1])
        roc=c/np.r_[np.full(24,np.nan),c[:-24]]-1; rz=roc/S(roc).rolling(300).std().values; r['momentum_roc']=edge(rz>2,rz<-2)
        rg=h-l; nr=rg<=S(rg).rolling(7).min().values; n1=np.r_[False,nr[:-1]]; r['nr7_breakout']=edge(n1&(c>np.r_[0,h[:-1]]),n1&(c<np.r_[0,l[:-1]]))
        q=pd.DataFrame(dict(d=day,h=h,l=l)); w=q.groupby('d').agg(h=('h','max'),l=('l','min')).shift(1); r['prev_day_break']=edge(c>w.h.reindex(day).values,c<w.l.reindex(day).values)
        l2=np.r_[l[0],l[0],l[:-2]]; h2=np.r_[h[0],h[0],h[:-2]]; r['fvg_breakout']=edge(d20[0]&(l>h2),d20[1]&(h<l2))
        tr=ema(c,200); r['don55_trend200']=edge(d55[0]&(c>tr),d55[1]&(c<tr))
        lv=hh(h,20); x=np.r_[np.nan,lv[:-1]]; # break then retest: level broken in the last 8 bars, touched, closed back beyond
        bu=S(np.where(d20[0],lv,np.nan)).ffill(limit=8).shift(1).values; bd=S(np.where(d20[1],ll(l,20),np.nan)).ffill(limit=8).shift(1).values
        r['break_retest']=edge((l<=bu)&(c>bu)&(c>o),(h>=bd)&(c<bd)&(c<o))
        body=abs(c-o); r['strong_candle']=edge(d20[0]&(body>.7*rg)&(rg>1.5*A),d20[1]&(body>.7*rg)&(rg>1.5*A))
        F=dict(rsi=rs,adx=adx,relvol=rv,flow=im-.5,lively=aa,width=bw/S(bw).rolling(200).mean().values,ext=(c-e20)/A,trend=(c-tr)/A,roc=rz,body=(c-o)/rg)
    warm=np.arange(len(c))<250
    for k in r: r[k]=np.where(warm,0,r[k]).astype(np.int8)
    return r,A,F
# exits: (kind, stopATR, p1, p2)
EX={'target 1:1.5':(0,2,1.5,0),'target 1:2':(0,2,2,0),'target 1:4':(0,3,4,0),'breakeven 1R, 1:4':(1,3,4,1),'ATR trail 1.5':(2,1.5,1.5,0),'ATR trail 2.5':(2,2.5,2.5,0),'ATR trail 3':(2,3,3,0),'ATR trail 5':(2,5,5,0),
 'percent trail 2%':(3,2,.02,0),'percent trail 5%':(3,3,.05,0),'swing trail 10':(4,3,10,0),'swing trail 20':(4,3,20,0),'steps 3-6-8 (chase)':(5,3,0,0),'half 1:4, trail swing':(6,3,4,10),
 'pattern trail':(7,3,3,1),'tightening trail':(8,3,3,0)}
@njit(cache=True)
def run(sig,A,nx,bo,bh,bl,bc,t,o,h,l,c,kind,k,p1,p2,cost,maxbars,every=False):
    n=len(sig); m=len(c); T=np.zeros((n,7)); w=0; i=0
    while i<n:
        if sig[i]==0 or nx[i]>=m or not A[i]>0: i+=1; continue
        i0=i; s=float(sig[i]); j=nx[i]; e=o[j]; r=k*A[i]; 
        if r/e<.0015: r=e*.0015
        if r/e>.6: i+=1; continue
        st=e-s*r; best=e; q=1.; got=0.; b=i+1; x=0.; done=False
        while j<m and not done:
            px=o[j]
            if s*(px-st)<=0: x=px; done=True
            elif (s>0 and l[j]<=st) or (s<0 and h[j]>=st): x=st; done=True
            else:
                ext=h[j] if s>0 else l[j]
                if kind in(0,1) and s*(ext-e)>=p1*r: x=e+s*p1*r; done=True
                elif kind==6 and q==1. and s*(ext-e)>=p1*r: got=.5*p1; q=.5; st=e if s*(e-st)>0 else st
                if s*(ext-best)>0: best=ext
            if not done and b<n and j==nx[b]-1:   # a decision candle closed: move the stop
                g=s*(best-e)/r; ns=st
                if kind==1 and g>=p2: ns=e+s*cost*e
                elif kind==2: ns=best-s*p1*A[b]
                elif kind==3: ns=best*(1-s*p1)
                elif kind==4 or (kind==6 and q<1):
                    z=int(p1) if kind==4 else int(p2); lo=b-z+1
                    if lo>i-z: ns=(bl[lo:b+1].min()-.1*A[b]) if s>0 else (bh[lo:b+1].max()+.1*A[b])
                elif kind==5:
                    if g>=8: ns=e+s*r*max(4.,.7*g)
                    elif g>=6: ns=e+s*r*3
                    elif g>=3: ns=e+s*r*.1
                elif kind==7:   # chandelier; tightens to 1 ATR when a reversal candle or a structure break shows against the trade
                    rng=bh[b]-bl[b]; eng=s*(bc[b]-bo[b])<0 and abs(bc[b]-bo[b])>abs(bc[b-1]-bo[b-1]) and s*(bc[b]-bo[b-1])<0
                    pin=rng>0 and ((s>0 and bh[b]-max(bc[b],bo[b])>.6*rng) or (s<0 and min(bc[b],bo[b])-bl[b]>.6*rng))
                    ns=best-s*(p2 if (g>=1.5 and (eng or pin)) else p1)*A[b]
                elif kind==8: ns=best-s*max(1.,p1-.35*max(0.,g))*A[b]
                if s*(ns-st)>0: st=ns
                b+=1
                if b-i>maxbars and not done: x=c[j]; done=True
            j+=1
        if not done: x=c[m-1]; j=m
        R=got+q*s*(x-e)/r; days=(t[j-1]-t[nx[i]])/864e5
        T[w,0]=t[nx[i]]; T[w,1]=t[j-1]+9e5; T[w,2]=s; T[w,3]=e; T[w,4]=r/e; T[w,5]=R-(cost+(.0003*days if s>0 else 0.))/(r/e); T[w,6]=i; w+=1
        if every: i=i0+1; continue
        i=max(b-1,i+1)
        while i<n and nx[i]<j: i+=1
    return T[:w]
def trades(a,b,sig,A,ex,cost=None,maxbars=2000,every=False):
    kd,k,p1,p2=EX[ex]
    return run(sig,A,b['nx'],b['o'],b['h'],b['l'],b['c'],a[:,0],a[:,1],a[:,2],a[:,3],a[:,4],kd,float(k),float(p1),float(p2),COST if cost is None else cost,maxbars,every)
