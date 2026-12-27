// Lite touch layer: 3D tilt + glare on the market cards, ripples on taps, a flash when the balance changes. All off under reduced motion.
// The picture behind the balance is the glass ball in cine/.
(function(){
  'use strict';
  var RM=matchMedia('(prefers-reduced-motion: reduce)');
  // card tilt + glare
  document.addEventListener('pointermove',function(e){
    var a=e.target.closest&&e.target.closest('.ltart'); if(!a||RM.matches) return;
    var r=a.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    if(!a.querySelector('.glare')){ var g=document.createElement('span'); g.className='glare'; a.appendChild(g); }
    a.classList.add('tilt'); a.style.transform='perspective(600px) rotateY('+((x-.5)*10).toFixed(2)+'deg) rotateX('+((.5-y)*10).toFixed(2)+'deg) translateZ(0)';
    a.style.setProperty('--gx',(x*100).toFixed(1)+'%'); a.style.setProperty('--gy',(y*100).toFixed(1)+'%');
  },{passive:true});
  document.addEventListener('pointerout',function(e){ var a=e.target.closest&&e.target.closest('.ltart'); if(a&&!a.contains(e.relatedTarget)){ a.classList.remove('tilt'); a.style.transform=''; } });
  // ripples on Lite buttons
  document.addEventListener('pointerdown',function(e){
    if(RM.matches||!document.body.classList.contains('lite')) return;
    var b=e.target.closest&&e.target.closest('.lttabs button,.ltbtns button,.ltart,.ltsec h2 button'); if(!b) return;
    var r=b.getBoundingClientRect(), s=Math.max(r.width,r.height)*2, sp=document.createElement('span');
    sp.className='ltripple'; sp.style.width=sp.style.height=s+'px'; sp.style.left=(e.clientX-r.left-s/2)+'px'; sp.style.top=(e.clientY-r.top-s/2)+'px';
    if(getComputedStyle(b).position==='static') b.style.position='relative'; b.style.overflow='hidden'; b.appendChild(sp); setTimeout(function(){ sp.remove(); },600);
  },{passive:true});
  window.__ltFx={ flash:function(){ var n=document.getElementById('ltNav'); if(n&&!RM.matches){ n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); } } };
})();
