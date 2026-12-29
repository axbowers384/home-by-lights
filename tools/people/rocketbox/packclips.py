"""The recorded movements the game uses, both sexes in one file: models/folk/moves.bin"""
import numpy as np, json, struct, zlib
from scipy.spatial.transform import Rotation as Rn
OUT='/home/user/home-by-lights/models/folk/moves.bin'; USE=[('idle','idle_neutral_04',2),('shift','idle_neutral_06',2),('wait','idle_waiting_01',2),('talk','gestic_talk_neutral_02',2),('sit','sit_chair_idle_neutral_01',2),('walk','walk_neutral_01',1)]
hd={};blob=b'';off=0
for s in 'mf':
    c=np.load(f'out/clips_{s}.npz'); hd[s]={}; mean=lambda a:np.array([[Rn.from_quat(a[:,j]).mean().as_quat()] for j in range(a.shape[1])])[:,0]
    for name,n,st in USE:
        q,p=c[n+'_q'][::st].copy(),c[n+'_p'][::st].copy()
        if name=='walk': p[:,1]-=np.linspace(0,1,len(p)+1)[:-1]*(p[-1,1]-p[0,1])*len(p)/(len(p)-1)
        f=mean(q[:,27:])              # fingers hardly move: one place for each clip
        b=q[:,:27]
        for i in range(1,len(b)): b[i]*=np.sign((b[i]*b[i-1]).sum(1,keepdims=True)+1e-9)
        a=np.round(b*32767).astype('<i2'); a=np.concatenate([a[:1],np.diff(a,axis=0)]) if False else a
        raw=np.round(p*16000).astype('<i2').tobytes()+np.transpose(a,(1,2,0)).tobytes()+np.round(f*32767).astype('<i2').tobytes(); hd[s][name]=dict(at=off,n=len(b),fps=15/st); blob+=raw; off+=len(raw)
    g=c[('hold_bag_idle' if s=='m' else 'hold_bag_idle_01')+'_q'][0]; h=[Rn.from_quat(g[9])]*15+[Rn.from_quat(g[13])]*15
    hd[s]['grip']=[np.round((h[j].inv()*Rn.from_quat(g[27+j])).as_quat(),4).tolist() for j in range(30)]
h=json.dumps(hd).encode(); h+=b' '*(-len(h)%4); raw=struct.pack('<I',len(h))+h+blob; z=zlib.compressobj(9,zlib.DEFLATED,-15); z=z.compress(raw)+z.flush(); open(OUT,'wb').write(z); print(len(raw)//1024,len(z)//1024)
