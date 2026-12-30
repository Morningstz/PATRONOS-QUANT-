// Two more pictures for the same canvas (cine/orb.js), built the first time their screen opens.
//  city  = the Bot screen: a night city in amber haze. Three towers are the three bots, a tower is only lit while its bot runs.
//  orbit = the Analysis screen: the black hole with one planet per coin, size = share of the portfolio.
// Display only, like everything in cine/.
window.__cnWorlds=function(K){
  'use strict';
  var S=K.S, LV=null;
  var CAM='uniform vec3 ce,cf; uniform vec4 tw[3]; uniform float lit[3]; vec4 see(vec3 p){ float d=ce.z-p.z; return vec4((p.x-ce.x)*cf.x,(p.y-ce.y)*cf.y+cf.z*d,(60.4*d-36.)/59.6,d); }\n';
  // what the air looks like in a direction: the haze glows round the black hole and near the ground
  var AIR='vec3 air(vec2 q,float y){ float on=.34+.66*ring; return vec3(.34,.135,.036)*(exp(-dot(q,q)*.42)*.62+.16)*exp(-max(0.,y)*1.35)*on+vec3(.013,.008,.005); }\n';
  var SKYF=['uniform vec2 sun; void main(){ vec2 uv=gl_FragCoord.xy/res; float hy=cf.z*.5+.5; float y=(uv.y-hy)*res.y/res.y; vec2 q=(uv-sun)*vec2(res.x/res.y,1.)/.30; vec3 c=vec3(.0032,.0027,.0023); if(y>0.){ float cap=0.; vec3 dc=vec3(0.); vec2 w=q*1.10/vec2(5.6,2.8)+.5;',
  ' if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ vec2 k=smoothstep(vec2(0.),vec2(.10),w)*smoothstep(vec2(1.),vec2(.90),w); vec4 A=texture(la,w), B=texture(lb,w); float a1,a2; vec3 e1=disc(A.xy,a1), e2=disc(A.zw,a2); dc=(e1+e2*(1.-a1))*k.x*k.y; cap=max(B.w,1.-(1.-a1)*(1.-a2))*k.x*k.y; }',
  ' float lq=length(q); c+=vec3(.9,.86,.78)*stars(normalize(vec3(q*.22,-1.)))*smoothstep(.12,.5,y); dc*=mix(1.,smoothstep(.60,.67,lq),smoothstep(.07,.16,abs(q.y))); c=c*(1.-cap)+dc*.95; c+=air(q,y*2.6)*(1.-.75*cap); c+=vec3(.20,.085,.026)*vn(vec2(uv.x*3.-t*.02,uv.y*7.))*vn(vec2(uv.x*7.+t*.03,uv.y*13.+3.))*exp(-y*3.)*(.3+.7*ring);',
  // a lit tower sends a beam up, so a bot that runs can be seen from anywhere
  '  for(int i=0;i<3;i++){ vec4 b=see(vec3(tw[i].x+(i==1?.21:0.),tw[i].y,tw[i].z)); vec2 s=b.xy/b.w*.5+.5; float dx=abs(uv.x-s.x)*res.x/res.y, up=uv.y-s.y; c+=vec3(1.1,.62,.24)*lit[i]*smoothstep(-.02,.03,up)*exp(-dx*(150./(1.+max(0.,up)*5.)))*exp(-max(0.,up)*3.4)*.55; } }',
  ' else { c=air(vec2(q.x,0.),0.)*exp(y*9.)*.55+vec3(.006,.0045,.0035); }',
  ' o=fin(c,1.); }'].join('\n');
  // every building is one box; i = x, z, width, height, j = seed, which bot (0 = none), depth, foot
  var BV=['in vec3 a,n; in vec4 i,j; uniform float flip; out vec3 P,N,L; flat out vec4 J; flat out float hh; void main(){ vec3 p=vec3(i.x+a.x*i.z,j.w+(a.y+.5)*i.w,i.y+a.z*j.z); if(j.y>.5){ int k=int(j.y+.5)-1; p.x+=tw[k].x; p.z+=tw[k].z; } L=vec3(a.x*i.z,p.y,a.z*j.z); N=n; J=j; hh=j.w+i.w; P=p; p.y*=flip; gl_Position=see(p); }'].join('\n');
  var BF=['in vec3 P,N,L; flat in vec4 J; flat in float hh; uniform float flip; uniform vec2 sun; out vec4 o; void main(){ float d=ce.z-P.z, on=.34+.66*ring; bool side=abs(N.x)>.5; float li=0.; int k=int(J.y+.5)-1; if(k>=0) li=lit[k]; float u=side?L.z:L.x;',
  ' vec2 uv=gl_FragCoord.xy/res, q=(uv-sun)*vec2(res.x/res.y,1.)/.30; vec3 c=vec3(.012,.0085,.006)*(side?1.5:.8);',
  // light from the black hole catches the edges that face it
  ' if(side) c+=vec3(.30,.13,.04)*max(0.,-N.x*sign(P.x-ce.x-(sun.x-.5)*d*1.1))*.34*on*exp(-d*.03); if(N.y>.5) c+=vec3(.24,.11,.04)*.35*on;',
  ' if(N.y<.5){ float s=k>=0?15.:7.+floor(J.x*4.)*2.; vec2 g=vec2(u*s,P.y*s*(k>=0?1.25:.9)), id=floor(g), f=fract(g); float w=max(fwidth(g.x),fwidth(g.y)); vec2 m=smoothstep(.12,.12+w,f)*smoothstep(.88,.88-w,f); float r=h1(id+J.x*71.+(side?31.:0.)); float p=k>=0?mix(.05,.70,li):.05+.24*J.x*J.x+.10*step(.8,h1(vec2(id.y,J.x*9.)));',
  '  float tw2=.82+.18*sin(t*(.4+r)+r*80.); float win=step(1.-p,r)*m.x*m.y; win=mix(win,p*.42,smoothstep(.45,1.1,w)); vec3 col=mix(vec3(1.25,.60,.17),vec3(1.30,.98,.62),step(.72,h1(id+3.))); c+=col*win*tw2*(k>=0?.22+.75*li:.44*on);',
  // neon: a few standing signs in ember red, and thin floor lines on the towers of the bots
  '  if(k<0&&J.x>.80&&!side){ float e=abs(u-.02); float ns=smoothstep(.028,.012,e)*step(hh*.35,P.y)*step(P.y,hh*.80); c+=vec3(1.5,.20,.07)*ns*on*(.75+.25*step(.12,fract(t*.31+J.x*7.))); }',
  '  if(k>=0){ float fl=abs(fract(P.y*2.4+.5)-.5)/2.4, ww=fwidth(P.y)*1.2+.004; c+=vec3(1.45,.80,.30)*smoothstep(ww*1.6,0.,fl)*li*.9; float top=hh-P.y; c+=vec3(1.6,.95,.42)*exp(-top*24.)*(.10+1.2*li); float run=fract(P.y*.22-t*.10); c+=vec3(1.5,.9,.4)*pow(run,18.)*li*.8; } }',
  ' vec3 a=air(vec2(q.x,max(0.,q.y)*.6),P.y*.26); float dens=1.-exp(-max(0.,d-(k>=0?4.6:1.5))*(k>=0?.030:.062)); dens=clamp(dens+.30*exp(-P.y*3.2),0.,1.); c=mix(c,a,dens);',
  ' if(flip<0.){ float rp=vn(vec2(gl_FragCoord.x*.035,gl_FragCoord.y*.22+t*1.2)); c*=(.16+.34*rp)*exp(-P.y*.55); } o=fin(c,1.); }'].join('\n');
  // traffic: headlights and tail lights in the street, and slow lanes in the air
  var CV=['in vec4 i; out vec4 C; void main(){ float up=step(.62,i.w), way=i.y<.5?1.:-1.; float z=fract(i.x+way*t*(up>.5?.018:.034)*(.7+.6*i.z)); float d=1.+z*z*26.; vec3 p; p.z=ce.z-d; p.x=up>.5?(i.y-.5)*7.+sign(i.y-.5)*1.2:way*(.16+.24*i.z); p.y=up>.5?1.5+2.4*i.z:.045; gl_Position=see(p); float px=res.y/d*cf.y*.5; gl_PointSize=clamp(px*(up>.5?.05:.075),1.5,46.);',
  ' vec3 k=way>0.?vec3(1.3,.98,.62):vec3(1.4,.20,.06); C=vec4(k*(up>.5?.55:.9)*smoothstep(0.,.10,z)*smoothstep(1.,.75,z)*(.35+.65*ring),1.); }'].join('\n');
  var CF='in vec4 C; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(C.rgb*(exp(-d*d*9.)+.22*exp(-d*3.5))*smoothstep(1.,.7,d)*(1.-dim),0.); }';

  var ORB=['uniform vec4 pl[7]; uniform vec4 pc[7]; uniform float rr[7]; uniform float inc; uniform int n;',
  'vec4 ball(vec2 q,int i){ vec4 b=pl[i]; vec2 g=(q-b.xy)/b.z; float l=length(g), aa=1.5/(R*b.z); if(l>2.6) return vec4(0.); vec3 k=pc[i].rgb; float sg=pc[i].w; vec3 rim=sg>0.?vec3(.20,.95,.45):sg<0.?vec3(1.,.24,.16):vec3(1.,.62,.26);',
  ' vec3 L=normalize(vec3(-b.xy,-b.w*.9+.18)); vec4 r=vec4(rim*exp(-max(0.,l-1.)*5.5)*.20*step(1.-aa,l),0.); if(l<1.+aa){ vec3 m=vec3(g,sqrt(max(0.,1.-l*l))); float a=t*.10+float(i)*2.1, c=cos(a), s=sin(a); vec3 w=vec3(m.x*c+m.z*s,m.y+m.x*.25,-m.x*s+m.z*c);',
  '  float z=vn(vec2(atan(w.x,w.z)*2.2+float(i)*9.,w.y*3.)), band=vn(vec2(w.y*(6.+float(i)*1.7)+z*1.9,float(i)*5.)), sp=vn(w.xy*9.+w.z*7.+float(i)*13.); float day=max(0.,dot(m,L)); float term=smoothstep(0.,.55,day);',
  '  vec3 col=k*(.42+.85*band)*(.74+.42*sp); vec3 c2=col*(term*1.25*(.35+.65*ring)+.050)+k*.05*m.z; c2+=rim*pow(1.-m.z,3.2)*(.30+.85*term); c2+=vec3(1.,.8,.5)*pow(max(0.,dot(reflect(vec3(0.,0.,-1.),m),L)),18.)*.10; r=mix(r,vec4(c2,1.),smoothstep(1.+aa,1.-aa,l)); } return r; }',
  'void main(){ vec2 q=(gl_FragCoord.xy-mid)/R; vec3 c=vec3(.0032,.0027,.0023); float veil=vn(q*.8+vec2(t*.006,3.))*vn(q*1.9-vec2(t*.008,0.)); c+=vec3(.046,.022,.009)*veil; c+=vec3(.9,.86,.78)*stars(normalize(vec3(q*.20,-1.)));',
  // the paths, brighter just behind each planet
  ' for(int i=0;i<n;i++){ vec2 e=vec2(q.x,q.y/inc); float l=length(e), gr=length(vec2(e.x,e.y/inc))/max(l,1e-3); float d=abs(l-rr[i])/gr*R; float an=atan(e.y,e.x), pa=atan(pl[i].y/inc,pl[i].x); float tr=fract((pa-an)/6.2832); c+=vec3(.95,.55,.22)*smoothstep(1.5,.3,d)*(.13+.75*pow(1.-tr,5.)); }',
  ' for(int i=0;i<n;i++) if(pl[i].w>0.){ vec4 b=ball(q,i); c=c*(1.-b.a)+b.rgb; }',
  ' vec2 w=q*2.6*1.10/vec2(5.6,2.8)+.5; float l=length(q*2.6); if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ vec2 k=smoothstep(vec2(0.),vec2(.10),w)*smoothstep(vec2(1.),vec2(.90),w); vec4 A=texture(la,w), B=texture(lb,w); float a1,a2; vec3 e1=disc(A.xy,a1), e2=disc(A.zw,a2); vec3 dc=(e1+e2*(1.-a1))*k.x*k.y; dc*=mix(1.,smoothstep(.60,.67,l),smoothstep(.07,.16,abs(q.y*2.6))); float cap=max(B.w,1.-(1.-a1)*(1.-a2))*k.x*k.y; c=c*(1.-cap)+dc; }',
  ' c+=vec3(.55,.24,.07)*(exp(-abs(q.y)*9.)*exp(-abs(q.x)*1.5)*.13+exp(-l*l*.22)*.05)*ring;',
  ' for(int i=0;i<n;i++) if(pl[i].w<=0.){ vec4 b=ball(q,i); c=c*(1.-b.a)+b.rgb; } o=fin(c,1.); }'].join('\n');

  function cube(){ var v=[], f=[[0,0,1],[1,0,0],[-1,0,0],[0,1,0]]; f.forEach(function(n){ var u=n[1]?[1,0,0]:[n[2],0,-n[0]], w=n[1]?[0,0,-1]:[0,1,0]; [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]].forEach(function(c){ for(var k=0;k<3;k++) v.push((n[k]+u[k]*c[0]+w[k]*c[1])*.5); v.push(n[0],n[1],n[2]); }); }); return new Float32Array(v); }
  var C={}, Q=null, quad=new Float32Array([-1,-1,1,-1,-1,1,1,1]), sg=function(P){ return K.prog(K.COMMON+CAM+P[0],K.COMMON+(P[2]||'')+CAM+AIR+P[1]); };
  function city(){ var gl=K.gl(), s=4711, r=function(){ s=(s*16807)%2147483647; return s/2147483647; }, b=[], k, z;
    // the three towers: a stepped needle, a pair of slabs, a broad ziggurat. Each stands where its uniform says
    [[1,0,0,.62,1.5,.62,0],[1,0,0,.44,.75,.44,1.5],[1,0,0,.26,.50,.26,2.25],[1,0,0,.035,.55,.035,2.75],[2,-.21,0,.28,2.15,.50,0],[2,.21,.05,.28,2.55,.50,0],[2,0,0,.16,.14,.30,1.45],[3,0,0,1.02,.50,1.0,0],[3,0,0,.80,.45,.80,.5],[3,0,0,.58,.42,.58,.95],[3,0,0,.36,.40,.36,1.37],[3,0,0,.14,.34,.14,1.77]].forEach(function(q){ b.push([q[1],q[2],q[3],q[4],r(),q[0],q[5],q[6]]); });
    // the city: near streets left and right, a wall of towers behind
    for(z=2.2;z<34;z+=.95+z*.055) for(k=-16;k<=16;k++){ var x=k*(.92+z*.012)+(r()-.5)*.35, gap=z<9.6?1.05+z*.30:.62; if(Math.abs(x)<gap||(z<4&&Math.abs(x)<2.1)||r()<.12) continue; var h=(.5+Math.pow(r(),2.2)*3.6)*(z<9.6?.62:.80+z*.018); b.push([x,-z-(r()*.3),.42+r()*.42,h,r(),0,.5+r()*.4,0]); if(h>2&&r()<.6) b.push([x,-z,.16+r()*.14,h*.24,r()*.7,0,.2,h]); if(h>2.4&&r()<.4) b.push([x,-z,.018,.7,0,0,.018,h]); }
    b.sort(function(a,c){ return (c[5]?-7.5:c[1])-(a[5]?-7.5:a[1]); }); C.n=b.length; var P=K.prog(K.COMMON+CAM+BV,K.COMMON+K.LAST+CAM+AIR+BF); C.b=P; C.bv=K.vao(P,[{data:cube(),stride:6,at:[['a',3,0],['n',3,3]]},{data:new Float32Array(b.flat()),stride:8,inst:1,at:[['i',4,0],['j',4,4]]}]);
    C.s=K.prog('in vec2 a; void main(){ gl_Position=vec4(a,.99999,1.); }',K.COMMON+K.LAST+K.SKY+CAM+AIR+SKYF); C.sv=K.vao(C.s,[{data:quad,stride:2,at:[['a',2,0]]}]); var c=[]; for(k=0;k<84;k++) c.push(r(),r(),r(),r()); C.c=K.prog(K.COMMON+CAM+CV,K.COMMON+CF); C.cv=K.vao(C.c,[{data:new Float32Array(c),stride:4,at:[['i',4,0]]}]); gl.bindVertexArray(null); }
  var light=[0,0,0];
  function eyeAt(){ var w=S.W/S.dpr, h=S.H/S.dpr, F=1.35*(S.ph||h)/h; return {ce:[Math.sin(S.t*.085)*.42-S.ex*1.1,1.02+.10*Math.sin(S.t*.11)+S.ey*.35+S.scr*1.5+S.fly*2.2,1.2+S.fly*5+Math.sin(S.t*.06)*.35],cf:[F*2*h/w,F*2,(1-S.sp.y)*2-1],w:w,h:h,F:F}; }
  function towers(E){ var w=E.w, h=E.h, d=7.6, s=Math.min(2.6,Math.max(1.05,.305*w/(h*E.F)*d)); return [[-s*.98,3.3,-6.4,0],[.02,2.55,-7.0,0],[s*.98,2.11,-6.2,0]]; }
  function onto(E,p){ var d=E.ce[2]-p[2]; return [(((p[0]-E.ce[0])*E.cf[0])/d*.5+.5)*E.w,(1-(((p[1]-E.ce[1])*E.cf[1])/d+E.cf[2])*.5-.5)*E.h,d]; }
  // planets: they all turn together, so two names can never run into each other
  var pn=[];
  function planets(){ var L=S.planets||[], n=Math.min(7,L.length), wide=S.W/S.H>1.35, inc=wide?.27:.50, out=[]; for(var i=0;i<n;i++){ var p=pn[i]||(pn[i]={s:0}), a=i*6.2832/n+S.t*.035+.5+S.ex*.5, r=(wide?1.12:.74)+(i%3)*(wide?.27:.13); p.s+=((L[i].size||.1)-p.s)*(RMq()?1:.05); var y=Math.sin(a)*r, z=y, k=1/(1+z*.16); out.push({x:Math.cos(a)*r*k,y:y*inc*k,s:p.s*k,z:z,r:r}); } return {n:n,l:out,inc:inc+S.ey*.10+S.scr*.16}; }
  var RMq=function(){ return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  return {
    city:function(){ var gl=K.gl(); if(!C.b) city(); if(S.fly==null) S.fly=0; var E=eyeAt(), T=towers(E), u, fl=[].concat(T[0],T[1],T[2]); (S.lights||[0,0,0]).forEach(function(v,i){ light[i]+=(v-light[i])*(RMq()?1:.045); });
      var go=function(P){ u=K.use(P); gl.uniform3fv(u.ce,E.ce); gl.uniform3fv(u.cf,E.cf); gl.uniform4fv(u.tw,fl); gl.uniform1fv(u.lit,light); gl.uniform2f(u.sun,S.sp.x,1-S.sp.y+.30); gl.uniform1i(u.la,0); gl.uniform1i(u.lb,1); };
      gl.viewport(0,0,S.W,S.H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); go(C.b); gl.bindVertexArray(C.bv); gl.uniform1f(u.flip,1); gl.drawArraysInstanced(gl.TRIANGLES,0,24,C.n); gl.uniform1f(u.flip,-1); gl.drawArraysInstanced(gl.TRIANGLES,0,24,C.n);
      gl.depthFunc(gl.LEQUAL); go(C.s); gl.bindVertexArray(C.sv); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.depthFunc(gl.LESS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false); go(C.c); gl.bindVertexArray(C.cv); gl.drawArrays(gl.POINTS,0,84); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
      return T.map(function(p){ return onto(E,p); }); },
    orbit:function(){ var gl=K.gl(), u; if(!Q){ Q=K.prog(K.QUAD,K.COMMON+K.LAST+K.SKY+ORB); Q.v=K.vao(Q,[{data:quad,stride:2,at:[['a',2,0]]}]); } var o=planets(), a=new Float32Array(28), c=new Float32Array(28), r=new Float32Array(7), R=S.sp.r; o.l.forEach(function(p,i){ var q=S.planets[i]; a.set([p.x,p.y,p.s,p.z],i*4); c.set(q.col.concat(q.pnl||0),i*4); r[i]=p.r; });
      gl.viewport(0,0,S.W,S.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); u=K.use(Q); gl.uniform4fv(u.pl,a); gl.uniform4fv(u.pc,c); gl.uniform1fv(u.rr,r); gl.uniform1f(u.inc,o.inc); gl.uniform1i(u.n,o.n); gl.uniform1i(u.la,0); gl.uniform1i(u.lb,1); gl.bindVertexArray(Q.v); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.bindVertexArray(null);
      var w=S.W/S.dpr, h=S.H/S.dpr; return o.l.map(function(p){ return [S.sp.x*w+p.x*R,S.sp.y*h-p.y*R,p.s*R,p.z]; }); }
  };
};
