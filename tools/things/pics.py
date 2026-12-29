"""The pictures for pack.mjs: colour, with how metallic it is in the fourth channel, and the lean of the surface with its roughness.  python pics.py <models folder>"""
import sys,os,json,glob,re; from PIL import Image; import numpy as np
from concurrent.futures import ThreadPoolExecutor
OUT=sys.argv[1]; PH=os.environ.get('SCANS','scans').rstrip('/')+'/'; Y=json.load(open('layers.txt')); S=512
def im(f,mode='RGB',s=S): return np.asarray(Image.open(f).convert(mode).resize((s,s),Image.LANCZOS),float)/255
def get(n,s):
    t='tex/'
    if os.path.exists(t+n+'.png'): c=im(t+n+'.png',s=s); d=im(t+n+'-n.png',s=s); r=im(t+n+'-r.png','L',s); return c,d,r,0*r
    if os.path.exists(f'{PH}tex/{n}-c.jpg'): p=f'{PH}tex/{n}-'; c=im(p+'c.jpg',s=s); r=im(p+'r.jpg','L',s); return c,im(p+'n.jpg',s=s),r,0*r
    f=Y['tex'].get(n)
    if f and 'rocketbox' in f:
        c=im(f,s=s); b=im(f.replace('_color','_bump'),'L',s); gx=np.gradient(b,axis=1); gy=np.gradient(b,axis=0); d=np.dstack([-gx*2.2,gy*2.2,np.ones_like(gx)]); d/=np.linalg.norm(d,axis=2,keepdims=True); r=np.full((s,s),.85); return c,d*.5+.5,r,0*r
    for g in glob.glob(f'{PH}m/*/*.gltf'):
        q=json.load(open(g)); D=os.path.dirname(g)+'/'
        for m in q.get('materials',[]):
            p=m['pbrMetallicRoughness']; 
            if 'baseColorTexture' not in p: continue
            u=lambda t:D+q['images'][q['textures'][t['index']]['source']]['uri']
            if os.path.realpath(u(p['baseColorTexture']))==os.path.realpath(f):
                c=im(u(p['baseColorTexture']),s=s); d=im(u(m['normalTexture']),s=s) if 'normalTexture' in m else np.dstack([np.full((s,s),.5)]*2+[np.ones((s,s))]); t=p.get('metallicRoughnessTexture'); r=im(u(t),s=s) if t else np.dstack([np.ones((s,s)),np.full((s,s),.7),np.zeros((s,s))]); return c*(.55+.45*r[...,:1]),d,r[...,1],r[...,2]*p.get('metallicFactor',1)
    raise SystemExit('no picture for '+n+' '+str(f))
def one(l):
    sh=[(k,v) for k,v in Y['share'].items() if v[0]==l]
    if sh:
        c=np.ones((S,S,3))*.5; d=np.ones((S,S,3))*.5; r=np.ones((S,S)); k=np.zeros((S,S)); h=S//2
        for n,(_,x,y) in sh:
            if n not in Y['tex']: continue
            q=get(n,h); w=(slice(int(y*S),int(y*S)+h),slice(int(x*S),int(x*S)+h)); c[w],d[w],r[w],k[w]=q
    else: c,d,r,k=get(l,S)
    R={'wooden_barrels_01':.80,'hessian_230':.95,'linen':.94,'ticking':.93,'knitted_fleece':.97,'poly_wool_herringbone':.96,'gingham_check':.93,'velour_velvet':.9,'curly_teddy_natural':.97,'paper':.86,'leather_white':.8,'rocks':.88,'wicker_basket_02':.82,'wicker_basket_01':.82,'planter_pot_clay':.88,'sheep':.95,'goose':.88}.get(l)   # how dull it is on the whole, by eye
    if R: r=np.clip(r-r.mean()+R,0,1)
    t=0
    for suf,a in (('',np.dstack([c,.5+.5*k])),('-n',np.dstack([d[...,0],1-d[...,1],r]))):
        f=f'{OUT}/{l}{suf}.webp'; Image.fromarray((a*255+.5).clip(0,255).astype('uint8')).save(f,quality=82,method=6,exact=True); t+=os.path.getsize(f)
    return t
with ThreadPoolExecutor(4) as x: print('KB',sum(x.map(one,Y['layers']))//1024)
for f in glob.glob(OUT+'/*.webp'):
    n=os.path.basename(f)[:-5].removesuffix('-n')
    if n not in Y['layers']+['people','faces']: print('not used now:',f)
