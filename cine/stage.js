// The opening. Runs while the rest of the page is still loading: the ball fills up with the loading bar's number.
(function(){
  'use strict';
  var intro=document.getElementById('intro'), O=window.__orb; if(!intro||!O) return;
  var st=document.createElement('div'); st.className='cn-stage'; intro.insertBefore(st,intro.firstChild);
  O.to(st,function(w,h){ return w/h>1?{x:.5,y:.325,r:Math.min(h*.19,w*.2)}:{x:.5,y:.36,r:Math.min(w*.30,h*.18)}; });
  O.set({lvlTo:-.95,ringTo:0}); window.__cnLoad=function(v){ O.set({lvlTo:-.95+1.05*v,ringTo:v>.98?1:v*.25}); };
  var calm=matchMedia('(prefers-reduced-motion: reduce)').matches, go=document.getElementById('iEnter'), diving=false; if(calm) window.__cnLoad(1);
  function dive(){ if(diving) return; diving=true; if(calm||O.dead){ diving='done'; go.click(); return; } document.documentElement.classList.add('cn-dive'); O.splash(); O.set({zoomTo:1.12,lvlTo:.9}); setTimeout(function(){ diving='done'; go.click(); },620); }
  // the first press flies through the glass, then hands the same press on to the desk's own button
  go.addEventListener('click',function(e){ if(diving==='done'||intro.classList.contains('gone')) return; e.stopImmediatePropagation(); dive(); },true);
  addEventListener('keydown',function(e){ if(e.key!=='Enter'||diving==='done'||intro.classList.contains('gone')||(document.activeElement&&document.activeElement.id==='iDoss')) return; e.stopImmediatePropagation(); e.preventDefault(); dive(); },true);
})();
