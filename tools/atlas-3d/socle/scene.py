"""Scène narrative : personnages en premier plan, vrai relief derrière. usage: scene.py sortie.png spp WxH plan"""
import sys,os;from chemins import *;import land;from land import *;import time
ALIAS={'hero':('porteur-aucune',1.07),'isaure':('isaure-debout',1.0),'porte':('porteur-tient',1.07),'osmin':('osmin',1.05),'renard':('renard-dos',1.80)}
def append(f,loc,rot,s=1):
    """Les personnages cousus de l'application (voyageurs.py, renard_scenes.py) : ils ont remplacé ceux de hero.py et de human.py."""
    from decors import importer
    n,e=ALIAS[f];return importer(n,loc,rot,e*s)
def fog(m,col,D,h0,hs):
    N=m.node_tree.nodes;L=m.node_tree.links;out=[n for n in N if n.type=='OUTPUT_MATERIAL'][0];src=out.inputs['Surface'].links[0].from_socket;cd=N.new('ShaderNodeCameraData');g=N.new('ShaderNodeNewGeometry');s=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],s.inputs[0]);a=N.new('ShaderNodeMath');a.operation='DIVIDE';a.inputs[1].default_value=-D;L.new(cd.outputs['View Distance'],a.inputs[0])
    z=N.new('ShaderNodeMapRange');z.interpolation_type='SMOOTHSTEP';z.inputs['From Min'].default_value=h0;z.inputs['From Max'].default_value=hs;z.inputs['To Min'].default_value=2.6;z.inputs['To Max'].default_value=.55;L.new(s.outputs['Z'],z.inputs['Value']);b=N.new('ShaderNodeMath');b.operation='MULTIPLY';L.new(a.outputs[0],b.inputs[0]);L.new(z.outputs[0],b.inputs[1]);e=N.new('ShaderNodeMath');e.operation='EXPONENT';L.new(b.outputs[0],e.inputs[0]);em=N.new('ShaderNodeEmission');em.inputs[0].default_value=(*col,1);em.inputs[1].default_value=1;mx=N.new('ShaderNodeMixShader');L.new(e.outputs[0],mx.inputs[0]);L.new(em.outputs[0],mx.inputs[1]);L.new(src,mx.inputs[2]);L.new(mx.outputs[0],out.inputs['Surface'])
def ledge(R=9,n=260,seed=3,hole=None):
    r=np.random.default_rng(seed);x=np.linspace(-R,R,n);X,Y=np.meshgrid(x,x);f=lambda s:(lambda q:q/q.std())(Gs(r.normal(0,1,(n,n)),s));Z=.05*f(14)+.018*f(4)+.007*f(1.4);d=np.hypot(X*.62,Y-.2);edge=2.35+.35*f(10)+.12*f(3);Z-=np.clip(d-edge,0,9)**1.25*1.35;rk=np.clip((d-edge+.9)/.5+.35*f(5),0,1);Z+=rk*np.abs(f(3))*.035;P=np.dstack([X,Y,Z]);m=mat('roche',(.075,.067,.055),.95,bump=1,scale=16,var=.28);o=grid('saillie',P,m);return o,X,Y,Z,rk
def tufts(X,Y,Z,rk,n=5200,seed=1):
    r=np.random.default_rng(seed);vs=[];gm=mat('herbe',(.115,.115,.035),.85,var=.35);gm.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value=.0
    for v in range(4):
        V=[];F=[]
        for b in range(26):
            a=r.uniform(0,6.28);l=r.uniform(.07,.19);w=r.uniform(.0012,.0024);bx,by=r.normal(0,.022,2);le=r.uniform(.15,.75);k=len(V)
            for j in range(4):t=j/3;ww=w*(1-t*.9);cx,cy=bx+math.cos(a)*l*le*t*t,by+math.sin(a)*l*le*t*t;V+=[(cx-math.sin(a)*ww,cy+math.cos(a)*ww,l*t*(1-.25*le*t)),(cx+math.sin(a)*ww,cy-math.cos(a)*ww,l*t*(1-.25*le*t))]
            F+=[(k+2*j,k+2*j+1,k+2*j+3,k+2*j+2) for j in range(3)]
        o=mesh('t%d'%v,V,F,gm,smooth=False);o.location=(0,0,-900);vs.append(o)
    co=bpy.data.collections.new('touffes');[(co.objects.link(o),bpy.context.collection.objects.unlink(o)) for o in vs];bpy.context.scene.collection.children.link(co);N=X.shape[0];w=(1-rk)*(np.hypot(X*.62,Y)<3)+.02;w=w/w.sum();ix=r.choice(N*N,n,p=w.ravel());st=X[0,1]-X[0,0];P=np.c_[X.ravel()[ix]+r.uniform(-.5,.5,n)*st,Y.ravel()[ix]+r.uniform(-.5,.5,n)*st,Z.ravel()[ix]-.006];inst(P,r.uniform(.5,1.25,n),co)
def inst(P,sc,co,tilt=.12):
    pm=bpy.data.meshes.new('p');pm.from_pydata(P.tolist(),[],[]);a=pm.attributes.new('sc','FLOAT','POINT');a.data.foreach_set('value',np.asarray(sc,np.float32));po=bpy.data.objects.new('p',pm);bpy.context.collection.objects.link(po);ng=bpy.data.node_groups.new('g','GeometryNodeTree');ng.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');ng.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry');N=ng.nodes;L=ng.links;i=N.new('NodeGroupInput');o=N.new('NodeGroupOutput');mp=N.new('GeometryNodeMeshToPoints');ip=N.new('GeometryNodeInstanceOnPoints');ci=N.new('GeometryNodeCollectionInfo');ci.inputs['Collection'].default_value=co;ci.inputs['Separate Children'].default_value=True;ci.inputs['Reset Children'].default_value=True;ip.inputs['Pick Instance'].default_value=True;na=N.new('GeometryNodeInputNamedAttribute');na.data_type='FLOAT';na.inputs['Name'].default_value='sc';rv=N.new('FunctionNodeRandomValue');rv.data_type='FLOAT_VECTOR';rv.inputs[0].default_value=(-tilt,-tilt,0);rv.inputs[1].default_value=(tilt,tilt,6.28);L.new(i.outputs[0],mp.inputs['Mesh']);L.new(mp.outputs['Points'],ip.inputs['Points']);L.new(ci.outputs[0],ip.inputs['Instance']);L.new([q for q in na.outputs if q.enabled][0],ip.inputs['Scale']);L.new(rv.outputs[0],ip.inputs['Rotation']);L.new(ip.outputs[0],o.inputs[0]);po.modifiers.new('g','NODES').node_group=ng;return po
def fox(loc,rot,s=1):
    """Renard assis, de dos : boules fusionnées puis fourrure."""
    mb=bpy.data.metaballs.new('rn');mb.resolution=.012;mb.render_resolution=.012;mb.threshold=.35;o=bpy.data.objects.new('rn',mb);bpy.context.collection.objects.link(o)
    def b(x,y,z,r,sx=1,sy=1,sz=1,rot=None):e=mb.elements.new(type='ELLIPSOID');e.co=(x,y,z);e.radius=r;e.size_x,e.size_y,e.size_z=sx*.5,sy*.5,sz*.5;e.rotation=rot or (1,0,0,0)
    for t in np.linspace(0,1,8):b(0,.05-.13*t,.09+.25*t,.20-.075*t,.9,1,1)
    for q in(-1,1):b(q*.055,.04,.07,.13,.8,1.2,.9);b(q*.038,-.13,.10,.07,.7,.8,2.4);b(q*.04,-.17,.015,.05,.8,1.5,.6);b(q*.075,-.01,.018,.06,.8,1.9,.6)
    b(0,-.10,.36,.12,1,1,1.1);b(0,-.125,.425,.115,1.1,1.1,.92);b(0,-.20,.405,.062,.8,1.6,.7);b(0,-.255,.398,.034,.8,1.4,.8)
    for t in np.linspace(0,1,13):a=.4+t*2.3;b(.10*math.sin(a)*1.9+.02,.14+.10*math.cos(a)-.05*t,.045+.012*t,.085+.055*math.sin(t*3.0)-.03*t,1,1,.9)
    bpy.context.view_layer.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));bpy.data.objects.remove(o);f=bpy.data.objects.new('renard',me);bpy.context.collection.objects.link(f);V=[];F=[]
    m=mat('poil',(.40,.42,.43),.75,sheen=.4,var=.32);me.materials.clear();me.materials.append(m);me.shade_smooth();E=[]
    for q in(-1,1):
        c=np.array([q*.052,-.105,.468]);n=14;V=[];F=[]
        for i in range(6):
            t=i/5;w=.036*(1-t)**.75+.001
            for j in range(n):a=j/n*6.283;V.append(tuple(c+np.array([math.cos(a)*w+q*.018*t,math.sin(a)*w*.45,.088*t])))
        F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(5) for j in range(n)];e=mesh('or',V,F,m);E.append(e)
    dk=mat('poil2',(.06,.06,.065),.8);r=np.random.default_rng(0);P=[];nn=[];me.calc_loop_triangles();tv=np.array([[me.vertices[i].co[:] for i in t.vertices] for t in me.loop_triangles]);tn=np.array([t.normal[:] for t in me.loop_triangles]);ar=np.array([t.area for t in me.loop_triangles]);N=15000;ix=r.choice(len(ar),N,p=ar/ar.sum());u=r.random((N,2));u=np.where(u.sum(1,keepdims=True)>1,1-u,u);P=tv[ix,0]+u[:,:1]*(tv[ix,1]-tv[ix,0])+u[:,1:]*(tv[ix,2]-tv[ix,0]);nn=tn[ix];tail=(P[:,1]>.02)&(P[:,2]<.13);ln=np.where(tail,.052,.024)*r.uniform(.7,1.3,N);dw=np.array([0,.25,-.9]);dr=nn*.75+dw*.6+r.normal(0,.16,(N,3));dr/=np.linalg.norm(dr,axis=1,keepdims=True);sd=np.cross(dr,r.normal(0,1,(N,3)));sd/=np.linalg.norm(sd,axis=1,keepdims=True);w=.0013;V=np.stack([P-sd*w,P+sd*w,P+dr*ln[:,None]*.55+sd*w*.7+nn*ln[:,None]*.1,P+dr*ln[:,None]*.55-sd*w*.7+nn*ln[:,None]*.1,P+dr*ln[:,None]],1).reshape(-1,3);F=[g for i in range(N) for g in((5*i,5*i+1,5*i+2,5*i+3),(5*i+3,5*i+2,5*i+4))];fu=mesh('poils',V,F,m,smooth=False)
    e=bpy.data.objects.new('ren',None);bpy.context.collection.objects.link(e)
    for o in[f,fu]+E:o.parent=e
    e.location=loc;e.rotation_euler=(0,0,math.radians(rot));e.scale=(s,)*3
def sky(el,az,st=.18,cl=1):
    sc=bpy.context.scene;w=bpy.data.worlds.new('ciel');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;b=N['Background'];s=N.new('ShaderNodeTexSky');s.sky_type='MULTIPLE_SCATTERING';s.sun_disc=False;s.sun_elevation=math.radians(el);s.sun_rotation=math.radians(az);s.altitude=900;tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeMapping');mp.inputs['Scale'].default_value=(1.1,1.1,7);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=2.6;n.inputs['Detail'].default_value=9;n.inputs['Roughness'].default_value=.58;n.inputs['Distortion'].default_value=.5;L.new(tc.outputs['Generated'],mp.inputs[0]);L.new(mp.outputs[0],n.inputs['Vector']);r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.50;r.color_ramp.elements[1].position=.78;r.color_ramp.elements[1].color=(cl*.75,)*3+(1,);L.new(n.outputs[0],r.inputs[0]);mx=N.new('ShaderNodeMixRGB');mx.inputs['Color2'].default_value=(5.2,3.5,2.6,1);L.new(r.outputs[0],mx.inputs[0]);L.new(s.outputs[0],mx.inputs['Color1']);L.new(mx.outputs[0],b.inputs[0]);b.inputs[1].default_value=st
def sun(el,az,e,c,ang=.02):
    s=bpy.data.lights.new('s','SUN');s.energy=e;s.color=c;s.angle=ang;o=bpy.data.objects.new('s',s);el,az=math.radians(el),math.radians(az);o.rotation_euler=Vector((math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el))).to_track_quat('Z','Y').to_euler();bpy.context.scene.collection.objects.link(o)
def backdrop(eye,yaw,fogc,D=5200,state=None,treeS=.24):
    """met le relief à l'échelle réelle (mètres) avec l'œil à l'origine, le regard vers +Y"""
    ex=set(bpy.data.objects);land.scene(objects=state is not None,state=state);new=[o for o in bpy.data.objects if o not in ex and not o.name.startswith('sap')];root=bpy.data.objects.new('relief',None);bpy.context.collection.objects.link(root)
    for o in new:
        if o.parent is None:o.parent=root
    for n in bpy.data.meshes['pts'].attributes['sc'].data:n.value*=treeS
    root.scale=(100,)*3;R=Matrix.Rotation(math.radians(yaw),4,'Z');root.rotation_euler=(0,0,math.radians(yaw));root.location=-(R@(Vector(eye)*100))
    import roc;roc.escarper(bpy.data.materials['sol'])                # la roche entre deux points du relief
    zl=-eye[2]*100
    for k in('sol','sapin','eau'):fog(bpy.data.materials[k],fogc,D,zl,zl+700)
    return root
def cam(loc,look,lens,res):
    sc=bpy.context.scene;c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_fit='VERTICAL';c.sensor_height=24;c.clip_end=40000;c.clip_start=.05;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();sc.camera=o;sc.render.resolution_x,sc.render.resolution_y=res;c.dof.use_dof=False;return o
def go(out,spp,ex=0):
    render(out,spp)
if __name__=='__main__':
    out,spp,res,plan=sys.argv[1],int(sys.argv[2]),tuple(map(int,sys.argv[3].split('x'))),sys.argv[4];EL=float(sys.argv[5]) if len(sys.argv)>5 else 12.5;FOG=(.52,.44,.40) if plan!='porte' else (.018,.034,.046);bpy.ops.wm.read_factory_settings(use_empty=True);P={p['id']:p for p in RG['places']}
    J,I,DH,YAW={'pont':(620,1000,150,3),'porte':(690,1040,120,23),'perso':(560,960,140,-22),'debut':(700,930,120,-24)}[plan];eye=((J+.5)*U-KM*5,-((I+.5)*U-NY*U/2),wz(LAKE+DH));land.DENS=5;backdrop(eye,YAW,FOG,D=16000 if plan!='porte' else 6500);land_o,X,Y,Z,rk=ledge();tufts(X,Y,Z,rk);h=lambda x,y:float(Z[np.argmin(abs(Y[:,0]-y)),np.argmin(abs(X[0]-x))])
    PT=res[0]<res[1];sc=bpy.context.scene
    if plan=='pont':
        append('hero',(-.50,.15,h(-.50,.15)),174);append('osmin',(.55,.0,h(.55,.0)),188,1);append('renard',(-1.12,-.25,h(-1.12,-.25)),158);sky(14,72,.27);sun(21,72,6.0,(1,.66,.40));c=(.15,-6.0,1.75);cam(c,(0,0,.98 if PT else 1.05),27 if PT else 34,res)
    if plan=='debut':append('hero',(-.52,.1,h(-.52,.1)),160);append('isaure',(.50,.05,h(.50,.05)),214);sky(7,-60,.22);sun(16,-72,5.2,(1,.60,.42));cam((.1,-6.0,1.75),(0,0,.98),27,res)
    if plan=='perso':
        append('hero',(0,.1,h(0,.1)),162);append('renard',(.86,-.30,h(.86,-.30)),205);sky(9,66,.24);sun(17,66,6.2,(1,.58,.32));cam((.25,-4.3,1.55),(.12,0,.98),36,res)
    if plan=='porte':
        append('porte',(-.05,.25,h(-.05,.25)),180);cam((.0,-5.6,1.45),(0,0,1.62 if PT else 1.35),25 if PT else 32,res)
        w=bpy.data.worlds.new('nuit');sc.world=w;w.use_nodes=True;N=w.node_tree.nodes;L=w.node_tree.links;b=N['Background'];tc=N.new('ShaderNodeTexCoord');sp=N.new('ShaderNodeSeparateXYZ');L.new(tc.outputs['Generated'],sp.inputs[0]);r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].color=(.030,.062,.085,1);r.color_ramp.elements[1].color=(.0035,.0075,.016,1);r.color_ramp.elements[1].position=.55;L.new(sp.outputs['Z'],r.inputs[0]);v=N.new('ShaderNodeTexVoronoi');v.inputs['Scale'].default_value=150;L.new(tc.outputs['Generated'],v.inputs['Vector']);m1=N.new('ShaderNodeMapRange');m1.inputs['From Min'].default_value=.0;m1.inputs['From Max'].default_value=.055;m1.inputs['To Min'].default_value=1.6;m1.inputs['To Max'].default_value=0;L.new(v.outputs['Distance'],m1.inputs['Value']);ad=N.new('ShaderNodeMixRGB');ad.blend_type='ADD';ad.inputs[0].default_value=1;L.new(r.outputs[0],ad.inputs[1]);L.new(m1.outputs[0],ad.inputs[2]);L.new(ad.outputs[0],b.inputs[0]);b.inputs[1].default_value=1.0
        sun(34,-38,.55,(.62,.80,1),.01)
        for lc,e,c2,z2 in(((-2.6,2.4,2.9),95,(.50,.74,1),.8),((2.4,1.9,2.2),26,(1,.62,.30),.6)):
            q2=bpy.data.lights.new('r','AREA');q2.energy=e;q2.color=c2;q2.size=z2;o=bpy.data.objects.new('r',q2);o.location=lc;o.rotation_euler=(Vector((-.05,.25,1.0))-Vector(lc)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
        for l in bpy.data.lights:
            if l.name.startswith('lum'):l.energy*=5
        bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();cd=sc.camera.location;eg=bpy.data.materials.new('oeil');eg.use_nodes=True;pb=eg.node_tree.nodes['Principled BSDF'];pb.inputs['Emission Color'].default_value=(1,.66,.28,1);pb.inputs['Emission Strength'].default_value=26
        for q in(-1,1) if len(sys.argv)<7 else():
            d=Vector((math.sin(math.radians(q*3.4)),1,math.tan(math.radians(EL)))).normalized();ok,loc,nn,_,ob,_=sc.ray_cast(dg,cd+d*40,d);print('oeil',ok,loc,ob and ob.name);D0=(loc-cd).length;p=cd+d*(D0-D0*.012);bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=p,segments=48,ring_count=24);o=bpy.context.object;o.scale=(D0*.0125,D0*.004,D0*.0040);o.rotation_euler=(0,math.radians(q*9),0);o.data.materials.append(eg);l=bpy.data.lights.new('le','POINT');l.color=(1,.60,.25);l.energy=D0*D0*.55;l.shadow_soft_size=D0*.01;lo=bpy.data.objects.new('le',l);lo.location=cd+d*(D0*.93);sc.collection.objects.link(lo)
    render(out,spp)
