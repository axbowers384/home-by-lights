"""the ships, drawn to the sizes and lamp places in life.js. x starboard, y forward, z up from the waterline"""
from build import *
def sm(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
SP=lambda *t:mat('shippaint',t or (1,1,1))
WHITE=(.80,.785,.74); GREY=(.36,.38,.38); BLACK=(.10,.10,.11); BUFF=(.60,.38,.17); DECK=(.23,.30,.26); RED=(.62,.13,.09)
RUST=lambda *t:mat('rusty_metal_02',t or (.7,.62,.6))
IRON=lambda:mat('rusty_metal_02',(.34,.33,.33))
class Hull:
    """L long, B in the beam, D the draught; rail(t) and deck(t) heights at t from 0 at the stern to 1 at the bow"""
    def __init__(s,L,B,D,rail,deck,layer,zr,stern='round',full=.62,fine=2.1,flare=.55,rake=.9): s.L,s.B,s.D,s.rail,s.deck,s.layer,s.zr,s.stern,s.full,s.fine,s.flare,s.rake=L,B,D,rail,deck,layer,zr,stern,full,fine,flare,rake
    def half(s,t,g):
        """half the beam at t, at g of the way from keel to rail"""
        f=max(0,(t-s.full)/(1-s.full)); top=s.B/2*max(0,1-f**(s.fine+.9))**.62; low=s.B/2*max(0,1-f**(s.fine*.62))**1.15
        if s.stern=='round': q=min(1,t/.085); e=math.sqrt(max(0,1-(1-q)**2)); top*=e; low*=sm(0,.30,t)*.85+.15*sm(0,.12,t)
        else: q=min(1,t/.35); top*=.80+.20*q**.8; low*=.45+.55*q
        k=sm(.15,.95,g); w=low+(top-low)*k; bil=5.0-3.3*f; return w*(1-(1-min(1,g*1.9))**bil)**(.42+.5*f)
    def pt(s,t,g):
        zk=-s.D+(s.D+.25)*sm(.94,1,t)*.7+(s.D*.55*(1-sm(0,.2,t)) if s.stern=='round' else s.D*.25*(1-sm(0,.3,t))); z=zk+(s.rail(t)-zk)*g; y=(t-.5)*s.L; 
        y+=s.rake*max(0,z/s.rail(1))**1.2*sm(.72,1,t)-s.rake*sm(.72,1,t)*.0 - (s.rake*.35 if t>.9 else 0)*0
        if s.stern=='round': y-=.9*max(0,z/s.rail(0))*(1-sm(0,.16,t))-.9*(1-sm(0,.16,t))
        return s.half(t,g),y,z
    def at(s,t,z,out=0):
        """the point on the side at this height"""
        a,b=0,1
        for _ in range(22):
            m=(a+b)/2
            if s.pt(t,m)[2]<z: a=m
            else: b=m
        p=s.pt(t,a); return V((p[0]+out,p[1],z))
    def T(s,N):
        r=[]
        for i in range(N+1): u=i/N; r.append(.5-.5*math.cos(math.pi*u)*(.35+.65*abs(math.cos(math.pi*u))**.0) if False else (u*.45+(.5-.5*math.cos(math.pi*u))*.55))
        return r
    def shell(s,N=64,G=16,thick=.10):
        ts=s.T(N); gs=[(j/G)**.9 for j in range(G+1)]; v=[];f=[];uv=[]; W=G+1; z0,z1=s.zr
        def tx(p): return ((p.y+s.L/2)/(s.L+s.rake)*.98+.01,(p.z-z0)/(z1-z0))
        out=[]
        for sd in (1,-1):
            v=[V(s.pt(t,g)) for t in ts for g in gs]; v=[V((p.x*sd,p.y,p.z)) for p in v]; f=[];uv=[]
            for i in range(N):
                for j in range(G): q=[i*W+j,(i+1)*W+j,(i+1)*W+j+1,i*W+j+1]; q=q if sd>0 else q[::-1]; f.append(q); uv.append([tx(v[k]) for k in q])
            o=mesh('side',v,f,uv,mat(s.layer)); edge(o,38); out.append(o)
        if s.stern!='round':
            v=[]; 
            for g in gs: p=s.pt(0,g); v+=[V((-p[0],p[1],p[2])),V((p[0],p[1],p[2]))]
            f=[(2*j+1,2*j,2*j+2,2*j+3) for j in range(G)]; out.append(mesh('tran',v,f,[[(.5+v[k].x/s.L,(v[k].z-z0)/(z1-z0)) for k in q] for q in f],mat(s.layer)))
        return out
    def inside(s,col,thick=.10,cap=None,N=52,z=None,ya=0,yb=1):
        """the inside of the bulwark, the capping rail on top, and the deck"""
        ts=[ya+(yb-ya)*t for t in s.T(N)]; out=[]
        for sd in (1,-1):
            v=[];f=[];uv=[]
            for t in ts:
                r=s.rail(t); d=s.deck(t)-.02; w=max(.02,s.half(t,1)-thick); w2=max(.02,s.at(t,d).x-thick); y=s.pt(t,1)[1]-(.25*sm(.95,1,t)); v+=[V((w*sd,y,r)),V((min(w,w2)*sd,s.at(t,d).y-.25*sm(.95,1,t),d))]
            for i in range(N): q=(2*i,2*i+2,2*i+3,2*i+1); q=q if sd>0 else q[::-1]; f.append(q); uv.append([(v[k].y*.5,v[k].z*.5) for k in q])
            out.append(mesh('in',v,f,uv,SP(*col)))
        if cap:
            for sd in (1,-1): out.append(s.belt(lambda t:s.rail(t)+.0,cap[0],cap[1],cap[2],sd,N,ya,yb,off=-cap[0]*.35))
        return out
    def decking(s,k,N=44,ya=0,yb=1,scale=.5,camber=.02,thick=.09):
        ts=[ya+(yb-ya)*t for t in s.T(N)]; v=[];f=[];uv=[]; C=9
        for t in ts:
            d=s.deck(t); p=s.at(t,d); w=max(.02,p.x-thick)
            for c in range(C): u=c/(C-1)*2-1; v.append(V((w*u,p.y-.25*sm(.95,1,t),d+camber*s.B*(1-u*u))))
        for i in range(N):
            for c in range(C-1): q=(i*C+c,i*C+c+1,(i+1)*C+c+1,(i+1)*C+c); f.append(q); uv.append([(v[k_].x*scale,v[k_].y*scale) for k_ in q])
        return mesh('deck',v,f,uv,k)
    def belt(s,z,wd,ht,k,sd=1,N=52,ya=0,yb=1,off=0):
        """a strake or a rail along the side, wd out and ht high"""
        ts=[ya+(yb-ya)*t for t in s.T(N)]; v=[];f=[];uv=[]; n=6; sec=[(0,-ht/2),(wd*.8,-ht/2),(wd,-ht*.25),(wd,ht*.25),(wd*.8,ht/2),(0,ht/2)]
        for i,t in enumerate(ts):
            zz=z(t); a=s.at(max(0,t-.004),zz); b=s.at(min(1,t+.004),zz); p=s.at(t,zz); d=(b-a); nx=V((d.y,-d.x,0)); nx=nx.normalized() if nx.length>1e-6 else V((1,0,0))
            if t>.998: nx=V((0,1,0))
            for a_,h in sec: q=p+nx*(a_+off); v.append(V((q.x*sd,q.y,zz+h)))
        for i in range(N):
            for j in range(n): q=(i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n); q=q if sd>0 else q[::-1]; f.append(q); uv.append([(v[k_].y*.5,v[k_].z*.5+v[k_].x*.2) for k_ in q])
        o=mesh('belt',v,f,uv,k); edge(o,35); return o
def bar(a,b,r,k,sides=6): return path([a,b],r,k,sides,ul=.5)
def rail(P,h,k,bars=2,step=1.5,r=.022,closed=False):
    """stanchions and rails along a line of points"""
    P=[V(p) for p in P]; o=[]; up=V((0,0,h)); Q=P+([P[0]] if closed else [])
    o.append(path([p+up for p in P],r*1.25,k,6,ul=.5,closed=closed))
    for b in range(1,bars+1): o.append(path([p+up*b/(bars+1) for p in P],r*.7,k,4,ul=.5,closed=closed))
    for a,b in zip(Q,Q[1:]):
        n=max(1,round((b-a).length/step))
        for i in range(n+(b is Q[-1] and not closed)): p=a+(b-a)*(i/n); o.append(bar(p,p+up,r,k,5))
    return [join(o)]
def rounded(w0,w1,y0,y1,r0,r1,seg=5):
    """a plan with rounded corners, going round to port from the starboard quarter: half widths aft and forward"""
    P=[]
    for (cx,cy,r,a0) in ((w0-r0,y0+r0,r0,-90),(w1-r1,y1-r1,r1,0),(-w1+r1,y1-r1,r1,90),(-w0+r0,y0+r0,r0,180)):
        for i in range(seg+1): a=math.radians(a0+90*i/seg); P.append((cx+r*math.cos(a),cy+r*math.sin(a)))
    return P
def house(P,z0,z1,k,roof=None,over=.12,tk=.07,scale=.5,camber=.05,lean=0,bev=.05,flat=True):
    """walls round the plan P and a roof that stands out over them"""
    n=len(P); v=[V((x,y,z0)) for x,y in P]+[V((x,y+lean,z1)) for x,y in P]; f=[];uv=[]; d=0
    for i in range(n): j=(i+1)%n; l=math.dist(P[i],P[j]); f.append((i,j,n+j,n+i)); uv.append([(d*scale,z0*scale),((d+l)*scale,z0*scale),((d+l)*scale,z1*scale),(d*scale,z1*scale)]); d+=l
    o=mesh('walls',v,f,uv,k); edge(o,30); out=[o]
    if roof:
        c=V((sum(p[0] for p in P)/n,sum(p[1] for p in P)/n+lean,0)); W=max(abs(p[0]) for p in P)
        def ring(o_,z,cam): 
            r=[]
            for x,y in P: q=V((x,y+lean,0))-c; m=1+o_/max(.3,q.length)*1.25; r.append(V((c.x+q.x*m,c.y+q.y*m,z)))
            return r
        rs=[ring(-.03,z1-.01,0),ring(over,z1-.01,0),ring(over+.02,z1+tk*.5,0),ring(over-.02,z1+tk,0),ring(-W*.35,z1+tk+camber*.6,0),ring(-W*.75,z1+tk+camber,0)]; v=[p for r in rs for p in r]; f=[];uv=[]
        for a in range(len(rs)-1):
            for i in range(n): j=(i+1)%n; q=(a*n+i,a*n+j,(a+1)*n+j,(a+1)*n+i); f.append(q); uv.append([(v[k_].x*scale,v[k_].y*scale+v[k_].z*scale) for k_ in q])
        q=tuple((len(rs)-1)*n+i for i in range(n)); f.append(q); uv.append([(v[k_].x*scale,v[k_].y*scale) for k_ in q]); o=mesh('roof',v,f,uv,roof); edge(o,30); out.append(o)
    return out
def window(at,face,w,h,lit=None,rnd=.12,frame=None,deep=.05,round_=False,lean=0):
    """glass in a rounded frame that stands a little proud: at is the middle, face the way it looks, in degrees from starboard"""
    a=math.radians(face); n=V((math.cos(a),math.sin(a),0)); t=V((-n.y,n.x,0)); up=V((0,0,1)); r=min(w,h)/2 if round_ else rnd; P=[]
    for cx,cy,a0 in ((w/2-r,-h/2+r,-90),(w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180)):
        for i in range(5 if round_ else 3): b=math.radians(a0+90*i/(4 if round_ else 2)); P.append((cx+r*math.cos(b),cy+r*math.sin(b)))
    c=V(at); N=len(P); pl=lambda x,y,o,s: c+t*(x*s)+up*(y*s)+n*o+n*(-lean*y); sc=lambda q:1+q/(min(w,h)/2)
    rings=[(-.01,sc(.055)),(.022,sc(.05)),(.026,sc(.03)),(.016,1.0),(.004,.985)]; v=[pl(x,y,o,s) for o,s in rings for x,y in P]; f=[];uv=[]
    for k in range(len(rings)-1):
        for i in range(N): j=(i+1)%N; q=(k*N+i,k*N+j,(k+1)*N+j,(k+1)*N+i); f.append(q); uv.append([(0,0)]*4)
    o=mesh('frame',v,f,uv,frame or mat('',(.05,.05,.055),0)); edge(o,40)
    g=[pl(x,y,.006,1) for x,y in P]; k=mat('',lit,54) if lit else mat('',(.012,.014,.017),6); q=tuple(range(N)); u=mesh('glass',g,[q],[[(.28+x/w*.34,.74+y/h*.38) for x,y in P]],k,smooth=False); return [o,u]
LIT=(1,.62,.27); DIM=(.62,.36,.14)
def net(x,y,z,a,b,h,seed,t=(1,1,1)):
    R=random.Random(seed); o=lathe([(1.0,0),(1.02,.08),(.92,.3),(.75,.55),(.5,.8),(.22,.96),(.001,1.0)],mat('net',t),36,1.6*a,.9); nz=__import__('mathutils').noise
    for v in o.data.vertices: q=nz.noise(v.co*1.7+V((seed*3,0,0)))*.28+nz.noise(v.co*5+V((seed,0,0)))*.10; v.co*=1+q
    put(o,x,y,z,R.uniform(0,3),s=(a,b,h)); edge(o,80); L=[T(o,420)]
    for i in range(7): A=i/7*6.28+R.random(); L.append(T(put(lathe([(.001,-.09),(.06,-.075),(.085,0),(.06,.075),(.001,.09)],mat('',(.55,.20,.06),0),10),x+a*.72*math.cos(A),y+b*.72*math.sin(A),z+h*(.55+.1*R.random()),tip=1.2,turn=A),80))
    return L
def coil(x,y,z,r,n=4,k=None,rr=.022): return [path([(x+math.cos(i/12*6.283)*r*(.75+.25*math.sin(i*.9)),y+math.sin(i/12*6.283)*r*(.8+.2*math.cos(i*.7)),z+rr+i/12*rr*1.4) for i in range(12*n)],rr,k or mat('',(.42,.33,.2),7),5,ul=1.6)]
def tyre(p,face,s=1):
    o=lathe([(.17,-.085),(.27,-.095),(.315,-.06),(.32,0),(.315,.06),(.27,.095),(.17,.085),(.165,0),(.17,-.085)],mat('',(.030,.030,.032),0),20); a=math.radians(face); put(o,0,0,0,0,math.pi/2,s=s); put(o,p[0],p[1],p[2],a+math.pi/2); return o
def ladder(x,y,z0,z1,w,k,face=0):
    o=[bar((s*w/2,0,z0),(s*w/2,0,z1),.02,k,5) for s in (-1,1)]+[bar((-w/2,0,z),(w/2,0,z),.014,k,4) for z in np.arange(z0+.2,z1,.3)]; o=join(o); return put(o,x,y,0,math.radians(face))
def winch(x,y,z,s=1,w=1.5):
    o=[put(lathe([(.36,0),(.36,.05),(.14,.05),(.14,w*.42),(.36,w*.42),(.36,w*.42+.05),(.12,w*.42+.05),(.001,w*.42+.05)],RUST(.5,.48,.46),20,2),x+k,y,z+.42,math.pi/2,0,0) for k in ()]; L=[]
    for sd in (-1,1):
        d=lathe([(.001,-.04),(.36,-.04),(.37,0),(.36,.04),(.17,.05),(.165,w*.36),(.36,w*.37),(.37,w*.39),(.36,w*.42),(.001,w*.42)],IRON(),22,3,2); put(d,0,0,0,0,0,math.pi/2*sd); L.append(put(d,x+sd*.12,y,z+.45*s,s=s))
        c=path([(x+sd*(.2+.36*w*abs(((i/14)%2)-1))*s,y+math.cos(i/12*6.283)*.21*s,z+.45*s+math.sin(i/12*6.283)*.21*s) for i in range(120)],.018,mat('',(.10,.10,.105),4),4); L.append(c)
    L.append(put(plank(w*.62*s,.32*s,.06,SP(*GREY),scale=.6),x,y,z)); L.append(put(plank(.10,.3*s,.36*s,SP(*GREY),scale=.6),x,y,z)); return L
def boatlet(L,B,x,y,z,cover=(.62,.60,.52),col=WHITE):
    """a ship's boat under its cover, on chocks"""
    N=18;G=7; out=[]
    for sd in (1,-1):
        v=[];f=[];uv=[]
        for i in range(N+1):
            t=i/N*2-1; w=B/2*max(0,1-abs(t)**2.6)**.7
            for j in range(G+1): g=j/G; v.append(V((sd*w*math.sin(g*math.pi/2)**.75+.0*g,t*L/2*(1+.04*g),(g**1.5)*(B*.42)*(1)+.16*t*t*g*B)))
        for i in range(N):
            for j in range(G): a=i*(G+1)+j; q=(a,a+G+1,a+G+2,a+1); q=q if sd>0 else q[::-1]; f.append(q); uv.append([(v[k].y*.5,v[k].z*.5) for k in q])
        o=mesh('b',v,f,uv,SP(*col)); edge(o,40); out.append(o)
    v=[];f=[];uv=[];C=8
    for i in range(N+1):
        t=i/N*2-1; w=B/2*max(0,1-abs(t)**2.6)**.7+.015; ze=B*.42+.16*t*t*B; rg=ze+.20*B*(1-abs(t)**3)+.012*math.sin(i*2.6)
        for c in range(C+1): u=c/C*2-1; v.append(V((w*u,t*L/2*1.045,rg+(ze-.05-rg)*abs(u)**1.25-.018*math.cos(i*math.pi)*(1-abs(u)))))
    for i in range(N):
        for c in range(C): a=i*(C+1)+c; q=(a,a+1,a+C+2,a+C+1); f.append(q); uv.append([(v[k].x*1.4,v[k].y*1.4) for k in q])
    out.append(mesh('cover',v,f,uv,mat('linen',cover))); return [put(o,x,y,z) for o in out]
def davit(x,y,z,h,out_,k): s=1 if x>0 else -1; return path([(x,y,z),(x,y,z+h*.55),(x+s*out_*.12,y,z+h*.85),(x+s*out_*.45,y,z+h),(x+s*out_*.85,y,z+h*.98),(x+s*out_,y,z+h*.86)],[.075,.07,.065,.06,.05,.04],k,8,ul=.5)
def vent(x,y,z,h,r,k,face=90,inside=RED):
    """a cowl"""
    a=math.radians(face); d=V((math.cos(a),math.sin(a),0)); o=path([V((x,y,z)),V((x,y,z+h*.7)),V((x,y,z+h*.85))+d*r*.12,V((x,y,z+h))+d*r*.6,V((x,y,z+h*1.04))+d*r*1.3],[r*.62,r*.62,r*.7,r*1.0,r*1.25],k,14,ul=.5); c=lathe([(.001,0),(r*1.2,0)],SP(*inside),14); put(c,0,0,0,0,0,0); c.data.transform(d.to_track_quat('Z','Y').to_matrix().to_4x4()); put(c,*(V((x,y,z+h*1.035))+d*r*1.1)); return [o,c]
def lamp(x,y,z,k=None): return [put(lathe([(.001,0),(.10,0),(.10,.04),(.075,.05),(.075,.19),(.11,.20),(.07,.27),(.001,.29)],k or mat('',(.07,.07,.075),0),12),x,y,z-.12)]
@kind
def fisher():
    ra=lambda t:2.02-.10*sm(0,.4,t)*(1-sm(.4,1,t))+1.05*sm(.38,1.02,t)**1.35; H=Hull(14.4,4.6,.85,ra,lambda t:ra(t)-.72+.18*sm(.6,1,t),'hull_fisher',(-.9,3.3),'flat',.50,1.9,rake=.95); O=H.shell(64,18); wood=mat('weathered_planks',(1.15,1.05,.95)); white=SP(*WHITE)
    O+=H.inside(WHITE,.10,(.24,.075,mat('weathered_planks',(1.3,1.12,.9)))); O.append(H.decking(wood,scale=.55))
    for sd in (1,-1):
        O.append(H.belt(lambda t:ra(t)-.62,.085,.13,mat('weathered_planks',(.75,.66,.58)),sd)); O.append(H.belt(lambda t:ra(t)-.14,.03,.16,white,sd)); O.append(H.belt(lambda t:.98+.55*sm(.4,1,t)**1.4,.07,.10,mat('weathered_planks',(.7,.6,.52)),sd,yb=.9))
        for t in (.2,.33,.46,.58): p=H.at(t,ra(t)-.62); q=H.at(t+.01,ra(t)-.62); O+= [put(tyre((p.x+.18,p.y,ra(t)-.95),math.degrees(math.atan2((p-q).x,(q-p).y))*1)) if sd>0 else tyre((-p.x-.18,p.y,ra(t)-.95),180)]; O.append(bar((sd*(p.x+.20),p.y,ra(t)-.66),(sd*(p.x-.0),p.y,ra(t)+.03),.014,mat('',(.42,.33,.2),7),4))
        for t in (.12,.24,.36,.48): p=H.at(t,ra(t)-.62,.012); O.append(put(plank(.02,.26,.045,mat('',(.01,.01,.012),0),bev=0),sd*(p.x-.012),p.y,ra(t)-.60))
    dz=1.36
    P=rounded(1.22,1.18,-5.05,-1.75,.12,.42); O+=house(P,dz-.1,3.78,white,SP(.62,.60,.55),.14,.08,lean=0); 
    # brown skirting and a handrail round the wheelhouse
    O+=house([(x*1.012,-3.4+(y+3.4)*1.006) for x,y in P],dz-.1,1.95,SP(.46,.24,.13))
    for i,x in enumerate((-.62,0,.62)): O+=window((x,-1.75+.012-.02*abs(x),3.12),90,.50,.60,LIT,.07)
    for sd in (1,-1):
        O+=window((sd*1.20,-2.75,3.12),0 if sd>0 else 180,.62,.60,LIT,.08); O+=window((sd*1.21,-3.65,3.12),0 if sd>0 else 180,.50,.54,DIM if sd>0 else None,.08); O.append(bar((sd*1.32,-4.7,2.55),(sd*1.32,-2.1,2.55),.018,mat('',(.5,.38,.18),4),6)); O+=window((sd*.93,-2.02,3.12),45 if sd>0 else 135,.26,.60,LIT,.06)
        O+=lamp(sd*1.40,-3.0,4.4); O.append(put(plank(.02,.26,.10,SP(*((.05,.30,.12) if sd>0 else (.5,.04,.03))),bev=0),sd*1.26,-3.0,4.2)); O.append(bar((sd*1.22,-3.0,3.8),(sd*1.30,-3.0,4.3),.025,white))
    O+=[put(plank(.36,.03,.86,SP(.50,.27,.15),scale=.5,bev=.02),-.35,-5.07,1.42)]+window((-.35,-5.10,2.75),270,.34,.34,LIT,.17,round_=True)
    # galley pipe, liferaft in its drum, searchlight, radar, aerials
    O+=[put(lathe([(.10,0),(.10,.95),(.14,.96),(.14,1.05),(.001,1.1)],RUST(.5,.46,.44),14),.75,-4.55,3.8),put(lathe([(.001,-.5),(.26,-.49),(.29,-.44),(.29,-.03),(.305,-.03),(.305,.03),(.29,.03),(.29,.44),(.26,.49),(.001,.5)],SP(.95,.95,.92),20),-.62,-4.35,4.2,0,math.pi/2)]
    O+=[put(lathe([(.001,0),(.17,.0),(.19,.03),(.18,.26),(.05,.33),(.001,.33)],mat('',(.55,.56,.56),4),18),.55,-2.0,4.18,0,-math.pi/2),bar((.55,-2.12,3.85),(.55,-2.12,4.1),.03,IRON()),put(lathe([(.001,0),(.24,.02),(.30,.09),(.28,.17),(.12,.22),(.001,.23)],white,20),0,-3.4,5.35)]
    buff=SP(*BUFF); O+=[bar((0,-3.4,3.8),(0,-3.4,8.1),.06,buff,10),bar((-.62,-3.4,6.7),(.62,-3.4,6.7),.03,buff),bar((-.5,-3.4,6.7),(-.5,-3.4,8.9),.009,white,4),bar((.45,-3.4,6.7),(.45,-3.4,8.3),.009,white,4),bar((-.20,-3.4,5.32),(.2,-3.4,5.32),.05,buff)]+lamp(0,-3.33,8.25)+lamp(0,-3.3,7.35)
    wire=mat('',(.10,.10,.105),4)
    # foremast, derrick, stays
    O+=[bar((0,2.2,1.3),(0,2.2,6.4),.085,buff,12),path([(0,2.35,2.55),(.35,.9,4.0),(.62,-.7,5.55)],[.055,.06,.04],buff,8,ul=.5),bar((0,2.2,6.25),(.62,-.7,5.55),.010,wire,4),bar((0,2.2,6.3),(0,8.05,ra(1)+.05),.012,wire,4),bar((0,-3.4,7.9),(0,2.2,6.3),.010,wire,4)]
    for sd in (1,-1): O+=[bar((0,2.2,6.1),(sd*1.98,1.5,ra(.6)+.02),.010,wire,4),bar((0,2.2,6.1),(sd*1.98,2.5,ra(.66)+.02),.010,wire,4),bar((0,-3.4,7.8),(sd*1.95,-5.4,ra(.12)+.02),.009,wire,4)]
    O+=[bar((.62,-.7,5.5),(.62,-.7,3.4),.012,wire,4),put(lathe([(.001,0),(.05,.02),(.06,.12),(.03,.2),(.001,.2)],IRON(),8),.62,-.7,3.2)]
    O+=winch(0,1.35,dz+.10,.85,1.5)
    O+=[put(plank(.72,.62,.20,white,scale=.6,bev=.03),0,-.25,dz+.03),put(plank(.78,.68,.03,mat('weathered_planks',(1.1,1,.9)),scale=.55,bev=.01),0,-.25,dz+.43)]
    # foredeck: whaleback, windlass, anchor, a bitt and a coil
    O+=[put(plank(.13,.13,.42,mat('weathered_planks',(.9,.8,.7)),bev=.03),0,5.0,2.0),bar((-.30,5.0,2.62),(.30,5.0,2.62),.035,IRON())]+coil(-.7,4.2,1.88,.30,4)+[put(lathe([(.001,0),(.03,.0),(.03,1.0),(.001,1.0)],IRON(),8),.55,4.1,1.98,0,1.45),path([(.18,5.0,1.98),(.34,5.17,2.0),(.55,5.2,2.02),(.76,5.17,2.0),(.92,5.0,1.98)],[.02,.035,.045,.035,.02],IRON(),8)]
    # aft deck: a heap of net, boxes of fish, a barrel, a buoy or two
    O+=net(.35,-6.1,1.34,1.05,.62,.72,3)
    for i,(x,y,z,a) in enumerate(((-1.28,.55,0,.05),(-1.28,.55,.27,-.04),(-1.25,-.2,0,.02),(1.25,.2,0,.06),(1.27,.22,.27,.0),(-1.3,-6.2,0,.1))):
        b=model('wooden_crate_02'); put(b,s=(.62,.50,.55)); lo,hi=box(b); O.append(T(put(b,x,y,dz+.06+z,a+math.pi/2),500))
    for i,(x,y,c) in enumerate(((1.45,2.7,(.80,.30,.07)),(1.25,3.0,(.80,.30,.07)),(-1.5,2.4,(.75,.72,.62)))): O.append(put(lathe([(.001,-.24),(.13,-.21),(.21,-.10),(.235,.02),(.20,.14),(.10,.23),(.05,.29),(.001,.30)],SP(*c),18),x,y,dz+.42))
    r=model('lifebuoy'); lo,hi=box(r); d=max(hi-lo); ax=int(np.argmin(hi-lo)); put(r,s=.72/d); 
    lo,hi=box(r); put(r,0,0,-(lo[2]+hi[2])/2); 
    if ax==1: put(r,turn=math.pi/2)
    elif ax==2: put(r,roll=math.pi/2)
    O.append(T(put(r,-1.29,-4.35,2.3),900)); return O
def side(o,sd): return [o] 
def quarter(H,t,z,out=.35): p=H.at(t,z); return [(sd*(p.x-out),p.y) for sd in (1,-1)]
@kind
def ferry():
    ra=lambda t:3.75+1.75*sm(.55,1.02,t)**1.4+.35*(1-sm(0,.25,t)); dk=lambda t:2.80+.75*sm(.6,1,t)**1.4+.25*(1-sm(0,.2,t)); H=Hull(45,10,1.8,ra,dk,'hull_ferry',(-1.8,5.6),'round',.60,2.0,rake=1.6); W=SP(*WHITE); O=H.shell(84,18); wood=mat('weathered_planks',(1.5,1.35,1.15)); buff=SP(*BUFF); teak=mat('weathered_planks',(1.25,.95,.7))
    O+=H.inside(WHITE,.10,(.20,.07,teak)); O.append(H.decking(wood,scale=.5))
    for sd in (1,-1): O+=[H.belt(lambda t:ra(t)-.10,.035,.20,W,sd),H.belt(lambda t:2.35+1.0*sm(.55,1,t)**1.4,.16,.24,SP(*BLACK),sd,yb=.93)]
    # the main house, with the promenade over it
    P=rounded(3.75,3.45,-16.8,13.2,.25,1.5); O+=house(P,2.7,5.25,W,SP(.55,.55,.52),.75,.10,camber=.02)
    for i in range(15):
        y=-14.9+i*1.78
        for sd in (1,-1):
            x=3.75-.30*(y+16.5)/28; 
            if i in (3,10): O.append(put(plank(.025,.40,.98,teak,scale=.5,bev=.01),sd*(x+.02),y,2.86)); O+=window((sd*(x+.05),y,4.35),0 if sd>0 else 180,.42,.42,LIT,.08)
            else: O+=window((sd*(x+.0),y,4.22),0 if sd>0 else 180,.78,.66,LIT if (i*7+sd)%9 else DIM,.12)
    for x in (-2.1,-1.05,0,1.05,2.1): O+=window((x,13.2-.012-(.10 if abs(x)>2 else 0),4.25),90,.56,.66,LIT,.12)
    # benches and a rail along the promenade; posts under its edge
    Q=[(4.45,-17.4,5.35),(4.45,-6,5.35),(4.40,4,5.35),(4.15,13.0,5.35)]; O+=rail(Q,1.02,W,3,1.5)+rail([(-x,y,z) for x,y,z in Q],1.02,W,3,1.5)+rail([(-4.45,-17.4,5.35),(0,-17.5,5.35),(4.45,-17.4,5.35)],1.02,W,3,1.5)
    for i in range(7):
        for sd in (1,-1): y=-15.5+i*4.4; O.append(bar((sd*4.40,y,2.95),(sd*4.40,y,5.28),.05,W))
    P=rounded(2.75,2.55,-14.2,8.9,.25,1.0); O+=house(P,5.3,7.62,W,SP(.50,.50,.47),.35,.09,camber=.03)
    for i in range(12):
        for sd in (1,-1): y=-13+i*1.75; x=2.75-.2*(y+14)/23; O+=window((sd*(x),y,6.75),0 if sd>0 else 180,.84,.74,LIT if (i*5+sd*2)%7 else None,.12)
    for y in (-11,-6.5,-2,2.5):
        for sd in (1,-1): 
            O.append(put(plank(.04,.85,.03,teak,bev=.01),sd*3.10,y,5.77)); O.append(put(plank(.02,.85,.17,teak,bev=.01),sd*2.92,y,5.90)); O+=[bar((sd*3.1,y+e,5.35),(sd*3.1,y+e,5.77),.025,W,5) for e in (-.7,.7)]
    # the bridge, open wings, and the wheelhouse windows
    P=rounded(2.35,2.15,3.9,8.3,.12,.75); O+=house(P,7.6,9.85,teak,SP(.62,.60,.55),.30,.10,camber=.05,scale=.45)
    for i in range(5): x=-1.4+i*.70; O+=window((x,8.3+.01,9.1),90,.56,.74,LIT if i in (1,3) else DIM,.05)
    for sd in (1,-1):
        O+=window((sd*1.96,8.05,9.1),45 if sd>0 else 135,.40,.74,DIM,.05)+window((sd*2.23,6.9,9.1),0 if sd>0 else 180,.72,.74,DIM,.05)+window((sd*2.30,5.4,9.1),0 if sd>0 else 180,.6,.74,None,.05)
        O+=[put(plank(1.05,1.05,.05,teak,scale=.5),sd*3.30,7.2,7.62)]+[put(plank(.03,1.05,.50,W,scale=.5,bev=.01),sd*4.32,7.2,7.70),put(plank(1.05,.03,.50,W,scale=.5,bev=.01),sd*3.30,8.22,7.70)]+[bar((sd*4.2,y,5.4),(sd*4.2,y,7.62),.05,W) for y in (6.4,8.1)]+rail([(sd*4.3,6.15,7.7),(sd*2.6,6.15,7.7)],1.0,W,2)
        O+=[put(plank(.03,.45,.22,SP(*((.05,.30,.12) if sd>0 else (.5,.04,.03))),bev=0),sd*3.62,7.0,8.75)]+lamp(sd*3.75,7.0,8.95)
        Q=[(sd*2.95,-14.4,7.72),(sd*2.95,3.8,7.72)]; O+=rail(Q,.95,W,2,1.7)
        for i in range(3):   # boats under davits
            y=-10+i*4.6; O+=boatlet(4.4,1.6,sd*3.35,y,7.95); O+=[put(plank(.55,.05,.22,W),sd*3.35,y+e,7.72) for e in (-1.2,1.2)]
            for e in (-1.75,1.75): O+=[davit(sd*2.75,y+e,7.7,2.35,1.15,W),bar((sd*3.8,y+e,9.65),(sd*3.45,y+e*.98,8.8),.018,mat('',(.42,.33,.2),7),4)]
    # funnel: buff with a black top, stays, a whistle and pipes
    f=lathe([(1.18,0),(1.16,2.9)],SP(*BUFF),30,4,.35); g=lathe([(1.165,2.9),(1.15,3.75),(1.20,3.78),(1.20,3.86),(1.02,3.86),(1.0,3.3),(.001,3.2)],SP(*BLACK),30,4,.5); 
    for q in (f,g): put(q,s=(.80,1.35,1)); q.data.transform(M.Shear('XY',4,(0,-.10))) ; put(q,0,-5,7.65); O.append(q)
    O+=[bar((.55,-4.0,7.7),(.45,-4.1,10.9),.05,mat('',(.55,.40,.18),4)),put(lathe([(.001,0),(.07,0),(.09,.3),(.001,.34)],mat('',(.55,.40,.18),4),12),.45,-4.1,10.9)]
    for sd in (1,-1): O+=[bar((sd*.9,-5.2,11.2),(sd*2.6,-7.5,7.75),.012,IRON(),4),bar((sd*.9,-5.0,11.2),(sd*2.6,-2.4,7.75),.012,IRON(),4)]
    for x,y in ((1.6,-1.4),(-1.6,-1.4),(1.5,-9.5),(-1.5,-9.5)): O+=vent(x,y,7.6,1.5,.30,W)
    # masts, derrick, rigging
    O+=[path([(0,9.6,2.9),(0,9.2,8),(0,8.65,15.5)],[.17,.15,.07],buff,12,ul=.4),path([(0,-12,7.6),(0,-12.3,13.5)],[.12,.06],buff,10,ul=.4),bar((-.9,9.0,11.2),(.9,9.0,11.2),.04,buff),bar((0,9.75,4.4),(0,17.4,8.2),.075,buff,8),bar((0,8.9,12.6),(0,17.3,8.2),.013,IRON(),4),bar((0,8.7,15.2),(0,23.6,ra(1)+.1),.014,IRON(),4),bar((0,8.7,15.2),(0,-12.3,13.3),.010,IRON(),4),bar((0,-12.3,13.3),(0,-22.4,ra(0)+.1),.012,IRON(),4)]
    O+=lamp(0,8.78,15.5)+lamp(0,-12.18,13.5)
    for sd in (1,-1):
        for e in (0,.7,1.4): O.append(bar((0,8.85,12.8),(sd*4.35,7.4+e,ra(.68)+.02 if False else 5.4),.012,IRON(),4))
        for e in (-1.4,0,1.4): O.append(bar((0,-12.2,12.6),(sd*2.9,-12.5+e,7.75),.010,IRON(),4))
    # forward: hatch, winch, windlass, bitts. aft: hatch, bench, flagstaff
    O+=[put(plank(1.5,1.7,.32,W,scale=.5,bev=.03),0,15.4,3.0)]+[put(plank(1.55,.42,.05,teak,scale=.5,bev=.01),0,15.4+(i-1.5)*.86,3.64) for i in range(4)]+winch(0,12.2 if False else 18.0,3.3,1.0,1.7)
    for t in (.9,.83,.06,.12):
        for sd in (1,-1):
            p=H.at(t,dk(t)); x=sd*(p.x-.75); 
            for e in (-.22,.22): O.append(put(lathe([(.12,0),(.11,.42),(.15,.45),(.15,.50),(.001,.52)],SP(*BLACK),14),x,p.y-.2+e,dk(t)+.05))
    O+=coil(1.3,19.6,3.7,.42,5,rr=.035)+coil(-1.6,-19.3,3.15,.45,5,rr=.035)+[bar((0,-22.0,3.1),(0,-23.0,6.0),.035,buff)]+lamp(0,-22.3,4.95)
    for sd in (1,-1):   # anchor in its pipe
        p=H.at(.93,3.6,.05); O+=[put(plank(.07,.12,.55,IRON(),bev=.03),sd*(p.x+.03),p.y,2.95),put(plank(.09,.48,.10,IRON(),bev=.04),sd*(p.x-.06),p.y,2.85)]
    for i in range(4):
        r=model('lifebuoy'); lo,hi=box(r); d=max(hi-lo); ax=int(np.argmin(hi-lo)); put(r,s=.76/d); lo,hi=box(r); put(r,0,0,-(lo[2]+hi[2])/2); 
        if ax==1: put(r,turn=math.pi/2)
        elif ax==2: put(r,roll=math.pi/2)
        O.append(T(put(r,(1 if i%2 else -1)*4.55,(-14 if i<2 else 5.0),5.9),320))
    return O
@kind
def coaster():
    ra=lambda t:3.35+1.9*sm(.80,.86,t)*(1+.12*sm(.86,1,t))+1.25*(1-sm(.24,.27,t)); dk=lambda t:2.35+1.75*sm(.80,.86,t)+1.25*(1-sm(.24,.27,t)); H=Hull(56.5,9.6,2.4,ra,dk,'hull_coaster',(-2.4,5.4),'round',.70,2.3,rake=1.5); W=SP(.76,.73,.66); O=H.shell(96,18); buff=SP(*BUFF); green=SP(*DECK)
    O+=H.inside((.80,.76,.66),.10,(.16,.06,SP(.30,.42,.36)),N=90); O.append(H.decking(green,N=90,scale=.4))
    for sd in (1,-1): O.append(H.belt(lambda t:2.0,.10,.18,SP(.16,.30,.25),sd,yb=.90,N=70))
    # the after house in three storeys
    zb=3.6; P=rounded(3.55,3.45,-25.6,-16.6,.5,.4); O+=house(P,zb-.1,6.0,W,SP(.40,.42,.40),.55,.09,camber=.02)
    P2=rounded(3.0,2.9,-24.4,-17.1,.4,.35); O+=house(P2,6.0,8.25,W,SP(.40,.42,.40),.40,.09,camber=.02); P3=rounded(2.75,2.6,-22.4,-17.6,.15,.6); O+=house(P3,8.25,10.45,W,SP(.62,.60,.55),.28,.10,camber=.05)
    for i in range(6): x=-1.75+i*.70; O+=window((x,-17.6+.01,9.7),90,.56,.72,DIM if i%3 else LIT,.06)
    for sd in (1,-1):
        fc=0 if sd>0 else 180
        O+=window((sd*2.40,-17.80,9.7),45 if sd>0 else 135,.36,.72,DIM,.05)
        for y in (-18.9,-20.2,-21.4): O+=window((sd*(2.62-.03*(y+18.9)),y,9.7),fc,.7,.72,DIM if y>-20 else None,.06)
        for i,y in enumerate((-18.2,-19.9,-21.6,-23.3)): O+=window((sd*2.96,y,7.35),fc,.44,.44,LIT if i!=1 else None,.22,round_=True)
        for i,y in enumerate((-17.8,-19.4,-22.6,-24.4)): O+=window((sd*3.51,y,4.95),fc,.44,.44,LIT if i!=2 else DIM,.22,round_=True)
        O+=[put(plank(.025,.40,.95,SP(.45,.24,.13),scale=.5,bev=.02),sd*3.52,-21.0,zb+.05)]
        O+=rail([(sd*3.95,-26.0,6.1),(sd*3.95,-16.3,6.1)],1.0,W,2,1.6)+rail([(sd*3.3,-24.6,8.35),(sd*3.3,-16.9,8.35)],1.0,W,2,1.6)
        O+=[put(plank(.03,.45,.22,SP(*((.05,.30,.12) if sd>0 else (.5,.04,.03))),bev=0),sd*3.32,-19,9.35)]+lamp(sd*3.42,-19,9.55)
        O+=boatlet(4.8,1.75,sd*3.2,-23.0+.4,6.35 if False else 8.55)+[davit(sd*2.5,-22.6+e,8.35,2.5,1.35,W) for e in (-1.9,1.9)]
        O+=[bar((sd*3.85,y,3.7),(sd*3.85,y,6.0),.05,W) for y in (-17,-21,-25)]
    for x in (-1.6,-.5,.6,1.7): O+=window((x,-16.6+.012,4.95),90,.44,.44,LIT if x>0 else None,.22,round_=True)
    for x in (-1.5,0,1.5): O+=window((x,-17.1+.012,7.35),90,.6,.6,LIT if x else DIM,.10)
    O+=rail([(-3.3,-16.75,8.35),(3.3,-16.75,8.35)],1.0,W,2,1.5)+rail([(-3.95,-26.05,6.1),(3.95,-26.05,6.1)],1.0,W,2,1.5)+rail([(-3.95,-16.25,6.1),(3.95,-16.25,6.1)],1.0,W,2,1.5)
    O+=[T(put(ladder(0,0,0,2.3,.6,W),2.2,-26.0,3.8),200)]
    f=lathe([(1.02,0),(.98,2.1)],SP(.12,.13,.14),26,4,.35); g=lathe([(.985,2.1),(.97,2.75)],SP(.60,.14,.10),26,4,.5); h=lathe([(.97,2.75),(.96,3.3),(1.0,3.32),(1.0,3.4),(.86,3.4),(.84,2.9),(.001,2.85)],SP(*BLACK),26,4,.5)
    for q in (f,g,h): put(q,s=(.85,1.2,1)); q.data.transform(M.Shear('XY',4,(0,-.08))); put(q,0,-23.6,8.3); O.append(q)
    for x,y in ((1.5,-21.6+.0),(-1.5,-21.6)): O+=vent(x*1.45,-24.0,8.3,1.3,.26,W)
    # holds: coamings, boards and canvas lashed down with battens
    canvas=mat('linen',(.23,.28,.24))
    for y,l in ((-7.4,6.3),(6.2,5.6)):
        O+=[put(plank(3.0,l,.45,SP(.42,.36,.28),scale=.4,bev=.03),0,y,2.35)]
        N=26;C=12;v=[];f=[];uv=[]
        for i in range(N+1):
            for c in range(C+1): u=c/C*2-1; a=i/N*2-1; e=1-max(abs(u),0)**8; ee=1-abs(a)**14; sag=.05*abs(math.sin(i/N*math.pi*8)); v.append(V((u*3.07,y+a*(l+.07),3.27+.22*(1-u*u)+.035-sag*(1-u*u)*1.0-.16*(1-min(e,ee)))))
        for i in range(N):
            for c in range(C): a=i*(C+1)+c; q=(a,a+1,a+C+2,a+C+1); f.append(q); uv.append([(v[k].x*.9,v[k].y*.9) for k in q])
        O.append(mesh('canvas',v,f,uv,canvas)); 
        for j in range(4): yy=y+(j-1.5)*l*.52; O.append(path([(-3.12,yy,3.0),(-3.1,yy,3.27),(-1.5,yy,3.50),(0,yy,3.56),(1.5,yy,3.50),(3.1,yy,3.27),(3.12,yy,3.0)],.028,IRON(),5,ul=.5))
        for sd in (1,-1): O.append(put(plank(.02,l,.05,IRON(),scale=.5,bev=0),sd*3.12,y,3.02))
    # mast, two derricks laid along the hatches, winches at its foot
    O+=[path([(0,13.5,2.4),(0,13.5,8.5),(0,13.5,11.6)],[.24,.19,.09],buff,14,ul=.4),bar((-1.2,13.5,9.0),(1.2,13.5,9.0),.07,buff,8)]+lamp(0,13.64,11.65)
    for sd in (1,-1): O+=[path([(sd*.35,13.1,3.6),(sd*1.0,8,4.35),(sd*1.7,1.4,4.6)],[.09,.12,.07],buff,8,ul=.4),bar((sd*1.0,13.5,9.0),(sd*1.7,1.5,4.65),.013,IRON(),4),bar((0,13.5,11.2),(sd*4.45,11.6,3.4),.014,IRON(),4),bar((0,13.5,11.2),(sd*4.45,15.4,3.4),.014,IRON(),4)]
    O+=[bar((0,13.5,11.4),(0,28.2,ra(1)+.1),.014,IRON(),4),bar((0,13.5,11.4),(0,-21,15.0),.010,IRON(),4),path([(0,-21,10.4),(0,-21,15.3)],[.10,.06],buff,10,ul=.4),bar((-.8,-21,13),(.8,-21,13),.035,buff),put(lathe([(.001,0),(.5,.02),(.5,.10),(.001,.12)],W,14),0,-20.6,11.7,s=(1,.22,1))]+lamp(0,-20.88,15.3)
    O+=winch(0,12.2,2.4,1.0,1.7)+winch(0,14.8,2.4,1.0,1.7)+winch(0,23.2,4.15,1.15,1.6)
    for t in (.95,.90,.20,.05,.78,.32):
        for sd in (1,-1):
            p=H.at(t,dk(t)); x=sd*(p.x-.65); 
            for e in (-.25,.25): O.append(put(lathe([(.14,0),(.13,.46),(.18,.49),(.18,.55),(.001,.57)],SP(*BLACK),14),x,p.y+e,dk(t)+.05))
    for t in (.33,.42,.5,.58,.66,.74):
        for sd in (1,-1): p=H.at(t,2.75,.01); O.append(put(plank(.02,.42,.13,mat('',(.01,.01,.012),0),bev=0),sd*p.x,p.y,2.47))
    for x,y in ((1.9,16.6),(-1.9,16.6)): O+=vent(x,y,2.4,2.2,.28,W)
    O+=coil(1.7,21.5,4.2,.45,5,rr=.04)+coil(-1.6,-27,3.75,.45,5,rr=.04)+[bar((0,-27.8,3.6),(0,-28.8,6.4),.035,buff)]+lamp(0,-28.45,4.4)+rail([(-1.6,-28.2,4.6),(1.6,-28.2,4.6)],.5,W,1,1)
    for sd in (1,-1): p=H.at(.95,3.4,.05); O+=[put(plank(.08,.13,.6,IRON(),bev=.03),sd*(p.x+.03),p.y,2.6),put(plank(.10,.55,.11,IRON(),bev=.04),sd*(p.x-.08),p.y,2.5)]
    return O
def main(argv):
    n=argv[0]; wipe(); bpy.context.scene.world=None; p=K[n](); p=p if isinstance(p,dict) else {'body':p}
    for L in p.values():
        for o in L:
            if 'tris' not in o: o['tris']=sum(len(q.vertices)-2 for q in o.data.polygons)
    for L in p.values():
        for o in L:   # colours without a picture don't need places on one, and wires would make the numbers coarse
            if all(k and k['m'] in (0,4) for k in o.data.materials):
                u=o.data.uv_layers[0]; u.data.foreach_set('uv',[0.]*(2*len(u.data)))
            else:
                u=o.data.uv_layers[0]; q=np.empty(2*len(u.data)); u.data.foreach_get('uv',q); q=q.reshape(-1,2); q-=np.floor((q.min(0)+q.max(0))/2); u.data.foreach_set('uv',q.reshape(-1))
    a=out(n,p); sc=bpy.context.scene; sc.world=None
    if len(argv)>1: lo,hi=a.min(0),a.max(0); c=(lo+hi)/2; shot(argv[1],dist=float(argv[4] if len(argv)>4 else 1.25)*float(np.linalg.norm(hi-lo))+.1,at=(0,0,c[2]*.55),az=float(argv[2]) if len(argv)>2 else 1.0,el=float(argv[3]) if len(argv)>3 else .3,res=1000,samples=16)
if __name__=='__main__': main(sys.argv[1:])
