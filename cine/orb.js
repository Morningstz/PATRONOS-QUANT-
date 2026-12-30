// The sculpture: the Patronos mark cast as a real 3D figure in front of one ring lamp. A single WebGL canvas that moves
// between the opening, the Lite home and the Pro header, so the phone only ever runs one picture.
// It reads the account, it never touches it: molten amber inside the figure = result today, ring lit and eyes open = bot on,
// beads on the ring = open positions.
(function(){
  'use strict';
  var RM=matchMedia('(prefers-reduced-motion: reduce)');
  var HEAD='#version 300 es\nprecision highp float;\n';
  // shared by every material: where the camera stands, the one set of lights, and the last step to the screen
  var COMMON=[
  'uniform vec2 res,mid,eye; uniform float R,t,lvl,amp,ring,arc,zoom,dim,scr,fade; uniform vec2 tilt;',
  'const vec3 NIGHT=vec3(.0196,.0353,.0275); const float RR=.86, F=4.6;',
  'vec2 ringC(){ return vec2(.03,.17)+vec2(eye.x*.10+scr*.55,-eye.y*.08+scr*.30); }',
  'float h1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }',
  'float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }',
  // the lamp is lit from the top round both sides, like a tube that is being switched on
  'float lamp(vec2 q){ float a=abs(atan(q.x,q.y))/3.14159; return ring*smoothstep(arc*1.06,arc*1.06-.06,a); }',
  'float surf(vec3 p){ return lvl+tilt.x*p.x*.8+tilt.y*p.z+amp*(sin(p.x*7.+t*3.4)*.6+sin(p.z*9.-t*2.7+p.x*3.)*.4)+.008*sin(p.x*8.+t*1.3); }',
  // what polished metal sees: ring lamp behind it, one tall softbox in front on the left, a green wall, amber from below
  'vec3 studio(vec3 p,vec3 d){ vec3 c=vec3(.010,.017,.014)+vec3(.012,.05,.032)*smoothstep(-.4,.9,d.x+d.y*.4);',
  ' if(d.z<-.02){ vec2 q=p.xy+d.xy*((-.75-p.z)/d.z)-ringC(); float s=abs(length(q)-RR); c+=vec3(1.,1.18,1.06)*lamp(q)*(3.2*smoothstep(.13,.03,s)+.55*exp(-s*3.2)); }',
  ' c+=vec3(1.75,1.72,1.55)*smoothstep(.17,.07,abs(d.x+.60))*smoothstep(-.35,.05,d.y)*smoothstep(.86,.62,d.y)*smoothstep(-.05,.2,d.z)*(.35+.65*ring);',
  ' c+=vec3(.55,.60,.55)*smoothstep(.09,.03,abs(d.x-.78))*smoothstep(-.5,.1,d.y)*smoothstep(-.1,.2,d.z)*(.2+.8*ring);',
  ' c+=vec3(.95,.42,.07)*smoothstep(-.25,-.95,d.y)*.75; return c; }'].join('\n');
  var LAST=['vec4 fin(vec3 c,float a){ c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(h1(gl_FragCoord.xy+fract(t)*91.)-.5)*.018;',
  ' vec2 u=gl_FragCoord.xy/res; float e=mix(1.,smoothstep(0.,.09,u.x)*smoothstep(1.,.91,u.x)*smoothstep(1.,.93,u.y)*smoothstep(0.,.10,u.y),fade); c=mix(NIGHT,c,e);',
  ' if(zoom>0.) c=mix(c,vec3(.941,.651,.235),smoothstep(.45,.92,zoom)); return vec4(mix(c,NIGHT,dim),a); }'].join('\n');
  var QUAD='in vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }';
  // night, haze that drifts through the light, the lamp and the beads that ride on it
  var BACK=['uniform vec3 bead[8]; out vec4 o;',
  'void main(){ vec2 p=(gl_FragCoord.xy-mid)/R; vec2 q=p-ringC(); float l=length(q), s=abs(l-RR), on=lamp(q);',
  ' float smoke=vn(p*1.5+vec2(t*.05,-t*.035))*.6+vn(p*3.3-vec2(t*.07,t*.02))*.4;',
  ' vec3 c=vec3(.0014,.0029,.0021); c+=vec3(.004,.050,.028)*exp(-dot(q,q)*1.25)*(.22+.78*ring)*(.15+1.3*smoke*smoke);',
  ' c+=vec3(.040,.014,.002)*exp(-dot(p-vec2(0.,-.75),p-vec2(0.,-.75))*2.6)*(1.2+lvl)*(.5+smoke);',
  ' c+=(vec3(1.7,1.95,1.76)*smoothstep(.034+1.2/R,.030-1.2/R,s)+vec3(.34,1.,.66)*exp(-s*17.)*.34+vec3(.07,.62,.36)*exp(-s*5.)*.085*(.6+.8*smoke))*on;',
  ' c+=vec3(.045,.068,.057)*smoothstep(.030+1.2/R,.026-1.2/R,s)*(1.-on);',
  ' for(int i=0;i<8;i++){ if(bead[i].z==0.) continue; vec2 g=q-bead[i].xy; float d=length(g); if(d>.6) continue; vec3 k=bead[i].z>0.?vec3(.22,.95,.46):vec3(1.,.27,.20); c+=k*exp(-d*11.)*.42; if(d>.082) continue; float m=smoothstep(.072+1.2/R,.072-1.2/R,d); vec3 n=vec3(g/.072,sqrt(max(0.,1.-dot(g,g)/.0052))); vec3 b=k*(.10+.85*pow(max(0.,dot(n,normalize(vec3(-.4,.7,.6)))),1.5))+k*pow(1.-n.z,2.)*1.4+pow(max(0.,dot(n,normalize(vec3(-.4,.6,.7)))),40.)*2.; c=mix(c,b,m); }',
  ' o=fin(c,1.); }'].join('\n');
  // the figure. Arms swim, the crown floats, and everything turns as one body
  var MOVE=['uniform float yaw,pitch,turn,agi;',
  'vec3 deform(vec3 p,float crown){',
  ' if(crown>.5){ float a=turn+.10*sin(t*.55), c=cos(a), s=sin(a); p.y+=.012*sin(t*.9+.6); return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); }',
  ' float r=length(p.xy-vec2(0.,-.14)), w=smoothstep(.14,.95,r)*smoothstep(.0,-.18,p.y), a=atan(p.x,-(p.y+.14)), f=r*5.6-t*1.35+a*1.8;',
  ' p.x+=w*agi*.055*sin(f); p.y+=w*agi*.040*cos(f*.9+a); p.z+=w*(.30*cos(a*2.7)+agi*.12*sin(f*.85+a*2.)); p*=1.+.010*sin(t*1.15)*(1.-w); return p; }',
  'vec3 place(vec3 p){ float c=cos(yaw), s=sin(yaw); p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); c=cos(pitch); s=sin(pitch); p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c); p.y+=.012*sin(t*.8); return p; }',
  'vec4 cam(vec3 p){ float w=1.-p.z/F; vec2 m=mid/res*2.-1.; return vec4(p.xy*R*2./res+m*w,-p.z*.2*w,w); }'].join('\n');
  var FIGV=['in vec4 a; in vec3 n; out vec3 P,N; out vec2 Q; out float th;',
  'void main(){ vec3 u=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))), v=cross(n,u); vec3 p=deform(a.xyz,a.w), e1=deform(a.xyz+u*.01,a.w)-p, e2=deform(a.xyz+v*.01,a.w)-p; vec3 m=normalize(cross(e1,e2)); if(dot(cross(u,v),n)<0.) m=-m;',
  ' P=place(p); N=place(m)-place(vec3(0.)); Q=a.xy; th=abs(a.z)*2.; gl_Position=cam(P); }'].join('\n');
  var FIGF=['in vec3 P,N; in vec2 Q; in float th; uniform float heat; out vec4 o;',
  'void main(){ vec3 n=normalize(N), v=normalize(P-vec3(0.,0.,F)); if(dot(n,v)>0.) n=normalize(n-v*dot(n,v)*1.02); float nv=max(0.,-dot(n,v)), fr=pow(1.-nv,5.); vec3 r=reflect(v,n);',
  // hand-worked bronze: the surface is never perfectly flat
  ' vec3 g=vec3(vn(Q*34.),vn(Q*34.+9.),vn(Q*34.+21.))-.5; vec3 r2=normalize(r+g*.10);',
  ' vec3 en=studio(P,r2)*.65+studio(P,normalize(r+g.zxy*.32))*.35; float key=max(0.,dot(n,normalize(vec3(-.55,.62,.56))));',
  ' vec3 F0=vec3(.56,.43,.29); vec3 metal=en*mix(F0,vec3(1.),fr)*1.15+F0*key*key*.085*(.3+.7*ring);',
  ' metal*=.60+.40*smoothstep(0.,.10,th); ',
  ' float lv=surf(P), dep=lv-P.y; vec3 c=metal;',
  // below the line the figure is glass with molten amber in it
  ' if(dep>-.03){ vec3 w=vec3(Q*3.2,0.); w.xy+=vec2(vn(Q*2.6+vec2(0.,-t*.22)),vn(Q*2.6+vec2(7.,-t*.30)))*1.8; float fl=vn(w.xy*1.4+vec2(0.,-t*.35)); fl=mix(fl,vn(w.xy*3.1-vec2(t*.1,t*.6)),.35);',
  '  float path=th*nv+.02; vec3 body=mix(vec3(1.05,.36,.034),vec3(.34,.050,.002),clamp(path*3.6+dep*.42,0.,1.)); body*=(.16+1.5*fl*fl)*(1.+heat*.7); float vein=1.-abs(vn(w.xy*1.9+vec2(3.,-t*.28))*2.-1.); body+=vec3(1.7,.74,.13)*(pow(vein,9.)*.85+pow(fl,6.)*1.8)*(.75+heat);',
  '  body+=vec3(1.3,.50,.07)*pow(1.-nv,2.4)*.42; body+=en*(.05+.95*fr)*.9+vec3(1.,.93,.8)*pow(max(0.,dot(r,normalize(vec3(-.52,.55,.66)))),46.)*1.1;',
  '  vec2 bu=vec2(Q.x*22.,Q.y*22.-t*1.6); vec2 bi=floor(bu); float br=h1(bi); if(br>.86){ float bd=length(fract(bu)-.5-.2*vec2(sin(t+br*40.),0.)); body+=vec3(1.4,.85,.35)*smoothstep(.20,.10,bd)*.7; }',
  '  float k=smoothstep(-.004,.004,dep); c=mix(metal,body,k); c+=vec3(1.9,1.05,.34)*exp(-abs(dep)*70.)*.95; }',
  ' else c+=vec3(.85,.34,.05)*exp(dep*5.)*max(0.,-n.y*.6+.5)*.22;',
  ' o=fin(c,1.); }'].join('\n');
  // eyes: embers behind the lids. They blink, look at the finger and close when the bot is off
  var EYEV='in vec3 a; out vec2 U; uniform vec4 ei; void main(){ U=a.xy; vec3 p=place(deform(vec3(ei.x+a.x*ei.z,ei.y+a.y*ei.z,ei.w),0.)); gl_Position=cam(p); }';
  var EYEF=['in vec2 U; uniform float lid,glow,sx; uniform vec2 look; out vec4 o; void main(){ vec3 c;',
  ' if(glow>.5){ vec2 s=vec2(U.x*sx,U.y); float r2=dot(s*vec2(.75,1.),s*vec2(.75,1.)); float g=exp(-r2*7.)*(1.-smoothstep(.55,1.,length(U))); o=vec4(vec3(1.,.52,.12)*g*.34*lid*(1.-dim)*(1.-smoothstep(.2,.6,zoom)),0.); return; }',
  ' vec2 s=vec2(U.x*sx,U.y)-look*vec2(sx,1.)*.22; s=mat2(.80,.60,-.60,.80)*s; float d=length(s*vec2(.9,1.)); float sl=smoothstep(.10,.05,abs(s.x)*(1.+abs(s.y)*.9)); c=mix(vec3(2.6,1.25,.26),vec3(1.0,.22,.015),smoothstep(0.,.75,d)); c*=1.-.93*sl*smoothstep(.62,.45,abs(s.y)); c*=.9+.15*sin(t*2.3);',
  ' if(length(vec2(U.x*sx,U.y)*mat2(.80,.60,-.60,.80)*vec2(.98,1.25))>1.) discard; float open=smoothstep(-.02,.06,lid*.85-abs(s.y)); c=mix(vec3(.010,.009,.006),c,open*lid); o=fin(c,1.); }'].join('\n');
  // splinters of amber glass that hang in the light; a tap throws them outwards
  var SHV=['in vec3 a; in vec4 i; in vec4 j; uniform float burst; out vec3 P; out float hue;',
  'void main(){ float s=t*(.05+.05*j.x)+j.y*6.283; float A=s*.6+i.w*6.283; vec3 c=vec3(cos(A)*i.x,i.y+.06*sin(t*.5+j.y*9.),sin(A)*i.x*.55+i.z); c*=1.+burst*(.35+.6*j.x);',
  ' vec3 ax=normalize(vec3(j.x-.5,j.y-.4,j.z-.5)); float w=s*3.+burst*4.; vec3 p=a*vec3(.42,1.,.42)*j.w; p=p*cos(w)+cross(ax,p)*sin(w)+ax*dot(ax,p)*(1.-cos(w)); P=c+p; P.x+=eye.x*.12*P.z; P.y+=scr*.5*(.4+P.z*.4); hue=j.z; gl_Position=cam(P); }'].join('\n');
  var SHF=['in vec3 P; in float hue; out vec4 o; void main(){ vec3 n=normalize(cross(dFdx(P),dFdy(P))), v=normalize(P-vec3(0.,0.,F)); if(dot(n,v)>0.) n=-n; float nv=-dot(n,v); vec3 r=reflect(v,n);',
  ' vec3 k=hue>.72?vec3(.03,.42,.25):vec3(.95,.36,.045); vec3 c=k*(.16+.9*pow(max(0.,dot(n,normalize(vec3(-.3,.75,.5)))),2.)+.35*pow(1.-nv,2.))+studio(P,r)*(.10+.9*pow(1.-nv,4.))*.8; o=fin(c*(.35+.65*ring)*smoothstep(-2.2,-.3,P.z),1.); }'].join('\n');
  // dust: sharp far away, soft and large close to the lens
  var DUV=['in vec4 i; out float al; out float hu; void main(){ float k=i.z; vec3 p=vec3(fract(i.x+t*.006*(1.+k)+eye.x*.02*k)*5.-2.5,fract(i.y+t*(.008+.012*k)-scr*.12*k)*4.4-2.2,k*2.6-1.2); vec4 q=cam(p); gl_Position=vec4(q.xy,0.,q.w); float near=smoothstep(.72,1.,k); gl_PointSize=max(1.5,R*mix(.012+.012*i.w,.16*(.5+i.w),near)); al=mix(.55,.055,near)*(.5+.5*sin(t*(.5+i.w)+i.x*40.)); hu=i.w; }'].join('\n');
  var DUF='in float al,hu; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,.55,d); vec3 c=mix(vec3(.35,.9,.62),vec3(1.,.62,.22),step(.42,hu)); o=vec4(c*g*al*(1.-dim)*(.3+.7*ring)*(1.-smoothstep(.2,.6,zoom)),0.); }';

  var cv=document.createElement('canvas'), gl=null, dead=false, G={};
  cv.className='cn-orb'; cv.setAttribute('aria-hidden','true');
  var S={host:null,shape:null,on:false,raf:0,last:0,t:Math.random()*40,W:0,H:0,dpr:1,skip:0,hot:0,fade:1,
    lvl:-1.1,lvlTo:-1.1,ring:0,ringTo:1,arc:0,arcTo:1,amp:.05,tx:0,ty:0,vx:0,vy:0,gx:0,ex:0,ey:0,exTo:0,eyTo:0,zoom:0,zoomTo:0,dim:1,dimTo:0,beads:[],
    scr:0,scrTo:0,agi:1,heat:0,burst:0,bv:0,turn:0,turnTo:0,body:0,bodyTo:0,blink:3,lid:0};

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
  function sh(k,src){ var s=gl.createShader(k); gl.shaderSource(s,HEAD+src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)||'shader'); return s; }
  function prog(vs,fs){ var P=gl.createProgram(); gl.attachShader(P,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(P,sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(P); if(!gl.getProgramParameter(P,gl.LINK_STATUS)) throw new Error('link '+gl.getProgramInfoLog(P));
    var u={},n=gl.getProgramParameter(P,gl.ACTIVE_UNIFORMS); for(var i=0;i<n;i++){ var nm=gl.getActiveUniform(P,i).name.replace('[0]',''); u[nm]=gl.getUniformLocation(P,nm); } return {p:P,u:u}; }
  function vao(P,list,idx){ var a=gl.createVertexArray(); gl.bindVertexArray(a); list.forEach(function(b){ gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER,b.data,gl.STATIC_DRAW); b.at.forEach(function(q){ var l=gl.getAttribLocation(P.p,q[0]); if(l<0) return; gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,q[1],gl.FLOAT,false,b.stride*4,q[2]*4); if(b.inst) gl.vertexAttribDivisor(l,1); }); }); if(idx){ gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW); } gl.bindVertexArray(null); return a; }
  function setup(){
    gl=cv.getContext('webgl2',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'}); if(!gl) throw new Error('no webgl2');
    var rnd=(function(s){ return function(){ s=(s*16807)%2147483647; return s/2147483647; }; })(77), i, f=new Float32Array([-1,-1,1,-1,-1,1,1,1]), m=cast();
    G.back=prog(QUAD,COMMON+LAST+BACK); G.backV=vao(G.back,[{data:f,stride:2,at:[['a',2,0]]}]);
    G.fig=prog(COMMON+MOVE+FIGV,COMMON+LAST+FIGF); G.figV=vao(G.fig,[{data:m.v,stride:7,at:[['a',4,0],['n',3,4]]}],m.i); G.figN=m.i.length;
    G.eye=prog(COMMON+MOVE+EYEV,COMMON+LAST+EYEF); G.eyeV=vao(G.eye,[{data:new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),stride:3,at:[['a',3,0]]}]);
    var b=[]; for(i=0;i<6;i++){ var p=i/6*6.283,q=(i+1)/6*6.283; b.push(Math.cos(p),.1,Math.sin(p),Math.cos(q),.1,Math.sin(q),0,1,0,Math.cos(q),.1,Math.sin(q),Math.cos(p),.1,Math.sin(p),0,-1,0); }
    var sd=[]; for(i=0;i<18;i++) sd.push(1.02+rnd()*.75,rnd()*2.1-1.05,-.62-rnd()*.5,i/18+rnd()*.03,rnd(),rnd(),rnd(),.026+.075*Math.pow(rnd(),2.));
    G.sh=prog(COMMON+MOVE+SHV,COMMON+LAST+SHF); G.shV=vao(G.sh,[{data:new Float32Array(b),stride:3,at:[['a',3,0]]},{data:new Float32Array(sd),stride:8,inst:1,at:[['i',4,0],['j',4,4]]}]);
    var du=[]; for(i=0;i<46;i++) du.push(rnd(),rnd(),i<40?rnd()*.7:.75+rnd()*.25,rnd()); G.du=prog(COMMON+MOVE+DUV,COMMON+DUF); G.duV=vao(G.du,[{data:new Float32Array(du),stride:4,at:[['i',4,0]]}]);
  }
  function size(){ if(!S.host||!gl) return; var w=S.host.clientWidth, h=S.host.clientHeight; if(!w||!h) return; var W=Math.round(w*S.dpr), H=Math.round(h*S.dpr); if(cv.width!==W||cv.height!==H){ cv.width=W; cv.height=H; } S.W=W; S.H=H; }
  function damp(a,b,k,dt){ return a+(b-a)*(1-Math.exp(-k*dt)); }
  function step(dt){
    S.t+=dt; S.lvl=damp(S.lvl,S.lvlTo,1.6,dt); S.ring=damp(S.ring,S.ringTo,3,dt); S.arc=damp(S.arc,S.arcTo,2.4,dt); S.dim=damp(S.dim,S.dimTo,2.6,dt); S.zoom=damp(S.zoom,S.zoomTo,5,dt); S.scr=damp(S.scr,S.scrTo,7,dt);
    var ax=-(S.tx-S.gx)*46-S.vx*2.1, ay=-S.ty*46-S.vy*2.1; S.vx+=ax*dt; S.vy+=ay*dt; S.tx+=S.vx*dt; S.ty+=S.vy*dt; S.tx=Math.max(-.5,Math.min(.5,S.tx)); S.ty=Math.max(-.4,Math.min(.4,S.ty));
    S.amp=damp(S.amp,.004,1.1,dt); S.ex=damp(S.ex,S.exTo,3.4,dt); S.ey=damp(S.ey,S.eyTo,3.4,dt); S.agi=damp(S.agi,.35+.65*S.ringTo,.8,dt); S.heat=damp(S.heat,0,.9,dt);
    S.bv+=(-S.burst*9-S.bv*3.2)*dt; S.burst=Math.max(0,S.burst+S.bv*dt); S.turn=damp(S.turn,S.turnTo,1.7,dt); S.body=damp(S.body,S.bodyTo,2.1,dt);
    S.blink-=dt; if(S.blink<-.16) S.blink=2.2+Math.random()*4.5; var shut=S.blink<0?Math.abs(S.blink+.08)/.08:1; S.lid=S.ring*Math.min(1,shut);
  }
  function use(P){ var u=P.u, sp=S.sp, z=S.z; gl.useProgram(P.p); gl.uniform2f(u.res,S.W,S.H); gl.uniform2f(u.mid,sp.x*S.W,(1-sp.y)*S.H-(z-1)*.12*sp.r*S.dpr); gl.uniform1f(u.R,sp.r*S.dpr*z); gl.uniform1f(u.t,S.t); gl.uniform1f(u.lvl,S.lvl); gl.uniform1f(u.amp,S.amp); gl.uniform1f(u.ring,S.ring); gl.uniform1f(u.arc,S.arc); gl.uniform1f(u.zoom,S.zoom); gl.uniform1f(u.dim,S.dim); gl.uniform1f(u.scr,S.scr); gl.uniform1f(u.fade,S.fade); gl.uniform2f(u.tilt,S.tx,S.ty); gl.uniform2f(u.eye,S.ex,S.ey);
    gl.uniform1f(u.yaw,S.body-S.ex*.95+.17*Math.sin(S.t*.33)+S.scr*.85); gl.uniform1f(u.pitch,S.ey*.42+.035*Math.sin(S.t*.41)+S.scr*.16); gl.uniform1f(u.turn,S.turn); gl.uniform1f(u.agi,S.agi); return u; }
  function draw(){
    if(!S.W) size(); if(!S.W||!gl) return; S.sp=S.shape?S.shape(S.W/S.dpr,S.H/S.dpr):{x:.5,y:.5,r:Math.min(S.W,S.H)/S.dpr*.4}; S.z=(1+Math.pow(S.zoom,2.2)*9)*(1+S.scr*.42); var u,i;
    gl.viewport(0,0,S.W,S.H); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    u=use(G.back); var b=new Float32Array(24); S.beads.slice(0,8).forEach(function(s,i){ var a=-.30+i*.27; b[i*3]=Math.cos(a)*.86; b[i*3+1]=Math.sin(a)*.86; b[i*3+2]=s; }); gl.uniform3fv(u.bead,b); gl.bindVertexArray(G.backV); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.DEPTH_TEST);
    u=use(G.fig); gl.uniform1f(u.heat,S.heat); gl.bindVertexArray(G.figV); gl.drawElements(gl.TRIANGLES,G.figN,gl.UNSIGNED_INT,0);
    u=use(G.sh); gl.uniform1f(u.burst,S.burst); gl.bindVertexArray(G.shV); gl.drawArraysInstanced(gl.TRIANGLES,0,36,18);
    for(var pass=0;pass<2;pass++){ if(pass){ gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.DEPTH_TEST); if(Math.cos(S.body-S.ex*.95+S.scr*.85)<.2) break; } u=use(G.eye); gl.bindVertexArray(G.eyeV); gl.uniform1f(u.glow,pass); gl.uniform1f(u.lid,S.lid); gl.uniform2f(u.look,-S.ex*2,-S.ey*2);
      for(i=-1;i<2;i+=2){ gl.uniform4f(u.ei,i*.165,.035,pass?.24:.092,pass?.12:.004); gl.uniform1f(u.sx,i); gl.drawArrays(gl.TRIANGLE_STRIP,0,4); } }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.disable(gl.DEPTH_TEST); use(G.du); gl.bindVertexArray(G.duV); gl.drawArrays(gl.POINTS,0,46); gl.bindVertexArray(null);
  }
  function busy(){ return S.hot>0||Math.abs(S.lvl-S.lvlTo)>.004||Math.abs(S.zoom-S.zoomTo)>.005||S.dim>.02||Math.abs(S.scr-S.scrTo)>.003||Math.abs(S.ex-S.exTo)>.01||S.burst>.01; }
  function frame(now){
    if(!S.on) return; S.raf=requestAnimationFrame(frame);
    var raw=(now-S.last)/1000; if(!busy()&&raw<.030) return; // calm: about 30 pictures a second are enough, all of them while something moves
    var dt=Math.min(.05,raw); S.last=now; S.hot=Math.max(0,S.hot-dt); pace(raw); step(dt); draw();
  }
  // A phone that cannot keep up gets a slightly softer picture. A phone in battery saving mode also draws fewer frames, but
  // there a softer picture wins nothing, so the sharpness comes back when lowering it did not help.
  var L={n:0,sum:0,base:0,tried:0};
  function pace(raw){
    if(L.tried>2||S.host.className==='cn-stage'||raw>.25) return; L.n++; L.sum+=raw; if(L.n<45) return; var avg=L.sum/L.n; L.n=L.sum=0;
    if(L.base){ if(avg>L.base*.86){ S.dpr=L.old; L.tried=9; size(); } L.base=0; return; }
    if(avg>.040&&S.dpr>1.1){ L.base=avg; L.old=S.dpr; L.tried++; S.dpr=Math.max(1.1,S.dpr*.75); size(); }
  }
  function run(){ var want=!!S.host&&S.host.isConnected&&S.seen!==false&&!document.hidden&&!dead&&S.host.clientWidth>0; if(RM.matches){ if(want){ S.lvl=S.lvlTo; S.ring=S.ringTo; S.dim=S.dimTo; S.zoom=S.zoomTo; S.arc=S.arcTo; S.lid=S.ring; S.amp=0; size(); draw(); } return; } if(want&&!S.on){ S.on=true; S.last=performance.now(); size(); S.raf=requestAnimationFrame(frame); } else if(!want&&S.on){ S.on=false; cancelAnimationFrame(S.raf); } }
  var io=new IntersectionObserver(function(es){ var e=es[es.length-1]; if(e.target===S.host){ S.seen=e.isIntersecting; run(); } });
  var ro=new ResizeObserver(function(){ size(); if(gl&&!dead&&(S.on||RM.matches)) draw(); run(); });
  var px=0,py=0,pt=0;
  function push(x,y){ S.vx+=Math.max(-1.6,Math.min(1.6,x)); S.vy+=Math.max(-1.2,Math.min(1.2,y)); S.amp=Math.min(.075,S.amp+.012*(Math.abs(x)+Math.abs(y))); S.hot=2.5; }
  function move(e){ var n=performance.now(); if(n-pt<200&&S.W) push((e.clientX-px)*-.018,(e.clientY-py)*.010); px=e.clientX; py=e.clientY; pt=n; var r=cv.getBoundingClientRect(); S.exTo=((e.clientX-r.left)/r.width-.5)*-1; S.eyTo=((e.clientY-r.top)/r.height-.5); }
  addEventListener('deviceorientation',function(e){ if(e.gamma==null||RM.matches) return; var g=Math.max(-1,Math.min(1,e.gamma/45)); S.gx=-g*.26; S.exTo=-g*.45; if(e.beta!=null) S.eyTo=Math.max(-.4,Math.min(.4,(e.beta-45)/90)); },{passive:true});
  document.addEventListener('visibilitychange',run); RM.addEventListener&&RM.addEventListener('change',run);
  cv.addEventListener('webglcontextlost',function(e){ e.preventDefault(); dead=true; run(); document.documentElement.classList.add('cn-flat'); });
  try{ setup(); S.dpr=Math.min(devicePixelRatio||1,2); }catch(e){ dead=true; document.documentElement.classList.add('cn-flat'); if(window.console) console.warn('orb',e.message); }
  window.__orb={
    get dead(){ return dead; },
    to:function(host,shape){ if(S.host===host) { S.shape=shape; return; } if(S.host){ io.unobserve(S.host); ro.unobserve(S.host); S.host.removeEventListener('pointermove',move); } S.host=host; S.shape=shape; S.seen=undefined; S.W=0; if(!host){ run(); return; } host.insertBefore(cv,host.firstChild); if(dead){ var pic=document.querySelector('.ilogo svg'); if(pic&&!host.querySelector('.cn-still')){ pic=pic.cloneNode(true); pic.setAttribute('class','cn-still'); pic.setAttribute('aria-hidden','true'); host.insertBefore(pic,cv); } } host.addEventListener('pointermove',move,{passive:true}); io.observe(host); ro.observe(host); run(); },
    set:function(o){ for(var k in o) S[k]=o[k]; if(RM.matches) run(); },
    get:function(k){ return S[k]; }, splash:function(){ if(!RM.matches){ push((Math.random()<.5?-1:1)*1.5,.9); S.amp=.06; S.agi=2.3; S.heat=1; S.bv=3.4; S.turnTo+=6.2832; S.blink=0; } },
    // the whole figure turns once, for the moments that deserve it
    spin:function(){ if(!RM.matches){ S.bodyTo+=6.2832; S.agi=2; S.hot=3; } }, dpr:function(){ return S.dpr; },
    // for tests: advance by hand and draw
    step:function(dt){ step(dt); size(); draw(); }, freeze:function(){ S.on=false; cancelAnimationFrame(S.raf); dead=false; run=function(){}; }
  };
})();
