"""Corps CC0 (MakeHuman) posé par cinématique directe + cape en tissu simulé. Tout est paramétré, rien n'est peint."""
from chemins import donnee
import os,bpy,json,gzip,numpy as np,math
from mathutils import Matrix,Vector
D=os.environ.get('MPFB2_DATA','./mpfb2/')
def load(targets):
    V=[];F=[];G=[];g='';grp={}
    for l in open(D+'3dobjs/base.obj'):
        if l[0:2]=='v ': V.append([float(x) for x in l.split()[1:4]])
        elif l[0:2]=='g ': g=l.split()[1]
        elif l[0:2]=='f ':
            f=[int(t.split('/')[0])-1 for t in l.split()[1:]]; F.append(f); G.append(g); grp.setdefault(g,set()).update(f)
    V=np.array(V)
    for t,w in targets:
        for l in gzip.open(D+'targets/'+t+'.target.gz','rt'):
            if l[0]=='#': continue
            i,x,y,z=l.split(); V[int(i)]+=w*np.array([float(x),float(y),float(z)])
    V=np.c_[V[:,0],-V[:,2],V[:,1]]*.1; V[:,2]-=V[list(grp['body']),2].min(); return V,F,G,grp
class Rig:
    def __init__(s,V,grp):
        r=json.load(open(D+'rigs/standard/rig.game_engine.json')); s.par={k:b['parent'] for k,b in r.items()}
        s.head={k:V[list(grp[b['head']['cube_name']])].mean(0) if b['head'].get('cube_name') in grp else np.array(b['head']['default_position']) for k,b in r.items()}
        s.tail={k:V[list(grp[b['tail']['cube_name']])].mean(0) if b['tail'].get('cube_name') in grp else np.array(b['tail']['default_position']) for k,b in r.items()}
        W=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']; s.names=list(r); s.W=np.zeros((len(V),len(r)))
        for j,k in enumerate(s.names):
            for i,w in W.get(k,[]): s.W[i,j]=w
        t=s.W.sum(1,keepdims=True); s.W=s.W/np.maximum(t,1e-9)
    def pose(s,V,rot):
        M={}
        def m(k):
            if k in M: return M[k]
            p=m(s.par[k]) if s.par.get(k) else Matrix(); L=Matrix()
            if k in rot:
                h=Vector(s.head[k]); L=Matrix.Translation(h)
                for ax,a in rot[k]: L=L@Matrix.Rotation(math.radians(a),4,Vector(ax))
                L=L@Matrix.Translation(-h)
            M[k]=p@L; return M[k]
        A=np.array([np.array(m(k)) for k in s.names]); P=np.c_[V,np.ones(len(V))]; Q=np.einsum('vj,jab,vb->va',s.W,A,P)[:,:3]; z=s.W.sum(1)<.01; Q[z]=V[z]; s.M=M; return Q
    def at(s,k,end='head'): return np.array(s.M[k]@Vector(getattr(s,end)[k]))
def mesh(name,V,F,mat=None,smooth=True,sub=0):
    u=sorted({i for f in F for i in f}); mp={a:b for b,a in enumerate(u)}; me=bpy.data.meshes.new(name); me.from_pydata([tuple(V[i]) for i in u],[],[[mp[i] for i in f] for f in F]); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if smooth: me.shade_smooth()
    if mat: me.materials.append(mat)
    if sub: x=o.modifiers.new('s','SUBSURF'); x.levels=sub; x.render_levels=sub
    return o
def grid(name,P,mat=None,close=False,sub=0):
    n,m=P.shape[:2]; V=P.reshape(-1,3); F=[[i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j] for i in range(n-1) for j in range(m if close else m-1)]; return mesh(name,V,F,mat,sub=sub)
def mat(name,col,rough=.8,metal=0,sheen=0,bump=None,var=.12,scale=40,emit=None,sss=0,dirt=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; b=N['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if sheen: b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Sheen Roughness'].default_value=.45
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.012,.004,.002)
    if emit: b.inputs['Emission Color'].default_value=(*emit[0],1); b.inputs['Emission Strength'].default_value=emit[1]
    tc=N.new('ShaderNodeTexCoord'); n=N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=7; n.inputs['Detail'].default_value=8; L.new(tc.outputs['Object'],n.inputs['Vector']); r=N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; r.color_ramp.elements[0].color=(*[c*(1-var*2.4) for c in col],1); r.color_ramp.elements[1].color=(*[min(1,c*(1+var*2)) for c in col],1); L.new(n.outputs['Fac'],r.inputs['Fac']); out=r.outputs['Color']
    if dirt:
        s=N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'],s.inputs['Vector']); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=dirt[0]; mr.inputs['From Max'].default_value=dirt[1]; mr.inputs['To Min'].default_value=.85; mr.inputs['To Max'].default_value=0; ad=N.new('ShaderNodeMath'); ad.operation='MULTIPLY'; L.new(s.outputs['Z'],mr.inputs['Value']); L.new(mr.outputs['Result'],ad.inputs[0]); L.new(n.outputs['Fac'],ad.inputs[1]); mx=N.new('ShaderNodeMixRGB'); mx.inputs['Color2'].default_value=(.09,.065,.045,1); L.new(ad.outputs[0],mx.inputs['Fac']); L.new(out,mx.inputs['Color1']); out=mx.outputs['Color']
    L.new(out,b.inputs['Base Color'])
    if bump:
        q=N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=scale; q.inputs['Detail'].default_value=6; L.new(tc.outputs['Object'],q.inputs['Vector']); h=N.new('ShaderNodeBump'); h.inputs['Strength'].default_value=bump; h.inputs['Distance'].default_value=.004; L.new(q.outputs['Fac'],h.inputs['Height']); L.new(h.outputs['Normal'],b.inputs['Normal'])
    return m
def weave(m,scale=900,s=.25):
    N=m.node_tree.nodes;L=m.node_tree.links;tc=[n for n in N if n.type=='TEX_COORD'][0];b=N['Principled BSDF'];W=[]
    for d in('X','Z'):
        w=N.new('ShaderNodeTexWave');w.bands_direction=d;w.inputs['Scale'].default_value=scale/6.28;w.inputs['Distortion'].default_value=1.5;L.new(tc.outputs['Object'],w.inputs['Vector']);W.append(w)
    a=N.new('ShaderNodeMath');L.new(W[0].outputs['Fac'],a.inputs[0]);L.new(W[1].outputs['Fac'],a.inputs[1]);h=N.new('ShaderNodeBump');h.inputs['Strength'].default_value=s;h.inputs['Distance'].default_value=.0012;L.new(a.outputs[0],h.inputs['Height']);p=[n for n in N if n.type=='BUMP' and n!=h]
    if p:L.new(p[0].outputs['Normal'],h.inputs['Normal'])
    L.new(h.outputs['Normal'],b.inputs['Normal']);return m
def tube(name,pts,r,m,cyc=False):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=5;s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_endpoint_u=True;s.order_u=3;s.use_cyclic_u=cyc;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);c.materials.append(m);return o
def cyl(name,p,r,h,m,seg=48,r2=None,bev=.002):
    bpy.ops.mesh.primitive_cone_add(vertices=seg,radius1=r,radius2=r if r2 is None else r2,depth=h,location=p);o=bpy.context.object;o.name=name;o.data.materials.append(m);o.data.shade_smooth();x=o.modifiers.new('b','BEVEL');x.width=bev;x.segments=3;x.limit_method='ANGLE';return o
def _verre():
    """Un verre mince : on voit à travers, il ne prend que les reflets des bords."""
    m=bpy.data.materials.new('verre');m.use_nodes=True;N,K=m.node_tree.nodes,m.node_tree.links;N.clear()
    t,g,f,x,o=(N.new('ShaderNode'+k) for k in ('BsdfTransparent','BsdfGlossy','LayerWeight','MixShader','OutputMaterial'))
    t.inputs[0].default_value=(1,.95,.86,1);g.inputs['Roughness'].default_value=.05;f.inputs[0].default_value=.22
    K.new(f.outputs['Facing'],x.inputs[0]);K.new(t.outputs[0],x.inputs[1]);K.new(g.outputs[0],x.inputs[2]);K.new(x.outputs[0],o.inputs[0]);return m
def _flamme():
    """Du bas vers la pointe : bleu sombre, jaune clair, orange."""
    m=bpy.data.materials.new('flamme');m.use_nodes=True;N,K=m.node_tree.nodes,m.node_tree.links;N.clear()
    c,s,r,e,o=(N.new('ShaderNode'+k) for k in ('TexCoord','SeparateXYZ','ValToRGB','Emission','OutputMaterial'))
    R=r.color_ramp.elements;R[0].position,R[0].color=0,(.12,.10,.22,1);R[1].position,R[1].color=1,(.75,.18,.02,1)
    for p,k in ((.22,(1,.62,.20,1)),(.55,(1,.56,.15,1))):R.new(p).color=k
    e.inputs[1].default_value=9;K.new(c.outputs['Generated'],s.inputs[0]);K.new(s.outputs[2],r.inputs[0]);K.new(r.outputs[0],e.inputs[0]);K.new(e.outputs[0],o.inputs[0]);return m
def lantern(p,s=1):
    br=mat('laiton',(.35,.22,.09),.34,1,bump=.25,scale=60,var=.3);gl=_verre();fl=_flamme()
    x,y,z=p;A=[cyl('l0',(x,y,z-.235*s),.052*s,.018*s,br),cyl('l1',(x,y,z-.105*s),.05*s,.012*s,br),cyl('l2',(x,y,z-.078*s),.044*s,.045*s,br,r2=.014*s),cyl('l3',(x,y,z-.05*s),.012*s,.02*s,br),cyl('lv',(x,y,z-.168*s),.037*s,.115*s,gl)]
    for k in range(4):
        a=k*math.pi/2+.6;A.append(cyl('lb',(x+.044*s*math.cos(a),y+.044*s*math.sin(a),z-.17*s),.0032*s,.12*s,br,seg=12,bev=0))
    tube('anse',[(x+.050*s*math.cos(t),y,z-.092*s+.092*s*math.sin(t)) for t in np.linspace(-.2,math.pi+.2,14)],.0026*s,br)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=24,radius=1);o=bpy.context.object;o.name='flamme'      # une vraie flamme : ventrue en bas, effilée en haut, sur sa mèche
    for v in o.data.vertices:
        t=(v.co.z+1)/2;k=(1.15-.95*t)*.0100*s;v.co=(v.co.x*k+.0022*s*math.sin(4*t),v.co.y*k,(-.031+.062*t)*s)
    o.location=(x,y,z-.165*s);o.data.materials.append(fl)
    cyl('meche',(x,y,z-.204*s),.0022*s,.018*s,mat('meche',(.02,.015,.01),.9,var=0),seg=10,bev=0)
    li=bpy.data.lights.new('lum','POINT');li.energy=3.2*s*s;li.color=(1,.58,.24);li.shadow_soft_size=.02;q=bpy.data.objects.new('lum',li);q.location=(x,y,z-.165*s);bpy.context.collection.objects.link(q);return A
def cloth(o,pin,cols,frames=48,q=5,mass=.35,bend=.6,tens=18,thick=.006,selfc=False):
    vg=o.vertex_groups.new(name='pin')
    for i,w in pin:vg.add([i],w,'REPLACE')
    c=o.modifiers.new('cloth','CLOTH');s=c.settings;s.quality=q;s.mass=mass;s.tension_stiffness=tens;s.compression_stiffness=tens;s.shear_stiffness=6;s.bending_stiffness=bend;s.vertex_group_mass='pin';s.air_damping=2;k=c.collision_settings;k.distance_min=thick;k.use_self_collision=selfc;k.self_distance_min=.004;k.collision_quality=2;c.point_cache.frame_end=frames
    for x in cols:
        if 'COLLISION' not in [m.type for m in x.modifiers]:
            m=x.modifiers.new('c','COLLISION');x.collision.thickness_outer=.008;x.collision.cloth_friction=12
def bake(objs,frames):
    sc=bpy.context.scene;sc.frame_start=1;sc.frame_end=frames
    for f in range(1,frames+1):sc.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get()
    for o in objs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me
def solid(o,t=.004,sub=1):
    m=o.modifiers.new('t','SOLIDIFY');m.thickness=t;m.offset=1;s=o.modifiers.new('s','SUBSURF');s.levels=sub;s.render_levels=sub;o.data.shade_smooth()
