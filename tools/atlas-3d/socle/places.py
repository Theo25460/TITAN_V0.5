"""Bâtiments de la région : petits modèles paramétrés, un état ruiné et un état relevé."""
from human import *
from chemins import donnee
import bmesh
rn=np.random.default_rng(11)
def brick(name,c1,c2,mo,s=7,rough=.9):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N['Principled BSDF'];b.inputs['Roughness'].default_value=rough;t=N.new('ShaderNodeTexBrick');t.inputs['Color1'].default_value=(*c1,1);t.inputs['Color2'].default_value=(*c2,1);t.inputs['Mortar'].default_value=(*mo,1);t.inputs['Scale'].default_value=s;t.inputs['Mortar Size'].default_value=.03;t.inputs['Bias'].default_value=.1;tc=N.new('ShaderNodeTexCoord');mp=N.new('ShaderNodeVectorMath');sp=N.new('ShaderNodeSeparateXYZ');cb=N.new('ShaderNodeCombineXYZ');ad=N.new('ShaderNodeMath');L.new(tc.outputs['Object'],sp.inputs['Vector']);L.new(sp.outputs['X'],ad.inputs[0]);L.new(sp.outputs['Y'],ad.inputs[1]);L.new(ad.outputs[0],cb.inputs['X']);L.new(sp.outputs['Z'],cb.inputs['Y']);L.new(cb.outputs[0],t.inputs['Vector']);n=N.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=5;n.inputs['Detail'].default_value=8;L.new(tc.outputs['Object'],n.inputs['Vector']);mx=N.new('ShaderNodeMixRGB');mx.blend_type='MULTIPLY';mx.inputs['Fac'].default_value=.75;L.new(t.outputs['Color'],mx.inputs['Color1']);r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[0].color=(.35,.36,.30,1);r.color_ramp.elements[1].position=.65;L.new(n.outputs['Fac'],r.inputs['Fac']);L.new(r.outputs['Color'],mx.inputs['Color2']);L.new(mx.outputs['Color'],b.inputs['Base Color']);h=N.new('ShaderNodeBump');h.inputs['Strength'].default_value=.7;h.inputs['Distance'].default_value=.02;h.invert=True;L.new(t.outputs['Fac'],h.inputs['Height']);L.new(h.outputs['Normal'],b.inputs['Normal']);return m
M={}
def mats():
    M['st']=brick('pierre',(.40,.37,.31),(.30,.28,.24),(.16,.15,.13));M['ro']=brick('ardoise',(.16,.115,.095),(.11,.085,.075),(.05,.04,.04),s=9,rough=.7);M['wd']=mat('boisp',(.17,.10,.055),.8,bump=.6,scale=14,var=.3);M['mo']=mat('menhir',(.27,.26,.235),.95,bump=.9,scale=5,var=.3);M['wi']=mat('fen',(1,.6,.25),1,emit=((1,.55,.2),14),var=0);M['fl']=mat('feu',(1,.6,.25),1,emit=((1,.50,.16),130),var=0);M['br']=mat('bronze',(.20,.15,.075),.45,1,bump=.4,scale=6,var=.4);M['to']=mat('toileb',(.09,.13,.13),.9,bump=.3,scale=20);M['dk']=mat('noir',(.012,.012,.012),1);M['po']=mat('portail',(.3,.6,.7),1,emit=((.40,.72,.85),.9),var=0)
def poly(name,V,F,m):return mesh(name,V,F,m,smooth=False)
def T(P,p,a=0,s=1):c,q=math.cos(a),math.sin(a);return[(p[0]+s*(x*c-y*q),p[1]+s*(x*q+y*c),p[2]+s*z) for x,y,z in P]
def box(p,sz,m,a=0,dz=0,j=0):
    x,y,z=sz[0]/2,sz[1]/2,sz[2];P=[(sx*x,sy*y,dz+h) for h in(-.12 if dz==0 else 0,z) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))];P=[tuple(np.array(q)+rn.normal(0,j,3)) for q in P] if j else P;return poly('b',T(P,p,a),[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
def lamp(p,e=60,c=(1,.52,.2),r=.12):l=bpy.data.lights.new('l','POINT');l.energy=e;l.color=c;l.shadow_soft_size=r;o=bpy.data.objects.new('l',l);o.location=p;bpy.context.collection.objects.link(o)
def house(p,a,on,L=1.5,W=1.0,H=.62):
    x,y=L/2,W/2
    if on:
        box(p,(L,W,H),M['st'],a);R=.52;P=[(-x,-y,H),(x,-y,H),(x,y,H),(-x,y,H),(-x,0,H+R),(x,0,H+R)];poly('pi',T(P,p,a),[(0,4,3),(1,2,5)],M['st']);o=.12;e=R/y*o
        for s in(-1,1):poly('to',T([(-x-o,s*(y+o),H-e),(x+o,s*(y+o),H-e),(x+o,0,H+R+.03),(-x-o,0,H+R+.03),(-x-o,s*(y+o),H-e+.07),(x+o,s*(y+o),H-e+.07),(x+o,0,H+R+.10),(-x-o,0,H+R+.10)],p,a),[(0,1,2,3),(4,5,6,7),(0,1,5,4),(1,2,6,5),(0,3,7,4)],M['ro'])
        box(T([(x*.55,y*.35,0)],p,a)[0],(.17,.17,H+R+.18),M['st'],a)
        for dx in(-x*.5,x*.35):
            for s in(-1,1):box(T([(dx,s*(y+.004),0)],p,a)[0],(.15,.02,.19),M['wi'],a,dz=.24)
        for s in(-1,1):box(T([(s*(x+.004),0,0)],p,a)[0],(.02,.17,.2),M['wi'],a,dz=.30)
        lamp(T([(0,-y-.35,.35)],p,a)[0],9)
    else:
        t=.13;hs=[H*q for q in(.95,.35,.7,.55)]
        for(cx,cy,lx,ly),h in zip(((0,-y,L,t),(x,0,t,W),(0,y,L,t),(-x,0,t,W)),hs):
            n=7;ax=np.linspace(-.5,.5,n+1)
            for i in range(n):hh=h*(.55+.6*rn.random());f=(ax[i]+ax[i+1])/2;box(T([(cx+(f*lx if lx>ly else 0),cy+(f*ly if ly>lx else 0),0)],p,a)[0],(lx/n if lx>ly else t,ly/n if ly>lx else t,hh),M['st'],a,j=.012)
        for i in range(5):box(T([(rn.uniform(-x,x)*.8,rn.uniform(-y,y)*.8,.02)],p,a)[0],(.7,.07,.07),M['wd'],rn.uniform(0,3),dz=.06+.05*i)
def lathe(p,prof,m,n=18):V=[(p[0]+r*math.cos(i/n*6.283),p[1]+r*math.sin(i/n*6.283),p[2]+z) for r,z in prof for i in range(n)];return poly('lt',V,[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(prof)-1) for i in range(n)]+[tuple(range((len(prof)-1)*n,len(prof)*n))],m)
def beacon(p,on,s=1.0):
    lathe(p,[(.44*s,-.2),(.40*s,.3*s),(.30*s,1.75*s),(.30*s,1.8*s),(.42*s,1.86*s),(.42*s,1.98*s),(.20*s,1.98*s)],M['st'])
    for i in range(6):a=i/6*6.283;box((p[0]+.29*s*math.cos(a),p[1]+.29*s*math.sin(a),p[2]+1.95*s),(.07*s,.07*s,.55*s),M['st'] if on or i%5 else M['mo'],a,dz=.001)
    if on:lathe((p[0],p[1],p[2]+2.48*s),[(.44*s,0),(.40*s,.06*s),(.02*s,.52*s)],M['ro']);lathe((p[0],p[1],p[2]+1.98*s),[(.12*s,0),(.17*s,.16*s),(.02*s,.42*s)],M['fl'],10);lamp((p[0],p[1],p[2]+2.2*s),260*s);lamp((p[0]+.1,p[1]-.9*s,p[2]+2.1*s),110*s)
    else:lathe((p[0],p[1],p[2]+1.98*s),[(.13*s,0),(.15*s,.12*s),(.1*s,.13*s)],M['dk'],10)
def menhir(p,h,w,a=0):
    bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=3,use_grid_fill=True)
    for v in bm.verts:z=v.co.z+.5;k=1-.45*z**1.6;v.co=Vector((v.co.x*w*k,v.co.y*w*.55*k,z*h-.15))+Vector(rn.normal(0,.035*w+.008,3))
    bm.transform(Matrix.Translation(p)@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(rn.normal(0,.07),4,'X'));me=bpy.data.meshes.new('mh');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('mh',me);bpy.context.collection.objects.link(o);me.materials.append(M['mo'])
def arches(p,a,spans,wid,top,m,gap=None):
    # tablier + piles : profil extrudé, une arche par travée
    for i,(x0,x1) in enumerate(spans):
        if gap==i:continue
        r=(x1-x0)/2-.18;c=(x0+x1)/2;hz=top-.28-r;arc=[(c-r*math.cos(t),hz+r*math.sin(t)) for t in np.linspace(0,math.pi,15)];pr=[(x0,-.6),(x0,top),(x1,top),(x1,-.6),(c+r,-.6)]+arc[::-1]+[(c-r,-.6)];n=len(pr);V=[(x,s*wid/2,z) for s in(-1,1) for x,z in pr];bm=bmesh.new();vv=[bm.verts.new(q) for q in T(V,p,a)];f1=bm.faces.new(vv[:n]);f2=bm.faces.new(vv[n:][::-1]);[bm.faces.new((vv[j],vv[(j+1)%n],vv[n+(j+1)%n],vv[n+j])) for j in range(n)];bmesh.ops.triangulate(bm,faces=[f1,f2]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);me=bpy.data.meshes.new('ar');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('ar',me);bpy.context.collection.objects.link(o);me.materials.append(m)
        for s in(-1,1):box(T([((x0+x1)/2,s*(wid/2-.05),0)],p,a)[0],(x1-x0,.09,.16),m,a,dz=top)
def ring(p,a,R,w,m,z,seg=64,th=.5):
    V=[]
    for i in range(seg):
        t=i/seg*6.283
        for r,y in((R,-th/2),(R+w,-th/2),(R+w,th/2),(R,th/2)):V.append((r*math.cos(t),y,z+r*math.sin(t)))
    return poly('ri',T(V,p,a),[(i*4+k,i*4+(k+1)%4,((i+1)%seg)*4+(k+1)%4,((i+1)%seg)*4+k) for i in range(seg) for k in range(4)],m)
def build(world,height,S):
    mats();R=json.load(open(donnee('aube.region.json')));PL={p['id']:p for p in R['places']};K=1.75;w0=world;world=lambda x,y:tuple(q/K for q in w0(x,y));w=lambda i,dx=0,dy=0:world(PL[i]['x']+dx*K,PL[i]['y']+dy*K);before=set(bpy.data.objects);lit=S.get('lit',[]);W=S.get('works',{});on=lambda i:i in lit;D=16.26 # px de carte par unité
    h='hameau'
    for k,(dx,dy,a,q) in enumerate(((-26,-14,.35,W.get('salle')),(6,-24,-.2,on(h)),(32,-8,.9,W.get('forge')),(-18,14,-.5,on(h)),(16,16,.25,on(h)),(-46,2,1.3,on(h)))):house(w(h,dx,dy),a,bool(q),L=1.7 if k!=1 else 2.1,W=1.1)
    p=w(h,2,0);lathe(p,[(.30,-.1),(.30,.28),(.22,.28),(.22,.05)],M['st'],14)
    if W.get('puits'):
        for s in(-1,1):box((p[0]+s*.27,p[1],p[2]),(.06,.06,.8),M['wd'])
        box((p[0],p[1],p[2]),(.8,.5,.06),M['ro'],0,dz=.8)
    beacon(w(h,-66,-6),on(h),1.1)
    x0,y0=PL['pont']['x'],PL['pont']['y'];p=world(x0,y0);p=(p[0],p[1],max(p[2],world(x0-40,y0)[2],world(x0+40,y0)[2])-.55);a=.62;L=1.75;sp=[(-2.6,-.87),(-.87,.87),(.87,2.6)];v=W.get('pont');arches(p,a,sp,.8,1.35,M['st'],gap=None if v=='pierre' else 1)
    if v=='cordes':
        for i in range(19):t=i/18;x=-.87+1.74*t;box(T([(x,0,1.33-.9*t*(1-t))],p,a)[0],(.07,.62,.035),M['wd'],a,dz=.001)
        for s in(-1,1):tube('c',T([(-.87+1.74*t,s*.31,1.72-.9*t*(1-t)) for t in np.linspace(0,1,14)],p,a),.02,M['wd'])
    if not v:
        for i in range(9):box(T([(rn.uniform(-.7,.7),rn.uniform(-.6,.6),0)],p,a)[0],(.3,.24,.2),M['st'],rn.uniform(0,3),dz=-.15,j=.03)
    beacon(T([(-3.5,.9,.45)],p,a)[0],on('pont'))
    p=w('halte');A=[(-.75,-.55,0),(.75,-.55,0),(.75,.55,0),(-.75,.55,0),(-.75,0,.95),(.75,0,.95)];poly('te',T(A,p,.5),[(0,1,5,4),(2,3,4,5),(0,4,3)],M['to']);box(p,(.05,.05,1.0),M['wd']);beacon(w('halte',34,-8),on('halte'));q=w('halte',-4,20);lathe(q,[(.16,-.05),(.18,.08),(.03,.12)],M['mo'],9);lathe((q[0],q[1],q[2]+.08),[(.08,0),(.10,.08),(.01,.26)],M['fl'],8);lamp((q[0],q[1]-.2,q[2]+.4),40)
    house(w('refuge'),.3,bool(W.get('refuge')),1.9,1.25,.6);beacon(w('refuge',-38,-6),on('refuge'))
    for i,k in(('guet',3),('vigie',3),('pre',7)):
        for j in range(k):an=j/k*6.28;menhir(w(i,(12+8*(j%2))*math.cos(an),(10+5*(j%2))*math.sin(an)),1.0+.7*rn.random(),.42,rn.uniform(0,3))
    p=w('ponton');z=.10
    for i in range(12):box((p[0]-i*.2-.1,p[1]-.05*i,z),(.16,.62,.05),M['wd'],.12,dz=.001)
    for i in range(0,12,4):
        for s in(-1,1):box((p[0]-i*.2-.1,p[1]-.05*i+s*.3,-.5),(.07,.07,.85),M['wd'])
    if W.get('barque'):o=lathe((p[0]-2.6,p[1]-.75,.03),[(.05,-.08),(.26,.0),(.34,.17),(.30,.17),(.22,.04)],M['wd'],20);o.data.transform(Matrix.Translation((p[0]-2.6,p[1]-.75,0))@Matrix.Diagonal((2.1,1,1,1))@Matrix.Translation((-(p[0]-2.6),-(p[1]-.75),0)))
    p=w('ilot');p=(p[0],p[1],max(p[2],.12));ring((p[0],p[1],p[2]),.2,.55,.28,M['st'],.75,40,.34);beacon((p[0]+1.3,p[1]+.3,p[2]),on('ilot'),.9)
    p=w('passerelle');arches((p[0],p[1],p[2]-.25),.9,[(-.8,.8)],.55,.75,M['st'])
    beacon(w('montee'),on('montee'),1.15);p=w('belvedere')
    if W.get('tour'):lathe(p,[(.62,-.2),(.56,2.3),(.70,2.36),(.70,2.62),(.52,2.62)],M['st'],16)
    else:
        lathe(p,[(.62,-.2),(.58,1.1)],M['st'],16)
        for i in range(9):an=i/16*6.28;box((p[0]+.53*math.cos(an),p[1]+.53*math.sin(an),p[2]+1.05),(.12,.24,.2+1.0*rn.random()*(1-i/10)),M['st'],an,dz=.001)
    p=w('atelier');house(p,.15,bool(W.get('roue')),2.2,1.35,.75);q=T([(-1.35,0,.55)],p,.15)[0];ring(q,.15+math.pi/2,.78,.10,M['wd'],0,32,.30)
    for i in range(8):t=i/8*3.1416;tube('ra',T([(.8*math.cos(t),0,.8*math.sin(t)),(0,0,0),(-.8*math.cos(t),0,-.8*math.sin(t))],q,.15+math.pi/2),.03,M['wd'])
    beacon(w('atelier',36,-14),on('atelier'));p=w('archive');v=W.get('archive')
    for dx in np.linspace(-1.5,1.5,7):
        for s in(-1,1):box(T([(dx,s*.85,0)],p,.4)[0],(.16,.16,1.5 if v else .5+1.1*rn.random()),M['st'],.4)
    for s in(-1,1):box(T([(s*1.6,0,0)],p,.4)[0],(.16,1.8,1.5 if v else .9),M['st'],.4)
    if v:house(p,.4,True,3.2,1.9,1.3)
    p=w('cercle')
    for i in range(10):an=i/10*6.28;menhir(world(PL['cercle']['x']+27*K*math.cos(an),PL['cercle']['y']+22*K*math.sin(an)),1.45+.4*rn.random(),.44,an)
    beacon(p,on('cercle'),.95);p=w('porte');a=-.55;ring(p,a,1.65,.62,M['st'],2.0,72,.8);ring(p,a,1.52,.10,M['br'],2.0,72,.5)
    if S.get('open'):lathe((0,0,0),[(1.5,0),(1.5,.02)],M['po'],48).data.transform(Matrix.Translation((p[0],p[1],p[2]+2.0))@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(math.pi/2,4,'X'))
    else:
        lathe((0,0,0),[(1.55,0),(1.55,.12)],M['dk'],48).data.transform(Matrix.Translation((p[0],p[1],p[2]+2.0))@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(math.pi/2,4,'X'));ring(p,a,.95,.07,M['br'],2.0,48,.32)
        for i in range(6):t=i/6*3.1416;tube('rp',T([(1.5*math.cos(t),-.16,2+1.5*math.sin(t)),(0,-.16,2),(-1.5*math.cos(t),-.16,2-1.5*math.sin(t))],p,a),.035,M['br'])
    for s in(-1,1):box(T([(s*2.75,0,0)],p,a)[0],(.75,.95,4.1),M['st'],a);box(T([(s*2.75,0,0)],p,a)[0],(.95,1.15,.24),M['st'],a,dz=4.1)

    for o in set(bpy.data.objects)-before:
        if o.type=='LIGHT':o.location=o.location*K;o.data.energy*=K*K*1.6;o.data.shadow_soft_size*=K
        elif o.type=='CURVE':o.scale=(K,)*3;o.location=o.location*K
        else:
            o.matrix_world=Matrix.Scale(K,4)@o.matrix_world
