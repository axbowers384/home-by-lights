from lib import *; import sys
from scipy.ndimage import distance_transform_edt, gaussian_filter
z=np.load('faces.npz'); k,co,I=z['k'],z['co'],z['I']; H,W=I.shape
for n in sys.argv[1:]:
    im=np.asarray(Image.open(n+'.png').convert('RGB')).astype(float); O=np.zeros((H,W,3)); O[k[:,0],k[:,1]]=sample(im,co)
    # the eyes in the photograph's lids and any gap are filled from beside them
    j=distance_transform_edt(I<0,return_distances=False,return_indices=True); O=O[j[0],j[1]]; Image.fromarray(O.clip(0,255).astype('uint8')[::-1]).save('face_'+n.replace('skinned','').replace('_diffuse','')+'.png')
