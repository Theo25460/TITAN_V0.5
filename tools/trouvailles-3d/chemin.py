"""La page « Le chemin » : coquelicot, gland, escargot, borne, plume de geai, clé, hérisson, boussole. Le rouge-gorge et le fer sont dans trouvailles.py."""
from outils import *


def coquelicot():
    """Coquelicot : quatre pétales de papier froissé, tache noire au pied, couronne d'étamines ; un bouton velu penche à côté."""
    r = np.random.default_rng(12)
    pe = translucide('petale', .55, .42)
    pe.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .25

    def petale(a, lon, ouv, leve, g, rang):
        nu, nv = 91, 60
        U, V = np.meshgrid(np.linspace(-1, 1, nu), np.linspace(0, 1, nv))
        fr = bruit(np.stack([U * 3.2, V * .5, 0 * U + g], -1).reshape(-1, 3), 2.6, g).reshape(U.shape)          # plis qui partent du cœur
        fi = bruit(np.stack([U * 9, V * 2.2, 0 * U], -1).reshape(-1, 3), 2.2, g + 7).reshape(U.shape)
        bo = bruit(np.stack([U * 2.4, 0 * V, 0 * U + g], -1).reshape(-1, 3), 2.2, g + 3).reshape(U.shape)
        an = a + U * ouv * (.40 + .60 * V ** .5)
        L = lon * V * (1 - .16 * np.abs(U) ** 3 + .045 * bo * V)
        t = leve * (1 - .55 * V ** 1.3)
        R = .004 + L * np.cos(t)
        z = L * np.sin(t) - .10 * lon * V ** 3 + (.0085 * fr * V ** 1.1 + .0026 * fi * V ** .8 + .0070 * bo * V ** 4) - .004 * rang
        X = np.stack([R * np.cos(an), R * np.sin(an), z], -1)
        pli = np.clip(.5 - .75 * fr - .35 * fi, 0, 1)
        C = melanger((.72, .042, .014), (.33, .010, .008), pli * .75)
        C = melanger(C, (.86, .150, .050), np.clip(.25 * fr + .35 * V ** 5, 0, .4))
        C = melanger(C, (.012, .006, .010), np.clip((.27 + .05 * fi - V - .10 * U ** 2) / .05, 0, 1) * .96)
        o = grid('petale', X, pe, sub=1)
        couleurs(o, C.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0005

    def fleur():
        for i, a in enumerate((.35, .35 + math.pi)):
            petale(a, .074, 1.12, .50, 3 + i, 1)
        for i, a in enumerate((.35 + math.pi / 2, .35 - math.pi / 2)):
            petale(a, .068, 1.02, .82, 21 + i, 0)
        ve = teinter(mat('capsule', (.2, .3, .12), .6, var=0, bump=.3, scale=300))
        n = 96
        prof = np.array([(.0003, .000), (.0052, .002), (.0085, .008), (.0098, .015), (.0092, .0195), (.0104, .0210), (.0098, .0228), (.0050, .0236), (.0003, .0240)])
        T = np.linspace(0, PI2, n, endpoint=False)
        X = np.array([[(q * (1 + .035 * math.cos(10 * t)) * math.cos(t), q * (1 + .035 * math.cos(10 * t)) * math.sin(t), z + (.0008 * abs(math.cos(5 * t)) if z > .02 else 0)) for t in T] for q, z in prof])
        o = grid('capsule', X, ve, close=True, sub=2)
        C = np.array([[melanger((.190, .300, .120), (.045, .020, .040), (.75 if q < .0100 and z > .0205 and abs(math.cos(5 * t)) > .80 else 0)) for t in T] for q, z in prof])
        couleurs(o, C.reshape(-1, 3))
        fi = mat('filet', (.030, .016, .030), .6)
        an = mat('anthere', (.020, .013, .026), .85, bump=1, scale=900, var=.3)
        for i in range(150):
            a = i * 2.39996
            h = r.uniform(.45, 1.0)
            b = np.array([math.cos(a), math.sin(a), 0]) * .0065
            e = np.array([math.cos(a), math.sin(a), 0]) * (.012 + .013 * h * r.uniform(.8, 1.1)) + [0, 0, .010 + .011 * r.random()]
            tube('filet', [tuple(b), tuple(b * .55 + e * .45 + [0, 0, .004]), tuple(e)], .00033, fi)
            bouler(e, .00145, an, (1, 1, 1.5), 10, (r.uniform(-1, 1), r.uniform(-1, 1), a))
    F_ = pose(nouveaux(fleur), rot=(56, 6, 6), loc=(-.018, -.012, .062), ech=1.12)
    ve = mat('tige', (.145, .205, .070), .7, var=.15)
    po = matiere_poil('poil', .5, .6, .8)

    def velue(pts, q, dens, lon):
        P = smooth(pts, 70)
        tube('tige', P.tolist(), q, ve)
        i = r.integers(1, 69, dens)
        t = norme(np.gradient(P, axis=0))[i]
        N = r.normal(0, 1, (dens, 3))
        N = norme(N - t * (N * t).sum(1, keepdims=True))
        poser_poil('poil', P[i] + N * q * .95 + t * r.uniform(-.002, .002, (dens, 1)), N, t, np.full(dens, lon), np.tile([.46, .44, .28], (dens, 1)), po, r, couche=.12, rayon=.00020, k=4, meche=0, fouillis=.22, tombe=.05, courbe=.1)
    velue([(-.018, .004, .052), (-.012, .014, .010), (-.004, .010, -.060), (-.010, .004, -.148)], .0024, 700, .0070)
    velue([(-.006, .010, -.070), (.022, .006, -.030), (.052, .000, .012), (.072, -.004, .026), (.084, -.006, .014)], .0018, 600, .0065)
    f = Champ().oeuf((0, 0, 0), (.0115, .0115, .0185), k=.004).cone((0, 0, .014), (0, 0, .020), .0055, .0030, k=.006)
    bv = teinter(mat('bouton', (.2, .3, .1), .7, var=0, bump=.3, scale=200))
    fente = lambda V, N: melanger(melanger((.150, .205, .075), (.225, .280, .110), .5 + .5 * bruit(V, 220, 3)), (.62, .030, .012), np.clip((.0016 - np.abs(V[:, 0] - .001)) / .0006, 0, 1) * (V[:, 1] < 0) * (V[:, 2] < .010))
    b = nouveaux(champ_objet, 'bouton', f, .0010, bv, fente)
    V, F = sommets(b[0]), [tuple(p.vertices) for p in b[0].data.polygons]
    P, N = semis(V, F, 420, r)
    b += [poser_poil('poil', P, N, np.tile([0, 0, -1.0], (420, 1)), np.full(420, .0075), np.tile([.46, .44, .28], (420, 1)), po, r, couche=.25, rayon=.00020, k=4, meche=0, fouillis=.2, tombe=.05)]
    pose(b, rot=(-10, -14, 0), loc=(.087, -.007, -.006), ech=1.15)
    fv = translucide('feuille', .6, .25)
    for k, (z, a, l) in enumerate(((-.118, .55, .070), (-.126, 2.75, .076), (-.098, 2.2, .048))):
        d = np.array([math.cos(a), -.35, .32 + .1 * math.sin(a)])
        feuille((-.008, .004, z), d, (0, -.75, .66), l, lambda v: .20 * np.sin(np.pi * np.clip(v * .93 + .03, 0, 1)) ** .7 * (.42 + .58 * np.abs(np.sin(v * 13.5)) ** .7), fv, (.120, .185, .062), nerfs=6, courbe=.7, creux=.10, graine=k, nv=110)
    pose([o for o in bpy.data.objects if o.parent is None], ech=1.02, loc=(-.004, 0, .004))
    return .150


def gland():
    """Deux glands de chêne dans leurs cupules écailleuses, une feuille lobée derrière."""
    r = np.random.default_rng(5)
    no = teinter(mat('gland', (.4, .2, .06), .26, var=0, bump=.10, scale=90))
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .35
    cu = teinter(mat('cupule', (.3, .25, .15), .85, var=0, bump=.7, scale=260, sheen=.25))
    ec = mat('bois', (.105, .072, .046), .9, bump=.9, scale=90, var=.3)

    def un(vert, g):
        """l'axe est Z, la pointe en bas"""
        n = 128
        z = np.linspace(0, 1, 60)
        q = .0310 * np.sin(np.pi * np.clip(.5 + .5 * z, 0, 1)) ** .62 * (1 + .05 * np.sin(np.pi * z))
        q = np.where(z > .93, q * (1 - (z - .93) / .07 * .3), q)
        T = np.linspace(0, PI2, n, endpoint=False)
        X = np.stack([q[:, None] * np.cos(T), q[:, None] * np.sin(T), np.repeat(-.074 * z[:, None], n, 1)], -1)
        o = grid('gland', X, no, close=True, sub=1)
        s = bruit(np.stack([np.cos(T) * 3, np.sin(T) * 3, 0 * T], -1), 3.1, g)
        S = .5 + .5 * np.sin(T * 26 + 3 * s)
        K = melanger((.400, .165, .042), (.215, .072, .020), (S[None] * .55 + .30 * z[:, None] ** 3))
        K = melanger(K, (.46, .36, .11), vert * np.clip(1 - z[:, None] * 1.7, 0, 1) * np.ones((1, n)))
        K = melanger(K, (.55, .36, .16), np.clip((z[:, None] - .95) / .03, 0, 1) * np.ones((1, n)))
        couleurs(o, K.reshape(-1, 3))
        tube('mucron', [(0, 0, -.072), (0, 0, -.077), (.0005, 0, -.0805)], .0014, ec)
        # la cupule : un bol d'écailles en quinconce
        nt, nv, rangs, tour = 720, 230, 10, 26
        v = np.linspace(0, 1, nv)
        b = v * 1.92
        rq = .0355 * np.sin(np.clip(b, 0, 1.75)) * (1 - .06 * np.clip(v - .86, 0, 1) / .14)
        zq = .0225 * np.cos(b) - .0005
        T = np.linspace(0, PI2, nt, endpoint=False)
        k = v * rangs
        i = np.floor(k)
        fk = k - i
        u = (T[None] / PI2 * tour + .5 * (i[:, None] % 2)) % 1 - .5
        forme = np.clip(1 - np.abs(u) * 2 * (.55 + .75 * fk[:, None] ** 1.6), 0, 1)
        h = np.clip(forme * 3.2, 0, 1) * (.25 + .75 * fk[:, None]) * (.35 + .65 * np.sin(np.pi * v[:, None]) ** .5)
        e = .0030 * h
        nr, nz = np.sin(b)[:, None], np.cos(b)[:, None]
        X = np.stack([(rq[:, None] + e * nr) * np.cos(T), (rq[:, None] + e * nr) * np.sin(T), zq[:, None] + e * nz * .7], -1)
        o = grid('cupule', X, cu, close=True)
        K = melanger((.150, .118, .070), (.430, .365, .230), np.clip(h * 1.05 - .05 + .12 * bruit(X.reshape(-1, 3), 160, g).reshape(h.shape), 0, 1))
        couleurs(o, K.reshape(-1, 3))
        lathe([(.0345, -.0085), (.0352, -.0100), (.0330, -.0115), (.0305, -.0090), (.029, -.002)], mat('bord', (.30, .25, .15), .9, bump=.8, scale=300), sub=1)
    a = pose(nouveaux(un, .12, 1), rot=(10, 24, 0), loc=(-.036, -.022, .022), ech=1.16)
    b = pose(nouveaux(un, .75, 2), rot=(16, -30, 0), loc=(.052, -.018, .000), ech=1.02)
    tube('tige', smooth([(-.054, -.026, .050), (-.040, -.010, .078), (-.008, .000, .096), (.018, .004, .118), (.026, .004, .142)], 40).tolist(), .0036, ec)
    tube('tige', smooth([(.066, -.021, .024), (.058, -.010, .056), (.030, .000, .084), (.006, .002, .104)], 40).tolist(), .0031, ec)
    bouler((.024, .004, .132), .0062, ec, (1, 1, 1.5), 20)
    lobes = lambda v: .36 * np.sin(np.pi * np.clip(v, 0, 1) ** 1.35) ** .55 * (.50 + .50 * (1 - np.abs(np.cos(np.pi * (v * 4.4 + .10))) ** 2.6)) + .012 * (1 - v)
    fv = translucide('feuille', .42, .22, .25, 150, .25)
    feuille((.022, .012, .112), (-.62, .05, -.98), (.20, -1, .30), .205, lobes, fv, (.090, .150, .032), nerfs=4.4, incl=.22, courbe=.35, creux=.10, ondule=.030, graine=4, nv=150, nu=41, ep=.0009)
    feuille((.024, .014, .114), (.86, .22, -.30), (.05, -1, .35), .120, lobes, fv, (.115, .165, .036), nerfs=4.4, incl=.22, courbe=.7, creux=.12, ondule=.030, graine=9, nv=150, nu=41, ep=.0009)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(.004, 0, -.010), ech=1.12)
    return .150


def escargot():
    """Petit-gris : une coquille rayée de brun, aux stries de croissance fines, sur un corps mouillé et grenu, les quatre cornes sorties."""
    m = teinter(mat('coquille', (.3, .2, .12), .30, bump=.22, scale=220, var=0))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .5
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .20
    tours, n, nv, k = 4.7, 3600, 72, 2.02
    t = np.linspace(-tours * PI2, 0, n)
    R = .0560 * k ** (t / PI2)
    w = R * (1 - 1 / k) * .74
    y = -.030 * (1 - (R / R[-1]) ** .9)                               # l'apex avance vers nous
    a = np.linspace(0, PI2, nv, endpoint=False)
    ph = t + 1.44 * math.pi                                            # l'enroulement passe par-dessus et l'ouverture tombe devant, contre le pied
    cx, cz = np.cos(ph), np.sin(ph)
    q = (w * (1 + .05 * np.clip((t + .35) / .35, 0, 1) ** 2))[:, None]
    ext, cote = np.cos(a)[None], np.sin(a)[None]
    st = 1 + .010 * np.sin(150 * t + 1.4 * np.sin(9 * t))[:, None] * np.clip((t[:, None] + 26) / 12, 0, 1)
    rr = R[:, None] * .64 + q * ext * st
    X = np.stack([rr * cx[:, None], y[:, None] - q * cote * 1.02 * st, rr * cz[:, None]], -1)
    lat = a[None] / PI2                                               # 0 dehors, .25 face à nous, .5 dedans
    g = bruit(np.stack([t[:, None] * .9 + 0 * a, lat * 3 + 0 * t[:, None], 0 * X[..., 0]], -1).reshape(-1, 3), 2.0, 4).reshape(n, nv)
    K = melanger((.62, .47, .270), (.72, .60, .40), .5 + .5 * g)
    for c, l, f in ((.03, .034, .95), (.125, .030, .9), (.215, .032, .9), (.300, .020, .75), (.93, .030, .8)):
        d = np.abs(((lat - c + .5) % 1) - .5)
        coup = np.clip(1.15 - .9 * np.clip(bruit(np.stack([t[:, None] * 4 + 0 * a, 0 * lat + c * 9 + 0 * t[:, None], 0 * X[..., 0]], -1).reshape(-1, 3), 2.0, 8).reshape(n, nv), 0, 1), 0, 1)
        K = melanger(K, (.115, .046, .020), np.clip((l - d) / .010 + .5, 0, 1) * f * coup)
    strie = np.clip(np.sin(150 * t + 1.4 * np.sin(9 * t)), 0, 1)[:, None] ** 6
    K = K * (1 - .22 * strie[..., None])
    K = melanger(K, (.70, .60, .46), np.clip((t[:, None] + .10) / .06, 0, 1) * np.ones((1, nv)) * .8)
    co = nouveaux(lambda: couleurs(grid('coquille', X, m, close=True), K.reshape(-1, 3)))
    bouler((0, y[0] - .0006, 0), .0024, m, seg=16)
    co = [o for o in bpy.data.objects]
    pose(co, rot=(4, 6, 12), loc=(.026, .002, .018), ech=1.42)
    # le corps
    f = Champ()
    pts = [(.128, .006, -.0640, .0030), (.100, .006, -.0615, .0085), (.060, .004, -.0580, .0150), (.010, .002, -.0540, .0195), (-.040, .000, -.0510, .0200), (-.078, -.002, -.0420, .0170), (-.104, -.004, -.0260, .0148), (-.119, -.006, -.0100, .0125)]
    f.chaine(pts, k=.014)
    for x, l in ((.060, .012), (.010, .020), (-.045, .020), (-.080, .013)):
        f.oeuf((x, .001, -.0655), (.036, .0225 + .2 * l, .0065), k=.012)
    f.oeuf((-.020, .002, -.034), (.040, .024, .020), k=.018)            # le cou sort de la coquille
    f.oeuf((-.121, -.006, -.0110), (.0135, .0130, .0135), k=.010)
    cornes = []
    for s in (1, -1):
        a_, b_ = np.array([-.121, -.006 + s * .0070, .000]), np.array([-.140 - .006 * (s > 0), -.012 + s * .0215, .040 + .005 * s])
        f.chaine([(*a_, .0046), (*(a_ * .5 + b_ * .5 + [-.002, 0, .001]), .0029), (*b_, .0023)], k=.005)
        f.oeuf(b_ + [0, 0, .0008], (.0036, .0036, .0036), k=.002)
        cornes.append(b_)
        f.chaine([(-.130, -.006 + s * .0055, -.0130, .0032), (-.1420, -.008 + s * .0105, -.0185, .0020)], k=.004)
    from scipy.spatial import cKDTree
    pe = teinter(mat('peau', (.2, .17, .13), .34, bump=.35, scale=330, var=0, sss=.12))
    pe.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .45
    pe.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .18
    V, F = f.peau(.0010)
    N = f.normale(V)
    r = np.random.default_rng(2)
    S = V[r.choice(len(V), 5200, replace=False)]                        # le grain : une bosse par cellule, un sillon entre deux
    d, _ = cKDTree(S).query(V, k=2)
    c = np.clip((d[:, 1] - d[:, 0]) / .0011, 0, 1)
    lisse = np.clip((np.linalg.norm(V - np.array(cornes)[None].repeat(len(V), 0)[:, 0], axis=1) - .030) / .02, 0, 1)
    V2 = V + N * ((c - .6) * .0011 * lisse * np.clip((V[:, 2] + .070) / .010, 0, 1))[:, None]
    K = melanger((.105, .086, .062), (.345, .290, .205), c * .8 + .2 * bruit(V, 40, 3))
    K = melanger(K, (.42, .36, .26), np.clip((-.0600 - V[:, 2]) / .005, 0, 1) * .8)
    for b_ in cornes:
        K = melanger(K, (.020, .016, .014), np.clip((.0030 - np.linalg.norm(V - b_ - [-.0014, 0, .0016], axis=1)) / .0010, 0, 1))
    objet('corps', V2, F, pe, K)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, 10), loc=(.004, 0, .004), ech=1.02)
    return .150


def borne():
    """Borne de pierre : un granit mangé de lichens, le chiffre gravé à demi effacé, l'herbe au pied."""
    r = np.random.default_rng(7)
    traits = [((-.026, .058), (-.013, .018)), ((-.013, .018), (.000, .058)), ((.012, .058), (.012, .018)), ((.026, .058), (.026, .018))]          # VII

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        b = 1 + .07 * np.clip(-z / .13, -1, 1)
        w, e = .052 * b, .034 * b
        h = .118 - np.where(np.abs(x) < .052, .052 - np.sqrt(np.clip(.052 ** 2 - x ** 2, 0, None)), .052)
        d = boite([np.abs(x) - w, np.abs(y) - e, z - h, -z - .125], .010)
        # gravure en creux, rebord sculpté
        g = np.min([np.linalg.norm(np.stack([x, z], -1) - np.array(a) - np.clip(((np.stack([x, z], -1) - np.array(a)) @ (np.array(c) - np.array(a))) / ((np.array(c) - np.array(a)) @ (np.array(c) - np.array(a))), 0, 1)[..., None] * (np.array(c) - np.array(a)), axis=-1) for a, c in traits], 0)
        prof = np.clip((.0040 - g) / .0040, 0, 1) * .0052 * (y < 0) * (.70 + .30 * np.sin(170 * z))
        prof = prof + np.clip((.0026 - np.abs(z + .004) + .0004) / .0026, 0, 1) * .0030 * (y < 0) * (np.abs(x) < .036)
        eclat = .010 * np.clip(bruit(P, 42, 5) - .52, 0, 1) * np.clip((np.maximum(np.abs(x) - w, np.abs(y) - e) + .020) / .02, 0, 1)
        return d + prof + eclat + .0019 * bruit(P, 60, 2) + .0011 * bruit(P, 190, 3) + .00055 * bruit(P, 520, 4)
    V, F = volume(champ, (-.066, -.046, -.128), (.066, .046, .124), .00125)
    g = np.min([np.linalg.norm(V[:, [0, 2]] - np.array(a) - np.clip(((V[:, [0, 2]] - np.array(a)) @ (np.array(c) - np.array(a))) / ((np.array(c) - np.array(a)) @ (np.array(c) - np.array(a))), 0, 1)[:, None] * (np.array(c) - np.array(a)), axis=1) for a, c in traits], 0)
    q = .5 + .5 * bruit(V, 30, 6)
    K = melanger((.235, .222, .200), (.400, .380, .345), q)
    grain = bruit(V, 430, 1)
    K = K * (1 + .30 * np.clip(grain, -1, 1) * (np.abs(grain) > .35))[:, None]
    K = K * (1 - .62 * np.clip((.0042 - g) / .0022, 0, 1) * (V[:, 1] < 0))[:, None]

    def lichen(e, g_, seuil, col, k=.9):
        nonlocal K
        n_ = bruit(V, e, g_) + .35 * bruit(V, e * 4, g_ + 1)
        K = melanger(K, np.array(col) * (.8 + .35 * (.5 + .5 * bruit(V, e * 9, g_ + 2)))[:, None], np.clip((n_ - seuil) / .10, 0, 1) * k * (.55 + .45 * np.clip((V[:, 2] + .06) / .10, 0, 1)))
    lichen(33, 21, .40, (.560, .565, .450))
    lichen(46, 33, .56, (.640, .350, .040))
    lichen(60, 44, .62, (.120, .125, .100))
    K = melanger(K, (.085, .085, .050), np.clip((-.060 + .012 * bruit(V, 60, 9) - V[:, 2]) / .05, 0, 1) * .75)
    ro = teinter(mat('granit', (.3, .3, .3), .88, var=0, bump=.5, scale=420))
    pierre_ = nouveaux(objet, 'borne', V, F, ro, K)
    pose(pierre_, rot=(-2, 5, 0), loc=(0, 0, .008))
    # la terre, la mousse, l'herbe
    te = teinter(mat('terre', (.1, .07, .05), .95, var=0, bump=1, scale=120))
    A = np.linspace(0, PI2, 160, endpoint=False)
    X = np.array([[(.080 * v * (1 + .05 * math.sin(3 * a) + .04 * math.sin(7 * a + 1)) * math.cos(a), .052 * v * (1 + .05 * math.sin(4 * a)) * math.sin(a), -.112 - .020 * v ** 5 + .004 * math.sin(9 * a + 5 * v) * v) for a in A] for v in np.linspace(.02, 1, 30)])
    o = grid('terre', X, te, close=True, sub=1)
    couleurs(o, melanger((.080, .056, .036), (.060, .085, .024), .5 + .7 * bruit(X.reshape(-1, 3), 50, 3)))
    for c, q, n in (((-.030, -.036, -.111), .030, 7000), ((.046, -.030, -.112), .025, 5200), ((.008, -.044, -.115), .021, 4200), ((-.066, -.014, -.114), .022, 4200)):
        mousse(r, np.array(c), q, n)
    ve = matiere_poil('herbe', .45, .6, .55)
    n = 1150
    a = np.where(r.random(n) < .75, r.uniform(math.pi * .95, PI2 * 1.02, n), r.uniform(0, math.pi, n))
    q = r.uniform(.62, 1.0, n) ** .7
    P = np.stack([.090 * q * np.cos(a), .060 * q * np.sin(a), np.full(n, -.116)], 1)
    G = norme(np.stack([np.cos(a), np.sin(a) * .6, 0 * a], 1) + r.normal(0, .5, (n, 3)))
    L = r.uniform(.020, .062, n) * (1 - .35 * (np.abs(P[:, 0]) < .040))
    poser_poil('herbe', P, np.tile([0, 0, 1.0], (n, 1)), G, L, melanger((.105, .150, .035), (.30, .29, .095), r.random(n) ** 2), ve, r, couche=.22, rayon=.00075, k=7, meche=.25, taille=.016, fouillis=.10, tombe=.22, courbe=.32)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, -14), loc=(0, 0, .004), ech=1.03)
    return .150


def geai():
    """Plume de geai : le bleu barré de noir et de blanc d'un côté, le noir fumé de l'autre."""
    def motif(v, s, r):
        if s < 0:                                                    # le vexille étroit, bleu barré
            q = (v * 17 + .35 * abs(s)) % 1
            bleu = melanger((.62, .80, .90), (.030, .235, .640), np.clip(q * 2.1, 0, 1))
            c = melanger(bleu, (.008, .012, .030), 1 / (1 + math.exp(-(q - .66) / .045)))
            c = melanger(c, (.62, .80, .90), np.clip((.05 - q) / .03, 0, 1) * .5)
            return melanger(c, (.050, .050, .055), np.clip((v - .90) / .06, 0, 1) * .8 + np.clip((.20 - v) / .06, 0, 1))
        c = melanger((.028, .027, .030), (.105, .098, .092), abs(s) ** 2)
        q = (v * 17) % 1
        return melanger(c, (.10, .28, .52), np.clip(.16 - abs(s), 0, 1) / .16 * (q < .6) * (.2 < v < .9))
    grande_plume(.225, .034, motif, courbe=-.20, n=430, gauche=.86, droite=1.12, graine=4, fentes=4, rh=.0019,
                 larg=lambda v: np.interp(v, [0, .10, .22, .45, .72, .90, .97, 1], [.15, .55, .86, 1, 1, .78, .48, .14]))
    pose(list(bpy.data.objects), rot=(-8, 34, 14), loc=(.004, 0, .004), ech=1.12)
    return .150


def cle():
    """Clé rouillée : un gros anneau trilobé, une tige à bagues, un panneton découpé."""
    lob = [(.0, .108), (-.027, .078), (.027, .078)]

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        d = 1e3 * np.ones(x.shape)
        for i, (a, b) in enumerate(lob):                             # l'anneau : trois lobes
            t = np.sqrt((np.hypot(x - a, y - b) - .0215) ** 2 + (z * 1.05) ** 2) - .0063
            d = t if i == 0 else fondre(d, t, .004)
        s = np.hypot(x, z)
        d = fondre(d, np.maximum(s - (.0082 - .0010 * np.sin(y * 24)), np.abs(y + .030) - .092), .006)
        for c, q, l in ((.052, .0150, .0050), (.042, .0118, .0036), (-.052, .0122, .0040), (-.118, .0112, .0045)):
            d = fondre(d, boite([s - q, np.abs(y - c) - l], .0025), .003)
        p = boite([np.abs(x - .026) - .022, np.abs(y + .087) - .0235, np.abs(z) - .0046], .0014)
        for a, b, w, h in ((.045, -.087, .012, .0036), (.030, -.0985, .0036, .0100), (.030, -.0740, .0036, .0080), (.0505, -.0675, .0080, .0042)):
            p = np.maximum(p, -boite([np.abs(x - a) - w, np.abs(y - b) - h, np.abs(z) - 1], .0008))
        d = fondre(d, p, .003)
        return d + .0010 * bruit(P, 60, 4) + .0007 * bruit(P, 190, 3) + .0016 * np.clip(bruit(P, 300, 6) - .42, 0, 1)
    V, F = volume(champ, (-.062, -.132, -.020), (.062, .142, .020), .00095)
    use = np.exp(-((np.hypot(V[:, 0], V[:, 1] - .108) - .0275) / .004) ** 2) * (.6 + .6 * bruit(V, 60, 8))
    C = rouille(V, 5, use)
    C = melanger(C, (.36, .135, .035), np.clip(bruit(V, 75, 14) - .25, 0, 1) * 1.2)
    a = nouveaux(objet, 'cle', V, F, fer_rouille(bosse=.6), C)
    pose(a, rot=(76, 0, 0))
    e = bpy.data.objects.new('incline', None)
    bpy.context.collection.objects.link(e)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not e:
            o.parent = e
    e.rotation_euler = (0, math.radians(-38), math.radians(8))
    e.location = (.002, 0, -.004)
    e.scale = (1.12,) * 3
    return .150


def herisson():
    """Hérisson : un dôme de piquants bruns à pointe crème, un museau clair, la truffe noire au bout."""
    r = np.random.default_rng(11)
    T = dict(face=(.36, .235, .135), clair=(.62, .47, .32), brun=(.120, .072, .044), dos=(.10, .065, .042))
    f = Champ()
    f.oeuf((0, .030, .000), (.074, .092, .062), k=.03, poil=.020, teinte='dos', sens=(0, 1, .1))
    f.oeuf((0, .020, -.030), (.066, .085, .036), k=.03, poil=.017, teinte='clair', sens=(0, .5, -.8))
    f.oeuf((0, -.068, -.012), (.041, .042, .036), k=.03, poil=.011, teinte='face', sens=(0, 1, .05))
    f.cone((0, -.080, -.017), (0, -.124, -.027), .0265, .0098, k=.022, poil=.0052, teinte='clair', sens=(0, 1, .12))
    f.paire('oeuf', (.021, -.088, -.024), (.017, .022, .016), k=.014, poil=.0085, teinte='clair', sens=(.35, .8, -.25))
    f.paire('oeuf', (.0370, -.058, .0150), (.0130, .0055, .0150), k=.004, poil=.0045, teinte='brun', sens=(.4, .1, 1))           # oreilles
    for x, y in ((.036, -.050), (.040, .070)):
        f.paire('cone', (x, y + .006, -.040), (x + .002, y - .006, -.0600), .0155, .0110, k=.014, poil=.0070, teinte='brun', sens=(0, -.2, -1))
        f.paire('oeuf', (x + .002, y - .016, -.0640), (.0095, .0150, .0060), k=.008, poil=.0040, teinte='brun', sens=(0, -1, -.1))
    yeux = [toucher(f, (s * .008, -.0900, -.0100), (s * .80, -.42, .55)) for s in (1, -1)]
    nez = np.array([0, -.1335, -.0270])

    def robe(P, N, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        o = np.clip((.011 - np.linalg.norm((P - [0, -.112, -.020]) * [1, .55, 1], axis=1)) / .006, 0, 1) * .55           # le masque brun du museau
        for e in yeux:
            o = np.maximum(o, np.clip((.013 - np.linalg.norm((np.abs(P) * [1, 0, 0] + P * [0, 1, 1]) - [e[0] if e[0] > 0 else -e[0], e[1], e[2]], axis=1)) / .007, 0, 1) * .7)
        return melanger(C, T['brun'], o)

    def ras(P, L):
        y, z = P[:, 1], P[:, 2]
        g = ~((y > -.050 - .30 * np.clip(z - .010, -.03, .03)) & (z > -.026 + .008 * bruit(P, 60, 2)))
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0085
            L = L * np.clip((d - .003) / .016, .3, 1)
        g &= np.linalg.norm(P - nez, axis=1) > .0095
        return g, L
    V, F = fourrure(f, T, r, robe, ras, n=(38000, 26000), rayon=(.00022, .00028), couche=(.80, .72), pas=.0026)
    # les piquants : quatre bagues de couleur, un peu de désordre, plus courts sur le front
    P, N = semis(V, F, 21000, r)
    N = f.normale(P)
    y, z = P[:, 1], P[:, 2]
    g = (y > -.056 - .30 * np.clip(z - .010, -.03, .03) + .004 * bruit(P, 90, 5)) & (z > -.030 + .008 * bruit(P, 60, 2))
    P, N = P[g], N[g]
    n = len(P)
    av = np.clip((P[:, 1] + .062) / .060, 0, 1)
    G = norme(np.stack([.25 * np.sign(P[:, 0]) * np.abs(P[:, 0]) / .07, np.full(n, 1.0), -.15 - .5 * np.clip(-P[:, 2] / .03, 0, 1)], 1))
    G = norme(G - N * (G * N).sum(1, keepdims=True))
    d = norme(N * .72 + G * .62 + r.normal(0, .20, (n, 3)))
    L = .0275 * (.50 + .50 * av) * r.uniform(.85, 1.12, n)
    t = np.linspace(0, 1, 7)
    X = np.stack([P - N * .002 + d * (L * q)[:, None] + G * (.0022 * q * q) for q in t], 1)
    X[..., 2] = np.maximum(X[..., 2], -.0695)
    c = bpy.data.hair_curves.new('piquants')
    c.add_curves([7] * n)
    c.attributes['position'].data.foreach_set('vector', X.astype(np.float32).ravel())
    ra = np.full((n, 1), .00062) * np.interp(t, [0, .2, .7, .92, 1], [.8, 1, .9, .45, .08])[None]
    c.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', ra.astype(np.float32).ravel())
    K = np.array([np.interp(t, [0, .32, .48, .72, .84, 1], [a, a, b, b, e, e]) for a, b, e in ((.60, .085, .78), (.47, .050, .62), (.30, .032, .40))]).T
    K = K[None] * r.uniform(.75, 1.15, (n, 1, 1))
    c.attributes.new('teinte', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([K, np.ones((n, 7, 1))], 2).astype(np.float32).ravel())
    c.materials.append(teinter(mat('piquant', (.5, .4, .3), .42, var=0)))
    lier(bpy.data.objects.new('piquants', c))
    no = mat('truffe', (.012, .009, .009), .22, bump=.5, scale=700, var=0)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .6
    q = Champ().oeuf(nez, (.0082, .0070, .0066), k=.003).oeuf(nez + [0, -.0040, .0014], (.0066, .0050, .0044), k=.003)
    q.paire('oeuf', (.0031, nez[1] - .0076, nez[2] + .0004), (.0015, .0020, .0014), k=.0012, creux=True)
    champ_objet('truffe', q, .0004, no)
    for e in yeux:
        oeil_noir(e, .0072)
    gr = mat('griffe', (.09, .07, .055), .4)
    for x, y in ((.036, -.050), (.040, .070)):
        for s in (1, -1):
            for k in (-1, 0, 1):
                a = np.array([s * (x + .002) + k * .0055, y - .028, -.0655])
                tube('griffe', [tuple(a), tuple(a + [0, -.005, -.0005]), tuple(a + [0, -.009, -.0030])], .0010, gr)
    n = 34                                                              # les moustaches
    P = np.array([[s * r.uniform(.0060, .0120), r.uniform(-.122, -.108), r.uniform(-.032, -.022)] for s in (1, -1) for _ in range(n // 2)])
    poser_poil('moustache', P, norme(P * [1, 0, 0]), np.tile([0, .5, -.2], (n, 1)), r.uniform(.016, .030, n), np.tile([.05, .035, .025], (n, 1)), matiere_poil('m', .4, .5, .9), r, couche=.4, rayon=.00014, k=6, meche=0, fouillis=.2, tombe=.12)
    pose(list(bpy.data.objects), rot=(0, 0, -48), loc=(-.004, 0, .006), ech=1.22)
    return .150


def boussole():
    """Boussole de marche : un boîtier de noyer, une bague de laiton, un cadran crème, une aiguille bleue et blanche sous le verre."""
    no = mat('noyer', (.130, .058, .026), .38, bump=.35, scale=60, var=.30)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .35
    N = no.node_tree.nodes                                             # le fil du bois : le bruit étiré dans un sens
    for x in N:
        if x.type == 'TEX_COORD':
            mp = N.new('ShaderNodeMapping')
            mp.inputs['Scale'].default_value = (.7, 9, 6)
            for l in list(x.outputs['Object'].links):
                s = l.to_socket
                no.node_tree.links.new(mp.outputs[0], s)
            no.node_tree.links.new(x.outputs['Object'], mp.inputs[0])
            break
    la = laiton()
    iv = mat('cadran', (.72, .64, .50), .65, bump=.12, scale=140, var=.08)
    en = mat('encre', (.020, .022, .030), .6, var=.05)
    bl = mat('bleui', (.020, .060, .220), .22, .9, var=.05)
    ac = mat('acier', (.62, .63, .64), .24, 1, var=.05)
    ga = mat('garance', (.40, .050, .025), .5, var=.05)
    cu = mat('cuir', (.170, .078, .034), .55, bump=.6, scale=60, var=.22)

    def tout():
        l, q = .098, .024
        c = [(sx * (l - q) + q * math.cos(a), sy * (l - q) + q * math.sin(a)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, math.pi / 2), (-1, -1, math.pi), (1, -1, 1.5 * math.pi)) for a in np.linspace(a0, a0 + math.pi / 2, 14)]
        plaque(c, .036, no, [cercle(.0820, 96)], z=-.004, l=.0030)
        plaque(c, .006, no, z=-.0235, l=.0022)
        lathe([(.0795, .004), (.0795, .0150), (.0815, .0185), (.0860, .0190), (.0885, .0172), (.0890, .0140)], la, sub=2)
        disque(.0800, -.002, iv)
        for i in range(120):
            a = i / 120 * PI2
            w, t = ((.0088, .0010) if i % 10 == 0 else (.0062, .0007) if i % 5 == 0 else (.0040, .00045))
            R = .0745 - w / 2
            cs, s = math.cos(a), math.sin(a)
            mesh('g', [(R * cs + x * cs - y * s, R * s + x * s + y * cs, -.0012) for x, y in ((-w / 2, -t), (w / 2, -t), (w / 2, t), (-w / 2, t))], [(0, 1, 2, 3)], en, smooth=False)
        for q_, e in ((.0750, .0005), (.0480, .0005), (.0465, .0003)):
            tube('c', [(q_ * math.cos(t), q_ * math.sin(t), -.0012) for t in np.linspace(0, PI2, 80)], e, en, True)
        for i in range(16):                                             # rose à seize pointes, à plat
            a = i * math.pi / 8 + math.pi / 2
            L, w = ((.0455, .0098) if i % 4 == 0 else (.0360, .0080) if i % 2 == 0 else (.0270, .0050))
            z = -.0010 + (.0006 if i % 4 == 0 else .0003 if i % 2 == 0 else 0)
            u, v = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
            for s, m in ((1, en), (-1, ga if i % 4 == 0 else iv)):
                mesh('r', [(0, 0, z), tuple(u * w * 1.1 + v * s * w * .62 + [0, 0, z]), tuple(u * L + [0, 0, z])], [(0, 1, 2)], m, smooth=False)
        for s, m in ((1, bl), (-1, ac)):                                 # l'aiguille, losange à arête
            b = nouveaux(mesh, 'ai', [(-.0064, 0, .0085), (0, s * .064, .0085), (.0064, 0, .0085), (0, 0, .0125)], [(0, 1, 3), (1, 2, 3)], m, smooth=False)
            pose(b, rot=(0, 0, -24))
        lathe([(.0002, .0155), (.0042, .0145), (.0058, .011), (.0058, .008)], la, n=32)
        for x in (-1, 1):
            for y in (-1, 1):
                bouler((x * .0835, y * .0835, .0150), .0046, la, (1, 1, .45), 20)
        # la dragonne de cuir
        for d in (0, .0085):
            P = smooth([(-.079 + d, .092, -.004), (-.086 + d, .120, .002), (-.060 + d * .4, .150 - d * .8, .008), (-.018, .158 - d, .006), (.010 - d, .146 - d * .3, .000), (.004 - d * .7, .122 + d * .4, -.004), (-.030, .108 + d * .5, -.005), (-.076, .098 + d * .3, -.004)], 90)
            tube('cu', P.tolist(), .0032, cu)
        lathe([(.0062, -.006), (.0070, -.003), (.0062, .006)], la, n=32).location = (-.084, .100, -.002)
        # le verre, à peine visible : un reflet
        v = verre_mince('verre', (.96, .98, 1), .8)
        lathe([(.0002, .0168), (.040, .0163), (.066, .0145), (.0800, .0115)], v, sub=2)
    pose(nouveaux(tout), rot=(52, 0, 0), loc=(0, 0, -.010), ech=1.05)
    e = bpy.data.objects.new('incline', None)
    bpy.context.collection.objects.link(e)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not e:
            o.parent = e
    e.rotation_euler = (0, math.radians(12), math.radians(16))
    return .155


TOUT = (coquelicot, gland, escargot, borne, geai, cle, herisson, boussole)
