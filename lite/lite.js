// Patronos Lite: a calm phone view of the same desk. It only rearranges and mirrors the desk:
// panels (chart, checklist, Trade, rulebook, Positions) are MOVED into tabs, so every handler,
// order path and safety check stays exactly the desk's own. Pro = the desk with every panel.
(function(){
  'use strict';
  var q=function(s,r){ return (r||document).querySelector(s); };
  var T=function(id,en){ return window.__obT?window.__obT(id,en):en; };
  var KEY='patronos.view', TKEY='patronos.ltab';
  var get=function(k,d){ try{ return localStorage.getItem(k)||d; }catch(e){ return d; } };
  var put=function(k,v){ try{ localStorage.setItem(k,v); }catch(e){} };
  var desk=q('main.desk'); if(!desk) return;
  var logo=(q('.top .mark svg')||{}).outerHTML||'';
  var IC={
    home:'<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    chart:'<path d="M4 20V4M4 20h16M8 16v-5M12 16V7M16 16v-3M20 16V9"/>',
    trade:'<path d="M7 4v16M7 4 3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>',
    bot:'<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6"/>',
    explore:'<circle cx="11" cy="11" r="7"/><path d="m16.2 16.2 4.8 4.8M8.5 10v2M13.5 10v2"/>',
    advisory:'<path d="M12 3v9l7.5 5"/><circle cx="12" cy="12" r="9"/>'
  };
  var svg=function(p){ return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'; };
  var TABS=[['home',function(){return T('Beranda','Home');}],['chart',function(){return 'Chart';}],['trade',function(){return 'Trade';}],['bot',function(){return 'Bot';}],['explore',function(){return 'Explore';}],['advisory',function(){return T('Analisa','Advisory');}]];

  /* ---------- tag the desk's panels with the tab they belong to ---------- */
  function sec(el){ return el&&el.closest('main.desk>section'); }
  function tagPanels(){
    var hero=sec(q('#livePos')), ck=sec(q('#checklist'));
    if(hero) hero.setAttribute('data-lt','chart'); if(ck) ck.setAttribute('data-lt','chart');
    var tr=q('#pTrade'); if(tr) tr.setAttribute('data-lt','trade');
    var ru=q('#pRules'); if(ru) ru.setAttribute('data-lt','bot');
    var po=q('#pPos'); if(po) po.setAttribute('data-lt','bot');
    var ad=q('#pAI'); if(ad) ad.setAttribute('data-lt','advisory');
  }

  /* ---------- Lite header, home, bot hero, tab bar ---------- */
  var bar=document.createElement('div'); bar.className='ltbar';
  var tabs=document.createElement('nav'); tabs.className='lttabs';
  var home=document.createElement('section'); home.id='ltHome'; home.setAttribute('data-lt','home');
  var bot=document.createElement('section'); bot.id='ltBot'; bot.setAttribute('data-lt','bot');
  function build(){
    bar.innerHTML='<div class="ltbrand">'+logo+'<span>Patronos</span></div><div class="ltright"><div class="ltseg" role="group" aria-label="'+T('Versi aplikasi','App version')+'"><button type="button" data-v="lite" aria-pressed="true">Lite</button><button type="button" data-v="pro" aria-pressed="false">Pro</button></div><button type="button" class="ltico" id="ltSet" aria-label="'+T('Pengaturan','Settings')+'">'+svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>')+'</button></div>';
    tabs.setAttribute('aria-label',T('Navigasi utama','Main navigation'));
    tabs.innerHTML=TABS.map(function(t){ return '<button type="button" data-t="'+t[0]+'">'+svg(IC[t[0]])+'<span>'+t[1]()+'</span></button>'; }).join('');
    home.innerHTML='<div class="lthero"><canvas id="ltFx" aria-hidden="true"></canvas><p class="lth-lbl">'+T('Saldo akun','Account balance')+' <span class="lth-badge" id="ltAcct">PAPER</span></p>'+
      '<p class="lth-nav" id="ltNav">—</p><p class="lth-day" id="ltDay">— <span>'+T('hari ini','today')+'</span></p><p class="lth-split" id="ltSplit" hidden></p><p class="lth-hint">'+T('Sentuh dan geser untuk menggerakkan arus pasar','Touch and drag to stir the market flow')+'</p></div>'+
      '<div class="ltcard"><div class="ltrow"><div><div class="ltbot-t"><i id="ltDot"></i><span id="ltBotT">Bot</span></div><div class="ltsub" id="ltBotS"></div></div><button type="button" class="ltsw" id="ltSw" aria-pressed="false" aria-label="Bot"></button></div>'+
      '<div class="ltgrid3"><div><p>'+T('Strategi','Strategy')+'</p><b id="ltStrat" style="font-family:var(--sans)">Day Trade</b></div><div><p>'+T('Posisi terbuka','Open positions')+'</p><b id="ltOpen">0</b></div><div><p>'+T('Hari ini','Today')+'</p><b id="ltDay2">—</b></div></div></div>'+
      '<div class="ltsec"><h2><span>'+T('Posisi terbuka','Open positions')+'</span><button type="button" data-go="chart">'+T('Lihat di chart','View on chart')+'</button></h2><div id="ltPos" class="livepos"></div></div>'+
      '<div class="ltsec"><h2><span>'+T('Pasar','Markets')+'</span><button type="button" data-go="chart">'+T('Buka chart','Open chart')+'</button></h2><div class="ltgal" id="ltGal"></div></div>';
    bot.innerHTML='<p class="ltk">'+T('Strategi aktif','Active strategy')+'</p><h1 class="lth1" id="ltSName">Patronos Day Trade</h1>'+
      '<p class="ltlead" id="ltSLead"></p><div class="ltbtns"><button type="button" class="pri" data-click="#sbBtn">'+T('Setelan bot','Bot settings')+'</button><button type="button" data-click="#btnRes">'+T('Hasil','Results')+'</button></div>';
  }
  function session(){
    try{
      var now=new Date(), ny=new Date(now.toLocaleString('en-US',{timeZone:'America/New_York'})), off=now-ny;
      var a=new Date(ny); a.setHours(9,30,0,0); var b=new Date(ny); b.setHours(11,30,0,0);
      var loc=T('id-ID','en-GB'), f=function(d){ return new Date(d.getTime()+off).toLocaleTimeString(loc,{hour:'2-digit',minute:'2-digit'}); };
      var tz=(new Date().toLocaleTimeString(loc,{timeZoneName:'short'}).split(' ').pop())||'';
      return f(a).replace('.',':')+'–'+f(b).replace('.',':')+' '+tz;
    }catch(e){ return ''; }
  }
  /* ---------- mirror the desk's live values ---------- */
  var txt=function(s){ var e=q(s); return e?e.textContent.trim():''; };
  /* The 24/7 server bot when there is one (it is what trades on Binance), else the bot inside the app. */
  var srv=function(){ return window.__srvBot?window.__srvBot():null; }, swBusy=false;
  function flip(){ var B=srv(), ab=q('#autoBtn'); if(!B){ if(ab) ab.click(); setTimeout(refresh,60); return; } if(swBusy) return; swBusy=true; refresh();
    var say=function(t){ if(window.__ltData&&window.__ltData.toast) window.__ltData.toast(t); };
    window.__obAcct.save({enabled:!B.on}).then(function(){ say(B.on?T('Bot server mati. Tidak ada posisi baru. Posisi yang terbuka tetap dijaga SL dan TP.','Server bot off. No new positions. Open positions keep their SL and TP.'):T('Bot server menyala. Cek pertama dalam 5 menit.','Server bot on. First check within 5 minutes.')); },function(e){ say(T('Belum tersimpan: ','Not saved: ')+String(e&&e.message||e)); }).then(function(){ swBusy=false; refresh(); }); }
  var hist={};
  function spark(s,col){
    var d=window.__ltData, v=d&&d.closes?d.closes(s):null;
    if(!v||v.length<2){ v=hist[s]||[]; }
    if(!v||v.length<2) return '';
    var lo=Math.min.apply(null,v), hi=Math.max.apply(null,v), n=v.length;
    var pts=v.map(function(p,i){ return (i*160/(n-1)).toFixed(1)+','+(92-(p-lo)/((hi-lo)||1)*84).toFixed(1); }).join(' ');
    return '<svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="'+pts+' 160,100 0,100" fill="'+col+'" fill-opacity="0.13"/><polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>';
  }
  function markets(){
    var out=[], seen={};
    Array.prototype.forEach.call(document.querySelectorAll('#tk>span'),function(sp){
      var b=sp.querySelector('b'), c=sp.querySelector('span'); if(!b||!c) return; var s=b.textContent.trim(); if(seen[s]||s==='Feed') return; seen[s]=1;
      var price=(sp.childNodes[1]&&sp.childNodes[1].textContent||'').trim(), ch=c.textContent.trim();
      out.push({s:s,p:price,ch:ch,up:ch.charAt(0)!=='-'&&ch.charAt(0)!=='−'});
      var num=parseFloat(price.replace(/,/g,'')); if(!isNaN(num)){ (hist[s]=hist[s]||[]).push(num); if(hist[s].length>60) hist[s].shift(); }
    });
    return out;
  }
  var lastGal='', lastPos=null;
  function refresh(){
    if(!document.body.classList.contains('lite')) return;
    var nav=q('#ltNav'); if(!nav) return;
    var nv=txt('#hEq')||'—'; if(nav.textContent!==nv){ var was=nav.textContent; nav.textContent=nv; if(was!=='—'&&window.__ltFx) window.__ltFx.flash(); }
    var sp=q('#ltSplit'), dn=null; try{ dn=window.__demoNav&&window.__demoNav(); }catch(e){}
    if(sp){ if(dn&&isFinite(dn.fut)&&isFinite(dn.total)){ var f=function(v){ return '\x24'+Math.round(v).toLocaleString('en-US'); };
      sp.innerHTML='<b>Futures USDT</b> '+f(dn.fut)+' <i>·</i> <b>Spot</b> '+f(dn.total-dn.fut)+'<br><span>'+T('USDC dan koin bawaan Binance Demo tidak dihitung, karena bot tidak memakainya.','USDC and Binance Demo starter coins are not counted, the bot does not use them.')+'</span>'; sp.hidden=false; }
      else sp.hidden=true; }
    var day=txt('#hDay')||'—', dEl=q('#ltDay'); dEl.firstChild.nodeValue=day+' ';
    var neg=/^[-−]/.test(day); dEl.style.color=day==='—'?'var(--muted)':neg?'var(--down)':'var(--up)';
    var d2=q('#ltDay2'); d2.textContent=day; d2.style.color=dEl.style.color;
    var acct=txt('#acctBadge'); q('#ltAcct').textContent=dn?'BINANCE DEMO':acct||'PAPER';
    var B=srv(), ab=q('#autoBtn'), on=B?B.on:!!ab&&(ab.getAttribute('aria-pressed')==='true'||/on$/i.test(ab.textContent.trim()));
    q('#ltSw').disabled=swBusy; q('#ltSw').setAttribute('aria-pressed',String(on)); q('#ltSw').setAttribute('aria-label',on?T('Matikan bot','Turn bot off'):T('Nyalakan bot','Turn bot on'));
    q('#ltDot').className=on?'on':''; q('#ltBotT').textContent=on?T('Bot aktif','Bot on'):T('Bot mati','Bot off');
    var hm='ny'; try{ hm=window.__ltData&&window.__ltData.hours?window.__ltData.hours():'ny'; }catch(e){}
    var ses=hm==='ny'?session():'', when=B?(B.always?T('scan 24 jam','scans 24 hours'):T('jam ','hours ')+B.hours+(B.weekdays?T(', Senin sampai Jumat',', Monday to Friday'):'')):hm==='any'?T('scan 24 jam','scans 24 hours'):hm.indexOf('sess:')===0?T('jam pilihan ','your hours ')+hm.slice(5):(ses?T('sesi NY ','NY session ')+ses:'');
    q('#ltBotS').textContent=(on?T('Menunggu setup','Waiting for a setup'):T('Tidak membuka posisi baru','Opens no new trades'))+(when?' · '+when:'');
    var lp=q('#livePos'), tgt=q('#ltPos');
    if(lp){ var c=lp.cloneNode(true); c.removeAttribute('id'); Array.prototype.forEach.call(c.querySelectorAll('[id]'),function(x){ x.removeAttribute('id'); });
      Array.prototype.forEach.call(c.querySelectorAll('button'),function(x){ x.setAttribute('tabindex','-1'); x.setAttribute('aria-hidden','true'); });
      if(window.__cnHas) Array.prototype.forEach.call(c.querySelectorAll('.lp[data-lsym]'),function(x){ if(window.__cnHas(x.dataset.lsym)) x.remove(); });
      if(c.innerHTML!==lastPos){ lastPos=c.innerHTML; tgt.innerHTML=lastPos; } // only when something changed, so nothing flickers
      var n=lp.querySelectorAll('.lp').length; var sp0=dn&&dn.open>n?dn.open-n:0; q('#ltOpen').textContent=n+(sp0?' + '+sp0+' Spot':'');
      if(!n&&!tgt.textContent.trim()) lastPos=null, tgt.innerHTML='<div class="lpnone">'+T('Belum ada posisi.','No open positions.')+'</div>'; }
    var ms=markets(), html=ms.map(function(m){ var col=m.up?getComputedStyle(document.documentElement).getPropertyValue('--up').trim()||'#7DB86A':getComputedStyle(document.documentElement).getPropertyValue('--down').trim()||'#E2665D';
      return '<button type="button" class="ltart" data-sym="'+m.s.replace(/[^A-Z0-9]/gi,'')+'"><div class="fr">'+spark(m.s,col)+'</div><div class="cap2"><b>'+m.s.replace(/[^A-Z0-9]/gi,'')+'<span> / USDT</span></b><div class="pr"><span>'+m.p.replace(/[<>&"]/g,'')+'</span><span style="color:'+col+'">'+m.ch.replace(/[<>&"]/g,'')+'</span></div></div></button>'; }).join('');
    if(html!==lastGal){ lastGal=html; q('#ltGal').innerHTML=html; }
    var sn=B&&B.name||'Patronos Day Trade', w=B&&window.__srvWords(); if(q('#ltSName').textContent!==sn){ q('#ltSName').textContent=sn; q('#ltStrat').textContent=sn.replace(/^Patronos /,''); }
    var sb=q('#sbBtn'); q('#ltSLead').textContent=w?w.rule+' '+w.sends:T('Masuk otomatis saat semua syarat di checklist terpenuhi. Stop loss dan target ikut terkirim bersama order.','Enters automatically when every checklist rule is met. Stop loss and target go out with the order.');
    var bb=bot.querySelector('[data-click="#sbBtn"]'); if(bb) bb.hidden=!sb;
  }
  /* ---------- switching ---------- */
  function setTab(t,scroll){
    document.body.setAttribute('data-ltab',t); put(TKEY,t);
    Array.prototype.forEach.call(tabs.querySelectorAll('button'),function(b){ if(b.dataset.t===t) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current'); });
    if(scroll!==false) scrollTo(0,0);
    desk.classList.remove('ltenter'); void desk.offsetWidth; desk.classList.add('ltenter');
    setTimeout(function(){ try{ dispatchEvent(new Event('resize')); }catch(e){} },40);
    refresh();
  }
  function setView(v){
    var lite=v==='lite'; document.body.classList.toggle('lite',lite); put(KEY,v);
    Array.prototype.forEach.call(document.querySelectorAll('.ltseg button'),function(b){ b.setAttribute('aria-pressed',String(b.dataset.v===v)); });
    if(lite) setTab(get(TKEY,'home'),false); else document.body.removeAttribute('data-ltab');
    setTimeout(function(){ try{ dispatchEvent(new Event('resize')); dispatchEvent(new Event('patronos:view')); }catch(e){} },40);
  }
  function proSwitch(){
    var tools=q('.top .tools'); if(!tools||q('#ltProSeg')) return;
    var s=document.createElement('div'); s.className='ltseg ltpro'; s.id='ltProSeg'; s.setAttribute('role','group'); s.setAttribute('aria-label',T('Versi aplikasi','App version'));
    s.innerHTML='<button type="button" data-v="lite" aria-pressed="false">Lite</button><button type="button" data-v="pro" aria-pressed="true">Pro</button>';
    tools.insertBefore(s,tools.firstChild);
  }
  function init(){
    build(); tagPanels();
    document.body.insertBefore(bar,document.body.firstChild===null?null:q('header.top')||document.body.firstChild);
    desk.insertBefore(bot,q('#pRules')||null); desk.insertBefore(home,desk.firstChild);
    document.body.appendChild(tabs); proSwitch();
    document.addEventListener('click',function(e){
      var v=e.target.closest('.ltseg [data-v]'); if(v){ var go=function(){ setView(v.dataset.v); }; if(window.__cnSwap&&get(KEY,'lite')!==v.dataset.v) window.__cnSwap(v,go); else go(); return; }
      var t=e.target.closest('.lttabs [data-t]'); if(t){ setTab(t.dataset.t); return; }
      var g=e.target.closest('#ltHome [data-go]'); if(g){ setTab(g.dataset.go); return; }
      var a=e.target.closest('#ltHome .ltart'); if(a){ var st=q('#symTabs [data-s="'+a.dataset.sym+'"]')||Array.prototype.find.call(document.querySelectorAll('#symTabs button'),function(x){ return x.textContent.trim().indexOf(a.dataset.sym)===0; }); if(st) st.click(); setTab('chart'); return; }
      if(e.target.closest('#ltSw')){ flip(); return; }
      if(e.target.closest('#ltSet')){ var sb=q('#setBtn'); if(sb) sb.click(); return; }
      var c=e.target.closest('#ltBot [data-click]'); if(c){ var x=q(c.dataset.click); if(x) x.click(); }
    });
    setView(get(KEY,'lite')==='lite'?'lite':'pro');   // older versions also stored 'full' or 'simple' here
    setInterval(refresh,1500);
    new MutationObserver(function(){ tagPanels(); }).observe(desk,{childList:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',function(){ setTimeout(init,0); }); else setTimeout(init,0);
})();
