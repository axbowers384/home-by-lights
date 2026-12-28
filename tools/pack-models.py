"""Pictures for the models in tools/models.json: colour with how metallic it is in the fourth channel, and the lean of the surface with its roughness. python3 tools/pack-models.py <folder with the models>"""
import sys,os,json,glob; from PIL import Image; import numpy as np
A=sys.argv[1]; here=os.path.dirname(os.path.abspath(__file__)); S=512; tot=0
for q in json.load(open(here+'/models.json')):
    g=json.load(open(f"{A}/{q['from']}/{q['from']}.gltf")); names=[n for n in g['nodes'] if 'mesh' in n and (not q.get('only') or any(k in n['name'] for k in q['only']))]
    m=next(g['materials'][p['material']] for n in names for p in g['meshes'][n['mesh']]['primitives'] if 'glass' not in g['materials'][p['material']]['name'])
    im=lambda t,mode:np.asarray(Image.open(f"{A}/{q['from']}/"+g['images'][g['textures'][t['index']]['source']]['uri']).convert(mode).resize((S,S),Image.LANCZOS),float)/255
    p=m['pbrMetallicRoughness']; c=im(p['baseColorTexture'],'RGB'); n=im(m['normalTexture'],'RGB'); t=p.get('metallicRoughnessTexture'); r=im(t,'RGB') if t else np.dstack([np.ones((S,S)),np.full((S,S),.7),np.zeros((S,S))])
    c=np.dstack([c*(.55+.45*r[...,:1]),.5+.5*r[...,2]*p.get('metallicFactor',1)]); d=np.dstack([n[...,0],1-n[...,1],r[...,1]])
    for suffix,a,k in(('',c,82),('-n',d,82)):
        f=f"{here}/../models/{q['name']}{suffix}.webp"; Image.fromarray((a*255+.5).clip(0,255).astype('uint8')).save(f,quality=k,method=6,exact=True); tot+=os.path.getsize(f)
print('KB',tot//1024)
