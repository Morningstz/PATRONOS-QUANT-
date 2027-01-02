// The two other screens with a picture: the city over Bot and the planets over Analysis. Display only: it reads which bots
// run (the settings the desk already loaded) and the portfolio that stays on this device, and never calls an order or a setting.
(function(){
  'use strict';
  var q=function(s,r){ return (r||document).querySelector(s); }, T=function(id,en){ return window.__obT?window.__obT(id,en):en; }, safe=function(f,d){ try{ var v=f(); return v==null?d:v; }catch(e){ return d; } }, O=window.__orb;
  var set=function(e,t){ if(e&&e.textContent!==t) e.textContent=t; }, still=function(){ return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  // small names that stay with the thing they name; the picture says every frame where that is
  function names(box,n,make){ while(box.children.length<n) box.appendChild(make()); while(box.children.length>n) box.lastChild.remove(); return Array.from(box.children); }
  function pin(e,x,y,w){ var h=e.offsetWidth/2; x=Math.max(h+8,Math.min(w-h-8,x)); e.style.transform='translate3d('+(x-h).toFixed(1)+'px,'+y.toFixed(1)+'px,0)'; }

  var pc={}, ph=function(e){ var k=innerWidth+'x'+innerHeight+e.className; return pc[k]||(pc[k]=parseFloat(getComputedStyle(e).paddingTop)||320); };

  /* ---------- Bot: the city ---------- */
  var ct=document.createElement('div'); ct.className='cnct'; var cl=document.createElement('div'); cl.className='cnnm'; ct.appendChild(cl);
  var BOTS=[['Breakout','[data-botpick]'],['Day Trade Trial','[data-botpick]'],['Spot DCA','#pDca']];
  function bots(){ var B=safe(function(){ return window.__srvBot(); },null), d=q('#pDca .dc-st'); return {known:[!!B,!!B,!!d],on:[!!B&&B.on&&!B.trial&&B.breakout,!!B&&B.on&&(B.trial||B.both),!!d&&d.classList.contains('on')]}; }
  function city(){ var b=bots(), l=names(cl,3,function(){ var x=document.createElement('button'); x.type='button'; x.innerHTML='<b></b><span></span>'; return x; }); l.forEach(function(x,i){ x.classList.toggle('on',b.on[i]); set(q('b',x),BOTS[i][0]); set(q('span',x),b.known[i]?(b.on[i]?T('Menyala','On'):T('Mati','Off')):''); });
    if(O.get('host')===ct) O.set({lights:b.on.map(Number),ringTo:b.on.some(Boolean)?1:.45,names:function(at){ var w=ct.clientWidth, y=1e9; at.forEach(function(p){ y=Math.min(y,p[1]); }); at.forEach(function(p,i){ if(l[i]) pin(l[i],p[0],Math.max(70,p[1]-46),w); }); }}); }
  cl.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; var s=q('#ltBot '+BOTS[Array.from(cl.children).indexOf(b)][1])||q(BOTS[Array.from(cl.children).indexOf(b)][1]); if(s) s.scrollIntoView({block:'center',behavior:still()?'auto':'smooth'}); });

  /* ---------- Analysis: a planet for every coin ---------- */
  var or=document.createElement('section'); or.className='cnor'; or.setAttribute('data-lt','advisory'); or.setAttribute('aria-label',T('Isi portofolio','What is in the portfolio')); or.innerHTML='<div class="cnnm"></div><p class="k"></p><p class="n"></p><p class="c"></p>'; var ol=q('.cnnm',or);
  // rock, sand, ice and rust: every coin keeps its own ground
  var GROUND={BTC:[1.05,.50,.12],ETH:[.80,.76,.68],SOL:[.62,.24,.13],XRP:[.52,.45,.34],BNB:[1.0,.72,.26],USDT:[.34,.36,.30],DOGE:[.86,.62,.34]}, MORE=[[.72,.38,.20],[.58,.52,.42],[.88,.58,.40],[.40,.30,.22],[.66,.60,.30]];
  var ground=function(c){ if(GROUND[c]) return GROUND[c]; var h=0; for(var i=0;i<c.length;i++) h=h*31+c.charCodeAt(i)|0; return MORE[Math.abs(h)%MORE.length]; };
  function own(){ var F=safe(function(){ return window.__folio.state(); },null), r=F&&F.mode==='result'&&F.res; if(!r||!r.rows.length||!(r.total>0)) return null; var m={}; r.rows.forEach(function(x){ var v=Math.abs(x.value||0), o=m[x.coin]||(m[x.coin]={c:x.coin,v:0,p:0}); o.v+=v; if(isFinite(x.pnl)&&x.pnl!=null) o.p+=x.pnl; }); if(r.cash>0) m.USDT={c:'USDT',v:r.cash,p:0};
    var l=Object.values(m).filter(function(x){ return x.v>0; }).sort(function(a,b){ return b.v-a.v; }), sum=l.reduce(function(a,b){ return a+b.v; },0), top=l.slice(0,6), rest=l.slice(6); if(rest.length) top.push({c:'+'+rest.length,v:rest.reduce(function(a,b){ return a+b.v; },0),p:0}); return {l:top.map(function(x){ return {c:x.c,w:x.v/sum,p:x.p}; }),total:r.total,ex:F.example}; }
  function market(){ var seen={}, out=[]; Array.from(document.querySelectorAll('#tk>span')).forEach(function(s){ var b=q('b',s), c=q('span',s), n=b&&b.textContent.trim(); if(!c||seen[n]||['BTC','ETH','SOL','XRP'].indexOf(n)<0) return; seen[n]=1; out.push({c:n,w:.25,ch:c.textContent.trim()}); }); return out; }
  function orbit(){ var P=own(), l=P?P.l:market(), max=l.reduce(function(a,b){ return Math.max(a,b.w); },.01), els=names(ol,l.length,function(){ var x=document.createElement('p'); x.innerHTML='<b></b><span></span>'; return x; });
    els.forEach(function(x,i){ var r=l[i], t=P?Math.round(r.w*100)+'%':r.ch; set(q('b',x),r.c); set(q('span',x),t); x.className=!P?(/^[-−]/.test(t)?'down':'up'):r.p>0?'up':r.p<0?'down':''; });
    set(q('.k',or),P?(P.ex?T('Contoh · ','Example · '):'')+T('Bagian terbesar','Biggest share'):T('Analisa','Analysis')); set(q('.n',or),P?l[0].c+' '+Math.round(l[0].w*100)+'%':T('Lihat isi portofolio kamu','See what you hold'));
    or.classList.toggle('own',!!P); set(q('.c',or),P?T('Makin besar planetnya, makin besar bagian koin itu. Tepi hijau untung, merah rugi.','A bigger planet is a bigger share. Green edge is winning, red is losing.'):T('Sekarang: gerak 24 jam empat koin utama. Unggah portofolio di bawah, dan tiap koinmu jadi planet di sini.','Now: the 24-hour move of four main coins. Upload your portfolio below and each coin becomes a planet here.'));
    var wide=or.clientWidth>620; if(O.get('host')===or) O.set({ringTo:1,planets:l.map(function(r){ return {size:(wide?.115:.105)*(P?.42+.95*Math.sqrt(r.w/max):.95),col:ground(r.c),pnl:P?Math.sign(r.p||0):/^[-−]/.test(r.ch)?-1:1}; }),
      names:function(at){ var w=or.clientWidth; at.forEach(function(p,i){ if(!els[i]) return; var k=p[3]>0?1:0; els[i].style.opacity=Math.min(1,Math.abs(p[3])*14).toFixed(2); pin(els[i],p[0],p[1]+(p[2]+5)*(1-k)-(p[2]+38)*k,w); }); }}); }

  window.__cnPlaces={city:ct,orbit:or,
    // the picture keeps its own height (--ph), the words stand under it however long they are
    shapeC:function(w,h){ var p=ph(ct); O.get('ph')===p||O.set({ph:p}); return {x:.5,y:.72*p/h,r:100}; }, shapeO:function(w,h){ var p=ph(or); return {x:.5,y:.46*p/h,r:w>620?Math.min(p*.40,w*.30):Math.min(w*.43,p*.46)}; },
    tick:function(){ var t=document.body.getAttribute('data-ltab'); if(!document.body.classList.contains('lite')||document.hidden) return; if(t==='bot') city(); else if(t==='advisory') orbit(); },
    mount:function(desk){ var b=q('#ltBot'), btn=q('#ltBot .ltbtns'); if(b&&btn){ Array.from(b.children).forEach(function(x){ if(x.className==='ltk'||x.id==='ltSName') ct.appendChild(x); }); b.insertBefore(ct,b.firstChild); } desk.insertBefore(or,desk.firstChild); setInterval(window.__cnPlaces.tick,900); }};
})();
