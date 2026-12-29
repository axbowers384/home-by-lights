"""A square of heavy cloth pushed together from all sides, to photograph its creases. Writes h_<seed>.npz"""
import bpy, numpy as np, sys, time
seed=int(sys.argv[1]); N=int(sys.argv[2]); FR=int(sys.argv[3]); rng=np.random.default_rng(seed); bpy.ops.wm.read_factory_settings(use_empty=True)
g=np.linspace(-.5,.5,N); X,Y=np.meshgrid(g,g); 
def nz(s):
    f=np.zeros((N,N)); 
    for _ in range(40): a,p=rng.uniform(0,6.28,2); w=rng.uniform(.5,1)*s; f+=np.cos((X*np.cos(a)+Y*np.sin(a))*w+p)
    return f/40**.5
Z=.004*nz(40)+.002*nz(110)+.02
v=np.c_[X.ravel(),Y.ravel(),Z.ravel()]; i=np.arange(N*N).reshape(N,N); f=np.c_[i[:-1,:-1].ravel(),i[:-1,1:].ravel(),i[1:,1:].ravel(),i[1:,:-1].ravel()]
m=bpy.data.meshes.new('c'); m.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('c',m); S=bpy.context.scene; S.collection.objects.link(o); S.frame_end=FR
edge=[int(q) for q in np.unique(np.r_[i[0],i[-1],i[:,0],i[:,-1]])]; 
# a few places caught, as a sleeve is by the arm inside it
pins=[int(i[a,b]) for a,b in rng.integers(6,N-6,(26,2))]; vg=o.vertex_groups.new(name='p'); vg.add(edge+pins,1,'REPLACE')
o.shape_key_add(name='a'); k=o.shape_key_add(name='b'); q=v.copy(); sx,sy=.90,.93; q[:,0]*=sx; q[:,1]*=sy
for a in pins: q[a,2]=.004; q[a,:2]+=rng.normal(0,.006,2)
k.data.foreach_set('co',q.ravel()); k.value=0; k.keyframe_insert('value',frame=1); k.value=1; k.keyframe_insert('value',frame=int(FR*.7))
bpy.ops.mesh.primitive_plane_add(size=3); p=bpy.context.object; p.modifiers.new('c','COLLISION'); p.collision.thickness_outer=.002; p.collision.cloth_friction=8
c=o.modifiers.new('k','CLOTH'); s=c.settings; s.quality=5; s.mass=.4; s.tension_stiffness=s.compression_stiffness=25; s.shear_stiffness=8; s.bending_stiffness=float(sys.argv[4]); s.vertex_group_mass='p'; s.pin_stiffness=1; s.effector_weights.gravity=.35
c.collision_settings.distance_min=.002; c.point_cache.frame_end=FR
t=time.time()
for fr in range(1,FR+1): S.frame_set(fr); bpy.context.view_layer.update()
e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; a=np.empty(N*N*3); e.vertices.foreach_get('co',a); a=a.reshape(-1,3); np.savez(f'h_{seed}.npz',v=a,N=N); print('took',time.time()-t,a[:,2].min(),a[:,2].max(),a[:,2].std())
