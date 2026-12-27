"""Région en relief : terrain réel, forêts instanciées, eau, bâtiments modélisés. Cycles, processeur seul."""
import sys,os,json,math,time;from chemins import *
from human import *
from scipy.ndimage import gaussian_filter as Gs,zoom,distance_transform_edt as edt,label
W0,H0=2048,1366;NX,NY=1536,1536;KM=12.6;U=KM*10/NX  # 1 unité = 100 m
VZ=1.25
def terrain():
    f=donnee('aube_dem2.npz')
    if os.path.exists(f):d=np.load(f);return d['a'],d['w'],d['riv']
    from dem import dem
    a,r=dem(47.572,13.672,KM,14,1.0);a=zoom(a,(NY/a.shape[0],NX/a.shape[1]),order=3);a=Gs(a,.9);gy,gx=np.gradient(Gs(a,1.1),U*100);fl=Gs((np.hypot(gx,gy)<.006).astype(np.float32),1.5)>.7;lb,n=label(fl);sz=np.bincount(lb.ravel());big=[i for i in range(1,n+1) if sz[i]>3500 and abs(np.median(a[lb==i])-508)<3];w=Gs(np.isin(lb,big).astype(np.float32),1.4)>.42;l2,n2=label(~w);s2=np.bincount(l2.ravel());w|=np.isin(l2,[i for i in range(1,n2+1) if s2[i]<90])
    from atlas import flow
    acc,par=flow(Gs(a,2.5)[::3,::3]);riv=np.zeros((NY,NX),np.float32);hh,ww=acc.shape;ac=acc.ravel()
    for c in np.flatnonzero(ac>2600):
        p=par[c]
        if p>=0:
            (i,j),(k,l)=divmod(c,ww),divmod(p,ww)
            for t in np.linspace(0,1,7):y,x=int((i+(k-i)*t)*3+1),int((j+(l-j)*t)*3+1);riv[min(NY-1,y),min(NX-1,x)]=max(riv[min(NY-1,y),min(NX-1,x)],min(3,(ac[c]/2600)**.5))
    np.savez_compressed(f,a=a.astype(np.float32),w=w,riv=riv);return a,w,riv
A,WA,RIV=terrain();RG=json.load(open(donnee('aube.region.json')));LAKE=float(np.median(A[WA]))
rng=np.random.default_rng(5);nz=lambda s:(lambda q:q/q.std())(Gs(rng.normal(0,1,(NY,NX)),s))
gy,gx=np.gradient(Gs(A,1),U*100);SL=np.hypot(gx,gy);DEG=np.degrees(np.arctan(SL));dw=edt(~WA);di=edt(WA)
rough=np.clip((DEG-30)/18,0,1);B=A+rough*(np.abs(nz(1.6))*-5+np.abs(nz(3.4))*-8+np.abs(nz(7))*-10+18)*.9
PATH=np.zeros((NY,NX),np.float32);from PIL import Image,ImageDraw
im=Image.new('L',(NX*3,NY*3));dr=ImageDraw.Draw(im);k=NX*3/W0;OY=(NY-NX*H0/W0)/2
for e in RG['paths']:
    if not e.get('water'):dr.line([(x*k,y*k+OY*3) for x,y in e['pts']],fill=255 if not e.get('wild') else 110,width=6,joint='curve')
PATH=np.asarray(im.resize((NX,NY),Image.LANCZOS))/255.
rv=np.clip(Gs((RIV>0).astype(np.float32)*1.6,1.1)*3.4,0,1);rv[WA]=0;B=B-rv*5
flatp=np.zeros((NY,NX));
def height(x,y):j=np.clip(x/W0*NX,0,NX-1);i=np.clip(y/W0*NX+OY,0,NY-1);return float(B2[int(i),int(j)])
B2=B.copy()
for p in RG['places']:
    if p['kind'] in('arche','ponton','gue'):continue
    j,i=p['x']/W0*NX,p['y']/W0*NX+OY;R=34 if p['kind']=='village' or p['id'] in('refuge','atelier','archive') else 21;yy,xx=np.mgrid[0:NY,0:NX];d=np.hypot(xx-j,yy-i);m=np.clip((R-d)/(R*.55),0,1);m=m*m*(3-2*m);h=np.median(B[(d<R*.6)]);B2=B2*(1-m)+h*m;flatp=np.maximum(flatp,m)
B2=np.where(WA,LAKE-np.minimum(di*3.2,70)-2,np.maximum(B2,LAKE+np.minimum(dw*.8,3)))
wx=lambda x:x/W0*KM*10-KM*5;wy=lambda y:-((y/W0*NX+OY)*U-NY*U/2);wz=lambda h:(h-LAKE)/100*VZ
def world(x,y,h=None):return(wx(x),wy(y),wz(height(x,y) if h is None else h))
def ramp(t,st):p=[s[0] for s in st];return np.dstack([np.interp(t,p,[s[1][i] for s in st]) for i in range(3)])
def scene(objects=True,state=None,trees=True):
    al=(A-A.min())/(A.max()-A.min());n1,n2,n3=nz(2),nz(9),nz(30);g=np.clip(al+.05*n2+.05*n3,0,1);C=ramp(g,[(0,(.085,.110,.042)),(.16,(.115,.130,.050)),(.36,(.165,.155,.068)),(.6,(.175,.155,.09)),(.8,(.23,.215,.18)),(1,(.34,.34,.33))]);C*=(1+.16*n1+.12*n2)[...,None]
    rk=np.clip((DEG+3*n1-33)/9,0,1)[...,None];st=np.sin(A/9+1.6*n2)*.5+.5;RK=np.array([.20,.19,.175])*(.88+.10*st+.12*n1)[...,None];C=C*(1-rk)+RK*rk
    sn=np.clip((A-1790+70*n2-(DEG-25)*9)/120,0,1)[...,None];C=C*(1-sn)+np.array([.80,.83,.88])*sn
    gr=np.clip(1-dw/5,0,1)[...,None]*.7;C=C*(1-gr)+np.array([.26,.24,.20])*gr;fl=flatp[...,None]*.55;C=C*(1-fl)+np.array([.16,.135,.085])*fl
    pt=np.clip(PATH*1.5,0,1)[...,None]*.85;C=C*(1-pt)+np.array([.42,.35,.25])*pt;r3=rv[...,None];C=C*(1-r3)+np.array([.075,.135,.135])*r3;C=np.clip(C,.004,.95)
    X,Y=np.meshgrid((np.arange(NX)+.5)*U-KM*5,-((np.arange(NY)+.5)*U-NY*U/2));V=np.stack([X,Y,wz(B2)],-1).reshape(-1,3).astype(np.float32);idx=np.arange(NX*NY).reshape(NY,NX);F=np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
    me=bpy.data.meshes.new('sol');me.vertices.add(len(V));me.vertices.foreach_set('co',V.ravel());me.loops.add(F.size);me.loops.foreach_set('vertex_index',F.ravel().astype(np.int32));me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,F.size,4,dtype=np.int32));me.update(calc_edges=True);me.shade_smooth()
    ca=me.color_attributes.new('alb','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.dstack([C,1-.72*rv]).astype(np.float32).ravel());o=bpy.data.objects.new('sol',me);bpy.context.collection.objects.link(o)
    m=bpy.data.materials.new('sol');m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N['Principled BSDF'];at=N.new('ShaderNodeVertexColor');at.layer_name='alb';L.new(at.outputs['Color'],b.inputs['Base Color']);L.new(at.outputs['Alpha'],b.inputs['Roughness']);b.inputs['Specular IOR Level'].default_value=.25;tc=N.new('ShaderNodeTexCoord');t=N.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=9;t.inputs['Detail'].default_value=10;L.new(tc.outputs['Object'],t.inputs['Vector']);h=N.new('ShaderNodeBump');h.inputs['Strength'].default_value=.55;h.inputs['Distance'].default_value=.05;L.new(t.outputs['Fac'],h.inputs['Height']);L.new(h.outputs['Normal'],b.inputs['Normal']);me.materials.append(m)
    # eau
    bpy.ops.mesh.primitive_plane_add(size=KM*10*1.02,location=(0,0,0));w=bpy.context.object;w.name='eau';q=bpy.data.materials.new('eau');q.use_nodes=True;N=q.node_tree.nodes;L=q.node_tree.links;b=N['Principled BSDF'];b.inputs['Base Color'].default_value=(.012,.060,.075,1);b.inputs['Roughness'].default_value=.10;b.inputs['Transmission Weight'].default_value=.35;b.inputs['IOR'].default_value=1.33;tc=N.new('ShaderNodeTexCoord');t=N.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=3.2;t.inputs['Detail'].default_value=9;L.new(tc.outputs['Object'],t.inputs['Vector']);h=N.new('ShaderNodeBump');h.inputs['Strength'].default_value=.16;h.inputs['Distance'].default_value=.05;L.new(t.outputs['Fac'],h.inputs['Height']);L.new(h.outputs['Normal'],b.inputs['Normal']);w.data.materials.append(q)
    if trees:
        gm=mat('sapin',(.040,.066,.030),.9,var=.3);vs=[]
        for v in range(3):
            Vt=[];Ft=[];r=np.random.default_rng(v)
            for l in range(5):
                z0=.10+l*.165;ra=.30*(1-l/5.6);n=9;b0=len(Vt)
                for i in range(n):a=i/n*6.283+l;q2=ra*(1 if i%2 else .66)*(1+.2*r.random());Vt.append((q2*math.cos(a),q2*math.sin(a),z0-.03*(i%2)))
                Vt.append((0,0,z0+.34*(1-l*.09)));Ft+=[(b0+i,b0+(i+1)%n,b0+n) for i in range(n)]
            t=mesh('sap%d'%v,Vt,Ft,gm,smooth=False);t.location=(0,0,-500);vs.append(t)
        co=bpy.data.collections.new('sapins');[ (co.objects.link(t),bpy.context.collection.objects.unlink(t)) for t in vs];bpy.context.scene.collection.children.link(co)
        n4=nz(14);pr=np.clip(.75+.55*n4-.9*np.clip((A-1380)/330,0,1)-np.clip((DEG-34)/10,0,1)*1.3-.35*(DEG<9)*(al<.2),0,1);pr[WA|(dw<2.2)]=0;pr*=(1-np.clip(PATH*3,0,1))*(1-np.clip(flatp*1.8,0,1))*(rv<.15);pr=np.clip(pr**1.3*.085*DENS,0,.62);sel=rng.random((NY,NX))<pr;I,J=np.nonzero(sel);j=J+rng.random(len(J));i=I+rng.random(len(I));z=B2[I,J];P=np.c_[(j)*U-KM*5,-(i*U-NY*U/2),wz(z)-.02]
        for l in range(5):
            pass
        pm=bpy.data.meshes.new('pts');pm.from_pydata(P.tolist(),[],[]);s=pm.attributes.new('sc','FLOAT','POINT');s.data.foreach_set('value',((.50+.45*rng.random(len(P)))*(1-.35*np.clip((z-1200)/400,0,1))).astype(np.float32));po=bpy.data.objects.new('foret',pm);bpy.context.collection.objects.link(po)
        ng=bpy.data.node_groups.new('g','GeometryNodeTree');ng.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');ng.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry');N=ng.nodes;L=ng.links;a=N.new('NodeGroupInput');z2=N.new('NodeGroupOutput');mp=N.new('GeometryNodeMeshToPoints');ip=N.new('GeometryNodeInstanceOnPoints');ci=N.new('GeometryNodeCollectionInfo');ci.inputs['Collection'].default_value=co;ci.inputs['Separate Children'].default_value=True;ci.inputs['Reset Children'].default_value=True;ip.inputs['Pick Instance'].default_value=True;na=N.new('GeometryNodeInputNamedAttribute');na.data_type='FLOAT';na.inputs['Name'].default_value='sc';rv2=N.new('FunctionNodeRandomValue');rv2.data_type='FLOAT_VECTOR';rv2.inputs[0].default_value=(0,0,0);rv2.inputs[1].default_value=(.08,.08,6.28)
        L.new(a.outputs[0],mp.inputs['Mesh']);L.new(mp.outputs['Points'],ip.inputs['Points']);L.new(ci.outputs[0],ip.inputs['Instance']);L.new([o2 for o2 in na.outputs if o2.enabled][0],ip.inputs['Scale']);L.new(rv2.outputs[0],ip.inputs['Rotation']);L.new(ip.outputs[0],z2.inputs[0]);x=po.modifiers.new('g','NODES');x.node_group=ng;print('arbres',len(P))
    if objects:
        import places;places.build(world,height,state or {})
def light(day=True):
    sc=bpy.context.scene;w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.30,.45,.72,1);b.inputs[1].default_value=.8
    s=bpy.data.lights.new('soleil','SUN');s.energy=5.2;s.color=(1,.80,.56);s.angle=.012;o=bpy.data.objects.new('soleil',s);el,az=math.radians(36),math.radians(296);d=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)));o.rotation_euler=d.to_track_quat('Z','Y').to_euler();sc.collection.objects.link(o)
DENS=1
TILT=math.radians(31);OW=KM*10*.97;CY=1.5
def camera(rx,ry):
    sc=bpy.context.scene;c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=OW;c.clip_end=900;c.clip_start=1;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);cy=CY;d=300;o.location=(0,cy-math.sin(TILT)*d,math.cos(TILT)*d+3);o.rotation_euler=(TILT,0,0);sc.camera=o;sc.render.resolution_x=rx;sc.render.resolution_y=ry
def project(p,rx,ry):
    x,y,z=p;cy=CY;sx=x/OW*rx+rx/2;v=(y-cy)*math.cos(TILT)+(z-3)*math.sin(TILT);return sx,ry/2-v/OW*rx
def render(path,spp):
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.render.threads_mode='FIXED';sc.render.threads=int(os.environ.get('ATLAS_FILS','3'));sc.cycles.samples=spp;sc.cycles.use_adaptive_sampling=True;sc.cycles.adaptive_threshold=.03;sc.cycles.use_denoising=True;sc.cycles.max_bounces=5;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.view_settings.exposure=.55;sc.render.filepath=os.path.abspath(path);t=time.time();bpy.ops.render.render(write_still=True);print('rendu',path,round(time.time()-t,1),'s')
if __name__=='__main__':
    t=time.time();bpy.ops.wm.read_factory_settings(use_empty=True);S=json.loads(sys.argv[3]) if len(sys.argv)>3 else None;scene(objects=S is not None,state=S);light();rs=(sys.argv[4].split('x') if len(sys.argv)>4 else (1200,800));camera(int(rs[0]),int(rs[1]));print('scène',round(time.time()-t,1));rx,ry=int(rs[0]),int(rs[1])
    json.dump({'places':{p['id']:[round(q,1) for q in project(world(p['x'],p['y']),2048,1366)] for p in RG['places']},'paths':{i:[[round(q,1) for q in project(world(x,y,LAKE if e.get('water') else None),2048,1366)] for x,y in e['pts'][::1]] for i,e in enumerate(RG['paths'])}},open(donnee('proj.json'),'w'))
    render(sys.argv[1],int(sys.argv[2]))
