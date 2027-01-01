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
window.__obT=(id,en)=>T(id,en);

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
const srvB=()=>window.__srvBot?window.__srvBot():null, srvW=()=>window.__srvWords?window.__srvWords():null; // what the 24/7 server bot runs (server-bot.js); null = the bot inside the app
const winText=()=>{ const B=srvB(); if(B) return !B.on?T('Bot server mati','The server bot is off'):B.open?T('Buka sekarang','Open now'):T('Sedang tutup','Closed now'); const w=nyWindow(); return w.open?T(`Buka sekarang, tutup ${hm(w.end)}`,`Open now, closes ${hm(w.end)}`):T(`Buka ${hm(w.start)} (${dur(w.start-Date.now())} lagi)`,`Opens ${hm(w.start)} (in ${dur(w.start-Date.now())})`); };
const winRange=()=>{ const s=srvW(); if(s) return s.when; const w=nyWindow(); return `${hm(w.start)}–${hm(w.end)} ${tz()}`; };

/* header stat: when the bot can trade */
const lat=q('#hLat'); if(lat){ lat.closest('.hstat').classList.add('ob-lat');
  lat.closest('.hstat').insertAdjacentHTML('beforebegin','<div class="hstat ob-win" title=""><span id="obWinL"></span><b id="obWin">—</b></div>'); }
function winTick(){ const w=nyWindow(), el=q('#obWin'), B=srvB(); if(!el) return; q('#obWinL').textContent=T('Jam trading bot','Bot trading hours');
  if(B){ el.textContent=!B.on?T('Bot mati','Bot off'):B.hours; el.classList.toggle('ob-open',B.on&&B.open); el.parentElement.title=`${winRange()}. ${winText()}.`; return; }
  el.textContent=w.open?T('Buka · s/d '+hm(w.end),'Open · until '+hm(w.end)):hm(w.start)+'–'+hm(w.end);
  el.classList.toggle('ob-open',w.open); el.parentElement.title=T(`Strategi hanya entry saat pembukaan New York (9:30–11:30 NY) = ${winRange()} waktu kamu. ${winText()}.`,`The strategy only enters during the New York open (9:30–11:30 NY) = ${winRange()} your time. ${winText()}.`); }
setInterval(winTick,15000); winTick(); addEventListener('patronos:bot',()=>winTick());

/* ---------- glossary ---------- */
const GL=[
 ['NAV',T('Nilai akun sekarang: modal + untung/rugi yang sudah ditutup + yang masih berjalan.','Account value now: starting capital + closed and open profit/loss.')],
 ['Paper',T('Uang simulasi. Order tidak dikirim ke bursa. Cocok untuk belajar dan menguji strategi.','Simulated money. No order reaches an exchange. For learning and testing the strategy.')],
 ['Autopilot',T('Bot latihan di dalam aplikasi, hanya dengan uang simulasi dan hanya saat aplikasi terbuka. Ini bukan bot server 24 jam.','The practice bot inside the app: simulated money, and only while the app is open. It is not the 24-hour server bot.')],
 ['Change of character',T('Harga menutup candle menembus swing terakhir: tanda arah mulai berbalik.','Price closes through the last swing: the first sign the direction is turning.')],
 ['Fair value gap',T('Celah harga yang ditinggalkan gerakan cepat (3 candle). Harga sering kembali ke celah ini; dipakai strategi Day Trade.','A price gap left by a fast 3-candle move. Price often comes back to it; the Day Trade strategy uses it.')],
 ['61.8% retracement',T('Seberapa jauh harga mundur dari gerakan terakhir. Area 50–61.8% adalah zona entry strategi Day Trade.','How far price pulls back from the last move. 50–61.8% is the entry zone of the Day Trade strategy.')],
 ['Higher timeframe',T('Grafik lebih besar (1 jam) untuk melihat arah utama. Strategi Day Trade tidak melawan arah ini.','A bigger chart (1 hour) for the main direction. The Day Trade strategy does not trade against it.')],
 ['Confluence',T('Jumlah alasan tambahan yang mendukung setup. Makin banyak, makin kuat.','How many extra reasons back the setup. More is stronger.')],
 ['Quant sleeve',T('Model statistik kedua yang berjalan "shadow" (hanya dicatat, tidak trading) sampai terbukti.','A second, statistical model that runs in shadow (logged, no trades) until it proves itself.')],
 ['Expectancy',T('Rata-rata untung/rugi per trade dalam R. Di atas 0 = strategi menghasilkan dalam jangka panjang.','Average result per trade in R. Above 0 means the strategy makes money over time.')],
 ['R',T('Satu R = jumlah yang kamu risikokan di satu trade (jarak ke stop loss). Target strategi ini 4R.','One R = what you risk on one trade (distance to the stop loss). This strategy aims for 4R.')],
 ['Stop loss',T('Harga di mana posisi otomatis ditutup untuk membatasi rugi.','The price where a trade closes itself to cap the loss.')],
 ['Break-even',T('Stop dipindah ke harga entry, jadi trade itu tidak bisa rugi lagi.','The stop moves to the entry price, so that trade can no longer lose.')],
 ['Daily loss limit',T('Batas rugi harian. Kalau tercapai, autopilot berhenti sampai besok.','Daily loss cap. When reached, autopilot pauses until tomorrow.')],
 ['Risk per trade',T('Berapa persen modal yang dipertaruhkan per trade. 1% artinya rugi maksimal $100 dari $10.000.','Percent of capital risked per trade. 1% = at most $100 of $10,000.')],
 ['Venues',T('Pengaturan bursa: akun Binance, token server, leverage dan margin.','Exchange settings: Binance account, server token, leverage and margin.')],
 ['Binance Demo',T('Akun latihan resmi Binance dengan dana virtual. Bot server mengirim order ke sini, bukan ke akun uang asli.','Binance practice exchange with fake funds. The server bot sends its orders here, not to a real-money account.')],
 ['Leverage',T('Pinjaman dari bursa yang memperbesar posisi. Untung dan rugi ikut membesar.','Exchange borrowing that makes a position bigger. Gains and losses grow with it.')],
 ['Liquidity sweep',T('Harga sempat menembus high/low sebelumnya (mengambil stop orang lain) lalu berbalik.','Price pokes through an earlier high/low (taking other traders\' stops), then turns.')],
 ['Server bot',T('Bot di server Patronos yang jalan 24/7 walau aplikasi ditutup atau HP mati. Ordernya masuk ke Binance Demo kalau "Kirim trade bot ke Binance" menyala di Pengaturan.','The bot on the Patronos server that keeps running with the app closed or the phone off. Its orders go to Binance Demo when "Send bot trades to Binance" is on in Settings.')]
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
function steps(){ const rec=(REC&&REC.paper)||[], live=rec.filter(r=>r.src==='live'), bx=window.__demoClosed?window.__demoClosed():null, n=(bx||live).length;
  return [
   [!!store.get('acctMode',null),T('Pilih akun (Paper dulu)','Choose an account (start with Paper)'),T('Tombol Paper | Real di atas.','The Paper | Real switch at the top.')],
   [!!store.get('ob.tourDone',false),T('Ikuti tur 1 menit','Take the 1-minute tour'),T('Tombol "Mulai tur" di bawah.','The "Start tour" button below.')],
   [!!AC.user,T('Buat akun gratis','Create a free account'),T('Hasil dan pengaturan tersimpan di cloud, bisa dibuka di HP dan laptop.','Results and settings are saved in the cloud and open on phone and laptop.')],
   [!!(AC.bot&&AC.bot.enabled),T('Nyalakan bot server 24/7','Turn on the 24/7 server bot'),T('Bot tetap trading walau aplikasi ditutup.','The bot keeps trading when the app is closed.')],
   [n>=20,T(`Kumpulkan 20 trade ${bx?'di Binance Demo':'paper'} (${Math.min(n,20)}/20)`,`Collect 20 ${bx?'Binance Demo':'paper'} trades (${Math.min(n,20)}/20)`),T('Baru setelah itu hasil di "Results" cukup untuk dinilai.','Only then do the Results say enough to judge the strategy.')],
   [false,T('Uang asli: belum. Uji dulu di Binance Demo','Real money: not yet. Test on Binance Demo first'),T('Tetap di paper/demo minimal beberapa minggu. Ini bukan saran keuangan.','Stay on paper/demo for at least a few weeks. Not financial advice.')]
  ]; }
const FAQ=()=>[
 [T('Kenapa bot belum trading?','Why is the bot not trading?'),srvW()?T(`${srvW().rule} Jam trading: ${srvW().when}. Bot juga tidak menambah posisi di coin yang masih punya posisi. Hari tanpa trade itu wajar. Syarat tiap coin bisa dilihat di Strategy checklist.`,`${srvW().rule} Trading hours: ${srvW().when}. The bot also adds nothing to a coin that still has a position. Days without a trade are normal. The Strategy checklist shows each coin's conditions.`):T(`Strategi hanya masuk saat pembukaan New York, yaitu ${winRange()} waktu kamu (${winText()}). Di luar jam itu bot hanya mengamati. Setup yang lengkap juga jarang: sering 0–3 trade per hari. Alasan setup ditolak ada di log "setup found but not opened".`,`The strategy only enters during the New York open, ${winRange()} your time (${winText()}). Outside it the bot only watches. Full setups are rare too: often 0–3 a day. Why a setup was skipped is written in the log.`)],
 [T('Apakah uang saya aman?','Is my money safe?'),T('Paper tidak pernah menyentuh uang. Mode Real butuh server Patronos dengan API key Binance kamu sendiri; server memakai Binance Demo (dana latihan) kecuali pemiliknya sengaja mengubahnya. Jangan pernah aktifkan izin withdraw di API key.','Paper never touches money. Real needs your own Binance API key on your Patronos server, which stays on Binance Demo (practice funds) unless its owner deliberately switches it. Never allow withdrawals on the key.')],
 [T('Apa yang terjadi kalau aplikasi saya tutup?','What happens when I close the app?'),srvB()&&srvB().on?T('Bot server tetap jalan. Posisi di Binance dijaga stop loss dan take profit yang tersimpan di Binance.','The server bot keeps running. Positions on Binance are guarded by the stop loss and take profit kept there.'):T('Bot di aplikasi berhenti. Posisi paper disimpan dan dicek lagi saat dibuka. Supaya tetap jalan, masuk akun lalu nyalakan "Bot server 24/7".','The in-app bot stops. Paper positions are saved and checked again when you return. To keep trading, sign in and turn on the 24/7 server bot.')],
 [T('Bagaimana tahu strateginya bagus?','How do I know the strategy works?'),srvB()&&!srvB().daytrade?T('Belum terbukti untuk ke depan. ','Not proven for the future. ')+window.__srvBook().note:T('Belum terbukti. Uji 90 hari kami (sampai 20 Des 2026, BTC/ETH/SOL/XRP, sudah termasuk biaya) hanya menghasilkan 30 trade: menang 20%, total +5,3R. Hasilnya sedikit positif tapi terlalu sedikit untuk disebut terbukti, dan BTC serta SOL rugi. Pakai Paper dulu, lalu buka "Results" setelah minimal 20 trade milikmu sendiri. Strategi ini sering kalah kecil dan sesekali menang besar (target 4R).','Not proven yet. Our 90-day test (to Dec 20 2026, BTC/ETH/SOL/XRP, fees included) gave only 30 trades: 20% winners, +5.3R in total. Slightly positive, but far too few trades to call it proven, and BTC and SOL lost. Use Paper first and open Results after at least 20 trades of your own. The strategy loses small often and sometimes wins big (4R target).')],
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
 ['#autoBtn',T('Autopilot','Autopilot'),T('Bot latihan di dalam aplikasi, dengan uang simulasi. Bot server 24 jam diatur di Pengaturan.','The practice bot inside the app, with simulated money. The 24-hour server bot is in Settings.')],
 ['#obWin',T('Kapan bot trading','When the bot trades'),srvW()?T(`Bot server trading ${srvW().when}. Hari tanpa trade itu wajar.`,`The server bot trades ${srvW().when}. Days without a trade are normal.`):T(`Strategi hanya entry saat pembukaan New York: ${winRange()} waktu kamu. Di luar jam ini wajar kalau tidak ada trade.`,`The strategy only enters during the New York open: ${winRange()} your time. Outside it, no trades is normal.`)],
 ['.hero',T('Grafik strategi','Strategy chart'),T('Putih adalah harga, garis menyala adalah jumlah beli dikurangi jual. Posisi terbuka, stop dan target muncul di sini. Tombol Chart biasa membuka chart lengkap.','White is price, the glowing line is buys minus sells. Open trades, stops and targets show here. The Normal chart button opens the full chart.')],
 ['.hero + section',T('Checklist setup','Setup checklist'),T('Syarat yang ditunggu bot untuk coin di layar. Ketuk istilah bergaris titik untuk penjelasan.','What the bot waits for on the coin on screen. Tap any dotted word for an explanation.')],
 ['#pNav',T('Saldo dan batas rugi','Balance and loss limit'),T('Untung/rugi, batas rugi per trade dan batas rugi harian. Kalau batas harian tercapai, tidak ada posisi baru sampai besok.','Profit/loss, the most one trade can lose, and the daily loss limit. Once that is hit, nothing new opens until tomorrow.')],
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
/* The cloud (jsonb) gives objects back with their keys in another order. Compare the content, never the text: comparing the
   text made every load look like new cloud data, and the desk reloaded forever after sign-in. */
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
const canonRaw=l=>{ try{ return canon(JSON.parse(l)); }catch(e){ return String(l); } };
/* Safety net: whatever the cause, the desk reloads itself for cloud data at most once in 10 minutes. */
const RL_KEY='patronos.cloud.reloadAt', mayReload=()=>{ try{ return Date.now()-(+localStorage.getItem(RL_KEY)||0)>6e5; }catch(e){ return false; } };
const markReload=()=>{ try{ localStorage.setItem(RL_KEY,String(Date.now())); return !!localStorage.getItem(RL_KEY); }catch(e){ return false; } };
const META=()=>Object.assign({uid:null,pushed:{},at:0},store.get('cloud.meta',{}));
function acctLabel(){ const u=AC.user; q('#obAcctTxt').textContent=u?(AC.bot&&AC.bot.enabled?T('Bot 24/7 ON','24/7 bot on'):T('Akun','Account')):T('Masuk','Sign in');
  q('#obAv').textContent=u?(u.email||'?')[0].toUpperCase():''; q('#obAv').hidden=!u; q('#obAcctBtn').classList.toggle('ob-in',!!u); }
/* Signed-in owner accounts can use the execution server without a pasted token: every call to /api/order and
   /api/account carries the account's access token, and the server checks it against EXEC_OWNERS. */
function acctExec(){ if(AC.user&&!store.get('exToken','')) exToken='account'; else if(!AC.user&&exToken==='account') exToken=''; }
(function(){ const f0=window.fetch.bind(window);
  window.fetch=async(u,o)=>{ try{ const url=typeof u==='string'?u:(u&&u.url)||''; if(AC.sb&&AC.user&&/^\/api\/(order|account|push)\b/.test(url)){ const {data}=await AC.sb.auth.getSession(); const t=data&&data.session&&data.session.access_token;
      if(t){ o=Object.assign({},o||{}); const h=new Headers(o.headers||{}); h.set('authorization','Bearer '+t); if(exToken==='account') h.delete('x-exec-token'); o.headers=h; } } }catch(e){} return f0(u,o); }; })();
function loadSb(){ if(AC.sb) return Promise.resolve(AC.sb); if(!onHost()) return Promise.reject(new Error('not on host'));
  return new Promise((ok,no)=>{ const s=document.createElement('script'); s.src='/vendor/supabase-2.120.1.js'; s.onload=()=>{ try{ AC.sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'patronos.cloud.auth'}}); ok(AC.sb); }catch(e){ no(e); } }; s.onerror=()=>no(new Error('could not load sign-in')); document.head.appendChild(s); }); }

/* merge: trades are joined (nothing lost), other keys follow the newest change; first sign-in on a device adopts the account */
const rid=r=>[r.t,r.sym,r.entry,r.exit,r.pnl,r.strat].join('|');
function mergeRec(a,b){ const out={}; ['paper','real'].forEach(k=>{ const m=new Map(); [...((a||{})[k]||[]),...((b||{})[k]||[])].forEach(r=>{ if(r&&r.t) m.set(rid(r),r); }); out[k]=[...m.values()].sort((x,y)=>y.t-x.t).slice(0,2000); }); return out; }
async function syncNow(full){ if(!AC.sb||!AC.user||AC.busy) return; AC.busy=true;
  try{ const uid=AC.user.id, meta=META(), first=meta.uid!==uid, adopt=first||mayReload(); let changed=false; if(first) meta.pushed={};
    if(full){ const {data,error}=await AC.sb.from('user_state').select('key,value,updated_at'); if(error) throw error;
      const cloud=new Map((data||[]).map(r=>[r.key,r]));
      for(const k of SYNC){ const c=cloud.get(k), l=raw(k);
        if(k==='rec.v1'&&c&&l){ const m=JSON.stringify(mergeRec(JSON.parse(l),c.value)); if(canonRaw(m)!==canonRaw(l)&&adopt){ localStorage.setItem('patronos.'+k,m); changed=true; } continue; }
        if(!c||(k==='botPos.v1'&&l!=null&&!first)) continue; const cv=JSON.stringify(c.value), cc=canon(c.value), lc=l==null?null:canonRaw(l);
        if(lc===cc){ meta.pushed[k]=hash(cc); continue; }
        if(adopt&&(l==null||first||hash(lc)===meta.pushed[k]||hash(l)===meta.pushed[k])){ localStorage.setItem('patronos.'+k,cv); changed=true; meta.pushed[k]=hash(cc); } } }
    const rows=[]; for(const k of SYNC){ const l=raw(k); if(l==null||l.length>900000) continue; const h=hash(canonRaw(l)); if(meta.pushed[k]===h||meta.pushed[k]===hash(l)) continue;
      try{ rows.push({user_id:uid,key:k,value:JSON.parse(l),updated_at:new Date().toISOString()}); meta.pushed[k]=h; }catch(e){} }
    if(rows.length){ const {error}=await AC.sb.from('user_state').upsert(rows); if(error) throw error; }
    meta.uid=uid; meta.at=Date.now(); store.set('cloud.meta',meta); AC.last=meta.at; AC.err='';
    if(changed&&mayReload()&&markReload()){ toast(T('Data akun kamu dimuat dari cloud. Memuat ulang…','Your account data was loaded from the cloud. Reloading…')); setTimeout(()=>location.reload(),1200); }
  }catch(e){ AC.err=String(e.message||e); }
  finally{ AC.busy=false; if(q('#dlgAcct').open) acRender(); } }
/* What went wrong with the 3D pictures on this device (and errors of the app itself), one small row in the owner's own account, so a fault on a phone can be read back. No prices, no trades, no text the person typed. */
let fxT=0; const fxSend=()=>{ clearTimeout(fxT); fxT=setTimeout(async()=>{ try{ if(!AC.sb||!AC.user||!window.__cnFx) return; const l=JSON.parse(localStorage.getItem('cn.log')||'[]'), at=l.length?l[l.length-1].t:0; if(!at||store.get('fx.sent',0)===at) return; let id=store.get('fx.dev',''); if(!id){ id=Math.random().toString(36).slice(2,10); store.set('fx.dev',id); }
  const {error}=await AC.sb.from('user_state').upsert({user_id:AC.user.id,key:'fx:'+id,value:{log:l,chip:window.__orb?__orb.chip():'',light:__cnFx.light,ms:__cnFx.ms||0,w:innerWidth,h:innerHeight,dpr:devicePixelRatio,mem:navigator.deviceMemory||0,ua:navigator.userAgent.slice(0,140)},updated_at:new Date().toISOString()}); if(!error) store.set('fx.sent',at); }catch(e){} },2500); };
addEventListener('cn:log',fxSend); addEventListener('patronos:bot',fxSend);
let fxErr=0; addEventListener('error',e=>{ if(e.message&&fxErr++<5&&window.__cnFx) __cnFx.log('error',(String(e.message)+' @'+String(e.filename||'').split('/').pop()+':'+e.lineno).slice(0,160)); });
async function botLoad(){ if(!AC.sb||!AC.user) return;
  const [c,t]=await Promise.all([AC.sb.from('bot_config').select('*').maybeSingle(),AC.sb.from('bot_trades').select('*').order('closed_at',{ascending:false}).limit(200)]);
  AC.bot=c.data||null; AC.trades=t.data||[]; acctLabel(); srvToResults();
  // the server bot's leverage and margin mode too: what the app shows is what the bot uses
  if(AC.bot&&AC.bot.enabled){ const L=+AC.bot.leverage||5, f=(AC.bot.strategy||{}).fut||{}, mt=f.margin==='CROSSED'?'CROSSED':'ISOLATED'; if(S.lev!==L||S.exMargin!==mt){ S.lev=S.exLev=L; S.exMargin=mt; saveS(); } }
  // the server bot's scan hours win over what this phone last saved, so the app always shows the server's real setting
  if(AC.bot&&AC.bot.enabled){ const sp=AC.bot.strategy||{}, ses=sp.hours==='sessions', any=sp.hours?sp.hours!=='ny':!!AC.bot.any_hour, os=q('#optSession');
    const m=ses?'sessions':'any'; if(S.hoursMode!==m||(ses&&JSON.stringify([sp.sessions||[],sp.custom||{}])!==JSON.stringify([S.sessions||[],S.hCustom||{}]))){ S.hoursMode=m; if(ses){ S.sessions=(sp.sessions||[]).slice(); S.hCustom=Object.assign({on:false,from:0,to:0},sp.custom||{}); } saveS(); }
    if(os&&(S.nyOnly===false)!==any){ os.checked=!any; os.dispatchEvent(new Event('change')); } }
  dispatchEvent(new Event('patronos:bot'));
  if(!(AC.bot&&AC.bot.enabled)&&!store.get('ob.botNudge',false)){ store.set('ob.botNudge',true); toast(T('Mau bot tetap jalan saat aplikasi ditutup? Buka Akun dan nyalakan Bot server 24/7.','Want the bot to keep running with the app closed? Open Account and turn on the 24/7 server bot.')); } }
/* The 24/7 server bot's closed trades also go into Results (paper account), once each, tagged as the server bot. */
function srvToResults(){ try{ if(!AC.trades.length) return; const have=new Set(REC.paper.filter(r=>r.sid).map(r=>r.sid)); let add=0;
    AC.trades.forEach(x=>{ const sid='srv:'+x.id; if(have.has(sid)) return; add++; REC.paper.push({t:Date.parse(x.closed_at)||Date.now(),acct:'paper',src:'live',sid,strat:x.symbol==='XAU'?'Patronos Gold (server 24/7)':/Day Trade Trial$/.test(x.why||'')?'Patronos Day Trade Trial (server 24/7)':/Tren$/.test(x.why||'')?'Patronos 4h trend (server 24/7)':'Patronos Day Trade (server 24/7)',sym:x.symbol,dir:+x.dir,entry:+x.entry,exit:+x.exit,pnl:+(+x.pnl).toFixed(4),R:+(+x.r).toFixed(4),why:x.why||'Server bot',openT:Date.parse(x.opened_at)||null}); });
    if(!add) return; REC.paper.sort((a,b)=>b.t-a.t); if(REC.paper.length>REC_MAX) REC.paper.length=REC_MAX; recSave(); if(q('#dlgRes')&&q('#dlgRes').open) resRender();
    toast(T(`${add} trade dari bot server 24/7 masuk ke Results.`,`${add} trade${add>1?'s':''} from the 24/7 server bot added to Results.`)); }catch(e){} }
window.__obAcct={get:()=>AC,save:p=>botSave(p),trades:()=>tradesLoad(),reload:()=>botLoad(),fresh:()=>botFresh()};
/* Only the server bot's closed trades: lets the history pick up a new trade while the app stays open. */
async function tradesLoad(){ if(!AC.sb||!AC.user) return; const {data}=await AC.sb.from('bot_trades').select('*').order('closed_at',{ascending:false}).limit(200); if(data){ AC.trades=data; srvToResults(); } }
/* Read again right before a save: what is not changed here stays as it is now, also when it was changed on another device since. */
async function botFresh(){ if(!AC.bot) return; const {data,error}=await AC.sb.from('bot_config').select('*').maybeSingle(); if(error) throw error; if(data) AC.bot=data; }
async function botSave(patch){ await botFresh();
  const row=Object.assign({user_id:AC.user.id},AC.bot?{enabled:AC.bot.enabled,symbols:AC.bot.symbols,capital:AC.bot.capital,risk_pct:AC.bot.risk_pct,any_hour:!!AC.bot.any_hour,margin_usd:AC.bot.margin_usd==null?null:+AC.bot.margin_usd,leverage:+AC.bot.leverage||5}:{},patch,{updated_at:new Date().toISOString()});
  if(patch&&'any_hour' in patch&&!('strategy' in patch)&&AC.bot&&AC.bot.strategy) row.strategy=Object.assign({},AC.bot.strategy,{hours:patch.any_hour?(AC.bot.strategy.hours==='sessions'?'sessions':'any'):'ny'});
  // the database lets a user set user_id only when the row is first made, so an existing row is updated without it (an upsert is refused)
  const T0=AC.sb.from('bot_config'), {user_id,...upd}=row, {error}=AC.bot?await T0.update(upd).eq('user_id',user_id):await T0.insert(row); if(error) throw error;
  await botLoad().catch(e=>console.warn('bot settings saved, view not refreshed',e)); } // the save itself went through, so it must not read as "not saved"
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
  const b=AC.bot||{enabled:false,symbols:['BTC','ETH','SOL','XRP'],capital:10000,risk_pct:1}, st=botStats(), syms=['BTC','ETH','SOL','XRP'], sb=srvB(), sw=srvW(), bx=!!b.binance, dn=bx&&window.__demoNav?window.__demoNav():null, wk=bx&&window.__demoClosed?(window.__demoClosed()||[]).filter(x=>x.t>Date.now()-7*864e5):[], wn=wk.filter(x=>x.pnl>0).length, ws=wk.reduce((a,x)=>a+x.pnl,0);
  B.innerHTML=`<div class="ob-hd"><h3>${T('Akun kamu','Your account')}</h3><span class="bx-pill">${esc(AC.user.email||'')}</span></div>
   <div class="ob-sync"><span class="dot ${AC.err?'off':'on'}"></span><span>${AC.err?esc(T('Sinkron gagal: ','Sync failed: ')+AC.err):AC.last?T('Tersimpan di cloud · ','Saved to the cloud · ')+hm(AC.last):T('Belum disinkron','Not synced yet')}</span><span style="flex:1"></span><button type="button" class="chip-s" id="acSync">${T('Sinkron sekarang','Sync now')}</button></div>
   <section class="ob-bot"><div class="ob-hd"><h4>${T('Bot server 24/7','24/7 server bot')}</h4><label class="ob-sw"><input type="checkbox" id="abOn" ${b.enabled?'checked':''}><span>${b.enabled?T('ON','On'):T('OFF','Off')}</span></label></div>
    <p class="cap">${sw?`<b>${esc(sb.name)}</b> · ${sw.when}. ${esc(sw.rule)} ${sw.sends}`:T('Mencari setup di server setiap 5 menit, walau aplikasi ditutup.','Looks for setups on the server every 5 minutes, even with the app closed.')}</p>
    <div class="bx2" ${bx?'hidden':''}><label class="cap">${T('Modal paper (USD)','Paper capital (USD)')}<input id="abCap" type="number" min="100" step="100" value="${+b.capital}"></label><label class="cap">${T('Risiko per trade (%)','Risk per trade (%)')}<input id="abRisk" type="number" min="0.1" max="2" step="0.1" value="${+b.risk_pct}"></label></div>
    <p class="cap">${sw?`${sw.size}. ${T('Rugi di stop maksimal','Loss at the stop at most')} ${sw.loss}.`:S.bSize==='musd'&&S.exMarginUsd>0?T(`Ukuran per trade ikut Setelan bot: margin ${usd2(S.exMarginUsd)} × ${S.lev}× = posisi ${usd2(S.exMarginUsd*S.lev)}. Rugi di stop maksimal 2% modal.`,`Size per trade follows Bot settings: margin ${usd2(S.exMarginUsd)} × ${S.lev}× = position ${usd2(S.exMarginUsd*S.lev)}. Loss at the stop is capped at 2% of capital.`):T('Ukuran per trade: risiko % di atas.','Size per trade: the risk % above.')}</p>
    <div class="ob-coins">${syms.map(s=>`<label class="chip-s"><input type="checkbox" value="${s}" ${(b.symbols||[]).includes(s)?'checked':''}> ${s}</label>`).join('')}</div>
    ${bx?`<div class="ob-stats"><div><span>${T('Trade 7 hari','Trades, 7 days')}</span><b>${dn?wk.length:'—'}</b></div><div><span>${T('Untung','Won')}</span><b>${wk.length?Math.round(wn/wk.length*100)+'%':'—'}</b></div><div><span>${T('Hasil 7 hari','Result, 7 days')}</span><b class="${ws>=0?'up':'dn'}">${wk.length?usd2(ws):'—'}</b></div><div><span>${T('Hari ini','Today')}</span><b class="${dn&&dn.today<0?'dn':'up'}">${dn?usd2(dn.today):'—'}</b></div></div>`:`<div class="ob-stats"><div><span>${T('Trade','Trades')}</span><b>${st.n}</b></div><div><span>Win rate</span><b>${st.n?(st.win*100).toFixed(0)+'%':'—'}</b></div><div><span>P&amp;L</span><b class="${st.pnl>=0?'up':'dn'}">${st.n?usd2(st.pnl):'—'}</b></div><div><span>${T('Total R','Total R')}</span><b>${st.n?st.R.toFixed(2)+'R':'—'}</b></div></div>`}
    <p class="cap ob-last">${b.last_run?T('Cek terakhir: ','Last check: ')+hm(b.last_run)+' · '+esc(b.last_note||''):b.enabled?T('Menunggu cek pertama (maks. 5 menit).','Waiting for the first check (up to 5 minutes).'):T('Mati.','Off.')}</p>
    ${bx?`<p class="cap">${T('Hasil dari Binance, sesudah biaya. Daftar lengkap ada di Riwayat trade.','Results from Binance, after fees. The full list is in Trade history.')}</p>`:AC.trades.length?`<div class="ob-tbl"><table><thead><tr><th>${T('Waktu','Time')}</th><th>Coin</th><th></th><th>R</th><th>P&amp;L</th><th>${T('Alasan','Why')}</th></tr></thead><tbody>${AC.trades.slice(0,12).map(t=>`<tr><td>${new Date(t.closed_at).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</td><td>${esc(t.symbol)}</td><td>${t.dir>0?'Long':'Short'}</td><td>${(+t.r).toFixed(2)}</td><td class="${+t.pnl>=0?'up':'dn'}">${usd2(t.pnl)}</td><td>${esc(t.why)}</td></tr>`).join('')}</tbody></table></div>`:''}
    <p class="cap ob-msg" id="abMsg"></p><button type="button" class="btn" id="abSave">${T('Simpan pengaturan bot','Save bot settings')}</button></section>
   <div class="act"><button type="button" class="btn" id="acOut">${T('Keluar','Sign out')}</button><button class="btn amber" value="ok">${T('Tutup','Close')}</button></div>`;
  const msg=(t,bad)=>{ const m=q('#abMsg'); m.textContent=t; m.classList.toggle('bad',!!bad); };
  // hours, leverage and margin belong to Bot settings: once the server bot exists this form leaves them alone
  const form=()=>({capital:Math.max(100,+q('#abCap').value||10000),risk_pct:Math.min(2,Math.max(.1,+q('#abRisk').value||1)),symbols:qa('.ob-coins input:checked').map(x=>x.value),...(AC.bot?{}:{any_hour:S.nyOnly===false,leverage:Math.max(1,Math.min(125,Math.round(S.lev)||5)),margin_usd:S.bSize==='musd'&&S.exMarginUsd>0?+S.exMarginUsd:null})});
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
/* Between two account reads (every 10 s) the numbers move with the live price: Binance's own mark at the last read plus how far the
   live price has moved since. Demo prices differ a little from the live market, so only the change is used, never the price itself. */
const pxNow=()=>feed==='live'?Object.fromEntries(Object.keys(M).map(k=>[k,+M[k].price||0])):{};
function liveMark(sym,mark,base){ const k=String(sym||'').replace(/USDT$/,''), a=base&&base[k], b=feed==='live'&&M[k]?+M[k].price:0; return a>0&&b>0&&Math.abs(b/a-1)<.05?mark+(b-a):mark; }
function livePos(p,base){ const mark=liveMark(p.symbol,p.mark,base), amt=p.amt!=null?p.amt:p.qty; return mark===p.mark?p:{...p,mark,pnl:p.pnl+(mark-p.mark)*amt,notional:Math.abs(mark*amt)}; }
(function realAccount(){ const q=s=>document.querySelector(s);
const RA={data:null,at:0,err:'',busy:false}; window.__raData=()=>RA.data;
async function raPoll(){ if(acctNow()!=='real'||!onHost()||RA.busy||document.hidden) return; RA.busy=true;
  try{ const mkt=S.exMarket==='spot'?'spot':'futures'; const r=await fetch('/api/account?market='+mkt,{headers:{'x-exec-token':exToken||''}}); const j=await r.json().catch(()=>({}));
    if(r.ok&&j.balance){ RA.data=Object.assign({mkt},j); RA.px=pxNow(); RA.at=Date.now(); RA.err=''; } else RA.err=j.error||('Server answered '+r.status); }
  catch(e){ RA.err='Server unreachable'; } finally{ RA.busy=false; } }
setInterval(raPoll,10000); setTimeout(raPoll,2500);
/* Results (Real): add Binance's own realized P&L next to the desk's record. */
if(typeof resRender==='function'){ const rr0=resRender; resRender=function(){ rr0.apply(this,arguments); try{ const T=(id,en)=>window.__obT?window.__obT(id,en):en, B=window.__demoClosed?window.__demoClosed():null, a=RES.acct||acctNow(), d=RA.data, el=q('#resSub'), on=!!B&&a==='real', seg=k=>q(`#resAcct [data-a=${k}]`);
  seg('paper').textContent=B?T('Simulasi','Simulation'):'Paper'; seg('real').textContent=B?(window.__bxLive?'Binance':'Binance Demo'):'Real'; q('#resSrc').hidden=on; q('#resClr').hidden=on;
  if(on) el.textContent=T('Trade yang sudah ditutup di Binance, Futures dan Spot, sesudah biaya. Sama dengan Trade history.','Closed trades on Binance, Futures and Spot, after fees. The same list as Trade history.');
  else if(B) el.textContent=T('Trade latihan di dalam Patronos, bukan di Binance.','Practice trades inside Patronos, not on Binance.');
  else if(a==='real'&&d&&d.pnl) el.textContent+=` Binance realized P&L (fees and funding included): today ${sgn(d.pnl.today)}, this week ${sgn(d.pnl.week)}.`; }catch(e){} }; }
/* Signed in with Binance Demo connected: NAV and the header show that account (Futures + Spot) in Paper and Real mode alike, and the
   P&L is the same 7 days as Trade history, so the two always agree. */
const T=(id,en)=>window.__obT?window.__obT(id,en):en, demo=()=>window.__demoNav?window.__demoNav():null, kv=document.createElement('div'); kv.className='kv nav-bx'; { const k0=q('#pNav .kv'); if(k0){ k0.classList.add('nav-sim'); k0.after(kv); } }
function navPaint(x){ const put=(e,t)=>{ e=q(e); if(e&&e.textContent!==t) e.textContent=t; }, openRisk=()=>put('#wOpenRisk',x.open?`${x.open} ${T('posisi terbuka','open positions')}`:T('Tidak ada posisi','None open')), wk=x.closed.filter(c=>c.t>Date.now()-7*864e5), sum=f=>wk.filter(f).reduce((a,c)=>a+c.pnl,0), all=sum(()=>1), won=wk.filter(c=>c.pnl>0).length, day=x.today, today=x.pnl?x.pnl.today:null, b=q('#pnlBig');
  put('#pNav>header .cap','Binance Demo'); put('#hEq',usd(x.total,0)); put('#hDay',sgn(day)); q('#hDay').className=cls(day); put('#hWin',wk.length?(won/wk.length*100).toFixed(0)+'%':'—'); put('#pPos>header .cap',T('Angka langsung dari Binance, sesudah biaya','Numbers straight from Binance, after fees'));
  if(b.previousElementSibling.textContent!==T('Untung/rugi 7 hari','P&L, last 7 days')) b.previousElementSibling.textContent=T('Untung/rugi 7 hari','P&L, last 7 days'); put('#pnlBig',sgn(all)); b.className='big '+cls(all);
  const h=[['Futures',sgn(sum(c=>c.mk==='futures')),cls(sum(c=>c.mk==='futures'))],['Spot',sgn(sum(c=>c.mk==='spot')),cls(sum(c=>c.mk==='spot'))],[T('Untung / rugi','Won / lost'),`${won} / ${wk.length-won}`,'']].map(([k,v,c])=>`<div><span>${k}</span><b class="${c}">${v}</b></div>`).join(''); if(kv._h!==h){ kv._h=h; kv.innerHTML=h; }
  put('#wRisk',typeof sizeLine==='function'?sizeLine(x.wallet):'—'); const sb=window.__srvBot&&window.__srvBot(), lim=sb&&sb.bx&&sb.breakout&&!window.__bxLive?sb.limits.dayPct:x.lim||S.daily, day0=x.wallet-(today||0), l=today<0&&day0>0?-today/day0*100:0;
  put('#wDD',lim?`${l.toFixed(2)}% ${T('dari','of')} ${lim}%`:`${l.toFixed(2)}%, ${T('tanpa batas','no limit')}`); q('#ddBar').style.width=Math.min(100,lim?l/lim*100:0)+'%'; { const B=window.__srvBot&&window.__srvBot(); if(B&&B.bx&&B.breakout&&B.limits.losses<20){ const d0=new Date().setUTCHours(0,0,0,0), n=x.closed.filter(c=>c.mk==='futures'&&c.t>=d0&&c.pnl<0).length; put('#wDD',T(`${n} dari ${B.limits.losses} trade rugi`,`${n} of ${B.limits.losses} losing trades`)); q('#ddBar').style.width=Math.min(100,n/B.limits.losses*100)+'%'; put('#killTxt',x.kill?'Kill switch on (server)':`Futures ${sgn(today||0,0)} · ${T('berhenti setelah','stops after')} ${B.limits.losses} ${T('rugi','losses')}`); return openRisk(); } }
  put('#killTxt',x.kill?'Kill switch on (server)':`Futures ${sgn(today||0,0)}${lim?` · limit −${usd(day0*lim/100,0)}`:''}`);
  openRisk(); }
function raPaint(){ const x=demo(); q('#pNav').classList.toggle('nav-demo',!!x); const real=acctNow()==='real', cap=q('#pNav>header .cap'), big=q('#pnlBig'), lbl=big&&big.previousElementSibling;
  const pc=q('#pPos>header .cap'); if(pc&&!x) pc.textContent=real?'Desk prices of the trades it mirrors · exact Binance numbers are in Trade':'Manual override is always available';
  if(x) return navPaint(x);
  if(!real){ if(cap) cap.textContent='Paper account'; if(lbl) lbl.textContent='All-time P&L'; return; }
  const d=RA.data; if(cap) cap.textContent=d?`Binance ${d.mkt==='spot'?'Spot (USDT)':'Futures'}${d.testnet?' · demo':' · real money'}`:'Real account · connecting';
  ['#wPer','#wQ','#wAvg'].forEach(k=>{ const e=q(k); if(e){ e.textContent='—'; e.title='Real trade results are in Results'; } });
  if(!d){ q('#hEq').textContent='—'; q('#hDay').textContent='—'; q('#hDay').className=''; big.textContent='—'; big.className='big';
    q('#wRisk').textContent=`${S.exRisk||S.riskPct}% of the exchange balance`; q('#killTxt').textContent=RA.err||(onHost()?'Reading your exchange account…':'Only on your deployed Patronos'); q('#wOpenRisk').textContent='—'; return; }
  const b=d.balance, eq=(+b.wallet||0)+(+b.unrealized||0)+(d.positions||[]).reduce((s,p)=>s+livePos(p,RA.px).pnl-p.pnl,0), today=d.pnl?d.pnl.today:null;
  q('#hEq').textContent=usd(eq,0); const hd=q('#hDay'); hd.textContent=today==null?'—':sgn(today,0); hd.className=today==null?'':cls(today);
  if(lbl) lbl.textContent=d.pnl?'This week, realized (Binance)':'Balance (Binance)';
  big.textContent=d.pnl?sgn(d.pnl.week):usd(eq); big.className='big '+(d.pnl?cls(d.pnl.week):'');
  q('#wRisk').textContent=typeof sizeLine==='function'?sizeLine(eq):`${S.exRisk||S.riskPct}% · ${usd(eq*(S.exRisk||S.riskPct)/100,0)}`;
  const lim=d.risk?d.risk.maxDailyLossPct:S.daily, dayStart=(+b.wallet||0)-(today||0), lossPct=today<0&&dayStart>0?-today/dayStart*100:0;
  q('#wDD').textContent=`${lossPct.toFixed(2)}% of ${lim}%`; q('#ddBar').style.width=Math.min(100,lim?lossPct/lim*100:0)+'%';
  q('#killTxt').textContent=d.risk&&d.risk.killSwitch?'Kill switch on (server)':`${sgn(today||0,0)} · limit −${usd(dayStart*lim/100,0)}`;
  const n=(d.positions||[]).length; q('#wOpenRisk').textContent=n?`${n} open on Binance`:'None open'; }
/* The desk repaints these every 300 ms from the paper simulation; repaint right after it (before the browser draws) in Real mode. */
{ let painting=false; const mo=new MutationObserver(()=>{ if(painting||(acctNow()!=='real'&&!demo())) return; painting=true; try{ raPaint(); }catch(e){} mo.takeRecords(); painting=false; });
  ['#hEq','#hDay','#hWin','#pnlBig','#wRisk','#killTxt','#wDD','#wOpenRisk','#wPer'].forEach(k=>{ const e=q(k); if(e) mo.observe(e,{childList:true,characterData:true,subtree:true}); });
  setInterval(()=>{ painting=true; try{ raPaint(); }catch(e){} mo.takeRecords(); painting=false; },1000); }
})();

/* Bot setup (Patronos Day Trade Strategy), laid out like Binance's order settings: position size as a % of your
   capital, leverage, margin mode and daily limits, with a worked example in dollars and % of capital. */
(function botSetup(){ const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=window.__obAcct||{get:()=>({}),save:async()=>{}}, AC=new Proxy({},{get:(o,k)=>(OBA.get()||{})[k]}), botSave=p=>OBA.save(p), botFresh=async()=>{ if(OBA.fresh) await OBA.fresh(); };
let MAXR=2; // no trade loses more than this at its stop: the server bot's own cap when there is one, else the server's MAX_RISK_PCT default
const srvB=()=>window.__srvBot?window.__srvBot():null, dayTrade=()=>{ const B=srvB(); return !B||B.daytrade; };
const d=document.createElement('dialog'); d.id='dlgBot'; d.className='wide'; document.body.appendChild(d);
const onBx=()=>!!(AC.user&&AC.bot&&AC.bot.enabled&&AC.bot.binance&&AC.bot.strategy); // the server bot sends its trades to Binance
const F={}; // form state while the dialog is open
function capital(){ const B=srvB(); if(B&&B.bx) return {v:B.wallet,avail:B.wallet,src:window.__bxLive?T('Saldo Futures Binance','Binance Futures balance'):T('Saldo Futures Binance Demo','Binance Demo Futures balance')};
  const real=acctNow()==='real', r=real&&window.__raData&&window.__raData();
  if(real&&r&&r.balance) return {v:(+r.balance.wallet||0)+(+r.balance.unrealized||0),avail:+r.balance.available||0,src:T('Saldo Binance ','Binance balance ')+(r.testnet?'(demo)':T('(uang asli)','(real money)'))};
  if(real) return {v:null,avail:null,src:T('Saldo Binance (belum terbaca)','Binance balance (not read yet)')};
  const v=nav(); return {v,avail:v,src:T('Modal paper','Paper capital')}; }
const seg=(id,opts,val)=>`<div class="seg" id="${id}" role="group">${opts.map(([v,l])=>`<button type="button" data-v="${v}" aria-pressed="${v===val}">${l}</button>`).join('')}</div>`;
const chips=(id,list,suf)=>`<div class="bs-chips" id="${id}">${list.map(v=>`<button type="button" class="chip-s" data-v="${v}">${v}${suf}</button>`).join('')}</div>`;
function open(){ if(window.__botMenu&&window.__botMenu()) return; const B=srvB(), L=B&&B.limits; MAXR=B?B.exact?B.pct:B.s.size.maxPct:2; Object.assign(F,{size:S.bSize||'musd',musd:S.exMarginUsd>0?S.exMarginUsd:100,risk:S.riskPct,mpct:S.bMarginPct||10,usd:S.pcRiskUsd||0,lev:S.lev,follow:onBx()?!!(AC.bot.strategy.fut||{}).follow:S.exLevMode==='binance',margin:S.exMargin||'ISOLATED',loss:L?L.losses:S.pcMaxLoss||2,trades:L?L.trades:S.pcMaxTrades||3,daily:S.daily,maxPos:S.maxPos,stop:1,ny:S.nyOnly!==false,open:B?B.maxOpen:0}); F.lim0=F.loss+'/'+F.trades; F.open0=F.open;
  if(F.size==='usd'&&!(F.usd>0)) F.size='risk'; render(); d.showModal(); }
function render(){ const real=acctNow()==='real'||onBx(), B=srvB();
  d.innerHTML=`<form method="dialog" class="dl bs">
  <h3>${T('Setelan bot','Bot settings')}${B?': '+String(B.name).replace(/[&<>"]/g,''):''}</h3>
  <p class="cap" id="bsCap"></p>
  <section><h4>1 · ${T('Ukuran posisi','Position size')}</h4>
   ${seg('bsSize',[['musd',T('Margin tetap $','Fixed margin $')],['risk',T('Risiko % modal','Risk % of capital')],['margin',T('Margin % modal (seperti Binance)','Margin % of capital (Binance style)')],['usd',T('Risiko tetap $','Fixed risk $')]],F.size)}
   <div class="bs-row" id="bsSizeRow"></div><div class="bs-sum" id="bsSum" aria-live="polite"></div></section>
  <section><h4>2 · ${T('Leverage dan mode margin','Leverage and margin mode')}</h4>
   ${real?seg('bsFollow',[['1',T('Ikuti setelan Binance per coin','Follow Binance per coin')],['0',T('Atur di sini','Set here')]],F.follow?'1':'0'):''}
   <div id="bsLevBox" ${real&&F.follow?'hidden':''}>
    <div class="bs-row"><label for="bsLev">Leverage</label><span class="bs-in"><input id="bsLev" type="number" min="1" max="125" step="1" inputmode="numeric" value="${F.lev}"><i>×</i></span></div>
    <input type="range" id="bsLevR" min="1" max="125" step="1" value="${F.lev}" aria-label="Leverage">${chips('bsLevC',[1,3,5,10,20,50],'×')}
    <div class="bs-row"><label>${T('Mode margin','Margin mode')}</label>${seg('bsMargin',[['ISOLATED','Isolated'],['CROSSED','Cross']],F.margin)}</div></div>
   ${real&&F.follow?`<p class="cap">${T('Leverage dan Isolated/Cross dibaca dari Binance untuk tiap coin. Contoh di bawah memakai','Leverage and Isolated/Cross are read from Binance for each coin. The example below uses')} ${F.lev}×.</p>`:''}</section>
  <section><h4>3 · ${B?T('Posisi bersamaan dan batas harian','Open positions and daily limits'):T('Batas harian','Daily limits')}</h4>
   ${B&&B.exact?`<p class="cap" id="bsFix">${T(`Risiko per trade diatur ${B.fix?usd(B.fix,0):B.pct+'%'} di "Atur strategi", jadi ukuran di layar ini tidak dipakai.`,`The risk per trade is set to ${B.fix?usd(B.fix,0):B.pct+'%'} under "Set the strategy", so the size on this screen is not used.`)}</p>`:''}
   ${B&&AC.bot.strategy&&B.coins.length>1?`<div class="bs-row"><label id="bsOpenL">${T('Posisi terbuka bersamaan','Positions open at the same time')}</label>${seg('bsOpen',B.coins.map((_,i)=>[i+1,i+1]),F.open)}</div><p class="cap" id="bsOpenTxt" aria-live="polite"></p>`:''}
   ${B?`<div class="bs-row"><button type="button" class="chip-s" data-sbopen style="min-height:44px">${T('Atur strategi: arah, stop, target, batas rugi','Set the strategy: direction, stop, target, loss cap')}</button></div>`:''}
   <div class="bs-grid">
    <label>${T('Berhenti setelah rugi','Stop after losses')}<span class="bs-in"><input id="bsLoss" type="number" min="1" max="20" value="${F.loss}"><i>${T('trade','trades')}</i></span></label>
    <label>${T('Maks. trade per hari','Max trades per day')}<span class="bs-in"><input id="bsTrades" type="number" min="1" max="50" value="${F.trades}"><i>trade</i></span></label>
    <label ${B?'hidden':''}>${T('Batas rugi harian','Daily loss limit')}<span class="bs-in"><input id="bsDaily" type="number" min="0.5" max="10" step="0.5" value="${F.daily}"><i>% ${T('modal','capital')}</i></span></label>
    <label ${B?'hidden':''}>${T('Maks. posisi terbuka','Max open positions')}<span class="bs-in"><input id="bsMax" type="number" min="1" max="10" value="${F.maxPos}"><i>${T('posisi','positions')}</i></span></label></div>${B?`<p class="cap">${B.srvDaily?T(`Batas rugi harian di server: ${B.srvDaily}% saldo Futures. `,`Daily loss limit on the server: ${B.srvDaily}% of the Futures balance. `):''}</p>`:''}</section>
  <section><h4>4 · ${T('Jam trading','Trading hours')}</h4>
   <div class="ny-pick" id="bsNyPick"></div>
   <p class="cap" id="bsNyTxt"></p></section>
  <section class="bs-ex"><h4>${T('Contoh satu trade','One trade, worked out')}</h4>
   <div class="bs-row"><label for="bsStop">${T('Jarak stop loss dari entry','Stop loss distance from entry')}</label><span class="bs-in"><input id="bsStop" type="number" min="0.1" max="20" step="0.1" value="${F.stop}"><i>%</i></span></div>
   <table class="bs-tbl" id="bsTbl"></table><p class="cap bs-warn" id="bsWarn"></p></section>
  <p class="fine">${T('Bot hanya membuka posisi kalau semua aturan strategi terpenuhi. Hasil masa lalu tidak menjamin hasil ke depan.','The bot only opens a position when every strategy rule is met. Past results do not promise future ones.')} ${B?B.bx?T('Setelan ini dipakai bot server untuk order di Binance.','The server bot uses these settings for its Binance orders.'):T('Setelan ini dipakai bot server.','The server bot uses these settings.'):''}</p>
  <div class="act"><button class="btn" value="cancel">${T('Batal','Cancel')}</button><button type="button" class="btn" id="bsAdv">${T('Setelan lanjutan','Advanced')}</button><button class="btn amber" value="ok" id="bsSave">${T('Simpan','Save')}</button></div></form>`;
  sizeRow(); wire(); calc(); }
function sizeRow(){ const r=q('#bsSizeRow'), c=capital();
  if(F.size==='musd') r.innerHTML=`<label for="bsV">${T('Margin per trade','Margin per trade')}</label><span class="bs-in"><input id="bsV" type="number" min="1" step="1" inputmode="decimal" value="${F.musd}"><i>USD</i></span>
     <div class="bs-chips" id="bsVC">${[10,25,50,100,250,500].map(v=>`<button type="button" class="chip-s" data-v="${v}">$${v}</button>`).join('')}</div>
     <label for="bsP">${T('Posisi yang masuk','Position that opens')}</label><span class="bs-in"><input id="bsP" type="number" min="1" step="1" inputmode="decimal" value="${Math.round(F.musd*F.lev)}"><i>USD</i></span>
     <p class="cap">${T('Isi salah satu: margin atau posisi. Posisi = margin × leverage (atur leverage di bagian 2). Rugi di stop tetap dibatasi maks. ','Fill in either one: margin or position. Position = margin × leverage (set leverage in section 2). Loss at the stop is still capped at ')}${MAXR}% ${T('modal.','of capital.')}</p>`;
  else if(F.size==='risk') r.innerHTML=`<label for="bsV">${T('Risiko per trade','Risk per trade')}</label><span class="bs-in"><input id="bsV" type="number" min="0.1" max="${MAXR}" step="0.1" value="${F.risk}"><i>% ${T('modal','of capital')}</i></span>
     <input type="range" id="bsVR" min="0.1" max="${MAXR}" step="0.1" value="${F.risk}" aria-label="Risk %">${chips('bsVC',[0.5,1,1.5,2],'%')}<p class="cap">${T('Kalau kena stop, rugi selalu sebesar ini. Ukuran posisi dihitung otomatis dari jarak stop.','If the stop is hit you lose this much. The position size is worked out from the stop distance.')}</p>`;
  else if(F.size==='margin') r.innerHTML=`<label for="bsV">${T('Margin per trade','Margin per trade')}</label><span class="bs-in"><input id="bsV" type="number" min="1" max="100" step="1" value="${F.mpct}"><i>% ${T('saldo tersedia','of available')}</i></span>
     <input type="range" id="bsVR" min="1" max="100" step="1" value="${F.mpct}" aria-label="Margin %">${chips('bsVC',[5,10,25,50,75,100],'%')}<p class="cap">${T('Seperti slider persen di Binance: margin × leverage = ukuran posisi. Rugi di stop tetap dibatasi maks. ','Like the percent slider on Binance: margin × leverage = position size. Loss at the stop is still capped at ')}${MAXR}%.</p>`;
  else r.innerHTML=`<label for="bsV">${T('Risiko per trade','Risk per trade')}</label><span class="bs-in"><input id="bsV" type="number" min="1" step="1" value="${F.usd||Math.round((c.v||1000)*.01)}"><i>USD</i></span><p class="cap">${T('Rugi tetap dalam dolar kalau kena stop (maks. ','A fixed dollar loss if the stop is hit (at most ')}${MAXR}% ${T('modal).','of capital).')}</p>`; }
function val(){ return F.size==='musd'?F.musd:F.size==='risk'?F.risk:F.size==='margin'?F.mpct:F.usd; }
function setVal(v){ v=+v; if(!(v>0)) return; if(F.size==='musd') F.musd=Math.round(v*100)/100; else if(F.size==='risk') F.risk=Math.min(MAXR,Math.max(.1,v)); else if(F.size==='margin') F.mpct=Math.min(100,Math.max(1,Math.round(v))); else F.usd=v; }
function wire(){ const sync=()=>{ const v=val(); if(q('#bsV')&&document.activeElement!==q('#bsV')) q('#bsV').value=v; if(q('#bsVR')) q('#bsVR').value=v; q('#bsLev')&&(q('#bsLev').value=F.lev); q('#bsLevR')&&(q('#bsLevR').value=F.lev); calc(); };
  q('#bsSize').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; F.size=b.dataset.v; qa('#bsSize [data-v]').forEach(x=>x.setAttribute('aria-pressed',x===b)); if(F.size==='usd'&&!(F.usd>0)) F.usd=Math.round((capital().v||1000)*.01); sizeRow(); wireSize(); calc(); };
  const wireSize=()=>{ q('#bsV').oninput=e=>{ setVal(e.target.value); if(q('#bsVR')) q('#bsVR').value=val(); calc(); }; if(q('#bsVR')) q('#bsVR').oninput=e=>{ setVal(e.target.value); sync(); };
    if(q('#bsVC')) q('#bsVC').onclick=e=>{ const b=e.target.closest('[data-v]'); if(b){ setVal(b.dataset.v); sync(); } };
    if(q('#bsP')) q('#bsP').oninput=e=>{ const v=+e.target.value; if(v>0){ F.musd=Math.round(v/F.lev*100)/100; q('#bsV').value=F.musd; calc(); } }; }; wireSize();
  if(q('#bsFollow')) q('#bsFollow').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; F.follow=b.dataset.v==='1'; render(); };
  if(q('#bsLev')){ const lv=v=>{ v=Math.round(+v); if(v>=1&&v<=125) F.lev=v; }; q('#bsLev').oninput=e=>{ lv(e.target.value); q('#bsLevR').value=F.lev; calc(); }; q('#bsLevR').oninput=e=>{ lv(e.target.value); sync(); };
    q('#bsLevC').onclick=e=>{ const b=e.target.closest('[data-v]'); if(b){ lv(b.dataset.v); sync(); } };
    q('#bsMargin').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; F.margin=b.dataset.v; qa('#bsMargin [data-v]').forEach(x=>x.setAttribute('aria-pressed',x===b)); calc(); }; }
  [['#bsLoss','loss'],['#bsTrades','trades'],['#bsDaily','daily'],['#bsMax','maxPos'],['#bsStop','stop']].forEach(([id,k])=>q(id).oninput=e=>{ const v=+e.target.value; if(v>0) F[k]=v; calc(); });
  if(q('#bsOpen')){ const C=srvB().coins, n=C.length, txt=()=>{ q('#bsOpenTxt').textContent=(F.open>=n?T(`Semua ${n} coin boleh punya posisi bersamaan, satu posisi per coin.`,`All ${n} coins can have a position at the same time, one per coin.`):F.open===1?T('Hanya satu posisi. Coin lain menunggu sampai posisi itu tutup.','One position only. The other coins wait until it closes.'):T(`Paling banyak ${F.open} dari ${n} coin. Coin lain menunggu sampai salah satu tutup.`,`At most ${F.open} of the ${n} coins. The others wait until one closes.`))
      +(F.open<n?' '+T(`Kalau sinyalnya bersamaan, yang didahulukan ${C.join(', ')}. Posisi yang sudah terbuka tidak ditutup.`,`If signals come together, the order is ${C.join(', ')}. Positions already open stay open.`):''); }; txt();
    q('#bsOpen').setAttribute('aria-labelledby','bsOpenL'); q('#bsOpen').onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; F.open=+b.dataset.v; qa('#bsOpen [data-v]').forEach(x=>x.setAttribute('aria-pressed',x===b)); txt(); }; }
  const nyTxt=()=>{ const B=srvB(); q('#bsNyTxt').textContent=!dayTrade()?`${window.__srvWords(B.b.strategy).rule} ${T('Jam trading','Trading hours')}: ${window.__srvWords(B.b.strategy).when}.${B.preset?' '+T('Mengganti jam juga mengganti botnya: pembukaan New York memakai batas rugi 2% per trade, 24 jam memakai 1%.','Changing the hours also changes the bot: New York open caps the loss at 2% per trade, 24 hours at 1%.'):''}`:sessOn()?T(`Bot hanya membuka posisi di jam pilihan: ${sessText()}. Tes 1 tahun London + New York: 257 trade, +28R, drawdown maks 20R. Batas harian tetap berlaku.`,`The bot only opens trades in your chosen hours: ${sessText()}. 1-year test London + New York: 257 trades, +28R, max drawdown 20R. Daily limits still apply.`):S.nyOnly!==false?T(`Aturan asli strategi: bot hanya membuka posisi 09:30–11:30 New York (${nyLocal(570)}–${nyLocal(690)} waktu kamu). Tes 1 tahun: 85 trade, +1.8R.`,`The strategy's own rule: the bot only opens trades 09:30–11:30 New York (${nyLocal(570)}–${nyLocal(690)} your time). 1-year test: 85 trades, +1.8R.`):T('Bot mencari setup yang sama sepanjang hari. Tes 1 tahun: 519 trade, menang 17%, +17R, drawdown maks 57R. Lebih banyak trade, tapi belum terbukti di live. Batas harian tetap berlaku.','The bot looks for the same setups all day. 1-year test: 519 trades, 17% winners, +17R, max drawdown 57R. More trades, but not proven live. Daily limits still apply.'); };
  nyPaint(); nyTxt(); q('#bsNyPick').addEventListener('click',e=>{ const b=e.target.closest('[data-ny]'); if(!b) return; nyPick(b.dataset.ny); nyTxt(); calc(); });
  q('#bsAdv').onclick=()=>{ d.close(); const b=document.getElementById('btnRiskAdv'); if(b) b.click(); };
  d.onclose=()=>{ if(d.returnValue==='ok') save(); }; }
function calc(){ const c=capital(), C=c.v, L=F.lev, dd=F.stop/100, mmr=.004; const pctOf=x=>C?` · ${(x/C*100).toFixed(x/C<.1?2:1)}% ${T('modal','of capital')}`:'';
  q('#bsCap').textContent=`${c.src}: ${C!=null?usd(C):'—'}${acctNow()==='real'||(srvB()||{}).bx?'':' · '+T('mode Paper (uang simulasi)','Paper mode (simulated money)')}`;
  if(C==null){ q('#bsTbl').innerHTML=''; q('#bsWarn').textContent=(srvB()||{}).bx?T('Saldo Binance sedang dibaca. Buka lagi sebentar lagi.','The Binance balance is still loading. Open this again in a moment.'):T('Hubungkan Binance di Venues untuk melihat angka dari saldo asli.','Link Binance in Venues to see numbers from your real balance.'); return; }
  let risk, pos, margin, note=[];
  if(q('#bsP')&&document.activeElement!==q('#bsP')) q('#bsP').value=Math.round(F.musd*L*100)/100;
  if(F.size==='margin'||F.size==='musd'){ margin=F.size==='musd'?F.musd:(c.avail??C)*F.mpct/100; pos=margin*L; risk=pos*dd; if(risk>C*MAXR/100){ risk=C*MAXR/100; pos=risk/dd; margin=pos/L; note.push(T(`Dikecilkan supaya rugi di stop maks. ${MAXR}% modal (+ biaya).`,`Made smaller so the loss at the stop stays at ${MAXR}% of capital (+ fees).`)); } }
  else { risk=F.size==='usd'?Math.min(F.usd,C*MAXR/100):C*F.risk/100; if(F.size==='usd'&&F.usd>C*MAXR/100) note.push(T(`Risiko dibatasi ${MAXR}% modal.`,`Risk capped at ${MAXR}% of capital.`)); pos=risk/dd; margin=pos/L;
    if(pos>C*L){ pos=C*L; margin=C; risk=pos*dd; note.push(T('Leverage terlalu kecil untuk ukuran ini; posisi dibatasi modal × leverage.','Leverage is too low for this size; the position is capped at capital × leverage.')); } }
  const B=srvB(), rr=B&&B.breakout?B.s.brk.rr:4, fees=pos*.0005*2, liq=F.margin==='ISOLATED'?Math.max(0,1/L-mmr)*100:null;
  if(liq!=null&&liq<=F.stop) note.push(T(`Bahaya: likuidasi (≈${liq.toFixed(2)}% dari entry) lebih dekat dari stop ${F.stop}%. Turunkan leverage.`,`Danger: liquidation (≈${liq.toFixed(2)}% from entry) is closer than the ${F.stop}% stop. Lower the leverage.`));
  if(margin>(c.avail??C)) note.push(T('Margin lebih besar dari saldo tersedia.','Margin is larger than the available balance.'));
  const row=(k,v,cls)=>`<tr><td>${k}</td><td class="${cls||''}">${v}</td></tr>`;
  const qx=k=>{ const m=M[k], px=m&&m.price; return px?`${(pos/px).toFixed(px>1000?4:px>10?3:1)} ${k} @ ${pfmt(px)}`:'—'; };
  q('#bsTbl').innerHTML=row(T('Ukuran posisi (notional)','Position size (notional)'),usd(pos,0)+pctOf(pos))
    +row(T('Jumlah koin, seperti di Binance','Size in coins, as Binance shows it'),`${qx('BTC')}<br>${qx('ETH')}`)
    +row(T('Margin dipakai','Margin used'),usd(margin)+pctOf(margin)+` · ${L}× ${F.margin==='ISOLATED'?'Isolated':'Cross'}`)
    +row(T('Rugi kalau kena stop','Loss if the stop is hit'),'−'+usd(risk+fees)+pctOf(risk+fees),'dn')
    +row(T(`Untung di target ${rr}×`,`Profit at the ${rr}× target`),'+'+usd(risk*rr-fees)+pctOf(risk*rr-fees),'up')
    +row(T('Likuidasi kira-kira','Liquidation, roughly'),liq!=null?`${liq.toFixed(2)}% ${T('dari entry','from entry')}`:T('Cross: tergantung seluruh saldo','Cross: depends on the whole balance'))
    +(srvB()?'':row(T('Batas rugi harian','Daily loss limit'),'−'+usd(C*F.daily/100)+` · ${F.daily}%`));
  q('#bsSum').innerHTML=`<span>${T('Setiap trade','Every trade')}</span><b>${T('Margin','Margin')} ${usd(margin)}</b><i>×</i><b>${L}×</b><i>=</i><b class="amb">${T('Posisi','Position')} ${usd(pos,0)}</b><small>${T('Rugi kalau kena stop','Loss if the stop is hit')} ${F.stop}%: −${usd(risk+fees)}</small>`;
  q('#bsWarn').textContent=note.join(' '); q('#bsWarn').classList.toggle('bad',note.some(n=>/Bahaya|Danger|lebih besar|larger/.test(n))); }
async function save(){ S.bSize=F.size; S.maxPos=Math.round(F.maxPos); S.daily=F.daily; S.pcMaxLoss=Math.round(F.loss); S.pcMaxTrades=Math.round(F.trades);
  if(F.size==='musd'){ S.exMarginUsd=F.musd; S.exSize='margin'; S.pcRiskUsd=0; }
  else if(F.size==='risk'){ S.riskPct=F.risk; S.exRisk=F.risk; S.exSize='risk'; S.pcRiskUsd=0; }
  else if(F.size==='margin'){ S.bMarginPct=F.mpct; S.exSize='marginPct'; S.pcRiskUsd=0; }
  else { S.pcRiskUsd=F.usd; S.exSize='riskUsd'; }
  S.lev=F.lev; S.exLev=F.lev; S.exMargin=F.margin; if(acctNow()==='real'||onBx()) S.exLevMode=F.follow?'binance':'fixed';
  saveS(); try{ exFutRender(); }catch(e){} ['#pcRisk','#pcLoss','#pcTrades'].forEach((id,i)=>{ const e=q(id); if(e) e.value=[S.pcRiskUsd,S.pcMaxLoss,S.pcMaxTrades][i]; });
  log(`Bot settings: ${F.size==='musd'?usd(F.musd)+' margin ('+usd(F.musd*F.lev,0)+' position)':F.size==='risk'?F.risk+'% risk':F.size==='margin'?F.mpct+'% margin':usd(F.usd)+' risk'} per trade · ${F.lev}× ${F.margin==='ISOLATED'?'isolated':'cross'} · stop after ${S.pcMaxLoss} losses or ${S.pcMaxTrades} trades · ${S.nyOnly!==false?'New York open only':'any hour'}.`);
  if(!(AC.user&&AC.bot)) toast(T('Setelan bot disimpan.','Bot settings saved.'));
  else { try{ await botFresh(); const h=hoursPatch(), st=h.strategy||AC.bot.strategy; if(st) h.strategy={...st,...(F.lim0!==F.loss+'/'+F.trades||F.open!==F.open0?{limits:{...st.limits,losses:Math.round(F.loss),trades:Math.round(F.trades),...(F.open!==F.open0?{maxOpen:F.open}:{})}}:{}),fut:{follow:!!F.follow&&onBx(),margin:F.margin}};
    await botSave(Object.assign(h,{leverage:Math.max(1,Math.min(125,Math.round(S.lev)||5)),margin_usd:F.size==='musd'&&F.musd>0?F.musd:null},F.size==='risk'?{risk_pct:Math.min(2,F.risk)}:{})); toast(T('Setelan bot disimpan, termasuk bot server.','Bot settings saved, server bot included.')); }
    catch(e){ toast(T('Tersimpan di HP, tapi BELUM sampai ke bot server: ','Saved on this phone, but NOT on the server bot: ')+String(e&&e.message||e)); } } }
// entry points: the Risk button, the Day Trade rules line, and the onboarding tour's Help
const rb=q('#btnRisk'); if(rb){ const adv=rb.cloneNode(true); adv.id='btnRiskAdv'; adv.hidden=true; adv.onclick=rb.onclick; rb.after(adv); rb.textContent=T('Setelan bot','Bot settings'); rb.onclick=open; }
const pc=q('#pcBox'); if(pc) pc.insertAdjacentHTML('afterbegin',`<button type="button" class="chip-s" id="pcSetup" style="margin-right:8px">${T('Atur ukuran posisi & leverage','Set position size & leverage')}</button>`); if(q('#pcSetup')) q('#pcSetup').onclick=open;
window.__botSetup=open;
/* Two clear choices for when the bot scans: New York open only (the strategy's rule) or the same strategy 24 hours.
   Same picker in the Strategy panel and in Bot settings. #optSession stays hidden and still drives S.nyOnly. */
/* Chosen hours (Dec 2026): besides NY open / 24h, the bot can scan only inside the ticked market sessions (each in its own
   city's time, so summer time is right) and/or a custom window. Same definitions as bot/spec.mjs SESSIONS.
   S.hoursMode 'sessions' (with S.nyOnly false), S.sessions ['london','newyork'], S.hCustom {on,from,to} in UTC minutes. */
const SESS={asia:{id:'Asia',tz:'Asia/Tokyo',from:540,to:900},london:{id:'London',tz:'Europe/London',from:480,to:720},newyork:{id:'New York',tz:'America/New_York',from:570,to:960}};
const _tzf={}; function tzMin(t,tz){ try{ const f=_tzf[tz]=_tzf[tz]||new Intl.DateTimeFormat('en-US',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}); const p=f.formatToParts(new Date(t)); return (+p.find(x=>x.type==='hour').value)*60+(+p.find(x=>x.type==='minute').value); }catch(e){ return Math.floor(t/6e4)%1440; } }
const hm=m=>{ m=((m%1440)+1440)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
const tzo=()=>new Date().getTimezoneOffset();
function tzLocal(tz,m){ const n=Date.now(), d=new Date(n), off=(tzMin(n,tz)-(d.getUTCHours()*60+d.getUTCMinutes())+1440)%1440; return hm(m-off-tzo()); }
const sessOn=()=>S.nyOnly===false&&S.hoursMode==='sessions';
const sessList=()=>Array.isArray(S.sessions)?S.sessions.filter(k=>SESS[k]):['london','newyork'];
const hCust=()=>Object.assign({on:false,from:0,to:0},S.hCustom||{});
function hoursOk(t){ if(!sessOn()) return true; const inW=(m,a,b)=>a<=b?m>=a&&m<b:m>=a||m<b;
  for(const k of sessList()){ const x=SESS[k]; if(inW(tzMin(t,x.tz),x.from,x.to)) return true; }
  const c=hCust(); return !!(c.on&&inW(Math.floor(t/6e4)%1440,c.from,c.to)); }
window.__hoursOk=t=>hoursOk(t); window.__sessText=()=>sessText();
function sessText(){ const b=sessList().map(k=>`${SESS[k].id} ${tzLocal(SESS[k].tz,SESS[k].from)}–${tzLocal(SESS[k].tz,SESS[k].to)}`), c=hCust(); if(c.on) b.push(`${hm(c.from-tzo())}–${hm(c.to-tzo())}`); return b.length?b.join(' + '):T('belum ada jam dipilih','no hours chosen'); }
/* What the server bot should run for the chosen hours: sessions need a strategy spec (the plain Day Trade if there is none yet). */
function hoursPatch(){ const any=S.nyOnly===false, b=AC.bot, base=b&&b.strategy?b.strategy:null;
  if(sessOn()){ let sp=base; try{ if(!sp) sp=SB.normSpec(Object.assign({},SB.DEFAULT_SPEC,{tf:'5m'})); }catch(e){} return Object.assign({any_hour:true},sp?{strategy:Object.assign({},sp,{hours:'sessions',sessions:sessList(),custom:hCust()})}:{}); }
  // one of the two ready-made bots: changing the hours means the other one, with its own loss cap
  if(base) try{ if(SB.presetOf(base)) return {any_hour:any,strategy:SB.applyPreset(base,any?'any':'ny')}; }catch(e){}
  return Object.assign({any_hour:any},base?{strategy:Object.assign({},base,{hours:any?'any':'ny'})}:{}); }
function sessBox(){ const c=hCust(), loc=Intl.DateTimeFormat().resolvedOptions().timeZone||'';
  return `<div class="ny-sess" ${sessOn()?'':'hidden'}><span class="cap">${T('Scan hanya di sesi ini (jam kamu)','Scan only in these sessions (your time)')}:</span>
   <div class="ny-chips">${Object.entries(SESS).map(([k,x])=>`<label class="chip-s"><input type="checkbox" data-sess="${k}" ${sessList().includes(k)?'checked':''}> ${x.id} <small>${tzLocal(x.tz,x.from)}–${tzLocal(x.tz,x.to)}</small></label>`).join('')}</div>
   <div class="ny-chips"><label class="chip-s"><input type="checkbox" data-cust="on" ${c.on?'checked':''}> ${T('Jam sendiri','My own hours')}</label>
    <input type="time" data-cust="from" value="${hm(c.from-tzo())}" aria-label="${T('Dari','From')}"> – <input type="time" data-cust="to" value="${hm(c.to-tzo())}" aria-label="${T('Sampai','To')}"> <small class="cap">${loc}</small></div>
   <p class="cap" ${dayTrade()?'':'hidden'}>${T('Tes 1 tahun (Des 2025–Des 2026, BTC/ETH/SOL/XRP): London + New York 257 trade, +28R, drawdown maks 20R. 24 jam 519 trade, +17R, drawdown 57R.','1-year test (Dec 2025–Dec 2026, BTC/ETH/SOL/XRP): London + New York 257 trades, +28R, max drawdown 20R. 24 hours 519 trades, +17R, drawdown 57R.')}</p></div>`; }
function sessWire(p){ p.addEventListener('change',e=>{ const el=e.target;
    if(el.dataset.sess){ S.sessions=[...p.querySelectorAll('[data-sess]:checked')].map(x=>x.dataset.sess); }
    else if(el.dataset.cust){ const c=hCust(), v=x=>{ const [h,m]=String(x||'0:0').split(':'); return ((+h*60+(+m)+tzo())%1440+1440)%1440; };
      c.on=p.querySelector('[data-cust=on]').checked; c.from=v(p.querySelector('[data-cust=from]').value); c.to=v(p.querySelector('[data-cust=to]').value); S.hCustom=c; }
    else return;
    saveS(); nyPaint(); hoursSync(); }); }
let _hsT=0; function hoursSync(){ clearTimeout(_hsT); _hsT=setTimeout(hoursSave,600); }
/* Only when the hours really differ: the app also sets its own switch to the server's hours when it loads. */
async function hoursSave(){ if(!AC.user||!AC.bot) return; try{ await botFresh(); const h=hoursPatch(), b=AC.bot; if(b.strategy?JSON.stringify(h.strategy)===JSON.stringify(b.strategy):h.any_hour===!!b.any_hour) return; await botSave(h); srvPaint(); }catch(e){} }
function nyOpts(){ const w=nyLocal(570)+'–'+nyLocal(690);
  return `<button type="button" data-ny="ny"><b>${T('NY open saja','NY open only')}</b><small>${dayTrade()?T(`Scan hanya ${w} (aturan asli strategi). Lebih sedikit trade.`,`Scans only ${w} your time (the strategy's own rule). Fewer trades.`):T(`Senin sampai Jumat, ${w}. Sekitar 4 trade per minggu.`,`Monday to Friday, ${w} your time. About 4 trades a week.`)}</small></button>`+
    `<button type="button" data-ny="24"><b>${T('Scan 24 jam','Scan 24 hours')}</b><small>${dayTrade()?T('Strategi yang sama, cari setup kapan saja. Lebih banyak trade, belum terbukti live.','Same strategy, looks for setups at any hour. More trades, not proven live.'):T('Setiap hari, kapan saja. Sekitar 9 trade per minggu.','Every day, at any hour. About 9 trades a week.')}</small></button>`+
    `<button type="button" data-ny="sess"><b>${T('Jam pilihan','Chosen hours')}</b><small>${T('Hanya di sesi Asia / London / New York yang kamu centang, atau jam sendiri.','Only in the Asia / London / New York sessions you tick, or your own hours.')}</small></button>`; }
function nyPaint(){ const on=S.nyOnly!==false, cur=on?'ny':sessOn()?'sess':'24'; qa('.ny-pick').forEach(p=>{ const oh=nyOpts(); if(p._h!==oh){ p._h=oh; p.innerHTML=oh; } p.setAttribute('role','radiogroup'); p.setAttribute('aria-label',T('Kapan bot scan','When the bot scans'));
    [...p.querySelectorAll('[data-ny]')].forEach(b=>{ const me=b.dataset.ny===cur; b.setAttribute('role','radio'); b.setAttribute('aria-checked',String(me)); });
    let sb=p.nextElementSibling; if(!(sb&&sb.classList.contains('ny-sess-w'))){ p.insertAdjacentHTML('afterend','<div class="ny-sess-w"></div>'); sb=p.nextElementSibling; sessWire(sb); }
    const open=sb.querySelector('.ny-sess'); if(!open||(!open.hidden)!==sessOn()||!sb.contains(document.activeElement)) sb.innerHTML=sessBox(); });
  const st=q('#nyStatus'); if(st){ const off=!S.strat; st.innerHTML=off?T('<b>Bot mati.</b> Tidak ada order baru. Nyalakan tombol di atas untuk mulai.','<b>Bot is off.</b> No new orders. Turn on the switch above to start.')
    :sessOn()?T(`<b>Bot nyala</b> · scan hanya di jam pilihan: ${sessText()}. Di luar itu bot menunggu.`,`<b>Bot on</b> · scans only in your chosen hours: ${sessText()}. Outside them it waits.`)
    :on?T(`<b>Bot nyala</b> · scan hanya saat NY open, ${nyLocal(570)}–${nyLocal(690)} waktu kamu. Di luar jam itu bot menunggu.`,`<b>Bot on</b> · scans only at the NY open, ${nyLocal(570)}–${nyLocal(690)} your time. Outside those hours it waits.`)
    :T('<b>Bot nyala</b> · scan 24 jam dengan strategi yang sama. Batas harian tetap berlaku.','<b>Bot on</b> · scans 24 hours with the same strategy. Daily limits still apply.'); } }
function nySet(nyOnly,mode){ const os=q('#optSession'); if(!os) return; const m=nyOnly?'ny':mode||'any', was=S.hoursMode||'any';
  S.hoursMode=m==='sessions'?'sessions':'any'; if(m==='sessions'&&!Array.isArray(S.sessions)) S.sessions=['london','newyork'];
  if((S.nyOnly!==false)!==nyOnly){ os.checked=nyOnly; os.dispatchEvent(new Event('change')); }
  else if(!nyOnly&&was!==S.hoursMode){ saveS(); hoursSync(); toast(S.hoursMode==='sessions'?T('Bot scan hanya di jam pilihan: ','The bot scans only in your chosen hours: ')+sessText():T('Bot scan 24 jam.','The bot scans 24 hours.')); }
  nyPaint(); }
const nyPick=v=>nySet(v==='ny',v==='sess'?'sessions':'any');
function nyToggle(){ nySet(S.nyOnly===false); }
{ const os=q('#optSession'), lab=os&&os.closest('label'), card=q('#swStrategy')&&q('#swStrategy').closest('.strat');
  if(lab){ lab.hidden=true; lab.style.display='none'; }
  if(card){ const sm=card.querySelector('small'); if(sm) sm.textContent=T('Reaksi dari fair value gap 15m · liquidity sweep · change of character · entry limit di tengah gap baru · stop di balik candle pembentuk gap · target 4R · stop ke break-even saat ekstrem leg tembus · maks. 2 rugi atau 3 trade sehari.','Reaction off a 15m fair value gap · liquidity sweep · change of character · limit entry at the new gap\'s midpoint · stop beyond the candles that built the gap · 4R target · stop to break-even when the leg extreme breaks · max 2 losses or 3 trades a day.');
    const sw=q('#swStrategy'); if(sw) sw.setAttribute('title',T('Bot nyala / mati','Bot on / off'));
    card.insertAdjacentHTML('afterend',`<div class="ny-box"><span class="cap">${T('Kapan bot scan','When the bot scans')}</span><div class="ny-pick" id="nyPick"></div><p class="cap ny-status" id="nyStatus"></p><div class="bp" data-botpick hidden></div><div class="srv-box" id="srvBox"></div></div>`);
    q('#nyPick').addEventListener('click',e=>{ const b=e.target.closest('[data-ny]'); if(b) nyPick(b.dataset.ny); });
    if(sw) sw.addEventListener('change',nyPaint); }
  const ms=q('#modeSeg'), row=ms&&ms.closest('.subopts'); if(row) row.style.display='none';
  nyPaint(); }
{ const os=q('#optSession'); if(os) os.addEventListener('change',hoursSave); }
/* 24/7 server bot: one big ON/OFF switch in the Strategy panel that shows the server's real state (not this phone's copy),
   plus what it scans and when it last checked. The bot in the app stops when the phone locks; this one does not. */
function srvPaint(){ const box=q('#srvBox'); if(!box) return; const b=AC.bot, on=!!(b&&b.enabled), e=v=>String(v==null?'':v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const hh=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  if(!AC.user){ box.innerHTML=`<div class="srv-hd"><b>${T('Bot server 24/7','24/7 server bot')}</b><span class="srv-pill unk">${T('Belum masuk','Not signed in')}</span></div>
    <p class="cap">${T('Tetap scan walau HP terkunci. Masuk akun untuk melihat dan menyalakannya.','Keeps scanning with your phone locked. Sign in to see and switch it.')}</p><button type="button" class="btn amber" id="srvIn">${T('Masuk akun','Sign in')}</button>`;
    q('#srvIn').onclick=()=>{ const a=q('#obAcctBtn'); if(a) a.click(); }; return; }
  const money=b&&b.binance?(window.__bxLive?T('Order dikirim ke Binance, uang asli','Orders go to Binance, real money'):T('Order dikirim ke Binance Demo','Orders go to Binance Demo')):T('Uang simulasi di Patronos','Simulated money inside Patronos');
  box.innerHTML=`<div class="srv-hd"><b>${T('Bot server 24/7','24/7 server bot')}</b>
    <button type="button" class="srv-sw ${on?'on':'off'}" id="srvSw" role="switch" aria-checked="${on}"><i></i><span>${on?'ON':'OFF'}</span></button></div>
    <p class="cap">${on?T(`${money}. Tetap jalan walau HP terkunci.`,`${money}. Keeps running with your phone locked.`)
      :T('<b>Mati.</b> Tidak ada posisi baru. Posisi di Binance tetap dijaga SL dan TP.','<b>Off.</b> No new positions. Positions on Binance keep their SL and TP.')}</p>
    ${on&&b.last_run?`<p class="cap srv-last">${T('Cek terakhir','Last check')} ${hh(b.last_run)} · ${e(b.last_note||'')}</p>`:''}`;
  q('#srvSw').onclick=async()=>{ const sw=q('#srvSw'); sw.disabled=true;
    try{ await botSave(Object.assign({enabled:!on},b?{}:{symbols:['BTC','ETH','SOL','XRP'],capital:10000,risk_pct:1,any_hour:S.nyOnly===false})); toast(!on?T('Bot server ON. Cek pertama dalam 5 menit.','Server bot on. First check within 5 minutes.'):T('Bot server OFF.','Server bot off.')); }
    catch(err){ toast(String(err.message||err)); } srvPaint(); }; }
addEventListener('patronos:bot',()=>{ nyPaint(); srvPaint(); }); srvPaint();
// refresh the status line now and then while the app is open (last check / note)
setInterval(()=>{ if(!document.hidden) srvReload(); },60000);
function srvReload(){ const A=OBA.get(); if(!A||!A.sb||!A.user) return; A.sb.from('bot_config').select('*').maybeSingle().then(r=>{ if(r.data){ A.bot=r.data; srvPaint(); } }).catch(()=>{}); if(OBA.trades) OBA.trades().catch(()=>{}); }
})();

/* ---------- trade history: what the bot traded before, under Positions & orders ----------
   Reads the same saved record as Results (REC), so server-bot, in-app and manual trades sit in one list, newest first. */
(function tradeHistory(){ const sec=document.querySelector('#pPos'); if(!sec) return; const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=window.__obAcct||{get:()=>({})};
sec.insertAdjacentHTML('beforeend','<div class="th" id="tradeHist"></div>'); const box=sec.querySelector('#tradeHist'), H={f:'all',bf:'bx',n:10,open:null,key:''};
/* With a Binance account the list shows its real closes; the paper simulation sits apart under its own button, so the two are never added up. */
const bx=()=>window.__demoClosed?window.__demoClosed():null;
const kind=r=>r.sid?'server':r.strat==='Manual (Trade panel)'?'manual':'app';
const flat=r=>!r.mk&&/break-even/i.test(r.why||'')||(!r.mk&&r.R!=null&&Math.abs(r.R)<.1);
function rows(){ const a=acctNow(), l=REC[a].filter(r=>r.src==='live'&&r.strat!=='Quant sleeve'&&r.sym); return a==='real'?l.concat(REC.paper.filter(r=>r.sid)).sort((x,y)=>y.t-x.t):l; }
function why(w){ w=String(w||''); const p=/after partial/i.test(w), b=w.replace(/ \(after partial\)/i,''); let m;
  const t=/^stop loss/i.test(b)?T('Kena stop loss','Hit the stop loss'):/^break-even/i.test(b)?T('Tutup di titik impas','Closed at break-even'):/^trailing/i.test(b)?T('Kena trailing stop','Hit the trailing stop'):(m=/^take profit\s*(.*)/i.exec(b))?T('Kena take profit','Hit the take profit')+(m[1]?' '+m[1]:''):/^time exit/i.test(b)?T('Batas waktu habis','Time limit reached'):/^manual/i.test(b)?T('Ditutup manual','Closed by hand'):b;
  return p?t+T(' (setelah ambil untung sebagian)',' (after taking part of the profit)'):t; }
const hm=t=>new Date(t).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}), dk=t=>new Date(t).toDateString();
const day=t=>dk(t)===dk(Date.now())?T('Hari ini','Today'):dk(t)===dk(Date.now()-864e5)?T('Kemarin','Yesterday'):new Date(t).toLocaleDateString(T('id-ID','en-GB'),{weekday:'long',day:'numeric',month:'short'});
const dur=ms=>{ const m=Math.max(0,Math.round(ms/6e4)); return m<60?m+T(' menit',' min'):m<1440?Math.floor(m/60)+T(' jam ',' h ')+(m%60?m%60+T(' menit',' min'):''):Math.floor(m/1440)+T(' hari ',' d ')+Math.floor(m%1440/60)+T(' jam',' h'); };
const idOf=r=>r.sid||recId(r);
function paint(){ const B=bx(), all=rows(), A=OBA.get()||{}, f=B?H.bf:H.f, pick=k=>k==='all'||k==='sim'?all:k==='bx'?B:k==='futures'||k==='spot'?B.filter(r=>r.mk===k):all.filter(r=>kind(r)===k), cnt=k=>pick(k).length, list=pick(f);
  const wk=list.filter(r=>r.t>Date.now()-7*864e5), fl=wk.filter(flat).length, w=wk.filter(r=>!flat(r)&&r.pnl>0).length, net=wk.reduce((s,r)=>s+r.pnl,0);
  const tabs=B?{bx:T('Semua','All'),futures:'Futures',spot:'Spot',sim:T('Simulasi','Simulation')}:null, name={all:T('Semua','All'),server:T('Bot server','Server bot'),app:T('Bot aplikasi','In-app bot'),manual:'Manual'};
  let last='', out=''; list.slice(0,H.n).forEach(r=>{ const d=day(r.t); if(d!==last){ out+=`<h4 class="th-day">${esc(d)}</h4>`; last=d; }
    if(r.mk){ out+=bxCards.html(r); return; }
    const id=idOf(r), f=flat(r), c=f?'mut':r.pnl>=0?'up':'down';
    out+=`<article class="th-row"><button type="button" class="th-main" data-th="${esc(id)}" aria-expanded="${H.open===id}">
      <span class="th-l"><b>${esc(r.sym)}</b> <i class="${r.dir>0?'up':'down'}">${r.dir>0?'Long':'Short'}</i> <i class="th-src">${name[kind(r)]}</i></span><b class="th-pl ${c}">${sgn(r.pnl)}</b>
      <span class="th-why">${esc(why(r.why))}</span><span class="th-r ${c}">${r.R!=null?(r.R>=0?'+':'')+r.R.toFixed(2)+'R':''}</span>
      <span class="th-px">${pfmt(r.entry)} → ${pfmt(r.exit)}</span><span class="th-t">${r.openT?hm(r.openT)+' – ':''}${hm(r.t)}${r.openT?' · '+dur(r.t-r.openT):''}</span></button>${H.open===id?'<div class="th-chart"><canvas></canvas><p class="cap"></p></div>':''}</article>`; });
  const needIn=onHost()&&!A.user&&(f==='all'||f==='server');
  box.innerHTML=`<div class="th-hd"><h3>${T('Riwayat trade','Trade history')}</h3>${B?`<button type="button" class="chip-s" data-pnlh>Historical PnL</button>`:''}<span class="cap">${wk.length?`${T('7 hari','7 days')}: ${wk.length} ${T('trade',wk.length===1?'trade':'trades')} · ${w} ${T('untung','won')} · ${wk.length-w-fl} ${T('rugi','lost')}${fl?` · ${fl} ${T('impas','break-even')}`:''} · <b class="${net>=0?'up':'down'}">${sgn(net)}</b>`:T('Belum ada trade 7 hari ini','No trades in the last 7 days')}</span></div>
    <div class="th-f" role="group" aria-label="${T('Pilih sumber trade','Choose the trade source')}">${Object.entries(tabs||name).map(([k,n])=>`<button type="button" class="chip-s" data-thf="${k}" aria-pressed="${f===k}">${n} ${cnt(k)}</button>`).join('')}</div>
    ${B&&list.length?`<p class="cap">${f==='sim'?T('Trade latihan di dalam Patronos, bukan di Binance.','Practice trades inside Patronos, not on Binance.'):T('Dari Binance, sesudah biaya.','From Binance, after fees.')}</p>`:''}
    ${needIn?`<p class="th-in"><span>${T('Masuk akun untuk melihat trade bot server.','Sign in to see the server bot\'s trades.')}</span><button type="button" class="btn amber" data-thin>${T('Masuk akun','Sign in')}</button></p>`:''}
    ${out||`<p class="cap th-none">${T('Belum ada trade yang selesai. Trade muncul di sini setelah posisinya ditutup.','No finished trades yet. A trade shows up here once its position closes.')}</p>`}
    ${list.length>H.n?`<button type="button" class="btn th-more" data-thm>${T(`Lihat ${Math.min(20,list.length-H.n)} trade lagi`,`Show ${Math.min(20,list.length-H.n)} more`)}</button>`:''}`;
  if(H.open){ const r=list.find(x=>idOf(x)===H.open); if(r) chart(r); } }
/* The trade on its chart: saved picture first, then candles in memory, then Binance history. */
async function chart(r){ const id=idOf(r), here=()=>box.querySelector('.th-chart'); let sh=(store.get(SHOT_KEY,{})||{})[recId(r)]||shotMake(r); const op=r.openT||r.t;
  if((!sh||sh.t0>op)&&r.entry&&r.exit){ here().querySelector('p').textContent=T('Memuat chart…','Loading the chart…');
    try{ const tf=['5m','15m','1h','4h','1d'].find(x=>(r.t-op)/TFMS[x]+40<=110)||'1d', ms=TFMS[tf], k=await bxFetch(`/api/v3/klines?symbol=${r.sym}USDT&interval=${tf}&startTime=${op-32*ms}&endTime=${r.t+10*ms}&limit=200`,8000);
      sh=shotFrom(r,tf,k.map(x=>({t:x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4]})))||sh; }catch(e){} }
  const el=here(); if(!el||H.open!==id) return; el.querySelector('p').textContent=sh?'':T('Chart tidak bisa dimuat. Cek koneksi lalu coba lagi.','The chart could not be loaded. Check your connection and try again.'); el.querySelector('canvas').hidden=!sh; if(sh) shotDraw(el.querySelector('canvas'),sh,r); }
box.addEventListener('click',e=>{ const f=e.target.closest('[data-thf]'), t=e.target.closest('[data-th]');
  if(f){ H[bx()?'bf':'f']=f.dataset.thf; H.n=10; H.open=null; paint(); } else if(t){ H.open=H.open===t.dataset.th?null:t.dataset.th; paint(); }
  else if(e.target.closest('[data-thm]')){ H.n+=20; paint(); } else if(e.target.closest('[data-pnlh]')&&window.__pnlOpen) window.__pnlOpen(); else if(e.target.closest('[data-thin]')){ const a=document.querySelector('#obAcctBtn'); if(a) a.click(); } });
// repaint only when something changed, so an open chart does not flicker
window.__thShow=k=>{ H.bf=k; H.n=10; H.open=null; paint(); }; // Positions & orders: the list follows its Futures / Spot tab
function tick(){ const l=rows(), B=bx(), A=OBA.get()||{}, k=[acctNow(),B&&B.map(x=>x.id+x.pnl).join(),l.length,l[0]&&l[0].t,!!A.user,T('id','en'),dk(Date.now())].join('|'); if(k!==H.key){ H.key=k; paint(); } }
addEventListener('patronos:bot',tick); setInterval(()=>{ if(!document.hidden) tick(); },3000); tick();
})();

/* ---------- Binance Demo: the practice account the 24/7 bot trades on, read from Binance (never the paper simulation) ---------- */
(function demoAccount(){ const nav=document.querySelector('#pNav'), pos=document.querySelector('#pPos'); if(!nav||!pos) return; const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=window.__obAcct||{get:()=>({})};
const mini=document.createElement('button'), box=document.createElement('div'); mini.type='button'; mini.className='da-mini'; mini.id='demoMini'; box.className='da'; box.id='demoAcct';
nav.querySelector('header').after(mini); pos.querySelector('header').after(box);
const appH=document.createElement('h4'), tbl=pos.querySelector('#posTbl').parentElement; appH.className='da-apph'; tbl.before(appH); tbl.classList.add('da-app');
const D={d:null,at:0,err:'',busy:false,html:'',mini:'',mk:null,tab:store.get('da.tab','futures')==='spot'?'spot':'futures'}, coin=s=>String(s||'').replace(/USDT$/,''), when=t=>new Date(t).toLocaleString(T('id-ID','en-GB'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
async function load(force){ const A=OBA.get()||{}; if(!onHost()||!A.user||D.busy||(document.hidden&&!force)) return paint(); D.busy=true; paint();
  try{ const get=q=>fetch('/api/account?market='+q,{headers:{'x-exec-token':exToken||''}}), sp=get('spot&bot=1').then(async r=>({ok:r.ok,...await r.json()})).catch(()=>null), r=await get('futures'), j=await r.json().catch(()=>({})), s=await sp; if(s&&s.bot){ D.s=s; D.sPx=pxNow(); } D.sErr=s&&s.ok?'':(s&&s.error)||T('server tidak menjawab','no answer');
    if(r.ok&&j.balance){ window.__bxLive=!j.testnet; D.d=j; D.px=pxNow(); D.at=Date.now(); D.err=''; bxCards.levSeen(j); keepClosed(); } else D.err=r.status===401?T('Akun ini tidak punya akses ke akun Binance di server.','This account has no access to the Binance account on the server.'):r.status===503?T('Kunci Binance Demo belum ada di server.','There are no Binance Demo keys on the server yet.'):T('Binance menolak: ','Binance refused: ')+(j.error||r.status); }
  catch(e){ D.err=T('Server tidak menjawab. Dicoba lagi otomatis.','The server did not answer. Trying again automatically.'); } finally{ D.busy=false; paint(); } }
/* Three months of closed trades and deposits, read once and again every 10 minutes while Results is open. */
async function loadHist(){ if(!onHost()||!(OBA.get()||{}).user||!D.d||D.hBusy||D.h&&Date.now()-D.h.at<6e5) return; D.hBusy=true;
  try{ const r=await fetch('/api/account?history=1',{headers:{'x-exec-token':exToken||''}}), j=await r.json(); if(r.ok&&j.trades){ D.h={at:Date.now(),live:!j.testnet,trades:j.trades,moves:j.moves.map(m=>({t:m.time,amt:m.amt}))}; D.hErr=''; if(D.d) keepClosed(); } else D.hErr=j.error||r.status; }catch(e){ D.hErr='x'; }
  D.hBusy=false; const q=document.querySelector('#dlgRes'); if(q&&q.open) resRender(); }
window.__demoClosed=()=>{ loadHist(); return D.h&&D.d&&D.h.live===!D.d.testnet&&D.c?D.c.filter(x=>x.mk==='futures'):null; }; // closed futures trades from Binance, for the two bots side by side (builder/trial.js)
window.__demoHist=()=>{ loadHist(); return {moves:D.h?D.h.moves:null,err:D.hErr}; };
/* Closed Binance trades for the history list. Kept on this device too, because Binance is only asked about the last 7 days. */
function keepClosed(){ const key='bxClosed.'+(D.d.testnet?'demo':'live'), had=store.get(key,[])||[], by=new Map(had.map(x=>[x.id,x]));
  for(const [mk,l] of [['futures',D.d.closed],['spot',D.s&&D.s.closed]]) for(const x of l||[]) by.set(mk+x.symbol+Math.floor(x.time/6e4),{...by.get(mk+x.symbol+Math.floor(x.time/6e4)),id:mk+x.symbol+Math.floor(x.time/6e4),mk,sym:coin(x.symbol),t:x.time,pnl:x.pnl,...(x.entry?{dir:x.dir,entry:x.entry,exit:x.exit,qty:x.qty}:{}),...(x.fee!=null?{fee:x.fee}:{}),...Object.fromEntries(['openT','funding','why','sl','tp'].filter(k=>x[k]!=null).map(k=>[k,x[k]]))});
  // older trades from the 3-month history: they never replace what the last 7 days say in more detail
  for(const x of D.h&&D.h.live===!D.d.testnet?D.h.trades:[]){ const id='futures'+x.symbol+Math.floor(x.time/6e4); by.set(id,{id,mk:'futures',sym:coin(x.symbol),t:x.time,pnl:x.pnl,fee:x.fee,...(x.funding?{funding:x.funding}:{}),...by.get(id)}); }
  D.c=[...by.values()].sort((a,b)=>b.t-a.t).slice(0,1500); if(JSON.stringify(D.c)!==JSON.stringify(had)){ store.set(key,D.c); const r=document.querySelector('#dlgRes'); if(r&&r.open) resRender(); } }
/* One definition for every screen: closed trades after fees, today = since midnight on this phone. */
const sumSince=t=>(D.c||[]).reduce((s,c)=>c.t>=t?s+c.pnl:s,0), midnight=()=>new Date().setHours(0,0,0,0);
window.__demoNav=()=>{ const A=OBA.get()||{}, d=D.d; if(!A.user||!d||!d.testnet||!D.s) return null; const ps=(d.positions||[]).map(p=>livePos(p,D.px)), s=spotNow(), fut=d.balance.wallet+ps.reduce((a,p)=>a+p.pnl,0);
  return {closed:D.c||[],today:sumSince(midnight()),pnl:d.pnl,wallet:d.balance.wallet,fut,total:fut+s.balance.wallet+s.bot.reduce((a,p)=>a+p.notional,0)+dcaSum('value'),open:ps.length+s.bot.length,lim:d.risk&&d.risk.maxDailyLossPct,kill:!!(d.risk&&d.risk.killSwitch)}; };
/* Balances without open profit or loss, for the percent in Results: spot coins the bot holds count at their cost. */
window.__demoBase=()=>{ const d=D.d; if(!(OBA.get()||{}).user||!d||!D.s) return null; const futures=d.balance.wallet+(d.openFees||0), spot=D.s.balance.wallet+D.s.bot.reduce((a,p)=>a+p.entry*p.qty,0)+dcaSum('cost'); return {futures,spot,total:futures+spot,lev:Math.max(0,...Object.values(d.settings||{}).map(x=>+x.leverage||0))}; };
window.__demoClosed=()=>(OBA.get()||{}).user&&D.d?D.c||[]:null;
/* What closing now leaves: at the price the order book pays for this size (the mark price can be better than that, above all on Demo),
   after the fees of both sides at the rate the account paid on its latest closed trades. */
const feeRate=mk=>{ const l=(D.c||[]).filter(c=>c.mk===mk&&c.fee>0&&c.qty).slice(0,5), q=l.reduce((s,c)=>s+c.qty*(c.entry+c.exit),0); return q?l.reduce((s,c)=>s+c.fee,0)/q:mk==='spot'?.001:.0005; };
const netOf=(p,mk)=>{ const a=p.amt!=null?p.amt:p.qty||0, x=p.exit||p.mark; return (p.exit?(x-p.entry)*a:p.pnl)-feeRate(mk)*Math.abs(a)*(p.entry+x); };
const netLine=(p,mk)=>{ const n=netOf(p,mk); return `<span class="da-mu da-net">${T('Kalau ditutup sekarang, bersih sekitar','If closed now, about')} <i class="${n>=0?'up':'down'}">${sgn(n)}</i> ${T('sesudah biaya','after fees')}${p.exit?`, ${T('di harga order','at the order price')} ${pfmt(p.exit)}`:''}</span>`; };
const act=(mk,p)=>`<div class="da-act"><button type="button" class="btn" data-pm="tpsl" data-mk="${mk}" data-sym="${esc(p.symbol)}">${T('Atur TP / SL','Set TP / SL')}</button><button type="button" class="btn warn" data-pm="close" data-mk="${mk}" data-sym="${esc(p.symbol)}">${T('Tutup posisi','Close position')}</button></div>`;
/* What closing at the stop or target would bring, before fees. */
const atPx=(p,x)=>{ const a=p.amt!=null?p.amt:p.qty; return x?[pfmt(x),'',`<i class="${(x-p.entry)*a>=0?'up':'down'}">${sgn((x-p.entry)*a)}</i>`]:null; };
function posRow(p,d){ const long=p.amt>0, st=(d.stops||[]).filter(s=>s.symbol===p.symbol), sl=st.find(s=>/^STOP/.test(s.type||'')), tp=st.find(s=>/^TAKE/.test(s.type||'')), B=bxCards, iso=/^iso/i.test(p.marginType||'');
  const m=p.margin>0?p.margin:p.notional/(p.leverage||1), roi=m>0?p.pnl/(iso?Math.max(m-p.pnl,.01):m)*100:null;
  return `<article class="da-row"><span><b>${esc(coin(p.symbol))}</b> <i class="${long?'up':'down'}">${long?'Long':'Short'}</i> <i class="da-mu">${p.marginType?B.mode(p.marginType)+' ':''}${p.leverage}x</i></span><b class="${p.pnl>=0?'up':'down'}">${sgn(p.pnl)}</b>
    ${B.kv([['Margin',usd(m)],[T('Ukuran posisi','Position size'),usd(p.notional),'',`${Math.abs(p.amt).toLocaleString('en-US',{maximumFractionDigits:6})} ${esc(coin(p.symbol))}`],[T('ROI dari margin','ROI on margin'),roi!=null?B.p2(roi,1):'—',cls(p.pnl)],
      [T('Harga masuk','Entry price'),pfmt(p.entry)],[T('Harga sekarang','Mark price'),pfmt(p.mark)],[T('Titik impas','Break-even'),p.breakEven?pfmt(p.breakEven):'—'],
      ['Stop loss',...(atPx(p,sl&&sl.trigger)||[T('tidak ada','none'),'down'])],['Take profit',...(atPx(p,tp&&tp.trigger)||['—'])],[T('Harga likuidasi','Liquidation price'),p.liq>0?pfmt(p.liq):'—','',p.liq>0?`${fmt(Math.abs(p.liq/p.mark-1)*100,1)}% ${T('dari sekarang','away')}`:''],
      [T('Rasio margin','Margin ratio'),p.marginRatio!=null?fmt(p.marginRatio,2)+'%':'—'],['Funding',p.funding!=null?p.funding?sgn(p.funding):'$0.00':'—',p.funding?cls(p.funding):''],[T('Dibuka','Opened'),p.openT?B.at(p.openT):'—','',p.openT?B.dur(Date.now()-p.openT):'']])}${netLine(p,'futures')}${act('futures',p)}</article>`; }
/* The Futures account the way Binance shows it. Cross positions share this margin. */
function accRow(d,ps){ const a=d.account||{}, b=d.balance, pnl=ps.reduce((s,p)=>s+p.pnl,0); return bxCards.kv([[T('Saldo dompet','Wallet balance'),usd(b.wallet)],[T('Untung rugi terbuka','Open P&L'),ps.length?sgn(pnl):'$0.00',ps.length?cls(pnl):''],[T('Margin dipakai','Margin in use'),a.initialMargin!=null?usd(a.initialMargin):'—'],[T('Rasio margin','Margin ratio'),a.marginRatio!=null?fmt(a.marginRatio,2)+'%':'—','',T('likuidasi di 100%','liquidation at 100%')]]); }
/* Coins the Spot DCA bot holds (BTC and ETH, builder/spot-dca.js): part of the Spot balance, valued at the live price. They are not in the position list: that bot has no stop or target. */
const dcaNow=()=>{ const o=D.s&&D.s.dca; if(!o) return null; return Object.fromEntries(Object.entries(o).map(([c,b])=>{ const p=liveMark(c+'USDT',b.price,D.sPx); return [c,{...b,price:p,value:b.qty*p,pnl:b.qty*p-b.cost}]; })); }, dcaSum=k=>Object.values(dcaNow()||{}).reduce((a,b)=>a+b[k],0);
window.__dcaHeld=()=>(OBA.get()||{}).user&&D.s?{coins:dcaNow(),free:D.s.balance.available,err:D.sErr,today:dcaSince(midnight()),week:dcaSince(Date.now()-7*864e5)}:null;
/* Result of the DCA coins since a moment, price moves of coins still held included: worth now + sold since - bought since - worth then. null while the price of then is not read yet. */
const PX={}; function pxAt(c,h){ const k=c+h; if(PX[k]===undefined){ PX[k]=null; bxFetch(`/api/v3/klines?symbol=${c}USDT&interval=1h&startTime=${h}&limit=1`).then(r=>{ PX[k]=+r[0][1]||null; if(!PX[k]) throw 0; paint(); }).catch(()=>setTimeout(()=>{ delete PX[k]; },30000)); } return PX[k]; }
function dcaSince(t){ const o=dcaNow(), h=Math.floor(t/36e5)*36e5; if(!o) return null; let r=0; for(const [c,b] of Object.entries(o)){ const l=(b.log||[]).filter(x=>x.t>=h), q0=l.reduce((q,x)=>q+(x.k==='buy'?-x.net:x.net),b.qty), had=q0*b.price>=1, p0=had?pxAt(c,h):0; if(p0==null) return null; r+=b.value-(had?q0*p0:0)+l.reduce((s,x)=>s+(x.k==='buy'?-x.cash:x.cash),0); } return r; }
/* The Spot side in one place: worth, open profit or loss, today and 7 days. The futures side counts closed trades; coins have no close, so here the price moves count too. */
function spotSum(){ const s=spotNow(); if(!s) return null; const own=t=>(D.c||[]).reduce((a,c)=>c.mk==='spot'&&c.t>=t&&!/^dca/.test(c.why||'')?a+c.pnl:a,0), res=t=>{ const x=dcaSince(t); return x==null&&s.dca?null:(x||0)+own(t); }, coins=s.bot.reduce((a,x)=>a+x.notional,0)+dcaSum('value'), cost=s.bot.reduce((a,x)=>a+x.entry*x.qty,0)+dcaSum('cost');
  return {total:s.balance.wallet+coins,free:s.balance.available,coins,cost,open:coins-cost,real:dcaSum('realized'),today:res(midnight()),week:res(Date.now()-7*864e5)}; }
const spotNow=()=>D.s&&{...D.s,bot:D.s.bot.map(p=>livePos(p,D.sPx))};
function spotLine(){ const s=spotSum(); return `<span class="da-ln"><em>Spot</em>${s?`<strong>${usd(s.total)}</strong><span>${s.coins>=1?`${T('coin','coins')} ${usd(s.coins)} · <i class="${s.open>=0?'up':'down'}">${sgn(s.open)}</i>`:T('Belum ada coin','No coins yet')}</span>`:`<span>${D.sErr?T('Belum terbaca','Not read yet'):T('Membaca…','Reading…')}</span>`}</span>`; }
/* Spot: the bot buys only; coins the owner holds himself are not listed. */
function spotHtml(){ const s=spotNow(), z=spotSum(), o=dcaNow(), qn=q=>(+q).toLocaleString('en-US',{maximumFractionDigits:6}); if(!s) return `<p class="cap ${D.sErr?'down':''}">${D.sErr?T('Spot belum terbaca: ','Spot could not be read: ')+esc(D.sErr):T('Membaca…','Reading…')}</p>`;
  const dca=o?Object.entries(o).filter(([,b])=>b.qty*b.price>=1).map(([c,b])=>`<article class="da-row"><span><b>${c}</b> <i class="da-mu">Spot DCA</i></span><b class="${b.pnl>=0?'up':'down'}">${sgn(b.pnl)} (${bxCards.p2(b.pnl/b.cost*100,1)})</b>
    ${bxCards.kv([[T('Nilai sekarang','Value now'),usd(b.value),'',`${qn(b.qty)} ${c}`],[T('Modal dipakai','Paid'),usd(b.cost)],[T('Hasil jual','From sells'),b.sells?sgn(b.realized):'$0.00',b.sells?cls(b.realized):''],[T('Harga rata-rata','Average price'),pfmt(b.cost/b.qty)],[T('Harga sekarang','Price now'),pfmt(b.price)],[T('Order','Orders'),`${b.buys} ${T('beli','buys')} · ${b.sells} ${T('jual','sells')}`]])}${s.testnet?`<div class="da-act"><button type="button" class="btn" data-dcm="buy" data-c="${c}">${T('Beli','Buy')} ${c}</button><button type="button" class="btn warn" data-dcm="sell" data-c="${c}">${T('Jual','Sell')} ${c}</button></div>`:''}</article>`).join(''):'';
  return `${head(z.total,z.free,z.today,z.week,T('Saldo Spot','Spot balance'))}<p class="cap">${T('Hari ini dan 7 hari menghitung naik turun harga coin yang masih dipegang, sesudah biaya.','Today and 7 days include price moves of coins still held, after fees.')}</p>
    ${s.bot.length?bulkHtml('spot'):''}${bxCards.kv([[T('Nilai coin','Coins now'),usd(z.coins)],[T('Modal terpakai','Paid for them'),usd(z.cost)],[T('Untung rugi terbuka','Open P&L'),z.coins>=1?sgn(z.open):'$0.00',z.coins>=1?cls(z.open):'']])}${dca}${s.bot.map(p=>`<article class="da-row"><span><b>${esc(coin(p.symbol))}</b> <i class="up">${T('Beli','Buy')}</i> <i class="da-mu">Spot</i></span><b class="${p.pnl>=0?'up':'down'}">${sgn(p.pnl)}</b>
    ${bxCards.kv([[T('Modal dipakai','Paid'),usd(p.entry*p.qty)],[T('Nilai sekarang','Value now'),usd(p.notional),'',`${(+p.qty).toLocaleString('en-US',{maximumFractionDigits:6})} ${esc(coin(p.symbol))}`],[T('Hasil','Return'),bxCards.p2(p.pnl/(p.entry*p.qty)*100),cls(p.pnl)],[T('Harga masuk','Entry price'),pfmt(p.entry)],[T('Harga sekarang','Price now'),pfmt(p.mark)],[T('Dibuka','Opened'),p.time?bxCards.at(p.time):'—'],['Stop loss',...(atPx(p,p.sl)||['—'])],['Take profit',...(atPx(p,p.tp)||['—'])]])}${netLine(p,'spot')}${act('spot',p)}</article>`).join('')}${dca||s.bot.length?'':`<p class="cap">${T('Belum ada coin. Beli lewat kartu SPOT DCA BOT ETH DAN BTC di atas.','No coins yet. Buy on the SPOT DCA BOT ETH DAN BTC card above.')}</p>`}`; }
const head=(bal,free,today,week,name)=>{ const r=x=>x==null?['…','']:[Math.abs(x)<.005?'$0.00':sgn(x),Math.abs(x)<.005?'':cls(x)], c=(k,[v,x])=>`<div><dt>${k}</dt><dd class="${x||''}">${v}</dd></div>`; return `<dl class="da-kv">${c(name,[usd(bal)])}${c(T('Bisa dipakai','Available'),[usd(free)])}${c(T('Hari ini','Today'),r(today))}${c(T('7 hari','7 days'),r(week))}</dl>`; };
function paint(){ const A=OBA.get()||{}, d=D.d, live=d&&!d.testnet, name=live?T('Binance · uang asli','Binance · real money'):'Binance Demo'; let h, m;
  const old=d&&Date.now()-D.at>9e4;
  if(!onHost()){ mini.hidden=box.hidden=true; return; } mini.hidden=box.hidden=false;
  if(!A.user){ m=`<b>${name}</b><span>${T('Masuk akun untuk melihat saldo','Sign in to see the balance')}</span>`;
    h=`<p class="th-in"><span>${T('Masuk akun untuk melihat saldo dan posisi Binance Demo.','Sign in to see your Binance Demo balance and positions.')}</span><button type="button" class="btn amber" data-dain>${T('Masuk akun','Sign in')}</button></p>`; }
  else if(!d){ const t=D.err||T('Membaca akun dari Binance…','Reading the account from Binance…'); m=`<b>${name}</b><span>${esc(t)}</span>`; h=`<p class="cap">${esc(t)}</p>`; }
  else { const b=d.balance, ps=(d.positions||[]).map(p=>livePos(p,D.px)), open=ps.reduce((s,p)=>s+p.pnl,0), eq=b.wallet+open, sp=spotSum(), fs=t=>(D.c||[]).reduce((s,c)=>c.mk==='futures'&&c.t>=t?s+c.pnl:s,0), tab=(k,name,v,p,none)=>`<button type="button" role="tab" id="daT-${k}" data-datab="${k}" aria-selected="${D.tab===k}" aria-controls="daP"><b>${name}</b><strong>${v}</strong><span class="${p==null?'':cls(p)}">${p==null?none:`${sgn(p)} ${T('terbuka','open')}`}</span></button>`;
    m=`<b class="da-nm">${name}</b><span class="da-ln"><em>Futures</em><strong>${usd(eq)}</strong><span>${ps.length?`${ps.length} ${T('posisi terbuka','open')} · <i class="${open>=0?'up':'down'}">${sgn(open)}</i>`:T('Belum ada posisi','No open position')}</span></span>${spotLine()}`;
    h=`<div class="da-tabs" role="tablist" aria-label="${T('Pilih akun','Choose the account')}">${tab('futures','Futures',usd(eq),ps.length?open:null,T('Belum ada posisi','No open position'))}${tab('spot','Spot',sp?usd(sp.total):'…',sp&&sp.coins>=1?sp.open:null,sp?T('Belum ada coin','No coins yet'):D.sErr?T('Belum terbaca','Not read yet'):T('Membaca…','Reading…'))}</div><div id="daP" role="tabpanel" aria-labelledby="daT-${D.tab}">
      ${D.tab==='spot'?spotHtml():`${head(eq,b.available,fs(midnight()),fs(Date.now()-7*864e5),T('Saldo Futures','Futures balance'))}<p class="cap">${T('Hari ini dan 7 hari menghitung trade yang sudah ditutup, sesudah biaya.','Today and 7 days count closed trades, after fees.')}</p>${bulkHtml('futures')}${accRow(d,ps)}${ps.map(p=>posRow(p,d)).join('')||`<p class="cap">${T('Belum ada. Trade bot server berikutnya muncul di sini.','None yet. The server bot\'s next trade shows up here.')}</p>`}`}</div>
      ${old||D.err?`<p class="cap down">${esc(D.err||'')} ${T('Data terakhir','Last data')} ${when(D.at)}.</p>`:''}`; }
  h=`<div class="th-hd"><h3>${name}</h3><span class="cap">${d&&!D.err&&!old?`<i class="da-dot"></i>${T('Tersambung, dibaca langsung dari Binance','Connected, read straight from Binance')}`:''}</span></div>${h}`;
  if(m!==D.mini){ D.mini=m; morph(mini,m); } if(h!==D.html){ D.html=h; morph(box,h); } dlgLive();
  // One panel: with a Binance account the buttons live in this box, and the table below only shows when the app itself holds something: its own bot, or a paper trade made by hand.
  const own=positions.length+orders.length+(TD.paper?acctRows().length:0); pos.classList.toggle('da-merged',!!(A.user&&d)); pos.classList.toggle('da-noapp',!!(A.user&&d)&&!own); const at=T('Posisi latihan di aplikasi (paper, bukan Binance). Geser tabel ke samping untuk TP/SL dan Close.','Practice positions in the app (paper, not Binance). Scroll the table sideways for TP/SL and Close.'); if(appH.textContent!==at) appH.textContent=at; }
mini.onclick=()=>{ const A=OBA.get()||{}; if(!A.user){ const a=document.querySelector('#obAcctBtn'); if(a) a.click(); return; } pos.classList.remove('uimin-on'); box.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'}); };
/* Close a position or set its TP / SL straight from the list. The server only lets this account manage what is already open. */
const openAll=()=>!(OBA.get()||{}).user||!D.d?[]:[...(D.d.positions||[]).map(p=>({...livePos(p,D.px),mk:'futures',sl:((D.d.stops||[]).find(s=>s.symbol===p.symbol&&/^STOP/.test(s.type||''))||{}).trigger,tp:((D.d.stops||[]).find(s=>s.symbol===p.symbol&&/^TAKE/.test(s.type||''))||{}).trigger})),...((spotNow()||{}).bot||[]).map(p=>({...p,amt:p.qty,mk:'spot'}))];
window.__demoOpen=()=>(OBA.get()||{}).user&&D.d?openAll().map(p=>({s:coin(p.symbol),dir:p.amt>0?1:-1,spot:p.mk==='spot',entry:p.entry,sl:p.sl,tp:p.tp})):null;
const nm=p=>`${coin(p.symbol)} ${p.mk==='spot'?'Spot':p.amt>0?'Long':'Short'}`, live$=()=>!!(D.d&&!D.d.testnet);
const send=async b=>{ try{ const r=await fetch('/api/order',{method:'POST',headers:{'content-type':'application/json','x-exec-token':exToken||''},body:JSON.stringify({manual:true,manage:true,...b})}), j=await r.json().catch(()=>({})); return {ok:r.ok&&!j.error,j,e:j.error||(r.ok?'':'HTTP '+r.status)}; }catch(e){ return {ok:false,j:{},e:T('Server tidak menjawab. Cek posisinya sebelum mencoba lagi.','The server did not answer. Check the position before trying again.')}; } };
const pd=document.createElement('dialog'); pd.id='dlgPos'; document.body.appendChild(pd); const P={mode:'',mk:'',sym:'',pct:100,busy:false}, cur=()=>openAll().find(p=>p.mk===P.mk&&p.symbol===P.sym);
function posDlg(mode,mk,sym){ Object.assign(P,{mode,mk,sym,pct:100,busy:false}); const p=cur(); if(!p) return toast(T('Posisi ini sudah tertutup.','This position is already closed.')); const v=x=>x?String(+(+x).toPrecision(8)):'';
  pd.innerHTML=`<form class="dl pm" novalidate><h3>${mode==='close'?T('Tutup','Close'):'TP / SL'} ${esc(nm(p))}</h3><p id="pmNow"></p>${mode==='close'
    ?`<div class="pm-pct" role="group" aria-label="${T('Berapa bagian','How much')}">${[25,50,75,100].map(x=>`<button type="button" class="btn" data-pct="${x}" aria-pressed="${x===100}">${x}%</button>`).join('')}</div><p id="pmEst"></p>`
    :`<label>${T('Take profit (harga)','Take profit (price)')}<input id="pmTp" inputmode="decimal" autocomplete="off" value="${v(p.tp)}"></label><p id="pmTpE"></p><label>${T('Stop loss (harga)','Stop loss (price)')}<input id="pmSl" inputmode="decimal" autocomplete="off" value="${v(p.sl)}"></label><p id="pmSlE"></p><p class="fine">${T('Bot tetap mengurus trade ini. Bot menutupnya di TP atau SL awalnya, dan bisa menggeser SL ke titik impas.','The bot still manages this trade. It closes it at its own first TP or SL, and may move the SL to break-even.')}</p>`}
    <p class="down" id="pmErr" role="alert" hidden></p><div class="act"><button type="button" class="btn" data-x>${T('Batal','Cancel')}</button><button type="submit" class="btn ${mode==='close'?'warn solid':'amber'}" id="pmOk"></button></div></form>`;
  dlgLive(); pd.showModal(); }
const num=id=>{ const s=String((pd.querySelector(id)||{}).value||'').trim().replace(',','.'); return s===''?null:+s; };
function dlgLive(){ if(!pd.open&&!pd.innerHTML) return; const q=s=>pd.querySelector(s), p=cur(), ok=q('#pmOk'); if(!ok) return; if(!p){ if(!P.busy){ ok.disabled=true; q('#pmNow').textContent=T('Posisi ini sudah tertutup.','This position is already closed.'); } return; }
  q('#pmNow').innerHTML=`${T('Masuk','Entry')} ${pfmt(p.entry)} · ${T('sekarang','now')} ${pfmt(p.mark)} · <b class="${p.pnl>=0?'up':'down'}">${sgn(p.pnl)}</b>`; ok.disabled=P.busy;
  if(P.mode==='close'){ q('#pmEst').textContent=P.pct===100?T(`Semua ditutup di harga pasar, sekitar ${sgn(netOf(p,P.mk))} sesudah biaya (di layar ${sgn(p.pnl)}). TP dan SL ikut dihapus.`,`Everything closes at market, about ${sgn(netOf(p,P.mk))} after fees (on screen ${sgn(p.pnl)}). TP and SL are removed.`):T(`${P.pct}% ditutup di harga pasar, sekitar ${sgn(netOf(p,P.mk)*P.pct/100)} sesudah biaya. Sisanya tetap jalan dengan TP dan SL.`,`${P.pct}% closes at market, about ${sgn(netOf(p,P.mk)*P.pct/100)} after fees. The rest stays open with its TP and SL.`);
    ok.textContent=P.busy?T('Menutup…','Closing…'):`${T('Tutup','Close')} ${P.pct}%${live$()?' · '+T('uang asli','real money'):''}`; }
  else { const up=p.amt>0, e=(id,x,good,bad)=>{ const el=q(id); el.textContent=x==null?T('Kosong: tidak diubah.','Empty: not changed.'):!(x>0)?T('Harga tidak terbaca.','That is not a price.'):good(x)?T('Hasil kalau kena: ','Result if hit: ')+sgn((x-p.entry)*p.amt):bad; el.className=x==null||(x>0&&good(x))?'':'down'; };
    e('#pmTpE',num('#pmTp'),x=>up?x>p.mark:x<p.mark,up?T('TP harus di atas harga sekarang.','TP must be above the price now.'):T('TP harus di bawah harga sekarang.','TP must be below the price now.'));
    e('#pmSlE',num('#pmSl'),x=>up?x<p.mark:x>p.mark,up?T('SL harus di bawah harga sekarang.','SL must be below the price now.'):T('SL harus di atas harga sekarang.','SL must be above the price now.'));
    if(q('#pmTpE.down,#pmSlE.down')||(num('#pmTp')==null&&num('#pmSl')==null)) ok.disabled=true; ok.textContent=P.busy?T('Menyimpan…','Saving…'):T('Simpan','Save'); } }
pd.addEventListener('input',()=>{ const er=pd.querySelector('#pmErr'); if(er) er.hidden=true; dlgLive(); }); pd.addEventListener('close',()=>{ pd.innerHTML=''; });
pd.addEventListener('click',e=>{ if(e.target.closest('[data-x]')) return pd.close(); const b=e.target.closest('[data-pct]'); if(b){ P.pct=+b.dataset.pct; pd.querySelectorAll('[data-pct]').forEach(x=>x.setAttribute('aria-pressed',x===b)); dlgLive(); } });
pd.addEventListener('submit',async e=>{ e.preventDefault(); const p=cur(); if(!p||P.busy) return; P.busy=true; dlgLive(); const b={market:P.mk,symbol:P.sym}, label=nm(p);
  if(P.mode==='close') Object.assign(b,{action:'close',percent:P.pct}); else { const t=num('#pmTp'), s=num('#pmSl'); Object.assign(b,{action:'tpsl'},t!=null&&t!==+p.tp?{tp:t}:{},s!=null&&s!==+p.sl?{sl:s}:{}); if(!('tp' in b)&&!('sl' in b)){ P.busy=false; return pd.close(); } }
  const r=await send(b); P.busy=false; if(r.ok){ pd.close(); toast(P.mode!=='close'?T(`TP / SL ${label} tersimpan di Binance.`,`${label} TP / SL saved on Binance.`):r.j.closed===false?T(`${label} sudah tertutup.`,`${label} was already closed.`):P.pct===100?T(`${label} ditutup.`,`${label} closed.`):T(`${P.pct}% ${label} ditutup.`,`${P.pct}% of ${label} closed.`)); }
  else { const er=pd.querySelector('#pmErr'); if(er){ er.hidden=false; er.textContent=T('Belum berhasil: ','Not done: ')+r.e; } dlgLive(); } load(true); });
/* The buttons under the box: the same actions for every Binance position at once, and for the app's own paper positions as before. */
function bulkHtml(mk){ const l=openAll().filter(p=>p.mk===mk), own=mk==='spot'?[]:positions.map(p=>pnlOf(p)), all=[...l.map(p=>[p.pnl,netOf(p,p.mk)]),...own.map(x=>[x,x])], n=f=>all.filter(x=>f(...x)).length, b=(id,c,t,k)=>`<button type="button" class="btn ${c}" data-bulk="${id}" ${k?'':'disabled'}>${t}${k?` (${k})`:''}</button>`;
  return `<div class="da-bulk" role="group" aria-label="${T('Semua posisi sekaligus','All positions at once')}">${b('#btnCloseAll','warn',T('Tutup semua','Close all'),all.length)}${b('#btnTP','da-win',T('Ambil untung','Take profit'),n((x,net)=>net>0))}${b('#btnCut','warn',T('Tutup yang rugi','Cut losses'),n(x=>x<0))}${orders.length&&mk!=='spot'?b('#btnCancel','',T('Batalkan order','Cancel orders'),orders.length):''}</div>`; }
const bulk=(id,title,pick)=>{ const b=document.querySelector(id); if(!b) return; const old=b.onclick; b.onclick=async()=>{ if(b.disabled) return; const mk=D.mk; D.mk=null; /* from a tab: only that account */ const l=openAll().filter(p=>(!mk||p.mk===mk)&&pick(p.pnl,netOf(p,p.mk))); if(!l.length) return old&&old.call(b);
  const own=mk==='spot'?[]:positions.filter(p=>pick(pnlOf(p),pnlOf(p))), n=l.length, sum=l.reduce((s,p)=>s+netOf(p,p.mk),0); if(!(await confirmDlg(title(),`${live$()?'Binance · '+T('uang asli','real money'):'Binance Demo'}: ${l.map(p=>`${nm(p)} ${sgn(netOf(p,p.mk))}`).join(', ')}. ${T('Ditutup di harga pasar, total sekitar','Closed at market, about')} ${sgn(sum)}${T(' sesudah biaya.',' in total after fees.')}${own.length?' '+T(`${own.length} posisi paper di aplikasi juga ditutup.`,`${own.length} paper position(s) in the app close too.`):''}`,T(`Tutup ${n} posisi`,`Close ${n}`)))) return;
  b.disabled=true; const rs=await Promise.all(l.map(p=>send({market:p.mk,action:'close',symbol:p.symbol}))), bad=rs.map((r,i)=>r.ok?'':`${nm(l[i])}: ${r.e}`).filter(Boolean); [...own].forEach(p=>closePos(p,M[p.sym].price,'Manual close')); b.disabled=false;
  toast(bad.length?T(`${n-bad.length} dari ${n} ditutup. Gagal: `,`${n-bad.length} of ${n} closed. Failed: `)+bad.join('; '):T(`${n} posisi ditutup.`,`${n} positions closed.`)); load(true); }; };
box.addEventListener('keydown',e=>{ const t=e.target.closest('[role=tab]'); if(t&&/^Arrow(Left|Right)$/.test(e.key)){ e.preventDefault(); const o=[...box.querySelectorAll('[role=tab]')].find(x=>x!==t), id=o.id; o.click(); const n=document.getElementById(id); if(n) n.focus(); } });
bulk('#btnCloseAll',()=>T('Tutup semua posisi?','Close all positions?'),()=>true); bulk('#btnTP',()=>T('Ambil untung sekarang?','Take profit now?'),(x,net)=>net>0); bulk('#btnCut',()=>T('Tutup posisi yang rugi?','Cut the losing positions?'),x=>x<0);
{ const c=document.querySelector('#btnCancel'), o=c&&c.onclick; if(c) c.onclick=()=>{ if(orders.length||!openAll().length) return o&&o.call(c); toast(T('Tidak ada order yang menunggu. TP dan SL posisi kamu tetap terpasang.','No waiting orders. Your positions keep their TP and SL.')); };
  const a=document.querySelector('#btnPause'); if(a) a.addEventListener('click',()=>{ const u=OBA.get()||{}; if(u.bot&&u.bot.enabled) toast(T('Ini hanya untuk bot di dalam aplikasi. Bot 24 jam diatur di Pengaturan.','This is only for the bot inside the app. The 24/7 bot is switched in Settings.')); }); }
box.addEventListener('click',e=>{ const bb=e.target.closest('[data-bulk]'); if(bb){ D.mk=D.tab; document.querySelector(bb.dataset.bulk).onclick(); D.mk=null; return; } const tb=e.target.closest('[data-datab]'); if(tb){ D.tab=tb.dataset.datab; store.set('da.tab',D.tab); if(window.__thShow) window.__thShow(D.tab); return paint(); } const dm=e.target.closest('[data-dcm]'); if(dm) return window.__dcaTrade&&window.__dcaTrade(dm.dataset.dcm,dm.dataset.c); const pb=e.target.closest('[data-pm]'); if(pb) return posDlg(pb.dataset.pm,pb.dataset.mk,pb.dataset.sym); if(e.target.closest('[data-dain]')){ const a=document.querySelector('#obAcctBtn'); if(a) a.click(); } });
let had=false; setInterval(()=>{ const u=!!(OBA.get()||{}).user; if(u!==had){ had=u; if(!u){ D.d=D.s=null; D.err=''; } load(true); } },1000);
setInterval(load,10000); setInterval(()=>{ if(D.d&&!document.hidden) paint(); },1000); document.addEventListener('visibilitychange',()=>{ if(!document.hidden) load(); }); paint(); window.__demoAcct=()=>load(true);
/* The same positions for the charts' lines; null until the account has been read. */
window.__demoPos=()=>{ const A=OBA.get()||{}, d=D.d; if(!A.user||!d) return null; const tag=d.testnet?'BINANCE DEMO':'BINANCE';
  const f=(d.positions||[]).map(p=>({...livePos(p,D.px),live:true,tag,stops:(d.stops||[]).filter(s=>s.symbol===p.symbol&&s.trigger>0)})), s=spotNow();
  const sp=((s&&s.bot)||[]).filter(p=>!f.some(x=>x.symbol===p.symbol)).map(p=>({symbol:p.symbol,amt:p.qty,entry:p.entry,mark:p.mark,pnl:p.pnl,margin:p.notional,leverage:1,spot:true,live:true,tag,
    stops:[p.sl&&{symbol:p.symbol,type:'STOP',trigger:p.sl},p.tp&&{symbol:p.symbol,type:'TAKE_PROFIT',trigger:p.tp}].filter(Boolean)}));
  return [...f,...sp]; };
})();

/* ---------- Phone notifications: the 24/7 bot tells this phone when it opens or closes a position ---------- */
(function phoneNotif(){ const after=document.querySelector('#demoMini'); if(!after||!onHost()) return; const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=window.__obAcct||{get:()=>({})};
const box=document.createElement('div'); box.className='pn'; box.id='phoneNotif'; after.after(box);
const N={on:null,busy:false,msg:'',bad:false,html:''}, can='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const sw=()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,no)=>setTimeout(()=>no(new Error(T('Aplikasi belum siap. Muat ulang lalu coba lagi.','The app is not ready yet. Reload and try again.'))),8000))]);
const say=(t,bad)=>{ N.msg=t; N.bad=!!bad; paint(); };
async function check(){ if(!can){ N.on=false; return paint(); } try{ const r=await sw(), s=await r.pushManager.getSubscription(), m=store.get('push.dev',null), u=(OBA.get()||{}).user; N.on=!!(s&&m&&m.endpoint===s.endpoint&&u&&m.uid===u.id&&Notification.permission==='granted'); if(N.on) await seen(); }catch(e){ N.on=false; } paint(); }
/* What the push service answered to the bot's latest message (bot-tick keeps it in this phone's row). */
async function seen(){ try{ const r=await row(); N.last=r&&r.value.last||null; if(!r) N.gone=true; else N.gone=false; }catch(e){}
  /* What this phone really showed (sw.js keeps it). A copy goes to the account, so a missing message can be traced. */
  try{ const c=await (await caches.open('patronos-push')).match('/push-seen'); N.shown=c?await c.json():null; const m=store.get('push.dev',null); if(N.shown&&m&&N.sentShown!==N.shown.t){ const {error}=await OBA.get().sb.from('user_state').upsert({user_id:OBA.get().user.id,key:'shown:'+m.id,value:N.shown,updated_at:new Date().toISOString()}); if(!error) N.sentShown=N.shown.t; } }catch(e){} paint(); }
async function test(sub){ const r=await fetch('/api/push',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sub})}); if(!r.ok) throw new Error(((await r.json().catch(()=>({}))).error)||r.status); }
async function on(){ const A=OBA.get()||{}; const p=await Notification.requestPermission(); if(p!=='granted') return say(p==='denied'?T('Izin notifikasi diblokir. Buka Setelan HP, Aplikasi, Patronos (atau Chrome), Notifikasi, lalu izinkan.','Notifications are blocked. Open phone Settings, Apps, Patronos (or Chrome), Notifications, and allow them.'):T('Izin belum diberikan. Tekan Nyalakan lagi lalu pilih Izinkan.','Permission was not given. Press Turn on again and choose Allow.'),1);
  const r=await sw(), was=await r.pushManager.getSubscription(); if(was) await was.unsubscribe();
  const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']), raw=new Uint8Array(await crypto.subtle.exportKey('raw',k.publicKey)), jwk=await crypto.subtle.exportKey('jwk',k.privateKey);
  const s=(await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw})).toJSON(), id=(store.get('push.dev',null)||{}).id||crypto.randomUUID().slice(0,12);
  const sub={endpoint:s.endpoint,keys:s.keys,vapid:{pub:b64(raw),jwk:{kty:jwk.kty,crv:jwk.crv,x:jwk.x,y:jwk.y,d:jwk.d}},lang:T('id','en'),ev:store.get('push.ev',{})};
  const {error}=await A.sb.from('user_state').upsert({user_id:A.user.id,key:'push:'+id,value:sub,updated_at:new Date().toISOString()}); if(error) throw error;
  store.set('push.dev',{id,uid:A.user.id,endpoint:s.endpoint}); N.on=true; await test(sub); say(T('Menyala. Notifikasi tes sudah dikirim ke HP ini.','On. A test notification was sent to this phone.')); }
async function off(){ const A=OBA.get()||{}, m=store.get('push.dev',null), s=await (await sw()).pushManager.getSubscription(); if(m){ const {error}=await A.sb.from('user_state').delete().eq('user_id',A.user.id).eq('key','push:'+m.id); if(error) throw error; } if(s) await s.unsubscribe(); store.set('push.dev',null); N.on=false; say(T('Notifikasi dimatikan.','Notifications are off.')); }
const row=async()=>{ const m=store.get('push.dev',null), {data,error}=await OBA.get().sb.from('user_state').select('value').eq('key','push:'+m.id).maybeSingle(); if(error) throw error; return data&&{id:m.id,value:data.value}; };
/* Which events buzz this phone: fill, close, partial, halt. Missing = on. */
async function pref(k,v){ const ev={...store.get('push.ev',{}),[k]:v,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Asia/Jakarta'}, r=await row(); if(!r) return on(); const {error}=await OBA.get().sb.from('user_state').upsert({user_id:OBA.get().user.id,key:'push:'+r.id,value:{...r.value,ev},updated_at:new Date().toISOString()}); if(error) throw error; store.set('push.ev',ev); }
async function again(){ const r=await row(); if(!r) return on(); await test(r.value); say(T('Notifikasi tes sudah dikirim.','Test notification sent.')); }
function paint(){ dispatchEvent(new Event('patronos:push')); box.hidden=N.on!==false; /* once on, it lives in Settings */ const u=(OBA.get()||{}).user, b=(a,t,c)=>`<button type="button" class="btn ${c||''}" data-pn="${a}" ${N.busy?'disabled':''}>${t}</button>`;
  const h=`<div class="pn-t"><b>${T('Notifikasi HP','Phone notifications')}</b><span>${!can?T('Browser ini belum mendukung notifikasi. Buka Patronos di Chrome.','This browser does not support notifications. Open Patronos in Chrome.'):!u?T('Masuk akun dulu untuk menyalakannya.','Sign in first to turn them on.'):N.on?T('Menyala. Kamu diberi tahu saat bot server membuka atau menutup posisi.','On. You hear when the server bot opens or closes a position.'):T('Beri tahu saya saat bot server membuka atau menutup posisi.','Tell me when the server bot opens or closes a position.')}</span></div>${!can?'':!u?b('in',T('Masuk akun','Sign in')):N.on?b('test',T('Kirim tes','Send a test'))+b('off',T('Matikan','Turn off')):b('on',N.busy?T('Menyalakan…','Turning on…'):T('Nyalakan','Turn on'),'amber')}${N.msg?`<p class="cap ${N.bad?'down':''}" role="status">${esc(N.msg)}</p>`:''}`;
  if(h!==N.html){ N.html=h; box.innerHTML=h; } }
async function act(a,...v){ if(N.busy) return; if(a==='in'){ const q=document.querySelector('#obAcctBtn'); if(q) q.click(); return; }
  N.busy=true; N.msg=''; paint(); try{ await ({on,off,test:again,pref})[a](...v); }catch(err){ say(T('Belum berhasil: ','That did not work: ')+String(err&&err.message||err),1); } finally{ N.busy=false; paint(); } }
box.addEventListener('click',e=>{ const x=e.target.closest('[data-pn]'); if(x) act(x.dataset.pn); });
window.__push={state:N,can,act,seen};
let was=null; setInterval(()=>{ const u=((OBA.get()||{}).user||{}).id||''; if(u!==was){ was=u; check(); } },1000); paint();
})();

/* ---------- Settings: one place for notifications, the 24/7 bot, Binance, display and account ---------- */
(function settings(){ const brand=document.querySelector('.top .brand'); if(!brand) return; const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=window.__obAcct||{get:()=>({})}, P=()=>window.__push, q=s=>document.querySelector(s);
const btn=document.createElement('button'); btn.type='button'; btn.className='btn'; btn.id='setBtn'; btn.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.8 1.2v.2a2 2 0 1 1-4 0V21a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.9l.1-.1a1.7 1.7 0 0 0-1.2-2.8H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.9-2.8l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0 1.2 2.8h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span></span>'; brand.append(btn);
const d=document.createElement('dialog'); d.id='dlgSet'; d.className='wide'; d.setAttribute('aria-labelledby','setT'); document.body.append(d);
let busy='', msg='', bad=false, html='';
const sw=(k,on,t,sub,off)=>`<label class="set-r"><span><b>${t}</b>${sub?`<small>${sub}</small>`:''}</span><input type="checkbox" role="switch" data-set="${k}" ${on?'checked':''} ${off||busy?'disabled':''}></label>`;
const go=(k,t,sub)=>`<button type="button" class="set-r" data-go="${k}"><span><b>${t}</b>${sub?`<small>${sub}</small>`:''}</span><i aria-hidden="true">›</i></button>`;
const seg=(k,cur,o)=>`<div class="seg" role="group">${o.map(([v,l])=>`<button type="button" data-seg="${k}" data-v="${v}" aria-pressed="${v===cur}">${l}</button>`).join('')}</div>`;
const note=t=>`<p class="cap">${t}</p>`;
function lastPush(N){ const l=N.last, s=N.shown, tm=t=>new Date(t).toLocaleString(T('id-ID','en-GB'),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}), w=l&&tm(l.t);
  return `<p class="cap ${N.gone||l&&!l.ok?'down':''}">${N.gone?T('HP ini belum terdaftar di server. Matikan lalu nyalakan lagi notifikasinya.','This phone is not registered on the server. Switch notifications off and on again.'):!l?T('Belum ada notifikasi dari bot sejak dinyalakan.','No message from the bot yet.'):l.ok?`${T('Terakhir dikirim bot','Last sent by the bot')}: ${esc(l.title)}, ${w}.`:`${T('Gagal dikirim','Could not be sent')}: ${esc(l.title)}, ${w} (${esc(l.err||l.status)}).`}</p>${s?`<p class="cap">${T('Terakhir muncul di HP ini','Last shown on this phone')}: ${esc(s.title)}, ${tm(s.t)}.</p>`:''}<p class="cap">${T('Terkirim tetapi tidak muncul? Di Setelan HP, matikan mode hemat daya, lalu buka Aplikasi, Patronos (atau Chrome): izinkan notifikasi dan pilih baterai Tidak dibatasi.','Sent but not showing? In the phone\'s Settings, switch power saving off, then open Apps, Patronos (or Chrome): allow notifications and set the battery to Unrestricted.')}</p>`; }
function push(u){ const p=P(); if(!p) return note(T('Notifikasi hanya berjalan di alamat web Patronos.','Notifications only work on the Patronos web address.')); const N=p.state, ev=store.get('push.ev',{})||{}, on=!!N.on, e=(k,t)=>sw('ev:'+k,ev[k]!==false,t,'',!on||N.busy);
  if(!p.can) return note(T('Browser ini belum mendukung notifikasi. Buka Patronos di Chrome.','This browser does not support notifications. Open Patronos in Chrome.'));
  return sw('push',on,T('Notifikasi di HP ini','Notifications on this phone'),N.busy?T('Sebentar…','One moment…'):T('Tetap masuk saat aplikasi ditutup.','They arrive with the app closed.'),!u||N.busy)+`<div class="set-sub">${e('fill',T('Posisi dibuka','Position opened'))}${e('close',T('Posisi ditutup, dengan untung atau rugi','Position closed, with profit or loss'))}${e('partial',T('Sebagian untung diambil','Part of the profit taken'))}${e('halt',T('Bot berhenti karena batas rugi harian','Bot stopped at the daily loss limit'))}${e('brief',T('Briefing pagi: harga, berita, agenda, dan hasil bot','Morning briefing: prices, news, events and bot results'))}${on&&ev.brief!==false?`<div class="set-r"><b>${T('Jam briefing','Briefing time')}</b>${seg('briefH',String(Number.isInteger(ev.briefH)?ev.briefH:7),[5,6,7,8,9].map(h=>[String(h),`0${h}.00`]))}</div>`:''}</div>${on?`<button type="button" class="btn" data-go="test" ${N.busy?'disabled':''}>${T('Kirim notifikasi tes','Send a test notification')}</button>${lastPush(N)}`:''}${N.msg?`<p class="cap ${N.bad?'down':''}" role="status">${esc(N.msg)}</p>`:''}`; }
function paint(){ const A=OBA.get()||{}, u=A.user, b=A.bot, st=b&&b.strategy, th=document.documentElement.dataset.theme||'auto', inst=q('#btnInstall'), one=!!(window.__botMenuFits&&window.__botMenuFits()), signin=note(T('Masuk akun dulu untuk mengatur bagian ini.','Sign in first to change this.'));
  const h=`<form method="dialog" class="dl set"><div class="set-hd"><h3 id="setT">${T('Pengaturan','Settings')}</h3><button class="btn" value="ok">${T('Tutup','Close')}</button>${msg?`<p class="cap ${bad?'down':''}" role="status">${esc(msg)}</p>`:''}</div>
  ${u?'':`<button type="button" class="btn amber set-in" data-go="acct">${T('Masuk akun','Sign in')}</button>`}
  <section><h4>${T('Notifikasi','Notifications')}</h4>${push(u)}</section>
  <section><h4>${T('Bot 24 jam','24-hour bot')}</h4>${u?sw('bot',b&&b.enabled,T('Bot server','Server bot'),T('Mencari setup dan trading walau HP mati. Kalau dimatikan, posisi di Binance tetap dijaga SL dan TP.','Looks for setups and trades with the phone off. If you switch it off, positions on Binance keep their SL and TP.'))+(one?go('risk',T('Setelan bot','Bot settings'),window.__srvBot?esc(window.__srvBot().name):''):go('risk',T('Ukuran, leverage, batas harian, dan jam','Size, leverage, daily limits and hours'),b?`$${+b.margin_usd||0} × ${((st||{}).fut||{}).follow?T('leverage Binance','Binance leverage'):`${+b.leverage||5}× ${((st||{}).fut||{}).margin==='CROSSED'?'Cross':'Isolated'}`}`:'')+(st?sw('gold',(st.gold||{}).on===true,T('Emas (XAUUSDT)','Gold (XAUUSDT)'),T('Strategi khusus emas, dicek 24 jam, hanya di Futures. Sekitar '+((st.gold||{}).mode==='daily'?'3 trade per hari':'6 sampai 7 trade per bulan')+'. Ukuran dan seberapa seringnya diatur di Strategi saya.','Its own gold strategy, checked 24 hours, Futures only. About '+((st.gold||{}).mode==='daily'?'3 trades a day':'6 to 7 trades a month')+'. Set its size and how often in My strategy.')):'')+go('strat',T('Strategi saya','My strategy'),st?esc(st.name||''):'')):signin}</section>
  <section><h4>Binance</h4>${!u?signin:!b?note(T('Nyalakan bot server dulu.','Turn on the server bot first.')):sw('bx',b.binance,T('Kirim trade bot ke Binance','Send bot trades to Binance'),(window.__bxLive?T('Memakai uang asli.','Uses real money.'):T('Sekarang memakai Binance Demo (uang latihan).','Uses Binance Demo now (practice money).'))+T(' Dimatikan: hanya paper di Patronos.',' Off: paper in Patronos only.'))+(st&&!(one&&st.spot===false)?sw('spot',st.spot!==false,T('Beli juga di Spot','Also buy on Spot'),T('Hanya untuk setup Long, tanpa leverage. Futures tetap Long dan Short.','Long setups only, no leverage. Futures still trades long and short.'),!b.binance):'')}</section>
  <section><h4>${T('Tampilan','Display')}</h4><div class="set-r"><b>${T('Bahasa','Language')}</b>${seg('lang',T('id','en'),[['id','Indonesia'],['en','English']])}</div><div class="set-r"><b>${T('Tema','Theme')}</b>${seg('theme',th,[['auto',T('Ikuti HP','Phone')],['dark',T('Gelap','Dark')],['light',T('Terang','Light')]])}</div>${window.__cnFx?`<div class="set-r"><span><b>${T('Animasi 3D','3D animation')}</b><small>${T('Pilih Ringan kalau HP terasa panas atau animasinya tersendat.','Choose Light if the phone gets warm or the animation stutters.')}</small></span>${seg('fx',__cnFx.light?'light':'full',[['full',T('Penuh','Full')],['light',T('Ringan','Light')]])}</div>`:''}</section>
  <section><h4>${T('Akun dan aplikasi','Account and app')}</h4>${u?go('acct',T('Akun dan simpan ke cloud','Account and cloud saving'),A.last?T('Tersimpan','Saved'):''):''}${inst&&!inst.hidden?go('inst',T('Pasang di layar utama HP','Install on the home screen'),''):''}${go('help',T('Bantuan dan istilah','Help and glossary'),'')}${go('upd',T('Muat versi terbaru','Load the latest version'),'')}</section></form>`;
  if(h!==html){ const y=(d.firstElementChild||{}).scrollTop||0, dy=d.scrollTop, f=document.activeElement&&d.contains(document.activeElement)?document.activeElement.dataset.set:''; html=h; d.innerHTML=h; d.firstElementChild.scrollTop=y; d.scrollTop=dy; if(f){ const e=d.querySelector(`[data-set="${f}"]`); if(e) e.focus({preventScroll:true}); } } }
async function save(k,v){ const b=OBA.get().bot||{}; busy=k; msg=''; paint();
  try{ if(k==='spot'||k==='gold'){ const p=k==='spot'?{spot:v}:{gold:{marginUsd:100,lev:20,...(b.strategy||{}).gold,on:v}}; await OBA.save({strategy:{...b.strategy,...p}}); const l=store.get('strategy.v1',null); if(l) store.set('strategy.v1',{...l,...p}); }
    else await OBA.save(k==='bot'?{enabled:v}:{binance:v}); msg=T('Tersimpan. Berlaku mulai cek bot berikutnya, paling lama 5 menit.','Saved. Used from the bot\'s next check, within 5 minutes.'); bad=false; }
  catch(e){ msg=T('Belum tersimpan: ','Not saved: ')+String(e&&e.message||e); bad=true; } busy=''; html=''; paint(); }
d.addEventListener('change',e=>{ const k=e.target.dataset.set, v=e.target.checked; if(!k) return; if(k==='push') P().act(v?'on':'off').then(()=>{ html=''; paint(); }); else if(k.startsWith('ev:')) P().act('pref',k.slice(3),v).then(()=>{ html=''; paint(); }); else save(k,v); });
d.addEventListener('click',e=>{ const s=e.target.closest('[data-seg]'), g=e.target.closest('[data-go]');
  if(s){ const v=s.dataset.v; if(s.dataset.seg==='briefH'){ if(!P().state.busy) P().act('pref','briefH',+v).then(()=>{ html=''; paint(); }); return; } if(s.dataset.seg==='fx'){ __cnFx.set(v); html=''; paint(); return; } if(s.dataset.seg==='lang'){ if(v!==T('id','en')) q(`#obLang [data-l="${v}"]`).click(); return; } if(v==='auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme=v; store.set('theme',v==='auto'?null:v); readColors(); paint(); return; }
  if(!g) return; const k=g.dataset.go; if(k==='test') return P().act('test'); if(k==='upd'){ g.disabled=true; const r=()=>location.reload(); if('serviceWorker' in navigator) navigator.serviceWorker.getRegistration().then(x=>x&&x.update()).then(r,r); else r(); return; }
  const to=q({risk:'#btnRisk',strat:'#sbBtn',acct:'#obAcctBtn',inst:'#btnInstall',help:'#obHelpBtn'}[k]); d.close(); if(to) to.click(); });
const label=()=>{ btn.lastElementChild.textContent=T('Pengaturan','Settings'); }; label();
btn.onclick=()=>{ msg=''; html=''; label(); paint(); d.showModal(); const p=P(); if(p&&p.state.on) p.seen(); };
['patronos:push','patronos:bot'].forEach(n=>addEventListener(n,()=>{ if(d.open) paint(); })); setInterval(()=>{ if(d.open) paint(); },1500);
})();

/* ---------- "How to read this" on the lower panels: what it shows, and whether the bot uses it ---------- */
(function howTo(){ const T=(id,en)=>window.__obT?window.__obT(id,en):en;
const X={
 'quant core':[0,['Perkiraan arah 60 menit ke depan per coin. <b>P(up)</b> di atas 50% berarti condong naik, di bawah 50% condong turun. Dekat 50% artinya tidak ada arah.','<b>ML, Mom, MeanRev, Flow</b> adalah empat sinyal dari -1 (turun) sampai +1 (naik). <b>Blend α</b> gabungannya.','<b>Allocation gate: Closed</b> berarti sinyal ini belum lebih baik dari menebak.'],
  ['A 60-minute direction estimate per coin. <b>P(up)</b> above 50% leans up, below 50% leans down. Near 50% means no direction.','<b>ML, Mom, MeanRev, Flow</b> are four signals from -1 (down) to +1 (up). <b>Blend α</b> combines them.','<b>Allocation gate: Closed</b> means these signals have not beaten a guess.']],
 'learner':[0,['Rapor untuk perkiraan di Quant core. Bandingkan <b>Accuracy</b> dengan <b>Baseline</b> (hasil kalau selalu menebak arah yang paling sering).','Accuracy harus jelas di atas Baseline. Kalau sama atau di bawahnya, abaikan perkiraannya.','<b>Log loss</b>: makin kecil makin baik, 0,693 sama dengan melempar koin.'],
  ['The report card for the Quant core estimate. Compare <b>Accuracy</b> with <b>Baseline</b> (always guessing the most common direction).','Accuracy should be clearly above Baseline. If it is equal or lower, ignore the estimate.','<b>Log loss</b>: lower is better, 0.693 equals a coin flip.']],
 'neural shell':[0,['Gambar dari perkiraan yang sama untuk coin yang sedang dipilih. Kotak kiri adalah data masukan, garis hijau mendorong ke naik, garis merah ke turun, makin tebal makin berpengaruh.','Titik-titik bergerak hanya hiasan. Yang perlu dibaca cuma persentase di kanan atas.'],
  ['A picture of the same estimate for the selected coin. Boxes on the left are the inputs; green lines push up, red lines push down, thicker means more weight.','The moving dots are decoration. The only number to read is the percentage at the top right.']],
 'higher-timeframe context':[1,['Kondisi chart besar yang dicek bot sebelum entry. <b>Structure</b> menunjukkan arah tembusan terakhir.','<b>Gap</b> adalah area harga yang ditunggu bot untuk bereaksi. RSI di atas 70 atau di bawah 30 menutup sisa posisi (runner) bot aplikasi.'],
  ['The bigger chart the bot checks before an entry. <b>Structure</b> shows the direction of the last break.','A <b>gap</b> is a price area where the bot waits for a reaction. RSI above 70 or below 30 closes the in-app bot\'s runner.']],
 'the loop':[1,['Langkah pengecekan bot untuk coin yang dipilih: setup harus lolos semua langkah sebelum order dipasang.','<b>Setup funnel</b> menghitung 24 jam terakhir. Angka mengecil ke kanan itu normal. Kalau <b>Confluence met</b> 0, memang belum ada setup yang lolos.'],
  ['The bot\'s checks for the selected coin: a setup must pass every step before an order is placed.','The <b>setup funnel</b> counts the last 24 hours. Numbers shrinking to the right is normal. If <b>Confluence met</b> is 0, no setup has qualified.']],
 'volatility surface':[0,['Seberapa liar harga bergerak. Bukit tinggi berarti coin itu sedang bergerak lebar, dataran rendah berarti tenang.','<b>Short vs long</b> di atas 1× berarti pasar makin ramai dibanding biasanya, di bawah 1× makin sepi.'],
  ['How wildly prices move. A high ridge means that coin is swinging widely, low ground means calm.','<b>Short vs long</b> above 1× means the market is busier than usual, below 1× quieter.']],
 'equity curve':[2,['Perkembangan saldo akun di aplikasi ini. <b>Max DD</b> adalah penurunan terdalam dari puncak. <b>Profit factor</b> di atas 1 berarti total untung lebih besar dari total rugi.'],
  ['How the balance in this app develops. <b>Max DD</b> is the deepest fall from a peak. <b>Profit factor</b> above 1 means total wins are larger than total losses.']],
 'backtest':[2,['Mencoba aturan bot pada data lama. <b>R</b> adalah jumlah yang dirisikokan per trade: +10R berarti untung 10 kali risiko.','Di bawah 30 trade belum bisa dinilai. Pakai 90 hari.'],
  ['Runs the bot\'s rules on past data. <b>R</b> is the amount risked per trade: +10R means a gain of 10 times the risk.','Fewer than 30 trades says little. Use 90 days.']],
 'the agent':[0,['Mencoba banyak variasi aturan lalu membuang yang kalah. Jalan hanya kalau kamu tekan Start. Hasilnya untuk riset, karena bot memakai Patronos Day Trade saja.'],
  ['Tries many rule variations and drops the losers. It runs only when you press Start. Its results are research, because the bot trades only Patronos Day Trade.']]};
const tag=()=>[[T('Hanya info, tidak dipakai bot','Info only, not used by the bot'),''],[T('Dipakai bot untuk entry','Used by the bot for entries'),'on'],[T('Untuk menilai hasil','For judging results'),'']];
let lang=''; function paint(){ const l=T('id','en'); if(l===lang) return; lang=l; const tg=tag();
  document.querySelectorAll('main.desk section.p').forEach(p=>{ const h=p.querySelector(':scope>header'), t=h&&h.querySelector('h2'), x=t&&X[t.textContent.trim().toLowerCase()]; if(!x) return;
    let d=p.querySelector(':scope>.howto'); const open=d&&d.open; if(!d){ d=document.createElement('details'); d.className='howto'; h.after(d); }
    d.innerHTML=`<summary><span>${T('Cara baca','How to read this')}</span><i class="${tg[x[0]][1]}">${tg[x[0]][0]}</i></summary>${(l==='id'?x[1]:x[2]).map(s=>`<p>${s}</p>`).join('')}`; if(open) d.open=true; }); }
paint(); setInterval(paint,3000);
})();
