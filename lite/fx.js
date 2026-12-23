// Lite generative layer: a flow field of light behind the balance that follows touch and the market,
// 3D tilt + glare on the market cards, ripples on taps. All off under reduced motion; paused when hidden.
(function(){
  'use strict';
  var RM=matchMedia('(prefers-reduced-motion: reduce)');
  var cv,cx,W=0,H=0,dpr=1,parts=[],run=false,raf=0,t=0,px=-1,py=-1,pull=0,flashT=0;
  var col=function(n,d){ return (getComputedStyle(document.documentElement).getPropertyValue('--'+n).trim())||d; };
  function hex2(c){ var m=/^#?([0-9a-f]{6})$/i.exec(c); if(!m) return [227,161,64]; var v=parseInt(m[1],16); return [v>>16&255,v>>8&255,v&255]; }
  function mood(){ // up day = greener flow, down day = warmer/red, flat = amber; bot off = slower
    var d=(document.getElementById('ltDay')||{}).textContent||'', ab=document.getElementById('autoBtn');
    var on=!!ab&&(ab.getAttribute('aria-pressed')==='true'||/on$/i.test(ab.textContent.trim()));
    var c=/^[+]\$?[1-9]/.test(d.trim())?col('up','#7DB86A'):/^[-−]/.test(d.trim())?col('down','#E2665D'):col('amber','#E3A140');
    return {rgb:hex2(c),speed:on?1:0.45};
  }
  function size(){ if(!cv) return; var r=cv.getBoundingClientRect(); dpr=Math.min(devicePixelRatio||1,2); W=r.width; H=r.height; cv.width=Math.max(1,W*dpr); cv.height=Math.max(1,H*dpr); cx.setTransform(dpr,0,0,dpr,0,0); seed(); }
  function seed(){ parts=[]; var n=Math.round(Math.min(160,Math.max(60,W*H/2200))); for(var i=0;i<n;i++) parts.push({x:Math.random()*W,y:Math.random()*H,a:Math.random()*6.28,l:Math.random()*200}); }
  // smooth pseudo-noise from a few sines: cheap, no library
  function field(x,y,tt){ return Math.sin(x*0.011+tt*0.6)*1.3+Math.cos(y*0.013-tt*0.45)*1.1+Math.sin((x+y)*0.006+tt*0.3); }
  function frame(){
    if(!run) return; raf=requestAnimationFrame(frame);
    var m=mood(), c=m.rgb; t+=0.008*m.speed;
    cx.globalCompositeOperation='source-over'; cx.fillStyle='rgba(0,0,0,0.075)';
    var bg=col('paper','#000'); if(bg.toLowerCase()!=='#000000'&&bg!=='#000'){ var b=hex2(bg); cx.fillStyle='rgba('+b[0]+','+b[1]+','+b[2]+',0.09)'; }
    cx.fillRect(0,0,W,H);
    cx.globalCompositeOperation='lighter'; cx.lineWidth=1.1;
    var fl=flashT>0?(flashT--,1.8):1;
    for(var i=0;i<parts.length;i++){
      var p=parts[i], a=field(p.x,p.y,t), vx=Math.cos(a)*1.1*m.speed*fl, vy=Math.sin(a)*0.8*m.speed*fl;
      if(px>=0&&pull>0){ var dx=px-p.x, dy=py-p.y, d=Math.sqrt(dx*dx+dy*dy)+1; if(d<160){ var f=pull*(1-d/160)*2.2; vx+=dy/d*f+dx/d*f*0.25; vy+=-dx/d*f+dy/d*f*0.25; } }
      var nx=p.x+vx, ny=p.y+vy, al=0.16+0.30*Math.min(1,p.l/80);
      cx.strokeStyle='rgba('+c[0]+','+c[1]+','+c[2]+','+al.toFixed(3)+')';
      cx.beginPath(); cx.moveTo(p.x,p.y); cx.lineTo(nx,ny); cx.stroke();
      p.x=nx; p.y=ny; p.l-=1;
      if(p.l<0||nx<-10||nx>W+10||ny<-10||ny>H+10){ p.x=Math.random()*W; p.y=Math.random()*H; p.l=80+Math.random()*160; }
    }
    pull*=0.96;
  }
  function still(){ // reduced motion: one calm frame, no movement
    if(!cx) return; cx.clearRect(0,0,W,H); var c=mood().rgb; cx.lineWidth=1;
    for(var i=0;i<parts.length;i++){ var p=parts[i], x=p.x, y=p.y; cx.strokeStyle='rgba('+c[0]+','+c[1]+','+c[2]+',0.14)'; cx.beginPath(); cx.moveTo(x,y);
      for(var k=0;k<14;k++){ var a=field(x,y,0); x+=Math.cos(a)*3; y+=Math.sin(a)*2.2; cx.lineTo(x,y); } cx.stroke(); }
  }
  function visible(){ return document.body.classList.contains('lite')&&document.body.getAttribute('data-ltab')==='home'&&!document.hidden; }
  function sync(){
    var want=visible()&&!RM.matches;
    if(want&&!run){ run=true; size(); raf=requestAnimationFrame(frame); }
    else if(!want&&run){ run=false; cancelAnimationFrame(raf); }
    if(visible()&&RM.matches){ size(); still(); }
  }
  function attach(){
    cv=document.getElementById('ltFx'); if(!cv) return false; cx=cv.getContext('2d');
    var hero=cv.parentNode;
    var mv=function(e){ var r=cv.getBoundingClientRect(), pt=e.touches?e.touches[0]:e; px=pt.clientX-r.left; py=pt.clientY-r.top; pull=Math.min(1.6,pull+0.25); };
    hero.addEventListener('pointermove',mv,{passive:true}); hero.addEventListener('touchmove',mv,{passive:true});
    hero.addEventListener('pointerdown',function(e){ mv(e); pull=1.6; },{passive:true});
    hero.addEventListener('pointerleave',function(){ px=py=-1; });
    addEventListener('resize',function(){ if(run||RM.matches) size(); if(RM.matches&&visible()) still(); });
    document.addEventListener('visibilitychange',sync);
    RM.addEventListener&&RM.addEventListener('change',sync);
    new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class','data-ltab']});
    sync(); return true;
  }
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
  window.__ltFx={ flash:function(){ flashT=40; var n=document.getElementById('ltNav'); if(n&&!RM.matches){ n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); } } };
  var tries=0; (function wait(){ if(attach()) return; if(++tries<40) setTimeout(wait,250); })();
})();
