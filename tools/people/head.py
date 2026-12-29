"""The head both sexes share: one shape with two sets of positions. Writes head.npz (facing +y, like the game)"""
import sys; sys.path.insert(0,'.'); from rig import *
from mathutils.bvhtree import BVHTree
KEEP={17,22,7,8,2,3,4,5}
m=body('m'); V=[m[1].copy()]; P=[list(q) for q in m[2]]; fs=m[3].copy(); V.append(body('f')[1].copy())
P=[(q,s) for q,s in zip(P,fs) if len(q)==4 and (s in KEEP or (s==1 and V[0][q][:,2].mean()>1.43 and abs(V[0][q][:,0].mean())<.15))]
# the biggest piece only
import collections
par={}; 
def find(x):
    while par.setdefault(x,x)!=x: par[x]=par[par[x]]; x=par[x]
    return x
for q,_ in P:
    for i in q[1:]: par[find(q[0])]=find(i)
big=collections.Counter(find(q[0]) for q,_ in P).most_common(1)[0][0]; P=[x for x in P if find(x[0][0])==big]
ids=sorted({i for q,_ in P for i in q}); k={x:i for i,x in enumerate(ids)}; out=[]
for v in V:
    fresh(); g=bpy.data.meshes.new('h'); g.from_pydata(v[ids].tolist(),[],[[k[i] for i in q] for q,_ in P]); a=g.attributes.new('fs','INT','FACE'); a.data.foreach_set('value',[int(s) for _,s in P]); o=bpy.data.objects.new('h',g); bpy.context.scene.collection.objects.link(o)
    s=o.modifiers.new('s','SUBSURF'); s.levels=1; s.subdivision_type='CATMULL_CLARK'; e=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); w=np.array([x.co[:] for x in e.vertices]); f=np.array([list(q.vertices) for q in e.polygons]); sf=np.empty(len(f),'i'); e.attributes['fs'].data.foreach_get('value',sf); out.append((w,f,sf))
assert np.array_equal(out[0][1],out[1][1]); f=out[0][1]; sf=out[0][2]
def ao(v,f):
    T=BVHTree.FromPolygons(v.tolist(),f.tolist()); N=np.zeros_like(v); n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]); [np.add.at(N,f[:,i],n) for i in range(4)]; N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]; r=np.random.default_rng(1).normal(size=(90,3)); r/=np.linalg.norm(r,axis=1)[:,None]; A=np.zeros(len(v)); X=np.zeros(len(v))
    for i in range(len(v)):
        d=r*np.sign(r@N[i])[:,None]; o=Vector(v[i]+N[i]*.0008); w=t=0; e=0
        for q in d:
            c=float(q@N[i]); t+=c; h=T.ray_cast(o,Vector(q)); e+=h[0] is None; w+=c*(1 if h[0] is None else min(1,h[3]/.12)**.6)
        A[i]=w/t; X[i]=e/len(r)
    return A,X
A=[ao(o[0],f) for o in out]; a=np.minimum(A[0][0],A[1][0]); X=np.maximum(A[0][1],A[1][1]); keep=[i for i,q in enumerate(f) if X[q].max()>.03]; f=f[keep]; sf=sf[keep]; u=np.unique(f); m_=-np.ones(len(a),int); m_[u]=range(len(u)); f=m_[f]; ear=np.zeros(len(u),bool); 
for q,s in zip(f,sf):
    if s in (4,5): ear[q]=True
v=[o[0][u]*[-1,-1,1] for o in out]; print('##',len(u),len(f)); np.savez('./head.npz',m=v[0],f=v[1],q=f,ao=a[u],ear=ear)
