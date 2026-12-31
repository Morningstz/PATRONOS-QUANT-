/* What the assistant looks like: thousands of grains that gather into whatever is being talked about. One WebGL2 canvas that moves between the
   briefing card and the full screen. Every place a grain can be is worked out on the graphics chip, so the phone's processor stays free for the voice. */
var SP = (function () {
  var V = `#version 300 es
precision highp float; in vec4 s; in vec2 tg; uniform vec2 res; uniform float t,m,lv,lo,hi,who,zm,px,hand,sign_,open,burst,big; uniform vec2 eye,mid; uniform int A,B; uniform float hs[64]; uniform vec3 c1,c2; out vec4 col;
float h1(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
const float TAU=6.28318;
vec3 ry(vec3 p,float a){ float c=cos(a),k=sin(a); return vec3(p.x*c+p.z*k,p.y,p.z*c-p.x*k); }
vec3 rx(vec3 p,float a){ float c=cos(a),k=sin(a); return vec3(p.x,p.y*c-p.z*k,p.y*k+p.z*c); }
float hg(float u){ float f=clamp(u,0.,1.)*63.; int i=int(min(f,62.)); return mix(hs[i],hs[i+1],f-float(i)); }
// a: brightness, w: how warm (0 = second colour, 1 = first, 2 = white-hot, 3 = the colour of the number)
vec3 shp(int k,out float a,out float w){ a=1.; w=1.;
 if(k==0){ // the assistant itself
  if(who<.5){ // JARVIS: a listening globe inside turning rings
   if(s.w<.56){ float y=s.x*2.-1., g=TAU*s.y+t*.10; vec3 d=vec3(sqrt(1.-y*y)*cos(g),y,sqrt(1.-y*y)*sin(g)); float n=vn(d.xy*2.6+vec2(t*.35,d.z*2.)), n2=vn(d.yz*5.+vec2(t*1.4,d.x*4.)); float r=.60+.09*n+lv*.34*n2*n2+.02*sin(t*1.1); a=.45+1.7*n*n+lv*.9*n2; w=mix(.3,1.7,n*n*1.4); return d*r; }
   if(s.w<.70){ float y=s.x*2.-1., g=TAU*s.y-t*.5; float r=(.10+.10*lo)*pow(s.z,.5)+.05; a=.8+lo; w=1.7; return vec3(sqrt(1.-y*y)*cos(g),y,sqrt(1.-y*y)*sin(g))*r; }
   float q=floor(s.x*4.), g=TAU*s.y+t*(q<1.?.30:q<2.?-.22:q<3.?.16:-.11), r=.84+q*.105+hi*.05*sin(g*18.+t*9.); float dash=step(.30,fract(g/TAU*(3.+q*2.)-t*.02)); a=dash*(.55+.9*step(.93,fract(g/TAU*2.+t*.05*(q+1.)))); w=q>2.5?.1:1.; vec3 p=vec3(cos(g)*r,sin(g)*r,(s.z-.5)*.02); return q<1.?rx(p,.5+.2*sin(t*.3)):q<2.?ry(p,.7+.25*sin(t*.23)):q<3.?rx(p,1.25):ry(rx(p,-.35),-.5); }
  // FRIDAY: ribbons that never let go of each other
  float g=TAU*s.x+t*.14, q=floor(s.y*5.), f=q/5.; float R=.66+.23*cos(3.*g+f*.9); vec3 p=vec3(cos(2.*g)*R,sin(2.*g)*R,.36*sin(3.*g+f*.9)); float br=.055+.05*sin(g*2.+t*.7)+lv*.16*vn(vec2(g*4.+t*2.,q)); float an=TAU*(f+g*.5)+t*.5; p+=vec3(cos(2.*g)*cos(an),sin(2.*g)*cos(an),sin(an))*br*(.7+.6*s.z); if(s.w>.86){ float y=s.z*2.-1.; p=vec3(sqrt(1.-y*y)*cos(TAU*s.x+t*.2),y,sqrt(1.-y*y)*sin(TAU*s.x+t*.2))*(1.05+.12*s.y); a=.28; w=0.; return p; } a=.30+.75*pow(.5+.5*sin(g*3.-t*1.6+f*5.),3.)+lv*.8*s.z; w=mix(.3,1.5,s.z*s.z); return p; }
 if(k==1){ // the price of the last hours as dunes, today at the right end
  float x=s.x, row=floor(s.y*s.y*22.), d=row/22.; float wv=vn(vec2(x*4.+row*.37,row*.5+t*.12)); float h=mix(hg(x),.35+.5*wv,smoothstep(0.,.35,d)*.75)+.05*sin(x*9.+t*.8+row*.5)*d; vec3 p=vec3((x*2.-1.)*(1.02+d*.9),h*.78-.42-d*.05,.55-d*2.3); p.y-=s.z*s.z*(row<1.?.24:.05); a=(1.-d*.72)*(row<1.?1.1-s.z*.9:.50)*(.5+.5*wv); w=row<1.?3.:mix(1.,0.,d); if(s.w>.965){ float an=TAU*s.x, r=.03+.10*s.z*s.z*(1.+lv); p=vec3(1.02+cos(an)*r,hg(1.)*.78-.42+sin(an)*r,.56); a=1.3*(1.-s.z); w=3.; } return p; }
 if(k==2){ // headlines: matter falling round a black hole, light bent over its top
  if(s.w<.70){ float r=.68+1.25*pow(s.x,1.7), g=TAU*s.y+t*1.25/pow(r,1.5); vec3 p=vec3(cos(g)*r,(s.z-.5)*.05*r,sin(g)*r); p=rx(p,.17); a=(.35+.9*pow(1.-s.x,2.))*(1.-.42*cos(g))*(.55+.6*vn(vec2(r*9.,g*1.5+t*.2)))*(1.+lv*.7); if(p.z<0.&&length(p.xy)<.52) a=0.; w=mix(2.,.4,pow(s.x,.6)); return p; }
  if(s.w<.90){ float g=TAU*s.y+t*.25, q=pow(s.x,2.2); float r=.535+.30*q*(.6+.4*sin(g))+lo*.03; a=(1.15-q)*(sin(g)>-.1?1.:.55)*(1.-.35*cos(g)); w=mix(2.,.8,q); return vec3(cos(g)*r,sin(g)*r,-.02); }
  float q=fract(s.x-t*.05), g=TAU*s.y+q*3.; float r=2.6*q+.6; a=.4*(1.-q); w=0.; return vec3(cos(g)*r,(s.z-.5)*1.7*q,sin(g)*r); }
 if(k==3){ // the bot: a city at night that never closes
  float ix=floor(s.x*11.)-5., iz=floor(s.y*s.y*7.); float sd=h1(vec2(ix,iz)); vec2 b=vec2(ix*.34+.17*sign(ix+.01)-.0,.55-iz*.42); if(s.w>.82){ float ln=floor(s.x*8.)-3.5, dir=mod(ln,2.)<1.?1.:-1.; float z=fract(s.y*1.+dir*t*(.05+.05*s.z)); a=1.2; w=dir>0.?2.:3.; return vec3(ln*.5+.125+dir*.02,-.60+.004*s.z,1.1-z*3.6); }
  float hgt=.16+(.35+1.0*sd)*smoothstep(.4,2.6,abs(ix)*.8+iz*.62); vec2 e=fract(s.z*4.)*vec2(1.); float sidev=floor(s.z*4.); float u=fract(s.z*4.)-.5; vec2 o2=sidev<1.?vec2(u,-.5):sidev<2.?vec2(u,.5):sidev<3.?vec2(-.5,u):vec2(.5,u); o2=mix(o2,floor(o2*4.+.5)/4.,step(.4,s.w)); float y=floor(h1(s.xz*91.)*hgt*26.)/26.; if(s.w>.72) y=hgt; float bl=step(.35,h1(vec2(ix*7.+y*40.,iz+floor(t*.25+sd*9.)))); a=(.30+1.35*bl)*(1.-iz*.07)*(s.w>.72?2.:1.5)*(1.+hi*step(.6,h1(vec2(ix,iz+3.)))*1.4); w=s.w>.72?.1:mix(.4,1.6,h1(vec2(y*9.,ix))); return vec3(b.x+o2.x*.20,-.62+y,b.y+o2.y*.22); }
 if(k==4){ // the calendar: a clock that points at the hour
  if(s.w<.50){ float q=floor(s.x*60.), g=TAU*q/60., mj=mod(q,5.)<.5?1.:0.; float r=.98-s.y*(mj>.5?.17:.06); a=mj>.5?1.:.5; w=mj>.5?1.4:.4; return vec3(sin(g)*r,cos(g)*r,(s.z-.5)*.015); }
  if(s.w<.72){ float g=hand*s.x; float r=.74+.05*s.y+lv*.05*vn(vec2(s.x*20.,t*3.)); a=.35+.65*s.x*s.x; w=1.; return vec3(sin(g)*r,cos(g)*r,.05*(s.z-.5)); }
  if(s.w<.84){ float r=s.x*.68; a=1.1; w=2.; return vec3(sin(hand)*r+(s.y-.5)*.022,cos(hand)*r+(s.z-.5)*.022,.05); }
  float g=TAU*s.x+t*.1, r=1.12+.35*s.y*s.y; a=.35; w=0.; return rx(vec3(cos(g)*r,sin(g)*r,(s.z-.5)*.1),.3+.15*sin(t*.2)); }
 if(k==6){ a=.9+.5*lv; w=mix(.7,1.9,s.z); vec2 j=(s.xy-.5)*.012; return vec3(tg+j,.10*sin(tg.x*3.+t)*.6+(s.z-.5)*.05); }
 if(k==7){ // a planet with rings and two moons
  if(s.w<.50){ float y=s.x*2.-1., g=TAU*s.y+t*.16; vec3 d=vec3(sqrt(1.-y*y)*cos(g),y,sqrt(1.-y*y)*sin(g)); float n=vn(vec2(y*7.+vn(vec2(g*1.5-t*.16,y*3.))*1.6,3.)); float day=max(0.,dot(d,normalize(vec3(-.7,.45,.6)))); a=(d.z<-.2?.12:.10+1.35*day)*(.45+.9*n); w=mix(.2,1.7,day*n); return rx(d*(.52+lv*.03*n),.3); }
  if(s.w<.93){ float r=.70+.52*s.x, g=TAU*s.y+t*.55/pow(r,1.5); float bn=.35+.65*step(.32,fract(r*9.))*vn(vec2(r*26.,1.)); vec3 p=vec3(cos(g)*r,(s.z-.5)*.012,sin(g)*r); p=rx(p,.36); p.xy=mat2(.95,-.31,.31,.95)*p.xy; a=bn*.85*(1.+lv*.6); if(p.z<0.&&length(p.xy)<.50) a=0.; w=mix(1.5,.1,s.x); return p; }
  float q=floor(s.x*2.), g=t*(.34-.14*q)+q*2.4, y=s.y*2.-1.; vec3 d=vec3(sqrt(1.-y*y)*cos(TAU*s.z),y,sqrt(1.-y*y)*sin(TAU*s.z)); a=.25+max(0.,dot(d,vec3(-.6,.4,.6)))*1.2; w=1.6; return rx(vec3(cos(g)*1.32,0.,sin(g)*1.0),.36)+d*(.055-.02*q); }
 if(k==8){ // the great worm of the desert comes up through the sand
  if(s.w<.66){ float v=s.y, g=TAU*s.x+sin(v*5.-t*.7)*.25; float r=.50-.17*v+.035*sin(v*46.-t*2.2)+lv*.06*vn(vec2(g*3.,v*9.-t*3.)); float y=.40-v*1.25; vec3 p=vec3(cos(g)*r+.10*sin(v*3.4+t*.4)-.02,y,sin(g)*r*.9); p.y+=sin(g)*.13*(1.-v); float rib=pow(.5+.5*sin(v*46.-t*2.2),2.); a=(p.z>0.?1.:.35)*(.22+.9*rib)*(1.-v*.55); w=mix(.5,1.5,rib*(1.-v)); return p; }
  if(s.w<.80){ float g=TAU*floor(s.x*46.)/46., d=s.y; float r=.49*(1.-d*.55); a=1.25*(1.-d*.6); w=2.-d; return vec3(cos(g)*r+.0,.41+sin(g)*r*.27-d*.10-.02*sin(t*1.5+g*4.),sin(g)*r*.8+.02); }
  float r=.4+1.5*s.x, g=TAU*s.y+t*.12; float up=s.z*s.z*.55*exp(-s.x*2.5)*(.6+.4*sin(t*.8+s.y*30.)); a=.75*(1.-s.x*.7); w=.5; return vec3(cos(g)*r,-.72+.10*vn(vec2(cos(g),sin(g))*r*3.+t*.1)+up,sin(g)*r*.8); }
 if(k==9){ // a wormhole: looking down the tunnel
  float z=fract(s.y+t*.07*(1.+lv)); float g=TAU*(s.w<.6?floor(s.x*26.)/26.+.006*s.z:s.x)+z*1.9+t*.06; float rr=s.w<.6?z:floor(z*13.)/13.+fract(t*.07)*.0; float d=pow(rr,1.7); float r=.10+1.25*d+.03*sin(g*5.+t); a=(.25+.95*d)*smoothstep(1.,.86,z)*(1.+hi*.6); w=mix(1.9,.4,d); vec2 cc=.16*vec2(sin(t*.3),cos(t*.23))*(1.-d); return vec3(cos(g)*r+cc.x,sin(g)*r+cc.y,-1.4+2.*d); }
 // 5: sand in the air
 float q=s.z*2.-1.; a=.35+.4*s.w; w=s.w; return vec3((fract(s.x+t*.014*(.5+s.w))*2.-1.)*2.1,(s.y*2.-1.)*1.5+.08*sin(t*.4+s.x*20.),q*1.2); }
void main(){ float a0,a1,w0,w1; vec3 p=shp(A,a0,w0); float k=1.; if(m<1.){ vec3 b=shp(B,a1,w1); k=clamp(m*1.6-s.z*.6,0.,1.); k=k*k*(3.-2.*k); float f=sin(k*3.14159); vec3 d=vec3(vn(p.xy*2.+s.xy*3.+t*.3),vn(p.yz*2.+s.yz*3.+7.),vn(p.xz*2.+s.zx*3.+3.))-.5; p=mix(p,b,k)+d*f*1.15; p.xy=mat2(cos(f*.7),-sin(f*.7),sin(f*.7),cos(f*.7))*p.xy; a0=mix(a0,a1,k)*(1.+f*.5); w0=mix(w0,w1,k); }
 p*=1.+burst*(.35+s.z*.9); p=ry(p,eye.x); p=rx(p,eye.y); float z=3.4-zm-p.z; if(z<.25){ gl_Position=vec4(9.); return; }
 float R=min(res.x,res.y*.92)*.5*big; vec2 q=p.xy*3.4/z*R; gl_Position=vec4((q+(mid-.5)*res)/res*2.,0.,1.); gl_Position.xy+=0.;
 float bk=step(.988,s.w)*step(.5,big), df=abs(z-3.3)*.55; float sz=px*(1.15+1.1*s.z+df)*(3.3/z)*(1.+lv*.25); if(bk>.5) sz*=5.; gl_PointSize=clamp(sz,1.,px*26.);
 float fade=(1./(1.+df*df*2.2))*(bk>.5?.10:1.); vec3 nb=sign_>0.?vec3(.32,.92,.56):sign_<0.?vec3(1.,.36,.28):c1; vec3 c=w0<1.?mix(c2,c1,max(w0,0.)):w0<2.?mix(c1,vec3(1.,.95,.86),w0-1.):mix(vec3(1.,.95,.86),nb,w0-2.);
 float tw=.8+.2*sin(t*(1.+s.x*3.)+s.y*40.); col=vec4(c*a0*fade*tw*open,1.); }`;
  var F = `#version 300 es
precision mediump float; in vec4 col; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,.0,d); o=vec4(col.rgb*g*g*.95,0.); }`;
  var RM = matchMedia('(prefers-reduced-motion: reduce)'), cv = document.createElement('canvas'), gl = null, U = {}, dead = false, N = 15000, tgB = null;
  cv.className = 'bf-cv'; cv.setAttribute('aria-hidden', 'true');
  var S = { host: null, on: false, seen: true, raf: 0, last: 0, t: 20 + Math.random() * 30, A: 5, B: 5, m: 1, dur: 1.5, next: null, hs: new Float32Array(64), hTo: new Float32Array(64), lv: [0, 0, 0], who: 0, whoTo: 0, zm: 0, zmTo: 0, sign: 0, hand: 0, open: 0, openTo: 1, burst: 0, ex: 0, ey: 0, exTo: 0, eyTo: 0, big: 1, mx: 0.5, my: 0.5, count: N, full: false, c1: [1, 0.64, 0.29], c2: [0.55, 0.36, 0.2], n: 0, sum: 0, dpr: 1, level: null, W: 0, H: 0 };
  var PAL = [[[1, 0.60, 0.22], [0.62, 0.36, 0.16]], [[1, 0.55, 0.42], [0.72, 0.52, 0.44]]];
  function setup() {
    gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true }); if (!gl) throw new Error('no webgl2');
    var sh = function (k, src) { var x = gl.createShader(k); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }, P = gl.createProgram();
    gl.attachShader(P, sh(gl.VERTEX_SHADER, V)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, F)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); gl.useProgram(P);
    for (var i = 0, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); i < n; i++) { var nm = gl.getActiveUniform(P, i).name.replace('[0]', ''); U[nm] = gl.getUniformLocation(P, nm); }
    var d = new Float32Array(N * 4), z = 7; for (i = 0; i < d.length; i++) { z = z * 16807 % 2147483647; d[i] = z / 2147483647; }
    var at = function (name, size, data) { var b = gl.createBuffer(), l = gl.getAttribLocation(P, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); return b; };
    at('s', 4, d); tgB = at('tg', 2, new Float32Array(N * 2)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  }
  /* Grains take the place of ink: a word, or the Patronos mark. */
  function ink(draw, wide) {
    var c = document.createElement('canvas'), w = 420, h = 200, g; c.width = w; c.height = h; g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; draw(g, w, h); var px = g.getImageData(0, 0, w, h).data, on = [], o = new Float32Array(N * 2), i; for (i = 0; i < w * h; i++) if (px[i * 4 + 3] > 128) on.push(i); if (!on.length) return;
    for (i = 0; i < N; i++) { var q = on[(i * 7919) % on.length]; o[i * 2] = ((q % w + Math.random()) / w - 0.5) * wide; o[i * 2 + 1] = -((Math.floor(q / w) + Math.random()) / h - 0.5) * wide * h / w; } gl.bindBuffer(gl.ARRAY_BUFFER, tgB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o);
  }
  var damp = function (a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); };
  function step(dt) {
    S.t += dt; if (S.m < 1) { S.m = Math.min(1, S.m + dt / S.dur); if (S.m >= 1) { S.A = S.B; if (S.next != null) { var n = S.next; S.next = null; go(n); } } }
    var l = S.level ? S.level() : [0, 0, 0]; for (var i = 0; i < 3; i++) S.lv[i] = damp(S.lv[i], l[i], l[i] > S.lv[i] ? 22 : 7, dt); for (i = 0; i < 64; i++) S.hs[i] = damp(S.hs[i], S.hTo[i], 3, dt);
    S.zm = damp(S.zm, S.zmTo, 1.6, dt); S.open = damp(S.open, S.openTo, 2.4, dt); S.burst = damp(S.burst, 0, 2.2, dt); S.hand = damp(S.hand, S.handTo || 0, 2.4, dt); S.ex = damp(S.ex, S.exTo + 0.16 * Math.sin(S.t * 0.22), 3, dt); S.ey = damp(S.ey, S.eyTo + 0.05 * Math.sin(S.t * 0.31), 3, dt); if (!S.down) { S.exTo = damp(S.exTo, 0, 0.6, dt); S.eyTo = damp(S.eyTo, 0, 0.6, dt); }
    var P = PAL[S.whoTo]; for (i = 0; i < 3; i++) { S.c1[i] = damp(S.c1[i], P[0][i], 2.5, dt); S.c2[i] = damp(S.c2[i], P[1][i], 2.5, dt); }
  }
  function draw() {
    if (!S.W) return; gl.viewport(0, 0, S.W, S.H); gl.clear(gl.COLOR_BUFFER_BIT); var f = function (k, v) { gl.uniform1f(U[k], v); }; gl.uniform2f(U.res, S.W, S.H); gl.uniform2f(U.eye, S.ex, S.ey); gl.uniform2f(U.mid, S.mx, S.my); gl.uniform1i(U.A, S.A); gl.uniform1i(U.B, S.B);
    f('t', S.t); f('m', S.m); f('lv', S.lv[0]); f('lo', S.lv[1]); f('hi', S.lv[2]); f('who', S.who); f('zm', S.zm); f('px', S.dpr * (S.full ? Math.max(1.5, Math.min(S.W, S.H) / S.dpr / 250) : 1.25)); f('hand', S.hand); f('sign_', S.sign); f('open', S.open * (S.full ? 0.85 : 0.95) * Math.sqrt(15000 / S.count) * (S.full ? 1 : 0.62)); f('burst', S.burst); f('big', S.big); gl.uniform1fv(U.hs, S.hs); gl.uniform3fv(U.c1, S.c1); gl.uniform3fv(U.c2, S.c2); gl.drawArrays(gl.POINTS, 0, S.count);
  }
  function size() { if (!S.host || !gl) return; var w = S.host.clientWidth, h = S.host.clientHeight; if (!w || !h) return; S.W = Math.round(w * S.dpr); S.H = Math.round(h * S.dpr); if (cv.width !== S.W || cv.height !== S.H) { cv.width = S.W; cv.height = S.H; } }
  function frame(now) {
    if (!S.on) return; S.raf = requestAnimationFrame(frame); var raw = (now - S.last) / 1000; if (raw < (S.full ? 0.010 : 0.030)) return; S.last = now;
    if (S.full && raw < 0.25) { S.n++; S.sum += raw; if (S.n > 50) { if (S.sum / S.n > 0.030 && S.count > 5000) S.count = Math.max(5000, Math.round(S.count * 0.7)); S.n = S.sum = 0; } } step(Math.min(0.05, raw)); draw();
  }
  function run() { var want = !dead && S.host && S.host.isConnected && S.seen && !document.hidden; if (RM.matches) { if (want) { size(); S.m = 1; S.A = S.B; S.open = S.openTo; S.hs.set(S.hTo); S.hand = S.handTo || 0; S.burst = 0; S.zm = S.zmTo; step(0); draw(); } return; } if (want && !S.on) { S.on = true; S.last = performance.now(); size(); S.raf = requestAnimationFrame(frame); } else if (!want && S.on) { S.on = false; cancelAnimationFrame(S.raf); } }
  function go(k) { if (k === S.B && S.m >= 1) return; if (S.m < 1 && S.m > 0.02) { S.next = k; return; } S.B = k; S.m = 0; S.next = null; if (RM.matches) run(); }
  var io = new IntersectionObserver(function (es) { var e = es[es.length - 1]; if (e.target === S.host) { S.seen = e.isIntersecting; run(); } }), ro = new ResizeObserver(function () { size(); if (S.on || RM.matches) draw(); });
  document.addEventListener('visibilitychange', run); var lost = 0; cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost++; dead = true; cv.style.visibility = 'hidden'; if (window.__cnFx && !document.hidden) __cnFx.log('lost', 'briefing'); run(); });
  // a phone that ran out of picture memory gives it back a moment later: build the grains again and go on where they were
  cv.addEventListener('webglcontextrestored', function () { if (lost > 4) return; try { setup(); dead = false; cv.style.visibility = ''; S.W = 0; S.count = Math.max(4000, Math.round(S.count * 0.7)); if (S.A === 6 || S.B === 6) { S.A = S.B = 0; S.m = 1; S.next = null; } size(); run(); } catch (e) { console.warn('spirit', e.message); } });
  return window.__spirit = {
    get dead() { return dead; }, S: S, go: go,
    to: function (host, full) {
      if (dead) return; if (!gl) { try { setup(); } catch (e) { dead = true; console.warn('spirit', e.message); return; } } if (S.host === host) return; if (S.host) { io.unobserve(S.host); ro.unobserve(S.host); } S.host = host; S.W = 0; if (!host) return run();
      S.full = !!full; S.dpr = Math.min(devicePixelRatio || 1, full ? 2 : 1.75); if (window.__cnFx) S.dpr = __cnFx.dpr(host ? host.clientWidth : 1, host ? host.clientHeight : 1, S.dpr); S.count = full ? (S.fullN || N) : 5200; S.n = S.sum = 0; host.insertBefore(cv, host.firstChild); S.seen = true; io.observe(host); ro.observe(host); size(); run();
    },
    set: function (o) { for (var k in o) S[k] = o[k]; if (RM.matches) run(); },
    who: function (v) { S.whoTo = v; if (S.who === v) return; S.burst = 0.35; S.who = v; if (RM.matches) run(); },
    word: function (t) { if (!gl || dead) return; ink(function (g, w, h) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 92px Jost, Futura, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = '8px'; g.fillText(t, w / 2, h / 2, w - 10); }, 1.9); go(6); },
    mark: function () { var ps = document.querySelectorAll('.ilogo path'); if (!gl || dead || !ps.length) return go(0); ink(function (g, w, h) { var s = h * 0.98 / 4500; g.setTransform(s, 0, 0, -s, w / 2 - 1629 * s, h / 2 + 2206 * s); ps.forEach(function (p) { g.fill(new Path2D(p.getAttribute('d'))); }); }, 3.6); go(6); },
    drag: function (el) { var x, y; el.addEventListener('pointerdown', function (e) { if (e.target.closest('button,a,label')) return; S.down = true; x = e.clientX; y = e.clientY; S.burst = Math.max(S.burst, 0.06); }); el.addEventListener('pointermove', function (e) { if (!S.down) return; S.exTo = Math.max(-1.2, Math.min(1.2, S.exTo + (e.clientX - x) * 0.006)); S.eyTo = Math.max(-0.6, Math.min(0.6, S.eyTo + (e.clientY - y) * 0.004)); x = e.clientX; y = e.clientY; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { el.addEventListener(k, function () { S.down = false; }); }); },
    step: function (dt) { S.on = false; cancelAnimationFrame(S.raf); size(); step(dt); draw(); } // for tests: advance by hand
  };
})();
