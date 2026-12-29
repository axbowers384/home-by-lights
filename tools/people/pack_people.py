"""Everything the game needs to put people together, packed into models/people.bin.gz and models/people.json"""
import numpy as np, json, gzip, os
O='./out/'; D={}; chunks={}; blob=bytearray()
def oct_(n):
    n=n/np.maximum(np.abs(n).sum(1),1e-9)[:,None]; p=n[:,:2].copy(); b=n[:,2]<0; sg=lambda a:np.where(a>=0,1,-1); q=(1-np.abs(p[:,::-1]))*sg(p); p[b]=q[b]; return np.round(p*127).astype('i1')
def order(v,f):
    """corners in the order the triangles use them, so that neighbours sit together and pack small"""
    f=f.reshape(-1,3); used,first=np.unique(f.ravel(),return_index=True); o=used[np.argsort(first)]; m=-np.ones(len(v),int); m[o]=range(len(o)); return o,m[f]
def put(a): 
    global blob; at=len(blob); blob+=a.tobytes(); return at
S=16000.
def add(name,v,f,n,ao,s=None,uv=None,extra=None):
    # one corner per place: seams made while sewing don't matter
    o,f=order(v,f); at=len(blob); 
    def d16(a): a=np.round(a).astype('i4'); return np.diff(a,prepend=0).astype('i2')
    pl=[d16(v[o][:,i]*S) for i in range(3)]; N=oct_(n[o]); 
    for p in pl: put(p)
    if extra is not None:
        for i in range(3): put(d16((extra[o]-v[o])[:,i]*S))
    if uv is not None:
        for i in range(2): put(d16(uv[o][:,i]*16000))
    ix=np.diff(f.ravel().astype('i4'),prepend=0); assert len(o)<65536; put(ix.astype('i2'))
    put(np.diff(N[:,0].astype('i2'),prepend=0).astype('i1')); put(np.diff(N[:,1].astype('i2'),prepend=0).astype('i1')); put(np.round(np.clip(ao[o],0,1)*255).astype('u1')); s=np.zeros(len(o)) if s is None else s[o]; put(s.astype('u1'))
    if len(blob)%2: blob.append(0)
    chunks[name]=dict(at=at,v=len(o),i=f.size,**({'d':1} if extra is not None else {}),**({'u':1} if uv is not None else {}))
def get(var,part,drop=()):
    d=D.setdefault(var,np.load(O+var+'.npz')); q=[d[f'{part}|{k}'] for k in('v','f','s','uv','n','ao')]; v,f,s,uv,n,ao=q
    v=v*[-1,-1,1]; n=n*[-1,-1,1]
    if drop: f=f[~np.isin(s[f[:,0]],drop)]
    return v,f,s,uv,n,ao
def go(name,var,part,drop=(),**k):
    if not os.path.exists(O+var+'.npz'): print('missing',var); return
    v,f,s,uv,n,ao=get(var,part,drop); add(name,v,f,n,ao,s,**k)
h=np.load('./head.npz'); q=h['f'],h['q']
def nrm(v,f):
    N=np.zeros_like(v); n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]); [np.add.at(N,f[:,i],n) for i in range(4)]; return N/np.maximum(np.linalg.norm(N,axis=1),1e-12)[:,None]
f=h['q']; tri=np.vstack([f[:,[0,1,2]],f[:,[0,2,3]]]).reshape(2,-1,3).transpose(1,0,2).reshape(-1,3); add('head',h['m'],tri,nrm(h['m'],f),h['ao'],h['ear'].astype('u1'),extra=h['f'])
V=['mLongUp','mShortUp','mLongHold','mLongDown','mShortDown','mLongFid','fUp','fDown','fHold']
for x in V: go(x,x,'body',(4,) if x[0]=='f' and x!='fHold' else ())
for x in ('mSitLap','mSitHold','mSitFid','mSitUp'): go(x,x,'body',(1,3))
for x in ('fSitLap','fSitHold'): go(x,x,'body',(3,4))
# what every man, or every woman, has the same
if os.path.exists(O+'mShortDown.npz'):
    for p in ('thighR','thighL','shinR','shinL'): go('m'+p,'mShortDown',p)
def only(name,var,slots):
    if os.path.exists(O+var+'.npz'):
        v,f,s,uv,n,ao=get(var,'body'); f=f[np.isin(s[f[:,0]],slots)]; add(name,v,f,n,ao,s,**({'uv':uv} if 3 in slots else {}))
only('mSitLegs','mSitLap',[1]); only('mSitBoots','mSitLap',[3]); only('fSkirt','fHold',[4]); only('fSitSkirt','fSitLap',[4]); only('fSitBoots','fSitLap',[3])
v,f,s,uv,n,ao=get('mLongUp','bootR'); add('bootR',v,f,n,ao,s,uv=uv)
v,f,s,uv,n,ao=get('mLongUp','bootL'); add('bootL',v,f,n,ao,s,uv=uv)
A={'mUpR':('mLongUp','armR'),'mDownL':('mLongUp','armL'),'mDownR':('mLongDown','armR'),'mHoldR':('mLongHold','armR'),'mHoldL':('mLongHold','armL'),'mUpL':('mLongFid','armL'),'mSitUpR':('mSitUp','armR'),'mSitLapR':('mSitLap','armR'),'mSitLapL':('mSitLap','armL'),'fUpR':('fUp','armR'),'fDownL':('fUp','armL'),'fDownR':('fDown','armR'),'fHoldR':('fHold','armR'),'fHoldL':('fHold','armL'),'fSitLapR':('fSitLap','armR'),'fSitLapL':('fSitLap','armL')}
for k,(a,b) in A.items(): go(k,a,b)
sh={}
for x,y in (('m','mLongUp'),('f','fUp' if os.path.exists(O+'fUp.npz') else 'fHold')): d=np.load(O+y+'.npz'); sh[x]=[[round(float(c),4) for c in (-q[0],-q[1],q[2])] for q in d['sh']]
z=gzip.compress(bytes(blob),9); R='../../models/'; open(R+'people.bin','wb').write(z); json.dump(dict(chunks=chunks,joints=sh,scale=S),open(R+'people.json','w'),separators=(',',':')); print(len(blob),len(z),sum(c['v'] for c in chunks.values()),len(chunks))
