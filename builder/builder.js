/* Strategy builder: James's own bot strategy, built from blocks, backtested on Binance data and sent to the 24/7 server bot.
   Runs inside the desk script (after the onboarding code), so it can use $, toast, fetchK, M, SYMS and window.__obAcct.
   The engine (SB) is bot/spec.mjs, the exact file the server bot runs. */
(function strategyBuilder(){ const q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)];
const T=(id,en)=>window.__obT?window.__obT(id,en):en, OBA=()=>window.__obAcct||null, ACX=()=>{ const o=OBA(); return o?o.get()||{}:{}; };
const KEY='patronos.strategy.v1';
const load=()=>{ try{ return SB.normSpec(JSON.parse(localStorage.getItem(KEY))||SB.DEFAULT_SPEC); }catch(e){ return SB.normSpec(SB.DEFAULT_SPEC); } };
const save=s=>{ try{ localStorage.setItem(KEY,JSON.stringify(s)); }catch(e){} };
const e2=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let SP=load(), LAST=null;

const d=document.createElement('dialog'); d.id='dlgSB'; d.className='wide'; d.setAttribute('aria-labelledby','sbTitle'); document.body.appendChild(d);
// entry points: top bar + Day Trade rulebook header
// With a server bot the builder always starts from what that bot runs: the copy on this device can be older, and saving it would
// quietly put the bot back on another rule.
let FROM=false; const onServer=()=>{ const A=ACX(), b=A.user&&A.bot; if(!b||!b.strategy) return null; const s=SB.normSpec(b.strategy), c=['BTC','ETH','SOL','XRP'].filter(k=>(b.symbols||[]).includes(k)); return SB.normSpec({...s,coins:c.length?c:s.coins}); };
const start=()=>{ const s=onServer(); FROM=!!s; SP=s||load(); const b=ACX().bot||{}; BX=!!b.binance; WK=b.weekly_report!==false; LAST=null; render(); };
const open=()=>{ OPEN={}; start(); d.showModal(); d.scrollTop=0; };
addEventListener('patronos:bot',()=>{ if(d.open&&!FROM&&onServer()) start(); });
// after the rest of the desk script (onboarding adds the Account button), whatever the injection order
setTimeout(()=>{ if(q('#sbBtn')) return; const acct=q('#obAcctBtn'), tools=q('.top .tools'), b=`<button class="btn" id="sbBtn" title="">${T('Strategi saya','My strategy')}</button>`;
  if(acct) acct.insertAdjacentHTML('beforebegin',b); else if(tools) tools.insertAdjacentHTML('afterbegin',b);
  const rh=q('#pRules>header'); if(rh) rh.insertAdjacentHTML('beforeend',`<button class="chip-s" id="sbBtn2" style="margin-left:auto">${T('Lihat dan ubah strategi','View and edit strategy')}</button>`);
  [q('#sbBtn'),q('#sbBtn2')].forEach(x=>x&&(x.onclick=open)); },0);

const tog=(id,on,label,sub)=>`<label class="ob-sw sb-sw"><input type="checkbox" id="${id}" ${on?'checked':''}><span>${label}${sub?`<small>${sub}</small>`:''}</span></label>`;
const nIn=(id,v,min,max,step,label,w)=>`<label class="cap sb-n">${label}<input id="${id}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${v}" style="width:${w||70}px"></label>`;
/* What gold's size means in dollars. The stop was about 0.9% away in the middle trade of the XAUUSDT test (0.3% to 2.5%). */
const goldHow=g=>g.mode==='daily'?T('Tes 11 bulan dengan $100 × 20: 936 trade, 54% menang, tapi rugi $710 karena biaya trading $1.872. Tiap candle 15 menit selesai, bot masuk searah gerak harga 3 jam dan 12 jam terakhir.','11-month test at $100 × 20: 936 trades, 54% won, but it lost $710 because fees took $1,872. At each 15-minute close the bot goes the way price moved over the last 3 and 12 hours.'):T('Tes 11 bulan dengan $100 × 20: 69 trade, untung $746. Belum terbukti untung ke depan. Bot masuk searah tren 4 jam saat harga menembus titik tertinggi atau terendah 20 candle 2 jam.','11-month test at $100 × 20: 69 trades, made $746. Future profit is not proven. The bot goes with the 4-hour trend when price breaks the high or low of the last 20 two-hour candles.');
function goldTxt(g){ const pos=g.marginUsd*g.lev, day=g.mode==='daily', [L,W]=day?[.0075,.005]:[.01,.027], f=v=>'$'+v.toLocaleString('en-US',{maximumFractionDigits:0}); return T(`Posisi ${f(pos)}. Kena stop biasanya rugi sekitar ${f(pos*L)} termasuk biaya, kena target untung sekitar ${f(pos*W)}.`,`Position ${f(pos)}. A stop usually costs about ${f(pos*L)} with fees, a target makes about ${f(pos*W)}.`); }
const B30=s=>s.entry.type==='breakout30', ALL=['BTC','ETH','SOL','XRP'];
/* The other entry signals, with what the long tests said (research/more-trades-results.md and walkforward-results.md). */
const OLD={daytrade:()=>[T('Mengambil likuiditas, berbalik arah, lalu masuk di gap. Target 4 kali jarak stop.','Sweeps liquidity, turns around, then enters at the gap. Target 4 times the stop distance.'),T('Rugi di setiap tahun dalam tes 4 tahun','Lost money in every year of the 4-year test')],
  pullback:()=>[T('Saat tren naik, harga turun ke EMA cepat lalu tutup lagi di atasnya. Kebalikannya untuk short.','In an uptrend, price dips to the fast EMA and closes back above it. Mirror for shorts.'),T('Rugi tanpa filter dalam tes 1 tahun','Lost money without filters in the 1-year test')],
  breakout:()=>[T('Harga tutup di luar batas N candle terakhir, di candle pendek.','Price closes beyond the last N candles, on short candles.'),T('Rugi dalam tes 1 tahun','Lost money in the 1-year test')],
  reversal:()=>[T('RSI keluar dari area jenuh jual (long) atau jenuh beli (short).','RSI leaves oversold (long) or overbought (short).'),T('Belum lolos tes panjang','Has not passed a long test')]};
const label=k=>k==='breakout30'?'Patronos Breakout':SB.ENTRY_TYPES[k].label;
/* The name follows the settings, so it never says "24h" for a bot that trades other hours. A name typed by hand stays. */
const P2=()=>Object.values(SB.PRESETS).map(p=>p.name);
const autoName=s=>{ const id=SB.presetOf(s); return id?SB.PRESETS[id].name:B30(s)?'Patronos Breakout · '+T('diubah','edited'):SB.ENTRY_TYPES[s.entry.type].label; };
const isAuto=n=>P2().includes(n)||Object.values(SB.ENTRY_TYPES).some(v=>v.label===n)||/^Patronos Breakout · (diubah|edited)$/.test(n);
const botName=s=>{ const id=SB.presetOf(s); return id==='ny'?T('Bot 1 · Pembukaan New York','Bot 1 · New York open'):id==='any'?T('Bot 2 · 24 jam','Bot 2 · 24 hours'):s.name; };
/* what is on screen but not saved yet */
let BX=false, WK=true, OPEN={}; const snap=(s,bx,wk)=>JSON.stringify([s,!!bx,!!wk]);
const dirty=()=>{ const A=ACX(), b=A.user&&A.bot, s=onServer(); return !s||snap(SP,BX,WK)!==snap(s,b.binance,b.weekly_report!==false); };
const base=()=>{ const B=window.__srvBot&&window.__srvBot(), b=ACX().bot; return (B&&B.wallet)||(b&&+b.capital)||10000; };
const sec=(id,title,right,body)=>`<details class="sb-sec sb-more" data-o="${id}" ${OPEN[id]?'open':''}><summary><b>${title}</b><span id="sbR-${id}">${right||''}</span></summary><div class="sb-in">${body}</div></details>`;
const goldR=g=>g.on?T('Menyala','On'):T('Mati','Off');
const limR=l=>T(`${l.losses} rugi atau ${l.trades} trade`,`${l.losses} losses or ${l.trades} trades`);
/* What the four-year test gave for exactly these settings (builder/grid.json, made by research/settings-grid.mjs), or null when that was not tested:
   other coins, other hours, fewer positions, or another size than $100 x 125. */
function testOf(s,b){ s=SB.normSpec(s); b=b||{}; const L=s.limits, k=s.brk; if(!B30(s)||s.size.usd||s.coins.length!==4||s.size.full||L.maxOpen!==4||L.losses<10||L.trades<20||L.dayLossR<20||(b.leverage&&(+b.margin_usd||0)*b.leverage!==12500)) return null;
  const g=SB_GRID[[k.look,k.stopAtr,k.rr,s.size.maxPct,s.hours,s.side,s.vol.on?1:0].join('|')]; return g?{pct:g[0],lo:g[1],hi:g[2],dd:g[3],years:g[4],week:g[5]}:null; }
window.__sbTest=testOf;
/* The same for "$200 a trade" on one coin (builder/grid-fixed.json, made by research/fixed-grid.mjs), in dollars from $5,000. */
function testFix(s){ s=SB.normSpec(s); const k=s.brk; if(s.size.usd!==200||s.coins.length!==1||s.side!=='both'||!s.vol.on||s.limits.losses!==3||s.limits.trades<20||s.limits.dayLossR<20) return null;
  const g=SB_FIXED[[k.look,k.stopAtr,k.rr,s.hours,s.coins[0]].join('|')]; return g?{usd:g[0],dd:g[1],years:g[2],week:g[3],run:g[4],starts:g[5],bad:g[6],bust:!!g[7]}:null; }
const dUsd=v=>(v<0?'−$':'+$')+Math.abs(v).toLocaleString('en-US'), fixRes=t=>t.bust?T('saldo $5,000 habis','the $5,000 balance was used up'):dUsd(t.usd);
let PRE=null; // what $200 a trade replaced, so a tap on a percent puts it back
const tPct=v=>(v<0?'−':'+')+Math.abs(v)+'%', tUsd=t=>(t.pct<0?'−$':'+$')+Math.abs(t.pct*50).toLocaleString('en-US'), tCls=v=>v<0?'dn':'up';
/* The rule's own settings as buttons: [id, name, value now, [[value, button, what it means]]]. */
function sets(){ const s=SP, W=window.__srvBot&&window.__srvBot(s), usdAt=p=>W&&W.wallet>0?' '+usd(W.wallet*p/100,0):'', n=s.coins.length, h=k=>k/2;
  return [
  ['hours',T('Jam','Hours'),s.hours,[['any',T('24 jam','24 hours'),T('Mencari sinyal kapan saja, setiap hari.','Looks for signals at any hour, every day.')],['ny','New York',T(`Hanya saat pembukaan New York, ${nyLocal(570)} sampai ${nyLocal(690)} waktu kamu, Senin sampai Jumat.`,`Only at the New York open, ${nyLocal(570)} to ${nyLocal(690)} your time, Monday to Friday.`)],['sessions',T('Pilih sesi','Sessions'),T('Hanya di sesi yang kamu centang di bawah ini.','Only in the sessions you tick below.')]]],
  ['side',T('Arah','Direction'),s.side,[['both',T('Dua arah','Both'),T('Long saat harga menembus ke atas, short saat menembus ke bawah.','Long when price breaks up, short when it breaks down.')],['long','Long',T('Hanya ikut saat harga naik. Sinyal short dilewati.','Only trades up-moves. Short signals are skipped.')],['short','Short',T('Hanya ikut saat harga turun. Sinyal long dilewati.','Only trades down-moves. Long signals are skipped.')]]],
  ['vol',T('Pasar sepi','Quiet market'),s.vol.on?'1':'0',[['1',T('Lewati','Skip'),T('Bot hanya masuk saat harga bergerak lebih besar dari biasanya.','The bot only enters while price moves more than usual.')],['0',T('Tetap ikut','Trade it'),T('Bot masuk juga saat pasar sepi. Trade lebih banyak, tetapi biaya ikut naik.','The bot also enters in quiet markets. More trades, but more fees too.')]]],
  ['look',T('Batas yang ditembus','Range to break'),s.brk.look,[10,20,40].map(k=>[k,k+' candle',T(`Masuk saat harga menembus titik tertinggi atau terendah ${h(k)} jam terakhir.`,`Enters when price breaks the high or low of the last ${h(k)} hours.`)])],
  ['stopAtr',T('Jarak stop','Stop distance'),s.brk.stopAtr,[[2,T('Dekat','Near')],[2.5,T('Agak dekat','Nearer')],[3,T('Sedang','Medium')],[4,T('Jauh','Far')]].map(([k,l])=>[k,l,T(`Stop ${k} kali gerak rata-rata satu candle 30 menit.`,`Stop at ${k} times the average move of a 30-minute candle.`)+(k===2?T(' Lebih cepat kena stop.',' Hit sooner.'):k===4?T(' Harga diberi ruang lebih, tetapi target juga lebih jauh.',' More room for price, but the target is further away too.'):'')])],
  ['rr',T('Target untung','Profit target'),s.brk.rr,[2,3,4,5].map(k=>[k,k+'×',T(`Untung ${k} kali dari rugi di stop. Sebelum biaya, impas kalau menang 1 dari ${k+1} trade.`,`Wins ${k} times the loss at the stop. Before fees, breaks even when 1 in ${k+1} trades wins.`)])],
  ['cap',T('Rugi maksimal per trade','Most lost per trade'),s.size.usd?'$'+s.size.usd:s.size.maxPct,[...[.5,1,2].map(k=>[k,k+'%',T(`Kalau kena stop, rugi paling banyak${usdAt(k)} (${k}% saldo Futures). Posisi dikecilkan supaya pas.`,`At the stop you lose at most${usdAt(k)} (${k}% of the Futures balance). The position is made smaller to fit.`)+(k===2?T(' Dua kali rugi sehari sudah menghentikan bot sampai besok.',' Two losses in a day already stop the bot until tomorrow.'):'')]),['$200','$200',T('Setiap kena stop rugi $200, untuk 1 coin dan 1 posisi saja. Bot berhenti sampai besok setelah 3 kali rugi. Beli di Spot dimatikan. Hanya untuk Binance Demo.','Every stop costs $200, on 1 coin and with 1 position only. The bot stops until tomorrow after 3 losses. Spot buying is switched off. Binance Demo only.')]]],
  ...(s.size.usd?[['coin','Coin',n===1?s.coins[0]:'',ALL.map(c=>{ const t=testFix({...s,coins:[c]}); return [c,c,t?T(`Tes 4 tahun ${c}: ${fixRes(t)}.`,`4-year test of ${c}: ${fixRes(t)}.`):T(`Bot hanya trading ${c}.`,`The bot only trades ${c}.`)]; })]]:[]),
  ...(n>1&&!s.size.usd?[['open',T('Posisi bersamaan','Open at the same time'),Math.min(s.limits.maxOpen,n),Array.from({length:n},(_,i)=>i+1).map(k=>[k,k,k===n?T(`Semua ${n} coin boleh punya posisi bersamaan, satu per coin.`,`All ${n} coins can have a position at the same time, one each.`):T(`Paling banyak ${k} posisi. Coin lain menunggu sampai ada yang tutup.`,`At most ${k} open. The other coins wait until one closes.`)])]]:[]) ]; }
const setHtml=()=>sets().map(([id,name,v,o])=>{ const on=o.find(x=>String(x[0])===String(v)); return `<div class="sb-set"><b id="sbL-${id}">${name}</b><div class="seg" role="group" aria-labelledby="sbL-${id}" data-set="${id}">${o.map(x=>`<button type="button" data-v="${x[0]}" aria-pressed="${x===on}">${x[1]}</button>`).join('')}</div><p class="cap" id="sbX-${id}" aria-live="polite">${on?on[2]:T('Nilai sekarang: ','Value now: ')+e2(v)}</p></div>`; }).join('');
function setTo(id,v){ const s=SP, P={hours:()=>({hours:v,sessions:s.sessions.length||v!=='sessions'?s.sessions:['london','newyork']}),side:()=>({side:v}),vol:()=>({vol:{on:v==='1'}}),coin:()=>({coins:[v]}),cap:()=>{ if(v==='$200'){ if(s.size.usd) return {}; PRE={coins:s.coins,limits:s.limits,spot:s.spot}; return {size:{...s.size,full:false,usd:200},limits:{...s.limits,losses:3,trades:Math.max(20,s.limits.trades),dayLossR:50,beFree:true},spot:false,coins:s.coins.length===1?s.coins:['SOL']}; }
    return {size:{...s.size,full:false,usd:0,maxPct:+v},...(s.size.usd?PRE||{coins:ALL,limits:SB.applyPreset(s,'any').limits}:{})}; },open:()=>({limits:{...s.limits,maxOpen:+v>=s.coins.length?4:+v}})}[id];
  const auto=isAuto(s.name); SP=SB.normSpec({...s,...(P?P():{brk:{...s.brk,[id]:+v}})}); if(auto) SP.name=autoName(SP); }
/* One line above the save button, so the result of a tap is always in sight. */
function footTest(){ const s=SP; if(!B30(s)) return ''; if(s.size.usd){ const t=testFix(s); return t?`${T('Tes 4 tahun','4-year test')} ${s.coins[0]}: <b class="${t.bust?'dn':tCls(t.usd)}">${fixRes(t)}</b>${t.bust?'':`, ${T('turun terdalam','deepest drop')} <b>$${t.dd.toLocaleString('en-US')}</b><br><span class="cap">${T(`Pernah rugi ${t.run} kali berturut-turut`,`Longest losing run: ${t.run}`)}</span>`}`:T('Gabungan ini belum dites 4 tahun.','This combination has no 4-year test.'); } const b=ACX().bot, t=testOf(s,b), z=testOf(SB.applyPreset({...s,limits:{...s.limits,maxOpen:4},coins:ALL},'any')); if(!t) return T('Gabungan ini belum dites 4 tahun.','This combination has no 4-year test.');
  return `${T('Tes 4 tahun','4-year test')}: <b class="${tCls(t.pct)}">${tUsd(t)} (${tPct(t.pct)})</b>, ${T('turun terdalam','deepest drop')} <b>${t.dd}%</b>${SB.presetOf(s)==='any'?'':`<br><span class="cap">Bot 2: ${tUsd(z)} (${tPct(z.pct)}), ${T('turun','drop')} ${z.dd}%</span>`}`; }
const strategyR=()=>T('Tidak disarankan','Not recommended');

/* The plain summary on top: what this strategy does, in the same words as the rulebook, and what the long test said. */
function sumHtml(){ const s=SP, W=window.__srvWords&&window.__srvWords(s), id=SB.presetOf(s), t=testOf(s,ACX().bot), fx=s.size.usd?testFix(s):null, sv=onServer(), row=(k,v)=>`<div><dt>${k}</dt><dd>${v}</dd></div>`;
  const rows=W?row(T('Aturan','Rule'),e2(W.rule))+row(T('Jam','Hours'),e2(W.when))+row(T('Ukuran','Size'),s.size.usd?`${e2(W.size)}, ${T('hanya','only')} ${s.coins.join(', ')}. ${T(`Berhenti sampai besok setelah ${s.limits.losses} kali rugi, dan sampai Senin kalau rugi minggu itu 20% saldo.`,`Stops until tomorrow after ${s.limits.losses} losses, and until Monday at a 20% loss in the week.`)}`:s.size.full&&B30(s)?`${e2(W.size)}. ${T('Selalu penuh, rugi di stop tidak dibatasi.','Always full, the loss at the stop is not capped.')}`:`${e2(W.size)}. ${T('Dikecilkan supaya rugi di stop maksimal ','Made smaller so the loss at the stop is at most ')}${e2(W.loss)}.`):row(T('Aturan','Rule'),e2(SB.describeSpec(s)));
  const test=fx?`${T('Dari saldo $5,000 dengan rugi $200 per trade','From a $5,000 balance, losing $200 a trade')}: <b class="${fx.bust?'dn':tCls(fx.usd)}">${fixRes(fx)}</b>${fx.bust?'.':`, ${T('turun paling dalam','deepest drop')} <b class="dn">$${fx.dd.toLocaleString('en-US')}</b>. ${T(`Untung di ${fx.years} dari 4 tahun, sekitar ${fx.week} trade per minggu, pernah rugi ${fx.run} kali berturut-turut. Dari 36 bulan mulai yang berbeda, ${fx.starts} kehabisan saldo dalam setahun. Dengan harga eksekusi jelek: ${dUsd(fx.bad)}. Hasil ke depan bisa berbeda.`,`Profit in ${fx.years} of the 4 years, about ${fx.week} trades a week, longest losing run ${fx.run}. Of 36 different starting months, ${fx.starts} used up the balance within a year. With bad fills: ${dUsd(fx.bad)}. Future results can differ.`)}`}`
    :t?`${T('Dari saldo $5,000, hasilnya sekitar','From a $5,000 balance, a result of about')} <b class="${tCls(t.pct)}">${tUsd(t)} (${tPct(t.pct)})</b>, ${T('pernah turun paling dalam','deepest drop on the way')} <b class="dn">${t.dd}%</b>. ${T(`Untung di ${t.years} dari 4 tahun, sekitar ${t.week} trade per minggu. Dengan perubahan kecil pada tes, hasilnya antara ${tPct(t.lo)} dan ${tPct(t.hi)}, jadi beda kecil antar pilihan tidak berarti. Sudah termasuk biaya dan batas rugi server. Hasil ke depan bisa berbeda.`,`Profit in ${t.years} of the 4 years, about ${t.week} trades a week. Small changes to the test gave between ${tPct(t.lo)} and ${tPct(t.hi)}, so small differences between choices mean nothing. Fees and the server's loss stop are included. Future results can differ.`)}`
    :B30(s)?T('Gabungan ini belum dites 4 tahun. Tesnya memakai keempat coin, 4 posisi, margin $100 × 125, 24 jam atau New York. Coba dulu di "Uji strategi ini".','This combination has no 4-year test. The test used all four coins, 4 positions, a $100 × 125 margin, 24 hours or New York. Try it first under "Test this strategy".'):OLD[s.entry.type]?OLD[s.entry.type]()[1]+'.':'';
  return `<dl class="sb-dl">${rows}${test?row(t||fx?T('Tes 4 tahun','4-year test'):T('Hasil tes','Test result'),test):''}</dl>${sv&&dirty()?`<p class="sb-warn">${T('Perubahan di layar ini belum disimpan. Bot masih memakai','The changes on this screen are not saved. The bot still runs')} <b>${e2(botName(sv))}</b>.</p>`:''}`; }
function headHtml(){ const A=ACX(), b=A.user&&A.bot; if(!b) return `<p class="cap">${T('Kamu belum masuk akun. Strategi hanya tersimpan di perangkat ini untuk diuji. Masuk lewat tombol Akun untuk menjalankannya di bot 24 jam.','You are not signed in. The strategy is only saved on this device for testing. Sign in with the Account button to run it on the 24-hour bot.')}</p>`;
  const sv=onServer(); return `<p class="sb-st"><i class="${b.enabled?'on':''}">${b.enabled?T('Bot menyala','Bot is on'):T('Bot mati','Bot is off')}</i> ${sv?e2(botName(sv)):'Patronos Day Trade'}</p><p class="cap">${!b.binance?T('Simulasi saja, order tidak dikirim ke Binance.','Simulation only, no orders go to Binance.'):window.__bxLive?T('Order dikirim ke Binance dengan uang asli.','Orders go to Binance with real money.'):T('Order dikirim ke Binance Demo (uang latihan).','Orders go to Binance Demo (practice money).')}</p>`; }
const saveTxt=()=>{ const sv=onServer(), x=sv&&SB.presetOf(sv); return x&&!B30(SP)?T(`Ganti ${x==='ny'?'Bot 1':'Bot 2'} dengan ${label(SP.entry.type)}`,`Replace ${x==='ny'?'Bot 1':'Bot 2'} with ${label(SP.entry.type)}`):T('Simpan ke bot','Save to the bot'); };
/* Texts that follow the settings, without rebuilding the controls (a rebuild while typing would swallow the next tap). */
function paint(){ const set=(id,h,html)=>{ const e=q('#'+id); if(e) html?e.innerHTML=h:e.textContent=h; }; set('sbHead',headHtml(),1); set('sbSum',sumHtml(),1); set('sbGoldS',goldTxt(SP.gold)); set('sbGoldH',goldHow(SP.gold)); set('sbR-gold',goldR(SP.gold)); set('sbR-lim',limR(SP.limits)); set('sbT',footTest(),1); set('sbSets',B30(SP)?setHtml():'',1); { const z=q('#sbToB2'); if(z) z.hidden=SB.presetOf(SP)==='any'; }
  const n=q('#sbName'); if(n&&document.activeElement!==n) n.value=SP.name; const sb=q('#sbSaveB'), un=q('#sbUndo'), ch=dirty(); if(sb){ sb.textContent=saveTxt(); sb.disabled=!ch; } if(un) un.hidden=!ch||!onServer(); }

function render(){ const s=SP, E=s.entry, X=s.exit, A=ACX(), signed=!!A.user, b=A.bot||{}, br=B30(s), top=d.scrollTop;
  const custom=br?'':`
  ${E.type==='daytrade'?'':`<section class="sb-sec"><h4>${T('Sinyal','Signal')}</h4><div class="sb-row">${E.type==='pullback'?nIn('sbFast',E.fast,3,100,1,T('EMA cepat','Fast EMA'))+nIn('sbSlow',E.slow,5,300,1,T('EMA lambat','Slow EMA')):E.type==='breakout'?nIn('sbLook',E.look,5,300,1,T('Candle ke belakang','Candles back'))+nIn('sbStopA',E.stopAtr,.5,5,.1,'Stop (ATR)'):E.type==='reversal'?nIn('sbLo',E.rsiLo,5,45,1,T('RSI jenuh jual','RSI oversold'))+nIn('sbHi',E.rsiHi,55,95,1,T('RSI jenuh beli','RSI overbought'))+nIn('sbStopA',E.stopAtr,.5,5,.1,'Stop (ATR)'):''}</div></section>`}
  <section class="sb-sec"><h4>${T('Filter','Filters')}</h4>
   <div class="sb-row">${tog('sbReg',s.regime.on,T('Hanya saat ada tren','Only when there is a trend'))}${nIn('sbAdx',s.regime.adx,5,50,1,'ADX min (1h)')}${nIn('sbEma',s.regime.ema,20,400,1,'EMA (1h)')}</div>
   <div class="sb-row">${tog('sbMtf',s.mtf.on,T('Searah tren 4 jam','Only with the 4-hour trend'))}${nIn('sbEma4',s.mtf.ema,10,200,1,'EMA (4h)')}</div></section>
  <section class="sb-sec"><h4>${T('Keluar','Exits')}</h4><p class="cap">${T('Jarak dihitung dalam kali jarak stop. Target 4 berarti untung 4 kali dari yang dipertaruhkan.','Distances are in times the stop distance. Target 4 means winning 4 times what was at risk.')}</p>
   <div class="sb-row">${nIn('sbRR',X.rr,0,20,.5,T('Target (0 = tanpa)','Target (0 = none)'),80)}</div>
   <div class="sb-row">${tog('sbPart',X.partial.on,T('Ambil untung sebagian','Partial take profit'))}${nIn('sbPartPct',X.partial.pct,10,90,5,T('% ditutup','% closed'))}${nIn('sbPartAt',X.partial.at,.3,10,.1,T('di kali stop','at times stop'))}</div>
   <div class="sb-row">${tog('sbBe',X.be,T('Lalu pindahkan stop ke harga masuk','Then move the stop to the entry price'))}</div>
   <div class="sb-row">${tog('sbRun',X.runner.on,T('Di target, tutup sebagian dan biarkan sisanya jalan','At the target, close part and let the rest run'))}${nIn('sbRunPct',X.runner.pct,10,90,5,T('% ditutup','% closed'))}</div>
   <div class="sb-row">${tog('sbTrail',X.trail.on,T('Stop mengikuti harga','Trailing stop'))}${nIn('sbTrailA',X.trail.atr,.5,10,.1,T('jarak (ATR)','distance (ATR)'))}</div>
   <div class="sb-row">${nIn('sbMaxB',X.maxBars,0,2000,1,T('Tutup setelah N candle (0 = tidak)','Close after N candles (0 = never)'),80)}</div></section>
  <section class="sb-sec"><h4>${T('Ukuran posisi','Position size')}</h4>
   <div class="sb-row">${tog('sbConf',s.size.conf.on,T('Lebih besar untuk sinyal kuat, lebih kecil untuk sinyal lemah','Bigger on strong signals, smaller on weak ones'))}${nIn('sbCMin',s.size.conf.min,.25,1,.05,T('lemah ×','weak ×'))}${nIn('sbCMax',s.size.conf.max,1,2,.05,T('kuat ×','strong ×'))}</div></section>`;
  const cards=Object.keys(OLD).map(k=>{ const [how,res]=OLD[k](); return `<label class="sb-card ${E.type===k?'on':''}"><input type="radio" name="sbEntry" value="${k}" ${E.type===k?'checked':''}><b>${label(k)}</b><span>${how}</span><em>${res}</em></label>`; }).join('');
  d.innerHTML=`<form method="dialog" class="dl sb">
  <div class="ob-hd"><h3 id="sbTitle" tabindex="-1" autofocus>${T('Strategi bot saya','My bot strategy')}</h3></div>
  <div id="sbHead">${headHtml()}</div>
  <div id="sbSum">${sumHtml()}</div>
  <div id="sbWeek" class="sb-week"></div>
  ${br?`<div class="sb-row"><button type="button" class="chip-s" id="sbToB2" hidden>${T('Kembalikan ke Bot 2','Back to Bot 2')}</button><button type="button" class="chip-s" id="sbPick">${T('Ganti antara Bot 1 dan Bot 2','Switch between Bot 1 and Bot 2')}</button></div>`:`<div class="sb-row"><button type="button" class="btn" id="sbBack">${T('Kembali ke Breakout 30 menit','Back to the 30-minute breakout')}</button></div>`}
  <section class="sb-sec"><h4>${br?T('Atur strategi','Set the strategy'):T('Yang bisa kamu ubah','What you can change')}</h4>
   ${br?`<p class="cap">${T('Tekan satu pilihan, lihat hasil tesnya di bawah layar, lalu simpan. Bot baru berubah setelah kamu simpan.','Tap a choice, see its test result at the bottom of the screen, then save. The bot only changes after you save.')}</p><div id="sbSets"></div>`:''}
   <div class="sb-row"${br&&s.size.usd?' style="display:none"':''}><span class="cap">Coin</span>${ALL.map(k=>`<label class="chip-s"><input type="checkbox" class="sbCoin" value="${k}" ${s.coins.includes(k)?'checked':''}> ${k}</label>`).join('')}</div>
   ${br?'':`<div class="sb-row"><label class="cap sb-n">${T('Jam','Hours')}<select id="sbHours"><option value="any" ${s.hours==='any'?'selected':''}>${T('24 jam','24 hours')}</option><option value="ny" ${s.hours==='ny'?'selected':''}>${T('Pembukaan New York saja','New York open only')}</option><option value="sessions" ${s.hours==='sessions'?'selected':''}>${T('Pilih sesi','Choose sessions')}</option></select></label>
    <label class="cap sb-n">${T('Arah','Direction')}<select id="sbSide"><option value="both" ${s.side==='both'?'selected':''}>${T('Long dan short','Long and short')}</option><option value="long" ${s.side==='long'?'selected':''}>${T('Long saja','Long only')}</option><option value="short" ${s.side==='short'?'selected':''}>${T('Short saja','Short only')}</option></select></label>
    <label class="cap sb-n">Timeframe<select id="sbTf"><option value="1m" ${s.tf==='1m'?'selected':''}>1m</option><option value="5m" ${s.tf==='5m'?'selected':''}>5m</option><option value="15m" ${s.tf==='15m'?'selected':''}>15m</option></select></label></div>`}
   ${s.hours==='sessions'?`<div class="sb-row"><span class="cap">${T('Sesi','Sessions')}</span>${Object.entries(SB.SESSIONS).map(([k,v])=>`<label class="chip-s"><input type="checkbox" class="sbSess" value="${k}" ${s.sessions.includes(k)?'checked':''}> ${v.label}</label>`).join('')}</div>`:''}
   ${signed?`<div class="sb-row">${tog('sbBin',BX,T('Kirim order ke Binance','Send orders to Binance'),T('Kalau dimatikan, bot hanya simulasi.','When off, the bot only simulates.'))}</div>
   <div class="sb-row">${tog('sbSpot',s.spot,T('Beli juga di Spot','Also buy on Spot'),T('Hanya untuk sinyal long, tanpa leverage.','Only for long signals, no leverage.'))}${nIn('sbSpotUsd',s.spotUsd,10,15000,10,T('Paling banyak $ per pembelian','At most $ a buy'),90)}</div>`:''}</section>
  ${custom}
  ${sec('test',T('Uji strategi ini','Test this strategy'),T('Data Binance','Binance data'),`<div class="sb-row"><label class="cap sb-n">${T('Lama','Period')}<select id="sbDays"><option value="30">30 ${T('hari','days')}</option><option value="90" selected>90 ${T('hari','days')}</option><option value="180">180 ${T('hari','days')}</option></select></label>
    <button type="button" class="btn" id="sbTest">${T('Mulai uji','Run the test')}</button></div>
   <div id="sbRes" class="sb-res">${LAST?resHtml(LAST):`<p class="cap">${T('Menghitung hasil susunan di layar ini pada harga yang sudah lewat. Tidak ada order yang dikirim.','Works out what the settings on this screen would have made on past prices. No orders are sent.')}</p>`}</div>`)}
  ${sec('lim',T('Batas harian','Daily limits'),limR(s.limits),`<p class="cap">${T('Bot berhenti membuka posisi sampai besok (waktu New York) kalau salah satu batas ini tercapai. Batas rugi harian dan mingguan di server tetap berlaku.','The bot opens nothing more until tomorrow (New York time) once one of these is reached. The server\'s daily and weekly loss stop still applies.')}</p>
   <div class="sb-row">${nIn('sbTrades',s.limits.trades,1,50,1,T('Trade per hari','Trades a day'))}${nIn('sbLoss',s.limits.losses,1,20,1,T('Trade rugi per hari','Losing trades a day'))}</div><div class="sb-row">${nIn('sbDayR',s.limits.dayLossR,.5,50,.5,T('Total rugi sehari, dalam kali rugi satu trade','Total loss in a day, in times one trade\'s loss'))}</div>`)}
  ${sec('gold',T('Emas (XAUUSDT)','Gold (XAUUSDT)'),goldR(s.gold),`<div class="sb-row">${tog('sbGold',s.gold.on,T('Trading emas juga','Trade gold too'),T('Strateginya sendiri, 24 jam, hanya Futures. Binance baru menerima order emas setelah kamu menyetujui perjanjian TradFi-Perps di sana.','Its own strategy, 24 hours, Futures only. Binance accepts gold orders only after you agree to its TradFi-Perps agreement there.'))}</div>
   <div class="sb-row">${nIn('sbGoldM',s.gold.marginUsd,5,100000,5,'Margin ($)',80)}${nIn('sbGoldL',s.gold.lev,1,125,1,'Leverage')}<label class="cap sb-n">${T('Seberapa sering','How often')} <select id="sbGoldMode"><option value="swing"${s.gold.mode==='daily'?'':' selected'}>${T('6 sampai 7 trade per bulan','6 to 7 trades a month')}</option><option value="daily"${s.gold.mode==='daily'?' selected':''}>${T('Sekitar 3 trade per hari','About 3 trades a day')}</option></select></label></div>
   <p class="cap" id="sbGoldS">${goldTxt(s.gold)}</p><p class="cap" id="sbGoldH">${goldHow(s.gold)}</p>`)}
  ${signed?sec('tg',T('Telegram','Telegram'),b.telegram_chat?T('Terhubung','Connected'):T('Belum terhubung','Not connected'),`<p class="cap" id="sbTgSt">${T('Kabar trade dan laporan mingguan lewat Telegram.','Trade messages and a weekly report on Telegram.')}</p>
   <div class="sb-row" id="sbTg">${b.telegram_chat?`<button type="button" class="chip-s" id="sbTgTest">${T('Kirim tes','Send a test')}</button><button type="button" class="chip-s" id="sbTgRep">${T('Kirim laporan minggu ini','Send this week\'s report')}</button><button type="button" class="chip-s" id="sbTgOff">${T('Putuskan','Disconnect')}</button>`:`<button type="button" class="chip-s" id="sbTgGo" disabled>${T('Hubungkan Telegram','Connect Telegram')}</button><button type="button" class="chip-s" id="sbTgChk" hidden>${T('Sudah tekan Start','I pressed Start')}</button>`}</div>
   ${b.telegram_chat?`<div class="sb-row">${tog('sbWeekly',WK,T('Laporan mingguan, Senin 08.00 WIB','Weekly report, Mondays 08:00 WIB'))}</div>`:''}`):''}
  ${sec('other',T('Strategi lain dan nama','Other strategies and the name'),strategyR(),`<p class="cap">${T('Strategi lama. Hasil tesnya lebih jelek daripada Bot 1 dan Bot 2. Memilih satu di sini baru berlaku setelah disimpan.','Older strategies. They tested worse than Bot 1 and Bot 2. Choosing one here only takes effect after saving.')}</p><div class="sb-cards">${cards}</div>
   <div class="sb-row"><label class="cap sb-n">${T('Nama','Name')}<input id="sbName" value="${e2(s.name)}" maxlength="60" class="sb-name"></label></div>`)}
  <div class="sb-foot"><p id="sbT" class="sb-t" aria-live="polite"></p><p class="cap ob-msg" id="sbMsg" role="status"></p>
  <div class="act"><button type="button" class="btn" id="sbUndo" hidden>${T('Batalkan perubahan','Undo changes')}</button>${signed?`<button type="button" class="btn amber" id="sbSaveB"></button>`:`<button type="button" class="btn amber" id="sbSaveL">${T('Simpan di perangkat ini','Save on this device')}</button>`}<button class="btn" value="ok">${T('Tutup','Close')}</button></div></div></form>`;
  wire(); week(); paint(); d.scrollTop=top; }

function read(){ const v=id=>q('#'+id), n=(id,dv)=>v(id)&&v(id).value!==''?+v(id).value:dv, c=(id,dv)=>v(id)?v(id).checked:dv, val=(id,dv)=>v(id)?v(id).value:dv, s=SP, X=s.exit;
  const type=(q('input[name=sbEntry]:checked')||{}).value||s.entry.type, hours=val('sbHours',s.hours), name=v('sbName').value.trim();
  BX=c('sbBin',BX); WK=c('sbWeekly',WK);
  const o=SB.normSpec({ ...s, name:name||s.name,
    entry:{...s.entry,type,fast:n('sbFast',s.entry.fast),slow:n('sbSlow',s.entry.slow),look:n('sbLook',s.entry.look),rsiLo:n('sbLo',s.entry.rsiLo),rsiHi:n('sbHi',s.entry.rsiHi),stopAtr:n('sbStopA',s.entry.stopAtr)},
    tf:val('sbTf',s.tf), hours, sessions:q('.sbSess')?qa('.sbSess:checked').map(x=>x.value):(s.sessions.length||hours!=='sessions'?s.sessions:['london','newyork']), side:val('sbSide',s.side), spot:c('sbSpot',s.spot), spotUsd:n('sbSpotUsd',s.spotUsd),
    gold:{on:c('sbGold',s.gold.on),marginUsd:n('sbGoldM',s.gold.marginUsd),lev:n('sbGoldL',s.gold.lev),mode:val('sbGoldMode',s.gold.mode)}, coins:qa('.sbCoin:checked').map(x=>x.value),
    regime:{on:c('sbReg',s.regime.on),adx:n('sbAdx',s.regime.adx),ema:n('sbEma',s.regime.ema)}, mtf:{on:c('sbMtf',s.mtf.on),ema:n('sbEma4',s.mtf.ema)}, vol:{on:c('sbVol',s.vol.on)},
    exit:{...X,rr:n('sbRR',X.rr),partial:{on:c('sbPart',X.partial.on),pct:n('sbPartPct',X.partial.pct),at:n('sbPartAt',X.partial.at)},be:c('sbBe',X.be),trail:{on:c('sbTrail',X.trail.on),atr:n('sbTrailA',X.trail.atr)},maxBars:n('sbMaxB',X.maxBars),runner:{on:c('sbRun',X.runner.on),pct:n('sbRunPct',X.runner.pct)}},
    size:{...s.size,conf:{on:c('sbConf',s.size.conf.on),min:n('sbCMin',s.size.conf.min),max:n('sbCMax',s.size.conf.max)}}, limits:{...s.limits,losses:n('sbLoss',s.limits.losses),trades:n('sbTrades',s.limits.trades),dayLossR:n('sbDayR',s.limits.dayLossR)} });
  if(!name||isAuto(o.name)) o.name=autoName(o); return o; }
/* where a number box shows its setting, so a value outside the limits visibly goes back to the nearest allowed one */
const NUM={sbFast:s=>s.entry.fast,sbSlow:s=>s.entry.slow,sbLook:s=>s.entry.look,sbStopA:s=>s.entry.stopAtr,sbLo:s=>s.entry.rsiLo,sbHi:s=>s.entry.rsiHi,sbAdx:s=>s.regime.adx,sbEma:s=>s.regime.ema,sbEma4:s=>s.mtf.ema,sbRR:s=>s.exit.rr,sbPartPct:s=>s.exit.partial.pct,sbPartAt:s=>s.exit.partial.at,sbRunPct:s=>s.exit.runner.pct,sbTrailA:s=>s.exit.trail.atr,sbMaxB:s=>s.exit.maxBars,sbCMin:s=>s.size.conf.min,sbCMax:s=>s.size.conf.max,sbTrades:s=>s.limits.trades,sbLoss:s=>s.limits.losses,sbDayR:s=>s.limits.dayLossR,sbSpotUsd:s=>s.spotUsd,sbGoldM:s=>s.gold.marginUsd,sbGoldL:s=>s.gold.lev};
const msg=(t,bad)=>{ const m=q('#sbMsg'); if(m){ m.textContent=t; m.classList.toggle('bad',!!bad); } };
/* Bot 1 and Bot 2 are chosen in one place only: the Strategy settings panel of the Pro view. */
function toPick(){ d.close(); const v=q('.ltseg [data-v="pro"]'); if(document.body.classList.contains('lite')&&v) v.click(); setTimeout(()=>{ const x=q('[data-botpick]'); if(!x) return; const s=x.closest('section'); s.classList.remove('min'); s.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}); const b=x.querySelector('button'); if(b) b.focus({preventScroll:true}); },250); }

/* a test on screen no longer belongs to changed settings */
function stale(){ if(!LAST) return; LAST=null; const x=q('#sbRes'); if(x) x.innerHTML=`<p class="cap">${T('Pengaturan berubah. Uji lagi untuk melihat hasilnya.','The settings changed. Test again to see the result.')}</p>`; }
function wire(){
  d.querySelectorAll('details[data-o]').forEach(x=>x.addEventListener('toggle',()=>{ OPEN[x.dataset.o]=x.open; if(x.open&&x.dataset.o==='tg') tgReady(); }));
  d.querySelectorAll('input,select').forEach(el=>{ if(el.id==='sbDays') return; el.addEventListener('change',()=>{ msg('');
    if(el.classList.contains('sbCoin')&&!q('.sbCoin:checked')){ el.checked=true; msg(T('Pilih minimal satu coin.','Pick at least one coin.'),1); return; }
    if(el.classList.contains('sbSess')&&!q('.sbSess:checked')){ el.checked=true; msg(T('Pilih minimal satu sesi.','Pick at least one session.'),1); return; }
    SP=read(); stale();
    if(el.name==='sbEntry'||el.id==='sbHours'){ render(); const f=el.id?q('#'+el.id):q('input[name=sbEntry]:checked'); if(f) f.focus({preventScroll:true}); if(el.name==='sbEntry') d.scrollTop=0; return; }
    if(NUM[el.id]) el.value=NUM[el.id](SP); paint(); }); });
  const box=q('#sbSets'); if(box) box.onclick=e=>{ const b=e.target.closest('[data-v]'); if(!b) return; const id=b.closest('[data-set]').dataset.set, v=b.dataset.v, was=SP.hours, fix=SP.size.usd; msg(''); setTo(id,v); stale();
    if((id==='hours'&&(v==='sessions')!==(was==='sessions'))||fix!==SP.size.usd||id==='coin'){ const y=d.scrollTop; render(); d.scrollTop=y; } else paint(); const f=q(`#sbSets [data-set="${id}"] [data-v="${v}"]`); if(f) f.focus({preventScroll:true}); };
  const b2=q('#sbToB2'); if(b2) b2.onclick=()=>{ SP=SB.applyPreset(SP,'any'); stale(); render(); msg(T('Pilihan kembali ke Bot 2. Tekan simpan supaya bot memakainya.','The choices are back to Bot 2. Save to let the bot use them.')); };
  const pk=q('#sbPick'); if(pk) pk.onclick=toPick;
  const bk=q('#sbBack'); if(bk) bk.onclick=()=>{ const sv=onServer(), t=sv&&B30(sv)?sv:SB.applyPreset(SP,'any'); SP=SB.normSpec({...t,coins:SP.coins,spot:SP.spot,gold:SP.gold}); SP.name=isAuto(SP.name)?autoName(SP):SP.name; LAST=null; render(); };
  q('#sbUndo').onclick=()=>{ start(); msg(T('Perubahan dibatalkan.','Changes undone.')); };
  const sl=q('#sbSaveL'); if(sl) sl.onclick=()=>{ SP=read(); save(SP); msg(T('Tersimpan di perangkat ini.','Saved on this device.')); };
  const sb=q('#sbSaveB'); if(sb) sb.onclick=async()=>{ SP=read(); sb.disabled=true; let done='';
    try{ const A=ACX(), now=FROM?null:await A.sb.from('bot_config').select('strategy').maybeSingle(); // opened before the server bot was read: never save over a strategy that was not shown
      if(now&&now.error) throw new Error(now.error.message); if(now&&now.data&&now.data.strategy){ await OBA().reload(); start(); msg(T('Ini strategi yang sedang dipakai bot. Ubah lalu simpan lagi.','This is the strategy the bot runs now. Change it, then save again.')); return; }
      const code=(A.bot&&A.bot.telegram_code)||rndCode(); await OBA().save({strategy:SP,symbols:SP.coins,any_hour:SP.hours!=='ny',telegram_code:code,weekly_report:WK,binance:BX}); save(SP); FROM=true;
      done=ACX().bot&&!ACX().bot.enabled?T('Tersimpan, tapi bot sedang mati. Nyalakan di Pengaturan, bagian Bot 24 jam.','Saved, but the bot is off. Switch it on in Settings, under 24-hour bot.'):T('Tersimpan. Berlaku mulai cek bot berikutnya, paling lama 5 menit. Posisi yang terbuka tetap berjalan dengan SL dan TP-nya.','Saved. Used from the bot\'s next check, within 5 minutes. Open positions keep their SL and TP.');
      render(); msg(done); }
    catch(e){ msg(T('Belum tersimpan: ','Not saved: ')+String(e&&e.message||e),1); sb.disabled=false; } };
  const run=q('#sbTest'); run.onclick=async()=>{ SP=read(); const o=SP; run.disabled=true; run.textContent=T('Memuat data Binance…','Loading Binance data…'); let r=null, h='';
    try{ r=await backtest(SP,+q('#sbDays').value); h=resHtml(r); }catch(e){ h=`<p class="cap bad">${T('Gagal memuat data: ','Could not load data: ')}${e2(e.message||e)}</p>`; }
    const b2=q('#sbTest'), out=q('#sbRes'); if(b2){ b2.disabled=false; b2.textContent=T('Mulai uji','Run the test'); } if(out&&JSON.stringify(SP)===JSON.stringify(o)){ LAST=r; out.innerHTML=h; } };
  tgWire(); if(OPEN.tg) tgReady(); }

/* ---------- backtest: this strategy vs the built-in Day Trade, same coins, same candles ---------- */
async function candles(sym,tf,days){ const ms=SB.TF_MS[tf]||3e5, need=Math.round(days*864e5/ms)+(tf==='1h'||tf==='15m'?260:160);
  if(!onHost()&&feed!=='live'){ const a=(M[sym]&&M[sym].data[tf])||[]; return a.slice(-need); }
  let out=[], end=null; while(out.length<need){ const k=await fetchK(sym,tf,1000,end); if(!k.length) break; out=k.concat(out); end=k[0].t-1; if(k.length<900) break; await new Promise(r=>setTimeout(r,60)); }
  return out.slice(-need); }
const backCtx=s=>{ const b=ACX().bot||{}, w=base(); return {base:w,riskUsd:s.size.usd||w*Math.min(+b.risk_pct||1,s.size.maxPct)/100,marginUsd:+b.margin_usd||0,lev:+b.leverage||5,maxRiskUsd:w*s.size.maxPct/100}; };
const money=t=>{ let eq=0,pk=0,dd=0; [...t].sort((a,b)=>a.t-b.t).forEach(x=>{ eq+=x.pnl; pk=Math.max(pk,eq); dd=Math.max(dd,pk-eq); }); return {n:t.length,win:t.length?t.filter(x=>x.pnl>0).length/t.length:0,pnl:eq,dd}; };
async function backtest(spec,days){ if(spec.tf==='1m') days=Math.min(days,14); // 1m history is heavy to download
  const cx=backCtx(spec), old=SB.presetOf(spec)==='any'?null:SB.applyPreset(spec,'any'), cx2=old&&backCtx(old), mine=[], ref=[], per={}; let sample=false;
  const warm=B30(spec)||old?6:0; // the 30m breakout needs about 5 days of candles before its first signal
  for(const s of spec.coins){ const tf=B30(spec)?'5m':spec.tf, since=Date.now()-days*864e5, [cs,h,c5]=await Promise.all([candles(s,tf,days+(B30(spec)?warm:0)),B30(spec)?null:candles(s,SB.ctxTf(tf),days),old&&!B30(spec)?candles(s,'5m',days+warm):null]);
    if(cs.length<400){ sample=true; continue; } await new Promise(r=>setTimeout(r,20)); const tag=l=>l.filter(t=>(t.opened||t.t)>=since).map(t=>({...t,sym:s}));
    const a=tag(SB.backtestSpec(cs,h,spec,cx)); mine.push(...a); per[s]=money(a); if(old) ref.push(...tag(SB.backtestSpec(c5||cs,null,old,cx2))); }
  return {days,base:cx.base,mine:money(mine),ref:old?money(ref):null,per,sample}; }
function resHtml(r){ const pc=v=>(v/r.base*100).toFixed(1)+'%', row=(l,s,all)=>`<tr><td>${l}</td><td>${s.n}</td><td>${s.n?(s.win*100).toFixed(0)+'%':'—'}</td><td class="${s.pnl>=0?'up':'dn'}">${s.n?sgn(s.pnl,0)+(all?`<br>${s.pnl>=0?'+':''}${pc(s.pnl)}`:''):'—'}</td><td>${s.n?'−$'+fmt(s.dd,0)+(all?`<br>${pc(s.dd)}`:''):'—'}</td></tr>`;
  const say=!r.mine.n?T('Tidak ada trade di periode ini. Coba periode yang lebih panjang.','No trades in this period. Try a longer one.'):r.mine.n<30?T(`Baru ${r.mine.n} trade, terlalu sedikit untuk menilai. Coba periode yang lebih panjang.`,`Only ${r.mine.n} trades, too few to judge. Try a longer period.`):r.ref?(r.mine.pnl>r.ref.pnl?T('Lebih baik dari Bot 2 di periode ini. Satu periode pendek belum membuktikan apa-apa.','Better than Bot 2 over this period. One short period proves little.'):T('Lebih jelek dari Bot 2 di periode ini.','Worse than Bot 2 over this period.')):'';
  return `<div class="ob-tbl"><table><thead><tr><th>${r.days} ${T('hari','days')}</th><th>Trade</th><th>${T('Menang','Won')}</th><th>${T('Hasil','Result')}</th><th>${T('Turun','Drop')}</th></tr></thead><tbody>
   ${row('<b>'+T('Susunan ini','These settings')+'</b>',r.mine,1)}${r.ref?row('Bot 2',r.ref,1):''}${Object.entries(r.per).map(([k,s])=>row('&nbsp;&nbsp;'+k,s)).join('')}</tbody></table></div>
   <p class="cap">${say} ${r.sample?T('Sebagian coin tidak punya cukup data dan dilewati.','Some coins had too little data and were left out.'):''} ${T(`"Turun" adalah penurunan saldo paling dalam. Dihitung untuk Futures dengan saldo ${usd(r.base,0)} dan ukuran bot sekarang, sesudah biaya, tanpa batas rugi server. Hasil masa lalu tidak menjamin hasil ke depan.`,`"Drop" is the deepest fall of the balance. Futures only, with a balance of ${usd(r.base,0)} and the bot's current size, after fees, without the server's loss stop. Past results do not promise future ones.`)}</p>`; }

/* ---------- weekly report (server bot trades) ---------- */
function week(){ const el=q('#sbWeek'); if(!el) return; const A=ACX(); const tr=(A.trades||[]).map(x=>({t:Date.parse(x.closed_at),R:+x.r,pnl:+x.pnl,sym:x.symbol}));
  if(!A.user){ el.innerHTML=''; return; }
  const bx=A.bot&&A.bot.binance&&window.__demoClosed?window.__demoClosed():null;
  if(bx){ const l=bx.filter(x=>x.t>Date.now()-7*864e5), sum=l.reduce((a,x)=>a+x.pnl,0); el.innerHTML=`<p><span class="cap">${T('7 hari terakhir di Binance, sesudah biaya:','Last 7 days on Binance, after fees:')}</span> ${l.length?`${l.length} ${T('trade','trades')}, ${l.filter(x=>x.pnl>0).length} ${T('untung','won')}, ${T('hasil','result')} <b class="${sum>=0?'up':'dn'}">${sgn(sum)}</b>`:T('Belum ada trade yang ditutup.','No closed trades yet.')}</p>`; return; }
  if(A.bot&&A.bot.binance){ el.innerHTML=''; return; } // Binance not read yet: no simulated number in its place
  const l=tr.filter(x=>x.t>Date.now()-7*864e5), sum=l.reduce((a,x)=>a+x.pnl,0); el.innerHTML=`<p><span class="cap">${T('7 hari terakhir (simulasi):','Last 7 days (simulation):')}</span> ${l.length?`${l.length} ${T('trade','trades')}, <b class="${sum>=0?'up':'dn'}">${sgn(sum)}</b>`:T('Belum ada trade yang ditutup.','No closed trades yet.')}</p>`; }

/* ---------- Telegram: link the chat with a one-time code ---------- */
const rndCode=()=>{ const a=new Uint8Array(9); crypto.getRandomValues(a); return [...a].map(x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join(''); };
async function fn(action){ const A=ACX(); if(!A.sb) throw new Error(T('Masuk akun dulu.','Sign in first.'));
  const {data,error}=await A.sb.functions.invoke('bot-report',{body:{action}}); if(error){ let m=error.message; try{ const j=await error.context.json(); m=j.error||m; }catch(e){} throw new Error(m); } return data; }
/* Asked only when the section is opened: is there a Telegram bot on the server at all? */
async function tgReady(){ const go=q('#sbTgGo'), st=q('#sbTgSt'); if(!go||!st) return; try{ const r=await fn('status'), ok=!!(r&&r.telegram&&r.bot), g=q('#sbTgGo'), t=q('#sbTgSt'); if(g) g.disabled=!ok; if(t&&!ok) t.textContent=T('Belum bisa dipakai: bot Telegram belum disiapkan di server. Notifikasi HP tetap jalan lewat Pengaturan.','Not available yet: the server has no Telegram bot. Phone notifications still work, from Settings.'); }
  catch(e){ const t=q('#sbTgSt'); if(t) t.textContent=T('Status Telegram belum bisa dibaca: ','The Telegram status could not be read: ')+String(e&&e.message||e); } }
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
    <button type="button" class="chip-s bp-own" data-sbopen>${T('Atur strategi sendiri','Set your own strategy')}</button>
    ${on?'':`<p class="cap">${T('Sekarang bot memakai strategi lain','The bot now runs another strategy')}${b.strategy&&b.strategy.name?': '+e2(b.strategy.name):''}.</p>`}<p class="cap${pick.bad?' bad':''}" role="status">${e2(pick.msg)}</p>`;
  if(x._h!==h){ const f=x.contains(document.activeElement)&&document.activeElement.dataset.bot; x._h=h; x.innerHTML=h; if(f){ const n=x.querySelector(`[data-bot="${f}"]`); if(n) n.focus({preventScroll:true}); } } }
async function pickBot(id){ const b=ACX().bot; if(!b||pick.busy||!SB.PRESETS[id]||pickOf(b)===id) return; pick={busy:id,msg:'',bad:false}; pickPaint();
  try{ const s=SB.applyPreset(b.strategy||SP,id); await OBA().save({strategy:s,any_hour:id==='any'}); SP=s; save(s);
    pick={busy:'',bad:false,msg:T('Tersimpan. Berlaku mulai cek bot berikutnya, paling lama 5 menit. Posisi yang terbuka tetap berjalan dengan SL dan TP-nya.','Saved. Used from the bot\'s next check, within 5 minutes. Open positions keep their SL and TP.')}; }
  catch(e){ pick={busy:'',bad:true,msg:T('Belum tersimpan: ','Not saved: ')+String(e&&e.message||e)}; } pickPaint(); }
document.addEventListener('click',e=>{ if(!e.target.closest) return; const t=e.target.closest('[data-bot]'); if(t) pickBot(t.dataset.bot);
  if(e.target.closest('[data-sbopen]')){ const x=e.target.closest('dialog'); if(x) x.close(); open(); } }); // also from "Bot settings"
addEventListener('patronos:bot',pickPaint); setInterval(()=>{ if(!document.hidden) pickPaint(); },3000); setTimeout(pickPaint,0);
})();
