from lib import *
from mathutils import Matrix
P_={}
def bake(M):
    "shared robot parts; each in local space, limbs run along -Z from the joint"
    def add(n,f,lo,hi,res,m): v,t=sdfmesh(f,lo,hi,res);d=bpy.data.meshes.new(n);d.from_pydata(v.tolist(),[],t.tolist());d.shade_smooth();d.materials.append(M[m]);P_.setdefault(n.split('.')[0],[]).append(d)
    gr=lambda ax,x,w=.0045,dp=.99:(lambda P:np.abs(P[:,ax]-x)-w)
    def groove(f,*gs): return lambda P:np.maximum(f(P),-np.maximum(-f(P)-.012,np.min([g(P) for g in gs],0)))
    chest=U(.06,ell((0,0,.20),(.27,.165,.20)),box((0,0,.16),(.19,.13,.16),.06),ell((.13,-.08,.24),(.13,.09,.11)),ell((-.13,-.08,.24),(.13,.09,.11)))
    chest=S(.01,chest,ell((0,-.20,.20),(.115,.075,.115)));add('chest.a',groove(chest,gr(0,.155),gr(0,-.155),gr(2,.08)),(-.33,-.24,-.05),(.33,.22,.45),.007,'armor')
    add('chest.b',starburst(.088,depth=.012),(-.11,-.03,-.11),(.11,.03,.11),.0035,'glow');P_['chest'][-1].transform(Matrix.Translation((0,-.150,.20)))
    add('chest.c',U(0,*[torus((0,0,-.03-.05*i),.10+.008*i,.026) for i in range(4)]),(-.2,-.2,-.24),(.2,.2,.02),.007,'steel')
    add('chest.d',U(.03,box((0,0,-.27),(.14,.10,.07),.04),ell((0,-.05,-.29),(.08,.08,.09))),(-.2,-.2,-.42),(.2,.2,-.15),.007,'armor')
    add('chest.e',cyl((0,0,.36),(0,0,.50),.05),(-.1,-.1,.33),(.1,.1,.53),.006,'steel')
    hd=U(.05,ell((0,.02,.17),(.135,.15,.175)),box((0,-.03,.07),(.085,.09,.06),.03),cap((.14,.03,.15),(-.14,.03,.15),.045));hd2=S(.008,hd,ell((0,-.19,.175),(.112,.10,.125)))
    add('head.a',groove(hd2,gr(0,0,.004),gr(2,.085)),(-.22,-.2,-.01),(.22,.2,.38),.006,'armor');add('head.b',ell((0,-.055,.175),(.108,.085,.122)),(-.13,-.16,.04),(.13,.05,.31),.006,'dark')
    add('head.c',starburst(.088,depth=.010),(-.11,-.03,-.11),(.11,.03,.11),.0035,'glow');P_['head'][-1].transform(Matrix.Translation((0,-.143,.175)))
    add('up.a',U(.03,cap((0,0,-.05),(0,0,-.34),.068,.055),ell((0,0,-.02),(.095,.095,.10))),(-.12,-.12,-.45),(.12,.12,.10),.006,'armor');add('up.b',cyl((-.065,0,-.42),(.065,0,-.42),.05),(-.1,-.08,-.5),(.1,.08,-.34),.005,'steel')
    add('lo.a',groove(U(.03,cap((0,0,-.08),(0,0,-.20),.062,.078),cap((0,0,-.20),(0,0,-.36),.078,.045)),gr(2,-.12),gr(2,-.30)),(-.12,-.12,-.44),(.12,.12,.02),.006,'armor');add('lo.b',U(0,cyl((0,0,-.34),(0,0,-.43),.034)),(-.06,-.06,-.46),(.06,.06,-.32),.005,'steel')
    add('hand.a',U(.02,box((0,0,-.05),(.055,.028,.05),.02),*[U(.01,cap((x,0,-.09),(x*1.5,-.03,-.17),.017,.015),cap((x*1.5,-.03,-.17),(x*1.3,-.085,-.22),.015,.006)) for x in(-.045,0,.045)],cap((.05,0,-.04),(.10,-.05,-.11),.017,.007)),(-.13,-.13,-.26),(.14,.06,.03),.005,'steel')
    add('foot.a',U(.03,box((0,-.06,-.035),(.07,.14,.035),.025),ell((0,.0,0),(.06,.07,.06))),(-.1,-.24,-.09),(.1,.12,.08),.006,'armor')
def put(k,c,R,sc,X):
    for d in P_[k]:
        o=obj(k,d);A=np.eye(4);A[:3,:3]=X.R@R*(sc*X.s);A[:3,3]=X(c);o.matrix_world=Matrix(A.tolist())
def limb(k,a,b,X,sc=1,hint=(0,-1,0)):
    z=-nrm(V(*b)-V(*a));y=-nrm(V(*hint)-z*(V(*hint)@z));x=np.cross(y,z);R=np.stack([x,y,z],1);put(k,a,R,sc*1.,X);return R
def robot(X,arms,legs,pitch=0,roll=0,yawh=0,pitchh=0,head=True,hip=.98,hs=1.):
    """arms/legs: lists of (elbow, hand) offsets relative to joint, metres"""
    R=rot('z',0)@rot('x',pitch)@rot('y',roll);B=V(0,0,hip+.30);put('chest',B,R,1,X)
    if head: put('head',B+R@V(0,-.01,.47),R@rot('z',yawh)@rot('x',pitchh),hs,X)
    for s,ar in zip((1,-1),arms):
        if ar is None: continue
        S_=B+R@V(.31*s,0,.27);d1=nrm(V(*ar[0]));E=S_+d1*.42;d2=nrm(V(*ar[1]));h=E+d2*.43;limb('up',S_,E,X);r=limb('lo',E,h,X);put('hand',h,r,1.15,X)
    for s,lg in zip((1,-1),legs):
        if lg is None: continue
        S_=B+R@V(.12*s,0,-.31);d1=nrm(V(*lg[0]));E=S_+d1*.46;d2=nrm(V(*lg[1]));h=E+d2*.46;limb('up',S_,E,X,1.1);limb('lo',E,h,X,1.1);put('foot',h-V(0,0,.0),np.eye(3),1.1,X)
