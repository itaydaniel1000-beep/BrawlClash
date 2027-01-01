import sys;sys.path.insert(0,'.')
from lib import *
def setup(w=W,h=H,samples=64,dof=True,fstop=2.0,focus=4.9):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.device='CPU';c.samples=samples;c.use_denoising=True;c.use_adaptive_sampling=True;c.adaptive_threshold=.02
    c.max_bounces=8;c.transparent_max_bounces=16;c.sample_clamp_indirect=6;s.render.film_transparent=True;s.render.resolution_x,s.render.resolution_y=w,h;s.render.resolution_percentage=100
    s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='16';s.render.image_settings.color_mode='RGBA'
    cd=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cd);s.collection.objects.link(co);s.camera=co;cd.lens=LENS;cd.sensor_width=36;co.location=(0,0,CZ);co.rotation_euler=(np.pi/2+PITCH,0,0);cd.clip_end=2000
    cd.dof.use_dof=dof;cd.dof.focus_distance=focus;cd.dof.aperture_fstop=fstop
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;nt=wd.node_tree;bg_=nt.nodes.get('Background') or nt.nodes.new('ShaderNodeBackground')
    out=nt.nodes.get('World Output') or nt.nodes.new('ShaderNodeOutputWorld');nt.links.new(bg_.outputs[0],out.inputs[0])
    e=nt.nodes.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(__import__('os').path.abspath('hdri/s_1k.hdr'))
    tc=nt.nodes.new('ShaderNodeTexCoord');mp=nt.nodes.new('ShaderNodeMapping');mp.inputs['Rotation'].default_value=(0,0,np.radians(52.2));nt.links.new(tc.outputs['Generated'],mp.inputs[0]);nt.links.new(mp.outputs[0],e.inputs[0])
    mx=nt.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=1;nt.links.new(e.outputs[0],mx.inputs[6]);mx.inputs[7].default_value=(1,.86,.74,1);nt.links.new(mx.outputs[2],bg_.inputs[0]);bg_.inputs[1].default_value=.38
    return s
def lamp(kind,loc,to,col,e,size=1):
    l=bpy.data.lights.new('l',kind);l.energy=e;l.color=col;o=bpy.data.objects.new('l',l);bpy.context.scene.collection.objects.link(o);o.location=loc
    if kind=='AREA': l.size=size
    if kind=='SUN': l.angle=np.radians(size)
    from mathutils import Vector;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();return o
def lights():
    lamp('SUN',(3,20,9),(0,5,1),(1,.50,.20),8,2)                # low sunset behind heroes
    lamp('AREA',(-3.2,.2,4.2),(0,5,1.7),(1,.87,.72),95,1.6)     # key
    lamp('AREA',(5,2.5,2.2),(.5,5,1.4),(.30,.72,1),90,2.5)      # teal fill
    lamp('AREA',(-4.5,8,3.5),(0,5,1.8),(1,.42,.12),420,1.5)     # orange kicker
def ground():
    bpy.ops.mesh.primitive_plane_add(size=200);o=bpy.context.object;o.is_shadow_catcher=True
def render(path): bpy.context.scene.render.filepath=path;bpy.ops.render.render(write_still=True)
def view(path,out,ev=1.,bgc=(.25,.27,.3)):
    from PIL import Image
    im=bpy.data.images.load(path);w,h=im.size;a=np.array(im.pixels[:],np.float32).reshape(h,w,4)[::-1];c=a[...,:3]*ev+np.array(bgc)*(1-a[...,3:]);c=np.clip(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0,1)**(1/2.2);Image.fromarray((c*255).astype('u1')).save(out)
