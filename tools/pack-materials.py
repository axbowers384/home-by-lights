"""Makes materials/ from Poly Haven originals: a colour picture, and one with the lean of the surface (red, green) and its roughness (blue).
The order of the names has to match materials.js. Set A to the folder that holds them."""
import sys,os,json; from PIL import Image; import numpy as np
A=sys.argv[1]; out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','materials'); os.makedirs(out,exist_ok=True)
L=['wood_table_worn','rough_wood','castle_wall_slates','worn_mossy_plasterwall','roof_slates_02','metal_plate_02','rock_face_03','green_metal_rust','aerial_grass_rock','low_tide_rocks','snow_02','cliff_side']
S=1024; tot=0
def im(i,m,mode):
    p=f'{A}/{i}/{m}_1k.jpg'; return np.asarray(Image.open(p).convert(mode).resize((S,S),Image.LANCZOS),float)/255 if os.path.exists(p) else None
for k,i in enumerate(L):
    c=im(i,'Diffuse','RGB'); n=im(i,'nor_gl','RGB'); r=im(i,'Rough','L'); ao=im(i,'AO','L')
    if ao is not None: c=c*(.45+.55*ao[...,None])
    d=np.dstack([n[...,0],n[...,1],r if r is not None else np.full((S,S),.8)])
    for suffix,a,q in(('',c,80),('-n',d,82)):
        f=f'{out}/{i}{suffix}.webp'; Image.fromarray((a*255+.5).clip(0,255).astype('uint8')).save(f,quality=q,method=6,use_sharp_yuv=True); tot+=os.path.getsize(f)
    print(k,i,'avg',(c.mean((0,1))*255).astype(int),'rough',round(float(d[...,2].mean()),2))
print('total KB',tot//1024)
