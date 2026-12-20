// Ops skin behaviour: overflow menu for rarely used top-bar buttons, and a workspace rail / jump strip
// that lists the visible panels (tap = scroll there and open it). Buttons are moved, not copied, so
// their existing click handlers keep working.
(function(){
  'use strict';
  var $=function(s){ return document.querySelector(s); };
  function menu(){
    var tools=$('.top .tools'); if(!tools||$('#plMenu')) return;
    var wrap=document.createElement('div'); wrap.className='plmenu'; wrap.id='plMenu';
    wrap.innerHTML='<button class="btn" id="plMenuBtn" aria-haspopup="true" aria-expanded="false">Menu ▾</button><div class="pop" id="plPop" hidden></div>';
    var clock=$('#clock'); tools.insertBefore(wrap,clock||null);
    var pop=$('#plPop'), btn=$('#plMenuBtn');
    var groups=[['View',['btnView','btnMinAll','btnTheme','btnInstall']],['Account',['btnVenues','btnRisk','btnPlans']],['Advanced',['btnLive','btnComms','btnHQ']]];
    groups.forEach(function(g){ var l=document.createElement('div'); l.className='lbl'; l.textContent=g[0]; if(g[0]==='Advanced') l.setAttribute('data-adv',''); pop.appendChild(l);
      g[1].forEach(function(id){ var b=document.getElementById(id); if(b) pop.appendChild(b); }); });
    var th=$('#btnTheme'); if(th&&!th.dataset.pl){ th.dataset.pl='1'; th.textContent='◐ Light / dark'; }
    var place=function(){ var r=btn.getBoundingClientRect(), w=pop.offsetWidth||230, h=pop.offsetHeight||300;
      var left=Math.min(Math.max(8,r.right-w),innerWidth-w-8); left=Math.max(8,left);
      var top=r.bottom+6; if(top+h>innerHeight-8&&r.top-h-6>8) top=r.top-h-6;
      pop.style.left=left+'px'; pop.style.top=top+'px'; };
    var open=function(o){ pop.hidden=!o; btn.setAttribute('aria-expanded',String(o)); if(o) place(); };
    addEventListener('scroll',function(){ if(!pop.hidden) open(false); },{passive:true}); addEventListener('resize',function(){ if(!pop.hidden) place(); });
    btn.addEventListener('click',function(e){ e.stopPropagation(); open(pop.hidden); });
    pop.addEventListener('click',function(e){ if(e.target.closest('.btn')) setTimeout(function(){ open(false); rail(); },60); });
    document.addEventListener('click',function(e){ if(!wrap.contains(e.target)) open(false); });
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') open(false); });
  }
  var railEl, jumpEl;
  function panels(){ return Array.prototype.slice.call(document.querySelectorAll('main.desk section.p')).filter(function(p){ return p.offsetParent!==null&&p.querySelector(':scope>header h2'); }); }
  function go(p){
    var min=p.classList.contains('uimin-on')||p.classList.contains('min');
    if(min){ var b=p.id==='pPro'?$('#pcMin'):p.querySelector(':scope>header>.uimin'); if(b) b.click(); }
    var top=($('.pljump')&&$('.pljump').offsetParent?$('.pljump').offsetHeight:0)+8;
    var y=p.getBoundingClientRect().top+scrollY-top-($('.top')&&getComputedStyle($('.top')).position==='sticky'?$('.top').offsetHeight:0);
    scrollTo({top:Math.max(0,y),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    p.classList.add('plhit'); setTimeout(function(){ p.classList.remove('plhit'); },1200);
  }
  function rail(){
    if(!railEl){
      railEl=document.createElement('nav'); railEl.className='plrail'; railEl.setAttribute('aria-label','Workspace');
      document.body.appendChild(railEl);
      jumpEl=document.createElement('nav'); jumpEl.className='pljump'; jumpEl.setAttribute('aria-label','Jump to panel');
      var desk=$('main.desk'); desk.parentNode.insertBefore(jumpEl,desk);
    }
    var ps=panels(), open=0;
    var item=function(p){ var off=p.classList.contains('uimin-on')||p.classList.contains('min'); if(!off) open++;
      var t=p.querySelector(':scope>header h2').textContent.trim().replace(/\s+/g,' ');
      return {t:t.length>28?t.slice(0,27)+'…':t,off:off}; };
    var its=ps.map(item);
    var mk=function(host,withState){ host.innerHTML=''; its.forEach(function(it,i){ var b=document.createElement('button'); b.type='button'; if(it.off) b.className='off';
      if(withState){ var dot=document.createElement('i'); b.appendChild(dot); }
      b.appendChild(document.createTextNode(it.t));
      if(withState&&it.off){ var s=document.createElement('small'); s.textContent='folded'; b.appendChild(s); }
      b.title=(it.off?'Open ':'Go to ')+it.t; b.addEventListener('click',function(){ go(ps[i]); }); host.appendChild(b); }); };
    var h=document.createElement('h3');
    mk(railEl,true); h.textContent='Workspace · '+open+' of '+ps.length+' open'; railEl.insertBefore(h,railEl.firstChild);
    var f=document.createElement('div'); f.className='foot'; f.textContent='Tap a panel to jump to it. Folded panels open when you pick them.'; railEl.appendChild(f);
    mk(jumpEl,false);
    var tp=$('.top'); if(tp) document.documentElement.style.setProperty('--plTop',(getComputedStyle(tp).position==='sticky'?tp.offsetHeight:0)+'px');
  }
  var pend=0; function later(){ if(pend) return; pend=setTimeout(function(){ pend=0; rail(); },120); }
  function init(){
    menu(); rail();
    new MutationObserver(function(ms){ for(var i=0;i<ms.length;i++){ var t=ms[i].target; if(t.closest&&t.closest('.plrail,.pljump')) continue; if(ms[i].type==='attributes'||ms[i].addedNodes.length){ later(); return; } } })
      .observe($('main.desk'),{attributes:true,attributeFilter:['class'],subtree:true,childList:true});
    new MutationObserver(later).observe(document.body,{attributes:true,attributeFilter:['class']});
    addEventListener('resize',later);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
