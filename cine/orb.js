// The picture: the Patronos mark as a monument in a desert at night, with a black hole rising behind the dunes. A single
// WebGL canvas that moves between the opening, the Lite home and the Pro header, so the phone only ever runs one picture.
// It reads the account, it never touches it: molten amber inside the figure = result today, disc of light burning and eyes
// open = bot on, small planets in the sky = open positions.
(function(){
  'use strict';
  var RM=matchMedia('(prefers-reduced-motion: reduce)');
  var HEAD='#version 300 es\nprecision highp float;\n';
  // shared by every material: where the camera stands, the one set of lights, and the last step to the screen
  var COMMON=[
  'uniform vec2 res,mid,eye; uniform float R,t,lvl,amp,ring,arc,zoom,dim,scr,fade,form,heat,trav,span; uniform vec2 tilt;',
  'const vec3 NIGHT=vec3(.0314,.0275,.0235); const float RR=.70, F=4.6, HZ=-.17;',
  'vec2 ringC(){ return vec2(.0,.36+.10*lvl)+vec2(eye.x*.16+scr*.20,-eye.y*.08-scr*.10); }',
  'float h1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }',
  'float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }',
  'float surf(vec3 p){ return lvl+tilt.x*p.x*.8+tilt.y*p.z+amp*(sin(p.x*7.+t*3.4)*.6+sin(p.z*9.-t*2.7+p.x*3.)*.4)+.008*sin(p.x*8.+t*1.3); }',
  // what polished metal sees: the burning disc behind it, a tall soft light in front on the left, sand below, amber from inside
  'vec3 studio(vec3 p,vec3 d){ vec3 c=vec3(.012,.011,.010)+vec3(.030,.021,.013)*smoothstep(-.4,.9,d.x+d.y*.4);',
  ' if(d.z<-.02){ vec2 q=p.xy+d.xy*((-.75-p.z)/d.z)-ringC(); float s=abs(length(q)-RR); c+=vec3(1.25,.92,.56)*ring*(2.9*smoothstep(.15,.03,s)+.5*exp(-s*3.)+1.5*exp(-abs(q.y)*9.)*exp(-abs(q.x)*.5)); }',
  ' c+=vec3(1.62,1.60,1.54)*smoothstep(.17,.07,abs(d.x+.60))*smoothstep(-.35,.05,d.y)*smoothstep(.86,.62,d.y)*smoothstep(-.05,.2,d.z)*(.35+.55*ring);',
  ' c+=vec3(.55,.56,.58)*smoothstep(.09,.03,abs(d.x-.78))*smoothstep(-.5,.1,d.y)*smoothstep(-.1,.2,d.z)*(.2+.7*ring);',
  ' c+=vec3(.52,.25,.09)*smoothstep(-.20,-.95,d.y)*.8; return c; }'].join('\n');
  var LAST=['vec4 fin(vec3 c,float a){ c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(h1(gl_FragCoord.xy+fract(t)*91.)-.5)*.018;',
  ' vec2 u=gl_FragCoord.xy/res; float e=mix(1.,smoothstep(1.,.90,u.y)*smoothstep(0.,.20,u.y),fade); c=mix(NIGHT,c,e);',
  ' if(zoom>0.) c=mix(c,NIGHT,smoothstep(.72,1.,zoom)); return vec4(mix(c,NIGHT,dim),a); }'].join('\n');
  var QUAD='in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }';
  // Light bent by a black hole, followed ray by ray ONCE when the page opens and kept in a small picture:
  // where each ray crosses the disc (twice) and which way it leaves. Afterwards the disc can turn for almost nothing.
  var LENS=['layout(location=0) out vec4 A; layout(location=1) out vec4 B;',
  'void main(){ vec2 p=(gl_FragCoord.xy/vec2(1024.,512.)-.5)*vec2(5.6,2.8); const float D=22., I=.125; vec3 o=vec3(0.,sin(I)*D,cos(I)*D), f=normalize(-o), r=vec3(1.,0.,0.), u=cross(r,f); vec3 d=normalize(f+(r*p.x+u*p.y)*.197);',
  ' vec3 x=o, v=d, h=cross(x,v); float h2=dot(h,h), hit=0.; vec2 a=vec2(0.), b=vec2(0.); float end=0.;',
  ' for(int i=0;i<420;i++){ float R2=dot(x,x), l=sqrt(R2); if(l<1.){ end=1.; break; } if(l>34.&&dot(x,v)>0.) break; float s=max(.012,.055*(l-.7)); vec3 k=-1.5*h2*x/(R2*R2*l); vec3 vm=v+k*s*.5, xm=x+v*s*.5; float lm=length(xm); vec3 km=-1.5*h2*xm/(lm*lm*lm*lm*lm); vec3 n=x+vm*s; v+=km*s;',
  '  if(x.y*n.y<0.){ vec3 q=mix(x,n,x.y/(x.y-n.y)); if(hit<.5) a=q.xz; else if(hit<1.5) b=q.xz; hit+=1.; } x=n; }',
  ' if(end<.5){ if(hit<.5) a=normalize(vec2(p.x,.01))*40.; if(hit<1.5) b=normalize(vec2(p.x,.01))*40.; } A=vec4(a,b); B=vec4(normalize(v),end); }'].join('\n');
  // the sky: stars, the black hole with its disc, planets for the open positions
  var SKY=['uniform sampler2D la,lb; out vec4 o;',
  'vec3 disc(vec2 q,out float al){ float r=length(q); al=0.; if(r<2.6||r>10.) return vec3(0.); float w=1.6/pow(r,1.2), n=0.; for(int k=0;k<2;k++){ float ph=fract(t*.05+float(k)*.5), a=w*(ph-.5)*22., c=cos(a), s=sin(a); vec2 m=mat2(c,-s,s,c)*q; float z=vn(m*.55+float(k)*17.); n+=(.55*vn(vec2(r*5.5+z*2.6,float(k)*7.+z))+.45*vn(m*1.7+z))*(1.-abs(ph*2.-1.)); }',
  ' float lit=smoothstep(arc*11.5,arc*11.5-3.,r)*ring; float body=smoothstep(2.6,3.3,r)*pow(smoothstep(10.,3.6,r),1.35); al=clamp(body*(.35+1.1*n),0.,1.)*mix(.30,1.,lit); float T=pow(3.1/r,1.15); vec3 c=mix(vec3(.72,.19,.028),vec3(1.35,.98,.58),clamp(T*1.7-.62,0.,1.)); float dop=1.-.32*q.x/r;',
  ' return c*body*(.05+2.0*n*n)*(.10+1.45*T*T)*dop*dop*lit*(1.+heat*.8)+vec3(.030,.021,.014)*body*(.3+n)*(1.-lit); }',
  'float stars(vec3 d){ vec2 g=vec2(atan(d.x,-d.z)*46.,d.y*46.), i=floor(g); float k=h1(i+3.1); if(k<.86) return 0.; vec2 c=.25+.5*vec2(h1(i+7.),h1(i+13.)); return smoothstep(.10+.09*k,.0,length(fract(g)-c))*pow((k-.86)/.14,3.)*(.75+.25*sin(t*(1.+k*2.)+k*90.)); }'].join('\n');
  var BACK=['uniform vec3 bead[8];','void main(){ vec2 p=(gl_FragCoord.xy-mid)/R; vec2 q=p-ringC(); float l=length(q); vec2 uv=q*1.10/vec2(5.6,2.8)+.5; vec3 c=vec3(.0032,.0027,.0023); vec3 dir=normalize(vec3(q*.197,-1.)); float in2=0.; vec3 dc=vec3(0.); float cap=0.;',
  ' if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ vec2 k=smoothstep(vec2(0.),vec2(.10),uv)*smoothstep(vec2(1.),vec2(.90),uv); in2=k.x*k.y; vec4 A=texture(la,uv), B=texture(lb,uv); float a1,a2; vec3 e1=disc(A.xy,a1), e2=disc(A.zw,a2); dc=(e1+e2*(1.-a1))*in2; cap=max(B.w,1.-(1.-a1)*(1.-a2))*in2; }',
  ' float veil=vn(p*.9+vec2(t*.006,3.))*vn(p*2.1-vec2(t*.008,0.)); c+=vec3(.030,.016,.008)*veil*(.4+.6*ring); c+=vec3(.90,.86,.78)*stars(dir)*1.1; dc*=mix(1.,smoothstep(.60,.67,l),smoothstep(.07,.16,abs(q.y))); c*=1.-cap; c+=dc;',
  // light that spills into the air: round the hole, along the disc, and over the horizon
  ' c+=vec3(.55,.24,.07)*(exp(-abs(l-.72)*5.5)*.10+exp(-abs(q.y)*13.)*exp(-abs(q.x)*.62)*.17+exp(-l*l*.55)*.045)*ring*arc*(1.+heat*.5)*(1.-.92*smoothstep(.62,.50,l)*step(0.,q.y+.06)); c+=vec3(.36,.15,.045)*exp(-abs(p.y-HZ)*3.2)*exp(-p.x*p.x*.09)*.26*(.18+.82*ring*arc);',
  ' for(int i=0;i<8;i++){ if(bead[i].z==0.) continue; vec2 g=q-bead[i].xy; float d=length(g); if(d>.6) continue; vec3 k=bead[i].z>0.?vec3(.20,.85,.42):vec3(1.,.25,.18); c+=k*exp(-d*13.)*.40; if(d>.080) continue; float m=smoothstep(.066+1.2/R,.066-1.2/R,d); vec3 n=vec3(g/.066,sqrt(max(0.,1.-dot(g,g)/.00436))); float day=max(0.,dot(n,normalize(vec3(-bead[i].xy,.55)))); vec3 b=k*(.07+1.1*day)*(.75+.5*vn(g*60.+float(i)*9.))+k*pow(1.-n.z,2.)*1.2; c=mix(c,b,m); }',
  // going in: space runs past the camera in lines of light
  ' if(zoom>0.){ float an=atan(p.y-.36,p.x)/6.2832+.5, s=floor(an*190.), sd=h1(vec2(s,3.)), lr=log(length(p-vec2(0.,.36))*R/res.y+.02); float st=fract(lr*.42*(.6+sd)-t*(1.2+sd*1.6)+sd*9.); float w=smoothstep(.5,.1,abs(fract(an*190.)-.5)); c=mix(c,mix(vec3(1.1,.52,.16),vec3(1.2,1.1,.95),step(.6,sd))*pow(st,5.)*w*step(.35,h1(vec2(s,8.)))*1.6*smoothstep(-3.6,-1.2,lr),smoothstep(.12,.55,zoom)); }',
  ' o=fin(c,1.); }'].join('\n');
  // the price as a dune: its crest is the real closing prices, oldest on the left, and the black hole stands where the price is now.
  // Beyond that point the ridge is dark: nobody knows that part yet.
  var RIDGE=['uniform float hs[64]; uniform float tip,act,tone,has;',
  'float cr(float u){ float f=clamp(u,0.,1.)*63.; int i=int(min(f,62.)); float k=f-float(i); float a=hs[max(i-1,0)],b=hs[i],c=hs[i+1],d=hs[min(i+2,63)]; float m=mix(b,c,k*k*(3.-2.*k)); return mix(m,.5*(2.*b+(c-a)*k+(2.*a-5.*b+4.*c-d)*k*k+(3.*b-a-3.*c+d)*k*k*k),.5); }',
  'float crest(float x){ float u=x/tip; float h=cr(u); float un=smoothstep(1.,1.22,u); h=mix(h,.16+.30*vn(vec2(x*4.,2.)),un); return .20+.36*h; }',
  'void main(){ vec2 uv=gl_FragCoord.xy/res; float H=res.y, y=uv.y, x=uv.x, e=2./res.x; float c0=crest(x), sl=(crest(x+.012)-crest(x-.012))*H/(.024*res.x); float on=.30+.70*ring; vec2 T=vec2(tip,.20+.36*hs[63]);',
  ' vec2 q=(uv-vec2(tip,T.y+.07))*vec2(res.x/H,1.)/.30; vec3 c=vec3(.0032,.0027,.0023); float cap=0.; vec3 dc=vec3(0.); vec2 w=q*1.10/vec2(5.6,2.8)+.5;',
  ' if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){ vec2 k=smoothstep(vec2(0.),vec2(.10),w)*smoothstep(vec2(1.),vec2(.90),w); vec4 A=texture(la,w), B=texture(lb,w); float a1,a2; vec3 e1=disc(A.xy,a1), e2=disc(A.zw,a2); dc=(e1+e2*(1.-a1))*k.x*k.y; cap=max(B.w,1.-(1.-a1)*(1.-a2))*k.x*k.y; }',
  ' c+=vec3(.9,.86,.78)*stars(normalize(vec3(q*.22,-1.))); float lq=length(q); dc*=mix(1.,smoothstep(.60,.67,lq),smoothstep(.07,.16,abs(q.y))); c*=1.-cap; c+=dc; c+=vec3(.55,.24,.07)*(exp(-abs(q.y)*7.)*exp(-abs(q.x)*.5)*.16+exp(-lq*lq*.35)*.06)*on;',
  // two far ridges in the haze
  ' for(int i=0;i<4;i++){ vec3 m=i==0?vec3(.09,.070,.80):i==1?vec3(.245,.050,.68):i==2?vec3(.52,.045,.62):vec3(.965,.055,.74); float W=m.y*min(1.,460./res.x*max(1.,res.y/260.))*(1.+1.3*exp(-max(0.,y-.24)*13.)), dx=abs(x-m.x)-W, slit=smoothstep(.10,.06,abs((x-m.x)/W+.12)); float k=smoothstep(e,-e,dx)*smoothstep(1.5/H,-1.5/H,y-m.z-.03*step(0.,x-m.x)); vec3 mc=vec3(.105,.056,.026)*(.75+.5*vn(vec2(x*90.,y*3.)))*(1.+.9*smoothstep(.1,-.9,(x-m.x)/W)); mc=mix(mc,vec3(.040,.022,.012),slit); c=mix(c,mix(mc,vec3(.120,.056,.022),exp(-max(0.,y-.26)*7.)*.9)*(.35+.65*on),k*.94); }',
  ' float a0=.19+.13*vn(vec2(x*3.1+t*.004,9.))+.05*vn(vec2(x*9.,4.)); float g0=exp(-abs(x-tip)*2.2); c=mix(c,vec3(.060,.027,.010)*(.25+1.5*g0)*on,smoothstep(-1.5/H,1.5/H,a0+.10-y)); c=mix(c,vec3(.032,.015,.006)*(.25+1.2*g0)*on,smoothstep(-1.5/H,1.5/H,a0+.02-y));',
  // the ridge itself, lit from where the price stands
  ' float d=(c0-y)*H; float hide=smoothstep(1.,1.14,x/tip); if(d>-1.5){ float dd=d/H; vec2 toL=(T+vec2(0.,.10)-uv)*vec2(res.x/H,1.); float ld=length(toL); vec2 n=normalize(vec2(-sl,1.)); float nl=max(0.,dot(n,toL/ld)*.75+.32); float rip=.5+.5*sin(dd*(120.-70.*smoothstep(0.,.3,dd))+vn(vec2(x*5.,dd*3.))*5.+vn(vec2(x*17.,dd*8.))*1.6+x*9.); float gr=.84+.32*h1(floor(gl_FragCoord.xy*.6));',
  '  float fall=1./(1.+ld*ld*1.5); vec3 s=vec3(.62,.335,.155)*gr*(nl*(.10+.62*fall)*exp(-dd*4.2)*(.70+.42*rip)+.012)*on; s+=vec3(1.05,.60,.25)*exp(-d/(H*.012))*(.16+1.15*fall)*nl*on; float run=x/tip-(1.-act)*1.15; s+=vec3(1.4,.85,.42)*exp(-d/(H*.010))*exp(-run*run*90.)*act*1.5; s*=1.-.86*hide; c=mix(c,s,smoothstep(-1.2,1.2,d)); }',
  // sand lifting off the crest
  ' float up=max(0.,-d/H); c+=vec3(.50,.25,.09)*vn(vec2(x*7.-t*.55,y*16.+t*.1))*vn(vec2(x*23.-t*1.3,y*34.))*exp(-up*17.)*smoothstep(0.,4.,-d)*.55*on*(1.-hide)*(1.+act*1.2);',
  // the traveller: white while there is no trade, green or red while there is one
  ' vec2 m=(uv-T-vec2(0.,.012))*vec2(res.x/H,1.); float md=length(m); vec3 col=mix(vec3(1.25,1.02,.74),tone>0.?vec3(.22,.95,.48):vec3(1.,.26,.18),has); c+=col*(exp(-md*30.)*.55+exp(-md*8.)*.05)*(1.+act*.9); c=mix(c,col*1.7,smoothstep(1.,-1.,(md-.017-.004*act)*H)); o=fin(c,1.); }'].join('\n');
  // the far picture is painted small and laid under the figure; the same small picture dresses the sand in front of its feet
  var COMP='uniform sampler2D bg; out vec4 o; void main(){ o=vec4(texture(bg,gl_FragCoord.xy/res).rgb,1.); }';
  // the desert: one sheet of points, close together near us and far apart at the horizon
  var SAND=['float dune(vec2 p){ vec2 w=p+vec2(vn(p*.19),vn(p*.21+7.))*3.4; float a=w.x*.20+w.y*.34, s=fract(a), k=s<.66?smoothstep(0.,.66,s):1.-smoothstep(.66,1.,s); float b=w.x*.52-w.y*.38+4., s2=fract(b), k2=s2<.7?smoothstep(0.,.7,s2):1.-smoothstep(.7,1.,s2); return k*(.45+.75*vn(p*.11+3.))+k2*.24*vn(p*.23)+.10*vn(p*.8); }',
  'float ground(vec2 q){ float d=F-q.y; float far=smoothstep(2.5,13.,d), open=smoothstep(.55,2.6,length(q*vec2(.75,1.))); return -.70+(dune(vec2(q.x,q.y-trav)+vec2(11.,0.))-.30)*mix(.34,1.45,far)*mix(.22,1.,open)+.085*(1.-open)*vn(q*4.2+5.)*smoothstep(-.9,.1,q.y)-.10*smoothstep(3.,1.2,d); }'].join('\n');
  var TERV=['in vec2 a; out vec3 P; void main(){ float d=1.05*exp(a.y*3.75); vec3 p=vec3(a.x*span*d/F,0.,F-d); p.y=ground(p.xz); P=p; vec4 c=cam(p); c.y+=HZ*R*2./res.y*c.w; gl_Position=c; }'].join('\n');
  var TERF=['in vec3 P; out vec4 o; void main(){ float d=F-P.z, e=.012+d*.006; vec2 q=P.xz; float h0=ground(q); vec3 n=normalize(vec3(h0-ground(q+vec2(e,0.)),e,h0-ground(q+vec2(0.,e))));',
  ' vec2 w=vec2(q.x,q.y-trav); float rp=(w.x*2.2+w.y*5.2+vn(w*1.3)*4.2)*4.4, near=smoothstep(9.,1.5,d); n=normalize(n+vec3(cos(rp)*.4,0.,cos(rp))*.13*near); vec3 v=normalize(P-vec3(0.,.55,F)); float nv=max(0.,-dot(n,v));',
  ' vec3 L=normalize(vec3(ringC().x*.5,.30,-1.)); float nl=max(0.,dot(n,L)), on=ring*arc; float grain=.86+.28*h1(floor(w*mix(210.,40.,smoothstep(1.,8.,d))));',
  ' vec3 sand=vec3(.62,.335,.155)*grain; vec3 c=sand*(nl*nl*1.5*on+.017+.030*max(0.,n.y)*(.5+.5*on)); c+=vec3(1.,.55,.22)*pow(1.-nv,5.)*nl*.55*on; c+=vec3(1.,.62,.28)*pow(max(0.,dot(reflect(v,n),L)),18.)*.16*on;',
  // the monument throws its shadow towards us, and the amber in it warms the sand at its foot
  ' float sh=smoothstep(.62+P.z*.16,.10,abs(P.x+P.z*.02))*smoothstep(-.25,.35,P.z); c*=1.-.72*sh*form; float ft=length(vec2(P.x,P.z*1.1)); c+=vec3(.95,.36,.05)*exp(-ft*2.6)*(.10+.09*(lvl+1.)+heat*.25)*form*(.4+.6*n.y);',
  // glitter, only where the light grazes
  ' float gl=h1(floor(w*95.)); c+=vec3(1.3,.72,.28)*step(.9965,gl)*(.35+.65*sin(t*2.+gl*4000.))*near*nl*2.2*on*(1.+heat*2.);',
  // wind lifts a thin veil of sand off the far crests
  ' float veil=vn(vec2(P.x*.55-t*.42,d*.8))*vn(vec2(P.x*1.7-t*.9,d*2.1+4.)); c+=vec3(.42,.20,.075)*veil*smoothstep(4.,12.,d)*.34*on; vec3 air=vec3(.115,.050,.017)*(.16+.84*on)*exp(-P.x*P.x/(d*d)*.9); c=mix(c,air,1.-exp(-max(0.,d-3.)*.052)); o=fin(c,1.); }'].join('\n');
  // the figure. Arms swim, the crown floats, and everything turns as one body
  var MOVE=['uniform float yaw,pitch,turn,agi; uniform vec3 pull,hit;',
  'vec3 deform(vec3 p,float crown){',
  ' if(crown>.5){ float a=turn+.10*sin(t*.55), c=cos(a), s=sin(a); p.y+=.012*sin(t*.9+.6); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }',
  ' float r=length(p.xy-vec2(0.,-.14)), w=smoothstep(.14,.95,r)*smoothstep(.0,-.18,p.y), a=atan(p.x,-(p.y+.14)), f=r*5.6-t*1.35+a*1.8;',
  ' p.x+=w*agi*.055*sin(f); p.y+=w*agi*.040*cos(f*.9+a); p.z+=w*(.30*cos(a*2.7)+agi*.12*sin(f*.85+a*2.)); p*=1.+.010*sin(t*1.15)*(1.-w);',
  // a finger near it: the arms bend towards it, the near ones most, and a tap runs through the whole body as a wave
  ' vec2 g=pull.xy-p.xy; float l=length(g)+.001; float k=w*pull.z*smoothstep(-.9,.7,dot(normalize(p.xy-vec2(0.,-.1)),normalize(pull.xy-vec2(0.,-.1)+.001)))/(.85+l*l*.45); vec2 to=pull.xy-vec2(0.,-.1); p.xy+=mix(to/(length(to)+.05)*.60,g,.34)*k; p.z+=k*.36; vec2 h=p.xy-hit.xy; float hd=length(h)+.05; p.xy+=h/hd*sin(hd*9.-hit.z*12.)*exp(-hit.z*2.4)*min(1.,hit.z*8.)*.05*(.22+w); return p; }',
  'vec3 place(vec3 p){ float c=cos(yaw), s=sin(yaw); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); c=cos(pitch); s=sin(pitch); p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); p.y+=.012*sin(t*.8); return p; }',
  'vec4 cam(vec3 p){ float w=1.-p.z/F; vec2 m=mid/res*2.-1.; return vec4(p.xy*R*2./res+m*w,-p.z*.2*w,w); }'].join('\n');
  var FIGV=['in vec4 a; in vec3 n; out vec3 P,N; out vec2 Q; out float th;',
  'void main(){ vec3 u=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), v=cross(n,u); vec3 p=deform(a.xyz,a.w), e1=deform(a.xyz+u*.01,a.w)-p, e2=deform(a.xyz+v*.01,a.w)-p; vec3 m=normalize(cross(e1,e2)); if(dot(cross(u,v),n)<0.) m=-m;',
  ' P=place(p); N=place(m)-place(vec3(0.)); Q=a.xy; th=abs(a.z)*2.; gl_Position=cam(P); }'].join('\n');
  var FIGF=['in vec3 P,N; in vec2 Q; in float th; out vec4 o;',
  'void main(){ float gn=vn(Q*26.)*.6+h1(floor(Q*150.))*.4, ed=1.; if(form<1.||zoom>.02){ float fm=form*1.45-.12-(Q.y*.5+.5)*.30-gn*.75+.52*step(1.,form); fm=min(fm,1.-gn-smoothstep(.02,.42,zoom)*1.1); if(fm<0.) discard; ed=smoothstep(0.,.09,fm); }\n vec3 n=normalize(N), v=normalize(P-vec3(0.,0.,F)); if(dot(n,v)>0.) n=normalize(n-v*dot(n,v)*1.02); float nv=max(0.,-dot(n,v)), fr=pow(1.-nv,5.); vec3 r=reflect(v,n);',
  // hand-worked bronze: the surface is never perfectly flat
  ' vec3 g=vec3(vn(Q*34.),vn(Q*34.+9.),vn(Q*34.+21.))-.5; vec3 r2=normalize(r+g*.10);',
  ' vec3 en=studio(P,r2)*.65+studio(P,normalize(r+g.zxy*.32))*.35; float key=max(0.,dot(n,normalize(vec3(-.55,.62,.56))));',
  ' vec3 F0=vec3(.50,.43,.35); vec3 metal=en*mix(F0,vec3(1.),fr)*1.15+F0*key*key*.085*(.3+.7*ring);',
  ' metal*=.60+.40*smoothstep(0.,.10,th); ',
  ' float lv=surf(P), dep=lv-P.y; vec3 c=metal;',
  // below the line the figure is glass with molten amber in it
  ' if(dep>-.03){ vec3 w=vec3(Q*3.2,0.); w.xy+=vec2(vn(Q*2.6+vec2(0.,-t*.22)),vn(Q*2.6+vec2(7.,-t*.30)))*1.8; float fl=vn(w.xy*1.4+vec2(0.,-t*.35)); fl=mix(fl,vn(w.xy*3.1-vec2(t*.1,t*.6)),.35);',
  '  float path=th*nv+.02; vec3 body=mix(vec3(1.05,.36,.034),vec3(.34,.050,.002),clamp(path*3.6+dep*.42,0.,1.)); body*=(.16+1.5*fl*fl)*(1.+heat*.7); float vein=1.-abs(vn(w.xy*1.9+vec2(3.,-t*.28))*2.-1.); body+=vec3(1.7,.74,.13)*(pow(vein,9.)*.85+pow(fl,6.)*1.8)*(.75+heat);',
  '  body+=vec3(1.3,.50,.07)*pow(1.-nv,2.4)*.42; body+=en*(.05+.95*fr)*.9+vec3(1.,.93,.8)*pow(max(0.,dot(r,normalize(vec3(-.52,.55,.66)))),46.)*1.1;',
  '  vec2 bu=vec2(Q.x*22.,Q.y*22.-t*1.6); vec2 bi=floor(bu); float br=h1(bi); if(br>.86){ float bd=length(fract(bu)-.5-.2*vec2(sin(t+br*40.),0.)); body+=vec3(1.4,.85,.35)*smoothstep(.20,.10,bd)*.7; }',
  '  float k=smoothstep(-.004,.004,dep); c=mix(metal,body,k); c+=vec3(1.9,1.05,.34)*exp(-abs(dep)*70.)*.95; }',
  ' else c+=vec3(.85,.34,.05)*exp(dep*5.)*max(0.,-n.y*.6+.5)*.22;',
  ' c+=vec3(2.2,.95,.24)*(1.-ed)*1.3; c=mix(c,vec3(.10,.050,.022)*(.3+.7*ring),smoothstep(-.62,-.86,P.y)*.75); o=fin(c,1.); }'].join('\n');
  // eyes: embers behind the lids. They blink, look at the finger and close when the bot is off
  var EYEV='in vec3 a; out vec2 U; uniform vec4 ei; void main(){ U=a.xy; vec3 p=place(deform(vec3(ei.x+a.x*ei.z,ei.y+a.y*ei.z,ei.w),0.)); gl_Position=cam(p); }';
  var EYEF=['in vec2 U; uniform float lid,glow,sx; uniform vec2 look; out vec4 o; void main(){ vec3 c;',
  ' if(glow>.5){ vec2 s=vec2(U.x*sx,U.y); float r2=dot(s*vec2(.75,1.),s*vec2(.75,1.)); float g=exp(-r2*7.)*(1.-smoothstep(.55,1.,length(U))); o=vec4(vec3(1.,.52,.12)*g*.34*lid*(1.-dim)*step(.9,form)*(1.-smoothstep(.02,.2,zoom)),0.); return; }',
  ' vec2 s=vec2(U.x*sx,U.y)-look*vec2(sx,1.)*.22; s=mat2(.80,.60,-.60,.80)*s; float d=length(s*vec2(.9,1.)); float sl=smoothstep(.10,.05,abs(s.x)*(1.+abs(s.y)*.9)); c=mix(vec3(2.6,1.25,.26),vec3(1.0,.22,.015),smoothstep(0.,.75,d)); c*=1.-.93*sl*smoothstep(.62,.45,abs(s.y)); c*=.9+.15*sin(t*2.3);',
  ' if(length(vec2(U.x*sx,U.y)*mat2(.80,.60,-.60,.80)*vec2(.98,1.25))>1.) discard; float open=smoothstep(-.02,.06,lid*.85-abs(s.y)); if(form<.9||zoom>.1) discard; c=mix(vec3(.010,.009,.006),c,open*lid); o=fin(c,1.); }'].join('\n');
  // sand in the air: it blows from left to right, sharp far away, soft and large close to the lens
  var DUV=['in vec4 i; uniform float burst; out float al; out float hu; void main(){ float k=i.z; vec3 p=vec3(fract(i.x+t*(.012+.030*k)*(.6+.8*i.w)+eye.x*.03*k+burst*.10*(i.w-.3))*2.-1.,0.,k*2.6-1.2); p.x*=span*(1.-p.z/F); p.y=-.95+pow(i.y,1.8)*2.5+.05*sin(t*(.5+i.w)+i.x*30.)-scr*.12*k+burst*.25*i.w; vec4 q=cam(p); gl_Position=vec4(q.xy,0.,q.w); float near=smoothstep(.72,1.,k); gl_PointSize=max(1.5,R*mix(.009+.009*i.w,.13*(.5+i.w),near)); al=mix(.50,.045,near)*(.5+.5*sin(t*(.5+i.w)+i.x*40.)); hu=i.w; }'].join('\n');
  var DUF='in float al,hu; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,.55,d); vec3 c=mix(vec3(.85,.72,.55),vec3(1.,.56,.20),step(.35,hu)); o=vec4(c*g*al*(1.-dim)*(.25+.75*ring)*(1.-smoothstep(.2,.6,zoom)),0.); }';

  // one spark per coin on Binance: green up, red down, larger = more traded
  var SPV='in vec4 a; in vec3 m; out vec3 K; void main(){ K=m; vec4 c=cam(a.xyz); gl_Position=c; gl_PointSize=max(3.,R*a.w/c.w); }';
  var SPF='in vec3 K; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float g=1.-d; o=vec4((K*(g*g*.42+smoothstep(.36,.20,d)*.95)+vec3(1.,.9,.75)*smoothstep(.20,.05,d)*.55)*(1.-dim)*(.2+.8*arc),0.); }';

  var cv=null, gl=null, dead=false, G={}, mesh=null, lost=0, wait=0;
  /* ---------- a phone may run out of picture memory ----------
     It then throws the picture away, or closes the whole page. So: never ask for more dots than needed, build the picture again when it was thrown away
     (smaller each time), and when the page was closed twice while it was opening, open with the light picture. */
  var FX=window.__cnFx=(function(){ var get=function(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, put=function(k,v){ try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,v); }catch(e){} };
    var n=+get('cn.boot')||0, big=function(){ return FX.light?9e5:matchMedia('(pointer:coarse)').matches?1.6e6:2.4e6; }, saved=get('cn.fx'), auto=n>=2, done=false, ok=function(){ if(!done){ done=true; put('cn.boot',null); } }; put('cn.boot',n+1); if(auto) put('cn.auto',Date.now());
    addEventListener('pagehide',ok); document.addEventListener('visibilitychange',function(){ if(document.hidden) ok(); }); setTimeout(ok,12000);
    var a=+get('cn.auto')||0; if(!auto&&a&&Date.now()-a<3*864e5) auto=true;
    return {light:saved?saved==='light':auto,off:n>=5,budget:0,set:function(v){ saved=v; put('cn.fx',v); put('cn.auto',null); FX.light=v==='light'; FX.budget=big(); dispatchEvent(new Event('cn:fx')); },
      // the phone could not hold the picture: the light one from now on, and for three days unless the person chose the full one
      weak:function(){ if(saved!=='full') put('cn.auto',Date.now()); FX.light=true; FX.budget=Math.min(FX.budget,9e5); }, big:big,
      // what went wrong with the pictures on this device, newest last; onboard.js keeps a copy in the owner's own account
      log:function(k,d){ var l; try{ l=JSON.parse(get('cn.log')||'[]'); }catch(e){ l=[]; } l.push({t:Date.now(),k:k,d:d}); put('cn.log',JSON.stringify(l.slice(-25))); dispatchEvent(new Event('cn:log')); },
      // how sharp a picture of w by h may be
      dpr:function(w,h,max){ return Math.max(.6,Math.min(max,FX.light?1.1:9,Math.sqrt(FX.budget/Math.max(1,w*h)))); }}; })(); FX.budget=FX.big(); if(+(function(){ try{ return localStorage.getItem('cn.boot'); }catch(e){ return 0; } })()>1) FX.log('closed','the last opening ended within 12 seconds');
  function canvas(){ cv=document.createElement('canvas'); cv.className='cn-orb'; cv.setAttribute('aria-hidden','true');
    cv.addEventListener('webglcontextlost',function(e){ if(e.target!==cv) return; e.preventDefault(); gone('lost'); });
    cv.addEventListener('webglcontextrestored',function(e){ if(e.target===cv&&lost<4) build(); }); }
  /* Whatever goes wrong, the screen keeps a picture: the last one drawn there, or the painted one from /art. The living picture fades back in over it.
     A phone that throws the picture away while the app is open gets the light picture from then on, and after the fourth time the still one stays. */
  var veil=null, snaps={}, shownAt=0, slow=0, AGAIN=[600,2500,8000];
  function key(){ return S.mode+'|'+(S.host?S.host.className.split(' ')[0]+'|'+(S.host.clientWidth/Math.max(1,S.host.clientHeight)).toFixed(1):''); }
  function hold(){ var h=S.host, k=key(), c=snaps[k]; if(!h) return; if(veil&&veil.parentNode===h&&veil.k===k){ veil.classList.remove('off'); return; } drop();
    if(!c){ c=new Image(); c.alt=''; c.onerror=function(){ if(c===veil){ document.documentElement.classList.add('cn-flat'); still(); } }; c.src='/art/'+(S.mode||'home')+'.webp'; } c.k=k; c.className='cn-snap'; c.setAttribute('aria-hidden','true'); veil=c; if(cv.parentNode===h) cv.after(c); else h.insertBefore(c,h.firstChild); document.documentElement.classList.toggle('cn-hold',!snaps[k]); }
  function drop(){ if(veil){ veil.remove(); veil=null; } document.documentElement.classList.remove('cn-hold'); }
  function lift(){ var c=veil; if(!c||c.classList.contains('off')) return; c.classList.add('off'); document.documentElement.classList.remove('cn-hold'); setTimeout(function(){ if(veil===c&&c.classList.contains('off')) drop(); },450); }
  // a small copy in ordinary memory, once per screen, when the picture stands still
  function snap(){ var k=key(); if(snaps[k]||!S.W) return; var w=Math.min(420,S.W), c=document.createElement('canvas'), x; c.width=w; c.height=Math.round(w*S.H/S.W); x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(cv,0,0,c.width,c.height); snaps[k]=c; }
  function gone(why){ var bg=document.hidden||performance.now()-shownAt<2500; dead=true; run(); hold(); FX.log(why,(S.mode||'home')+(bg?' background':'')); clearTimeout(wait); if(!bg||why!=='lost'){ lost++; FX.weak(); } if(!document.hidden) retry(); }
  function retry(){ clearTimeout(wait); if(lost<4) wait=setTimeout(again,AGAIN[Math.max(0,lost-1)]); }
  // not given back by the browser: try with a new canvas once the page is looked at
  function again(){ if(!dead||document.hidden||lost>3) return; var old=cv; canvas(); if(old.parentNode) old.parentNode.replaceChild(cv,old); build(); }
  function build(){ clearTimeout(wait); try{ G={}; S.W=0; S.fresh=0; gl=null; setup(); dead=false; document.documentElement.classList.remove('cn-flat'); document.querySelectorAll('.cn-still').forEach(function(x){ x.remove(); }); size(); run(); return true; }catch(e){ flat(e); return false; } }
  function flat(e){ if(window.console) console.warn('orb',e.message); gone(String(e.message||e).slice(0,140)); }
  function still(){ var host=S.host, pic=document.querySelector('.ilogo svg'); if(!host||!pic||host.querySelector('.cn-still')) return; pic=pic.cloneNode(true); pic.setAttribute('class','cn-still'); pic.setAttribute('aria-hidden','true'); host.insertBefore(pic,host.firstChild); }
  canvas();
  var S={host:null,shape:null,on:false,raf:0,last:0,t:Math.random()*40,W:0,H:0,dpr:1,sharp:1,skip:0,hot:0,fade:1,
    lvl:-1.1,lvlTo:-1.1,ring:0,ringTo:1,arc:0,arcTo:1,amp:.05,tx:0,ty:0,vx:0,vy:0,gx:0,ex:0,ey:0,exTo:0,eyTo:0,zoom:0,zoomTo:0,dim:1,dimTo:0,beads:[],
    scr:0,scrTo:0,fly:0,agi:1,heat:0,mode:'',q:.66,k:1,fresh:0,act:0,tone:0,has:0,h:new Float32Array(64),hTo:new Float32Array(64),burst:0,bv:0,form:0,formTo:1,trav:0,travTo:0,turn:0,turnTo:0,body:0,bodyTo:0,blink:3,lid:0,px:0,py:-1,pz:0,pxTo:0,pyTo:-1,pzTo:0,hx:0,hy:0,ha:9,near:null};

  /* ---------- casting the mark: outline -> smooth relief -> closed 3D body ---------- */
  function cast(){
    var W=256,H=344,K=3,c=document.createElement('canvas'),g; c.width=W*K; c.height=H*K; g=c.getContext('2d',{willReadFrequently:true});
    var s=H*K/4500; g.setTransform(s,0,0,-s,W*K/2-1629*s,H*K/2+2206*s); g.fillStyle='#fff'; document.querySelectorAll('.ilogo path').forEach(function(p){ g.fill(new Path2D(p.getAttribute('d'))); });
    var px=g.getImageData(0,0,W*K,H*K).data, m=new Float32Array(W*H), M=new Float32Array(W*H), x,y,k,i;
    for(y=0;y<H*K;y++) for(x=0;x<W*K;x++) m[(y/K|0)*W+(x/K|0)]+=px[(y*W*K+x)*4+3]/255/K/K;
    for(y=1;y<H-1;y++) for(x=1;x<W-1;x++){ i=y*W+x; M[i]=(m[i]*4+(m[i-1]+m[i+1]+m[i-W]+m[i+W])*2+m[i-W-1]+m[i-W+1]+m[i+W-1]+m[i+W+1])/16; }
    // which piece is it: rings and towers float on their own, the rest is the body
    var part=new Int8Array(W*H).fill(-1), D=[1,-1,W,-W];
    for(i=0;i<W*H;i++) if(M[i]>.5&&part[i]<0){ var st=[i],all=[],low=0; part[i]=0; while(st.length){ k=st.pop(); all.push(k); low=Math.max(low,k/W|0); D.forEach(function(d){ if(M[k+d]>.5&&part[k+d]<0){ part[k+d]=0; st.push(k+d); } }); } if(low<H*.64) all.forEach(function(q){ part[q]=1; }); }
    // solve a soap film over the outline; its square root gives round arms and a domed head
    var ins=[], th=new Float32Array(W*H*4), h=new Float32Array(W*H);
    for(i=0;i<W*H;i++) if(M[i]>.5){ ins.push(i); for(k=0;k<4;k++){ var o=M[i+D[k]]; th[i*4+k]=o>.5?1:Math.max(.12,(M[i]-.5)/(M[i]-o)); } }
    for(var it=0;it<230;it++) for(var n=0;n<ins.length;n++){ i=ins[n]; var sum=1,q=0; for(k=0;k<4;k++){ var w=1/th[i*4+k]; q+=w; sum+=w*h[i+D[k]]; } h[i]+=1.88*(sum/q-h[i]); if(h[i]<0) h[i]=0; }
    var U=2/H*(4500/4233)*1.0, B=2.3, V=[], I=[], id={}, X=function(x){ return (x+.5-W/2)*U; }, Y=function(y){ return (H/2-y-.5)*U; };
    var grad=function(i){ return [(h[i+1]-h[i-1])/(th[i*4]+th[i*4+1]),-(h[i+W]-h[i-W])/(th[i*4+2]+th[i*4+3])]; };
    var vert=function(i,side){ var key=i*2+side; if(id[key]!=null) return id[key]; var z=Math.sqrt(B*h[i]), g=grad(i), a=-B*g[0]/2, b=-B*g[1]/2, l=Math.hypot(a,b,z)||1, sg=side?-1:1; V.push(X(i%W),Y(i/W|0),z*U*sg,part[i],a/l,b/l,z/l*sg); return id[key]=V.length/7-1; };
    var edge=function(a,b){ if(M[a]<=.5){ var q=a; a=b; b=q; } var key='e'+a+'_'+b; if(id[key]!=null) return id[key]; var f=(M[a]-.5)/(M[a]-M[b]), g=grad(a), l=Math.hypot(g[0],g[1])||1, ax=a%W, ay=a/W|0; V.push(X(ax+(b%W-ax)*f),Y(ay+((b/W|0)-ay)*f),0,part[a],-g[0]/l,-g[1]/l,0); return id[key]=V.length/7-1; };
    for(y=0;y<H-1;y++) for(x=0;x<W-1;x++){ i=y*W+x; var cs=[i,i+W,i+W+1,i+1], cnt=0; cs.forEach(function(c){ if(M[c]>.5) cnt++; }); if(!cnt) continue;
      for(var side=0;side<2;side++){ var poly=[]; for(k=0;k<4;k++){ var a=cs[k], b=cs[(k+1)%4]; if(M[a]>.5) poly.push(vert(a,side)); if((M[a]>.5)!==(M[b]>.5)) poly.push(edge(a,b)); } for(k=1;k<poly.length-1;k++) side?I.push(poly[0],poly[k+1],poly[k]):I.push(poly[0],poly[k],poly[k+1]); } }
    return {v:new Float32Array(V),i:new Uint32Array(I)};
  }

  /* ---------- plumbing ---------- */
  // every shader is handed over first and only asked for when it is needed, so the phone can prepare them side by side while the page goes on
  var LOC={a:0,i:0,n:1,m:2};
  function sh(k,src){ var s=gl.createShader(k); gl.shaderSource(s,HEAD+src); gl.compileShader(s); return s; }
  function prog(vs,fs){ var P=gl.createProgram(), a=sh(gl.VERTEX_SHADER,vs), b=sh(gl.FRAGMENT_SHADER,fs), u=null; gl.attachShader(P,a); gl.attachShader(P,b); for(var k in LOC) if(new RegExp('\\bin (vec|float)[^;]*\\b'+k+'\\b[^;]*;').test(vs)) gl.bindAttribLocation(P,LOC[k],k); gl.linkProgram(P);
    return {p:P,get u(){ if(u) return u; if(!gl.getProgramParameter(P,gl.LINK_STATUS)){ if(gl.isContextLost()) return {}; throw new Error('link '+(gl.getProgramInfoLog(P)||'')+(gl.getShaderInfoLog(a)||'')+(gl.getShaderInfoLog(b)||'')); }
      u={}; var n=gl.getProgramParameter(P,gl.ACTIVE_UNIFORMS); for(var i=0;i<n;i++){ var nm=gl.getActiveUniform(P,i).name.replace('[0]',''); u[nm]=gl.getUniformLocation(P,nm); } return u; }}; }
  function vao(P,list,idx){ var a=gl.createVertexArray(); gl.bindVertexArray(a); list.forEach(function(b){ gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,b.data,gl.STATIC_DRAW); b.at.forEach(function(q){ var l=LOC[q[0]]; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,q[1],gl.FLOAT,false,b.stride*4,q[2]*4); }); }); if(idx){ gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW); } gl.bindVertexArray(null); return a; }
  function lens(f){
    var P=G.lens, V=vao(P,[{data:f,stride:2,at:[['a',2,0]]}]), fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    [0,1].forEach(function(k){ gl.activeTexture(gl.TEXTURE0+k); gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,1024,512); [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(w){ gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE); }); [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(w){ gl.texParameteri(gl.TEXTURE_2D,w,gl.LINEAR); }); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+k,gl.TEXTURE_2D,gl.getParameter(gl.TEXTURE_BINDING_2D),0); });
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('float picture');
    gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]); gl.viewport(0,0,1024,512); gl.useProgram(P.p); gl.bindVertexArray(V); gl.disable(gl.DEPTH_TEST);
    // in strips: a phone stops a picture chip that is busy with one job for too long
    gl.enable(gl.SCISSOR_TEST); for(var y=0;y<512;y+=32){ gl.scissor(0,y,1024,32); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.flush(); } gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.deleteFramebuffer(fb); G.lit=true;
  }
  function setup(){
    gl=cv.getContext('webgl2',{alpha:false,antialias:!FX.light,depth:true,powerPreference:'default'}); if(!gl||gl.isContextLost()) throw new Error('no webgl2');
    if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float pictures');
    var rnd=(function(s){ return function(){ s=(s*16807)%2147483647; return s/2147483647; }; })(77), i, f=new Float32Array([-1,-1,1,-1,-1,1,1,1]), m=mesh||(mesh=cast());
    G.f=f; G.lens=prog(QUAD,LENS); G.back=prog(QUAD,COMMON+LAST+SKY+BACK); G.backV=vao(G.back,[{data:f,stride:2,at:[['a',2,0]]}]);
    G.rid=prog(QUAD,COMMON+LAST+SKY+RIDGE); G.ridV=vao(G.rid,[{data:f,stride:2,at:[['a',2,0]]}]); G.cmp=prog(QUAD,COMMON+COMP); G.cmpV=vao(G.cmp,[{data:f,stride:2,at:[['a',2,0]]}]);
    G.fig=prog(COMMON+MOVE+FIGV,COMMON+LAST+FIGF); G.figV=vao(G.fig,[{data:m.v,stride:7,at:[['a',4,0],['n',3,4]]}],m.i); G.figN=m.i.length;
    G.eye=prog(COMMON+MOVE+EYEV,COMMON+LAST+EYEF); G.eyeV=vao(G.eye,[{data:new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),stride:3,at:[['a',3,0]]}]);
    var gx=120,gy=270,tv=[],ti=[],y,x; for(y=0;y<=gy;y++) for(x=0;x<=gx;x++) tv.push(x/gx*2-1,y/gy); for(y=0;y<gy;y++) for(x=0;x<gx;x++){ i=y*(gx+1)+x; ti.push(i,i+1,i+gx+1,i+1,i+gx+2,i+gx+1); }
    G.ter=prog(COMMON+MOVE+SAND+TERV,COMMON+LAST+SAND+TERF); G.terV=vao(G.ter,[{data:new Float32Array(tv),stride:2,at:[['a',2,0]]}],new Uint32Array(ti)); G.terN=ti.length; G.near=prog(COMMON+MOVE+SAND+TERV,COMMON+COMP); G.nearV=vao(G.near,[{data:new Float32Array(tv),stride:2,at:[['a',2,0]]}],new Uint32Array(ti)); G.nearN=Math.round(gy*.47)*gx*6;
    G.w=window.__cnWorlds({S:S,gl:function(){ return gl; },prog:prog,vao:vao,use:use,COMMON:COMMON+'\n',LAST:LAST+'\n',SKY:SKY+'\n',SAND:SAND+'\n',DUNE:SAND.slice(0,SAND.indexOf('float ground'))+'\n',QUAD:QUAD}); G.gate=G.w.gateSetup(MOVE+'\n'); G.man=G.w.manSetup(MOVE+'\n');
    var du=[]; for(i=0;i<110;i++) du.push(rnd(),rnd(),i<102?rnd()*.7:.75+rnd()*.25,rnd()); G.du=prog(COMMON+MOVE+DUV,COMMON+DUF); G.duV=vao(G.du,[{data:new Float32Array(du),stride:4,at:[['i',4,0]]}]); G.sp=null;
  }
  /* ---------- the sparks ---------- */
  var P={n:0,max:160,buf:new Float32Array(160*7),k:[]};
  function sparks(l){ P.n=Math.min(P.max,l.length); for(var i=0;i<P.n;i++){ var c=l[i], k=P.k[i]||(P.k[i]={x:0,y:0,vx:0,vy:0,a:i*2.39996,s:((i*7919)%997)/997}); k.up=Math.max(-1,Math.min(1,c.ch/.10)); k.v=Math.max(0,Math.min(1,(Math.log10(c.v)-6)/3.6)); } }
  function swim(dt){ var hw=S.W/2/((S.sp?S.sp.r:100)*S.dpr), sx=Math.min(1,hw/1.75), yaw=-S.ex*.95+S.scr*.5, cy=Math.cos(yaw), sy=Math.sin(yaw), t=S.t, near=null, best=1e9, B=P.buf, on=S.pz>.8;
    for(var i=0;i<P.n;i++){ var k=P.k[i], q=.95+1.05*Math.sqrt(k.s)+.10*Math.sin(t*.4+i), a=k.a+t*.16/q, z=q*Math.sin(a)*.85, x=q*Math.cos(a)*sx, y=.12+Math.sin(a+i*.7)*.30+(((i*31)%17)/17-.42)*1.5+.09*Math.sin(t*.8+i*1.7)+.06*Math.sin(x*4.+t*.6);
      var X=x*cy+z*sy, Z=-x*sy+z*cy, w=1-Z/4.6, px=(X+k.x)/w, py=(y+k.y)/w, dx=S.px-px, dy=S.py-py, d=Math.hypot(dx,dy)+.05;
      // they gather round a finger and circle it; let go, they swim back to their own path
      var f=on?Math.min(9,2.6/(d*d+.12))*S.pz:0; k.vx+=(dx/d*f*Math.min(1,(d-.16)*5)-dy/d*f*.55-k.x*5)*dt; k.vy+=(dy/d*f*Math.min(1,(d-.16)*5)+dx/d*f*.55-k.y*5)*dt; var fr=Math.exp(-2.6*dt); k.vx*=fr; k.vy*=fr; k.x+=k.vx*dt; k.y+=k.vy*dt;
      if(on&&d<best&&d<.55){ best=d; near=[i,px,py]; }
      var j=i*7, u=Math.abs(k.up), g=.30+.70*u; B[j]=X+k.x; B[j+1]=y+k.y; B[j+2]=Z; B[j+3]=.050+.085*k.v+.02*Math.sin(t*2+i*3); B[j+4]=k.up>=0?.55-.37*u:1.05*g+.2; B[j+5]=k.up>=0?.42+.50*u:.42-.18*u; B[j+6]=k.up>=0?.26+.12*u:.24-.06*u; }
    // the one closest to the finger lights up and tells its name
    S.near=null; if(near){ var n=near[0]*7; B[n+3]*=2.1; B[n+4]*=1.5; B[n+5]*=1.5; B[n+6]*=1.5; var D=S.sp.r*(S.z||1); S.near=[near[0],S.sp.x*S.W/S.dpr+near[1]*D,S.sp.y*S.H/S.dpr-near[2]*D]; } }
  function glow(){ if(!P.n) return; if(!G.sp){ G.sp=prog(COMMON+MOVE+SPV,COMMON+SPF); G.spB=gl.createBuffer(); G.spV=gl.createVertexArray(); gl.bindVertexArray(G.spV); gl.bindBuffer(gl.ARRAY_BUFFER,G.spB); gl.bufferData(gl.ARRAY_BUFFER,P.buf.byteLength,gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(LOC.a); gl.vertexAttribPointer(LOC.a,4,gl.FLOAT,false,28,0); gl.enableVertexAttribArray(LOC.m); gl.vertexAttribPointer(LOC.m,3,gl.FLOAT,false,28,16); }
    use(G.sp); gl.bindVertexArray(G.spV); gl.bindBuffer(gl.ARRAY_BUFFER,G.spB); gl.bufferSubData(gl.ARRAY_BUFFER,0,P.buf.subarray(0,P.n*7)); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.drawArrays(gl.POINTS,0,P.n); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); }
  function small(){ var w=Math.max(2,Math.round(S.W*S.q)), h=Math.max(2,Math.round(S.H*S.q)); if(G.sw===w&&G.sh===h) return;
    ['smF','smR'].forEach(function(k){ if(G[k]) gl.deleteFramebuffer(G[k]); }); ['smC','smD'].forEach(function(k){ if(G[k]) gl.deleteRenderbuffer(G[k]); }); if(G.smT) gl.deleteTexture(G.smT);
    G.sw=w; G.sh=h; G.smF=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,G.smF); G.smC=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,G.smC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,FX.light?2:4,gl.RGBA8,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,G.smC);
    G.smD=gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,G.smD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,FX.light?2:4,gl.DEPTH_COMPONENT24,w,h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,G.smD);
    G.smR=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,G.smR); G.smT=gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,G.smT); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h); [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T].forEach(function(p){ gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE); }); [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER].forEach(function(p){ gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR); }); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,G.smT,0); gl.bindFramebuffer(gl.FRAMEBUFFER,null); S.fresh=0; }
  function size(){ if(!S.host||!gl) return; var w=S.host.clientWidth, h=S.host.clientHeight; if(!w||!h) return; S.dpr=FX.dpr(w,h,S.sharp); var W=Math.round(w*S.dpr), H=Math.round(h*S.dpr); if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; } S.W=W; S.H=H; }
  function damp(a,b,k,dt){ return a+(b-a)*(1-Math.exp(-k*dt)); }
  function step(dt){
    S.t+=dt; S.lvl=damp(S.lvl,S.lvlTo,1.6,dt); S.ring=damp(S.ring,S.ringTo,3,dt); S.arc=damp(S.arc,S.arcTo,2.4,dt); S.dim=damp(S.dim,S.dimTo,2.6,dt); S.zoom=damp(S.zoom,S.zoomTo,5,dt); S.scr=damp(S.scr,S.scrTo,7,dt); S.form=S.formTo>S.form?Math.min(S.formTo,S.form+dt*.75):S.formTo; S.trav=damp(S.trav,S.travTo,1.1,dt);
    var ax=-(S.tx-S.gx)*46-S.vx*2.1, ay=-S.ty*46-S.vy*2.1; S.vx+=ax*dt; S.vy+=ay*dt; S.tx+=S.vx*dt; S.ty+=S.vy*dt; S.tx=Math.max(-.5,Math.min(.5,S.tx)); S.ty=Math.max(-.4,Math.min(.4,S.ty));
    S.amp=damp(S.amp,.004,1.1,dt); S.ex=damp(S.ex,S.exTo,3.4,dt); S.ey=damp(S.ey,S.eyTo,3.4,dt); S.agi=damp(S.agi,.35+.65*S.ringTo,.8,dt); S.heat=damp(S.heat,0,.9,dt);
    S.bv+=(-S.burst*9-S.bv*3.2)*dt; S.burst=Math.max(0,S.burst+S.bv*dt); S.turn=damp(S.turn,S.turnTo,1.7,dt); S.body=damp(S.body,S.bodyTo,2.1,dt);
    if(S.mode==='ridge'){ S.act=damp(S.act,0,1.5,dt); for(var j=0;j<64;j++) S.h[j]=damp(S.h[j],S.hTo[j],2.6+j*.07,dt); }
    S.fly=damp(S.fly,0,1.5,dt); S.px=damp(S.px,S.pxTo,4.5,dt); S.py=damp(S.py,S.pyTo,4.5,dt); S.pz=damp(S.pz,S.mode==='swarm'?S.pzTo:0,3.6,dt); S.ha=Math.min(9,S.ha+dt); if(S.mode==='swarm') swim(dt);
    S.blink-=dt; if(S.blink<-.16) S.blink=2.2+Math.random()*4.5; var shut=S.blink<0?Math.abs(S.blink+.08)/.08:1; S.lid=S.ring*Math.min(1,shut);
  }
  function use(P){ var u=P.u, sp=S.sp, z=S.z, k=S.k, W=S.W*k, H=S.H*k, D=S.dpr*k; gl.useProgram(P.p); gl.uniform2f(u.res,W,H); gl.uniform2f(u.mid,sp.x*W,(1-sp.y)*H-(z-1)*.30*sp.r*D); gl.uniform1f(u.R,sp.r*D*z); gl.uniform1f(u.t,S.t); gl.uniform1f(u.lvl,S.lvl); gl.uniform1f(u.amp,S.amp); gl.uniform1f(u.ring,S.ring); gl.uniform1f(u.arc,S.arc); gl.uniform1f(u.zoom,S.zoom); gl.uniform1f(u.dim,S.dim); gl.uniform1f(u.scr,S.scr); gl.uniform1f(u.fade,S.fade); gl.uniform2f(u.tilt,S.tx,S.ty); gl.uniform2f(u.eye,S.ex,S.ey);
    gl.uniform1f(u.yaw,S.body-S.ex*.95+.17*Math.sin(S.t*.33)+S.scr*.85); gl.uniform1f(u.pitch,S.ey*.42+.035*Math.sin(S.t*.41)+S.scr*.16); gl.uniform1f(u.turn,S.turn); gl.uniform1f(u.agi,S.agi); gl.uniform1f(u.form,S.form); gl.uniform1f(u.heat,S.heat); gl.uniform1f(u.burst,S.burst); if(u.pull){ gl.uniform3f(u.pull,S.px/Math.max(.6,Math.cos(S.ex*.95)),S.py,S.pz); gl.uniform3f(u.hit,S.hx,S.hy,S.ha); } gl.uniform1f(u.trav,S.trav+S.t*.012-S.scr*1.2-S.zoom*3.); gl.uniform1f(u.span,S.W/(sp.r*S.dpr*Math.max(1,z*.6))*1.15+.6); return u; }
  function draw(){
    if(!S.W) size(); if(!S.W||!gl) return; if(!G.lit) lens(G.f); S.sp=S.shape?S.shape(S.W/S.dpr,S.H/S.dpr):{x:.5,y:.5,r:Math.min(S.W,S.H)/S.dpr*.4}; S.z=(1+Math.pow(S.zoom,2.2)*9)*(1+S.scr*.22); var u,i;
    if(S.mode==='fort'||S.mode==='orbit'){ S.z=1; var at=G.w[S.mode](); if(S.names) S.names(at); return; }
    if(S.mode==='ridge'){ gl.viewport(0,0,S.W,S.H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); u=use(G.rid); gl.uniform1fv(u.hs,S.h); gl.uniform1f(u.tip,S.sp.x); gl.uniform1f(u.act,S.act); gl.uniform1f(u.tone,S.tone); gl.uniform1f(u.has,S.has); gl.uniform1i(u.la,0); gl.uniform1i(u.lb,1); gl.bindVertexArray(G.ridV); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); gl.bindVertexArray(null); return; }
    small(); gl.depthMask(true);
    // while nothing much moves the far picture is good for two frames, so the figure itself can move at full speed
    if(S.fresh<1||busy()){ S.fresh=2; S.k=S.q; gl.bindFramebuffer(gl.FRAMEBUFFER,G.smF); gl.viewport(0,0,G.sw,G.sh); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      u=use(G.back); var b=new Float32Array(24); S.beads.slice(0,8).forEach(function(s,i){ var a=.74+i*.22+S.t*.002, q=.90+.05*(i%2); b[i*3]=Math.cos(a)*q; b[i*3+1]=Math.sin(a)*q; b[i*3+2]=s; }); gl.uniform3fv(u.bead,b); gl.uniform1i(u.la,0); gl.uniform1i(u.lb,1); gl.bindVertexArray(G.backV); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      if(S.zoom<.5){ gl.enable(gl.DEPTH_TEST); u=use(G.gate); var hw=S.W/2/(S.sp.r*S.dpr), gp=Math.max(1.42,Math.min(2.1,hw*1.30)), op=S.arc*S.arc*(3-2*S.arc); gl.uniform1f(u.gap,gp*(.10+.90*op)+S.zoom*1.5); gl.bindVertexArray(G.gate.v); gl.drawArrays(gl.TRIANGLES,0,G.gate.n); use(G.ter); gl.bindVertexArray(G.terV); gl.drawElements(gl.TRIANGLES,G.terN,gl.UNSIGNED_INT,0); }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,G.smF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,G.smR); gl.blitFramebuffer(0,0,G.sw,G.sh,0,0,G.sw,G.sh,gl.COLOR_BUFFER_BIT,gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER,G.smF); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]); gl.bindFramebuffer(gl.FRAMEBUFFER,null); S.k=1; }
    S.fresh--; gl.viewport(0,0,S.W,S.H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); u=use(G.cmp); gl.uniform1i(u.bg,2); gl.bindVertexArray(G.cmpV); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.DEPTH_TEST);
    u=use(G.fig); gl.bindVertexArray(G.figV); gl.drawElements(gl.TRIANGLES,G.figN,gl.UNSIGNED_INT,0);
    if(S.zoom<.5){ u=use(G.near); gl.uniform1i(u.bg,2); gl.bindVertexArray(G.nearV); gl.drawElements(gl.TRIANGLES,G.nearN,gl.UNSIGNED_INT,0); }
    if(S.zoom<.04&&S.form>=1){ u=use(G.man); gl.uniform4f(u.man,-.86+.05*Math.sin(S.t*.05),.135,.55-((S.t*.004)%1)*.9,1); gl.bindVertexArray(G.man.v); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
    for(var pass=0;pass<2;pass++){ if(pass){ gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.DEPTH_TEST); if(Math.cos(S.body-S.ex*.95+S.scr*.85)<.2) break; } u=use(G.eye); gl.bindVertexArray(G.eyeV); gl.uniform1f(u.glow,pass); gl.uniform1f(u.lid,S.lid); gl.uniform2f(u.look,-S.ex*2,-S.ey*2);
      for(i=-1;i<2;i+=2){ gl.uniform4f(u.ei,i*.165,.035,pass?.24:.092,pass?.12:.004); gl.uniform1f(u.sx,i); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); } }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.DEPTH_TEST); if(S.mode==='swarm') glow(); use(G.du); gl.bindVertexArray(G.duV); gl.drawArrays(gl.POINTS,0,110); gl.bindVertexArray(null); if(S.names&&S.mode==='swarm') S.names(S);
  }
  /* ---------- the other pictures, prepared ahead ----------
     The first look at Chart, Bot or Analysis made the phone build that picture while the screen was still sliding in. Now each one is built once in the
     background while the home screen stands still, and drawn once into a corner that the home picture covers in the same frame. Not in the light picture. */
  var WARM=['ridge','fort','orbit'];
  function warm(){ if(!WARM.length||warm.t) return; warm.t=setTimeout(function(){ warm.t=0; if(FX.light||lost||RM.matches){ WARM=[]; return; } if(!S.on||dead||!G.lit||busy()||S.mode||S.pz>.01||document.querySelector('html.cn-swap,dialog[open]')){ warm(); return; }
      var m=WARM[0], ext=gl.getExtension('KHR_parallel_shader_compile'); try{ if(m!=='ridge') G.w.prep[m](); }catch(e){ WARM=[]; return; }
      var l=m==='ridge'?[G.rid]:G.w.list[m](); if(ext&&l.some(function(P){ return !gl.getProgramParameter(P.p,ext.COMPLETION_STATUS_KHR); })){ warm(); return; } warm.go=WARM.shift(); warm(); },700); }
  function corner(m){ var k={W:S.W,H:S.H,mode:S.mode,shape:S.shape,names:S.names,planets:S.planets,scr:S.scr}; S.W=S.H=24; S.mode=m; S.names=null; S.shape=function(){ return {x:.5,y:.5,r:10}; }; if(!S.planets) S.planets=[]; try{ draw(); }finally{ for(var i in k) S[i]=k[i]; S.fresh=0; gl.activeTexture(gl.TEXTURE2); } }
  function busy(){ return S.hot>0||Math.abs(S.lvl-S.lvlTo)>.004||Math.abs(S.zoom-S.zoomTo)>.005||S.dim>.02||S.form<1||Math.abs(S.trav-S.travTo)>.02||Math.abs(S.scr-S.scrTo)>.003||Math.abs(S.ex-S.exTo)>.01||S.burst>.01; }
  function frame(now){
    if(!S.on) return; S.raf=requestAnimationFrame(frame);
    var raw=(now-S.last)/1000; if(raw<(S.mode&&S.mode!=='swarm'&&!busy()&&S.act<.02&&S.fly<.01?.030:.010)) return; // never more than the screen of a normal phone shows; the quiet pictures need only half of that
    var dt=Math.min(.05,raw); S.last=now; S.hot=Math.max(0,S.hot-dt); pace(raw); step(dt); try{ if(warm.go){ var w=warm.go; warm.go=null; if(!S.mode) try{ corner(w); }catch(e){ WARM=[]; } S.last=performance.now(); } draw(); if(veil) lift(); else if(!busy()&&now-S.at>1500) snap(); }catch(e){ flat(e); }
  }
  // A phone that cannot keep up gets a slightly softer picture. A phone in battery saving mode also draws fewer frames, but
  // there a softer picture wins nothing, so the sharpness comes back when lowering it did not help.
  var L={n:0,sum:0,base:0,tried:0};
  function pace(raw){
    if(S.host.className==='cn-stage') return; slow=Math.max(0,slow+(raw>.12?1:-.25)); if(slow>60){ lost=9; gone('too slow'); return; } if(L.tried>2||raw>.25) return; L.n++; L.sum+=raw; if(L.n<45) return; var avg=L.sum/L.n; L.n=L.sum=0; FX.ms=Math.round(avg*1000);
    if(L.base){ if(avg>L.base*.86){ S.sharp=L.old; L.tried=9; size(); } L.base=0; return; }
    if(avg>(S.mode&&S.mode!=='swarm'?.040:.024)&&S.dpr>1.1){ L.base=avg; L.old=S.sharp; L.tried++; S.sharp=Math.max(1.1,S.dpr*.75); size(); }
  }
  function run(){ var want=!!S.host&&S.host.isConnected&&S.seen!==false&&!document.hidden&&!dead&&S.host.clientWidth>0; if(RM.matches){ if(want){ S.lvl=S.lvlTo; S.ring=S.ringTo; S.dim=S.dimTo; S.zoom=S.zoomTo; S.arc=S.arcTo; S.form=1; S.h.set(S.hTo); S.fresh=0; S.trav=S.travTo; S.fly=0; S.lid=S.ring; S.amp=0; size(); try{ draw(); }catch(e){ flat(e); } } return; } if(want&&!S.on){ S.on=true; S.last=performance.now(); size(); S.raf=requestAnimationFrame(frame); } else if(!want&&S.on){ S.on=false; cancelAnimationFrame(S.raf); } }
  var io=new IntersectionObserver(function(es){ var e=es[es.length-1]; if(e.target===S.host){ S.seen=e.isIntersecting; run(); } });
  var ro=new ResizeObserver(function(){ if(dead) return; size(); if(gl&&(S.on||RM.matches)) try{ draw(); }catch(e){ flat(e); } run(); });
  var px=0,py=0,pt=0;
  function push(x,y){ S.vx+=Math.max(-1.6,Math.min(1.6,x)); S.vy+=Math.max(-1.2,Math.min(1.2,y)); S.amp=Math.min(.075,S.amp+.012*(Math.abs(x)+Math.abs(y))); S.hot=2.5; }
  function move(e){ var n=performance.now(); if(n-pt<200&&S.W) push((e.clientX-px)*-.018,(e.clientY-py)*.010); px=e.clientX; py=e.clientY; pt=n; var r=cv.getBoundingClientRect(); S.exTo=((e.clientX-r.left)/r.width-.5)*-1; S.eyTo=((e.clientY-r.top)/r.height-.5); }
  addEventListener('deviceorientation',function(e){ if(e.gamma==null||RM.matches) return; var g=Math.max(-1,Math.min(1,e.gamma/45)); S.gx=-g*.26; S.exTo=-g*.45; if(e.beta!=null) S.eyTo=Math.max(-.4,Math.min(.4,(e.beta-45)/90)); },{passive:true});
  // Out of sight the picture gives its memory back after a moment: Android closes the apps that hold the most
  var rest=0; document.addEventListener('visibilitychange',function(){ clearTimeout(rest); if(document.hidden){ run(); rest=setTimeout(function(){ if(!document.hidden||dead) return; hold(); cv.width=cv.height=4; S.W=0; },1500); return; } shownAt=S.at=performance.now(); if(dead) retry(); run(); }); addEventListener('cn:fx',function(){ S.sharp=Math.min(devicePixelRatio||1,2); lost=0; slow=0; L.tried=0; if(dead) again(); else size(); }); RM.addEventListener&&RM.addEventListener('change',run);
  S.sharp=Math.min(devicePixelRatio||1,2); S.at=0; if(FX.off){ lost=9; dead=true; } else build();
  window.__orb={
    get dead(){ return dead; }, chip:function(){ try{ var x=gl.getExtension('WEBGL_debug_renderer_info'); return x?String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)).slice(0,80):''; }catch(e){ return ''; } },
    to:function(host,shape,mode){ if(S.host===host) { S.shape=shape; return; } S.mode=mode||''; S.at=performance.now(); S.fresh=0; S.last=performance.now(); if(mode==='ridge') S.h.fill(0); S.names=null; S.fly=mode==='fort'&&!RM.matches?1:0; if(S.host){ io.unobserve(S.host); ro.unobserve(S.host); S.host.removeEventListener('pointermove',move); } S.host=host; S.shape=shape; S.seen=undefined; S.W=0; if(!host){ run(); return; } host.insertBefore(cv,host.firstChild); if(dead) hold(); else drop(); host.addEventListener('pointermove',move,{passive:true}); io.observe(host); ro.observe(host); run(); },
    set:function(o){ for(var k in o) S[k]=o[k]; if(RM.matches) run(); }, warm:warm, warmed:function(){ return !WARM.length&&!warm.go; },
    // the price dune: 64 heights from 0 to 1; a new price sends one spark along the crest
    ridge:function(h,o){ for(var i=0;i<64;i++) S.hTo[i]=h[i]; for(var k in o) S[k]=o[k]; if(o&&o.snap) S.h.set(S.hTo); if(RM.matches) run(); },
    get:function(k){ return S[k]; }, splash:function(){ if(!RM.matches){ push((Math.random()<.5?-1:1)*1.5,.9); S.amp=.06; S.agi=2.3; S.heat=1; S.bv=3.4; S.turnTo+=6.2832; S.blink=0; } },
    // the whole figure turns once, for the moments that deserve it
    spin:function(){ if(!RM.matches){ S.bodyTo+=6.2832; S.agi=2; S.hot=3; } }, dpr:function(){ return S.dpr; },
    // Explore: the coins as sparks, where the arms reach (in page points inside the host), and a tap
    swarm:function(l){ sparks(l); if(RM.matches){ swim(0); run(); } }, pull:function(x,y,k){ var s=S.shape&&S.host?S.shape(S.host.clientWidth,S.host.clientHeight):null; if(!s||!s.r) return; S.pzTo=k; if(k){ S.pxTo=(x-s.x*S.host.clientWidth)/s.r; S.pyTo=(s.y*S.host.clientHeight-y)/s.r; if(k<1){ S.exTo=-(x/S.host.clientWidth-.5)*.55; S.eyTo=(y/S.host.clientHeight-.5)*.4; } } },
    hit:function(x,y){ if(RM.matches) return; var s=S.shape(S.host.clientWidth,S.host.clientHeight); S.hx=(x-s.x*S.host.clientWidth)/s.r; S.hy=(s.y*S.host.clientHeight-y)/s.r; S.ha=0; S.agi=2.4; S.heat=1; S.amp=.06; S.bv=3.4; S.blink=0; S.turnTo+=3.1416; S.hot=2.5; for(var i=0;i<P.n;i++){ var k=P.k[i], a=Math.atan2(P.buf[i*7+1]-S.hy,P.buf[i*7]-S.hx); k.vx+=Math.cos(a)*(2.2+k.s*2); k.vy+=Math.sin(a)*(2.2+k.s*2); } },
    // for tests: advance by hand and draw
    step:function(dt){ step(dt); size(); draw(); }, freeze:function(){ S.on=false; cancelAnimationFrame(S.raf); dead=false; run=function(){}; }
  };
})();
