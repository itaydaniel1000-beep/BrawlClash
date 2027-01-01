import sys,time;sys.path.insert(0,'.')
from scene import *;import robot as rb
layer,q=sys.argv[1],float(sys.argv[2]);smp=int(sys.argv[3]);t0=time.time()
s=setup(int(W*q),int(H*q),smp,dof=layer!='titan',fstop=2.2 if layer=='hero' else 4.,focus=4.6);M=materials();rb.bake(M);I3=np.eye(3)
from scipy.spatial import ConvexHull
def chunk(c,r,m,seed,flat=1.):
    g=np.random.default_rng(seed);p=g.normal(0,1,(16,3));p=nrm(p)*g.uniform(.6,1,(16,1))*r*V(1,g.uniform(.6,1),flat*g.uniform(.5,1));p=p@rot('x',g.uniform(0,360))@rot('z',g.uniform(0,360)) if flat==1 else p
    h=ConvexHull(p);o=mesh('chunk',p+V(*c),h.simplices,m,smooth=False);b=o.modifiers.new('b','BEVEL');b.width=r*.06;b.segments=2;return o
def burst(c,d,n,sp,L,spread,mat_=None,rad=.0016):
    d=nrm(V(*d)+rng.normal(0,spread,(n,3)));p=V(*c)+d*(rng.random((n,1))**1.6*sp);strands('spark',p,d,L*rng.uniform(.3,1.6,n),mat_ or M['spark'],rad=rad,n=5,droop=(0,0,-.35),jit=.03)
if layer=='hero':
    import boris,cat,duck
    boris.build(M,None)
    duck.build(M,Xf((-2.10,4.75,1.90),rot('z',26)@rot('x',22),1.14))
    cx=Xf((2.20,4.62,.34),rot('z',-10)@rot('y',-4),1.12);cat.build(M,cx)
    # victim under the beak
    rb.robot(Xf((-1.72,4.02,.0),rot('z',-14),.765),[((.75,-.1,.25),(.35,-.25,1)),((-.8,-.1,-.1),(-.5,-.35,.9))],[((.25,-.5,-1),(.05,.45,-1)),((-.3,-.1,-1),(-.1,.4,-1))],pitch=6,roll=5,yawh=8,pitchh=10)
    hit=V(-1.70,3.92,1.63);burst(hit,(.1,-.1,.1),80,.75,.07,.9);burst(hit,(0,-.1,.2),40,.22,.05,1.2)
    for i in range(16): d=nrm(rng.normal(0,1,3)+V(0,-.3,0));d[2]=-abs(d[2])*.6;chunk(hit+d*rng.uniform(.14,.6),rng.uniform(.015,.045),M['steel' if i%2 else 'armor'],50+i)
    # robot destroyed by the punch
    F=V(.84,3.16,1.50)
    rb.put('head',V(0,0,0),I3,1,Xf((1.36,3.10,1.96),rot('y',38)@rot('x',-14)@rot('z',-20),.92))
    rb.put('lo',V(0,0,0),I3,1,Xf((.16,2.95,1.02),rot('y',-62)@rot('x',30),.95));rb.put('hand',V(0,0,-.43),I3,1.1,Xf((.16,2.95,1.02),rot('y',-62)@rot('x',30),.95))
    burst(F+V(0,0,0),(.3,-.1,.0),170,1.15,.10,.9);burst(F,(.2,0,.0),60,.55,.06,1.3)
    for i in range(70):
        d=nrm(rng.normal(0,1,3)*V(1.2,.7,1)+V(0,-.35,.1));p=F+d*(.36+rng.random()**1.3*.95)
        if p[1]<2.3 or p[0]/p[1]<.17: continue
        chunk(p,rng.uniform(.012,.055),M[('steel','armor','dark')[i%3]],100+i,.45 if i%2 else 1)
    # wreck the cat stands on, rubble
    rb.put('chest',V(0,0,0),I3,1,Xf((2.22,4.62,.16),rot('z',70)@rot('x',84),1.05));rb.put('up',V(0,0,0),I3,1,Xf((1.62,4.25,.10),rot('z',30)@rot('y',88),1))
    for i in range(60):
        x=rng.uniform(-2.9,3.1);y=rng.uniform(3.9,7.5);r=rng.uniform(.02,.10)*(1+(rng.random()<.12)*1.0);chunk((x,y,r*.35),r,M['rock'] if i%4 else M['armor'],300+i)
    for a in np.linspace(0,6.28,15)[:-1]: chunk((.60+.52*np.cos(a),4.78+.46*np.sin(a),.02),rng.uniform(.07,.13),M['rock'],500+int(a*50),.5)
    p=np.stack([rng.uniform(-3,3,130),rng.uniform(3,7,130),rng.uniform(.3,3.4,130)],1);strands('ember',p,nrm(rng.normal(0,1,(130,3))),.012,M['spark'],rad=.0022,n=3)
    lamp('POINT',tuple(F+V(.1,-.35,.25)),(0,0,0),(1,.5,.16),22);lamp('POINT',tuple(hit+V(.1,-.3,.25)),(0,0,0),(1,.5,.16),7)
if layer=='mid':
    k=0
    for r,y in enumerate((9.5,12.5,16,20,25,31,38)):
        for ln in(-4.6,-2.8,-1.0,.8,2.6,4.4):
            x=.16*y+ln*.95+rng.uniform(-.3,.3)+(r%2)*.7;yy=y+rng.uniform(-.8,.8);f=1 if (k:=k+1)%2 else -1;a=rng.uniform(.5,.9)
            L=((.05,-a,-1),(0,.35,-1));B_=((-.05,a*.5,-1),(0,.9,-1));g1=((.35,-.5*f,-1),(.0,-1,-.1+.5*rng.random()));g2=((-.35,.4*f,-1),(.1,-.9,-.5))
            rb.robot(Xf((x,yy,0),rot('z',np.degrees(np.arctan2(x,yy))*-.7),1.0),[g1,g2],[L,B_] if f>0 else [B_,L],pitch=8,hip=.93)
if layer in('hero','mid'): ground()
if layer=='titan':
    X=Xf((20.5,100,-31),rot('z',-9),36)
    rb.robot(X,[((.62,-.25,.25),(.12,-.45,1)),((-.9,-.3,.2),(-.3,-.5,.95))],[None,None],pitch=10,pitchh=2,hs=1.3)
    lamp('AREA',(-30,20,60),(20,100,30),(1,.55,.3),90000,30)
lights();out=f'{__import__("os").getcwd()}/L_{layer}.exr';print('built',layer,time.time()-t0,flush=True);render(out);print(layer,time.time()-t0)
