# The bot's boxes() (bot/spec.mjs) against boxes_pool.py's state() and gap() on real candles.
# (run as its own script: python3 boxes_parity.py)
import engine as E, numpy as np, json, subprocess, os
from boxes_pool import state, gap
out=[]
for c in('BNB','DOGE','ADA','LINK'):
    a=E.load(c)[-120000:]
    for tf in(15,30,60,240):
        b=E.bars(a,tf); A=np.nan_to_num(E.atr(b)); n=len(b['c'])
        for s in(1,-1):
            H,L,C=(b['h'],b['l'],b['c']) if s>0 else(-b['l'],-b['h'],-b['c']); si,sb,sl=state(H,L,C); i=np.arange(min(700,n//2),n,7); g=gap(i,si,H,L,A); age=np.where(si[i]>=0,i-si[i],9999)
            out.append(dict(h=b['h'].tolist(),l=b['l'].tolist(),c=b['c'].tolist(),A=A.tolist(),i=i.tolist(),s=s,w=(age<=96).tolist(),brk=(sb[i]>0).tolist(),g=(g>0).tolist(),lo=np.nan_to_num(sl[i]*s).tolist()))
f=E.D+'boxp'; json.dump(out,open(f+'.json','w'))
js="import {boxes} from '%s';import {readFileSync} from 'node:fs';let n=0,bad=0,y=0;for(const d of JSON.parse(readFileSync('%s'))){const h=d.h.map((x,k)=>({h:x,l:d.l[k],c:d.c[k]}));d.i.forEach((i,k)=>{const r=boxes(h,i,d.s,d.A),m=d.w[k];n++;if(r&&r.brk&&r.gap)y++;if(!!r!==m||m&&(r.brk!==d.brk[k]||r.gap!==d.g[k]||Math.abs(r.lo-d.lo[k])>1e-9*Math.abs(r.lo)))bad++})}console.log('checked',n,'all three',y,'different',bad)"%(os.path.abspath('../../bot/spec.mjs'),f+'.json')
open(f+'.mjs','w').write(js); print(subprocess.run(['node',f+'.mjs'],capture_output=True,text=True))
