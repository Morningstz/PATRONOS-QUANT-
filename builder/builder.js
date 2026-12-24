/* Strategy builder: James's own bot strategy, built from blocks, backtested on Binance data and sent to the 24/7 server bot.
   Runs inside the desk script (after the onboarding code), so it can use $, toast, fetchK, M, SYMS and window.__obAcct.
   The engine (SB) is bot/spec.mjs, the exact file the server bot runs. */
(function strategyBuilder(){ const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=()=>window.__obAcct||null, ACX=()=>{ const o=OBA(); return o?o.get()||{}:{}; };
const KEY='patronos.strategy.v1';
const load=()=>{ try{ return SB.normSpec(JSON.parse(localStorage.getItem(KEY))||SB.DEFAULT_SPEC); }catch(e){ return SB.normSpec(SB.DEFAULT_SPEC); } };
const save=s=>{ try{ localStorage.setItem(KEY,JSON.stringify(s)); }catch(e){} };
const fx=(v,d=2)=>(v>=0?'+':'')+(+v).toFixed(d), e2=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let SP=load(), LAST=null;

const d=document.createElement('dialog'); d.id='dlgSB'; d.className='wide'; d.setAttribute('aria-labelledby','sbTitle'); document.body.appendChild(d);
// entry points: top bar + Day Trade rulebook header
// With a server bot the builder always starts from what that bot runs: the copy on this device can be older, and saving it would
// quietly put the bot back on another rule.
let FROM=false; const onServer=()=>{ const A=ACX(), b=A.user&&A.bot; if(!b||!b.strategy) return null; const s=SB.normSpec(b.strategy), c=(b.symbols||[]).filter(k=>['BTC','ETH','SOL','XRP'].includes(k)); return SB.normSpec({...s,coins:c.length?c:s.coins}); };
const start=()=>{ const s=onServer(); FROM=!!s; SP=s||load(); LAST=null; render(); };
const open=()=>{ start(); d.showModal(); };
addEventListener('patronos:bot',()=>{ if(d.open&&!FROM&&onServer()) start(); });
// after the rest of the desk script (onboarding adds the Account button), whatever the injection order
setTimeout(()=>{ if(q('#sbBtn')) return; const acct=q('#obAcctBtn'), tools=q('.top .tools'), b=`<button class="btn" id="sbBtn" title="">${T('Strategi saya','My strategy')}</button>`;
  if(acct) acct.insertAdjacentHTML('beforebegin',b); else if(tools) tools.insertAdjacentHTML('afterbegin',b);
  const rh=q('#pRules>header'); if(rh) rh.insertAdjacentHTML('beforeend',`<button class="chip-s" id="sbBtn2" style="margin-left:auto">${T('Bangun strategi sendiri','Build my own strategy')}</button>`);
  [q('#sbBtn'),q('#sbBtn2')].forEach(x=>x&&(x.onclick=open)); },0);

const tog=(id,on,label)=>`<label class="ob-sw sb-sw"><input type="checkbox" id="${id}" ${on?'checked':''}><span>${label}</span></label>`;
const nIn=(id,v,min,max,step,label,w)=>`<label class="cap sb-n">${label}<input id="${id}" type="number" min="${min}" max="${max}" step="${step}" value="${v}" style="width:${w||70}px"></label>`;
/* What gold's size means in dollars. The stop was about 0.9% away in the middle trade of the XAUUSDT test (0.3% to 2.5%). */
const goldHow=g=>g.mode==='daily'?T('Emas memakai strateginya sendiri: tiap candle 15 menit selesai dan belum ada posisi emas, bot masuk searah gerak harga 3 jam dan 12 jam terakhir, stop 3 ATR, target 1R. Dicek 24 jam. Tes di XAUUSDT 11 bulan dengan $100 x 20: 936 trade, 54% menang, tapi rugi $710 karena biaya trading $1.872. Trade emas tidak memakai jatah batas harian coin.','Gold uses its own strategy: whenever a 15-minute candle closes and no gold position is open, the bot goes the way price moved over the last 3 and 12 hours, stop 3 ATR, target 1R. Checked 24 hours. 11-month XAUUSDT test at $100 x 20: 936 trades, 54% won, but it lost $710 because fees took $1,872. Gold trades do not use up the coins\' daily limit.'):T('Emas memakai strateginya sendiri, bukan blok di atas: searah tren di chart 4 jam, masuk begitu harga menembus titik tertinggi atau terendah 20 candle 2 jam, stop 2 ATR, target 3R. Dicek tiap 5 menit, 24 jam. Tes di XAUUSDT 11 bulan: 69 trade, +36R. Tes 5 tahun di emas PAXG: 257 trade, +48R, dengan 2020 sampai 2022 sedikit rugi. Belum terbukti untung ke depan. Trade emas tidak memakai jatah batas harian coin.','Gold uses its own strategy, not the blocks above: with the trend on the 4-hour chart, it enters as soon as price breaks the high or low of the last 20 two-hour candles, stop 2 ATR, target 3R. Checked every 5 minutes, 24 hours. 11-month XAUUSDT test: 69 trades, +36R. 5-year test on PAXG gold: 257 trades, +48R, with small losses in 2020 to 2022. Future profit is not proven. Gold trades do not use up the coins\' daily limit.');
function goldTxt(g){ const pos=g.marginUsd*g.lev, day=g.mode==='daily', [L,W]=day?[.0075,.005]:[.01,.027], f=v=>'$'+v.toLocaleString('en-US',{maximumFractionDigits:0}); return T(`Posisi ${f(pos)}. Kena stop biasanya rugi sekitar ${f(pos*L)} termasuk biaya, kena target untung sekitar ${f(pos*W)}. Rugi di stop dibatasi 2% modal.`,`Position ${f(pos)}. A stop usually costs about ${f(pos*L)} with fees, a target makes about ${f(pos*W)}. The loss at the stop is capped at 2% of capital.`); }
const B30=s=>s.entry.type==='breakout30';
function render(){ const s=SP, E=s.entry, X=s.exit, A=ACX(), signed=!!A.user, b=A.bot||{};
  d.innerHTML=`<form method="dialog" class="dl sb">
  <div class="ob-hd"><h3 id="sbTitle">${T('Strategi bot saya','My bot strategy')}</h3><input id="sbName" value="${e2(s.name)}" maxlength="60" aria-label="Name" class="sb-name"></div>
  <p class="cap">${T('Susun strategi dari blok di bawah, uji di data Binance, lalu kirim ke bot 24/7. '+(s.size.full&&B30(s)?'Ukuran selalu margin × leverage penuh: rugi di stop tidak dibatasi 2% modal.':'Semua batas risiko tetap berlaku (rugi di stop maksimal '+s.size.maxPct+'% modal).'),'Build your strategy from the blocks below, test it on Binance data, then send it to the 24/7 bot. '+(s.size.full&&B30(s)?'Size is always the full margin × leverage: the loss at the stop is not capped at 2% of capital.':'Every risk cap still applies (loss at the stop never above '+s.size.maxPct+'% of capital).'))}</p>
  <section class="sb-sec"><h4>1 · ${T('Sinyal masuk','Entry signal')}</h4>
   <div class="sb-cards">${Object.entries(SB.ENTRY_TYPES).filter(([k,v])=>!v.hidden||E.type===k).map(([k,v])=>`<label class="sb-card ${E.type===k?'on':''}"><input type="radio" name="sbEntry" value="${k}" ${E.type===k?'checked':''}><b>${v.label}</b><span>${v.note}</span></label>`).join('')}</div>
   <div class="sb-row" id="sbEp">${E.type==='pullback'?nIn('sbFast',E.fast,3,100,1,'Fast EMA')+nIn('sbSlow',E.slow,5,300,1,'Slow EMA'):E.type==='breakout'?nIn('sbLook',E.look,5,300,1,T('Candle ke belakang','Candles back'))+nIn('sbStopA',E.stopAtr,.5,5,.1,'Stop (ATR)'):E.type==='reversal'?nIn('sbLo',E.rsiLo,5,45,1,'RSI oversold')+nIn('sbHi',E.rsiHi,55,95,1,'RSI overbought')+nIn('sbStopA',E.stopAtr,.5,5,.1,'Stop (ATR)'):B30(s)?`<span class="cap">${T('Masuk saat candle 30 menit tutup menembus titik tertinggi atau terendah 20 candle sebelumnya. Stop 3 ATR, target 4R. Filter dan pengaturan keluar tidak dipakai. Tes 4 tahun: sekitar 1,6 trade per hari, 23% menang, +169R setelah biaya, penurunan terdalam 72R. Dengan filter volatilitas: 1,3 trade per hari, +326R, penurunan terdalam 43R.','Enters when a 30-minute candle closes beyond the high or low of the 20 candles before it. Stop 3 ATR, target 4R. Filters and exit settings are not used. 4-year test: about 1.6 trades a day, 23% won, +169R after fees, deepest drop 72R. With the volatility filter: 1.3 trades a day, +326R, deepest drop 43R.')}</span>${tog('sbVol',s.vol.on,T('Hanya saat pasar cukup bergerak (volatilitas di atas rata-rata 4 hari)','Only when the market is lively (volatility above its 4-day average)'))}`:`<span class="cap">${T('Aturan Day Trade bawaan (sweep, CHoCH, gap 50–61.8%).','Built-in Day Trade rules (sweep, CHoCH, 50–61.8% gap).')}</span>`}</div></section>
  <section class="sb-sec" ${B30(s)?'hidden':''}><h4>2 · ${T('Filter','Filters')}</h4>
   <div class="sb-row">${tog('sbReg',s.regime.on,T('Filter tren (diam saat sideways)','Trend filter (sit out sideways markets)'))}${nIn('sbAdx',s.regime.adx,5,50,1,'ADX min (1h)')}${nIn('sbEma',s.regime.ema,20,400,1,'EMA (1h)')}</div>
   <div class="sb-row">${tog('sbMtf',s.mtf.on,T('Searah tren 4H','Only with the 4H trend'))}${nIn('sbEma4',s.mtf.ema,10,200,1,'EMA (4h)')}</div></section>
  <section class="sb-sec" ${B30(s)?'hidden':''}><h4>3 · ${T('Keluar','Exits')}</h4>
   <div class="sb-row">${nIn('sbRR',X.rr,0,20,.5,T('Target akhir (R, 0 = tanpa)','Final target (R, 0 = none)'),80)}</div>
   <div class="sb-row">${tog('sbPart',X.partial.on,T('TP bertahap','Partial take profit'))}${nIn('sbPartPct',X.partial.pct,10,90,5,T('% ditutup','% closed'))}${nIn('sbPartAt',X.partial.at,.3,10,.1,T('di (R)','at (R)'))}${tog('sbBe',X.be,T('lalu SL ke break-even','then stop to break-even'))}</div>
   <div class="sb-row">${tog('sbRun',X.runner.on,T('Runner: di target tutup sebagian, sisanya ikut swing (stop pindah ke break-even)','Runner: close part at the target, let the rest follow swing points (stop to break-even)'))}${nIn('sbRunPct',X.runner.pct,10,90,5,T('% ditutup di target','% closed at target'))}</div>
   <p class="cap">${T('Tes 1 tahun Day Trade 5m: runner 50% +30R vs +17R tanpa runner (London + New York: +44R vs +28R).','1-year test, Day Trade 5m: 50% runner +30R vs +17R without (London + New York: +44R vs +28R).')}</p>
   <div class="sb-row">${tog('sbTrail',X.trail.on,T('Trailing stop untuk sisanya','Trailing stop for the rest'))}${nIn('sbTrailA',X.trail.atr,.5,10,.1,T('jarak (ATR)','distance (ATR)'))}${nIn('sbMaxB',X.maxBars,0,2000,1,T('Tutup setelah N candle (0 = tidak)','Close after N candles (0 = never)'),80)}</div></section>
  <section class="sb-sec" ${B30(s)?'hidden':''}><h4>4 · ${T('Ukuran posisi','Position size')}</h4>
   <div class="sb-row">${tog('sbConf',s.size.conf.on,T('Skor kepercayaan per sinyal','Confidence score per signal'))}${nIn('sbCMin',s.size.conf.min,.25,1,.05,T('sinyal lemah ×','weak signal ×'))}${nIn('sbCMax',s.size.conf.max,1,2,.05,T('sinyal kuat ×','strong signal ×'))}</div>
   <p class="cap">${T('Ukuran dasar ikut Setelan bot (margin × leverage atau risiko %). Skor dari kekuatan tren (ADX), arah 4H, kualitas sinyal dan volume. Tetap tidak bisa melewati 2% modal.','Base size follows Bot settings (margin × leverage or risk %). The score comes from trend strength (ADX), the 4H direction, signal quality and volume. It can never pass 2% of capital.')}</p></section>
  <section class="sb-sec"><h4>5 · ${T('Batas harian dan pasar','Daily limits and market')}</h4>
   <div class="sb-row">${nIn('sbLoss',s.limits.losses,1,20,1,T('Kalah maks/hari','Max losses/day'))}${nIn('sbTrades',s.limits.trades,1,50,1,T('Trade maks/hari','Max trades/day'))}${nIn('sbDayR',s.limits.dayLossR,.5,50,.5,T('Kill switch harian (−R)','Daily kill switch (−R)'))}</div>
   ${s.hours==='sessions'?`<div class="sb-row"><span class="cap">${T('Sesi','Sessions')}</span>${Object.entries(SB.SESSIONS).map(([k,v])=>`<label class="chip-s"><input type="checkbox" class="sbSess" value="${k}" ${s.sessions.includes(k)?'checked':''}> ${v.label}</label>`).join('')}</div>`:''}
   <div class="sb-row"><span class="cap">Coin</span>${['BTC','ETH','SOL','XRP'].map(k=>`<label class="chip-s"><input type="checkbox" class="sbCoin" value="${k}" ${s.coins.includes(k)?'checked':''}> ${k}</label>`).join('')}</div>
   <div class="sb-row"><label class="cap sb-n"${B30(s)?' style="display:none"':''}>Timeframe<select id="sbTf"><option value="1m" ${s.tf==='1m'?'selected':''}>1m · 15m context</option><option value="5m" ${s.tf==='5m'?'selected':''}>5m · 1h context</option><option value="15m" ${s.tf==='15m'?'selected':''}>15m · 1h context</option></select></label>
    <label class="cap sb-n">${T('Jam','Hours')}<select id="sbHours"><option value="ny" ${s.hours==='ny'?'selected':''}>${T('Pembukaan NY saja','NY open only')}</option><option value="any" ${s.hours==='any'?'selected':''}>24h</option><option value="sessions" ${s.hours==='sessions'?'selected':''}>${T('Jam pilihan (sesi)','Chosen hours (sessions)')}</option></select></label>
    <label class="cap sb-n">${T('Arah','Side')}<select id="sbSide"><option value="both" ${s.side==='both'?'selected':''}>Long + short</option><option value="long" ${s.side==='long'?'selected':''}>Long only</option><option value="short" ${s.side==='short'?'selected':''}>Short only</option></select></label></div></section>
  <section class="sb-sec"><h4>${T('Emas (XAUUSDT)','Gold (XAUUSDT)')}</h4>
   <div class="sb-row">${tog('sbGold',s.gold.on,T('Trading emas juga, 24 jam, hanya Futures','Trade gold too, 24 hours, Futures only'))}${nIn('sbGoldM',s.gold.marginUsd,5,100000,5,'Margin ($)',80)}${nIn('sbGoldL',s.gold.lev,1,125,1,'Leverage')}</div>
   <div class="sb-row"><label>${T('Seberapa sering','How often')} <select id="sbGoldMode"><option value="swing"${s.gold.mode==='daily'?'':' selected'}>${T('Jarang: 6 sampai 7 trade per bulan','Rare: 6 to 7 trades a month')}</option><option value="daily"${s.gold.mode==='daily'?' selected':''}>${T('Sering: sekitar 3 trade per hari','Often: about 3 trades a day')}</option></select></label></div>
   <p class="cap" id="sbGoldS">${goldTxt(s.gold)}</p>
   <p class="cap" id="sbGoldH">${goldHow(s.gold)}</p></section>
  <p class="sb-sum" id="sbSum">${e2(SB.describeSpec(s))}</p>
  <section class="sb-sec"><h4>6 · ${T('Uji','Test')}</h4>
   <div class="sb-row"><label class="cap sb-n">${T('Data','Data')}<select id="sbDays"><option value="30">30 ${T('hari','days')}</option><option value="90" selected>90 ${T('hari','days')}</option><option value="180">180 ${T('hari','days')}</option></select></label>
    <button type="button" class="btn" id="sbRun">${T('Backtest vs Day Trade','Backtest vs Day Trade')}</button></div>
   <div id="sbRes" class="sb-res">${LAST?resHtml(LAST):`<p class="cap">${T('Belum diuji. Hasil masa lalu tidak menjamin hasil ke depan.','Not tested yet. Past results do not promise future ones.')}</p>`}</div></section>
  <section class="sb-sec"><h4>7 · ${T('Jalankan','Run it')}</h4>
   ${signed?`<p class="cap">${T('Bot server 24/7','24/7 server bot')}: <b>${b.enabled?T('ON','On'):T('OFF','Off')}</b> · ${b.strategy?T('memakai','running')+' “'+e2(b.strategy.name||'')+'”':T('memakai Day Trade bawaan','running the built-in Day Trade')}</p>
   <div class="sb-row">${tog('sbBin',!!b.binance,T('Kirim trade bot ke akun Binance saya','Send the bot\'s trades to my Binance account'))}${tog('sbSpot',SP.spot,T('Beli juga di Spot (tanpa leverage, tidak pernah short)','Also buy on Spot (no leverage, never short)'))}</div>
   <p class="cap">${window.__bxLive?T('Order bot dikirim ke Binance dengan uang asli.','The bot\'s orders go to Binance with real money.'):T('Order bot dikirim ke Binance Demo (uang latihan), bukan uang asli.','The bot\'s orders go to Binance Demo (practice money), not real money.')}</p>
   <div class="sb-row" id="sbTg"><span class="cap">Telegram: <b id="sbTgSt">${b.telegram_chat?T('terhubung','connected'):T('belum terhubung','not connected')}</b></span>
    ${b.telegram_chat?`<button type="button" class="chip-s" id="sbTgTest">${T('Kirim tes','Send a test')}</button><button type="button" class="chip-s" id="sbTgRep">${T('Kirim laporan minggu ini','Send this week\'s report')}</button><button type="button" class="chip-s" id="sbTgOff">${T('Putuskan','Disconnect')}</button>`:`<button type="button" class="chip-s" id="sbTgGo">${T('Hubungkan Telegram','Connect Telegram')}</button><button type="button" class="chip-s" id="sbTgChk" hidden>${T('Sudah tekan Start','I pressed Start')}</button>`}
    ${tog('sbWeekly',b.weekly_report!==false,T('Laporan mingguan (Senin 08:00 WIB)','Weekly report (Mondays 08:00 WIB)'))}</div>`
   :`<p class="cap">${T('Masuk akun dulu (tombol Akun) untuk menjalankan strategi di bot 24/7, Telegram dan Binance. Tanpa akun, strategi tetap tersimpan di perangkat ini untuk diuji.','Sign in first (Account button) to run the strategy on the 24/7 bot, Telegram and Binance. Without an account it is still saved on this device for testing.')}</p>`}
   <div id="sbWeek" class="sb-week"></div></section>
  <p class="cap ob-msg" id="sbMsg"></p>
  <div class="act"><button type="button" class="btn" id="sbReset">${T('Kembali ke Day Trade','Reset to Day Trade')}</button><button type="button" class="btn" id="sbSaveL" ${signed&&b.strategy?'hidden':''}>${T('Simpan','Save')}</button>${signed?`<button type="button" class="btn amber" id="sbSaveB">${T('Simpan dan pakai di bot 24/7','Save and run on the 24/7 bot')}</button>`:''}<button class="btn" value="ok">${T('Tutup','Close')}</button></div></form>`;
  wire(); week(); }

function read(){ const v=id=>q('#'+id), n=(id,dv)=>v(id)?+v(id).value:dv, c=(id,dv)=>v(id)?v(id).checked:dv, s=SP;
  const type=(q('input[name=sbEntry]:checked')||{}).value||s.entry.type;
  return SB.normSpec({ name:v('sbName').value.trim()||s.name,
    entry:{...s.entry,type,fast:n('sbFast',s.entry.fast),slow:n('sbSlow',s.entry.slow),look:n('sbLook',s.entry.look),rsiLo:n('sbLo',s.entry.rsiLo),rsiHi:n('sbHi',s.entry.rsiHi),stopAtr:n('sbStopA',s.entry.stopAtr)},
    tf:v('sbTf').value, hours:v('sbHours').value, sessions:q('.sbSess')?qa('.sbSess:checked').map(x=>x.value):(s.sessions.length||v('sbHours').value!=='sessions'?s.sessions:['london','newyork']), custom:s.custom, btc:s.btc, side:v('sbSide').value, spot:c('sbSpot',s.spot), spotUsd:s.spotUsd, fut:s.fut, gold:{on:c('sbGold',s.gold.on),marginUsd:n('sbGoldM',s.gold.marginUsd),lev:n('sbGoldL',s.gold.lev),mode:v('sbGoldMode').value}, coins:qa('.sbCoin:checked').map(x=>x.value),
    regime:{on:c('sbReg'),adx:n('sbAdx'),ema:n('sbEma')}, mtf:{on:c('sbMtf'),ema:n('sbEma4')}, vol:{on:c('sbVol',s.vol.on)},
    exit:{rr:n('sbRR'),partial:{on:c('sbPart'),pct:n('sbPartPct'),at:n('sbPartAt')},be:c('sbBe'),trail:{on:c('sbTrail'),atr:n('sbTrailA')},legBe:s.exit.legBe,maxBars:n('sbMaxB'),runner:{on:c('sbRun'),pct:n('sbRunPct')}},
    size:{conf:{on:c('sbConf'),min:n('sbCMin'),max:n('sbCMax')},full:s.size.full,maxPct:s.size.maxPct}, limits:{losses:n('sbLoss'),trades:n('sbTrades'),dayLossR:n('sbDayR'),beFree:s.limits.beFree} }); }
const msg=(t,bad)=>{ const m=q('#sbMsg'); if(m){ m.textContent=t; m.classList.toggle('bad',!!bad); } };

function wire(){
  d.querySelectorAll('input,select').forEach(el=>el.addEventListener('change',()=>{ const typeChanged=el.name==='sbEntry'||el.id==='sbHours', was=SP; SP=read(); if(typeChanged){ if(Object.values(SB.ENTRY_TYPES).some(v=>v.label===was.name)) SP.name=SB.ENTRY_TYPES[SP.entry.type].label; LAST=null; render(); return; } q('#sbSum').textContent=SB.describeSpec(SP); q('#sbGoldS').textContent=goldTxt(SP.gold); q('#sbGoldH').textContent=goldHow(SP.gold); }));
  q('#sbReset').onclick=()=>{ SP=SB.normSpec({...SB.DEFAULT_SPEC,coins:SP.coins,spot:SP.spot,spotUsd:SP.spotUsd,fut:SP.fut,gold:SP.gold}); LAST=null; render(); msg(T('Kembali ke bawaan. Tekan Simpan untuk menyimpan.','Back to the default. Press Save to keep it.')); };
  q('#sbSaveL').onclick=()=>{ SP=read(); save(SP); msg(T('Tersimpan di perangkat ini.','Saved on this device.')); };
  const sb=q('#sbSaveB'); if(sb) sb.onclick=async()=>{ SP=read(); sb.disabled=true;
    try{ const A=ACX(), now=FROM?null:await A.sb.from('bot_config').select('strategy').maybeSingle(); // opened before the server bot was read: never save over a strategy that was not shown
      if(now&&now.error) throw new Error(now.error.message); if(now&&now.data&&now.data.strategy){ await OBA().reload(); start(); msg(T('Ini strategi yang sedang dipakai bot. Ubah lalu simpan lagi.','This is the strategy the bot runs now. Change it, then save again.')); return; }
      const code=(A.bot&&A.bot.telegram_code)||rndCode(); await OBA().save({strategy:SP,symbols:SP.coins,any_hour:SP.hours!=='ny',telegram_code:code,weekly_report:q('#sbWeekly')?q('#sbWeekly').checked:true,binance:q('#sbBin')?q('#sbBin').checked:false}); save(SP); FROM=true;
      render(); msg(T('Tersimpan. Bot 24/7 memakai strategi ini mulai cek berikutnya (maks. 5 menit). Nyalakan bot di Akun kalau masih OFF.','Saved. The 24/7 bot uses this strategy from its next check (within 5 minutes). Turn the bot on in Account if it is off.')); }
    catch(e){ msg(String(e.message||e),1); } finally{ sb.disabled=false; } };
  const run=q('#sbRun'); run.onclick=async()=>{ SP=read(); run.disabled=true; run.textContent=T('Memuat data Binance…','Loading Binance data…');
    try{ LAST=await backtest(SP,+q('#sbDays').value); q('#sbRes').innerHTML=resHtml(LAST); }catch(e){ q('#sbRes').innerHTML=`<p class="cap bad">${T('Gagal memuat data: ','Could not load data: ')}${e2(e.message||e)}</p>`; }
    finally{ run.disabled=false; run.textContent=T('Backtest vs Day Trade','Backtest vs Day Trade'); } };
  tgWire(); }

/* ---------- backtest: this strategy vs the built-in Day Trade, same coins, same candles ---------- */
async function candles(sym,tf,days){ const ms=SB.TF_MS[tf]||3e5, need=Math.round(days*864e5/ms)+(tf==='1h'||tf==='15m'?260:160);
  if(!onHost()&&feed!=='live'){ const a=(M[sym]&&M[sym].data[tf])||[]; return a.slice(-need); }
  let out=[], end=null; while(out.length<need){ const k=await fetchK(sym,tf,1000,end); if(!k.length) break; out=k.concat(out); end=k[0].t-1; if(k.length<900) break; await new Promise(r=>setTimeout(r,60)); }
  return out.slice(-need); }
async function backtest(spec,days){ if(spec.tf==='1m') days=Math.min(days,14); // 1m history is heavy to download
  const base=SB.normSpec({...SB.DEFAULT_SPEC,regime:{on:false},mtf:{on:false},exit:{rr:4,partial:{on:false},be:false,trail:{on:false},legBe:true},size:{conf:{on:false}},hours:'ny'});
  const mine=[], ref=[], per={}; let sample=false;
  for(const s of spec.coins){ const [cs,cr,h,h1]=await Promise.all([candles(s,spec.tf,days),spec.tf==='5m'?null:candles(s,'5m',days),candles(s,SB.ctxTf(spec.tf),days),spec.tf==='1m'?candles(s,'1h',days):null]);
    if(cs.length<400){ sample=true; continue; } await new Promise(r=>setTimeout(r,20));
    const a=SB.backtestSpec(cs,h,spec,{riskUsd:100}).map(t=>({...t,sym:s})), b=SB.backtestSpec(cr||cs,h1||h,base,{riskUsd:100}).map(t=>({...t,sym:s}));
    mine.push(...a); ref.push(...b); per[s]=SB.summarize(a); }
  return {days,mine:SB.summarize(mine),ref:SB.summarize(ref),per,trades:mine.sort((x,y)=>y.t-x.t).slice(0,30),sample,spec:spec.name}; }
function resHtml(r){ const row=(l,s)=>`<tr><td>${l}</td><td>${s.n}</td><td>${s.n?(s.win*100).toFixed(0)+'%':'—'}</td><td class="${s.R>=0?'up':'dn'}">${s.n?fx(s.R)+'R':'—'}</td><td>${s.n?fx(s.avgR,3):'—'}</td><td>${s.n?s.maxDD.toFixed(2)+'R':'—'}</td><td>${s.n?(s.pf===Infinity?'∞':s.pf):'—'}</td></tr>`;
  const verdict=r.mine.n<30?T(`Baru ${r.mine.n} trade: terlalu sedikit untuk menilai. Uji lebih lama atau tunggu hasil paper.`,`Only ${r.mine.n} trades: too few to judge. Test a longer period or wait for paper results.`)
    :r.mine.R>r.ref.R?T('Lebih baik dari Day Trade bawaan pada periode ini.','Better than the built-in Day Trade over this period.'):T('Belum lebih baik dari Day Trade bawaan pada periode ini.','Not better than the built-in Day Trade over this period.');
  return `<div class="ob-tbl"><table><thead><tr><th>${r.days} ${T('hari','days')}</th><th>Trades</th><th>Win</th><th>Total R</th><th>Avg R</th><th>Max DD</th><th>PF</th></tr></thead><tbody>
   ${row('<b>'+e2(r.spec)+'</b>',r.mine)}${row(T('Day Trade bawaan','Built-in Day Trade'),r.ref)}${Object.entries(r.per).map(([k,s])=>row('&nbsp;&nbsp;'+k,s)).join('')}</tbody></table></div>
   <p class="cap">${verdict} ${r.sample?T('(Sebagian coin memakai data contoh.)','(Some coins used sample data.)'):''} ${T('Biaya sudah dihitung (0,07%, breakout 30 menit 0,10%). Uji walk-forward 1 tahun (Des 2026): belum ada kombinasi yang untung di luar sampel, jadi tetap di paper/demo.','Fees included (0.07%, 30m breakout 0.10%). 1-year walk-forward test (Dec 2026): no combination made money out of sample yet, so stay on paper/demo.')}</p>`; }

/* ---------- weekly report (server bot trades) ---------- */
function week(){ const el=q('#sbWeek'); if(!el) return; const A=ACX(); const tr=(A.trades||[]).map(x=>({t:Date.parse(x.closed_at),R:+x.r,pnl:+x.pnl,sym:x.symbol}));
  if(!A.user){ el.innerHTML=''; return; }
  const bx=A.bot&&A.bot.binance&&window.__demoClosed?window.__demoClosed():null;
  if(bx){ const l=bx.filter(x=>x.t>Date.now()-7*864e5), sum=l.reduce((a,x)=>a+x.pnl,0); el.innerHTML=`<h4>${T('7 hari terakhir di Binance, sesudah biaya','Last 7 days on Binance, after fees')}</h4><p>${l.length?`${l.length} ${T('trade','trades')}, ${l.filter(x=>x.pnl>0).length} ${T('untung','won')}, ${T('hasil','result')} <b class="${sum>=0?'up':'dn'}">${sgn(sum)}</b>`:T('Belum ada trade yang ditutup.','No closed trades yet.')}</p>`; return; }
  el.innerHTML=`<h4>${T('Laporan 7 hari terakhir (simulasi)','Last 7 days (simulation)')}</h4><pre>${e2(SB.weeklyText(tr,Date.now(),'Patronos'))}</pre>`; }

/* ---------- Telegram: link the chat with a one-time code ---------- */
const rndCode=()=>{ const a=new Uint8Array(9); crypto.getRandomValues(a); return [...a].map(x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join(''); };
async function fn(action){ const A=ACX(); if(!A.sb) throw new Error(T('Masuk akun dulu.','Sign in first.'));
  const {data,error}=await A.sb.functions.invoke('bot-report',{body:{action}}); if(error){ let m=error.message; try{ const j=await error.context.json(); m=j.error||m; }catch(e){} throw new Error(m); } return data; }
function tgWire(){ const go=q('#sbTgGo'), chk=q('#sbTgChk');
  if(go) go.onclick=async()=>{ go.disabled=true; try{ const A=ACX(); let code=A.bot&&A.bot.telegram_code; if(!code){ code=rndCode(); await OBA().save({telegram_code:code}); }
      const st=await fn('status'); if(!st.telegram||!st.bot) throw new Error(st.error||T('Telegram belum disiapkan di server.','Telegram is not set up on the server yet.'));
      window.open(`https://t.me/${st.bot}?start=${code}`,'_blank','noopener'); chk.hidden=false; msg(T('Di Telegram tekan Start, lalu kembali dan tekan "Sudah tekan Start".','In Telegram press Start, then come back and press "I pressed Start".')); }
    catch(e){ msg(String(e.message||e),1); } finally{ go.disabled=false; } };
  if(chk) chk.onclick=async()=>{ try{ const r=await fn('link'); if(r.linked){ await OBA().save({}); render(); msg(T('Telegram terhubung.','Telegram connected.')); } }catch(e){ msg(String(e.message||e),1); } };
  const t=q('#sbTgTest'); if(t) t.onclick=async()=>{ try{ const r=await fn('test'); msg(r.sent?T('Pesan tes terkirim.','Test message sent.'):T('Gagal mengirim.','Could not send.'),!r.sent); }catch(e){ msg(String(e.message||e),1); } };
  const rp=q('#sbTgRep'); if(rp) rp.onclick=async()=>{ try{ const r=await fn('report'); msg(r.sent?T('Laporan terkirim ke Telegram.','Report sent to Telegram.'):T('Gagal mengirim.','Could not send.'),!r.sent); }catch(e){ msg(String(e.message||e),1); } };
  const off=q('#sbTgOff'); if(off) off.onclick=async()=>{ try{ await fn('unlink'); await OBA().save({}); render(); }catch(e){ msg(String(e.message||e),1); } }; }

/* ---------- the two ready-made bots, as two buttons in the Strategy settings panel ----------
   Shows what the server really runs. A tap saves to the server bot; open positions keep their stop and target.
   With a server bot the panel shows only these buttons and the server switch (class sb-srv): the Day Trade text, scan hours, timeframes
   and "take half" belong to the bot inside the app, which Autopilot in the top bar still switches. */
let pick={busy:'',msg:'',bad:false}; const pickOf=b=>b&&b.strategy?SB.presetOf(b.strategy):null;
function pickPaint(){ const x=q('[data-botpick]'); if(!x) return; const A=ACX(), b=A.user&&A.bot, on=pickOf(b), w=nyLocal(570)+'–'+nyLocal(690);
  x.closest('section').classList.toggle('sb-srv',!!b); x.hidden=!b; if(!b) return;
  const card=(id,name,when,trades,pct)=>{ const me=on===id; return `<button type="button" data-bot="${id}" aria-pressed="${me}" ${pick.busy?'disabled':''}><span class="bp-h"><b>${name}</b><i>${pick.busy===id?T('Menyimpan…','Saving…'):me?(b.enabled?T('Dipakai','In use'):T('Dipilih','Chosen')):T('Pilih','Choose')}</i></span><span>${when}</span><span>${trades}</span><span>${T(`Rugi di stop maksimal ${pct}% saldo per trade`,`Loses at most ${pct}% of the balance at the stop`)}</span></button>`; };
  const h=`<div class="bp-g">${card('ny',T('Bot 1 · Pembukaan New York','Bot 1 · New York open'),T(`Senin sampai Jumat, ${w} waktu kamu`,`Monday to Friday, ${w} your time`),T('Sekitar 4 trade per minggu','About 4 trades a week'),SB.PRESETS.ny.maxPct)}${card('any',T('Bot 2 · 24 jam','Bot 2 · 24 hours'),T('Setiap hari, kapan saja','Every day, at any hour'),T('Sekitar 9 trade per minggu','About 9 trades a week'),SB.PRESETS.any.maxPct)}</div>
    ${on?'':`<p class="cap">${T('Sekarang bot memakai strategi lain','The bot now runs another strategy')}${b.strategy&&b.strategy.name?': '+e2(b.strategy.name):''}.</p>`}<p class="cap${pick.bad?' bad':''}" role="status">${e2(pick.msg)}</p>`;
  if(x._h!==h){ const f=x.contains(document.activeElement)&&document.activeElement.dataset.bot; x._h=h; x.innerHTML=h; if(f){ const n=x.querySelector(`[data-bot="${f}"]`); if(n) n.focus({preventScroll:true}); } } }
async function pickBot(id){ const b=ACX().bot; if(!b||pick.busy||!SB.PRESETS[id]||pickOf(b)===id) return; pick={busy:id,msg:'',bad:false}; pickPaint();
  try{ const s=SB.applyPreset(b.strategy||SP,id); await OBA().save({strategy:s,any_hour:id==='any'}); SP=s; save(s);
    pick={busy:'',bad:false,msg:T('Tersimpan. Berlaku mulai cek bot berikutnya, paling lama 5 menit. Posisi yang terbuka tetap berjalan dengan SL dan TP-nya.','Saved. Used from the bot\'s next check, within 5 minutes. Open positions keep their SL and TP.')}; }
  catch(e){ pick={busy:'',bad:true,msg:T('Belum tersimpan: ','Not saved: ')+String(e&&e.message||e)}; } pickPaint(); }
document.addEventListener('click',e=>{ const t=e.target.closest&&e.target.closest('[data-bot]'); if(t) pickBot(t.dataset.bot); });
addEventListener('patronos:bot',pickPaint); setInterval(()=>{ if(!document.hidden) pickPaint(); },3000); setTimeout(pickPaint,0);
})();
