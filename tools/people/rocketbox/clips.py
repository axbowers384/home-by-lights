"""Recorded movement for the game's people: every clip as global turns from the avatars' rest pose. -> out/clips_<sex>.npz"""
import sys, glob, numpy as np; from export import *
import bpy
from scipy.spatial.transform import Rotation as Rn
sex=sys.argv[1]; ref=np.load('out/Male_Adult_03.npz' if sex=='m' else 'out/Female_Adult_04.npz'); out={}
for f in sorted(glob.glob(R+f'Animations/*/{sex}_*.max.fbx')):
    n=f.split('/')[-1][2:-8]; o=load(f); H,Q,P=rig(o); a=o.animation_data.action; s,e=a.frame_range; M=np.array(o.matrix_world)[:3,:3]; M/=np.linalg.norm(M,axis=0); qs=[];ps=[]
    pb=[o.pose.bones.get('Bip01 '+b) for b in BONES]; miss=[b for b,p in zip(BONES,pb) if p is None]; root=o.pose.bones.get('Bip01')
    for fr in np.arange(s,e,2):
        bpy.context.scene.frame_set(int(fr)); G=[]
        for i,p in enumerate(pb): G.append(ref['Q'][i] if p is None else F[:,None]*(M@np.array(p.matrix)[:3,:3]))
        G=np.array(G); G/=np.linalg.norm(G,axis=1)[:,None]; D=np.einsum('nij,nkj->nik',G,ref['Q']); qs.append(Rn.from_matrix(D).as_quat()); ps.append(np.array(o.matrix_world@pb[0].head)*F)
    qs=np.array(qs);ps=np.array(ps); out[n+'_q']=qs; out[n+'_p']=ps
    fk=[]; print(n,len(qs),'miss',miss,'bone length err',np.abs(np.linalg.norm(H-H[P],axis=1)-np.linalg.norm(ref['H']-ref['H'][ref['P']],axis=1)).max().round(4),'pelvis',ps[0].round(3),ps[-1].round(3))
np.savez(f'out/clips_{sex}.npz',**out)
