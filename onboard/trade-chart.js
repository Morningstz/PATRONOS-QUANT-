
/* ---------- The chart of one closed trade: where it opened, where it closed, stop, target, prices and times ----------
   Draws any trade with candles (own Binance trades, the paper record, saved charts). A stop or target far from the trade is named at the
   edge instead of squeezing the candles flat. Tap or hover reads one candle. */
const tradeChart=(()=>{ const T=(id,en)=>window.__obT?window.__obT(id,en):en, two=x=>String(x).padStart(2,'0'), hm=t=>{ const d=new Date(t); return two(d.getHours())+':'+two(d.getMinutes()); }, dm=t=>{ const d=new Date(t); return d.getDate()+'/'+(d.getMonth()+1); };
const nice=x=>{ const p=10**Math.floor(Math.log10(x)), n=x/p; return (n<1.5?1:n<3.5?2:n<7.5?5:10)*p; };
/* x: {c:[{t,o,h,l,c}],ms,tf,dir,entry,exit,sl,tp,openT,closeT,pnl,spot}; at: the candle under the finger. */
function draw(cv,x,at){ const dpr=Math.min(3,devicePixelRatio||1), W=cv.clientWidth||600, H=cv.clientHeight||340; cv.width=W*dpr; cv.height=H*dpr; const g=cv.getContext('2d'); g.setTransform(dpr,0,0,dpr,0,0);
  const css=getComputedStyle(cv), col=n=>css.getPropertyValue(n).trim()||'#888', bg=col('--paper'), ink=col('--ink'), up=col('--up'), dn=col('--down'), mu=col('--muted'), am=col('--amber'), rule=col('--rule'), cs=x.c, n=cs.length, won=x.pnl>=0, res=won?up:dn;
  const font=(w,s)=>{ g.font=`${w} ${s}px "Schibsted Grotesk",system-ui,sans-serif`; }, L=4, T0=22, B=24; font(600,11); const R=Math.ceil(Math.max(...[x.entry,x.exit,x.sl,x.tp].filter(Boolean).map(v=>g.measureText(pfmt(v)).width)))+14; cv._r=R;
  let lo=Math.min(...cs.map(c=>c.l),x.entry,x.exit), hi=Math.max(...cs.map(c=>c.h),x.entry,x.exit); const span=hi-lo||hi*.001, near=v=>v&&v>lo-span*.6&&v<hi+span*.6, slIn=near(x.sl), tpIn=near(x.tp); for(const v of [slIn&&x.sl,tpIn&&x.tp]) if(v){ lo=Math.min(lo,v); hi=Math.max(hi,v); }
  const top=T0+38, bot=H-B-38, cw=(W-L-R)/n, X=i=>L+cw*(i+.5), Y=v=>top+(hi-v)/(hi-lo)*(bot-top), iT=t=>Math.max(0,Math.min(n-1,Math.floor((t-cs[0].t)/x.ms))), pr=W-R;
  g.fillStyle=bg; g.fillRect(0,0,W,H); const i0=x.openT?iT(x.openT):null, i1=iT(x.closeT), y0=Y(x.entry), y1=Y(x.exit), rnd=(a,b,w,h,r)=>{ g.beginPath(); g.roundRect(a,b,w,h,r); };
  // grid and the time the position was open
  const st=nice((hi-lo)/4), ticks=[]; for(let v=Math.ceil(lo/st)*st;v<=hi;v+=st) ticks.push(v); g.strokeStyle=rule; g.lineWidth=1; for(const v of ticks){ g.beginPath(); g.moveTo(L,Y(v)); g.lineTo(pr,Y(v)); g.stroke(); }
  if(i0!=null){ g.globalAlpha=.13; g.fillStyle=res; g.fillRect(X(i0),Math.min(y0,y1),Math.max(2,X(i1)-X(i0)),Math.max(2,Math.abs(y1-y0))); g.globalAlpha=1; }
  g.setLineDash([3,3]); g.strokeStyle=mu; for(const i of [i0,i1]) if(i!=null){ g.beginPath(); g.moveTo(X(i),T0); g.lineTo(X(i),H-B); g.stroke(); } g.setLineDash([]);
  cs.forEach((c,i)=>{ const cl=c.c>=c.o?up:dn; g.globalAlpha=(i0==null||i>=i0)&&i<=i1?1:.45; g.strokeStyle=g.fillStyle=cl; g.lineWidth=1; g.beginPath(); g.moveTo(X(i),Y(c.h)); g.lineTo(X(i),Y(c.l)); g.stroke(); const a=Y(Math.max(c.o,c.c)), b=Y(Math.min(c.o,c.c)), w=Math.max(1,cw*.68); g.fillRect(X(i)-w/2,a,w,Math.max(1,b-a)); }); g.globalAlpha=1;
  // price tags on the right; a tag never covers another one
  const used=[], tags=l=>{ l.sort((a,b)=>b[0]-a[0]); const ys=l.map(([v])=>Y(v)); for(let k=1;k<ys.length;k++) if(ys[k]-ys[k-1]<18){ const m=(ys[k]+ys[k-1])/2; ys[k-1]=m-9; ys[k]=m+9; for(let q=k-1;q>0&&ys[q]-ys[q-1]<18;q--) ys[q-1]=ys[q]-18; }
    l.forEach(([v,c2],k)=>{ const y=ys[k]; used.push(y); g.fillStyle=c2; rnd(pr+2,y-8.5,R-3,17,3); g.fill(); g.fillStyle=bg; g.textAlign='center'; font(600,11); g.fillText(pfmt(v),pr+R/2,y+4); }); };
  const hl=(v,c2,d,from)=>{ g.strokeStyle=c2; g.lineWidth=1.3; g.setLineDash(d); g.beginPath(); g.moveTo(from,Y(v)); g.lineTo(pr,Y(v)); g.stroke(); g.setLineDash([]); };
  if(slIn) hl(x.sl,dn,[6,4],L); if(tpIn) hl(x.tp,up,[6,4],L); hl(x.entry,am,[],i0!=null?X(i0):L); hl(x.exit,res,[2,3],X(i1));
  if(i0!=null){ g.strokeStyle=res; g.lineWidth=2; g.beginPath(); g.moveTo(X(i0),y0); g.lineTo(X(i1),y1); g.stroke(); }
  // where it opened and closed: a numbered dot with the price beside it
  const boxes=[], dot=(i,y,c2,t)=>{ g.fillStyle=c2; g.strokeStyle=bg; g.lineWidth=2; g.beginPath(); g.arc(X(i),y,8,0,7); g.fill(); g.stroke(); g.fillStyle=bg; g.textAlign='center'; font(700,11); g.fillText(t,X(i),y+4); };
  const pill=(i,y,above,c2,a,b)=>{ font(700,12); const wb=g.measureText(b).width; font(600,11); const w=Math.max(wb,g.measureText(a).width)+16, h=34, px=Math.max(L,Math.min(pr-w,X(i)-w/2)), py=Math.max(T0,Math.min(H-B-h,above?y-h-13:y+13)); g.fillStyle=bg; g.strokeStyle=c2; g.lineWidth=1.5; rnd(px,py,w,h,5); g.fill(); g.stroke(); g.textAlign='left'; g.fillStyle=c2; font(600,11); g.fillText(a,px+8,py+14); g.fillStyle=ink; font(700,12); g.fillText(b,px+8,py+28); boxes.push([px,py,w,h]); };
  const eUp=x.entry>x.exit||(x.entry===x.exit&&x.dir>0), side=x.spot?T('Beli','Buy'):x.dir>0?T('Buka Long','Open Long'):T('Buka Short','Open Short');
  if(i0!=null) pill(i0,y0,eUp,am,side,pfmt(x.entry)); pill(i1,y1,!eUp,res,T('Tutup','Close')+' '+(x.pnl!=null?sgn(x.pnl):''),pfmt(x.exit)); if(i0!=null) dot(i0,y0,am,'1'); dot(i1,y1,res,i0!=null?'2':'×');
  const name=(v,c2,t)=>{ font(600,11); const w=g.measureText(t).width+8, y=Y(v)-4, hit=a=>boxes.some(b=>a<b[0]+b[2]&&a+w>b[0]&&y-12<b[1]+b[3]&&y+3>b[1]), px=[L,pr-w,(L+pr-w)/2].find(a=>!hit(a)); if(px==null) return; g.fillStyle=bg; g.globalAlpha=.8; g.fillRect(px,y-10,w,13); g.globalAlpha=1; g.fillStyle=c2; g.textAlign='left'; g.fillText(t,px+4,y); };
  if(slIn) name(x.sl,dn,'Stop loss'); if(tpIn) name(x.tp,up,'Take profit');
  tags([[x.exit,res],[x.entry,am],slIn&&[x.sl,dn],tpIn&&[x.tp,up]].filter(Boolean)); g.fillStyle=mu; g.textAlign='center'; font(500,11); for(const v of ticks) if(!used.some(u=>Math.abs(u-Y(v))<15)) g.fillText(pfmt(v),pr+R/2,Y(v)+4);
  // a stop or target outside the picture
  const far=[[!slIn&&x.sl,dn,'Stop loss'],[!tpIn&&x.tp,up,'Take profit']].filter(f=>f[0]); for(const above of [true,false]) far.filter(f=>f[0]>hi===above).forEach(([v,c2,t],k)=>{ font(600,11); g.textAlign='left'; g.fillStyle=c2; g.fillText(`${above?'↑':'↓'} ${t} ${pfmt(v)}`,L+4,above?T0+12+k*14:H-B-6-k*14); });
  // times
  g.strokeStyle=rule; g.beginPath(); g.moveTo(0,H-B); g.lineTo(W,H-B); g.stroke(); font(600,11); const day=x.openT&&dm(x.openT)!==dm(x.closeT), lb=t=>(day?dm(t)+' ':'')+hm(t), ts=i0!=null?[[i0,'1',x.openT],[i1,'2',x.closeT]]:[[i1,'×',x.closeT]], ws=ts.map(z=>g.measureText(lb(z[2])).width), px=ts.map((z,k)=>Math.max(L+ws[k]/2,Math.min(pr-ws[k]/2,X(z[0])))); if(px.length>1&&px[1]-px[0]<(ws[0]+ws[1])/2+12){ const m=(px[0]+px[1])/2, d=(ws[0]+ws[1])/4+6; px[0]=Math.max(L+ws[0]/2,m-d); px[1]=px[0]+(ws[0]+ws[1])/2+12; if(px[1]+ws[1]/2>W){ const o=px[1]+ws[1]/2-W; px[0]-=o; px[1]-=o; } }
  g.textAlign='center'; g.fillStyle=ink; ts.forEach((z,k)=>g.fillText(lb(z[2]),px[k],H-8));
  // header: the trade, or the candle under the finger
  g.textAlign='left'; g.fillStyle=mu; font(500,11); const c=at!=null&&cs[at]; if(c){ g.strokeStyle=ink; g.lineWidth=1; g.beginPath(); g.moveTo(X(at),T0); g.lineTo(X(at),H-B); g.stroke(); g.fillStyle=ink; g.fillText(`${dm(c.t)} ${hm(c.t)}  ${T('buka','O')} ${pfmt(c.o)}  ${T('tinggi','H')} ${pfmt(c.h)}  ${T('rendah','L')} ${pfmt(c.l)}  ${T('tutup','C')} ${pfmt(c.c)}`,L+2,14,W-8); } else g.fillText(`${x.sym}USDT · ${x.tf} · ${T('sentuh untuk baca harga','touch to read prices')}`,L+2,14); }
function live(cv,x){ draw(cv,x); const f=e=>{ const r=cv.getBoundingClientRect(), n=x.c.length; const pr=r.width-(cv._r||60); draw(cv,x,Math.max(0,Math.min(n-1,Math.floor((e.clientX-r.left-4)/((pr-4)/n))))); }; cv.onpointerdown=f; cv.onpointermove=f; cv.onpointerleave=cv.onpointercancel=()=>draw(cv,x); }
/* The most the position was up and down while open. Only candles that lie fully inside the trade count: the rest of the closing candle came later. */
function range(x,qty){ if(!x.openT||!(qty>0)) return null; const l=x.c.filter(c=>c.t>=x.openT&&c.t+x.ms<=x.closeT); const hi=Math.max(...l.map(c=>c.h),x.entry,x.exit), lo=Math.min(...l.map(c=>c.l),x.entry,x.exit), good=x.dir>0?hi:lo, bad=x.dir>0?lo:hi, v=p=>(p-x.entry)*x.dir*qty; return {good,bad,best:v(good),worst:v(bad)}; }
/* Saved charts of the paper record use the same picture. */
const saved=(sh,r)=>{ const k=10**sh.dp; return {c:sh.c.map((a,i)=>({t:sh.t0+i*sh.ms,o:a[0]/k,h:a[1]/k,l:a[2]/k,c:a[3]/k})),ms:sh.ms,tf:sh.tf,sym:sh.sym,dir:sh.dir,entry:sh.entry,exit:sh.exit,sl:sh.sl,tp:sh.tp,openT:sh.openT<sh.closeT?sh.openT:null,closeT:sh.closeT,pnl:r?r.pnl:null}; };
return {draw,live,range,saved}; })();
shotDraw=(cv,sh,r)=>tradeChart.live(cv,tradeChart.saved(sh,r));
