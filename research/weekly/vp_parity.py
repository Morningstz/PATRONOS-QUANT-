# The bot's profile() against vp.py on real signals.
import engine as E, numpy as np, json, subprocess, os
from vp import one_sig
out=[]
for c in('BTC','SOL'):
    a=E.load(c)[-60000:]
    for tf in(15,60):
        b=E.bars(a,tf); i=np.arange(400,len(b['c']),37); s=np.where(i%2,1,-1).astype(np.int8); v=one_sig(i,s,b['h'],b['l'],b['v'],192,24); out.append(dict(b={k:b[k].tolist() for k in('h','l','v')},i=i.tolist(),s=s.tolist(),v=v.tolist()))
json.dump(out,open(E.D+'vpp.json','w'))
js="import {profile} from '%s';import {readFileSync} from 'node:fs';let n=0,bad=0;for(const d of JSON.parse(readFileSync('%s')))d.i.forEach((i,k)=>{const r=profile(d.b,i,d.s[k]),v=d.v[k];n++;if(Math.abs(r.poc/v[0]-1)>1e-9||Math.abs(r.pos-v[1])>1e-9||Math.abs(r.climb-v[3])>1e-9)bad++});console.log('profiles',n,'different',bad)"%(os.path.abspath('../../bot/week.mjs'),E.D+'vpp.json')
open(E.D+'vpp.mjs','w').write(js); print(subprocess.run(['node',E.D+'vpp.mjs'],capture_output=True,text=True))
