/* Advisory panel: price-range forecast, direction lean (only when the model is sure), trade check, and a live track record.
   Runs inside the desk script, so it can use M, SYMS, sel, S, AI, fetchK, bxFetch, pfmt, esc. ADVE = advisory/engine.mjs, ADVM = advisory/model.json.
   renderAI() is a function declaration on purpose: the desk calls it before this block has run. */
var ADV;
function renderAI(){ if(ADV) ADV.render(); }
(function advisory(){
const q=s=>document.querySelector(s), T=(id,en)=>window.__obT?window.__obT(id,en):en, H1=36e5, X=ADVM.test;
const hh=t=>new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hourCycle:'h23'}), dd=t=>new Date(t).toLocaleDateString([], {day:'numeric',month:'short'});
const pct=(v,d=0)=>(v*100).toFixed(d)+'%', num=(v,d)=>v.toFixed(d);
const D={cs:{},f:{},tr:{},ser:{},sample:false,busy:false,err:'',key:'',tries:0,next:0};
const root=q('#advBody'); if(!root) return;
const visible=()=>root.offsetParent!==null;

/* ---------- data: closed 1h candles, ~80 days live, or the bundled sample when there is no live feed ---------- */
function compute(){
  SYMS.forEach(s=>{ if(D.cs[s]) D.ser[s]=ADVE.series(D.cs[s]); });
  const b=D.ser.BTC; if(!b) return; const at=new Map(b.cs.map((c,i)=>[c.t,i]));
  SYMS.forEach(s=>{ const x=D.ser[s]; if(!x) return; const i=x.n-1, bi=at.get(x.cs[i].t); D.f[s]=bi==null?null:ADVE.forecastAt(x,i,b,bi,ADVM); D.tr[s]=ADVE.trackRecord(x,b,ADVM,30); });
}
const merge=(a,b)=>{ const m=new Map(a.map(c=>[c.t,c])); b.forEach(c=>m.set(c.t,c)); return [...m.values()].sort((x,y)=>x.t-y.t).slice(-2200); };
async function load(){
  if(D.busy||Date.now()<D.next||!visible()) return;
  const live=feed==='live'; if(!live&&feed!=='replay') return;
  if(!live){ if(D.sample) return; D.busy=true;
    try{ await new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='vendor/advisory-sample.js'; s.onload=ok; s.onerror=no; document.head.appendChild(s); });
      if(feed==='replay'){ SYMS.forEach(s=>D.cs[s]=window.__advSample[s].map((r,i)=>({t:window.__advSample.t0+i*H1,o:r[0],h:r[1],l:r[2],c:r[3],v:r[4],tb:r[5]}))); D.sample=true; compute(); } }
    catch(e){ D.err=T('Data contoh tidak bisa dimuat.','The sample data could not be loaded.'); D.next=Date.now()+6e4; }
    D.busy=false; render(); return; }
  if(D.sample){ D.sample=false; D.cs={}; D.f={}; D.tr={}; D.ser={}; }
  const last=Math.min(...SYMS.map(s=>D.cs[s]?D.cs[s].at(-1).t:0)); if(last&&Date.now()<last+2*H1+3000) return;
  D.busy=true;
  try{ await Promise.all(SYMS.map(async s=>{
      if(!D.cs[s]){ const a=await fetchK(s,'1h',1000), b=await fetchK(s,'1h',1000,a[0].t); D.cs[s]=merge(b,a); } // endTime = first candle; fetchK drops that last one
      else D.cs[s]=merge(D.cs[s],await fetchK(s,'1h',Math.min(1000,Math.ceil((Date.now()-D.cs[s].at(-1).t)/H1)+3))); }));
    D.err=''; compute(); settle(true); D.next=Date.now()+15e3; }
  catch(e){ D.err=T('Data Binance belum bisa dimuat. Dicoba lagi sebentar lagi.','Could not load Binance data. Trying again shortly.'); D.next=Date.now()+3e4; }
  D.busy=false; render();
}

/* ---------- did past checks win? ---------- */
async function settle(deep){ let ch=false;
  for(const r of AI.reviews){ if(r.out||!r.sl||r.src!=='live'||feed!=='live') continue;
    let cs=M[r.sym]&&M[r.sym].ltf||[]; if(!cs.length) continue;
    if(cs[0].t>r.t){ if(!deep) continue; try{ cs=(await bxFetch(`/api/v3/klines?symbol=${r.sym}USDT&interval=5m&limit=1000&startTime=${r.t}`)).slice(0,-1).map(kl); }catch(e){ continue; } }
    const o=ADVE.resolve(cs,r)||(Date.now()-r.t>3*864e5?'expired':null); if(o){ r.out=o; ch=true; } }
  if(ch) store.set('aiReviews',AI.reviews); return ch; }

/* ---------- pieces ---------- */
const leanTxt=f=>f.lean?(f.lean>0?T('▲ Condong naik','▲ Leans up'):T('▼ Condong turun','▼ Leans down')):T('Arah belum jelas','No clear direction');
const livePx=s=>!D.sample&&M[s].price?M[s].price:D.f[s].px;
function coins(){ return `<div class="adv-coins">${SYMS.map(s=>{ const f=D.f[s]; if(!f) return ''; const r=f.range[4], px=livePx(s), x=v=>Math.max(0,Math.min(100,(v-r.lo80)/(r.hi80-r.lo80)*100));
  return `<button type="button" class="adv-coin" data-advsym="${s}" aria-pressed="${s===sel}"><span><b>${s}</b><span class="n">${pfmt(px)}</span></span>
   <div class="adv-band" aria-hidden="true"><i style="left:${x(r.lo50)}%;right:${100-x(r.hi50)}%"></i><u style="left:${x(px)}%"></u></div>
   <span class="s"><span class="n s">${pfmt(r.lo80)}</span><span class="n s">${pfmt(r.hi80)}</span></span><span class="s">${f.lean?`<i>${leanTxt(f)}</i>`:leanTxt(f)}</span></button>`; }).join('')}</div>`; }
/* sd between the two tested horizons: straight line in log-log */
function sdAt(f,h){ const a=f.range[4].sd, b=f.range[24].sd, g=Math.log(b/a)/Math.log(6); return h<=4?a*Math.sqrt(h/4):a*Math.pow(h/4,g); }
const kAt=(k,h)=>{ const a=ADVM.range[4][k], b=ADVM.range[24][k]; return h<=4?a:a+(b-a)*Math.log(h/4)/Math.log(6); };
const band=(f,k,h,d)=>f.px*Math.exp(d*kAt(k,h)*sdAt(f,h));
let G=null;
function chart(){ const s=sel, f=D.f[s], cs=D.cs[s].slice(-48), W=Math.max(300,Math.round(q('#advBody').clientWidth*(innerWidth>980?.61:1))), Hh=W<520?250:300, L=6, R=70, Tp=14, B=26, past=.58;
  const lo=Math.min(...cs.map(c=>c.l),band(f,'k80',24,-1)), hi=Math.max(...cs.map(c=>c.h),band(f,'k80',24,1)), pad=(hi-lo)*.05, x0=L+(W-L-R)*past;
  const xs=h=>h<=0?x0+h*(x0-L)/47:x0+h*(W-R-x0)/24, y=v=>Tp+(hi+pad-v)/(hi-lo+2*pad)*(Hh-Tp-B), p1=v=>v.toFixed(1);
  const line=cs.map((c,i)=>`${i?'L':'M'}${p1(xs(i-cs.length+1))} ${p1(y(c.c))}`).join('');
  const area=k=>{ const up=[],dn=[]; for(let h=0;h<=24;h+=h<4?.5:1){ up.push(`${p1(xs(h))} ${p1(y(h?band(f,k,h,1):f.px))}`); dn.unshift(`${p1(xs(h))} ${p1(y(h?band(f,k,h,-1):f.px))}`); } return `M${up.join('L')}L${dn.join('L')}Z`; };
  const grid=[0,1,2,3].map(i=>{ const v=lo+(hi-lo)*i/3; return `<line x1="${L}" x2="${W-R}" y1="${p1(y(v))}" y2="${p1(y(v))}" stroke="var(--grid)"/>`; }).join('');
  const ends=[band(f,'k80',24,1),f.px,band(f,'k80',24,-1)], lbl=ends.map((v,i)=>`<text class="${i===1?'':'v'}" x="${W-R+6}" y="${p1(y(v)+4)}">${pfmt(v)}</text>`).join('');
  G={xs,y,x0,W,Hh,L,R,f,cs};
  return `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${T(`Harga ${s} 48 jam terakhir dan rentang perkiraan 24 jam ke depan`,`${s} price over the last 48 hours and the expected range for the next 24 hours`)}">${grid}
   <g class="adv-cone"><path d="${area('k80')}" fill="var(--amber)" fill-opacity=".2"/><path d="${area('k50')}" fill="var(--amber)" fill-opacity=".34"/></g>
   <line x1="${x0}" x2="${x0}" y1="${Tp}" y2="${Hh-B}" stroke="var(--muted)" stroke-dasharray="2 3"/><path d="${line}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round"/>
   <circle cx="${x0}" cy="${p1(y(f.px))}" r="4.5" fill="var(--ink)" stroke="var(--panel)" stroke-width="2"/>${lbl}
   <text x="${L}" y="${Hh-8}">−48h</text><text x="${x0}" y="${Hh-8}" text-anchor="middle">${hh(f.t)}</text><text x="${p1(xs(4))}" y="${Hh-8}" text-anchor="${W<520?'start':'middle'}" ${W<520?'visibility="hidden"':''}>+4h</text><text x="${W-R}" y="${Hh-8}" text-anchor="end">+24h</text>
   <line id="advX" y1="${Tp}" y2="${Hh-B}" stroke="var(--ink)" stroke-opacity=".5" visibility="hidden"/></svg><div class="adv-tip" id="advTip" hidden></div>
   <div class="adv-key"><span><i style="background:color-mix(in srgb,var(--amber) 48%,var(--panel))"></i>${T('peluang 50%','50% chance')}</span><span><i style="background:color-mix(in srgb,var(--amber) 20%,var(--panel))"></i>${T('peluang 80%','80% chance')}</span><span>${T('Jam dalam waktu lokal kamu','Times are your local time')}</span></div>`; }
function side(){ const s=sel, f=D.f[s], a=f.range[4], b=f.range[24], L=X.lean;
  return `<div><p class="adv-h">${T(`${s} sampai ${hh(f.t+4*H1)}, peluang 80% di antara`,`${s} until ${hh(f.t+4*H1)}, 80% chance between`)}</p><p class="adv-big">${pfmt(a.lo80)} – ${pfmt(a.hi80)}</p>
    <p class="m">${T('Dalam 24 jam','Over 24 hours')}: ${pfmt(b.lo80)} – ${pfmt(b.hi80)}</p></div>
   <div><p class="adv-h">${T('Arah 4 jam ke depan','Direction, next 4 hours')}</p><p class="adv-big">${leanTxt(f)}</p>
    <p class="m">${f.lean?T(`Sinyal seperti ini benar ${pct(L.hit)} dari waktu dalam uji 12 bulan. Tipis: rata-rata geraknya hanya setara biaya trading.`,`Calls like this were right ${pct(L.hit)} of the time in the 12-month test. That is thin: the average move only equals the trading fee.`)
      :T('Naik dan turun hampir sama peluangnya. Model hanya memilih arah saat cukup yakin, sekitar 1 dari 20 jam.','Up and down are about equally likely. The model only picks a side when it is sure enough, about 1 hour in 20.')}</p></div>`; }

function check(){ const s=sel, m=M[s], live=m.an&&m.an.setup, r=AI.reviews.find(x=>x.sym===s&&x.sl), st=live?{side:live.dir>0?'long':'short',entry:live.entry,sl:live.sl,tp:live.tp,rr:live.rr||4,real:true}:r;
  const btn=`<button class="btn" id="aiTest">${T(`Cek chart ${s} sekarang`,`Check the ${s} chart now`)}</button>`;
  const head=`<div class="adv-row"><h3>${T('Cek trade','Trade check')} · ${s}</h3>${btn}</div>`;
  if(!st) return `<div>${head}<p class="cap" style="font-size:12.5px">${T('Belum ada setup di chart ini. Setiap setup dari bot otomatis dicek di sini sebelum order dibuat.','No setup on this chart yet. Every bot setup is checked here before an order is placed.')}</p></div>`;
  const cost=ADVE.breakEven(st.entry,st.sl,4).cost, W=ADVM.setups, sw=PR().ltf==='5m'&&st.real, rrs=sw?[1,2,4]:[+(+st.rr).toFixed(1)], mv=Math.abs(st.tp/st.entry-1), f=D.f[s], up=st.side==='long';
  const rows=rrs.map(rr=>{ const need=ADVE.breakEven(st.entry,st.sl,rr).need, w=sw?W.win[rr]:null; return `<span>${rr}R</span><div class="t">${w!=null?`<i style="width:${w*100}%"></i>`:''}<u style="left:${need*100}%"></u></div><span class="r">${w!=null?`<b>${pct(w)}</b> · `:''}${T('perlu','needs')} ${pct(need)}</span>`; }).join('');
  const when=live?T('Setup aktif di chart','Setup on the chart now'):`${r.kind==='Test'&&!r.real?T('Contoh, bukan setup bot','Example, not a bot setup'):T('Cek terakhir','Last check')} · ${dd(r.t)} ${hh(r.t)}`;
  return `<div>${head}<p style="margin:0;font-size:13px"><b class="${up?'up':'down'}">${up?'Long':'Short'}</b> ${T('masuk','entry')} ${pfmt(st.entry)} · stop ${pfmt(st.sl)} · target ${pfmt(st.tp)} <span class="cap">(${when})</span></p>
   <div class="adv-win">${rows}</div>
   <p class="cap" style="margin:0">${sw?T(`Batang = seberapa sering ${W.n.toLocaleString()} setup serupa (3 tahun) mencapai target sebelum stop. Garis = yang dibutuhkan untuk balik modal setelah biaya.`,`Bar = how often ${W.n.toLocaleString()} similar setups (3 years) reached the target before the stop. Line = what it takes to break even after fees.`):T('Garis = peluang menang yang dibutuhkan untuk balik modal setelah biaya. Setup ini belum punya data uji.','Line = the win rate needed to break even after fees. This kind of trade has no test data yet.')}${f?' '+T(`Target berjarak ${pct(mv,2)}; dalam 24 jam harga biasanya bergerak sampai ${pct(f.range[24].hi80/f.px-1,2)}.`,`The target is ${pct(mv,2)} away; in 24 hours price usually moves up to ${pct(f.range[24].hi80/f.px-1,2)}.`):''}</p>
   ${r&&!live?`<ul class="adv-chk">${(r.reasons||[]).map(x=>`<li><span class="y">✓</span><span>${esc(x)}</span></li>`).join('')}${(r.risks||[]).map(x=>`<li><span class="x">✕</span><span>${esc(x)}</span></li>`).join('')}</ul>`:''}</div>`; }
function record(){ const t=D.tr[sel], g=t.range[4], L=SYMS.reduce((a,s)=>{ const x=D.tr[s]; if(x){ a.n+=x.lean.n; a.hit+=x.lean.hit; } return a; },{n:0,hit:0}), dots=t.dots.slice(-180);
  return `<div><h3>${T('Rapor prediksi, 30 hari terakhir','Forecast track record, last 30 days')} · ${sel}</h3><div class="adv-tr"><div><b>${g.n?pct(g.in80/g.n):'—'}</b><span class="cap">${T('harga berakhir di dalam rentang 80% (4 jam)','of prices ended inside the 80% range (4h)')}</span></div>
   <div><b>${L.n?`${L.hit}/${L.n}`:'—'}</b><span class="cap">${T('tebakan arah benar, 4 coin','direction calls right, all 4 coins')}</span></div></div>
   <div class="adv-dots" role="img" aria-label="${T('Hasil tiap 4 jam','Result of every 4 hours')}">${dots.map(x=>`<i class="${x.ok?'':'miss'}" title="${dd(x.t)} ${hh(x.t)} · ${pfmt(x.lo)} – ${pfmt(x.hi)} · ${T('berakhir','ended')} ${pfmt(x.c)}"></i>`).join('')}</div>
   <div class="adv-key" style="margin-top:8px"><span><i style="background:color-mix(in srgb,var(--amber) 55%,var(--panel))"></i>${T('di dalam rentang','inside the range')}</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--down)"></i>${T('meleset','missed')}</span><span>${T('satu kotak = 4 jam','one box = 4 hours')}</span></div></div>`; }
const OUT={win:[()=>T('Kena target','Hit target'),'up'],loss:[()=>T('Kena stop','Hit stop'),'down'],missed:[()=>T('Tidak terisi','Never filled'),'mut'],expired:[()=>T('Kedaluwarsa','Expired'),'mut']};
function logTbl(){ const rs=AI.reviews.slice(0,14); if(!rs.length) return `<p class="empty">${T('Belum ada cek trade.','No trade checks yet.')}</p>`;
  const done=AI.reviews.filter(r=>r.out==='win'||r.out==='loss'), sc=k=>{ const a=done.filter(r=>r.decision===k); return `${a.filter(r=>r.out==='win').length}/${a.length}`; };
  return `${done.length?`<p class="cap">${T('Kena target','Hit target')}: ${T('disetujui','approved')} ${sc('approve')} · ${T('ditolak','rejected')} ${sc('reject')}</p>`:''}<div class="scroll"><table class="adv-log"><thead><tr><th>${T('Waktu','Time')}</th><th>Coin</th><th>${T('Penilaian','Verdict')}</th><th class="r">${T('Skor aturan','Rule score')}</th><th>${T('Hasil','Outcome')}</th><th>${T('Alasan','Why')}</th></tr></thead><tbody>${rs.map(r=>{ const o=OUT[r.out]; return `<tr><td>${dd(r.t)} ${hh(r.t)}</td><td><b>${esc(r.sym)}</b> <span class="${r.side==='long'?'up':'down'}">${esc(r.side)}</span></td><td class="${r.decision==='approve'?'up':'down'}">${r.decision==='approve'?T('✓ Disetujui','✓ Approved'):T('✕ Ditolak','✕ Rejected')}</td><td class="r">${+r.confidence}/100</td><td class="${o?o[1]:'mut'}">${o?o[0]():r.sl&&r.src==='live'?T('Berjalan','Open'):'—'}</td><td>${esc([...(r.risks||[]),...(r.reasons||[])].join(' · ')||r.summary||'')}</td></tr>`; }).join('')}</tbody></table></div>`; }
const about=()=>{ const L=X.lean, a=X.range4, b=X.range24; return `<p>${T(`Model dilatih pada data 1 jam Binance (BTC, ETH, SOL, XRP) sampai ${ADVM.trainedTo}, lalu diuji pada 12 bulan sesudahnya yang belum pernah dilihatnya.`,`The model was trained on Binance 1-hour data (BTC, ETH, SOL, XRP) up to ${ADVM.trainedTo}, then tested on the following 12 months it had never seen.`)}</p>
  <p>${T(`Rentang harga: rentang 80% menampung ${pct(a.in80,1)} hasil 4 jam dan ${pct(b.in80,1)} hasil 24 jam. Ini bagian yang bisa diandalkan.`,`Price range: the 80% range held ${pct(a.in80,1)} of 4-hour and ${pct(b.in80,1)} of 24-hour results. This is the dependable part.`)}</p>
  <p>${T(`Arah: jika menebak setiap jam, model benar ${pct(L.allHit,1)}, sama dengan lempar koin. Saat paling yakin, ${pct(L.hit,1)} (kisaran ${pct(L.ci[0])} sampai ${pct(L.ci[1])}). Karena itu arah biasanya tidak ditampilkan.`,`Direction: guessing every hour, the model is right ${pct(L.allHit,1)}, a coin flip. When it is surest, ${pct(L.hit,1)} (likely between ${pct(L.ci[0])} and ${pct(L.ci[1])}). That is why it usually shows no direction.`)}</p>
  <p>${T('Skor aturan (0–100) menghitung poin dari trend, gap, berita, posisi terbuka, dan rugi beruntun. Skor ini bukan peluang menang. Mode Gate memakainya untuk menahan order; mode Advisory hanya mencatat.','The rule score (0–100) adds points for trend, gaps, news, open positions and losing streaks. It is not a win chance. Gate mode uses it to block orders; Advisory mode only records it.')}</p>`; };

{ const l=q('#aiMin').parentNode.firstChild; l.textContent=T('Setujui mulai skor aturan ','Approve from rule score '); }
let logOpen=false, aboutOpen=false;
function render(){ if(!visible()) return;
  const src=q('#aiSrc'), f=D.f[sel]; src.hidden=false;
  src.textContent=f?`${D.sample?T('data contoh','sample data'):T('live','live')} · ${T('dibuat','made at')} ${hh(f.t)}, ${T('berikutnya','next')} ${hh(f.t+H1)}`:'';
  q('#aiStats').textContent=S.ai==='gate'?T('Order di bawah skor ini ditahan.','Orders below this score are blocked.'):S.ai==='off'?T('Setup langsung menjadi order tanpa dicek.','Setups become orders without a check.'):T('Hanya mencatat penilaian, tidak menahan order.','Records its verdict, never blocks an order.');
  if(!f){ root.innerHTML=`<p class="empty">${D.err||T('Menghitung prediksi dari data Binance…','Working out the forecast from Binance data…')}</p>`; return; }
  if(root.contains(document.activeElement)&&document.activeElement.id==='aiTest'&&document.activeElement.disabled) return; // a check is running
  const key=sel+f.t, anim=key!==D.key; D.key=key; const foc=root.contains(document.activeElement)?document.activeElement:null, fk=foc&&(foc.id?'#'+foc.id:foc.dataset.advsym?`[data-advsym="${foc.dataset.advsym}"]`:null);
  root.innerHTML=`${D.sample?`<div class="adv-sample">${T(`Contoh dengan data nyata ${dd(f.t)}. Prediksi live muncul di aplikasi Patronos.`,`Example with real data from ${dd(f.t)}. Live forecasts appear in the Patronos app.`)}</div>`:D.err?`<div class="adv-sample">${D.err}</div>`:''}${coins()}
   <div class="adv-main"><div class="adv-chart ${anim?'adv-in':''}" id="advChart">${chart()}</div><div class="adv-side">${side()}</div></div>
   <div class="adv-sec">${check()}${record()}</div>
   <details id="advLog" ${logOpen?'open':''}><summary>${T('Riwayat cek trade','Trade check history')} (${AI.reviews.length})</summary>${logTbl()}</details>
   <details id="advAbout" ${aboutOpen?'open':''}><summary>${T('Seberapa bisa dipercaya prediksi ini?','How far can you trust this forecast?')}</summary>${about()}</details>`;
  if(fk){ const e=root.querySelector(fk); if(e) e.focus({preventScroll:true}); }
}
/* ---------- events (delegated, the body is redrawn) ---------- */
root.addEventListener('click',e=>{ const c=e.target.closest('[data-advsym]'); if(c){ const t=q(`#symTabs [data-sym="${c.dataset.advsym}"]`); if(t) t.click(); render(); return; } if(e.target.closest('#aiTest')) aiTestRun(); });
root.addEventListener('toggle',e=>{ if(e.target.id==='advLog') logOpen=e.target.open; if(e.target.id==='advAbout') aboutOpen=e.target.open; },true);
const tipOff=()=>{ const t=q('#advTip'), x=q('#advX'); if(t) t.hidden=true; if(x) x.setAttribute('visibility','hidden'); };
root.addEventListener('pointermove',e=>{ const box=q('#advChart'), svg=box&&box.querySelector('svg'); if(!svg||!svg.contains(e.target)||!G) return tipOff();
  const r=svg.getBoundingClientRect(), px=(e.clientX-r.left)*G.W/r.width; if(px>G.W-G.R+4) return tipOff();
  let h=px<=G.x0?Math.round((px-G.x0)/((G.x0-G.L)/47)):Math.round((px-G.x0)/((G.W-G.R-G.x0)/24)); h=Math.max(-47,Math.min(24,h)); const f=G.f, X0=G.xs(h), t=q('#advTip'), l=q('#advX');
  l.setAttribute('x1',X0); l.setAttribute('x2',X0); l.setAttribute('visibility','visible'); const c=G.cs[G.cs.length-1+h];
  t.innerHTML=h<=0?`${dd(f.t+h*H1)} ${hh(f.t+h*H1)}<br><b>${pfmt(c.c)}</b>`:`${dd(f.t+h*H1)} ${hh(f.t+h*H1)} (+${h}h)<br>80%: <b>${pfmt(band(f,'k80',h,-1))} – ${pfmt(band(f,'k80',h,1))}</b><br>50%: ${pfmt(band(f,'k50',h,-1))} – ${pfmt(band(f,'k50',h,1))}`;
  t.hidden=false; const xx=X0*r.width/G.W; t.style.top='6px'; t.style.left=Math.max(0,Math.min(r.width-t.offsetWidth,xx>r.width/2?xx-t.offsetWidth-10:xx+10))+'px'; });
root.addEventListener('pointerleave',tipOff);
let hover=false; root.addEventListener('pointerenter',()=>hover=true); root.addEventListener('pointerleave',()=>hover=false);
q('#aiSeg').addEventListener('click',()=>setTimeout(render,0));
q('#symTabs').addEventListener('click',()=>setTimeout(render,0)); let rz=0; addEventListener('resize',()=>{ clearTimeout(rz); rz=setTimeout(render,150); });

/* What the server AI (when set up) gets to see of the forecast. */
ADV={render,forecast(s){ const f=D.f[s]; if(!f||D.sample) return null; const r=f.range[4], g=f.range[24]; return {range80Next4h:[+r.lo80.toPrecision(6),+r.hi80.toPrecision(6)],range80Next24h:[+g.lo80.toPrecision(6),+g.hi80.toPrecision(6)],direction4h:f.lean>0?'up':f.lean<0?'down':'unclear'}; }};
const tick=async()=>{ if(!visible()||document.hidden) return; await load(); if(await settle(false)) render(); else if(!hover&&D.f[sel]) render(); };
setInterval(tick,5000); setTimeout(()=>{ render(); tick(); },300); q('#btnView')&&q('#btnView').addEventListener('click',()=>setTimeout(()=>{ render(); tick(); },60));
new MutationObserver(()=>{ if(visible()&&!root.querySelector('.adv-chart')) { render(); tick(); } }).observe(q('#pAI'),{attributes:true,attributeFilter:['class']});
})();
