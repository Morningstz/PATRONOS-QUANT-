# The bot's own money code (bot/week.mjs) on real candles, week by week, against sizing.py. Same signals and scores go in; every fill, stop, size and ending is the bot's.
import engine as E, numpy as np, pandas as pd, json, subprocess, os
from sizing2 import load,ST,OLD
import sizing as Z
from pool2 import names
import sys, os; RISK=float(os.environ.get('RISK','.0075'))
part,parts=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (0,7); FL=float(sys.argv[3]) if len(sys.argv)>3 else .7; W0=ST[part::parts]; DAY=float(sys.argv[4]) if len(sys.argv)>4 else 0; CFG=dict(mode='house',a=.1,b=RISK,mx=24,floor=FL,day=DAY,goal=1,lev=20,rr=4,min=-9)
import often as O
b=O.kept(.3); cs=names()
if os.environ.get('SKIP'): b=b[~b.c.isin([i for i,k in enumerate(cs) if k in os.environ['SKIP'].split(',')])] # coins another bot holds
o=Z.go(O.W.arr(b),W0,3,.1,RISK,24,FL); out=[]
for i,s in enumerate(W0):
    x=b[(b.t0>=s)&(b.t0<s+7*864e5)]; K={}
    for c in x.c.unique():
        a=E.load(cs[c]); a=a[(a[:,0]>=s)&(a[:,0]<=s+7*864e5)]; K[str(c)]=a[:,:5].tolist()
    out.append(dict(s=float(s),py=o[i].tolist(),ideas=[[float(r.t0),str(r.c),float(r.s),int(r.tf),float(r.p),float(r.e),float(r.sf)] for r in x.itertuples()],K=K))
json.dump(dict(C=CFG,W=out),open(E.D+f'replay{part}-{DAY}-{RISK}{'-s' if os.environ.get('SKIP') else ''}.json','w'))
js='''import {fresh,advance,settle,enter,equity,M15,WEEK} from '%s';import {readFileSync} from 'node:fs';const D=JSON.parse(readFileSync('%s')),C=D.C;let n=0,hit=0,ph=0,sa=0,sb=0,same=0,ds=[];
for(const w of D.W){const S=fresh(1,w.s),M={};for(const c in w.K){M[c]=new Map(w.K[c].map(k=>[k[0],{t:k[0],o:k[1],h:k[2],l:k[3],c:k[4]}]))}const id=new Map();for(const x of w.ideas){if(!id.has(x[0]))id.set(x[0],[]);id.get(x[0]).push({c:x[1],dir:x[2],tf:x[3],p:x[4],px:x[5],atr:x[5]*x[6]/3})}
for(let t=w.s;t<=w.s+WEEK&&!S.over;t+=M15){const px={},k={};for(const c in M){const q=M[c].get(t);if(q)px[c]=q.o;const z=M[c].get(t-M15);if(z)k[c]=[z]}advance(S,k);const e=settle(S,C,px,t);if(e.some(x=>x.k==='end'))break;enter(S,C,id.get(t)||[],px,t)}
const r=S.rounds[0]?.b??S.cash,p=w.py;n++;sa+=r;sb+=p[0];hit+=S.rounds[0]?.why==='goal';ph+=p[1]===1;ds.push([+p[0].toFixed(3),+r.toFixed(3),p[3],S.taken]);}
const m=x=>x.reduce((a,b)=>a+b)/x.length,A=ds.map(x=>x[0]),B=ds.map(x=>x[1]),ma=m(A),mb=m(B);console.log('weeks',n,'mean python',ma.toFixed(3),'bot',mb.toFixed(3),'hits',ph,hit,'correlation',(m(A.map((x,i)=>(x-ma)*(B[i]-mb)))/Math.sqrt(m(A.map(x=>(x-ma)**2))*m(B.map(x=>(x-mb)**2)))).toFixed(3));console.log(JSON.stringify(ds.map((x,i)=>[D.W[i].s,...x])))'''%(os.path.abspath('../../bot/week.mjs'),E.D+f'replay{part}-{DAY}-{RISK}{'-s' if os.environ.get('SKIP') else ''}.json')
open(E.D+f'replay{part}-{DAY}-{RISK}{'-s' if os.environ.get('SKIP') else ''}.mjs','w').write(js); r=subprocess.run(['node',E.D+f'replay{part}-{DAY}-{RISK}{'-s' if os.environ.get('SKIP') else ''}.mjs'],capture_output=True,text=True); print(r.stdout,r.stderr[-800:])
