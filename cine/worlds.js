// Two more pictures for the same canvas (cine/orb.js), built the first time their screen opens.
//  fort  = the Bot screen: three concrete monuments in the desert under one low sun. Each is a bot, the light in its slit burns only while that bot runs.
//  orbit = the Analysis screen: the black hole with one planet per coin, size = share of the portfolio.
// Display only, like everything in cine/.
window.__cnWorlds=function(K){
  'use strict';
  var S=K.S, LV=null;
  var CAM='uniform vec3 ce,cf; uniform vec4 tw[3]; uniform float lit[3]; vec4 see(vec3 p){ float d=ce.z-p.z; return vec4((p.x-ce.x)*cf.x,(p.y-ce.y)*cf.y+cf.z*d,(60.4*d-36.)/59.6,d); }\n';
  // the last low sun: one direction for every wall, every dune and every shadow
  var SUN='const vec3 SL=vec3(-0.8789,0.3724,0.2979); uniform mat4 lm; uniform highp sampler2DShadow sm; uniform float fat; uniform vec4 man;\n'+
  'float shade(vec3 p,vec3 n){ vec4 q=lm*vec4(p+n*.02,1.); vec3 u=q.xyz*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||u.z>1.) return 1.; float s=0., e=1.1/2048.; u.z-=.0016; s+=texture(sm,u+vec3(-e,-e,0.))+texture(sm,u+vec3(e,-e,0.))+texture(sm,u+vec3(-e,e,0.))+texture(sm,u+vec3(e,e,0.)); return s*.25; }\n'+
  'vec3 haze(vec2 q,float y){ return vec3(.235,.122,.056)*(exp(-dot(q,q)*.30)*.75+.30)*exp(-max(0.,y)*1.15)+vec3(.030,.021,.015); }\n';
  // sand between the monuments: flat where they stand, a dark dune close to us
  var LAND='float land(vec2 q){ float d=ce.z-q.y, far=smoothstep(9.,16.,d), nr=smoothstep(4.6,1.6,d); return (dune(q*vec2(.8,1.1)+vec2(3.,5.))-.42)*(.10+.75*far)+nr*(.10+.16*sin(q.x*1.5+.9)+.05*vn(q*2.))-.02; }\n';
  var SKYV='in vec2 a; void main(){ gl_Position=vec4(a,.99999,1.); }';
  var SKYF=['uniform vec2 sun; void main(){ vec2 uv=gl_FragCoord.xy/res; float y=uv.y-(cf.z*.5+.5), k=ph; vec2 q=(uv-sun)*vec2(res.x/res.y,1.)/(.27*k); vec3 c=vec3(.0032,.0027,.0023); float cap=0.; vec3 dc=vec3(0.); vec2 w=q*1.10/vec2(5.6,2.8)+.5;',
  ' if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ vec2 k2=smoothstep(vec2(0.),vec2(.10),w)*smoothstep(vec2(1.),vec2(.90),w); vec4 A=texture(la,w), B=texture(lb,w); float a1,a2; vec3 e1=disc(A.xy,a1), e2=disc(A.zw,a2); dc=(e1+e2*(1.-a1))*k2.x*k2.y; cap=max(B.w,1.-(1.-a1)*(1.-a2))*k2.x*k2.y; }',
  ' float lq=length(q); dc*=mix(1.,smoothstep(.60,.67,lq),smoothstep(.07,.16,abs(q.y))); y/=k; c+=vec3(.9,.86,.78)*stars(normalize(vec3(q*.22,-1.)))*smoothstep(.25,.7,y); c=c*(1.-cap)+dc*.85; c+=haze(q,y*2.4)*(1.-.78*cap);',
  ' float cl=vn(vec2(uv.x*2.2-t*.012,y*6.))*.6+vn(vec2(uv.x*6.-t*.02,y*15.+3.))*.4; c+=vec3(.20,.105,.048)*smoothstep(.45,.9,cl)*exp(-y*2.2)*.55; o=fin(c,1.); }'].join('\n');
  // walls. m = how open the corner is to the sky, 2 = a slit with light behind it; k = which bot it belongs to
  var WV='in vec3 a,n; in vec2 m; out vec3 P,N,L; out vec2 M; vec3 put(vec3 p){ if(m.x>.5){ int k=int(m.x+.5)-1; p.xz*=fat; p.x+=tw[k].x; p.z+=tw[k].z; } return p; }\n';
  var WF=['in vec3 P,N,L; in vec2 M; uniform vec2 sun; out vec4 o; void main(){ float d=ce.z-P.z; vec3 n=normalize(N); int k=int(M.x+.5)-1; float li=0.; vec3 T=vec3(0.); if(k>=0){ li=lit[k]; T=tw[k].xyz; } vec2 uv=gl_FragCoord.xy/res, q=(uv-sun)*vec2(res.x/res.y,1.)/(.27*ph); vec3 c;',
  ' if(M.y>1.5){ float fl=fract(L.y*6.5), w=fwidth(L.y)*6.5; float bar=smoothstep(.10,.10+w,fl)*smoothstep(.10,.10+fwidth(L.x)*14.,abs(fract(L.x*14.)-.5)*1.4); float br=.62+.38*vn(vec2(L.x*9.+float(k)*7.,floor(L.y*6.5)*1.7+t*.12)); c=mix(vec3(.030,.022,.016),vec3(1.95,.76,.16)*br*(.55+.55*exp(-L.y*.55)),li)*mix(.30,1.,bar); }',
  // concrete poured in boards: seams, lifts, rain stains, a little rough everywhere
  ' else { vec2 s=abs(n.x)>.7?L.zy:abs(n.y)>.7?L.xz:L.xy; float nr=1./(1.+d*.16); float bd=vn(vec2(s.x*3.,s.y*46.))*.5+vn(vec2(s.x*17.,s.y*17.))*.3+vn(s*90.)*.2; float st=vn(vec2(s.x*24.,s.y*1.3+7.))*vn(vec2(s.x*7.,s.y*.6)); vec2 g=fract(s*vec2(2.1,2.9)), w=fwidth(s*vec2(2.1,2.9)); float jo=1.-(1.-smoothstep(.0,w.y*1.4+.012,g.y))*.45-(1.-smoothstep(0.,w.x*1.4+.010,g.x))*.30;',
  '  float al=(.74+.42*bd-.42*st)*mix(1.,jo,nr); vec3 con=vec3(.395,.350,.300)*al; n=normalize(n+(vec3(vn(s*31.),vn(s*31.+9.),vn(s*31.+17.))-.5)*.16*nr); float nl=max(0.,dot(n,SL)), sh=nl>0.?shade(P,normalize(N)):0.; float ao=M.y*(.45+.55*smoothstep(-.05,.65,P.y));',
  '  c=con*(vec3(2.75,1.66,.86)*nl*sh+(vec3(.105,.088,.076)*(.55+.45*n.y)+vec3(.120,.062,.026)*max(0.,.35-n.y*.65)*exp(-P.y*.9))*ao);',
  '  if(k>=0){ vec3 r=P-vec3(T.x,clamp(P.y,.1,T.y*.7),T.z+.34*fat); float e=dot(r,r); c+=con*vec3(2.6,1.05,.24)*li*exp(-e*11.)*.85*(.45+.55*max(0.,dot(n,normalize(-r)))); } }',
  ' vec3 a=haze(vec2(q.x,max(0.,q.y)*.7),P.y*.16); float f=1.-exp(-max(0.,d-6.8)*.125); f=clamp(f+.34*exp(-P.y*4.2)*smoothstep(3.,8.,d),0.,1.); c=mix(c,a,f); o=fin(c,1.); }'].join('\n');
  var GV='in vec2 a; out vec3 P; void main(){ float d=.7*exp(a.y*3.9); vec3 p=vec3(ce.x+a.x*d*(1.25/cf.x+.25),0.,ce.z-d); p.y=land(p.xz); P=p; gl_Position=see(p); }';
  var GF=['in vec3 P; uniform vec2 sun; out vec4 o; void main(){ float d=ce.z-P.z, e=.010+d*.006; vec2 q=P.xz; float h0=land(q); vec3 n=normalize(vec3(h0-land(q+vec2(e,0.)),e,h0-land(q+vec2(0.,e)))); float near=smoothstep(12.,2.,d); float rp=(q.x*3.4+q.y*7.6+vn(q*1.7)*4.6)*4.2; n=normalize(n+vec3(cos(rp)*.35,0.,cos(rp))*.17*near);',
  ' float nl=max(0.,dot(n,SL)), sh=shade(P,vec3(0.,1.,0.)); vec2 f=P.xz-man.xz; vec2 sd=normalize(-SL.xz); float al=dot(f,sd), ac=dot(f,vec2(-sd.y,sd.x)); sh*=1.-.85*man.w*smoothstep(.030,.012,abs(ac))*smoothstep(-.02,.01,al)*smoothstep(man.y*2.3,man.y*1.2,al); vec3 sand=vec3(.50,.262,.122)*(.84+.30*h1(floor(q*mix(150.,40.,smoothstep(1.,8.,d)))))*(.86+.28*vn(q*2.3));',
  ' vec3 c=sand*(vec3(2.5,1.62,.92)*nl*sh+vec3(.070,.050,.038)); for(int i=0;i<3;i++){ vec2 r=(P.xz-tw[i].xz-vec2(0.,.62*fat))*vec2(1.5,.75); c+=sand*vec3(3.0,1.25,.30)*lit[i]*exp(-dot(r,r)*3.4)*.95; }',
  ' vec2 uv=gl_FragCoord.xy/res, w=(uv-sun)*vec2(res.x/res.y,1.)/(.27*ph); vec3 a=haze(vec2(w.x,0.),0.); c*=mix(1.,.16,smoothstep(3.4,1.6,d)); c=mix(c,a,1.-exp(-max(0.,d-5.)*.085)); o=fin(c,1.); }'].join('\n');
  // dust: three thin sheets that hang at their own distance, so a wall can stand in front of one and behind the next
  var AV='in vec2 a; uniform float at; out vec3 P; void main(){ vec3 p=vec3(ce.x+a.x*at*1.1/cf.x,.62+a.y*.72,ce.z-at); P=p; gl_Position=see(p); }';
  var AF='in vec3 P; uniform float at; out vec4 o; void main(){ float sp=.55/at*4.; vec2 q=P.xy*vec2(1.1,2.2); q.x+=t*.09*sp; float a=vn(q*1.6+at)*.55+vn(q*3.9+vec2(t*.10,-t*.03)+at*3.)*.30+vn(q*9.+vec2(t*.2,0.))*.15; a=smoothstep(.34,.86,a)*exp(-max(0.,P.y)*2.5)*smoothstep(-.12,.03,P.y)*.62; vec3 c=vec3(.66,.385,.185)*(.55+.55*vn(q*2.+5.)); for(int i=0;i<3;i++) c+=vec3(1.3,.56,.14)*lit[i]*exp(-abs(P.x-tw[i].x)*3.2)*.55; o=fin(c,1.); o=vec4(o.rgb*a,a)*(1.-dim); }';
  // somebody walks there, so the eye knows how big it all is
  var MV='in vec2 a; out vec2 U; void main(){ U=a; vec4 p=see(man.xyz*vec3(1.,0.,1.)+vec3(0.,land(man.xz),0.)); float s=man.y/p.w; gl_Position=vec4(p.xy+vec2(a.x*.34*s*cf.x,(a.y*.5+.5)*s*cf.y)/1.*p.w,p.z,p.w); }';
  var MF='in vec2 U; out vec4 o; void main(){ float y=U.y*.5+.5, sw=sin(t*4.6); float hd=length(vec2(U.x*.34,(y-.90)*1.))-.085, w=mix(.62,.26,smoothstep(.05,.80,y))+.05*sw*(1.-y); float cl=y>.80?1.:abs(U.x-.10*sw*(1.-y)*(1.-y))-w; float leg=y<.10?step(.18,abs(abs(U.x+.12*sw)-.22)):0.; if((hd>0.&&cl>0.)||leg>.5||man.w<.05) discard; vec3 c=mix(vec3(.030,.018,.012),vec3(.95,.50,.22),smoothstep(-.05,-.42,U.x)*.75); o=vec4(fin(c,1.).rgb,1.); }';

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

  /* ---------- the architecture ---------- */
  // a slab whose sides may curve with height: every side is a function of y, the shading normal follows the curve
  function walls(only){ var V=[], v=function(p,n,k,m){ var l=Math.hypot(n[0],n[1],n[2]); V.push(p[0],p[1],p[2],n[0]/l,n[1]/l,n[2]/l,k,m); }, D=function(f,y){ return (f(y+.004)-f(y-.004))/.008; }, fn=function(x){ return typeof x==='function'?x:function(){ return x; }; };
    function slab(k,x0,x1,z0,z1,y0,y1,m){ x0=fn(x0); x1=fn(x1); z0=fn(z0); z1=fn(z1); m=m==null?1:m; var c=[x0,x1,z0,z1].some(function(f){ return Math.abs(f(y0)-f(y1))>.004; }), n=c?14:1, i; for(i=0;i<n;i++){ var a=y0+(y1-y0)*Math.pow(i/n,1.5), b=y0+(y1-y0)*Math.pow((i+1)/n,1.5);
        [[x0,z1,x1,z1,function(y){ return [0,-D(z1,y),1]; }],[x1,z0,x0,z0,function(y){ return [0,D(z0,y),-1]; }],[x0,z0,x0,z1,function(y){ return [-1,D(x0,y),0]; }],[x1,z1,x1,z0,function(y){ return [1,-D(x1,y),0]; }]].forEach(function(f){ var p=function(s,y){ return s?[f[2](y),y,f[3](y)]:[f[0](y),y,f[1](y)]; }, na=f[4](a), nb=f[4](b); v(p(0,a),na,k,m); v(p(1,a),na,k,m); v(p(1,b),nb,k,m); v(p(0,a),na,k,m); v(p(1,b),nb,k,m); v(p(0,b),nb,k,m); }); }
      [[y1,1],[y0,-1]].forEach(function(t){ var y=t[0], q=[[x0(y),y,z1(y)],[x1(y),y,z1(y)],[x1(y),y,z0(y)],[x0(y),y,z0(y)]]; if(t[1]<0){ if(y<.05) return; q.reverse(); } [0,1,2,0,2,3].forEach(function(i){ v(q[i],[0,t[1],0],k,t[1]<0?m*.55:m); }); }); }
    var E=Math.exp; if(only) return only(slab,V);
    var both=function(f){ f(1); f(-1); }, sx=function(s,k,a,b,z0,z1,y0,y1,m){ a=fn(a); b=fn(b); s>0?slab(k,a,b,z0,z1,y0,y1,m):slab(k,function(y){ return -b(y); },function(y){ return -a(y); },z0,z1,y0,y1,m); };
    // twin: two pairs of leaning plates with a lit gap between them (also used far away, unlit)
    function twin(k,ox,oz,S,H){ var o=function(f){ f=fn(f); return function(y){ return f(y/S)*S; }; }; both(function(s){ var t=function(a,b,z0,z1,y0,y1,m){ a=o(a); b=o(b); z0=o(z0); z1=o(z1); var A=s>0?a:function(y){ return -b(y); }, B=s>0?b:function(y){ return -a(y); }; slab(k,function(y){ return A(y)+ox; },function(y){ return B(y)+ox; },function(y){ return z0(y)+oz; },function(y){ return z1(y)+oz; },y0*S,y1*S,m); };
        var f=function(y){ return E(-y*2.3); }; t(function(y){ return .085+.05*f(y); },function(y){ return .205+.13*f(y); },-.34,function(y){ return .27+.30*f(y); },-.05,H); t(function(y){ return .20+.12*f(y); },function(y){ return .275+.24*f(y); },-.28,function(y){ return .15+.20*f(y); },-.05,H-.10,.34); t(function(y){ return .27+.23*f(y); },function(y){ return .375+.40*f(y); },-.34,function(y){ return .24+.27*f(y); },-.05,H-.05); });
      slab(k,-.10*S+ox,.10*S+ox,-.2*S+oz,.08*S+oz,.30*S,H*.70*S,k?2:.3); slab(k,-.11*S+ox,.11*S+ox,-.22*S+oz,.17*S+oz,H*.70*S,H*.75*S,.8); slab(k,-.11*S+ox,.11*S+ox,-.22*S+oz,.17*S+oz,.24*S,.31*S,.8); if(k) slab(k,-.10,.10,-.2,-.02,0,.24,2); }
    twin(1,0,0,1,2.62);
    // crossing blocks: a finned shaft with rooms pushed out of it at different heights
    slab(2,-.225,.225,-.24,.14,0,2.70,.7); [-.235,-.125,.065,.175].forEach(function(x,i){ slab(2,x,x+.06,.10,function(y){ return .215+.20*E(-y*2.6); },-.05,2.80-Math.abs(i-1.5)*.07); }); slab(2,-.055,.055,.12,.155,.28,2.45,2);
    slab(2,-.56,-.16,-.16,.29,1.42,1.80); slab(2,-.52,-.26,.28,.296,1.54,1.60,2); slab(2,.16,.60,-.14,.36,.98,1.30); slab(2,.26,.56,.35,.366,1.10,1.15,2); slab(2,.16,.42,-.12,.22,1.98,2.24); slab(2,-.44,-.16,-.12,.24,.62,.86); slab(2,function(y){ return -.40-.20*E(-y*7.); },function(y){ return .42+.20*E(-y*7.); },-.3,function(y){ return .40+.25*E(-y*7.); },-.05,.20); both(function(s){ sx(s,2,.33,.40,.05,.30,.1,1.0,.8); });
    // the keep: a blade split by light, held by buttresses that step down into the sand
    both(function(s){ sx(s,3,.036,function(y){ return .115+.17*E(-y*1.15); },-.22,function(y){ return .20+.34*E(-y*1.5); },-.05,2.36); [0,1,2,3].forEach(function(i){ var c=.215+.125*i, h=1.42-.27*i-(i>1?.05*i:0); sx(s,3,function(y){ return c+.02*i*E(-y*3.); },function(y){ return c+.062+(.05+.05*i)*E(-y*3.2); },-.26,function(y){ return .24+.02*i+(.24-.03*i)*E(-y*2.8); },-.05,h); sx(s,3,c-.06,c+.03,-.22,.10,0,h-.12,.36); }); });
    slab(3,-.036,.036,-.2,.12,.05,2.05,2); slab(3,-.05,.05,-.2,.16,2.05,2.12,.8);
    // the old ones, far out in the dust
    [[-5.4,-13,2.0,2.5],[3.9,-15,2.3,2.7],[-10.5,-19,2.9,2.4],[9.2,-17,2.6,2.8],[-2.2,-24,2.6,2.2],[15,-23,3.2,2.6],[-17,-22,3.1,2.8]].forEach(function(p){ twin(0,p[0],p[1],p[2],p[3]); });
    return new Float32Array(V); }
  var C={}, Q=null, quad=new Float32Array([-1,-1,1,-1,-1,1,1,1]);
  function fort(){ var gl=K.gl(), H=K.COMMON+'uniform float ph;\n'+K.LAST+CAM+SUN, w=walls(), i, x, y, W=70, N=150, v=[], ix=[], one=function(P,d){ return K.vao(P,[{data:d,stride:2,at:[['a',2,0]]}]); };
    var HV=K.COMMON+CAM+SUN; C.n=w.length/8; C.w=K.prog(HV+WV+'void main(){ P=put(a); N=n; L=m.x>.5?a:a+vec3(3.7,0.,0.); M=m; gl_Position=see(P); }',H+WF); var at=[['a',3,0],['n',3,3],['m',2,6]]; C.wv=K.vao(C.w,[{data:w,stride:8,at:at}]);
    C.d=K.prog(HV+WV+'void main(){ gl_Position=lm*vec4(put(a),1.); }','void main(){}'); C.dv=K.vao(C.d,[{data:w,stride:8,at:at}]);
    for(y=0;y<=N;y++) for(x=0;x<=W;x++) v.push(x/W*2-1,y/N); for(y=0;y<N;y++) for(x=0;x<W;x++){ i=y*(W+1)+x; ix.push(i,i+1,i+W+1,i+1,i+W+2,i+W+1); }
    C.g=K.prog(HV+K.DUNE+LAND+GV,H+K.DUNE+LAND+GF); C.gv=K.vao(C.g,[{data:new Float32Array(v),stride:2,at:[['a',2,0]]}],new Uint32Array(ix)); C.gn=ix.length;
    C.s=K.prog(SKYV,K.COMMON+'uniform float ph;\n'+K.LAST+K.SKY+CAM+SUN+SKYF); C.sv=one(C.s,quad); C.a=K.prog(HV+AV,H+AF); C.av=one(C.a,quad); C.m=K.prog(HV+K.DUNE+LAND+MV,H+MF); C.mv=one(C.m,quad);
    C.t=gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,C.t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048); [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]].forEach(function(p){ gl.texParameteri(gl.TEXTURE_2D,p[0],p[1]); });
    C.f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,C.f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,C.t,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.bindVertexArray(null); }
  // the sun does not move, so its shadows are drawn once and kept
  function light0(cx,cz,r){ var L=[-0.8789, 0.3724, 0.2979], R=[0.321, 0, 0.9471], U=[L[1]*R[2]-L[2]*R[1],L[2]*R[0]-L[0]*R[2],L[0]*R[1]-L[1]*R[0]], c=[cx,1,cz], d=function(a){ return a[0]*c[0]+a[1]*c[1]+a[2]*c[2]; }, u=2.6, z=9; return new Float32Array([R[0]/r,U[0]/u,-L[0]/z,0,R[1]/r,U[1]/u,-L[1]/z,0,R[2]/r,U[2]/u,-L[2]/z,0,-d(R)/r,-d(U)/u,d(L)/z,1]); }
  var light=[0,0,0];
  function eyeAt(){ var w=S.W/S.dpr, h=S.H/S.dpr, p=(S.ph||h)/h, F=1.42*p; return {ce:[Math.sin(S.t*.085)*.36-S.ex*1.0,.40+.05*Math.sin(S.t*.11)+S.ey*.16+S.scr*.9+S.fly*.5,1.2+S.fly*3.4+Math.sin(S.t*.06)*.25],cf:[F*2*h/w,F*2,(1-S.sp.y)*2-1],w:w,h:h,F:F,p:p}; }
  function towers(E){ var w=E.w, h=E.h, d=7.6, s=Math.min(2.5,Math.max(.96,.300*w/(h*E.F)*d)); E.fat=Math.min(1.5,Math.max(.84,s*.84)); return [[-s*.98,2.62,-6.4,0],[.02,2.80,-6.9,0],[s*.98,2.36,-6.2,0]]; }
  function onto(E,p){ var d=E.ce[2]-p[2]; return [(((p[0]-E.ce[0])*E.cf[0])/d*.5+.5)*E.w,(1-(((p[1]-E.ce[1])*E.cf[1])/d+E.cf[2])*.5-.5)*E.h,d]; }
  // planets: they all turn together, so two names can never run into each other
  var pn=[];
  function planets(){ var L=S.planets||[], n=Math.min(7,L.length), wide=S.W/S.H>1.35, inc=wide?.27:.50, out=[]; for(var i=0;i<n;i++){ var p=pn[i]||(pn[i]={s:0}), a=i*6.2832/n+S.t*.035+.5+S.ex*.5, r=(wide?1.12:.74)+(i%3)*(wide?.27:.13); p.s+=((L[i].size||.1)-p.s)*(RMq()?1:.05); var y=Math.sin(a)*r, z=y, k=1/(1+z*.16); out.push({x:Math.cos(a)*r*k,y:y*inc*k,s:p.s*k,z:z,r:r}); } return {n:n,l:out,inc:inc+S.ey*.10+S.scr*.16}; }
  var RMq=function(){ return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  // the gate of the home screen: plates tens of metres thick, their feet drowned in sand. m carries which side, so they can slide apart
  function gate(){ return new Float32Array(walls(function(slab,V){ var E=Math.exp; [1,-1].forEach(function(s){ var A=V.length, p=function(a,b,fa,fb,z0,z1,fz,h){ var e=function(y){ return E(-(y+.95)*1.55); }, l=function(y){ return a-fa*e(y); }, r=function(y){ return b+fb*e(y); }; slab(s,s>0?l:function(y){ return -r(y); },s>0?r:function(y){ return -l(y); },z0,function(y){ return z1+fz*e(y); },-1.4,h,1); };
      p(0,.34,.42,.05,-5.4,-3.5,.9,4.3); p(.34,.46,0,0,-5.4,-3.85,.5,4.2); p(.46,1.5,.02,.5,-5.4,-3.45,.9,4.4); p(1.62,1.9,0,.3,-5.2,-3.9,.6,3.4); p(2.5,2.95,.3,.05,-9,-7,.8,3.7); p(3.0,4.3,.02,.5,-9,-7.1,.9,3.9); p(4.9,5.3,.2,0,-9,-6.4,.7,2.9); p(5.3,7.2,0,.7,-9,-6.6,.8,3.2);
      for(var i=A+6;i<V.length;i+=8) V[i]=s; }); return V; })); }
  var GTV='in vec3 a,n; in vec2 m; uniform float gap; out vec3 P,N,L; void main(){ L=a; N=n; vec3 p=a+vec3(m.x*gap,0.,0.); P=p; vec4 c=cam(p); c.y+=HZ*R*2./res.y*c.w; gl_Position=c; }';
  var GTF=['in vec3 P,N,L; out vec4 o; void main(){ const vec3 SL=vec3(-.8786,.3723,.2978); float d=F-P.z, on=ring*arc; vec3 n=normalize(N); vec2 s=abs(n.x)>.7?L.zy:L.xy; float bd=vn(vec2(s.x*2.,s.y*34.))*.42+vn(vec2(s.x*46.,s.y*2.3))*.34+vn(s*3.1+5.)*.24, st=vn(vec2(s.x*17.,s.y*.9+7.))*vn(vec2(s.x*5.,s.y*.4)); vec2 g=fract(s*vec2(1.3,1.7)), w=fwidth(s*vec2(1.3,1.7)); float jo=1.-(1.-smoothstep(0.,w.y*1.4+.010,g.y))*.42-(1.-smoothstep(0.,w.x*1.4+.008,g.x))*.26;',
  ' vec3 con=vec3(.40,.345,.285)*(.70+.46*bd-.46*st)*jo; n=normalize(n+(vec3(vn(vec2(s.x*26.,s.y*1.9)),vn(vec2(s.x*2.,s.y*24.)+9.),vn(s*4.+17.))-.5)*.26); float nl=max(0.,dot(n,SL)); vec2 hc=ringC(); vec3 tl=vec3(hc*(d/F),-9.)-P; float hl=max(0.,dot(n,normalize(tl))); float foot=P.y+.75;',
  // the sun rakes the plates; the burning disc lights the sides that look into the gap
  ' vec3 c=con*(vec3(1.9,1.10,.55)*nl*nl*(.25+.75*smoothstep(-.6,1.5,P.y))*(.35+.65*on)+vec3(.050,.040,.032)+vec3(2.6,1.35,.55)*hl*on*(1.+heat*.6)*exp(-abs(P.y-hc.y*1.6)*.45)); float du=vn(vec2(P.x*1.1-t*.10,P.y*2.2))*.6+vn(vec2(P.x*3.-t*.2,P.y*5.+t*.05))*.4;',
  ' vec3 air=vec3(.150,.068,.025)*(.20+.80*on)*exp(-P.x*P.x*.035); float f=1.-exp(-max(0.,d-6.)*.085); f=max(f,smoothstep(.30,.95,du)*exp(-max(0.,foot)*1.5)*.85); c=mix(c,air*(1.+.9*exp(-max(0.,foot)*2.)),clamp(f,0.,1.)); o=fin(c,1.); }'].join('\n');
  // the walker: on Bot the shader above, here the same person in front of the monument
  var HMV='uniform vec4 man; in vec2 a; out vec2 U; void main(){ U=a; float g=ground(man.xz); vec4 c=cam(vec3(man.x+a.x*.34*man.y,g+(a.y*.5+.49)*man.y,man.z)); c.y+=HZ*R*2./res.y*c.w; gl_Position=c; }';
  function orb0(){ Q=K.prog(K.QUAD,K.COMMON+K.LAST+K.SKY+ORB); Q.v=K.vao(Q,[{data:quad,stride:2,at:[['a',2,0]]}]); }
  return {
    // hands a scene's shaders to the phone before it is needed; ready: they can be used without waiting
    prep:{fort:function(){ if(!C.w) fort(); },orbit:function(){ if(!Q) orb0(); }}, list:{fort:function(){ return [C.w,C.d,C.g,C.s,C.a,C.m]; },orbit:function(){ return [Q]; }},
    manSetup:function(M){ var P=K.prog(K.COMMON+M+K.SAND+HMV,K.COMMON+'uniform vec4 man;\n'+K.LAST+MF); P.v=K.vao(P,[{data:quad,stride:2,at:[['a',2,0]]}]); return P; },
    gateSetup:function(M){ var d=gate(), P=K.prog(K.COMMON+M+GTV,K.COMMON+K.LAST+GTF); P.n=d.length/8; P.v=K.vao(P,[{data:d,stride:8,at:[['a',3,0],['n',3,3],['m',2,6]]}]); return P; },
    fort:function(){ var gl=K.gl(); if(!C.w) fort(); if(S.fly==null) S.fly=0; var E=eyeAt(), T=towers(E), u, fl=[].concat(T[0],T[1],T[2]), key=E.fat.toFixed(3)+T[2][0].toFixed(3); (S.lights||[0,0,0]).forEach(function(v,i){ light[i]+=(v-light[i])*(RMq()?1:.045); });
      var wk=(S.t*.0085)%1, mz=-1.75-wk*2.6, man=[.30+.16*Math.sin(wk*5.),.20,mz,Math.min(1,wk*12,(1-wk)*12)]; if(E.w/E.h>1.35) man[0]=1.2+man[0];
      var go=function(P){ u=K.use(P); gl.uniform3fv(u.ce,E.ce); gl.uniform3fv(u.cf,E.cf); gl.uniform4fv(u.tw,fl); gl.uniform1fv(u.lit,light); gl.uniform1f(u.ph,E.p); gl.uniform1f(u.fat,E.fat); gl.uniformMatrix4fv(u.lm,false,C.lm); gl.uniform1i(u.sm,3); gl.uniform4fv(u.man,man); gl.uniform2f(u.sun,S.sp.x+.02,1-S.sp.y+.30*E.p); gl.uniform1i(u.la,0); gl.uniform1i(u.lb,1); };
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      if(C.key!==key){ C.key=key; C.lm=light0(0,-6.5,T[2][0]*1.35+1.7); gl.bindFramebuffer(gl.FRAMEBUFFER,C.f); gl.viewport(0,0,2048,2048); gl.clear(gl.DEPTH_BUFFER_BIT); go(C.d); gl.bindVertexArray(C.dv); gl.drawArrays(gl.TRIANGLES,0,C.n); gl.bindFramebuffer(gl.FRAMEBUFFER,null); }
      gl.viewport(0,0,S.W,S.H); gl.clear(gl.DEPTH_BUFFER_BIT); go(C.w); gl.bindVertexArray(C.wv); gl.drawArrays(gl.TRIANGLES,0,C.n); go(C.g); gl.bindVertexArray(C.gv); gl.drawElements(gl.TRIANGLES,C.gn,gl.UNSIGNED_INT,0); go(C.m); gl.bindVertexArray(C.mv); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      gl.depthFunc(gl.LEQUAL); go(C.s); gl.bindVertexArray(C.sv); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.depthFunc(gl.LESS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(C.av); [13,8.3,6.1].forEach(function(d){ go(C.a); gl.uniform1f(u.at,d); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
      return T.map(function(p){ return onto(E,p); }); },
    orbit:function(){ var gl=K.gl(), u; if(!Q) orb0(); var o=planets(), a=new Float32Array(28), c=new Float32Array(28), r=new Float32Array(7), R=S.sp.r; o.l.forEach(function(p,i){ var q=S.planets[i]; a.set([p.x,p.y,p.s,p.z],i*4); c.set(q.col.concat(q.pnl||0),i*4); r[i]=p.r; });
      gl.viewport(0,0,S.W,S.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); u=K.use(Q); gl.uniform4fv(u.pl,a); gl.uniform4fv(u.pc,c); gl.uniform1fv(u.rr,r); gl.uniform1f(u.inc,o.inc); gl.uniform1i(u.n,o.n); gl.uniform1i(u.la,0); gl.uniform1i(u.lb,1); gl.bindVertexArray(Q.v); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.bindVertexArray(null);
      var w=S.W/S.dpr, h=S.H/S.dpr; return o.l.map(function(p){ return [S.sp.x*w+p.x*R,S.sp.y*h-p.y*R,p.s*R,p.z]; }); }
  };
};
