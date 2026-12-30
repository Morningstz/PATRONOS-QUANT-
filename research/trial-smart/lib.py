import json, numpy as np
import os; SUF=os.environ.get("SUF","")
MAJ={'BTC','ETH','BNB','LTC'}; MID=1671840000000; MO=8*365.25/30.4375
def load(g):
    d=json.load(open(f'/tmp/smart/{g}{SUF}.json')); return d['ex'],[r for r in d['rows']]
def sim(rows,ex=0,mo=4,cap=150,exf=None,mult=None):
    """ex index per row or const; returns list (tclose,pnl,pos,row)"""
    op=[];out=[];day={}
    for n,r in enumerate(rows):
        t=r['t']
        keep=[]
        for q in op:
            if q[0]<=t:
                k=int((q[0]-17*36e5)//864e5); d=day.setdefault(k,[0,0]); d[0]+=1; d[1]+=q[4]<-.5
            else: keep.append(q)
        op=keep
        if len(op)>=mo or any(q[3]==r['c'] for q in op): continue
        d=day.get(int((t-17*36e5)//864e5))
        if d and (d[0]>=10 or d[1]>=10): continue
        e=exf(r) if exf else ex
        pos=min(25000 if r['c'] in MAJ else 10000,cap/(r['f']['stop']+.001))
        if mult: pos*=mult(r)
        q=(r['x'][2*e],r['x'][2*e+1]*pos,pos,r['c'],r['x'][2*e+1]/r['f']['stop'],t,r)
        op.append(q);out.append(q)
    out.sort(key=lambda q:q[0]); return out
def st(ts,a=None,b=None):
    ts=[q for q in ts if (a is None or q[5]>=a) and (b is None or q[5]<b)]
    if not ts: return dict(net=0,bad=0,n=0,dd=0,won=0,top=0,days=1)
    v=np.array([q[1] for q in ts]);p=np.array([q[2] for q in ts]);c=np.cumsum(v)
    return dict(sum=v.sum(),badsum=v.sum()-.0008*p.sum(),n=len(v),dd=(np.maximum.accumulate(np.maximum(c,0))-c).max(),won=100*(v>0).mean(),top=v.sum()-np.sort(v)[-10:].sum())
T0=1545609600000;T1=1798156800000
def line(name,ts):
    a=st(ts,None,MID);b=st(ts,MID,None);
    return f"{name:34s} {a['sum']/48 if 'sum' in a else 0:7.0f} {b['sum']/48 if 'sum' in b else 0:7.0f} | bad {a.get('badsum',0)/48:6.0f} {b.get('badsum',0)/48:6.0f} | n/d {a['n']/1461:4.2f} {b['n']/1461:4.2f} | dd {a['dd']:6.0f} {b['dd']:6.0f} | won {a['won']:3.0f} {b['won']:3.0f} | top {a['top']/48:6.0f} {b['top']/48:6.0f}"
