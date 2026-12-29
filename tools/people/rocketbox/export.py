"""Takes one Rocketbox person apart for the game: corners, bones and weights. export.py <name>  ->  out/<name>.npz"""
import bpy, glob, sys, numpy as np
R='/home/user/microsoft/microsoft-rocketbox/Assets/'; F=np.array([-1,-1,1.])
BODY=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L Clavicle','L UpperArm','L Forearm','L Hand','R Clavicle','R UpperArm','R Forearm','R Hand','L Thigh','L Calf','L Foot','L Toe0','R Thigh','R Calf','R Foot','R Toe0','MJaw','LEye','REye','LEyeBlinkTop','REyeBlinkTop']
FING=[f'{s} Finger{a}{b}' for s in 'LR' for a in range(5) for b in ('','1','2')]; BONES=BODY+FING; IX={b:i for i,b in enumerate(BONES)}
def rig(o):
    M=np.array(o.matrix_world)[:3,:3]; M=M/np.linalg.norm(M,axis=0); bs=o.data.bones; heads=[];rot=[];par=[]
    for n in BONES:
        b=bs.get('Bip01 '+n)
        if b is None: heads.append([0,0,0]);rot.append(np.eye(3));par.append(0);continue
        heads.append(np.array(o.matrix_world@b.head_local)*F); rot.append(F[:,None]*(M@np.array(b.matrix_local)[:3,:3])*1.0); p=b.parent
        while p and p.name[6:] not in IX: p=p.parent
        par.append(IX[p.name[6:]] if p else -1)
    return np.array(heads),np.array(rot),np.array(par)
def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.wm.fbx_import(filepath=f); return [o for o in bpy.context.scene.objects if o.type=='ARMATURE'][0]
if __name__=='__main__':
    n=sys.argv[1]; o=load([g for g in glob.glob(R+f'Avatars/*/{n}/Export/*.fbx') if 'facial' not in g][0]); H,Q,P=rig(o)
    vs=[];ix=[];mats=[]
    for m in [x for x in bpy.context.scene.objects if x.type=='MESH']:
        d=m.data; d.calc_loop_triangles(); W=np.array(m.matrix_world); co=np.array([v.co[:] for v in d.vertices])@W[:3,:3].T+W[:3,3]; nr=np.array([c.vector[:] for c in d.corner_normals])@W[:3,:3].T; nr/=np.linalg.norm(nr,axis=1)[:,None]; uv=np.array([l.uv[:] for l in d.uv_layers[0].data]); names={g.index:g.name[6:] for g in m.vertex_groups}
        J=np.zeros((len(co),4),int);K=np.zeros((len(co),4))
        for v in d.vertices:
            w={}
            for g in v.groups:
                q=names[g.group]
                if q not in IX: b=o.data.bones.get('Bip01 '+q); 
                while q not in IX: b=b.parent; q=b.name[6:]
                w[IX[q]]=w.get(IX[q],0)+g.weight
            t=sorted(w.items(),key=lambda a:-a[1])[:4]; s=sum(a[1] for a in t) or 1
            for k,(a,b) in enumerate(t): J[v.index,k]=a;K[v.index,k]=b/s
        sl=[s.name for s in m.material_slots]; print(sl,len(co),len(d.loop_triangles))
        for t in d.loop_triangles:
            if 'glass' in sl[t.material_index]: continue
            k=[1 if 'head' in sl[t.material_index] else 2 if 'opacity' in sl[t.material_index] else 0][0]
            for l,v in zip(t.loops,t.vertices): vs.append(np.r_[co[v]*F,nr[l]*F,uv[l],J[v],K[v],k])
    A=np.round(np.array(vs),5); U,inv=np.unique(A,axis=0,return_inverse=True); I=inv.reshape(-1,3); s=U[I[:,0],16]; I=I[np.argsort(s,kind='stable')]; cnt=[int((s==k).sum()) for k in(0,1,2)]
    np.savez(f'out/{n}.npz',v=U,i=I,cnt=cnt,H=H,Q=Q,P=P); print(n,len(U),len(I),cnt,'height',U[:,2].max())
