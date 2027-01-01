import bpy, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
from cam import *
V=lambda *a:np.array(a,float)
rng=np.random.default_rng(7)
def nrm(v): return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
def rot(ax,deg):
    a=np.radians(deg);c,s=np.cos(a),np.sin(a)
    return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def frame(fwd,up=(0,0,1)):
    "matrix whose columns are local x,y,z; local -Y points along fwd"
    y=-nrm(V(*fwd)); x=nrm(np.cross(y,V(*up))); z=np.cross(x,y); return np.stack([x,y,z],1)
def loc(P,c,R): P=P-V(*c); return P if R is None else P@R
# ---- signed distance primitives
def ell(c,r,R=None):
    r=V(*r)
    def f(P):
        q=loc(P,c,R);a=np.linalg.norm(q/r,axis=1);b=np.linalg.norm(q/r**2,axis=1);return a*(a-1)/np.maximum(b,1e-9)
    return f
def cap(a,b,ra,rb=None):
    a,b=V(*a),V(*b);rb=ra if rb is None else rb
    def f(P):
        d=b-a;h=np.clip((P-a)@d/(d@d),0,1);return np.linalg.norm(P-a-h[:,None]*d,axis=1)-(ra+(rb-ra)*h)
    return f
def box(c,hs,r=.01,R=None):
    hs=V(*hs)-r
    def f(P):
        q=np.abs(loc(P,c,R))-hs;return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
    return f
def torus(c,R0,r,R=None,sz=1.):
    def f(P):
        q=loc(P,c,R);a=np.hypot(q[:,0],q[:,1])-R0;return np.hypot(a,q[:,2]/sz)-r
    return f
def cyl(a,b,r,rd=.01):
    a,b=V(*a),V(*b);L=np.linalg.norm(b-a);u=(b-a)/L
    def f(P):
        q=P-a;t=q@u;rr=np.linalg.norm(q-t[:,None]*u,axis=1)-r+rd;z=np.abs(t-L/2)-L/2+rd
        return np.hypot(np.maximum(rr,0),np.maximum(z,0))+np.minimum(np.maximum(rr,z),0)-rd
    return f
def smin(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k;return np.minimum(a,b)-h*h*k*.25
def U(k,*fs):
    def f(P):
        d=fs[0](P)
        for g in fs[1:]: d=smin(d,g(P),k) if k else np.minimum(d,g(P))
        return d
    return f
def S(k,f0,*fs):
    def f(P):
        d=f0(P)
        for g in fs: d=-smin(-d,g(P),k) if k else np.maximum(d,-g(P))
        return d
    return f
def I(*fs): return lambda P:np.max([g(P) for g in fs],0)
def sdfmesh(f,lo,hi,res):
    lo,hi=V(*lo),V(*hi);n=np.ceil((hi-lo)/res).astype(int)+1
    ax=[lo[i]+np.arange(n[i])*res for i in range(3)];D=np.empty(n,np.float32)
    YZ=np.stack(np.meshgrid(ax[1],ax[2],indexing='ij'),-1).reshape(-1,2)
    for i,x in enumerate(ax[0]):
        D[i]=f(np.column_stack([np.full(len(YZ),x),YZ])).reshape(n[1],n[2])
    v,t,_,_=marching_cubes(D,0.,spacing=(res,)*3);return v+lo,t[:,::-1]
def grad(f,v,e=2e-3):
    return nrm(np.stack([f(v+e*np.eye(3)[i])-f(v-e*np.eye(3)[i]) for i in range(3)],1))
def clip(v,t,g):
    "keep the g>0 part of a mesh with a clean edge"
    v=list(map(tuple,v));out=[];cache={};s=g>0
    def cut(i,j):
        k=(min(i,j),max(i,j))
        if k not in cache:
            a=g[k[0]]/(g[k[0]]-g[k[1]]);v.append(tuple(np.array(v[k[0]])*(1-a)+np.array(v[k[1]])*a));cache[k]=len(v)-1
        return cache[k]
    for a,b,c in t:
        n=int(s[a])+int(s[b])+int(s[c])
        if n==3: out.append((a,b,c))
        elif n==1:
            while not s[a]: a,b,c=b,c,a
            out.append((a,cut(a,b),cut(a,c)))
        elif n==2:
            while s[a]: a,b,c=b,c,a
            p,q=cut(a,b),cut(a,c);out+= [(p,b,c),(p,c,q)]
    v=np.array(v);t=np.array(out);u,inv=np.unique(t,return_inverse=True);return v[u],inv.reshape(-1,3)
class Xf:
    def __init__(s,t=(0,0,0),R=None,sc=1.): s.t,s.R,s.s=V(*t),np.eye(3) if R is None else R,sc
    def __call__(s,p): return (np.asarray(p)*s.s)@s.R.T+s.t
    def d(s,v): return np.asarray(v)@s.R.T
ID=Xf();COLL=None
def obj(name,data,mat=None):
    o=bpy.data.objects.new(name,data);(COLL or bpy.context.scene.collection).objects.link(o)
    if mat: data.materials.append(mat)
    return o
def mesh(name,v,t,mat,xf=ID,col=None,smooth=True,thick=0,sub=0):
    m=bpy.data.meshes.new(name);m.from_pydata(xf(v).tolist(),[],np.asarray(t).tolist())
    if smooth: m.shade_smooth()
    if col is not None:
        a=m.color_attributes.new('col','FLOAT_COLOR','POINT');c=np.ones((len(v),4),np.float32);c[:,:3]=col;a.data.foreach_set('color',c.ravel())
    o=obj(name,m,mat)
    if thick:
        q=o.modifiers.new('s','SOLIDIFY');q.thickness=thick*xf.s;q.offset=1
    return o
def sdf(name,f,lo,hi,res,mat,xf=ID,col=None,**k):
    v,t=sdfmesh(f,lo,hi,res)
    return v,t,mesh(name,v,t,mat,xf,None if col is None else col(v),**k)
def sample(v,t,n,w=None):
    a,b,c=v[t[:,0]],v[t[:,1]],v[t[:,2]];ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)
    if w is not None: ar=ar*np.maximum(w((a+b+c)/3),0)
    i=rng.choice(len(t),n,p=ar/ar.sum());r=rng.random((n,2));m=r.sum(1)>1;r[m]=1-r[m]
    return a[i]+r[:,:1]*(b-a)[i]+r[:,1:]*(c-a)[i]
def strands(name,p,d0,L,mat,xf=ID,col=None,rad=.0012,n=6,droop=(0,0,0),curl=0,cr=.012,turns=2,jit=.15,clump=0,nclump=200):
    N=len(p);L=np.broadcast_to(L,(N,))*rng.uniform(.75,1.15,N);d=nrm(d0+rng.normal(0,jit,(N,3)))
    s=np.linspace(0,1,n);q=p[:,None]+d[:,None]*(L[:,None]*s)[...,None]+V(*droop)*((s**2)[None,:,None]*L[:,None,None])
    if clump:
        g=rng.choice(N,min(nclump,N),False);_,k=cKDTree(p[g]).query(p);q+=(q[g][k]-q)*(clump*s**1.3)[None,:,None]
    if curl:
        g=rng.choice(N,min(nclump,N),False);_,k=cKDTree(p[g]).query(p);ph=rng.uniform(0,6.28,len(g))[k]+rng.normal(0,.35,N)
        a=nrm(np.cross(d,V(.3,.5,.81)));b=np.cross(d,a);th=ph[:,None]+s*turns*6.283
        q+=cr*curl*np.minimum(s*3,1)[None,:,None]*(np.cos(th)[...,None]*a[:,None]+np.sin(th)[...,None]*b[:,None])
    hc=bpy.data.hair_curves.new(name);hc.add_curves([n]*N);hc.position_data.foreach_set('vector',xf(q.reshape(-1,3)).astype(np.float32).ravel())
    r=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT');rr=np.broadcast_to(rad*xf.s*(1-.85*s**2),(N,n)).astype(np.float32);r.data.foreach_set('value',rr.ravel())
    if col is not None:
        a=hc.attributes.new('col','FLOAT_COLOR','POINT');c=np.ones((N,n,4),np.float32);c[...,:3]=np.broadcast_to(np.asarray(col),(N,3))[:,None];a.data.foreach_set('color',c.ravel())
    return obj(name,hc,mat)
# ---- materials
def mat(name,col=(.5,.5,.5),rough=.5,metal=0,attr=False,sss=0,sssr=(1,.3,.15),coat=0,emit=None,es=0,bump=None,sheen=0,aniso=0,rvar=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];I_=b.inputs
    I_['Base Color'].default_value=(*col,1);I_['Roughness'].default_value=rough;I_['Metallic'].default_value=metal
    I_['Coat Weight'].default_value=coat;I_['Coat Roughness'].default_value=.08;I_['Sheen Weight'].default_value=sheen
    if sss: I_['Subsurface Weight'].default_value=sss;I_['Subsurface Radius'].default_value=sssr;I_['Subsurface Scale'].default_value=.03
    if attr:
        a=nt.nodes.new('ShaderNodeAttribute');a.attribute_name='col';nt.links.new(a.outputs['Color'],I_['Base Color'])
    if emit: I_['Emission Color'].default_value=(*emit,1);I_['Emission Strength'].default_value=es
    if bump or rvar:
        g=nt.nodes.new('ShaderNodeNewGeometry')
    if bump:
        prev=None
        for sc,st,det in bump:
            n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=sc;n.inputs['Detail'].default_value=det;nt.links.new(g.outputs['Position'],n.inputs['Vector'])
            u=nt.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=st;u.inputs['Distance'].default_value=.6/sc;nt.links.new(n.outputs[0],u.inputs['Height'])
            if prev: nt.links.new(prev.outputs[0],u.inputs['Normal'])
            prev=u
        nt.links.new(prev.outputs[0],I_['Normal'])
    if rvar:
        n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=9;n.inputs['Detail'].default_value=8;nt.links.new(g.outputs['Position'],n.inputs['Vector'])
        r=nt.nodes.new('ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.65;r.inputs[3].default_value=max(.05,rough-rvar);r.inputs[4].default_value=rough+rvar
        nt.links.new(n.outputs[0],r.inputs[0]);nt.links.new(r.outputs[0],I_['Roughness'])
    return m
def uvs(c,r,n=64,R=None):
    "uv sphere, pole along local -Y"
    th=np.linspace(0,np.pi,n+1);ph=np.linspace(0,2*np.pi,2*n,endpoint=False);T,F=np.meshgrid(th,ph,indexing='ij')
    v=np.stack([np.sin(T)*np.cos(F),-np.cos(T),np.sin(T)*np.sin(F)],-1).reshape(-1,3)*np.asarray(r)
    if R is not None: v=v@R.T
    m=2*n;t=[]
    for i in range(n):
        for j in range(m): a,b=i*m+j,i*m+(j+1)%m;t+=[(a,b,b+m),(a,b+m,a+m)]
    return v+V(*c),np.array(t),T.reshape(-1)
def eye(name,c,r,gaze,iris,xf,M,pup=.2,ir=.47,lid=None,skin=None,skincol=None,tilt=0,open_=(.35,.55)):
    """eyeball looking along gaze plus two lids. open_: upper/lower opening in units of r"""
    R=frame(gaze);v,t,T=uvs(c,(r,)*3,96,R);col=np.tile(V(.80,.76,.70),(len(v),1))
    ang=np.arctan2(*(((v-V(*c))@R)[:,[2,0]].T));st=.75+.25*np.sin(ang*23)*np.sin(ang*9+1)
    I0=V(*iris);k=T/ir;ic=I0*(.55+.9*k[:,None]**2)*st[:,None]
    a=np.clip((ir-T)/.03,0,1)[:,None];col=col*(1-a)+ic*a
    ring=np.exp(-((T-ir)/.035)**2)[:,None];col=col*(1-.85*ring)
    p=np.clip((pup-T)/.02,0,1)[:,None];col=col*(1-p)+.004*p
    mesh(name,v,t,M['eye'],xf,col)
    if skin:
        for sgn,o in((1,open_[0]),(-1,open_[1])):
            v,t,_=uvs(c,(r*1.07,)*3,72);q=(v-V(*c))/r
            g=sgn*q[:,2]-o-sgn*np.sin(np.radians(tilt))*q[:,0]*np.sign(c[0]) + 0*q[:,1]
            v,t=clip(v,t,g);mesh(name+'lid',v,t,skin,xf,np.tile(skincol,(len(v),1)),thick=r*.09)
def starburst(R0=1.,n=12,inner=.16,w=.085,depth=.05,seed=3):
    "flat emblem in the XZ plane, uneven rounded rays"
    g=np.random.default_rng(seed);inner*=R0;fs=[ell((0,0,0),(inner*1.5,inner*1.5,inner*1.5))]
    for i in range(n):
        a=2*np.pi*(i+g.uniform(-.16,.16))/n;L=R0*g.uniform(.78,1.);d=V(np.cos(a),0,np.sin(a));fs.append(cap(d*inner*.4,d*L,w*.62*R0,w*R0*.95))
    f=U(.05*R0,*fs);return lambda P:np.maximum(f(P),np.abs(P[:,1])-depth)
def materials():
    M={}
    M['skin']=mat('skin',rough=.42,attr=True,sss=.22,coat=.06,bump=[(260,.10,2),(14,.05,2)])
    M['skinr']=realskin();M['tankr']=cotton()
    M['eye']=mat('eye',rough=.08,attr=True,coat=1)
    M['teeth']=mat('teeth',(.74,.68,.55),.2,sss=.1,coat=.5);M['gold']=mat('gold',(1,.62,.18),.16,1)
    M['mouth']=mat('mouth',(.10,.012,.012),.35);M['tongue']=mat('tongue',(.55,.10,.09),.3,sss=.2)
    M['tank']=mat('tank',(.10,.25,.47),.85,sheen=.3,bump=[(420,.28,1),(7,.55,3)])
    M['trim']=mat('trim',(.055,.14,.29),.8,sheen=.3,bump=[(420,.28,1)])
    M['pants']=mat('pants',(.20,.20,.215),.95,sheen=.5,bump=[(500,.3,1),(8,.75,3)])
    M['wrap']=mat('wrap',(.72,.68,.6),.9,sheen=.3,bump=[(380,.35,1),(30,.3,3)])
    M['rubber']=mat('rubber',(.5,.03,.02),.6);M['sole']=mat('sole',(.03,.03,.035),.7)
    M['hair']=mat('hair',rough=.38,attr=True,coat=.2);M['fur']=mat('fur',rough=.6,attr=True,sheen=.25);M['feather']=mat('feather',rough=.62,attr=True,sss=.15,sssr=(1,1,1),sheen=.3)
    M['beak']=mat('beak',(.90,.17,.008),.24,sss=.15,coat=.7,bump=[(60,.05,3)])
    M['red']=mat('red',(.55,.015,.012),.75,sheen=.4,bump=[(300,.3,1),(25,.3,2)])
    M['nose']=mat('nose',(.72,.19,.17),.3,sss=.3,coat=.4)
    M['armor']=mat('armor',(.035,.04,.05),.3,.85,coat=.4,bump=[(90,.03,4)],rvar=.14)
    M['steel']=mat('steel',(.33,.34,.36),.3,1,bump=[(70,.08,5)],rvar=.14);M['dark']=mat('dark',(.012,.012,.014),.5,.3)
    M['glow']=mat('glow',(.8,.25,.1),.4,emit=(1.,.20,.05),es=2.6);M['hot']=mat('hot',(1,.4,.1),.4,emit=(1,.33,.06),es=14)
    M['spark']=mat('spark',(1,.6,.2),.4,emit=(1,.50,.14),es=13)
    M['rock']=mat('rock',(.13,.125,.12),.95,bump=[(40,.7,6),(200,.3,2)])
    return M

def _n(nt,g,sc,det=3,kind='ShaderNodeTexNoise',stretch=None):
    n=nt.nodes.new(kind);n.inputs['Scale'].default_value=sc
    if 'Detail' in n.inputs: n.inputs['Detail'].default_value=det
    src=g.outputs['Position']
    if stretch: m=nt.nodes.new('ShaderNodeMapping');m.inputs['Scale'].default_value=stretch;nt.links.new(src,m.inputs[0]);src=m.outputs[0]
    nt.links.new(src,n.inputs['Vector']);return n
def _ramp(nt,o,a,b,c,d):
    r=nt.nodes.new('ShaderNodeMapRange')
    for i,x in enumerate((a,b,c,d)): r.inputs[i+1].default_value=x
    nt.links.new(o,r.inputs[0]);return r.outputs[0]
def _mul(nt,a,colr,fac,blend='MULTIPLY'):
    m=nt.nodes.new('ShaderNodeMix');m.data_type='RGBA';m.blend_type=blend;m.clamp_factor=True;nt.links.new(fac,m.inputs[0]);nt.links.new(a,m.inputs[6]);m.inputs[7].default_value=(*colr,1);return m.outputs[2]
def _bumps(nt,b,items):
    prev=None
    for o,st,dist in items:
        u=nt.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=st;u.inputs['Distance'].default_value=dist;nt.links.new(o,u.inputs['Height'])
        if prev: nt.links.new(prev.outputs[0],u.inputs['Normal'])
        prev=u
    nt.links.new(prev.outputs[0],b.inputs['Normal'])
def realskin():
    m=mat('skinr',rough=.48,attr=True,sss=.14);nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Subsurface Scale'].default_value=.011;b.inputs['Coat Weight'].default_value=0
    g=nt.nodes.new('ShaderNodeNewGeometry');c=b.inputs['Base Color'].links[0].from_socket
    c=_mul(nt,c,(.72,.42,.36),_ramp(nt,_n(nt,g,11,6).outputs[0],.45,.72,0,.62))      # blood mottling
    c=_mul(nt,c,(.80,.74,.55),_ramp(nt,_n(nt,g,5,4).outputs[0],.50,.72,0,.45))       # sallow patches
    c=_mul(nt,c,(.50,.30,.20),_ramp(nt,_n(nt,g,95,2).outputs[0],.66,.74,0,.60))      # freckles
    c=_mul(nt,c,(.45,.38,.33),_ramp(nt,_n(nt,g,6.5,9).outputs[0],.60,.70,0,.50))     # street dirt
    nt.links.new(c,b.inputs['Base Color'])
    vo=_n(nt,g,330,0,'ShaderNodeTexVoronoi');po=_ramp(nt,vo.outputs[0],0,.55,0,1);fi=_n(nt,g,150,5);md=_n(nt,g,38,4)
    _bumps(nt,b,[(md.outputs[0],.22,.008),(fi.outputs[0],.34,.0035),(po,.38,.0016)])
    nt.links.new(_ramp(nt,_n(nt,g,8,8).outputs[0],.38,.64,.27,.60),b.inputs['Roughness']);return m
def cotton():
    m=mat('tankr',rough=.92,attr=True,sheen=.25);nt=m.node_tree;b=nt.nodes['Principled BSDF'];g=nt.nodes.new('ShaderNodeNewGeometry');c=b.inputs['Base Color'].links[0].from_socket
    c=_mul(nt,c,(.42,.37,.32),_ramp(nt,_n(nt,g,5,9).outputs[0],.50,.74,0,.42));c=_mul(nt,c,(.78,.80,.84),_ramp(nt,_n(nt,g,60,5).outputs[0],.42,.62,0,.5));nt.links.new(c,b.inputs['Base Color'])
    w=nt.nodes.new('ShaderNodeTexWave');w.inputs['Scale'].default_value=38;w.inputs['Distortion'].default_value=.6;nt.links.new(g.outputs['Position'],w.inputs['Vector'])
    _bumps(nt,b,[(_n(nt,g,9,4).outputs[0],.5,.03),(_n(nt,g,420,1).outputs[0],.3,.0015),(w.outputs[1],.45,.0028)]);return m
