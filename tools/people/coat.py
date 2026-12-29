import sys,time; sys.path.insert(0,'.'); from rig import *
import bmesh, render
def legs(a,J,t=1.0,x=.088,sit=False):
    for s in 'RL':
        sg=-1 if s=='R' else 1; S=J['hip'+s]; l1=np.linalg.norm(J['kn'+s]-S); l2=np.linalg.norm(J['an'+s]-J['kn'+s])
        if sit: K=np.array([sg*.105,-.37,.52]); A=np.array([sg*.105,-.40,.10])
        else: K=np.array([sg*x,-.012,S[2]-l1]); A=np.array([sg*x,.035,.085])
        K=J['kn'+s]*(1-t)+K*t; A=J['an'+s]*(1-t)+A*t; aim(a,'thigh'+s,S,K); kn=np.array(a.pose.bones['thigh'+s].tail); aim(a,'shin'+s,kn,A)
        f0=np.array([sg*.05,-.13,-.05]); f1=np.array([sg*.018,-.15,-.055]); an=np.array(a.pose.bones['shin'+s].tail); aim(a,'foot'+s,an,an+f0*(1-t)+f1*t)
def hands(a,s,curl,t=1.0):
    for i in range(5):
        for k in range(3):
            pb=a.pose.bones[f'f{i}{k}{s}']; pb.rotation_mode='XYZ'; q=curl*t*(1.35 if k<2 else .9)*(.35 if i==0 else 1); pb.matrix_basis=Matrix.Identity(4); ax=pb.bone.matrix_local.to_3x3().inverted()@HAX[s][min(i,1)]; pb.matrix_basis=Matrix.Rotation(q,4,ax)
HAX={}
def handaxes(v,p,fs,J):
    # fingers bend about the line across the knuckles; the sign is the one that brings them to the palm
    for s in 'RL':
        k=[f[0] for f in J['f'+s]]; across=Vector(k[4]-k[1]).normalized(); d=Vector(J['f'+s][2][3]-J['wr'+s]).normalized(); n=across.cross(d); thumb=Vector(k[0]-J['wr'+s]); 
        HAX[s]=[Vector((0,0,1)),across]
def garment(ob,v,p,fs,kind,ease=.024,hem=.52,flare=1.0):
    """a coat cut from the body's own shape, a little bigger all over, with a skirt to it"""
    sets={R['torso'],R['belly'],R['uarmR'],R['uarmL'],R['farmR'],R['farmL']}; me=ob.data
    bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); dl=bm.verts.layers.deform.active; bmesh.ops.delete(bm,geom=[f for f,s in zip(list(bm.faces),fs) if s not in sets],context='FACES')
    bm.normal_update(); N={x:x.normal.copy() for x in bm.verts}
    for _ in range(6): N={x:sum((N[e.other_vert(x)] for e in x.link_edges),N[x]).normalized() for x in bm.verts}
    for x in bm.verts: x.co+=N[x]*ease
    # smooth away the muscles: this is cloth, not skin
    for _ in range(22):
        c={x:(sum((e.other_vert(x).co for e in x.link_edges),Vector())/len(x.link_edges)) for x in bm.verts if not x.is_boundary}
        for x,y in c.items(): x.co=x.co.lerp(y,.5)
    for x in bm.verts: x.co+=N[x]*.004
    lo=[x for x in bm.verts if x.is_boundary and .85<x.co.z<1.15 and abs(x.co.x)<.24]; le=[e for e in bm.edges if e.is_boundary and e.verts[0] in lo and e.verts[1] in lo]; z0=sum(x.co.z for x in lo)/len(lo); print('## hem loop',len(lo),z0)
    n=max(1,round((z0-hem)/.034)); cur=le; base={x:x.co.copy() for x in lo}; m={x:x for x in lo}
    for i in range(1,n+1):
        r=bmesh.ops.extrude_edge_only(bm,edges=cur); nv=[g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]; ne=[g for g in r['geom'] if isinstance(g,bmesh.types.BMEdge) and all(q in nv for q in g.verts)]
        t=i/n; z=z0+(hem-z0)*t; prev=dict(m); byco={tuple(round(q,6) for q in x.co):k for k,x in prev.items()}; m={}
        for x in nv: m[byco[tuple(round(q,6) for q in x.co)]]=x
        for k,x in m.items():
            b=base[k]; a=math.atan2(b.y+.012,b.x); d=(z0-z); w=min(1,d/.10); hx=.200+ .10*flare*d; hy=.165+.12*flare*d; e=Vector((math.cos(a)*hx,math.sin(a)*hy-.012)); u=Vector((b.x,b.y)).lerp(e,w); x.co=(u.x,u.y,z)
            for g,wt in k[dl].items(): x[dl][g]=wt
        cur=ne
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); g=bpy.data.meshes.new('coat'); bm.to_mesh(g); bm.free(); o=bpy.data.objects.new('coat',g); bpy.context.scene.collection.objects.link(o)
    for q in ob.vertex_groups: o.vertex_groups.new(name=q.name)
    pin=o.vertex_groups.new(name='pin'); zt=1.47
    es={}; 
    for q in g.polygons:
        for k in q.edge_keys: es[k]=es.get(k,0)+1
    neck=set(i for k,c in es.items() if c==1 for i in k if g.vertices[i].co.z>1.35 and abs(g.vertices[i].co.x)<.12); ring2=set(i for q in g.polygons if set(q.vertices)&neck for i in q.vertices)
    cuff=set(i for k,c in es.items() if c==1 for i in k if abs(g.vertices[i].co.x)>.3)
    pin.add(list(neck),1,'REPLACE'); pin.add(list(ring2-neck),.6,'REPLACE'); pin.add(list(cuff),.15,'REPLACE'); print('## neck',len(neck),'cuff',len(cuff))
    return o
def simulate(ob,a,o,pose,frames=(1,45),sub=1,stiff=(15,12,6,float(__import__('os').environ.get('B','10'))),mass=.35):
    S=bpy.context.scene; S.frame_start=1; S.frame_end=frames[1]
    m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=sub; 
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='sub')
    m=o.modifiers.new('arm','ARMATURE'); m.object=a; pose(1.0); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
    rest=[x.co.copy() for x in o.data.vertices]; pm=o.evaluated_get(dg).to_mesh(); posed=[x.co.copy() for x in pm.vertices]; o.modifiers.remove(m)
    # start from the body's pose, but with the cloth's own size: it settles into folds by itself
    for x,c in zip(o.data.vertices,posed): x.co=c
    o.shape_key_add(name='Basis'); r=o.shape_key_add(name='rest'); r.value=0
    for i,c in enumerate(rest): r.data[i].co=c
    c=ob.modifiers.new('col','COLLISION'); ob.collision.thickness_outer=.006; ob.collision.thickness_inner=.05; ob.collision.cloth_friction=8; ob.collision.damping=.6
    k=o.modifiers.new('cloth','CLOTH'); s=k.settings; s.quality=int(__import__('os').environ.get('Q','5')); s.mass=mass; s.tension_stiffness,s.compression_stiffness,s.shear_stiffness,s.bending_stiffness=stiff; s.tension_damping=s.compression_damping=s.shear_damping=12; s.bending_damping=1.5; s.air_damping=1.5; s.vertex_group_mass='pin'; s.pin_stiffness=1; s.rest_shape_key=o.data.shape_keys.key_blocks['rest']
    c=k.collision_settings; c.collision_quality=2; c.distance_min=.005; c.use_self_collision=bool(int(__import__('os').environ.get('SELF','0'))); c.self_distance_min=.004; c.self_friction=6
    k.point_cache.frame_start=1; k.point_cache.frame_end=frames[1]; T=time.time()
    for f in range(1,frames[1]+1):
        S.frame_set(f)
        if f in (2,10,30,50): print('## f',f,round(time.time()-T,1),flush=True)
    print('## sim',round(time.time()-T,1),'s',len(o.data.vertices))
    dg=bpy.context.evaluated_depsgraph_get(); return bpy.data.meshes.new_from_object(o.evaluated_get(dg))
def matt(o,c): 
    m=bpy.data.materials.new('m'); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(*c,1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.8; o.data.materials.clear(); o.data.materials.append(m)
if __name__=='__main__':
    sex,rk,lk,hem=sys.argv[1:5]; ob,v,p,fs=body(sex); J=joints(v,p,fs); a=rig(ob,J); handaxes(v,p,fs,J); o=garment(ob,v,p,fs,'coat',hem=float(hem))
    def pose(t): legs(a,J,t); pose_arm(a,J,'R',rk,t); pose_arm(a,J,'L',lk,t); hands(a,'R',POSE[rk]['curl'],t); hands(a,'L',POSE[lk]['curl'],t)
    g=simulate(ob,a,o,pose); q=bpy.data.objects.new('done',g); bpy.context.scene.collection.objects.link(q); o.hide_render=True; g.shade_smooth(); matt(q,(.05,.07,.12)); matt(ob,(.5,.35,.27))
    nm=f'{sex}_{rk}_{lk}_{hem}'; np.savez(f'./{nm}.npz',v=np.array([x.co[:] for x in g.vertices],'f')); render.shot(f'./shots/c_{nm}.png',[(1.2,-4.0,1.3),(-2.5,3.0,1.3)],look=(0,0,.95),lens=70,res=(500,800))
