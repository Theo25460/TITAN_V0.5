"""La page « Les crêtes » : gentiane, cristal, piton, corne, plume d'aigle, marmotte, météorite. L'edelweiss, la géode et l'ammonite sont dans trouvailles.py."""
from outils import *


def gentiane():
    """Gentiane des Alpes : deux trompettes d'un bleu profond, plissées, mouchetées de vert dans la gorge, sur leur rosette."""
    bl = translucide('corolle', .42, .22, bosse=.05, echelle=240, brillant=.12)
    ve = translucide('feuille', .42, .18, brillant=.22)
    ti = mat('tige', (.165, .200, .055), .5, var=.2, bump=.2, scale=180)

    def fleur(c, axe, L, R, g, ouvert=1.0):
        n = norme(np.array(axe, float))
        e = norme(np.cross(n, [.3, .1, 1.0]) if abs(n[2]) < .9 else np.cross(n, [0, 1.0, .1]))
        h = np.cross(n, e)
        nu, nv = 200, 90
        A = np.linspace(0, PI2, nu, endpoint=False)
        X, C = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 3))
        for i, v in enumerate(np.linspace(0, 1, nv)):
            tube_ = min(1, v / .70)
            q = max(0, (v - .70) / .30)
            r0 = R * np.interp(tube_, [0, .15, .55, .85, 1], [.16, .27, .40, .47, .53])
            pli = 1 + .055 * np.cos(5 * A) * tube_ + .028 * np.cos(10 * A) * tube_
            lobe = np.clip(np.cos(5 * A) * .5 + .5, 0, 1)                      # cinq lobes en pointe, cinq petits plis entre eux
            pet = np.clip(np.cos(5 * A + math.pi) * .5 + .5, 0, 1)
            ext = R * (.60 * lobe ** .75 + .15 * pet ** 3) * q ** .9 * ouvert
            rr = r0 * pli + ext
            zz = L * .70 * tube_ + L * (.17 * q - .17 * q * q * (.4 + lobe) - .10 * q ** 2 * lobe) * (1.3 - .5 * ouvert) + .0012 * np.sin(A * 15 + g) * q
            X[i] = np.array(c) + n * zz[:, None] + (e * np.cos(A)[:, None] + h * np.sin(A)[:, None]) * rr[:, None]
            B = .5 + .5 * bruit(X[i], 60, g)
            base = np.array([.012, .030, .300]) * (.70 + .55 * B)[:, None]
            stri = np.exp(-((np.abs(np.sin(2.5 * A))) / .16) ** 2)
            base = melanger(base, (.006, .010, .110), stri * .7)
            base = melanger(base, (.030, .105, .60), np.clip(q * 1.1 - .45, 0, 1) * lobe * .75)
            mou = (np.sin(A * 32 + 9 * np.sin(v * 60)) * np.sin(v * 150 + 4 * np.sin(A * 9)) > .25) * np.exp(-((v - .66) / .055) ** 2)
            C[i] = melanger(base, (.18, .34, .10), mou * .8)
            C[i] = melanger(C[i], (.10, .19, .075), np.full(nu, np.clip(1 - tube_ / .28, 0, 1) * .85))
        o = grid('corolle', X, bl, close=True, sub=1)
        couleurs(o, C.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0007
        bl_ = mat('stigmate', (.75, .76, .58), .6)
        tube('pistil', [tuple(np.array(c) + n * L * .30), tuple(np.array(c) + n * L * .74)], .0020, bl_)
        for k in range(5):
            a = PI2 * k / 5
            bouler(np.array(c) + n * L * .70 + (e * math.cos(a) + h * math.sin(a)) * .0042, .0021, bl_, (.8, .8, 1.5), 12)
        for k in range(5):                                                   # le calice
            a = PI2 * k / 5 + .3
            d = e * math.cos(a) + h * math.sin(a)
            feuille(np.array(c) + d * R * .15, n + d * .12, d, L * .46, [.10, .13, .10, .05, .005], ve, (.085, .115, .045), nerfs=0, creux=.4, graine=k, nu=9, nv=18, relief=.0003)
    fleur((-.020, -.010, -.050), (-.20, -.62, .92), .125, .066, 1)
    fleur((.040, .012, -.066), (.62, -.40, .85), .100, .052, 5)
    fleur((-.058, .022, -.080), (-.62, -.10, .90), .070, .028, 9, .06)
    tige([(-.020, -.010, -.048), (-.014, .000, -.080), (0, 0, -.116)], .0042, ti)
    tige([(.040, .012, -.064), (.030, .010, -.092), (.004, 0, -.116)], .0036, ti)
    tige([(-.058, .022, -.078), (-.040, .012, -.100), (-.004, 0, -.116)], .0030, ti)
    for k, (a, l, m) in enumerate(((-2.75, .092, .20), (-2.05, .082, .28), (-1.25, .084, .26), (-.55, .090, .20), (.20, .088, .30), (2.80, .084, .35), (1.4, .070, .5), (-1.65, .058, .62))):
        d = np.array([math.cos(a), math.sin(a), m])
        feuille((.004 * math.cos(a), .004 * math.sin(a), -.116 + .002 * k), d, [0, -.25, 1], l, ovale(.205, .46, 1.0), ve, (.050, .125, .024), nerfs=0, creux=.32, courbe=.45, graine=k, nu=21, nv=60)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(.002, 0, .026), ech=1.10)
    return .150


def cristal():
    """Cristaux de quartz : des prismes à six faces, striés en travers, laiteux à la base, plantés dans leur gangue."""
    from scipy.spatial import ConvexHull
    r = np.random.default_rng(21)
    m = teinter(mat('quartz', (.9, .9, .9), .05, var=0, bump=.03, scale=60))
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Transmission Weight'].default_value = 1
    b.inputs['IOR'].default_value = 1.54
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = 'lait'
    L.new(a.outputs['Fac'], b.inputs['Transmission Weight'])
    q = N.new('ShaderNodeMapRange')
    q.inputs['To Min'].default_value, q.inputs['To Max'].default_value = .42, .03
    L.new(a.outputs['Fac'], q.inputs['Value'])
    L.new(q.outputs[0], b.inputs['Roughness'])

    def prisme(p, d, R, H, g):
        rr = np.random.default_rng(g)
        d = norme(np.array(d, float))
        e = norme(np.cross(d, [.2, 1.0, .1]))
        h = np.cross(d, e)
        a0 = rr.uniform(0, 1)
        w = 1 + rr.uniform(-.13, .13, 6)
        n_ = [(math.cos(a0 + k * math.pi / 3), math.sin(a0 + k * math.pi / 3)) for k in range(6)]
        # intersection de demi-espaces : six faces, puis six facettes de pointe inégales
        from scipy.spatial import HalfspaceIntersection
        G = [[x, y, 0, -R * w[k]] for k, (x, y) in enumerate(n_)]
        for k, (x, y) in enumerate(n_):
            s = math.sin(math.radians(51.8))
            c = math.cos(math.radians(51.8))
            z0 = H - rr.uniform(0, .30) * R * (1.0 if k % 2 else .25)
            G.append([x * s, y * s, c, -(z0 * c)])
        G.append([0, 0, -1, 0.0])
        S = HalfspaceIntersection(np.array(G), np.array([0, 0, H * .3]))
        V = np.unique(np.round(S.intersections, 6), axis=0)
        T = ConvexHull(V)
        o = objet('prisme', V, T.simplices, m, lisse=False)
        bpy.context.view_layer.objects.active = o
        for x in bpy.data.objects:
            x.select_set(x is o)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.mesh.dissolve_limited(angle_limit=.01)
        bpy.ops.object.mode_set(mode='OBJECT')
        mo = o.modifiers.new('b', 'BEVEL')
        mo.width, mo.segments = R * .030, 2
        bpy.ops.object.modifier_apply(modifier='b')
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.quads_convert_to_tris()
        bpy.ops.mesh.subdivide(number_cuts=14)
        bpy.ops.object.mode_set(mode='OBJECT')
        V = sommets(o)
        haut = np.clip(V[:, 2] / H, 0, 1)
        st = (V[:, 2] < H - R * 1.0) * (.0006 * R / .03 * np.sign(np.sin(V[:, 2] * 420 + g)) * np.clip(.5 + bruit(V * [0, 0, 1], 160, g), 0, 1))
        rad = norme(V * [1, 1, 0])
        V2 = V - rad * st[:, None]
        W = np.array(p) + e * V2[:, :1] + h * V2[:, 1:2] + d * V2[:, 2:]
        o.data.vertices.foreach_set('co', W.astype(np.float32).ravel())
        lait = np.clip(haut * 1.75 - .30 + .30 * bruit(V, 38, g) + .16 * bruit(V, 110, g + 3), .04, 1)
        couleurs(o, melanger((.86, .85, .82), (.955, .975, .99), lait))
        o.data.color_attributes.remove(o.data.color_attributes['Col']) if 'Col' in o.data.color_attributes else None
        at = o.data.attributes.new('lait', 'FLOAT', 'POINT')
        at.data.foreach_set('value', lait.astype(np.float32))
        o.data.update()
    prisme((-.006, .000, -.090), (-.06, -.05, 1), .0360, .230, 3)
    prisme((.040, -.018, -.090), (.40, -.22, 1), .0230, .140, 5)
    prisme((-.046, -.012, -.090), (-.52, -.16, 1), .0210, .130, 8)
    prisme((.020, -.044, -.092), (.12, -.66, 1), .0150, .078, 12)
    prisme((-.024, -.046, -.092), (-.30, -.70, 1), .0125, .060, 14)
    prisme((.064, .010, -.092), (.95, .10, 1), .0140, .080, 17)
    prisme((-.064, .012, -.092), (-1.05, .15, 1), .0120, .066, 19)
    # la gangue
    ro = teinter(mat('gangue', (.3, .25, .2), .85, var=0, bump=1, scale=90))
    f = Champ()
    for i in range(16):
        a = i * 2.4
        q = .074 * math.sqrt((i + .5) / 16)
        f.oeuf((q * math.cos(a) * 1.10, q * math.sin(a) * .80, -.106 + .006 * math.sin(i * 3)), (.028, .024, .018), k=.012)
    V, F = f.peau(.0022)
    V = V + f.normale(V) * (.0032 * bruit(V, 75, 5) + .0014 * bruit(V, 210, 6))[:, None]
    C = melanger((.105, .085, .068), (.285, .235, .180), .5 + .5 * bruit(V, 60, 2))
    C = melanger(C, (.33, .165, .060), np.clip(bruit(V, 45, 8) * 1.6 - .4, 0, .7))
    objet('gangue', V, F, ro, C)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(4, 0, -8), loc=(0, 0, .006), ech=1.02)
    panneau((.02, .45, -.10), (0, 0, 0), .70, .60, (.86, .93, 1), .80)
    panneau((-.10, .42, .05), (0, 0, 0), .20, .50, (1, .98, .94), .9)
    panneau((.22, .36, -.05), (0, 0, 0), .12, .60, (.10, .14, .20), .5)
    studio()
    return .152


def piton():
    """Vieux piton d'escalade : une lame forgée, son œil, un anneau passé dedans, un bout de corde passée."""
    m = fer_rouille(bosse=.6)

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]                              # la lame descend vers -Z
        w = np.interp(z, [-.150, -.142, -.05, .040, .050], [.0045, .0065, .0125, .0175, .0190])
        e = np.interp(z, [-.150, -.05, .040, .052], [.0016, .0044, .0072, .0085])
        la = boite([np.abs(x) - w, np.abs(y) - e, z - .050, -.150 - z], .0016)
        # la tête : un coude puis un œil de face
        te = boite([np.hypot(x - .006, z - .068) - .0300, np.abs(y) - .0070, z - .110], .0022)
        d = fondre(la, te, .008)
        d = np.maximum(d, -(np.hypot(x - .006, z - .068) - .0150))
        en = boite([np.abs(x + .010) - .017, np.abs(y) - .0112, np.abs(z - .100) - .0065], .003)       # l'enclume, écrasée par le marteau
        return fondre(d, en, .005) + .0009 * bruit(P, 80, 3) + .0005 * bruit(P, 210, 4)
    V, F = volume(champ, (-.040, -.018, -.156), (.045, .018, .116), .0010)
    us = np.exp(-((V[:, 2] - .106) / .004) ** 2) + np.clip((-.105 - V[:, 2]) / .03, 0, 1) * .7 + np.exp(-((np.hypot(V[:, 0] - .006, V[:, 2] - .068) - .0155) / .0025) ** 2) * .8
    objet('lame', V, F, m, rouille(V, 5, us))
    # deux lettres frappées, comme chez un vrai forgeron
    A = np.linspace(0, PI2, 90, endpoint=False)
    c = np.array([.012, -.004, .036])
    Q = np.stack([c[0] + .0360 * np.cos(A), c[1] + .016 * np.sin(A) + .010 * np.cos(A), c[2] - .010 + .0360 * np.sin(A)], 1)
    fe = fer_rouille('fer2', .5)
    X = []
    t = norme(np.roll(Q, -1, 0) - np.roll(Q, 1, 0))
    n1 = norme(np.cross(t, [0, 1.0, .1]))
    n2 = np.cross(t, n1)
    X = np.array([[Q[i] + (n1[i] * math.cos(b) + n2[i] * math.sin(b)) * .0056 for b in np.linspace(0, PI2, 20, endpoint=False)] for i in list(range(90)) + [0]])
    o = grid('anneau', X, fe, close=True, sub=1)
    P = X.reshape(-1, 3)
    couleurs(o, rouille(P, 9, np.clip(1.2 - np.abs(P[:, 2] - .066) / .014, 0, 1)))
    # la corde : trois torons décolorés, nouée à l'anneau, le bout effiloché
    r = np.random.default_rng(4)
    c1, c2 = mat('corde', (.46, .35, .21), .9, sheen=.35, bump=.9, scale=420, var=.25), mat('marque', (.36, .095, .050), .9, sheen=.35, bump=.9, scale=420, var=.25)

    def corde(pts, R, n=300, tours=26):
        Q = smooth(pts, n)
        t = norme(np.gradient(Q, axis=0))
        n1 = norme(np.cross(t, [.1, 1.0, .2]))
        n2 = np.cross(t, n1)
        for i in range(3):
            a = np.linspace(0, tours * PI2 / 3, n) + i * PI2 / 3
            tube('toron', (Q + (n1 * np.cos(a)[:, None] + n2 * np.sin(a)[:, None]) * R * .52).tolist(), R * .56, c2 if i == 2 else c1)
        return Q
    corde([(.004, -.020, -.002), (.016, -.030, -.016), (.028, -.012, -.020), (.030, .012, -.008), (.022, .016, .006), (.008, .002, .004), (.004, -.020, -.002), (.020, -.030, -.018), (.044, -.030, -.040), (.066, -.026, -.076), (.060, -.026, -.112), (.078, -.028, -.140)], .0062)
    n = 700
    P = np.tile([.078, -.028, -.140], (n, 1)) + r.normal(0, .0022, (n, 3))
    poser_poil('effiloche', P, np.tile([.35, -.1, -.9], (n, 1)), np.tile([.35, -.1, -.9], (n, 1)), r.uniform(.010, .022, n), np.tile([.60, .47, .29], (n, 1)) * r.uniform(.7, 1.2, (n, 1)), matiere_poil('f', .6, .6, .8), r, couche=.5, rayon=.00026, k=6, meche=.4, fouillis=.22, tombe=.25)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(4, -26, 10), loc=(-.014, 0, .014), ech=1.04)
    return .150


def corne():
    """Corne de bouquetin : une grande courbe, un bourrelet pour chaque été, des stries, la base claire où elle quittait l'os."""
    m = teinter(mat('corne', (.3, .2, .1), .50, var=0, bump=.45, scale=150))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .18
    n, k = 900, 72
    th = np.linspace(0, 1, n)
    an = np.interp(th, [0, 1], [2.55, -.42])
    R = np.interp(th, [0, .6, 1], [.125, .118, .098])
    Q = np.stack([R * np.cos(an) * 1.0, .010 * np.sin(th * 3), R * np.sin(an) * 1.05], 1)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    s /= s[-1]
    q = np.interp(s, [0, .08, .5, .85, .97, 1], [.0325, .0318, .0225, .0115, .0045, .0012])
    t = norme(np.gradient(Q, axis=0))
    ext = norme(np.cross(np.tile([0, 1.0, 0], (n, 1)), t))
    ext = np.where((ext * Q).sum(1, keepdims=True) < 0, -ext, ext)
    lat = np.cross(t, ext)
    A = np.linspace(0, PI2, k, endpoint=False)
    # les bourrelets : serrés à la base et vers la pointe, larges au milieu
    pas = np.interp(s, [0, .3, .7, 1], [1.0, 1.35, 1.1, .75])
    ph = np.cumsum(1 / pas)
    ph = ph / ph[-1] * 19
    b = (np.maximum(0, np.sin(ph * PI2 / 1.0 * .5)) ** 6 + np.maximum(0, -np.sin(ph * PI2 * .5)) ** 6) * np.interp(s, [0, .04, .75, .92], [0, 1, .8, 0])
    X, C = np.zeros((n, k, 3)), np.zeros((n, k, 3))
    for i in range(n):
        c, d = np.cos(A), np.sin(A)
        dev = np.clip(c + .25, 0, 1.25) / 1.25                                   # la face avant, large, porte les bourrelets
        p = q[i] * (np.abs(c) ** 2.6 + np.abs(d) ** 2.6) ** (-1 / 2.6) * (1 + .30 * b[i] * dev ** .7)
        X[i] = Q[i] + ext[i] * (p * c)[:, None] * 1.12 + lat[i] * (p * d)[:, None] * .86
    P = X.reshape(-1, 3)
    st = np.repeat(s, k)
    bb = np.repeat(b, k) * np.tile(np.clip(np.cos(A) + .25, 0, 1.25) / 1.25, n) ** .7
    fin = np.sin(st * 1500 + 3 * bruit(P, 40, 3)) * .5 + .5
    N = norme(P - np.repeat(Q, k, 0))
    P = P + N * (.0005 * (fin - .5) + .0009 * bruit(P, 95, 5))[:, None]
    C = melanger((.165, .105, .058), (.345, .245, .145), .5 + .5 * bruit(P, 34, 2))
    C = melanger(C, (.50, .385, .250), np.clip(bb * 1.1 - .15, 0, 1) * .75)
    C = C * (.78 + .30 * fin)[:, None]
    C = melanger(C, (.055, .038, .026), np.clip((st - .80) / .18, 0, 1) * .75)
    C = melanger(C, (.58, .49, .36), np.clip((.055 - st) / .03, 0, 1) * .8)
    o = grid('corne', P.reshape(X.shape), m, close=True)
    couleurs(o, C)
    # la base, creuse, et son bord cassé
    os_ = teinter(mat('os', (.6, .5, .35), .75, var=0, bump=.6, scale=160))
    B0 = P.reshape(X.shape)[0]
    c = B0.mean(0)
    Y = np.array([c + (B0 - c) * f_ + t[0] * h for f_, h in ((1.0, 0), (.93, -.0016), (.80, .0008), (.76, .010), (.60, .030), (.05, .044))])
    o = grid('base', Y, os_, close=True)
    couleurs(o, np.repeat(np.array([[.60, .50, .36], [.66, .56, .41], [.40, .30, .19], [.16, .11, .07], [.07, .045, .03], [.03, .02, .015]]), k, 0))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(-4, 16, 14), loc=(-.030, 0, -.064), ech=1.06)
    return .152


def plume_aigle():
    """Plume d'aigle royal : brune, marbrée de gris et de clair à la base, une vraie rémige, large et un peu usée."""
    def motif(v, s, r):
        b = .5 + .5 * math.sin(v * 46 + 5 * s * s + 1.6 * math.sin(v * 17 + 3 * s))
        fonce = np.array([.062, .036, .021])
        clair = np.array([.62, .56, .46])
        gris = np.array([.205, .165, .125])
        base = np.clip((.52 - v - .06 * s) / .16, 0, 1)
        k = np.clip((b - .42) / .22, 0, 1) * np.clip((.80 - v) / .20, 0, 1)
        c = fonce * (1 - k * .55) + gris * k * .55
        c = c * (1 - base) + (clair * (1 - k * .62) + gris * k * .62) * base
        return c * (1 - .30 * np.clip((v - .80) / .2, 0, 1)) * (1.10 if s < 0 else 1.0)
    grande_plume(.268, .038, motif, courbe=.24, gauche=.62, droite=1.0, duvet=.14, pente=(.78, .46), graine=6, fentes=6, rh=.0026, hampe=(.30, .22, .145),
                 larg=lambda v: np.interp(v, [0, .08, .20, .42, .66, .80, .92, .97, 1], [.20, .60, .88, 1, .97, .80, .56, .36, .10]))
    pose(list(bpy.data.objects), rot=(0, 34, 0), loc=(.004, 0, .010), ech=1.04)
    return .150


def meteorite():
    """Météorite de fer : une croûte fondue creusée de cupules, une tranche sciée où l'on voit ses lames croisées."""
    m = teinter(mat('croute', (.1, .1, .1), .42, .88, var=0, bump=.35, scale=160))
    n = norme(np.array([.52, -.80, .30]))
    r = np.random.default_rng(31)
    D = norme(r.normal(0, 1, (46, 3)))
    q = r.uniform(.016, .036, 46)
    RR = np.array([.122, .092, .098])

    def forme(P):
        a = np.linalg.norm(P / RR, axis=-1)
        return (a - 1) * RR.min() + .0100 * bruit(P, 15, 3) + .0035 * bruit(P, 40, 4)
    cen = []
    for d in D:
        p = np.zeros(3)
        for _ in range(300):
            if forme(p[None])[0] >= 0:
                break
            p = p + d * .0008
        cen.append(p + d * .55 * .02)

    def champ(P):
        d = forme(P)
        for c, s in zip(cen, q):
            e = np.linalg.norm(P - c, axis=-1) - s * .86
            k = .010
            h = np.clip(.5 - .5 * (d + e) / k, 0, 1)
            d = d * (1 - h) - e * h + k * h * (1 - h)
        return np.maximum(d, P @ n - .052)
    # la grille de calcul est couchée sur la tranche : son arête sort droite
    e0 = norme(np.cross(n, [0, 0, 1.0]))
    B = np.stack([e0, np.cross(n, e0), n])
    V, F = volume(lambda Q: champ(Q @ B), (-.150, -.130, -.125), (.150, .130, .058), .0015)
    V = V @ B
    if np.linalg.det(B) < 0:
        F = np.asarray(F)[:, ::-1]
    coupe_ = V @ n > .0508
    b = .5 + .5 * bruit(V, 40, 6)
    C = melanger((.055, .048, .044), (.185, .155, .130), b)
    C = melanger(C, (.24, .105, .040), np.clip(bruit(V, 28, 11) * 1.5 - .35, 0, .8))
    C = melanger(C, (.36, .33, .30), np.clip(bruit(V, 85, 14) * 1.4 - .75, 0, .8))
    # figures de Widmanstätten : trois familles de lames
    e = norme(np.cross(n, [0, 0, 1.0]))
    h = np.cross(n, e)
    U, W = V @ e, V @ h
    L = np.zeros(len(V))
    for k, (a, f_, g) in enumerate(((.25, 300, 1), (1.32, 270, 2), (2.38, 320, 3))):
        s = U * math.cos(a) + W * math.sin(a)
        t = -U * math.sin(a) + W * math.cos(a)
        la = np.sin(s * f_ + 1.3 * np.sin(s * 90 + g)) > .62
        ou = np.sin(t * 58 + 5 * np.sin(s * 47 + g) + k * 2) > .05
        L = np.where(la & ou, .35 + .22 * k, L)
    P2 = melanger((.46, .44, .42), (.84, .82, .78), L)
    # deux maillages : la croûte, et la tranche polie, dont l'arête reste nette
    po = teinter(mat('poli', (.6, .6, .6), .24, 1, var=0))
    fc = coupe_[F].all(1)
    a = [objet('croute', V, F[~fc], m, np.where((V @ n > .0495)[:, None], C * .55, C)), objet('tranche', V, F[fc], po, P2, lisse=False)]
    pose(a, rot=(0, -6, 6), loc=(0, 0, .006), ech=1.16)
    studio()
    return .150


def marmotte():
    """Marmotte dressée qui guette : ventre roux, dos gris tiqueté, museau clair, deux incisives, les pattes sur le ventre."""
    r = np.random.default_rng(23)
    T = dict(dos=(.235, .175, .115), gris=(.330, .285, .225), roux=(.400, .215, .080), ventre=(.430, .265, .115), tete=(.120, .088, .062), museau=(.62, .54, .42), patte=(.360, .220, .100), noir=(.020, .015, .011), queue=(.150, .095, .050))
    f = Champ()
    f.oeuf((0, .012, -.082), (.0540, .0480, .0440), k=.03, poil=.0140, teinte='dos', sens=(0, .2, -1))
    f.oeuf((0, .006, -.036), (.0460, .0400, .0540), k=.03, poil=.0140, teinte='dos', sens=(0, .15, -1))
    f.oeuf((0, .000, .012), (.0355, .0320, .0380), k=.03, poil=.0125, teinte='gris', sens=(0, .2, -1))
    f.oeuf((0, -.008, .056), (.0305, .0320, .0265), k=.022, poil=.0072, teinte='tete', sens=(0, .8, -.4))
    f.cone((0, -.026, .050), (0, -.045, .0445), .0195, .0135, k=.014, poil=.0052, teinte='museau', sens=(0, .95, -.1))
    f.paire('oeuf', (.0150, -.024, .0420), (.0145, .0170, .0130), k=.012, poil=.0066, teinte='gris', sens=(.3, .8, -.3))
    f.paire('oeuf', (.0270, .0020, .0700), (.0072, .0045, .0078), k=.004, poil=.0044, teinte='tete', sens=(.3, .3, .8))
    f.paire('oeuf', (.0400, -.004, -.092), (.0215, .0300, .0320), k=.016, poil=.0120, teinte='dos', sens=(.2, 0, -1))
    f.paire('cone', (.0330, -.018, -.1225), (.0370, -.052, -.1250), .0110, .0090, k=.010, poil=.0056, teinte='patte', sens=(.1, -1, 0))
    f.paire('cone', (.0330, -.010, .012), (.0380, -.030, -.022), .0135, .0110, k=.014, poil=.0090, teinte='gris', sens=(0, -.1, -1))
    f.paire('cone', (.0380, -.030, -.022), (.0170, -.050, -.018), .0098, .0076, k=.008, poil=.0062, teinte='patte', sens=(-.8, -.4, 0))
    f.oeuf((.0145, -.0525, -.020), (.0082, .0062, .0072), k=.005, poil=.0036, teinte='patte', sens=(-.6, -.3, -.6))
    f.oeuf((-.0145, -.0525, -.020), (.0082, .0062, .0072), k=.005, poil=.0036, teinte='patte', sens=(.6, -.3, -.6))
    f.chaine([(.030, .050, -.112, .0150), (.062, .060, -.118, .0150), (.092, .048, -.112, .0100)], k=.012, poil=.0140, teinte='queue', sens=(1, -.2, .1))
    yeux = [toucher(f, (s * .005, -.0190, .0620), (s * .88, -.50, .12)) for s in (1, -1)]
    nez = toucher(f, (0, -.040, .0500), (0, -1, .22))

    def robe(P, N, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        ti = bruit(P, 210, 3)
        C = C * (1 + .28 * ti)[:, None]
        dev = np.clip((-N[:, 1] + .02) / .35, 0, 1) * (z < .030) * (z > -.125)
        k = dev * np.clip((.036 + .006 * bruit(P, 60, 2) - x) / .010 + .5, 0, 1)
        C = melanger(C, T['ventre'], k * .92)
        C = melanger(C, T['roux'], k * np.clip((-z - .045) / .03, 0, 1) * .8)
        s_ = np.clip((N[:, 1] + .1) / .5, 0, 1) * np.clip(.5 + bruit(P, 130, 9) * 1.2, 0, 1)
        C = melanger(C, T['noir'], s_ * .35)
        C = melanger(C, T['museau'], np.clip((-.0365 - y) / .006, 0, 1) * (z < .0565) * (z > .030) * .85)
        C = melanger(C, T['tete'] * np.array(.62), np.clip((z - .0655) / .006, 0, 1) * (y < .015) * .75)
        d = np.linalg.norm(np.stack([x, y, z], 1) - np.abs(yeux[0]) * [1, -1, 1], axis=1)
        return melanger(C, T['noir'], np.clip((.0072 - d) / .0016, 0, 1) * .8)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0050
            L = L * np.clip((d - .002) / .013, .28, 1)
        g &= np.linalg.norm(P - nez, axis=1) > .0052
        return g, L
    fourrure(f, T, r, robe, ras, n=(85000, 95000), rayon=(.00020, .00027), couche=(.72, .60), pas=.0021, taille=.0062, nuance=.17)
    for s, e in zip((1, -1), yeux):
        oeil(e - norme(e * [1, 0, 0]) * .0008, (s * .84, -.52, .14), .0052, (.045, .024, .012), pupille=(.62, .62))
    champ_objet('nez', Champ().oeuf(nez + [0, -.0005, 0], (.0066, .0042, .0044), k=.003), .0005, mat('nez', (.020, .016, .015), .32, var=0))
    iv = mat('ivoire', (.80, .66, .36), .35, sss=.1)
    for s in (1, -1):
        o = champ_objet('dent', Champ().oeuf((s * .0022, -.0555, .0345), (.0021, .0016, .0052), k=.001), .0004, iv)
    gr = mat('griffe', (.030, .022, .016), .4)
    for s in (1, -1):
        for k in range(4):
            x = s * (.0305 + .0045 * k)
            tube('griffe', [(x, -.0600, -.1215), (x, -.0650, -.1225), (x, -.0690, -.1265)], .0010, gr)
            y = s * (.0085 + .0036 * k)
            tube('griffe', [(y, -.0590, -.0225), (y - s * .001, -.0620, -.0265), (y - s * .001, -.0615, -.0310)], .0008, gr)
    n = 44
    P = np.array([[s * r.uniform(.006, .014), r.uniform(-.055, -.044), r.uniform(.037, .046)] for s in (1, -1) for _ in range(n // 2)])
    poser_poil('moustache', P, norme(P * [1, 0, 0]), np.tile([0, .3, -.15], (n, 1)), r.uniform(.018, .030, n), np.tile([.10, .08, .06], (n, 1)), matiere_poil('m', .4, .5, .9), r, couche=.35, rayon=.00013, k=6, meche=0, fouillis=.22, tombe=.1)
    mousse(r, (.004, -.004, -.1415), .080, 7000, .008)
    pose(list(bpy.data.objects), rot=(0, 0, -34), loc=(-.004, 0, .026), ech=1.10)
    return .156


TOUT = (gentiane, cristal, piton, corne, plume_aigle, marmotte, meteorite)
