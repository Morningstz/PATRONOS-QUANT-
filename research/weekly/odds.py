# The odds of +100% in a week at each risk per trade and weekly floor: the strategy as it runs (best 30% of the signals, 24 places, a tenth of the profit added). No day stop.
import sys; sys.path.insert(0,'.')
import numpy as np, often as O, sizing as Z, week as W
from sizing2 import ST,OLD
from chain import runs
A=W.arr(O.kept(.3))
print('b a floor | 23-26: hit avg med win floorhit | avg bad fills | 12w med, below half, doubled | 21-22 hit')
for b in(.005,.0075,.01,.015,.02,.03,.05):
  for f in(.7,.5,.2):
    if f==.2 and b<.02: continue
    o=Z.go(A,ST,3,.1,b,24,f,0.); x=Z.go(A,ST,3,.1,b,24,f,.001); z=o[~OLD]; w=np.maximum(z[:,0],.001); r=runs(w,12); y=x[~OLD]
    print(f'{b:.4f} .1 {f} | {(z[:,1]==1).mean():.3f} {w.mean()-1:+.3f} {np.median(w)-1:+.3f} {(w>1).mean():.2f} {(z[:,1]==2).mean():.2f} | {(y[:,1]==1).mean():.3f} {y[:,0].mean()-1:+.3f} | {np.median(r)-1:+.2f} {(r<.5).mean():.2f} {(r>2).mean():.2f} | {(o[OLD][:,1]==1).mean():.3f}',flush=True)
