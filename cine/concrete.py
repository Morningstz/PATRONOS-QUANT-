# Makes cine/concrete.webp: one tile of board-marked concrete, only light and dark on transparent, so it works on any colour. Run by hand.
import numpy as np
from PIL import Image, ImageFilter
N=288; r=np.random.default_rng(7)
def noise(sx,sy):
    a=Image.fromarray((r.random((N,N))*255).astype('uint8')); t=Image.new('L',(N*3,N*3))
    for i in range(3):
        for j in range(3): t.paste(a,(i*N,j*N))
    f=np.asarray(t,float)
    for ax,s in ((1,sx),(0,sy)):
        k=np.exp(-np.arange(-int(3*s)-1,int(3*s)+2)**2/(2*s*s+1e-6)); k/=k.sum(); f=np.apply_along_axis(lambda v:np.convolve(v,k,'same'),ax,f)
    f=f[N:2*N,N:2*N]; return (f-f.mean())/f.std()
g=noise(26,.8)*.42+noise(1.0,34)*.40+noise(16,16)*.40
for y in range(0,N,48): g[y]-=1.7; g[(y+1)%N]+=.8; g[y:y+48]+=r.normal()*.16          # boards
for x,y in ((60,72),(204,72),(132,216),(276,216)):                                     # holes the ties left
    yy,xx=np.mgrid[:N,:N]; d=np.hypot(xx-x,yy-y); g-=2.6*np.clip(3.4-d,0,1); g+=.8*np.clip(1-abs(d-4.4),0,1)*(yy>y)
a=(np.clip(np.abs(g)*13,0,70)//6*6).astype('uint8'); c=np.where(g>0,255,0).astype('uint8')
Image.fromarray(np.dstack([c,np.where(g>0,236,0).astype('uint8'),np.where(g>0,214,0).astype('uint8'),a])).save('cine/concrete.webp',quality=40,alpha_quality=28,method=6)
