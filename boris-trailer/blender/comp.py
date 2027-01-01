import sys;sys.path.insert(0,'.')
from cam import *;import bpy
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as gf,zoom
q=float(sys.argv[1]);w,h=int(W*q),int(H*q);G=np.random.default_rng(1)
def blur(a,s): return np.stack([gf(a[...,i],s) for i in range(a.shape[-1])],-1)
def ld(n):
    im=bpy.data.images.load(f'{__import__("os").getcwd()}/L_{n}.exr');a=np.empty(im.size[0]*im.size[1]*4,np.float32);im.pixels.foreach_get(a);a=a.reshape(im.size[1],im.size[0],4)[::-1];return a[...,:3],a[...,3:]
def fbm(sc,seed):
    g=np.random.default_rng(seed);o=np.zeros((h,w));
    for i in range(6):
        n=int(sc*2**i)+2;m=g.random((n,int(n*16/9)+2));z=zoom(m,(h/(m.shape[0]-1)+.01,w/(m.shape[1]-1)+.01),order=3 if i<4 else 1)[:h,:w];o+=z*.5**i
    o-=o.min();return (o/o.max())[...,None]
hdr=load_hdr('hdri/s_8k.hdr');B=bg(np.minimum(hdr,60),.605,w,h);yy,xx=np.mgrid[0:h,0:w]/h;yy=yy[...,None];xx=xx[...,None]
lum=B.mean(-1,keepdims=True)
# sky = bright region connected to the top of the street gap, limited by a hand-drawn roofline
im=Image.new('L',(w,h));R=np.array([(600,0),(640,330),(900,520),(1080,620),(1340,620),(1600,520),(1600,345),(1578,333),(1586,150),(1640,35),(1720,0)])
ImageDraw.Draw(im).polygon([tuple(p*q) for p in R],fill=255);poly=np.array(im)[...,None]/255.
sky=np.clip((lum-.55)/.35,0,1)*poly;np.save('sky.npy',sky);sky=blur(sky,.8*q)
# sunset grade of the plate
f=np.clip(1-yy/.66,0,1)
skyc=np.array([2.3,.85,.27])*(1-f)+np.array([.20,.32,.52])*f
cl=np.clip(lum/2.2,0,1.2);S=skyc*(.35+.85*cl)
land=B*np.array([.92,.66,.52])*1.55
P=land*(1-sky)+S*sky
T,ta=ld('titan');hz=np.clip((yy-.24)/.42,0,1)**1.2*.66+.13;hc=np.array([1.5,.62,.24])*.8
T=T*.62*(1-hz)+hc*hz*ta
e=(T[...,:1]>.9)*(T[...,2:]<.6*T[...,:1]);ta2=ta*np.clip(sky*1.15,0,1)
P=P*(1-ta2)+T*np.clip(sky*1.15,0,1)
tg=blur(np.maximum(ld('titan')[0]-1.0,0)*np.array([1,.5,.25])*np.clip(sky*1.2,0,1),1) # emblem glow
P+=blur(tg,10*q)*.45+blur(tg,45*q)*.45
# haze at street level, sun bloom, smoke
hx=1200/1080;sun=np.exp(-(((xx-hx)/.55)**2+((yy-.60)/.20)**2));n1=fbm(3,4);n2=fbm(5,9)
k=np.clip(sun*.62*(.55+.9*n1),0,.85);P=P*(1-k)+np.array([1.15,.47,.17])*.95*k
Mi,ma=ld('mid');k2=np.clip(.16+sun*.50*(.5+n2),0,.75);P=P*(1-ma)+(Mi*(1-k2)+np.array([1.1,.44,.16])*.85*k2*ma)
sm=np.clip((n2-.45)*2.2,0,1)*np.exp(-((yy-.70)/.13)**2)*.42;P=P*(1-sm)+np.array([.50,.26,.15])*sm
g=np.exp(-((xx-.89)/.75)**2);P*=(1-.30*np.exp(-((yy-1.0)/.25)**2))
He,a=ld('hero');P=P*(1-a)+He
# foreground dust from the impacts
fd=np.clip((n1-.42)*1.9,0,1)*np.exp(-((yy-1.02)/.16)**2)*.55;P=P*(1-fd)+np.array([.42,.25,.16])*fd
# lens: bloom, anamorphic streak, god rays, vignette, grain
br=np.clip(P-1.5,0,12);P+=blur(br,3*q)*.22+blur(br,14*q)*.16+blur(br,60*q)*.16
P+=np.stack([gf(br[...,i],(1.2*q,150*q)) for i in range(3)],-1)*np.array([.35,.6,1.])*.16
src=P*(sky*(1-a)*(1-ta2*.8));ray=np.zeros_like(P);cx,cy=1200*q,560*q
from scipy.ndimage import affine_transform
for i in range(24):
    z=1-.022*i;ray+=np.stack([affine_transform(src[...,c],[z,z],offset=[cy*(1-z),cx*(1-z)],order=1) for c in range(3)],-1)*.93**i
P+=ray/24*np.array([1,.55,.3])*.42
P*=1-.42*np.clip(np.hypot((xx-.89)/1.05,(yy-.5)/.8),0,1.3)**2.4
x=P*1.25;M1=np.array([[.59719,.35458,.04823],[.076,.90834,.01566],[.0284,.13383,.83777]]);M2=np.array([[1.60475,-.53108,-.07367],[-.10208,1.10813,-.00605],[-.00327,-.07276,1.07602]])
x=x@M1.T;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);x=np.clip(x@M2.T,0,1)**(1/2.2)
l=x.mean(-1,keepdims=True);x=l+(x-l)*1.10;x+=np.array([-.012,.006,.022])*(1-l)**2*1.1
x=x+(x-blur(x,1.2*q))*.35;x+=gf(G.normal(0,1,(h,w)),.6)[...,None]*.014
Image.fromarray((np.clip(x,0,1)*255).astype('u1')).save(sys.argv[2])
