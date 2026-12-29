import bpy,math
from mathutils import Vector
def shot(path,cams,look=(0,0,1),lens=80,res=(600,900),samples=12):
    S=bpy.context.scene
    if not S.world:
        w=bpy.data.worlds.new('w'); w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.37,.42,1); S.world=w
        L=bpy.data.lights.new('l','AREA'); L.energy=160; L.size=1.0; l=bpy.data.objects.new('l',L); l.location=(-2.4,-2.6,3.2); l.rotation_euler=(Vector((0,0,1))-l.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(l)
        C=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',C); S.collection.objects.link(c); S.camera=c
    c=S.camera; c.data.lens=lens; S.render.engine='CYCLES'; S.cycles.samples=samples; S.cycles.use_denoising=False; S.render.resolution_x,S.render.resolution_y=res
    for i,p in enumerate(cams):
        c.location=p; c.rotation_euler=(Vector(look)-Vector(p)).to_track_quat('-Z','Y').to_euler(); S.render.filepath=path if len(cams)==1 else path.replace('.png','%d.png'%i); bpy.ops.render.render(write_still=True)
