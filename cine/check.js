// The strategy checklist as a place: a half circle of concrete monoliths, one for every condition in the list, in the list's order.
// Met = it stands up out of the sand with light in its slit. Not met = it is still buried. The first one the bot waits for stirs, and a small figure
// stands before it. The conditions are read from the list on the page, so any rule, any number of rows and two bots together just work. Display only.
(function(){
  'use strict';
  var q=function(s,r){ return (r||document).querySelector(s); }, T=function(id,en){ return window.__obT?window.__obT(id,en):en; }, RM=matchMedia('(prefers-reduced-motion: reduce)'), MAX=16;
  var list=q('#checklist'), panel=list&&list.closest('.p'), box=q('#orderBox'); if(!panel) return;
  var el=document.createElement('div'); el.className='cnck'; el.innerHTML='<canvas aria-hidden="true"></canvas><div class="w" role="status"><p class="n"></p><p class="t"><span></span><b></b></p></div>'; list.before(el); panel.classList.add('cnckp');
  var cv=q('canvas',el), set=function(e,t){ if(e.textContent!==t) e.textContent=t; };

  /* ---------- what the list says ---------- */
  var S={g:[],rows:[],now:-1,open:false,key:'',coin:''};
  function read(){
    var g=[], rows=[], coin=(q('#ckSym')||{}).textContent||''; Array.from(list.children).forEach(function(li){ var b=q('b',li); if(!b) return; var t=b.textContent.trim();
      if(li.classList.contains('wait')&&/^Patronos /.test(t)){ li.classList.add('cnh'); g.push({name:t.replace(/^Patronos /,''),n:0,met:0,now:-1}); return; }
      if(!g.length) g.push({name:'',n:0,met:0,now:-1}); var G=g[g.length-1], ok=li.classList.contains('ok'); G.n++; if(ok) G.met++; else if(G.now<0) G.now=rows.length; rows.push({li:li,t:t,ok:ok,no:li.classList.contains('no'),g:g.length-1}); });
    var lead=g.slice().sort(function(a,b){ return b.met/b.n-a.met/a.n; })[0], B=null; try{ B=window.__srvBot&&window.__srvBot(); }catch(e){}
    var open=!!box&&box.classList.contains('open'), off=!!B&&!B.on, now=lead&&!open?lead.now:-1;
    rows.forEach(function(r,i){ r.li.classList.toggle('cnnow',i===now); r.li.dataset.i=i; });
    var same=S.coin===coin&&S.rows.length===rows.length; rows.forEach(function(r,i){ var old=same&&S.rows[i]; if(old&&!old.ok&&r.ok){ r.li.classList.add('cnlit'); hit(i); } });
    S.g=g; S.rows=rows; S.now=now; S.open=open; S.off=off; if(!same) place(); S.coin=coin;
    if(!lead) return; q('.n',el).innerHTML=g.map(function(x){ return '<span>'+(x.name?'<i></i>':'')+'<b>'+x.met+'</b> / '+x.n+'</span>'; }).join(''); Array.from(el.querySelectorAll('.n i')).forEach(function(e,i){ e.textContent=g[i].name; });
    set(q('.t span',el),open?T('Semua syarat lengkap','Every condition met'):off?T('Tidak mencari posisi baru','Not looking for a trade'):now<0?T('Semua syarat lengkap','Every condition met'):T('Sedang ditunggu','Waiting for')+(lead.name?' · '+lead.name:''));
    set(q('.t b',el),open?T('Posisi terbuka','Position open'):off?T('Bot mati','The bot is off'):now<0?T('Siap masuk','Ready to enter'):rows[now].t); el.classList.toggle('open',open); wake();
  }

  /* ---------- the picture ---------- */
  var gl=null, lost=0, vis=false, U={}, W=0, H=0, dpr=1, seen=false, raf=0, last=0, t=20, slow=0, st=[], u=[], sun=0, man=0, manX=0, px=0, pxTo=0, dust=0, dustX=0;
  var A=function(n){ return new Float32Array(n); }, P=A(MAX*4), Q=A(MAX*4), F=.36, damp=function(a,b,k,dt){ return a+(b-a)*(1-Math.exp(-k*dt)); };
  function place(){ var n=Math.min(MAX,S.rows.length), gaps=S.g.length-1, w=2/(n+gaps*.8||1), x=-1; u=[]; for(var i=0;i<n;i++){ if(i&&S.rows[i].g!==S.rows[i-1].g) x+=w*.8; u.push(x+w/2); x+=w; } u.w=w; st=u.map(function(_,i){ return {h:RM.matches?1:.02,l:0,f:0,z:i*.09}; }); manX=u[S.now]||0; }
  function hit(i){ if(st[i]) st[i].f=1; dust=1; dustX=u[i]||0; }
  var VS='#version 300 es\nin vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,0.,1.);}';
  var FS='#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform vec2 a;uniform float t,sun,px;uniform int n;uniform vec4 P['+MAX+'],Q['+MAX+'];uniform vec4 man,du;\n'+
  'const vec3 L=normalize(vec3(-.80,.50,.34));\n'+
  'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}\n'+
  'float fb(vec2 p){return ns(p)*.5+ns(p*2.03)*.25+ns(p*4.1)*.125;}\n'+
  // one block: distance, and which face
  'float bx(vec3 ro,vec3 rd,vec3 c,vec3 b,out vec3 nn){vec3 m=1./rd,k=abs(m)*b,q=-m*(ro-c),t1=q-k,t2=q+k;float N=max(max(t1.x,t1.y),t1.z),f=min(min(t2.x,t2.y),t2.z);nn=vec3(0);if(N>f||f<0.)return 1e5;nn=-sign(rd)*step(t1.yzx,t1.xyz)*step(t1.zxy,t1.xyz);return N;}\n'+
  'float sh(vec3 p){float s=1.;for(int i=0;i<n;i++){float c=cos(P[i].w),d=sin(P[i].w);vec3 q=p-vec3(P[i].x,0,P[i].y);q.xz=mat2(c,d,-d,c)*q.xz;vec3 l=L;l.xz=mat2(c,d,-d,c)*l.xz;vec3 m=1./l,b=vec3(P[i].z,Q[i].x,P[i].z*.62),k=abs(m)*b,z=-m*q,t1=z-k,t2=z+k;float N=max(max(t1.x,t1.y),t1.z),f=min(min(t2.x,t2.y),t2.z);if(f>0.02)s=min(s,1.-smoothstep(-.10,.06,f-max(N,0.)));}return s;}\n'+
  'vec3 sky(vec3 r){float e=r.y;vec3 c=mix(vec3(.30,.175,.088),vec3(.045,.032,.025),smoothstep(-.02,.42,e));vec2 d=vec2(r.x,(r.y-.105));float R=length(d),w=.150;float q=smoothstep(w-.004,w+.004,R);\n'+
  ' c+=vec3(1.,.62,.28)*(.05+.30*sun)*exp(-max(R-w,0.)*7.);c*=mix(.10,1.,q);float ring=exp(-pow((R-w-.012)/.010,2.))*(.75+.25*sin(atan(d.y,d.x)*3.+t*.4))+.45*exp(-pow((R-w-.042)/.020,2.));c+=vec3(1.,.80,.52)*ring*(.28+1.15*sun);\n'+
  ' float di=exp(-pow((d.y+.010)/(.006+.010*smoothstep(.4,.1,abs(d.x))),2.))*smoothstep(.42,.12,abs(d.x));c+=vec3(1.,.72,.40)*di*(.20+.9*sun);vec2 gc=r.xy*150.;float g=h1(floor(gc));c+=step(.9955,g)*smoothstep(.34,.08,length(fract(gc)-.5))*q*smoothstep(.08,.3,e)*.85;return c;}\n'+
  'void main(){float F='+F.toFixed(2)+';vec3 ro=vec3(px*.7,1.55,0),rd=normalize(vec3(v.x*a.x*F-px*.07,v.y*F+.035,-1.));vec3 c=sky(rd);float T=1e4;int id=-1;vec3 nn=vec3(0),lp=vec3(0);float core=0.;\n'+
  ' for(int i=0;i<n;i++){float C=cos(P[i].w),D=sin(P[i].w);mat2 M=mat2(C,D,-D,C);vec3 q=ro-vec3(P[i].x,0,P[i].y),r=rd;q.xz=M*q.xz;r.xz=M*r.xz;vec3 m;float w=P[i].z,h=Q[i].x;\n'+
  '  float k=bx(q,r,vec3(0,h*.5-1.,0),vec3(w*.62,h*.5+1.,w*.62),m);if(k<T){T=k;id=i;nn=m;lp=q+r*k;core=1.;}k=bx(q,r,vec3(0,h*(.41+.03*Q[i].w)-1.,-w*.06),vec3(w,h*(.41+.03*Q[i].w)+1.,w*.50),m);if(k<T){T=k;id=i;nn=m;lp=q+r*k;core=0.;}}\n'+
  ' float g=rd.y<0.?-ro.y/rd.y:1e4;vec3 warm=vec3(1.34,.98,.66)*2.6,amb=vec3(.34,.225,.15);\n'+
  ' if(T<g&&T<1e3){vec3 p=ro+rd*T;float C=cos(P[id].w),D=sin(P[id].w),w=P[id].z,h=Q[id].x;vec3 N=nn;N.xz=mat2(C,-D,D,C)*N.xz;float s=sh(p+N*.02);vec2 f=abs(nn.x)>.5?lp.zy:lp.xy;float bd=fract(lp.y/.30),al=.36+.10*fb(f*vec2(9.,1.6)+Q[id].w*9.)+.10*(fb(f*1.7+Q[id].w*5.)-.4);al*=1.-.34*smoothstep(.05,.0,bd);al*=1.-.30*exp(-lp.y*2.2);\n'+
  '  float fin=0.;if(core<.5&&abs(nn.z)>.5){fin=smoothstep(.55,.75,abs(sin(lp.x/w*7.8)));al*=1.-.40*fin;}c=vec3(1.,.90,.77)*al*(amb*(1.1+.7*N.y)+warm*max(dot(N,L),0.)*s);c+=vec3(1.,.55,.2)*al*sun*.16*max(-N.z+.2,0.);\n'+
  '  if(core>.5&&nn.z>.5){float e=abs(lp.x)/w,sl=smoothstep(.155,.125,e)*smoothstep(.0,.05,lp.y)*step(lp.y,h*.90);float gl=Q[id].y;c*=1.-.85*sl;float rung=.72+.28*step(.16,fract(lp.y/.16));c+=vec3(1.,.66,.26)*sl*gl*2.3*rung;c+=vec3(1.,.52,.17)*gl*.34*exp(-e*3.4)*(1.-sl);c+=vec3(1.,.8,.5)*Q[id].z*(sl*3.+.35*exp(-pow((lp.y-h*(1.-Q[id].z))*3.,2.)));}\n'+
  '  c=mix(c,vec3(.27,.165,.09)*(1.+.7*sun),1.-exp(-max(T-5.,0.)*.045));}\n'+
  ' else if(g<1e3){vec3 p=ro+rd*g;float s=sh(p);float r1=fb(p.xz*vec2(.5,.9)),rp=sin((p.z*7.+p.x*1.6+fb(p.xz*1.3)*7.))*.5+.5;vec3 N=normalize(vec3((r1-.42)*.7+.10*(rp-.5),1.,(rp-.5)*.24));float al=.40+.18*(r1-.4);float ao=1.;vec3 gw=vec3(0);\n'+
  '  for(int i=0;i<n;i++){vec2 d=p.xz-P[i].xy;float C=cos(P[i].w),D=sin(P[i].w);d=mat2(C,D,-D,C)*d;vec2 e=max(abs(d)-vec2(P[i].z,P[i].z*.62),0.);float z=length(e);ao*=1.-.55*exp(-z*5.);float fr=d.y-P[i].z*.5;if(fr>0.)gw+=vec3(1.,.55,.18)*Q[i].y*(.60*exp(-abs(d.x)/(P[i].z*(.22+.55*fr)))*exp(-fr*.9));}\n'+
  '  c=vec3(1.,.72,.44)*al*(amb*ao+warm*max(dot(N,L),0.)*s*(.35+.65*ao))+gw*al*1.6;c+=vec3(1.,.6,.25)*sun*.10*exp(-abs(p.x)*.35)*smoothstep(4.,14.,g)*(.6+.8*rp);c=mix(c,vec3(.27,.165,.09)*(1.+.7*sun),1.-exp(-max(g-6.,0.)*.06));}\n'+
  // the figure, its shadow
  ' vec2 m=(vec2(v.x*a.x,v.y)-man.xy)/man.z;if(man.z>0.){float leg=sin(t*5.)*man.w*.10;float b=max(abs(m.x)-(.11+.10*(1.-m.y)*step(.12,m.y)),max(-m.y,m.y-.80));b=max(b,-max(.035-abs(m.x+leg)*1.,m.y-.30)*step(m.y,.30));b=min(b,length((m-vec2(0,.90))*vec2(1.1,1.))-.105);float e=1.6/(a.y*man.z);c=mix(c,vec3(.035,.024,.018),smoothstep(e,-e,b));vec2 z=m-vec2(-m.y*2.2,0);float sd=max(abs(z.x)-.14,max(m.y,-m.y-.55));c*=1.-.5*smoothstep(e*2.,-e*2.,sd)*step(m.y,0.);}\n'+
  // dust low over the sand, and where a stone has just come up
  ' float hz=exp(-pow((v.y+.13)/.13,2.));c+=vec3(.62,.38,.19)*hz*.20*fb(vec2(v.x*a.x*1.5-t*.10,v.y*5.+t*.02));vec2 dd=(vec2(v.x,v.y+.18)-vec2(du.x,0.))*vec2(a.x*1.1,2.4);c+=vec3(.80,.52,.28)*du.y*exp(-dot(dd,dd)*(1.+6.*du.y))*(.3+1.1*fb(dd*3.+vec2(0,-t*.6)));\n'+
  ' c*=1.-.28*dot(v*vec2(.8,.55),v*vec2(.8,.55));c=c*(1.+c*.25)/(1.+c*.75);c=pow(c,vec3(.92));c+=(h1(v*917.+t)-.5)*.014;o=vec4(c,1.);}';
  function init(){ gl=cv.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'}); if(!gl||gl.isContextLost()){ gl=null; return false; } var pr=gl.createProgram(); [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]].forEach(function(x){ var s=gl.createShader(x[0]); gl.shaderSource(s,x[1]); gl.compileShader(s); gl.attachShader(pr,s); }); gl.bindAttribLocation(pr,0,'p'); gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){ console.warn('checklist picture',gl.getProgramInfoLog(pr)||''); gl=null; return false; } gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    ['a','t','sun','px','n','P','Q','man','du'].forEach(function(k){ U[k]=gl.getUniformLocation(pr,k); }); return true; }
  function size(){ var w=cv.clientWidth, h=cv.clientHeight; if(!w||!h) return false; dpr=window.__cnFx.dpr(w*1.6,h*1.6,Math.min(devicePixelRatio||1,1.6))*(slow?.7:1); var X=Math.round(w*dpr), Y=Math.round(h*dpr); if(X!==cv.width||Y!==cv.height){ cv.width=X; cv.height=Y; } W=X; H=Y; return true; }
  function draw(dt){
    if(!size()) return; var as=W/H, n=st.length, met=0, still=RM.matches; t+=dt; px=still?0:damp(px,pxTo+Math.sin(t*.16)*.35,2,dt);
    for(var i=0;i<n;i++){ var s=st[i], r=S.rows[i]; if(!r) continue; var up=r.ok||S.open, now=i===S.now&&!S.off; if(up) met++; s.z=Math.max(0,s.z-dt); var hT=up?1:now?.50+.025*Math.sin(t*1.7):r.no?.30:.40, lT=up?1:now?.30+.22*Math.sin(t*2.1):0; if(still){ s.h=up?1:now?.5:r.no?.3:.4; s.l=up?1:now?.4:0; s.f=0; } else if(!s.z){ s.h=damp(s.h,hT,up?1.7:1.2,dt); s.l=damp(s.l,lT*Math.min(1,s.h*1.4),2.4,dt); s.f=Math.max(0,s.f-dt*.55); }
      var x=u[i], d=10.4-3.1*x*x, k=F*as*d, wd=Math.min(u.w*.5*.60*.93*k,.62); P.set([x*.93*k,-d,wd,-Math.atan(x*.93*k/d)*1.15+.16],i*4); Q.set([s.h*(3.05+.42*Math.sin(i*2.4+1)),s.l,s.f,.5+.5*Math.sin(i*1.9)],i*4); }
    sun=still?met/(n||1):damp(sun,Math.pow(n?met/n:0,1.6),1.2,dt); dust=Math.max(0,dust-dt*.34);
    var tx=S.now>=0?u[S.now]:0, go=still?0:tx-manX; if(still) manX=tx; else manX+=Math.sign(go)*Math.min(Math.abs(go),dt*.11); var walk=Math.abs(go)>.004?1:0, md=9.0-3.1*manX*manX, off=u.w*.33, mx=((manX+off)*.93*F*as*md-px*.7)/md+px*.07, my=(-1.55/md-.035)/F;
    gl.viewport(0,0,W,H); gl.uniform2f(U.a,as,H/2); gl.uniform1f(U.t,t); gl.uniform1f(U.sun,sun); gl.uniform1f(U.px,px); gl.uniform1i(U.n,n); gl.uniform4fv(U.P,P); gl.uniform4fv(U.Q,Q); gl.uniform4f(U.man,mx/F,my,.60/md/F,walk); gl.uniform4f(U.du,dustX*.93,dust,0,0); gl.drawArrays(gl.TRIANGLES,0,3);
  }
  var bad=0; function loop(now){ raf=0; if(!seen||document.hidden||!gl) return; raf=requestAnimationFrame(loop); if(document.documentElement.classList.contains('bs-on')) return; var ms=now-last; if(ms<30) return; last=now; if(!slow&&ms>70&&ms<500){ if(++bad>40) slow=1; } else bad=Math.max(0,bad-1); draw(Math.min(ms/1000,.06)); }
  function wake(){ if(!seen||document.hidden) return; if(gl===null&&(lost>4||!init())){ el.classList.add('flat'); seen=false; return; } if(RM.matches){ draw(0); return; } if(!raf){ last=performance.now(); raf=requestAnimationFrame(loop); } }
  if('IntersectionObserver' in window) new IntersectionObserver(function(e){ vis=e[e.length-1].isIntersecting; seen=vis&&!el.classList.contains('flat'); if(seen) wake(); },{rootMargin:'60px'}).observe(el);
  document.addEventListener('visibilitychange',wake); addEventListener('resize',function(){ if(RM.matches) wake(); });
  cv.addEventListener('webglcontextlost',function(e){ e.preventDefault(); lost++; cv.style.visibility='hidden'; if(!document.hidden) __cnFx.log('lost','checklist'); gl=null; seen=false; setTimeout(function(){ if(!gl&&!seen) el.classList.add('flat'); },2500); });
  cv.addEventListener('webglcontextrestored',function(){ if(lost>4) return; cv.style.visibility=''; el.classList.remove('flat'); seen=vis; wake(); });
  // touching a stone shows its line in the list
  function at(e){ var r=cv.getBoundingClientRect(), x=((e.clientX-r.left)/r.width*2-1)/.93, b=-1, m=9; u.forEach(function(v,i){ var d=Math.abs(v-x); if(d<m){ m=d; b=i; } }); return b; }
  el.addEventListener('pointermove',function(e){ if(e.pointerType==='mouse') pxTo=((e.clientX-el.getBoundingClientRect().left)/el.clientWidth-.5)*1.6; }); el.addEventListener('pointerleave',function(){ pxTo=0; });
  el.addEventListener('click',function(e){ var i=at(e), r=S.rows[i]; if(!r) return; if(!RM.matches&&st[i]&&r.ok) st[i].f=.8; r.li.classList.remove('cnsee'); void r.li.offsetWidth; r.li.classList.add('cnsee'); r.li.scrollIntoView({block:'nearest',behavior:RM.matches?'auto':'smooth'}); wake(); });

  new MutationObserver(read).observe(list,{childList:true}); if(box) new MutationObserver(read).observe(box,{attributes:true,attributeFilter:['class']}); read();
  window.__cnCheck={state:S,read:read,step:function(dt){ draw(dt||.03); }};
})();
