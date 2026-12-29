import numpy as np, os
from PIL import Image
z=np.load('t.npz'); gx,gy=z['gx']*.9,z['gy']*.9; l=np.sqrt(1+gx**2+gy**2); a=np.dstack([-gx/l*.5+.5,-gy/l*.5+.5,z['cav']]); R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../materials/')
# row 0 of the array is the foot of the cloth; pictures start at the top
Image.fromarray((np.clip(a[::-1],0,1)*255).astype('u1')).save(R+'wool-n.webp',quality=90,method=6)
im=Image.open('assets/poly_wool_herringbone/Diffuse_1k.jpg').convert('RGB'); im.save(R+'wool.webp',quality=84,method=6); p=np.asarray(im)/255.; print(np.where(p>.04045,((p+.055)/1.055)**2.4,p/12.92).reshape(-1,3).mean(0).round(4))
