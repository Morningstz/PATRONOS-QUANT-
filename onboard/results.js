
/* ---------- Results: how many percent, against what, and how other platforms count it ----------
   resMath: closed trades (newest first, pnl after fees) → percent of capital, the way Binance's PNL analysis does it:
   P&L ÷ (starting balance + net deposits). Balance now − P&L is exactly that sum, so deposits never count as profit. */
function resMath(list,end){ const net=list.reduce((s,r)=>s+r.pnl,0), base=end-net; if(!list.length||!(base>0)) return null;
  const w=list.filter(r=>r.pnl>0), l=list.filter(r=>r.pnl<=0), sum=x=>x.reduce((s,r)=>s+r.pnl,0), pct=x=>x/base*100;
  const full=list.every(r=>r.fee!=null), fee=full?list.reduce((s,r)=>s+r.fee,0):null, days=[]; let eq=base, pk=base, dd=0, ddUsd=0;
  for(const r of [...list].reverse()){ const k=new Date(r.t).toDateString(); let d=days[days.length-1]; if(!d||d.k!==k) days.push(d={k,t:r.t,n:0,pnl:0,from:eq}); d.n++; d.pnl+=r.pnl;
    eq+=r.pnl; pk=Math.max(pk,eq); if(pk-eq>ddUsd) ddUsd=pk-eq; dd=Math.max(dd,(pk-eq)/pk*100); }
  days.forEach(d=>d.pct=d.from>0?d.pnl/d.from*100:0);
  const avgW=w.length?sum(w)/w.length:null, avgL=l.length?-sum(l)/l.length:null;
  return {net,base,end,pct:pct(net),fee,gross:full?net+fee:null,feePct:full?pct(fee):null,grossPct:full?pct(net+fee):null,dd,ddUsd,days:days.reverse(),avgW,avgL,
    needWr:avgW&&avgL?avgL/(avgW+avgL)*100:null,best:Math.max(...list.map(r=>r.pnl)),worst:Math.min(...list.map(r=>r.pnl))}; }
/* view */
(function resPercent(){ const q=s=>document.querySelector(s), tiles=q('#resTiles'); if(!tiles||typeof resRender!=='function') return; const T=(id,en)=>window.__obT?window.__obT(id,en):en;
const hero=document.createElement('section'), more=document.createElement('div'); hero.id='resPct'; more.id='resWhy'; tiles.before(hero); q('#resTbl').parentElement.nextElementSibling.after(more);
const p2=x=>(x>=0?'+':'−')+fmt(Math.abs(x),2)+'%', c=x=>x>0?'up':x<0?'down':'', BH={key:'',px:0};
/* Balance now from closed trades only: open positions are left out, spot coins the bot holds count at what they cost. */
function ends(a,list){ if(resBx(a)){ return window.__demoBase?window.__demoBase():null; }
  if(a!=='paper') return null; const sum=l=>l.reduce((s,r)=>s+r.pnl,0), from=list.length?list[list.length-1].t:0; return {total:START+sum(list)+sum(REC.paper.filter(r=>r.src==='live'&&r.strat!=='Quant sleeve'&&r.t<from&&r.t>=store.get('recBase',0)))}; }
async function btcFrom(t){ const key=String(Math.floor(t/3e5)); if(BH.key===key) return; BH.key=key; BH.px=0; try{ const k=await bxFetch(`/api/v3/klines?symbol=BTCUSDT&interval=5m&startTime=${key*3e5}&limit=1`,8000); if(BH.key===key&&k[0]){ BH.px=+k[0][1]; if(q('#dlgRes').open) resRender(); } }catch(e){ if(BH.key===key) BH.key=''; } }
const rr=resRender; resRender=function(){ rr.apply(this,arguments); try{ paint(); }catch(e){ hero.hidden=more.hidden=true; } };
function paint(){ const a=RES.acct||acctNow(), list=resRows(), on=!!resBx(a), e=ends(a,list), m=e&&e.total!=null?resMath(list,e.total):null; labels(list,m); cards(on?list:null); hero.hidden=more.hidden=!m; if(!m) return;
  const win=m.net>=0, part=on?['futures','spot'].map(k=>{ const l=list.filter(r=>r.mk===k), x=l.length&&e[k]!=null?resMath(l,e[k]):null; return x&&[k==='spot'?'Spot':'Futures',x]; }).filter(Boolean):[];
  const first=list[list.length-1].t, live=feed==='live'&&M.BTC&&+M.BTC.price; if(live) btcFrom(first); const bh=live&&BH.px&&BH.key===String(Math.floor(first/3e5))?(live/BH.px-1)*100:null;
  hero.innerHTML=`<span class="cap">${win?T('Untung bersih dari modal','Net profit on capital'):T('Rugi bersih dari modal','Net loss on capital')}</span><strong class="${c(m.net)}">${p2(m.pct)}</strong>
    <p><b class="${c(m.net)}">${sgn(m.net)}</b> ${T('dari modal','on capital of')} ${usd(m.base)}, ${T('sesudah biaya','after fees')}. ${T('Artinya, tiap $100 modal sekarang jadi','So every $100 of capital is now')} ${usd(100+m.pct)}.</p>
    ${m.fee!=null?`<p>${T('Dari harga','From price')} <b class="${c(m.gross)}">${p2(m.grossPct)}</b> <span>(${sgn(m.gross)})</span>, ${T('biaya','fees')} <b>${p2(-m.feePct)}</b> <span>(${sgn(-m.fee)})</span>.</p>`:''}
    ${bh!=null?`<p>${T('Pembanding: BTC sejak trade pertama','For comparison: BTC since the first trade')} <b class="${c(bh)}">${p2(bh)}</b>.</p>`:''}
    ${part.length>1?`<table><thead><tr><th>${T('Akun','Account')}</th><th>${T('Modal awal','Capital')}</th><th>${T('Hasil','Result')}</th><th>${T('Persen','Percent')}</th></tr></thead><tbody>${part.map(([n,x])=>`<tr><td>${n}</td><td>${usd(x.base)}</td><td class="${c(x.net)}">${sgn(x.net)}</td><td class="${c(x.net)}"><b>${p2(x.pct)}</b></td></tr>`).join('')}</tbody></table>`:''}
    <table><thead><tr><th>${T('Hari','Day')}</th><th>Trade</th><th>${T('Hasil','Result')}</th><th>${T('Persen','Percent')}</th></tr></thead><tbody>${m.days.slice(0,7).map(d=>`<tr><td>${new Date(d.t).toLocaleDateString(T('id-ID','en-GB'),{weekday:'short',day:'numeric',month:'short'})}</td><td>${d.n}</td><td class="${c(d.pnl)}">${sgn(d.pnl)}</td><td class="${c(d.pnl)}"><b>${p2(d.pct)}</b></td></tr>`).join('')}</tbody></table>`;
  const keep=[...more.querySelectorAll('details')].map(d=>d.open), lev=on&&window.__demoBase&&e.lev, L=lev||10;
  more.innerHTML=`<details><summary>${T('Cara baca persen dan angka di atas','How to read the numbers above')}</summary><dl>
    <dt>${T('Persen untung','Profit percent')}</dt><dd>${T('Hasil bersih dibagi modal awal. Uang yang kamu setor atau tarik tidak dihitung sebagai untung atau rugi. Posisi yang masih terbuka belum ikut.','Net result divided by starting capital. Money you deposit or withdraw does not count as profit or loss. Open positions are not included yet.')}</dd>
    <dt>${T('Kenapa ROI di Binance jauh lebih besar?','Why is the ROI on Binance much bigger?')}</dt><dd>${T(`ROI per posisi di Binance dibagi margin, bukan modal. Dengan leverage ${L}x, harga bergerak 0.1% terlihat sebagai ${fmt(L*.1,1)}%. Untuk tahu akunmu tumbuh berapa, pakai persen dari modal.`,`Binance divides a position's ROI by its margin, not your capital. At ${L}x leverage a 0.1% price move shows as ${fmt(L*.1,1)}%. To see how much your account grew, use the percent of capital.`)}</dd>
    ${on?`<dt>${T('Margin, ukuran posisi, dan ROI di tiap trade','Margin, position size and ROI on each trade')}</dt><dd>${T('Margin adalah uang yang dikunci sebagai jaminan. Ukuran posisi adalah margin dikali leverage. ROI adalah hasil bersih dibagi margin, jadi angkanya jauh lebih besar dari persen modal.','Margin is the money locked as collateral. Position size is margin times leverage. ROI is the net result divided by margin, so it looks much bigger than the percent of capital.')}</dd>`:''}
    ${m.needWr!=null?`<dt>Win rate</dt><dd>${T(`Berapa persen trade yang untung. Dengan rata-rata untung ${usd(m.avgW)} dan rata-rata rugi ${usd(m.avgL)}, win rate harus di atas ${fmt(m.needWr,0)}% supaya tidak rugi.`,`The share of trades that made money. With an average win of ${usd(m.avgW)} and an average loss of ${usd(m.avgL)}, it must stay above ${fmt(m.needWr,0)}% to avoid losing.`)}</dd>`:''}
    <dt>Profit factor</dt><dd>${T('Total untung dibagi total rugi. Di atas 1 berarti untung, di bawah 1 berarti rugi.','Total wins divided by total losses. Above 1 is a profit, below 1 a loss.')}</dd>
    <dt>${T('Penurunan terbesar (drawdown)','Largest drop (drawdown)')}</dt><dd>${T('Turun paling dalam dari saldo tertinggi, dihitung dari trade yang sudah ditutup.','The deepest fall from the highest balance, counted on closed trades.')}</dd></dl></details>
  <details><summary>${T('Cara platform lain menghitung persen','How other platforms count the percent')}</summary><dl>
    <dt><a href="https://www.binance.com/en/support/faq/detail/dbb171c4db1e4626863ec8bc545be46a" target="_blank" rel="noopener">Binance, PNL Analysis</a></dt><dd>${T('Hasil dibagi saldo awal ditambah setoran. Patronos memakai cara ini.','P&L divided by starting balance plus deposits. Patronos uses this method.')}</dd>
    <dt><a href="https://www.bybit.com/en/help-center/article/How-to-Understand-Master-Trader-Performance" target="_blank" rel="noopener">Bybit, Copy Trading</a></dt><dd>${T('Hasil dibagi modal ditambah setoran baru, tapi posisi yang masih terbuka ikut dihitung.','P&L divided by equity plus new deposits, but open positions count too.')}</dd>
    <dt><a href="https://www.tradingview.com/support/solutions/43000772903-return-on-initial-capital/" target="_blank" rel="noopener">TradingView, Strategy Report</a></dt><dd>${T('Hasil dibagi modal awal tes, dan dibandingkan dengan beli lalu simpan.','P&L divided by the test\'s initial capital, next to buy and hold.')}</dd>
    <dt><a href="https://www.myfxbook.com/help/knowledge-base/gain/" target="_blank" rel="noopener">Myfxbook, Gain</a></dt><dd>${T('Persen tiap trade dihitung dari saldo saat trade itu dibuka, lalu digabung.','Each trade\'s percent is taken from the balance when it opened, then combined.')}</dd></dl></details>`;
  more.querySelectorAll('details').forEach((d,i)=>d.open=!!keep[i]); }
/* Binance trades: the full card per trade in place of the short table row. */
function cards(list){ const t=q('#resLast'); t.classList.toggle('bx-on',!!list); t.parentElement.classList.toggle('bx-list',!!list); if(!list) return;
  const btn=new Map([...t.querySelectorAll('[data-shot]')].map(b=>[b.dataset.shot,b.outerHTML]));
  t.tBodies[0].innerHTML=list.slice(0,100).map(r=>`<tr><td>${bxCards.html(r,btn.get(recId(r)))}</td></tr>`).join(''); }
/* The tiles, table and verdict in the app's language, with the drop in percent and the average win and loss. */
function labels(list,m){ const s=resStats(list), V={'Need more trades':T('Belum cukup data','Need more trades'),Working:T('Bekerja','Working'),'Not working':T('Tidak bekerja','Not working'),Unclear:T('Belum jelas','Unclear')};
  const tile=(k,v,cl,sub)=>`<div class="rs-t"><span class="cap">${k}</span><b class="${cl||''}">${v}</b>${sub?`<small>${sub}</small>`:''}</div>`;
  tiles.innerHTML=tile(T('Jumlah trade','Trades'),s.n,'',s.n?`${s.wins} ${T('untung','won')} · ${s.n-s.wins} ${T('rugi','lost')}`:'')+tile('Win rate',s.n?s.wr.toFixed(1)+'%':'—','',m&&m.needWr!=null?T('impas di ','break-even at ')+fmt(m.needWr,0)+'%':'')
    +(m?'':tile(T('Hasil bersih','Net P&L'),s.n?sgn(s.net):'—',c(s.net)))+tile('Profit factor',s.pf==null?'—':s.pf===Infinity?'∞':s.pf.toFixed(2))
    +(s.avgR!=null?tile(T('Rata-rata R','Avg R'),(s.avgR>=0?'+':'')+s.avgR.toFixed(2)+'R'):'')
    +(m?tile(T('Rata-rata untung','Average win'),m.avgW!=null?sgn(m.avgW):'—','up',T('terbaik ','best ')+sgn(m.best))+tile(T('Rata-rata rugi','Average loss'),m.avgL!=null?sgn(-m.avgL):'—','down',T('terburuk ','worst ')+sgn(m.worst)):'')
    +tile(T('Penurunan terbesar','Largest drop'),m?fmt(m.dd,2)+'%':s.n?usd(s.dd):'—','',m?usd(m.ddUsd):'')+tile(T('Penilaian','Verdict'),V[s.verdict[0]]||s.verdict[0],'',s.verdict[1]);
  tiles.lastElementChild.querySelector('b').style.color=s.verdict[2];
  [T('Strategi','Strategy'),'Trade','Win rate',T('Hasil bersih','Net P&L'),'Avg R','Profit factor',T('Penurunan','Max drawdown'),T('Penilaian','Verdict')].forEach((t,i)=>{ const h=q('#resTbl thead').rows[0].cells[i]; if(h) h.textContent=t; });
  [T('Sejak awal','All time'),T('7 hari terakhir','Last 7 days'),T('30 hari terakhir','Last 30 days'),T('90 hari terakhir','Last 90 days')].forEach((t,i)=>{ q('#resPer').options[i].textContent=t; });
  q('#resLast').closest('details').querySelector('summary').textContent=T('Trade terakhir','Last trades');
  q('#resTbl tbody').querySelectorAll('td:last-child b').forEach(b=>{ if(V[b.textContent]) b.textContent=V[b.textContent]; });
  q('#resTbl').parentElement.nextElementSibling.textContent=T('Penilaian baru berlaku setelah 20 trade. "Bekerja" berarti untung dengan profit factor 1.3 atau lebih.','The verdict only counts after 20 trades. "Working" means profitable with a profit factor of 1.3 or more.'); }
})();
