// The opening. Runs while the rest of the page is still loading: the lamp comes on and the amber rises with the loading bar's number.
(function(){
  'use strict';
  var intro=document.getElementById('intro'), O=window.__orb; if(!intro||!O) return;
  var st=document.createElement('div'); st.className='cn-stage'; intro.insertBefore(st,intro.firstChild);
  O.to(st,function(w,h){ return w/h>1?{x:.5,y:.33,r:Math.min(h*.275,w*.24)}:{x:.5,y:w>620?.31:.355,r:Math.min(w*.47,h*.265)}; });
  O.set({lvlTo:-1.05,ringTo:0,arcTo:0}); window.__cnLoad=function(v){ O.set({lvlTo:-1.05+1.05*v,arcTo:v,ringTo:Math.min(1,.35+v*.65)}); };
  var calm=matchMedia('(prefers-reduced-motion: reduce)').matches, go=document.getElementById('iEnter'), diving=false; if(calm) window.__cnLoad(1);
  function dive(){ if(diving) return; diving=true; if(calm||O.dead){ diving='done'; go.click(); return; } document.documentElement.classList.add('cn-dive'); O.splash(); O.set({zoomTo:1.12,lvlTo:.9}); setTimeout(function(){ diving='done'; go.click(); },620); }
  // the first press flies into the amber, then hands the same press on to the desk's own button
  go.addEventListener('click',function(e){ if(diving==='done'||intro.classList.contains('gone')) return; e.stopImmediatePropagation(); dive(); },true);
  addEventListener('keydown',function(e){ if(e.key!=='Enter'||diving==='done'||intro.classList.contains('gone')||(document.activeElement&&document.activeElement.id==='iDoss')) return; e.stopImmediatePropagation(); e.preventDefault(); dive(); },true);
})();
