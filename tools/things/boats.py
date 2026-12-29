"""buoys, small boats and the things that stand on a landing.   python boats.py <kind> [picture] [az] [el] [distance]"""
from ships import *
import ships
def loose(o):
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='LOOSE'); bpy.ops.object.mode_set(mode='OBJECT'); return list(bpy.context.selected_objects)
def slice_(o,planes):
    b=bmesh.new(); b.from_mesh(o.data)
    for co,no in planes: bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=co,plane_no=no)
    b.to_mesh(o.data); b.free(); return o
def painted(o,layer,pick,planes):
    """one picture in several colours: pick says which from the middle of each face. Each colour becomes an object of its own"""
    slice_(o,planes); cs=[]; g=[]
    for p in o.data.polygons:
        c=tuple(pick(p.center)); 
        if c not in cs: cs.append(c)
        g.append(cs.index(c))
    o.data.materials.clear(); [o.data.materials.append(mat(layer,c)) for c in cs]; o.data.polygons.foreach_set('material_index',g); o.data.update(); return o
YEL=(.80,.52,.045); BLK=(.045,.045,.05); REDP=(.56,.050,.030); GRN=(.035,.27,.11); WHT=(.84,.83,.78)
def big(pick,planes,tops):
    s=2.55; P=[]
    for q in loose(model('ocean_buoy')):
        a,b=box(q); 
        if a[2]>2.475 and b[2]<2.632 and b[0]-a[0]>.15 and b[0]<.035: bpy.data.objects.remove(q); continue     # where the light goes
        P.append(q)
    o=join(P); put(o,.055,0,-.92,s=1); put(o,s=s); T(painted(o,'buoy',pick,planes),9000); O=[o]; ir=IRON()
    O+=[bar((0,0,4.4),(0,0,6.0),.035,ir)]
    for z,up in tops: O.append(put(lathe([(.001,0),(.42,.0),(.42,.02),(.02,.60),(.001,.60)] if up else [(.001,0),(.02,0),(.42,.58),(.42,.60),(.001,.60)],SP(*BLK),24),0,0,z))
    return O
Z=lambda z:((0,0,z),(0,0,1))
@kind
def buoyS(): return big(lambda c:YEL if c.z>1.35 else BLK,[Z(1.35)],[(4.72,0),(5.38,0)])
@kind
def buoyW(): return big(lambda c:YEL if c.z>2.65 or c.z<.75 else BLK,[Z(2.65),Z(.75)],[(4.72,0),(5.38,1)])
@kind
def buoyA():
    O=big(lambda c:WHT if int((math.atan2(c.y,c.x)+math.pi)/math.pi*2+.5)%2 else REDP,[((0,0,0),(math.cos(a),math.sin(a),0)) for a in (math.pi/4,math.pi*3/4)],[]); bpy.ops.mesh.primitive_uv_sphere_add(segments=22,ring_count=14,radius=.36,location=(0,0,5.35)); q=bpy.context.object; bpy.ops.object.transform_apply(); bpy.ops.object.shade_smooth(); q.data.materials.append(SP(*REDP)); O.append(q); return O
def small(col,cone):
    s=.56; o=model('lateral_sea_marker'); L=loose(o); keep=[]
    for q in L:
        a,b=box(q)
        if a[2]>5.45: bpy.data.objects.remove(q)     # its square head gives way to a round lamp
        else: keep.append(q)
    o=join(keep); put(o,0,0,-1.25); put(o,s=s); lo,hi=box(o); T(painted(o,'marker',lambda c:col,[]),5200); O=[o]; g=(7,.5,.25) if not cone else (.4,6.5,2.4)
    top=hi[2]; print('TOP',top); g=tuple(min(1.9,x*.27) for x in g)
    O+=[put(lathe([(.001,-.14),(.09,-.14),(.09,-.10),(.001,-.10)],IRON(),16),0,0,2.42),put(lathe([(.001,-.10),(.075,-.10),(.085,0),(.075,.09),(.001,.10)],mat('',g,10),16),0,0,2.42),put(lathe([(.10,0),(.09,.05),(.001,.08)],IRON(),16),0,0,2.52)]
    return O
@kind
def redmark(): return small(REDP,0)
@kind
def greenmark(): return small(GRN,1)
# ---------------------------------------------------------------- open boats, built of overlapping planks
OAKW=(1.0,.78,.58)
def open_boat(L,B,D,free,strakes,cols,inner,seats,oars=True,stern=.62,extra=True):
    """clinker: every plank laps over the one below. D below the water, free above it amidships"""
    N=26; wo=mat('weathered_planks',inner); O=[]; 
    sheer=lambda t:free*(1+.62*(2*t-.92)**2) if t>.46 else free*(1+.30*(2*t-.92)**2); keel=lambda t:-D+(D+.10)*sm(.90,1,t)*.8+D*.15*(1-sm(0,.2,t))
    def half(t,g):
        f=max(0,(t-.42)/.58); top=B/2*max(0,1-f**2.7)**.72; top*=stern+(1-stern)*sm(0,.42,t)**.8 if t<.42 else 1; p=.60+.75*f+.25*(1-sm(0,.3,t)); return top*math.sin(min(1,g)*math.pi/2)**p
    P=lambda t,g,o=0:V((half(t,g)+o,(t-.5)*L+.10*max(0,g)*sm(.8,1,t),keel(t)+(sheer(t)-keel(t))*g**1.4))
    ts=[(i/N) for i in range(N+1)]
    for sd in (1,-1):
        for j in range(strakes):
            g0=j/strakes; g1=(j+1)/strakes; v=[];f=[];uv=[]; c=cols[0] if j<strakes*.36 else cols[1] if j<strakes-1 else cols[2]; k=SP(*c) if c[0]>=0 else mat('weathered_planks',(1.0,.8,.62))
            for t in ts:
                a=P(t,g0,.020 if j else 0); b=P(t,min(1,g1+.012),0); e=P(t,g0,.004); 
                for q in (e,a,(a+b)/2+V((.004,0,0)),b): v.append(V((q.x*sd if q.x>.004 else .004*sd,q.y,q.z)))
            for i in range(N):
                for m_ in range(3): q=(i*4+m_,(i+1)*4+m_,(i+1)*4+m_+1,i*4+m_+1); q=q if sd>0 else q[::-1]; f.append(q); uv.append([(v[w].y*.45+j*.37,v[w].z*.45+j*.21) for w in q])
            o=mesh('strake',v,f,uv,k); edge(o,35); O.append(o)
        v=[];f=[];uv=[]; G=8
        for t in ts:
            for j in range(G+1): p=P(t,j/G,-.022); v.append(V((max(.003,p.x)*sd,p.y,p.z+.018)))
        for i in range(N):
            for j in range(G): a=i*(G+1)+j; q=(a,a+1,a+G+2,a+G+1); q=q if sd>0 else q[::-1]; f.append(q); uv.append([(v[w].x*.5+j*.05,v[w].y*.55) if False else (j/G*.62,v[w].y*.55) for w in q])
        o=mesh('inner',v,f,uv,wo); O.append(o)
        for i in range(2,N-2,2): t=ts[i]; O.append(path([V((max(.01,P(t,g,-.03).x)*sd,P(t,g).y,P(t,g).z+.02)) for g in (.12,.35,.6,.8,.98)],.014,mat('weathered_planks',(1.1,.85,.6)),4,ul=1))
        O.append(path([V((P(t,1,.008).x*sd,P(t,1).y,P(t,1).z+.012)) for t in ts],.026,mat('weathered_planks',(1.15,.88,.62)),6,ul=.8))
    v=[]; G=8
    for j in range(G+1): p=P(0,j/G); v+=[V((-p.x,p.y+.004,p.z)),V((p.x,p.y+.004,p.z))]
    f=[(2*j+1,2*j,2*j+2,2*j+3) for j in range(G)]; tr=SP(*cols[1]) if cols[1][0]>=0 else mat('weathered_planks',(1.0,.8,.62)); O.append(mesh('transom',v,f,[[(v[w].x*.5,v[w].z*.5) for w in q] for q in f],tr)); 
    v2=[V((p.x*.97,p.y+.03,p.z)) for p in v]; O.append(mesh('transom',v2,[q[::-1] for q in f],[[(v[w].z*.5,v[w].x*.5) for w in q] for q in f],wo))
    O.append(path([(0,(0-.5)*L-.0,keel(0)-.03),(0,-.2*L,-D-.05),(0,.38*L,-D-.05),(0,.46*L,keel(.96)-.02),(0,P(1,.5).y+.02,P(1,.5).z),(0,P(1,1).y+.03,sheer(1)+.07)],.035,mat('weathered_planks',(.9,.7,.5)),6,ul=.6))
    for t,z in seats:
        g=next(g/60 for g in range(1,61) if P(t,g/60).z>z); w=P(t,g).x-.035; O.append(put(plank(w,.115,.014,mat('weathered_planks',(1.3,1.05,.8)),scale=.8,bev=.004,seed=int(t*99)),0,(t-.5)*L,z-.02))
        for sd in (1,-1): O.append(put(plank(.018,.05,.07,wo,bev=0),sd*(w-.05),(t-.5)*L,z+.01))
    for i in range(5): x=(i-2)*.115*B/1.48; O.append(put(plank(.048*B/1.48,L*.31,.008,mat('weathered_planks',(1.05,.9,.75)),scale=.7,bev=.002,seed=i),x,-.04*L,-D+.075))
    if oars:
        for sd in (1,-1): x=sd*.20; O+=[bar((x,-.34*L,seats[0][1]+.05),(x+sd*.10,.34*L,seats[0][1]+.09),.019,mat('weathered_planks',(1.6,1.3,1.0)),7),put(plank(.055,.30,.008,mat('weathered_planks',(1.6,1.3,1.0)),bev=.003),x-sd*.01,-.40*L,seats[0][1]+.045,-.04*sd)]
        for sd in (1,-1):
            t=.40; p=P(t,1); O.append(bar((sd*p.x,p.y,p.z),(sd*p.x,p.y,p.z+.09),.012,mat('',(.4,.32,.2),4),5))
    if extra: O+=coil(0,.30*L,-D+.14,.15,5,rr=.014)
    return O
@kind
def skiff():
    O=open_boat(4.1,1.50,.17,.43,7,((.24,.07,.05),(.44,.43,.38),(.16,.24,.26)),(1.0,.82,.62),((.20,.28),(.48,.28),(.78,.29)))
    return O+[bar((0,1.05,-.02),(0,1.05,.69),.02,mat('weathered_planks',(1.1,.85,.6)),6)]
@kind
def rowa(): return open_boat(5.2,1.85,.22,.52,8,((.26,.06,.045),(.06,.12,.17),(.72,.70,.64)),(.9,.85,.78),((.20,.32),(.46,.32),(.74,.36)))
@kind
def rowb(): return open_boat(4.7,1.7,.2,.48,8,((.05,.05,.055),(-1,0,0),(.05,.16,.12)),(1.15,.9,.66),((.20,.30),(.46,.30),(.74,.33)))
def smack(col,house_,seed):
    """a small inshore boat with a cuddy: the hull lines of the big one, two thirds the size"""
    ra=lambda t:.98+.55*sm(.35,1.02,t)**1.3; H=Hull(7.6,2.75,.62,ra,lambda t:ra(t)-.50+.36*sm(.70,.74,t),'shippaint',(-.9,3.3),'flat',.46,1.9,rake=.55); O=[]; W=SP(*WHITE); teak=mat('weathered_planks',(1.25,1.0,.78))
    for o in H.shell(46,14):
        for p in o.data.polygons:
            for l in p.loop_indices: c=o.data.vertices[o.data.loops[l].vertex_index].co; o.data.uv_layers[0].data[l].uv=(c.y*.45+.1*seed,c.z*.45+c.x*.1)
        painted(o,'shippaint',lambda c:(.27,.075,.055) if c.z<.10 else (.10,.115,.07) if c.z<.17 else col,[Z(.10),Z(.17)]); O.append(o)
    O+=H.inside((.62,.66,.62),.06,(.13,.05,teak),N=36); O.append(H.decking(mat('weathered_planks',(1.2,1.1,1.0)),N=30,scale=.7,thick=.06))
    for sd in (1,-1): O+=[H.belt(lambda t:ra(t)-.10,.02,.09,W,sd,N=36),H.belt(lambda t:ra(t)-.40,.05,.07,teak,sd,N=36)]+[T(put(tyre((0,0,0),0,.55),sd*(H.at(t,.8).x+.12),H.at(t,.8).y,.62),240) for t in (.3,.55)]
    P=rounded(.78,.62,.05,1.75,.06,.25); O+=house(P,.55,2.15,SP(*house_),SP(.60,.58,.52),.09,.05,camber=.05)
    for x in (-.30,.30): O+=window((x,1.75+.008,1.75),90,.44,.40,DIM if seed%2 else None,.05)
    for sd in (1,-1): O+=window((sd*.735,.62,1.75),0 if sd>0 else 180,.52,.40,DIM if seed%2 else None,.05)+window((sd*.68,1.25,1.75),0 if sd>0 else 180,.36,.40,None,.05)
    O+=[path([(0,-.15,.5),(0,-.18,3.9)],[.05,.03],SP(*BUFF),8,ul=.4),bar((0,-.18,3.8),(0,4.25,ra(1)+.05),.007,mat('',(.1,.1,.105),4),4),bar((0,-.18,3.8),(1.2,-1.0,ra(.4)),.007,mat('',(.1,.1,.105),4),4),bar((0,-.18,3.8),(-1.2,-1.0,ra(.4)),.007,mat('',(.1,.1,.105),4),4),bar((.35,.35,2.15),(.35,.35,2.75),.035,RUST(.5,.46,.44),8)]+[put(o,0,-.18,3.72,s=.7) for o in lamp(0,0,0)]
    O+=net(.45,-2.6,.52,.62,.55,.40,seed+5)+[put(plank(.30,.42,.17,SP(.42,.44,.42),scale=.7,bev=.02),0,-1.2,.52)]
    b=model('wooden_crate_02'); put(b,s=(.55,.45,.5)); O.append(T(put(b,-.6,-2.2,.52,.2),420)); O+=[put(lathe([(.001,-.24),(.13,-.21),(.21,-.10),(.235,.02),(.20,.14),(.10,.23),(.05,.29),(.001,.30)],SP(.70,.25,.06),16),-.75,-.8,.76)]+coil(.2,2.7,1.12,.2,4,rr=.016)
    return O
@kind
def smacka(): return smack((.05,.16,.12),(.70,.68,.62),4)
@kind
def smackb(): return smack((.30,.05,.04),(.74,.72,.66),5)
@kind
def smackc(): return smack((.07,.13,.20),(.42,.24,.12),6)
# ---------------------------------------------------------------- on the landings
def posts():
    L=[]
    for q in loose(model('modular_wooden_pier',only=['poles'])):
        a,b=box(q)
        if b[2]-a[2]>3 and b[0]-a[0]<.5 and b[1]-a[1]<.5: L.append((b[2],q))
        elif b[2]-a[2]>3: bpy.data.objects.remove(q)
        else: bpy.data.objects.remove(q)
    return [q for _,q in sorted(L,key=lambda x:x[0])]
def one(i):
    L=posts(); q=L[i]; [bpy.data.objects.remove(o) for o in L if o is not q]; a,b=box(q); put(q,-(a[0]+b[0])/2,-(a[1]+b[1])/2,-b[2]); w=.42*min(b[0]-a[0],b[1]-a[1]); c=lathe([(w*.98,-.40),(w,-.050),(w*.93,-.036),(w*.5,-.030),(.001,-.028)],mat('weathered_planks',(1.05,.86,.66)),14); return T(join([q,c]),5000)   # some were scanned hollow: a sawn end closes them
def lash(z,r): return [path([(math.cos(i/10*6.283)*r*(1+.03*math.sin(i*2.3)),math.sin(i/10*6.283)*r*(1+.03*math.cos(i*1.7)),z+i/10*.034) for i in range(45)],.017,mat('',(.42,.33,.2),7),5,ul=1.6)]
@kind
def posta(): return [one(0)]
@kind
def postb(): return [one(1)]+lash(-.62,.150)
@kind
def postc(): return [one(2)]
@kind
def quaylamp():
    """a scanned post with an iron bracket and an enamelled shade. The bulb hangs at 0,0,0"""
    q=one(2); a,b=box(q); put(q,s=(.72,.72,1.0)); O=[put(q,-.52,0,.42)]; ir=IRON(); O+=[path([(-.46,0,.06),(-.30,0,.30),(-.12,0,.36),(0,0,.30),(0,0,.17)],.016,ir,7),bar((-.46,0,-.22),(-.20,0,.31),.011,ir,5),path([(-.52,.03,.2),(-.50,.06,-.4),(-.51,.07,-1.2),(-.50,.06,-2.4)],.009,mat('',(.03,.03,.03),0),4)]
    O+=[put(lathe([(.035,.20),(.04,.12),(.075,.10),(.17,.035),(.215,-.02),(.222,-.03),(.214,-.028),(.165,.028),(.07,.088),(.001,.09)],SP(.10,.22,.17),26),0,0,.02),put(lathe([(.001,-.055),(.028,-.045),(.036,-.012),(.024,.03),(.016,.07),(.001,.07)],mat('',(1.5,.95,.42),10),12),0,0,0)]
    return O
@kind
def bollard(): return [put(lathe([(.20,0),(.20,.03),(.13,.045),(.105,.09),(.10,.24),(.13,.29),(.165,.32),(.165,.36),(.12,.40),(.001,.415)],RUST(.30,.27,.26),24,2),0,0,0)]
@kind
def streetlamp():
    """a scanned lamp post, a third taller. Its flame is at 0,0,0"""
    o=model('street_lamp_01',tint=(.8,.8,.8)); put(o,0,0,-3.40); put(o,s=1.42); T(o,5200); return [o,put(lathe([(.001,-.14),(.05,-.13),(.075,-.05),(.075,.04),(.04,.13),(.001,.15)],mat('',(1.5,.95,.42),10),12),0,0,0)]
ships.__dict__['K'].update(K)
if __name__=='__main__':
    ships.main(sys.argv[1:])
