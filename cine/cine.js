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
  function hint(){ var h=q('.lth-hint'); if(h) h.textContent=legend?T('Cincin menyala dan mata terbuka: bot aktif. Tiap butir di cincin: satu posisi terbuka, hijau untung, merah rugi.','Ring lit and eyes open: bot on. Each bead on the ring: one open position, green winning, red losing.'):T('Emas cair di dalam logo naik saat hari ini untung dan turun saat rugi. Ketuk logonya.','The molten gold inside the mark rises when today is up and falls when it is down. Tap it.'); }
  function lite(){ return document.body.classList.contains('lite'); }
  function read(){
    var nt=(q('#hEq')||{}).textContent||'', dt=(q('#hDay')||{}).textContent||'', B=null; try{ B=window.__srvBot?window.__srvBot():null; }catch(e){}
    var ab=q('#autoBtn'), on=B?!!B.on:!!ab&&ab.getAttribute('aria-pressed')==='true', day=num(dt), nav=num(nt), l=level(day,nav);
    if(isFinite(day)){ if(read.day!=null&&day>read.day) O.set({heat:1,hot:2.5}); read.day=day; }
    O.set({lvlTo:l,arcTo:1,ringTo:on?1:0,beads:Array.from(document.querySelectorAll('#livePos .lp')).slice(0,8).map(function(p){ return p.classList.contains('down')?-1:1; })});
    document.body.style.setProperty('--level',Math.round((l+1)*50)+'%');
    if(!lite()){ var n=q('.n',pro), d=q('.d b',pro), dn=null; try{ dn=window.__demoNav&&window.__demoNav(); }catch(e){}
      q('.k',pro).textContent=T('Saldo akun','Account balance')+' · '+(dn?'Binance Demo':(q('#acctBadge')||{}).textContent||'Paper'); if(n.textContent!==nt&&nt) n.textContent=nt;
      d.textContent=dt.trim()+' '+T('hari ini','today'); d.style.color=day<0?'var(--down)':day>0?'var(--up)':'var(--muted)';
      var s=q('.d .b',pro), k=document.querySelectorAll('#livePos .lp').length, t=(on?T('Bot aktif','Bot on'):T('Bot mati','Bot off'))+' · '+(k?k+T(' posisi terbuka',k>1?' open positions':' open position'):T('belum ada posisi','no open positions')); if(s.textContent!==t) s.innerHTML='<i class="'+(on?'on':'')+'"></i>'+t; }
  }
  // where the figure stands in each picture
  var inLite=function(w,h){ return w>880?{x:.735,y:.53,r:Math.min(h*.455,w*.24)}:w>620?{x:.60,y:.43,r:Math.min(w*.38,h*.375)}:{x:.49,y:.395,r:Math.min(w*.462,h*.30)}; }, inPro=function(w,h){ return w>680?{x:w>900?.79:.75,y:.52,r:h*.47}:{x:.62,y:.44,r:h*.37}; };
  function home(){ if(document.getElementById('intro')&&window.__pxIntro&&window.__pxIntro()) return; if(lite()){ if(document.body.getAttribute('data-ltab')==='home') O.to(q('.lthero'),inLite); } else O.to(pro,inPro); read(); }
  function blob(){ var tabs=q('.lttabs'), b=q('.cn-blob'); if(!tabs) return; if(!b){ b=document.createElement('i'); b.className='cn-blob'; b.setAttribute('aria-hidden','true'); tabs.appendChild(b); } var i=Array.prototype.findIndex.call(tabs.querySelectorAll('button'),function(x){ return x.getAttribute('aria-current')==='page'; }); if(i<0||b.dataset.i===String(i)) return; b.dataset.i=i; b.style.setProperty('--t',i); b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  function speak(){ var t=document.body.getAttribute('data-ltab'); if(!lite()) words(q('.n',pro)); else if(t==='bot') words(q('#ltSName')); else if(t==='home') words(q('#ltNav')); }
  // Lite <-> Pro: the new view opens as a circle from the button that was pressed
  window.__cnSwap=function(btn,go){ if(!document.startViewTransition||RM.matches){ go(); return; } var r=btn.getBoundingClientRect(); html.style.setProperty('--sx',(r.left+r.width/2)+'px'); html.style.setProperty('--sy',(r.top+r.height/2)+'px'); html.classList.add('cn-swap');
    var v=document.startViewTransition(function(){ go(); scrollTo(0,0); home(); O.spin(); }); var end=function(){ html.classList.remove('cn-swap'); }; v.finished.then(end,end); if(v.ready) v.ready.catch(function(){}); };
  function init(){
    var hero=q('.lthero'), desk=q('main.desk'), old=q('#ltFx'); if(!hero||!desk||!q('.lttabs')){ if((init.n=(init.n||0)+1)<60) setTimeout(init,100); return; }
    if(old) old.remove(); desk.insertBefore(pro,desk.firstChild);
    var br=q('.ltbrand>svg'); if(br){ var w=document.createElement('span'); w.className='lv'; br.replaceWith(w); w.appendChild(br); w.appendChild(br.cloneNode(true)); }
    var a=q('#iEnter'), b=q('#iDoss'), g=q('.itag'); if(a) a.textContent=T('Masuk','Enter'); if(b) b.textContent=T('Tentang Patronos','About Patronos'); if(g) g.textContent=T('Bot, chart, dan risiko dalam satu tempat.','Bot, charts and risk in one place.');
    addEventListener('scroll',function(){ var s=O.get('host'); if(s&&!RM.matches) O.set({scrTo:Math.max(0,Math.min(1,scrollY/(s.clientHeight||600)))}); },{passive:true});
    hint(); blob(); home(); read(); setInterval(function(){ if(!document.hidden) read(); },1500);
    var tap=function(e){ if(e.target.closest('button,a')) return; O.splash(); legend=!legend; hint(); }; hero.addEventListener('click',tap); pro.addEventListener('click',function(){ O.splash(); });
    var last='', on=function(){ var k=lite()?'l'+document.body.getAttribute('data-ltab'):'p'; if(k===last) return; last=k; blob(); home(); speak(); };
    new MutationObserver(on).observe(document.body,{attributes:true,attributeFilter:['class','data-ltab']}); last=lite()?'l'+document.body.getAttribute('data-ltab'):'p';
    var intro=document.getElementById('intro'); if(intro) new MutationObserver(function(m,o){ if(!intro.classList.contains('gone')) return; o.disconnect(); html.classList.remove('cn-dive'); home(); if(!RM.matches) O.set({zoom:.9}); O.set({zoomTo:0}); speak(); }).observe(intro,{attributes:true,attributeFilter:['class']});
  }
  init();
})();
