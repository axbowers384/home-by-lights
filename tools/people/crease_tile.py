import numpy as np, sys
from PIL import Image
from scipy.interpolate import griddata
z=np.load(f'h_{sys.argv[1]}.npz'); v=z['v']; R=768
g=np.linspace(-.42,.42,R); X,Y=np.meshgrid(g,g); H=griddata(v[:,:2],v[:,2],(X,Y)); np.save(f'g_{sys.argv[1]}.npy',H)
d=.84/R; gy,gx=np.gradient(H,d); n=np.dstack([-gx,-gy,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2)[:,:,None]; L=np.array([.6,.5,.62]); Image.fromarray((np.clip((n@L),0,1)*255).astype('u1')).save(f's_{sys.argv[1]}.png')

import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as G, zoom
def tile(H,m=.22):
    R=len(H); w=int(R*m); n=R-w; t=np.linspace(0,1,w); t=t*t*(3-2*t)
    a=H[:n].copy(); a[:w]=H[:w]*t[:,None]+H[n:n+w]*(1-t[:,None]); b=a[:,:n].copy(); b[:,:w]=a[:,:w]*t+a[:,n:n+w]*(1-t); return b
H=np.load(f'g_{sys.argv[1]}.npy'); H=G(np.nan_to_num(H,nan=np.nanmean(H)),4.0); H=H-G(H,75); H=tile(H); H=H-H.mean(); S=.84*len(H)/768; H=zoom(H,1024/len(H),order=3,mode='grid-wrap',grid_mode=True); d=S/1024; print('size',S,'std',H.std())
gy,gx=np.gradient(np.pad(H,2,mode='wrap'),d); gx,gy=gx[2:-2,2:-2],gy[2:-2,2:-2]; np.save('H.npy',H)
cav=np.clip(.5+ (H-G(H,22,mode='wrap'))/.012,0,1); np.savez('t.npz',gx=gx,gy=gy,cav=cav,S=S)
n=np.dstack([-gx,-gy,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2)[:,:,None]; a=np.clip(n@np.array([.6,.5,.62]),0,1)*.7+cav*.3; Image.fromarray((np.tile(a,(2,2))*255).astype('u1')).resize((1000,1000)).save('t.jpg'); print(np.percentile(np.hypot(gx,gy),[50,90,99]))
