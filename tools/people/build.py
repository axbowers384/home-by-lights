"""One dressed body: python build.py <name> <sex> <right arm> <left arm> <hem> <stand|sit>. Writes out/<name>.npz with one set of arrays per part."""
import sys,time,os; sys.path.insert(0,'.'); from rig import *
import bmesh, render
from mathutils.bvhtree import BVHTree
from coat import legs, matt
import rig as rg
W={'down':dict(w=(.272,.03,.905),p=(.50,-.30,1.12),d=(-.10,.16,-1),n=(-1,.1,0),curl=.42),'up':dict(w=(.305,.215,1.605),p=(.62,-.10,1.05),d=(0,1,.05),n=(0,.05,-1),curl=1.15),'hold':dict(w=(.132,.255,1.085),p=(.60,-.12,1.0),d=(-.32,.94,.05),n=(-.75,-.1,.65),curl=.55),'lap':dict(w=(.125,.235,1.075),p=(.60,-.12,1.02),d=(-.18,.97,-.16),n=(0,-.1,-1),curl=.30)}
def restpalm(J,s):
    f=J['f'+s]; d=Vector(np.mean([q[0] for q in f[1:]],0)-J['wr'+s]).normalized(); ac=Vector(f[4][0]-f[1][0]).normalized(); n=ac.cross(d).normalized(); bend=sum((Vector(q[3]-q[0]).normalized().dot(n) for q in f[1:])); return d,(n if bend>0 else -n)
def arm(a,J,s,k):
    q=W[k]; sg=1 if s=='R' else -1; V=lambda t:np.array((-t[0]*sg,-t[1],t[2]))
    S=J['sh'+s]; l1=np.linalg.norm(J['el'+s]-S); l2=np.linalg.norm(J['wr'+s]-J['el'+s]); e,wr=ik(S,V(q['w']),l1,l2,V(q['p'])); aim(a,'uarm'+s,S,e); aim(a,'farm'+s,e,wr)
    d0,n0=restpalm(J,s); d1=Vector(V(q['d'])).normalized(); n1=Vector(V(q['n'])); n1=(n1-d1*n1.dot(d1)).normalized(); f=lambda d,n:Matrix((d,n,d.cross(n))).transposed(); Q=f(d1,n1)@f(d0,n0).transposed()
    pb=a.pose.bones['hand'+s]; M=(Q@pb.bone.matrix_local.to_3x3()).to_4x4(); par=pb.parent; M.translation=(par.matrix@par.bone.matrix_local.inverted()@pb.bone.head_local.to_4d()).to_3d(); pb.matrix=M; bpy.context.view_layer.update()
    for i,ch in enumerate(J['f'+s]):
        for j in range(3):
            d=Vector(ch[j+1]-ch[j]).normalized(); ax=d.cross((n0+(Vector(J['f'+s][1][0]-J['f'+s][0][0]).normalized()*(1.5 if j==0 else .7) if i==0 else Vector()))).normalized(); c=q['curl']*([.42,.50,.55] if i==0 else [1.15,1.35,.8])[j]*(1+.07*(i-2)); pb=a.pose.bones[f'f{i}{j}{s}']; pb.matrix_basis=Matrix.Rotation(c,4,pb.bone.matrix_local.to_3x3().inverted()@ax)
    bpy.context.view_layer.update()
def cut(ob,fs,sets,ease,smooth,after=.004):
    me=ob.data; bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f,s in zip(list(bm.faces),fs) if s not in sets],context='FACES')
    left=set(bm.verts); comp=[]
    while left:
        st=[left.pop()]; c=set(st)
        while st:
            for e in st.pop().link_edges:
                for y in e.verts:
                    if y in left: left.discard(y); c.add(y); st.append(y)
        comp.append(c)
    big=max(comp,key=len); bmesh.ops.delete(bm,geom=[x for c in comp if c is not big for x in c],context='VERTS'); bm.normal_update()
    N={x:x.normal.copy() for x in bm.verts}
    for _ in range(6): N={x:sum((N[e.other_vert(x)] for e in x.link_edges),N[x]).normalized() for x in bm.verts}
    for x in bm.verts: x.co+=N[x]*(ease(x.co) if callable(ease) else ease)
    for _ in range(smooth):
        c={x:(sum((e.other_vert(x).co for e in x.link_edges),Vector())/len(x.link_edges)) for x in bm.verts if not x.is_boundary}
        for x,y in c.items(): x.co=x.co.lerp(y,.5)
    for x in bm.verts: x.co+=N[x]*after
    return bm
def rings(bm,lo,hem,shape,step=.034,wfix=None):
    """hang a tube from an open edge down to hem. shape(angle, depth) gives where it should be"""
    dl=bm.verts.layers.deform.active; cur=[e for e in bm.edges if e.is_boundary and e.verts[0] in lo and e.verts[1] in lo]; z0=sum(x.co.z for x in lo)/len(lo); base={x:x.co.copy() for x in lo}; m={x:x for x in lo}; n=max(1,round((z0-hem)/step))
    for i in range(1,n+1):
        r=bmesh.ops.extrude_edge_only(bm,edges=cur); nv={g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)}; ne=[g for g in r['geom'] if isinstance(g,bmesh.types.BMEdge) and all(q in nv for q in g.verts)]
        key=lambda c:tuple(round(q,6) for q in c); by={key(x.co):k for k,x in m.items()}; m={by[key(x.co)]:x for x in nv}; t=i/n
        for k,x in m.items():
            b=base[k]; x.co=shape(b,math.atan2(b.y+.012,b.x),t,z0)
            for g,wt in (wfix(x.co,t) if wfix else k[dl]).items(): x[dl][g]=wt
        cur=ne
    return z0
def finish(ob,bm,name):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); g=bpy.data.meshes.new(name); bm.to_mesh(g); bm.free(); o=bpy.data.objects.new(name,g); bpy.context.scene.collection.objects.link(o)
    for q in ob.vertex_groups: o.vertex_groups.new(name=q.name)
    o.vertex_groups.new(name='pin'); return o
def loops(g):
    es={}
    for q in g.polygons:
        for k in q.edge_keys: es[k]=es.get(k,0)+1
    ad={}
    for (i,j),c in es.items():
        if c==1: ad.setdefault(i,[]).append(j); ad.setdefault(j,[]).append(i)
    out=[]; seen=set()
    for s in ad:
        if s in seen: continue
        l=[s]; seen.add(s)
        while True:
            n=[q for q in ad[l[-1]] if q not in seen]
            if not n: break
            l.append(n[0]); seen.add(n[0])
        out.append(l)
    return out
def collider(ob,a,skip=()):
    dg=bpy.context.evaluated_depsgraph_get(); g=bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); 
    if skip:
        bm=bmesh.new(); bm.from_mesh(g); L=bm.faces.layers.int.get('fs'); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[L] in skip],context='FACES'); bm.to_mesh(g); bm.free()
    return hard(g,'col')
def hard(g,n):
    o=bpy.data.objects.new(n,g); bpy.context.scene.collection.objects.link(o); o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.006; o.collision.thickness_inner=.04; o.collision.cloth_friction=10; o.collision.damping=.6; o.hide_render=True; return o
def settle(o,a,frames,stiff,mass=.35,selfc=False,sub=1,fixed=False):
    S=bpy.context.scene; S.frame_set(1); m=o.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=sub; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='sub')
    rest=[x.co.copy() for x in o.data.vertices]
    if not fixed:
        m=o.modifiers.new('arm','ARMATURE'); m.object=a; dg=bpy.context.evaluated_depsgraph_get(); posed=[x.co.copy() for x in o.evaluated_get(dg).to_mesh().vertices]; o.modifiers.remove(m)
        for x,c in zip(o.data.vertices,posed): x.co=c
        o.shape_key_add(name='Basis'); r=o.shape_key_add(name='rest'); r.value=0
        for i,c in enumerate(rest): r.data[i].co=c
    k=o.modifiers.new('cloth','CLOTH'); s=k.settings; s.quality=6; s.mass=mass; s.tension_stiffness,s.compression_stiffness,s.shear_stiffness,s.bending_stiffness=stiff; s.tension_damping=s.compression_damping=s.shear_damping=12; s.bending_damping=1.5; s.air_damping=1.5; s.vertex_group_mass='pin'; s.pin_stiffness=1
    if not fixed: s.rest_shape_key=o.data.shape_keys.key_blocks['rest']
    c=k.collision_settings; c.collision_quality=2; c.distance_min=.005; c.use_self_collision=selfc; c.self_distance_min=.004; k.point_cache.frame_start=1; k.point_cache.frame_end=frames; T=time.time()
    for f in range(1,frames+1): S.frame_set(f)
    g=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); print('##',o.name,len(g.vertices),round(time.time()-T,1),flush=True); o.hide_render=True
    if fixed is False: o.modifiers.remove(k)
    return g
class Parts:
    def __init__(s): s.p={}
    def add(s,part,v,f,slot,uv=None,n=None):
        q=s.p.setdefault(part,dict(v=[],f=[],s=[],uv=[],k=0)); v=np.asarray(v,'f').reshape(-1,3); q['v'].append(v); tri=[]
        for h in f:
            for i in range(1,len(h)-1): tri.append((h[0],h[i],h[i+1]))
        q['f'].append(np.array(tri,'i').reshape(-1,3)+q['k']); q['s'].append(np.full(len(v),slot)); q['uv'].append(np.zeros((len(v),2),'f') if uv is None else uv); q['k']+=len(v)
def bvh(g): return BVHTree.FromPolygons([x.co for x in g.vertices],[list(p.vertices) for p in g.polygons])
def grid(P,na,nt,closed=False):
    f=[]
    for j in range(nt-1):
        for i in range(na if closed else na-1): f.append((j*na+i,j*na+(i+1)%na,(j+1)*na+(i+1)%na,(j+1)*na+i))
    return f
def patch(T,xs,zs,h,back=False,mir=1,follow=None):
    """something sewn on: a grid laid on the cloth from in front, standing h proud, with its edges turned down"""
    nx,nz=len(xs)+2,len(zs)+2; P=[]
    X=[xs[0]]+list(xs)+[xs[-1]]; Z=[zs[0]]+list(zs)+[zs[-1]]; last=None
    for j,z in enumerate(Z):
        for i,x in enumerate(X):
            edge=i in(0,nx-1) or j in(0,nz-1); xx=x(z) if callable(x) else x; hit=T.ray_cast(Vector((xx,1 if back else -1,z)),Vector((0,-1 if back else 1,0)))
            if hit[0] is None: hit=(last[0],last[1]) if last else (Vector((xx,-.15,z)),Vector((0,-1,0)))
            last=hit; n=hit[1]; n=n if (n.y<0)!=back else -n; P.append(hit[0]+n*(-.002 if edge else h))
    return P,grid(P,nx,nz)
def rim(P,g,l,sl,depth=.018,thick=.004,out=None):
    """an edge turned under, so the cloth has a thickness"""
    co=[g.vertices[i].co for i in l]; no=[g.vertices[i].normal for i in l]; n=len(l); c=sum(co,Vector())/n; ax=Vector()
    for i in range(n): ax+=(co[i]-c).cross(co[(i+1)%n]-c)
    ax.normalize(); mid=sum((x.co for x in g.vertices),Vector())/len(g.vertices); 
    nb={}; 
    for q in g.polygons:
        for v in q.vertices:
            if v in S_: pass
    return None
def edge_under(g,l,depth,thick):
    s=set(l); inn={}
    for e in g.edges:
        a,b=e.vertices
        if (a in s)!=(b in s): inn.setdefault(a if a in s else b,[]).append(g.vertices[b if a in s else a].co)
    n=len(l); A=[g.vertices[i].co.copy() for i in l]; N=[g.vertices[i].normal.copy() for i in l]; B=[]
    for i,k in enumerate(l):
        q=inn.get(k); d=(sum(q,Vector())/len(q)-A[i]).normalized() if q else Vector((0,0,1)); B.append(d)
    B=[(B[i-1]+B[i]+B[(i+1)%n]).normalized() for i in range(n)]
    P=A+[A[i]-N[i]*thick-B[i]*.001 for i in range(n)]+[A[i]-N[i]*(thick+.002)+B[i]*depth for i in range(n)]; return P,grid(P,n,3,True)
def main(name,sex,rk,lk,hem,how):
    global SEX; SEX=sex; hem=float(hem); sit=how=='sit'; ob,v,p,fs=body(sex); J=joints(v,p,fs); a=rig(ob,J); vg={g.name:g.index for g in ob.vertex_groups}
    cb=cut(ob,fs,{R['torso'],R['belly'],R['uarmR'],R['uarmL'],R['farmR'],R['farmL']},.021 if sex=='m' else .015,24 if sex=='m' else 10)
    lo=[x for x in cb.verts if x.is_boundary and .85<x.co.z<1.15 and abs(x.co.x)<.24]; hx,hy=(.196,.160) if sex=='m' else (.206,.176)
    def coat(b,g,t,z0):
        z=z0+(hem-z0)*t; d=z0-z; w=min(1,d/.10); e=Vector((math.cos(g)*(hx+.10*d),math.sin(g)*(hy+.13*d)-.012)); u=Vector((b.x,b.y)).lerp(e,w); return Vector((u.x,u.y,z))
    def cw(c,t):   # sat down, the tail of the coat goes with the thighs
        d=max(0,min(1,(.99-c.z)/.12))*(.85 if sit else 0); r=max(0,min(1,.5-c.x/.12)); return {vg['pelvis']:1-d,vg['thighR']:d*r,vg['thighL']:d*(1-r)}
    rings(cb,lo,hem,coat,wfix=cw); o=finish(ob,cb,'coat'); ls=loops(o.data); C=lambda l:sum((o.data.vertices[i].co for i in l),Vector())/len(l); neck=max(ls,key=lambda l:C(l).z); r2={i for q in o.data.polygons if set(q.vertices)&set(neck) for i in q.vertices}-set(neck); cuffs=[l for l in ls if abs(C(l).x)>.3]; pin=o.vertex_groups['pin']; pin.add(neck,1,'REPLACE'); pin.add(list(r2),.6,'REPLACE')
    for l in cuffs: pin.add(l,.12,'REPLACE')
    trous=skirt=None
    if sex=='m':
        tb=cut(ob,fs,{R['pelvis'],R['thighR'],R['thighL'],R['shinR'],R['shinL']},lambda c:.012+.020*max(0,min(1,(.75-c.z)/.2)),12); 
        trous=finish(ob,tb,'trousers'); tl=loops(trous.data); top=max(tl,key=lambda l:np.mean([trous.data.vertices[i].co.z for i in l])); pn=trous.vertex_groups['pin']; pn.add(top,1,'REPLACE')
        for l in tl:
            if l is not top: pn.add(l,.5,'REPLACE')
    legs(a,J,1.0,sit=False) if not sit else None
    if sit:
        for s in 'RL':
            sg=-1 if s=='R' else 1; S=J['hip'+s]; l1=np.linalg.norm(J['kn'+s]-S); l2=np.linalg.norm(J['an'+s]-J['kn'+s]); T=np.array([sg*.105,-.40,.53]); e,an=ik(S,T,l1,l2,np.array([sg*.12,-.9,1.4])); aim(a,'thigh'+s,S,e); aim(a,'shin'+s,e,an); aim(a,'foot'+s,an,an+np.array([sg*.018,-.15,-.055])); 
    arm(a,J,'R',rk); arm(a,J,'L',lk); bpy.context.view_layer.update()
    skin=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); HANDS={R['handR'],R['handL']}|{q for s in 'RL' for f in FING[s] for q in f}|set(range(64,104)); collider(ob,a,HANDS|{17,22,7,8,2,3,4,5}|{R['footR'],R['footL']}|set(range(25,64)))
    if sit:
        bpy.ops.mesh.primitive_cube_add(size=1,location=(0,.06,.44+.395/2-.02)); b=bpy.context.object; b.scale=(.44,.36,.40); bpy.context.view_layer.update(); b.hide_render=True; b.modifiers.new('c','COLLISION'); b.collision.thickness_outer=.008
    P=Parts()
    if trous:
        tg=settle(trous,a,34,(15,12,6,4)); tuck(tg,a); tc=hard(tg.copy(),'tcol'); tc.collision.thickness_outer=.004; parts_legs(P,tg,sit)
    if sex=='f': skirt_(P,ob,a,J,sit)
    cg=settle(o,a,46,(15,12,6,9 if sex=='m' else 6)); smooth(cg,2); np.savez('/tmp/cg_%s.npz'%name,v=np.array([x.co[:] for x in cg.vertices]),n=np.array(max(loops(o.data),key=lambda l:0))); cg.update(); T=bvh(cg); dress(P,cg,T,sex,neck_pts(cg),hem,sit,a,J,rk,lk)
    # hands, with a little wrist so that nothing gapes
    sf=np.empty(len(skin.polygons),'i'); skin.attributes['fs'].data.foreach_get('value',sf); co=np.array([x.co[:] for x in skin.vertices]); 
    for s in 'RL':
        hs={R['hand'+s]}|{q for f in FING[s] for q in f}|({91,95,99,103,87} if s=='R' else {83,79,75,71,67}); wr=np.array(a.pose.bones['hand'+s].head); ax=np.array(a.pose.bones['farm'+s].head)-wr; ax/=np.linalg.norm(ax)
        fi=[list(q.vertices) for q,k in zip(skin.polygons,sf) if k in hs or (k==R['farm'+s] and np.mean([(co[i]-wr)@ax for i in q.vertices])<.075)]; ids=sorted({i for q in fi for i in q}); m={k:i for i,k in enumerate(ids)}; P.add('arm'+s,co[ids],[[m[i] for i in q] for q in fi],2)
    boots(P,a,sit); save(P,name,a,J,sit); preview(P,name,sit)
def smooth(g,n,k=.5):
    v=np.array([x.co[:] for x in g.vertices]); e=np.array([x.vertices[:] for x in g.edges]); cnt=np.zeros(len(v)); np.add.at(cnt,e[:,0],1); np.add.at(cnt,e[:,1],1); b={i for l in loops(g) for i in l}; free=np.array([i not in b for i in range(len(v))])
    for _ in range(n):
        s=np.zeros_like(v); np.add.at(s,e[:,0],v[e[:,1]]); np.add.at(s,e[:,1],v[e[:,0]]); q=v+(s/cnt[:,None]-v)*k; v[free]=q[free]
    g.vertices.foreach_set('co',v.astype('f').ravel()); g.update()
def neck_pts(g):
    return min(loops(g),key=lambda l:abs(np.mean([g.vertices[i].co.x for i in l]))*6+abs(np.mean([g.vertices[i].co.z for i in l])-1.46))
def dress(P,g,T,sex,neck,hem,sit,a,J,rk,lk):
    """sort the settled coat into its parts, then sew on collar, front, pockets, buttons and turned edges"""
    v=np.array([x.co[:] for x in g.vertices]); f=[list(q.vertices) for q in g.polygons]; own=np.zeros(len(f),int)
    dv=bpy.data.objects['coat']; names={q.index:q.name for q in dv.vertex_groups}; w=np.zeros((len(v),2))
    for i,x in enumerate(dv.data.vertices):
        for q in x.groups:
            n=names[q.group]
            if n[:4] in('uarm','farm','hand') or (n[0]=='f' and n[1].isdigit()): w[i,0 if n[-1]=='R' else 1]+=q.weight
    fw=np.array([w[q].mean(0) for q in f]); own[fw[:,0]>.5]=1; own[fw[:,1]>.5]=2
    for k,nm in enumerate(['body','armR','armL']):
        core=[i for i in range(len(f)) if own[i]==k]; fi=[f[i] for i in core]; ids=sorted({i for q in fi for i in q}); m={x:i for i,x in enumerate(ids)}; P.add(nm,v[ids],[[m[i] for i in q] for q in fi],0)
        if k:   # a little of the shoulder goes with the arm, tucked just inside, to fill the gap when it swings
            near=set(ids); band=[]
            for _ in range(3):
                q=[f[i] for i in range(len(f)) if own[i]==0 and set(f[i])&near and f[i] not in band]; band+=q; near|={i for z in q for i in z}
            ids=sorted({i for q in band for i in q}); m={x:i for i,x in enumerate(ids)}; n=np.array([g.vertices[i].normal[:] for i in ids]); P.add(nm,v[ids]-n*.006,[[m[i] for i in q] for q in band],0)
    for l in loops(g):
        c=np.mean([v[i] for i in l],0); arm_=np.mean([w[i] for i in l],0)
        if l is neck or set(l)==set(neck): continue
        Q,F=edge_under(g,l,.03,.004); P.add('armR' if arm_[0]>.5 else 'armL' if arm_[1]>.5 else 'body',[q[:] for q in Q],F,0)
        if max(arm_)>.5:   # a cuff, turned back
            s=0 if arm_[0]>.5 else 1; wb=a.pose.bones['farm'+'RL'[s]]; d=(Vector(wb.head)-Vector(wb.tail)).normalized(); e=Vector(c); ring=[]; n=len(l); u=d.orthogonal().normalized(); z=d.cross(u)
            for t,h in((0,-.002),(.002,.005),(.02,.006),(.045,.006),(.050,.005),(.052,-.001)):
                for i in range(36):
                    q=i/36*math.tau; r=u*math.cos(q)+z*math.sin(q); o_=e+d*(t+.004)+r*.068; hit=T.ray_cast(o_,-r,.05); pt=hit[0] if hit[0] else e+r*.05; ring.append((pt+r*h)[:])
            P.add('armR' if s==0 else 'armL',ring,grid(ring,36,6,True),0)
    top=v[neck][:,2].mean(); front=min(v[i][2] for i in neck); zt=v[min(neck,key=lambda i:v[i][1])][2]-.004; bot=(1.02-.0 if sit else hem+.012); side=1 if sex=='m' else -1   # a man's coat does up left over right
    xs=[side*x for x in(-.024,-.022,-.008,.008,.020,.022)]; xs=sorted(xs); zs=np.linspace(zt,bot,max(8,int((zt-bot)/.02))); Q,F=patch(T,xs,zs,.0042); P.add('body',[q[:] for q in Q],F,0)
    nb=4; z0=zt-.035; z1=max(bot+.10,.96)
    for i in range(nb+(1 if hem<.7 and not sit else 0)):
        z=z0+(z1-z0)*i/(nb-1); hit=T.ray_cast(Vector((-side*.004,-1,z)),Vector((0,1,0)))
        if hit[0]: button(P,hit[0]+hit[1]*(.0052 if hit[1].y<0 else -.0052),hit[1] if hit[1].y<0 else -hit[1])
    if not sit:
        for s in(-1,1):
            zc=.985 if hem<.7 else .955; xc=[s*(.128+q) for q in(-.066,-.064,-.03,0,.03,.052,.054)] if hem<.7 else [s*(.118+q) for q in(-.056,-.054,-.02,.02,.046,.048)]; Q,F=patch(T,sorted(xc),np.linspace(zc,zc-.058,5),.0052); P.add('body',[q[:] for q in Q],F,0)
    collar(P,g,T,neck,v)
def button(P,c,n,r=.0098):
    u=n.orthogonal().normalized(); w=n.cross(u); V=[]; K=14
    for q,h in((r,-.003),(r,.0014),(r*.86,.0026),(r*.62,.0014),(.0001,.0012)):
        for i in range(K): V.append((c+(u*math.cos(i/K*math.tau)+w*math.sin(i/K*math.tau))*q+n*h)[:])
    P.add('body',V,grid(V,K,5,True),5)
def collar(P,g,T,neck,v):
    pts=v[neck]; c=pts.mean(0); an=np.arctan2(pts[:,0]-c[0],-(pts[:,1]-c[1])); o=np.argsort(an); an=an[o]; pts=pts[o]; an=np.r_[an[-1]-math.tau,an,an[0]+math.tau]; pts=np.vstack([pts[-1],pts,pts[0]])
    # angle 0 is the front; it runs from one side of the opening right round to the other
    N=56; rows=[]; at=lambda q:np.array([np.interp(q,an,pts[:,k]) for k in range(3)])
    def row(fn):
        R=[]
        for i in range(N+1):
            u=i/N; q=(.10+u*(math.tau-.20)); q=q if q<=math.pi else q-math.tau; b=at(q); f=max(0,math.cos(q)); d=np.array([math.sin(q),-math.cos(q),0]); R.append(fn(b,d,f,abs(q)))
        rows.append(R)
    neck_r=lambda b,d,k,z:np.array([c[0]+d[0]*k,c[1]+.004+d[1]*k*1.06,z])
    row(lambda b,d,f,q:b+d*-.002+np.array([0,0,-.006])); row(lambda b,d,f,q:b*.55+neck_r(b,d,.078,b[2])*.45+np.array([0,0,.014])); 
    row(lambda b,d,f,q:b*.30+neck_r(b,d,.076,b[2])*.70+np.array([0,0,.030-.006*f])); row(lambda b,d,f,q:b*.28+neck_r(b,d,.080,b[2])*.72+np.array([0,0,.037-.008*f]))
    row(lambda b,d,f,q:b*.40+neck_r(b,d,.092,b[2])*.60+np.array([0,0,.034-.008*f])); 
    def fall(k,h):
        def fn(b,d,f,q):
            L=.052+.030*f**3; s=k*L; x=b+d*(.006+.55*s)+np.array([0,0,.020-.004*f-s*.92]); hit=T.find_nearest(Vector(x)); 
            if hit[0]:
                n=hit[1]; n=n if n.dot(Vector(d)+Vector((0,0,.6)))>0 else -n; e=(Vector(x)-hit[0]).dot(n)
                if e<h: x=np.array(hit[0]+n*h)
            return x
        return fn
    for k,h in((.25,.009),(.5,.0085),(.75,.0075),(.97,.007),(1.0,.0045),(.97,.0015),(.6,.0015)): row(fall(k,h))
    V=[q for r in rows for q in r]; P.add('body',V,grid(V,N+1,len(rows)),0)
BOOT=(.052,.058)
def tuck(g,a):
    # into the boots
    names={q.index:q.name for q in bpy.data.objects['trousers'].vertex_groups}
    for s in 'RL':
        b=a.pose.bones['shin'+s]; an=np.array(b.tail); kn=np.array(b.head); L=np.linalg.norm(kn-an); ax=(kn-an)/L
        for i,x in enumerate(g.vertices):
            w=sum(q.weight for q in bpy.data.objects['trousers'].data.vertices[i].groups if names[q.group] in('shin'+s,'foot'+s))
            if w<.4: continue
            c=np.array(x.co); h=(c-an)@ax; r=c-an-ax*h; q=np.linalg.norm(r); lim=.033 if h<.275 else .033+(h-.275)*.9
            if q>lim: x.co=an+ax*h+r*(lim/q)
    g.update()
def parts_legs(P,g,sit):
    v=np.array([x.co[:] for x in g.vertices]); f=[list(q.vertices) for q in g.polygons]; dv=bpy.data.objects['trousers']; names={q.index:q.name for q in dv.vertex_groups}; w=np.zeros((len(v),5))
    for i,x in enumerate(dv.data.vertices):
        for q in x.groups:
            n=names[q.group]; k={'thighR':1,'thighL':2,'shinR':3,'shinL':4,'footR':3,'footL':4}.get(n,0); w[i,k]+=q.weight
    own=np.array([np.argmax(w[q].mean(0)) for q in f])
    for q in range(len(f)):
        if own[q]==0 and not sit:   # the seat of the trousers: what's low down goes with a leg
            c=v[f[q]].mean(0); 
            if c[2]<.90: own[q]=1 if c[0]<0 else 2
    grow={1:{0,3,2},2:{0,4,1},3:{1},4:{2}} if not sit else {}
    for k,nm in enumerate(['body','thighR','thighL','shinR','shinL']):
        fi=[f[i] for i in range(len(f)) if own[i]==k]
        if sit: nm='body'
        near={i for q in fi for i in q}; band=[]
        for _ in range(4 if grow.get(k) else 0):
            q=[f[i] for i in range(len(f)) if own[i] in grow[k] and set(f[i])&near and f[i] not in band]; band+=q; near|={i for z in q for i in z}
        for F,inn in((fi,0),(band,.004)):
            if not F: continue
            ids=sorted({i for q in F for i in q}); m={x:i for i,x in enumerate(ids)}; n=np.array([g.vertices[i].normal[:] for i in ids]); P.add(nm,v[ids]-n*inn,[[m[i] for i in q] for q in F],1)
def skirt_(P,ob,a,J,sit):
    A=56
    if not sit:
        n=34; V=[]
        for j in range(n):
            t=j/(n-1); z=1.045-(1.045-.075)*t
            for i in range(A):
                q=i/A*math.tau; r=.150+.05*min(1,t*7)+.20*t; w=.030*t**.8*math.sin(q*9+math.sin(q*2)*1.3); r=.140+.028*min(1,t*7)+.222*t; V.append(((r+w)*math.cos(q)*1.02,(r+w)*math.sin(q)*.95-.012,z))
        pin=range(A*2)
    else:
        n=40; V=[]; path=[]   # hip to knee to ankle, as one tube round both legs
        for t in np.linspace(0,1,n):
            s=t*1.02
            if s<.16: c=(0,-.01-.03*s,1.045-s*.55); d=(0,-.12,-1); rr=(.165+.28*s,.150)
            elif s<.60: k=(s-.16)/.44; c=(0,-.03-.37*k,.957+.01*k); d=(0,-1,-.05-.5*max(0,k-.8)*5*.4); rr=(.21,.115)
            else: k=(s-.60)/.42; c=(0,-.47-.02*k,.955-.44*k-.03); d=(0,-.25*(1-k),-1); rr=(.225+.05*k,.125+.055*k)
            path.append((c,d,rr))
        import itertools
        D=[Vector(x[1]).normalized() for x in path]
        for _ in range(5): D=[(D[max(0,i-1)]+D[i]+D[min(n-1,i+1)]).normalized() for i in range(n)]
        for (c,d,rr),dd in zip(path,D):
            up=Vector((1,0,0)).cross(dd).normalized(); up=up if up.y<0 or up.z>0 else -up
            for i in range(A):
                q=i/A*math.tau; V.append((Vector(c)+Vector((1,0,0))*math.cos(q)*rr[0]+up*math.sin(q)*rr[1])[:])
        pin=range(A*2)
    g=bpy.data.meshes.new('skirt'); g.from_pydata(V,[],grid(V,A,n,True)); o=bpy.data.objects.new('skirt',g); bpy.context.scene.collection.objects.link(o); o.vertex_groups.new(name='pin').add(list(pin),1,'REPLACE')
    r=settle(o,a,60 if not sit else 40,(12,10,4,1.2),mass=.3,fixed=True,selfc=not sit,sub=1); smooth(r,1); hard(r.copy(),'scol').collision.thickness_outer=.004
    P.add('body',[x.co[:] for x in r.vertices],[list(q.vertices) for q in r.polygons],4)
    l=min(loops(r),key=lambda l:np.mean([r.vertices[i].co.z for i in l])); Q,F=edge_under(r,l,.03,.003); P.add('body',[q[:] for q in Q],F,4)
def boots(P,a,sit):
    import json
    d=np.load('./boot.npz')
    for s in 'RL':
        v=d['v'].copy(); f=d['f']; uv=d['uv']
        if s=='L': v[:,0]*=-1; f=f[:,::-1]
        an=np.array(a.pose.bones['shin'+s].tail); kn=np.array(a.pose.bones['shin'+s].head); sg=-1 if s=='R' else 1; c,q=math.cos(sg*.10),math.sin(sg*.10); v=np.c_[v[:,0]*c-v[:,1]*q,v[:,0]*q+v[:,1]*c,v[:,2]]
        ax=(kn-an)/np.linalg.norm(kn-an); h=v[:,2:3]; v[:,:2]*=1+.12*np.clip((h-.12)/.12,0,1); up=np.clip((h-.10)/.10,0,1); v=v+np.r_[an[:2],0]*[1,1,0]+ (ax*[1,1,0])*np.maximum(0,h-.09)*up; v[:,2]+=.44 if sit else 0
        fl=[q for q in f.tolist() if not(sit and SEX=='f' and h[q].min()>.15)]; P.add('boot'+s if not sit else 'body',v,fl,3,uv)
def save(P,name,a,J,sit):
    out={}; allv=[]; allf=[]; k=0
    for n,q in P.p.items():
        v=np.vstack(q['v']); f=np.vstack(q['f']); s=np.concatenate(q['s']); uv=np.vstack(q['uv']); out[n]=[v,f,s,uv]; allv.append(v); allf.append(f+k); k+=len(v)
    V=np.vstack(allv); F=np.vstack(allf); T=BVHTree.FromPolygons(V.tolist(),F.tolist()); rng=np.random.default_rng(3); H=rng.normal(size=(40,3)); H/=np.linalg.norm(H,axis=1)[:,None]
    # an old man's and a young woman's shoulders alike keep the light out from under their arms
    for n,(v,f,s,uv) in out.items():
        N=np.zeros_like(v); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(N,f[:,i],fn) for i in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]; ao=np.zeros(len(v))
        for i in range(len(v)):
            d=H*np.sign(H@N[i])[:,None]; o=Vector(v[i]+N[i]*.004); w=0; t=0
            for q in d[:28]:
                c=float(q@N[i]); t+=c; h=T.ray_cast(o,Vector(q),.35); w+=c*(1 if h[0] is None else min(1,h[3]/.35)**.7)
            ao[i]=w/max(t,1e-9)
        out[n]+=[N,ao]
    print('##',name,{n:(len(q[0]),len(q[1])) for n,q in out.items()}); os.makedirs('./out',exist_ok=True)
    np.savez('./out/%s.npz'%name,**{f'{n}|{k}':x for n,q in out.items() for k,x in zip(('v','f','s','uv','n','ao'),q)},sh=np.array([J['shR'],J['shL'],J['hipR'],J['hipL'],J['knR']]))
def preview(P,name,sit):
    col={0:(.05,.08,.16),1:(.05,.045,.04),2:(.5,.33,.25),3:(.02,.05,.03),4:(.18,.18,.19),5:(.6,.42,.16)}
    for o in bpy.context.scene.objects: 
        if o.type=='MESH': o.hide_render=True
    for n,q in P.p.items():
        v=np.vstack(q['v']); f=np.vstack(q['f']); s=np.concatenate(q['s'])
        g=bpy.data.meshes.new(n); g.from_pydata(v.tolist(),[],f.tolist()); g.shade_smooth(); o=bpy.data.objects.new('P'+n,g); bpy.context.scene.collection.objects.link(o)
        for k in col:
            m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs[0].default_value=(*col[k],1); b.inputs['Roughness'].default_value=.75; g.materials.append(m)
        g.polygons.foreach_set('material_index',s[f[:,0]].astype('i'))
    b=bpy.data.objects['body']; b.hide_render=False; bm=bmesh.new(); bm.from_mesh(b.data); L=bm.faces.layers.int['fs']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[L] not in(17,22,7,8,2,3,4,5)],context='FACES'); bm.to_mesh(b.data); bm.free(); matt(b,(.5,.33,.25))
    render.shot(f'./shots/b_{name}.png',[(1.3,-4.0,1.35),(-2.5,3.2,1.35)],look=(0,0,.93 if not sit else 1.1),lens=72,res=(500,800))
if __name__=='__main__': main(*sys.argv[1:7])
