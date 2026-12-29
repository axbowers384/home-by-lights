"""pictures of painted, rusting steel for the ships, mixed from Poly Haven photographs of rust and old paint, and of netting.   python paint.py"""
import numpy as np, sys, math
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
SCANS=__import__('os').environ.get('SCANS','scans').rstrip('/')+'/'; PH=SCANS+'tex/'; T='tex/'; S=1024
def load(n,s=S,rot=0): i=Image.open(f'{PH}{n}-c.jpg').convert('RGB').resize((s,s),Image.LANCZOS); return np.asarray(i.rotate(rot),float)/255
def noise(h,w,s,seed): g=nd.gaussian_filter(np.random.default_rng(seed).standard_normal((h,w)),s,mode='wrap'); return g/g.std()
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def save(n,c,h,r):
    Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).save(f'{T}{n}.png'); gy,gx=np.gradient(h); d=np.dstack([-gx,gy,np.ones_like(gx)]); d/=np.linalg.norm(d,axis=2,keepdims=True)
    Image.fromarray(((d*.5+.5)*255).astype('uint8')).save(f'{T}{n}-n.png'); Image.fromarray((np.clip(r,0,1)*255).astype('uint8')).save(f'{T}{n}-r.png')
rust=load('rusty_metal_02'); rust2=load('rusty_painted_metal',S); lum=lambda c:c.mean(2)
def drips(seeds,seed,wide=(1.2,5,1),long=(60,420)):
    """rust that has run down from these places: x, y, strength"""
    R=np.random.default_rng(seed); m=np.zeros((S,S)); yy=np.arange(S)
    wob=nd.gaussian_filter1d(R.standard_normal((S,S)),30,axis=0); wob/=wob.std()
    for x,y,k in seeds:
        for _ in range(int((2+4*k)*max(1,wide[2] if len(wide)>2 else 1)**.6)):
            w=R.uniform(*wide[:2])*(.5+k); L=R.uniform(*long)*(.4+k); x0=x+R.normal(0,6*(.5+k)); a=k*R.uniform(.35,1)
            for j in range(max(0,int(y)),min(S,int(y+L))):
                q=(j-y)/L; ww=w*(1-.55*q)+.4; cx=x0+wob[j,int(x0)%S]*1.1; lo=int(cx-ww*3); xs=np.arange(lo,lo+int(ww*6)+2); m[j,xs%S]=np.maximum(m[j,xs%S],a*(1-q)**.7*min(1,(j-y)/14+.15)*np.exp(-((xs-cx)/ww)**2))
    return m
def steel(n,base,seams,ribs,seeds,seed,spots=.9,wide=1,gloss=.72,extra=None):
    yy,xx=np.mgrid[:S,:S]; c=np.ones((S,S,3))*np.array(base) if np.ndim(base)==1 else base.copy(); h=np.zeros((S,S)); r=np.full((S,S),gloss)
    blot=noise(S,S,(70,20),seed)*.5+noise(S,S,(14,9/wide),seed+1)*.3+noise(S,S,(120,max(1,2.2/wide)),seed+2)*.45; c*=(1+.045*blot)[...,None]                       # sun, salt and old washing down
    chalk=sm(.6,2.4,noise(S,S,(90,max(1.2,5/wide)),seed+3)); c=c*(1-.18*chalk[...,None])+.18*chalk[...,None]*np.array([.55,.57,.57]); r+=.18*chalk
    for q,wd in ribs: h+=0
    if ribs: 
        per,am=ribs[0]; h+=am*np.abs(np.sin(xx/S*math.pi*per))**.6*(1+.4*noise(S,S,(200,60),seed+9)*.5)*(.6+.4*np.sin(yy/S*math.pi*5)**2)
    line=np.zeros((S,S))
    for ax,p in seams:
        v=(yy if ax=='y' else xx)-p*S; line=np.maximum(line,np.exp(-(v/1.6)**2))
    h+=line*1.2; c*=(1-.14*line)[...,None]; 
    m=drips(seeds,seed,(max(.5,1.2/wide),max(1.1,5/wide),wide)); sp=sm(spots*2.2,spots*2.2+.9,noise(S,S,(7,max(.7,7/wide)),seed+5)*.6+noise(S,S,(2.4,max(.6,2.4/wide)),seed+6)*.75+.8*line*noise(S,S,(20,20/wide),seed+7)+.9*m); edge=nd.gaussian_filter(sp,(5,4/wide))
    stain=np.clip(m*.85+edge*.5,0,.95)[...,None]; c=c*(1-stain)+stain*(c*.4+np.array([.30,.155,.075])*.75); g=sp[...,None]; c=c*(1-g)+g*rust*np.array([.62,.50,.46]); h+=sp*(1.3+lum(rust)*3)-edge*.5; r=r*(1-sp)+sp*.9+.25*stain[...,0]*(1-sp)
    if extra: c,h,r=extra(c,h,r,xx,yy)
    save(n,c,h,r)
def boot(z0,z1,red,seed,top):
    """bottom paint up to the waterline and what grows there. z0, z1: how far the picture reaches, in metres"""
    row=lambda z:S*(1-(z-z0)/(z1-z0))
    def f(c,h,r,xx,yy):
        w=noise(S,S,(6,26),seed)*2.4; k=sm(-1.5,1.5,yy-row(top)); b=np.array(red)*(1+.10*noise(S,S,(40,12),seed+1))[...,None]*(1+.06*noise(S,S,3,seed+2))[...,None]; c=c*(1-k[...,None])+k[...,None]*b
        g=np.exp(-((yy-row(.02)+w*3)/(S*.022*2.2/(z1-z0)*2.2))**2)*np.clip(.75+.3*noise(S,S,(5,2),seed+3),0,1); c=c*(1-.8*g[...,None])+.8*g[...,None]*np.array([.11,.14,.07]); s=np.exp(-((yy-row(top*1.0)+w)/5)**2)*.5; c*=(1-.4*s)[...,None]; return c,h+g*1.5,np.clip(r+.35*g+.15*k,0,1)
    return f
def ports(P,rad,nxt):
    """portholes: x and y in the picture; the picture is stretched, so rad has two numbers"""
    def f(c,h,r,xx,yy):
        if nxt: c,h,r=nxt(c,h,r,xx,yy)
        for x,y in P:
            d=np.hypot((xx-x*S)/rad[0],(yy-y*S)/rad[1]); ring=sm(1.45,1.3,d)*sm(.95,1.05,d); hole=sm(1.02,.92,d)[...,None]; c=c*(1-ring[...,None]*.5)+ring[...,None]*.5*np.array([.45,.44,.40]); c=c*(1-hole)+hole*np.array([.025,.03,.035]); h=h+ring*3; r=r*(1-hole[...,0])+hole[...,0]*.06
        return c,h,r
    return f
A=set(sys.argv[1:]); R=np.random.default_rng(11); go=lambda n:not A or n in A
rs=lambda n,ya,yb,ka,kb,s:[(q[0]*S,(ya+(yb-ya)*q[1])*S,ka+(kb-ka)*q[2]**2) for q in np.random.default_rng(s).random((n,3))]
if go('shippaint'): steel('shippaint',(.80,.80,.77),[('y',.5),('x',.25)],[(4,1.5)],rs(9,0,.8,.08,.6,1),21,spots=1.12,gloss=.52)
if go('hull_fisher'): z=(-.9,3.3); steel('hull_fisher',(.07,.145,.225),[('y',.42),('y',.63)],[(26,1.1)],[(x*S,.40*S,.9) for x in (.18,.27,.36,.45,.54,.63)]+rs(26,.05,.5,.1,.7,3),31,spots=.80,wide=3.4,gloss=.66,extra=boot(*z,(.34,.12,.09),5,.18))
if go('hull_ferry'): z=(-1.8,5.6); steel('hull_ferry',(.085,.09,.10),[('y',.30),('y',.47),('y',.62)]+[('x',i/9+.03) for i in range(9)],[(46,1.0)],[(.86*S,.24*S,1),(.865*S,.25*S,1)]+rs(30,.15,.55,.1,.8,4),41,spots=.90,wide=6,gloss=.70,extra=ports([(.14+i*.036,.475) for i in range(19)],(4.6,20),boot(*z,(.34,.11,.085),6,.35)))
if go('hull_coaster'): z=(-2.4,5.4); steel('hull_coaster',(.075,.18,.14),[('y',.36),('y',.52),('y',.66)]+[('x',i/11+.05) for i in range(11)],[(58,1.5)],[(.9*S,.2*S,1),(.905*S,.22*S,1)]+[((.18+i*.075)*S,.36*S,.85) for i in range(9)]+rs(60,.1,.6,.1,1,5),51,spots=.76,wide=7,gloss=.74,extra=ports([(.06+i*.03,.45) for i in range(5)],(3.8,19),boot(*z,(.33,.125,.09),7,.75)))
if go('net'):
    im=Image.new('RGB',(S,S),(10,16,12)); d=ImageDraw.Draw(im); hh=Image.new('L',(S,S),0); e=ImageDraw.Draw(hh); R=np.random.default_rng(8)
    for layer in range(5):
        k=.35+.16*layer; ang=R.uniform(0,6.28); fx,fy=noise(S,S,60,60+layer)*34,noise(S,S,60,70+layer)*34; ca,sa=math.cos(ang),math.sin(ang)
        for fam in (0,1):
            for i in range(-S//22,2*S//22):
                P=[]
                for t in range(-S//2,int(S*1.5),12):
                    a,b=(t,i*22+t*.55) if fam==0 else (t,i*22-t*.55); x=(a-S/2)*ca-(b-S/2)*sa+S/2; y=(a-S/2)*sa+(b-S/2)*ca+S/2; 
                    xi,yi=int(x)%S,int(y)%S; P.append((x+fx[yi,xi],y+fy[yi,xi]))
                if R.random()<.5+.1*layer: c=tuple(int(v*k*R.uniform(.7,1.2)) for v in (60,120,100)); d.line(P,fill=c,width=3); e.line(P,fill=int(60+38*layer),width=3)
    c=np.asarray(im.filter(ImageFilter.GaussianBlur(.6)),float)/255; h=np.asarray(hh.filter(ImageFilter.GaussianBlur(1)),float)/255; save('net',c,h*3,np.full((S,S),.85))
def bleach(n,f):
    """a scan's own picture with the red taken out of its paint, so that it can be any colour. Rust, weed and iron stay as they are"""
    import colorsys; D=f'{SCANS}m/{f}/textures/{f}_'; g=lambda s,m='RGB':np.asarray(Image.open(f'{D}{s}_1k.jpg').convert(m).resize((S,S),Image.LANCZOS),float)/255
    c=g('diff'); mx,mn=c.max(2),c.min(2); sat=(mx-mn)/np.maximum(mx,.02); red=c[...,0]-c[...,1]*1.0; k=nd.gaussian_filter(sm(.10,.20,red)*sm(.18,.36,sat)*sm(.34,.46,mx),1.2)[...,None]; v=mx[...,None]; med=np.median(mx[k[...,0]>.5]); new=np.clip(v/med*.80,0,.97)*np.ones(3)
    o=c*(1-k)+new*k; Image.fromarray((o*255).astype('uint8')).save(f'{T}{n}.png'); Image.fromarray((g('nor_gl')*255).astype('uint8')).save(f'{T}{n}-n.png'); a=g('arm'); Image.fromarray((np.clip(a[...,1],.45,1)*255).astype('uint8')).save(f'{T}{n}-r.png')
if go('buoy'): bleach('buoy','ocean_buoy')
if go('marker'): bleach('marker','lateral_sea_marker')
