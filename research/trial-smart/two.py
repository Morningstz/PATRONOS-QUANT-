import sys; from lib import *
ex,rows=load(sys.argv[1])
P=lambda f:f['pass']; C={'LIVE':P,'4h':lambda f:P(f) and f['h4']>0,'30d':lambda f:P(f) and f['r30']>0,'4h & 30d':lambda f:P(f) and f['h4']>0 and f['r30']>0,'4h or 30d':lambda f:P(f) and(f['h4']>0 or f['r30']>0),
'wide: 4h&30d':lambda f:f['h4']>0 and f['r30']>0,'wide: 4h&30d or live':lambda f:P(f) or(f['h4']>0 and f['r30']>0),'wide: top half +4h&30d':lambda f:f['my']>.7 and f['h4']>0 and f['r30']>0,'pass or my>.8 ; 4h&30d':lambda f:(P(f) or f['my']>.8) and f['h4']>0 and f['r30']>0,'pass or my>.8 ; 4h|30d':lambda f:(P(f) or f['my']>.8) and (f['h4']>0 or f['r30']>0),'pass or my>.8 ; 4h':lambda f:(P(f) or f['my']>.8) and f['h4']>0,'pass or my>.8 ; 30d':lambda f:(P(f) or f['my']>.8) and f['r30']>0,'my>.8':lambda f:P(f) or f['my']>.8}
for k,g in C.items():
    q=[r for r in rows if g(r['f'])]
    for e in (0,5): print(line(k+(' lock2' if e else ''),sim(q,e)))
print('adaptive exits (30d trend with me -> wide, else live)'); q=[r for r in rows if P(r['f'])]
print(line('30d: lock2 else live',sim(q,exf=lambda r:5 if r['f']['r30']>0 else 0))); print(line('30d: nolock else tr3',sim(q,exf=lambda r:1 if r['f']['r30']>0 else 3))); print(line('busy: lock2 else live',sim(q,exf=lambda r:5 if r['f']['volr']>1 else 0))); print(line('quiet: lock2 else live',sim(q,exf=lambda r:5 if r['f']['volr']<=1 else 0)))
