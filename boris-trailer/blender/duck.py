from lib import *
def build(M,xf):
    HC=V(0,-.30,.25);H=lambda *a:HC+V(*a)
    body=U(.10,ell((0,.10,-.02),(.235,.33,.215),rot('x',-12)),cap((0,.34,.06),(0,.50,.20),.12,.035),ell((0,-.10,-.02),(.20,.20,.20)));neck=cap((0,-.14,.06),HC,.14,.15)
    head=U(.07,ell(H(0,0,.02),(.205,.20,.20)),ell(H(.10,-.07,-.05),(.10,.10,.085)),ell(H(-.10,-.07,-.05),(.10,.10,.085)))
    sk=[ell(H(.092*s,-.185,.065),(.078,.065,.088)) for s in(1,-1)]
    full=U(.07,S(.03,U(.10,body,neck,head),*sk))
    Wc=V(.95,.60,.035);v,t=sdfmesh(full,(-.35,-.62,-.30),(.35,.62,.55),.008);mesh('duck',v,t,M['skin'],xf,np.tile(Wc*.9,(len(v),1)))
    bill=lambda P:U(.05,ell(H(0,-.22,-.035),(.098,.10,.066)),ell(H(0,-.34,-.045),(.088,.155,.040)),ell(H(0,-.46,-.052),(.060,.075,.028)))(P)-.006*np.exp(-(P[:,0]/.02)**2)
    sdf('bill',S(.006,bill,*[ell(H(.034*s,-.30,.012),(.010,.024,.016)) for s in(1,-1)]),H(-.14,-.58,-.15),H(.14,-.08,.07),.005,M['beak'],xf)
    low=U(.04,ell(H(0,-.20,-.098),(.082,.11,.038)),ell(H(0,-.32,-.108),(.066,.13,.022)));sdf('bill2',low,H(-.14,-.52,-.18),H(.14,-.05,-.04),.005,M['beak'],xf)
    sk2=[ell(H(.092*s,-.16,.065),(.070,.09,.078)) for s in(1,-1)]
    ok=lambda p:np.min([s(p)>.004 for s in sk2],0)*(bill(p)>.006)*(low(p)>.004)
    p=sample(v,t,60000,ok);n=grad(full,p);hd=p[:,2]>.18;flow=np.where(hd[:,None],V(0,.8,-.25),V(0,1,-.1))
    strands('down',p,n*.42+flow*.9,np.where(hd,.030,.050),M['feather'],xf,Wc*rng.uniform(.86,1.05,(len(p),1)),.0020,5,jit=.14,clump=.45,nclump=3500)
    p=sample(v,t,900,lambda p:np.exp(-(np.linalg.norm(p-H(0,.05,.22),axis=1)/.045)**2));strands('tuft',p,V(0,.5,1.),.13,M['feather'],xf,Wc,.0022,9,jit=.22,clump=.5,nclump=14,droop=(0,.55,-.1))
    for s in(1,-1):
        c=H(.090*s,-.125,.062);gz=xf.R.T@nrm(V(-.3,.6,1.0)-xf(c));eye('deye',c,.083,gz,(.02,.16,.42),xf,M,pup=.24,ir=.52,skin=M['skin'],skincol=V(.90,.44,.03),tilt=27,open_=(.26,.60))
        # leg
        k=V(.10*s,.12,-.20);a=V(.13*s,.20,-.37);f=U(.02,cap(k,a,.030,.022),*[cap(a,a+V(.055*i,-.13,-.05),.020,.012) for i in(-1,0,1)],ell(a+V(0,-.07,-.03),(.055,.065,.010),rot('x',21)));sdf('dleg',f,a+V(-.14,-.20,-.12),a+V(.14,.06,.24),.006,M['beak'],xf)
    R=rot('x',-14);hb=lambda P:np.maximum(np.abs(full(P)-.018)-.016,np.abs(((P-H(0,0,.158))@R)[:,2])-.032-.004*np.sin(P[:,0]*60));sdf('band',hb,H(-.3,-.32,.02),H(.3,.3,.32),.006,M['red'],xf)
    for k_ in(0,1):
        n_=30;q=np.linspace(0,1,n_);c=H(0,.18,.15)+np.stack([.05*(2*k_-1)*q*2+.04*np.sin(q*6+k_),.40*q,.10*np.sin(q*5+k_*1.3)+.10*q*(1-2*k_*.6)],1);vv=np.concatenate([c+V(0,.0,.034),c-V(0,0,.034)]);tt=[(i,i+1,n_+i+1) for i in range(n_-1)]+[(i,n_+i+1,n_+i) for i in range(n_-1)];mesh('btail',vv,np.array(tt),M['red'],xf,thick=.008)
    # wings: layered feathers
    def feather(b,d,L,w,nrml,mat_,cc):
        n_=16;q=np.linspace(0,1,n_);prof=w*np.sqrt(np.clip(np.sin(np.pi*np.clip(q*.93+.05,0,1)**.75),0,1));side=nrm(np.cross(d,nrml));c=b+np.outer(q*L,d)-np.outer(.10*L*q**2,nrml);vv=[];col=[]
        for j,u in enumerate((-1,-.5,0,.5,1)): vv.append(c+np.outer(prof*u,side)+nrml*(.010*(1-abs(u))));col.append(cc*(1-.16*q[:,None]**2)*(1-.10*(u==0)))
        vv=np.concatenate(vv);tt=[]
        for j in range(4):
            for i in range(n_-1): a=j*n_+i;tt+=[(a,a+1,a+n_+1),(a,a+n_+1,a+n_)]
        mesh('fe',vv,np.array(tt),mat_,xf,np.concatenate(col))
    for s in(1,-1):
        pts=[V(s*.17,.06,.08),V(s*.40,.12,.26),V(s*.56,.06,.50)];bone=U(.05,cap(pts[0],pts[1],.085,.060),cap(pts[1],pts[2],.060,.035));v,t,_=sdf('wb',bone,np.min(pts,0)-.12,np.max(pts,0)+.12,.01,M['skin'],xf,lambda v:np.tile(Wc*.9,(len(v),1)))
        p=sample(v,t,9000);strands('wdown',p,grad(bone,p)*.4+V(s*.5,.1,.4),.045,M['feather'],xf,Wc,.002,5,jit=.2,clump=.4,nclump=700)
        N=V(0,-1,0)
        for layer,(cnt,L,w,off) in enumerate(((17,.50,.050,.030),(15,.30,.045,.0),(13,.17,.040,-.025))):
            for i in range(cnt):
                u=i/(cnt-1);b=pts[0]+(pts[1]-pts[0])*min(u*2,1)+(pts[2]-pts[1])*max(u*2-1,0);an=np.radians(-38+112*u**1.1+rng.uniform(-2,2));d=nrm(V(s*np.cos(an),.12,np.sin(an)))
                feather(b+V(0,off+.002*i,0),d,L*(.72+.38*u)*rng.uniform(.95,1.05),w,nrm(V(s*.1,-1,.1)),M['feather'],Wc*rng.uniform(.93,1.03))
