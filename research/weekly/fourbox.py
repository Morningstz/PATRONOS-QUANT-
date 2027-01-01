# "Four boxes, or no trade" (reel, Jan 1 2027, my.tradeart.app; only the pictures were read):
#  1 liquidity sweep: a candle dips under the last swing low and CLOSES back above it   2 break of structure: a candle CLOSES above the last high
#  3 fair value gap left by that move   4 golden pocket: 0.618-0.65 of the move from the sweep's low to its high, lying inside the gap
#  entry when price comes back to that spot, stop below the sweep, target 2x the risk. Short is the mirror.
# Decided on closed candles of the time frame; the waiting limit order is filled and managed on the base candles (15m, or 1m files for the 5m/1m charts), stop before target in one candle.
import engine as E, numpy as np, pandas as pd, sys
from numba import njit
from concurrent.futures import ProcessPoolExecutor
@njit(cache=True)
def piv(x,k):   # 1 where x is a swing high (pass -low for swing lows); known k candles later
    n=len(x); o=np.zeros(n)
    for i in range(k,n-k):
        ok=True
        for j in range(1,k+1):
            if x[i-j]>=x[i] or x[i+j]>x[i]: ok=False; break
        o[i]=ok
    return o
@njit(cache=True)
def find(H,L,C,A,nx,t,o,h,l,c,K,LB,WB,WP,box,ent,near,rr,cost,slb):
    # long side; for shorts all prices come in negated with high and low swapped. box: 15 = all four; bits 1 sweep 2 bos 4 fvg 8 pocket
    n=len(C); m=len(c); P=piv(-L,K); out=np.zeros((n,12)); w=0; i=LB+K
    swept=np.zeros(n)
    while i<n-2:
        # box 1: the newest swing low of the last LB candles that no candle has closed below
        p=-1
        for q in range(i-K,i-LB,-1):
            if P[q] and not swept[q]: p=q; break
        if p<0 or not(L[i]<L[p]) or not A[i]>0: i+=1; continue
        swept[p]=1
        if (box&1) and not C[i]>L[p]: i+=1; continue
        if near==0: top=H[p:i+1].max()
        else:
            top=-1e300    # the last lower swing high before the sweep instead of the highest point
            for q in range(i-K,p,-1):
                if H[q]==H[q-K:q+K+1].max(): top=H[q]; break
            if top<-1e299: top=H[p:i+1].max()
        lo=L[i]; j=i+1; brk=-1
        while j<n-1 and j<=i+WB:
            if C[j]<lo: break
            if L[j]<lo: lo=L[j]
            if C[j]>top: brk=j; break
            j+=1
        if brk<0: i+=1; continue
        # wait for the pullback
        b=brk; hi=H[i:brk+1].max(); done=False; i0=i
        while b<n-1 and b<=brk+WP and not done:
            if H[b]>hi: hi=H[b]
            g=hi-lo; a=hi-.618*g; z=hi-.65*g; lim=a if ent==0 else (a+z)/2
            ok=True
            if box&4:
                ok=False
                for k in range(i0+1,b+1):
                    if L[k]>H[k-2]+.08*A[k] and k-1>=i0:
                        gt,gb=L[k],H[k-2]
                        if (not(box&8)) :
                            lim=(gt+gb)/2; ok=True
                        elif gt>=z and gb<=a: ok=True; break
            if ok and C[b]>lim:
                for q in range(nx[b],nx[b+1]):
                    if l[q]<=lim:
                        e=min(o[q],lim); st=lo-slb*A[b]; r=e-st
                        if r<=0 or r/abs(e)<.0015 or r/abs(e)>.6: done=True; break
                        x=0.; y=q; tp=e+rr*r; fin=False
                        if l[q]<=st: x=st; fin=True
                        while not fin and y<m-1:
                            y+=1
                            if o[y]<=st: x=o[y]; fin=True
                            elif l[y]<=st: x=st; fin=True
                            elif h[y]>=tp: x=tp; fin=True
                        if not fin: x=c[y]
                        out[w,0]=t[q]; out[w,1]=t[y]; out[w,2]=e; out[w,3]=st; out[w,4]=(x-e)/r; out[w,5]=r/abs(e); out[w,6]=i0; out[w,7]=brk; out[w,8]=b; out[w,9]=hi; out[w,10]=lo; out[w,11]=top; w+=1; done=True; break
            b+=1
            if not done and b<n and C[b]<lo: break
        i+=1
    return out[:w]
def both(b,base,A,**k):
    d=dict(K=3,LB=60,WB=40,WP=40,box=15,ent=0,near=0,rr=2.,cost=E.COST,slb=.1)|k; a=base; r=[]
    for s in(1,-1):
        H,L,C=(b['h'],b['l'],b['c']) if s>0 else(-b['l'],-b['h'],-b['c']); o,h,l,c=(a[:,1],a[:,2],a[:,3],a[:,4]) if s>0 else(-a[:,1],-a[:,3],-a[:,2],-a[:,4])
        x=find(H,L,C,A,np.r_[b['nx'],len(a)],a[:,0],o,h,l,c,*[d[q] for q in('K','LB','WB','WP','box','ent','near','rr','cost','slb')]); x=pd.DataFrame(x,columns=['t0','t1','e','sl','R','sf','i','brk','b','hi','lo','top']); x['s']=s; r.append(x)
    x=pd.concat(r); x['raw']=x.R; x['R']=x.R-(d['cost']+np.where(x.s>0,.0003*(x.t1-x.t0)/864e5,0))/x.sf; return x
VAR={'four boxes 1:2':{},'1:1.5':dict(rr=1.5),'1:3':dict(rr=3.),'1:4':dict(rr=4.),'mid pocket':dict(ent=1),'near high':dict(near=1),'near high 1:4':dict(near=1,rr=4.),'swing 5':dict(K=5),'swing 2':dict(K=2),'look 120':dict(LB=120),'wait 20':dict(WP=20),'wait 80':dict(WP=80),
 'no sweep close':dict(box=14),'no gap':dict(box=11),'gap middle, no pocket':dict(box=7)}
def base(c,tf):
    if tf>=15: return E.load(c)
    a=np.fromfile(E.D+f'{c}-1m.bin').reshape(-1,6); return a[a[:,4]>0]
def coin(z):
    c,tfs=z; out=[]
    for tf in tfs:
        a=base(c,tf); a7=np.c_[a,a[:,5]] if a.shape[1]<7 else a; b=E.bars(a7,tf); A=E.atr(b)
        for n,k in VAR.items(): x=both(b,a,A,**k); x['k']=f'{tf:4}m {n}'; x['c']=c; out.append(x)
    return pd.concat(out)
t=lambda x:x.mean()/x.std()*len(x)**.5 if len(x)>5 else np.nan
def table(d):
    d['era']=np.where(d.t0<1672531200000,'18-22','23-26'); g=d.groupby(['k','era']).R.agg(['mean',t,'size']).unstack(); g.columns=[f'{"t" if "lambda" in x else x} {y}' for x,y in g.columns]; g['win%']=d.groupby('k').raw.apply(lambda x:100*(x>0).mean()); g['before cost']=d.groupby('k').raw.mean(); g['stop%']=100*d.groupby('k').sf.median(); return g
if __name__=='__main__':
    cs=sys.argv[1].split(','); tfs=[int(x) for x in sys.argv[2].split(',')]; pd.set_option('display.width',220)
    with ProcessPoolExecutor(4) as ex: d=pd.concat(ex.map(coin,[(c,tfs) for c in cs]))
    if len(sys.argv)>3: d.to_pickle(E.D+sys.argv[3])
    print(table(d).round(3).to_string())
