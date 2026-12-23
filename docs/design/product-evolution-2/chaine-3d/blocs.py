"""Les cinq feuilles du monde : blocs de relief réel, découpés et éclairés comme des maquettes."""
import sys,os,math,time,numpy as np;sys.path[:0]=['.','../atlas']
from human import *
from scipy.ndimage import gaussian_filter as Gs,zoom
name,out,spp,night=sys.argv[1],sys.argv[2],int(sys.argv[3]),len(sys.argv)>4
PAL={'aube':[(0,(.085,.115,.042)),(.25,(.13,.14,.055)),(.6,(.19,.17,.10)),(.85,(.26,.24,.21)),(1,(.7,.73,.78))],
'marees':[(0,(.12,.15,.07)),(.2,(.15,.16,.08)),(.5,(.20,.19,.15)),(1,(.42,.43,.44))],
'obsidienne':[(0,(.035,.034,.036)),(.35,(.06,.052,.048)),(.7,(.11,.075,.055)),(1,(.20,.09,.05))],
'aurores':[(0,(.42,.48,.56)),(.4,(.62,.68,.76)),(1,(.85,.88,.94))],
'cime':[(0,(.10,.12,.07)),(.3,(.24,.23,.21)),(.55,(.55,.58,.64)),(1,(.88,.91,.96))]}[name]
d=np.load(f'../atlas/out/{name}.npz');A=d[d.files[0]].astype(np.float32);WA=None
for k in d.files:
    if d[k].dtype==bool and d[k].shape==A.shape:WA=d[k]
h,w=A.shape;s=min(h,w);x0=(w-s)//2;y0=(h-s)//2;A=A[y0:y0+s,x0:x0+s];WA=WA[y0:y0+s,x0:x0+s] if WA is not None else A<A.min()+.5
N=640;A=zoom(A,N/s,order=1)[:N,:N];WA=zoom(WA.astype(np.float32),N/s,order=1)[:N,:N]>.5;N=A.shape[0]
S=10.;lo,hi=np.percentile(A,.3),np.percentile(A,99.8);Z=(A-lo)/(hi-lo);H=Z*{'aube':1.9,'marees':1.7,'obsidienne':1.5,'aurores':2.1,'cime':3.0}[name]
rng=np.random.default_rng(3);nz=lambda q:(lambda v:v/v.std())(Gs(rng.normal(0,1,(N,N)),q));gy,gx=np.gradient(H,S/N);sl=np.degrees(np.arctan(np.hypot(gx,gy)))
g=np.clip(Z+.04*nz(6)+.03*nz(16),0,1);C=np.dstack([np.interp(g,[p[0] for p in PAL],[p[1][i] for p in PAL]) for i in range(3)])*(1+.10*nz(1.5))[...,None]
rk=np.clip((sl+4*nz(2)-36)/12,0,1)[...,None];C=C*(1-rk)+np.array((.17,.165,.155) if name!='obsidienne' else (.05,.045,.045))*rk*(.9+.1*np.sin(A/11)[...,None])
wl=float(np.median(H[WA])) if WA.sum()>200 else None
if wl is not None:H=np.where(WA,wl-.12,np.maximum(H,wl+.01))
C=np.clip(C,.004,.95)
bpy.ops.wm.read_factory_settings(use_empty=True)
X,Y=np.meshgrid((np.arange(N)/(N-1)-.5)*S,-(np.arange(N)/(N-1)-.5)*S);V=np.stack([X,Y,H],-1).reshape(-1,3);ix=np.arange(N*N).reshape(N,N);F=np.stack([ix[:-1,:-1],ix[1:,:-1],ix[1:,1:],ix[:-1,1:]],-1).reshape(-1,4)
col=C.reshape(-1,3);base=-.75;rim=np.concatenate([ix[0,:],ix[1:,-1],ix[-1,-2::-1],ix[-2:0:-1,0]]);n0=len(V);n=len(rim)
rows=[V[rim]*[1,1,0]+np.c_[np.zeros((n,2)),V[rim][:,2]*(1-t)+base*t] for t in(.02,.33,.66,1)];SV=np.concatenate(rows);SF=[]
prev=rim
for r in range(4):
    cur=n0+r*n+np.arange(n);SF.append(np.stack([prev,np.roll(prev,-1),np.roll(cur,-1),cur],-1));prev=cur
V=np.concatenate([V,SV]);F=np.concatenate([F]+SF);st=np.sin(SV[:,2]*16+SV[:,0]*.7+rng.normal(0,.2,len(SV)))[:,None]*.012;soil=np.clip(np.array([[.085,.072,.06]])+st,.01,1);col=np.concatenate([col,soil])
me=bpy.data.meshes.new('b');me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype(np.float32).ravel());me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel().astype(np.int32));me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype=np.int32));me.update(calc_edges=True);me.shade_smooth()
ca=me.color_attributes.new('alb','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.c_[col,np.ones(len(col))].astype(np.float32).ravel());o=bpy.data.objects.new('b',me);bpy.context.collection.objects.link(o)
m=bpy.data.materials.new('b');m.use_nodes=True;Nn=m.node_tree.nodes;L=m.node_tree.links;b=Nn['Principled BSDF'];at=Nn.new('ShaderNodeVertexColor');at.layer_name='alb';L.new(at.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.55 if name=='obsidienne' else .9;me.materials.append(m)
if wl is not None:
    bpy.ops.mesh.primitive_plane_add(size=S*.9995,location=(0,0,wl-.02));p=bpy.context.object;q=bpy.data.materials.new('e');q.use_nodes=True;b=q.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(.012,.075,.095,1);b.inputs['Roughness'].default_value=.12;p.data.materials.append(q)
if name=='obsidienne':
    pk=[np.unravel_index(i,Z.shape) for i in np.argsort(Z.ravel())[::-1][::400][:3]]
sc=bpy.context.scene;wd=bpy.data.worlds.new('w');sc.world=wd;wd.use_nodes=True;bg=wd.node_tree.nodes['Background'];bg.inputs[0].default_value=(.10,.20,.38,1) if night else (.34,.46,.68,1);bg.inputs[1].default_value=.95 if night else .75
sn=bpy.data.lights.new('s','SUN');sn.energy=2.1 if night else 5;sn.color=(.55,.72,1) if night else (1,.80,.56);sn.angle=.02;so=bpy.data.objects.new('s',sn);el,az=math.radians(33),math.radians(292);v=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)));so.rotation_euler=v.to_track_quat('Z','Y').to_euler();sc.collection.objects.link(so)
c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=14.8;co=bpy.data.objects.new('c',c);sc.collection.objects.link(co);T=math.radians(52);R=math.radians(38);D=60;co.location=(math.sin(R)*math.sin(T)*D,-math.cos(R)*math.sin(T)*D,math.cos(T)*D+.4);co.rotation_euler=(T,0,R);sc.camera=co
sc.render.resolution_x=1000;sc.render.resolution_y=760;sc.render.film_transparent=True;sc.render.engine='CYCLES';sc.cycles.samples=spp;sc.cycles.use_denoising=True;sc.cycles.max_bounces=4;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.5;sc.render.image_settings.color_mode='RGBA';sc.render.filepath=os.path.abspath(out);t=time.time();bpy.ops.render.render(write_still=True);print('rendu',out,round(time.time()-t,1),'s')
