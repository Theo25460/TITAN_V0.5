"""La page « La rive » : galet, libellule, coquillage, rainette, ancre, étoile de mer, martin-pêcheur, perle. Le nénuphar et la bouteille sont dans trouvailles.py."""
from outils import *


def galet():
    """Galet veiné : une pierre sombre polie par l'eau, traversée de quartz blanc ; un petit galet clair à côté."""
    m = teinter(mat('galet', (.3, .3, .3), .34, var=0, bump=.10, scale=420))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .55
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .14

    def pierre_(r_, g, fond, veines, clair):
        r_ = np.array(r_)

        def champ(P):
            q = P / r_
            p = 2.35
            a = (np.abs(q) ** p).sum(-1) ** (1 / p)
            return (a - 1) * r_.min() + .0050 * bruit(P, 16, g) + .0012 * bruit(P, 45, g + 1)
        V, F = volume(champ, -r_ * 1.12, r_ * 1.12, .0017)
        q = .5 + .5 * bruit(V, 26, g + 2)
        C = melanger(np.array(fond) * .80, np.array(fond) * 1.30, q)
        gr = bruit(V, 520, 1)
        C = C * (1 + .07 * gr)[:, None]
        for n, d, w, f, h in veines:
            n = norme(np.array(n, float))
            s = V @ n - d + .0075 * bruit(V, 24, h) + .0022 * bruit(V, 90, h + 1)
            l = w * (1 + .55 * bruit(V, 32, h + 2))
            k = np.clip((l - np.abs(s)) / .0011 + .5, 0, 1) * f
            C = melanger(C, np.array(clair) * (.90 + .14 * bruit(V, 120, h + 3))[:, None], k)
            C = C * (1 - .35 * np.clip((l + .0028 - np.abs(s)) / .0022, 0, 1) * (1 - k))[:, None]
        return objet('galet', V, F, m, C)
    a = nouveaux(pierre_, (.112, .078, .060), 3, (.085, .100, .112), [((.55, .10, 1), .010, .0060, 1, 5), ((.80, .2, -.45), .030, .0026, .95, 9), ((-.40, .1, 1), -.020, .0017, .9, 12), ((.62, 0, 1), -.026, .0012, .8, 15), ((1, .1, .25), -.052, .0016, .85, 21)], (.86, .83, .76))
    pose(a, rot=(-10, -10, 14), loc=(-.014, .006, .012))
    b = nouveaux(pierre_, (.046, .034, .025), 8, (.330, .215, .150), [((.5, .2, 1), .004, .0022, .9, 31), ((-.8, .2, .6), .010, .0010, .8, 35)], (.78, .70, .60))
    pose(b, rot=(6, 8, -22), loc=(.088, -.062, -.036))
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.002, 0, .004), ech=1.06)
    return .150


def libellule():
    """Libellule bleue posée sur un jonc : quatre ailes de verre à nervures, un corps d'anneaux, deux grands yeux."""
    from scipy.spatial import Voronoi
    r = np.random.default_rng(5)
    me = bpy.data.materials.new('membrane')
    me.use_nodes = True
    N, L = me.node_tree.nodes, me.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [x for x in N if x.type == 'OUTPUT_MATERIAL'][0]
    tr, gl, lw, mx = (N.new('ShaderNode' + k) for k in ('BsdfTransparent', 'BsdfGlossy', 'LayerWeight', 'MixShader'))
    tr.inputs[0].default_value = (.70, .84, .90, 1)
    gl.inputs[0].default_value = (.82, .93, 1, 1)
    gl.inputs['Roughness'].default_value = .16
    lw.inputs['Blend'].default_value = .35
    ma = N.new('ShaderNodeMapRange')
    ma.inputs['To Min'].default_value, ma.inputs['To Max'].default_value = .22, .62
    L.new(lw.outputs['Facing'], ma.inputs['Value'])
    L.new(ma.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1])
    L.new(gl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    ne = mat('nervure', (.020, .022, .026), .4, var=0)
    st = mat('stigma', (.045, .030, .022), .4, var=.1)

    def aile(lon, larg, arr, avant):
        """x : le long de l'aile ; y : vers l'arrière. Le bord d'attaque est droit, l'arrière s'arrondit."""
        x = np.linspace(0, 1, 80)
        att = lon * .018 * np.sin(np.pi * x) - lon * .05 * np.clip(x - .90, 0, 1) ** 2 * 60 * .1
        ar = -larg * np.interp(x, [0, .06, .18, .40, .68, .88, .97, 1], [.16, .42, .80 if avant else 1.0, .92, 1.0 if avant else .88, .74, .36, .04])
        ar = np.convolve(np.pad(ar, 4, 'edge'), np.ones(9) / 9, 'valid')
        haut = np.stack([x * lon, att], 1)
        bas = np.stack([x * lon, ar], 1)
        z = lambda p: .0028 * np.sin(p[..., 0] / lon * 5) + .0016 * np.sin(p[..., 1] / larg * 7)
        X = np.array([[haut[i] * (1 - t) + bas[i] * t for t in np.linspace(0, 1, 12)] for i in range(80)])
        o = grid('membrane', np.dstack([X, z(X)]), me)
        tr3 = lambda P: [(p[0], p[1], float(z(np.array(p)))) for p in P]
        tube('bord', tr3(haut), .00125, ne)
        tube('bord', tr3(bas), .00055, ne)
        ent = lambda t, i: haut[i] * (1 - t) + bas[i] * t
        for t0, t1, e in ((.055, .12, .0009), (.12, .24, .00080), (.22, .46, .0006), (.36, .72, .0006), (.55, .92, .00055)):
            P = [ent(np.interp(i / 79, [0, .25, 1], [t0 * .8, t0, t1]), i) for i in range(0, 78)]
            tube('nervure', tr3(P[::3]), e, ne)
        # les cellules : un réseau de Voronoï coupé au contour
        n = 190 if avant else 220
        Q = np.array([ent(r.uniform(.13, 1), int(r.uniform(0, 79))) + r.normal(0, .0004, 2) for _ in range(n)])
        for _ in range(4):
            S = np.array([ent(q[0], int(q[1] * 79)) for q in r.random((5000, 2)) * [.92, 1] + [.08, 0]])
            j = ((S[:, None] - Q[None]) ** 2).sum(2).argmin(1)
            Q = np.array([S[j == k].mean(0) if (j == k).any() else Q[k] for k in range(n)])
        vo = Voronoi(Q)

        def dedans(p):
            i = p[0] / lon * 79
            return 0 <= i <= 78 and np.interp(i, range(80), bas[:, 1]) <= p[1] <= np.interp(i, range(80), haut[:, 1])
        c = bpy.data.curves.new('mailles', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', .00022, 1
        c.materials.append(ne)
        for a, b in vo.ridge_vertices:
            if a < 0 or b < 0:
                continue
            p, q = vo.vertices[a], vo.vertices[b]
            if not (dedans(p) and dedans(q)):
                if not (dedans(p) or dedans(q)):
                    continue
                u, v = (p, q) if dedans(p) else (q, p)
                for _ in range(9):
                    m_ = (u + v) / 2
                    u, v = (m_, v) if dedans(m_) else (u, m_)
                p, q = (p, u) if dedans(p) else (q, u)
            s = c.splines.new('POLY')
            s.points.add(1)
            for pt, w in zip(s.points, (p, q)):
                pt.co = (*w, float(z(w)), 1)
        lier(bpy.data.objects.new('mailles', c))
        i = 68
        P = [haut[i], haut[i + 6], ent(.075, i + 6), ent(.075, i)]
        mesh('stigma', [(p[0], p[1], .0016 + float(z(p))) for p in P], [(0, 1, 2, 3)], st)
        mesh('stigma', [(p[0], p[1], -.0012 + float(z(p))) for p in P], [(0, 1, 2, 3)], st)
    for s in (1, -1):
        for y, lon, larg, an, le, av in ((-.032, .152, .0420, -9, 9, True), (.000, .142, .0540, 13, 5, False)):
            o = nouveaux(aile, lon, larg, 0, av)
            e = pose(o, rot=(0, -le, an))
            f = bpy.data.objects.new('cote', None)
            bpy.context.collection.objects.link(f)
            e.parent = f
            f.location = (s * .0100, y, .0100)
            f.scale = (s, 1, 1)
    # le corps
    pe = teinter(mat('corps', (.1, .3, .5), .26, .25, var=0, bump=.15, scale=300))
    pe.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .6
    P = smooth([(0, .012, .002), (0, .060, .004), (0, .102, .003), (0, .142, -.001), (0, .176, -.006)], 200)
    v = np.linspace(0, 1, 200)
    k = v * 9
    fr = k - np.floor(k)
    q = np.interp(v, [0, .06, .16, .55, .82, .93, 1], [.0084, .0088, .0066, .0056, .0066, .0070, .0030]) * (1 - .10 * np.exp(-(np.minimum(fr, 1 - fr) / .05) ** 2))
    A = np.linspace(0, PI2, 36, endpoint=False)
    X = np.array([[P[i] + q[i] * np.array([math.cos(a) * 1.05, 0, math.sin(a) * .92]) for a in A] for i in range(200)])
    o = grid('abdomen', X, pe, close=True)
    noir = np.clip((.17 - np.minimum(fr, 1 - fr) * 1.15) / .03, 0, 1)[:, None] * np.ones((1, 36))
    noir = np.maximum(noir, np.clip((.16 - np.abs(np.cos(A))) / .06, 0, 1)[None] * np.interp(v, [0, .5, .75, 1], [.5, .4, 1, 1])[:, None] * (np.sin(A) > 0))
    noir = np.maximum(noir, np.clip((-.35 - np.sin(A)) / .1, 0, 1)[None])
    couleurs(o, melanger(melanger((.045, .290, .600), (.090, .480, .700), .5 + .5 * np.sin(A)[None] * np.ones((200, 1))), (.010, .012, .018), noir).reshape(-1, 3))
    for s in (1, -1):
        tube('cerque', [(s * .002, .174, -.0060), (s * .0040, .183, -.0065), (s * .0026, .191, -.0080)], .0010, ne)
    f = Champ().oeuf((0, -.012, .000), (.0150, .0290, .0165), k=.008).oeuf((0, -.036, .000), (.0105, .0120, .0105), k=.008)
    def thorax(V, N):
        C = melanger((.045, .300, .560), (.090, .430, .600), .5 + .5 * N[:, 2])
        b = np.abs(np.sin((V[:, 1] * .9 + np.abs(V[:, 0]) * 1.6) * 210))
        C = melanger(C, (.010, .012, .018), np.clip((.40 - b) / .15, 0, 1) * (np.abs(V[:, 0]) > .0040))
        return melanger(C, (.010, .012, .018), np.clip((.0022 - np.abs(V[:, 0])) / .0008, 0, 1) + np.clip((-.006 - V[:, 2]) / .003, 0, 1))
    champ_objet('thorax', f, .0007, pe, thorax)
    f = Champ().oeuf((0, -.054, -.001), (.0130, .0075, .0100), k=.004)
    champ_objet('tete', f, .0006, pe, lambda V, N: melanger(np.tile([.055, .300, .500], (len(V), 1)), (.012, .014, .018), np.clip((V[:, 2] - .0045) / .002, 0, 1)))
    oe = teinter(mat('oeil', (.1, .2, .3), .10, .15, var=0))
    oe.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    for s in (1, -1):
        o = bouler((s * .0125, -.0535, .0022), .0104, oe, (.88, 1.0, 1.08), 48)
        V = sommets(o) / .0104
        couleurs(o, melanger((.030, .110, .170), (.080, .330, .420), np.clip(.5 + .8 * V[:, 2] + .15 * np.sin(V[:, 1] * 14), 0, 1)))
    pn = mat('patte', (.012, .012, .014), .4, var=0)
    for s in (1, -1):
        for y, dy, x in ((-.034, -.022, .016), (-.024, -.006, .020), (-.012, .012, .018)):
            tube('patte', [(s * .007, y, -.012), (s * x, y + dy * .5, -.016), (s * .0070, y + dy, -.027)], .0011, pn)
    co = list(bpy.data.objects)
    jo = mat('jonc', (.150, .235, .070), .5, bump=.3, scale=60, var=.2)
    ab = pose([o for o in co if o.parent is None], rot=(0, 0, 0))
    ab.location = (0, 0, .030)
    tube('jonc', [(0, -.120, -.012), (.001, -.040, -.002), (.002, .040, -.006), (.001, .130, -.020), (.0, .200, -.036)], .0062, jo)
    g = pose([o for o in bpy.data.objects if o.parent is None], rot=(80, 0, 0), loc=(0, 0, 0), ech=1.0)
    pose([g], rot=(0, -30, 0), loc=(.024, 0, -.032), ech=.98)
    return .150


def coquillage():
    """Un buccin : la spire ventrue, ses côtes et ses sillons, l'ouverture rose et lisse."""
    m = teinter(mat('coquille', (.5, .4, .3), .42, var=0, bump=.25, scale=230))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .30
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .25
    tours, n, nv, k = 6.4, 2600, 110, 1.60
    t = np.linspace(-tours * PI2, 0, n)
    e = k ** (t / PI2)
    a = np.linspace(0, PI2, nv, endpoint=False)
    # la section d'un tour : plus haute que large, tirée en canal vers le bas
    sx = .0395 * np.cos(a)
    sz = .0560 * np.sin(a) * np.where(np.sin(a) < 0, 1.30, .86)
    sx = sx * (1 - .30 * np.clip(-np.sin(a), 0, 1) ** 2)
    ouv = np.clip((t + .55) / .55, 0, 1) ** 2                          # le labre s'évase
    ext = np.clip(np.cos(a), 0, 1)
    ph = t + math.pi * 1.46
    X = np.zeros((n, nv, 3))
    S = np.zeros((n, nv))
    for j in range(nv):
        cot = (.5 + .5 * np.sin(t * 11.5 + 1.1 * math.sin(a[j]))) ** 1.5 * ext[j] ** .5
        fil = .5 + .5 * math.sin(a[j] * 34)
        rel = 1 + .125 * cot * (1 - ouv) + .016 * fil * ext[j] ** .3 + .16 * ouv * (ext[j] + .25)
        r_ = e * (.0300 + sx[j] * rel)
        X[:, j] = np.stack([r_ * np.cos(ph), r_ * np.sin(ph), .098 - .168 * e + e * sz[j] * rel], 1)
        S[:, j] = cot * .6 + fil * .4
    o = grid('coquille', X, m, close=True)
    b = bruit(X.reshape(-1, 3), 40, 4).reshape(n, nv)
    C = melanger((.42, .27, .160), (.80, .68, .52), np.clip(S * .75 + .25 * b + .12, 0, 1))
    C = melanger(C, (.36, .150, .075), np.clip(np.sin(a * 5 + .4)[None] * 1.5 - .75 + .5 * b, 0, 1) * .55 * np.clip(np.cos(a) + .4, 0, 1)[None])
    C = melanger(C, (.86, .56, .46), np.clip((t[:, None] + .16) / .10, 0, 1) * np.ones((1, nv)))
    couleurs(o, C.reshape(-1, 3))
    # l'intérieur, lisse et rose
    i = np.arange(n - 330, n)
    lis = teinter(mat('nacre', (.9, .6, .5), .16, var=0, sss=.15))
    lis.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .5
    Y = X[i] * 1.0
    cen = Y.mean(1, keepdims=True)
    Y = cen + (Y - cen) * np.linspace(.90, .965, len(i))[:, None, None]
    o = grid('dedans', Y[:, ::-1], lis, close=True)
    couleurs(o, melanger((.50, .19, .115), (.93, .66, .54), np.linspace(0, 1, len(i))[:, None] ** .8 * np.ones((1, nv))).reshape(-1, 3))
    L = np.stack([X[-1], cen[-1] + (X[-1] - cen[-1]) * .965], 0)
    L = np.stack([L[0], (L[0] + L[1]) / 2 + (X[-1] - X[-6]) * .55, L[1]], 0)
    o = grid('levre', L, lis, close=True, sub=2)
    couleurs(o, np.tile([.90, .66, .54], (3 * nv, 1)))
    pose(list(bpy.data.objects), rot=(0, 0, 0))
    g = pose([o for o in bpy.data.objects if o.parent is None], rot=(-12, 38, -18), loc=(.006, 0, .002), ech=1.16)
    return .150


def grenouille():
    """Rainette verte : peau lisse et vive, trait sombre de la narine au flanc, ventouses au bout des doigts, l'œil d'or."""
    pe = teinter(mat('peau', (.1, .4, .05), .30, bump=.10, scale=420, var=0, sss=.12))
    b = pe.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = .40
    b.inputs['Coat Roughness'].default_value = .22
    f = Champ()
    f.oeuf((0, .030, -.004), (.046, .062, .036), k=.03, rot=Matrix.Rotation(.30, 3, 'X'))
    f.oeuf((0, -.030, .020), (.044, .044, .030), k=.03, rot=Matrix.Rotation(.12, 3, 'X'))
    f.oeuf((0, -.064, .018), (.036, .026, .0185), k=.02)
    f.oeuf((0, -.046, .000), (.035, .034, .020), k=.02)                   # la gorge
    yeux = []
    for s in (1, -1):
        y = np.array([s * .0305, -.0510, .0355])
        f.oeuf(y, (.0155, .0170, .0155), k=.009)
        yeux.append(y)
        f.oeuf((s * .010, -.084, .0215), (.0040, .0040, .0036), k=.006)     # la narine
        # cuisse, jambe, pied repliés
        # la patte arrière est pliée en Z contre le flanc : la cuisse vient devant, le mollet repart dessous jusqu'au talon, le pied revient à plat.
        # La feuille penche : de notre côté, le pied descend plus bas pour s'y poser.
        b = .023 * (s > 0)
        f.chaine([(s * .026, .072, -.008, .0215), (s * .052, .044, -.012, .0195), (s * .066, .012, -.020 - .1 * b, .0140)], k=.016)
        f.chaine([(s * .066, .012, -.024 - .2 * b, .0140), (s * .070, .046, -.032 - .35 * b, .0145), (s * .064, .080, -.0400 - .6 * b, .0090)], k=.008)
        f.chaine([(s * .064, .080, -.0420 - .65 * b, .0088), (s * .076, .054, -.0450 - .9 * b, .0074), (s * .082, .030, -.0470 - b, .0062)], k=.008)
        p = np.array([s * .082, .030, -.0475 - b])
        for a, l in ((-.55, .030), (-.15, .040), (.25, .044), (.62, .034)):
            d = np.array([s * math.cos(a - .1) * .9, -math.sin(a + .75), 0])
            d[2] = (-.15 * d[0] + .08 * d[1]) * (s > 0)
            d = norme(d)
            f.cone(p, p + d * l, .0042, .0026, k=.004)
            f.oeuf(p + d * (l + .003), (.0062, .0062, .0034), k=.003)
        # bras et main
        f.chaine([(s * .034, -.016, .000, .0135), (s * .062, -.020, -.018, .0098), (s * .060, -.050, -.034, .0088), (s * .056, -.066, -.0430, .0074)], k=.012)
        p = np.array([s * .056, -.068, -.0450])
        for a, l in ((-.90, .022), (-.30, .030), (.30, .030), (.85, .024)):
            d = norme(np.array([math.sin(a) + .25 * s, -math.cos(a), 0]))
            f.cone(p, p + d * l, .0042, .0026, k=.004)
            f.oeuf(p + d * (l + .003), (.0066, .0066, .0036), k=.003)

    def robe(V, N):
        x, y, z = np.abs(V[:, 0]), V[:, 1], V[:, 2]
        n = bruit(V, 60, 3)
        C = melanger((.075, .235, .020), (.150, .365, .036), np.clip(.5 + .5 * n + .25 * N[:, 2], 0, 1))
        C = C * (1 + .06 * bruit(V, 400, 5))[:, None]
        bas = np.interp(y, [-.10, -.080, -.045, -.010, .040, .090], [.0130, .0130, .0165, .0060, -.006, -.014])        # la ligne du flanc
        h = z - bas + .0016 * bruit(V, 120, 6)
        tronc = (x < .052) & (y > -.10) & (y < .085)
        C = melanger(C, (.80, .78, .56), np.clip(-h / .0035, 0, 1) * tronc * np.clip((-N[:, 2] + .55) / .4, 0, 1))
        trait = np.clip((.0030 - np.abs(h - .0012)) / .0012, 0, 1) * tronc * (np.abs(N[:, 0]) + np.clip(-N[:, 1], 0, 1) * (y < -.07) > .35)
        C = melanger(C, (.060, .040, .022), trait * .95)
        C = melanger(C, (.86, .84, .60), np.clip((.0016 - np.abs(h - .0056)) / .0008, 0, 1) * tronc * (np.abs(N[:, 0]) > .35) * .7)
        for s in (1, -1):                                                 # paupière claire, narine
            e = np.linalg.norm(V - np.array([s * .010, -.0866, .0232]), axis=1)
            C = melanger(C, (.030, .025, .015), np.clip((.0016 - e) / .0008, 0, 1))
        C = melanger(C, (.050, .050, .020), np.clip((.0008 - np.abs(z - .0105 - .06 * np.clip(-y - .078, -.1, .1) + .10 * x)) / .0005, 0, 1) * (y < -.050) * (np.abs(N[:, 2]) < .75) * .85)   # la bouche
        return melanger(C, (.46, .47, .20), np.clip((-.0385 - z - .026 * np.clip((V[:, 0] - .045) / .02, 0, 1) * (y > -.02)) / .006, 0, 1) * .55)
    champ_objet('peau', f, .0011, pe, robe)
    for y in yeux:
        s = np.sign(y[0])
        d = norme(np.array([s * .82, -.52, .20]))
        oeil(y + d * .0052, d, .0132, (.70, .42, .085), (.62, .34), (0, 0, 1), .90)
    # la feuille de roseau où elle s'accroche
    pr = [o for o in bpy.data.objects]
    pose(pr, rot=(5, 0, -34), loc=(.000, .002, .010), ech=1.02)
    fv = translucide('feuille', .42, .25, .22, 130, .2)
    feuille((-.170, .010, -.050), (1, -.04, .03), (0, -.38, 1), .345, lambda v: .235 * np.sin(np.pi * np.clip(v * .96 + .02, 0, 1) ** .85) ** .75, fv, (.085, .155, .040), nerfs=9, incl=.42, creux=.12, courbe=.22, ondule=.014, graine=6, nu=61, nv=150, relief=.0014, part=1.5)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(8, 0, 0), loc=(.000, 0, .006), ech=1.0)
    return .165


def ancre():
    """Petite ancre de barque : fer mangé de rouille, jas de bois, un bout de cordage noué à l'anneau."""
    A = np.linspace(math.radians(204), math.radians(336), 26)
    arc = np.stack([.088 * np.cos(A), 0 * A, -.012 + .088 * np.sin(A)], 1)

    def champ(P):
        d = segment(P, (0, 0, .098), (0, 0, -.096), .0072, .0100)
        for i in range(25):
            e = np.interp(abs(i - 12) / 12.5, [0, .7, 1], [.0112, .0082, .0060])
            d = fondre(d, segment(P, arc[i], arc[i + 1], e), .0040)
        d = fondre(d, boite([np.abs(P[..., 0]) - .0135, np.abs(P[..., 1]) - .0105, np.abs(P[..., 2] - .076) - .0115], .003), .004)
        for s, p, a in ((1, arc[-1], A[-1]), (-1, arc[0], A[0])):          # les pattes, en pelle
            t = np.array([-math.sin(a), 0, math.cos(a)]) * s
            n = np.array([math.cos(a), 0, math.sin(a)])
            q = P - (p - t * .010)
            u, v, w = q @ t, P[..., 1], q @ n
            l = np.interp(u, [-.026, -.012, .004, .024, .036], [.010, .0300, .0290, .0130, .0010])
            d = fondre(d, boite([np.abs(u - .004) - .034, np.abs(v) - l, np.abs(w + .0060) - .0036], .0022), .0040)
        d = fondre(d, np.sqrt((np.hypot(P[..., 0], P[..., 2] - .106) - .0090) ** 2 + P[..., 1] ** 2) - .0052, .003)
        return d + .0011 * bruit(P, 60, 4) + .0008 * bruit(P, 170, 3) + .0020 * np.clip(bruit(P, 260, 6) - .40, 0, 1)
    V, F = volume(champ, (-.112, -.036, -.118), (.112, .036, .124), .00125)
    C = rouille(V, 5)
    C = melanger(C, (.40, .155, .042), np.clip(bruit(V, 48, 14) - .10, 0, 1) * 1.1)
    objet('ancre', V, F, fer_rouille(bosse=.7), C)
    fe = fer_rouille('fer2')
    # l'organeau
    R, q = .0205, .0040
    X = np.array([[(q * math.sin(b), (R + q * math.cos(b)) * math.cos(a), .1245 + (R + q * math.cos(b)) * math.sin(a)) for b in np.linspace(0, PI2, 14, endpoint=False)] for a in np.linspace(0, PI2, 60)])
    o = grid('organeau', X, fe, close=True, sub=1)
    couleurs(o, rouille(X.reshape(-1, 3), 8))
    an = pose([o], rot=(0, 0, 62))
    # le jas : une traverse de bois ferrée
    bo = mat('bois', (.150, .092, .052), .80, bump=.8, scale=70, var=.34)

    def jas():
        n = 60
        X = np.zeros((n, 20, 3))
        for i, v in enumerate(np.linspace(-1, 1, n)):
            e = .0118 * (1 - .42 * abs(v) ** 1.5) * (1 if abs(v) < .985 else .6)
            for j, a in enumerate(np.linspace(0, PI2, 20, endpoint=False)):
                p = 3.0
                k = (abs(math.cos(a)) ** p + abs(math.sin(a)) ** p) ** (-1 / p)
                X[i, j] = (e * k * math.cos(a), .098 * v, .076 + e * k * math.sin(a) + .004 * v * v)
        o = grid('jas', X, bo, close=True, sub=1)
        for y in (-.090, .090, -.020, .020):
            q_ = .0124 * (1 - .42 * abs(y / .098) ** 1.5)
            T = [(q_ * 1.12 * math.cos(a) * (1 / max(abs(math.cos(a)), abs(math.sin(a)))) ** .75, y, .076 + .004 * (y / .098) ** 2 + q_ * 1.12 * math.sin(a) * (1 / max(abs(math.cos(a)), abs(math.sin(a)))) ** .75) for a in np.linspace(0, PI2, 48)]
            tube('frette', T, .0022, mat('frette', (.085, .046, .032), .6, .6, bump=.5, scale=200, var=.4), True)
    pose(nouveaux(jas), rot=(0, 0, -58))
    ch = mat('chanvre', (.50, .38, .22), .92, sheen=.3, bump=.8, scale=170, var=.22)
    rope(smooth([(.004, .012, .136), (.000, -.004, .150), (-.004, -.016, .138), (.006, -.022, .118), (.024, -.026, .100), (.034, -.026, .070), (.026, -.030, .040), (.030, -.030, .010), (.046, -.026, -.006)], 160), .0044, ch)
    rope(smooth([(.008, -.014, .126), (.002, -.026, .122), (-.006, -.018, .116), (.004, -.008, .120), (.014, -.018, .128), (.006, -.028, .130), (.000, -.020, .124)], 90), .0040, ch)
    po = matiere_poil('p', .5, .6, .9)
    r = np.random.default_rng(3)
    n = 320
    poser_poil('effiloche', np.array([.046, -.026, -.006]) + r.normal(0, .0022, (n, 3)), np.tile([1.0, .15, -.35], (n, 1)), np.tile([1.0, .1, -.5], (n, 1)), r.uniform(.010, .018, n), np.tile([.52, .40, .24], (n, 1)), po, r, couche=.3, rayon=.00034, k=5, meche=.2, taille=.004, fouillis=.24, tombe=.2, courbe=.1)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, 40), loc=(0, 0, 0))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, -20, 0), loc=(-.004, 0, -.012), ech=1.06)
    return .155


def etoile_de_mer():
    """Étoile de mer : cinq bras souples, orange, couverts de petits tubercules clairs en rangs."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(9)
    bras = []
    for i in range(5):
        a = math.pi / 2 + i * PI2 / 5 + (.05, -.10, .12, -.06, .04)[i]
        l = (.142, .134, .146, .138, .130)[i]
        c = (.10, -.16, .20, -.12, .14)[i]                               # chaque bras se courbe un peu
        P = np.zeros((22, 3))
        for k in range(1, 22):
            t = a + c * (k / 21) ** 1.5 * 2
            P[k] = P[k - 1] + np.array([math.cos(t), math.sin(t), 0]) * l / 21
        P[:, 2] = -.002 + .010 * np.linspace(0, 1, 22) ** 5
        bras.append(P)
    q = np.interp(np.linspace(0, 1, 22), [0, .12, .35, .70, .93, 1], [.0370, .0330, .0240, .0155, .0095, .0060])

    def champ(P):
        d = 1e3 * np.ones(P.shape[:-1])
        Q = P * [1, 1, 1.30]
        for B in bras:
            e = np.min([segment(Q, B[k], B[k + 1], q[k], q[k + 1]) for k in range(0, 21)], 0)
            d = fondre(d, e, .016)
        return np.maximum(d, -(P[..., 2] + .0120))
    V, F = volume(champ, (-.165, -.165, -.016), (.165, .165, .036), .0019)
    s = np.array([np.linalg.norm(V[:, None, :2] - B[None, :, :2], axis=2).min(1) for B in bras]).min(0)
    n = bruit(V, 34, 3)
    C = melanger((.74, .235, .040), (.52, .115, .020), np.clip(.45 + .5 * n + 9 * s, 0, 1))
    m = teinter(mat('peau', (.7, .2, .04), .62, var=0, bump=.7, scale=260, sss=.10))
    objet('etoile', V, F, m, C)
    tu = teinter(mat('tubercule', (.9, .6, .3), .55, var=0, sss=.1))
    haut = V[V[:, 2] > -.006]
    ar = cKDTree(haut)
    pts, tail = [], []
    for B in bras:                                                       # la rangée du milieu, puis deux rangs de côté
        t = norme(np.gradient(B, axis=0))
        c = np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], 1)
        for lat, pas, g in ((0, .0070, .0031), (.52, .0082, .0025), (-.52, .0082, .0025), (.88, .0076, .0022), (-.88, .0076, .0022)):
            l = np.arange(.010, .136, pas)
            for u in l / .140 * 21:
                i = min(20, int(u))
                e = q[i]
                p = B[i] + (B[i + 1] - B[i]) * (u - i) + c[i] * lat * e + np.array([r.normal(0, .0007), r.normal(0, .0007), .05])
                j = haut[np.linalg.norm(haut[:, :2] - p[:2], axis=1) < .0022]
                if len(j):
                    pts.append(j[j[:, 2].argmax()])
                    tail.append(g * r.uniform(.8, 1.2) * (.55 + .45 * (1 - u / 21)))
    k = r.choice(len(haut), 1500, replace=False)
    pts += list(haut[k])
    tail += list(r.uniform(.0007, .0014, 1500))
    bm, bf = [], []
    for a in range(5):
        for b in range(10):
            th, ph = a / 4 * math.pi / 2, b / 10 * PI2
            bm.append((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)))
    for a in range(4):
        for b in range(10):
            bf.append((a * 10 + b, a * 10 + (b + 1) % 10, a * 10 + 10 + (b + 1) % 10, a * 10 + 10 + b))
    bm = np.array(bm)[:, [0, 1, 2]]
    VV, FF, CC = [], [], []
    N = norme(np.stack([champ(np.array(pts) + d) - champ(np.array(pts) - d) for d in np.eye(3) * .001], -1))
    for p, g, n_ in zip(pts, tail, N):
        u = norme(np.cross(n_, [.3, .9, .1]))
        w = np.cross(n_, u)
        o = len(VV) * 50
        VV.append(p + g * (bm[:, :1] * u + bm[:, 1:2] * w + (bm[:, 2:] * .95 - .10) * n_))
        FF += [tuple(o + x for x in y) for y in bf]
        CC.append(melanger(np.tile([.80, .34, .10], (50, 1)), (.93, .74, .50), np.clip(bm[:, 2] * 1.3 - .2, 0, 1)) * r.uniform(.9, 1.06))
    objet('tubercules', np.concatenate(VV), FF, tu, np.concatenate(CC))
    pose(list(bpy.data.objects), rot=(62, 0, 8), loc=(0, 0, -.004), ech=1.02)
    return .155


def martin_pecheur():
    """Martin-pêcheur : le dos bleu électrique, le ventre roux, le grand bec droit, posé sur une branche au-dessus de l'eau."""
    r = np.random.default_rng(16)
    T = dict(bleu=(.020, .230, .430), cyan=(.040, .500, .720), roux=(.700, .190, .030), blanc=(.86, .83, .76), aile=(.012, .150, .260))
    f = Champ()
    f.oeuf((0, .006, -.012), (.0345, .0420, .0440), k=.02, poil=.0120, teinte='roux', sens=(0, .5, -.85), rot=Matrix.Rotation(-.90, 3, 'X'))
    f.oeuf((0, .022, -.002), (.0330, .0420, .0350), k=.02, poil=.0110, teinte='cyan', sens=(0, .75, -.65), rot=Matrix.Rotation(-.90, 3, 'X'))
    f.cone((0, .034, -.034), (0, .050, -.058), .0190, .0090, k=.014, poil=.0110, teinte='cyan', sens=(0, .6, -.8))
    f.oeuf((0, -.012, .050), (.0285, .0345, .0265), k=.020, poil=.0075, teinte='bleu', sens=(0, 1, -.15), rot=Matrix.Rotation(-.10, 3, 'X'))
    f.cone((0, -.030, .047), (0, -.046, .0455), .0180, .0100, k=.014, poil=.0055, teinte='bleu', sens=(0, 1, .1))
    f.paire('oeuf', (.0315, .022, -.006), (.0100, .0250, .0400), k=.008, poil=.0120, teinte='aile', sens=(0, .55, -.85), rot=Matrix.Rotation(.28, 3, 'X'))
    yeux = [toucher(f, (s * .008, -.0280, .0540), (s * .95, -.26, .12)) for s in (1, -1)]
    bec = np.array([0, -.052, .0455])

    def robe(P, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 150, 3) * .003
        k = np.clip((.0105 - np.hypot((y + .024 + .3 * (y > -.024) * (y + .024) * -1.1), (z - .0455 - .10 * (y + .024)) * 1.15) + n) / .0035 + .5, 0, 1) * (x > .010)          # joue rousse
        C = melanger(C, T['roux'], k)
        k = np.clip((.0085 - np.hypot((y - .004), (z - .0395) * 1.0) + n) / .003 + .5, 0, 1) * (x > .010)                    # tache blanche du cou
        C = melanger(C, T['blanc'], k)
        k = np.clip((.0130 - np.linalg.norm((P - [0, -.038, .0285]) * [.8, 1, 1], axis=1) + n) / .004 + .5, 0, 1)              # gorge blanche
        C = melanger(C, T['blanc'], k)
        b = (z > .050 + n) * (y < .030)                                    # la calotte, barrée de clair
        q = np.clip(np.sin(y * 760 + 5 * bruit(P, 80, 6)) * 1.6 - .5, 0, 1) * np.clip(np.sin(x * 900 + y * 200) * 1.4 + .3, 0, 1)
        C = melanger(C, (.120, .620, .820), q * b * .85)
        k = np.clip((.0040 - np.abs(z - .0475 - .35 * (y + .040)) ) / .002, 0, 1) * (y < -.030) * (x > .004)
        return melanger(C, (.020, .024, .036), k * .85)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0056
            L = L * np.clip((d - .003) / .013, .28, 1)
        return g, L * np.clip(np.linalg.norm(P - bec, axis=1) / .020, .28, 1)
    plumage(f, T, r, robe, ras)
    pm = teinter(mat('remige', (.02, .15, .25), .38, sheen=.3, var=0, metal=.10))
    al = lambda v, s: np.array([.012, .150, .270]) * (1.35 - .6 * abs(s)) + np.array([.02, .26, .38]) * (s < -.5) * .6
    for s in (1, -1):
        for i in range(8):
            remige((s * (.0405 - .0007 * i), .020 + .0032 * i, .016 - .0050 * i), (-s * .10, .52, -.86), (s, .15, .1), .062 - .0010 * i, .0068, pm, al, .0050 + .0004 * i, f)
        for i in range(9):                                                 # couvertures piquées de points clairs
            y, z = .006 + .0042 * (i % 5) + .003 * (i // 5), .020 - .0060 * (i % 5) - .010 * (i // 5)
            remige((s * .0415, y, z), (-s * .02, .50, -.86), (s, .1, .1), .026, .0070, pm, lambda v, q: melanger(np.array([.014, .200, .350]) * (1.2 - .4 * abs(q)), (.20, .72, .88), max(0, 1 - ((v - .86) / .09) ** 2 - (q / .5) ** 2)), .0066, f)
    for i in range(5):
        k = i - 2
        remige((k * .0030, .044, -.050), (k * .05, .55, -.84), (0, .8, .5), .046, .0064, pm, lambda v, s: np.array([.020, .240, .500]) * (1.2 - .4 * abs(s)))
    be = mat('bec', (.020, .020, .024), .30, var=.15)
    be2 = mat('bec2', (.42, .100, .040), .35, var=.15)
    q = Champ().cone(bec + [0, .012, .0022], bec + [0, -.060, .0002], .0056, .0009, k=.002)
    champ_objet('bec', q, .0006, be)
    q = Champ().cone(bec + [0, .012, -.0026], bec + [0, -.056, -.0008], .0046, .0007, k=.002)
    champ_objet('bec', q, .0006, be2)
    for e in yeux:
        oeil_noir(e, .0058)
    pa = mat('patte', (.60, .100, .030), .45, bump=.4, scale=400, var=.15)
    for s in (1, -1):
        patte_oiseau([s * .012, -.002, -.052], [s * .0135, -.008, -.0690], pa, l=.0105, q=.0019)
    from animaux import ruissele
    ec = mat('ecorce', (.150, .118, .086), .92, bump=1, scale=60, var=.35)
    ruissele([(-.125, .000, -.066), (-.070, -.006, -.074), (-.020, -.008, -.0785), (.030, -.008, -.0780), (.080, -.004, -.0840), (.132, .000, -.096)], .0098, .0066, ec, 5)
    ruissele([(-.058, -.006, -.075), (-.080, -.014, -.096), (-.092, -.016, -.120)], .0050, .0020, ec, 7)
    fv = translucide('feuille', .42, .25, .2, 150, .2)
    for p, d, l in (((-.092, -.016, -.120), (-.45, -.3, -.75), .050), ((-.082, -.014, -.098), (-.95, -.2, -.10), .046), ((.110, -.002, -.090), (.55, -.3, -.80), .052), ((.128, .000, -.095), (.95, -.1, .05), .044)):
        feuille(p, d, (.1, -1, .35), l, ovale(.15, .45), fv, (.140, .200, .070), nerfs=7, courbe=.4, graine=int(l * 1e4), nv=50, nu=17)
    pose(list(bpy.data.objects), rot=(0, 0, -62), loc=(.018, 0, .012), ech=1.16)
    return .150


def perle():
    """Perle dans son huître ouverte : dehors des feuillets rugueux, dedans la nacre irisée."""
    na = teinter(mat('nacre', (.8, .8, .8), .20, var=0, bump=.10, scale=40))
    b = na.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = .7
    b.inputs['Coat Roughness'].default_value = .12
    if 'Thin Film Thickness' in b.inputs:
        b.inputs['Thin Film Thickness'].default_value = 520
        b.inputs['Thin Film IOR'].default_value = 1.55
    ro = teinter(mat('ecaille', (.3, .28, .25), .85, var=0, bump=.9, scale=140))

    def valve(g, prof, haut):
        n, k = 260, 80
        A = np.linspace(0, PI2, n, endpoint=False)
        bord = .112 * (1 + .10 * np.cos(A - 1.6) + .030 * np.sin(5 * A + g) + .018 * np.sin(11 * A + 2 * g) + .010 * np.sin(23 * A))
        X, Y, C, D = (np.zeros((k, n, 3)) for _ in range(4))
        for i, q in enumerate(np.linspace(0, 1, k)):
            rr = bord * q * np.array([1.0])
            x, y = rr * np.cos(A) * 1.04, rr * np.sin(A) * .92
            on = .0045 * np.sin(7 * A + g) * q ** 4 + .0025 * np.sin(17 * A) * q ** 6
            z = -prof * (1 - q ** 2.4) + on
            X[i] = np.stack([x, y, z], 1)
            f = q * 11 + .35 * np.sin(5 * A + g) + .25 * np.sin(9 * A)
            fr = f - np.floor(f)
            ep = .0040 + .0042 * fr * min(1, q * 2) + .0016 * bruit(np.stack([x, y, 0 * x], 1), 120, g)
            Y[i] = np.stack([x * (1 + .012 * fr * q), y * (1 + .012 * fr * q), z - ep * (1 - .72 * q ** 8)], 1)
            P2 = np.stack([x, y, 0 * x], 1)
            t = bruit(P2, 26, g + 3)
            ir = q * 5.2 + .9 * t + .5 * np.sin(2 * A + g)                       # les reflets tournent avec la courbure : rose, vert d'eau, bleu
            c = np.stack([.66 + .16 * np.sin(ir * 1.9), .62 + .11 * np.sin(ir * 1.9 + 2.3), .64 + .14 * np.sin(ir * 1.9 + 4.2)], 1)
            c = melanger(c, (.30, .25, .29), np.clip((q - .84 - .035 * np.sin(9 * A) - .02 * np.sin(23 * A)) / .07, 0, 1))
            C[i] = c
            D[i] = melanger(melanger((.085, .078, .070), (.330, .300, .260), np.clip(fr * .9 + .3 * bruit(P2, 90, g), 0, 1)), (.22, .25, .18), np.clip(bruit(P2, 40, g + 9), 0, 1) * .5)
        o = grid('nacre', X, na, close=True)
        couleurs(o, C.reshape(-1, 3))
        o = grid('dehors', Y[:, ::-1], ro, close=True)
        couleurs(o, D[:, ::-1].reshape(-1, 3))
        o = grid('tranche', np.stack([X[-1], (X[-1] + Y[-1]) / 2 * [1.012, 1.012, 1], Y[-1]]), ro, close=True, sub=1)
        couleurs(o, np.tile([.17, .15, .13], (3 * n, 1)))
    a = nouveaux(valve, 1, .030, 0)
    pose(a, rot=(14, 0, 0), loc=(0, -.012, -.036), ech=1.02)
    b_ = nouveaux(valve, 2, .020, 1)
    pose(b_, rot=(98, 0, 4), loc=(.002, .092, .052), ech=.98)
    pn = mat('perle', (.88, .84, .80), .14, var=.02, sss=.25)
    p = pn.node_tree.nodes['Principled BSDF']
    p.inputs['Coat Weight'].default_value = 1
    p.inputs['Coat Roughness'].default_value = .05
    if 'Thin Film Thickness' in p.inputs:
        p.inputs['Thin Film Thickness'].default_value = 380
        p.inputs['Thin Film IOR'].default_value = 1.5
    bouler((.006, -.030, -.037), .0270, pn, seg=64)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(4, 0, -12), loc=(0, -.02, .004), ech=1.02)
    return .155


TOUT = (galet, libellule, coquillage, grenouille, ancre, etoile_de_mer, martin_pecheur, perle)
