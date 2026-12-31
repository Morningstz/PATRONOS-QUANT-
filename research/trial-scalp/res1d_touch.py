# First touches of a daily resistance (as in res1d.mjs): does the price fall or rise x% first? And today's levels for ETH.
import numpy as np, sys, json, os
def load(s):
    a=np.fromfile(f'research/data/{s}-1m.bin').reshape(-1,6); return a
def agg(a,ms):
    b=(a[:,0]//ms); i=np.r_[0,np.flatnonzero(np.diff(b))+1]; j=np.r_[i[1:],len(a)]-1
    return np.c_[b[i]*ms,a[i,1],np.maximum.reduceat(a[:,2],i),np.minimum.reduceat(a[:,3],i),a[j,4]]
def levels(D,e):
    out=[];top=-1
    for k in range(e,max(3,e-120)-1,-1):
        if k<=e-3 and all(D[k,2]>D[k-j,2] and D[k,2]>=D[k+j,2] for j in(1,2,3)) and D[k,2]>top: out.append(D[k,2])
        top=max(top,D[k,4])
    return out
if __name__=='__main__':
    for G in (['ETH'],['BTC','ETH','SOL','XRP'],['BNB','LTC','ADA','LINK']):
        res=[]
        for s in G:
            a=load(s); D=agg(a,864e5); h=agg(a,3e5); st=np.searchsorted(h[:,0],D[:,0]); H,L,C=h[:,2],h[:,3],h[:,4]
            for e in range(125,len(D)-1):
                lv=levels(D,e); i0=st[e+1]; i1=st[e+2] if e+2<len(D) else len(h)
                if not lv: continue
                l=min((x for x in lv if x>D[e,4]),default=None)
                if l is None: continue
                k=np.flatnonzero(H[i0:i1]>=l)
                if not len(k): continue
                k=i0+k[0]; up=l/C[max(0,k-288)]-1; r={}
                for x in(.02,.04):
                    w=slice(k+1,k+1+288*30); dn=np.flatnonzero(L[w]<=l*(1-x)); u=np.flatnonzero(H[w]>=l*(1+x)); a_=dn[0] if len(dn) else 1e9; b_=u[0] if len(u) else 1e9; r[x]=None if a_==b_ else a_<b_
                res.append((D[e+1,0],up,r[.02],r[.04],D[e+1,4]>l))
        for nm,f in (('all',lambda q:True),('up 3%+',lambda q:q[1]>=.03),('up 6%+',lambda q:q[1]>=.06)):
            q=[x for x in res if f(x)]; pc=lambda i:100*np.mean([x[i] for x in q if x[i] is not None]); print('+'.join(G)[:18],nm,'n',len(q),'falls 2%% first %.0f%%, 4%% first %.0f%%, day closed above %.0f%%'%(pc(2),pc(3),pc(4)))
    p='/tmp/d1/ETH-1d.json'
    if os.path.exists(p):
        D=np.array([[float(x) for x in r[:5]] for r in json.load(open(p))]); e=len(D)-2; print('ETH levels now',sorted(levels(D,e))[:5],'50d avg',D[e-49:e+1,4].mean().round(1),'200d',D[e-199:e+1,4].mean().round(1))
