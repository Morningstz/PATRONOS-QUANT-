
/* ---------- One Binance trade or position in full: margin, leverage, size, ROI, prices, fees, times ----------
   The same card in Results and in Trade history (bxCard), and the same number grid for open positions (kv).
   Binance does not keep the leverage of a closed trade. It is remembered while the position is open (levSeen); without that the
   leverage set on Binance now is used, and the card says so. */
const bxCards=(()=>{ const T=(id,en)=>window.__obT?window.__obT(id,en):en, open=new Set(), last=new Map(), busy=new Set(); let det=store.get('bxDet',{})||{}, lev=store.get('bxLev',{})||{}, conf={};
const c=x=>x>0?'up':x<0?'down':'', p2=(x,d=2)=>(x>=0?'+':'−')+fmt(Math.abs(x),d)+'%', lk=(sym,t)=>sym.replace(/USDT$/,'')+'|'+Math.floor(t/6e4);
const trim=(o,n)=>Object.fromEntries(Object.entries(o).slice(-n));
const at=t=>new Date(t).toLocaleString(T('id-ID','en-GB'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const dur=ms=>{ const m=Math.max(0,Math.round(ms/6e4)); return m<60?m+T(' menit',' min'):m<1440?Math.floor(m/60)+T(' jam ',' h ')+(m%60?m%60+T(' mnt',' min'):''):Math.floor(m/1440)+T(' hari ',' d ')+Math.floor(m%1440/60)+T(' jam',' h'); };
const kv=l=>`<dl class="bx-kv">${l.filter(Boolean).map(([k,v,cl,sub])=>`<div><dt>${k}</dt><dd class="${cl||''}">${v}${sub?`<small>${sub}</small>`:''}</dd></div>`).join('')}</dl>`;
const mode=m=>/^iso/i.test(m||'')?'Isolated':m?'Cross':'';
/* Called with every account answer: remembers the leverage of what is open. */
function levSeen(d){ conf=d.settings||{}; let ch=false; for(const p of d.positions||[]) if(p.openT&&p.leverage){ const k=lk(p.symbol,p.openT), v=lev[k]; if(!v||v.l!==p.leverage||v.m!==p.marginType){ lev[k]={l:p.leverage,m:p.marginType}; ch=true; } } if(ch) store.set('bxLev',lev=trim(lev,300)); }
/* The numbers of one closed trade. ROI = result after fees ÷ margin, move = the price change in the trade's favour. */
function nums(r){ if(!(r.qty>0&&r.entry>0&&r.exit>0)) return null; const size=r.qty*r.entry, spot=r.mk==='spot', seen=!spot&&r.openT&&lev[lk(r.sym,r.openT)], now=!spot&&conf[r.sym+'USDT'], l=spot?1:(seen&&seen.l)||(now&&now.leverage)||null, margin=l?size/l:null, fund=r.funding||0;
  return {size,spot,l,mode:spot?'':mode((seen&&seen.m)||(now&&now.marginType)),sure:spot||!!seen,margin,roi:margin?r.pnl/margin*100:null,ofSize:r.pnl/size*100,move:(r.exit/r.entry-1)*100*(r.dir||1),gross:r.fee!=null?r.pnl+r.fee:null,fund,trade:r.fee!=null?r.fee+fund:null}; }
const WHY=()=>({sl:T('Kena stop loss','Stop loss hit'),tp:T('Kena take profit','Take profit hit'),trail:T('Kena trailing stop','Trailing stop hit'),liq:T('Likuidasi oleh Binance','Liquidated by Binance'),adl:T('Ditutup Binance (ADL)','Closed by Binance (ADL)'),limit:T('Order limit','Limit order'),market:T('Order pasar, oleh kamu atau bot','Market order, by you or the bot')});
function more(r,n){ const d=r.why||r.mk==='spot'?r:det[r.id]||{}, wait=busy.has(r.id), q=v=>v!=null?v:wait?'…':'—', hit=x=>(x/r.entry-1)*100*(r.dir||1), pr=x=>x?[pfmt(x),'',p2(hit(x))]:[q(null)];
  return `<div class="bx-more">${kv([[T('Alasan tutup','Closed by'),q(WHY()[d.why])],['Stop loss',...pr(d.sl)],['Take profit',...pr(d.tp)],
    [T('Jumlah coin','Coin size'),`${(+r.qty).toLocaleString('en-US',{maximumFractionDigits:6})} ${esc(r.sym)}`],[T('Hasil dari harga','Result from price'),n.gross!=null?sgn(n.gross):'—',c(n.gross)],[T('Biaya trading','Trading fees'),n.trade!=null?sgn(-n.trade):'—',c(-n.trade)],
    n.spot?null:['Funding',n.fund?sgn(n.fund):'$0.00',c(n.fund)],[T('Bersih','Net'),sgn(r.pnl),c(r.pnl)],[T('Bersih dari ukuran posisi','Net on position size'),p2(n.ofSize),c(n.ofSize)]])}
    ${!n.spot&&!n.sure&&n.l?`<p>${T(`Binance tidak menyimpan leverage trade yang sudah ditutup. ${n.l}x adalah setelan ${esc(r.sym)} di Binance sekarang, jadi margin dan ROI trade ini perkiraan.`,`Binance does not keep the leverage of a closed trade. ${n.l}x is what ${esc(r.sym)} is set to on Binance now, so this trade's margin and ROI are estimates.`)}</p>`:''}
    ${!n.spot&&n.mode==='Cross'&&n.margin&&-r.pnl>n.margin?`<p>${T('Ruginya lebih besar dari margin karena mode Cross memakai seluruh saldo Futures sebagai jaminan. Batas ruginya adalah stop loss, bukan margin.','The loss is bigger than the margin because Cross mode uses the whole Futures balance as collateral. The stop loss limits the loss, not the margin.')}</p>`:''}</div>`; }
function html(r,chart){ last.set(r.id,[r,chart]); const n=nums(r), on=open.has(r.id), side=r.mk==='spot'?T('Beli','Buy'):r.dir?r.dir>0?'Long':'Short':'', ap=n&&!n.sure?'≈ ':'';
  return `<article class="bx-c" data-bxc="${esc(r.id)}"><div class="bx-h"><span><b>${esc(r.sym)}</b> <i class="${r.dir>=0||r.mk==='spot'?'up':'down'}">${side}</i> <i class="bx-mu">${r.mk==='spot'?'Spot':n&&n.l?`${n.mode} ${ap.trim()}${n.l}x`:'Futures'}</i></span><b class="${c(r.pnl)}">${sgn(r.pnl)}</b></div>
    ${n?kv([n.spot?[T('Modal dipakai','Paid'),usd(n.size)]:['Margin',n.margin?ap+usd(n.margin):'—'],[n.spot?T('Hasil jual','Sold for'):T('Ukuran posisi','Position size'),usd(n.spot?r.qty*r.exit:n.size)],[n.spot?T('Hasil','Return'):T('ROI dari margin','ROI on margin'),n.roi!=null?ap+p2(n.roi,n.spot?2:1):'—',c(n.roi)],
      [T('Harga masuk','Entry price'),pfmt(r.entry)],[T('Harga tutup','Close price'),pfmt(r.exit)],[T('Gerak harga','Price move'),p2(n.move),c(n.move)],
      [T('Dibuka','Opened'),r.openT?at(r.openT):'—'],[T('Ditutup','Closed'),at(r.t)],[T('Lama','Held'),r.openT?dur(r.t-r.openT):'—']]):`<p class="bx-mu">${T('Ditutup','Closed')} ${at(r.t)}</p>`}
    ${on&&n?more(r,n):''}<div class="bx-b">${n?`<button type="button" class="chip-s" data-bxt="${esc(r.id)}" aria-expanded="${on}">${on?T('Sembunyikan','Hide details'):T('Detail lengkap','Full details')}</button>`:''}${chart||''}</div></article>`; }
const redraw=id=>{ const a=last.get(id); if(a) document.querySelectorAll('[data-bxc]').forEach(e=>{ if(e.dataset.bxc===id){ const had=e.contains(document.activeElement), t=document.createElement('template'); t.innerHTML=html(a[0],e.querySelector('[data-shot]')?a[1]||e.querySelector('[data-shot]').outerHTML:''); const x=t.content.firstElementChild; e.replaceWith(x); const b=x.querySelector('[data-bxt]'); if(had&&b) b.focus({preventScroll:true}); } }); };
/* Why it closed, its stop and its target: asked once per trade, when it is opened. Binance answers for the last 7 days. */
async function ask(r){ if(r.mk==='spot'||det[r.id]||busy.has(r.id)||!onHost()||Date.now()-r.t>6.5*864e5) return; busy.add(r.id); redraw(r.id);
  try{ const x=await fetch(`/api/account?trade=${encodeURIComponent(r.sym+'USDT')}&t=${r.t}${r.openT?'&open='+r.openT:''}`,{headers:{'x-exec-token':exToken||''}}), j=await x.json(); if(x.ok&&(j.why||j.sl||j.tp)){ det[r.id]={why:j.why,sl:j.sl,tp:j.tp}; store.set('bxDet',det=trim(det,300)); } }catch(e){} busy.delete(r.id); redraw(r.id); }
document.addEventListener('click',e=>{ const b=e.target.closest&&e.target.closest('[data-bxt]'); if(!b) return; const id=b.dataset.bxt, a=last.get(id); if(!a) return; if(open.has(id)) open.delete(id); else open.add(id); redraw(id); if(open.has(id)) ask(a[0]); });
return {html,kv,levSeen,nums,at,dur,p2,mode}; })();
