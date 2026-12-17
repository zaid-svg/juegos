"""Deterministic lightweight walnut albedo and bump texture, seamless plank layout."""
from PIL import Image
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parent.parent/'assets/room';root.mkdir(exist_ok=True)
rng=np.random.default_rng(42);N=1024
def noise(w,h):
 a=Image.fromarray(np.uint8(rng.random((h,w))*255));return np.asarray(a.resize((N,N),Image.Resampling.BICUBIC),dtype=float)/255-.5
x,y=np.meshgrid(np.arange(N),np.arange(N));grain=noise(280,9)*.6+noise(130,17)*.5+noise(75,5)*.4+noise(360,90)*.13
w=128;boards=x//w;local=x%w;phase=(y+boards*159)%512
flow=x*.18+noise(18,9)*6+3*np.sin(y*.008+boards*2)
grain+=np.sin(flow*8)*.055+np.sin(flow*2.3)*.05
for i in range(8):
 cx=i*w+rng.integers(30,100);cy=rng.integers(100,950);d=np.sqrt(((x-cx)/1.0)**2+((y-cy)/4.4)**2);mask=np.exp(-d*d/700);grain+=mask*(.10*np.sin(d*.55)-.12)
colors=np.array([[111,72,47],[125,83,55],[105,64,42],[137,93,61],[115,76,53],[128,83,52],[103,66,44],[122,80,51]])
base=colors[boards]+((phase<256).astype(float)*7-3)[...,None]
edge=np.minimum(np.minimum(local,127-local),np.minimum(phase,511-phase));seam=np.clip(1-edge/2.2,0,1)
col=base*(1+grain[...,None]*.70)-seam[...,None]*40+noise(70,70)[...,None]*8
bump=150+grain*50-seam*83
Image.fromarray(np.uint8(np.clip(col,0,255))).save(root/'wood-color.webp',quality=88)
Image.fromarray(np.uint8(np.clip(bump,0,255))).save(root/'wood-height.webp',quality=83)
