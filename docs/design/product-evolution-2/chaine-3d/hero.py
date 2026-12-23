import sys;sys.path.insert(0,'.')
from human import *
import time,os
CAPES={'sarcelle':(.030,.074,.078),'garance':(.20,.035,.022),'ocre':(.27,.145,.035),'ardoise':(.07,.09,.12),'mousse':(.06,.09,.04),'prune':(.09,.045,.10)}
def build(cape='sarcelle',sex='male',hat=False,hood=True,staff=True,lant=True,pack=True,wind=0,seed=0):
    t=time.time();V,F,G,grp=load([(f'macrodetails/caucasian-{sex}-young',.6),(f'macrodetails/african-{sex}-young',.4),(f'macrodetails/universal-{sex}-young-averagemuscle-averageweight',1)]);H=V[list(grp['body']),2].max();R=Rig(V,grp)
    X,Y,Z=(1,0,0),(0,1,0),(0,0,1)
    rot={'upperarm_r':[(Y,-24),(X,24)],'lowerarm_r':[(X,58),(Z,-18)],'upperarm_l':[(Y,27),(X,8)],'lowerarm_l':[(X,18)],'neck_01':[(X,4)],'head':[(X,4),(Z,-8)],'thigh_r':[(X,5)],'calf_r':[(X,-6)],'thigh_l':[(X,-3)],'spine_02':[(X,2)]}
    if not staff:rot['upperarm_r']=[(Y,-27),(X,6)];rot['lowerarm_r']=[(X,14)]
    for s,k in(('r',1),('l',1)):
        for f in('index','middle','ring','pinky'):
            for j in('01','02','03'):rot[f'{f}_{j}_{s}']=[(X,42 if j=='01' else 55)]
    Q=R.pose(V,rot);body=[f for f,g in zip(F,G) if g=='body'];tight=[f for f,g in zip(F,G) if g=='helper-tights']
    skin=mat('peau',(.30,.155,.09),.5,sss=.12,bump=.12,scale=300,var=.05);B=mesh('corps',Q,body,skin)
    N=np.zeros_like(Q)
    for f in tight:
        n=np.cross(Q[f[1]]-Q[f[0]],Q[f[2]]-Q[f[0]]);
        for i in f:N[i]+=n
    for f in body:
        n=np.cross(Q[f[1]]-Q[f[0]],Q[f[2]]-Q[f[0]])
        for i in f:N[i]+=n
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    cz=lambda f:np.mean([V[i,2] for i in f]);ax=lambda f:abs(np.mean([V[i,0] for i in f]))
    pant=mat('toile',(.045,.042,.038),.92,sheen=.2,bump=.5,scale=90,dirt=(0,.6));lea=mat('cuir',(.085,.042,.022),.52,bump=.55,scale=130,var=.25,dirt=(0,.25));blk=mat('semelle',(.022,.018,.014),.7,bump=.4,scale=90);lin=mat('lin',(.33,.29,.22),.9,sheen=.2,bump=.4,scale=120)
    P=Q+N*.012;pa=mesh('pantalon',P,[f for f in tight if cz(f)<.60*H and ax(f)<.25],pant,sub=1);P2=Q+N*.010;sh=mesh('chemise',P2,[f for f in tight if cz(f)>=.57*H],lin,sub=1)
    import bmesh
    for s in(-1,1):
        def hull(sel,off,nm,sub=2,flat=True):
            bm=bmesh.new();c=Q[sel].mean(0)
            for i in sel:
                p=Q[i]+N[i]*off;p[2]=max(p[2],.016) if flat else p[2];bm.verts.new(p)
            r=bmesh.ops.convex_hull(bm,input=bm.verts);bmesh.ops.delete(bm,geom=list({e for e in r['geom_interior'] if isinstance(e,bmesh.types.BMVert)}),context='VERTS');bmesh.ops.dissolve_limit(bm,angle_limit=.09,verts=bm.verts,edges=bm.edges);me=bpy.data.meshes.new(nm);bm.to_mesh(me);bm.free();o=bpy.data.objects.new(nm,me);bpy.context.collection.objects.link(o);me.materials.append(lea);x=o.modifiers.new('r','REMESH');x.mode='VOXEL';x.voxel_size=.0065;y=o.modifiers.new('sm','SMOOTH');y.iterations=9;y.factor=.6;x.use_smooth_shade=True;return o
        bod=np.array(sorted(grp['body']));ft=[i for i in bod if V[i,2]<.095 and V[i,0]*s>0];hull(ft,.011,'pied')
        cl=[i for i in bod if V[i,0]*s>0 and .07<V[i,2]<.30*H];lv=np.linspace(.075,.19*H,16);rg=[]
        for q,zz in enumerate(lv):
            n=[i for i in cl if abs(V[i,2]-zz)<.022];c=Q[n].mean(0);rr=np.percentile(np.hypot(Q[n,0]-c[0],Q[n,1]-c[1]),82)+.014+.010*(q/15)**2;t2=np.linspace(0,2*np.pi,40,endpoint=False);cr=1+.022*np.sin(q*1.9+2*t2)*(q<9);rg.append(np.c_[c[0]+np.cos(t2)*rr*cr,c[1]+np.sin(t2)*rr*1.05*cr,np.full(40,zz+.0)])
        tg=grid('tige',np.array(rg),lea,close=True);x=tg.modifiers.new('t','SOLIDIFY');x.thickness=.005;x=tg.modifiers.new('s','SUBSURF');x.render_levels=1
        pass
        for zz in(.10,.17,.25):
            n=[i for i in cl if abs(V[i,2]-zz)<.022];c=Q[n].mean(0);rr=np.percentile(np.hypot(Q[n,0]-c[0],Q[n,1]-c[1]),82)+.021;tube('sangle',[(c[0]+rr*math.cos(t),c[1]+rr*1.05*math.sin(t),zz+.004*math.sin(t)) for t in np.linspace(0,6.28,30)],.0045,blk,True)
        fp=Q[ft];c=fp.mean(0);w=np.ptp(fp,axis=0);se=[i for i in ft if V[i,2]<.03];o=hull(se,.012,'semelle',flat=False);me=o.data
        for v in me.vertices:v.co.z=.0 if v.co.z<.012 else .021
        o.data.materials.clear();o.data.materials.append(blk)
    bo=bpy.data.objects.new('vide',None);bpy.context.collection.objects.link(bo)
    # --- cape en deux pièces : corps de cape et mantelet à capuche
    ne=R.at('neck_01');zt=ne[2]-.005;yc=ne[1]+.012;nu,nv=104,58;U=np.radians(np.linspace(-157,157,nu));C=np.zeros((nv,nu,3));L=zt-.17
    for i,s in enumerate(np.linspace(0,1,nv)*L):
        a=min(s,.20);b=max(0,s-.20);r=.088+a*math.cos(math.radians(14))+b*math.cos(math.radians(66));z=zt+.02-a*math.sin(math.radians(14))-b*math.sin(math.radians(66));rip=1+.02*np.sin(9*U+seed)*min(1,s/.4);C[i,:,0]=np.sin(U)*r*1.12*rip;C[i,:,1]=yc+np.cos(U)*r*.92*rip;C[i,:,2]=z
    wool=weave(mat('laine',CAPES[cape],.95,sheen=.28,bump=.6,scale=48,var=.20,dirt=(.12,.62)));ca=grid('cape',C,wool);pin=[(j,1) for j in range(nu)]+[(nu+j,.6) for j in range(nu)]
    hc=Q[list(grp['body'])];hc=hc[hc[:,2]>zt+.12];hx,hy=hc[:,0].mean(),hc[:,1].mean();top=hc[:,2].max();nu2,nv2=76,50;U2=np.radians(np.linspace(-138,138,nu2));T=np.zeros((nv2,nu2,3));prof=[(.0,.265,-.115),(.16,.22,-.045),(.30,.135,.03),(.42,.140,.10),(.62,.168,.185),(.80,.160,.275),(.92,.095,None),(1,.004,None)]
    sv=[p[0] for p in prof];rv=[p[1] for p in prof];zv=[zt+p[2] if p[2] is not None else (top+.040 if p[0]<.95 else top+.062) for p in prof]
    for i,s in enumerate(np.linspace(0,1,nv2)):
        r=np.interp(s,sv,rv);z=np.interp(s,sv,zv);kk=np.clip((s-.25)/.3,0,1);cx=hx*kk;cy=yc*(1-kk)+(hy+.012)*kk;d=1+.20*kk;T[i,:,0]=cx+np.sin(U2)*r*(1.12-.14*kk);T[i,:,1]=cy+np.cos(U2)*r*d*(.94);T[i,:,2]=z+(.0 if s<.3 else 0)
    ho=grid('capuche',T if hood else T[:18],wool);pn=[]
    for i in range(T.shape[0] if hood else 18):
        s=i/(nv2-1)
        for j in range(nu2):
            if .29<s<.36:pn.append((i*nu2+j,.55))
            if s>.55 and (j<3 or j>nu2-4):pn.append((i*nu2+j,.85))
            if s>.97:pn.append((i*nu2+j,.8))
    px=mesh('proxy',Q+N*.012,[f for f in tight if ax(f)<.62]+[f for f in body if cz(f)>.86*H or cz(f)<.1*H]);dm=px.modifiers.new('d','DECIMATE');dm.ratio=.28;me=bpy.data.meshes.new_from_object(px.evaluated_get(bpy.context.evaluated_depsgraph_get()));px.modifiers.clear();px.data=me;hid=[B,sh,pa,bo];[setattr(o,'hide_viewport',True) for o in hid];cloth(ca,pin,[px]);cloth(ho,pn,[px],mass=.18,bend=7,tens=30)
    if wind:
        bpy.ops.object.effector_add(type='WIND',location=(-3,-1,1));w=bpy.context.object;w.rotation_euler=(0,math.radians(80),math.radians(12));w.field.strength=wind;w.field.noise=1.5
    print('prêt',round(time.time()-t,1));bake([ca,ho],36);bpy.data.objects.remove(px);[setattr(o,'hide_viewport',False) for o in hid];print('tissu',round(time.time()-t,1));solid(ca,.0045);solid(ho,.005)
    for v in ho.data.vertices:pass
    if hat:
        fe=mat('feutre',(.085,.062,.042),.95,sheen=.35,bump=.5,scale=70,var=.25,);n=72;prof=[(.255,-.012),(.235,-.004),(.17,.012),(.118,.018),(.112,.03),(.110,.075),(.100,.118),(.075,.140),(.035,.138),(.002,.128)];hh=hc[:,2].max()-.085;rn=np.random.default_rng(4);P=np.array([[(hx+math.cos(t)*r*(1.0),hy+.005+math.sin(t)*r*1.08,hh+z+(.020*math.sin(2*t+.6)+.010*math.sin(5*t))*max(0,(r-.12)/.13)-(.03*max(0,math.cos(2*t))*(z>.11))) for t in np.linspace(0,6.283,n,endpoint=False)] for r,z in prof]);o=grid('chapeau',P,fe,close=True);x=o.modifiers.new('t','SOLIDIFY');x.thickness=.005;x=o.modifiers.new('s','SUBSURF');x.render_levels=2;tube('ruban',[(hx+.1135*math.cos(t),hy+.005+.1135*1.08*math.sin(t),hh+.034) for t in np.linspace(0,6.28,40)],.008,blk,True)
        hm=mat('cheveux',(.42,.40,.37),.7,bump=1,scale=200,var=.3)
        for i in range(420):
            t=rn.uniform(.0,3.14);r0=.088+rn.normal(0,.004);x0,y0=hx+math.cos(t)*r0*.98,hy+.005+math.sin(t)*r0*1.12;l=.10+.07*rn.random();q=rn.normal(0,.010,2);tube('ch',[(x0,y0,hh+.02),(x0*1.0+(x0-hx)*.10,y0+(y0-hy)*.10,hh-.03),(x0+(x0-hx)*.10+q[0],y0+(y0-hy)*.12+q[1],hh+.02-l)],.0011,hm)
    if pack:
        by=max(v.co.y for v in ca.data.vertices if abs(v.co.x)<.1 and 1.05<v.co.z<1.30);bg=mat('sacoche',(.105,.055,.028),.55,bump=.7,scale=70,var=.28);z0=1.17
        def box(p,sz,m,bv=.03,rot=0):
            bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.scale=sz;o.rotation_euler=(rot,0,0);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);x=o.modifiers.new('b','BEVEL');x.width=bv;x.segments=6;o.data.materials.append(m);o.data.shade_smooth();d=o.modifiers.new('s','SUBSURF');d.render_levels=2;t=bpy.data.textures.new('n','CLOUDS');t.noise_scale=.09;q=o.modifiers.new('d','DISPLACE');q.texture=t;q.strength=.016;return o
        box((0,by+.055,z0),(.27,.13,.33),bg,.045,.05);box((0,by+.066,z0+.10),(.285,.142,.17),bg,.04,.07);box((0,by+.135,z0-.07),(.17,.05,.13),bg,.02,.05)
        bl=weave(mat('couverture',(.17,.12,.075),.95,sheen=.3,bump=.5,scale=60,var=.25));sp=[]
        for a in np.linspace(0,2*np.pi*3.2,120):r=.018+.0024*a;sp.append((r*math.cos(a),r*math.sin(a)))
        R0=np.array([[(x0,by+.05+p[0],z0+.235+p[1]+.004*math.sin(x0*30)) for p in sp] for x0 in np.linspace(-.20,.20,14)]);rl=grid('rouleau',R0,bl);x=rl.modifiers.new('t','SOLIDIFY');x.thickness=.007
        for x0 in(-.085,.085):
            tube('sg',[(x0,by+.05+.075*math.cos(t),z0+.235+.075*math.sin(t)) for t in np.linspace(0,6.28,30)],.0055,blk,True);box((x0,by+.142,z0+.06),(.022,.012,.17),blk,.004,.07);box((x0,by+.150,z0+.0),(.03,.008,.026),mat('boucle',(.30,.21,.10),.35,1),.003,.05)
        rp=mat('corde',(.33,.26,.15),.9,bump=.8,scale=160,var=.2)
        for i in range(5):tube('co',[(-.172-.006*i+.012*math.sin(3*t+i),by+.045+.052*math.cos(t)+.004*i,z0-.03+.115*math.sin(t)) for t in np.linspace(0,6.28,44)],.0062,rp,True)
        tube('co2',[(-.186+.028*math.cos(t),by+.05+.02*math.sin(t),z0+.075+.0016*t) for t in np.linspace(0,25,90)],.006,rp)
    if staff:
        h=(R.at('middle_01_r')+R.at('middle_02_r'))/2;wd=mat('bois',(.12,.07,.038),.7,bump=.8,scale=26,var=.35);rn=np.random.default_rng(2);pts=[(h[0]-.012+.006*math.sin(q*9)+(.0 if q<.9 else 0),h[1]-.01+.007*math.cos(q*7),.0+q*1.86) for q in np.linspace(0,1,26)];tube('baton',pts,.0145,wd);tube('lien',[(h[0]-.012+.018*math.cos(a),h[1]-.01+.018*math.sin(a),h[2]+.05+a*.0021) for a in np.linspace(0,40,120)],.0024,lea)
    if lant:
        h=(R.at('middle_01_l')+R.at('middle_03_l'))/2;lantern((h[0],h[1],h[2]-.012),1.12)
    return dict(H=H,rig=R,cape=ca,hood=ho,Q=Q)
VAR={'hero':dict(staff=False),'osmin':dict(cape='ocre',hat=True,hood=False,pack=False,lant=False,seed=2),'isaure':dict(cape='garance',sex='female',staff=False,lant=False,seed=4),'porte':dict(staff=True,pack=False,lant=True,wind=0,seed=6)}
if __name__=='__main__' and len(sys.argv)<3:
    bpy.ops.wm.read_factory_settings(use_empty=True);k=sys.argv[1] if len(sys.argv)>1 else 'hero';build(**VAR[k]);bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(k+'.blend'));print('blend ok')
elif __name__=='__main__':
    a=sys.argv;bpy.ops.wm.open_mainfile(filepath=os.path.abspath((a[2] if len(a)>2 else 'hero')+'.blend'));sc=bpy.context.scene;info={'H':0}
    fl=mat('sol',(.10,.095,.085),.95,bump=.6,scale=12);bpy.ops.mesh.primitive_plane_add(size=30);bpy.context.object.data.materials.append(fl)
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.15,.22,1);w.node_tree.nodes['Background'].inputs[1].default_value=.5
    for loc,e,c,s in(((-3.2,-3.0,3.2),420,(1,.72,.48),1.0),((3.2,2.6,3.6),130,(.55,.72,1),2.4),((-1.5,4,2),45,(.8,.9,1),3)):
        l=bpy.data.lights.new('a','AREA');l.energy=e;l.color=c;l.size=s;o=bpy.data.objects.new('a',l);o.location=loc;o.rotation_euler=(Vector((0,0,1))-Vector(loc)).to_track_quat('-Z','Y').to_euler();sc.collection.objects.link(o)
    cd=bpy.data.cameras.new('c');cd.lens=70;co=bpy.data.objects.new('c',cd);sc.collection.objects.link(co);co.location=(1.9,4.6,1.35);co.rotation_euler=(Vector((0,0,.93))-co.location).to_track_quat('-Z','Y').to_euler();sc.camera=co
    sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=int(a[3]) if len(a)>3 else 24;sc.cycles.use_denoising=True;sc.render.resolution_x=520;sc.render.resolution_y=800;sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast';sc.render.filepath=a[1];t=time.time();bpy.ops.render.render(write_still=True);print('rendu',round(time.time()-t,1),'s',info['H'])
