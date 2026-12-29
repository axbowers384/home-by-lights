"""pictures drawn here rather than photographed: a mackerel, a biscuit tin, a barometer, a bottle's label, brown paper and mattress ticking"""
import numpy as np, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
R=np.random.default_rng(4); T='tex/'; PH=__import__('os').environ.get('SCANS','scans')
def noise(h,w,s,seed=0,wrap=True): r=np.random.default_rng(seed).standard_normal((h,w)); g=nd.gaussian_filter(r,s,mode='wrap'); return g/g.std()
S=1024
def save(n,c,nn=None,r=None):
    Image.fromarray((np.clip(c,0,1)*255).astype('uint8')).save(f'{T}{n}.png')
    if nn is not None: gy,gx=np.gradient(nn); d=np.dstack([-gx,gy,np.ones_like(gx)]); d/=np.linalg.norm(d,axis=2,keepdims=True); Image.fromarray(((d*.5+.5)*255).astype('uint8')).save(f'{T}{n}-n.png')
    if r is not None: Image.fromarray((np.clip(r,0,1)*255).astype('uint8')).save(f'{T}{n}-r.png')
# brown paper: fibres and folds
fib=noise(S,S,(1,5),1)*.5+noise(S,S,(5,1),2)*.5; crea=np.zeros((S,S))
P=R.random((60,2))*S; yy,xx=np.mgrid[:S,:S]; d=np.full((S,S,2),1e9)
for p in P:
    dx=np.abs(xx-p[0]);dy=np.abs(yy-p[1]); dx=np.minimum(dx,S-dx);dy=np.minimum(dy,S-dy); q=np.hypot(dx,dy); m=q<d[...,0]; d[...,1]=np.where(m,d[...,0],np.minimum(d[...,1],q)); d[...,0]=np.where(m,q,d[...,0])
ridge=np.exp(-(d[...,1]-d[...,0])/5); h=ridge*1.3+noise(S,S,18,3)*1.6+noise(S,S,60,5)*6
c=np.array([.70,.52,.35])[None,None]*(1+.045*fib+.03*noise(S,S,40,6)-.035*ridge)[...,None]; save('paper',c,h*.5,np.full((S,S),.78)+.05*fib)
# ticking: linen with woven stripes
L=np.asarray(Image.open(PH+'/tex/rough_linen-c.jpg').convert('RGB').resize((S,S)),float)/255; g=L.mean(2); g=g/g.mean(); x=np.arange(S)/S*4%1
s=((np.abs(x-.5)<.10)|(np.abs(x-.29)<.018)|(np.abs(x-.71)<.018))[None,:].repeat(S,0).astype(float); s=nd.gaussian_filter(s,1); c=(np.array([.80,.76,.66])*(1-s[...,None])+np.array([.20,.27,.40])*s[...,None])*(g**1.6)[...,None]; c*=(1-.05*np.clip(noise(S,S,60,8),-1,2))[...,None]; save('ticking',c)
for t in 'nr': Image.open(fPH+'/tex/rough_linen-{t}.jpg').convert('RGB').resize((S,S)).save(f'{T}ticking-{t}.png')
# the sheet of odds and ends
A=np.ones((S,S,3))*.5; H=np.zeros((S,S)); Q=np.full((S,S),.35); W,HH=1024,320
u=np.linspace(0,1,W)[None,:].repeat(HH,0); v=np.linspace(0,1,HH)[:,None].repeat(W,1)   # v=0 the back, 1 the belly
n1=noise(HH,W,4,9); n2=noise(HH,W,14,10); back=np.array([.10,.24,.27]); side=np.array([.55,.62,.66]); bel=np.array([.86,.86,.84]); k=1/(1+np.exp((v-.42+.02*n2)*26)); f=side*(1-np.clip((v-.45)/.4,0,1)[...,None])+bel*np.clip((v-.45)/.4,0,1)[...,None]; f=f*(1+.10*np.sin(u*9+v*5))[...,None]*np.array([1+0*u,1+0*u,1+0*u]).transpose(1,2,0); f+=np.dstack([.05*np.sin(u*14+v*9),0*u,.04*np.cos(u*11-v*6)])
bars=np.sin(u*105+3.2*np.sin(v*15+u*7)+.9*n2)>.25; b=nd.gaussian_filter((bars&(v<.46+.03*n1)).astype(float),1.6)*np.clip((u-.16)/.05,0,1); f=f*(1-k[...,None])+back*k[...,None]*(1+.12*n1[...,None]); f=f*(1-.82*b[...,None]); scale=np.sin(u*W*.55+np.pi*(np.floor(v*HH/5)%2))*np.sin(v*HH*.62); f*=(1+.05*scale)[...,None]
head=np.clip((.17-u)/.02,0,1)*(1/(1+np.exp((u-.165-.05*np.sin(v*3.1))*140))); f=f*(1-.18*head[...,None]); gill=np.exp(-((u-.17-.045*np.sin(v*3.1))/.006)**2)*(v>.12); f*=(1-.55*gill)[...,None]; r=np.hypot((u-.062)*W,(v-.40)*HH); f=np.where((r<26)[...,None],np.array([.78,.70,.42]),f); f=np.where((r<17)[...,None],np.array([.02,.02,.025]),f); f=np.where((np.hypot((u-.062)*W+5,(v-.40)*HH+6)<4)[...,None],.9,f); f*=(1-.7*np.exp(-((v-.60-(u*1.2))/.012)**2)*(u<.05))[...,None]; A[:HH]=f; Q[:HH]=.22+.06*n1; H[:HH]=scale*.35-gill*3
F=lambda s,b=0: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf' if b else '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',s)
im=Image.fromarray((np.clip(A,0,1)*255).astype('uint8')); D=ImageDraw.Draw(im)
def mid(x,y,t,f,c): w=D.textlength(t,font=f); D.text((x-w/2,y),t,font=f,fill=c)
# tin, wrapped twice round: a dark red band with cream lettering
y0=320; D.rectangle([0,y0,S,y0+255],fill=(112,22,20)); D.rectangle([0,y0+8,S,y0+14],fill=(196,160,84)); D.rectangle([0,y0+241,S,y0+247],fill=(196,160,84))
for o in (0,512):
    D.ellipse([o+96,y0+34,o+416,y0+222],fill=(226,212,178),outline=(196,160,84),width=6); D.ellipse([o+108,y0+44,o+404,y0+212],outline=(112,22,20),width=2); mid(o+256,y0+68,'ISLAND',F(38,1),(96,18,18)); mid(o+256,y0+112,'SHORTBREAD',F(33,1),(96,18,18)); mid(o+256,y0+160,'ALL BUTTER',F(20),(60,44,30))
    for k_ in range(9): a=k_/9*math.tau; D.ellipse([o+512-30+math.cos(a)*26-9 if o==0 else o-512+0,0,0,0] if 0 else [0,0,0,0])
    for cx in (o+34,o+478):
        for k_ in range(6): a=k_/6*math.tau; X,Y=cx+math.cos(a)*17,y0+128+math.sin(a)*17; D.ellipse([X-9,Y-9,X+9,Y+9],fill=(196,160,84))
        D.ellipse([cx-7,y0+121,cx+7,y0+135],fill=(226,212,178))
# barometer
cx,cy,r=224,800,216; D.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(232,224,200)); D.ellipse([cx-r+8,cy-r+8,cx+r-8,cy+r-8],outline=(40,34,28),width=2)
for i in range(61): a=math.radians(-225+i*4.5); a0=r-14; l=26 if i%10==0 else 18 if i%5==0 else 11; D.line([cx+math.cos(a)*a0,cy+math.sin(a)*a0,cx+math.cos(a)*(a0-l),cy+math.sin(a)*(a0-l)],fill=(30,26,22),width=3 if i%10==0 else 1)
for i in range(7): a=math.radians(-225+i*45); mid(cx+math.cos(a)*(r-58),cy+math.sin(a)*(r-58)-13,str(28+i/2).replace('.0',''),F(20),(30,26,22))
for t,a in (('STORMY',-205),('RAIN',-150),('CHANGE',-90),('FAIR',-30),('DRY',25)):
    q=Image.new('L',(150,30)); ImageDraw.Draw(q).text((75-ImageDraw.Draw(q).textlength(t,font=F(20,1))/2,2),t,font=F(20,1),fill=255); q=q.rotate(-(a+90),expand=True,resample=3); im.paste((40,30,24),(int(cx+math.cos(math.radians(a))*(r-96)-q.width/2),int(cy+math.sin(math.radians(a))*(r-96)-q.height/2)),q)
def needle(a,l,c,w): a=math.radians(a); X,Y=math.cos(a),math.sin(a); D.polygon([(cx+X*l,cy+Y*l),(cx-Y*w,cy+X*w),(cx-X*50,cy-Y*50),(cx+Y*w,cy-X*w)],fill=c)
needle(-128,165,(24,30,48),7); needle(-100,150,(160,120,50),4); D.ellipse([cx-13,cy-13,cx+13,cy+13],fill=(170,130,60))
# labels
D.rectangle([464,592,1016,800],fill=(224,212,180)); D.rectangle([474,602,1006,790],outline=(90,60,30),width=4); mid(740,618,'FINE OLD',F(34),(60,34,20)); mid(740,664,'SHERRY',F(60,1),(110,30,22)); mid(740,742,'PRODUCE OF SPAIN',F(26),(60,34,20))
D.rectangle([464,808,1016,1016],fill=(236,230,214)); D.rectangle([476,820,1004,1004],outline=(50,60,90),width=3)
for j,w in enumerate((180,300,240)): D.line([540,868+j*46,540+w,864+j*46],fill=(40,46,80),width=4)
a=np.asarray(im,float)/255; dirt=noise(S,S,30,20); fine=noise(S,S,1.2,21); a=a*(1-.05*np.clip(dirt,0,2)-.015*fine)[...,None]; wear=(noise(S,S,2.2,22)+.9*noise(S,S,16,23)>3.0); wear[:320]=0; wear[592:]=0; a=np.where(wear[...,None],np.array([.36,.33,.30]),a); Q[320:576]=np.where(wear[320:576],.5,.28); Q[576:]=.7; save('drawn',a,H*.6,Q)
# plain linen: the same weave without its colour
save('linen',np.array([.86,.83,.76])[None,None]*(np.clip(g,0,1.12)**1.3)[...,None])
for t in 'nr': Image.open(fPH+'/tex/rough_linen-{t}.jpg').convert('RGB').resize((S,S)).save(f'{T}linen-{t}.png')
