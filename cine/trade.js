// Life on the trading screens. Display only: it reads prices, open positions and closed trades the desk already shows and
// never calls an order, a setting or the server.
//  1. The dune: over Chart and Trade the ridge IS the last 64 closing prices of the coin on screen.
//  2. The journey: every open position with a stop and a target is a traveller between the two.
//  3. The moment: a trade that closes in profit while the app is open gets three seconds of cinema, but only a quiet line
//     while an order is being filled in. A loss always gets the quiet line.
//  4. Numbers roll instead of jumping.
(function(){
  'use strict';
  var q=function(s,r){ return (r||document).querySelector(s); }, T=function(id,en){ return window.__obT?window.__obT(id,en):en; };
  var O=window.__orb, RM=matchMedia('(prefers-reduced-motion: reduce)'), safe=function(f,d){ try{ var v=f(); return v==null?d:v; }catch(e){ return d; } };
  var D=function(){ return window.__cnDesk; };
  var esc=function(s){ return String(s).replace(/[&<>"]/g,function(c){ return '&#'+c.charCodeAt(0)+';'; }); };

  /* ---------- rolling numbers ---------- */
  function roll(el){ var t=el.textContent, o=el.__t; if(o===t) return; el.__t=t; if(RM.matches||o==null||o==='—'||document.hidden||t.length>18||!el.offsetParent) return;
    var N=window.__cnNum, dn=N&&N(t)<N(o), h='', k=0; for(var i=t.length-1;i>=0;i--){ var c=t[i], b=o[o.length-t.length+i]||''; h=(c!==b&&/\d/.test(c)?'<span class="cn-r'+(dn?' dn':'')+'" data-o="'+esc(/\d/.test(b)?b:'')+'" style="--k:'+(k++)+'"><i>'+c+'</i></span>':esc(c))+h; } el.innerHTML=h; }
  window.__cnRoll=function(el){ if(!el||el.__mo) return; el.__t=el.textContent; (el.__mo=new MutationObserver(function(){ roll(el); })).observe(el,{childList:true,characterData:true,subtree:true}); };

  /* ---------- the journey of a position ---------- */
  var base=function(s){ return String(s||'').replace(/USDT$/,''); };
  function trips(){ var out=[]; safe(function(){ out=D().paper().concat(D().live()); });
    return out.filter(function(p){ return p.sl>0&&p.tp>0&&p.sl!==p.tp&&p.px>0&&p.entry>0; }).map(function(p){ var w=p.tp-p.sl, c=function(v){ return Math.max(0,Math.min(1,v)); }; p.p=c((p.px-p.sl)/w); p.e=(p.entry-p.sl)/w; p.safe=p.e<=0;
      var go=p.p>=p.e||p.safe; p.word=go?Math.round((p.p-Math.max(0,p.e))/(1-Math.max(0,p.e))*100)+'% '+T('menuju target','of the way to the target'):Math.round((p.e-p.p)/p.e*100)+'% '+T('menuju stop','of the way to the stop'); if(p.safe) p.word+=T(' · untung sudah terkunci',' · profit locked in'); p.e=c(p.e); p.key=p.s+p.dir+p.entry; return p; }); }
  function paint(box,list,name){ var have={}; Array.from(box.children).forEach(function(x){ have[x.dataset.k]=x; }); list.forEach(function(p){ var x=have[p.key]; delete have[p.key];
      if(!x){ x=document.createElement('button'); x.type='button'; x.className='cntrip'; x.dataset.k=p.key; x.dataset.s=p.s; x.innerHTML='<span class="t"><span><b></b><span class="w"></span></span><em></em></span><span class="rail"><i class="trail"></i><i class="ent"></i><i class="me"></i></span><span class="ends"><span></span><span></span></span>'; box.appendChild(x); if(window.__cnRoll) window.__cnRoll(q('em',x)); }
      var set=function(s,v){ var e=q(s,x); if(e.textContent!==v) e.textContent=v; }, f=function(v){ return safe(function(){ return D().pfmt(v); },String(v)); }; x.classList.toggle('up',p.pnl>=0); x.classList.toggle('down',p.pnl<0);
      set('.t b',p.s+' '+(p.dir>0?'Long':'Short')); set('.t em',safe(function(){ return D().sgn(p.pnl); },'')); set('.w',p.word); set('.ends span','Stop '+f(p.sl)); set('.ends span+span','Target '+f(p.tp));
      x.style.setProperty('--p',p.p.toFixed(4)); x.style.setProperty('--e',p.e.toFixed(4)); x.style.setProperty('--a',Math.min(p.p,p.e).toFixed(4)); x.style.setProperty('--b',Math.abs(p.p-p.e).toFixed(4)); }); for(var k in have) have[k].remove(); box.hidden=!list.length; }
  // Lite home leaves out the plain card of a position that has a journey
  window.__cnHas=function(s){ return trips().some(function(p){ return p.s===s; }); };

  /* ---------- the dune of prices ---------- */
  var mk=document.createElement('section'); mk.className='cnmk'; mk.setAttribute('data-lt','chart trade'); mk.setAttribute('aria-label',T('Harga sekarang','Price now'));
  mk.innerHTML='<p class="k"><b></b><span></span></p><p class="n">—</p><p class="d"></p><p class="c"></p>'; var mine=document.createElement('div'); mine.className='cntrips'; mine.setAttribute('data-lt','chart trade'); mine.hidden=true;
  var homeT=document.createElement('div'); homeT.className='cntrips'; homeT.hidden=true;
  var tab=function(){ return document.body.classList.contains('lite')?document.body.getAttribute('data-ltab'):'pro'; };
  var last={};
  function dune(){ var t=tab(); if(t!=='chart'&&t!=='trade') return; var s=t==='trade'?safe(function(){ return base(D().tsym()); },'BTC'):safe(function(){ return D().sym(); },'BTC'), tf=safe(function(){ return D().tf(); },'5m'), bars=safe(function(){ return D().bars(s,tf); },[]), v=bars.slice(-64).map(function(b){ return b.c; }), px=safe(function(){ return D().px(s); },0)||v[v.length-1];
    var set=function(sel,x){ var e=q(sel,mk); if(e.textContent!==x) e.textContent=x; }; set('.k b',s); set('.k span',' / USDT'); if(!(px>0)||v.length<3){ set('.n','—'); set('.d',''); set('.c',''); return; } v[v.length-1]=px;
    var fresh=last.s!==s||last.tf!==tf, n=q('.n',mk), pt=safe(function(){ return D().pfmt(px); },String(px)); if(n.textContent!==pt){ if(last.s!==s) n.__t=null; n.textContent=pt; }
    var ch=(px/v[0]-1)*100, h=v.length*safe(function(){ return D().ms(tf); },3e5)/36e5, dur=h>=48?Math.round(h/24)+T(' hari',' days'):h>=1.5?Math.round(h)+T(' jam',' hours'):Math.round(h*60)+T(' menit',' minutes');
    set('.d',(ch>=0?'+':'−')+Math.abs(ch).toFixed(2)+'% '+T('dalam ','in ')+dur); q('.d',mk).className='d '+(ch>=0?'up':'down'); set('.c',T('Bentuk bukit ini adalah harga ','The shape of this dune is the price of the last ')+dur+T(' terakhir',''));
    var lo=Math.min.apply(null,v), hi=Math.max.apply(null,v), H=[], L=v.length-1; for(var i=0;i<64;i++){ var f=i/63*L, a=Math.floor(f), b=Math.min(L,a+1); H.push(hi>lo?((v[a]+(v[b]-v[a])*(f-a))-lo)/(hi-lo):.5); }
    // wind rounds a dune: neighbours are blended a little, but the last height stays exactly the price now
    var now=H[63]; H=H.map(function(x,i){ var s=0,w=0; for(var j=-4;j<=4;j++){ if(i+j<0||i+j>63) continue; var g=Math.exp(-j*j/5); s+=H[i+j]*g; w+=g; } return s/w; }); var off=now-H[63]; H=H.map(function(x,i){ return x+off*Math.exp(-(63-i)*(63-i)/20); });
    var tr=trips().filter(function(p){ return p.s===s; }), o={tone:tr.length&&tr[0].pnl<0?-1:1,has:tr.length?1:0}; if(!fresh&&last.px!==px&&performance.now()-(last.at||0)>1400){ o.act=1; last.at=performance.now(); } O.ridge(H,o); last.s=s; last.tf=tf; last.px=px; paint(mine,tr); }
  function tick(){ if(document.hidden) return; dune(); var t=tab(); if(t==='home') paint(homeT,trips()); else if(t==='pro'&&proT) paint(proT,trips().slice(0,3)); }

  /* ---------- the moment a trade closes ---------- */
  var T0=Date.now(), seen=null, src='', mo=null, timer=0;
  function closed(){ var c=safe(function(){ return window.__demoClosed&&window.__demoClosed(); },null); return c?{src:'bx',l:c}:{src:'own',l:safe(function(){ return D().closed(); },[])}; }
  function watch(){ if(document.hidden||(window.__pxIntro&&window.__pxIntro())) return; var c=closed(), ids=c.l.map(function(x){ return x.id; }); if(!seen||src!==c.src){ src=c.src; seen=new Set(ids); return; } var f=c.l.filter(function(x){ return !seen.has(x.id)&&x.t>=T0-6e4&&isFinite(x.pnl); }); ids.forEach(function(i){ seen.add(i); }); if(f.length) moment(f); }
  // The bot can close many trades within a minute. What closes while a moment is on screen waits and is told together after it,
  // and the big picture comes at most once in three minutes; in between a win is one small line.
  var queue=[], bigAt=0;
  function moment(f){ queue=queue.concat(f); if(!timer) play(); }
  function play(){ timer=0; var f=queue; queue=[]; if(!f.length) return; var sum=f.reduce(function(a,x){ return a+x.pnl; },0), win=sum>0, who=f.length>1?f.length+T(' trade ditutup',' trades closed'):f[0].sym+T(' ditutup',' closed');
    if(!mo){ mo=document.createElement('div'); mo.className='cnmo'; mo.setAttribute('role','status'); document.body.appendChild(mo); mo.addEventListener('click',function(){ clearTimeout(timer); done(); }); }
    var m=safe(function(){ return D().sgn(sum); },sum.toFixed(2)), big=win&&Date.now()-bigAt>18e4&&tab()!=='trade'&&!q('dialog[open]')&&!/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement||{}).tagName||''); if(big) bigAt=Date.now();
    mo.className='cnmo'; mo.innerHTML='<div class="in"><p>'+esc(who)+(win?T(' dengan untung',' in profit'):'')+'</p><b>'+esc(m)+'</b></div>'; void mo.offsetWidth; mo.classList.add(big?'win':win?'good':'loss'); if(win) O.set({heat:1,act:1,hot:3}); timer=setTimeout(done,big?3600:4200); }
  function done(){ mo.className='cnmo'; mo.innerHTML=''; timer=setTimeout(play,250); }

  var proT=null;
  window.__cnTrade={host:mk,tick:tick,
    // the camera stands lower and closer here than on the home screen; the price is where the light is
    shape:function(w){ return {x:w>620?.80:.77,y:.5,r:100}; },
    mount:function(desk,pro){ desk.insertBefore(mine,desk.firstChild); desk.insertBefore(mk,desk.firstChild); var p=q('#ltPos'); if(p) p.before(homeT); proT=document.createElement('div'); proT.className='cntrips'; proT.hidden=true; pro.after(proT);
      document.addEventListener('click',function(e){ var b=e.target.closest('.cntrip'); if(!b) return; safe(function(){ D().follow(b.dataset.s); }); if(tab()==='home'||tab()==='trade'){ var c=q('.lttabs [data-t=chart]'); if(c) c.click(); } });
      setInterval(tick,500); setInterval(watch,1500); tick(); fromPush(); }};

  /* ---------- a tap on a phone notification: /?pos=SUI shows that position on the chart, /?pos=1 the list of positions ---------- */
  function fromPush(){ var want=null, at=0, find=function(u){ var m=/[?&]pos=([A-Z0-9]{1,15})(?:&|$)/.exec(u||''); return m&&m[1]; };
    var go=function(){ if(!want) return; if(window.__pxIntro&&window.__pxIntro()) return void setTimeout(go,400); var s=want, isOpen=s!=='1'&&trips().concat(safe(function(){ return D().live(); },[])).some(function(p){ return p.s===s; });
      // the positions come from Binance a moment after the app opens
      if(s!=='1'&&!isOpen&&Date.now()-at<9000) return void setTimeout(go,700); want=null; document.querySelectorAll('dialog[open]').forEach(function(d){ if(d.id!=='dlgWelcome'&&d.id!=='dlgMode') d.close(); });
      if(isOpen) safe(function(){ D().follow(s); }); if(document.body.classList.contains('lite')){ var c=q('.lttabs [data-t='+(isOpen?'chart':'home')+']'); if(c&&c.getAttribute('aria-current')!=='page') c.click(); }
      if(!isOpen||!document.body.classList.contains('lite')) setTimeout(function(){ var l=document.body.classList.contains('lite')?q('#ltPos'):q('#pPos'); if(l) l.scrollIntoView({block:'center',behavior:RM.matches?'auto':'smooth'}); },700); };
    var take=function(u){ var s=find(u); if(!s) return; want=s; at=Date.now(); go(); };
    take(location.search); if(want||find(location.search)) try{ history.replaceState(null,'',location.pathname+location.hash); }catch(e){}
    if(navigator.serviceWorker) navigator.serviceWorker.addEventListener('message',function(e){ take(e.data&&e.data.patronosOpen); }); }
})();
