# The bot's outside() against balance_pool.py's hold96 >= 1 on real candles.
import engine as E, numpy as np, json, subprocess, os
from balance_pool import feat
out=[]
for c in('BNB','DOGE','ADA','LINK'):
    a=E.load(c)[-60000:]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); A=E.atr(b); i=np.arange(200,len(b['c']),37); s=np.where(i%2,1.,-1.); f=feat(i,s,b['h'],b['l'],b['c'],b['v'],A,96); out.append(dict(b={k:b[k].tolist() for k in('h','l','c','v')},i=i.tolist(),s=s.tolist(),v=(f[:,0]>=1).tolist()))
json.dump(out,open(E.D+'vap.json','w'))
js="import {outside} from '%s';import {readFileSync} from 'node:fs';let n=0,bad=0,y=0;for(const d of JSON.parse(readFileSync('%s')))d.i.forEach((i,k)=>{const r=outside(d.b,i,d.s[k]);n++;y+=r;if(r!==d.v[k])bad++});console.log('checked',n,'outside',y,'different',bad)"%(os.path.abspath('../../bot/week.mjs'),E.D+'vap.json')
open(E.D+'vap.mjs','w').write(js); print(subprocess.run(['node',E.D+'vap.mjs'],capture_output=True,text=True))
