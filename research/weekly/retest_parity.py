# The bot's level(), retest() and rejects() (bot/week.mjs) against retest.py on real candles, each candle seen with only the candles up to it.
import engine as E, numpy as np, json, subprocess, os, sys
from retest import retest, reject, flip
out=[]
for c in('BNB','LINK','BTC','XRP'):
    a=E.load(c)[-60000:]
    for tf in(15,60,240):
        b=E.bars(a,tf); A=E.atr(b); n=len(b['c']); nx=b['nx'].astype(np.int64); tr=E.ema(b['c'],200); tt=a[:,0].astype(float)
        for s in(1,-1):
            B=flip(b,s); P=flip(dict(o=a[:,1],h=a[:,2],l=a[:,3],c=a[:,4]),s); i=np.arange(300,n-40,3 if tf>15 else 41).astype(np.int64)
            T=retest(i,*B,A,nx,tt,*P,s>0,12,1,0,4.,E.COST); R=reject(*B,A,tr*s,nx,tt,*P,s>0,20,1,0,0,4.)
            g=[None if x!=x else int(np.searchsorted(nx,np.searchsorted(a[:,0],x))) for x in T[:,0]]
            out.append(dict(b={k:b[k].tolist() for k in('t','o','h','l','c')},A=A.tolist(),tr=tr.tolist(),s=s,i=i.tolist(),br=(T[:,5]>0).tolist(),g=g,rj=(~np.isnan(R[:,0])).tolist()))
f=E.D+'rtp'; json.dump(out,open(f+'.json','w'))
js="""import {level,retest,rejects} from '%s';import {readFileSync} from 'node:fs';let n=0,bad=0,go=0,rj=0,m=0,mb=0;
for(const d of JSON.parse(readFileSync('%s'))){const cut=e=>{const a=Math.max(0,e-19),q=Object.fromEntries(['t','o','h','l','c'].map(k=>[k,d.b[k].slice(a,e+1)]));return[q,d.A.slice(a,e+1)]};
d.i.forEach((i,k)=>{const lv=level(d.b,i,d.s);n++;if((lv!=null)!==d.br[k]){bad++;return}if(lv==null)return;let at=null;for(let e=i;e<=i+12;e++){const[q,A]=cut(e),r=retest(q,A,{t:d.b.t[i],dir:d.s,lv});if(r==='go')at=e;if(r!=='wait')break}if(at!=null)go++;if(at!==d.g[k])bad++});
for(let i=250;i<d.b.c.length-1;i++){const r=rejects(d.b,d.A,i,d.s,(d.b.c[i]-d.tr[i])*d.s);m++;if(r)rj++;if(r!==d.rj[i])mb++}}
console.log('breaks checked',n,'retests',go,'different',bad,'| candles for a failed break',m,'found',rj,'different',mb)"""%(os.path.abspath('../../bot/week.mjs'),f+'.json')
open(f+'.mjs','w').write(js); r=subprocess.run(['node',f+'.mjs'],capture_output=True,text=True); print(r.stdout,r.stderr[:800])
