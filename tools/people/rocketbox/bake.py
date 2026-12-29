"""Makes the game's files for one of the Rocketbox people: bake.py <avatar> <short name> -> models/folk/<short>.bin, -b -h -n -m -o .webp
.bin is raw deflate: u32 header length, JSON header, corners (24 bytes each: place i16x3 /16000, zone+8*slot i16, facing i8x4, uv u16x2 /16384-1, bones u8x4, weights u8x4), then u16 indices"""
import sys, glob, json, zlib, struct, numpy as np
from PIL import Image
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
n,short=sys.argv[1:3]; OUT=sys.argv[3] if len(sys.argv)>3 else '/home/user/home-by-lights/models/folk/'
A='/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/*/'+n+'/Textures/'
d=np.load(f'out/{n}.npz'); V,I=d['v'],d['i']; P,N,UV,J,W,S=V[:,:3],V[:,3:6],V[:,6:8],V[:,8:12].astype(int),V[:,12:16],V[:,16].astype(int)
def pic(k):
    f=[g for g in glob.glob(A+'*'+k+'.tga') if 'glasses' not in g]; return Image.open(f[0]) if f else None
body,head,op=pic('body_color'),pic('head_color'),pic('opacity_color')
assert UV.min()>-1 and UV.max()<3,(UV.min(),UV.max())
# islands of the picture, and what each is
m=len(V); e=np.r_[I[:,[0,1]],I[:,[1,2]]]; _,lab=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(m,m)),False)
def on(bones): return (np.isin(J,bones)*W).sum(1)
hand=on([9,13]+list(range(27,57))); foot=on([16,17,20,21]); leg=on([14,15,18,19]); arm=on([7,8,11,12])
T=np.asarray(body.convert('RGB')).astype(float)/255; h,w=T.shape[:2]; px=T[np.clip(((1-UV[:,1])%1*h).astype(int),0,h-1),np.clip((UV[:,0]%1*w).astype(int),0,w-1)]
r,g,b=px.T; skin=(r>.55)&(r>g*1.12)&(g>b*1.02)&(r-b>.10)&(r-b<.45)&(b/np.maximum(r,.01)>.42)
zone=np.zeros(m,int); lum=lambda c:(c**2.2)@[.3,.59,.11]
for l in np.unique(lab[S==0]):
    q=(lab==l)&(S==0)
    if hand[q].mean()>.55: z=0
    elif foot[q].mean()>.5: z=3
    elif (leg[q].mean()>.55 and P[q,2].mean()<.85) or P[q,2].mean()<.68: z=3 if skin[q].mean()>.5 else 2
    else: z=1
    zone[q]=z
    if z==1: dk=lum(px)>2.2*np.median(lum(px[q])); fa=q&dk&skin&(arm>.5)&(skin[q].mean()<.4)&(r>.6); fa&=fa.sum()>11; zone[(q&dk&skin&(P[:,2]>1.25)&(abs(P[:,0])<.09)&(P[:,1]>-.03))|fa]=0
    if '-v' in sys.argv: print(l,q.sum(),'zone',z,'z',P[q,2].min().round(2),P[q,2].max().round(2),'skin',skin[q].mean().round(2))
lum=lambda c:(c**2.2)@[.3,.59,.11]; mean=[float(np.median(lum(px[zone==z]))) if (zone==z).any() else .1 for z in(1,2,3)]
if '-v' in sys.argv:
    q=(S==0)&(zone==0)&(P[:,2]>1.12); print('bare',q.sum(),np.c_[P[q],px[q],lab[q]].round(2)[:40])
# cuffs go with the forearm, not the hand
for f,hs in((8,[9]+list(range(27,42))),(12,[13]+list(range(42,57)))): J[np.isin(J,hs)&(S==0)[:,None]&np.isin(zone,[1])[:,None]]=f
# how far out the head is, every way from its middle, for the hats
H=d['H'].copy(); q=(S==1)&(on([5,22,23,24])>.5); top=P[q,2].max(); c=np.array([0,(P[q&(P[:,2]>top-.10),1].min()+P[q&(P[:,2]>top-.10),1].max())/2,top-.115]); tri=P[I[(S[I[:,0]]==1)]]; e1,e2=tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]; R=[]
for j in range(14):
    for i in range(32):
        t=j/13*1.95; a=i/32*2*np.pi; D=np.array([np.sin(t)*np.sin(a),np.sin(t)*np.cos(a),np.cos(t)]); pv=np.cross(D,e2); det=(e1*pv).sum(1); ok=abs(det)>1e-12; inv=np.where(ok,1/np.where(ok,det,1),0); tv=c-tri[:,0]; u=(tv*pv).sum(1)*inv; qv=np.cross(tv,e1); v=(qv@D)*inv; s=(e2*qv).sum(1)*inv; k=ok&(u>=0)&(v>=0)&(u+v<=1)&(s>.03); R.append(float(s[k].max()) if k.any() else .10)
R=np.array(R).reshape(14,32); np.save(f'out/R_{short}.npy',R); sx='f' if short[0]=='f' or short[:2]=='bf' else 'm'; al=[np.load(g) for g in sorted(glob.glob('out/R_*.npy')) if (g.split('R_')[1][0]=='f' or g.split('R_')[1][:2]=='bf')==(sx=='f')]; lo=np.sort(np.stack(al),0)[min(1,len(al)-1)]
w=np.clip((np.arange(14)/13*1.95-1.0)/.3,0,1)[:,None]; R=np.clip(R,lo,lo+.004+.028*w).ravel()
eye=(d['H'][23]+d['H'][24])/2
vb=np.zeros(m,np.dtype([('p','<i2',3),('z','<i2'),('n','i1',4),('u','<u2',2),('j','u1',4),('w','u1',4)])); vb['p']=np.round(P*16000); vb['z']=zone+8*S; vb['n'][:,:3]=np.nan_to_num(np.round(N*127)); vb['u']=np.round((UV+1)*16384); vb['j']=J; k=np.round(W*255).astype(int); k[:,0]+=255-k.sum(1); vb['w']=k
hd=json.dumps(dict(n=m,tris=[int(x) for x in d['cnt']],H=np.round(d['H'],4).tolist(),P=d['P'].tolist(),mean=[round(x,4) for x in mean],mid=np.round(c,4).tolist(),R=[round(x,4) for x in R],eye=np.round(eye,4).tolist(),top=round(float(top),4))).encode(); hd+=b' '*(-len(hd)%4)
raw=struct.pack('<I',len(hd))+hd+vb.tobytes()+I.astype('<u2').tobytes(); z=zlib.compressobj(9,zlib.DEFLATED,-15); z=z.compress(raw)+z.flush(); open(OUT+short+'.bin','wb').write(z); tot=len(z)
def save(im,k,s,q):
    global tot; f=OUT+short+k+'.webp'; im.resize(s,Image.LANCZOS).save(f,quality=q,method=6,exact=True); import os; tot+=os.path.getsize(f)
save(body.convert('RGB'),'-b',(1024,1024),88); save(head.convert('RGB'),'-h',(1024,1024),88)
for k,s,o in(('body','-n',1024),('head','-m',512)):
    nm=np.asarray(pic(k+'_normal').convert('RGB').resize((o,o),Image.LANCZOS)); sp=np.asarray(pic(k+'_specular').convert('L').resize((o,o),Image.LANCZOS)); save(Image.fromarray(np.dstack([nm[...,0],nm[...,1],sp])),s,(o,o),84)
if op:
    a=np.asarray(op.convert('RGBA').resize((512,512),Image.LANCZOS)).astype(float); al=a[...,3:]/255; from scipy.ndimage import gaussian_filter as gf
    c0=a[...,:3]*al; wsum=al.copy(); acc=c0.copy()
    for s in(1,3,9,30): acc+=gf(c0,(s,s,0))*.02; wsum+=gf(al,(s,s,0))*.02
    c1=np.where(al>.6,a[...,:3],acc/np.maximum(wsum,1e-4)); save(Image.fromarray(np.dstack([np.clip(c1,0,255),a[...,3]]).astype(np.uint8),'RGBA'),'-o',(512,512),80)
print(n,short,m,'mean',mean,'eye',eye.round(3),'top',round(top,3),'mid',c.round(3),'KB',tot//1024, 'uv',UV.min(0).round(2),UV.max(0).round(2))
