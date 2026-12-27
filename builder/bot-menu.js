/* Bot settings: one menu for the two bots, Patronos Breakout and Patronos Day Trade Trial. Shows only what changes how one of them trades; every other field of
   bot_config.strategy keeps its saved value. Used when the server bot runs the 30m breakout (one of the two, or both next to each other). Everyone else keeps the older dialogs
   (builder.js, onboard.js botSetup). A save reads the row first and writes only the settings that were tapped here. */
(function botMenu(){ const q=s=>document.querySelector(s), T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=()=>window.__obAcct||null, ACX=()=>{ const o=OBA(); return o?o.get()||{}:{}; };
const esc3=x=>String(x).replace(/[<>&"]/g,''), n0=v=>Math.abs(Math.round(v)).toLocaleString('en-US'), $0=v=>'$'+n0(v), BO='Patronos Breakout';
const d=document.createElement('dialog'); d.id='dlgBM'; d.className='wide'; d.setAttribute('aria-labelledby','bmT'); document.body.appendChild(d);
let tab='main', asked, ed={}, busy=false, note='', bad=false;
/* c = {b, s}: the row as saved and its strategy, null when this menu does not fit */
const cfg=()=>{ const A=ACX(), b=A.user&&A.bot; if(!b||!b.strategy) return null; const s=SB.normSpec(b.strategy); return s.entry.type==='breakout30'?{b,s}:null; };
const clk=m=>{ m=((Math.round(m)%1440)+1440)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
const at=(tz,m)=>{ const n=new Date(), f=z=>+new Date(n.toLocaleString('en-US',z?{timeZone:z}:{})); return clk(m+(f()-f(tz))/6e4); }; // a city's clock time on this phone's clock
const utc0=()=>at('UTC',0), ny0=()=>at('America/New_York',0);
/* London open to New York close: the two sessions and the gap between them, in UTC so it fits summer and winter */
const LN={hours:'sessions',sessions:['london','newyork'],custom:{on:true,from:660,to:870},days:'week'};
const hourOf=s=>s.hours==='any'&&s.days==='all'?'any':s.hours==='ny'?'ny':s.hours==='sessions'&&s.days==='week'&&s.custom.on&&s.custom.from===660&&s.custom.to===870&&[...s.sessions].sort().join()==='london,newyork'?'ln':'own';
/* which bots trade: 'main' = Breakout, 'trial' = the Day Trade Trial, 'both' = next to each other */
const runs=s=>!s.trial.on?'main':s.trial.beside?'both':'trial';
const lossOf=s=>s.size.usd||s.size.cap||0;
/* What each control writes, on the row {s, b} that was just read. Loss stops also set the older per-day stop in R aside, as the server counts in % of the balance. */
const lim=(r,x)=>{ r.s.limits={...r.s.limits,dayLossR:50,beFree:true,...x}; };
const PUT={
  loss:(r,v)=>{ r.s.size={...r.s.size,full:false,...(r.s.size.usd?{usd:+v}:{cap:+v,usd:0})}; },
  margin:(r,v)=>{ r.b.margin_usd=+v; }, lev:(r,v)=>{ r.b.leverage=Math.round(+v); r.s.fut={...r.s.fut,follow:false}; },
  rr:(r,v)=>{ r.s.brk={...r.s.brk,rr:+v}; if(+v<=r.s.mng.part) r.s.mng={...r.s.mng,part:1}; if(+v<=r.s.mng.be) r.s.mng={...r.s.mng,be:1}; },
  hours:(r,v)=>{ if(v==='any') Object.assign(r.s,{hours:'any',days:'all'}); else if(v==='ny') r.s.hours='ny'; else if(v==='ln') Object.assign(r.s,LN); },
  open:(r,v)=>lim(r,{maxOpen:+v}), losses:(r,v)=>lim(r,{losses:+v}),
  tmargin:(r,v)=>{ r.s.trial={...r.s.trial,margin:+v}; }, tlev:(r,v)=>{ r.s.trial={...r.s.trial,lev:Math.round(+v)}; }, trr:(r,v)=>{ r.s.trial={...r.s.trial,rr:+v}; }, tout:(r,v)=>{ r.s.trial={...r.s.trial,trail:+v===1}; }, topen:(r,v)=>{ r.s.trial={...r.s.trial,maxOpen:+v}; }, tloss:(r,v)=>{ r.s.trial={...r.s.trial,losses:+v}; },
  day:(r,v)=>lim(r,{dayPct:+v}), week:(r,v)=>lim(r,{weekPct:+v}), use:(r,v)=>{ const z=r.s.trial, was=runs(r.s); r.s.trial={...z,on:v!=='main',beside:v==='both',since:v==='both'&&was!=='both'?Date.now():z.since}; } };
function apply(c,e){ const r={s:SB.normSpec(c.s),b:{margin_usd:c.b.margin_usd==null?null:+c.b.margin_usd,leverage:+c.b.leverage||5}}; Object.keys(e).forEach(k=>PUT[k](r,e[k])); r.s=SB.normSpec(r.s); return r; }
const same=(c,e)=>JSON.stringify(apply(c,e))===JSON.stringify(apply(c,{}));
window.__botMenuApply=apply;

/* {id, name, v, o: [[value, label]], cap, num: [min, max, unit], nv: the number in the box when v is not one} : a value that is not on a button gets its own button, so what is saved is always visible */
const none=()=>T('Tanpa','None');
function group(g){ const o=g.o.some(x=>String(x[0])===String(g.v))?g.o:[[g.v,g.own||String(g.v)],...g.o];
  return `<div class="bm-set"><b id="bmL-${g.id}">${g.name}</b><div class="seg" role="group" aria-labelledby="bmL-${g.id}">${o.map(([v,l])=>`<button type="button" data-bm="${g.id}" data-v="${v}" aria-pressed="${String(v)===String(g.v)}">${l}</button>`).join('')}</div>${g.num?`<label class="bm-own"><span>${T('Isi sendiri','Your own')}</span><input type="number" inputmode="decimal" data-bmn="${g.id}" value="${g.nv==null?g.v:g.nv}" min="${g.num[0]}" max="${g.num[1]}" step="any"><span>${g.num[2]}</span></label>`:''}${g.cap?`<p class="cap">${g.cap}</p>`:''}</div>`; }
const COINS_AT=()=>T('Berapa coin bersamaan','Coins at the same time'), upTo=n=>Array.from({length:n},(_,i)=>[i+1,(i+1)+' '+(i?T('coin','coins'):'coin')]);
const MARGINS=()=>[50,100,200,500].map(k=>[k,$0(k)]), LEVS=()=>[20,50,100,125].map(k=>[k,k+'×']), M_NUM=[5,1000,'$'], L_NUM=[1,125,'×'];
const small=p=>p<100?T(' Posisi sekecil ini bisa ditolak Binance karena di bawah batas minimumnya.',' Binance can refuse a position this small, as it is below its minimum.'):'';
const perCoin=()=>T(' Kalau batas leverage satu coin di Binance lebih rendah, posisinya tetap dan margin yang terpakai lebih besar.',' Where Binance allows less leverage on a coin, the position stays the same and uses more margin.');
function mainSets(r){ const s=r.s, L=s.limits, m=r.b.margin_usd, lv=r.b.leverage, loss=lossOf(s), n=s.coins.length, fixed=s.size.usd>0;
  return [
  {id:'loss',name:T('Rugi paling banyak per trade','Most a trade may lose'),v:loss||'pct',own:loss?$0(loss):s.size.maxPct+'% '+T('saldo','balance'),o:[50,100,200,500].map(k=>[k,$0(k)]),num:loss?[10,2000,'$']:null,cap:fixed?T('Setiap kena stop rugi sekitar sebesar ini, ditambah biaya.','Every stop costs about this much, plus fees.'):T('Kalau stopnya jauh, posisi dikecilkan supaya rugi tidak lewat angka ini. Biaya trading belum termasuk.','With a far stop the position is made smaller, so the loss stays within this. Fees come on top.')},
  ...(fixed?[]:[{id:'margin',name:T('Margin per trade','Margin per trade'),v:m||0,own:m?$0(m):T('Otomatis','Automatic'),o:MARGINS(),num:M_NUM,nv:m||''}]),
  {id:'lev',name:'Leverage',v:s.fut.follow?'f':lv,own:s.fut.follow?T('Ikut Binance','As on Binance'):lv+'×',o:LEVS(),num:L_NUM,nv:lv,cap:(!fixed&&m&&!s.fut.follow?T(`Posisi paling besar ${$0(Math.min(m*lv,1e5))}${m*lv>1e5?', batas server':' (margin × leverage)'}.`,`Largest position ${$0(Math.min(m*lv,1e5))}${m*lv>1e5?', the server limit':' (margin × leverage)'}.`)+small(m*lv):'')+perCoin()},
  {id:'rr',name:T('Target untung','Profit target'),v:s.brk.rr,own:'1:'+s.brk.rr,o:[2,3,4,5].map(k=>[k,'1:'+k]),cap:T(`Untung ${s.brk.rr} kali jarak stop.`,`Wins ${s.brk.rr} times the stop distance.`)},
  {id:'hours',name:T('Jam trading','Trading hours'),v:hourOf(s),own:T('Jam sekarang','Current hours'),o:[['ny','New York'],['ln','London + New York'],['any',T('24 jam','24 hours')]],
    cap:{ny:T(`${nyLocal(570)} sampai ${nyLocal(690)} waktu kamu, Senin sampai Jumat.`,`${nyLocal(570)} to ${nyLocal(690)} your time, Monday to Friday.`),ln:T(`${at('Europe/London',480)} sampai ${nyLocal(960)} waktu kamu, Senin sampai Jumat.`,`${at('Europe/London',480)} to ${nyLocal(960)} your time, Monday to Friday.`),any:T('Setiap hari, termasuk akhir pekan.','Every day, weekends included.'),own:esc3((window.__srvWords&&window.__srvWords(s)||{}).when||'')}[hourOf(s)]},
  ...(n>1?[{id:'open',name:COINS_AT(),v:Math.min(L.maxOpen,n),o:upTo(n),cap:T(`Dari ${s.coins.join(', ')}, satu posisi per coin.`,`Out of ${s.coins.join(', ')}, one position per coin.`)}]:[]),
  {id:'losses',name:T('Berhenti setelah kalah berapa kali sehari','Stop for the day after how many losses'),v:L.losses>=20?20:L.losses,own:L.losses+'×',o:[1,2,3,5].map(k=>[k,k+'×']).concat([[20,none()]]),cap:L.losses>=20?T('Jumlah kalah per hari tidak dibatasi.','The number of losses a day is not limited.'):T(`Setelah ${L.losses} kali kalah, bot ini tidak membuka posisi breakout baru sampai hari berikutnya.`,`After ${L.losses} losses this bot opens no new breakout position until the next day.`)} ]; }
function trialSets(r){ const z=r.s.trial, W=window.__trialWords, no=z.losses>=SB.TRIAL.trades; return [
  {id:'tmargin',name:T('Margin per trade','Margin per trade'),v:z.margin,own:$0(z.margin),o:MARGINS(),num:M_NUM,cap:W.used(z)<z.margin*.99?T(`Dengan batas rugi $${z.usd} per trade, margin yang terpakai paling banyak sekitar ${$0(W.used(z))}.`,`With the $${z.usd} loss limit per trade, about ${$0(W.used(z))} of margin is used at most.`):''},
  {id:'tlev',name:'Leverage',v:z.lev,own:z.lev+'×',o:LEVS(),num:L_NUM,cap:W.long(z)+small(z.margin*z.lev)+perCoin()},
  {id:'tout',name:T('Cara keluar','Way out'),v:z.trail?1:0,o:[[1,'Trailing stop'],[0,T('Breakeven + target','Break-even + target')]],cap:z.trail?W.trail():T('Stop pindah ke harga masuk kalau posisi di Binance sudah untung.','The stop moves to the entry price once the position on Binance is in profit.')},
  ...(z.trail?[]:[{id:'trr',name:T('Target untung','Profit target'),v:z.rr,o:[[3,'1:3'],[4,'1:4']],cap:T(`Separuh ditutup di ${z.rr} kali jarak stop, sisanya di level 15 menit berikutnya.`,`Half closes at ${z.rr} times the stop distance, the rest at the next 15-minute level.`)}]),
  {id:'topen',name:COINS_AT(),v:z.maxOpen,o:upTo(SB.TRIAL.coins.length),cap:z.maxOpen>1?T(`Satu posisi per coin. Kalau ${z.maxOpen} posisi kena stop semua, rugi paling banyak sekitar $${z.usd*z.maxOpen}.`,`One position per coin. If all ${z.maxOpen} hit their stop, the loss is up to about $${z.usd*z.maxOpen}.`):T('Posisi baru dibuka setelah posisi sebelumnya ditutup.','A new position opens after the one before it is closed.')},
  {id:'tloss',name:T('Berhenti setelah kalah berapa kali sehari','Stop for the day after how many losses'),v:no?SB.TRIAL.trades:z.losses,own:z.losses+'×',o:[1,2,3,5].map(k=>[k,k+'×']).concat([[SB.TRIAL.trades,none()]]),
    cap:(no?T('Jumlah kalah per hari tidak dibatasi.','The number of losses a day is not limited.'):T(`Setelah ${z.losses} kali kena stop, trial berhenti sampai pukul ${ny0()} waktu kamu.`,`After ${z.losses} stop losses the trial stops until ${ny0()} your time.`))+T(` Paling banyak ${SB.TRIAL.trades} trade sehari.`,` At most ${SB.TRIAL.trades} trades a day.`)} ]; }
function acctSets(r){ const L=r.s.limits, B=window.__srvBot&&window.__srvBot(), w=B&&B.wallet, usdP=p=>w>0?T(` (sekitar ${$0(w*p/100)} sekarang)`,` (about ${$0(w*p/100)} now)`):''; return [
  {id:'day',name:T('Batas rugi harian','Daily loss limit'),v:L.dayPct,own:L.dayPct+'%',o:[3,5,10,20].map(k=>[k,k+'%']).concat([[0,none()]]),num:[0,90,'%'],cap:L.dayPct?T(`Kalau rugi hari itu sampai ${L.dayPct}% saldo Futures${usdP(L.dayPct)}, tidak ada posisi baru sampai pukul ${utc0()} waktu kamu.`,`Once the day's loss reaches ${L.dayPct}% of the Futures balance${usdP(L.dayPct)}, nothing new opens until ${utc0()} your time.`):T('Rugi per hari tidak dibatasi.','The loss in a day is not limited.')},
  {id:'week',name:T('Batas rugi mingguan','Weekly loss limit'),v:L.weekPct,own:L.weekPct+'%',o:[10,20,40].map(k=>[k,k+'%']).concat([[0,none()]]),cap:L.weekPct?T(`Kalau rugi minggu itu sampai ${L.weekPct}% saldo Futures${usdP(L.weekPct)}, tidak ada posisi baru sampai Senin pukul ${utc0()}.`,`Once the week's loss reaches ${L.weekPct}% of the Futures balance${usdP(L.weekPct)}, nothing new opens until Monday ${utc0()}.`):T('Rugi per minggu tidak dibatasi.','The loss in a week is not limited.')} ]; }
/* The four-year result of exactly these settings, worked out in the app (builder/tester.js). */
function mainTest(r){ const s=r.s, t=window.__sbTest&&window.__sbTest(s,r.b,true); if(!t) return t===undefined?T('Memuat tes 4 tahun…','Loading the 4-year test…'):T('Gabungan setelan ini belum dites 4 tahun.','This combination has no 4-year test.');
  if(t.bust) return T('Tes 4 tahun breakout dari $5,000: <b class="dn">saldo habis</b>.','4-year breakout test from $5,000: <b class="dn">the balance was used up</b>.');
  const u=Math.round(t.usd/50)*50, m=`<b class="${u<0?'dn':'up'}">${u<0?'−':'+'}${$0(u)} (${u<0?'−':'+'}${n0(t.usd/50)}%)</b>`, dr=t.drop?$0(t.drop):t.dd+'%';
  return T(`Tes 4 tahun breakout dari $5,000: ${m}, turun terdalam <b>${dr}</b>. Sudah termasuk biaya${s.trend.on?', belum termasuk tren 4 jam':''}. Hasil ke depan bisa berbeda.`,`4-year breakout test from $5,000: ${m}, deepest drop <b>${dr}</b>. Fees included${s.trend.on?', without the 4-hour trend':''}. Future results can differ.`); }
/* Strategies from the older menus that would still trade next to these two: shown only while one is on, so nothing runs unseen. */
const EXTRA=[['trend',()=>T('Tren 4 jam di 10 coin lain','4-hour trend on 10 other coins')],['gold',()=>T('Emas (XAUUSDT)','Gold (XAUUSDT)')],['px',()=>'Day Trade New York'],['goal',()=>T('Mode agresif','Aggressive mode')]]; EXTRA.forEach(([k])=>{ PUT['x_'+k]=(r,v)=>{ r.s[k]={...r.s[k],on:v==='1'}; }; });
const extras=c=>EXTRA.filter(([k])=>c.s[k].on);

function html(){ const c=cfg(); if(!c) return ''; const r=apply(c,ed), on=runs(c.s), used=id=>on==='both'||on===id, nm=id=>id==='trial'?SB.TRIAL.name:BO, dirty=!same(c,ed), x=extras(c), live=window.__bxLive;
  const t=id=>`<button type="button" role="tab" id="bmTab-${id}" aria-controls="bmPanel" aria-selected="${tab===id}" tabindex="${tab===id?0:-1}" data-bmt="${id}"><b>${nm(id)}</b><span${used(id)?' class="on"':''}>${used(id)?c.b.enabled?T('Dipakai','In use'):T('Dipilih','Chosen'):T('Tidak dipakai','Not in use')}</span></button>`;
  return `<form method="dialog" class="dl bm"><div class="bm-hd"><h3 id="bmT">${T('Setelan bot','Bot settings')}</h3><button class="btn" value="ok">${T('Tutup','Close')}</button></div>
  <label class="set-r bm-on"><span><b>${T('Bot menyala','Bot is on')}</b><small>${!c.b.binance?T('Simulasi saja, order tidak dikirim ke Binance.','Simulation only, no orders go to Binance.'):live?T('Order dikirim ke Binance dengan uang asli.','Orders go to Binance with real money.'):T('Order dikirim ke Binance Demo (uang latihan).','Orders go to Binance Demo (practice money).')}</small></span><input type="checkbox" role="switch" id="bmOn" ${c.b.enabled?'checked':''} ${busy?'disabled':''}></label>
  ${group({id:'use',name:T('Bot yang jalan','Which bot runs'),v:runs(r.s),o:[['main','Breakout'],['trial','Day Trade Trial'],['both',T('Keduanya','Both')]],cap:runs(r.s)==='both'?T('Kedua bot membuka posisi sendiri-sendiri dan hasilnya dihitung terpisah. Satu coin hanya bisa dipegang satu bot pada saat yang sama.','Both bots open their own positions and their results are counted separately. One coin can only be held by one bot at a time.'):T(`Hanya ${nm(runs(r.s))} yang membuka posisi baru. Posisi yang sudah terbuka tetap dijaga.`,`Only ${nm(runs(r.s))} opens new positions. Open positions are still looked after.`)})}
  ${on==='both'?`<div class="bm-cmp">${window.__botCompare()}</div>`:''}
  <div class="bm-tabs" role="tablist" aria-label="Bot">${t('main')}${t('trial')}</div>
  <div id="bmPanel" role="tabpanel" aria-labelledby="bmTab-${tab}">
  <p class="bm-lead">${tab==='trial'?T('Mengikuti tren 15 menit. Masuk saat harga bereaksi di fair value gap (FVG) 15 menit dan berbalik arah di 1 menit, hanya di coin terkuat atau terlemah. BTC, ETH, SOL, XRP, 24 jam.','Follows the 15-minute trend. Enters when price reacts at a 15-minute fair value gap (FVG) and turns on 1 minute, only on the strongest or weakest coin. BTC, ETH, SOL, XRP, 24 hours.'):T('Masuk saat candle 30 menit menembus batas harga sebelumnya.','Enters when a 30-minute candle breaks the earlier price range.')}</p>
  ${(tab==='trial'?trialSets(r):mainSets(r)).map(group).join('')}
  <p class="bm-test">${tab==='trial'?window.__trialWords.test(r.s.trial):mainTest(r)}</p>
  ${tab==='trial'?`<button type="button" class="btn bm-more" id="bmPlan">${T('Rencana per coin dan cara kerja','Plan per coin and how it works')}</button>`:''}</div>
  <h4>${T('Batas rugi akun, berlaku untuk kedua bot','Account loss limits, for both bots')}</h4>${live?`<p class="cap">${T('Dengan uang asli, server memakai batasnya sendiri: 3% sehari dan 6% seminggu.','With real money the server uses its own limits: 3% a day and 6% a week.')}</p>`:''}${acctSets(r).map(group).join('')}
  ${x.length?`<h4>${T('Strategi lain yang masih menyala','Other strategies still on')}</h4>${x.map(([k,l])=>group({id:'x_'+k,name:l(),v:r.s[k].on?'1':'0',o:[['1',T('Menyala','On')],['0',T('Mati','Off')]]})).join('')}`:''}
  <div class="bm-foot"><p class="cap${bad?' bad':''}" role="status">${note||(dirty?T('Ada perubahan yang belum disimpan.','There are unsaved changes.'):'')}</p><div class="act"><button type="button" class="btn" id="bmUndo" ${dirty?'':'hidden'}>${T('Batalkan','Undo')}</button><button type="button" class="btn amber" id="bmSave" ${dirty&&!busy?'':'disabled'}>${busy?T('Menyimpan…','Saving…'):T('Simpan','Save')}</button></div></div></form>`; }
/* Redrawn after every tap; a number being typed is left alone, and focus and scroll stay where they were. */
let last='', ready=false; const waiting=()=>{ try{ return !ready&&!cfg()&&!!localStorage.getItem('patronos.cloud.auth'); }catch(e){ return false; } }; // signed in, but the bot's row is not read yet
const loading=()=>`<form method="dialog" class="dl bm"><div class="bm-hd"><h3 id="bmT">${T('Setelan bot','Bot settings')}</h3><button class="btn" value="ok">${T('Tutup','Close')}</button></div><p class="bm-lead" role="status">${T('Memuat setelan bot. Kalau lama, cek koneksi internet.','Loading the bot settings. If this takes long, check the internet connection.')}</p></form>`;
function paint(){ if(!d.open) return; const h=html()||(waiting()?loading():''); if(!h){ d.close(); return; } if(h===last) return; const f=d.contains(document.activeElement)?document.activeElement:null, y=d.scrollTop; if(f&&f.dataset.bmn&&f.value!==f.defaultValue) return;
  const key=!f?'':f.id?'#'+f.id:f.dataset.bmn?`[data-bmn="${f.dataset.bmn}"]`:f.dataset.bm?`[data-bm="${f.dataset.bm}"][data-v="${f.dataset.v}"]`:f.dataset.bmt?`[data-bmt="${f.dataset.bmt}"]`:''; last=h; d.innerHTML=h; d.scrollTop=y; const n=key&&d.querySelector(key); if(n) n.focus({preventScroll:true}); }
async function save(extra,row){ if(busy||!cfg()) return; const e={...ed,...extra}; busy=true; note=''; bad=false; paint();
  try{ await OBA().fresh(); const c=cfg(); if(!c) throw new Error(T('strategi bot sudah berubah. Buka lagi menu ini.','the bot\'s strategy has changed. Open this menu again.'));
    if(window.__sbUnknown&&window.__sbUnknown(c.b.strategy)) throw new Error(T('aplikasi ini versi lama. Tutup lalu buka lagi.','this app is an older version. Close it and open it again.'));
    if(row) await OBA().save(row);
    else { const r=apply(c,e), touched=k=>k in e; if(/^Patronos Breakout/.test(r.s.name)) r.s.name=BO;
      await OBA().save({strategy:r.s,any_hour:r.s.hours!=='ny',...(touched('margin')?{margin_usd:r.b.margin_usd}:{}),...(touched('lev')?{leverage:r.b.leverage}:{})}); ed={}; }
    const now=cfg(), on=runs(now.s); note=!now.b.enabled?T('Tersimpan. Bot sedang mati, jadi tidak ada posisi baru.','Saved. The bot is off, so nothing new opens.'):!row&&on!=='both'&&tab!==on&&!e.use?T('Tersimpan. Setelan bot ini berlaku saat kamu memakainya.','Saved. This bot\'s settings apply once you use it.'):T('Tersimpan. Berlaku mulai cek berikutnya, paling lama 5 menit.','Saved. Used from the next check, within 5 minutes.'); }
  catch(x){ bad=true; note=T('Belum tersimpan: ','Not saved: ')+esc3(x&&x.message||x); } busy=false; last=''; paint(); }
d.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b||busy) return;
  if(b.dataset.bm){ if(b.dataset.v==='pct'||b.dataset.v==='own'||b.dataset.v==='f'||b.dataset.bm==='margin'&&b.dataset.v==='0') return; ed[b.dataset.bm]=b.dataset.v; note=''; bad=false; paint(); }
  else if(b.dataset.bmt){ tab=b.dataset.bmt; note=''; bad=false; paint(); }
  else if(b.id==='bmUndo'){ ed={}; note=''; bad=false; paint(); const t=d.querySelector('[data-bmt][aria-selected="true"]'); if(t) t.focus({preventScroll:true}); } else if(b.id==='bmSave') save(); else if(b.id==='bmPlan'){ d.close(); window.__trialOpen(); } });
d.addEventListener('keydown',e=>{ if(e.target.dataset.bmt&&/^Arrow(Left|Right)$/.test(e.key)){ e.preventDefault(); tab=tab==='main'?'trial':'main'; note=''; paint(); const t=d.querySelector(`[data-bmt="${tab}"]`); if(t) t.focus({preventScroll:true}); }
  if(e.target.dataset.bmn&&e.key==='Enter'){ e.preventDefault(); e.target.blur(); } });
d.addEventListener('change',e=>{ const t=e.target; if(t.id==='bmOn'){ save(null,{enabled:t.checked}); return; } const k=t.dataset.bmn; if(!k) return; const v=parseFloat(t.value), lo=+t.min, hi=+t.max; bad=false; note='';
  if(isFinite(v)){ const w=Math.max(lo,Math.min(hi,v)); ed[k]=w; if(w!==v) note=T(`Paling kecil ${lo}, paling besar ${hi}.`,`Smallest ${lo}, largest ${hi}.`); } t.defaultValue=t.value; last=''; paint(); });
/* Opens the menu on a bot's tab; false when this account has no server bot with the breakout, so the caller opens its older dialog. */
window.__botMenu=id=>{ const c=cfg(); if(!c&&!waiting()) return false; document.querySelectorAll('dialog[open]').forEach(x=>{ if(x!==d) x.close(); }); asked=id; tab=id||(c&&c.s.trial.on?'trial':'main'); ed={}; note=''; bad=false; last=''; if(!d.open) d.showModal(); paint(); d.scrollTop=0; return true; };
window.__botMenuFits=()=>!!cfg();
/* One way in: the old "My strategy" and "Risk" buttons in the top bar are hidden while this menu is the one that counts. */
const doors=()=>{ const f=cfg()?'none':''; ['#sbBtn','#btnRiskAdv'].forEach(k=>{ const b=q(k); if(b&&b.style.display!==f) b.style.display=f; }); if(d.open) paint(); };
addEventListener('patronos:bot',()=>{ if(ready) return; ready=true; const c=cfg(); if(!d.open) return; if(c){ if(!asked) tab=c.s.trial.on?'trial':'main'; } else { d.close(); const b=q('#sbBtn'); if(b) b.click(); } }); // no breakout bot after all: the older dialog
['patronos:bot','patronos:pack'].forEach(n=>addEventListener(n,doors)); setInterval(()=>{ if(!document.hidden) doors(); },3000); setTimeout(doors,50);
})();
