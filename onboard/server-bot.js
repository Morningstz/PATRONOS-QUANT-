
/* ---------- the 24/7 server bot in words ----------
   One source for every text about what the bot does now: rule, hours, size and limits, read from bot_config (never written in here).
   The rulebook, checklist, header, Help, Account and Lite all ask window.__srvBot(). It is null when nobody is signed in or no
   server bot is set up; those places then describe the bot inside the app, as before. Read-only. */
(function serverBotWords(){ const T=(id,en)=>window.__obT?window.__obT(id,en):en, q=s=>document.querySelector(s), acc=()=>(window.__obAcct&&window.__obAcct.get())||{};
const clk=m=>{ m=((Math.round(m)%1440)+1440)%1440; return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
/* minutes to add to a city's clock to get this phone's clock */
const ahead=tz=>{ const d=new Date(), f=z=>+new Date(d.toLocaleString('en-US',z?{timeZone:z}:{})); return (f()-f(tz))/6e4; };
const nyDayOfWeek=t=>new Date(new Date(t).toLocaleString('en-US',{timeZone:'America/New_York'})).getDay();
function hoursOf(s){ if(s.hours==='any') return T('24 jam','24 hours'); if(s.hours==='ny') return `${nyLocal(570)}–${nyLocal(690)}`;
  const l=s.sessions.map(k=>{ const x=SB.SESSIONS[k], a=ahead(x.tz); return `${x.label.split(' (')[0]} ${clk(x.from+a)}–${clk(x.to+a)}`; }), o=new Date().getTimezoneOffset(); if(s.custom.on) l.push(`${clk(s.custom.from-o)}–${clk(s.custom.to-o)}`);
  return l.join(' + ')||T('belum ada jam dipilih','no hours chosen'); }
/* draft: a strategy that is being edited, described with the same words before it is saved */
window.__srvBot=draft=>{ const A=acc(), b=A.bot; if(!A.user||!b) return null; let s; try{ s=SB.normSpec(draft||b.strategy||{hours:b.any_hour?'any':'ny'}); }catch(e){ return null; }
  const br=s.entry.type==='breakout30', week=br&&s.hours==='ny', now=Date.now(), wd=nyDayOfWeek(now), nav=window.__demoNav&&window.__demoNav(), base=b.binance?(nav?nav.wallet:null):+b.capital, set=+b.margin_usd>0?null:Math.min(+b.risk_pct||1,s.size.maxPct), pct=set||s.size.maxPct;
  return {b,s,on:!!b.enabled,bx:!!b.binance,name:s.name,breakout:br,daytrade:s.entry.type==='daytrade',preset:SB.presetOf(s),always:s.hours==='any',weekdays:week,hours:hoursOf(s),open:SB.inHours(s,now)&&!(week&&(wd===0||wd===6)),
    pct,maxLoss:base>0?base*pct/100:null,margin:+b.margin_usd>0?+b.margin_usd:null,lev:+b.leverage||5,follow:!!s.fut.follow,limits:s.limits,coins:b.symbols||s.coins,maxOpen:Math.min(s.limits.maxOpen,(b.symbols||s.coins).length||1),wallet:base,srvDaily:nav&&nav.lim||null}; };
const money=(v,d)=>usd(v,d==null?0:d), when=B=>B.always?T('24 jam, setiap hari','24 hours, every day'):B.hours+(B.weekdays?T(' waktu kamu, Senin sampai Jumat',' your time, Monday to Friday'):T(' waktu kamu',' your time'));
const loss=B=>`${B.maxLoss!=null?money(B.maxLoss)+' ':''}(${B.pct}% ${T('saldo Futures','of the Futures balance')})`;
const size=B=>B.margin?`${T('Margin','Margin')} ${money(B.margin)} × ${B.follow?T('leverage Binance','Binance leverage'):B.lev+'×'}`:`${T('Risiko','Risk')} ${B.pct}%`;
const rule=B=>B.breakout?T('Bot masuk saat candle 30 menit tutup di atas titik tertinggi atau di bawah titik terendah 20 candle sebelumnya'+(B.s.vol.on?', hanya kalau pasar cukup bergerak':'')+'. Stop 3 kali gerak rata-rata satu candle, target 4 kali jarak stop.','The bot enters when a 30-minute candle closes above the high or below the low of the 20 candles before it'+(B.s.vol.on?', only while the market is lively':'')+'. Stop 3 times the average move of a candle, target 4 times the stop distance.')
  :B.daytrade?T('Bot masuk setelah harga mengambil likuiditas, berbalik arah, lalu kembali ke gap yang ditinggalkan. Target 4 kali jarak stop.','The bot enters after a liquidity sweep and a change of direction, when price returns to the gap it left. Target 4 times the stop distance.'):SB.describeSpec(B.s);
const sends=B=>!B.bx?T('Simulasi di dalam Patronos, tidak dikirim ke Binance.','Simulated inside Patronos, not sent to Binance.'):window.__bxLive?T('Order dikirim ke Binance dengan uang asli.','Orders go to Binance with real money.'):T('Order dikirim ke Binance Demo (uang latihan).','Orders go to Binance Demo (practice money).');
/* Short line for "Size per trade": the most one trade can lose, because that is what limits the real position. */
window.__srvSize=()=>{ const B=window.__srvBot(); return B?(B.maxLoss!=null?`${T('rugi maks.','max loss')} ${money(B.maxLoss)} (${B.pct}%)`:`${T('rugi maks.','max loss')} ${B.pct}%`):null; };
window.__srvWords=draft=>{ const B=window.__srvBot(draft); return B?{when:when(B),rule:rule(B),size:size(B),loss:loss(B),sends:sends(B)}:null; };

/* ---------- rulebook: [state, title, text, value] ---------- */
const TEST={ny:['+$23,100','+462%','55%'],any:['+$20,650','+413%','30%']}; // 4 years from $5,000 with the server's daily and weekly loss stop on (research/more-trades, Dec 2026)
window.__srvTest=TEST;
window.__srvBook=()=>{ const B=window.__srvBot(); if(!B) return null; const L=B.limits, c=window.__demoClosed&&B.bx?window.__demoClosed():null, wk=c&&c.filter(x=>x.t>Date.now()-7*864e5), sum=wk?wk.reduce((a,x)=>a+x.pnl,0):0, won=wk?wk.filter(x=>x.pnl>0).length:0, t=B.preset&&(B.b.symbols||[]).length===4&&B.maxOpen===4&&TEST[B.preset]; // tested on all four coins together
  const rows=[[B.on?true:false,B.on?T('Bot server menyala','The server bot is on'):T('Bot server mati','The server bot is off'),sends(B),B.on?'ON':'OFF'],
    [null,T('Aturan masuk','Entry rule'),rule(B),B.breakout?'30m':B.s.tf],
    [B.open?true:null,T('Jam trading','Trading hours'),when(B)+'.',B.always?'24h':B.open?T('buka','open'):T('tutup','closed')],
    [null,T('Ukuran posisi','Position size'),`${size(B)}. ${T('Posisi dikecilkan supaya rugi di stop tidak lebih dari ','The position is made smaller so the loss at the stop stays within ')}${loss(B)}.`,B.maxLoss!=null?'−'+money(B.maxLoss):B.pct+'%'],
    [null,T('Stop loss dan take profit','Stop loss and take profit'),T('Terkirim bersama order dan tersimpan di Binance, jadi tetap jalan walau HP mati.','Sent with the order and kept on Binance, so they work with the phone off.')+(B.breakout?T(' Tidak ada ambil untung sebagian.',' No partial take profit.'):''),B.breakout?'4×':B.s.exit.rr+'×'],
    [null,T('Batas bot','Bot limits'),T(`Paling banyak ${B.maxOpen} posisi terbuka bersamaan. Berhenti sampai besok setelah ${L.losses} trade rugi atau ${L.trades} trade.`,`At most ${B.maxOpen} open at the same time. Stops until tomorrow after ${L.losses} losing trades or ${L.trades} trades.`)+(B.bx&&B.srvDaily?' '+T(`Server juga berhenti membuka posisi Futures kalau rugi hari itu sampai ${B.srvDaily}% saldo.`,`The server also stops opening Futures positions once the day's loss reaches ${B.srvDaily}% of the balance.`):''),`${L.losses} / ${L.trades}`]];
  return {rows,stats:wk?[[T('Trade 7 hari','Trades, 7 days'),wk.length,''],[T('Untung','Won'),wk.length?Math.round(won/wk.length*100)+'%':'—',''],[T('Hasil 7 hari','Result, 7 days'),wk.length?sgn(sum):'—',cls(sum)]]:[],
    note:(B.bx?T('Hasil dari Binance, sesudah biaya. ','Results from Binance, after fees. '):'')+(t?T(`Tes 4 tahun mulai $5,000: ${t[0]} (${t[1]}), dengan penurunan terdalam ${t[2]}. `,`4-year test starting at $5,000: ${t[0]} (${t[1]}), with a deepest drop of ${t[2]}. `):'')+T('Lebih banyak trade yang rugi kecil daripada yang untung besar, jadi rugi beberapa kali berturut-turut itu normal. Hasil masa lalu tidak menjamin hasil ke depan.','Small losses come more often than big wins, so several losses in a row are normal. Past results do not promise future ones.')}; };

/* ---------- checklist for the 30-minute breakout: live, for the coin on screen ---------- */
const K={}; function m30(sym){ const k=K[sym]=K[sym]||{at:0,d:null}; if(Date.now()-k.at>60000&&!k.busy&&!document.hidden){ k.busy=true; fetchK(sym,'30m',300).then(d=>{ if(d.length>SB.BREAKOUT.norm+20) k.d=d; }).catch(()=>{}).finally(()=>{ k.busy=false; k.at=Date.now(); }); } return k.d; }
/* The same high, low and volatility the bot uses (stepBreakout in bot/spec.mjs), for the 30m candle that is forming now. */
function levels(cs){ const G=SB.BREAKOUT, atr=[]; let a=null; cs.forEach((c,i)=>{ const p=i?cs[i-1].c:c.o, tr=Math.max(c.h-c.l,Math.abs(c.h-p),Math.abs(c.l-p)); a=a==null?tr:a+(tr-a)/G.atr; atr.push(a); }); const n=atr.slice(-G.norm-1,-1), l=cs.slice(-G.look); return {hi:Math.max(...l.map(c=>c.h)),lo:Math.min(...l.map(c=>c.l)),atr:a,norm:n.reduce((s,v)=>s+v,0)/n.length}; }
window.__srvCheck=sym=>{ const B=window.__srvBot(); if(!B||B.daytrade) return null; const px=M[sym]&&M[sym].price, open=B.bx&&window.__demoOpen?(window.__demoOpen()||[]).filter(p=>p.s===sym):[], coin=(B.b.symbols||[]).includes(sym), rows=[], pc=v=>v.toFixed(2)+'%';
  if(B.breakout){ const k=m30(sym), v=k&&levels(k); let up=null, dn=null; if(v&&px){ up=(v.hi/px-1)*100; dn=(1-v.lo/px)*100; }
    rows.push([v&&px?(up<0||dn<0?true:null):null,T('Harga menembus batas 20 candle','Price breaks the 20-candle range'),v&&px?up<0?T(`Sekarang di atas ${pfmt(v.hi)}. Long kalau candle 30 menit tutup di atasnya.`,`Now above ${pfmt(v.hi)}. Long if the 30-minute candle closes there.`):dn<0?T(`Sekarang di bawah ${pfmt(v.lo)}. Short kalau candle 30 menit tutup di bawahnya.`,`Now below ${pfmt(v.lo)}. Short if the 30-minute candle closes there.`)
      :T(`Long kalau tutup di atas ${pfmt(v.hi)} (${pc(up)} lagi). Short kalau tutup di bawah ${pfmt(v.lo)} (${pc(dn)} lagi).`,`Long on a close above ${pfmt(v.hi)} (${pc(up)} away). Short on a close below ${pfmt(v.lo)} (${pc(dn)} away).`):T('Memuat candle 30 menit…','Loading the 30-minute candles…')]);
    if(B.s.vol.on) rows.push([v?v.atr>=v.norm:null,T('Pasar cukup bergerak','The market is lively'),v?T(`Gerak rata-rata ${pfmt(v.atr)} per candle, batasnya ${pfmt(v.norm)}.`,`Average move ${pfmt(v.atr)} a candle, needs ${pfmt(v.norm)}.`):'—']); }
  else rows.push([null,B.name,rule(B)]);
  rows.push([B.open,T('Jam trading','Trading hours'),when(B)+'.']);
  rows.push([coin&&!open.length,T('Coin siap','Coin is free'),!coin?T(`Bot tidak memakai ${sym}.`,`The bot does not trade ${sym}.`):open.length?T(`Masih ada posisi ${sym}. Bot tidak menambah sampai posisinya ditutup.`,`There is an open ${sym} position. The bot adds nothing until it closes.`):T(`Belum ada posisi ${sym}.`,`No ${sym} position is open.`)]);
  rows.push([B.on,T('Bot server menyala','Server bot is on'),B.on?sends(B):T('Nyalakan di Pengaturan, bagian Bot 24 jam.','Switch it on in Settings, under 24-hour bot.')]);
  const p=open[0], next=new Date((Math.floor(Date.now()/18e5)+1)*18e5).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  return {tf:B.breakout?'30m':B.s.tf,rows,open:!!p,box:p?`${p.spot?'Spot':p.dir>0?'Long':'Short'} ${sym} ${T('terbuka di','open at')} ${pfmt(p.entry)}${p.sl?` · SL ${pfmt(p.sl)}`:''}${p.tp?` · TP ${pfmt(p.tp)}`:''}`
    :!B.on?T('Bot server mati. Tidak ada posisi baru.','The server bot is off. No new positions.'):(B.breakout?T(`Candle 30 menit berikutnya tutup ${next}. `,`The next 30-minute candle closes at ${next}. `):'')+`${size(B)}, ${T('rugi di stop maksimal','loss at the stop at most')} ${loss(B)}.`}; };

/* The fixed words around the rulebook. The original texts come back after signing out. */
const R=q('#pRules'), old=R&&{h:R.querySelector('h2').textContent,c:R.querySelector('header .cap').textContent,f:R.querySelector('p.fine').textContent};
function around(){ if(!R) return; const B=window.__srvBook(), put=(e,t)=>{ if(e&&e.textContent!==t) e.textContent=t; }; put(R.querySelector('h2'),B?T('Aturan bot','Bot rules'):old.h); put(R.querySelector('header .cap'),B?T('Apa yang dijalankan bot server sekarang','What the server bot runs now'):old.c); put(R.querySelector('p.fine'),B?B.note:old.f); const l=q('#rbLadder'); if(l) l.closest('label').style.display=B?'none':''; }
const all=()=>{ around(); try{ rbRender(); }catch(e){} }; addEventListener('patronos:bot',all); setInterval(()=>{ if(!document.hidden) around(); },3000); setTimeout(around,900);
})();
