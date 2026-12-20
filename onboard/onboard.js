/* Patronos onboarding + accounts (Dec 2026)
   1. Guided tour for new users (spotlight, skippable, replay from Help), Indonesian or English.
   2. Help: getting-started checklist, plain-language glossary, FAQ, the strategy window in local time.
   3. Tips: tap a technical word on the desk (NAV, Fair value gap, ...) to see what it means.
   4. Account: sign in with Supabase, cloud copy of settings + paper results, server bot (24/7, paper) switch.
   Runs inside the desk script (needs store, REC, acctNow, toast, onHost). Desk code is not edited. */
(function onboarding(){
'use strict';
const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SB_URL='https://cwilefrymitwhdxqbnuo.supabase.co', SB_KEY='sb_publishable_w6luTCb9VgE-cywqtOmPew_7zMnSida';
const APP_URL='https://patronos-quant-bot.vercel.app';

/* ---------- language ---------- */
let LANG=store.get('ob.lang',null)||((navigator.language||'').toLowerCase().startsWith('id')?'id':'en');
const T=(id,en)=>LANG==='id'?id:en;

/* ---------- strategy window (New York 9:30-11:30) in the user's own time ---------- */
const nyMin=t=>{ const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)); return (+p.find(x=>x.type==='hour').value)*60+(+p.find(x=>x.type==='minute').value); };
const hm=t=>new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
const tz=()=>{ try{ return new Intl.DateTimeFormat([], {timeZoneName:'short'}).formatToParts(new Date()).find(x=>x.type==='timeZoneName').value; }catch(e){ return ''; } };
function nyWindow(now=Date.now()){
  const m=nyMin(now), base=now-(now%6e4);
  if(m>=570&&m<690) return {open:true,start:base-(m-570)*6e4,end:base+(690-m)*6e4};
  const start=base+((m<570?570-m:1440-m+570))*6e4; return {open:false,start,end:start+120*6e4};
}
const dur=ms=>{ const m=Math.max(0,Math.round(ms/6e4)); return m<60?m+T(' mnt',' min'):Math.floor(m/60)+T(' j ','h ')+(m%60)+T(' mnt','m'); };
const winText=()=>{ const w=nyWindow(); return w.open?T(`Buka sekarang, tutup ${hm(w.end)}`,`Open now, closes ${hm(w.end)}`):T(`Buka ${hm(w.start)} (${dur(w.start-Date.now())} lagi)`,`Opens ${hm(w.start)} (in ${dur(w.start-Date.now())})`); };
const winRange=()=>{ const w=nyWindow(); return `${hm(w.start)}–${hm(w.end)} ${tz()}`; };

/* header stat: when the bot can trade (instead of engine latency in Simple view) */
const lat=q('#hLat'); if(lat){ lat.closest('.hstat').classList.add('ob-lat');
  lat.closest('.hstat').insertAdjacentHTML('beforebegin','<div class="hstat ob-win" title=""><span id="obWinL"></span><b id="obWin">—</b></div>'); }
function winTick(){ const w=nyWindow(), el=q('#obWin'); if(!el) return; q('#obWinL').textContent=T('Jam trading bot','Bot trading hours');
  el.textContent=w.open?T('Buka · s/d '+hm(w.end),'Open · until '+hm(w.end)):hm(w.start)+'–'+hm(w.end);
  el.classList.toggle('ob-open',w.open); el.parentElement.title=T(`Strategi hanya entry saat pembukaan New York (9:30–11:30 NY) = ${winRange()} waktu kamu. ${winText()}.`,`The strategy only enters during the New York open (9:30–11:30 NY) = ${winRange()} your time. ${winText()}.`); }
setInterval(winTick,15000); winTick();

/* ---------- glossary ---------- */
const GL=[
 ['NAV',T('Nilai akun sekarang: modal + untung/rugi yang sudah ditutup + yang masih berjalan.','Account value now: starting capital + closed and open profit/loss.')],
 ['Paper',T('Uang simulasi. Order tidak dikirim ke bursa. Cocok untuk belajar dan menguji strategi.','Simulated money. No order reaches an exchange. For learning and testing the strategy.')],
 ['Autopilot',T('Kalau ON, bot membuka posisi sendiri saat semua syarat strategi terpenuhi. Kalau OFF, bot hanya mengamati.','When on, the bot opens trades by itself once every rule of the strategy is met. Off = it only watches.')],
 ['Change of character',T('Harga menutup candle menembus swing terakhir: tanda arah mulai berbalik.','Price closes through the last swing: the first sign the direction is turning.')],
 ['Fair value gap',T('Celah harga yang ditinggalkan gerakan cepat (3 candle). Harga sering kembali ke celah ini; bot pasang order di tengahnya.','A price gap left by a fast 3-candle move. Price often comes back to it; the bot places its order in the middle of it.')],
 ['61.8% retracement',T('Seberapa jauh harga mundur dari gerakan terakhir. Area 50–61.8% adalah zona entry favorit strategi ini.','How far price pulls back from the last move. 50–61.8% is the entry zone this strategy wants.')],
 ['Higher timeframe',T('Grafik lebih besar (1 jam) untuk melihat arah utama. Bot tidak melawan arah ini.','A bigger chart (1 hour) for the main direction. The bot does not trade against it.')],
 ['Confluence',T('Jumlah alasan tambahan yang mendukung setup. Makin banyak, makin kuat.','How many extra reasons back the setup. More is stronger.')],
 ['Quant sleeve',T('Model statistik kedua yang berjalan "shadow" (hanya dicatat, tidak trading) sampai terbukti.','A second, statistical model that runs in shadow (logged, no trades) until it proves itself.')],
 ['Expectancy',T('Rata-rata untung/rugi per trade dalam R. Di atas 0 = strategi menghasilkan dalam jangka panjang.','Average result per trade in R. Above 0 means the strategy makes money over time.')],
 ['R',T('Satu R = jumlah yang kamu risikokan di satu trade (jarak ke stop loss). Target strategi ini 4R.','One R = what you risk on one trade (distance to the stop loss). This strategy aims for 4R.')],
 ['Stop loss',T('Harga di mana posisi otomatis ditutup untuk membatasi rugi.','The price where a trade closes itself to cap the loss.')],
 ['Break-even',T('Stop dipindah ke harga entry, jadi trade itu tidak bisa rugi lagi.','The stop moves to the entry price, so that trade can no longer lose.')],
 ['Daily loss limit',T('Batas rugi harian. Kalau tercapai, autopilot berhenti sampai besok.','Daily loss cap. When reached, autopilot pauses until tomorrow.')],
 ['Risk per trade',T('Berapa persen modal yang dipertaruhkan per trade. 1% artinya rugi maksimal $100 dari $10.000.','Percent of capital risked per trade. 1% = at most $100 of $10,000.')],
 ['Venues',T('Pengaturan bursa: akun Binance, token server, leverage dan margin.','Exchange settings: Binance account, server token, leverage and margin.')],
 ['Testnet',T('Bursa latihan Binance dengan dana palsu. Server Patronos memakai testnet secara default.','Binance practice exchange with fake funds. The Patronos server uses it by default.')],
 ['Leverage',T('Pinjaman dari bursa yang memperbesar posisi. Untung dan rugi ikut membesar.','Exchange borrowing that makes a position bigger. Gains and losses grow with it.')],
 ['Liquidity sweep',T('Harga sempat menembus high/low sebelumnya (mengambil stop orang lain) lalu berbalik.','Price pokes through an earlier high/low (taking other traders\' stops), then turns.')],
 ['Server bot',T('Bot di server Patronos yang jalan 24/7 walau aplikasi ditutup (akun paper).','The bot on the Patronos server that keeps running when the app is closed (paper account).')]
];
const GLMAP=new Map(GL.map(([k,v])=>[k.toLowerCase(),v]));

/* tap/hover a technical word on the desk for a short explanation */
const tip=document.createElement('div'); tip.className='ob-tip'; tip.setAttribute('role','tooltip'); tip.setAttribute('aria-hidden','true'); document.body.appendChild(tip);
let tipFor=null, tipPinned=false;
function tipShow(el){ const v=GLMAP.get(el.dataset.obTerm); if(!v) return; tipFor=el; tipY=scrollY; tip.innerHTML=`<b>${esc(el.textContent.trim())}</b>${esc(v)}`; tip.classList.add('on'); tip.removeAttribute('aria-hidden');
  const r=el.getBoundingClientRect(), w=Math.min(280,innerWidth-24); tip.style.width=w+'px';
  tip.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left))+'px'; const th=tip.offsetHeight; tip.style.top=(r.bottom+8+th>innerHeight?r.top-th-8:r.bottom+8)+'px'; }
const tipHide=()=>{ tip.classList.remove('on'); tip.setAttribute('aria-hidden','true'); tipFor=null; tipPinned=false; };
function termScan(){ if(store.get('ob.tips',true)===false) return;
  qa('main .hstat span, header .hstat span, main h2, main b, main .k, main dt, main th').forEach(el=>{ if(el.dataset.obTerm||el.children.length) return;
    const k=el.textContent.trim().toLowerCase(); if(GLMAP.has(k)){ el.dataset.obTerm=k; el.classList.add('ob-term'); el.tabIndex=0; } }); }
document.addEventListener('click',e=>{ const t=e.target.closest('.ob-term'); if(t){ e.stopPropagation(); if(tipFor===t&&tipPinned){ tipHide(); } else { tipShow(t); tipPinned=true; } } else if(!e.target.closest('.ob-tip')) tipHide(); },true);
document.addEventListener('mouseover',e=>{ const t=e.target.closest&&e.target.closest('.ob-term'); if(t&&matchMedia('(hover:hover)').matches) tipShow(t); });
document.addEventListener('mouseout',e=>{ if(!tipPinned&&e.target.closest&&e.target.closest('.ob-term')&&matchMedia('(hover:hover)').matches) tipHide(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') tipHide(); if((e.key==='Enter'||e.key===' ')&&document.activeElement&&document.activeElement.classList.contains('ob-term')){ e.preventDefault(); tipShow(document.activeElement); } });
let tipY=0; addEventListener('scroll',()=>{ if(tipFor&&Math.abs(scrollY-tipY)>60) tipHide(); },{passive:true});
setInterval(termScan,4000); setTimeout(termScan,1500);

/* ---------- top bar: Help + Account ---------- */
const theme=q('#btnTheme');
theme.insertAdjacentHTML('beforebegin',`<button class="btn" id="obHelpBtn" title=""><span aria-hidden="true" class="ob-q">?</span><span id="obHelpTxt"></span></button><button class="btn" id="obAcctBtn"><span class="ob-av" id="obAv" aria-hidden="true"></span><span id="obAcctTxt"></span></button>`);
function topLabels(){ q('#obHelpTxt').textContent=T('Bantuan','Help'); q('#obHelpBtn').title=T('Panduan, istilah, tur','Guide, glossary, tour'); acctLabel(); winTick(); }

/* ---------- dialogs ---------- */
document.body.insertAdjacentHTML('beforeend',`<dialog id="dlgHelp" class="wide ob-dlg"><form method="dialog" class="dl"><div class="ob-hd"><h3 id="hlpT"></h3><div class="seg" id="obLang" role="group" aria-label="Language"><button type="button" data-l="id">ID</button><button type="button" data-l="en">EN</button></div></div>
  <div class="seg ob-tabs" id="hlpTabs" role="tablist"></div><div id="hlpBody" class="ob-body"></div>
  <div class="act"><button type="button" class="btn" id="hlpTour"></button><button class="btn amber" value="ok" id="hlpClose"></button></div></form></dialog>
<dialog id="dlgAcct" class="ob-dlg"><form method="dialog" class="dl" id="acForm"><div id="acBody"></div></form></dialog>
<div id="obTour" hidden><div class="ob-hole" id="obHole"></div><div class="ob-card" id="obCard" role="dialog" aria-live="polite"></div></div>`);
q('#obLang').addEventListener('click',e=>{ const b=e.target.closest('[data-l]'); if(!b) return; LANG=b.dataset.l; store.set('ob.lang',LANG); qa('.ob-term').forEach(x=>{ x.classList.remove('ob-term'); delete x.dataset.obTerm; }); GL.length=0; location.reload(); });

/* ---------- getting started checklist ---------- */
function steps(){ const rec=(REC&&REC.paper)||[], live=rec.filter(r=>r.src==='live');
  return [
   [!!store.get('acctMode',null),T('Pilih akun (Paper dulu)','Choose an account (start with Paper)'),T('Tombol Paper | Real di atas.','The Paper | Real switch at the top.')],
   [!!store.get('ob.tourDone',false),T('Ikuti tur 1 menit','Take the 1-minute tour'),T('Tombol "Mulai tur" di bawah.','The "Start tour" button below.')],
   [!!AC.user,T('Buat akun gratis','Create a free account'),T('Hasil dan pengaturan tersimpan di cloud, bisa dibuka di HP dan laptop.','Results and settings are saved in the cloud and open on phone and laptop.')],
   [!!(AC.bot&&AC.bot.enabled),T('Nyalakan bot server 24/7','Turn on the 24/7 server bot'),T('Bot tetap trading (paper) walau aplikasi ditutup.','The bot keeps trading (paper) when the app is closed.')],
   [live.length>=20,T(`Kumpulkan 20 trade paper (${Math.min(live.length,20)}/20)`,`Collect 20 paper trades (${Math.min(live.length,20)}/20)`),T('Baru setelah itu hasil di "Results" cukup untuk dinilai.','Only then do the Results say enough to judge the strategy.')],
   [false,T('Uang asli: belum. Uji dulu di testnet','Real money: not yet. Test on testnet first'),T('Tetap di paper/testnet minimal beberapa minggu. Ini bukan saran keuangan.','Stay on paper/testnet for at least a few weeks. Not financial advice.')]
  ]; }
const FAQ=()=>[
 [T('Kenapa bot belum trading?','Why is the bot not trading?'),T(`Strategi hanya masuk saat pembukaan New York, yaitu ${winRange()} waktu kamu (${winText()}). Di luar jam itu bot hanya mengamati. Setup yang lengkap juga jarang: sering 0–3 trade per hari. Alasan setup ditolak ada di log "setup found but not opened".`,`The strategy only enters during the New York open, ${winRange()} your time (${winText()}). Outside it the bot only watches. Full setups are rare too: often 0–3 a day. Why a setup was skipped is written in the log.`)],
 [T('Apakah uang saya aman?','Is my money safe?'),T('Paper tidak pernah menyentuh uang. Mode Real butuh server Patronos dengan API key Binance kamu sendiri; server memakai testnet (dana latihan) kecuali pemiliknya sengaja mengubahnya. Jangan pernah aktifkan izin withdraw di API key.','Paper never touches money. Real needs your own Binance API key on your Patronos server, which stays on testnet (practice funds) unless its owner deliberately switches it. Never allow withdrawals on the key.')],
 [T('Apa yang terjadi kalau aplikasi saya tutup?','What happens when I close the app?'),T('Bot di aplikasi berhenti. Posisi paper disimpan dan dicek lagi saat dibuka. Supaya tetap jalan, masuk akun lalu nyalakan "Bot server 24/7".','The in-app bot stops. Paper positions are saved and checked again when you return. To keep trading, sign in and turn on the 24/7 server bot.')],
 [T('Bagaimana tahu strateginya bagus?','How do I know the strategy works?'),T('Belum terbukti. Uji 90 hari kami (sampai 20 Des 2026, BTC/ETH/SOL/XRP, sudah termasuk biaya) hanya menghasilkan 30 trade: menang 20%, total +5,3R. Hasilnya sedikit positif tapi terlalu sedikit untuk disebut terbukti, dan BTC serta SOL rugi. Pakai Paper dulu, lalu buka "Results" setelah minimal 20 trade milikmu sendiri. Strategi ini sering kalah kecil dan sesekali menang besar (target 4R).','Not proven yet. Our 90-day test (to Dec 20 2026, BTC/ETH/SOL/XRP, fees included) gave only 30 trades: 20% winners, +5.3R in total. Slightly positive, but far too few trades to call it proven, and BTC and SOL lost. Use Paper first and open Results after at least 20 trades of your own. The strategy loses small often and sometimes wins big (4R target).')],
 [T('Data saya disimpan di mana?','Where is my data kept?'),T('Tanpa akun: hanya di perangkat ini. Dengan akun: juga di cloud (Supabase), hanya bisa dibaca oleh akun kamu. Token server dan API key tidak pernah dikirim ke cloud.','Without an account: only on this device. With one: also in the cloud (Supabase), readable only by your account. Server tokens and API keys are never uploaded.')]
];
let hlpTab='start';
function helpRender(){ q('#hlpT').textContent=T('Bantuan Patronos','Patronos help'); q('#hlpTour').textContent=T('Mulai tur','Start tour'); q('#hlpClose').textContent=T('Tutup','Close');
  qa('#obLang [data-l]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===LANG));
  const tabs=[['start',T('Mulai','Start')],['words',T('Istilah','Glossary')],['faq','FAQ']];
  q('#hlpTabs').innerHTML=tabs.map(([k,l])=>`<button type="button" role="tab" data-t="${k}" aria-pressed="${k===hlpTab}">${l}</button>`).join('');
  const B=q('#hlpBody');
  if(hlpTab==='start'){ const s=steps(), done=s.filter(x=>x[0]).length;
    B.innerHTML=`<div class="ob-win2"><span>${T('Jam trading bot (waktu kamu)','Bot trading hours (your time)')}</span><b>${winRange()}</b><small>${winText()}</small></div>
    <p class="ob-lead">${T(`${done} dari ${s.length} langkah selesai`,`${done} of ${s.length} steps done`)}</p><div class="ob-bar"><i style="width:${done/s.length*100}%"></i></div>
    <ol class="ob-steps">${s.map(([ok,t,d])=>`<li class="${ok?'ok':''}"><span class="ob-ck" aria-hidden="true">${ok?'✓':''}</span><div><b>${esc(t)}</b><small>${esc(d)}</small></div></li>`).join('')}</ol>`; }
  else if(hlpTab==='words') B.innerHTML=`<dl class="ob-gl">${GL.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><label class="cap ob-chk"><input type="checkbox" id="obTips" ${store.get('ob.tips',true)!==false?'checked':''}> ${T('Garis titik-titik di istilah desk (ketuk untuk penjelasan)','Dotted underline on desk terms (tap for an explanation)')}</label>`;
  else B.innerHTML=FAQ().map(([k,v],i)=>`<details class="ob-faq" ${i?'':'open'}><summary>${esc(k)}</summary><p>${esc(v)}</p></details>`).join('');
  const tp=q('#obTips'); if(tp) tp.onchange=()=>{ store.set('ob.tips',tp.checked); document.body.classList.toggle('ob-notips',!tp.checked); if(tp.checked) termScan(); }; }
document.body.classList.toggle('ob-notips',store.get('ob.tips',true)===false);
q('#hlpTabs').addEventListener('click',e=>{ const b=e.target.closest('[data-t]'); if(b){ hlpTab=b.dataset.t; helpRender(); } });
q('#obHelpBtn').onclick=()=>{ helpRender(); q('#dlgHelp').showModal(); };
q('#hlpTour').onclick=()=>{ q('#dlgHelp').close(); tourStart(); };

/* ---------- guided tour ---------- */
const vis=el=>el&&el.offsetParent!==null&&el.getBoundingClientRect().height>0;
const TOUR=()=>[
 ['#acctSeg',T('Paper atau uang asli','Paper or real money'),T('Mulai di Paper: uang simulasi dengan harga Binance live. Hasil Paper dan Real disimpan terpisah.','Start on Paper: simulated money at live Binance prices. Paper and real results are kept apart.')],
 ['#autoBtn',T('Autopilot','Autopilot'),T('Kalau ON, bot membuka trade sendiri saat semua syarat terpenuhi. Klik untuk mematikan kapan saja.','When on, the bot opens trades by itself once every rule is met. Click to turn it off any time.')],
 ['#obWin',T('Kapan bot trading','When the bot trades'),T(`Strategi hanya entry saat pembukaan New York: ${winRange()} waktu kamu. Di luar jam ini wajar kalau tidak ada trade.`,`The strategy only enters during the New York open: ${winRange()} your time. Outside it, no trades is normal.`)],
 ['.hero',T('Grafik strategi','Strategy chart'),T('Kotak berwarna adalah "gap" yang dicari bot. Garis biru = perubahan arah. Posisi terbuka, stop dan target muncul di sini.','Coloured boxes are the gaps the bot looks for. Blue line = change of direction. Open trades, stops and targets show here.')],
 ['.hero + section',T('Checklist setup','Setup checklist'),T('Lima syarat strategi. Saat semua centang hijau, bot memasang order limit. Ketuk istilah bergaris titik untuk penjelasan.','The five rules. When all are ticked, the bot places a limit order. Tap any dotted word for an explanation.')],
 ['#pNav',T('Saldo dan batas rugi','Balance and loss limit'),T('Untung/rugi total, risiko per trade (1%) dan batas rugi harian. Kalau batas tercapai, autopilot berhenti sampai besok.','Total profit/loss, risk per trade (1%) and the daily loss limit. If it is hit, autopilot pauses until tomorrow.')],
 ['#pTrade',T('Trade manual','Manual trading'),T('Pasang order sendiri seperti di Binance: market/limit, TP/SL, leverage. Di Paper semuanya simulasi.','Place your own orders like on Binance: market/limit, TP/SL, leverage. On Paper all of it is simulated.')],
 ['#btnRes',T('Hasil','Results'),T('Setiap trade yang ditutup tersimpan. Setelah 20+ trade, lihat di sini apakah strategi benar-benar menghasilkan.','Every closed trade is saved. After 20+ trades, check here whether the strategy really makes money.')],
 ['#pBots',T('Bot lain dan Risk guard','More bots and Risk guard'),T('Grid dan DCA bot (paper) dengan backtest, plus Risk guard: batas rugi, losing streak, drawdown.','Grid and DCA bots (paper) with backtests, plus Risk guard: loss limits, losing streak, drawdown.')],
 ['#obAcctBtn',T('Akun dan bot 24/7','Account and 24/7 bot'),T('Buat akun gratis supaya hasil tersimpan di cloud, lalu nyalakan bot server yang tetap jalan walau aplikasi ditutup.','Make a free account to keep results in the cloud, then turn on the server bot that runs when the app is closed.')],
 ['#obHelpBtn',T('Bantuan kapan saja','Help any time'),T('Panduan langkah demi langkah, istilah, FAQ, dan tur ini lagi.','Step-by-step guide, glossary, FAQ, and this tour again.')]
];
let TI=0, TL=[];
function tourStart(){ TL=TOUR().filter(([s])=>vis(q(s))); if(!TL.length) return; TI=0; tipHide(); q('#obTour').hidden=false; document.body.classList.add('ob-touring'); tourShow(); }
function tourEnd(done){ q('#obTour').hidden=true; document.body.classList.remove('ob-touring'); store.set('ob.tourDone',true);
  if(done) toast(T('Tur selesai. Tombol Bantuan (?) ada di atas kalau butuh lagi.','Tour done. The Help (?) button at the top has it again.')); }
function tourShow(){ const [sel,title,body]=TL[TI], el=q(sel); if(!vis(el)){ TL.splice(TI,1); if(TI>=TL.length) return tourEnd(true); return tourShow(); }
  el.scrollIntoView({block:'center',behavior:'auto'});
  requestAnimationFrame(()=>{ const r=el.getBoundingClientRect(), pad=6, H=q('#obHole'), C=q('#obCard');
    Object.assign(H.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+pad*2+'px',height:Math.min(r.height,innerHeight*.7)+pad*2+'px'});
    C.innerHTML=`<div class="ob-step">${TI+1} / ${TL.length}</div><h4>${esc(title)}</h4><p>${esc(body)}</p>
      <div class="ob-nav"><button type="button" class="btn" id="obSkip">${T('Lewati','Skip')}</button><span style="flex:1"></span>${TI?`<button type="button" class="btn" id="obBack">${T('Kembali','Back')}</button>`:''}<button type="button" class="btn amber" id="obNext">${TI===TL.length-1?T('Selesai','Done'):T('Lanjut','Next')}</button></div>`;
    const w=Math.min(340,innerWidth-24); C.style.width=w+'px'; const ch=C.offsetHeight;
    let top=r.bottom+14; if(top+ch>innerHeight-10) top=r.top-ch-14; if(top<10) top=Math.max(10,innerHeight-ch-10);
    C.style.top=top+'px'; C.style.left=Math.max(12,Math.min(innerWidth-w-12,r.left+r.width/2-w/2))+'px';
    q('#obNext').onclick=()=>{ if(TI===TL.length-1) tourEnd(true); else { TI++; tourShow(); } };
    if(q('#obBack')) q('#obBack').onclick=()=>{ TI--; tourShow(); };
    q('#obSkip').onclick=()=>tourEnd(false); q('#obNext').focus({preventScroll:true}); }); }
document.addEventListener('keydown',e=>{ if(q('#obTour').hidden) return; if(e.key==='Escape') tourEnd(false); else if(e.key==='ArrowRight') q('#obNext').click(); else if(e.key==='ArrowLeft'&&q('#obBack')) q('#obBack').click(); });
addEventListener('resize',()=>{ if(!q('#obTour').hidden) tourShow(); });

/* start: new users get the tour right after the welcome dialog; earlier users get a one-time invitation */
function invite(){ if(store.get('ob.tourDone',false)||store.get('ob.invited',false)) return; store.set('ob.invited',true);
  const c=document.createElement('div'); c.className='ob-invite'; c.innerHTML=`<b>${T('Baru: tur 1 menit','New: 1-minute tour')}</b><span>${T('Lihat cara kerja desk dan kapan bot trading.','See how the desk works and when the bot trades.')}</span><div><button type="button" class="btn" data-a="no">${T('Nanti','Later')}</button><button type="button" class="btn amber" data-a="go">${T('Mulai','Start')}</button></div>`;
  document.body.appendChild(c); c.addEventListener('click',e=>{ const a=e.target.closest('[data-a]'); if(!a) return; c.remove(); if(a.dataset.a==='go') tourStart(); }); }
const wasNew=!store.get('onboarded',false);
function whenIdle(fn){ let calm=0; const t=setInterval(()=>{ if((window.__pxIntro&&window.__pxIntro())||qa('dialog[open]').length){ calm=0; return; } if(++calm<3) return; clearInterval(t); fn(); },700); }
/* A dialog that opens during the tour (account choice, confirmations) always wins: the tour card steps aside until it closes. */
setInterval(()=>{ const c=q('#obTour'); if(c) c.classList.toggle('ob-behind',qa('dialog[open]').length>0); },400);
if(!VIA_LINK) whenIdle(()=>{ if(store.get('ob.tourDone',false)) return; if(wasNew) tourStart(); else invite(); });

/* =================== ACCOUNT + CLOUD SYNC + SERVER BOT =================== */
const AC={sb:null,user:null,bot:null,trades:[],last:null,busy:false,err:''};
const SYNC=['settings','capital','acctMode','onboarded','rec.v1','recBase','paperTrade','riskGuard','bots.v1','bxDca','bxGrid','venues','auto','botPos.v1','pmPos','tdSmart','tdType','tdUnit','theme','pcInd','pcDraw','ob.lang','ob.tourDone','ob.tips'];
const raw=k=>{ try{ return localStorage.getItem('patronos.'+k); }catch(e){ return null; } };
const hash=s=>{ let h=2166136261; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0).toString(36)+':'+s.length; };
const META=()=>Object.assign({uid:null,pushed:{},at:0},store.get('cloud.meta',{}));
function acctLabel(){ const u=AC.user; q('#obAcctTxt').textContent=u?(AC.bot&&AC.bot.enabled?T('Bot 24/7 ON','24/7 bot on'):T('Akun','Account')):T('Masuk','Sign in');
  q('#obAv').textContent=u?(u.email||'?')[0].toUpperCase():''; q('#obAv').hidden=!u; q('#obAcctBtn').classList.toggle('ob-in',!!u); }
/* Signed-in owner accounts can use the execution server without a pasted token: every call to /api/order and
   /api/account carries the account's access token, and the server checks it against EXEC_OWNERS. */
function acctExec(){ if(AC.user&&!store.get('exToken','')) exToken='account'; else if(!AC.user&&exToken==='account') exToken=''; }
(function(){ const f0=window.fetch.bind(window);
  window.fetch=async(u,o)=>{ try{ const url=typeof u==='string'?u:(u&&u.url)||''; if(AC.sb&&AC.user&&/^\/api\/(order|account)\b/.test(url)){ const {data}=await AC.sb.auth.getSession(); const t=data&&data.session&&data.session.access_token;
      if(t){ o=Object.assign({},o||{}); const h=new Headers(o.headers||{}); h.set('authorization','Bearer '+t); if(exToken==='account') h.delete('x-exec-token'); o.headers=h; } } }catch(e){} return f0(u,o); }; })();
function loadSb(){ if(AC.sb) return Promise.resolve(AC.sb); if(!onHost()) return Promise.reject(new Error('not on host'));
  return new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='/vendor/supabase-2.120.1.js'; s.onload=()=>{ try{ AC.sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'patronos.cloud.auth'}}); ok(AC.sb); }catch(e){ no(e); } }; s.onerror=()=>no(new Error('could not load sign-in')); document.head.appendChild(s); }); }

/* merge: trades are joined (nothing lost), other keys follow the newest change; first sign-in on a device adopts the account */
const rid=r=>[r.t,r.sym,r.entry,r.exit,r.pnl,r.strat].join('|');
function mergeRec(a,b){ const out={}; ['paper','real'].forEach(k=>{ const m=new Map(); [...((a||{})[k]||[]),...((b||{})[k]||[])].forEach(r=>{ if(r&&r.t) m.set(rid(r),r); }); out[k]=[...m.values()].sort((x,y)=>y.t-x.t).slice(0,2000); }); return out; }
async function syncNow(full){ if(!AC.sb||!AC.user||AC.busy) return; AC.busy=true;
  try{ const uid=AC.user.id, meta=META(), first=meta.uid!==uid; let changed=false;
    if(full){ const {data,error}=await AC.sb.from('user_state').select('key,value,updated_at'); if(error) throw error;
      const cloud=new Map((data||[]).map(r=>[r.key,r]));
      for(const k of SYNC){ const c=cloud.get(k), l=raw(k);
        if(k==='rec.v1'&&c&&l){ const m=JSON.stringify(mergeRec(JSON.parse(l),c.value)); if(m!==l){ localStorage.setItem('patronos.'+k,m); changed=true; } continue; }
        if(!c) continue; const cv=JSON.stringify(c.value);
        if(l==null||first||hash(l)===meta.pushed[k]){ if(cv!==l){ localStorage.setItem('patronos.'+k,cv); changed=true; } meta.pushed[k]=hash(cv); } } }
    const rows=[]; for(const k of SYNC){ const l=raw(k); if(l==null||l.length>900000) continue; const h=hash(l); if(meta.pushed[k]===h&&!first) continue;
      try{ rows.push({user_id:uid,key:k,value:JSON.parse(l),updated_at:new Date().toISOString()}); meta.pushed[k]=h; }catch(e){} }
    if(rows.length){ const {error}=await AC.sb.from('user_state').upsert(rows); if(error) throw error; }
    meta.uid=uid; meta.at=Date.now(); store.set('cloud.meta',meta); AC.last=meta.at; AC.err='';
    if(changed){ toast(T('Data akun kamu dimuat dari cloud. Memuat ulang…','Your account data was loaded from the cloud. Reloading…')); setTimeout(()=>location.reload(),1200); }
  }catch(e){ AC.err=String(e.message||e); }
  finally{ AC.busy=false; if(q('#dlgAcct').open) acRender(); } }
async function botLoad(){ if(!AC.sb||!AC.user) return;
  const [c,t]=await Promise.all([AC.sb.from('bot_config').select('*').maybeSingle(),AC.sb.from('bot_trades').select('*').order('closed_at',{ascending:false}).limit(200)]);
  AC.bot=c.data||null; AC.trades=t.data||[]; acctLabel(); srvToResults();
  if(!(AC.bot&&AC.bot.enabled)&&!store.get('ob.botNudge',false)){ store.set('ob.botNudge',true); toast(T('Mau paper tetap jalan saat apps ditutup? Buka Akun dan nyalakan Bot server 24/7.','Want paper trading to keep running with the app closed? Open Account and turn on the 24/7 server bot.')); } }
/* The 24/7 server bot's closed trades also go into Results (paper account), once each, tagged as the server bot. */
function srvToResults(){ try{ if(!AC.trades.length) return; const have=new Set(REC.paper.filter(r=>r.sid).map(r=>r.sid)); let add=0;
    AC.trades.forEach(x=>{ const sid='srv:'+x.id; if(have.has(sid)) return; add++; REC.paper.push({t:Date.parse(x.closed_at)||Date.now(),acct:'paper',src:'live',sid,strat:'Patronos Day Trade (server 24/7)',sym:x.symbol,dir:+x.dir,entry:+x.entry,exit:+x.exit,pnl:+(+x.pnl).toFixed(4),R:+(+x.r).toFixed(4),why:x.why||'Server bot',openT:Date.parse(x.opened_at)||null}); });
    if(!add) return; REC.paper.sort((a,b)=>b.t-a.t); if(REC.paper.length>REC_MAX) REC.paper.length=REC_MAX; recSave(); if(q('#dlgRes')&&q('#dlgRes').open) resRender();
    toast(T(`${add} trade dari bot server 24/7 masuk ke Results.`,`${add} trade${add>1?'s':''} from the 24/7 server bot added to Results.`)); }catch(e){} }
async function botSave(patch){ const row=Object.assign({user_id:AC.user.id},AC.bot?{enabled:AC.bot.enabled,symbols:AC.bot.symbols,capital:AC.bot.capital,risk_pct:AC.bot.risk_pct}:{},patch,{updated_at:new Date().toISOString()});
  const {error}=await AC.sb.from('bot_config').upsert(row); if(error) throw error; await botLoad(); }
async function acInit(){ if(!onHost()){ acctLabel(); return; }
  try{ const sb=await loadSb(); const {data}=await sb.auth.getSession(); AC.user=data.session?data.session.user:null; acctExec();
    sb.auth.onAuthStateChange((ev,s)=>{ const was=AC.user&&AC.user.id; AC.user=s?s.user:null; acctExec(); acctLabel(); if(AC.user&&AC.user.id!==was){ syncNow(true); botLoad(); } if(q('#dlgAcct').open) acRender(); });
    acctLabel(); if(AC.user){ await syncNow(true); await botLoad(); }
    setInterval(()=>syncNow(false),20000); addEventListener('pagehide',()=>syncNow(false)); document.addEventListener('visibilitychange',()=>{ if(document.hidden) syncNow(false); });
  }catch(e){ AC.err=String(e.message||e); acctLabel(); } }
// only load the sign-in library when there is a saved session (keeps first load light)
if(onHost()&&raw('cloud.auth')) acInit(); else acctLabel();

const usd2=v=>(v<0?'-$':'$')+Math.abs(+v).toLocaleString(undefined,{maximumFractionDigits:2});
function botStats(){ const t=AC.trades, n=t.length, w=t.filter(x=>+x.pnl>0).length, pnl=t.reduce((s,x)=>s+ +x.pnl,0), R=t.reduce((s,x)=>s+ +x.r,0); return {n,win:n?w/n:0,pnl,R}; }
function acRender(){ const B=q('#acBody');
  if(!onHost()){ B.innerHTML=`<h3>${T('Akun Patronos','Patronos account')}</h3><p>${T('Masuk akun, simpan ke cloud dan bot 24/7 hanya berjalan di alamat web Patronos kamu.','Sign-in, cloud saving and the 24/7 bot work on your Patronos web address.')}</p><p><a class="btn amber" href="${APP_URL}" target="_blank" rel="noopener">${T('Buka','Open')} ${APP_URL.replace('https://','')}</a></p><div class="act"><button class="btn" value="ok">${T('Tutup','Close')}</button></div>`; return; }
  if(!AC.sb){ B.innerHTML=`<h3>${T('Akun Patronos','Patronos account')}</h3><p>${T('Memuat…','Loading…')}</p>`; acInit().then(acRender); return; }
  if(!AC.user){ B.innerHTML=`<h3>${T('Masuk atau daftar','Sign in or sign up')}</h3>
    <p>${T('Akun gratis menyimpan hasil paper dan pengaturan kamu di cloud, jadi sama di HP dan laptop, dan membuka bot server 24/7.','A free account keeps your paper results and settings in the cloud, the same on phone and laptop, and unlocks the 24/7 server bot.')}</p>
    <label class="cap" for="acEmail">Email</label><input id="acEmail" type="email" autocomplete="email" inputmode="email" required>
    <label class="cap" for="acPw" style="margin-top:8px;display:block">${T('Kata sandi (min. 8 karakter)','Password (at least 8 characters)')}</label><input id="acPw" type="password" autocomplete="current-password" minlength="8">
    <p class="cap ob-msg" id="acMsg">${esc(AC.err)}</p>
    <div class="act"><button type="button" class="btn" id="acLink">${T('Kirim link login','Email me a sign-in link')}</button><button type="button" class="btn" id="acUp">${T('Daftar','Sign up')}</button><button type="button" class="btn amber" id="acIn">${T('Masuk','Sign in')}</button></div>
    <p class="cap" id="acResendRow" hidden><button type="button" class="chip-s" id="acResend">${T('Kirim ulang email konfirmasi','Resend the confirmation email')}</button></p>
    <p class="fine">${T('Kami hanya menyimpan email, pengaturan desk dan hasil trade. Token server dan API key Binance tidak pernah diunggah.','We store only your email, desk settings and trade results. Server tokens and Binance API keys are never uploaded.')}</p>`;
    const em=()=>q('#acEmail').value.trim(), pw=()=>q('#acPw').value, msg=(t,bad)=>{ const m=q('#acMsg'); m.textContent=t; m.classList.toggle('bad',!!bad); };
    const run=async(fn)=>{ if(!/^\S+@\S+\.\S+$/.test(em())) return msg(T('Isi email yang benar.','Enter a valid email.'),1); qa('#acBody .act .btn').forEach(b=>b.disabled=true); try{ await fn(); }catch(e){ msg(String(e.message||e),1); } finally{ qa('#acBody .act .btn').forEach(b=>b.disabled=false); } };
    q('#acIn').onclick=()=>run(async()=>{ if(pw().length<8) return msg(T('Kata sandi minimal 8 karakter.','Password needs 8+ characters.'),1); const {error}=await AC.sb.auth.signInWithPassword({email:em(),password:pw()});
      if(error&&(error.code==='email_not_confirmed'||/not confirmed/i.test(error.message))){ q('#acResendRow').hidden=false; return msg(T('Email belum dikonfirmasi. Buka email dari Supabase dan klik link-nya (kalau halaman yang terbuka kosong atau error, abaikan saja), lalu kembali ke sini dan tekan Masuk.','Email not confirmed yet. Open the email from Supabase and click its link (if the page it opens is blank or shows an error, ignore it), then come back here and press Sign in.'),1); }
      if(error&&(error.code==='invalid_credentials'||/invalid login/i.test(error.message))) return msg(T('Email atau kata sandi salah. Belum punya akun? Tekan Daftar.','Wrong email or password. No account yet? Press Sign up.'),1);
      if(error) throw error; toast(T('Berhasil masuk.','Signed in.')); });
    q('#acResend').onclick=()=>run(async()=>{ const {error}=await AC.sb.auth.resend({type:'signup',email:em(),options:{emailRedirectTo:location.origin}}); if(error) throw error; msg(T('Email konfirmasi dikirim ulang. Cek juga folder Spam/Promosi.','Confirmation email sent again. Check Spam/Promotions too.')); });
    q('#acUp').onclick=()=>run(async()=>{ if(pw().length<8) return msg(T('Kata sandi minimal 8 karakter.','Password needs 8+ characters.'),1); const {data,error}=await AC.sb.auth.signUp({email:em(),password:pw(),options:{emailRedirectTo:location.origin}}); if(error) throw error;
      if(!data.session&&data.user&&Array.isArray(data.user.identities)&&!data.user.identities.length){ q('#acResendRow').hidden=false; return msg(T('Email ini sudah terdaftar. Tekan Masuk dengan kata sandimu.','This email already has an account. Press Sign in with your password.'),1); }
      msg(data.session?T('Akun dibuat.','Account created.'):T('Cek email kamu (juga folder Spam/Promosi) dan klik link konfirmasi. Kalau halaman yang terbuka kosong atau error, tidak apa-apa: akunmu tetap aktif. Kembali ke sini dan tekan Masuk.','Check your email (also Spam/Promotions) and click the confirmation link. If the page it opens is blank or shows an error, that is fine: your account is still confirmed. Come back here and press Sign in.')); });
    q('#acLink').onclick=()=>run(async()=>{ const {error}=await AC.sb.auth.signInWithOtp({email:em(),options:{emailRedirectTo:location.origin}}); if(error) throw error; msg(T('Link login terkirim. Buka email di perangkat ini. Lebih mudah: pakai email + kata sandi lalu tekan Masuk.','Sign-in link sent. Open the email on this device. Easier: use email + password and press Sign in.')); });
    return; }
  const b=AC.bot||{enabled:false,symbols:['BTC','ETH','SOL','XRP'],capital:10000,risk_pct:1}, st=botStats(), syms=['BTC','ETH','SOL','XRP'];
  B.innerHTML=`<div class="ob-hd"><h3>${T('Akun kamu','Your account')}</h3><span class="bx-pill">${esc(AC.user.email||'')}</span></div>
   <div class="ob-sync"><span class="dot ${AC.err?'off':'on'}"></span><span>${AC.err?esc(T('Sinkron gagal: ','Sync failed: ')+AC.err):AC.last?T('Tersimpan di cloud · ','Saved to the cloud · ')+hm(AC.last):T('Belum disinkron','Not synced yet')}</span><span style="flex:1"></span><button type="button" class="chip-s" id="acSync">${T('Sinkron sekarang','Sync now')}</button></div>
   <section class="ob-bot"><div class="ob-hd"><h4>${T('Bot server 24/7','24/7 server bot')}</h4><label class="ob-sw"><input type="checkbox" id="abOn" ${b.enabled?'checked':''}><span>${b.enabled?T('ON','On'):T('OFF','Off')}</span></label></div>
    <p class="cap">${T('Menjalankan Patronos Day Trade Strategy di server setiap 5 menit, walau aplikasi ditutup. Akun paper terpisah (tidak pernah memakai uang asli).','Runs the Patronos Day Trade Strategy on the server every 5 minutes, even with the app closed. Its own paper account (never real money).')}</p>
    <div class="bx2"><label class="cap">${T('Modal paper (USD)','Paper capital (USD)')}<input id="abCap" type="number" min="100" step="100" value="${+b.capital}"></label><label class="cap">${T('Risiko per trade (%)','Risk per trade (%)')}<input id="abRisk" type="number" min="0.1" max="2" step="0.1" value="${+b.risk_pct}"></label></div>
    <div class="ob-coins">${syms.map(s=>`<label class="chip-s"><input type="checkbox" value="${s}" ${(b.symbols||[]).includes(s)?'checked':''}> ${s}</label>`).join('')}</div>
    <div class="ob-stats"><div><span>${T('Trade','Trades')}</span><b>${st.n}</b></div><div><span>Win rate</span><b>${st.n?(st.win*100).toFixed(0)+'%':'—'}</b></div><div><span>P&amp;L</span><b class="${st.pnl>=0?'up':'dn'}">${st.n?usd2(st.pnl):'—'}</b></div><div><span>${T('Total R','Total R')}</span><b>${st.n?st.R.toFixed(2)+'R':'—'}</b></div></div>
    <p class="cap ob-last">${b.last_run?T('Cek terakhir: ','Last check: ')+hm(b.last_run)+' · '+esc(b.last_note||''):b.enabled?T('Menunggu cek pertama (maks. 5 menit).','Waiting for the first check (up to 5 minutes).'):T('Mati.','Off.')}</p>
    ${AC.trades.length?`<div class="ob-tbl"><table><thead><tr><th>${T('Waktu','Time')}</th><th>Coin</th><th></th><th>R</th><th>P&amp;L</th><th>${T('Alasan','Why')}</th></tr></thead><tbody>${AC.trades.slice(0,12).map(t=>`<tr><td>${new Date(t.closed_at).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</td><td>${esc(t.symbol)}</td><td>${t.dir>0?'Long':'Short'}</td><td>${(+t.r).toFixed(2)}</td><td class="${+t.pnl>=0?'up':'dn'}">${usd2(t.pnl)}</td><td>${esc(t.why)}</td></tr>`).join('')}</tbody></table></div>`:''}
    <p class="cap ob-msg" id="abMsg"></p><button type="button" class="btn" id="abSave">${T('Simpan pengaturan bot','Save bot settings')}</button></section>
   <div class="act"><button type="button" class="btn" id="acOut">${T('Keluar','Sign out')}</button><button class="btn amber" value="ok">${T('Tutup','Close')}</button></div>`;
  const msg=(t,bad)=>{ const m=q('#abMsg'); m.textContent=t; m.classList.toggle('bad',!!bad); };
  const form=()=>({capital:Math.max(100,+q('#abCap').value||10000),risk_pct:Math.min(2,Math.max(.1,+q('#abRisk').value||1)),symbols:qa('.ob-coins input:checked').map(x=>x.value)});
  const save=async(p)=>{ const f=Object.assign(form(),p); if(!f.symbols.length) return msg(T('Pilih minimal satu coin.','Pick at least one coin.'),1); try{ await botSave(f); acRender(); toast(f.enabled===undefined?T('Pengaturan bot disimpan.','Bot settings saved.'):f.enabled?T('Bot server ON. Cek pertama dalam 5 menit.','Server bot on. First check within 5 minutes.'):T('Bot server OFF.','Server bot off.')); }catch(e){ msg(String(e.message||e),1); } };
  q('#abOn').onchange=e=>save({enabled:e.target.checked}); q('#abSave').onclick=()=>save({});
  q('#acSync').onclick=()=>syncNow(true).then(botLoad).then(acRender);
  q('#acOut').onclick=async()=>{ await syncNow(false); await AC.sb.auth.signOut(); AC.bot=null; AC.trades=[]; acRender(); toast(T('Kamu sudah keluar. Data tetap ada di perangkat ini.','Signed out. Your data stays on this device.')); }; }
q('#obAcctBtn').onclick=()=>{ acRender(); q('#dlgAcct').showModal(); if(AC.user) botLoad().then(()=>{ if(q('#dlgAcct').open) acRender(); }); };
// coming back from an email link: open the account dialog
if(onHost()&&/access_token|type=signup|type=magiclink|code=/.test(location.hash+location.search)) acInit().then(()=>whenIdle(()=>{ acRender(); q('#dlgAcct').showModal(); }));
topLabels();
})();

/* Accessibility: segmented controls use toggle buttons (aria-pressed), so their container is a labelled group, not a tablist. */
(function a11y(){ const fix=()=>document.querySelectorAll('[role=tablist]').forEach(l=>{ if(l.querySelector(':scope>button[aria-pressed]')) l.setAttribute('role','group'); });
  fix(); new MutationObserver(()=>{ clearTimeout(a11y.t); a11y.t=setTimeout(fix,200); }).observe(document.body,{subtree:true,childList:true}); })();

/* Real money mode: the NAV panel and header show the linked exchange account (Binance balance, realized P&L, the server's
   loss limits), never the paper simulation. Paper mode keeps the simulated numbers. */
(function realAccount(){ const q=s=>document.querySelector(s);
const RA={data:null,at:0,err:'',busy:false};
async function raPoll(){ if(acctNow()!=='real'||!onHost()||RA.busy||document.hidden) return; RA.busy=true;
  try{ const mkt=S.exMarket==='spot'?'spot':'futures'; const r=await fetch('/api/account?market='+mkt,{headers:{'x-exec-token':exToken||''}}); const j=await r.json().catch(()=>({}));
    if(r.ok&&j.balance){ RA.data=Object.assign({mkt},j); RA.at=Date.now(); RA.err=''; } else RA.err=j.error||('Server answered '+r.status); }
  catch(e){ RA.err='Server unreachable'; } finally{ RA.busy=false; } }
setInterval(raPoll,15000); setTimeout(raPoll,2500);
/* Results (Real): add Binance's own realized P&L next to the desk's record. */
if(typeof resRender==='function'){ const rr0=resRender; resRender=function(){ rr0.apply(this,arguments); try{ const a=(typeof RES!=='undefined'&&RES.acct)||acctNow(), d=RA.data, el=q('#resSub');
  if(a==='real'&&el&&d&&d.pnl) el.textContent+=` Binance realized P&L (fees and funding included): today ${sgn(d.pnl.today)}, this week ${sgn(d.pnl.week)}.`; }catch(e){} }; }
function raPaint(){ const real=acctNow()==='real', cap=q('#pNav>header .cap'), big=q('#pnlBig'), lbl=big&&big.previousElementSibling;
  const pc=q('#pPos>header .cap'); if(pc) pc.textContent=real?'Desk prices of the trades it mirrors · exact Binance numbers are in Trade':'Manual override is always available';
  if(!real){ if(cap) cap.textContent='Paper account'; if(lbl) lbl.textContent='All-time P&L'; return; }
  const d=RA.data; if(cap) cap.textContent=d?`Binance ${d.mkt==='spot'?'Spot (USDT)':'Futures'}${d.testnet?' · testnet':' · real money'}`:'Real account · connecting';
  ['#wPer','#wQ','#wAvg'].forEach(k=>{ const e=q(k); if(e){ e.textContent='—'; e.title='Real trade results are in Results'; } });
  if(!d){ q('#hEq').textContent='—'; q('#hDay').textContent='—'; q('#hDay').className=''; big.textContent='—'; big.className='big';
    q('#wRisk').textContent=`${S.exRisk||S.riskPct}% of the exchange balance`; q('#killTxt').textContent=RA.err||(onHost()?'Reading your exchange account…':'Only on your deployed Patronos'); q('#wOpenRisk').textContent='—'; return; }
  const b=d.balance, eq=(+b.wallet||0)+(+b.unrealized||0), today=d.pnl?d.pnl.today:null;
  q('#hEq').textContent=usd(eq,0); const hd=q('#hDay'); hd.textContent=today==null?'—':sgn(today,0); hd.className=today==null?'':cls(today);
  if(lbl) lbl.textContent=d.pnl?'This week, realized (Binance)':'Balance (Binance)';
  big.textContent=d.pnl?sgn(d.pnl.week):usd(eq); big.className='big '+(d.pnl?cls(d.pnl.week):'');
  const rp=S.exRisk||S.riskPct; q('#wRisk').textContent=`${rp}% · ${usd(eq*rp/100,0)}`;
  const lim=d.risk?d.risk.maxDailyLossPct:S.daily, dayStart=(+b.wallet||0)-(today||0), lossPct=today<0&&dayStart>0?-today/dayStart*100:0;
  q('#wDD').textContent=`${lossPct.toFixed(2)}% of ${lim}%`; q('#ddBar').style.width=Math.min(100,lim?lossPct/lim*100:0)+'%';
  q('#killTxt').textContent=d.risk&&d.risk.killSwitch?'Kill switch on (server)':`${sgn(today||0,0)} · limit −${usd(dayStart*lim/100,0)}`;
  const n=(d.positions||[]).length; q('#wOpenRisk').textContent=n?`${n} open on Binance`:'None open'; }
/* The desk repaints these every 300 ms from the paper simulation; repaint right after it (before the browser draws) in Real mode. */
{ let painting=false; const mo=new MutationObserver(()=>{ if(painting||acctNow()!=='real') return; painting=true; try{ raPaint(); }catch(e){} mo.takeRecords(); painting=false; });
  ['#hEq','#hDay','#pnlBig','#wRisk','#killTxt','#wDD','#wOpenRisk','#wPer'].forEach(k=>{ const e=q(k); if(e) mo.observe(e,{childList:true,characterData:true,subtree:true}); });
  setInterval(()=>{ painting=true; try{ raPaint(); }catch(e){} mo.takeRecords(); painting=false; },1000); }
})();
