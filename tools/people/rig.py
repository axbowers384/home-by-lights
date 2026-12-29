"""Shared: load the base bodies (Blender human base meshes, CC0), rig and pose them. Metres, z up, facing -y in here."""
import bpy, numpy as np, math
from mathutils import Vector, Matrix, Quaternion
SRC='./assets/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend'
SCALE={'m':1.047,'f':1.062}
R=dict(torso=1,belly=19,pelvis=18,uarmR=20,uarmL=21,farmR=11,farmL=12,handR=10,handL=9,thighR=23,thighL=24,shinR=16,shinL=15,footR=13,footL=14)
FING={'R':[(84,85,86),(88,89,90),(92,93,94),(96,97,98),(100,101,102)],'L':[(80,81,82),(76,77,78),(72,73,74),(68,69,70),(64,65,66)]}
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def body(sex, level=0):
    fresh(); n='GEO-body_%s_realistic'%({'m':'male','f':'female'}[sex])
    with bpy.data.libraries.load(SRC) as (a,b): b.objects=[n]
    o=bpy.data.objects[n]; bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    for m in list(o.modifiers):
        if m.type=='MULTIRES':
            m.levels=m.render_levels=m.sculpt_levels=level
        else: o.modifiers.remove(m)
    me=o.data; v=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',v); v=v.reshape(-1,3)
    fs=np.empty(len(me.polygons),'i'); me.attributes['.sculpt_face_set'].data.foreach_get('value',fs)
    if level:
        dg=bpy.context.evaluated_depsgraph_get(); ev=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); k=len(ev.polygons)
        w=np.empty(len(ev.vertices)*3,'f'); ev.vertices.foreach_get('co',w); w=w.reshape(-1,3); 
        fs2=np.empty(k,'i'); a=ev.attributes.get('.sculpt_face_set')
        a.data.foreach_get('value',fs2); me,v,fs=ev,w,fs2
    else:
        me=me.copy()
    c=np.array(o.matrix_world); v=v@c[:3,:3].T+c[:3,3]; cx=(v[:,0].min()+v[:,0].max())/2; v[:,0]-=cx; v[:,2]-=v[:,2].min(); v*=SCALE[sex]
    p=[list(q.vertices) for q in me.polygons]; bpy.data.objects.remove(o)
    m2=bpy.data.meshes.new('body'); m2.from_pydata(v.tolist(),[],p); at=m2.attributes.new('fs','INT','FACE'); at.data.foreach_set('value',fs); 
    ob=bpy.data.objects.new('body',m2); bpy.context.scene.collection.objects.link(ob); m2.shade_smooth()
    return ob,v,p,fs
def verts_of(p,fs,s): 
    s=(s,) if isinstance(s,int) else s
    return set(i for f,q in zip(fs,p) if f in s for i in q)
def joints(v,p,fs):
    def j(a,b): 
        w=list(verts_of(p,fs,a)&verts_of(p,fs,b)); assert w,(a,b); return v[w].mean(0)
    J={}
    for s in 'RL':
        J['sh'+s]=j(R['torso'],R['uarm'+s]); J['el'+s]=j(R['uarm'+s],R['farm'+s]); J['wr'+s]=j(R['farm'+s],R['hand'+s])
        J['hip'+s]=j(R['pelvis'],R['thigh'+s]); J['kn'+s]=j(R['thigh'+s],R['shin'+s]); J['an'+s]=j(R['shin'+s],R['foot'+s])
        J['shin'+s]=J['kn'+s]
        J['f'+s]=[]
        for a,b,c in FING[s]:
            w=v[list(verts_of(p,fs,c))]; k=j(b,c); d=w-k; tip=w[np.argmax((d**2).sum(1))]
            J['f'+s].append([j(R['hand'+s],a),j(a,b),k,tip])
        sg=-1 if s=='R' else 1; 
        J['sh'+s]=J['sh'+s]+np.array([-.012*sg,0,.012]); J['hip'+s]=np.array([sg*.088,J['hip'+s][1],.90])
    return J
def rig(ob,J):
    A=bpy.data.armatures.new('rig'); a=bpy.data.objects.new('rig',A); bpy.context.scene.collection.objects.link(a); bpy.context.view_layer.objects.active=a; bpy.ops.object.mode_set(mode='EDIT'); E=A.edit_bones
    def b(n,h,t,par=None):
        e=E.new(n); e.head=Vector(h); e.tail=Vector(t); e.parent=E[par] if par else None; return e
    b('pelvis',(0,0,.93),(0,0,1.08)); b('spine',(0,0,1.08),(0,.01,1.28),'pelvis'); b('chest',(0,.01,1.28),(0,.0,1.50),'spine'); b('neck',(0,.0,1.50),(0,-.03,1.60),'chest'); b('head',(0,-.03,1.60),(0,-.03,1.76),'neck')
    for s in 'RL':
        sg=-1 if s=='R' else 1
        b('clav'+s,(sg*.03,0,1.46),J['sh'+s],'chest'); b('uarm'+s,J['sh'+s],J['el'+s],'clav'+s); b('farm'+s,J['el'+s],J['wr'+s],'uarm'+s); mid=np.mean([f[0] for f in J['f'+s][1:]],0); b('hand'+s,J['wr'+s],mid,'farm'+s)
        for i,f in enumerate(J['f'+s]):
            for k in range(3): b(f'f{i}{k}{s}',f[k],f[k+1],'hand'+s if k==0 else f'f{i}{k-1}{s}')
        b('thigh'+s,J['hip'+s],J['kn'+s],'pelvis'); b('shin'+s,J['kn'+s],J['an'+s],'thigh'+s); b('foot'+s,J['an'+s],J['an'+s]+np.array([sg*.05,-.13,-.05]),'shin'+s)
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); a.select_set(True); bpy.context.view_layer.objects.active=a
    bpy.ops.object.parent_set(type='ARMATURE_AUTO'); return a
def ik(S,T,l1,l2,pole):
    """elbow position for a two-bone reach"""
    S,T,pole=map(np.array,(S,T,pole)); d=T-S; L=min(np.linalg.norm(d),(l1+l2)*.985); u=d/np.linalg.norm(d); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(l1*l1-x*x,1e-9)); w=pole-S; w=w-u*(w@u); w/=np.linalg.norm(w); return S+u*x+w*h, S+u*L
def aim(a,name,head,tail,twist=0):
    """turn a pose bone so it runs from head to tail, keeping its roll as near as may be to the rest"""
    pb=a.pose.bones[name]; rest=pb.bone.matrix_local; d0=(pb.bone.tail_local-pb.bone.head_local).normalized(); d1=(Vector(tail)-Vector(head)).normalized(); par=pb.parent
    base=(par.matrix@par.bone.matrix_local.inverted()@rest) if par else rest; q0=base.to_3x3()@Vector((0,1,0)); q=q0.rotation_difference(d1); M=(q.to_matrix()@base.to_3x3()).to_4x4()
    if twist: M=(Matrix.Rotation(twist,3,d1)@M.to_3x3()).to_4x4()
    M.translation=Vector(head) if par is None else (par.matrix@par.bone.matrix_local.inverted()@pb.bone.head_local.to_4d()).to_3d(); pb.matrix=M; bpy.context.view_layer.update()
# wrist and elbow wishes, in here's axes for the RIGHT arm (x<0 is the person's right). palm: which way the hand twists
G=lambda x,y,z:(-x,-y,z)   # the game's axes to these
POSE={'down':dict(w=(.235,.045,.835),p=(.40,-.30,1.05),tw=.0,curl=.35),'up':dict(w=(.305,.275,1.575),p=(.60,.05,1.20),tw=0,curl=1.0),'hold':dict(w=(.125,.265,1.10),p=(.55,-.10,.95),tw=0,curl=.55),'lap':dict(w=(.105,.235,1.065),p=(.55,-.15,.95),tw=0,curl=.35)}
def pose_arm(a,J,s,k,t=1.0,dz=0,palm=None):
    q=POSE[k]; sg=1 if s=='R' else -1; w=np.array(G(q['w'][0]*sg,q['w'][1],q['w'][2]+dz)); po=np.array(G(q['p'][0]*sg,q['p'][1],q['p'][2]+dz)); S=J['sh'+s]; l1=np.linalg.norm(J['el'+s]-S); l2=np.linalg.norm(J['wr'+s]-J['el'+s])
    W=J['wr'+s]*(1-t)+w*t; P=J['el'+s]*(1-t)+po*t; e,wr=ik(S,W,l1,l2,P); aim(a,'uarm'+s,S,e); aim(a,'farm'+s,e,wr); return e,wr
