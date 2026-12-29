import sys; sys.path.insert(0,'.'); from rig import *
fresh(); bpy.ops.import_scene.gltf(filepath='./assets/rubber_boots/rubber_boots.gltf'); o=[o for o in bpy.data.objects if o.name=='rubber_boots_r'][0]; bpy.context.view_layer.update()
m=o.modifiers.new('d','DECIMATE'); m.ratio=.30; g=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); g.calc_loop_triangles(); A=np.array(o.matrix_world); uvl=g.uv_layers.active.data; key={}; V=[];U=[];F=[]
for t in g.loop_triangles:
    q=[]
    for l in t.loops:
        i=g.loops[l].vertex_index; u=tuple(round(x,4) for x in uvl[l].uv); k=(i,u)
        if k not in key: key[k]=len(V); V.append((A@np.r_[g.vertices[i].co[:],1])[:3]); U.append((u[0],1-u[1]))
        q.append(key[k])
    F.append(q)
V=np.array(V); print('##',len(V),len(F),V.min(0),V.max(0)); top=V[V[:,2]>.36]; heel=V[(V[:,2]>.08)&(V[:,2]<.12)]; print('## top',top.mean(0),'toe', V[np.argmin(V[:,1])],V[np.argmax(V[:,1])], heel.mean(0)); c=heel.mean(0); 
np.savez('./boot.npz',v=np.asarray(V)+[.4,-.058,0],f=np.array(F),uv=np.array(U,'f'))
