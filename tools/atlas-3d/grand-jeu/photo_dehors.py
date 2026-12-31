"""La gardienne dehors, au soleil du soir : un portrait de la taille à la tête, devant l'auberge du village, le lac et les arbres d'automne.

Même atelier que photos_profil.py ; veste de toile, col et foulard viennent de portraits.py ; l'auberge est celle du village (village-batiments/auberge-3.glb, dépliée par photo_dehors_auberge.mjs). Aucune image n'est générée par une IA.

usage : node photo_dehors_auberge.mjs $ATLAS_TRAVAIL/auberge.json                  le décor, une fois
        photo_dehors.py coudre                                              la veste, le col et l'écharpe, gardés dans $ATLAS_TRAVAIL/photo-dehors
        photo_dehors.py rendre sortie.png [rayons 24] [rendu 768] [taille 640]
"""
import json
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import photos_profil as PH
from photos_profil import A, BVHTree, C, G, GC, I, P, U, V_, Vector, X, Y, Z, bpy, cKDTree, deux, gaussian_filter1d, np, pente, rot, travail, unis
import portraits as PT


def corps():
    """La même femme : le visage au repos, un sourire qui commence d'un côté, les paupières un peu basses contre le soleil."""
    t = [('head/head-oval', .55), ('head/head-scale-vert-decr', .22), ('forehead/forehead-scale-vert-decr', .20), ('chin/chin-triangle', .45), ('head/head-age-decr', .25), ('head/head-scale-horiz-decr', .15), ('head/head-fat-decr', .15), ('chin/chin-jaw-drop-decr', .30), ('chin/chin-height-decr', .15), ('chin/chin-width-decr', .60), ('chin/chin-bones-decr', .55), ('nose/nose-scale-horiz-decr', .15),
         ('nose/nose-point-width-decr', .15), ('nose/nose-hump-incr', .10), ('mouth/mouth-upperlip-height-incr', .14), ('mouth/mouth-lowerlip-height-incr', .10), ('mouth/mouth-scale-horiz-incr', .10), ('mouth/mouth-laugh-lines-in', .30),
         ('eyebrows/eyebrows-trans-down', .30), ('eyebrows/eyebrows-angle-up', .15), ('neck/neck-scale-horiz-decr', .50), ('neck/neck-scale-depth-decr', .30), ('asym/asym-brown-1-l', .35), ('asym/asym-mouth-1-l', .30), ('asym/asym-jaw-1-r', .30), ('asym/asym-nose-1-l', .30), ('asym/asym-cheek-1-r', .30), ('asym/asym-eye-3-l', .25),
         (U + 'mouth-corner-puller', .48), (U + 'mouth-compression', .10), (U + 'eye-left-slit', .06), (U + 'eye-right-slit', .13), (U + 'eye-left-closure', .06), (U + 'eye-right-closure', .09), (U + 'eyebrows-left-down', .14), (U + 'eyebrows-right-down', .20)]
    t += deux('cheek/cheek-bones-incr', .45, .30) + deux('cheek/cheek-volume-incr', .10, .16) + deux('eyes/eye-bag-incr', .16, .22) + deux('eyes/eye-scale-incr', .28)
    return C.charger(sexe='female', muscle=.50, poids=.60, vieux=.20, taille=.55, origines={'african': 1.}, plus=t)


MARINE, MOUSSE, MIEL = (.020, .029, .050), (.050, .056, .020), (.40, .235, .040)


def coiffe(s, peau, obst):
    PH.coiffe_keeper(s, peau, obst, True)


PH.PHOTOS['dehors'] = dict(corps=corps, peau=(.135, .064, .037), coiffe=coiffe, cuir=(.020, .013, .010), iris=(.026, .012, .006), front=dict(haut=.055, tempes=.006, flou=.010, patte=.34), tete=(-10, -1, 5), regard=(-.35, -4, .30),
                           sourcils=dict(ton=(.018, .012, .009), n=800, epais=.0043, haut=.0138, arc=.0040, queue=.0040, longueur=.0066, large=(-.0178, .0268)))


# ------------------------------------------------------------------ les habits
def habiller():
    p = PH.preparer('dehors')
    c = corps()
    q = {'thorax': rot(X, 3) @ rot(Y, -2), 'tete': None, 'origine': (0, 0, 0)}
    ch, a = c.tete['foot.L'][2], p['tete']
    q['tete'] = rot(Z, a[0]) @ rot(Y, a[2]) @ rot(X, a[1])
    for k, sg in (('L', 1), ('R', -1)):
        q[f'bras.{k}'], q[f'avant.{k}'], q[f'doigts.{k}'] = (sg * .24, .06, -1), (sg * .02, -.34, -1), G.REPOS
        q[f'pied_vers.{k}'], q[f'pied.{k}'], q[f'genou.{k}'] = (sg * .11, .0, ch), ((sg * .2, -1, 0), Z), (sg * .14, -1, 0)
    c.poser(q)

    def vetir():
        s = G.base(c, q, p['peau'], (.070, .058, .044), MARINE, 1.80)
        t = s.che.modifiers['tissu'].settings                                  # une veste de toile : trop large, elle fronce sous son propre poids
        t.shrink_min, t.bending_stiffness = -.075, .10
        t.tension_stiffness = t.compression_stiffness = 9
        G.tombe(s)
        return s
    return V_.cousu('habits', vetir)


def bout(s, mat, x0, long, large, sous):
    """Le bout de l'écharpe : pincé sous le tour de cou, il tombe sur la poitrine et se pose sur elle."""
    cou = s.c.T['neck01']
    ar = P.arbre([o for o in sous])
    nu, nv = 30, 76
    r = np.random.default_rng(4)
    u, v = np.linspace(-1, 1, nu), np.linspace(0, 1, nv)
    V = np.zeros((nv, nu, 3))
    for i, t in enumerate(v):
        z = cou[2] - .045 - long * t
        l = large * (.50 + .50 * pente(0, .45, t))
        x = x0 + .012 * t + u * l
        y = min([-.05] + [h[0].y for h in (ar.ray_cast(Vector((k, -.6, z)), Vector((0, 1, 0)), .7) for k in x) if h[0] is not None]) - .020
        V[i] = np.c_[x, y - .007 * (1 - .4 * t) * np.cos(u * 8.5 + .6) + .003 * np.sin(u * 17 + 3 * t), np.full(nu, z) + .004 * np.sin(u * 3)]
    o = A.maille('bout', V.reshape(-1, 3), [[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)], mat)
    P.drape(o, [(j, 1.) for j in range(2 * nu)], 40, masse=.20, raideur=22, pli=.9, q=7, auto=False, ecart=.003)
    k = P.choc(sous, .010, .004)
    P.derouler(40)
    P.fige(o)
    bpy.data.objects.remove(k)
    V = np.array([q.co for q in o.data.vertices]).reshape(nv, nu, 3)
    G.epaissir(o, .0018, 1)
    # la frange : des fils réunis par petits nœuds
    F = []
    for j in np.linspace(0, nu - 1.01, 46):
        i, w = int(j), j % 1
        b, h = V[-1, i] * (1 - w) + V[-1, i + 1] * w, V[-4, i] * (1 - w) + V[-4, i + 1] * w
        d = unis(unis(b - h) + r.normal(0, .10, 3) + [0, 0, -.5])
        for _ in range(9):
            e = r.normal(0, .0007, 3)
            F.append([b + e + d * .030 * q * r.uniform(.9, 1.05) + r.normal(0, .0009, 3) * q * 2 + [0, 0, -.004 * q * q] for q in np.linspace(0, 1, 7)])
    s.meches('frange', np.array(F), mat, r0=.00042, r1=.00026, suit=None)
    return o


def coudre():
    s = habiller()
    toile = s.che.data.materials[0]
    s.col = PT.col(s, toile)
    laine = P.etoffe(MIEL, 'foulard', .94, 1900, .24, None, .30, .009, .06)
    s.fou = PT.foulard(s, laine, .235, .10, (s.col,))
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE' or o.name.startswith(('choc', 'obs', 'collants')):
            bpy.data.objects.remove(o)
    P.garder(s, travail('photo-dehors'))


def couper(s):
    """Ce qui fait une veste et non un maillot : la patte boutonnée, les coutures, une poche à rabat, la courroie d'une besace."""
    fil = P.etoffe((.16, .13, .085), 'fil-veste', .9)
    me = s.che.data
    V0, V1 = np.zeros(len(me.vertices) * 3, np.float32), np.zeros(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', V0)
    vraie = PT.piquer                                                          # les plis de portraits.py sont taillés pour un homme large : le tiers suffit ici, et les coutures se posent après
    PT.piquer = lambda s_, *a, **k: attente.append((a, k))
    attente = []
    PT.veste(s, fil, MARINE)
    PT.piquer = vraie
    me.vertices.foreach_get('co', V1)
    me.vertices.foreach_set('co', V0 + (V1 - V0) * .34)
    me.update()
    ar = P.arbre([s.che])
    for (Q_, N_, *a), k in attente:
        if abs(N_[0][2] - .15) < 1e-6:                                         # l'empiècement s'arrête à la manche
            Q_, N_ = zip(*[(q, n) for q, n in zip(Q_, N_) if abs(q[0]) < .150])
        Q_ = [np.array((ar.ray_cast(Vector(q + n * .05), Vector(-np.array(n)), .12)[0]) or q) for q, n in zip(Q_, N_)]
        vraie(s, Q_, N_, *a, **k)
    poche, vert, cuir, laiton = P.etoffe(tuple(np.array(MARINE) * 1.25), 'poche', .95, 3000, .38, None, .07, .016), P.etoffe(MOUSSE, 'empiecement', .95, 3000, .30, None, .07, .016), P.cuir((.105, .055, .028), 'courroie', .55, .7), P.laiton()
    s.col.data.materials.clear()
    s.col.data.materials.append(vert)
    ar = P.arbre([s.che])
    cou, taille = s.c.T['neck01'], s.c.T['spine04'][2] - .16

    def pose(x, z):
        h = ar.ray_cast(Vector((x, -.7, z)), Vector((0, 1, 0)), .9)
        return None if h[0] is None else (np.array(h[0]), np.array(h[1]))

    def ligne(P_, large, mat, nom):
        L = [q for q in (pose(*p) for p in P_) if q]
        Q_, N_ = np.array([q[0] for q in L]), np.array([q[1] for q in L])
        N_ = unis(gaussian_filter1d(N_, 4, axis=0, mode='nearest'))
        Q_ = gaussian_filter1d(Q_, 2, axis=0, mode='nearest') + N_ * .002
        PT.piquer(s, Q_, N_, large, mat, fil, nom=nom)
        return Q_, N_
    Q_, N_ = ligne([(.004, z) for z in np.linspace(cou[2] - .05, taille, 80)], .036, s.che.data.materials[0], 'patte')
    for i in range(14, 80, 15):
        if i < len(Q_):
            n = N_[i]
            M = np.eye(4)
            M[:3, 2] = n
            M[:3, 0] = unis(np.cross([0, 0, 1.], n))
            M[:3, 1] = np.cross(n, M[:3, 0])
            M[:3, 3] = Q_[i] + n * .0045
            bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.0075, depth=.0032)
            o = bpy.context.object
            import mathutils
            o.matrix_world = mathutils.Matrix(M.tolist())
            o.data.materials.append(laiton)
            b = o.modifiers.new('b', 'BEVEL')
            b.width, b.segments = .0012, 3
    zp = cou[2] - .205                                                         # la poche de poitrine, du côté du cœur
    for (x0, x1, z0, z1), ep in (((.070, .160, zp - .105, zp), .0022), ((.066, .164, zp - .030, zp + .006), .0050)):
        n, m = 26, 26
        V = []
        for z in np.linspace(z1, z0, m):
            for x in np.linspace(x0, x1, n):
                q = pose(x, z)
                V.append(q[0] + q[1] * ep if q else [x, -.1, z])
        V = np.array(V).reshape(m, n, 3)
        V = gaussian_filter1d(gaussian_filter1d(V, 2, axis=0, mode='nearest'), 2, axis=1, mode='nearest')
        o = A.maille('poche', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1] for i in range(m - 1) for j in range(n - 1)], poche)
        G.epaissir(o, .0022, 1)
    Q_, N_ = [], []                                                            # la courroie : de l'épaule droite à la hanche gauche
    for t in np.linspace(-.12, 1.05, 90):
        o_ = np.array([-.115 + .27 * t, .02, cou[2] - .02 - .42 * t])
        d = unis(np.array([-.12 + .25 * t, -1., 1.2 * max(0, .25 - t) * 3]))
        h = ar.ray_cast(Vector(o_ + d * .5), Vector(-d), .6)
        if h[0] is not None:
            Q_.append(np.array(h[0]) + d * .004)
            N_.append(d)
    Q_, N_ = gaussian_filter1d(np.array(Q_), 4, axis=0, mode='nearest'), unis(gaussian_filter1d(np.array(N_), 5, axis=0, mode='nearest'))
    for _ in range(4):                                                         # tendue : elle passe sur les plis, jamais dedans
        T_ = unis(np.gradient(Q_, axis=0))
        B_ = np.cross(T_, N_)
        e = np.zeros(len(Q_))
        for w in (-.017, -.009, 0, .009, .017):
            for i, (q, n) in enumerate(zip(Q_ + B_ * w, N_)):
                h = ar.ray_cast(Vector(q + n * .06), Vector(-n), .12)
                if h[0] is not None:
                    e[i] = max(e[i], .06 - h[3] + .0035)
        Q_ = Q_ + N_ * np.maximum(e, gaussian_filter1d(e, 4, mode='nearest'))[:, None]
        Q_ = gaussian_filter1d(Q_, 1.5, axis=0, mode='nearest')
    s.bandouliere = P.ruban('courroie', Q_, N_, .036, cuir, .0040)
    i = 34
    P.boucle(Q_[i] + N_[i] * .003, N_[i], unis(Q_[i - 2] - Q_[i + 2]), .046, .034, laiton, .0024)


# ------------------------------------------------------------------ le village derrière elle
def matiere(nom, col, rude=.9, bruit=6., var=.35, transl=0.):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    t, k, x = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeMix')
    x.data_type = 'RGBA'
    k.inputs['Scale'].default_value, k.inputs['Detail'].default_value = bruit, 6
    L.new(t.outputs['Object'], k.inputs['Vector'])
    L.new(k.outputs['Fac'], x.inputs[0])
    x.inputs[6].default_value, x.inputs[7].default_value = (*np.array(col) * (1 - var), 1), (*np.minimum(1, np.array(col) * (1 + var)), 1)
    L.new(x.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = rude, .2
    if transl:
        b.inputs['Subsurface Weight'].default_value = 0
        b.inputs['Transmission Weight'].default_value = 0
        o, d, s_ = next(q for q in N if q.type == 'OUTPUT_MATERIAL'), N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader')
        L.new(x.outputs[2], d.inputs['Color'])
        s_.inputs[0].default_value = transl
        L.new(b.outputs[0], s_.inputs[1])
        L.new(d.outputs[0], s_.inputs[2])
        L.new(s_.outputs[0], o.inputs['Surface'])
    return m


def auberge(M):
    """L'auberge du village, au niveau trois (dépliée par photo_dehors_auberge.mjs) : la pierre, le bois, le chaume et leur teinte viennent du fichier."""
    j = json.load(open(travail('auberge.json')))
    V = np.array(j['V']).reshape(-1, 3) * j['echelle'] + [0, j['echelle'][1] * .616 - .3, 0]
    V = np.c_[V[:, 0], -V[:, 2], V[:, 1]]
    F = np.array(j['F']).reshape(-1, 3)
    fond = np.array([(.42, .37, .31), (.26, .16, .090), (.32, .30, .27), (.18, .12, .08), (.60, .42, .17), (.55, .45, .33), (.40, .33, .25)])
    k = np.round(np.array(j['M']).reshape(-1, 4)[:, 0] * 255 / 16).astype(int).clip(0, 6)
    teinte = fond[k] * np.clip(np.array(j['T']).reshape(-1, 4)[:, :3] * 2, 0, 1.6)
    m = matiere('auberge', (.5, .5, .5), .9, 2.5, .30)
    N, L = m.node_tree.nodes, m.node_tree.links
    e = N['Principled BSDF'].inputs['Base Color']
    x, at, q = e.links[0].from_socket, N.new('ShaderNodeAttribute'), N.new('ShaderNodeVectorMath')
    at.attribute_name, q.operation = 'teinte', 'MULTIPLY'
    L.new(x, q.inputs[0])
    L.new(at.outputs['Color'], q.inputs[1])
    g = N.new('ShaderNodeVectorMath')
    g.operation, g.inputs[1].default_value = 'SCALE', (0, 0, 0)
    g.inputs['Scale'].default_value = 2.
    L.new(q.outputs[0], g.inputs[0])
    L.new(g.outputs[0], e)
    o = A.maille('auberge', V, F.tolist(), m)
    c = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.c_[teinte, np.ones(len(V))].astype(np.float32).ravel())
    o.matrix_world = M


def arbre(p, haut, ton, graine, n=9000):
    """Un arbre d'automne : un tronc, des branches, des feuilles qui laissent passer le soleil."""
    r = np.random.default_rng(graine)
    p = np.array(p, float)
    m, e = matiere(f'feuilles-{graine}', ton, .7, 1.2, .45, .45), matiere('ecorce', (.075, .055, .040), .95, 9, .4)
    bo = []
    for i in range(16):
        a, h = r.uniform(0, math.tau), r.uniform(.34, .96)
        d = haut * .27 * math.sqrt(max(.05, 1 - ((h - .55) / .5) ** 2)) * r.uniform(.4, 1.)
        bo.append((p + [math.cos(a) * d, math.sin(a) * d, haut * h], haut * r.uniform(.09, .16)))
    k = r.integers(0, len(bo), n)
    c_ = np.array([b[0] for b in bo])[k] + unis(r.normal(0, 1, (n, 3))) * (np.array([b[1] for b in bo])[k] * r.random(n) ** .35)[:, None] * [1.15, 1.15, .8]
    u = unis(r.normal(0, 1, (n, 3)))
    w = unis(np.cross(u, r.normal(0, 1, (n, 3))))
    t = haut * .011 * r.uniform(.6, 1.3, n)[:, None]
    V = np.stack([c_ - u * t, c_ + w * t * .7, c_ + u * t, c_ - w * t * .7], 1).reshape(-1, 3)
    A.maille('feuilles', V, (np.arange(n)[:, None] * 4 + np.arange(4)).tolist(), m)
    a = np.linspace(0, math.tau, 9)[:-1]
    T_ = [p + [math.cos(x) * R, math.sin(x) * R, h] for h, R in ((0, haut * .035), (haut * .3, haut * .022), (haut * .8, haut * .008)) for x in a]
    A.maille('tronc', T_, [[i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j] for i in range(2) for j in range(8)], e)


def village(o, f, d):
    """o : l'œil ; f, d : devant lui et à sa droite, à plat. Tout se place dans ce repère : (à droite, au loin, en haut)."""
    q = lambda a, b, h=0.: np.array([*(o[:2] + d[:2] * a + f[:2] * b), h])
    pre = matiere('pre', (.23, .19, .050), .95, 1.4, .55)
    A.maille('pre', [q(-60, -8), q(60, -8), q(60, 17.5), q(3.4, 17), q(1.7, 19), q(.2, 26), q(-.5, 40), q(1.9, 69), q(-60, 70)], [[0, 1, 2, 3, 4, 5, 6, 7]], pre)
    eau = matiere('lac', (.020, .070, .100), .10, 2, .2)
    N, L = eau.node_tree.nodes, eau.node_tree.links
    b, w, k = N['Principled BSDF'], N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump')
    w.inputs['Scale'].default_value, w.inputs['Detail'].default_value, k.inputs['Strength'].default_value, k.inputs['Distance'].default_value = 1.6, 4, .35, .12
    L.new(N['Texture Coordinate'].outputs['Object'], w.inputs['Vector'])
    L.new(w.outputs['Fac'], k.inputs['Height'])
    L.new(k.outputs[0], b.inputs['Normal'])
    b.inputs['Specular IOR Level'].default_value = .5
    A.maille('lac', [q(-300, 12, -.35), q(300, 12, -.35), q(300, 420, -.35), q(-300, 420, -.35)], [[0, 1, 2, 3]], eau)
    r = np.random.default_rng(3)
    for j, (loin, haut, ton) in enumerate(((150, 11, (.20, .105, .030)), (240, 30, (.17, .12, .075)), (400, 74, (.20, .21, .26)))):      # la rive d'en face, les collines, la montagne
        x = np.linspace(-1, 1, 240)
        h = haut * (.55 + .30 * np.sin(x * 5 + j * 2.1) + .16 * np.sin(x * 13 + j) + .07 * np.sin(x * 37 + 2 * j)) + gaussian_filter1d(r.normal(0, 1, 240), 1.2) * haut * .045
        V = [q(a * loin * .8, loin, -.4) for a in x] + [q(a * loin * .8, loin + haut * 1.4, max(.5, g)) for a, g in zip(x, h)]
        A.maille('colline', V, [[i, i + 1, 241 + i, 240 + i] for i in range(239)], matiere(f'colline-{j}', ton, 1, .06 if j else .25, .45))
    for a, b_, h, ton, g, n in ((2.9, 15, 6.4, (.62, .26, .020), 11, 12000), (4.6, 16.4, 7.0, (.55, .10, .018), 12, 9000), (-4.4, 24, 5.2, (.66, .34, .030), 13, 9000), (1.2, 66, 9., (.60, .30, .03), 14, 5000), (-1.6, 54, 7., (.50, .13, .02), 15, 5000)):
        arbre(q(a, b_), h, ton, g, n)
    import mathutils
    x_, y_ = d[:3], f[:3]
    co, si = math.cos(math.radians(200)), math.sin(math.radians(200))
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2] = x_ * co + y_ * si, y_ * co - x_ * si, [0, 0, 1]
    M[:3, 3] = q(-8.6, 47)
    auberge(mathutils.Matrix(M.tolist()))


def ciel(sc):
    w = bpy.data.worlds.new('ciel')
    sc.world = w
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    t, s_, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB')
    L.new(t.outputs['Generated'], s_.inputs[0])
    L.new(s_.outputs['Z'], r.inputs[0])
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0., (1., .60, .28, 1)
    e[1].position, e[1].color = .75, (.16, .25, .44, 1)
    for p_, c in ((.10, (1., .68, .40, 1)), (.28, (.70, .62, .56, 1))):
        e.new(p_).color = c
    L.new(r.outputs[0], N['Background'].inputs[0])
    N['Background'].inputs[1].default_value = .95


def rendre(sortie, spp=24, cote=768, taille=640):
    from PIL import Image
    p = PH.preparer('dehors')
    s = P.reprendre(travail('photo-dehors'))
    PH.retoucher(s, corps())
    couper(s)
    for o in [o for o in bpy.data.objects if o.name.startswith(('bout', 'frange'))]:
        bpy.data.objects.remove(o)
    s.bout = bout(s, s.fou.data.materials[0], .026, .230, .050, [s.che, s.fou, s.bandouliere])
    PH.lisiere(s, **p['front'])
    peau = PH.Peau(s)
    p['coiffe'](s, peau, [])
    I.cils(s, G.poil((.006, .004, .003), 'cil'), long=.0056)
    PH.sourcils(s, peau, **p['sourcils'])
    PH.regard(s, p['iris'], s.c.T['head'] + np.array(p['regard']))
    for o in list(bpy.context.scene.objects):
        if o.type in ('LIGHT', 'CAMERA', 'ARMATURE'):
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    e = np.mean([s.c.point('head', q) for q in peau.oeil], 0)
    a = math.radians(-36)
    f, d = np.array([-math.sin(a), math.cos(a), 0]), np.array([math.cos(a), math.sin(a), 0])
    vise = np.array([s.c.T['neck01'][0], s.c.T['neck01'][1], e[2] - .185]) + d * .035
    loin, champ = 2.3, .80
    oeil = vise - f * loin + [0, 0, .06]
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('portrait')
    cam.sensor_width, cam.lens, cam.clip_end = 36, 36 * loin / champ, 2000
    cam.dof.use_dof, cam.dof.aperture_fstop = True, 4.
    k = bpy.data.objects.new('portrait', cam)
    k.location = oeil
    k.rotation_euler = (Vector(vise) - Vector(oeil)).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.focus_distance = float((e - oeil) @ unis(vise - oeil)) - .02
    sc.collection.objects.link(k)
    sc.camera = k
    village(oeil, f, d)
    ciel(sc)
    so = bpy.data.lights.new('soleil', 'SUN')                                  # le soleil du soir, bas, du côté où elle regarde
    so.energy, so.color, so.angle = 7., (1., .66, .36), math.radians(1.6)
    o = bpy.data.objects.new('soleil', so)
    v = unis(d * .80 - f * .42 + np.array([0, 0, .36]))
    o.rotation_euler = Vector(v).to_track_quat('Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    from portrait import lumiere
    lumiere('contour', 'AREA', tuple(vise - d * 1.1 + f * 1.2 + [0, 0, .8]), Vector(vise), 26, (1., .80, .55), .7)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = spp, False, 6
    sc.render.resolution_x = sc.render.resolution_y = cote
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure = 'AgX', 'AgX - Medium High Contrast', .30
    if os.environ.get('CADRE'):
        rd = sc.render
        rd.use_border, (rd.border_min_x, rd.border_min_y, rd.border_max_x, rd.border_max_y) = True, map(float, os.environ['CADRE'].split(','))
    im = sc.render.image_settings
    im.file_format, im.color_mode = 'PNG', 'RGB'
    sc.render.filepath = os.path.splitext(sortie)[0] + '-brut.png'
    bpy.ops.render.render(write_still=True)
    Image.open(sc.render.filepath).convert('RGB').resize((taille, taille), Image.LANCZOS).save(sortie)
    os.remove(sc.render.filepath)


if __name__ == '__main__':
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if sys.argv[1] == 'coudre':
        coudre()
    else:
        rendre(sys.argv[2], *(int(v) for v in sys.argv[3:]))
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
