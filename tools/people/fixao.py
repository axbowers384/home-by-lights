import sys; sys.path.insert(0,'.'); import numpy as np, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
"""How closed-in every spot is, from whichever side of the cloth can be seen, with its normal turned to that side"""
n=sys.argv[1]; d=dict(np.load(f'./out/{n}.npz')); P=sorted({k.split('|')[0] for k in d if '|' in k}); V=np.vstack([d[p+'|v'] for p in P]); F=[];k=0
for p in P: F.append(d[p+'|f']+k); k+=len(d[p+'|v'])
T=BVHTree.FromPolygons(V.tolist(),np.vstack(F).tolist()); r=np.random.default_rng(3).normal(size=(64,3)); r/=np.linalg.norm(r,axis=1)[:,None]
for p in P:
    v,f=d[p+'|v'],d[p+'|f']; N=np.zeros_like(v); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(N,f[:,i],fn) for i in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]; A=np.zeros((len(v),2))
    for i in range(len(v)):
        for e,s in enumerate((1,-1)):
            m=N[i]*s; q=r*np.where(r@m<0,-1,1)[:,None]; o=Vector(v[i]+m*.004); w=t=0
            for z in q[:32]:
                c=float(z@m); t+=c; h=T.ray_cast(o,Vector(z),.35); w+=c*(1 if h[0] is None else min(1,h[3]/.35)**.7)
            A[i,e]=w/max(t,1e-9)
    # a piece of cloth faces one way all over: go by what most of it says
    par=np.arange(len(v))
    def find(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for a,b,c in f:
        x,y,z=find(a),find(b),find(c); par[y]=x; par[find(z)]=x
    c=np.array([find(i) for i in range(len(v))]); g=A[:,1]-A[:,0]; tot=np.zeros(len(v)); np.add.at(tot,c,g); flip=tot[c]>0; best=np.where(flip,A[:,1],A[:,0]); d[p+'|ao']=np.maximum(best,A.max(1)*.8); d[p+'|n']=np.where(flip[:,None],-N,N)
np.savez(f'./out/{n}.npz',**d); print('##',n)
