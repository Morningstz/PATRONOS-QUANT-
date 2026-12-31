// Puts the sculpture into Lite and Pro and lets it read the account. Display only: it reads text the desk already shows
// (balance, today, open positions, bot switch) and never calls an order, a setting or the server.
(function(){
  'use strict';
  var q=function(s,r){ return (r||document).querySelector(s); }, T=function(id,en){ return window.__obT?window.__obT(id,en):en; };
  var O=window.__orb, RM=matchMedia('(prefers-reduced-motion: reduce)'), html=document.documentElement;
  var num=function(s){ var m=/([-−]?)[^\d-−]*([\d.,]+)\s*([kKmM]?)/.exec(String(s||'')); if(!m) return NaN; var v=parseFloat(m[2].replace(/,/g,''))*(m[3]?/k/i.test(m[3])?1e3:1e6:1); return m[1]?-v:v; };
  // half full = nothing won or lost today; +2% of the balance is nearly full, -2% nearly empty
  var level=function(day,nav){ if(!isFinite(day)||!(nav>0)) return 0; return Math.tanh(day/nav*100/1.6)*.68; };
  window.__cnLevel=level; window.__cnNum=num;
  function words(el){ if(!el||RM.matches||el.querySelector('.cn-ch')) return; var t=el.textContent, i=0; if(!t.trim()||t.length>60) return; el.setAttribute('aria-label',t); el.textContent='';
    t.split(' ').forEach(function(w,k){ if(k) el.appendChild(document.createTextNode(' ')); var s=document.createElement('span'); s.className='cn-w'; s.setAttribute('aria-hidden','true'); Array.from(w).forEach(function(c){ var b=document.createElement('span'); b.className='cn-ch'; b.style.setProperty('--i',i++); b.textContent=c; s.appendChild(b); }); el.appendChild(s); });
    setTimeout(function(){ if(el.querySelector('.cn-ch')&&el.textContent===t) el.textContent=t; el.removeAttribute('aria-label'); },1150+i*34); }
  var pro=document.createElement('section'); pro.className='cnpro'; pro.setAttribute('aria-label',T('Ringkasan akun','Account summary'));
  pro.innerHTML='<p class="k"></p><p class="n">—</p><p class="d"><b>—</b><span class="b"></span></p>';
  var legend=false;
  function hint(){ var H=q('.lthero'), h=q('.lth-hint'), b=q('.cn-why'); if(!H||!h) return; H.classList.toggle('why',legend); if(b){ b.setAttribute('aria-expanded',legend); b.textContent=legend?T('Tutup','Close'):T('Arti gambar ini','What the picture shows'); }
    h.textContent=T('Emas di dalam patung naik saat hari ini untung dan turun saat rugi. Lubang hitam menyala saat bot aktif. Tiap planet kecil adalah satu posisi terbuka: hijau untung, merah rugi.','The gold inside the monument rises when today is up and falls when it is down. The black hole burns when the bot is on. Each small planet is one open position: green winning, red losing.'); }
  function lite(){ return document.body.classList.contains('lite'); }
  function read(){
    var nt=(q('#hEq')||{}).textContent||'', dt=(q('#hDay')||{}).textContent||'', B=null; try{ B=window.__srvBot?window.__srvBot():null; }catch(e){}
    var ab=q('#autoBtn'), on=B?!!B.on:!!ab&&ab.getAttribute('aria-pressed')==='true', day=num(dt), nav=num(nt), l=level(day,nav);
    if(isFinite(day)){ if(read.day!=null&&day>read.day) O.set({heat:1,hot:2.5}); read.day=day; }
    var at=O.get('mode'); O.set({lvlTo:l,arcTo:1,formTo:1,ringTo:at==='fort'||at==='orbit'||at==='swarm'?O.get('ringTo'):on?1:0,beads:Array.from(document.querySelectorAll('#livePos .lp')).slice(0,8).map(function(p){ return p.classList.contains('down')?-1:1; })});
    var lv=Math.round((l+1)*50)+'%'; if(lv!==read.lv){ read.lv=lv; var bl=q('.ltbrand .lv'); if(bl) bl.style.setProperty('--level',lv); }
    var np=document.querySelectorAll('#livePos .lp').length, st=(on?T('Bot aktif','Bot on'):T('Bot mati','Bot off'))+' · '+(np?np+T(' posisi terbuka',np>1?' open positions':' open position'):T('belum ada posisi','no open positions')), se=q('.cn-st'); if(se&&se.textContent!==st) se.innerHTML='<i class="'+(on?'on':'')+'"></i>'+st;
    if(!lite()){ var n=q('.n',pro), d=q('.d b',pro), dn=null; try{ dn=window.__demoNav&&window.__demoNav(); }catch(e){}
      q('.k',pro).textContent=T('Saldo akun','Account balance')+' · '+(dn?'Binance Demo':(q('#acctBadge')||{}).textContent||'Paper'); if(n.textContent!==nt&&nt) n.textContent=nt;
      d.textContent=dt.trim()+' '+T('hari ini','today'); d.style.color=day<0?'var(--down)':day>0?'var(--up)':'var(--muted)';
      var s=q('.d .b',pro); if(s.textContent!==st) s.innerHTML='<i class="'+(on?'on':'')+'"></i>'+st; }
  }
  // where the figure stands in each picture
  var inLite=function(w,h){ return w>880?{x:.72,y:.56,r:Math.min(h*.40,w*.22)}:w>620?{x:.60,y:.44,r:Math.min(w*.34,h*.31)}:{x:.5,y:.41,r:Math.min(w*.41,h*.265)}; }, inPro=function(w,h){ return w>680?{x:w>900?.77:.74,y:.60,r:h*.40}:{x:.66,y:.45,r:h*.29}; };
  function frame(){ var h=O.get('host'), M=window.__cnTrade.host, dark=getComputedStyle(document.body).getPropertyValue('--heroTop').trim().charAt(0)==='-'; O.set({fade:h&&(h===M||h===window.__cnPlaces.city||h===window.__cnPlaces.orbit||h.classList.contains('lthero')||h.classList.contains('xp-st'))&&innerWidth<960&&dark?1:0}); }
  function home(){ if(document.getElementById('intro')&&window.__pxIntro&&window.__pxIntro()) return; var tb=document.body.getAttribute('data-ltab'); if(lite()){ if(tb==='home'){ if(O.get('host')===window.__cnTrade.host&&!RM.matches) O.set({zoom:.34,zoomTo:0}); O.to(q('.lthero'),inLite); } else if(tb==='chart'||tb==='trade'){ O.to(window.__cnTrade.host,window.__cnTrade.shape,'ridge'); window.__cnTrade.tick(); } else if(tb==='bot'){ O.to(window.__cnPlaces.city,window.__cnPlaces.shapeC,'fort'); } else if(tb==='advisory'){ O.to(window.__cnPlaces.orbit,window.__cnPlaces.shapeO,'orbit'); } else if(tb==='explore'&&window.__xpStage) window.__xpStage(true); } else if(!window.__xpStage||!window.__xpStage()) O.to(pro,inPro); frame(); read(); window.__cnPlaces.tick(); }
  window.__cnHome=home;
  function blob(){ var tabs=q('.lttabs'), b=q('.cn-blob'); if(!tabs) return; if(!b){ b=document.createElement('i'); b.className='cn-blob'; b.setAttribute('aria-hidden','true'); tabs.appendChild(b); } var i=Array.prototype.findIndex.call(tabs.querySelectorAll('button'),function(x){ return x.getAttribute('aria-current')==='page'; }); if(i<0||b.dataset.i===String(i)) return; b.dataset.i=i; b.style.setProperty('--t',i); b.style.setProperty('--n',tabs.querySelectorAll('button').length); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  function speak(){ var t=document.body.getAttribute('data-ltab'); if(!lite()) words(q('.n',pro)); else if(t==='bot') words(q('#ltSName')); else if(t==='home') words(q('#ltNav')); }
  // Lite <-> Pro: the new view opens as a circle from the button that was pressed
  window.__cnSwap=function(btn,go){ if(!document.startViewTransition||RM.matches){ go(); return; } var r=btn.getBoundingClientRect(); html.style.setProperty('--sx',(r.left+r.width/2)+'px'); html.style.setProperty('--sy',(r.top+r.height/2)+'px'); html.classList.add('cn-swap');
    var v=document.startViewTransition(function(){ go(); scrollTo(0,0); home(); O.spin(); }); var end=function(){ html.classList.remove('cn-swap'); }; v.finished.then(end,end); if(v.ready) v.ready.catch(function(){}); };
  // panels rise out of the ground the first time they are scrolled to. The class goes away again, so nothing that opens
  // over the whole screen from inside a panel is held back by it
  function depth(){ if(RM.matches||!('IntersectionObserver' in window)) return; var t0=performance.now(), io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(!e.isIntersecting) return; var x=e.target; io.unobserve(x); if(e.boundingClientRect.top<innerHeight*.55||performance.now()-t0<1200) return; x.classList.add('cn-rise'); x.addEventListener('animationend',function f(v){ if(v.target!==x) return; x.classList.remove('cn-rise'); x.removeEventListener('animationend',f); }); }); });
    document.querySelectorAll('main.desk>section.p,#ltHome>.ltcard,#ltHome>#ltBrief,#ltHome>.ltsec').forEach(function(x){ if(x.id!=='ltHome'&&x.id!=='ltBot') io.observe(x); });
    if(matchMedia('(hover:hover)').matches) document.addEventListener('pointermove',function(e){ var c=e.target.closest&&e.target.closest('.bp-g button,.ltgal>*,.cntrip'); if(!c) return; c.classList.add('cn-tilt'); var r=c.getBoundingClientRect(); c.style.setProperty('--rx',((e.clientX-r.left)/r.width-.5).toFixed(3)); c.style.setProperty('--ry',((e.clientY-r.top)/r.height-.5).toFixed(3)); },{passive:true}); }
  function init(){
    var hero=q('.lthero'), desk=q('main.desk'), old=q('#ltFx'); if(!hero||!desk||!q('.lttabs')){ if((init.n=(init.n||0)+1)<60) setTimeout(init,100); return; }
    if(old) old.remove(); desk.insertBefore(pro,desk.firstChild);
    var br=q('.ltbrand>svg'); if(br){ var w=document.createElement('span'); w.className='lv'; br.replaceWith(w); w.appendChild(br); w.appendChild(br.cloneNode(true)); }
    window.__cnTrade.mount(desk,pro); window.__cnPlaces.mount(desk); [q('#ltNav'),q('.n',pro),q('.cnmk .n')].forEach(window.__cnRoll);
    var a=q('#iEnter'), b=q('#iDoss'), g=q('.itag'); if(a) a.textContent=T('Masuk','Enter'); if(b) b.textContent=T('Tentang Patronos','About Patronos'); if(g) g.textContent=T('Bot, chart, dan risiko dalam satu tempat.','Bot, charts and risk in one place.');
    addEventListener('resize',frame);
    addEventListener('scroll',function(){ var s=O.get('host'); if(s&&!RM.matches) O.set({scrTo:Math.max(0,Math.min(1,(O.get('mode')==='swarm'?20-s.getBoundingClientRect().top:scrollY)/(s.clientHeight||600)))}); },{passive:true});
    var hh=q('.lth-hint',hero), w1=document.createElement('p'), w2=document.createElement('button'); w1.className='cn-st'; w2.className='cn-why'; w2.type='button'; q('.lth-day',hero).after(w1); hh.before(w2); hero.appendChild(hh); hero.appendChild(w2); w2.addEventListener('click',function(){ legend=!legend; hint(); });
    depth(); hint(); blob(); home(); read(); setInterval(function(){ if(!document.hidden) read(); },1500);
    var tap=function(e){ if(e.target.closest('button,a')) return; O.splash(); }; hero.addEventListener('click',tap); pro.addEventListener('click',function(){ O.splash(); });
    var last='', order=['lhome','lchart','ltrade','lbot','lexplore','ladvisory'], on=function(){ var k=lite()?'l'+document.body.getAttribute('data-ltab'):'p'; if(k===last) return;
      // the camera moves the way you went: a screen further right comes in from the right. Chart and Trade share one dune, which stays
      var two=function(x){ return x==='lchart'||x==='ltrade'; }; desk.style.setProperty('--dir',order.indexOf(k)<order.indexOf(last)?-1:1); desk.classList.toggle('cn-stay',two(k)&&two(last)); last=k; if(k==='lchart'){ var s=q('#symTabs [aria-pressed=true]'); if(s) s.parentNode.scrollLeft=s.offsetLeft-s.parentNode.offsetLeft-20; } blob(); home(); speak(); };
    new MutationObserver(on).observe(document.body,{attributes:true,attributeFilter:['class','data-ltab']}); last=lite()?'l'+document.body.getAttribute('data-ltab'):'p';
    var intro=document.getElementById('intro'); if(intro) new MutationObserver(function(m,o){ if(!intro.classList.contains('gone')) return; o.disconnect(); html.classList.remove('cn-dive'); home(); if(!RM.matches) O.set({zoom:.9}); O.set({zoomTo:0}); speak(); setTimeout(O.warm,1600); }).observe(intro,{attributes:true,attributeFilter:['class']});
  }
  init();
})();
