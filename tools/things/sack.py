import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from kit import *
def sack(k,h=.62,rx=.19,ry=.14,neck=.80,p=2.0,seed=1,nu=80,nz=64,frames=45,uvs=3.0,flare=1.6,tie=True,open_=False,tiecol=(.45,.36,.22)):
    """a cloth sack, let down on the ground full of something, tied at the neck"""
    R=random.Random(seed); per=math.pi*(rx+ry); H=h; v=[];g=[];f=[];uv=[]
    P=[(0,0)]; rows=10
    def ring(r,z,neckr=None):
        out=[]
        for i in range(nu):
            a=i/nu*math.tau; ca,sa=math.cos(a),math.sin(a); s=(abs(ca)**3+abs(sa)**3)**(-1/3); out.append((ca*rx*r*s,sa*ry*r*s,z))
        return out
    prof=[(j/rows,0.004) for j in range(1,rows)]+[(1,.004+H*j/nz) for j in range(nz+1)]
    v=[(0,0,.004)]; g=[(0,0,.004)]
    for r,z in prof:
        q=ring(r,z); v+=q; t=(z-.004)/H; c=1
        if t>neck-.28: 
            u=min(1,(t-(neck-.28))/.28); n0=.20; c=1-(1-n0)*u*u*(3-2*u)
        if t>neck: c=.20*(1+(t-neck)/(1-neck)*flare)
        if open_: c=1
        g+=[(x*c*(1+R.uniform(-.02,.02)),y*c*(1+R.uniform(-.02,.02)),z) for x,y,_ in q]
    U=[(0,0)]; 
    for i in range(nu): f.append((0,1+(i+1)%nu,1+i)); uv.append([(0,0),((i+1)/nu*per*uvs,.1*uvs),(i/nu*per*uvs,.1*uvs)])
    for j in range(len(prof)-1):
        a,b=1+j*nu,1+(j+1)*nu; da=sum(math.hypot((prof[k_+1][0]-prof[k_][0])*rx,prof[k_+1][1]-prof[k_][1]) for k_ in range(j)); db=da+math.hypot((prof[j+1][0]-prof[j][0])*rx,prof[j+1][1]-prof[j][1])
        for i in range(nu): f.append((a+i,a+(i+1)%nu,b+(i+1)%nu,b+i)); uv.append([(i/nu*per*uvs,da*uvs),((i+1)/nu*per*uvs,da*uvs),((i+1)/nu*per*uvs,db*uvs),(i/nu*per*uvs,db*uvs)])
    o=mesh('sack',v,f,uv,k); o.shape_key_add(name='Basis'); kb=o.shape_key_add(name='go'); 
    for i,q in enumerate(g): kb.data[i].co=q
    kb.value=1; pg=o.vertex_groups.new(name='pin'); rowz=[(j,(z-.004)/H) for j,(r,z) in enumerate(prof)]
    if not open_:
        for j,t in rowz:
            if abs(t-neck)<.022 and j>=rows: pg.add(list(range(1+j*nu,1+(j+1)*nu)),1,'REPLACE')
    # let the neck sink as the sack settles
    q=cloth(o,frames,pressure=p,pin='pin' if not open_ else None,rest='Basis',mass=.25,bend=.02,tension=12,q=7)
    if tie and not open_:
        z=.004+H*neck; x=pts(q); ringv=x[1+(rows-1+round(neck*nz))*nu:][:nu]; c=ringv.mean(0); r=np.abs(ringv-c).max(0)
        t=path([(c[0]+math.cos(a*math.tau/20)*(r[0]+.004),c[1]+math.sin(a*math.tau/20)*(r[1]+.004),c[2]+(a/20-1)*.012) for a in range(41)],.0045,mat(None,tiecol,7),6); q=join([q,t])
    return q
if __name__=='__main__':
    import time; t=time.time(); wipe(); floor(); a=sack(mat('hessian_230',(.9,.8,.62)),p=float(sys.argv[2]),seed=1); print('T',time.time()-t,box(a)); shot(sys.argv[1])
