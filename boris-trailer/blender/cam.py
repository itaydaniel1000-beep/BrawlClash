import numpy as np
W,H=1920,1080; LENS=28.; PITCH=np.radians(6.5); CZ=1.0
def load_hdr(p):
    import bpy
    im=bpy.data.images.load(p); w,h=im.size
    a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); return a.reshape(h,w,4)[::-1,:,:3].copy()
def rays(w=W,h=H):
    x=(np.arange(w)+.5-w/2)/w*36/LENS; y=-(np.arange(h)+.5-h/2)/w*36/LENS
    X,Y=np.meshgrid(x,y); c,s=np.cos(PITCH),np.sin(PITCH)
    d=np.stack([X,c-Y*s,s+Y*c],-1); return d/np.linalg.norm(d,axis=-1,keepdims=True)
def project(p):
    p=np.asarray(p,float)-[0,0,CZ]; c,s=np.cos(PITCH),np.sin(PITCH)
    dep=p[1]*c+p[2]*s; up=-p[1]*s+p[2]*c
    return W/2+p[0]/dep*LENS/36*W, H/2-up/dep*LENS/36*W
def bg(hdr,u0,w=W,h=H):
    from scipy.ndimage import map_coordinates
    d=rays(w,h); az=np.arctan2(d[...,0],d[...,1]); el=np.arcsin(d[...,2])
    hh,ww,_=hdr.shape; U=((u0+az/(2*np.pi))%1)*ww-.5; V=(.5-el/np.pi)*hh-.5
    return np.stack([map_coordinates(hdr[...,i],[V,U],order=1,mode='grid-wrap') for i in range(3)],-1)
