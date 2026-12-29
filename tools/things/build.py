"""the things on the docks and aboard. python build.py <kind> [picture.png]   leaves raw/<kind>.json and .bin for pack.mjs"""
import sys; sys.path.insert(0,'/home/user/things'); from kit import *; from sack import sack
OLD='/home/user/assets/'; W=lambda s=1:(.38*s,.29*s,.19*s); OAK=(.23,.165,.10); BRASS=(.55,.38,.14); IRON=(.06,.065,.07); TW=(.42,.33,.2); PLUM=(.17,.05,.10)
def T(o,n,name=None): o['tris']=n; return o
R=random.Random(7)
def opencrate(w,d,h,k=None,gap=.012,seed=0):
    """a slatted box, open at the top"""
    out=[]; n=max(2,round(h/.085)); sh=(h-gap*(n-1))/n
    for i in range(n):
        z=i*(sh+gap)
        for s in (-1,1): out.append(put(plank(w,.008,sh/2,mat(None,W(R.uniform(.75,1.1)),1),seed=R.random()),0,s*d,z,R.uniform(-.004,.004))); out.append(put(plank(.008,d-.01,sh/2,mat(None,W(R.uniform(.75,1.1)),1),seed=R.random()),s*(w-.008),0,z))
    for a in (-1,1):
        for b in (-1,1): out.append(put(plank(.014,.014,h/2,mat(None,W(.7),1)),a*(w-.03),b*(d-.022),0))
    m=5
    for i in range(m): out.append(put(plank(w-.01,d/m-.004,.006,mat(None,W(.6),1),seed=i),0,-d+d/m*(2*i+1),.004))
    return [T(o,60) for o in out]
def twine(w,d,h,r=.004,ang=0,k=None,knot=True,x=0):
    k=k or mat(None,TW,7); out=[]; c=.012
    def loop(ax,off):
        a=(w if ax==0 else d)+r*.6; q=[(-a,0),(-a,h-c),(-a+c,h+r*.6),(a-c,h+r*.6),(a,h-c),(a,0)]; P=[]
        for (p0,z0),(p1,z1) in zip(q,q[1:]):
            for t in np.linspace(0,1,6,endpoint=False): P.append((p0+(p1-p0)*t,off+R.uniform(-.0015,.0015),z0+(z1-z0)*t))
        P.append((a,off,0)); return path([(p,o,z) if ax==0 else (o,p,z) for p,o,z in P],r,k,6)
    out+=[loop(0,0),loop(1,x)]
    if knot:
        z=h+r*2
        for s in (-1,1): out.append(path([(x+s*math.sin(t*math.pi)*.035*(.5+t),math.cos(t*math.pi*1.0)*.018*s+.0,z+.008*math.sin(t*math.pi)) for t in np.linspace(0,1,11)],r*.9,k,6)); out.append(path([(x+s*t*.05,s*.01+t*t*-.04,z*(1)-.004*t+.002) for t in np.linspace(0,1,7)],r*.9,k,6))
    return [T(put(o,turn=ang),220) for o in out]
def ribbon(P,wd,k,width=.02,ul=6):
    v=[];f=[];uv=[];d=0
    for i,p in enumerate(P):
        if i: d+=(V(p)-V(P[i-1])).length
        a=V(wd if not callable(wd) else wd(i)).normalized()*width; v+=[V(p)-a,V(p)+a]
        if i: j=2*i; f.append((j-2,j-1,j+1,j)); uv.append([(0,d*ul),(.2,d*ul),(.2,d*ul),(0,d*ul)])
    o=mesh('ribbon',v,f,uv,k); active(o); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.0014; q.offset=1; bpy.ops.object.modifier_apply(modifier='s'); edge(o,60); return T(o,160)
def bow(k,z,s=1,x=0,y=0,turn=0,w=.018):
    out=[]
    for a in (-1,1):
        L=[(a*(.075*math.sin(t*math.pi)**.8)*(1 if t<.5 else .96),.004*math.sin(t*math.tau),.002+.034*math.sin(t*math.pi)*(t)+.004) for t in np.linspace(.02,.98,17)]; out.append(ribbon(L,(0,1,.05*a),k,w))
        out.append(ribbon([(a*(.01+.10*t),-.055*t*a-.02*t,.006+.012*math.sin(t*math.pi*1.4)*(1-t)) for t in np.linspace(0,1,9)],(-.45*a,1,0),k,w*.95))
    b=lathe([(.001,0),(.012,.001),(.015,.008),(.012,.016),(.001,.018)],k,12); out.append(T(b,100)); return [put(o,x,y,z,turn,s=s) for o in out]
def tied(w,d,h,k,width=.016,bw=1):
    out=[]; r=.0016
    for ax in (0,1):
        a=(w if ax==0 else d)+r; P=[(-a,0),(-a,h*.5),(-a,h-.004),(-a+.004,h+r),(0,h+r),(a-.004,h+r),(a,h-.004),(a,h*.5),(a,0)]; out.append(ribbon([(p,0,z) if ax==0 else (0,p,z) for p,z in P],(0,1,0) if ax==0 else (1,0,0),k,width))
    return out+bow(k,h+.002,bw,w=width)
def card(k,a,b,z,x=0,y=0,turn=0,box_=(0,0,1,1)):
    o=mesh('card',[(-a,-b,0),(a,-b,0),(a,b,0),(-a,b,0)],[(0,1,2,3)],[[(box_[0],box_[1]),(box_[2],box_[1]),(box_[2],box_[3]),(box_[0],box_[3])]],k,False); return T(put(o,x,y,z,turn),4)
def tile(o,sc): 
    u=o.data.uv_layers[0]
    for l in u.data: l.uv=(l.uv[0]*sc,l.uv[1]*sc)
    return o
def tint(o,t):
    for i,m in enumerate(o.data.materials): o.data.materials[i]=mat(m['layer'] or None,t,None if m['m']<0 else m['m'])
    return o
FOOD={'apple':'food_apple_01','onion':'yellow_onion','lemon':'lemon','spud':'sweet_potato'}
_f={}
def food(n,x,y,z,s=1,t=(1,1,1)):
    if n not in _f: a=model(FOOD[n]); lo,hi=box(a); put(a,z=-hi[2]/2); _f[n]=a
    o=copy(_f[n]); put(o,x,y,z,R.uniform(0,6),R.uniform(-1,1),R.uniform(-1,1),s); 
    if t!=(1,1,1): tint(o,t)
    return T(o,130)
def clear():
    for a in _f.values(): bpy.data.objects.remove(a)
    _f.clear()
def bottle(k,h=.30,r=.037,label=None,x=0,y=0,z=0,turn=0,cork=True,tall=1):
    p=[(.001,.006),(r*.7,.002),(r*.95,0),(r,.006),(r,h*.58),(r*.96,h*.63),(r*.72,h*.70),(r*.42,h*.76),(r*.36,h*.82),(r*.34,h*.955),(r*.42,h*.96),(r*.42,h*.99),(r*.3,h)]; out=[T(lathe(p,k,20,sharp=60),260)]
    if label: 
        v=[];f=[];uv=[]; n=12
        for i in range(n+1): a=(i/n-.5)*2.6+math.pi/2; v+=[(math.cos(a)*(r+.0008),math.sin(a)*(r+.0008),h*.18),(math.cos(a)*(r+.0008),math.sin(a)*(r+.0008),h*.46)]
        for i in range(n): f.append((2*i,2*i+2,2*i+3,2*i+1)); q=lambda t,w:(label[2]+(label[0]-label[2])*t,label[1] if w==0 else label[3]); uv.append([q(i/n,0),q((i+1)/n,0),q((i+1)/n,1),q(i/n,1)])
        out.append(T(mesh('label',v,f,uv,mat('drawn')),24))
    if cork: out.append(T(lathe([(r*.28,h*.98),(r*.29,h*1.03),(.001,h*1.035)],mat(None,(.3,.2,.11),7),10),40))
    return [put(o,x,y,z,turn) for o in out]
K={}
def kind(f): K[f.__name__.strip('_')]=f; return f
# --- already in the game: scans used as they are
def scan(frm,tris,scale=1,middle=0,only=None,folder=None):
    o=model(frm,only); lo,hi=box(o); 
    if middle: put(o,z=-hi[2]/2)
    return T(put(o,s=scale),tris)
OLDS={'ring':('lifebuoy',5000,.8,1),'crate':('wooden_crate_01',4000,.8),'longcrate':('wooden_crate_02',6000,.9),'creelbasket':('wicker_basket_01',9000,1.3),'pail':('wooden_bucket_01',5000,.62),'jerrycan':('metal_jerrycan',5000,.95),'glasses':('vintage_binocular',14000,1),'docklamp':('wooden_lantern_01',8000,.8),'case':('vintage_suitcase',12000,.9,0,['suitcase_01']),'notebook':('binder_notebook',2500,1,0,['notebook_closed']),'brasslamp':('Lantern_01',9000,1)}
for n in OLDS:
    if n!='jerrycan': K[n]=(lambda n:lambda:[scan(*OLDS[n])])(n)
@kind
def cans(): a=scan(*OLDS['jerrycan']); b=T(copy(a),5000); return [put(a,-.16,0,0,.1),put(b,.18,.03,0,-.25)]
@kind
def seat(): return [T(put(model('wooden_crate_01'),s=(.55,.88,1.12)),4000)]
@kind
def bag():
    g=floor(); a=sack(mat('linen',(.56,.43,.29)),h=.66,rx=.235,ry=.165,neck=.80,p=10,seed=3,flare=1.4,uvs=4); return [T(ground(a),2600)]
@kind
def sack_():
    floor(); a=sack(mat('hessian_230',(.95,.86,.70)),h=.66,rx=.165,ry=.14,neck=.84,p=11,seed=1); b=sack(mat('hessian_230',(.80,.70,.52)),h=.62,rx=.17,ry=.14,neck=.84,p=8,seed=2); return [T(put(ground(a),-.165,-.01,0,.2),2300),T(put(ground(b),.175,.03,0,-.5),2300)]
K['sack']=sack_
@kind
def coal():
    floor(); d=(.30,.27,.24); a=sack(mat('hessian_230',d),h=.55,rx=.185,ry=.15,neck=.86,p=11,seed=4); b=put(copy(a),turn=2.6); tint(b,(.24,.22,.2)); c=put(copy(a),tip=1.45,turn=1.2); ground(c); lo,hi=box(c); put(c,-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2)
    out=[T(put(ground(a),-.18,-.03),1900),T(put(ground(b),.18,.02),1900),T(put(c,0,.03,.36),1700)]
    l=model('rock_07',layer='rock_07',tint=(.10,.10,.11))
    for i in range(9): q=copy(l); put(q,s=R.uniform(.2,.34),turn=R.uniform(0,6),tip=R.uniform(-1,1)); ground(q); an=R.uniform(0,6.3); out.append(T(put(q,math.cos(an)*R.uniform(.28,.42),math.sin(an)*.2+.05),60))
    bpy.data.objects.remove(l); return out
@kind
def books():
    out=[]; X=[(-.13,[1,4,7,2,8],.0),(.14,[3,6,9,5],.02)]
    for x,ids,_ in X:
        z=0
        for i in ids: o=model('book_encyclopedia_set_01',[f'book0{i}']); put(o,z=0); lo,hi=box(o); put(o,z=-hi[2]/2); put(o,roll=math.pi/2); ground(o); s=.94; put(o,s=s); lo,hi=box(o); put(o,x+R.uniform(-.008,.008),R.uniform(-.012,.012),z,R.uniform(-.22,.22)+(math.pi if R.random()<.3 else 0)); z+=hi[2]-lo[2]; out.append(T(o,420))
    return out
@kind
def chest():
    a=model('medical_box'); put(a,s=(.98,.92,1.5)); b=copy(a); h=box(a)[1][2]; return [T(a,4000),T(put(b,.01,.0,h,.07),4000)]
@kind
def parcel():
    a=put(plank(.24,.17,.13,mat('paper'),scale=2,bev=.012,seed=2),turn=0); o=[T(a,120)]+twine(.24,.17,.26,.0035); lab=card(mat('drawn'),.07,.05,.2615,.12,-.08,.05,(472/1024,1-1008/1024,1008/1024,1-816/1024)); o.append(lab)
    b=[T(plank(.11,.08,.06,mat('paper',(1.0,.93,.85)),scale=2.6,bev=.008,seed=5),100)]+twine(.11,.08,.12,.003); [put(q,z=0,turn=-.35) for q in b]; [put(q,.02,.02,.265) for q in b]; [put(q,turn=.2) for q in o+b]; return o+b
@kind
def groceries():
    o=opencrate(.29,.21,.13); 
    P=[]
    for lay,(z,g) in enumerate(((.10,.076),(.165,.080),(.225,.084))):
        for i in range(8):
            for j in range(6):
                x,y=-.24+i*g+(.03 if lay%2 else 0),-.165+j*g+(.03 if lay%2 else 0)
                if abs(x)>.245-.03*lay or abs(y)>.17-.03*lay or (x<-.17 and y<.09) or (lay==0 and 0<i<6 and 0<j<4): continue
                w='spud' if x<-.06 else 'onion' if x<.03 else 'apple'; t=(1,1,1)
                if w=='spud': t=(.95,.72,.42)
                elif w=='apple' and y<-.03: t=(.72,1.35,.35)
                elif w=='onion' and y>.02: w='lemon'; t=(1.0,.62,.25)
                o.append(food(w,x+R.uniform(-.006,.006),y+R.uniform(-.006,.006),z+R.uniform(-.006,.010),.90 if w!='spud' else 1.0,t))
    o+=bottle(mat(None,(.03,.10,.05),6),.33,.036,(464/1024,1-800/1024,1016/1024,1-592/1024),-.225,-.10,.08,.4); o+=bottle(mat(None,(.12,.06,.02),6),.30,.034,None,-.235,.02,.08); clear(); return o
@kind
def rocks():
    o=opencrate(.27,.22,.11); a=model('rock_09',layer='rock_09'); b=model('rock_07',layer='rock_07'); c=model('namaqualand_stones_01',['_e'],layer='namaqualand_stones_01'); put(c,s=1.0); d=model('moon_rock_01',['LOD1'],layer='moon_rock_01'); dl=box(d); put(d,s=.14/max(dl[1]-dl[0]))
    B=[(a,1.0),(b,.52),(c,.8),(d,1.0)]
    for i in range(28):
        q,s=B[(i*7+i//5)%4]; e=copy(q); put(e,s=s*R.uniform(.85,1.1),turn=R.uniform(0,6),tip=R.uniform(-.6,.6)); lo,hi=box(e); m=(lo+hi)/2; k=min(1,.135/max(hi-lo)); put(e,-m[0],-m[1],-lo[2]); put(e,s=k); l=i//16; n=(i%16) if l==0 else i-16; x,y=(-.19+(n%4)*.127,-.14+(n//4)*.093); o.append(T(put(e,x+R.uniform(-.02,.02),y+R.uniform(-.012,.012),.075+l*.045+R.uniform(0,.02)),200))
    [bpy.data.objects.remove(q) for q in (a,b,c,d)]; return o
@kind
def bottles():
    o=opencrate(.28,.20,.11)
    for i in range(12): 
        if i==5: continue
        g=[(.03,.09,.045),(.10,.055,.02),(.05,.10,.03)][i%3]; o+=bottle(mat(None,g,6),.31,.037,(464/1024,1-800/1024,1016/1024,1-592/1024) if i%2 else None,-.195+(i%4)*.13,-.11+(i//4)*.11,.02,R.uniform(0,6.2),cork=i%4==0)
    return o
@kind
def jam():
    o=opencrate(.27,.20,.09)
    for i in range(12):
        x,y=-.19+(i%4)*.127,-.12+(i//4)*.12; c=[(.20,.02,.03),(.26,.07,.015),(.09,.01,.04)][i%3]; o.append(T(put(lathe([(.001,.004),(.04,0),(.046,.006),(.046,.115),(.040,.135),(.038,.15),(.001,.151)],mat(None,c,6),20,sharp=70),x,y,.02),220)); v=[];f=[];uv=[]; n=36; rs=[(0,.158),(.03,.158),(.040,.155),(.043,.146),(.0405,.137),(.050,.126),(.060,.118)]; ph=R.uniform(0,6)
        for j,(r,z) in enumerate(rs):
            for k_ in range(n): a=k_/n*math.tau; w=max(0,j-3)/3; rr=r*(1+.10*w*math.sin(a*9+ph)); v.append((math.cos(a)*rr,math.sin(a)*rr,z+.006*w*math.cos(a*9+ph)))
        for j in range(len(rs)-1):
            for k_ in range(n): e=(k_+1)%n; q=(j*n+k_,j*n+e,(j+1)*n+e,(j+1)*n+k_); f.append(q); uv.append([(v[t][0]*7+.5,v[t][1]*7+.5) for t in q])
        lid=mesh('lid',v,[q[::-1] for q in f],[q[::-1] for q in uv],mat('gingham_check',(1,1,1) if i%2 else (.6,.75,1.2))); o.append(T(put(lid,x,y,.02,R.uniform(0,1)),260)); o.append(T(put(path([(math.cos(a)*.0425,math.sin(a)*.0425,.137) for a in np.linspace(0,math.tau,17)],.0022,mat(None,TW,7),5),x,y,.02),80))
    return o
@kind
def sofa(): return [T(put(model('Sofa_01'),s=(1.04,1.08,1.0),turn=math.pi),9000)]
@kind
def hatbox():
    p=mat('ticking',(1.0,.92,.86)); c=lathe([(.001,.0),(.186,0),(.19,.004),(.19,.20)],p,48,ut=2,vt=1.6); l=lathe([(.198,.196),(.199,.198),(.199,.250),(.196,.256),(.10,.259),(.001,.26)],mat('paper',(.72,.42,.45)),48,ut=2,vt=2,sharp=35); r=mat('velour_velvet',(.42,.08,.16)); o=[T(c,300),T(l,300),T(lathe([(.200,.199),(.2005,.212),(.200,.225)],r,48,ut=3),100)]+bow(r,.258,1.25,w=.017)
    o.append(T(path([(math.cos(t)*.197,0,.21+math.sin(t)*.0) for t in (0,)]+[(.197*math.cos(t),.0,.22+.155*math.sin(t)) for t in np.linspace(0,math.pi,17)],.004,mat(None,(.3,.08,.12),7),6),180)); return o
@kind
def flatbox():
    o=[T(plank(.262,.612,.055,mat('leather_white',(.92,.90,.86)),scale=2,bev=.004),60),T(put(plank(.27,.62,.032,mat('leather_white',(1,.98,.94)),scale=2,bev=.005,seed=3),z=.106),60)]; o+=tied(.272,.622,.17,mat('velour_velvet',(.36,.07,.17)),.018,1.5); return [put(q,0,.05) for q in o]
@kind
def smallbox(): return [T(plank(.16,.12,.07,mat('paper',(1,.95,.9)),scale=2.4,bev=.006,seed=8),100)]+tied(.16,.12,.14,mat('velour_velvet',(.75,.06,.05)),.011,.85)
@kind
def tin():
    a=lathe([(.001,0),(.146,0),(.1495,.004),(.1505,.006),(.1495,.010),(.1495,.150)],mat('drawn'),48); u=a.data.uv_layers[0]
    for l in a.data.loops: z=a.data.vertices[l.vertex_index].co.z; c=u.data[l.index].uv; u.data[l.index].uv=(c[0],1-(322+(1-min(1,max(0,z/.15)))*252)/1024)
    m=mat(None,(.36,.05,.045),0); g=mat(None,(.5,.36,.14),4); return [T(a,420),T(lathe([(.152,.146),(.1535,.149),(.1535,.183),(.151,.189),(.146,.191),(.14,.1885),(.05,.193),(.001,.194)],m,48),400),T(lathe([(.1532,.147),(.1555,.149),(.1532,.151)],g,40),160),T(lathe([(.012,.193),(.010,.199),(.018,.206),(.016,.215),(.001,.219)],g,16),120)]
@kind
def dial():
    ok=mat(None,OAK,8); b=mat(None,BRASS,4); o=[T(put(lathe([(.001,-.045),(.205,-.045),(.215,-.035),(.215,.0),(.20,.016),(.185,.02),(.001,.02)],ok,56),tip=0),500),T(lathe([(.176,.018),(.186,.026),(.184,.040),(.172,.048),(.163,.044),(.160,.034)],b,56,sharp=70),600)]
    n=48; v=[(0,0,.033)]+[(math.cos(i/n*math.tau)*.164,math.sin(i/n*math.tau)*.164,.033) for i in range(n)]; c=lambda p:(224/1024+p[0]/.164*216/1024,1-(800/1024-p[1]/.164*216/1024)); f=[(0,1+i,1+(i+1)%n) for i in range(n)]; o.append(T(mesh('face',v,f,[[c(v[i]) for i in q] for q in f],mat('drawn'),False),48))
    [put(q,0,.0,.0,math.pi,math.pi/2,0) for q in o]; [put(q,turn=0) for q in o]; [put(q,0,0,.40) for q in o]
    st=[plank(.20,.13,.022,ok,bev=.008),put(plank(.155,.10,.014,ok,bev=.006),z=.044),put(plank(.05,.03,.09,ok,bev=.008),0,.0,.06)]; return o+[T(q,100) for q in st]
@kind
def scope():
    ok=mat(None,(.27,.17,.09),8); b=mat(None,BRASS,4); o=[]
    for i in range(3):
        a=i/3*math.tau+.5; c,s=math.cos(a),math.sin(a); L=[plank(.013,.010,.27,ok,bev=.003),put(plank(.009,.008,.24,ok,bev=.002),z=0)]; q=join(L); f=V((c*.34,s*.34,0)); t=V((c*.035,s*.035,.90)); d=t-f
        for w,x in (((.012,.009),0),):
            g=plank(*w,d.length/2,ok,bev=.003,seed=i); g.data.transform(M.Translation(f)@d.to_track_quat('Z','Y').to_matrix().to_4x4()); o.append(T(g,60))
        bpy.data.objects.remove(q); e=lathe([(.001,-.03),(.006,-.004),(.017,.0),(.018,.05),(.014,.055)],b,14); e.data.transform(M.Translation(f+V((0,0,.02)))@d.to_track_quat('Z','Y').to_matrix().to_4x4()); o.append(T(e,120)); o.append(T(path([f*.55+V((0,0,.42)),V((0,0,.46))],.004,b,6),24))
    o.append(T(lathe([(.001,.86),(.045,.865),(.05,.89),(.045,.915),(.022,.925),(.02,.97),(.001,.975)],b,24),260)); tube=[]
    lea=mat('leather_red_02',(.55,.45,.40)); tube.append(lathe([(.040,0),(.0405,.02),(.041,.26)],lea,32,ut=2,vt=5)); tube.append(lathe([(.034,-.30),(.036,-.298),(.036,-.02),(.041,-.012),(.043,-.004),(.043,.008),(.0405,.012)],b,32)); tube.append(lathe([(.041,.25),(.045,.256),(.045,.27),(.042,.276),(.042,.34),(.048,.35),(.050,.36),(.050,.42),(.047,.425),(.045,.40),(.001,.395)],b,32)); tube.append(lathe([(.028,-.44),(.0285,-.31),(.034,-.30)],b,28)); tube.append(lathe([(.001,-.475),(.012,-.475),(.020,-.47),(.026,-.455),(.028,-.44)],mat(None,(.02,.02,.022),0),28)); 
    for q in tube: put(q,0,0,0,0,-math.pi/2+.27); put(q,0,.05,1.0); o.append(T(q,340))
    return o
@kind
def fish():
    o=opencrate(.34,.22,.075); L=.34
    def one():
        n,mr=26,14; v=[];f=[];uv=[]; top=lambda t:.036*math.sin(math.pi*min(1,t*1.03)**.62)**.8*(1-t*.25)+.002; 
        for i in range(n+1):
            t=i/n; hh=max(.0045 if t>.9 else .002,.040*(math.sin(math.pi*min(.985,t+.015)**.72))**.85); ww=hh*.62; y=(.5-t)*L; bend=.012*math.sin(t*2.6)
            for j in range(mr): a=j/mr*math.tau; v.append((math.sin(a)*ww+bend,y,math.cos(a)*hh))
        for i in range(n):
            for j in range(mr): e=(j+1)%mr; f.append((i*mr+j,(i+1)*mr+j,(i+1)*mr+e,i*mr+e)); vv=lambda q:1-(.5-.5*math.cos(q/mr*math.tau))*.307-.003; uv.append([(i/n*.93+.003,vv(j)),((i+1)/n*.93+.003,vv(j)),((i+1)/n*.93+.003,vv(j+1)),(i/n*.93+.003,vv(j+1))])
        def fin(P,uvx): m=len(v); v.extend(P); f.append(tuple(range(m,m+len(P)))); uv.append([(.6+.02*i,.93) for i in range(len(P))])
        y=-L/2; b=.0062; fin([(b,y+.012,0),(b,y-.045,.045),(b,y-.022,.006),(b,y-.022,-.006),(b,y-.045,-.045)],0); fin([(0,.03,.036),(0,-.005,.056),(0,-.02,.032)],0); fin([(0,-.05,.03),(0,-.085,.040),(0,-.095,.022)],0); fin([(0,-.05,-.03),(0,-.085,-.040),(0,-.095,-.022)],0)
        return mesh('fish',v,f,uv,mat('drawn'))
    a=one()
    for i in range(15):
        q=copy(a); side=1 if R.random()<.6 else -1; put(q,roll=side*(math.pi/2+R.uniform(-.3,.25)),turn=(0 if i%2 else math.pi)+R.uniform(-.16,.16)); l=i//8; put(q,-.255+(i%8)*.072+R.uniform(-.008,.008)+.03*l,R.uniform(-.02,.02),.045+.03*l+R.uniform(0,.012)); o.append(T(q,330))
    bpy.data.objects.remove(a); w=mat(None,(.55,.62,.66),6)
    ice=model('rock_09',layer='rock_09',tint=(1,1,1)); ice.data.materials[0]=w
    for i in range(40): q=copy(ice); put(q,s=R.uniform(.12,.24),turn=R.uniform(0,6),tip=R.uniform(-1,1)); o.append(T(put(q,R.uniform(-.31,.31),R.uniform(-.19,.19),.055+R.uniform(0,.035)),16))
    bpy.data.objects.remove(ice); return o
def folded(w,d,layers,th,k,seed=0,uvs=2.2):
    """a blanket folded flat: the edge goes to and fro, and the whole thing slumps a little"""
    q=random.Random(seed); P=[]; g=th*1.18
    for i in range(layers):
        s=1 if i%2==0 else -1; z=th/2+i*g; e0,e1=d-q.uniform(0,.012),d-q.uniform(0,.012)
        for t in np.linspace(-1,1,17): P.append((s*t*(e1 if t>0 else e0),z))
        if i<layers-1:
            for a in (-60,-20,20,60): a=math.radians(a); P.append((s*(e1+math.cos(a)*g*.5),z+g/2+math.sin(a)*g/2))
    nx=26; v=[];f=[];uv=[];D=[0]
    for a,b in zip(P,P[1:]): D.append(D[-1]+math.hypot(b[0]-a[0],b[1]-a[1]))
    ph=[q.uniform(0,6) for _ in range(6)]
    for i,(y,z) in enumerate(P):
        for j in range(nx+1):
            x=(j/nx*2-1); W=w+.004*math.sin(i*.5+ph[0])+q.uniform(-.0015,.0015); drop=.012*(abs(x)**4)*(z/(layers*g))+.010*(abs(y)/d)**4*(z/(layers*g)); v.append((x*W,y+.004*math.sin(x*5+ph[1]),z-drop+.0022*math.sin(x*9+y*13+ph[2]+i*.1)))
    for i in range(len(P)-1):
        for j in range(nx): r=i*(nx+1)+j; f.append((r,r+1,r+nx+2,r+nx+1)); uv.append([((j)/nx*2*w*uvs,D[i]*uvs),((j+1)/nx*2*w*uvs,D[i]*uvs),((j+1)/nx*2*w*uvs,D[i+1]*uvs),((j)/nx*2*w*uvs,D[i+1]*uvs)])
    o=mesh('fold',v,f,uv,k); active(o); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=th; m.offset=0; bpy.ops.object.modifier_apply(modifier='s'); b=o.modifiers.new('b','BEVEL'); b.width=th*.35; b.segments=2; b.limit_method='ANGLE'; bpy.ops.object.modifier_apply(modifier='b'); edge(o,80); return ground(o)
@kind
def wool():
    o=[]; z=0
    for i,(l,t,n,th,w,d) in enumerate([('knitted_fleece',(.62,.70,.62),4,.020,.30,.215),('poly_wool_herringbone',(1.0,.95,.85),4,.019,.295,.21),('knitted_fleece',(1.25,1.12,.92),4,.021,.30,.212),('poly_wool_herringbone',(1.3,.55,.42),4,.018,.285,.205),('knitted_fleece',(.62,.75,1.05),4,.020,.29,.21)]):
        a=folded(w,d,n,th,mat(l,t),i+3); h=box(a)[1][2]; put(a,R.uniform(-.008,.008),R.uniform(-.008,.008),z,R.uniform(-.05,.05)+math.pi*(i%2)); z+=h-.004; o.append(T(a,1500))
    return o+[put(q,x) for x in (-.13,.13) for q in twine(.0,.222,z,.0042,knot=False)[1:]]
@kind
def basket():
    b=model('wicker_basket_02',['base']); lo,hi=box(b); s=.60/(hi[0]-lo[0]); put(b,s=(s,s*1.06,s*.80)); lo,hi=box(b); H=hi[2]; rx,ry=hi[0]*.86,hi[1]*.86; k=mat('linen',(1.0,.98,.94)); out=[T(b,9000)]
    for i in range(3): a=folded(rx*.86,ry*.74,4,.012,mat('linen',(1.0,.97,.92) if i else (.80,.90,1.05)),i); out.append(T(put(a,.0,.0,H*.30+i*.058,R.uniform(-.1,.1)),900))
    proxy=lathe([(.001,H*.80),(.5,H*.80),(.8,H*.80),(1.0,H*.86),(1.1,H*1.0),(1.22,H*1.02),(1.24,H*.7),(1.24,0)],k,40); put(proxy,s=(rx,ry,1)); solid(proxy,12); proxy.collision.use_culling=False; floor(); n=70; v=[];f=[];uv=[]; q=random.Random(3)
    N=lambda x,y:.05*math.sin(x*11+1)*math.cos(y*9+2)+.03*math.sin(x*23+y*17)
    for i in range(n+1):
        for j in range(n+1): x,y=(i/n-.5)*.78,(j/n-.5)*.62; v.append((x*.78+.02,y*.80,H*1.05+.10+N(x,y)+.10*math.exp(-(x*x+y*y)/.02)))
    for i in range(n):
        for j in range(n): a=i*(n+1)+j; f.append((a,a+n+1,a+n+2,a+1)); uv.append([(i/n*3,j/n*2.4),((i+1)/n*3,j/n*2.4),((i+1)/n*3,(j+1)/n*2.4),(i/n*3,(j+1)/n*2.4)])
    c=mesh('sheet',v,f,uv,k); c=cloth(c,55,mass=.2,bend=.03,tension=8,q=6,shrink=-.22); bpy.data.objects.remove(proxy); active(c); m=c.modifiers.new('s','SOLIDIFY'); m.thickness=.003; bpy.ops.object.modifier_apply(modifier='s'); out.append(T(c,3000)); return out
@kind
def mattress():
    w,d,h=.43,.80,.17; nx,ny=60,110; k=mat('ticking'); v=[];f=[];uv=[]
    tuft=[(-.215+i*.215,-.6+j*.24+(.12 if i%2 else 0)) for i in range(3) for j in range(6)]
    def z_(x,y):
        e=max(abs(x)/w,abs(y)/d); r=1-max(0,(e-.90)/.10)**2*.10; t=sum(math.exp(-((x-a)**2+(y-b)**2)/.0016)*.026+math.exp(-((x-a)**2+(y-b)**2)/.012)*.012 for a,b in tuft); return h*r-t+.004*math.sin(x*9+y*4)
    def sheet(top):
        b=len(v)
        for i in range(nx+1):
            for j in range(ny+1): x,y=(i/nx*2-1)*w,(j/ny*2-1)*d; z=z_(x,y); v.append((x,y,z if top else h-z))
        for i in range(nx):
            for j in range(ny): a=b+i*(ny+1)+j; q=(a,a+ny+1,a+ny+2,a+1); q=q if top else q[::-1]; f.append(q); uv.append([(v[t][0]*2.3+.5,v[t][1]*2.3) for t in q])
    sheet(1); sheet(0); per=[(i/nx*2-1,-1) for i in range(nx)]+[(1,j/ny*2-1) for j in range(ny)]+[(1-i/nx*2,1) for i in range(nx)]+[(-1,1-j/ny*2) for j in range(ny)]; b=len(v); rows=9; dd=0
    for i,(x,y) in enumerate(per):
        nx_,ny_=(0,y) if abs(y)==1 and abs(x)<1 else (x,0) if abs(x)==1 and abs(y)<1 else (x*.7,y*.7)
        for r in range(rows): t=r/(rows-1); bulge=.016*math.sin(math.pi*t)+.003*math.sin(i*.7)*math.sin(math.pi*t); v.append((x*w+nx_*bulge,y*d+ny_*bulge,h*.10+t*h*.80))
    n=len(per)
    for i in range(n):
        for r in range(rows-1): e=(i+1)%n; q=(b+i*rows+r,b+e*rows+r,b+e*rows+r+1,b+i*rows+r+1); f.append(q); L=.0146; uv.append([(i*L*2.3,r*.04),((i+1)*L*2.3,r*.04),((i+1)*L*2.3,(r+1)*.04),(i*L*2.3,(r+1)*.04)])
    o=[T(mesh('mattress',v,f,uv,k),5200)]; pk=mat('linen',(.35,.42,.55))
    for z in (h*.10,h*.90): o.append(T(path([(x*(w+.002),y*(d+.002),z) for x,y in per],.007,pk,7,closed=True),1100))
    bt=mat('linen',(.35,.42,.55))
    for a,b_ in tuft: o.append(T(put(lathe([(.012,0),(.011,.005),(.001,.007)],bt,10),a,b_,z_(a,b_)+.001),20))
    return [put(q,0,.1) for q in o]
@kind
def palm():
    p=model('planter_pot_clay'); put(p,s=(1.45,1.45,1.35)); H=box(p)[1][2]; t=model('pachira_aquatica_01',['_c']); lo,hi=box(t); print('palm',lo,hi,[m['layer'] for m in t.data.materials]); put(t,s=.80/(hi[2]-lo[2])); lo,hi=box(t); v=pts(t); base=v[v[:,2]<.05].mean(0); put(t,-base[0],-base[1],H*.80); soil=lathe([(.001,H*.86),(.10,H*.855),(.168,H*.84)],mat('rock_09',(.16,.11,.075)),24); return [T(p,900),T(soil,48)]+([T(t,6500)])
@kind
def lens():
    o=opencrate(.30,.30,.07); g=mat(None,(.10,.13,.13),6); b=mat(None,BRASS,4); prof=[]; 
    R0=lambda z:.205*math.cos(max(-1,min(1,(z-.38)/.30))*1.05)**.8
    N=13
    for i in range(N): z0,z1=.16+i*.44/N,.16+(i+1)*.44/N-.004; s=1 if (z0+z1)/2>.38 else -1; a,b_=(z0,z1) ; prof+= [(R0(z0)+.004+(0 if s>0 else -.010),z0),(R0(z1)+.004+(-.010 if s>0 else 0),z1)]
    o.append(T(lathe(prof,g,48,sharp=20),2600))
    for z,r in ((.15,.13),(.30,.212),(.46,.212),(.61,.125)): o.append(T(lathe([(r-.012,z-.010),(r+.006,z-.010),(r+.006,z+.010),(r-.012,z+.010)],b,40),320))
    for i in range(6): a=i/6*math.tau; o.append(T(path([(math.cos(a)*r,math.sin(a)*r,z) for z,r in ((.15,.135),(.22,.178),(.30,.214),(.38,.219),(.46,.214),(.54,.178),(.61,.13))],.006,b,6),80))
    o.append(T(lathe([(.125,.62),(.12,.635),(.07,.65),(.05,.68),(.02,.70),(.001,.702)],b,28),200)); w=mat('curly_teddy_natural',(.9,.72,.42)); 
    for i in range(1): o.append(T(put(lathe([(.275,.115),(.24,.135),(.18,.145),(.14,.14),(.10,.12)],w,40,ut=3,vt=3)),240))
    return o
@kind
def bicycle():
    bl=mat(None,(.018,.018,.02),0); g=mat(None,(.05,.15,.08),0); st=mat(None,(.24,.245,.255),4); o=[]
    def wheel(y):
        ring=lambda r,n=48:[(0,y+math.cos(i/n*math.tau)*r,.34+math.sin(i/n*math.tau)*r) for i in range(n)]
        o.append(T(path(ring(.322),.0175,bl,8,closed=True),760)); o.append(T(path(ring(.300),.0095,st,6,closed=True),560)); hub=lathe([(.001,-.045),(.012,-.045),(.012,-.02),(.018,-.018),(.018,.018),(.012,.02),(.012,.045),(.001,.045)],st,12); put(hub,0,y,.34,0,0,math.pi/2); o.append(T(hub,160))
        for i in range(28): a=i/28*math.tau; b_=a+(.5 if i%4<2 else -.5); s=.016 if i%2 else -.016; o.append(T(path([(s,y+math.cos(b_)*.017,.34+math.sin(b_)*.017),(0,y+math.cos(a)*.296,.34+math.sin(a)*.296)],.0011,st,3),6))
        A=np.linspace(math.radians(12 if y<0 else -10),math.radians(200 if y<0 else 128),26) if y<0 else np.linspace(math.radians(35),math.radians(200),24)
        A=A if y>0 else np.linspace(math.radians(-20),math.radians(165),26)
        gu=ribbon([(0,y+math.cos(a)*.352,.34+math.sin(a)*.352) for a in A],(1,0,0),bl,.026); o.append(T(gu,220))
    wheel(-.52); wheel(.52); f=lambda P,r=.0145,k=g,s=8:o.append(T(path([(p[2] if len(p)>2 else 0,p[0],p[1]) for p in P],r,k,s),s*2*len(P)))
    f([(-.08,.30),(-.195,.80)]); f([(-.08,.30),(.40,.74)],.017); f([(-.175,.74),(.385,.82)]); f([(.405,.70),(.375,.86)],.018)
    for s in (-1,1): f([(-.52,.34,s*.05),(-.10,.31,s*.03)],.009); f([(-.52,.34,s*.05),(-.178,.74,s*.02)],.0075); f([(.52,.34,s*.05),(.455,.55,s*.045),(.41,.70,s*.03)],.010)
    f([(-.195,.80),(-.215,.89)],.012,st); f([(.375,.86),(.355,.985)],.011,st); o.append(T(path([(s*.28*abs(s)**.0 if 0 else x,y_,z) for x,y_,z in [(-.27,.17,.955),(-.27,.25,.965),(-.24,.33,.985),(-.12,.365,.99),(0,.36,.985),(.12,.365,.99),(.24,.33,.985),(.27,.25,.965),(.27,.17,.955)] for s in (1,)],.0105,st,8),180))
    for s in (-1,1): o.append(T(path([(s*.27,.25,.965),(s*.27,.15,.952)],.016,mat(None,(.03,.02,.018),16),8),40))
    lea=mat('leather_red_02',(.7,.5,.38)); v=[];ff=[];uv=[]; n,mm=22,14
    for i in range(n+1):
        t=i/n; w=.082*(1-t)**.0*(1/(1+math.exp((t-.42)*13)))+.020; w*=min(1,(t+.03)*9)**.5*min(1,(1.03-t)*9)**.5
        for j in range(mm+1): a=(j/mm-.5)*math.pi; v.append((math.sin(a)*w,-.31+t*.27,.89+.022*math.cos(a)**.7-.006*math.sin(t*math.pi)+(.012 if 0 else .014*(1-t)**3)-(.028*abs(math.sin(a))**5)))
    for i in range(n):
        for j in range(mm): a=i*(mm+1)+j; ff.append((a,a+1,a+mm+2,a+mm+1)); uv.append([(i*.05,j*.05),(i*.05,j*.05+.05),(i*.05+.05,j*.05+.05),(i*.05+.05,j*.05)])
    sd=mesh('saddle',v,ff,uv,lea); active(sd); m=sd.modifiers.new('s','SOLIDIFY'); m.thickness=.006; bpy.ops.object.modifier_apply(modifier='s'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(); bpy.ops.object.mode_set(mode='OBJECT'); o.append(T(sd,500))
    cr=lathe([(.001,0),(.088,0),(.09,.002),(.088,.004),(.001,.004)],st,28); o.append(T(put(cr,.042,-.08,.30,0,0,math.pi/2),200)); 
    for s,a in ((1,.6),(-1,.6+math.pi)): e=(-.08+math.cos(a)*.165,.30+math.sin(a)*.165); o.append(T(path([(s*.055,-.08,.30),(s*.062,*e)],.008,st,6),24)); o.append(T(put(plank(.042,.030,.011,bl,bev=.003),s*.115,e[0],e[1]-.011),50))
    f([(-.52,.375,.045),(-.08,.39,.045)],.0035,mat(None,(.05,.045,.04),4),5); f([(-.52,.305,.045),(-.08,.21,.045)],.0035,mat(None,(.05,.045,.04),4),5)
    la=lathe([(.001,-.05),(.030,-.045),(.040,-.01),(.042,.02),(.038,.022),(.001,.018)],st,20); o.append(T(put(la,0,.42,.90,0,-math.pi/2),260))
    for s in (-1,1): f([(-.52,.34,s*.055),(-.60,.72,s*.055)],.004,st,5)
    for x in (-.055,0,.055): f([(-.78,.725,x),(-.26,.725,x)],.004,st,5)
    j=o; [q.data.transform(M(((1,0,.13,-.0026),(0,1,0,0),(0,0,1,0),(0,0,0,1)))) for q in j]; return j
def grain(o,i,across=0,up=2):
    """lay one board of the photograph along a piece of wood: the boards run up the picture, nine side by side"""
    u=o.data.uv_layers[0]; a=R.random()
    for p in o.data.polygons:
        x=up if abs(p.normal[up])<.6 else across
        for l in p.loop_indices: c=o.data.vertices[o.data.loops[l].vertex_index].co; u.data[l].uv=((i%9+.5)/9+(c[x]-(.017 if x==up else 0))*.92,c[1]*.45+a)
    return o
@kind
def barrel():
    """a coopered cask: twenty staves that swell in the middle, six riveted hoops, and a boarded head sunk below the rim"""
    N=20; H_=.92; prof=lambda z:.275+.088*(1-((z-H_/2)/(H_/2))**2)**.9; out=[]; Q=random.Random(12); zs=[H_*i/12 for i in range(13)]; v=[];f=[];uv=[];cs=[]
    for i in range(N):
        a0=(i+.03)/N*math.tau; a1=(i+.97)/N*math.tau; c=.70+.55*Q.random(); k=mat('weathered_planks',(c*1.75,c*1.28,c*.86)); v=[];f=[];uv=[]; dr=Q.uniform(-.0025,.0025); o_=Q.random(); b=i%9
        rows=[(0,-.022)]+[(z,0) for z in zs]+[(H_,-.022),(H_-.05,-.024)]; m=5
        for z,s in rows:
            for j in range(m+1): t=j/m; r=prof(min(H_,max(0,z)))+dr+s-(.0045 if j in(0,m) else 0); a=a0+(a1-a0)*t; v.append((math.cos(a)*r,math.sin(a)*r,z))
        for r in range(len(rows)-1):
            for j in range(m): q=r*(m+1)+j; f.append((q,q+1,q+m+2,q+m+1)); uv.append([((b+.12+.76*x/m)/9,y*.62+o_) for x,y in((j,rows[r][0]),(j+1,rows[r][0]),(j+1,rows[r+1][0]),(j,rows[r+1][0]))])
        out.append(T(mesh('stave',v,f,uv,k),170))
    core=lathe([(prof(z)-.012,z) for z in zs[:-1]],mat(None,(.012,.009,.007),1),20); out.append(T(core,200))
    for z in(.035,.125,.30,.62,.795,.885):
        w=.021; r=lambda y:prof(min(H_,max(0,y)))+.0035; h=lathe([(r(z-w)-.006,z-w),(r(z-w)+.001,z-w),(r(z)+.0022,z),(r(z+w)+.001,z+w),(r(z+w)-.006,z+w)],mat(None,(.115,.098,.088),4),44); out.append(T(h,340)); a=Q.random()*6.283
        for d in(-.05,.05): rv=lathe([(.0075,0),(.006,.003),(.001,.0045)],mat(None,(.13,.11,.10),4),7); put(rv,0,0,0,0,math.pi/2,0); put(rv,0,0,0,math.pi/2,0,0); x=r(z)+.002; put(rv,x*math.cos(a+d),x*math.sin(a+d),z,a+d); out.append(T(rv,28))
    for i in range(6):
        x0=-.262+i*.0875; x1=x0+.085; n=7; v=[];f=[];uv=[]; c=.72+.45*Q.random(); o_=Q.random()
        for j in range(n+1):
            for x in(x0,x1): y=math.sqrt(max(0,.264**2-x*x)); v.append((x,-y+2*y*j/n,H_-.045))
        for j in range(n): q=j*2; f.append((q,q+1,q+3,q+2)); uv.append([((i+.1+.8*s)/9,v[p][1]*.62+o_) for p,s in((q,0),(q+1,1),(q+3,1),(q+2,0))])
        out.append(T(mesh('head',v,f,uv,mat('weathered_planks',(c*1.7,c*1.3,c*.92))),14))
    bung=lathe([(.026,H_-.045),(.026,H_-.036),(.001,H_-.034)],mat('weathered_planks',(.8,.6,.42)),12); put(bung,.13,.02); out.append(T(bung,40)); return out
@kind
def cake():
    """three tiers in royal icing: piped shells round every edge, swags on the sides, silk ribbon, sugar roses, and a couple on top"""
    ic=mat(None,(0.708,0.679,0.609),35); ic2=mat(None,(0.789,0.766,0.708),35); rose=mat(None,(0.725,0.534,0.499),35); leaf=mat(None,(0.302,0.383,0.244),35); silk=mat('linen',(.80,.62,.56)); Q=random.Random(4); out=[]; S=[]
    bd=lathe([(.001,0),(.298,0),(.302,.006),(.302,.019),(.297,.024),(.001,.024)],mat(None,(.52,.53,.55),4),48); out.append(T(bd,400))
    def shell(r,z,n,s):
        for i in range(n):
            a=i/n*math.tau; e=lathe([(.0003,-1),(.9,-.45),(.75,.3),(.0003,1.2)],ic2,6); put(e,0,0,0,0,math.pi/2*.92,0,s); put(e,0,-r,z); put(e,turn=a); S.append(e)
    def bloom(x,y,z,s,tilt=0,turn=0):
        P=[]
        for ring,(n,rr,h) in enumerate([(3,.18,1.0),(5,.42,.82),(6,.72,.50)]):
            for i in range(n):
                a=(i+.5*ring)/n*math.tau; v=[];f=[]
                for u in range(5):
                    for w in range(4): t=(u/4-.5)*1.9/(1+ring*.35); q=w/3; r_=rr*(.45+.55*q)+.12*q*q*ring*.6; v.append((math.cos(a+t)*r_,math.sin(a+t)*r_,h*q*(1-.35*(u/2-1)**2*q)-.05))
                for u in range(4):
                    for w in range(3): k_=u*4+w; f.append((k_,k_+4,k_+5,k_+1))
                P.append(mesh('petal',v,f,[[(.1,.1),(.2,.1),(.2,.2),(.1,.2)]]*len(f),rose))
        for a in(.4,2.6,4.5): v=[(.5*math.cos(a),.5*math.sin(a),0),(.95*math.cos(a-.3),.95*math.sin(a-.3),.05),(1.45*math.cos(a),1.45*math.sin(a),-.02),(.95*math.cos(a+.3),.95*math.sin(a+.3),.05)]; P.append(mesh('leaf',v,[(0,1,2,3)],[[(.1,.1),(.2,.1),(.2,.2),(.1,.2)]],leaf))
        o=join(P); put(o,x,y,z,turn,tilt,0,s); return o
    B=[]
    for r,z,h in((.250,.024,.140),(.182,.164,.128),(.116,.292,.118)):
        o=lathe([(.001,z)]+[(r+.0012*math.sin(q/9*math.pi),z+(h-.012)*q/9) for q in range(10)]+[(r-.004,z+h-.004),(r-.013,z+h),(r-.022,z+h),(r-.034,z+h),(r*.7,z+h),(r*.45,z+h),(r*.2,z+h),(.001,z+h)],ic,96); out.append(T(o,4400)); shell(r-.004,z+h+.001,round(r*400),.0098); shell(r+.003,z+.007,round(r*400),.0105)
        rb=lathe([(r+.001,z+.020),(r+.0026,z+.022),(r+.0026,z+.036),(r+.001,z+.038)],silk,72); out.append(T(rb,560)); n=round(r*36)
        for i in range(n):
            a0=i/n*math.tau; a1=(i+1)/n*math.tau
            for d in(0,.010): S.append(path([(math.cos(a0+(a1-a0)*j/9)*(r+.0025),math.sin(a0+(a1-a0)*j/9)*(r+.0025),z+h-.022-d-.034*(1-(2*j/9-1)**2)) for j in range(10)],.0021,ic2,5))
            S.append(put(lathe([(.0003,-.004),(.004,-.002),(.0045,.001),(.0003,.005)],ic2,7),math.cos(a0)*(r+.003),math.sin(a0)*(r+.003),z+h-.024))
    for a,r,z,s in((-1.3,.215,.176,.021),(-1.08,.222,.172,.016),(-1.52,.224,.172,.015),(1.9,.215,.176,.020),(2.15,.222,.172,.015),(-.5,.148,.302,.018),(-.26,.152,.299,.013),(2.7,.148,.302,.017),(-1.9,.078,.418,.015),(-1.5,.086,.416,.012)): B.append(bloom(math.cos(a)*r,math.sin(a)*r,z,s,0,Q.random()*6))
    out.append(T(join(S),30000)); out.append(T(join(B),4200)); t=.41
    skin=mat(None,(0.58,0.418,0.325),35); blk=mat(None,(0.029,0.029,0.0319),35); hair=mat(None,(0.0928,0.0522,0.029),35); wh=mat(None,(0.812,0.8,0.766),35)
    def fig(x,prof,k,hz): o=[put(lathe(prof,k,14),x,0,t),put(lathe([(.0003,-.0075),(.0052,-.005),(.0066,0),(.005,.005),(.0003,.0078)],skin,12),x,0,t+hz),put(lathe([(.0066,0),(.0072,.003),(.0055,.0072),(.0003,.0092)],hair,12),x,.0012,t+hz)]; return o
    F=fig(-.015,[(.0092,0),(.0092,.034),(.0115,.038),(.0125,.055),(.0118,.066),(.0045,.070),(.0035,.074)],blk,.081)+fig(.015,[(.024,0),(.0225,.006),(.013,.030),(.0078,.043),(.0095,.055),(.0085,.063),(.0038,.067),(.0032,.071)],wh,.078)
    F.append(put(lathe([(.017,.006),(.0145,.040),(.0095,.066),(.0076,.082),(.0003,.0885)],wh,12),.015,.0045,t)); F.append(put(lathe([(.0025,0),(.0045,.012),(.003,.022)],wh,8),-.015,-.0092,t+.042)); F.append(put(lathe([(.0003,-.004),(.005,0),(.0003,.005)],rose,8),.013,-.0105,t+.043))
    out.append(T(join(F),1500)); return out
@kind
def timber():
    """nine sawn boards, three by three, tied in two places so that they'll sit on a shoulder"""
    out=[]
    for i in range(9):
        c=.80+.3*R.random(); L=1.16-R.uniform(0,.10); o=plank(.052,L,.017,mat('weathered_planks',(c*2.9,c*2.35,c*1.65)),scale=1.1,bev=.003,seed=i+3); grain(o,i*2+1); out.append(T(put(o,(i%3-1)*.109+R.uniform(-.004,.004),R.uniform(-.05,.05),(i//3)*.036,R.uniform(-.006,.006)),44))
    for y in (-.55,.62):
        for d in (0,.016): out.append(T(path([(-.166,y+d,.0),(-.168,y+d,.108),(-.150,y+d,.112),(.150,y+d,.112),(.168,y+d,.108),(.166,y+d,.0),(.150,y+d,-.004),(-.150,y+d,-.004)],.006,mat(None,(.42,.35,.24),7),6,8,closed=True),96))
        out.append(T(path([(.02,y,.118),(.05,y+.02,.128),(.03,y+.045,.118),(.0,y+.01,.13),(-.03,y+.05,.116),(-.07,y+.06,.114)],.006,mat(None,(.42,.35,.24),7),6,8),60))
    return out
@kind
def ladder():
    out=[]; k=mat('weathered_planks',(2.3,1.9,1.4))
    for s in (-1,1): o=plank(.017,1.18,.034,k,scale=1.2,bev=.007,seed=5+s); grain(o,3+s); out.append(T(put(o,s*.172,.17,.03),90))
    for i in range(9): out.append(T(path([(-.186,-.90+i*.27,.062),(-.09,-.90+i*.27,.0625),(.09,-.90+i*.27,.0615),(.186,-.90+i*.27,.062)],[.0135,.0165,.0165,.0135],mat('weathered_planks',(2.1,1.72,1.25)),9,1.2),54))
    return out
@kind
def rope():
    """a coil, each turn lying a little differently from the last, with the end left loose"""
    P=[]; n=10*32
    for i in range(n+1): a=i/32*math.tau; t=i/32; up=t<5; h=(t if up else 10-t)*.042; r=(.262 if up else .262-min(1,(t-5)*4)*.046)+.005*math.sin(a*.7+t)+R.uniform(-.0012,.0012); P.append((math.cos(a)*r,math.sin(a)*r*.96,.024+h*(1 if up else .97)+.003*math.sin(a*2+t)))
    k=mat(None,(.44,.37,.25),7); out=[T(path(P,.0225,k,9,5,twist=.5),4600)]
    e=P[0]; out.append(T(path([(e[0]-.03,e[1]+.09,.034),e,(e[0]+.05,e[1]-.09,.024),(e[0]+.08,e[1]-.2,.024),(e[0]+.03,e[1]-.30,.023),(e[0]-.05,e[1]-.35,.023)],.0225,k,9,5,twist=.5),130))
    for a in (.8,3.6): c=(math.cos(a)*.24,math.sin(a)*.23); q=[(c[0]+math.cos(a)*math.cos(b)*.056,c[1]+math.sin(a)*math.cos(b)*.056,.122+math.sin(b)*.124) for b in [i/14*math.tau for i in range(14)]]; out.append(T(path(q,.007,mat(None,(.36,.30,.21),7),6,8,closed=True),160))
    return out
@kind
def bell():
    """bronze gone green in the hollows: mouth, waist, shoulder and the loops it hangs from"""
    k=mat(None,(.20,.235,.155),4); g=mat(None,(.34,.27,.12),4); out=[T(lathe([(.235,.012),(.262,.0),(.272,.004),(.276,.020),(.270,.036),(.246,.074),(.243,.078),(.246,.083),(.226,.120),(.200,.185),(.186,.24),(.1895,.245),(.1895,.251),(.184,.256),(.172,.31),(.163,.355),(.1655,.360),(.1655,.367),(.160,.372),(.150,.400),(.128,.424),(.095,.436),(.045,.442),(.001,.443)],k,56,sharp=70),2600),T(lathe([(.271,.0045),(.274,.012)],g,48),96),T(lathe([(.255,.002),(.225,.075),(.19,.17),(.165,.30),(.145,.38),(.05,.415),(.001,.416)],mat(None,(.05,.055,.04),4),40),500)]
    for a in range(3): t=a/3*math.pi; out.append(T(path([(math.cos(t)*x,math.sin(t)*x,z) for x,z in ((-.075,.432),(-.074,.475),(-.045,.512),(0,.524),(.045,.512),(.074,.475),(.075,.432))],.013,k,9),110))
    out.append(T(path([(0,0,.40),(0,0,.16),(.004,0,.06)],[.012,.012,.014],mat(None,(.10,.09,.08),4),8),40)); out.append(T(put(lathe([(.001,-.04),(.03,-.03),(.042,0),(.03,.03),(.001,.04)],mat(None,(.10,.09,.08),4),14),.004,0,.045),150)); return out
def beast(n,scale,color):
    TEX[n]=f'/home/user/microsoft/microsoft-rocketbox/Assets/Animals/{color[0]}/Textures/{color[1]}_color.tga'; bpy.ops.import_scene.fbx(filepath=f'/home/user/microsoft/microsoft-rocketbox/Assets/Animals/{color[0]}/Export/{color[0]}.fbx'); bpy.context.view_layer.update(); o=[q for q in bpy.data.objects if q.type=='MESH'][0]; active(o); me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_world); [bpy.data.objects.remove(q) for q in list(bpy.data.objects)]; o=link(bpy.data.objects.new(n,me)); me.materials.clear(); me.materials.append(mat(n)); [setattr(p,'material_index',0) for p in me.polygons]; put(o,turn=math.pi,s=scale)
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0005); bpy.ops.object.mode_set(mode='OBJECT'); q=o.modifiers.new('s','SUBSURF'); q.levels=1; bpy.ops.object.modifier_apply(modifier='s'); edge(o,75); lo,hi=box(o); put(o,z=-lo[2]); return o
def cut(o,c,d,name,tris):
    """the body and the head of a beast, so that the head can turn. The neck goes on a little way inside the body, drawn in, so no gap shows"""
    active(o); g=floor(-.002); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.world=bpy.data.worlds.new('w'); sc.world.light_settings.distance=.6; k=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=k; active(o); bpy.ops.object.bake(type='AO',target='VERTEX_COLORS'); bpy.data.objects.remove(g)
    c=V(c); d=V(d).normalized(); r=[]
    for head in (0,1):
        q=copy(o); b=bmesh.new(); b.from_mesh(q.data); bmesh.ops.bisect_plane(b,geom=b.verts[:]+b.edges[:]+b.faces[:],plane_co=c,plane_no=d); f=lambda p:(p-c).dot(d); near=lambda p:p.y>c.y-.25
        bmesh.ops.delete(b,geom=[x for x in b.faces if (f(x.calc_center_median())<-.09 or not near(x.calc_center_median()) if head else f(x.calc_center_median())>0 and near(x.calc_center_median()))],context='FACES')
        if head:
            for v in b.verts:
                t=min(1,max(0,-f(v.co)/.05)); v.co-=v.normal*.022*t
        b.to_mesh(q.data); b.free(); r.append(T(q,tris[head]))
    bpy.data.objects.remove(o); return {'body':[r[0]],'head':[r[1]]}
@kind
def sheep(): return cut(beast('sheep',.98,('Sheep_White_01','sheep_white')),(0,.45,.62),(0,.70,.70),'sheep',(4200,2600))
@kind
def goose(): return cut(beast('goose',1.0,('Bird_Goose_White_01','goose_white')),(0,.17,.40),(0,.25,.97),'goose',(2400,1500))
def out(name,parts,aoscale=1):
    objs=[o for p in parts.values() for o in p]; [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o not in objs]; g=floor(-.002); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=32
    if not sc.world: sc.world=bpy.data.worlds.new('w')
    sc.world.light_settings.distance=.6
    for o in objs:
        o.data.transform(o.matrix_world); o.matrix_world=M(); 
        if 'ao' in o.data.color_attributes: o['ao']=1; continue
        c=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=c
    dark=None; todo=[o for o in objs if not o.get('ao')]
    def dark(o): A=np.empty(len(o.data.vertices)*4); o.data.color_attributes['ao'].data.foreach_get('color',A); return A.reshape(-1,4)[:,0].copy()
    if todo: active(todo[0]); [o.select_set(True) for o in todo]; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    def dark(o): A=np.empty(len(o.data.vertices)*4); o.data.color_attributes['ao'].data.foreach_get('color',A); return A.reshape(-1,4)[:,0].copy()
    odd=[(o,dark(o)) for o in todo]; odd=[(o,a) for o,a in odd if a.mean()<.16]
    if odd:   # some of these are only inside out
        for o,_ in odd: o.data.flip_normals()
        active(odd[0][0]); [o.select_set(True) for o,_ in odd]; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
        for o,a in odd:
            b=dark(o); print('odd',o.name,a.mean().round(3),b.mean().round(3))
            if b.mean()<a.mean()*1.3: o.data.flip_normals(); q=np.ones((len(a),4)); q[:,:3]=a[:,None]; o.data.color_attributes['ao'].data.foreach_set('color',q.reshape(-1))
    for o in todo:   # too few corners to shade by: one shade for the whole of it
        a=dark(o)
        if len(a)<260: q=np.ones((len(a),4)); q[:,:3]=max(.42,min(.85,np.percentile(a,92))); o.data.color_attributes['ao'].data.foreach_set('color',q.reshape(-1))
    idx=[]; blob=b''; tot=0
    for p,L in parts.items():
        for o in L:
            m=o.data; m.calc_loop_triangles(); nl=len(m.loops); nt=len(m.loop_triangles); vi=np.empty(nl,int); m.loops.foreach_get('vertex_index',vi); P=pts(o)[vi]; N=np.empty(nl*3); m.corner_normals.foreach_get('vector',N); N=N.reshape(-1,3); U=np.empty(nl*2); m.uv_layers[0].data.foreach_get('uv',U); U=U.reshape(-1,2); U[:,1]=1-U[:,1]; A=np.empty(len(m.vertices)*4); m.color_attributes['ao'].data.foreach_get('color',A); A=A.reshape(-1,4)[vi,0]; I=np.empty(nt*3,int); m.loop_triangles.foreach_get('loops',I); I=I.reshape(-1,3); mi=np.empty(nt,int); m.loop_triangles.foreach_get('material_index',mi)
            for q,k in enumerate(m.materials):
                s=I[mi==q]
                if not len(s) or k is None: continue
                used,inv=np.unique(s,return_inverse=True); d=np.hstack([P[used],N[used],U[used],A[used,None]]).astype('<f4'); _,first,back=np.unique(np.round(d,5),axis=0,return_index=True,return_inverse=True); d=d[first]; J=back.reshape(-1)[inv.reshape(-1)].astype('<u4'); share=len(s)/nt; idx.append({'part':p,'layer':k['layer'],'m':k['m'],'tint':[round(x,4) for x in k['tint']],'v':len(d),'i':len(J),'tris':max(2,round(o.get('tris',500)*share)),'at':len(blob)}); blob+=d.tobytes()+J.tobytes(); tot+=min(len(s),idx[-1]['tris'])
    F='/home/user/things/raw/'; open(F+name+'.bin','wb').write(blob); json.dump({'pieces':idx,'tex':TEX},open(F+name+'.json','w')); a=np.vstack([pts(o) for o in objs]); print('OK',name,'tris',tot,'lo',a.min(0).round(2),'hi',a.max(0).round(2)); bpy.data.objects.remove(g); return a
def shore(n):
    def f():   # a scanned boulder about its own middle, one across, for the stones along the shore
        o=model(n); lo,hi=box(o); r=2/max(hi[0]-lo[0],hi[1]-lo[1]); put(o,-(lo[0]+hi[0])/2*r,-(lo[1]+hi[1])/2*r,-(lo[2]+(hi[2]-lo[2])*.42)*r,s=r); active(o); w=o.modifiers.new('w','WELD'); w.merge_threshold=.0004; bpy.ops.object.modifier_apply(modifier='w'); bpy.ops.object.shade_smooth(); q=o.modifiers.new('d','DECIMATE'); q.ratio=min(1,8000/len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d'); return [T(o,900)]
    return f
for i,n in enumerate(('namaqualand_boulder_05','namaqualand_boulder_04','boulder_01')): K['shore'+'ABC'[i]]=shore(n)
if __name__=='__main__':
    n=sys.argv[1]; wipe(); bpy.context.scene.world=None; p=K[n](); p=p if isinstance(p,dict) else {'body':p}
    a=out(n,p); 
    if len(sys.argv)>2: sc=bpy.context.scene; sc.world=None; floor(); lo,hi=a.min(0),a.max(0); c=(lo+hi)/2; shot(sys.argv[2],dist=1.9*float(np.linalg.norm(hi-lo))+.1,at=c,az=-.5,el=.5,res=420,samples=16)
