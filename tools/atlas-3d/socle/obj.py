"""Objets d'inventaire, fond transparent."""
import sys,os;from chemins import *;from human import *;import places
def lathe(prof,m,n=96,sub=1):
    P=np.array([[(r*math.cos(t),r*math.sin(t),z) for t in np.linspace(0,6.2832,n,endpoint=False)] for r,z in prof]);return grid('l',P,m,close=True,sub=sub)
def rope(pts,r,m):
    p=np.array(pts);t=np.gradient(p,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True);u=np.cross(t,[.1,.2,1.]);u/=np.linalg.norm(u,axis=1,keepdims=True);v=np.cross(t,u);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]
    for k in range(3):a=s/(r*7)*6.283+k*2.094;tube('b',(p+(u*np.cos(a)[:,None]+v*np.sin(a)[:,None])*r*.52).tolist(),r*.60,m)
def smooth(P,n):
    from scipy.interpolate import splprep,splev;t,_=splprep(np.array(P).T,s=0,k=3);return np.array(splev(np.linspace(0,1,n),t)).T
def make(k):
    le=mat('cuir',(.13,.062,.028),.5,bump=.7,scale=28,var=.28);bz=mat('bronze',(.30,.19,.075),.36,1,bump=.35,scale=14,var=.4);ch=mat('chanvre',(.40,.30,.17),.92,sheen=.3,bump=.8,scale=170,var=.22);dk=mat('ficelle',(.05,.035,.022),.8)
    if k=='lanterne':lantern((0,0,.13),1.0);return .15
    if k=='corde':
        r=np.random.default_rng(3);pts=[]
        for t in np.linspace(0,6.283*7,620):q=t/6.283;pts.append((( .092+.008*math.sin(q*2.1))*math.cos(t),-.02+.0085*q+.006*math.sin(3*t+q),(.118+.008*math.cos(q*1.7))*math.sin(t)))
        rope(pts,.0088,ch);w=[(.040*math.cos(t)*.55,.012+.050*math.sin(t),.088+.0105*t/6.283*1.0) for t in np.linspace(0,6.283*5,300)];rope(w,.0085,ch);rope(smooth([(.02,.05,.13),(.05,.03,.17),(.10,-.02,.15),(.13,-.03,.08)],80),.0085,ch);return .155
    if k=='gourde':
        lathe([(.002,-.13),(.05,-.128),(.075,-.10),(.084,-.055),(.080,-.01),(.062,.035),(.036,.066),(.025,.082),(.024,.105),(.029,.108),(.029,.116),(.018,.118)],le,sub=2);lathe([(.0175,.112),(.0175,.140),(.021,.142),(.021,.150),(.002,.152)],mat('liege',(.30,.19,.10),.9,bump=.7,scale=120))
        for z,r in((.075,.030),(.079,.0295),(.083,.0285)):tube('c',[(r*math.cos(t),r*math.sin(t),z) for t in np.linspace(0,6.283,40)],.0028,ch,True)
        for a0 in(0,3.1416):tube('st',[(r*1.012*math.cos(a0),r*1.012*math.sin(a0),z) for r,z in((.03,.07),(.062,.035),(.080,-.01),(.084,-.055),(.075,-.10),(.045,-.128))],.0022,ch)
        tube('sg',smooth([(-.029,0,.10),(-.075,.02,.13),(-.112,.02,.06),(-.118,.0,-.01),(-.103,-.01,-.055),(-.082,-.012,-.062)],90).tolist(),.0055,le);return .155
    if k=='cloche':
        lathe([(.100,-.115),(.104,-.112),(.100,-.098),(.086,-.075),(.074,-.03),(.066,.02),(.055,.055),(.034,.075),(.002,.080)],bz,sub=2);lathe([(.096,-.115),(.080,-.076),(.068,-.03),(.060,.02),(.002,.06)],bz)
        for z,r in((-.088,.0935),(.012,.0675),(.018,.0665)):tube('f',[(r*math.cos(t),r*math.sin(t),z) for t in np.linspace(0,6.283,60)],.0022,bz,True)
        tube('an',[(.030*math.cos(t),0,.082+.036*math.sin(t)) for t in np.linspace(0,3.1416,20)],.0065,bz);bpy.ops.mesh.primitive_uv_sphere_add(radius=.020,location=(.012,0,-.122));o=bpy.context.object;o.data.materials.append(bz);o.data.shade_smooth();tube('bt',[(0,0,.03),(.012,0,-.11)],.005,bz);rope(smooth([(-.012,0,.114),(.0,.004,.128),(.05,.01,.142),(.10,0,.10),(.118,-.02,.02)],70),.0052,ch);return .15
def cadre(k):
    bpy.ops.wm.read_factory_settings(use_empty=True);R=make(k);sc=bpy.context.scene;w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.5,.62,.75,1);w.node_tree.nodes['Background'].inputs[1].default_value=.35
    for loc,e,c,s in(((-.55,-.6,.75),9,(1,.82,.62),.35),((.7,.35,.5),7,(.60,.78,1),.5),((.1,-.9,-.1),1.2,(1,1,1),.8)):
        l=bpy.data.lights.new('a','AREA');l.energy=e;l.color=c;l.size=s;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
    cd=bpy.data.cameras.new('c');cd.lens=85;co=bpy.data.objects.new('c',cd);sc.collection.objects.link(co);co.location=(.22,-1.0,.30);co.location*=R/.155;co.rotation_euler=(Vector((0,0,.0))-co.location).to_track_quat('-Z','Y').to_euler();sc.camera=co;sc.render.engine='CYCLES';sc.cycles.samples=int(sys.argv[1]);sc.cycles.use_denoising=True;sc.render.film_transparent=True;sc.render.resolution_x=sc.render.resolution_y=460;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.render.filepath=os.path.abspath('o_'+k+'.png');bpy.ops.render.render(write_still=True);print('ok',k)
if __name__=='__main__':
    for k in sys.argv[2:]:cadre(k)
