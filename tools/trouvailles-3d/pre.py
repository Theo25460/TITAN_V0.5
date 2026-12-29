"""La page « Le pré » : trèfle, sauterelle, marguerite, bille, sifflet, pissenlit, cerf-volant, lièvre, coupe. Le ballon est dans trouvailles.py."""
from outils import *


def trefle():
    """Trèfle à quatre feuilles : quatre folioles en cœur, leur croissant clair, une tige souple, un trèfle ordinaire derrière."""
    ve = translucide('foliole', .48, .30, bosse=.10, echelle=300, brillant=.12)
    ti = mat('tige', (.150, .235, .050), .5, var=.15, bump=.2, scale=200)

    def foliole(c, d, n, l, g):
        d = norme(np.array(d, float))
        n = norme(np.array(n, float) - d * (np.array(n, float) @ d))
        b = np.cross(n, d)
        tm = .90
        th = np.linspace(-tm, tm, 61)
        v = np.linspace(0, 1, 44)[:, None]
        t = np.abs(th) / tm
        R = l * (1 - .56 * t ** 3.6) * (1 - .23 * np.exp(-(th / .15) ** 2)) * (1 + .012 * np.sin(th * 19 + g))
        x, y = v * R * np.cos(th), v * R * np.sin(th) * 1.02
        q = v * 15 - np.abs(th) * 5.2                                     # nervures fines, en chevron
        k = np.exp(-(np.abs(q - np.round(q)) / .13) ** 2) * (np.abs(th) > .03)
        mid = np.exp(-(y / .0011) ** 2)
        z = .30 * np.abs(y) - 1.1 * y ** 2 / l * .5 - .10 * x ** 2 / l * 1.8 - .0007 * np.maximum(k, mid) + .0020 * np.sin(v * 9 + g) * np.abs(np.sin(th))
        X = np.array(c) + d * x[..., None] + b * y[..., None] + n * z[..., None]
        o = grid('foliole', X, ve, sub=1)
        B = .5 + .5 * bruit(X.reshape(-1, 3), 60, g)
        C = np.array([.050, .165, .022]) * (.75 + .5 * B)[:, None]
        cr = np.exp(-((v - (.60 - .20 * t ** 1.3)) / .055) ** 2) * (t < .93)           # le croissant
        cr = np.broadcast_to(cr, x.shape).reshape(-1)
        C = melanger(C, (.40, .56, .27), cr * .72)
        C = melanger(C, (.26, .42, .12), np.maximum(k * .22, mid * .55).reshape(-1))
        couleurs(o, C)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0008

    def fait(c, l, n, a0, nb, g):
        n = norme(np.array(n, float))
        e = norme(np.cross(n, [0, 1.0, .2]))
        h = np.cross(n, e)
        for i in range(nb):
            a = a0 + PI2 * i / nb + .06 * math.sin(3 * i + g)
            foliole(np.array(c) + (e * math.cos(a) + h * math.sin(a)) * .003, e * math.cos(a) + h * math.sin(a) + n * .16, n, l * (1 + .05 * math.sin(2 * i + g)), g + i)
        bouler(c, .0042, ti, (1, 1, .8), 20)
    fait((0, -.020, .034), .098, (.02, -1, .40), .80, 4, 3)
    tige([(0, -.018, .034), (.004, .010, -.030), (.020, .008, -.100), (.012, .004, -.158)], .0034, ti)
    fait((.086, .052, -.072), .050, (.25, -1, .55), .45, 3, 11)
    tige([(.086, .054, -.072), (.080, .052, -.110), (.050, .030, -.140), (.014, .008, -.156)], .0024, ti)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, -6, 0), loc=(-.010, 0, .006), ech=1.05)
    return .150


def marguerite():
    """Marguerite : deux rangs de ligules blanches et leurs sillons, un cœur de fleurons en spirale, un bouton encore fermé."""
    r = np.random.default_rng(3)
    bl = translucide('ligule', .55, .30, bosse=.06, echelle=260)
    ve = translucide('feuille', .5, .22, brillant=.10)
    ti = mat('tige', (.135, .215, .055), .55, var=.18, bump=.3, scale=180)
    ja = teinter(mat('fleuron', (.8, .5, .05), .6, var=0, sss=.12))

    def fleur(c, n, R, nb, ouvert=1.0, g=0):
        n = norme(np.array(n, float))
        e = norme(np.cross(n, [.1, .2, 1.0]))
        h = np.cross(n, e)
        for rang in (0, 1):
            for i in range(nb):
                a = PI2 * (i + .5 * rang) / nb + r.normal(0, .035)
                d = e * math.cos(a) + h * math.sin(a)
                l = R * (.76 - .03 * rang) * r.uniform(.93, 1.05)
                feuille(np.array(c) + d * R * .20 - n * (.002 + .0030 * rang), d * ouvert + n * (.10 - .16 * rang + r.normal(0, .06) + (1 - ouvert) * 1.6), n + d * .02, l, [.055, .105, .128, .138, .138, .118, .075, .022], bl,
                        (.86, .855, .83), veine=(.70, .705, .67), nerfs=0, creux=-.30, courbe=r.uniform(.12, .55), ondule=.010, vrille=r.normal(0, .22), graine=int(r.integers(99)), nu=13, nv=34, ep=.0006, relief=.0005, part=1.6)
        # le cœur : une spirale de fleurons, les plus jeunes au centre
        N = 420
        i = np.arange(N)
        q = np.sqrt((i + .5) / N)
        a = i * 2.39996
        D = q * R * .265
        P = np.array(c) + e * (D * np.cos(a))[:, None] + h * (D * np.sin(a))[:, None] + n * (R * (.075 + .055 * np.cos(q * 1.5) - .040 * np.exp(-(q / .28) ** 2)))[:, None]
        bouler(np.array(c) + n * R * .035, R * .255, ja, (1, 1, 1), 40)
        o = bpy.context.object
        o.scale = (1, 1, .36)
        o.rotation_euler = Vector(n).to_track_quat('Z', 'Y').to_euler()
        couleurs(o, np.tile([.46, .24, .015], (len(o.data.vertices), 1)))
        f = Champ()
        V, F, C = [], [], []
        s = np.array([[math.cos(x) * k, math.sin(x) * k, z] for z, k in ((-.8, .9), (.2, 1.0), (.95, .72), (1.28, .04)) for x in np.linspace(0, PI2, 7, endpoint=False)])
        for j in range(N):
            t = R * (.0148 if q[j] > .35 else .0112) * r.uniform(.9, 1.1)
            nn = norme(n + (P[j] - np.array(c) - n * ((P[j] - np.array(c)) @ n)) / R * 1.4)
            ee = norme(np.cross(nn, [.3, .1, 1.0]))
            hh = np.cross(nn, ee)
            o0 = len(V) * 28
            V.append(P[j] + (ee * s[:, :1] + hh * s[:, 1:2] + nn * s[:, 2:] * 1.25) * t)
            F += [(o0 + a_ * 7 + b_, o0 + a_ * 7 + (b_ + 1) % 7, o0 + (a_ + 1) * 7 + (b_ + 1) % 7, o0 + (a_ + 1) * 7 + b_) for a_ in range(3) for b_ in range(7)]
            co = np.array([.80, .47, .020]) if q[j] > .40 else np.array([.60, .46, .030])
            C += [co * k * r.uniform(.9, 1.1) for k in (.45, .8, 1.05, 1.2) for _ in range(7)]
        objet('fleurons', np.concatenate(V), F, ja, np.array(C))
    fleur((-.016, -.024, .056), (-.06, -1, .52), .092, 17)
    tige([(-.016, -.010, .050), (-.010, .010, .000), (.004, .008, -.080), (-.004, 0, -.160)], .0038, ti)
    # le bouton : des bractées vertes serrées, un peu de blanc qui dépasse
    b = np.array([.082, .012, .000])
    f = Champ().oeuf(b, (.0170, .0170, .0145), k=.004)
    champ_objet('bouton', f, .0014, ja, lambda V, N: melanger(np.tile([.80, .80, .74], (len(V), 1)), (.150, .240, .060), np.clip((b[2] + .0065 + .0022 * np.sin(np.arctan2(V[:, 1] - b[1], V[:, 0] - b[0]) * 13) - V[:, 2]) / .0012 + .5, 0, 1)))
    for i in range(13):
        a = PI2 * i / 13
        d = np.array([math.cos(a), math.sin(a), 0])
        feuille(b + d * .0120 - [0, 0, .010], d * .55 + [0, 0, 1], d, .024, [.13, .19, .17, .11, .02], ve, (.105, .185, .040), nerfs=0, creux=.2, courbe=-.5, graine=i, nu=9, nv=16, ep=.0006, relief=.0002)
    tige([tuple(b - [0, 0, .012]), (.080, .012, -.050), (.050, .010, -.104), (.000, .004, -.140)], .0028, ti)
    lobes = lambda v: .15 * np.sin(np.pi * np.clip(v, 0, 1) ** .62) ** .8 * (1 + .30 * np.sign(np.sin(v * 44)) * np.abs(np.sin(v * 44)) ** .6) + .012
    feuille((-.004, .004, -.150), (-.80, -.20, .55), (-.2, -1, .6), .112, lobes, ve, (.060, .125, .026), nerfs=7, courbe=.75, graine=4, nv=120)
    feuille((.000, .004, -.150), (.72, -.35, .30), (.2, -1, .8), .080, lobes, ve, (.070, .140, .030), nerfs=6, courbe=.60, graine=7, nv=120)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.012, 0, .010), ech=1.05)
    return .150


def bille():
    """Bille de verre : une torsade de trois couleurs prise dans la masse, quelques bulles ; une petite bille ambrée à côté."""
    r = np.random.default_rng(8)

    def verre(nom, teinte, dens):
        m = mat(nom, teinte, .0, var=0)
        b = m.node_tree.nodes['Principled BSDF']
        for l in list(b.inputs['Base Color'].links):
            m.node_tree.links.remove(l)
        b.inputs['Base Color'].default_value = (*teinte, 1)
        b.inputs['Transmission Weight'].default_value = 1
        b.inputs['IOR'].default_value = 1.46
        return m
    em = teinter(mat('email', (.5, .5, .5), .35, var=0))

    def une(c, R, vt, rubans, axe, tours, dense):
        ax = norme(np.array(axe, float))
        e = norme(np.cross(ax, [0, 1.0, .1]))
        h = np.cross(ax, e)
        bouler(c, R, verre('verre', vt, dense), seg=128)
        for a0, col, lar, ray in rubans:
            nu, nv = 15, 120
            X, C = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 3))
            for i, v in enumerate(np.linspace(-1, 1, nv)):
                w = lar * math.sqrt(max(0, 1 - (v / 1.0) ** 2)) ** 1.2 + .0004
                q = ray * math.sqrt(max(0, 1 - (v / 1.02) ** 2)) ** .7
                for j, u in enumerate(np.linspace(-1, 1, nu)):
                    a = a0 + v * math.pi * tours + u * w / max(q, .004) * .8
                    p = q * (1 - .12 * u * u)
                    X[i, j] = np.array(c) + ax * v * R * .80 + (e * math.cos(a) + h * math.sin(a)) * p
                    C[i, j] = np.array(col) * (1.0 - .25 * abs(u)) * (1 + .12 * math.sin(u * 14 + i * .05))
            o = grid('ruban', X, em, sub=1)
            couleurs(o, C.reshape(-1, 3))
            o.modifiers.new('t', 'SOLIDIFY').thickness = .0024
        n = 26
        bu = verre('bulle', (1, 1, 1), 0)
        bu.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = .70
        for _ in range(n):
            p = norme(r.normal(0, 1, 3)) * R * r.uniform(.45, .90)
            bouler(np.array(c) + p, R * r.uniform(.008, .020), bu, seg=16)
    une((-.018, 0, .012), .108, (.90, .975, .97), [(0, (.80, .150, .012), .036, .030), (1.55, (.86, .80, .60), .020, .030), (3.1, (.010, .115, .42), .036, .030), (4.7, (.86, .80, .60), .020, .030)], (.50, -.15, 1), 1.25, .2)
    une((.098, -.072, -.062), .046, (.99, .86, .60), [(.6, (.86, .80, .62), .015, .013), (3.7, (.30, .060, .010), .015, .013)], (-.7, .1, 1), 1.1, .2)
    # une feuille claire derrière, vue seulement au travers du verre
    panneau((-.05, .42, -.13), (0, 0, 0), .62, .62, (1, .95, .86), .95)
    panneau((-.06, .40, -.12), (0, 0, 0), .26, .26, (1, .97, .90), .75)
    studio()
    return .150


def sifflet():
    """Sifflet de laiton : la chambre ronde, sa petite bille de liège derrière la fente, l'anneau et son cordon."""
    m = teinter(mat('laiton', (.5, .5, .5), .26, 1, var=0, bump=.16, scale=46))
    li = mat('liege', (.46, .27, .12), .9, bump=.9, scale=230, var=.25)

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        q = np.hypot(x - .036, z + .020)
        ch = np.maximum(q - .058, np.abs(y) - .0320 - .0050 * np.clip(1 - (q / .046) ** 2, 0, 1) - .0016 * np.exp(-((q - .0535) / .0022) ** 2))
        h = np.interp(x, [-.135, -.115, .0, .03], [.0092, .0125, .0175, .0200])
        be = boite([x - .036, -x - .134, z - .0375, (.0375 - 2 * h) - z, np.abs(y) - np.interp(x, [-.13, -.05, .02], [.0240, .0290, .0320])], .0030)
        d = fondre(ch, be, .003)
        # l'intérieur : la chambre et le canal
        vi = np.maximum(np.hypot(x - .036, z + .020) - .0540, np.abs(y) - .0285)
        ca = boite([x - .034, -x - .150, z - .0345, .0345 - 1.35 * h - z, np.abs(y) - .0215], .001)
        d = np.maximum(d, -np.minimum(vi, ca))
        # la fente, taillée en biais sur le dessus
        fe = np.maximum.reduce([-(x - (-.012 + (.0375 - z) * .10)), x - (.0245 - (.0375 - z) * .95), -(z - .0050), np.abs(y) - .0245])
        return np.maximum(d, -fe)
    V, F = volume(champ, (-.142, -.041, -.082), (.098, .041, .042), .00085)
    q = .5 + .5 * bruit(V, 30, 3)
    C = melanger((.52, .315, .095), (.78, .52, .19), q)
    C = melanger(C, (.24, .125, .045), np.clip((bruit(V, 22, 8) - .30) * 1.6, 0, .60))                    # il a bruni où la main ne va pas
    dedans = np.hypot(V[:, 0] - .036, V[:, 2] + .020) < .0546
    C = np.where((dedans & (np.abs(V[:, 1]) < .0290))[:, None], C * .30, C)
    objet('sifflet', V, F, m, C)
    bouler((.018, -.003, .004), .0175, li, seg=40)
    fe = mat('anneau', (.56, .36, .13), .28, 1, var=.1)
    tube('patte', smooth([(.090, 0, -.004), (.102, 0, .001), (.106, 0, -.008), (.100, 0, -.018), (.090, 0, -.020)], 30).tolist(), .0034, fe)
    tube('anneau', [(.114 + .015 * math.cos(t), .015 * math.sin(t) * .55, -.012 + .015 * math.sin(t)) for t in np.linspace(0, PI2, 40, endpoint=False)], .0019, fe, cyc=True)
    c1, c2 = mat('cordon', (.030, .105, .130), .8, sheen=.4, bump=.8, scale=500, var=.2), mat('clair', (.62, .52, .34), .8, sheen=.4, bump=.8, scale=500, var=.2)
    Q = smooth([(.122, -.004, -.018), (.140, -.010, -.050), (.104, -.026, -.094), (.020, -.040, -.104), (-.060, -.040, -.088), (-.108, -.034, -.092), (-.128, -.020, -.118)], 400)
    t = norme(np.gradient(Q, axis=0))
    n1 = norme(np.cross(t, [0, 1.0, .2]))
    n2 = np.cross(t, n1)
    for i in range(4):
        a = np.linspace(0, 60, 400) + i * math.pi / 2
        tube('brin', (Q + (n1 * np.cos(a)[:, None] + n2 * np.sin(a)[:, None]) * .0025).tolist(), .0027, c2 if i == 0 else c1)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(4, -14, 24), loc=(-.002, 0, .022), ech=1.02)
    studio()
    return .150


def pissenlit():
    """Pissenlit monté en graines : chaque akène a sa tige et son parapluie de soie ; trois sont déjà parties."""
    r = np.random.default_rng(6)
    ti = mat('tige', (.260, .285, .110), .5, var=.2, bump=.2, scale=160, sss=.1)
    ve = translucide('feuille', .48, .2, brillant=.12)
    co = np.array([-.004, 0, .052])
    R = .074
    bouler(co, .0125, mat('receptacle', (.52, .50, .33), .7, bump=.8, scale=700, var=.2), (1, 1, .9), 32)
    n = 210
    i = np.arange(n) + .5
    ph, th = np.arccos(1 - 2 * i / n), np.pi * (1 + 5 ** .5) * i
    D = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], 1) + r.normal(0, .035, (n, 3))
    D = norme(D)
    # un souffle est passé : il en manque en haut à droite
    vide = norme(np.array([.80, -.35, .62]))
    garde = ((D @ vide) < .80 + r.normal(0, .05, n)) & (D[:, 2] > -.93)
    D = D[garde]
    base, dirs = co + D * .0118, D
    loin = [((.098, -.030, .110), (.55, -.2, .80)), ((.124, -.050, .052), (.86, -.2, .42)), ((.066, -.020, .150), (.35, -.1, .93))]
    base = np.concatenate([base, [np.array(p) for p, _ in loin]])
    dirs = np.concatenate([dirs, [norme(np.array(d, float)) for _, d in loin]])
    soie, gr = matiere_poil('soie', .35, .5, .9), mat('akene', (.19, .115, .050), .7, bump=.5, scale=600)
    P, Dd, L, Cc, tr = [], [], [], [], []
    for b, d in zip(base, dirs):
        l = (R - .0118 - .020) * r.uniform(.95, 1.05)
        o = segment
        tube('akene', [tuple(b), tuple(b + d * .0040), tuple(b + d * .0085)], .00105, gr)
        tr.append((b + d * .008, b + d * (.008 + l)))
        e = norme(np.cross(d, [.2, .3, 1.0]))
        h = np.cross(d, e)
        k = 46
        a = np.linspace(0, PI2, k, endpoint=False) + r.normal(0, .05, k)
        P.append(np.tile(b + d * (.008 + l), (k, 1)))
        Dd.append(norme((e * np.cos(a)[:, None] + h * np.sin(a)[:, None]) + d * (.36 + r.normal(0, .07, k))[:, None]))
        L.append(np.full(k, .0190) * r.uniform(.88, 1.06, k))
    P, Dd, L = np.concatenate(P), np.concatenate(Dd), np.concatenate(L)
    poser_poil('aigrette', P, Dd, Dd, L, np.tile([.90, .885, .84], (len(P), 1)), soie, r, couche=0, rayon=.00026, k=4, meche=0, fouillis=.03, tombe=0, courbe=0)
    A, B = np.array([t[0] for t in tr]), np.array([t[1] for t in tr])
    l = np.linalg.norm(B - A, axis=1)
    poser_poil('pied', A, (B - A) / l[:, None], (B - A) / l[:, None], l * 1.05, np.tile([.62, .56, .42], (len(A), 1)), soie, r, couche=0, rayon=.00036, k=3, meche=0, fouillis=0, tombe=0, courbe=0)
    for a in np.linspace(0, PI2, 14, endpoint=False):                   # les bractées rabattues
        d = np.array([math.cos(a), math.sin(a), 0])
        feuille(co - [0, 0, .0105] + d * .004, d * .8 + [0, 0, -.5], d * .4 + [0, 0, 1.0], .020, [.16, .15, .10, .02], ve, (.17, .235, .065), nerfs=0, courbe=.7, graine=int(a * 9), nu=7, nv=12, relief=.0002)
    tige([tuple(co - [0, 0, .010]), (-.006, .004, 0), (.006, .006, -.080), (-.002, 0, -.152)], .0042, ti)
    dents = lambda v: (.055 + .125 * np.clip(v, 0, 1) ** .8) * (.40 + .60 * (1 - np.mod(v * 6.2 + .15, 1)) ** .8) * np.clip((1 - v) / .10, 0, 1) ** .6
    feuille((-.004, .002, -.150), (-.92, -.25, .36), (-.1, -1, .8), .120, dents, ve, (.065, .145, .028), nerfs=6, courbe=.55, creux=.10, graine=5, nv=150, incl=-.3)
    feuille((.000, .002, -.150), (.90, -.35, .22), (.1, -1, .8), .104, dents, ve, (.075, .160, .032), nerfs=6, courbe=.45, creux=.10, graine=9, nv=150, incl=-.3)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.014, 0, .004), ech=1.02)
    return .152


def cerf_volant():
    """Cerf-volant de toile : quatre panneaux cousus, deux baguettes, une queue de rubans et sa ficelle."""
    r = np.random.default_rng(2)
    to = translucide('toile', .72, .28, bosse=None)
    bo = mat('baguette', (.42, .27, .12), .55, bump=.6, scale=90, var=.3)
    fi = mat('ficelle', (.55, .44, .27), .85, sheen=.3, bump=.6, scale=500)
    H, B, W = np.array([0, 0, .125]), np.array([0, 0, -.120]), .088
    zc = .040
    G, D = np.array([-W, .010, zc]), np.array([W, .010, zc])
    C0 = np.array([0, -.022, zc])
    cols = {('G', 'H'): (.012, .125, .165), ('D', 'H'): (.72, .400, .050), ('G', 'B'): (.80, .70, .48), ('D', 'B'): (.012, .125, .165)}

    def pan(coin, bout, col, g):
        n = 40
        X, C = np.zeros((n, n, 3)), np.zeros((n, n, 3))
        for i, a in enumerate(np.linspace(0, 1, n)):                     # du croisillon vers la pointe
            for j, b in enumerate(np.linspace(0, 1, n)):                  # de l'arête centrale vers le bord
                p = C0 * (1 - a) + bout * a + [0, 0, 0]
                q = coin * (1 - a) + bout * a
                x = p * (1 - b) + q * b
                ventre = math.sin(math.pi * b) * (1 - a) ** .8 * (.35 + .65 * math.sin(math.pi * min(1, a + .25)))
                x = x + np.array([0, .016, 0]) * ventre + np.array([0, .0011, 0]) * bruit(x[None] * [1, 0, 1], 60, g)[0]
                X[i, j] = x
        o = grid('pan', X, to, sub=1)
        P = X.reshape(-1, 3)
        t = np.sin(P[:, 0] * 1500) * np.sin(P[:, 2] * 1500)
        us = .5 + .5 * bruit(P, 34, g)
        C = np.array(col) * (.82 + .30 * us + .07 * t)[:, None]
        a, b = (x.reshape(-1) for x in np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n), indexing='ij'))
        larg = np.linalg.norm(coin - C0) * (1 - a)
        ourlet = np.minimum(b * larg, (1 - b) * larg)
        C = C * (1 - .30 * np.exp(-((ourlet - .0052) / .0010) ** 2))[:, None]            # la couture
        couleurs(o, C)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0007
    pan(G, H, cols['G', 'H'], 1)
    pan(D, H, cols['D', 'H'], 2)
    pan(G, B, cols['G', 'B'], 3)
    pan(D, B, cols['D', 'B'], 4)
    tube('mat', [tuple(H + [0, .001, .006]), (0, .001, .08), tuple(C0 + [0, .006, 0]), (0, .001, -.05), tuple(B + [0, .001, -.006])], .0026, bo)
    tube('vergue', [tuple(G + [-.006, .001, 0]), (-.05, -.004, zc), tuple(C0 + [0, .009, 0]), (.05, -.004, zc), tuple(D + [.006, .001, 0])], .0024, bo)
    tube('bord', [tuple(p) for a, b in ((H, G), (G, B), (B, D), (D, H)) for p in np.linspace(a, b, 9)[:-1]] + [tuple(H)], .0010, fi)
    for k in range(9):                                                   # la ligature du croisillon
        a = k * .7
        tube('lien', [tuple(C0 + [.0052 * math.cos(t + a), -.0030 + .0070 * math.sin(t) * .4, .0052 * math.sin(t + a)]) for t in np.linspace(0, PI2, 14)], .00055, fi)
    # la queue et ses nœuds
    Q = smooth([tuple(B + [0, 0, -.004]), (.012, -.008, -.146), (.052, -.016, -.158), (.088, -.020, -.138), (.106, -.022, -.100), (.134, -.024, -.086), (.156, -.024, -.110)], 200)
    tube('queue', Q.tolist(), .0011, fi)
    pal = [(.72, .400, .050), (.012, .125, .165), (.80, .70, .48)]
    for k, i in enumerate((34, 66, 98, 130, 162, 192)):
        t = norme(Q[min(i + 1, 199)] - Q[i - 1])
        c = norme(np.cross(t, [0, 1.0, 0]))
        for s in (1, -1):
            feuille(Q[i] - c * s * .0005, c * s + t * r.normal(0, .18), [0, -1, .15 * s], .0215, [.05, .16, .27, .34, .36], to, pal[k % 3], veine=np.array(pal[k % 3]) * .7, nerfs=0, creux=-.5, courbe=.2, ondule=.05, graine=k, nu=11, nv=16, ep=.0006, relief=.0005)
        bouler(Q[i], .0028, fi, seg=16)
    tube('fil', smooth([tuple(C0 + [0, -.004, 0]), (-.020, -.060, -.010), (-.070, -.080, -.070), (-.110, -.080, -.140)], 60).tolist(), .0007, fi)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, -4, 20), loc=(-.032, 0, .010), ech=.98)
    return .152


def coupe():
    """Coupe de laiton argenté : une bosse sur le flanc, deux anses, un cartouche dont le nom s'est effacé, un socle de noyer."""
    m = teinter(mat('argent', (.5, .5, .5), .22, 1, var=0, bump=.08, scale=30))
    no = teinter(mat('noyer', (.2, .1, .05), .38, var=0, bump=.15, scale=90))
    prof = [(.0010, -.066), (.0300, -.068), (.0365, -.0655), (.0370, -.0610), (.0300, -.0560), (.0150, -.0500), (.0085, -.0400), (.0080, -.0300), (.0135, -.0240), (.0135, -.0200), (.0085, -.0150), (.0120, -.0060), (.0300, .0060), (.0480, .0220), (.0580, .0440), (.0620, .0740), (.0645, .1000), (.0690, .1180), (.0705, .1210), (.0690, .1220), (.0660, .1190), (.0610, .1000), (.0580, .0740), (.0540, .0460), (.0430, .0260), (.0010, .0100)]
    P = smooth([(a, 0, b) for a, b in prof], 220)
    n = 200
    T = np.linspace(0, PI2, n, endpoint=False)
    X = np.array([[(p[0] * math.cos(t), p[0] * math.sin(t), p[2]) for t in T] for p in P])
    V = X.reshape(-1, 3)
    ext = np.clip(np.hypot(V[:, 0], V[:, 1]) / .05, 0, 1)
    for c, q, h in (((.040, -.046, .072), .032, .0150), ((-.056, -.030, .100), .017, .0055), ((.012, -.064, .036), .014, .0035)):       # les bosses
        d = np.linalg.norm(V - c, axis=1)
        k = np.exp(-(d / q) ** 2 * 1.6)
        V = V - norme(np.array(c) * [1, 1, 0]) * (h * k * ext)[:, None] + norme(V * [1, 1, 0]) * (.0016 * np.exp(-((d - q * 1.05) / (.25 * q)) ** 2) * ext)[:, None]
    V = V + norme(V * [1, 1, 0]) * (.0005 * bruit(V, 60, 4))[:, None]
    X = V.reshape(X.shape)
    o = grid('coupe', X, m, close=True)
    q = .5 + .5 * bruit(V, 30, 3)
    C = melanger((.50, .43, .33), (.80, .745, .64), np.clip(q * 1.3, 0, 1))
    creux = np.exp(-((V[:, 2] + .022) / .010) ** 2) + np.exp(-((V[:, 2] + .058) / .006) ** 2) + np.exp(-((V[:, 2] - .010) / .008) ** 2)
    C = melanger(C, (.16, .105, .060), np.clip(creux * .55 + .55 * np.clip(bruit(V, 55, 9) - .25, 0, 1), 0, .85))             # le noir de l'argent dans les creux
    inte = (np.arange(len(P)) > 150).repeat(n)
    C = np.where(inte[:, None], C * [.62, .52, .36], C)
    couleurs(o, C)
    ar = mat('anse', (.62, .55, .44), .24, 1, bump=.1, scale=50, var=.25)
    for s in (1, -1):
        A = smooth([(s * .0600, 0, .1000), (s * .0760, 0, .1120), (s * .0980, 0, .1060), (s * .1040, 0, .0820), (s * .0920, 0, .0560), (s * .0740, 0, .0400), (s * .0600, 0, .0360), (s * .0520, 0, .0300)], 70)
        t = norme(np.gradient(A, axis=0))
        nn = np.cross(t, [0, 1.0, 0])
        ep = np.interp(np.linspace(0, 1, 70), [0, .3, .7, 1], [.0040, .0052, .0046, .0036])
        g = grid('anse', np.array([[A[i] + nn[i] * math.cos(a) * ep[i] * .75 + np.array([0, 1.0, 0]) * math.sin(a) * ep[i] * 1.35 for a in np.linspace(0, PI2, 18, endpoint=False)] for i in range(70)]), ar, close=True, sub=1)
        bouler((s * .0830, 0, .1165), .0058, ar, (1, 1, 1), 24)
    # le socle
    b = [(.001, -.128), (.0540, -.128), (.0560, -.1255), (.0560, -.1120), (.0530, -.1085), (.0480, -.1060), (.0470, -.0800), (.0450, -.0700), (.0400, -.0675), (.001, -.0670)]
    o = lathe(b, no, 128, 2) or bpy.context.object
    o = [x for x in bpy.data.objects if x.type == 'MESH' and x.data.materials and x.data.materials[0] == no][0]
    V = sommets(o)
    ve = np.sin(V[:, 2] * 420 + 6 * bruit(V * [1, 1, .25], 22, 3) + V[:, 0] * 60)
    couleurs(o, melanger((.085, .036, .016), (.215, .100, .044), .5 + .5 * ve) * (1 + .10 * bruit(V, 260, 2))[:, None])
    # le cartouche : une plaque cintrée, deux clous, une gravure presque partie
    la = teinter(mat('cartouche', (.5, .4, .2), .32, 1, var=0, bump=.2, scale=120))
    U, W = np.meshgrid(np.linspace(-.62, .62, 120), np.linspace(-.0095, .0095, 40))
    Y = np.stack([.0482 * np.sin(U), -.0482 * np.cos(U), -.0925 + W], -1)
    o = grid('plaque', Y, la)
    p = Y.reshape(-1, 3)
    u, w = U.reshape(-1), W.reshape(-1)
    trait = np.zeros(len(u))
    for y0, l, g in ((.0030, .44, 3), (-.0035, .34, 7)):
        e = y0 + .0014 * np.sin(u * 95 + g) * np.sin(u * 37 + g)
        trait += np.exp(-((w - e) / .00055) ** 2) * (np.abs(u) < l) * np.clip(.30 + .75 * bruit(p, 90, g), 0, 1)
    couleurs(o, melanger(melanger((.42, .27, .085), (.62, .44, .17), .5 + .5 * bruit(p, 80, 2)), (.09, .055, .025), np.clip(trait, 0, .8)))
    o.modifiers.new('t', 'SOLIDIFY').thickness = .0012
    for s in (1, -1):
        bouler((.0488 * math.sin(.56 * s), -.0488 * math.cos(.56 * s), -.0925), .0018, la, seg=16)
        couleurs(bpy.context.object, np.tile([.35, .22, .08], (len(bpy.context.object.data.vertices), 1)))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 7, -10), loc=(0, 0, .002), ech=1.12)
    studio()
    return .152


def sauterelle():
    """Grande sauterelle verte posée sur une feuille : longues cuisses, ailes en toit, antennes plus longues qu'elle."""
    r = np.random.default_rng(12)
    m = teinter(mat('cuticule', (.2, .4, .05), .36, var=0, bump=.16, scale=420, sss=.12))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .25
    VE, CL, BR = np.array([.135, .300, .030]), np.array([.36, .50, .11]), np.array([.17, .095, .035])
    # le corps regarde vers -X
    f = Champ()
    f.oeuf((-.074, 0, .012), (.0135, .0125, .0205), k=.008, rot=Matrix.Rotation(.22, 3, 'Y'))
    f.oeuf((-.076, 0, -.004), (.0080, .0090, .0090), k=.006)
    f.oeuf((-.048, 0, .008), (.0215, .0145, .0190), k=.007)
    f.cone((-.030, 0, .002), (.030, 0, -.002), .0150, .0140, k=.010)
    f.cone((.030, 0, -.002), (.086, 0, .002), .0140, .0052, k=.010)
    V, F = f.peau(.0010)
    x, y, z = V.T
    an = .5 + .5 * np.sin((x + .020) * 560)
    V = V + f.normale(V) * (-.0009 * (an ** 6) * (x > -.026))[:, None]
    C = melanger(VE * (.85 + .25 * (.5 + .5 * bruit(V, 70, 2)))[:, None], CL, np.clip((-z + .000) / .008, 0, 1) * .85)
    C = melanger(C, BR, np.exp(-((y) / .0032) ** 2) * np.clip((z - .012) / .006, 0, 1) * .75)
    C = melanger(C, VE * .45, (an ** 8) * (x > -.026) * .6)
    C = melanger(C, CL, np.exp(-((z - .0065 + .10 * (x + .048)) / .0011) ** 2) * ((x > -.066) & (x < -.029)) * .8)
    objet('corps', V, F, m, C)
    ye = mat('oeil', (.23, .20, .055), .12, var=.1)
    ye.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    for s in (1, -1):
        bouler((-.0800, s * .0098, .0205), .0052, ye, (.85, .75, 1.15), 32)
        bouler((-.0838, s * .0128, .0205), .0013, mat('pup', (.01, .01, .008), .1), seg=12)
    # les ailes : deux élytres veinés, repliés en toit
    ai = translucide('elytre', .40, .22, brillant=.18)
    for s in (1, -1):
        nu, nv = 26, 150
        X, C = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 3))
        for i, v in enumerate(np.linspace(0, 1, nv)):
            w = .0245 * np.interp(v, [0, .06, .25, .60, .88, .97, 1], [.40, .70, .98, 1.0, .72, .38, .10])
            for j, u in enumerate(np.linspace(0, 1, nu)):
                xx = -.040 + .168 * v
                zz = .0265 - .010 * v + .0055 * math.sin(v * 2.4) - u * w * .92
                yy = s * (.0012 + .0165 * math.sin(min(1, u * 1.25) * 1.45) * np.interp(v, [0, .3, .7, 1], [.95, 1, .55, .12]))
                X[i, j] = (xx, yy, zz)
                n1 = abs(((u * 7 + v * 1.4) % 1) - .5) * 2
                n2 = abs(((v * 34 + u * 3.0) % 1) - .5) * 2
                ner = max(np.clip((n1 - .86) / .10, 0, 1), .55 * np.clip((n2 - .84) / .10, 0, 1))
                b = np.clip((.10 - u) / .06, 0, 1)
                C[i, j] = (np.array([.115, .285, .026]) * (.88 + .22 * math.sin(i * .11 + j)) * (1 - ner) + np.array([.27, .43, .085]) * ner) * (1 - b * .8) + BR * b * .8
        o = grid('elytre', X, ai, sub=1)
        couleurs(o, C.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0006

    def patte(pts, q, epines=0):
        pts = [np.array(p, float) for p in pts]
        g = Champ()
        for a, b, qa, qb in zip(pts, pts[1:], q, q[1:]):
            g.cone(a, b, qa, qb, k=.0016)
        V, F = g.peau(.0006)
        t = np.clip((V[:, 2] - pts[-1][2]) / (pts[0][2] - pts[-1][2] + 1e-6), 0, 1)
        objet('patte', V, F, m, melanger(BR * [1.3, 1.5, 1], VE * 1.05, np.clip(t * 2.2 - .2, 0, 1)) * (1 + .12 * bruit(V, 200, 1))[:, None])
        if epines:
            a, b = pts[-3], pts[-2]
            for k in range(epines):
                p = a + (b - a) * (.18 + .78 * k / epines)
                for s2 in (1, -1):
                    e = norme(np.array([.55, s2 * .55, .10]) + (b - a) / np.linalg.norm(b - a) * .5)
                    tube('epine', [tuple(p), tuple(p + e * .0035)], .00028, mat('ep', (.10, .07, .03), .5))
    sol = -.0345
    for s in (1, -1):
        patte([(-.056, s * .012, -.002), (-.074, s * .030, .002), (-.088, s * .036, sol + .003), (-.100, s * .040, sol + .0012)], (.0034, .0024, .0013, .0010))
        patte([(-.036, s * .013, -.004), (-.032, s * .038, .004), (-.026, s * .046, sol + .003), (-.036, s * .050, sol + .0012)], (.0034, .0024, .0013, .0010))
        # la grande patte : cuisse en fuseau, genou haut, tibia fin et ses épines
        g = Champ()
        h, k = np.array([-.014, s * .0150, -.002]), np.array([.056, s * .036, .070])
        for t0, t1, a, b in ((0, .30, .0070, .0098), (.30, .62, .0098, .0062), (.62, 1.0, .0062, .0030)):
            g.cone(h + (k - h) * t0, h + (k - h) * t1, a, b, k=.004)
        g.oeuf(k, (.0040, .0036, .0040), k=.003)
        V, F = g.peau(.0007)
        t = np.clip((V - h) @ (k - h) / ((k - h) @ (k - h)), 0, 1)
        lat = np.cross((V - h), norme(k - h))[:, 1]
        ch = np.abs(((t * 15 + np.abs(lat) * 260) % 1) - .5) * 2
        C = melanger(VE * 1.10, CL * .95, np.clip((ch - .72) / .16, 0, 1) * .55 * (t < .75))
        C = melanger(C, BR, np.clip((t - .93) / .05, 0, 1) * .8)
        objet('cuisse', V, F, m, C)
        patte([k, (.094, s * .050, sol + .0045), (.080, s * .055, sol + .0014)], (.0025, .0014, .0010))
        for q in range(11):
            p = k + (np.array([.094, s * .050, sol + .0045]) - k) * (.14 + .80 * q / 11)
            for s2 in (1, -1):
                tube('epine', [tuple(p), tuple(p + norme(np.array([.8, s2 * .6, .15])) * .0042)], .0003, mat('ep', (.10, .07, .03), .5))
        A = smooth([(-.086, s * .004, .026), (-.108, s * .012, .064), (-.092, s * .024, .108), (-.040, s * .036, .134), (.026, s * .044, .140)], 90)
        for a, b, q in ((0, 30, .00072), (28, 62, .00052), (60, 90, .00034)):
            tube('antenne', A[a:b].tolist(), q, mat('an', (.21, .17, .055), .5))
        tube('palpe', [(-.080, s * .006, -.006), (-.086, s * .008, -.013), (-.081, s * .009, -.018)], .0010, m)
    couleurs_tubes = [o for o in bpy.data.objects if o.name.startswith('palpe')]
    ve = translucide('feuille', .45, .18, brillant=.22)
    feuille((-.150, .020, sol - .006), (1, -.05, .02), (.05, -.42, 1), .305, ovale(.150, .45, 1.0), ve, (.300, .185, .060), nerfs=13, incl=.40, creux=.10, courbe=.12, ondule=.006, graine=3, nu=41, nv=160)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, -7, 16), loc=(-.004, 0, -.028), ech=.96)
    return .150


def lievre():
    """Lièvre assis, tourné de trois quarts : longues oreilles à pointe noire, grand œil d'ambre, manteau fauve tiqueté."""
    r = np.random.default_rng(17)
    T = dict(fauve=(.360, .215, .100), roux=(.400, .195, .075), gris=(.290, .205, .125), blanc=(.80, .74, .64), patte=(.430, .240, .100), oreille=(.330, .215, .120), noir=(.018, .013, .010), joue=(.42, .30, .17))
    f = Champ()
    f.oeuf((0, .044, -.080), (.0440, .0530, .0400), k=.03, poil=.0120, teinte='gris', sens=(0, .55, -.8))
    f.oeuf((0, .020, -.040), (.0370, .0420, .0500), k=.03, poil=.0115, teinte='fauve', sens=(0, .45, -.9), rot=Matrix.Rotation(.30, 3, 'X'))
    f.oeuf((0, -.002, -.018), (.0285, .0270, .0360), k=.025, poil=.0115, teinte='roux', sens=(0, .2, -1))
    f.cone((0, -.006, .006), (0, -.012, .030), .0215, .0190, k=.02, poil=.0095, teinte='roux', sens=(0, .3, -1))
    f.oeuf((0, -.017, .048), (.0210, .0270, .0210), k=.016, poil=.0062, teinte='fauve', sens=(0, .9, -.2))
    f.cone((0, -.032, .043), (0, -.054, .0345), .0165, .0098, k=.012, poil=.0042, teinte='joue', sens=(0, .95, .15))
    f.paire('oeuf', (.0085, -.044, .0335), (.0080, .0125, .0085), k=.008, poil=.0046, teinte='joue', sens=(.15, .95, -.1))
    f.paire('oeuf', (.034, .040, -.088), (.0180, .0420, .0350), k=.016, poil=.0110, teinte='fauve', sens=(.1, .3, -1), rot=Matrix.Rotation(-.20, 3, 'X'))
    f.paire('cone', (.034, .052, -.1230), (.030, -.012, -.1255), .0100, .0082, k=.012, poil=.0056, teinte='patte', sens=(0, -1, 0))
    f.paire('cone', (.0165, -.012, -.030), (.0170, -.026, -.078), .0135, .0088, k=.012, poil=.0070, teinte='roux', sens=(0, -.1, -1))
    f.paire('cone', (.0170, -.026, -.078), (.0150, -.032, -.1190), .0084, .0072, k=.008, poil=.0044, teinte='patte', sens=(0, -.1, -1))
    f.paire('cone', (.0150, -.034, -.1225), (.0150, -.047, -.1255), .0084, .0068, k=.008, poil=.0040, teinte='patte', sens=(0, -1, -.1))
    f.oeuf((0, .100, -.092), (.0130, .0150, .0170), k=.012, poil=.0130, teinte='blanc', sens=(0, .4, .8))
    yeux = [toucher(f, (s * .005, -.0245, .0525), (s * .95, -.30, .20)) for s in (1, -1)]
    nez = toucher(f, (0, -.050, .0365), (0, -1, .15))

    def robe(P, N, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        ti = bruit(P, 260, 3)
        C = C * (1 + .30 * ti)[:, None]
        C = melanger(C, T['noir'], np.clip(.55 * bruit(P, 150, 6) - .12, 0, 1) * (y > -.005) * (z < .05) * .9)
        k = np.clip((.0145 + .004 * bruit(P, 90, 2) - x) / .006 + .5, 0, 1) * np.clip((-N[:, 1] + .05) / .3, 0, 1) * (z < -.034) * (y < .02) * (z > -.115)
        C = melanger(C, T['blanc'], np.clip(k, 0, 1))
        C = melanger(C, T['blanc'], np.clip((-N[:, 2] - .25) / .3, 0, 1) * (y < -.018) * (z > .012) * .9)              # la gorge
        d = np.linalg.norm(np.stack([x, y, z], 1) - np.abs(yeux[0]) * [1, -1, 1], axis=1)
        C = melanger(C, T['blanc'], np.clip((.0125 - d) / .003, 0, 1) * .75)
        return melanger(C, T['noir'], np.clip((.0082 - d) / .0014, 0, 1) * .85)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0070
            L = L * np.clip((d - .003) / .014, .3, 1)
        g &= np.linalg.norm(P - nez, axis=1) > .0036
        return g, L
    fourrure(f, T, r, robe, ras, n=(80000, 95000), rayon=(.00019, .00025), couche=(.78, .68), pas=.0020, taille=.0055, nuance=.16)
    # les oreilles : deux cornets, poil ras dehors, peau rosée dedans, la pointe noire
    pe = translucide('oreille', .6, .30)
    po = matiere_poil('poil', .45, .55, .60)
    for s, inc, av in ((1, .20, .34), (-1, .02, .16)):
        nu, nv = 25, 60
        a = np.array([s * .0100, -.010, .0640])
        ax = norme(np.array([s * inc, av, 1.0]))
        c = norme(np.cross(ax, [s * .35, 1.0, 0]))
        n = np.cross(c, ax)
        if n[1] > 0:
            n, c = -n, -c
        X = np.zeros((nv, nu, 3))
        lon = .092
        for i, v in enumerate(np.linspace(0, 1, nv)):
            w = np.interp(v, [0, .10, .35, .65, .88, .97, 1], [.0072, .0098, .0135, .0130, .0082, .0040, .0006])
            pli = np.interp(v, [0, .2, .6, 1], [2.55, 1.9, 1.35, 1.0])
            for j, u in enumerate(np.linspace(-1, 1, nu)):
                b = u * pli
                X[i, j] = a + ax * lon * v + (c * math.sin(b) - n * (math.cos(b) - 1) * .0 - n * (1 - math.cos(b)) * -1.0) * w / pli * 1.45 - ax * 0
        o = grid('oreille', X, pe, sub=1)
        P = X.reshape(-1, 3)
        v = np.repeat(np.linspace(0, 1, nv), nu)
        couleurs(o, melanger(melanger((.62, .36, .25), (.46, .28, .17), v), T['noir'], np.clip((v - .84) / .05, 0, 1)))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0011
        G = np.gradient(X, axis=0)
        B = np.gradient(X, axis=1)
        N = norme(np.cross(G, B))
        if (N[30, 12] @ n) > 0:
            N = -N
        q = 15000
        i, j = r.random(q) * (nv - 1.01), r.random(q) * (nu - 1.01)
        i0, j0 = i.astype(int), j.astype(int)
        di, dj = (i - i0)[:, None], (j - j0)[:, None]
        p = (X[i0, j0] * (1 - di) + X[i0 + 1, j0] * di) * (1 - dj) + (X[i0, j0 + 1] * (1 - di) + X[i0 + 1, j0 + 1] * di) * dj
        vv = i / (nv - 1)
        C = melanger(np.tile(T['oreille'], (q, 1)) * (1 + .35 * bruit(p, 260, 4))[:, None], T['noir'], np.clip((vv - .80) / .06, 0, 1))
        poser_poil('dos', p + N[i0, j0] * .0010, N[i0, j0], norme(G[i0, j0]), np.full(q, .0052), C, po, r, couche=.86, rayon=.00018, k=4, meche=.35, taille=.004, fouillis=.08, tombe=0)
        bd = r.random(q // 2) < 2                                         # le liseré clair du bord
        i0 = (r.random(q // 2) * (nv - 2)).astype(int)
        j0 = np.where(r.random(q // 2) < .5, 0, nu - 1)
        p = X[i0, j0] + (X[i0 + 1, j0] - X[i0, j0]) * r.random((q // 2, 1))
        vv = i0 / (nv - 1)
        dehors = norme(X[i0, j0] - X[i0, nu // 2])
        poser_poil('bord', p, norme(dehors * .4 - N[i0, j0]), norme(-dehors * .55 + norme(G[i0, j0]) * .8), np.full(q // 2, .0058), melanger(np.tile([.62, .50, .35], (q // 2, 1)), T['noir'], np.clip((vv - .80) / .06, 0, 1)), po, r, couche=.75, rayon=.00017, k=4, meche=.3, taille=.004, fouillis=.10, tombe=0)
    for s, e in zip((1, -1), yeux):
        oeil(e - norme(e * [1, 0, 0]) * .0012, (s * .93, -.34, .12), .0072, (.36, .17, .035), pupille=(.50, .55))
    champ_objet('nez', Champ().oeuf(nez, (.0040, .0026, .0028), k=.002), .0004, mat('nez', (.22, .10, .075), .45, var=0))
    n = 44
    P = np.array([[s * r.uniform(.007, .013), r.uniform(-.055, -.042), r.uniform(.030, .038)] for s in (1, -1) for _ in range(n // 2)])
    poser_poil('moustache', P, norme(P * [1, 0, 0]), np.tile([0, .4, -.1], (n, 1)), r.uniform(.026, .044, n), np.tile([.55, .50, .42], (n, 1)), matiere_poil('m', .4, .5, .9), r, couche=.35, rayon=.00012, k=6, meche=0, fouillis=.22, tombe=.1)
    pose(list(bpy.data.objects), rot=(0, 0, -44), loc=(-.018, 0, -.012), ech=1.05)
    return .158


TOUT = (trefle, sauterelle, marguerite, bille, sifflet, pissenlit, cerf_volant, lievre, coupe)
