from lib import *
def fist(s=1):
    "left-hand fist pointing -Y, local units radius~1; s mirrors x"
    fs=[ell((0,.25,0),(.74,.72,.66))]
    F=[]
    for i in range(4):
        x=(-.57+i*.38)*1.02;dz=[-.05,.03,.03,-.07][i]
        F.append(U(.05,cap((x,-.10,.50+dz),(x*1.03,-.58,.38+dz),.225,.205),cap((x*1.03,-.60,.36+dz),(x*1.0,-.60,-.20+dz),.215,.185),cap((x,-.58,-.24+dz),(x,-.12,-.36+dz),.20,.19)))
    th=U(.12,cap((s*-.72,.25,-.18),(s*-.74,-.42,-.36),.25,.22),cap((s*-.74,-.42,-.36),(s*-.10,-.78,-.44),.215,.19))
    cr=lambda P:.022*(np.exp(-((P[:,2]-.36)/.035)**2)+np.exp(-((P[:,2]-.27)/.025)**2)*.6+np.exp(-((P[:,2]+.16)/.03)**2)+np.exp(-((P[:,2]+.08)/.022)**2)*.5)*(P[:,1]<-.35)
    hand=U(.09,fs[0],lambda P:np.min([g(P) for g in F],0))
    h0=U(.05,hand,th);return lambda P:h0(P)+cr(P)
def build(M,C):
    # ---- skeleton (world metres, hero faces the camera = -Y)
    LS,LE,LF=V(.80,5.12,2.02),V(1.20,4.42,1.72),V(.84,3.52,1.50)
    RS,RE,RF=V(-.84,5.38,2.06),V(-1.46,5.72,1.90),V(-1.34,5.20,2.52)
    Lf,Rf=V(.60,4.86,0),V(-.62,5.95,0)
    chest=ell((0,5.27,1.84),(.80,.50,.52));belly=ell((0,5.32,1.34),(.66,.56,.50));pelv=ell((0,5.48,.98),(.56,.44,.34))
    traps=cap((-.55,5.36,2.20),(.55,5.24,2.18),.24);pecs=[ell((.30*s,4.93,1.96),(.36,.20,.25)) for s in(1,-1)]
    torso=U(.28,chest,belly,pelv,traps,*pecs)
    def arm(S,E,Fp):
        u=nrm(E-S);w=nrm(Fp-E);up=nrm(V(0,-.35,1)-u*(V(0,-.35,1)@u));L=np.linalg.norm(E-S);l=np.linalg.norm(Fp-E)
        delt=[ell(S+up*.05+V(0,k*.13,0)+u*.02,(.27,.20,.28)) for k in(-1,0,1)]
        bic=ell(S+u*L*.60+up*.10,(L*.27,.135,.15),np.stack([u,np.cross(up,u),up],1));tri=ell(S+u*L*.52-up*.10,(L*.34,.14,.145),np.stack([u,np.cross(up,u),up],1))
        bone=cap(S,E,.20,.165);o=nrm(np.cross(w,V(0,0,1)))
        fo=[ell(E+w*l*.30+o*.085,(l*.34,.135,.155),np.stack([w,o,np.cross(w,o)],1)),ell(E+w*l*.34-o*.085,(l*.36,.125,.145),np.stack([w,o,np.cross(w,o)],1)),ell(E+w*l*.26+np.cross(w,o)*-.07,(l*.32,.13,.125),np.stack([w,o,np.cross(w,o)],1))]
        return U(.07,U(.05,*delt),bone,bic,tri,cap(E,E+w*l*.5,.165,.15),cap(E+w*l*.5,Fp,.15,.135),*fo)
    AL,AR=arm(LS,LE,LF+V(0,.22,0)),arm(RS,RE,RF-V(0,0,.2))
    torsoarms=U(.10,torso,AL,AR)
    LK,RK=V(.62,4.86,.60),V(-.55,5.50,.56)
    def leg(h,k,a): return U(.18,cap(h,k,.30,.225),cap(k,a,.215,.155))
    legs=U(.14,leg(V(.32,5.38,.92),LK,Lf+V(0,.06,.20)),leg(V(-.32,5.55,.92),RK,Rf+V(0,.06,.20)))
    neck=U(.05,cap((0,5.22,2.20),(0,5.08,2.46),.225,.205),cap((.06,4.98,2.20),(.17,5.02,2.48),.05,.055),cap((-.06,4.98,2.20),(-.17,5.02,2.48),.05,.055))
    body0=U(.10,torsoarms,neck);vr=np.random.default_rng(5);veins=[]
    for S_,E_,F_ in((LS,LE,LF),(RS,RE,RF)):
        for a_,b_,n_,off in((E_,F_,9,.10),(E_,F_,8,-.06),(E_,F_,9,.0),(S_+(E_-S_)*.25,E_,8,.05),(S_+(E_-S_)*.3,E_,7,-.05)):
            q=np.linspace(.05,.9,n_)[:,None];si=nrm(np.cross(b_-a_,V(0,0,1)));p=a_+(b_-a_)*q+V(0,-.10,.22)+si*off+vr.normal(0,.024,(n_,3))
            for _ in range(6): p=p-grad(body0,p)*body0(p)[:,None]
            veins+=[(p[i],p[i+1]) for i in range(n_-1)]
    vtree=cKDTree(np.concatenate([x+(y-x)*np.linspace(0,1,14)[:,None] for x,y in veins]))
    def body(P):
        d=body0(P);m=np.abs(d)<.05
        if m.any(): k=vtree.query(P[m],distance_upper_bound=.05)[0];d=d.copy();d[m]-=.0085*np.exp(-(np.minimum(k,9)/.011)**2)
        return d
    SK=V(.50,.262,.160)
    def skincol(v):
        c=np.tile(SK,(len(v),1));e=np.minimum(np.linalg.norm(v-LE,axis=1),np.linalg.norm(v-RE,axis=1));return c*(1+V(.10,-.14,-.16)*np.exp(-(e/.22)**2)[:,None])
    v,t,_=sdf('body',body,(-2,3.4,.9),(1.75,6.2,2.85),.012,M['skinr'],col=skincol)
    # forearm + chest hair: cartoon tufts
    nb=lambda p:grad(body,p)
    w=lambda p:np.exp(-((np.abs(p[:,0])/.14)**2+((p[:,2]-2.17)/.10)**2))*(p[:,1]<5.1);p=sample(v,t,600,w)
    strands('chesthair',p,nb(p)*.5+V(0,0,-.5),.07,M['hair'],col=(.022,.014,.010),rad=.0016,curl=1,cr=.008,turns=1.3,nclump=300,jit=.35)
    for E_,F_ in((LE,LF),(RE,RF)):
        m=E_+(F_-E_)*.5;w=lambda p:np.exp(-(np.linalg.norm(p-m,axis=1)/.24)**4)*np.clip(nb(p)[:,2]+.35,0,1);p=sample(v,t,2600,w)
        strands('armhair',p,nb(p)*.55+nrm(F_-E_)*.8,.042,M['hair'],col=(.03,.018,.012),rad=.0007,jit=.3)
    # ---- tank top: shell around the torso, cut with clean edges
    folds=lambda P:0-.017*np.sin(23*P[:,2]+9*P[:,0]*np.sign(P[:,0])+3*np.sin(5*P[:,0]+4*P[:,1]))*np.clip((1.62-P[:,2])/.35,0,1)-.013*np.sin(24*P[:,0]+21*P[:,2])*np.clip((np.abs(P[:,0])-.25)/.3,0,1)
    shell=lambda P:U(.10,torso,AL,AR)(P)-.030+np.minimum(folds(P),.008)
    v,t=sdfmesh(shell,(-1.5,4.3,.9),(1.5,6.2,2.6),.016)
    def tcol(p):
        c=np.tile(V(.12,.215,.335),(len(p),1));x,y,z=p.T
        sw=np.exp(-((x/.17)**2+((z-1.86)/.24)**2))*(y<5.3)+np.exp(-(((np.abs(x)-.72)/.14)**2+((z-1.74)/.22)**2));sw=np.clip(sw*1.5+.18*np.sin(x*17+z*9)*(sw>.15),0,1)
        return c*(1-.50*sw[:,None])
    def g(p):
        x,y,z=p.T;front=y<5.28
        neckc=np.where(front,np.sqrt((x/.33)**2+((z-2.36)/.42)**2)-1,np.sqrt((x/.36)**2+((z-2.42)/.22)**2)-1)
        arm=.60-.0*z-np.abs(x)+np.clip(1.86-z,0,1)*.9+np.where(z>2.1,(z-2.1)*.15,0)
        hem=z-(1.10+.05*np.sin(x*4+1))
        return np.minimum.reduce([neckc*.33,arm,hem])
    G=g(v);vv,tt=clip(v,t,G);mesh('tank',vv,tt,M['tankr'],ID,tcol(vv),thick=.016)
    v2,t2=clip(v,t,G);h=g(v2);v3,t3=clip(v2,t2,.032-h);n3=grad(shell,v3);mesh('trim',v3+n3*.006,t3,M['trim'],thick=.016)
    # ---- trousers
    def pf(P):
        d=U(.12,U(.18,pelv,ell((0,5.45,.90),(.58,.46,.24))),legs)(P)-.04
        x,y,z=P.T;fold=.020*np.sin(z*46+2.5*np.sin(x*9)+2*np.sin(y*7))*np.clip(1-np.abs(z-.33)/.22,0,1)+.016*np.sin(z*27+x*14+y*9)*np.clip(1-np.abs(z-.72)/.2,0,1)
        return d+fold
    v,t=sdfmesh(pf,(-1.3,4.2,.05),(1.3,6.6,1.3),.014);v,t=clip(v,t,np.minimum(v[:,2]-.17,1.17-v[:,2]));mesh('pants',v,t,M['pants'],thick=.018)
    for f,yaw in((Lf,12),(Rf,-32)):    # bare feet in slides
        R=rot('z',yaw);xf=Xf(f,R);s=1 if f[0]>0 else -1
        toes=[ell((s*(-.13+i*.072),-.36+.022*i**1.5,.085-.006*i),(.05-.006*i,.07,.045-.004*i)) for i in range(5)]
        ft=U(.05,U(.10,ell((0,-.14,.12),(.19,.24,.09)),ell((0,.10,.15),(.15,.17,.13)),cap((0,.06,.15),(0,.06,.45),.15,.16)),*toes)
        sdf('foot',ft,(-.3,-.5,0),(.3,.35,.5),.008,M['skinr'],xf,skincol if False else lambda v:SK*(1+V(.1,-.12,-.14)*np.clip(1-(v[:,2]/.13),0,1)[:,None]))
        sdf('sole',I(U(.15,ell((0,-.2,.03),(.24,.28,.3)),ell((0,.12,.03),(.19,.2,.3))),box((0,0,.03),(.4,.6,.03),.012)),(-.35,-.6,-.02),(.35,.45,.1),.01,M['sole'],xf)
        st=lambda P:np.maximum(np.abs(U(.10,ell((0,-.14,.12),(.19,.24,.09)),ell((0,.10,.15),(.15,.17,.13)))(P)-.022)-.014,np.abs(P[:,1]+.14)-.085)
        sdf('strap',S(.01,st,box((0,0,-.18),(1,1,.2))),(-.3,-.35,.0),(.3,.1,.3),.008,M['rubber'],xf)
    # ---- fists with wraps
    def dofist(name,c,fwd,up,r,s,wr):
        R=frame(fwd,up);xf=Xf(c,R,r);f=fist(s)
        def col(v):
            k=np.exp(-((v[:,2]-.5)/.22)**2)*np.exp(-((v[:,1]+.45)/.3)**2);return SK*(1+V(.10,-.16,-.18)*k[:,None])
        sdf(name,f,(-1.3,-1.2,-1.1),(1.3,1.2,1.1),.022,M['skinr'],xf,col)
        # cloth bands across the knuckle backs and round the wrist
        base=lambda P:U(.2,f,cap((0,.4,0),(0,1.5,0),.62,.60))(P)
        def band(P):
            x,y,z=P.T;u=y+.13*np.sin(x*2)+.09*z;rid=.018*np.abs(np.sin(u*np.pi/.24));d=base(P)-.035-rid
            return np.maximum(d,np.maximum(-.18-u,u-1.18))
        sdf(name+'wrap',band,(-1.35,-.6,-1.2),(1.35,1.4,1.2),.024,M['wrap'],xf)
        for s2 in(0,1):   # loose tail
            n=40;q=np.linspace(0,1,n);x0=V(s*.55,1.0,-.55);ctr=x0+np.stack([.15*np.sin(q*5+s2)+.25*q*s,.9*q+.1*s2,-.35*q+.16*np.sin(q*7+s2*2)],1)
            vv=np.concatenate([ctr+V(0,0,.11),ctr-V(0,0,.11)]);tt=[(i,i+1,n+i+1) for i in range(n-1)]+[(i,n+i+1,n+i) for i in range(n-1)];mesh('tail',vv,np.array(tt),M['wrap'],xf,thick=.02)
        return xf
    dofist('fistL',LF,(-.10,-1,-.06),(.12,0,1),.365,1,LE);dofist('fistR',RF,(.22,-.62,.75),(0,1,.8),.345,-1,RE)
    # ---- head
    hx=Xf((0,4.95,2.62),rot('z',5)@rot('x',7)@rot('y',-5),1.30)
    cr=ell((0,.03,.09),(.245,.26,.25));jaw=ell((0,-.03,-.13),(.235,.225,.185));chin=ell((0,-.19,-.255),(.105,.075,.065))
    ck=[ell((.165*s,-.165,-.045),(.095,.09,.085)) for s in(1,-1)]
    ears=[S(.02,ell((.285*s,.03,0),(.055,.075,.10)),ell((.325*s,-.005,0),(.035,.045,.065))) for s in(1,-1)]
    skull=U(.13,cr,jaw,chin,*ck)
    brow=U(.05,cap((-.20,-.175,.150),(-.045,-.235,.105),.040,.046),cap((.20,-.175,.158),(.045,-.235,.105),.040,.046))
    sock=[ell((.092*s,-.262,.050),(.066,.060,.050)) for s in(1,-1)]
    h1=U(.06,S(.05,skull,*sock),brow,*ears)
    nose=U(.022,ell((0,-.312,-.036),(.046,.050,.042)),ell((.046,-.276,-.046),(.030,.038,.029)),ell((-.046,-.276,-.046),(.030,.038,.029)),cap((0,-.225,.095),(0,-.300,-.015),.026,.036))
    h2=U(.035,h1,nose);nost=[ell((.034*s,-.345,-.082),(.016,.022,.018)) for s in(1,-1)]
    def mz(P): # smile-shaped cavity, lopsided
        x,y,z=P.T;zz=z+.165-1.15*x**2-.10*x;return np.column_stack([x,y,zz])
    cav=lambda P:ell((0,-.25,0),(.165,.12,.056))(mz(P))
    lip=lambda P:np.maximum(np.hypot(np.maximum(np.abs(mz(P)[:,2])-.040,0),0)-.0,0)
    hd0=S(.012,h2,cav,*nost)
    def head(P):
        d=hd0(P);x,y,z=P.T;ax=np.abs(x);f=(y<-.08);ln=lambda u,w:np.exp(-(u/w)**2)
        r=.0065*sum(ln(z-(.205+.026*i)-.10*x*x-.004*np.sin(x*31+i*2),.0042) for i in range(4))*np.clip(1-ax/.18,0,1)          # forehead
        r=r+.0085*sum(ln(ax-.016-.006*np.sin(z*40)*1-.0*i,.0045) for i in(0,))*ln(z-.125,.035)                                # frown
        r=r+.0055*sum(ln(z-.050-(ax-.150)*k,.0038) for k in(.75,.30,-.15,-.6))*ln(ax-.180,.030)                              # crow's feet
        r=r+.0060*(ln(z-.004+.9*(ax-.09)**2*6-.010,.0045)+.7*ln(z+.012+.9*(ax-.09)**2*6-.010,.004))*ln(ax-.095,.050)          # eye bags
        r=r+.0110*ln(ax-(.070+(-.040-z)*.62),.0075)*ln(z+.075,.045)                                                          # smile lines
        return d+r*f
    def hcol(v):
        x,y,z=v.T;c=np.tile(SK,(len(v),1))
        a=np.exp(-(np.linalg.norm(v-V(0,-.34,-.03),axis=1)/.085)**2)*.9+sum(np.exp(-(np.linalg.norm(v-V(.18*s,-.235,-.045),axis=1)/.07)**2) for s in(1,-1))*.75+sum(np.exp(-(np.linalg.norm(v-V(.31*s,.0,.0),axis=1)/.07)**2) for s in(1,-1))*.6
        c=c*(1+V(.10,-.26,-.24)*np.clip(a,0,1)[:,None])
        st=np.clip((-.035-z+np.clip((np.abs(x)-.16)*1.8,0,1)*.13)/.05,0,1)*np.clip((.06-y)/.06,0,1);c=c*(1-.62*st[:,None])+V(.03,.022,.02)*.35*st[:,None]
        m=np.clip(1-cav(v)/.016,0,1)[:,None];c=c*(1-m)+V(.46,.13,.10)*m;ins=(cav(v)<-.004)[:,None];return np.where(ins,V(.10,.012,.012),c)
    v,t,_=sdf('head',head,(-.38,-.45,-.36),(.38,.34,.40),.0036,M['skinr'],hx,hcol)
    nh=lambda p:grad(head,p)
    # teeth: curved rounded blocks
    for row,zz,hh in((0,.020,.024),(1,-.024,.017)):
        for i in range(-4,5):
            if row and abs(i)>3: continue
            wd=.0285 if row==0 else .0265;x=i*wd*(1-.02*abs(i));y=-.222+1.6*x*x;z=-.165+1.15*x*x+.10*x+zz
            sdf('tooth',box((0,0,0),(wd*.49,.013,hh),.009),(-.03,-.03,-.04),(.03,.03,.04),.0025,M['gold'] if (row==0 and i==2) else M['teeth'],Xf(hx((x,y,z)),hx.R@rot('z',np.degrees(np.arctan(3.2*x))),hx.s))
    for s in(1,-1):
        c=V(.090*s,-.196,.050);tgt=V(0,1.5,.9);gz=(hx.R.T@nrm(tgt-hx(c)));eye('eye',c,.052,gz,(.13,.055,.018),hx,M,pup=.20,ir=.53,skin=M['skinr'],skincol=SK*V(.93,.82,.8),tilt=12,open_=(.30,.50))
    K=V(.016,.011,.009)
    def hc(n,gray=.0): 
        c=np.tile(K,(n,1))*rng.uniform(.6,1.8,(n,1));m=rng.random(n)<gray;c[m]=V(.30,.28,.26);return c
    # curly hair
    w=lambda p:np.clip((p[:,2]-.125-np.clip(-p[:,1]-.02,0,1)*.42+np.clip(p[:,1],0,1)*1.3)/.03,0,1);p=sample(v,t,26000,w);n=nh(p)
    strands('curls',p,n*.9+V(0,-.16,.30),.155,M['hair'],hx,hc(len(p),.06),.0008,18,curl=1,cr=.027,turns=2.2,nclump=300,jit=.10,clump=.35)
    w=lambda p:(np.abs(p[:,0])>.20)*np.clip((.14-np.abs(p[:,2]-.06))/.05,0,1)*(p[:,1]>-.10)*(np.abs(p[:,0])<.262);p=sample(v,t,5000,w)
    strands('side',p,nh(p)*.5+V(0,.35,-.5),.035,M['hair'],hx,hc(len(p),.30),.001,8,curl=1,cr=.006,turns=1)
    # brows
    for s in(1,-1):
        a,b=V(.215*s,-.19,.178),V(.035*s,-.27,.118)
        w=lambda p:np.exp(-(cap(a,b,0)(p)/.019)**4);p=sample(v,t,1500,w);strands('brow',p,nh(p)*.55+nrm(a-b)*.9+V(0,0,.25),.036,M['hair'],hx,hc(len(p),.06),.0008,8,jit=.16)
    # moustache
    for s in(1,-1):
        a,b=V(.01*s,-.30,-.098),V(.155*s,-.245,-.093)
        w=lambda p:np.exp(-(cap(a,b,0)(p)/.030)**4)*(cav(p)>.008);p=sample(v,t,6500,w);k=np.clip(np.abs(p[:,0])/.15,0,1)[:,None]
        strands('mous',p,nh(p)*.75+V(s*1.,0,0)*(.35+.7*k)+V(0,0,-.62)*(1-k*.55),.088,M['hair'],hx,hc(len(p),.12),.0009,10,droop=(s*.18,.05,.10),jit=.10,clump=.45,nclump=120)
    # short beard
    w=lambda p:np.clip((-.06-p[:,2]+np.clip((np.abs(p[:,0])-.17)*1.8,0,1)*.15)/.03,0,1)*np.clip((.04-p[:,1])/.05,0,1)*(cav(p)>.014)*(np.abs(p[:,0])<.28);p=sample(v,t,13000,w)
    strands('beard',p,nh(p)*.8+V(0,-.1,-.7),.017,M['hair'],hx,hc(len(p),.16),.0007,7,curl=1,cr=.004,turns=1,nclump=900,jit=.2)
    # chain
    a=np.linspace(0,2*np.pi,90,endpoint=False);P=np.stack([.37*np.cos(a),5.14+.29*np.sin(a),2.30-.17*np.clip(-np.sin(a),0,1)**1.5+.03],1)
    nn=grad(body,P);P=P-nn*body(P)[:,None]+nn*.016
    for i in range(90):
        d=P[(i+1)%90]-P[i-1];sdf('link',torus((0,0,0),.0135,.0048),(-.025,-.025,-.01),(.025,.025,.01),.0025,M['gold'],Xf(P[i],frame(d)@rot('y',90*(i%2)+20)))
