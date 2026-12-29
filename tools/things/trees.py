"""trees and bushes that stand about the villages, grown here from rules and not scanned.   python trees.py <kind> [picture] [az] [el] [distance]"""
from ships import *
import ships
for n in list(K): K.pop(n)
TAU=math.tau
def limb(P,r0,r1,k,sides): n=len(P); return path(P,[r0+(r1-r0)*(i/(n-1))**.8 for i in range(n)],k,sides,ul=.8)
def grow(seed,h,wind,spread,levels,thin,k,twig,sides=(7,5,4,3)):
    """a bare tree: every limb wanders, forks and leans away from the sea wind (towards +y)"""
    R=random.Random(seed); out=[]; tw=[]
    def go(p,d,l,r,lv):
        P=[p]; n=6 if lv==0 else 5 if lv<levels-1 else 4; q=V(p); d=V(d).normalized()
        for i in range(n):
            d=(d+V((R.gauss(0,.16),R.gauss(0,.16)+wind*(.10+.05*lv),R.gauss(0,.10)+(.07 if lv<2 else .03)))).normalized(); q=q+d*l/n; P.append(q.copy())
        e=max(thin,r*.42); o=limb(P,r,e,k if lv<2 else twig,sides[min(lv,3)]); (out if lv<levels-1 else tw).append(o)
        if lv>=levels: return
        kids=[5,5,5,4][min(lv,3)]
        for j in range(kids):
            t=.42+.58*(j+R.uniform(.2,.9))/kids if lv==0 else .25+.75*(j+R.uniform(0,.9))/kids; i=min(n-1,int(t*n)); f=t*n-i; b=P[i].lerp(P[i+1],min(1,f)); ax=(P[i+1]-P[i]).normalized(); s=ax.orthogonal().normalized(); s.rotate(M.Rotation(j*2.4+R.uniform(-.5,.5),3,ax)); go(b,ax*R.uniform(.5,.85)+s*spread,l*R.uniform(.55,.75),max(thin,(r+(e-r)*t)*.62),lv+1)
    go(V((0,0,-.4)),(0.02,.03,1),h*.52,h*.025,0); return out,tw
BARK=(.17,.145,.115); TWIG=(.115,.085,.07)
def bare(seed,h,wind,spread,n):
    a,b=grow(seed,h,wind,spread,4,.021,mat('',BARK,1),mat('',TWIG,1)); return [T(join(a),int(n*.45)),T(join(b),int(n*.55))]
@kind
def treea(): return bare(5,7.5,.35,.62,8200)
@kind
def treeb(): return bare(11,5.2,.95,.75,7400)
@kind
def treec(): return bare(23,9.5,.18,.52,8800)
def blades(P,D,L,W,k,name):
    """many small leaves or tufts: where, which way, how long, how wide"""
    v=[];f=[]
    for p,d,l,w in zip(P,D,L,W):
        d=d.normalized(); s=d.cross(V((R0.gauss(0,1),R0.gauss(0,1),R0.gauss(0,1)))).normalized()*w; i=len(v); v+=[p-s*.6,p+s*.6,p+d*l*.6+s,p+d*l,p+d*l*.6-s]; f+=[(i,i+1,i+2,i+3,i+4)]
    return mesh(name,v,f,None,k,smooth=False)
R0=random.Random(3)
@kind
def spruce():
    """ten metres, eight tiers of hanging boughs that thicken into one another"""
    R=random.Random(8); k=mat('',(.030,.052,.026),11); k2=mat('',(.048,.075,.034),11); tr=limb([V((0,0,-.6)),V((.02,0,3)),V((0,.03,6.5)),V((0,0,9.7))],.17,.015,mat('',(.12,.085,.06),1),8); O=[T(tr,60)]; P=[];D=[];L=[];W=[];P2=[];D2=[];L2=[];W2=[]; boughs=[]
    n=250
    for i in range(n):
        z=.9+8.9*(i/n)**.92; a=i*2.39996+R.uniform(-.25,.25); r=(2.35*(1-(z-.6)/9.6)**.92+.10)*R.uniform(.78,1.12); up=-.42+.75*(z/10)**2; B=[]; d=V((math.cos(a),math.sin(a),0)); m=max(3,int(r*5))
        for j in range(m+1): t=j/m; B.append(d*r*t+V((0,0,z+up*r*t+.22*r*t*t)))
        boughs.append(limb(B,.022,.006,mat('',(.10,.075,.05),1),3)); side=V((-d.y,d.x,0))
        for j in range(int(r*12)+4):
            t=.18+.82*math.sqrt(R.random()); q=min(m-1,int(t*m)); b=B[q].lerp(B[q+1],t*m-q); s=R.choice((-1,1)); g=side*s*R.uniform(.35,1)+d*R.uniform(.35,.9)+V((0,0,R.uniform(-.75,.05))); l=(.22+.30*(1-t))*R.uniform(.7,1.25)*(.55+.45*r/2.3); (P if R.random()<.7 else P2).append(b); l*=1.3; w=l*.25
            if len(P)>len(D): D.append(g); L.append(l); W.append(w)
            else: D2.append(g+V((0,0,.25))); L2.append(l); W2.append(w)
    core=lathe([(.02,.75)]+[((2.35*(1-(z-.6)/9.6)**.92+.10)*(.62 if i%2 else .40),z) for i,z in enumerate([.8+j*.32 for j in range(27)])]+[(.01,9.6)],mat('',(.014,.024,.013),11),11); q=pts(core)
    for i,v in enumerate(core.data.vertices): v.co.x*=1+.35*R.uniform(-1,1); v.co.y*=1+.35*R.uniform(-1,1); v.co.z+=R.uniform(-.12,.12)
    O.append(T(core,99999)); x=join(boughs); O.append(T(x,1500)); O+=[T(blades(P,D,L,W,k,'n'),99999),T(blades(P2,D2,L2,W2,k2,'n2'),99999)]; return O
def bush(seed,r,h,col,col2,n,twigs):
    R=random.Random(seed); P=[];D=[];L=[];W=[];Q=[[],[],[],[]]; lumps=[(R.uniform(-.6,.6)*r,R.uniform(-.6,.6)*r,R.uniform(.12,.62)*h,R.uniform(.38,.62)*r) for _ in range(10)]
    for i in range(n):
        x,y,z,s=R.choice(lumps); d=V((R.gauss(0,1),R.gauss(0,1),abs(R.gauss(.2,1)))).normalized(); p=V((x,y,z))+V((d.x*s,d.y*s,d.z*s*h/r*.9))*R.uniform(.75,1.05); p.z=max(.02,p.z); t=(P,D,L,W) if R.random()<.6 else Q; t[0].append(p); t[1].append(d+V((R.gauss(0,.5),R.gauss(0,.5),R.gauss(.2,.4)))); l=R.uniform(.09,.17); t[2].append(l); t[3].append(l*.30)
    O=[T(blades(P,D,L,W,mat('',col,11),'b'),99999),T(blades(*Q,mat('',col2,11),'c'),99999)]; S=[]
    for i in range(twigs): a=R.uniform(0,TAU); e=V((math.cos(a)*r*R.uniform(.3,.95),math.sin(a)*r*R.uniform(.3,.95),h*R.uniform(.6,1.05))); S.append(limb([V((0,0,-.15)),e*.5+V((0,0,.05)),e],.014,.005,mat('',TWIG,1),3))
    B=[]
    for x,y,z,q in lumps:
        b=lathe([(.01,-.5),(.62,-.3),(.8,.1),(.55,.5),(.01,.68)],mat('',tuple(c*.45 for c in col),11),8); put(b,x,y,max(.1,z),R.uniform(0,6),s=(q,q,q*h/r*.95)); 
        for v in b.data.vertices: v.co+=V((R.gauss(0,.05),R.gauss(0,.05),R.gauss(0,.05)))
        B.append(b)
    O.append(T(join(B),99999)); O.append(T(join(S),twigs*12)); return O
@kind
def gorse(): return bush(4,1.15,1.35,(.050,.072,.026),(.095,.088,.030),1500,16)
@kind
def hedge(): return bush(9,1.4,1.1,(.040,.050,.022),(.110,.070,.040),1500,30)
ships.__dict__['K'].update(K)
if __name__=='__main__': ships.main(sys.argv[1:])
