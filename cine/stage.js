// The opening. Runs while the rest of the page is still loading: the monument gathers out of the sand and the disc catches light with the loading bar's number.
(function(){
  'use strict';
  var intro=document.getElementById('intro'), O=window.__orb; if(!intro||!O) return;
  var st=document.createElement('div'); st.className='cn-stage'; intro.insertBefore(st,intro.firstChild);
  O.to(st,function(w,h){ return w/h>1?{x:.5,y:.42,r:Math.min(h*.29,w*.24)}:{x:.5,y:.40,r:Math.min(w*.43,h*.25)}; });
  O.set({lvlTo:-1.05,ringTo:0,arcTo:0,formTo:0,trav:-9,travTo:-9}); window.__cnLoad=function(v){ O.set({lvlTo:-1.05+1.05*v,arcTo:v,ringTo:Math.min(1,.35+v*.65),formTo:v>.6?1:0,travTo:0}); };
  var calm=matchMedia('(prefers-reduced-motion: reduce)').matches, go=document.getElementById('iEnter'), diving=false; if(calm) window.__cnLoad(1);
  function dive(){ if(diving) return; diving=true; if(calm||O.dead){ setTimeout(function(){ diving='done'; go.click(); },0); return; } /* not in the same press: a browser ignores click() on a button that is being clicked, so without 3D the first press did nothing */ document.documentElement.classList.add('cn-dive'); O.splash(); O.set({zoomTo:1.12,travTo:4}); setTimeout(function(){ diving='done'; go.click(); },900); }
  // the first press flies past the monument into the dark, then hands the same press on to the desk's own button
  go.addEventListener('click',function(e){ if(diving==='done'||intro.classList.contains('gone')) return; e.stopImmediatePropagation(); dive(); },true);
  addEventListener('keydown',function(e){ if(e.key!=='Enter'||diving==='done'||intro.classList.contains('gone')||(document.activeElement&&document.activeElement.id==='iDoss')) return; e.stopImmediatePropagation(); e.preventDefault(); dive(); },true);
})();
