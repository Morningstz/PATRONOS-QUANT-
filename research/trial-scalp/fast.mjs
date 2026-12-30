import { readFileSync } from 'node:fs';
const D = new URL('../data/', import.meta.url).pathname;
for (const s of ['BTC','ETH','SOL','XRP']) { const b=readFileSync(D+s+'-1m.bin'), f=new Float64Array(b.buffer,b.byteOffset,b.length/8), T0=f[f.length-6]-4*365*864e5, c=[],mv=[]; for(let i=0;i<f.length;i+=6) if(f[i]>=T0){c.push(f[i+4]);mv.push(Math.abs(f[i+4]/f[i+1]-1)*1e4);}
  mv.sort((a,b)=>a-b); const out=[];
  for (const [L,H] of [[1,1],[5,5],[15,15],[60,60]]) for (const k of [2,3]) { let sd=0,n=0,g=0,w=0,next=0; const a=1/1000; for(let i=L;i+H<c.length;i++){ const r=c[i]/c[i-L]-1; if(i>5000&&i>=next&&Math.abs(r)>k*Math.sqrt(sd)){ const x=-Math.sign(r)*(c[i+H]/c[i]-1)*1e4; g+=x;n++;if(x>0)w++;next=i+H; } sd+=(r*r-sd)*a; } out.push(`${L}m k${k}: ${(n/1461).toFixed(0)}/day ${(g/n).toFixed(2)}bp win ${(100*w/n).toFixed(0)}%`); }
  console.log(s,'median 1m move bp',mv[mv.length>>1].toFixed(1),out.join(' | ')); }
