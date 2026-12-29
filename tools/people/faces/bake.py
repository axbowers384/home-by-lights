"""Lay MakeHuman's photographed skins (marked public domain) over the game's own head. Writes faces.npz (uv for each point) and face_*.png"""
from lib import *; import sys
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.interpolate import RBFInterpolator
P,f,uv,fu,b=mhhead(); T=tris(f); TU=tris(fu); c=uv[TU].mean(1); px=c*[2048,-2048]+[0,2048]
bad=((px[:,0]<325)&(px[:,1]>720)&(px[:,1]<960))|((px[:,0]>1530)&(px[:,1]>1750)); T=T[~bad]; TU=TU[~bad]
h=np.load('../head.npz'); M=h['m']; Q=tris(h['q'])
bv=lambda V,T:BVHTree.FromPolygons(V.tolist(),T.tolist()); A,B=bv(P,T),bv(M,Q)
fr=lambda t,x,z:np.array(t.ray_cast(Vector((x,1,z)),Vector((0,-1,0)))[0]); sd=lambda t,y,z,s:np.array(t.ray_cast(Vector((s,y,z)),Vector((-s,0,0)))[0])
F=[((.0446,.7285),(.0492,1.6515)),((.0192,.7265),(.0192,1.650)),((.0315,.7335),(.034,1.659)),((.0315,.7235),(.034,1.6455)),((.034,.748),(.036,1.672)),((.012,.742),(.012,1.664)),((0,.730),(0,1.652)),((0,.694),(0,1.6208)),((.0170,.691),(.0185,1.615)),((.010,.6855),(.0105,1.608)),((0,.679),(0,1.604)),((.026,.6605),(.0305,1.577)),((.006,.6705),(.007,1.5855)),((0,.6625),(0,1.5805)),((0,.6595),(0,1.5765)),((0,.649),(0,1.5685)),((.015,.651),(.0175,1.570)),((0,.643),(0,1.561)),((0,.628),(0,1.545)),((.04,.632),(.045,1.550)),((.05,.69),(.055,1.61)),((0,.79),(0,1.71)),((.055,.765),(.060,1.685)),((.05,.60),(.062,1.51)),((0,.60),(0,1.51))]
D=[((.0526,.732),(.046,1.6575)),((.0557,.686),(.0518,1.604)),((.062,.709),(.0565,1.6285)),((.037,.713),(.027,1.640)),((.064,.650),(.067,1.566)),((-.01,.77),(-.02,1.69)),((.03,.82),(.02,1.745)),((-.005,.665),(-.012,1.57))]
S=[];E=[]
for a,q in F:
    for s in ((1,-1) if a[0] else (1,)): S.append(fr(A,a[0]*s,a[1])); E.append(fr(B,q[0]*s,q[1]))
for a,q in D:
    for s in (1,-1): S.append(sd(A,*a,s)); E.append(sd(B,*q,s))
top=lambda V:V[V[:,2].argmax()]; back=lambda V,z:np.array([0,V[abs(V[:,2]-z)<.01][:,1].min(),z])
S+= [np.array([0,.068,.849]),back(P[f].reshape(-1,3),.765),back(P[f].reshape(-1,3),.65)]; E+=[np.array([0,.04,1.7685]),back(M,1.687),back(M,1.555)]
S,E=map(np.array,(S,E)); W=P.copy(); u=np.unique(T); W[u]=RBFInterpolator(S,E,kernel='thin_plate_spline',smoothing=1e-7)(P[u]); C=bv(W,T)
# the game's own way of laying a picture round the head: most of it goes to the face
an=np.arctan2(M[:,0],M[:,1]-.03); t=np.abs(an)/np.pi; U=np.c_[.5+.5*np.sign(an)*(1-(1-t)**1.7),(M[:,2]-1.44)/.332]
w_,h_=1024,768; q2=U[Q].copy(); wrap=(q2[:,:,0].max(1)-q2[:,:,0].min(1)>.5); q2[wrap]+=np.where(q2[wrap][:,:,:1]<.5,[1.,0],[0,0]); pp=np.vstack([q2.reshape(-1,2),(q2-[1,0]).reshape(-1,2)])*[w_,h_]; TT=np.arange(len(pp)).reshape(-1,3)
R=np.hypot(M[Q][:,:,0],M[Q][:,:,1]-.03).reshape(-1); I,Bc,Z=raster(pp,np.r_[R,R],TT,w_,h_); I=np.where(I>=0,I%len(Q),-1); k=np.argwhere(I>=0); pos=(M[Q[I[k[:,0],k[:,1]]]]*Bc[k[:,0],k[:,1]][:,:,None]).sum(1)
co=np.zeros((len(k),2))
for i,p in enumerate(pos):
    l,n,j,d=C.find_nearest(Vector(p)); a,bb,cc=W[T[j]]; v0,v1,v2=bb-a,cc-a,np.array(l)-a; d00,d01,d11,d20,d21=v0@v0,v0@v1,v1@v1,v2@v0,v2@v1; dd=d00*d11-d01*d01; v=(d11*d20-d01*d21)/dd; w=(d00*d21-d01*d20)/dd; co[i]=uv[TU[j]].T@[1-v-w,v,w]
np.savez('faces.npz',uv=U,k=k,co=co,I=I); print('texels',len(k))
