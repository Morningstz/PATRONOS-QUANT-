/* Read-only window for cine/trade.js: prices, positions and closed trades as this desk shows them. */
try{ window.__cnDesk={ sym:()=>cSym(), tsym:()=>TD.sym, tf:()=>CH.tf, ms:tf=>TFMS[tf], bars:(s,tf)=>chartBars(s,tf), px:s=>{ const m=mOf(s); return m?m.price:0; },
  paper:()=>positions.filter(p=>M[p.sym]&&M[p.sym].price).map(p=>({s:p.sym,dir:p.dir,entry:p.entry,sl:p.sl,tp:p.tp,px:M[p.sym].price,pnl:pnlOf(p)})),
  live:()=>exLivePos().map(p=>{ const l=exLivePnl(p), st=r=>+((p.stops||[]).find(x=>r.test(x.type||''))||{}).trigger; return {s:p.symbol.replace(/USDT$/,''),dir:p.amt>0?1:-1,entry:+p.entry,sl:st(/^STOP/),tp:st(/^TAKE/),px:+l.px,pnl:+l.pnl}; }),
  closed:()=>REC[acctNow()].filter(r=>r.src==='live'&&r.strat!=='Quant sleeve').map(r=>({id:r.t+r.sym+r.entry,sym:r.sym,t:r.t,pnl:r.pnl})), follow:s=>followPos(s,false), pfmt, sgn }; }catch(e){}
