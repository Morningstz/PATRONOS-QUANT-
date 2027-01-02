# The bot's fakes() (bot/week.mjs), each candle seen with the 400 candles up to it, against setups() in fakeout.py, on every 4h candle of the eight coins.
import engine as E, fakeout as F, numpy as np, pandas as pd, json, subprocess, os
from concurrent.futures import ThreadPoolExecutor
def one(c):
    a=E.load(c); b=E.bars(a,240); A=E.atr(b); nx=b['nx'].astype(np.int64); Q=F.levels(b['h'],b['l'],b['v'],96); z=np.zeros(len(A)); d=dict(b={k:b[k].tolist() for k in('t','o','h','l','c','v')},A=A.tolist(),r=[])
    for s in(1,-1):
        q=(Q[:,0],Q[:,1],Q[:,2]) if s>0 else(-Q[:,2],-Q[:,1],-Q[:,0])
        for W in(0,12):
            R=F.setups(*F.flip(b,s),A,q[0].copy(),q[1].copy(),q[2].copy(),z,nx,a[:,0].astype(float),*F.flip(dict(o=a[:,1],h=a[:,2],l=a[:,3],c=a[:,4]),s),s>0,W,2,2,0,0.,E.COST)
            d['r'].append([s,W,[int(np.searchsorted(nx,np.searchsorted(a[:,0],x[0]))) for x in R]])
    f=E.D+f'fkp-{c}'; json.dump(d,open(f+'.json','w'))
    js="""import {fakes} from '%s';import {readFileSync} from 'node:fs';const d=JSON.parse(readFileSync('%s')),n=d.b.c.length,o=[],F=[];
for(const [s,W,l] of d.r){const S=new Set(l);let both=0,more=0,less=0;const f=[];for(let e=400;e<n-1;e++){const q=Object.fromEntries(Object.keys(d.b).map(k=>[k,d.b[k].slice(e-399,e+1)])),x=fakes(q,d.A.slice(e-399,e+1),s,W).some(y=>y.i===399);if(x)f.push(e);if(x&&S.has(e))both++;else if(x)more++;else if(S.has(e))less++}o.push([both,more,less]);F.push([s,W,f])}console.error(JSON.stringify(F));console.log(JSON.stringify(o))"""%(os.path.abspath('../../bot/week.mjs'),f+'.json')
    open(f+'.mjs','w').write(js); r=subprocess.run(['node',f+'.mjs'],capture_output=True,text=True); os.remove(f+'.json'); os.remove(f+'.mjs'); 
    if not r.stdout: return r.stderr[:500]
    T=[]; em=E.ema(b['c'],200)
    for s,W,l in json.loads(r.stderr):   # the bot's own moments as trades with its own stop and target, for fakeout_own.py
        P=F.flip(dict(o=a[:,1],h=a[:,2],l=a[:,3],c=a[:,4]),s)
        for e in l:
            j=nx[e]; p=P[0][j]; x=F.walk(j,p,p-max(3*A[e],abs(p)*.0015),p+4*max(3*A[e],abs(p)*.0015),a[:,0].astype(float),*P,s>0,E.COST); T.append((c,float(s),W,x[0],x[1],x[2],x[3],abs(p),s*(b['c'][e]-em[e])>0))
    pd.DataFrame(T,columns=['c','s','W','t0','t1','sf','R','e','trend']).to_pickle(f+'.pkl'); return json.loads(r.stdout)
with ThreadPoolExecutor(4) as ex: R=list(ex.map(one,F.EIGHT))
print(R[0] if isinstance(R[0],str) else dict(zip(['long close back','long retest','short close back','short retest'],np.array(R).sum(0).tolist())),'[same, only bot, only research]')
