import numpy as np
from PIL import Image
def mhhead():
    b=np.load('x/usr/share/makehuman/data/3dobjs/base.npz',allow_pickle=True); V=b['coord'].astype(float)*.1; g=b['group']; f=b['fvert'][g==0]; fu=b['fuvs'][g==0]; uv=b['texco'].astype(float)
    top=V[f].mean(1)[:,1]; k=top>V[f][:,:,1].max()-.42; f=f[k]; fu=fu[k]; P=np.c_[V[:,0],V[:,2],V[:,1]]   # x, forward y, up z
    return P,f,uv,fu,b
def tris(f): return np.vstack([f[:,[0,1,2]],f[:,[0,2,3]]])
def raster(p2,z,T,W,H):
    """p2 pixel coords, z larger is nearer. gives tri index and barycentrics"""
    I=-np.ones((H,W),int); Z=np.full((H,W),-1e9); B=np.zeros((H,W,3))
    for t,(a,b,c) in enumerate(T):
        q=p2[[a,b,c]]; x0,y0=np.floor(q.min(0)).astype(int); x1,y1=np.ceil(q.max(0)).astype(int); x0=max(x0,0);y0=max(y0,0);x1=min(x1,W-1);y1=min(y1,H-1)
        if x0>x1 or y0>y1: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(d)<1e-12: continue
        u=((q[1,1]-q[2,1])*(X-q[2,0])+(q[2,0]-q[1,0])*(Y-q[2,1]))/d; v=((q[2,1]-q[0,1])*(X-q[2,0])+(q[0,0]-q[2,0])*(Y-q[2,1]))/d; w=1-u-v; ok=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6); zz=u*z[a]+v*z[b]+w*z[c]; s=ok&(zz>Z[Y,X]); 
        Y=Y[s];X=X[s]; Z[Y,X]=zz[s]; I[Y,X]=t; B[Y,X]=np.c_[u[s],v[s],w[s]]
    return I,B,Z
def sample(im,uv):
    H,W=im.shape[:2]; x=np.clip(uv[:,0]*W-.5,0,W-1.001); y=np.clip((1-uv[:,1])*H-.5,0,H-1.001); i=x.astype(int); j=y.astype(int); a=(x-i)[:,None]; b=(y-j)[:,None]; return (im[j,i]*(1-a)+im[j,i+1]*a)*(1-b)+(im[j+1,i]*(1-a)+im[j+1,i+1]*a)*b
