# bot/week.mjs against engine.py: the same signals and facts on the 1,000 candles the server reads, and the server's window against the whole history.
import engine as E, numpy as np, json, subprocess, sys, os
from pool import RULES
out={}; miss=tot=0; bad=0
for c in ('BTC','SOL','DOGE','PEPE','WAVES','AXS'):
    a=E.load(c); a=a[:int(len(a)//16*16)]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); sg,A,F=E.signals(b,tf); K=1000; w={k:b[k][-K:].tolist() for k in('t','o','h','l','c','v','tb')}
        out[f'{c}-{tf}']=dict(b=w,sig={r:sg[r][-K:][400:].tolist() for r in RULES[:-1]},A=A[-K:][400:].tolist(),F={k:[None if x!=x else x for x in F[k][-K:][400:].tolist()] for k in F})
json.dump(out,open(E.D+'parity.json','w'))
js='''import {signals,RULES} from '%s';import {readFileSync} from 'node:fs';const D=JSON.parse(readFileSync('%s'));let tot=0,diff=0,worst={};
for(const [k,x] of Object.entries(D)){const b=Object.fromEntries(Object.entries(x.b).map(([a,v])=>[a,Float64Array.from(v)])),r=signals(b);for(const u of RULES)x.sig[u].forEach((v,i)=>{const w=r.sig[u][i+400];if(v||w){tot++;if(v!==w){diff++;(worst['sig '+u]??=[]).push(k)}}});
const M={ext:'f_ext',trend:'f_trend',roc:'f_roc',body:'f_body',flow:'f_flow',adx:'f_adx',relvol:'f_relvol',lively:'f_lively',width:'f_width'};for(let i=0;i<600;i+=7){const f=r.F(i+400,1);for(const [p,q] of Object.entries(M)){const e=Math.abs(f[q]-x.F[p][i]);if(e>(worst[p]?.e??1e-9))worst[p]={e,k}}}}
console.log('signals',tot,'different',diff,worst);'''%(os.path.abspath('../../bot/week.mjs'),E.D+'parity.json')
open(E.D+'parity.mjs','w').write(js); r=subprocess.run(['node',E.D+'parity.mjs'],capture_output=True,text=True); print(r.stdout, r.stderr[-300:])
