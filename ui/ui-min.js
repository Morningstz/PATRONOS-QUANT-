// Minimize/restore for every desk panel. Remembers each panel's state on this device.
// The Pro chart keeps its own Minimize button (#pcMin); this layer only drives it for "Minimize all".
(function(){
  'use strict';
  var KEY='patronos.min.v1', st={};
  try{ st=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(e){ st={}; }
  var save=function(){ try{ localStorage.setItem(KEY,JSON.stringify(st)); }catch(e){} };
  var keyOf=function(p){ if(p.id) return p.id; var h=p.querySelector(':scope>header h2'); return h?'h:'+h.textContent.trim().toLowerCase():null; };
  var nameOf=function(p){ var h=p.querySelector(':scope>header h2'); return h?h.textContent.trim():'panel'; };
  function set(p,m,quiet){
    var b=p.querySelector(':scope>header>.uimin'); p.classList.toggle('uimin-on',m);
    if(b){ b.textContent=m?'▢ Restore':'—'; b.title=(m?'Restore ':'Minimize ')+nameOf(p); b.setAttribute('aria-label',b.title); b.setAttribute('aria-expanded',String(!m)); }
    var k=keyOf(p); if(k){ if(m) st[k]=1; else delete st[k]; if(!quiet) save(); }
    // charts drawn on canvas measure their box: let them refit once the panel is visible again
    if(!m) setTimeout(function(){ try{ dispatchEvent(new Event('resize')); }catch(e){} },30);
  }
  function wire(p){
    if(p.dataset.uimin||p.id==='pPro') return; var hd=p.querySelector(':scope>header'); if(!hd||!hd.querySelector('h2')) return;
    p.dataset.uimin='1';
    var b=document.createElement('button'); b.type='button'; b.className='chip-s uimin'; hd.appendChild(b);
    b.addEventListener('click',function(e){ e.stopPropagation(); set(p,!p.classList.contains('uimin-on')); syncAll(); });
    hd.querySelector('h2').addEventListener('click',function(){ set(p,!p.classList.contains('uimin-on')); syncAll(); });
    var k=keyOf(p); set(p,!!(k&&st[k]),true);
  }
  var panels=function(){ return Array.prototype.slice.call(document.querySelectorAll('section.p')).filter(function(p){ return p.offsetParent!==null||p.classList.contains('uimin-on'); }); };
  var allBtn=null;
  function syncAll(){ if(!allBtn) return; var ps=panels(), pro=document.getElementById('pPro');
    var any=ps.some(function(p){ return p.id==='pPro'?!(pro&&pro.classList.contains('min')):!p.classList.contains('uimin-on'); });
    allBtn.textContent=any?'— Minimize all':'▢ Restore all'; allBtn.setAttribute('aria-pressed',String(!any)); }
  function setAll(m){
    panels().forEach(function(p){ if(p.id==='pPro'){ var pb=document.getElementById('pcMin'); if(pb&&p.classList.contains('min')!==m) pb.click(); } else if(p.dataset.uimin) set(p,m,true); });
    save(); syncAll();
  }
  function init(){
    document.querySelectorAll('section.p').forEach(wire);
    var view=document.getElementById('btnView');
    if(view&&!document.getElementById('btnMinAll')){
      allBtn=document.createElement('button'); allBtn.type='button'; allBtn.className='btn uiall'; allBtn.id='btnMinAll';
      allBtn.title='Fold every panel to its title bar, or open them all again';
      view.insertAdjacentElement('afterend',allBtn);
      allBtn.addEventListener('click',function(){ setAll(allBtn.getAttribute('aria-pressed')!=='true'); });
      view.addEventListener('click',function(){ setTimeout(syncAll,50); });
      var pm=document.getElementById('pcMin'), pr=document.getElementById('pcRestore');
      [pm,pr].forEach(function(x){ if(x) x.addEventListener('click',function(){ setTimeout(syncAll,0); }); });
    }
    syncAll();
    // panels added later by the desk (Full desk, upgrades) get the button too
    new MutationObserver(function(){ var n=0; document.querySelectorAll('section.p:not([data-uimin])').forEach(function(p){ if(p.id!=='pPro'){ wire(p); n++; } }); if(n) syncAll(); })
      .observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
