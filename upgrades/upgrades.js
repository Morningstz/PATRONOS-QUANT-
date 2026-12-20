/* Patronos upgrades (Dec 2026, from competitor research):
   1. Risk guard  — account protections like Freqtrade protections / Binance Portfolio Stop Loss: daily loss limit,
                    losing-streak stop, cooldown after a loss, max drawdown lock. Blocks new entries everywhere.
   2. Scale + TWAP — order algos in the Trade panel (Hyperliquid / Hyperdash style).
   3. Bots panel  — Grid and DCA bots (Pionex / 3Commas style): paper at live prices + backtest on Binance candles.
   4. Signals     — TradingView webhook (/api/signal) and Telegram setup.
   Runs after the desk script and only wraps its functions; desk code is not edited. */
(function upgrades(){
'use strict';
const B=BotEngine, $u=s=>document.querySelector(s), now=()=>Date.now();
const num=v=>{ const x=parseFloat(v); return isFinite(x)?x:0; };
const px=sym=>ptPx(String(sym).toUpperCase().endsWith('USDT')?sym:sym+'USDT');
const r6=x=>+(+x).toPrecision(6);
const midnight=()=>{ const d=new Date(); d.setHours(24,0,0,0); return d.getTime(); };
const dayStart=()=>{ const d=new Date(); d.setHours(0,0,0,0); return d.getTime(); };
const hm=t=>new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
const dur=ms=>{ const m=Math.round(ms/6e4); return m<60?m+'m':m<1440?Math.floor(m/60)+'h '+(m%60)+'m':Math.floor(m/1440)+'d '+Math.floor(m%1440/60)+'h'; };

/* =============== 1. RISK GUARD =============== */
const RG=Object.assign({on:false,dayLoss:0,streak:0,cool:0,maxDD:0,capital:10000,since:0},store.get('riskGuard',{}));
const rgSave=()=>store.set('riskGuard',RG);
let rgCache=null, rgWas='';
function rgState(){
  if(rgCache&&now()-rgCache.at<1000) return rgCache.v;
  const list=(REC[acctNow()]||[]).filter(r=>r.t>=(RG.since||0)), d0=dayStart(), today=list.filter(r=>r.t>=d0);
  const dayPnl=today.reduce((a,r)=>a+(+r.pnl||0),0);
  let streak=0; for(const r of today){ if(r.pnl<0) streak++; else break; }   // REC is newest first
  const last=list[0], lastLoss=last&&last.pnl<0?last.t:null;
  let eq=RG.capital, peak=RG.capital, dd=0; for(let i=list.length-1;i>=0;i--){ eq+=+list[i].pnl||0; peak=Math.max(peak,eq); } dd=peak>0?Math.max(0,(peak-eq)/peak*100):0;
  let why='', until=null;
  if(RG.on){
    if(RG.maxDD>0&&dd>=RG.maxDD){ why=`drawdown ${dd.toFixed(1)}% from the equity peak (limit ${RG.maxDD}%)`; until='reset'; }
    else if(RG.dayLoss>0&&dayPnl<=-RG.dayLoss){ why=`lost ${usd(-dayPnl)} today (limit ${usd(RG.dayLoss)})`; until=midnight(); }
    else if(RG.streak>0&&streak>=RG.streak){ why=`${streak} losing trades in a row today (limit ${RG.streak})`; until=midnight(); }
    else if(RG.cool>0&&lastLoss&&now()-lastLoss<RG.cool*6e4){ why=`cooling down after a loss (${RG.cool} min)`; until=lastLoss+RG.cool*6e4; }
  }
  const v={locked:!!why,why,until,dayPnl,streak,dd,eq,peak,n:list.length,today:today.length};
  rgCache={at:now(),v}; return v;
}
function rgBlock(){ const s=rgState(); return s.locked?`Risk guard: ${s.why}${s.until==='reset'?' — reset it in Bots → Risk guard':' until '+hm(s.until)}`:''; }
window.rgBlock=rgBlock;
// wrap the desk's entry gates: Strategy autopilot, manual Trade panel
if(typeof canOpen==='function'){ const o=canOpen; canOpen=function(s,d){ return o(s,d)&&!rgState().locked; }; }
if(typeof whyBlocked==='function'){ const o=whyBlocked; whyBlocked=function(s,d){ const b=rgBlock(); return b||o(s,d); }; }
if(typeof tdSubmit==='function'){ const o=tdSubmit; tdSubmit=function(side){ const b=rgBlock(); if(b&&!(TD.m==='futures'&&$u('#tdRo').checked)&&!(TD.m==='spot'&&side==='SELL')){ $u('#tdMsg').textContent=b+'. Closing and reduce-only orders still work.'; return; } return o(side); }; }
function rgWatch(){ const s=rgState(), k=s.locked?s.why:''; if(k&&k!==rgWas){ log('Risk guard locked new entries: '+s.why+'.','down'); toast('Risk guard: new entries paused ('+s.why+').'); } else if(!k&&rgWas) log('Risk guard: new entries allowed again.','up'); rgWas=k; rgPill(); }
function rgPill(){ const el=$u('#bxGuardPill'); if(!el) return; const s=rgState(); el.className='bx-pill '+(s.locked?'bx-lock':RG.on?'bx-ok':''); el.textContent=s.locked?'Risk guard: LOCKED':RG.on?'Risk guard: on':'Risk guard: off'; el.title=s.locked?rgBlock():''; }

/* =============== 2. SCALE + TWAP in the Trade panel =============== */
const TW={jobs:store.get('twap.v1',[]),busy:false};
const twSave=()=>store.set('twap.v1',TW.jobs.slice(-20));
(function tdExtend(){
  const seg=$u('#tdType'); if(!seg) return;
  seg.insertAdjacentHTML('beforeend','<button data-t="SCALE" title="A ladder of limit orders between two prices">Scale</button><button data-t="TWAP" title="Split the order into equal market slices over time">TWAP</button>');
  $u('#tdPriceF').insertAdjacentHTML('afterend',`
  <div id="tdScaleF" class="tdalgo" hidden>
    <div class="bx2"><label class="tdf"><span>From price</span><span class="tdin"><input id="tdScA" type="number" step="any" inputmode="decimal"><i>USDT</i></span></label>
    <label class="tdf"><span>To price</span><span class="tdin"><input id="tdScB" type="number" step="any" inputmode="decimal"><i>USDT</i></span></label></div>
    <div class="bx2"><label class="tdf"><span>Orders</span><input id="tdScN" class="tdnum" type="number" min="2" max="20" step="1" value="5"></label>
    <label class="tdf"><span>Size split</span><select id="tdScD" class="pmsel"><option value="even">Even</option><option value="low">More at the lower price</option><option value="high">More at the higher price</option></select></label></div>
  </div>
  <div id="tdTwapF" class="tdalgo" hidden>
    <div class="bx2"><label class="tdf"><span>Run for</span><span class="tdin"><input id="tdTwM" type="number" min="1" max="240" step="1" value="30"><i>min</i></span></label>
    <label class="tdf"><span>Slices</span><input id="tdTwN" class="tdnum" type="number" min="2" max="60" step="1" value="10"></label></div>
    <span class="cap">A market order every <b id="tdTwEvery">3m</b> while Patronos is open. Stops by itself if an order fails.</span>
  </div>`);
  $u('#tdMsg').insertAdjacentHTML('afterend','<div id="tdAlgoList" class="tdalgolist"></div>');
  const sa=$u('#tdScA'), sb=$u('#tdScB');
  ['#tdScA','#tdScB','#tdScN','#tdScD','#tdTwM','#tdTwN','#tdSize'].forEach(id=>$u(id).addEventListener('input',algoCost));
  const oR=tdRender; tdRender=function(){ oR(); const t=TD.type, sc=t==='SCALE', tw=t==='TWAP';
    $u('#tdScaleF').hidden=!sc; $u('#tdTwapF').hidden=!tw;
    if(sc||tw){ $u('#tdTpslF').hidden=true; $u('#tdTpslBox').hidden=true; }
    if(sc&&!sa.value&&tdPrice()){ const p=tdPrice(); sa.value=r6(p*.99); sb.value=r6(p*.97); }
    if(sc||tw) algoCost(); twList(); };
  const oQ=tdQty; tdQty=function(){ if(TD.type!=='SCALE') return oQ(); const v=+$u('#tdSize').value||0, a=num(sa.value), b=num(sb.value), p=(a&&b)?(a+b)/2:tdPrice(); return TD.unit==='coin'?{quantity:v,usd:v*p}:{sizeUsd:v,usd:v,coin:p?v/p:0}; };
  $u('#tdBuy').onclick=()=>TD.type==='SCALE'?scaleSubmit('BUY'):TD.type==='TWAP'?twapStart('BUY'):tdSubmit('BUY');
  $u('#tdSell').onclick=()=>TD.type==='SCALE'?scaleSubmit('SELL'):TD.type==='TWAP'?twapStart('SELL'):tdSubmit('SELL');
  $u('#tdAlgoList').addEventListener('click',e=>{ const id=e.target.dataset.twstop; if(!id) return; const j=TW.jobs.find(x=>x.id===+id); if(j&&j.status==='run'){ j.status='stopped'; j.msg='Stopped by you'; twSave(); log(`TWAP ${j.side} ${j.sym} stopped after ${j.done}/${j.slices} slices.`,'mut'); twList(); } });
  if(['SCALE','TWAP'].includes(TD.type)) tdRender();
})();
function scaleOrders(){
  const a=num($u('#tdScA').value), b=num($u('#tdScB').value), n=Math.round(num($u('#tdScN').value)), d=$u('#tdScD').value, q=tdQty();
  if(!(a>0&&b>0)||a===b) return {error:'Enter two different prices.'}; if(!(n>=2&&n<=20)) return {error:'Use 2 to 20 orders.'};
  const total=TD.unit==='coin'?q.quantity:q.sizeUsd; if(!(total>0)) return {error:'Enter a total size.'};
  const lo=Math.min(a,b), hi=Math.max(a,b), prices=[...Array(n)].map((_,i)=>r6(lo+(hi-lo)*i/(n-1)));   // ascending
  const w=prices.map((_,i)=>d==='even'?1:d==='low'?n-i:i+1), ws=w.reduce((x,y)=>x+y,0);
  return {orders:prices.map((p,i)=>({price:p,amt:total*w[i]/ws})),coin:TD.unit==='coin'};
}
function algoCost(){ const el=$u('#tdCost'); if(!el) return;
  if(TD.type==='SCALE'){ const s=scaleOrders(); if(s.error){ el.textContent=s.error; return; } const u=s.orders.map(o=>s.coin?o.amt*o.price:o.amt), avg=s.orders.reduce((a,o)=>a+o.price*(s.coin?o.amt:o.amt/o.price),0)/s.orders.reduce((a,o)=>a+(s.coin?o.amt:o.amt/o.price),0);
    el.textContent=`${s.orders.length} limit orders · ${usd(Math.min(...u))}–${usd(Math.max(...u))} each · average price if all fill ≈ ${pfmt(avg)}`+(Math.min(...u)<5?' · each order must be at least $5':''); }
  if(TD.type==='TWAP'){ const m=num($u('#tdTwM').value), n=Math.round(num($u('#tdTwN').value)), q=tdQty(); $u('#tdTwEvery').textContent=n>0?dur(m*6e4/n)||'<1m':'—';
    el.textContent=q.usd&&n>0?`${n} market orders of ≈ ${usd(q.usd/n)} over ${m} min`+(q.usd/n<5?' · each slice must be at least $5':''):''; } }
function algoBody(side){ const fut=TD.m==='futures', b={manual:true,market:TD.m,action:'order',symbol:TD.sym,side};
  if(fut) Object.assign(b,{leverage:tdBin()?'binance':S.exLev,marginType:tdBin()?'binance':S.exMargin,reduceOnly:$u('#tdRo').checked}); return b; }
function isEntry(side){ return TD.m==='futures'?!$u('#tdRo').checked:side==='BUY'; }
async function scaleSubmit(side){ const why=tdReady(); if(why){ $u('#tdMsg').textContent=why; return; }
  if(isEntry(side)){ const g=rgBlock(); if(g){ $u('#tdMsg').textContent=g+'.'; return; } }
  const s=scaleOrders(); if(s.error){ $u('#tdMsg').textContent=s.error; return; }
  const mk=tdPrice(), cross=s.orders.filter(o=>side==='BUY'?o.price>=mk:o.price<=mk).length, tag=TD.paper?'PAPER':exInfo&&!exInfo.testnet?'REAL MONEY':'TESTNET';
  const rows=s.orders.slice().sort((a,b)=>side==='BUY'?b.price-a.price:a.price-b.price).map((o,i)=>tdRow(`#${i+1} @ ${pfmt(o.price)}`,s.coin?`${r6(o.amt)} ${tdBase()}`:usd(o.amt))).join('');
  if(!(await confirmBox(`Scale ${side==='BUY'?'buy':'sell'} ${TD.sym} · ${tag}`,`<table style="width:100%">${rows}</table>${cross?`<p class="tddn">${cross} of these prices are already past the market (${pfmt(mk)}) and fill at once.</p>`:''}<p class="cap">${s.orders.length} separate limit orders. Each one is checked by the exchange on its own.</p>`,tag==='REAL MONEY'))){ $u('#tdMsg').textContent='Cancelled. Nothing was sent.'; return; }
  TD.busy=true; tdRender(); let ok=0, errs=[];
  for(const o of s.orders){ $u('#tdMsg').textContent=`Placing ${ok+errs.length+1}/${s.orders.length}…`;
    const body={...algoBody(side),type:'LIMIT',price:o.price,...(s.coin?{quantity:r6(o.amt)}:{sizeUsd:+o.amt.toFixed(2)})};
    try{ const r=await tdPost(body); if(r.ok&&r.j.ok!==false) ok++; else errs.push(`${pfmt(o.price)}: ${r.j.error||'rejected'}`); }catch(e){ errs.push(`${pfmt(o.price)}: could not reach the server`); } }
  TD.busy=false; const msg=`Scale ${side} ${TD.sym}: ${ok} of ${s.orders.length} limit orders placed${TD.paper?' · PAPER':''}.`;
  $u('#tdMsg').textContent=msg+(errs.length?' Failed: '+errs.slice(0,3).join(' · '):''); log(msg+(errs.length?` ${errs.length} failed.`:''),errs.length?'down':'up'); toast(msg); tdLoad(true); }
async function twapStart(side){ const why=tdReady(); if(why){ $u('#tdMsg').textContent=why; return; }
  if(isEntry(side)){ const g=rgBlock(); if(g){ $u('#tdMsg').textContent=g+'.'; return; } }
  const m=num($u('#tdTwM').value), n=Math.round(num($u('#tdTwN').value)), q=tdQty();
  if(!(m>=1&&m<=240)){ $u('#tdMsg').textContent='Run for 1 to 240 minutes.'; return; } if(!(n>=2&&n<=60)){ $u('#tdMsg').textContent='Use 2 to 60 slices.'; return; }
  if(!(q.usd>0)){ $u('#tdMsg').textContent='Enter a total size.'; return; }
  const tag=TD.paper?'PAPER':exInfo&&!exInfo.testnet?'REAL MONEY':'TESTNET', every=m*6e4/n;
  if(!(await confirmBox(`TWAP ${side==='BUY'?'buy':'sell'} ${TD.sym} · ${tag}`,`<table style="width:100%">${tdRow('Total',TD.unit==='coin'?`${q.quantity} ${tdBase()}`:usd(q.sizeUsd))}${tdRow('Slices',`${n} market orders`)}${tdRow('Every',dur(every)||'<1 min')}${tdRow('Ends ≈',hm(now()+every*(n-1)))}</table><p class="cap">Slices are sent only while Patronos is open in this browser. Closing it pauses the TWAP; it picks up again when you come back.</p>`,tag==='REAL MONEY'))){ $u('#tdMsg').textContent='Cancelled. Nothing was sent.'; return; }
  const body=algoBody(side), j={id:now(),sym:TD.sym,m:TD.m,paper:TD.paper,side,slices:n,every,done:0,next:now(),status:'run',msg:'',body,
    slice:TD.unit==='coin'?{quantity:r6(q.quantity/n)}:{sizeUsd:+(q.sizeUsd/n).toFixed(2)},entry:isEntry(side),filled:0,usd:0};
  TW.jobs.push(j); twSave(); log(`TWAP ${side} ${TD.sym} started: ${n} slices over ${m} min${TD.paper?' · PAPER':''}.`,'up'); $u('#tdMsg').textContent='TWAP started.'; twList(); twTick(); }
async function twTick(){ if(TW.busy) return; const j=TW.jobs.find(x=>x.status==='run'&&x.next<=now()); if(!j) return; TW.busy=true;
  try{ if(j.entry){ const g=rgBlock(); if(g){ j.status='paused'; j.msg=g; twSave(); log(`TWAP ${j.side} ${j.sym} paused: ${g}.`,'down'); return; } }
    if(!j.paper&&tdReady()){ j.status='paused'; j.msg=tdReady(); twSave(); return; }
    const b={...j.body,type:'MARKET',...j.slice}, r=j.paper?paperApi(b):await exPost(b);
    if(!r.ok||r.j.ok===false){ j.status='error'; j.msg=r.j.error||'Order rejected'; log(`TWAP ${j.side} ${j.sym} stopped at slice ${j.done+1}: ${j.msg}`,'down'); toast(`TWAP stopped: ${j.msg}`); }
    else { j.done++; const qx=+(r.j.quantity||r.j.executedQty||0), ap=+(r.j.avgPrice||0)||px(j.sym); j.filled+=qx; j.usd+=qx*ap; j.next=now()+j.every;
      if(j.done>=j.slices){ j.status='done'; j.msg=`Average ${pfmt(j.usd/(j.filled||1))}`; log(`TWAP ${j.side} ${j.sym} done: ${r6(j.filled)} at average ${pfmt(j.usd/(j.filled||1))}${j.paper?' · PAPER':''}.`,'up'); toast(`TWAP ${j.sym} done.`); } }
    twSave(); if(TD.visible) tdLoad(true); }
  catch(e){ j.status='error'; j.msg='Could not reach the server'; twSave(); }
  finally{ TW.busy=false; twList(); } }
function twList(){ const el=$u('#tdAlgoList'); if(!el) return; const list=TW.jobs.filter(j=>j.status==='run'||j.status==='paused'||now()-j.id<36e5).slice(-4).reverse();
  el.innerHTML=list.map(j=>`<div class="tdalgojob"><div><b class="${j.side==='BUY'?'tdup':'tddn'}">TWAP ${j.side==='BUY'?'buy':'sell'} ${esc(j.sym)}</b> <span class="cap">${j.paper?'paper':'Binance'} · ${j.done}/${j.slices}${j.status==='run'?` · next ${hm(Math.max(j.next,now()))}`:' · '+esc(j.status)}${j.msg?' · '+esc(j.msg):''}</span></div><div class="bxbar"><i style="width:${j.done/j.slices*100}%"></i></div>${j.status==='run'?`<button class="chip-s" data-twstop="${j.id}">Stop</button>`:''}</div>`).join(''); }

/* =============== 3. BOTS (Grid + DCA) =============== */
let BOTS=store.get('bots.v1',[]); const botSave=()=>store.set('bots.v1',BOTS);
const BX={view:store.get('bxView','grid'),bt:null,btBusy:false};
const fv=(id,d)=>{ const e=$u(id); return e?num(e.value):d; };
function symOpts(sel){ return SYMS.map(s=>`<option value="${s}"${s===sel?' selected':''}>${s}/USDT</option>`).join(''); }
function gridForm(){ const g=store.get('bxGrid',{sym:'BTC',n:20,inv:1000}); return `
  <div class="bxform">
    <div class="bx2"><label class="tdf"><span>Coin</span><select id="bgSym" class="pmsel">${symOpts(g.sym)}</select></label><label class="tdf"><span>Investment</span><span class="tdin"><input id="bgInv" type="number" min="10" step="any" value="${g.inv}"><i>USDT</i></span></label></div>
    <div class="bx2"><label class="tdf"><span>Lower price</span><span class="tdin"><input id="bgLo" type="number" step="any" value="${g.lo||''}"><i>USDT</i></span></label><label class="tdf"><span>Upper price</span><span class="tdin"><input id="bgHi" type="number" step="any" value="${g.hi||''}"><i>USDT</i></span></label></div>
    <div class="bx2"><label class="tdf"><span>Grids</span><input id="bgN" class="tdnum" type="number" min="2" max="150" step="1" value="${g.n}"></label><div class="tdf"><span>&nbsp;</span><button class="chip-s" id="bgAuto" type="button" title="Range from the last 7 days' low and high">Auto range (7 days)</button></div></div>
    <div class="bx2"><label class="tdf"><span>Stop loss (optional)</span><span class="tdin"><input id="bgStop" type="number" step="any" value="${g.stop||''}" placeholder="below lower"><i>USDT</i></span></label><label class="tdf"><span>Take profit (optional)</span><span class="tdin"><input id="bgTake" type="number" step="any" value="${g.take||''}" placeholder="above upper"><i>USDT</i></span></label></div>
    <div class="cap" id="bgInfo"></div>
    <div class="bxbtns"><button class="btn" data-bt="7">Backtest 7 days</button><button class="btn" data-bt="30">Backtest 30 days</button><button class="btn solid" id="bxStart">Start paper bot</button></div>
  </div>`; }
function dcaForm(){ const d=store.get('bxDca',{sym:'BTC',dir:1,base:20,so:20,maxSO:5,dev:1.5,ss:1.2,vs:1.5,tp:1.5,sl:0}); return `
  <div class="bxform">
    <div class="bx2"><label class="tdf"><span>Coin</span><select id="bdSym" class="pmsel">${symOpts(d.sym)}</select></label><div class="tdf"><span>Direction</span><div class="seg" id="bdDir"><button data-d="1" aria-pressed="${d.dir===1}">Long</button><button data-d="-1" aria-pressed="${d.dir===-1}">Short</button></div></div></div>
    <div class="bx2"><label class="tdf"><span>Base order</span><span class="tdin"><input id="bdBase" type="number" min="5" step="any" value="${d.base}"><i>USDT</i></span></label><label class="tdf"><span>Safety order</span><span class="tdin"><input id="bdSo" type="number" min="5" step="any" value="${d.so}"><i>USDT</i></span></label></div>
    <div class="bx2"><label class="tdf"><span>Max safety orders</span><input id="bdMax" class="tdnum" type="number" min="0" max="25" step="1" value="${d.maxSO}"></label><label class="tdf"><span>Price deviation</span><span class="tdin"><input id="bdDev" type="number" min="0.1" step="0.1" value="${d.dev}"><i>%</i></span></label></div>
    <div class="bx2"><label class="tdf"><span>Step scale</span><input id="bdSs" class="tdnum" type="number" min="0.5" max="3" step="0.05" value="${d.ss}"></label><label class="tdf"><span>Volume scale</span><input id="bdVs" class="tdnum" type="number" min="0.5" max="3" step="0.05" value="${d.vs}"></label></div>
    <div class="bx2"><label class="tdf"><span>Take profit (from average)</span><span class="tdin"><input id="bdTp" type="number" min="0.1" step="0.1" value="${d.tp}"><i>%</i></span></label><label class="tdf"><span>Stop loss (from start, optional)</span><span class="tdin"><input id="bdSl" type="number" min="0" step="0.5" value="${d.sl||''}" placeholder="off"><i>%</i></span></label></div>
    <div class="cap" id="bdInfo"></div>
    <div class="bxbtns"><button class="btn" data-bt="7">Backtest 7 days</button><button class="btn" data-bt="30">Backtest 30 days</button><button class="btn solid" id="bxStart">Start paper bot</button></div>
  </div>`; }
function gridCfg(){ const c={sym:$u('#bgSym').value,lo:fv('#bgLo'),hi:fv('#bgHi'),n:Math.round(fv('#bgN')),inv:fv('#bgInv'),stop:fv('#bgStop')||0,take:fv('#bgTake')||0}; store.set('bxGrid',c); return c; }
function dcaCfg(){ const dirB=$u('#bdDir [aria-pressed="true"]'); const c={sym:$u('#bdSym').value,dir:dirB?+dirB.dataset.d:1,base:fv('#bdBase'),so:fv('#bdSo'),maxSO:Math.round(fv('#bdMax')),dev:fv('#bdDev'),ss:fv('#bdSs'),vs:fv('#bdVs'),tp:fv('#bdTp'),sl:fv('#bdSl')||0}; store.set('bxDca',c); return c; }
function formInfo(){ if(BX.view==='grid'){ const c=gridCfg(), p=px(c.sym), e=B.gridCheck(c,p||null); if(e){ $u('#bgInfo').innerHTML=`<span class="tdwarn">${esc(e)}</span>`; return; } const y=B.gridYield(c);
    $u('#bgInfo').innerHTML=`Profit per grid after fees ${y.low.toFixed(2)}%–${y.high.toFixed(2)}% · ${usd(c.inv/c.n)} per grid · step ${pfmt((c.hi-c.lo)/c.n)}${p?` · price now ${pfmt(p)}`:''}`; }
  if(BX.view==='dca'){ const c=dcaCfg(), e=B.dcaCheck(c); if(e){ $u('#bdInfo').innerHTML=`<span class="tdwarn">${esc(e)}</span>`; return; } const pl=B.dcaPlan(c);
    $u('#bdInfo').innerHTML=`Needs up to <b>${usd(pl.maxCapital)}</b> if every safety order fills · last one ${pl.maxDev.toFixed(2)}% ${c.dir>0?'below':'above'} the start${c.sl?` · stop at ${c.sl}%`:''}`; } }
async function candles(sym,days){ if(onHost()||feed==='live'){ return await btPages(sym,'5m',Math.round(days*288)); }
  const d=M[sym]&&M[sym].data, cs=d&&(d['5m']||d['15m']); if(!cs||!cs.length) throw new Error('no data'); return cs.slice(-Math.round(days*288)); }
async function runBacktest(days){ if(BX.btBusy) return; const grid=BX.view==='grid', c=grid?gridCfg():dcaCfg(); BX.btBusy=true; const out=$u('#bxRes'); out.innerHTML='<div class="cap">Loading Binance candles…</div>';
  try{ const cs=await candles(c.sym,days), sample=!(onHost()||feed==='live'); let cfg=c;
    if(grid&&!(c.lo>0&&c.hi>c.lo)){ out.innerHTML='<div class="tdwarn">Set the lower and upper price first (or use Auto range).</div>'; return; }
    const r=B.backtest(grid?'grid':'dca',cfg,cs); BX.bt={...r,sym:c.sym,sample,daysAsked:days}; btRender(); }
  catch(e){ out.innerHTML='<div class="tddn">Could not load candles for the backtest. Try again.</div>'; }
  finally{ BX.btBusy=false; } }
function spark(curve,base){ if(!curve||curve.length<2) return ''; const mn=Math.min(...curve,base), mx=Math.max(...curve,base), W=320, H=54, y=v=>H-2-(v-mn)/((mx-mn)||1)*(H-4);
  const pts=curve.map((v,i)=>`${(i/(curve.length-1)*W).toFixed(1)},${y(v).toFixed(1)}`).join(' '), up=curve[curve.length-1]>=base;
  return `<svg class="bxspark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Equity during the test"><line x1="0" x2="${W}" y1="${y(base)}" y2="${y(base)}" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 3"/><polyline points="${pts}" fill="none" stroke="${up?'var(--up)':'var(--down)'}" stroke-width="1.6"/></svg>`; }
function btRender(){ const r=BX.bt, el=$u('#bxRes'); if(!el) return; if(!r){ el.innerHTML='<div class="cap">Run a backtest to see how these settings did on recent Binance candles.</div>'; return; }
  if(r.error){ el.innerHTML=`<div class="tdwarn">${esc(r.error)}</div>`; return; }
  const cls=v=>v>=0?'tdup':'tddn', beat=r.pnl-r.hold;
  el.innerHTML=`<div class="bxres"><div class="bxreshead"><b>${r.kind==='grid'?'Grid':'DCA'} · ${esc(r.sym)} · ${r.days.toFixed(1)} days</b>${r.sample?'<span class="cap">sample data (open on your Vercel app for the latest candles)</span>':''}</div>
    ${spark(r.curve,r.capital)}
    <div class="bxstats">
      <div><span>Result</span><b class="${cls(r.pnl)}">${sgn(r.pnl)} <small>(${r.pct>=0?'+':''}${r.pct.toFixed(2)}%)</small></b></div>
      <div><span>${r.kind==='grid'?'Grid profit':'Closed cycles'}</span><b>${r.kind==='grid'?sgn(r.realized):r.rounds}</b></div>
      <div><span>${r.kind==='grid'?'Round trips':'Win rate'}</span><b>${r.kind==='grid'?r.rounds:r.rounds?Math.round(r.wins/r.rounds*100)+'%':'—'}</b></div>
      <div><span>Max drawdown</span><b class="tddn">${r.maxDD.toFixed(2)}%</b></div>
      <div><span>${r.kind==='grid'?'Buy and hold':'Same move, no bot'}</span><b class="${cls(r.hold)}">${sgn(r.hold)}</b></div>
      <div><span>vs. holding</span><b class="${cls(beat)}">${sgn(beat)}</b></div>
      <div><span>${r.kind==='grid'?'Capital':'Max capital used'}</span><b>${usd(r.kind==='grid'?r.capital:r.maxUsed)}</b></div>
      <div><span>Yearly pace</span><b class="${cls(r.apr)}">${r.apr>=0?'+':''}${Math.abs(r.apr)>999?'>999':r.apr.toFixed(0)}%</b></div>
    </div>
    ${r.stopped?`<div class="tddn">${esc(r.stopped)}</div>`:''}
    <p class="fine">Fees 0.1% per fill. Candles are played low-then-high (or high-then-low), so fills inside one 5-minute candle are approximate. Past results do not promise future ones.</p></div>`; }
function botsList(){ const el=$u('#bxRun'); if(!el) return; const mine=BOTS.filter(b=>b.kind===BX.view);
  if(!mine.length){ el.innerHTML=`<div class="tdview-empty">No ${BX.view==='grid'?'grid':'DCA'} bots running. Backtest the settings, then start a paper bot.</div>`; return; }
  el.innerHTML=mine.map(b=>{ const s=b.s, p=px(b.sym)||s.last, cls=v=>v>=0?'tdup':'tddn';
    if(b.kind==='grid'){ const val=B.gridValue(s,p), pnl=val-s.c.inv, days=Math.max(1/24,(now()-b.t)/864e5);
      return `<div class="bxbot"><div class="bxbothead"><b>Grid · ${esc(b.sym)}/USDT</b><span class="cap">${pfmt(s.c.lo)}–${pfmt(s.c.hi)} · ${s.c.n} grids · ${dur(now()-b.t)}${s.done?' · stopped':''}</span><button class="chip-s" data-bstop="${b.id}">${s.done?'Remove':'Stop and sell'}</button></div>
        <div class="bxstats"><div><span>Total P&amp;L</span><b class="${cls(pnl)}">${sgn(pnl)}</b></div><div><span>Grid profit</span><b class="tdup">${sgn(s.gridProfit)}</b></div><div><span>Round trips</span><b>${s.rounds}</b></div><div><span>Yearly pace</span><b>${(s.gridProfit/s.c.inv*100/days*365).toFixed(0)}%</b></div><div><span>Holding</span><b>${r6(s.base)} ${esc(b.sym)}</b></div><div><span>Price</span><b>${pfmt(p)}${p<s.c.lo||p>s.c.hi?' <small class="tdwarn">out of range</small>':''}</b></div></div>${s.why?`<div class="cap">${esc(s.why)}</div>`:''}</div>`; }
    const inf=B.dcaInfo(s), un=B.dcaUnreal(s,p);
    return `<div class="bxbot"><div class="bxbothead"><b>DCA ${s.c.dir>0?'long':'short'} · ${esc(b.sym)}/USDT</b><span class="cap">base ${usd(s.c.base)} · ${s.c.maxSO} SO · TP ${s.c.tp}% · ${dur(now()-b.t)}${s.done?' · stopped':''}</span><button class="chip-s" data-bstop="${b.id}">${s.done?'Remove':'Stop and close'}</button></div>
      <div class="bxstats"><div><span>Realized</span><b class="${cls(s.profit)}">${sgn(s.profit)}</b></div><div><span>Open P&amp;L</span><b class="${cls(un)}">${sgn(un)}</b></div><div><span>Cycles</span><b>${s.cycles}</b></div><div><span>In cycle</span><b>${inf?`${usd(inf.cost)} · SO ${inf.k}/${s.c.maxSO}`:'waiting'}</b></div><div><span>Average → TP</span><b>${inf?`${pfmt(inf.avg)} → ${pfmt(inf.tp)}`:'—'}</b></div><div><span>Next SO</span><b>${inf&&inf.next?pfmt(inf.next):'—'}</b></div></div>${s.why?`<div class="cap">${esc(s.why)}</div>`:''}</div>`; }).join(''); }
function botStart(){ const g=rgBlock(); if(g){ toast(g); return; } const grid=BX.view==='grid', c=grid?gridCfg():dcaCfg(), p=px(c.sym);
  if(!p){ toast('No live price yet for '+c.sym+'.'); return; }
  if(BOTS.filter(b=>!b.s.done).length>=6){ toast('Up to 6 paper bots at once.'); return; }
  const s=grid?B.gridInit(c,p,now()):B.dcaInit(c,now()); if(s.error){ toast(s.error); formInfo(); return; }
  const b={id:now(),kind:grid?'grid':'dca',sym:c.sym,t:now(),s}; BOTS.push(b); botSave();
  log(`${grid?'Grid':'DCA'} bot started on ${c.sym} (paper)${grid?`: ${pfmt(c.lo)}–${pfmt(c.hi)}, ${c.n} grids, ${usd(c.inv)}`:`: ${c.dir>0?'long':'short'}, base ${usd(c.base)}, ${c.maxSO} safety orders`}.`,'up'); toast(`${grid?'Grid':'DCA'} paper bot started.`); botTick(); botsList(); }
function botStop(id){ const b=BOTS.find(x=>x.id===+id); if(!b) return; const s=b.s, p=px(b.sym)||s.last;
  if(!s.done){ if(b.kind==='grid'){ B.gridClose(s,p,'Stopped by you').forEach(e=>{ if(e.qty>0) botRec(b,{...e,why:'grid stopped, holdings sold'}); }); const pnl=B.gridValue(s,p)-s.c.inv; log(`Grid bot ${b.sym} stopped · total ${sgn(pnl)}.`,pnl>=0?'up':'down'); }
    else { const cy=s.cy; if(cy){ const ef=cy.qty*p*B.FEE, pnl=s.c.dir*(p*cy.qty-cy.cost)-cy.fees-ef; s.profit+=pnl; s.cy=null; botRec(b,{entry:cy.cost/cy.qty,exit:p,qty:cy.qty,pnl,why:'stopped by you'}); } s.done=true; s.why='Stopped by you'; log(`DCA bot ${b.sym} stopped · realized ${sgn(s.profit)}.`,s.profit>=0?'up':'down'); }
    botSave(); botsList(); return; }
  BOTS=BOTS.filter(x=>x!==b); botSave(); botsList(); }
function botRec(b,e,t){ try{ recTrade({...(t?{t}:{}),acct:'paper',strat:b.kind==='grid'?'Grid bot':'DCA bot',sleeve:'Bots',sym:b.sym,dir:b.kind==='grid'?1:b.s.c.dir,entry:e.entry,exit:e.exit,qty:e.qty,pnl:e.pnl,why:(e.why||(b.kind==='grid'?'grid round trip':'DCA take profit'))+(t?' (while the app was closed)':'')}); }catch(err){} }
let botDirty=false;
/* Grid/DCA paper bots keep going while the app is closed: on return, the missed Binance candles (1m up to 2 days,
   5m up to 30 days) are replayed through the same bot engine. Path inside a candle: open, nearer extreme, other extreme, close. */
let BSEEN=store.get('bots.seen',Date.now()), BHOLD=false;
async function botCatchUp(){ const from=BSEEN, gap=Date.now()-from, live=BOTS.filter(b=>!b.s.done);
  if(BHOLD||gap<120e3||!live.length||!onHost()){ BSEEN=Date.now(); store.set('bots.seen',BSEEN); return; }
  BHOLD=true; let n=0; const blocked=!!rgState().locked;
  try{ const iv=gap<=2*864e5?'1m':'5m', ms=iv==='1m'?6e4:3e5, days=Math.min(30,Math.max(1,Math.ceil(gap/864e5)));
    for(const sym of [...new Set(live.map(b=>b.sym))]){ const r=await fetch(`/api/klines?symbol=${String(sym).toUpperCase().replace(/USDT$/,'')}USDT&interval=${iv}&days=${days}`); if(!r.ok) throw new Error('candles '+r.status); const j=await r.json();
      for(const k of j.candles||[]){ if(k[0]+ms<=from) continue; const [t,o,h,l,c]=k;
        (c>=o?[o,l,h,c]:[o,h,l,c]).forEach((p,i)=>{ const tt=t+Math.round(ms*i/3);
          live.forEach(b=>{ const s=b.s; if(b.sym!==sym||s.done) return; const ev=b.kind==='grid'?B.gridStep(s,p,{noBuys:blocked}):B.dcaStep(s,p,{noStart:blocked,t:tt});
            ev.forEach(e=>{ if(e.type==='round'){ botRec(b,e,tt); n++; } if(e.type==='close'){ botRec(b,{...e,why:s.why},tt); n++; } }); }); }); } }
    BSEEN=Date.now(); store.set('bots.seen',BSEEN); botSave(); botsList();
    if(n) toast(`While the app was closed: your Grid/DCA paper bots closed ${n} trade${n>1?'s':''} at real prices. See Results.`);
  }catch(e){ log('Bot catch-up skipped: '+e.message,'mut'); }
  finally{ BHOLD=false; } }
function botTick(){ if(BHOLD) return; if(Date.now()-BSEEN>15e3){ BSEEN=Date.now(); store.set('bots.seen',BSEEN); } const blocked=!!rgState().locked;
  BOTS.forEach(b=>{ const s=b.s; if(s.done) return; const p=px(b.sym); if(!p) return;
    const ev=b.kind==='grid'?B.gridStep(s,p,{noBuys:blocked}):B.dcaStep(s,p,{noStart:blocked,t:now()});
    ev.forEach(e=>{ botDirty=true;
      if(e.type==='round'){ botRec(b,e); log(`${b.kind==='grid'?'Grid':'DCA'} ${b.sym}: ${b.kind==='grid'?'sold':'closed'} ${r6(e.qty)} @ ${pfmt(e.exit)} · ${sgn(e.pnl)} (paper)`,e.pnl>=0?'up':'down'); }
      if(e.type==='fill'&&b.kind==='dca') log(`DCA ${b.sym}: ${e.k?'safety order '+e.k:'base order'} ${usd(e.usd)} @ ${pfmt(e.price)} (paper)`,'mut');
      if(e.type==='close'){ botRec(b,{...e,why:s.why}); } if(e.type==='close') log(`Grid ${b.sym}: ${s.why}. Sold ${r6(e.qty)} @ ${pfmt(e.price)} (paper).`,'down'); }); });
  if(botDirty){ botSave(); botDirty=false; } }

/* =============== 4. SIGNALS (TradingView webhook + Telegram) =============== */
function sigView(){ const url=(onHost()?location.origin:'https://<your-patronos-app>.vercel.app')+'/api/signal';
  const ex=JSON.stringify({secret:'YOUR_SIGNAL_SECRET',symbol:'{{ticker}}',action:'{{strategy.order.action}}',slPct:1.5,tpPct:4,riskPct:0.5,id:'{{strategy.order.id}}'},null,2);
  return `<div class="bxsig">
    <div class="bxform">
      <div class="tdf"><span>Webhook URL (TradingView → Alert → Notifications → Webhook URL)</span><div class="bxcopy"><code id="bsUrl">${esc(url)}</code><button class="chip-s" data-copy="#bsUrl">Copy</button></div></div>
      <div class="tdf"><span>Alert message (JSON)</span><div class="bxcopy"><pre id="bsMsg">${esc(ex)}</pre><button class="chip-s" data-copy="#bsMsg">Copy</button></div></div>
      <div class="cap" id="bsStat">${onHost()?'Checking your server…':'Status shows on your Vercel app.'}</div>
    </div>
    <div class="bxform"><b>Set up (free)</b><ol class="bxsteps">
      <li>Vercel → Settings → Environment Variables: add <code>SIGNAL_SECRET</code> (a long random text), then redeploy.</li>
      <li>Paste the URL and message above into a TradingView alert. Use <code>action</code> buy, sell or close; <code>sl</code>/<code>tp</code> prices or <code>slPct</code>/<code>tpPct</code>; size by <code>riskPct</code>, <code>marginUsd</code>, <code>sizeUsd</code> or <code>quantity</code>.</li>
      <li>Signals start in <b>dry run</b>: checked and logged, nothing sent. Set <code>SIGNAL_DRY_RUN=false</code> to trade, on testnet until the server is switched to live.</li>
      <li>Telegram alerts (optional): make a bot with @BotFather, add <code>TELEGRAM_BOT_TOKEN</code> and <code>TELEGRAM_CHAT_ID</code>.</li></ol>
      <p class="fine">Every entry needs a stop loss (turn off with <code>SIGNAL_REQUIRE_SL=false</code>). An opposite position is closed first. Same caps as the desk: symbol list, max notional, leverage limits, stop before liquidation. The secret is separate from your execution token because TradingView stores alert text.</p></div>
  </div>`; }
function guardStats(){ const s=rgState(); return `<div class="bxstats">
    <div><span>Status</span><b class="${s.locked?'tddn':RG.on?'tdup':''}">${s.locked?'Locked':RG.on?'Allowed':'Off'}</b></div>
    <div><span>Today</span><b class="${s.dayPnl>=0?'tdup':'tddn'}">${sgn(s.dayPnl)}</b></div>
    <div><span>Losses in a row</span><b>${s.streak}</b></div>
    <div><span>Drawdown</span><b>${s.dd.toFixed(2)}%</b></div>
    <div><span>Trades counted</span><b>${s.n}</b></div>
    <div><span>Unlocks</span><b>${s.locked?(s.until==='reset'?'on reset':hm(s.until)):'—'}</b></div></div>
    ${s.locked?`<p class="tddn">${esc(rgBlock())}</p>`:''}
    <p class="fine">When locked, nothing opens a new position: Strategy autopilot, Trade panel entries, Scale and TWAP entries, new grid buys and new DCA cycles. Closing, reduce-only orders and stops keep working. Counts every closed trade saved in Results for this account.</p>`; }
function guardView(){ return `<div class="bxsig">
  <div class="bxform">
    <label class="tdchk"><input type="checkbox" id="rgOn"${RG.on?' checked':''}> <b>Protect the account</b> <span class="cap">· applies to the ${acctNow()==='real'?'real':'paper'} account</span></label>
    <div class="bx2"><label class="tdf"><span>Daily loss limit</span><span class="tdin"><input id="rgDay" type="number" min="0" step="any" value="${RG.dayLoss||''}" placeholder="off"><i>USDT</i></span></label><label class="tdf"><span>Max drawdown from peak</span><span class="tdin"><input id="rgDD" type="number" min="0" max="90" step="0.5" value="${RG.maxDD||''}" placeholder="off"><i>%</i></span></label></div>
    <div class="bx2"><label class="tdf"><span>Stop after losses in a row (today)</span><input id="rgStreak" class="tdnum" type="number" min="0" max="20" step="1" value="${RG.streak||''}" placeholder="off"></label><label class="tdf"><span>Cooldown after a loss</span><span class="tdin"><input id="rgCool" type="number" min="0" max="1440" step="5" value="${RG.cool||''}" placeholder="off"><i>min</i></span></label></div>
    <label class="tdf"><span>Starting capital (for drawdown)</span><span class="tdin"><input id="rgCap" type="number" min="1" step="any" value="${RG.capital}"><i>USDT</i></span></label>
    <div class="bxbtns"><button class="btn" id="rgReset" title="Start measuring drawdown and streaks from now">Reset peak from now</button></div>
  </div>
  <div class="bxform" id="rgStats">${guardStats()}</div>
  </div>`; }
function bxRender(){ const body=$u('#bxBody'); if(!body) return; segSet('#bxTabs','v',BX.view);
  if(BX.view==='grid'||BX.view==='dca'){ body.innerHTML=`<div class="bxgrid"><div>${BX.view==='grid'?gridForm():dcaForm()}</div><div><div id="bxRes" class="bxresbox"></div><h3 class="bxh">Running</h3><div id="bxRun"></div></div></div>`; if(BX.bt&&BX.bt.kind!==BX.view) BX.bt=null; btRender(); botsList(); formInfo(); }
  else if(BX.view==='guard') body.innerHTML=guardView();
  else { body.innerHTML=sigView(); if(onHost()) getJSON('/api/signal').then(j=>{ const el=$u('#bsStat'); if(el) el.innerHTML=j.ready?`<b class="tdup">Ready</b> · ${j.dryRun?'dry run (nothing sent)':'<b class="tddn">sends orders</b>'} · ${j.testnet?'TESTNET':'<b class="tddn">LIVE MONEY</b>'} · Telegram ${j.telegram?'on':'off'}`:'<span class="tdwarn">Not ready: add SIGNAL_SECRET (and the Binance keys) in Vercel, then redeploy.</span>'; }).catch(()=>{ const el=$u('#bsStat'); if(el) el.textContent='This server has no /api/signal yet. Redeploy from the latest branch.'; }); }
  rgPill(); }
(function wireBots(){ const sec=$u('#pBots'); if(!sec) return;
  $u('#bxTabs').addEventListener('click',e=>{ const b=e.target.closest('[data-v]'); if(!b) return; BX.view=b.dataset.v; store.set('bxView',BX.view); bxRender(); });
  sec.addEventListener('input',e=>{ if(e.target.closest('.bxform')&&(BX.view==='grid'||BX.view==='dca')) formInfo();
    if(BX.view==='guard'&&e.target.id&&e.target.id.startsWith('rg')){ RG.on=$u('#rgOn').checked; RG.dayLoss=fv('#rgDay')||0; RG.maxDD=fv('#rgDD')||0; RG.streak=Math.round(fv('#rgStreak')||0); RG.cool=fv('#rgCool')||0; RG.capital=fv('#rgCap')||10000; rgSave(); rgCache=null; rgWatch(); const st=$u('#rgStats'); if(st) st.innerHTML=guardStats(); } });
  sec.addEventListener('change',e=>{ if(BX.view==='guard'&&e.target.id==='rgOn') bxRender(); if(e.target.id==='bgSym'||e.target.id==='bdSym') formInfo(); });
  sec.addEventListener('click',async e=>{ const t=e.target;
    if(t.closest('#bdDir')){ const b=t.closest('[data-d]'); if(b){ [...$u('#bdDir').children].forEach(x=>x.setAttribute('aria-pressed',x===b)); formInfo(); } return; }
    if(t.dataset.bt){ return runBacktest(+t.dataset.bt); }
    if(t.id==='bxStart'){ return botStart(); }
    if(t.dataset.bstop){ const b=BOTS.find(x=>x.id===+t.dataset.bstop); if(b&&!b.s.done&&!(await confirmBox(`Stop the ${b.kind==='grid'?'grid':'DCA'} bot on ${b.sym}?`,'<p>Its paper position is closed at the market price.</p>',false))) return; return botStop(t.dataset.bstop); }
    if(t.id==='bgAuto'){ const sym=$u('#bgSym').value, h=M[sym]&&M[sym].data&&M[sym].data['1h']; if(!h||!h.length){ toast('No hourly candles yet.'); return; } const w=h.slice(-168), lo=Math.min(...w.map(k=>k.l)), hi=Math.max(...w.map(k=>k.h)); $u('#bgLo').value=r6(lo); $u('#bgHi').value=r6(hi); formInfo(); return; }
    if(t.id==='rgReset'){ RG.since=now(); RG.capital=fv('#rgCap')||RG.capital; rgSave(); rgCache=null; rgWatch(); bxRender(); toast('Risk guard measures from now.'); return; }
    if(t.dataset.copy){ const el=$u(t.dataset.copy); try{ await navigator.clipboard.writeText(el.textContent); t.textContent='Copied'; setTimeout(()=>t.textContent='Copy',1500); }catch(err){ toast('Copy failed; select the text instead.'); } } });
  bxRender();
  let vis=false; new IntersectionObserver(es=>{ vis=es.some(x=>x.isIntersecting); },{threshold:.05}).observe(sec);
  setInterval(()=>{ botTick(); twTick(); }, 1000); botCatchUp();
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) store.set('bots.seen',Date.now()); else if(Date.now()-BSEEN>120e3) botCatchUp(); });
  setInterval(()=>{ rgWatch(); if(vis&&!document.hidden&&(BX.view==='grid'||BX.view==='dca')&&!sec.contains(document.activeElement)) botsList(); if(vis&&BX.view==='guard'){ const st=$u('#rgStats'); if(st) st.innerHTML=guardStats(); } }, 3000);
  rgWatch(); twList();
})();
})();
