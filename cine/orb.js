// The vessel: one glass ball with the Patronos mark standing in amber. A single WebGL canvas that moves between
// the opening, the Lite home and the Pro header, so the phone only ever runs one picture.
// It reads the account, it never touches it: height of the liquid = result today, ring lamp = bot on, beads on the ring = open positions.
(function(){
  'use strict';
  var RM=matchMedia('(prefers-reduced-motion: reduce)');
  var FS=[
  'precision highp float;',
  'uniform vec2 res,mid; uniform float R,t,lvl,amp,ring,zoom,dim,mood; uniform vec2 tilt,eye; uniform vec3 bead[8]; uniform sampler2D mark;',
  'float h1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }',
  // everything that stands behind the ball: night, one green light, the ring lamp
  'const vec2 RC=vec2(.10,.13);',
  'vec3 back(vec2 p){ vec3 c=vec3(.0012,.0026,.0019);',
  ' float g=length((p-vec2(.55,.5))*vec2(.72,.9)); c+=vec3(.002,.040,.023)*exp(-g*g*.75)*(.45+.55*ring);',
  ' float d=abs(length(p-RC-eye*.12)-1.36); float core=smoothstep(.022,.008,d);',
  ' c+=(vec3(1.05,1.18,1.08)*core+vec3(.30,.95,.60)*exp(-d*15.)*.17+vec3(.08,.72,.40)*exp(-d*3.6)*.045)*ring;',
  ' c+=vec3(.05,.075,.063)*smoothstep(.02,.012,d)*(1.-ring); return c; }',
  // the small studio the glass reflects
  'vec3 studio(vec3 d){ vec3 c=vec3(.006,.012,.01);',
  ' c+=vec3(2.3,2.4,2.2)*smoothstep(.075,.045,abs(d.x+.66))*smoothstep(-.30,.0,d.y)*smoothstep(.66,.50,d.y)*smoothstep(-.1,.1,d.z);',
  ' c+=vec3(.05,.62,.36)*smoothstep(.40,.0,length(d.xy-vec2(.88,.30)))*.55;',
  ' c+=vec3(1.1,.55,.14)*smoothstep(.34,.05,length(d.xy-vec2(.55,-.72)))*.7; return c; }',
  'float surf(vec2 q){ return lvl+tilt.x*q.x+tilt.y*q.y+amp*(sin(q.x*5.2+t*3.1)*.5+sin(q.y*6.1-t*2.6+q.x*2.)*.35+sin((q.x-q.y)*9.+t*4.3)*.15)+.006*sin(q.x*4.+t*.9)+.005*sin(q.y*5.-t*.7); }',
  'vec3 sn(vec2 q){ float e=.02,a=surf(q); return normalize(vec3(a-surf(q+vec2(e,0.)),e,a-surf(q+vec2(0.,e)))); }',
  'float hitS(vec3 o,vec3 d,float T){ float a=o.y-surf(o.xz),lo=0.; float st=T/9.; for(int i=1;i<10;i++){ float x=st*float(i); vec3 p=o+d*x; float b=p.y-surf(p.xz); if(a*b<0.){ return lo+st*a/(a-b); } a=b; lo=x; } return -1.; }',
  // the mark, a flat bronze casting in the middle of the ball
  'vec4 emblem(vec3 p,vec3 v){ vec2 u=p.xy/vec2(1.12,1.51)+vec2(.5,.5); if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.); vec2 m=texture2D(mark,u).rg; if(m.r<.02) return vec4(0.);',
  ' vec2 e=vec2(.012,0.); float gx=texture2D(mark,u+e.xy).g-texture2D(mark,u-e.xy).g, gy=texture2D(mark,u+e.yx).g-texture2D(mark,u-e.yx).g; vec3 n=normalize(vec3(-gx*2.2,-gy*2.2,.75));',
  ' vec3 r=reflect(v,n); float k=max(0.,dot(n,normalize(vec3(-.55,.7,.6)))); vec3 c=vec3(.80,.74,.60)*(.05+.58*k*k)+vec3(1.,.95,.82)*pow(max(0.,dot(r,normalize(vec3(-.5,.6,.65)))),9.)*.55; c+=vec3(.05,.45,.27)*pow(max(0.,n.x),2.)*.7;',
  ' return vec4(c,m.r); }',
  'const vec3 SIG=vec3(.75,2.3,6.5);',
  'vec3 amber(vec3 p){ float up=clamp((p.y+1.)*.5/max(.2,(lvl+1.)*.5),0.,1.); vec3 c=mix(vec3(.030,.0045,.0003),vec3(.80,.235,.012),up*up*.92+.03); float s=.5+.5*sin(p.x*5.+t*.5+sin(p.y*4.-t*.35)*1.6); return c*(.78+.26*s); }',
  'vec3 ball(vec2 p,vec3 v){ vec3 o=vec3(0.,0.,5.2); float b=dot(o,v), D=b*b-(dot(o,o)-1.); if(D<0.) return vec3(-1.);',
  ' vec3 P=o+v*(-b-sqrt(D)), n=P; float wet=P.y-surf(P.xz); vec3 d=wet<0.?refract(v,n,.80):refract(v,n,.97); float T=-2.*dot(P,d); vec3 Q=P+d*T;',
  ' vec3 trans=vec3(1.),acc=vec3(0.); vec3 q=P; float left=T; bool liq=wet<0.;',
  ' for(int k=0;k<2;k++){ float x=hitS(q+d*.004,d,left); float L=x<0.?left:x;',
  '  float zc=-q.z/d.z; vec4 m=vec4(0.); if(zc>0.&&zc<L) m=emblem(q+d*zc,d);',
  '  float L1=m.a>.02?zc:L; if(liq){ vec3 a=exp(-SIG*L1); acc+=trans*amber(q+d*L1*.4)*(1.-a); trans*=a; }',
  '  if(m.a>.02){ vec3 mc=m.rgb*(liq?vec3(1.25,.72,.26):vec3(1.)); acc+=trans*mc*m.a; trans*=1.-m.a; if(liq){ float L2=L-L1; vec3 a=exp(-SIG*L2); acc+=trans*amber(q+d*L)*(1.-a); trans*=a; } }',
  '  if(x<0.) break; q+=d*L; left-=L; vec3 N=sn(q.xz); if(d.y>0.) N=-N; float f=.03+.97*pow(1.-abs(dot(d,N)),5.); vec3 rr=reflect(d,N);',
  '  acc+=trans*f*(studio(rr)*.8+vec3(.55,.30,.06)*.35); acc+=trans*vec3(1.,.70,.26)*smoothstep(.10,.0,1.-length(q))*.5; trans*=1.-f;',
  '  vec3 nd=refract(d,N,liq?1.25:.80); if(dot(nd,nd)<.01){ acc+=trans*vec3(.55,.27,.04); trans=vec3(0.); break; } d=nd; liq=!liq; left=max(.02,-2.*dot(q,d)*.5+sqrt(max(0.,dot(q,d)*dot(q,d)-dot(q,q)+1.))); }',
  ' vec3 E=q+d*left; acc+=trans*back(E.xy+d.xy*.55);',
  ' for(int i=0;i<5;i++){ float f=float(i); float a=f*2.4+1., y=fract(t*(.035+.012*f)+f*.37); vec2 c=vec2(sin(a)*.5+.03*sin(t+f),-0.92+y*(lvl+.9)); float r=.010+.006*fract(f*.7), dd=length(p-c); acc+=vec3(1.,.72,.32)*smoothstep(r,r*.55,dd)*.55*smoothstep(0.,.1,y)*smoothstep(1.,.92,y); }',
  ' float fr=.035+.965*pow(1.-max(0.,-dot(v,n)),5.); vec3 r=reflect(v,n); acc=acc*(1.-fr)+studio(r)*(fr*.9+.075)+vec3(.35,.95,.65)*pow(1.-max(0.,-dot(v,n)),3.)*.34*(.25+.75*ring)+vec3(1.,.55,.14)*pow(1.-max(0.,-dot(v,n)),2.6)*.30*smoothstep(-.1,-.9,p.y);',
  ' return acc; }',
  'void main(){ vec2 p=(gl_FragCoord.xy-mid)/R; vec3 v=normalize(vec3(p*.98,-5.2)); vec3 c=back(p*1.0);',
  ' float fl=exp(-pow(abs(p.y+1.16)*4.6,2.))*exp(-p.x*p.x*1.3); c+=vec3(.85,.34,.04)*fl*.10*(.4+lvl*.5+.5); c*=1.-.75*exp(-pow(abs(p.y+1.10)*11.,2.))*exp(-p.x*p.x*3.);',
  ' vec3 s=ball(p,v); if(s.x>=0.){ float e=smoothstep(1.02,1.0,length(p)); c=mix(c,s,1.); }',
  ' for(int i=0;i<8;i++){ if(bead[i].z==0.) continue; vec2 q=p-RC-eye*.12-bead[i].xy; float d=length(q); if(d>.9) continue; vec3 k=bead[i].z>0.?vec3(.30,.95,.52):vec3(1.,.34,.27); c+=k*exp(-d*13.)*.22; if(d>.076) continue; float m=smoothstep(.074,.062,d); vec3 n=vec3(q/.074,sqrt(max(0.,1.-dot(q,q)/.0055))); c=mix(c,k*k*(.10+.75*max(0.,dot(n,normalize(vec3(-.5,.7,.6)))))+pow(max(0.,dot(n,normalize(vec3(-.4,.6,.7)))),30.),m); }',
  ' for(int i=0;i<14;i++){ float f=float(i); vec2 q=vec2(fract(sin(f*7.3)*91.7+t*.006*(1.+fract(f*.37)))*4.4-2.2,fract(sin(f*3.1)*47.3+t*.010*(1.+fract(f*.61)))*3.4-1.7); float d=length(p-q); c+=mix(vec3(.3,.9,.6),vec3(1.,.66,.26),step(.6,fract(f*.41)))*smoothstep(.020,0.,d)*.16; }',
  ' c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(h1(gl_FragCoord.xy+fract(t)*91.)-.5)*.016; if(zoom>0.) c=mix(c,vec3(.941,.651,.235),smoothstep(.45,.92,zoom)); c=mix(c,vec3(.0196,.0353,.0275),dim); gl_FragColor=vec4(c,1.); }'].join('\n');

  var cv=document.createElement('canvas'), gl=null, U={}, dead=false;
  cv.className='cn-orb'; cv.setAttribute('aria-hidden','true');
  var S={host:null,shape:null,on:false,raf:0,last:0,t:Math.random()*40,W:0,H:0,dpr:1,slow:0,skip:0,hot:0,
    lvl:-1.1,lvlTo:-1.1,ring:0,ringTo:1,amp:.05,tx:0,ty:0,vx:0,vy:0,gx:0,gy:0,ex:0,ey:0,exTo:0,eyTo:0,zoom:0,zoomTo:0,dim:1,dimTo:0,beads:[],spin:.6};
  function sh(k,src){ var s=gl.createShader(k); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)||'shader'); return s; }
  function setup(){
    gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'}); if(!gl) throw new Error('no webgl');
    var P=gl.createProgram(); gl.attachShader(P,sh(gl.VERTEX_SHADER,'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }')); gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS)); gl.linkProgram(P);
    if(!gl.getProgramParameter(P,gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P,0,'a'); var A=gl.getAttribLocation(P,'a'); gl.enableVertexAttribArray(A); gl.vertexAttribPointer(A,2,gl.FLOAT,false,0,0);
    ['res','mid','R','t','lvl','amp','ring','zoom','dim','mood','tilt','eye','bead','mark'].forEach(function(n){ U[n]=gl.getUniformLocation(P,n); });
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    var tex=function(src){ gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); };
    var c=stamp(); tex(c);
  }
  // red = the mark itself, green = the same mark softened, which gives it rounded edges in the light
  function stamp(){
    var c=document.createElement('canvas'), w=c.width=380, h=c.height=512, g=c.getContext('2d',{willReadFrequently:true}), ps=document.querySelectorAll('.ilogo path');
    var put=function(blur){ g.setTransform(1,0,0,1,0,0); g.fillStyle='#000'; g.fillRect(0,0,w,h); g.filter=blur?'blur('+blur+'px)':'none'; g.setTransform(.1*1.08,0,0,-.1*1.08,14,493); g.fillStyle='#fff'; ps.forEach(function(p){ g.fill(new Path2D(p.getAttribute('d'))); }); g.filter='none'; g.setTransform(1,0,0,1,0,0); return g.getImageData(0,0,w,h); };
    var a=put(.7), b=put(7); for(var i=0;i<a.data.length;i+=4) a.data[i+1]=b.data[i]; g.putImageData(a,0,0); return c;
  }
  function size(){ if(!S.host||!gl) return; var w=S.host.clientWidth, h=S.host.clientHeight; if(!w||!h) return; var W=Math.round(w*S.dpr), H=Math.round(h*S.dpr); if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; gl.viewport(0,0,W,H); } S.W=W; S.H=H; }
  function damp(a,b,k,dt){ return a+(b-a)*(1-Math.exp(-k*dt)); }
  function step(dt){
    S.t+=dt; S.lvl=damp(S.lvl,S.lvlTo,1.6,dt); S.ring=damp(S.ring,S.ringTo,2.2,dt); S.dim=damp(S.dim,S.dimTo,3.2,dt); S.zoom=damp(S.zoom,S.zoomTo,5,dt);
    var ax=-(S.tx-S.gx)*46-S.vx*2.1, ay=-(S.ty-S.gy)*46-S.vy*2.1; S.vx+=ax*dt; S.vy+=ay*dt; S.tx+=S.vx*dt; S.ty+=S.vy*dt; S.tx=Math.max(-.5,Math.min(.5,S.tx)); S.ty=Math.max(-.4,Math.min(.4,S.ty));
    S.amp=damp(S.amp,.004,1.1,dt); S.ex=damp(S.ex,S.exTo,4,dt); S.ey=damp(S.ey,S.eyTo,4,dt); S.spin+=dt*.05;
  }
  function draw(){
    if(!S.W) size(); if(!S.W) return; var sp=S.shape?S.shape(S.W/S.dpr,S.H/S.dpr):{x:.5,y:.5,r:Math.min(S.W,S.H)/S.dpr*.3}, z=1+Math.pow(S.zoom,2.2)*9;
    gl.uniform2f(U.res,S.W,S.H); gl.uniform2f(U.mid,sp.x*S.W,(1-sp.y)*S.H); gl.uniform1f(U.R,sp.r*S.dpr*z); gl.uniform1f(U.t,S.t); gl.uniform1f(U.lvl,S.lvl); gl.uniform1f(U.amp,S.amp); gl.uniform1f(U.ring,S.ring); gl.uniform1f(U.zoom,S.zoom); gl.uniform1f(U.dim,S.dim); gl.uniform2f(U.tilt,S.tx,S.ty); gl.uniform2f(U.eye,S.ex,S.ey);
    var b=new Float32Array(24); S.beads.slice(0,8).forEach(function(s,i,l){ var a=S.spin+i*Math.min(.42,6.283/l.length)+2.2; b[i*3]=Math.cos(a)*1.36; b[i*3+1]=Math.sin(a)*1.36; b[i*3+2]=s; }); gl.uniform3fv(U.bead,b);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  function busy(){ return S.hot>0||Math.abs(S.lvl-S.lvlTo)>.004||S.zoomTo!==S.zoom&&Math.abs(S.zoom-S.zoomTo)>.005||S.dim>.02||Math.abs(S.vx)+Math.abs(S.vy)>.02||S.amp>.01; }
  function frame(now){
    if(!S.on) return; S.raf=requestAnimationFrame(frame);
    // calm water does not need every frame: half the frames while nothing moves, all of them while it does
    if(!busy()&&(S.skip^=1)) return; var raw=(now-S.last)/1000, dt=Math.min(.05,raw); S.last=now; S.hot=Math.max(0,S.hot-dt); pace(raw); step(dt); draw();
  }
  // a phone that cannot keep up gets a softer picture, not a slower one (page loading does not count).
  // Resizing wipes the canvas, so this runs before the drawing, never after it.
  function pace(raw){
    if(S.host.className==='cn-stage') return; S.slow=S.slow*.94+(raw>(busy()?.03:.05)?.06:0); if(S.slow>.6&&S.dpr>.7){ S.dpr=Math.max(.7,S.dpr*.8); S.slow=0; size(); }
  }
  function run(){ var want=!!S.host&&S.host.isConnected&&S.seen!==false&&!document.hidden&&!dead&&S.host.clientWidth>0; if(RM.matches){ if(want){ S.lvl=S.lvlTo; S.ring=S.ringTo; S.dim=S.dimTo; S.zoom=S.zoomTo; S.amp=0; size(); draw(); } return; } if(want&&!S.on){ S.on=true; S.last=performance.now(); size(); S.raf=requestAnimationFrame(frame); } else if(!want&&S.on){ S.on=false; cancelAnimationFrame(S.raf); } }
  var io=new IntersectionObserver(function(es){ var e=es[es.length-1]; if(e.target===S.host){ S.seen=e.isIntersecting; run(); } });
  var ro=new ResizeObserver(function(){ size(); if(gl&&!dead&&(S.on||RM.matches)) draw(); run(); });
  var px=0,py=0,pt=0;
  function push(x,y){ S.vx+=Math.max(-1.6,Math.min(1.6,x)); S.vy+=Math.max(-1.2,Math.min(1.2,y)); S.amp=Math.min(.075,S.amp+.012*(Math.abs(x)+Math.abs(y))); S.hot=2.5; }
  function move(e){ var n=performance.now(); if(n-pt<200&&S.W) push((e.clientX-px)*-.018,(e.clientY-py)*.010); px=e.clientX; py=e.clientY; pt=n; var r=cv.getBoundingClientRect(); S.exTo=((e.clientX-r.left)/r.width-.5)*-1; S.eyTo=((e.clientY-r.top)/r.height-.5); }
  addEventListener('deviceorientation',function(e){ if(e.gamma==null||RM.matches) return; var g=Math.max(-1,Math.min(1,e.gamma/45)); S.gx=-g*.26; S.exTo=-g*.5; },{passive:true});
  document.addEventListener('visibilitychange',run); RM.addEventListener&&RM.addEventListener('change',run);
  cv.addEventListener('webglcontextlost',function(e){ e.preventDefault(); dead=true; run(); document.documentElement.classList.add('cn-flat'); });
  try{ setup(); S.dpr=Math.min(devicePixelRatio||1,1.5); }catch(e){ dead=true; document.documentElement.classList.add('cn-flat'); if(window.console) console.warn('orb',e.message); }
  window.__orb={
    get dead(){ return dead; },
    to:function(host,shape){ if(S.host===host) { S.shape=shape; return; } if(S.host){ io.unobserve(S.host); ro.unobserve(S.host); S.host.removeEventListener('pointermove',move); } S.host=host; S.shape=shape; S.seen=undefined; S.W=0; if(!host){ run(); return; } host.insertBefore(cv,host.firstChild); host.addEventListener('pointermove',move,{passive:true}); io.observe(host); ro.observe(host); run(); },
    set:function(o){ for(var k in o) S[k]=o[k]; if(RM.matches) run(); },
    get:function(k){ return S[k]; }, splash:function(){ if(!RM.matches){ push((Math.random()<.5?-1:1)*1.5,.9); S.amp=.075; } }, dpr:function(){ return S.dpr; },
    // for tests: advance by hand and draw
    step:function(dt){ step(dt); size(); draw(); }, freeze:function(){ S.on=false; cancelAnimationFrame(S.raf); dead=false; run=function(){}; }
  };
})();
