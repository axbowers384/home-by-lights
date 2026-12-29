import bpy,sys,math,random,os,bmesh,json,numpy as np
from mathutils import Vector as V, Matrix as M, Euler
PH=os.environ.get('SCANS','scans').rstrip('/')+'/'   # m/<name>/<name>.gltf and tex/<name>-c.jpg, -n.jpg, -r.jpg, from Poly Haven
ROCKET=os.environ.get('ROCKET','microsoft-rocketbox').rstrip('/')+'/'   # github.com/microsoft/Microsoft-Rocketbox
def wipe():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for f in (bpy.context.scene,): f.frame_start=1
def link(o): bpy.context.scene.collection.objects.link(o); return o
def active(o):
    for q in bpy.data.objects: q.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o
def mat(layer,tint=(1,1,1),m=None):
    """a surface: the name of a picture (a layer), or m, a number from the game's own list"""
    n=f'{layer}|{m}|{tint}'; k=bpy.data.materials.get(n)
    if k: return k
    k=bpy.data.materials.new(n); k.use_nodes=True; b=k.node_tree.nodes['Principled BSDF']; k['layer']=layer or ''; k['m']=-1 if m is None else m; k['tint']=list(tint)
    f=layer and pic(layer)
    if f:
        t=k.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(f,check_existing=True); x=k.node_tree.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; k.node_tree.links.new(t.outputs[0],x.inputs[6]); x.inputs[7].default_value=(*tint,1); k.node_tree.links.new(x.outputs[2],b.inputs[0]); b.inputs['Roughness'].default_value=.8
    else: b.inputs[0].default_value=(*tint,1); b.inputs['Roughness'].default_value=.4; b.inputs['Metallic'].default_value=1 if m==4 else 0
    return k
TEX={}
def pic(layer):
    if layer in TEX: return TEX[layer]
    for f in (f'tex/{layer}.png',f'{PH}tex/{layer}-c.jpg'):
        if os.path.exists(f): return f
def join(objs):
    active(objs[0]); [o.select_set(True) for o in objs]; bpy.ops.object.join(); return bpy.context.view_layer.objects.active
def model(name,only=None,no=(),tint=(1,1,1),layer=None):
    """a scanned model with its feet on the ground, one object"""
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}m/{name}/{name}.gltf'); bpy.context.view_layer.update(); new=[o for o in bpy.data.objects if o not in b]; keep=[]
    for o in new:
        if o.type!='MESH' or (only and not any(k in o.name for k in only)) or any(k in o.name for k in no): continue
        o.data=o.data.copy(); o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=M(); keep.append(o)
        for i,s in enumerate(o.data.materials):
            g='glass' in s.name.lower()
            if g: o.data.materials[i]=None; continue
            base=s.name.split('.')[0]
            l=layer or (name if len(set(x.name for x in o.data.materials if x))==1 and len(new)<99 and not base.endswith(('_leaves','_paper')) else base)
            if s.use_nodes:
                for q in s.node_tree.nodes:
                    if q.type=='BSDF_PRINCIPLED' and q.inputs[0].links:
                        w=q.inputs[0].links[0].from_node
                        while w.type!='TEX_IMAGE': w=[i.links[0].from_node for i in w.inputs if i.links][0]
                        TEX[l]=bpy.path.abspath(w.image.filepath)
            o.data.materials[i]=mat(l,tint)
    for o in new:
        if o not in keep: bpy.data.objects.remove(o)
    o=join(keep); lo,hi=box(o); o.data.transform(M.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2]))); return o
def pts(o): a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def box(o): p=pts(o); return p.min(0),p.max(0)
def put(o,x=0,y=0,z=0,turn=0,tip=0,roll=0,s=1):
    if not hasattr(s,'__len__'): s=(s,)*3
    o.data.transform(M.Translation((x,y,z))@Euler((tip,roll,turn)).to_matrix().to_4x4()@M.Diagonal((*s,1))); return o
def copy(o): q=o.copy(); q.data=o.data.copy(); return link(q)
def ground(o): lo,_=box(o); return put(o,z=-lo[2])
def mesh(name,verts,faces,uvs=None,k=None,smooth=True,out=False):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in verts],[],faces); u=m.uv_layers.new(name='UVMap')
    if uvs is not None:
        for p in m.polygons:
            for l,c in zip(p.loop_indices,uvs[p.index]): u.data[l].uv=c
    if k: m.materials.append(k)
    if out: b=bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(m); b.free()
    m.polygons.foreach_set('use_smooth',[smooth]*len(m.polygons)); m.update(); return link(bpy.data.objects.new(name,m))
def lathe(prof,k,seg=40,ut=1,vt=None,cap=False,sharp=None):
    v=[];f=[];uv=[]; n=len(prof); d=[0]
    for a,b in zip(prof,prof[1:]): d.append(d[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
    vt=vt or 1/d[-1]
    for i in range(seg): 
        a=i/seg*math.tau; v+=[(math.cos(a)*r,math.sin(a)*r,z) for r,z in prof]
    for i in range(seg):
        for j in range(n-1): f.append((i*n+j,((i+1)%seg)*n+j,((i+1)%seg)*n+j+1,i*n+j+1)); uv.append([(i/seg*ut,d[j]*vt),((i+1)/seg*ut,d[j]*vt),((i+1)/seg*ut,d[j+1]*vt),(i/seg*ut,d[j+1]*vt)])
    o=mesh('lathe',v,f,uv,k); edge(o,sharp or 40); return o
def edge(o,deg=40):
    active(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg)); return o
def path(P,r,k,sides=7,ul=8,closed=False,twist=0):
    P=[V(p) for p in P]; v=[];f=[];uv=[]; n=len(P); d=0; ds=[]; up=None
    for i,p in enumerate(P):
        a=P[(i-1)%n] if closed or i else p; b=P[(i+1)%n] if closed or i<n-1 else p; t=(b-a).normalized()
        if up is None: up=t.orthogonal()
        up=(up-t*up.dot(t)).normalized(); w=t.cross(up); rr=r[i] if hasattr(r,'__len__') else r
        for j in range(sides): a=j/sides*math.tau+i*twist; v.append(p+(up*math.cos(a)+w*math.sin(a))*rr)
        ds.append(d); d+=(P[(i+1)%n]-p).length
    ds.append(d)
    for i in range(n if closed else n-1):
        for j in range(sides): q=(j+1)%sides; e=((i+1)%n)*sides; f.append((i*sides+j,i*sides+q,e+q,e+j)); uv.append([(ds[i]*ul,j/sides),(ds[i]*ul,(j+1)/sides),(ds[i+1]*ul,(j+1)/sides),(ds[i+1]*ul,j/sides)])
    return mesh('path',v,f,uv,k)
def plank(a,b,c,k,scale=1.5,bev=.004,seed=0):
    """a box, half sizes a b c, standing on the ground, with photographed grain along the longest way"""
    bpy.ops.mesh.primitive_cube_add(size=2); o=bpy.context.object; o.data.transform(M.Diagonal((a,b,c,1))); o.data.transform(M.Translation((0,0,c)))
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=2; bpy.ops.object.modifier_apply(modifier='b')
    o.data.materials.clear(); o.data.materials.append(k); L=max(range(3),key=lambda i:(a,b,c)[i]); R=random.Random(seed); ou,ov=R.random(),R.random(); u=o.data.uv_layers[0]
    for p in o.data.polygons:
        n=max(range(3),key=lambda i:abs(p.normal[i])); ax=[i for i in range(3) if i!=n]; 
        if L in ax: ax=[L]+[i for i in ax if i!=L]
        for l in p.loop_indices: co=o.data.vertices[o.data.loops[l].vertex_index].co; u.data[l].uv=(co[ax[0]]*scale+ou,co[ax[1]]*scale+ov)
    edge(o,50); return o
def floor(z=0):
    bpy.ops.mesh.primitive_plane_add(size=6,location=(0,0,z)); o=bpy.context.object; o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.004; o.collision.cloth_friction=30; o['tool']=1; return o
def solid(o,fr=20): 
    active(o); o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.004; o.collision.cloth_friction=fr; return o
def cloth(o,frames=40,pressure=None,mass=.15,bend=.05,tension=15,selfc=True,pin=None,rest=None,q=6,shrink=0,air=1,grav=1,dist=.005):
    active(o); m=o.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=q; s.mass=mass; s.air_damping=air; s.tension_stiffness=tension; s.compression_stiffness=tension; s.shear_stiffness=tension/3; s.bending_stiffness=bend; s.shrink_min=shrink; s.effector_weights.gravity=grav
    if pressure is not None: s.use_pressure=True; s.uniform_pressure_force=pressure
    if pin: s.vertex_group_mass=pin; s.pin_stiffness=1
    if rest: s.rest_shape_key=o.data.shape_keys.key_blocks[rest]
    c=m.collision_settings; c.distance_min=dist; c.use_self_collision=selfc; c.self_distance_min=.004; c.collision_quality=4
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames; sc=bpy.context.scene; sc.frame_end=frames
    for f in range(1,frames+1): sc.frame_set(f)
    d=bpy.context.evaluated_depsgraph_get(); e=bpy.data.meshes.new_from_object(o.evaluated_get(d)); q=link(bpy.data.objects.new(o.name+'_',e)); 
    for g in o.modifiers: pass
    bpy.data.objects.remove(o); e.polygons.foreach_set('use_smooth',[True]*len(e.polygons)); sc.frame_set(1); return q
def shot(f,objs=None,dist=1.6,at=(0,0,.3),res=500,az=.6,el=.45,samples=24):
    sc=bpy.context.scene; c=link(bpy.data.objects.new('cam',bpy.data.cameras.new('cam'))); c.data.lens=50; at=V(at); c.location=at+V((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)))*dist; c.rotation_euler=(at-c.location).to_track_quat('-Z','Y').to_euler(); sc.camera=c
    if not sc.world: w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.7,.8,1); l=link(bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN'))); l.data.energy=3; l.rotation_euler=(.8,.3,2.6)
    sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=False; sc.render.resolution_x=sc.render.resolution_y=res; sc.render.filepath=f; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(c)
