"""Isaure pour le jeu en 3D : le corps et les étoffes d'isaure_vive.py, allégés, leurs détails cuits dans deux textures, et ses gestes près du feu.

usage : temps_reel.py cuire          les maillages légers et les textures ($ATLAS_TRAVAIL/3d/isaure-*)
        temps_reel.py gestes [sortie]     le fichier .glb
"""
import io
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

SORTIE = os.path.normpath(os.path.join(ICI, '..', '..', 'grand-jeu', 'chapitre-1', 'personnages'))
TAU = math.tau


def dossier(*q):
    d = os.path.join(os.environ['ATLAS_TRAVAIL'], '3d')
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, *q)


# ------------------------------------------------------------------ squelette
def table():
    """(nom, parent, os d'ancrage, os MakeHuman réunis)."""
    R = [('root', None, None, []), ('hips', 'root', 'root', ['root', 'pelvis.L', 'pelvis.R', 'spine05']), ('spine', 'hips', 'spine04', ['spine04', 'spine03']), ('chest', 'spine', 'spine02', ['spine02', 'spine01', 'breast.L', 'breast.R']),
         ('neck', 'chest', 'neck01', ['neck01', 'neck02']), ('head', 'neck', 'head', ['neck03', 'head', '*']), ('jaw', 'head', 'jaw', ['jaw', 'special04', 'oris01', 'oris02', 'oris06.L', 'oris07.L', 'oris06.R', 'oris07.R', 'tongue']),
         ('eye_L', 'head', 'eye.L', []), ('eye_R', 'head', 'eye.R', [])]
    for c in 'LR':
        q = lambda *k: [f'{i}.{c}' for i in k]
        R += [(f'shoulder_{c}', 'chest', f'clavicle.{c}', q('clavicle', 'shoulder01')), (f'upper_arm_{c}', f'shoulder_{c}', f'upperarm01.{c}', q('upperarm01')), (f'upper_arm_twist_{c}', f'upper_arm_{c}', f'upperarm02.{c}', q('upperarm02')),
              (f'forearm_{c}', f'upper_arm_{c}', f'lowerarm01.{c}', q('lowerarm01')), (f'forearm_twist_{c}', f'forearm_{c}', f'lowerarm02.{c}', q('lowerarm02')),
              (f'hand_{c}', f'forearm_{c}', f'wrist.{c}', q('wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4'))]
        for n, f in (('thumb', 1), ('index', 2), ('fingers', 3), ('ring', 4), ('pinky', 5)):
            for i in (1, 2, 3):
                R.append((f'{n}_{i}_{c}', f'hand_{c}' if i == 1 else f'{n}_{i - 1}_{c}', f'finger{f}-{i}.{c}', q(f'finger{f}-{i}')))
        R += [(f'thigh_{c}', 'hips', f'upperleg01.{c}', q('upperleg01', 'upperleg02')), (f'shin_{c}', f'thigh_{c}', f'lowerleg01.{c}', q('lowerleg01', 'lowerleg02')), (f'foot_{c}', f'shin_{c}', f'foot.{c}', q('foot')),
              (f'toe_{c}', f'foot_{c}', f'toe2-1.{c}', [f'toe{a}-{b}.{c}' for a in range(1, 6) for b in range(1, 4)])]
    return R


TABLE = table()
NOMS = [r[0] for r in TABLE]
PARENTS = [None if r[1] is None else NOMS.index(r[1]) for r in TABLE]


def reunir(os_):
    """La matrice qui verse les poids des 163 os dans ceux du jeu."""
    G = np.zeros((len(os_), len(NOMS)), np.float32)
    for j, o in enumerate(os_):
        i = next((i for i, r in enumerate(TABLE) if o in r[3] or any(k == 'tongue' and o.startswith('tongue') for k in r[3])), NOMS.index('head'))
        G[j, i] = 1
    return G


def etat(c):
    """Rotation et place des os du jeu dans la posture du corps."""
    L, T_ = np.zeros((len(NOMS), 3, 3)), np.zeros((len(NOMS), 3))
    for i, r in enumerate(TABLE):
        L[i], T_[i] = (np.eye(3), np.zeros(3)) if r[2] is None else (c.L[r[2]], c.T[r[2]])
    return L, T_


def quatre(W):
    """Quatre os au plus par point."""
    J = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, J, 1)
    return J, w / w.sum(1, keepdims=True)


# ------------------------------------------------------------------ cuire
FORMES = {'cligne': [('eye-left-closure', 1.), ('eye-right-closure', 1.)], 'regard_bas': [('eye-left-closure', .42), ('eye-right-closure', .42)],
          'sourcils_haut': [('eyebrows-left-up', .8), ('eyebrows-right-up', .7), ('eyebrows-left-inner-up', .3), ('eyebrows-right-inner-up', .3), ('eye-left-opened-up', .35), ('eye-right-opened-up', .35)],
          'sourcils_fronces': [('eyebrows-left-down', .9), ('eyebrows-right-down', .9), ('nose-compression', .25), ('eye-left-slit', .22), ('eye-right-slit', .22)],
          'sourire': [('mouth-corner-puller', .85), ('mouth-elevation', .15), ('eye-left-slit', .26), ('eye-right-slit', .30)],
          'triste': [('mouth-depression', .55), ('eyebrows-left-inner-up', .9), ('eyebrows-right-inner-up', .8), ('eye-left-closure', .10), ('eye-right-closure', .10)],
          'bouche_ouverte': [('mouth-open', .75)], 'souffle': [('mouth-pursing', .9), ('mouth-protusion', .45), ('mouth-parling', .12)]}


def cuire(petit=''):
    import bpy
    import bmesh
    import isaure_vive as IV
    import isaure_corps as I
    import portraits as PO
    from corps import rot, X
    t0 = time.time()
    dit = lambda *a: print(*a, round(time.time() - t0, 1), 's', flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    IV.CAPE = os.environ.get('ISAURE_CAPE', 'isaure-cape-i.npz')
    s = IV.Isaure()
    c, d = s.c, s.d
    sc = bpy.context.scene
    # la posture de pose : assise, la tête droite, celle où la cape est tombée
    p, _ = I.posture(c, 1, 0)
    p['tete'] = rot(X, 4)
    c.poser(p)
    MB = s.os()
    D0 = IV.ailleurs(MB, d['M0'])
    print('cape cousue à la même place que la pose :', round(float(np.abs(MB - s.capeM).max()), 3))
    G_ = reunir(c.os)
    LB, TB = etat(c)
    H = {}                                                                    # les étoffes fines, dans la posture de pose
    for o, A_, B_, W in s.lies:
        V = IV.suivre(A_, W, D0)
        o.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
        o.data.update()
        o.parent = None
        H[o['cle']] = (o, V, W @ G_)
    Vc = s.degage(IV.suivre(s.capeV, s.capeW, IV.ailleurs(MB, s.capeM)), .016)
    s.cape.data.vertices.foreach_set('co', Vc.astype(np.float32).ravel())
    s.cape.data.update()
    s.cape.parent = None
    H['cape'] = (s.cape, Vc, s.capeW @ G_)
    s.cape.data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (.150, .0200, .0140, 1)
    for o in list(bpy.data.objects):
        if o.name.startswith('tisonnier'):
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()

    def fige(o):
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        q = bpy.data.objects.new('fin-' + o.name, me)
        sc.collection.objects.link(q)
        return q

    def tri(o, cle):
        """Seulement les étoffes : ce qui est resté sous les semelles ne compte pas."""
        bm = bmesh.new()
        bm.from_mesh(o.data)
        if cle == 'gilet':
            bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .42], context='VERTS')
        bm.to_mesh(o.data)
        bm.free()
    # ---- les vêtements : (morceau léger, sources fines, triangles)
    def leger(noms, n, garde=None, sous_=()):
        """Un maillage simple fait des grilles d'origine, réduit."""
        bm = bmesh.new()
        for k in noms:
            o, V, _ = H[k]
            v = [bm.verts.new(q) for q in V]
            for f in o.data.polygons:
                try:
                    bm.faces.new([v[i] for i in f.vertices])
                except ValueError:
                    pass
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        if garde:
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if not garde(np.array(f.calc_center_median()), np.array(f.normal))], context='FACES')
        if garde:                                                              # les lambeaux isolés ne servent à rien
            reste = set(bm.faces)
            while reste:
                pile, bloc = [reste.pop()], []
                while pile:
                    f = pile.pop()
                    bloc.append(f)
                    for e in f.edges:
                        for g in e.link_faces:
                            if g in reste:
                                reste.discard(g)
                                pile.append(g)
                if len(bloc) < len(bm.faces) * .02:
                    bmesh.ops.delete(bm, geom=bloc, context='FACES')
        me = bpy.data.meshes.new('leger-' + noms[0])
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(me.name, me)
        sc.collection.objects.link(o)
        q = o.modifiers.new('d', 'DECIMATE')
        tr = sum(len(f.vertices) - 2 for f in me.polygons)
        q.ratio = min(1, n / tr)
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        o.data = me2
        for f in me2.polygons:
            f.use_smooth = True
        for v in me2.vertices:                                                 # ce qui passe sous une autre étoffe rentre un peu : à si peu de facettes, elle percerait
            q, n_ = np.array(v.co), np.array(v.normal)
            if any(a.ray_cast(Vector(q - n_ * .006), Vector(n_), .030)[0] is not None for a in sous_):
                v.co = q - n_ * .0085
        return o
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    def arbre(k):
        o, V, _ = H[k]
        return BVHTree.FromPolygons([tuple(v) for v in V], [tuple(f.vertices) for f in o.data.polygons])
    gi = arbre('gilet')
    ti = [arbre('tige'), arbre('tige.001')]
    def sous(ar, q, n, l=.035, r=.035):
        """Caché par l'autre étoffe, et de loin : ce qui est près d'un bord se découvre au premier geste."""
        a = np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0])
        a /= np.linalg.norm(a)
        b = np.cross(n, a)
        return all(ar.ray_cast(Vector(q + n * .0005 + a * x * r + b * y * r - n * .012 * (x * x + y * y)), Vector(n), l + .02 if x or y else .020)[0] is not None for x, y in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)))
    bas = lambda q, n: q[2] > .42
    cles = list(H)
    pres = lambda deb, sg=0, z=None: [k for k in cles if k.split('.')[0] in deb and (not sg or H[k][1][:, 0].mean() * sg > 0) and (z is None or H[k][1][:, 2].mean() > z)]
    m = .35 if petit else 1
    lots_ = [('cape', ['cape'], ['cape'], 3500, None), ('gilet', ['gilet'], pres(('gilet', 'gilet-ourlet'), 0, .3) + pres(('lacet', 'oeillet'), 0, .5), 1500, bas),
             ('tee', ['tee'], pres(('tee', 'tee-ourlet')), 2500, lambda q, n: not sous(gi, q, n)), ('pantalon', ['pantalon'], ['pantalon'], 1500, lambda q, n: not (sous(gi, q, n) or sous(ti[0], q, n) or sous(ti[1], q, n))),
             ('ceinture', ['ceinture'], ['ceinture'] + pres(('boucle', 'ardillon'), 0, .5), 220, None)]
    for k, sg in (('G', 1), ('D', -1)):
        lots_.append((f'botte-{k}', pres(('chaussure', 'tige', 'chaussure-semelle'), sg), pres(('chaussure', 'tige', 'chaussure-semelle', 'chaussure-languette', 'tige-bord', 'sangle', 'tirette', 'couture', 'boucle', 'ardillon', 'lacet'), sg, None), 640, None))
    lots_ = [(a, b, [k for k in f if a[:5] != 'botte' or H[k][1][:, 2].mean() < .4], n, g) for a, b, f, n, g in lots_]
    parts, fins, WL = [], [], []
    for a, b, f, n, g in lots_:
        o = leger(b, n * m, g, dict(tee=[gi], pantalon=[gi, *ti]).get(a, ()))
        V = np.concatenate([H[k][1] for k in b])
        W = np.concatenate([H[k][2] for k in b])
        L = IV.pts(o)
        import cuisson as K
        W = K.verser(o, V, np.concatenate([K.normales(H[k][1], [tuple(q.vertices) for q in H[k][0].data.polygons]) for k in b]), W)
        o['part'] = a
        parts.append(o)
        WL.append(W)
        F_ = []
        for k in f:
            q = fige(H[k][0])
            tri(q, k)
            F_.append(q)
        nf = len(F_)
        F_ = K.reunir(F_)
        fins.append(F_)
        dit(a, sum(len(q.vertices) - 2 for q in o.data.polygons), 'triangles,', len(f), 'sources')
    # ---- la tête et les mains
    co = H['corps'][0]
    Wc = H['corps'][2]
    c.poser({'origine': (0, 0, 0)})
    c0 = IV.suivre(c.V, _poids(c), IV.ailleurs(d['M0'], _repos(c)))
    u = cKDTree(c0).query(d['A:corps'])[1]                                      # le point du corps d'origine derrière chaque point gardé
    c.poser(p)
    LB, TB = etat(c)
    tetem = [NOMS.index(k) for k in NOMS if k.startswith(('head', 'jaw', 'neck', 'hand', 'thumb', 'index', 'fingers', 'ring', 'pinky', 'forearm'))]
    vis = Wc[:, tetem].sum(1) > .5
    cou = c.T['neck01'][2] - .13
    vis &= (np.array(H['corps'][1])[:, 2] > cou) | (Wc[:, [i for i in tetem if NOMS[i].startswith(('hand', 'thumb', 'index', 'fingers', 'ring', 'pinky', 'forearm_twist'))]].sum(1) > .5)
    yf = c.V[c.grp['helper-l-eye'], 1].min()
    ze = c.V[c.grp['helper-l-eye'], 2].mean()
    q = c.V[u]
    vis &= ~((q[:, 1] > yf + .125) & (q[:, 2] > ze - .10) & (np.abs(q[:, 0]) < .11))      # l'arrière du crâne ne sort jamais de la capuche
    bm = bmesh.new()
    bm.from_mesh(co.data)
    li = bm.verts.layers.int.new('u')
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        v[li] = v.index
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not vis[v.index]], context='VERTS')
    la_ = set(u[vis].tolist())                                                 # sous le col, la peau avait été retirée : on la remet, le col bâille quand elle bouge
    ici, zn, yn = c.peau(), c.tete['neck01'][2], c.tete['neck01'][1]
    lu = bm.loops.layers.uv[0]
    neufs, n0, Wm = {}, len(u), _poids(c) @ G_
    for k, (f, g_) in enumerate(zip(c.F, c.G)):
        if g_ != 'body' or all(i in la_ for i in f):
            continue
        q_ = c.V[f].mean(0)
        if not (zn - .125 < q_[2] < zn + .09 and abs(q_[0]) < .125):
            continue
        vs = []
        for i in f:
            if i not in neufs:
                w = bm.verts.new(ici[i])
                w[li] = n0 + len(neufs)
                neufs[i] = w
            vs.append(neufs[i])
        try:
            nf = bm.faces.new(vs)
        except ValueError:
            continue
        for l_, t_ in zip(nf.loops, c.FT[k]):
            l_[lu].uv = c.UV[t_]
    u = np.r_[u, np.array(list(neufs), int)]
    Wc = np.concatenate([Wc, Wm[list(neufs)]]) if neufs else Wc
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    dit('cou remis', len(neufs), 'points')
    me = bpy.data.meshes.new('tete')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(co.data.materials[0])
    t = bpy.data.objects.new('tete', me)
    sc.collection.objects.link(t)
    iu = np.zeros(len(me.vertices), int)
    me.attributes['u'].data.foreach_get('value', iu)
    for f in me.polygons:
        f.use_smooth = True
    dit('tête et mains', sum(len(q.vertices) - 2 for q in me.polygons), 'triangles')

    class Pour:                                                               # ce que rides() lit d'une personne
        pass
    r = Pour()
    r.c, r.corps = c, Pour()
    r.corps.data, r.corps.idx = me, u[iu]
    r.corps.__class__.__getitem__ = lambda q, k: q.idx
    PO.GENS_TON[0] = (.345, .185, .118)
    PO.rides(r, .50)
    # ---- dépliage
    def deplier(objs, marge=.004):
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs:
            o.select_set(True)
            if not o.data.uv_layers:
                o.data.uv_layers.new(name='UV')
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(78), island_margin=marge, area_weight=.3)
        bpy.ops.object.mode_set(mode='OBJECT')
        for o in objs:                                                         # la cape est un seul drap : elle se déplie comme elle a été taillée
            if o['part'] == 'cape':
                n, r_ = s.cape['cols'], s.cape['rangs']
                G2 = Vc.reshape(r_, n, 3)
                lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G2, axis=0), axis=2).mean(1))]
                la = np.linalg.norm(np.diff(G2, axis=1), axis=2)[s.cape['cou'] + 6:].sum(1).mean()
                j = cKDTree(Vc).query(IV.pts(o))[1]
                P2 = np.c_[(j % n) / (n - 1) * la, lg[j // n]]
                lv = np.zeros(len(o.data.loops), int)
                o.data.loops.foreach_get('vertex_index', lv)
                o.data.uv_layers.active.uv.foreach_set('vector', P2[lv].astype(np.float32).ravel())
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.average_islands_scale()
        bpy.ops.uv.pack_islands(margin=marge, rotate=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    deplier(parts)
    uv = me.uv_layers[0]
    A = np.zeros(len(uv.uv) * 2, np.float32)
    uv.uv.foreach_get('vector', A)
    neuf = me.uv_layers.new(name='cuit')
    neuf.uv.foreach_set('vector', A)
    me.uv_layers.active = neuf
    bpy.ops.object.select_all(action='DESELECT')
    t.select_set(True)
    bpy.context.view_layer.objects.active = t
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=.004, rotate=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    neuf = me.uv_layers['cuit']
    A = np.zeros(len(me.loops) * 2, np.float32)
    neuf.uv.foreach_get('vector', A)
    A = A.reshape(-1, 2)
    A *= .90 / A.max()                                                       # une bande libre, en haut et à droite : les yeux et les cils
    neuf.uv.foreach_set('vector', A.ravel())
    dit('déplié')
    # ---- cuisson
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ.get('ATLAS_FILS', 4))
    if not sc.world:
        sc.world = bpy.data.worlds.new('m')
    sc.world.light_settings.distance = .16

    def seul(m_):
        """La couleur de base, sans aucune lumière."""
        N, L = m_.node_tree.nodes, m_.node_tree.links
        b = next(q for q in N if q.type == 'BSDF_PRINCIPLED')
        out = next(q for q in N if q.type == 'OUTPUT_MATERIAL')
        e = N.new('ShaderNodeEmission')
        b_ = b.inputs['Base Color']
        if b_.links:
            L.new(b_.links[0].from_socket, e.inputs[0])
        else:
            e.inputs[0].default_value = b_.default_value
        vieux = out.inputs['Surface'].links[0].from_socket
        L.new(e.outputs[0], out.inputs['Surface'])
        return lambda: (L.new(vieux, out.inputs['Surface']), N.remove(e))

    def cuit(quoi, nom, n, paires, echant, gonfle=.010):
        im = bpy.data.images.new(nom, n, n, float_buffer=quoi != 'NORMAL', alpha=False)
        im.colorspace_settings.name = 'Non-Color'
        sc.cycles.samples = echant
        for i, (bas_, hauts) in enumerate(paires):
            if not bas_.data.materials or bas_.data.materials[0].name[:4] != 'cui-':
                pass
            mats = bas_.data.materials if not hauts else [_vierge(bpy, bas_)]
            for m_ in mats:
                N = m_.node_tree.nodes
                q = N.get('cible') or N.new('ShaderNodeTexImage')
                q.name, q.image = 'cible', im
                N.active = q
            defaire = []
            if quoi == 'EMIT':
                for m_ in {m_ for h in (hauts or [bas_]) for m_ in h.data.materials if m_}:
                    defaire.append(seul(m_))
            for o in bpy.data.objects:                                         # chaque morceau est cuit seul : la cape n'écrit pas sur la chemise
                if o.type in ('MESH', 'CURVES', 'CURVE'):
                    o.hide_render = o.hide_viewport = not (o in hauts or o is bas_)
            bpy.ops.object.select_all(action='DESELECT')
            for h in hauts:
                h.select_set(True)
            bas_.select_set(True)
            bpy.context.view_layer.objects.active = bas_
            gonfle_ = gonfle * (2. if bas_.get('part', '')[:5] == 'botte' else 1.6 if bas_.get('part') == 'ceinture' else 1.)
            bpy.ops.object.bake(type=quoi, use_selected_to_active=bool(hauts), cage_extrusion=gonfle_, max_ray_distance=gonfle_ * 3, margin=6, use_clear=i == 0, normal_space='TANGENT', uv_layer='' if hauts else 'cuit')
            for f in defaire:
                f()
        A = np.zeros(n * n * 4, np.float32)
        im.pixels.foreach_get(A)
        dit(quoi, nom)
        return A.reshape(n, n, 4)[::-1, :, :3].copy()
    nb = 512 if petit else 2048
    nt = 512 if petit else 2048
    pv = list(zip(parts, fins))
    pt = [(t, [])]
    s.t = t
    moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4      # cuit deux fois plus fin, puis moyenné : la toile ne fait plus de vagues
    R = dict(corps_c=moitie(cuit('EMIT', 'corps-c', nb * 2, pv, 1)), corps_n=moitie(cuit('NORMAL', 'corps-n', nb * 2, pv, 1)), corps_a=cuit('AO', 'corps-a', nb // 2, pv, 24),
             tete_c=cuit('EMIT', 'tete-c', nt, pt, 1), tete_n=cuit('NORMAL', 'tete-n', nt, pt, 1), tete_a=cuit('AO', 'tete-a', nt // 2, pt, 32))
    # ---- maillages : un point par (sommet, coordonnée de texture)
    def nu(o):
        me = o.data
        me.calc_loop_triangles()
        T_ = np.zeros(len(me.loop_triangles) * 3, int)
        me.loop_triangles.foreach_get('loops', T_)
        lv = np.zeros(len(me.loops), int)
        me.loops.foreach_get('vertex_index', lv)
        U = np.zeros(len(me.loops) * 2, np.float32)
        me.uv_layers.active.uv.foreach_get('vector', U)
        N = np.zeros(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('normal', N)
        return IV.pts(o), N.reshape(-1, 3), U.reshape(-1, 2), lv, T_.reshape(-1, 3)

    def souder(L):
        V, N, U, W, F, I_, b = [], [], [], [], [], [], 0
        for (v, n, uu, lv, f), w in L:
            cl = np.c_[lv, np.round(uu * 16384).astype(int)]
            _, a, inv = np.unique(cl, axis=0, return_index=True, return_inverse=True)
            V.append(v[lv[a]]); N.append(n[lv[a]]); U.append(uu[a]); W.append(w[lv[a]]); I_.append(lv[a])
            F.append(inv.ravel()[f] + b)
            b += len(a)
        return [np.concatenate(q) for q in (V, N, U, W, F, I_)]
    corps = souder([(nu(o), w) for o, w in zip(parts, WL)])
    P0 = IV.pts(t)
    qv = c.V[u[iu]]
    Wt = Wc[iu]
    face = (qv[:, 1] < yf + .062) & (qv[:, 2] > ze - .115) & (Wt[:, [NOMS.index('head'), NOMS.index('jaw')]].sum(1) > .5)
    bout_ = Wt[:, [i for i, k in enumerate(NOMS) if k.startswith(('hand', 'thumb', 'index', 'fingers', 'ring', 'pinky'))]].sum(1) > .5
    g = t.vertex_groups.new(name='allege')
    for i in np.flatnonzero(~face):
        g.add([int(i)], .45 if bout_[i] else 1., 'REPLACE')
    q = t.modifiers.new('d', 'DECIMATE')
    q.vertex_group = 'allege'
    q.vertex_group_factor = 1.
    n0 = sum(len(f.vertices) - 2 for f in me.polygons)
    q.ratio = min(1, 9300 / n0)
    me2 = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    t.modifiers.clear()
    t.data = me2
    me2.uv_layers.active = me2.uv_layers['cuit']
    dit('tête', n0, '→', sum(len(f.vertices) - 2 for f in me2.polygons), 'triangles, visage', int(face.sum()), 'points')
    iu = iu[cKDTree(P0).query(IV.pts(t))[1]]
    tm = souder([(nu(t), Wc[iu])])
    ur = u[iu][tm[5]]                                                         # vers les 19 000 points de MakeHuman
    dR = np.einsum('vj,jab->vab', tm[3], LB)
    Fo = {}
    for n, cb in FORMES.items():
        V2 = c.V.copy()
        for k, w in cb:
            V2 += _cible(k) * w
        dv = V2 - c.V
        dv -= np.median(dv[c.grp['body']], 0)
        Fo[n] = np.einsum('vab,vb->va', dR, dv[ur])
    np.savez(dossier(f'isaure{petit}-cuit.npz'), **R, **{f'corps_{k}': q for k, q in zip('VNUWFI', corps)}, **{f'tete_{k}': q for k, q in zip('VNUWFI', tm)}, ur=ur, LB=LB, TB=TB, **{'f_' + k: q for k, q in Fo.items()},
             **{'h_' + o.name.split('.')[0]: _poils(o, IV.ailleurs(MB, d['M0'])[s.it]) for o in s.tetes}, **{'n_' + o.name.split('.')[0]: len(o.data.curves) for o in s.tetes})
    dit('fini', len(corps[4]), '+', len(tm[4]))


def _vierge(bpy, o):
    if not o.data.materials:
        m = bpy.data.materials.new('cuit')
        m.use_nodes = True
        o.data.materials.append(m)
    return o.data.materials[0]


def _poils(o, D):
    h = np.zeros(len(o.data.points) * 3, np.float32)
    o.data.attributes['position'].data.foreach_get('vector', h)
    r = np.zeros(len(o.data.points), np.float32)
    o.data.attributes['radius'].data.foreach_get('value', r)
    return np.c_[h.reshape(-1, 3) @ D[:, :3].T + D[:, 3], r]


def _poids(c):
    W = np.zeros((len(c.V), len(c.os)), np.float32)
    for j, o in enumerate(c.os):
        for a, w in c.poids.get(o, ()):
            W[a, j] = w
    n = W.sum(1)
    W[n < 1e-6, c.os.index('head')] = 1
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def _repos(c):
    return np.array([np.c_[np.eye(3), c.tete[k]] for k in c.os])


def _cible(nom):
    import gzip
    import corps as C
    D = np.zeros((19158, 3))
    for l in gzip.open(f'{C.MH}targets/expression/units/caucasian/{nom}.target.gz', 'rt'):
        if l[0] != '#' and l.strip():
            i, x, y, z = l.split()
            D[int(i)] = float(x), float(y), float(z)
    return np.c_[D[:, 0], -D[:, 2], D[:, 1]] * .1


# ------------------------------------------------------------------ tête : yeux, cils, sourcils, mèches
OEIL = (.918, .918, .075)                                                     # centre et rayon du disque des yeux dans la texture (repère Blender, v vers le haut)
CILS = (.02, .925, .60, .995)
BRUN = np.array((.040, .0185, .0095))


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a < .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def iris(n):
    """Le globe vu de face, la prunelle au centre ; le rayon grossit l'iris, qui est ce qu'on regarde."""
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    r, a = np.hypot(x, y), np.arctan2(-y, x)
    g = 100 * np.clip(r, 0, 1) ** 2
    st = lambda b, c: np.clip((g - b) / (c - b), 0, 1)[..., None]
    R = np.random.default_rng(4)
    f = np.interp(a % TAU, np.linspace(0, TAU, 220), np.r_[q := gaussian_filter(R.random(219), 1.1, mode='wrap'), q[0]])
    f = (f - f.min()) / np.ptp(f)
    f2 = np.interp(a % TAU, np.linspace(0, TAU, 60), np.r_[q := R.random(59), q[0]])
    cour = np.exp(-((g - 14.5 - 2 * f2) / 2.2) ** 2)[..., None]                 # la couronne, plus claire, autour de la pupille
    ir = np.array([.060, .029, .013]) * (.45 + .95 * f)[..., None] * (1.15 - .5 * np.clip((g - 12) / 14, 0, 1))[..., None] + np.array([.050, .027, .011]) * cour * f[..., None]
    bl = np.array([.50, .44, .39]) * (1 - .30 * np.clip((g - 40) / 45, 0, 1))[..., None]
    v = gaussian_filter(R.normal(0, 1, (n, n)), 2.2)
    v = np.exp(-(v / .035) ** 2) * np.clip((g - 42) / 40, 0, 1) * .30             # quelques veines, au bord
    bl = bl * (1 - v[..., None] * [.15, .62, .62])
    K_ = np.array([.002, .002, .002]) * (1 - st(9.5, 11.5)) + ir * st(9.5, 11.5)
    K_ = K_ * (1 - st(22.5, 26)) + np.array([.016, .010, .007]) * (st(22.5, 26) - st(26, 31)) + bl * st(26, 31)
    return K_


def dessiner_cils(w, h, g=3):
    """Une bande de cils, racines en bas."""
    from PIL import Image, ImageDraw
    im = Image.new('L', (w * g, h * g), 0)
    d = ImageDraw.Draw(im)
    r = np.random.default_rng(2)
    for x in np.sort(r.random(150)) * w * g:
        l = h * g * r.uniform(.42, .84)
        k = r.normal(0, .12) + .25
        P_ = [(x + k * l * t + .10 * l * t * t, h * g - l * t) for t in np.linspace(0, 1, 8)]
        for i in range(7):
            d.line([P_[i], P_[i + 1]], fill=255, width=max(1, round(g * 2.6 * (1 - i / 8))))
    d.rectangle([0, h * g * .93, w * g, h * g], fill=255)
    return np.asarray(im.resize((w, h), 1), float) / 255


def meches_carte(n=512):
    """Quatre bandes de cheveux, de la plus pleine à la plus rare."""
    from PIL import Image, ImageDraw
    r = np.random.default_rng(3)
    A, C_ = Image.new('L', (n * 2, n * 2), 0), Image.new('L', (n * 2, n * 2), 128)
    da, dc = ImageDraw.Draw(A), ImageDraw.Draw(C_)
    for b, k in enumerate((230, 150, 80, 34)):
        x0, l = b * n / 2, n / 2
        for i in range(k):
            x = x0 + l * np.clip(r.normal(.5, .19), .08, .92)
            e = r.normal(0, l * .05)
            h = r.uniform(.72, 1.0)
            t = np.linspace(0, h, 14)
            q = (x - x0 - l / 2) * (1 - .55 * t ** 2) + x0 + l / 2 + e * np.sin(t * 3.4 + r.uniform(0, 3)) + r.normal(0, 1.2)
            P_ = [(float(q[j]), float(t[j] * n * 2)) for j in range(14)]
            v = int(np.clip(r.normal(128, 46), 20, 250))
            for j in range(13):
                w = 3 if j < 9 else 2
                da.line([P_[j], P_[j + 1]], fill=255, width=w)
                dc.line([P_[j], P_[j + 1]], fill=v, width=w)
    a = np.asarray(A.resize((n, n), 1), float) / 255
    c = np.asarray(C_.resize((n, n), 1), float) / 128
    c = np.where(a > .05, c, 1)
    y = np.linspace(0, 1, n)[:, None]
    col = BRUN * (c * (.80 + .30 * y - .25 * y ** 6))[..., None] ** 1.1                        # les racines dans l'ombre, les pointes éclaircies
    return np.dstack([srgb(col), a])


def cartes(H, n, m, combien, large, seg, ctr, garde, graine=1, voisins=60):
    """Des rubans qui suivent les mèches : (V, N, UV, F)."""
    S = H.reshape(n, m, 4)
    ok = garde(S)
    S = S[ok][..., :3]
    r = np.random.default_rng(graine)
    mi = S[:, m // 2]
    ch = [int(r.integers(len(S)))]
    d = np.linalg.norm(mi - mi[ch[0]], axis=1)
    while len(ch) < min(combien, len(S)):                                      # bien réparties
        k = int((d * r.uniform(.75, 1, len(d))).argmax())
        ch.append(k)
        d = np.minimum(d, np.linalg.norm(mi - mi[k], axis=1))
    ar = cKDTree(np.c_[S[:, 0], mi])
    V, N, U, F = [], [], [], []
    for k in ch:
        _, j = ar.query(np.r_[S[k, 0], mi[k]], min(voisins, len(S)))
        P_ = S[k] * .5 + S[j].mean(0) * .5
        i = np.linspace(0, m - 1, seg + 1)
        P_ = np.stack([np.interp(i, np.arange(m), P_[:, a]) for a in range(3)], 1)
        t = np.gradient(P_, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        o = P_ - ctr
        o -= (o * t).sum(1, keepdims=True) * t
        o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9
        b = np.cross(t, o)
        l = large * r.uniform(.8, 1.25) * np.interp(np.linspace(0, 1, seg + 1), [0, .3, 1], [.85 if large > .012 else .10, 1, .55])[:, None]
        q = int(r.choice(4, p=(.62, .26, .09, .03) if large > .012 else (.30, .35, .22, .13)))
        g = sum(len(v) for v in V)
        for e, c in ((-1, 0), (0, .5), (1, 1)):                                # trois points de large : la mèche est bombée
            V.append(P_ + b * l * e / 2 + o * (.0016 * (1 - abs(e))))
            N.append(o + b * e * .55)
            U.append(np.c_[np.full(seg + 1, (q + .04 + .92 * c) / 4), np.linspace(.99, .02, seg + 1)])
        a = seg + 1
        for c in (0, 1):
            for x in range(seg):
                p0, p1, p2, p3 = g + c * a + x, g + (c + 1) * a + x, g + (c + 1) * a + x + 1, g + c * a + x + 1
                F += [[p0, p1, p2], [p0, p2, p3]]
    N = np.concatenate(N)
    return np.concatenate(V), N / np.linalg.norm(N, axis=1, keepdims=True), np.concatenate(U), np.array(F)


def normales(V, F, U=None):
    """Lisses, même de part et d'autre d'une couture de texture."""
    _, k = np.unique(np.round(V * 2e5).astype(np.int64), axis=0, return_inverse=True)
    k = k.ravel()
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    M = np.zeros((k.max() + 1, 3))
    for i in range(3):
        np.add.at(M, k[F[:, i]], n)
    M /= np.linalg.norm(M, axis=1, keepdims=True) + 1e-12
    return M[k]


def webp(a, q=90):
    from PIL import Image
    f = io.BytesIO()
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f, 'WEBP', quality=q, method=5, alpha_quality=95)
    return f.getvalue()


def reduire(n):
    """Un relief deux fois plus petit : le jeu ne le lit pas plus fin."""
    q = (n[::2, ::2] + n[1::2, ::2] + n[::2, 1::2] + n[1::2, 1::2]) / 2 - 1
    return q / (np.linalg.norm(q, axis=-1, keepdims=True) + 1e-9) * .5 + .5


def grandir(a, n):
    from PIL import Image
    return np.asarray(Image.fromarray(np.asarray(a[..., 0], np.float32)).resize((n, n), 3))[..., None]


def assembler(G, c, petit='', debout=None):
    """Les trois maillages et leurs textures, dans le fichier."""
    import cuisson as K
    d = dict(np.load(dossier(f'isaure{petit}-cuit.npz')))
    LB, TB = d['LB'].copy(), d['TB'].copy()
    ih = NOMS.index('head')
    oe = yeux_de(c)
    for k in 'LR':
        i = NOMS.index(f'eye_{k}')
        LB[i], TB[i] = LB[ih], TB[ih] + LB[ih] @ (oe[k][0] - c.tete['head'])
    G.squelette(NOMS, PARENTS, LB, TB)
    import isaure_finition as Fi
    Fi.mains(d, c)
    Fi.bouche(d, LB[ih], TB[ih] - LB[ih] @ c.tete['head'])
    Fi.affiner_capuche(d)
    Lh, Th = LB[ih], TB[ih] - LB[ih] @ c.tete['head']
    q = lambda x: (x - Th) @ Lh
    Hn = Fi.nappes(q(d['h_cheveux'][:, :3]).reshape(int(d['n_cheveux']), -1, 3), q(d['tete_V']), d['tete_F'])
    d['cheveux_V'] = Hn[0] @ Lh.T + Th
    Fi.loger(d, d['corps_V'], d['cheveux_V'])
    Fi.sous_les_cheveux(d, d['cheveux_V'], Hn[3])
    Fi.reboucher(d)
    Fi.assouplir(d)
    Fi.ourler(d)
    Fi.amincir(d, TB)
    Fi.detendre(d)
    Fi.tomber(d)
    Fi.taille(d)
    Fi.coudre(d, LB, TB)
    Fi.poser_col(d['corps_V'], d['corps_F'], Fi.pieces(d))
    Fi.effiler(d)
    fc = ()
    if debout:
        from isaure_debout import Debout, lambeaux
        lambeaux(d, LB, TB, c)
        G.debout = Debout(d, LB, TB, c)
        fc = G.debout.corps_formes()
    # le corps
    n = len(d['corps_c'])
    ao = np.array(grandir(d['corps_a'], n))
    d['corps_c'], d['corps_n'] = np.array(d['corps_c']), np.array(d['corps_n'])
    Fi.defroisser(d, d['corps_c'], d['corps_n'], ao)
    Fi.tisser(d, d['corps_c'], d['corps_n'], ao)
    Fi.peindre_col(d, d['corps_c'], d['corps_n'], ao)
    col = srgb(d['corps_c'] * (.34 + .66 * np.clip(ao * 1.15, 0, 1)))
    m = G.matiere('corps', G.image(webp(col, 85), nom='corps-couleur'), G.image(webp(reduire(K.redresser(d['corps_n'])), 86), nom='corps-relief'), rug=.92, force=1., double=True)
    J, W = quatre(d['corps_W'])
    uv = lambda u: np.c_[u[:, 0], 1 - u[:, 1]]
    U_, F_, du = Fi.doublure_du_col(d, col)
    plus = lambda A: None if A is None else np.concatenate([A, A[du]])
    G.corps = G.maillage('corps', plus(d['corps_V']), plus(normales(d['corps_V'], d['corps_F'])), uv(U_), F_, plus(J), plus(W), m, [(q[0], *(plus(x) for x in q[1:])) for q in fc])
    G.nf = len(fc)
    # la tête
    Lh, Th = LB[ih], TB[ih] - LB[ih] @ c.tete['head']
    Vt = (d['tete_V'] - Th) @ Lh
    vieux = np.zeros(len(Vt), bool)
    for o, ray in oe.values():                                                 # les globes du corps d'origine, un rien plus gros que les nôtres, noircissaient le coin des yeux
        vieux |= np.linalg.norm(Vt - o, axis=1) < ray * 1.16
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    F = d['tete_F']
    lot = connected_components(coo_matrix((np.ones(2 * len(F)), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (len(Vt), len(Vt))), False)[1]
    seul = np.bincount(lot, ~vieux, len(Vt))[lot] == 0
    print('vieux globes :', int(seul[F].all(1).sum()), 'triangles retirés')
    d['tete_F'] = F[~seul[F].all(1)]
    net = Fi.ranger_peau(d)
    nf_ = len(net)
    Fi.poignets(d, TB)
    n = len(d['tete_c'])
    V, F, U = d['tete_V'], d['tete_F'], d['tete_U']
    ao = grandir(d['tete_a'], n)
    em = np.nan_to_num(Fi.places(np.repeat(d['est_main'][:, None], 3, 1).astype(float), F[:nf_][net], U, n)[..., :1])
    ao = ao * (1 - em) + (.76 + .24 * ao) * em                                 # les creux d'une main fermée ne restent pas noirs quand elle s'ouvre
    lin = d['tete_c'] * (.40 + .60 * np.clip(ao * 1.1, 0, 1) ** np.array([.8, 1.05, 1.1])) * np.clip((ao - .015) / .06, .06, 1)      # le fond de la bouche et des narines reste noir, même si la lune le traverse
    a = np.ones((n, n))
    orm = np.dstack([np.ones((n, n)), .56 + .06 * gaussian_filter(np.random.default_rng(1).normal(0, 1, (n, n)), 5) * 12, np.zeros((n, n))])
    nor = d['tete_n'].copy()
    Fi.paumes(d, lin, nor, em)
    Fi.ongles(d, c, lin, nor, F[:nf_][net], U)
    creux = np.clip(1 - (ao[..., 0] - .015) / .10, 0, 1)
    orm[..., 1] += (1 - orm[..., 1]) * creux                                   # le fond de la bouche ne brille pas
    Lh, Th = LB[ih], TB[ih] - LB[ih] @ c.tete['head']
    tetes = lambda q: (q - Th) @ Lh
    He = tetes(d['h_cheveux'][:, :3]).reshape(int(d['n_cheveux']), -1, 3)
    Fi.peindre(lin, nor, orm[..., 1], Fi.places(tetes(V), F[:nf_][net], U, n), np.array([0, *c.V[c.grp['helper-l-eye']].mean(0)[1:]]), He[:, 0], tetes(d['h_sourcils'].reshape(-1, 6, 4)[:, :3, :3]))
    # les yeux et les cils, dans la bande libre
    e = int(OEIL[2] * n)
    cx, cy = int(OEIL[0] * n), int((1 - OEIL[1]) * n)
    ir = iris(2 * e)
    lin[cy - e:cy + e, cx - e:cx + e] = ir
    orm[cy - e:cy + e, cx - e:cx + e, 1] = .10
    nor[cy - e:cy + e, cx - e:cx + e] = (.5, .5, 1)
    u0, v0, u1, v1 = CILS
    ch, cw = int((v1 - v0) * n), int((u1 - u0) * n)
    ci = dessiner_cils(cw, ch)
    yy, xx = int((1 - v1) * n), int(u0 * n)
    a[yy - 2:yy + ch + 10, xx - 6:xx + cw + 6] = 0
    a[yy:yy + ch, xx:xx + cw] = ci
    lin[yy - 2:yy + ch + 10, xx - 6:xx + cw + 6] = (.006, .0035, .002)
    orm[yy - 2:yy + ch + 10, xx - 6:xx + cw + 6, 1] = .8
    morts = {k[2:]: v for k, v in d.items() if k.startswith('f_')}
    noms = list(FORMES)
    N0 = normales(V, F)
    N0[d['mains_N'][0]] = d['mains_N'][1]
    PV, PN, PU, PF, PW = [V], [N0], [U], [F], [d['tete_W']]
    DV = {k: [morts[k]] for k in noms}
    DN = {k: [(normales(V + morts[k], F) - PN[0]) * (np.abs(morts[k]).max(1, keepdims=True) > 1e-6)] for k in noms}
    b = len(V)
    Lh, Th = LB[ih], TB[ih] - LB[ih] @ c.tete['head']
    for k in 'LR':
        o, ray = oe[k]
        n1, n2 = 22, 13
        aa, qq = np.meshgrid(np.linspace(0, TAU, n1 + 1), np.radians(np.array([0, 5, 10, 14, 18, 22, 26, 32, 42, 54, 68, 84, 100])))
        D = np.stack([np.sin(qq) * np.cos(aa), -np.cos(qq), np.sin(qq) * np.sin(aa)], -1)
        Ve = (o + D * ray * (1 + .055 * np.exp(-(qq / .46) ** 4))[..., None]).reshape(-1, 3) @ Lh.T + Th
        rr = np.sqrt(np.degrees(qq) / 100) * OEIL[2] * .985
        Ue = np.stack([OEIL[0] + rr * np.cos(aa), OEIL[1] + rr * np.sin(aa)], -1).reshape(-1, 2)
        l = n1 + 1
        Fe = np.array([[i * l + j, i * l + j + 1, (i + 1) * l + j + 1, i * l + j, (i + 1) * l + j + 1, (i + 1) * l + j] for i in range(n2 - 1) for j in range(n1)]).reshape(-1, 3)
        Ne = normales(Ve, Fe)
        if (Ne @ (Lh @ np.array([0, -1., 0]))).mean() < 0:
            Fe, Ne = Fe[:, ::-1], -Ne
        We = np.zeros((len(Ve), len(NOMS)), np.float32)
        We[:, NOMS.index(f'eye_{k}')] = 1
        PV.append(Ve); PN.append(Ne); PU.append(Ue); PF.append(Fe + b); PW.append(We)
        b += len(Ve)
        for q in noms:
            DV[q].append(np.zeros_like(Ve)); DN[q].append(np.zeros_like(Ve))
    # les dents et la langue, dans la bande libre elles aussi
    for gr, coul, os_, (tx, ty) in (('helper-upper-teeth', (.400, .335, .245), 'head', (.700, .955)), ('helper-lower-teeth', (.130, .098, .064), 'jaw', (.760, .955)), ('helper-tongue', (.110, .026, .021), 'jaw', (.820, .955))):
        Fq = [f for f, g_ in zip(c.F, c.G) if g_ == gr]
        if not Fq:
            print('absent', gr)
            continue
        ids = np.unique(np.concatenate(Fq))
        rg = {v: i for i, v in enumerate(ids)}
        Fd = np.array([[rg[f[0]], rg[f[i]], rg[f[i + 1]]] for f in Fq for i in range(1, len(f) - 1)])
        Vr = c.V[ids] + {'helper-upper-teeth': [0, -.0036, -.0084], 'helper-lower-teeth': [0, .0034, -.0034], 'helper-tongue': [0, .0135, -.0065]}[gr]
        Vd = Vr @ Lh.T + Th
        py, px = int((1 - ty) * n), int(tx * n)
        z = int(.024 * n)
        lin[py - z:py + z, px - z:px + z] = np.array(coul) * np.linspace(.45, 1, 2 * z)[:, None, None] if 'teeth' not in gr else Fi.dents(2 * z, coul, 'upper' in gr)
        orm[py - z:py + z, px - z:px + z, 1] = .34 if 'teeth' in gr else .70
        nor[py - z:py + z, px - z:px + z] = (.5, .5, 1)
        pr = np.clip((Vd[:, 1] - Vd[:, 1].min()) / .030, 0, 1)                  # du devant, clair, vers le fond de la bouche, sombre
        Ud = np.c_[np.full(len(Vd), tx), ty - .020 + .040 * pr]
        if 'teeth' in gr:                                                      # autour de l'arc, et de la gencive au bord
            an = np.arctan2(Vr[:, 0], Vr[:, 1].max() + .004 - Vr[:, 1])
            q_ = (Vr[:, 2] - Vr[:, 2].min()) / np.ptp(Vr[:, 2])
            Ud = np.c_[tx + .0225 * an / np.abs(an).max(), ty - .0225 + .045 * q_]
        Wd = np.zeros((len(Vd), len(NOMS)), np.float32)
        Wd[:, NOMS.index(os_)] = 1
        PV.append(Vd); PN.append(normales(Vd, Fd)); PU.append(Ud); PF.append(Fd + b); PW.append(Wd)
        b += len(Vd)
        for q in noms:
            x = np.zeros_like(Vd)
            if os_ == 'jaw' and q == 'bouche_ouverte':                          # la forme ouvre la bouche sans tourner la mâchoire : le menton donne la descente
                x += np.median(morts[q][np.argsort(np.linalg.norm(V - (Vd.mean(0) + [0, -.012, -.030]), axis=1))[:60]], 0)
            DV[q].append(x); DN[q].append(np.zeros_like(Vd))
    Vd, Fd = Fi.fond()
    py, px, z = int((1 - .955) * n), int(.650 * n), int(.020 * n)
    lin[py - z:py + z, px - z:px + z] = (.018, .0045, .0035)
    orm[py - z:py + z, px - z:px + z, 1] = .95
    nor[py - z:py + z, px - z:px + z] = (.5, .5, 1)
    Vb = Vd @ Lh.T + Th
    Wd = np.zeros((len(Vd), len(NOMS)), np.float32)
    k_ = np.clip((1.490 - Vd[:, 2]) / .012, 0, 1)
    Wd[:, ih], Wd[:, NOMS.index('jaw')] = 1 - k_, k_
    PV.append(Vb); PN.append(normales(Vb, Fd)); PU.append(np.tile([.650, .955], (len(Vd), 1))); PF.append(Fd + b); PW.append(Wd)
    b += len(Vd)
    for q in noms:
        x = np.zeros_like(Vb)
        if q == 'bouche_ouverte':
            x += k_[:, None] * np.median(morts[q][np.argsort(np.linalg.norm(V - (np.array([0, -.130, 1.450]) @ Lh.T + Th), axis=1))[:60]], 0)
        DV[q].append(x); DN[q].append(np.zeros_like(Vb))
    # les cils : une bande au bord de chaque paupière du haut, qui descend avec elle
    import isaure_corps as I
    class S_:
        pass
    s_ = S_()
    s_.c = c
    ok_ = np.unique(F)
    ar = cKDTree(V[ok_])
    for k in 'lr':
        o, ray = oe[k.upper()]
        sg = 1 if o[0] > 0 else -1
        q = tetes(V[ok_])
        e_ = np.linalg.norm(q - o, axis=1)
        q = q[(e_ > ray * 1.02) & (e_ < ray * 1.25) & (q[:, 1] < o[1] - .3 * ray) & (q[:, 2] > o[2] - .0012)]
        u_ = (q[:, 0] - o[0]) * sg / ray
        L_ = []
        for x in np.linspace(-.80, .95, 14):                                   # le bord de la paupière du haut, là où elle recouvre l'œil
            m = q[np.abs(u_ - x) < .13]
            if len(m):
                L_.append(m[m[:, 2].argmin()])
        L_ = np.array(L_)
        for _ in range(2):
            L_[1:-1] = (L_[:-2] + 2 * L_[1:-1] + L_[2:]) / 4
        L_ = o + (L_ - o) / np.linalg.norm(L_ - o, axis=1, keepdims=True) * np.maximum(np.linalg.norm(L_ - o, axis=1, keepdims=True), ray * 1.09)
        print('paupière', k, len(L_), ((L_[[0, 4, 7, 10, -1]] - o) * 1000).round(1).tolist())
        t = np.linspace(0, 1, len(L_))
        de = np.stack([sg * (-.25 + .95 * t), -np.ones(len(t)), .30 + 0 * t], 1)
        de /= np.linalg.norm(de, axis=1, keepdims=True)
        lg = (.0068 * (.50 + .60 * t))[:, None]
        bas_ = L_ + [0, -.0003, 0]
        Vc = np.concatenate([bas_, bas_ + de * lg * .55 + [0, 0, .0006], bas_ + de * lg + np.array([0, 0, 1]) * lg * .38])
        Vb = Vc @ Lh.T + Th
        n1 = len(t)
        Uc = np.concatenate([np.c_[u0 + (u1 - u0) * t, np.full(n1, v0 + (v1 - v0) * h_)] for h_ in (0.02, .5, .90)])
        Fc = np.array([[i * n1 + j, i * n1 + j + 1, (i + 1) * n1 + j + 1, i * n1 + j, (i + 1) * n1 + j + 1, (i + 1) * n1 + j] for i in range(2) for j in range(n1 - 1)]).reshape(-1, 3)
        Wl = np.zeros((len(Vb), len(NOMS)), np.float32)
        Wl[:, ih] = 1
        PV.append(Vb); PN.append(normales(Vb, Fc)); PU.append(Uc); PF.append(Fc + b); PW.append(Wl)
        b += len(Vb)
        j = ok_[ar.query(bas_ @ Lh.T + Th, 3)[1]]
        for q in noms:
            x = morts[q][j].mean(1)
            DV[q].append(np.concatenate([x, x, x])); DN[q].append(np.zeros_like(Vb))
    mt = G.matiere('tete', G.image(webp(np.dstack([srgb(lin), a]), 91), nom='tete-couleur'), G.image(webp(reduire(nor), 88), nom='tete-relief'), G.image(webp(orm[::4, ::4], 80), nom='tete-orm'), force=.9, alpha=.45, double=True)
    J, W = quatre(np.concatenate(PW))
    N_ = np.concatenate(PN)
    G.tete = G.maillage('tete', np.concatenate(PV), N_ / (np.linalg.norm(N_, axis=1, keepdims=True) + 1e-9), uv(np.concatenate(PU)), np.concatenate(PF), J, W, mt, [(k, np.concatenate(DV[k]), None) for k in noms])       # le jeu ne lit pas les normales des formes du visage
    # les cheveux
    ctr = Lh @ np.array([0, c.V[c.grp['helper-l-eye'], 1].min() + .092, c.V[c.grp['helper-l-eye'], 2].mean() + .018]) + Th
    av = -Lh[:, 1]
    oy = c.V[c.grp['helper-l-eye']].mean(0)[1:]

    he = d['h_echappees'].reshape(int(d['n_echappees']), 16, 4)
    q = tetes(he[..., :3])
    zq = q[..., 2] - oe['L'][0][2]
    libre = (np.abs(q[..., 0]).max(1) < .0735) & ~((np.abs(q[..., 0]) < np.where(zq > .012, .052, .0585)) & (zq < .034) & (zq > -.05)).any(1)      # aucune mèche ne traverse l'œil ni la joue
    print('mèches libres', int(libre.sum()), 'sur', len(he))
    A2 = cartes(he[libre], int(libre.sum()), 16, 22, .0021, 10, ctr, lambda S: np.ones(len(S), bool), 2, 2)
    np.save(dossier('pieces.npy'), Fi.pieces(d))
    Vn, Nn, Un, Fn = Hn
    demi = lambda u_: u_ * [.5, 1]
    Vh, Nh, Uh = np.concatenate([A2[0], Vn @ Lh.T + Th]), np.concatenate([A2[1], Nn @ Lh.T]), np.concatenate([demi(A2[2]), Un])
    Fh = np.concatenate([A2[3], Fn + len(A2[0])])
    Wh = np.zeros((len(Vh), len(NOMS)), np.float32)
    Wh[:, ih] = 1
    J, W = quatre(Wh)
    tc, tn = Fi.texture_nappe()
    mh = G.matiere('cheveux', G.image(webp(tc, 90), nom='cheveux'), G.image(webp(tn, 88), nom='cheveux-relief'), rug=.80, alpha=.42, double=True)
    G.maillage('cheveux', Vh, Nh, uv(Uh), Fh, J, W, mh)
    print('triangles : corps', len(d['corps_F']), 'tête et mains', sum(map(len, PF)), 'cheveux', len(Fh), flush=True)
    return LB, TB


def yeux_de(c):
    R = {}
    for k in 'lr':
        E = c.V[c.grp[f'helper-{k}-eye']]
        R[k.upper()] = (E.max(0) + E.min(0)) / 2, np.ptp(E, axis=0).max() / 2 * .985
    return R


# ------------------------------------------------------------------ gestes
from corps import X, Y, Z, rot, unit, repere                                   # noqa: E402

MAINS = dict(molle=((14, 14, 8), (22, 26, 14), (24, 30, 16), (28, 32, 18), (30, 32, 18)), ouverte=((8, 10, 6), (8, 13, 8), (14, 19, 11), (18, 24, 14), (21, 27, 16)), pend=((14, 18, 10), (24, 30, 16), (32, 38, 20), (38, 42, 22), (42, 44, 24)),
             montre=((24, 34, 20), (3, 5, 3), (52, 70, 40), (60, 76, 42), (64, 78, 42)), pince=((22, 26, 16), (40, 42, 22), (44, 44, 24), (40, 40, 22), (34, 36, 20)), tient=((68, 40, 30), (54, 80, 46), (56, 82, 46), (58, 84, 46), (60, 84, 46)))
# assise : les coudes sur les cuisses, les mains l'une près de l'autre, tournées vers le feu
BASE = dict(bassin=(8, 0, 0), thorax=(31, 2, 1), tete=(29, 3, 8), oeil=(6, 0),
            mR=(-.095, -.545, .640), dR=(.42, -.88, -.10), nR=(.50, .20, -.84), fR=MAINS['molle'], cR=(-.75, .25, -1), eR=2., pR=-6.,
            mL=(.100, -.520, .655), dL=(-.46, -.86, -.06), nL=(-.42, .20, -.88), fL=MAINS['molle'], cL=(.80, .25, -1), eL=2., pL=-4.,
            **{'f:' + k: 0. for k in FORMES})
RETARD = dict(oeil=-.10, tete=.0, thorax=.03, bassin=.05, mR=.07, mL=.07, cR=.05, cL=.05, dR=.12, dL=.12, nR=.12, nL=.12, fR=.17, fL=.17, eR=.17, eL=.17, pR=.17, pL=.17)      # le regard part le premier, les doigts arrivent les derniers


def jouer(cles, duree, boucle, ips=30, vie=None):
    """cles : [(instant, changements)], chaque pose part de la précédente. Rend les paramètres image par image."""
    from scipy.interpolate import PchipInterpolator
    P_, p = [], {k: np.asarray(v, float) for k, v in BASE.items()}
    for t, ch in cles:
        p = {**p, **{k.replace('_', ':') if k[:2] == 'f_' else k: np.asarray(v, float) for k, v in ch.items()}}
        P_.append((t, p))
    n = int(round(duree * ips))
    tt = np.arange(n + 1) / ips
    R = {}
    for k in BASE:
        A = np.stack([q[k] for _, q in P_])
        t = np.array([q for q, _ in P_], float)
        if boucle:
            t, A = np.concatenate([t - duree, t, t + duree]), np.concatenate([A, A, A])
        else:
            t, A = np.r_[t[0] - 1, t, t[-1] + 1], np.concatenate([A[:1], A, A[-1:]])
        g = np.unique(t, return_index=True)[1]
        R[k] = PchipInterpolator(t[g], A[g])(tt - RETARD.get(k, 0))
    return tt, R


def montrer(c, R, i, t, duree, boucle, oe, soupir=1.):
    """La posture du corps à l'image i."""
    q = {k: v[i] for k, v in R.items()}
    c.poser(posture_assise(c, q, t, duree, boucle, soupir))
    L, T_ = etat(c)
    ih = NOMS.index('head')
    for k in 'LR':
        j = NOMS.index(f'eye_{k}')
        T_[j] = T_[ih] + L[ih] @ (oe[k][0] - c.tete['head'])
        L[j] = L[ih] @ rot(Z, q['oeil'][1]) @ rot(X, q['oeil'][0])
    w = {k: float(q['f:' + k]) for k in FORMES}
    w['cligne'] = max(w['cligne'], .21 - .10 * w['sourcils_haut'])              # des paupières de quarante ans, un peu lourdes ; elles suivent le regard
    w['regard_bas'] = max(w['regard_bas'], float(np.clip(q['oeil'][0] / 14, 0, 1)) * .8)
    return L, T_, [w[k] for k in FORMES]


def bras_souple(c):
    """Un bras n'arrive jamais tendu d'un coup : près du bout de sa course, la main ralentit au lieu de verrouiller le coude."""
    dur, l0 = type(c).ik, np.linalg.norm(c.tete['lowerarm01.L'] - c.tete['upperarm01.L'])

    def ik(a, b, l1, l2, pole):
        if abs(l1 - l0) < .004:
            v, L = np.asarray(b, float) - a, l1 + l2
            d, d0, m = np.linalg.norm(v), .93 * L, .060 * L
            if d > d0:
                b = a + v / d * (d0 + m * (1 - math.exp(-(d - d0) / m)))
        return dur(a, b, l1, l2, pole)
    c.ik = ik


def posture_assise(c, q, t=0., duree=6., boucle=True, soupir=1.):
    """Ce que Corps.poser attend, à partir des réglages d'un geste."""
    sou = math.sin(TAU * t * round(duree / 3.6 + .01 if boucle else 1) / duree) if boucle else math.sin(TAU * t / 3.6)
    ch = c.tete['foot.L'][2]
    b = lambda a: rot(Z, a[2]) @ rot(Y, a[1]) @ rot(X, a[0])
    f = dict(origine=(0, .035, .490 - c.tete['upperleg01.L'][2]), bassin=b(q['bassin']), thorax=b(q['thorax'] - [.9 * sou * soupir, 0, 0]), tete=b(q['tete'] - [.5 * sou * soupir, 0, 0]))
    for k, sg, pl in (('R', -1, (-.185, -.455, ch + .004)), ('L', 1, (.205, -.340, ch + .004))):
        f[f'pied_vers.{k}'], f[f'pied.{k}'], f[f'genou.{k}'] = pl, ((sg * (.30 if sg < 0 else .38), -1, 0), Z), (sg * (.16 if sg < 0 else .30), -1, .9)
        f[f'main_vers.{k}'] = q['m' + k] + np.array([0, 0, .0022]) * sou * soupir
        f[f'coude.{k}'] = q['c' + k]
        d = unit(q['d' + k])
        n = unit(q['n' + k] - (q['n' + k] @ d) * d)
        f[f'paume.{k}'] = (d, n)
        f[f'doigts.{k}'], f[f'ecart.{k}'], f[f'pouce.{k}'] = q['f' + k].reshape(5, 3).tolist(), float(q['e' + k]), float(q['p' + k])
    return f


def cligner(tt, duree, instants, boucle):
    w = np.zeros(len(tt))
    for k in instants:
        for d in ((-duree, 0, duree) if boucle else (0,)):
            x = tt - k - d
            w = np.maximum(w, np.where(x < 0, np.clip(1 + x / .07, 0, 1), np.clip(1 - x / .15, 0, 1)))
    return w * w * (3 - 2 * w)


def parole(tt, duree, a, b, graine=2):
    """Une bouche qui parle, sans dire de mots précis : des syllabes inégales, des pauses."""
    r = np.random.default_rng(graine)
    w, t = np.zeros(len(tt)), a
    while t < b:
        l = r.uniform(.11, .21)
        w = np.maximum(w, r.uniform(.12, .42) * np.exp(-((tt - t) / (l * .55)) ** 2))
        t += l * 1.5 if r.random() > .16 else .42
    return w


def liste():
    v = lambda *a: np.array(a, float)
    H = {}
    # elle regarde le feu, respire, lève un instant les yeux, revient
    H['assise_repos'] = (6., True, [(0, {}), (1.6, dict(tete=(29, 3, 10), oeil=(4, 3))), (2.7, dict(tete=(22, 2, 3), oeil=(-4, -4), thorax=(22, 2, 0), f_sourcils_haut=.22)), (3.7, dict(tete=(23, 2, 2), oeil=(-3, -2))),
                                    (4.7, dict(tete=(31, 3, 8), oeil=(6, 1), thorax=(23, 2, 1), f_sourcils_haut=0., fR=np.array(MAINS['molle']) + 5))], (1.45, 2.45, 4.35), None)
    H['assise_raconte'] = (8., True, [
        (0, dict(tete=(16, 2, 0), oeil=(0, 0))),
        (.75, dict(mR=v(-.215, -.500, .790), dR=(.30, -.90, .30), nR=(.55, .25, .80), fR=MAINS['ouverte'], cR=(-.8, .5, -.7), eR=2., tete=(9, 4, -3), thorax=(17, 2, -3), f_sourcils_haut=.6)),
        (1.55, dict(mR=v(-.265, -.520, .815), dR=(-.25, -.92, .30), nR=(.20, .10, .98), tete=(11, 6, -7), thorax=(16, 3, -6))),
        (2.45, dict(mR=v(-.095, -.500, .835), dR=(.10, -.95, .28), nR=(.96, .05, .05), cR=(-1, .3, -.55), mL=v(.095, -.500, .828), dL=(-.10, -.95, .28), nL=(-.96, .05, .05), fL=MAINS['ouverte'], cL=(1, .3, -.55), eL=1.5, tete=(15, 0, 3), thorax=(19, 0, 1), f_sourcils_haut=0., f_sourcils_fronces=.65)),
        (3.35, dict(mR=v(-.215, -.500, .875), dR=(-.25, -.90, .40), nR=(.85, -.05, -.45), mL=v(.215, -.500, .868), dL=(.25, -.90, .40), nL=(-.85, -.05, -.45), eR=3., eL=3., tete=(5, -2, 2), thorax=(13, 0, 1), f_sourcils_haut=.95, f_sourcils_fronces=0.)),
        (4.35, dict(mR=v(-.090, -.360, .905), dR=(.72, -.45, .50), nR=(.35, .90, .10), fR=MAINS['molle'], eR=2., mL=v(.184, -.385, .606), dL=(-.32, -.82, -.42), nL=(-.10, .42, -.92), fL=MAINS['molle'], cL=(1, .35, -.35), eL=2., tete=(20, -3, 5), thorax=(20, 0, 2), oeil=(8, 13), f_sourcils_haut=.1, f_triste=.8)),
        (5.35, dict(mR=v(-.085, -.370, .890), tete=(25, -2, 10), oeil=(9, 11), thorax=(22, 1, 2), f_triste=.85)),
        (6.35, dict(mR=v(-.175, -.490, .735), dR=(.20, -.93, -.05), nR=(.45, .20, .85), fR=MAINS['ouverte'], tete=(12, 3, -1), oeil=(0, 0), f_triste=.15, f_sourire=.55)),
        (7.3, dict(mR=v(-.158, -.405, .592), dR=(.30, -.84, -.40), nR=(.12, .40, -.92), fR=MAINS['molle'], cR=(-1, .35, -.20), tete=(16, 2, 0), thorax=(23, 2, 1), f_sourcils_haut=0., f_triste=0., f_sourire=.12))], (.45, 1.95, 4.1, 5.9, 7.2), ((.25, 3.75), (5.75, 7.0)))
    H['assise_montre'] = (2.5, False, [(0, {}), (.18, dict(oeil=(-12, -14))), (.50, dict(tete=(12, 1, -12), oeil=(-6, -10), thorax=(17, 1, -5), mR=v(-.200, -.430, .800), dR=(-.10, -.80, .30), nR=(.60, .20, -.60), cR=(-1, .3, -.5))),
                                       (1.05, dict(mR=v(-.375, -.655, 1.085), dR=(-.32, -.93, .16), nR=(.50, -.10, -.86), fR=MAINS['montre'], cR=(-.9, .3, -.75), eR=0., pR=6., tete=(1, 2, -17), oeil=(-3, -3), thorax=(11, 2, -9), f_sourcils_haut=.35)),
                                       (1.35, dict(mR=v(-.372, -.648, 1.076))), (2.5, dict(mR=v(-.370, -.645, 1.070), oeil=(-2, -2)))], (.30,), None)
    H['assise_fige'] = (1.5, False, [(0, {}), (.10, dict(oeil=(-14, 12), f_sourcils_haut=.3)), (.36, dict(tete=(-3, 4, 14), oeil=(-2, 10), thorax=(13, 1, 3), f_sourcils_haut=.75, f_bouche_ouverte=.16, fR=np.array(MAINS['molle']) + 9, fL=np.array(MAINS['molle']) + 9)),
                                     (.55, dict(tete=(-1, 4, 13))), (1.5, dict(tete=(-1.5, 5, 14.5), oeil=(-1, 12)))], (), None)
    H['assise_paume'] = (3., False, [(0, {}), (.9, dict(mR=v(-.165, -.560, .800), dR=(.12, -.98, .12), nR=(.10, .10, .99), fR=MAINS['ouverte'], cR=(-.9, .4, -.7), eR=5., pR=-14., tete=(17, 2, -4), oeil=(10, -5), thorax=(20, 1, -3))),
                                     (1.7, dict(mR=v(-.165, -.575, .812), tete=(8, 3, -2), oeil=(-1, 0), f_sourcils_haut=.3)), (3., dict(mR=v(-.165, -.572, .808), f_sourire=.18))], (1.3,), None)
    a = [k * .5 for k in range(8)]
    H['assise_remue'] = (4., True, [(t, dict(mR=v(-.315 + .050 * math.cos(TAU * t / 2), -.560 + .042 * math.sin(TAU * t / 2), .770), dR=(.62, -.70, .10), nR=(.10, -.10, -.98) if False else (-.55, -.45, -.70), fR=MAINS['tient'], pR=-30., cR=(-1, .4, -.35),
                                             tete=(27 + 1.5 * math.sin(TAU * t / 4), 2, -13 + 2 * math.cos(TAU * t / 4)), oeil=(5, -5), thorax=(21, 3, -4 + 1.2 * math.cos(TAU * t / 2)))) for t in a], (1.1, 3.4), None)
    return H


def gestes(sortie=None, petit=''):
    import pickle
    from communs import travail
    from glb import Glb
    c = pickle.load(open(travail('isaure-corps.pickle'), 'rb'))
    G = Glb()
    assembler(G, c, petit, True)
    oe = yeux_de(c)
    bras_souple(c)
    G.vide('prise_R', 'hand_R', np.array([-.010, -.075, -.020]))
    G.vide('prise_L', 'hand_L', np.array([.010, -.075, -.020]))
    for n, (duree, boucle, cles, cl, voix) in liste().items():
        tt, R = jouer(cles, duree, boucle)
        q = [montrer(c, R, i, t, duree, boucle, oe, .35 if n == 'assise_fige' else 1.) for i, t in enumerate(tt)]
        w = np.array([k[2] for k in q])
        no = list(FORMES)
        w[:, no.index('cligne')] = np.maximum(w[:, no.index('cligne')], cligner(tt, duree, cl, boucle))
        if voix:
            w[:, no.index('bouche_ouverte')] = sum(parole(tt, duree, *v) for v in voix)
            w[:, no.index('souffle')] = .30 * sum(parole(tt, duree, *v, 5) for v in voix) * (w[:, no.index('bouche_ouverte')] < .4)
        G.geste(n, np.stack([k[0] for k in q]), np.stack([k[1] for k in q]), {G.tete: np.clip(w, 0, 1), G.corps: G.debout.poids_assis(n, len(tt))})
        print(n, len(tt), 'images', 'raccord' if boucle else '', round(float(np.abs(q[0][1] - q[-1][1]).max()), 4) if boucle else '', flush=True)
    for n in ('debout_repos', 'marche', 'se_leve'):
        L, T_, wc, wt = G.debout.geste(n)
        G.geste(n, L, T_, {G.tete: np.clip(wt, 0, 1), G.corps: wc})
        print(n, len(L), 'images, hanches', T_[0, 1].round(3), '→', T_[-1, 1].round(3), flush=True)
    print('foulée debout', round(G.debout.pas, 3), 'm par boucle')
    f = sortie or os.path.join(SORTIE, 'isaure.glb')
    print(f, G.ecrire(f), 'octets')


if __name__ == '__main__':
    dict(cuire=cuire, gestes=gestes)[sys.argv[1]](*sys.argv[2:])
