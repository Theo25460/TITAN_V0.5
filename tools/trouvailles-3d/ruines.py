"""La page « Les ruines » : monnaie, lierre, bouclier, lézard, amphore, mosaïque, dé, casque, chevêche, sceau."""
from outils import *


def relief(dessin, n=1000, flous=(3, 9), poids=(.55, .45)):
    """Un bas-relief dessiné ici même : dessin(poly, d) remplit des formes lisses, de 0 à 255, dans le carré -1..1 ; rend la hauteur (n, n)."""
    from PIL import Image, ImageDraw, ImageFilter
    from scipy.interpolate import CubicSpline
    im = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(im)
    R = lambda x, y: (n / 2 + x * n / 2, n / 2 - y * n / 2)

    def poly(P, v=255, k=160, droit=False):
        Q = np.array(P, float)
        if not droit:
            Q = CubicSpline(np.arange(len(Q) + 1), np.r_[Q, Q[:1]], bc_type='periodic')(np.linspace(0, len(Q), k))
        d.polygon([R(x, y) for x, y in Q], fill=v)
    dessin(poly, d, R)
    return sum(p * np.asarray(im.filter(ImageFilter.GaussianBlur(q)), float) / 255 for q, p in zip(flous, poids))


def monnaie():
    """Monnaie ancienne : un profil lauré usé par les poches, des lettres mangées, un flan frappé de travers, du vert dans les creux."""
    m = teinter(mat('bronze', (.5, .4, .2), .33, .92, var=0, bump=.22, scale=120))

    def tete(poly, d, R):
        poly([(-.30, -.62), (-.24, -.40), (-.34, -.16), (-.42, .10), (-.34, .38), (-.10, .54), (.16, .50), (.30, .36), (.335, .22), (.36, .12), (.47, -.05), (.43, -.10), (.38, -.11), (.395, -.17), (.365, -.205), (.385, -.255), (.345, -.30), (.35, -.38), (.26, -.44), (.10, -.42), (.06, -.50), (.14, -.66), (-.08, -.72)], 225, 400)
        poly([(-.42, .10), (-.36, .42), (-.10, .58), (.18, .54), (.31, .37), (.20, .33), (.08, .28), (-.02, .16), (-.06, .00), (-.16, -.12), (-.30, -.14)], 250, 300)
        for i in range(9):                                                 # le laurier
            a = 2.75 - i * .245
            x, y = -.05 + .40 * math.cos(a), .16 + .40 * math.sin(a)
            for s in (1, -1):
                b = a - math.pi / 2 + s * .55
                poly([(x, y), (x + .06 * math.cos(b) - .025 * math.sin(b), y + .06 * math.sin(b) + .025 * math.cos(b)), (x + .14 * math.cos(b), y + .14 * math.sin(b)), (x + .06 * math.cos(b) + .025 * math.sin(b), y + .06 * math.sin(b) - .025 * math.cos(b))], 255, 40)
        d.ellipse([*R(.185, .115), *R(.265, .065)], fill=140)
        d.ellipse([*R(-.10, .02), *R(-.02, -.10)], fill=165)
        for i in range(60):
            a = i * PI2 / 60
            d.ellipse([*R(.90 * math.cos(a) - .016, .90 * math.sin(a) + .016), *R(.90 * math.cos(a) + .016, .90 * math.sin(a) - .016)], fill=200)
        r = np.random.default_rng(4)
        for i in range(17):                                                # des traits de lettres, sans mot lisible
            a = -2.3 - i * .26 if i < 9 else .95 - (i - 9) * .24
            c, s = math.cos(a), math.sin(a)
            for k in range(3):
                t0, t1, q0, q1 = r.uniform(-.045, .045), r.uniform(-.045, .045), r.uniform(.68, .72), r.uniform(.76, .81)
                p, q = (c * q0 - s * t0, s * q0 + c * t0), (c * q1 - s * t1, s * q1 + c * t1)
                d.line([R(*p), R(*q)], fill=190, width=16)
    rel = relief(tete)
    n = rel.shape[0]
    k = 640
    U = np.linspace(-1.06, 1.06, k)
    XX, ZZ = np.meshgrid(U, U, indexing='ij')
    t = np.arctan2(ZZ, XX)
    bord = 1 + .030 * np.sin(2 * t + .6) + .018 * np.sin(3 * t + 2) + .010 * np.sin(7 * t) - .045 * np.exp(-((np.angle(np.exp(1j * (t - .9)))) / .07) ** 2)
    q = np.hypot(XX, ZZ) / bord
    dx, dz = XX + .05, ZZ - .02                                            # frappée un peu de travers
    px, pz = np.clip(((dx + 1) / 2 * (n - 1)).astype(int), 0, n - 1), np.clip(((1 - dz) / 2 * (n - 1)).astype(int), 0, n - 1)
    Q = np.stack([XX, 0 * XX, ZZ], -1) * .1
    us = np.clip(.62 + .55 * bruit(Q, 20, 5) - .35 * np.exp(-((XX - .1) ** 2 + (ZZ - .05) ** 2) / .16), .22, 1)
    h = rel[pz, px] * .0064 * us + .0012 * np.clip(1 - (q / .9) ** 2, 0, 1)
    h = h - .0060 * np.clip((q - .93) / .07, 0, 1) ** 2 + .00040 * bruit(Q, 70, 7) - .0012 * np.clip(bruit(Q, 95, 9) - .55, 0, 1)
    RR = .118
    P = np.stack([XX * RR, -(.0062 + h), ZZ * RR], -1)
    ok = q < .995
    id_ = np.arange(k * k).reshape(k, k)
    gg = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    F = np.stack([id_[1:, :-1], id_[1:, 1:], id_[:-1, 1:], id_[:-1, :-1]], -1)[gg]
    V = P.reshape(-1, 3)
    hh = (rel[pz, px] * us).reshape(-1)
    C = melanger((.200, .125, .060), (.600, .430, .210), np.clip(.18 + hh * 1.05 + .22 * bruit(V, 50, 3), 0, 1))
    ver = np.clip(bruit(V, 30, 12) * 1.5 + .25 - hh * 1.3 + .5 * np.clip((q.reshape(-1) - .80) / .2, 0, 1), 0, .85)
    C = melanger(C, (.105, .215, .160), ver * .8)
    objet('face', V, F, m, C)
    T = np.linspace(0, PI2, 260, endpoint=False)
    b = 1 + .030 * np.sin(2 * T + .6) + .018 * np.sin(3 * T + 2) + .010 * np.sin(7 * T) - .045 * np.exp(-((np.angle(np.exp(1j * (T - .9)))) / .07) ** 2)
    X = np.array([[(ro * RR * c_ * math.cos(a), y, ro * RR * c_ * math.sin(a)) for a, c_ in zip(T, b)] for ro, y in ((.985, -.0010), (.997, -.0002), (1.000, .0030), (.992, .0072), (.60, .0085), (.02, .0085))])
    o = grid('tranche', X, m, close=True)
    couleurs(o, melanger((.17, .11, .05), (.42, .29, .13), .5 + .5 * bruit(X.reshape(-1, 3), 50, 3)))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(-10, 14, 22), loc=(0, 0, .004), ech=1.06)
    studio(1.1)
    return .150


def pierre_taille(c, d, m, g, ton=((.250, .225, .190), (.470, .425, .355)), pas=.0020, creux=.0030, rayon=.007):
    """Un bloc de pierre usé : ses arêtes mangées, ses petits creux, un peu de lichen."""
    c, d = np.array(c, float), np.array(d, float)

    def champ(P):
        q = np.abs(P - c) - d + .0022 * bruit(P, 30, g)[..., None]
        return boite([q[..., 0], q[..., 1], q[..., 2]], rayon) + creux * .5 * bruit(P, 48, g + 1) + creux * np.clip(bruit(P, 95, g + 2) - .30, 0, 1)
    V, F = volume(champ, c - d - .008, c + d + .008, pas)
    b = .5 + .5 * bruit(V, 34, g + 3)
    C = melanger(ton[0], ton[1], b) * (1 + .12 * bruit(V, 260, g))[:, None]
    C = melanger(C, (.440, .420, .250), np.clip(bruit(V, 42, g + 6) * 2.2 - 1.05, 0, .65))
    C = melanger(C, (.100, .092, .080), np.clip(bruit(V, 95, g + 2) - .30, 0, 1) * .9)
    return objet('pierre', V, F, m, C)


def lierre():
    """Lierre : ses feuilles vernies à nervures claires, son bois à crampons, un pan de vieux mur dont il ne se sépare plus."""
    r = np.random.default_rng(19)
    pi = teinter(mat('pierre', (.4, .35, .3), .92, var=0, bump=.7, scale=170))
    for i, (x, z, a, b) in enumerate(((-.050, -.092, .052, .026), (.056, -.094, .050, .024), (-.074, -.036, .030, .026), (.006, -.038, .046, .025), (.080, -.040, .026, .024), (-.034, .016, .044, .024), (.050, .014, .036, .023), (.004, .066, .040, .022))):
        pierre_taille((x, .030 + .004 * math.sin(i * 2), z), (a, .026, b), pi, 3 + 5 * i, pas=.0026)
    mo = teinter(mat('mortier', (.3, .26, .2), .96, var=0, bump=.9, scale=200))
    champ_objet('mortier', Champ().oeuf((0, .036, -.040), (.088, .018, .074), k=.01).oeuf((.004, .036, .030), (.056, .016, .050), k=.02), .0034, mo, lambda V, N: melanger((.200, .165, .120), (.330, .285, .215), .5 + .5 * bruit(V, 60, 2)))
    ve = translucide('feuille', .30, .16, brillant=.35)
    bo = mat('bois', (.150, .100, .055), .85, bump=.9, scale=150, var=.35)

    def feuille_(c, d, n, l, g, jeune=0):
        d = norme(np.array(d, float))
        n = norme(np.array(n, float) - d * (np.array(n, float) @ d))
        b = np.cross(n, d)
        th = np.linspace(-2.62, 2.62, 101)
        at = np.abs(th)
        R = .30 + .74 * np.exp(-(at / .40) ** 2) + .46 * np.exp(-((at - 1.02) / .33) ** 2) + .24 * np.exp(-((at - 1.95) / .36) ** 2)
        v = np.linspace(.02, 1, 40)[:, None]
        x, y = v * R * np.cos(th) * l, v * R * np.sin(th) * l * .98
        k = np.zeros(x.shape)
        for a0, le in ((0, 1.0), (1.02, .74), (-1.02, .74), (1.95, .50), (-1.95, .50)):
            u, w = x * math.cos(a0) + y * math.sin(a0), -x * math.sin(a0) + y * math.cos(a0)
            k = np.maximum(k, np.exp(-(w / (l * (.022 - .012 * np.clip(u / l / le, 0, 1)))) ** 2) * (u > -.01 * l) * (u < l * le))
            for s in (1, -1):
                e = np.abs(((u - s * w * 1.15) / l * 5.2) % 1 - .5) * 2
                k = np.maximum(k, .42 * np.clip((e - .86) / .14, 0, 1) * (s * w > 0) * (np.abs(w) < l * .24) * (u > .08 * l) * (u < l * le * .96))
        z = -.16 * (x ** 2 + y ** 2) / l + .030 * l * np.sin(th * 3 + g) * v - .012 * l * k + .020 * l * np.sin(v * 7 + g)
        X = np.array(c) + d * x[..., None] + b * y[..., None] + n * z[..., None]
        o = grid('feuille', X, ve, sub=1)
        P = X.reshape(-1, 3)
        B = .5 + .5 * bruit(P, 75, g)
        C = melanger((.018, .070, .018), (.050, .150, .034), B) if not jeune else melanger((.090, .190, .030), (.170, .290, .060), B)
        C = melanger(C, (.300, .400, .200), k.reshape(-1) * .50)
        C = melanger(C, (.150, .060, .030), np.clip((np.broadcast_to(v, x.shape).reshape(-1) - .965) / .03, 0, 1) * .5)
        couleurs(o, C)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0008

    def branche(pts, q0, q1, g):
        Q = smooth(pts, 90)
        champ_objet('bois', Champ().chaine([(*p, q) for p, q in zip(Q[::4], np.linspace(q0, q1, len(Q[::4])))], k=.002), .0011, bo)
        for i in range(150):
            j = int(r.integers(0, 80))
            p = Q[j] + r.normal(0, .0012, 3)
            tube('crampon', [tuple(p), tuple(p + [r.normal(0, .003), .003, r.normal(0, .003)]), tuple(p + [r.normal(0, .005), .0065, r.normal(0, .005)])], .00035, bo)
        return Q
    A = branche([(-.018, -.002, -.128), (-.030, -.004, -.082), (-.002, -.006, -.040), (-.020, -.006, .006), (.006, -.006, .052), (-.004, -.006, .104), (.014, -.010, .134)], .0056, .0018, 1)
    B = branche([(-.012, -.004, -.056), (.028, -.006, -.034), (.062, -.006, -.040), (.092, -.008, -.012), (.112, -.012, -.022)], .0034, .0014, 2)
    D = branche([(-.020, -.004, -.002), (-.054, -.006, .014), (-.082, -.008, .006), (-.106, -.012, .026)], .0030, .0014, 3)
    for Q, li in ((A, ((14, -1, .034), (24, 1, .037), (34, -1, .036), (46, 1, .035), (56, -1, .036), (64, 1, .033), (73, -1, .029), (81, 1, .023), (88, -1, .018))), (B, ((30, -1, .033), (46, 1, .033), (62, -1, .030), (76, 1, .025), (88, -1, .019))), (D, ((34, 1, .031), (52, -1, .031), (70, 1, .027), (87, -1, .019)))):
        for j, s, l in li:
            t = norme(Q[min(j + 1, 89)] - Q[j - 1])
            la = np.array([-t[2], 0, t[0]]) * s
            p = Q[j]
            e = p + la * l * .42 + np.array([0, -.014 - .006 * r.random(), .002])
            tube('petiole', [tuple(p), tuple((p + e) / 2 + [0, -.004, .003]), tuple(e)], .00085, mat('pe', (.200, .110, .055), .5))
            feuille_(e, la * .9 + np.array([0, -.10, -.30]) + t * .12, (r.normal(0, .18), -1, .42 + r.normal(0, .15)), l * 1.30, int(r.integers(1, 90)), jeune=j > 80)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, -8), loc=(0, 0, .000), ech=1.0)
    return .152


def bouclier():
    """Bouclier rond : des planches peintes, un umbo de fer, un cercle riveté ; des entailles et des creux partout."""
    bo = teinter(mat('planche', (.4, .25, .1), .62, var=0, bump=.35, scale=130))
    fe = fer_rouille(bosse=.35)
    fe.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .9
    fe.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .38
    R = .124
    k = 620
    U = np.linspace(-R, R, k)
    XX, ZZ = np.meshgrid(U, U, indexing='ij')
    q, t = np.hypot(XX, ZZ), np.arctan2(ZZ, XX)
    Q = np.stack([XX, 0 * XX, ZZ], -1)
    dome = lambda q: .022 * (1 - (q / R) ** 2)
    pl = (XX + .003 * np.sin(ZZ * 20)) / .0310
    jo = np.exp(-((pl - np.round(pl)) / .020) ** 2)
    ve = np.clip(1.5 * bruit(Q * [1, 1, .07], 150, 3), -1, 1)
    h = dome(q) + .0005 * ve - .0016 * jo
    r = np.random.default_rng(12)
    coups = np.zeros(q.shape)
    for x, z, a, l, p in ((.052, .040, .9, .034, .0042), (-.060, .050, -.5, .026, .0036), (-.040, -.066, .3, .038, .0040), (.066, -.040, 2.0, .022, .0034), (.010, .086, 1.2, .020, .0030), (-.088, -.010, 1.7, .024, .0034), (.030, -.090, -.2, .018, .0028)):
        u, w = (XX - x) * math.cos(a) + (ZZ - z) * math.sin(a), -(XX - x) * math.sin(a) + (ZZ - z) * math.cos(a)
        c = np.clip(1 - np.abs(w) / .0024, 0, 1) * np.clip(1 - (u / (l / 2)) ** 2, 0, 1)
        h -= p * c
        coups = np.maximum(coups, np.clip(c * 3, 0, 1))
    P = np.stack([XX, -h, ZZ], -1)
    ok = q < R * .985
    id_ = np.arange(k * k).reshape(k, k)
    gg = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    F = np.stack([id_[1:, :-1], id_[1:, 1:], id_[:-1, 1:], id_[:-1, :-1]], -1)[gg]
    V = P.reshape(-1, 3)
    bois = melanger((.150, .080, .036), (.370, .225, .110), .5 + .5 * ve.reshape(-1))
    # la peinture : quatre quartiers et une croix de lumière courbe
    s = np.floor(((t + .55 * q / R) / (PI2 / 8)) % 8).astype(int) % 2 == 0
    ble, cr = np.array([.012, .105, .130]), np.array([.640, .520, .330])
    pe = np.where(s.reshape(-1)[:, None], ble, cr)
    pe = np.where(((q > .0400) & (q < .0445)).reshape(-1)[:, None], np.array([.520, .290, .050]), pe)
    us = np.clip(1.25 - 1.5 * np.clip(bruit(Q, 34, 8) + .55 * bruit(Q * [1, 1, .25], 130, 9), 0, 1) - .6 * jo - 1.5 * coups, 0, 1).reshape(-1)
    C = melanger(bois, pe * (.86 + .2 * ve.reshape(-1))[:, None], us * .92)
    C = melanger(C, (.430, .290, .160), coups.reshape(-1) * .75)
    C = C * (1 - .55 * jo.reshape(-1))[:, None]
    C = C * (1 - .30 * np.clip(1 - (q.reshape(-1) - .032) / .012, 0, 1))[:, None]
    objet('planches', V, F, bo, C)
    objet('dos', V + [0, .009, 0], F[:, ::-1], bo, bois * .7)

    def umbo(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        q = np.hypot(x, z)
        f = .020 + .0275 * np.sqrt(np.clip(1 - (q / .0265) ** 2, 0, 1)) ** .9
        f = np.where(q < .0265, f, .0225) + 0
        d = np.maximum((-y - f) * .72, np.maximum(q - .0390, y + .012))
        d = d + .0060 * np.exp(-((x - .009) ** 2 + (z - .008) ** 2) / .000050) * (y < -.03) + .0032 * np.exp(-((x + .012) ** 2 + (z + .006) ** 2) / .000026) * (y < -.03)
        return d + .0006 * bruit(P, 70, 4) + .0003 * bruit(P, 200, 5)
    Vu, Fu = volume(umbo, (-.042, -.054, -.042), (.042, -.008, .042), .0010)
    qq = np.hypot(Vu[:, 0], Vu[:, 2])
    objet('umbo', Vu, Fu, fe, melanger(melanger((.110, .100, .096), (.270, .240, .220), .5 + .5 * bruit(Vu, 40, 2)), (.240, .100, .040), np.clip(bruit(Vu, 34, 9) * 1.4 - .30 + .5 * np.clip((qq - .025) / .01, 0, 1), 0, .8)))
    T = np.linspace(0, PI2, 420, endpoint=False)
    b = -sum(p * np.exp(-(np.angle(np.exp(1j * (T - a))) / w) ** 2) for a, p, w in ((.5, .0032, .07), (1.9, .0022, .10), (2.8, .0036, .06), (4.1, .0020, .12), (5.2, .0030, .06)))
    X = np.array([[((R + e + d * .9) * math.cos(a), y + d * .4, (R + e + d * .9) * math.sin(a)) for a, d in zip(T, b)] for e, y in ((-.0085, -.0030), (-.0070, -.0054), (.0000, -.0058), (.0030, -.0032), (.0034, .0040), (.0010, .0088), (-.0070, .0092))])
    X = X + .0006 * bruit(X, 80, 6)[..., None]
    o = grid('cercle', X, fe, close=True, sub=1)
    P = X.reshape(-1, 3)
    couleurs(o, melanger(rouille(P, 7), (.33, .31, .29), np.clip(.2 + .6 * bruit(P, 30, 12), 0, .7)))
    for i in range(16):
        a = i * PI2 / 16 + .1
        bouler((math.cos(a) * (R - .004), -.0062, math.sin(a) * (R - .004)), .0030, fe, (1, .6, 1), 16)
        couleurs(bpy.context.object, np.tile([.30, .26, .23], (len(bpy.context.object.data.vertices), 1)))
    for i in range(6):
        a = i * PI2 / 6
        bouler((math.cos(a) * .0325, -.0245, math.sin(a) * .0325), .0028, fe, (1, .6, 1), 16)
        couleurs(bpy.context.object, np.tile([.32, .28, .25], (len(bpy.context.object.data.vertices), 1)))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(-8, 6, 24), loc=(.002, 0, .004), ech=1.06)
    studio()
    return .152


def lezard():
    """Lézard des murailles : brun à dessin noir, gorge claire, longue queue, étalé sur une pierre chaude."""
    pe = teinter(mat('ecailles', (.3, .2, .1), .46, var=0))
    N, L = pe.node_tree.nodes, pe.node_tree.links                           # de vraies petites écailles
    b = N['Principled BSDF']
    vo, tc, bu = N.new('ShaderNodeTexVoronoi'), N.new('ShaderNodeTexCoord'), N.new('ShaderNodeBump')
    vo.inputs['Scale'].default_value = 640
    L.new(tc.outputs['Object'], vo.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .5, .0006
    bu.invert = True
    L.new(vo.outputs['Distance'], bu.inputs['Height'])
    L.new(bu.outputs['Normal'], b.inputs['Normal'])
    pi = teinter(mat('pierre', (.4, .35, .3), .92, var=0, bump=.7, scale=150))
    pierre_taille((.004, .002, -.042), (.092, .056, .022), pi, 5, ((.300, .250, .190), (.560, .480, .370)), pas=.0024, creux=.0036, rayon=.016)
    sol = -.0195
    ax = smooth([(-.098, -.036, .014), (-.080, -.030, .008), (-.058, -.018, -.004), (-.030, .000, -.0095), (.000, .010, -.0105), (.030, .006, -.0120), (.060, -.014, -.0145), (.088, -.040, -.0165), (.112, -.056, -.030), (.120, -.064, -.060), (.112, -.064, -.090), (.118, -.062, -.112)], 70)
    ra = np.interp(np.linspace(0, 1, 70), [0, .03, .07, .11, .15, .22, .32, .41, .50, .65, .82, 1], [.0046, .0086, .0118, .0112, .0088, .0112, .0132, .0102, .0074, .0050, .0028, .0008])
    f = Champ()
    for i in range(69):
        f.cone(ax[i], ax[i + 1], ra[i], ra[i + 1], k=.004)
    t = norme(np.gradient(ax, axis=0))
    c = norme(np.stack([-t[:, 1], t[:, 0], 0 * t[:, 0]], 1))
    h = np.cross(t, c)
    h = np.where(h[:, 2:] < 0, -h, h)
    yeux = []
    for s in (1, -1):
        y = ax[4] + c[4] * s * .0084 + h[4] * .0042
        f.oeuf(y, (.0044, .0044, .0040), k=.003)
        yeux.append((y + c[4] * s * .0020, s))

    def patte(i, s, av, arr):
        e = ax[i] + c[i] * s * ra[i] * .7 - h[i] * .003
        g = e + c[i] * s * .0165 + t[i] * (.010 if arr else -.007) + [0, 0, .004]
        m_ = g + c[i] * s * .0085 + t[i] * av
        m_[2] = sol + .0030
        f.cone(e, g, .0048, .0038, k=.004).cone(g, m_, .0036, .0024, k=.003)
        for k in range(5):
            a = (k - 2) * .40
            d = norme(c[i] * s * .75 - t[i] * (.75 if not arr else .35))
            d = np.array([d[0] * math.cos(a) - d[1] * math.sin(a), d[0] * math.sin(a) + d[1] * math.cos(a), 0])
            l = (.0085, .0110, .0130, .0135, .0090)[k] * (1.25 if arr else .95)
            p = m_ + d * l * .5 + [0, 0, .0014]
            q = m_ + d * l
            q[2] = sol + .0006
            f.cone(m_, p, .0014, .0010, k=.0012).cone(p, q, .0010, .0005, k=.0008)
    for s in (1, -1):
        patte(16, s, -.014 if s > 0 else -.004, False)
        patte(30, s, -.008 if s > 0 else .004, True)

    def robe(V, N):
        d = np.linalg.norm(V[:, None] - ax[None], axis=2).argmin(1)
        lat = ((V - ax[d]) * c[d]).sum(1) / ra[d]
        haut = ((V - ax[d]) * h[d]).sum(1) / ra[d]
        n = bruit(V, 190, 4)
        C = melanger((.215, .140, .070), (.350, .245, .130), .5 + .5 * bruit(V, 60, 2))
        ver = np.exp(-(lat / .55) ** 2) * (d < 34)
        C = melanger(C, (.250, .270, .085), ver * .55 * (haut > 0))
        a = np.abs(lat)
        fl = np.clip(1 - np.abs(a - .80) / .26, 0, 1) * (haut > -.45) * (haut < .80)                      # la bande sombre du flanc, trouée de clair
        C = melanger(C, (.030, .022, .016), np.clip(fl * 2.2 + .5 * n - .35, 0, 1) * .92)
        for a0 in (.52, 1.0):
            li = np.clip(1 - np.abs(np.arctan2(a, np.maximum(haut, -1)) - (.62 if a0 < .9 else 1.62)) / .10, 0, 1)
            C = melanger(C, (.640, .560, .400), li * .85 * (.65 + .5 * np.clip(n + .3, 0, 1)) * (d > 5))
        do = np.clip(np.sin(d * 1.45 + 2.2 * np.sign(lat) + n) * 2 - .9, 0, 1) * (a < .34) * (haut > .5) * (d < 46)
        C = melanger(C, (.028, .020, .014), do * .85)
        an = np.clip(np.sin(d * 1.9) * 1.5 - .5, 0, 1) * (d > 34)
        C = melanger(C, (.060, .042, .026), an * .55)
        return melanger(C, (.700, .610, .450), np.clip((-haut - .42) / .22, 0, 1) * (d < 40))
    champ_objet('peau', f, .00080, pe, robe)
    no = mat('oeil', (.010, .008, .006), .05, var=0)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    ir = mat('iris', (.55, .29, .055), .25, var=.1)
    for y, s in yeux:
        bouler(y, .0034, ir, seg=24)
        bouler(y + c[4] * s * .00125 + [0, 0, .0001], .0026, no, seg=24)
    pose(list(bpy.data.objects), rot=(50, 0, 14), loc=(-.012, 0, .020), ech=1.30)
    return .154


def amphore():
    """Amphore : terre cuite tournée à la main, deux anses, le pied en pointe, un filet peint, des coquillages venus du fond."""
    te = teinter(mat('terre', (.5, .3, .15), .82, var=0, bump=.35, scale=170))
    prof = [(.0020, -.140), (.0085, -.139), (.0105, -.130), (.0110, -.116), (.0190, -.098), (.0360, -.068), (.0510, -.030), (.0570, .004), (.0545, .030), (.0420, .050), (.0265, .062), (.0190, .072), (.0170, .090), (.0172, .110), (.0190, .121), (.0245, .125), (.0262, .131), (.0250, .137), (.0205, .1385), (.0160, .135), (.0145, .120), (.0140, .095), (.0150, .070), (.0010, .050)]
    P = smooth([(a, 0, b) for a, b in prof], 320)
    n = 220
    T = np.linspace(0, PI2, n, endpoint=False)
    X = np.array([[(p[0] * math.cos(t) * (1 + .012 * math.sin(t + p[2] * 9)), p[0] * math.sin(t), p[2]) for t in T] for p in P])
    V = X.reshape(-1, 3)
    rad = norme(V * [1, 1, 0])
    tour = np.sin(V[:, 2] * 640 + 1.2 * bruit(V * [0, 0, 1], 40, 3)) * np.clip((V[:, 2] + .11) / .03, 0, 1)
    V = V + rad * (.00042 * tour + .0011 * bruit(V, 26, 5) + .0005 * bruit(V, 120, 6))[:, None]
    # un éclat au col
    e = np.exp(-(((V[:, 0] - .014) / .0085) ** 2 + ((V[:, 1] + .020) / .0100) ** 2)) * np.clip((V[:, 2] - .112) / .016, 0, 1)
    V[:, 2] -= .0125 * e
    o = grid('panse', V.reshape(X.shape), te, close=True)
    b = .5 + .5 * bruit(V, 30, 2)
    C = melanger((.400, .180, .080), (.620, .340, .175), b) * (1 + .05 * tour)[:, None]
    for z0, w in ((.0290, .0026), (.0215, .0010), (-.0290, .0010), (-.0355, .0024)):
        us = np.clip(1.1 - 1.4 * np.clip(bruit(V, 55, 9), 0, 1), .1, 1)
        C = melanger(C, (.105, .045, .026), np.clip(1.4 - np.abs(V[:, 2] - z0) / w, 0, 1) * us * .85)
    t = np.arctan2(V[:, 1], V[:, 0])
    vague = np.clip(1.5 - np.abs(V[:, 2] + .0030 - .0095 * np.sin(t * 9)) / .0020, 0, 1)
    C = melanger(C, (.105, .045, .026), vague * np.clip(1.1 - 1.4 * np.clip(bruit(V, 50, 12), 0, 1), .1, 1) * .85)
    dep = np.clip(bruit(V, 30, 21) * 1.7 - .55 + .55 * np.clip((-V[:, 2] - .03) / .10, 0, 1), 0, .85)              # le calcaire laissé par la mer
    C = melanger(C, (.660, .600, .490), dep * (.75 + .25 * bruit(V, 200, 4)))
    C = melanger(C, (.560, .290, .140), e * .8)
    couleurs(o, C)
    for s in (1, -1):
        A = smooth([(s * .0160, 0, .1130), (s * .0330, 0, .1150), (s * .0480, 0, .1020), (s * .0510, 0, .0740), (s * .0470, 0, .0440), (s * .0420, 0, .0380)], 80)
        t = norme(np.gradient(A, axis=0))
        nn = np.cross(t, [0, 1.0, 0])
        Y = np.array([[A[i] + nn[i] * math.cos(a) * .0052 * (1 - .20 * abs(math.sin(a)) * math.cos(a)) + np.array([0, 1.0, 0]) * math.sin(a) * .0082 for a in np.linspace(0, PI2, 28, endpoint=False)] for i in range(80)])
        Y = Y + .0007 * bruit(Y, 90, 3)[..., None]
        o = grid('anse', Y, te, close=True, sub=1)
        p = Y.reshape(-1, 3)
        C = melanger((.400, .180, .080), (.610, .330, .170), .5 + .5 * bruit(p, 34, 2))
        couleurs(o, melanger(C, (.640, .580, .470), np.clip(bruit(p, 40, 21) * 1.6 - .55, 0, .8)))
    # deux balanes et une petite coquille
    ca = mat('calcaire', (.70, .65, .55), .8, bump=.8, scale=300, var=.15)
    for a, z, q in ((-1.05, -.058, .0068), (-.86, -.066, .0050), (-1.22, -.070, .0042), (-2.35, .010, .0050)):
        rr = np.interp(z, [-.098, -.068, -.030, .004, .030], [.019, .036, .051, .057, .0545])
        p = np.array([rr * math.cos(a), rr * math.sin(a), z])
        d = norme(p * [1, 1, 0])
        bb = set(bpy.data.objects)
        lathe([(q, -.0008), (q * .92, q * .25), (q * .55, q * .85), (q * .42, q * .86), (q * .36, q * .40), (.0001, q * .35)], ca, 28, 1)
        for o in [o for o in bpy.data.objects if o not in bb]:
            o.location = tuple(p)
            o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
    pose([o for o in bpy.data.objects if o.parent is None], rot=(4, 20, 0), loc=(-.002, 0, .002), ech=1.06)
    return .152


def mosaique():
    """Éclat de mosaïque : un poisson sur fond clair, dont il manque la queue ; chaque tesselle est posée une à une."""
    r = np.random.default_rng(27)
    te = teinter(mat('tesselle', (.5, .5, .5), .42, var=0, bump=.25, scale=240))
    te.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .15
    mo = teinter(mat('mortier', (.5, .45, .4), .95, var=0, bump=.9, scale=170))
    an = np.linspace(0, PI2, 15, endpoint=False)
    co = np.array([.122, .112, .126, .108, .118, .104, .122, .126, .112, .124, .100, .116, .108, .094, .112])
    bord = lambda t: np.interp(t % PI2, np.r_[an, PI2], np.r_[co, co[:1]])
    # le poisson, tourné vers la gauche : dos et ventre en deux arcs ; la queue sort de l'éclat
    haut = lambda x: .0480 * np.sqrt(np.clip(1 - ((x + .004) / .074) ** 2, 0, 1)) ** 1.15 + .010 * np.clip((x - .048) / .04, 0, 1) + .006
    bas = lambda x: -.0450 * np.sqrt(np.clip(1 - ((x + .000) / .076) ** 2, 0, 1)) ** 1.15 - .010 * np.clip((x - .048) / .04, 0, 1) - .006
    incl = math.radians(-14)

    def tourne(x, z):
        return x * math.cos(incl) - z * math.sin(incl), x * math.sin(incl) + z * math.cos(incl)

    def couleur(x, z):
        x, z = tourne(x, z)
        h, b = haut(x), bas(x)
        if x > -.078 and b < z < h:
            u = (z - b) / (h - b)
            bd = min(h - z, z - b)
            if math.hypot(x + .052, z - .009) < .0046:
                return (.015, .014, .016)
            if math.hypot(x + .052, z - .009) < .0110:
                return (.800, .720, .540)
            if bd < .0050 or x < -.0725:
                return (.018, .070, .095)
            if abs(x + .030 - .35 * (z - .002) ** 2 / .02) < .0042:
                return (.640, .360, .075)
            if x < -.030:
                return (.060, .240, .275) if u > .40 else (.250, .440, .420)
            k = (x * 1.0 + .012 * math.sin(z * 90)) / .0155
            if u > .62:
                return (.026, .150, .190) if int(math.floor(k)) % 2 else (.050, .250, .280)
            if u > .34:
                return (.150, .400, .410) if int(math.floor(k + .5)) % 2 else (.640, .360, .075)
            return (.300, .500, .470) if int(math.floor(k)) % 2 else (.200, .430, .430)
        if -.020 < x < .036 and h <= z < h + .020 * (1 - abs((x - .008) / .028)) + .002:       # la nageoire
            return (.640, .360, .075) if int((x + .1) / .0085) % 2 else (.400, .180, .050)
        if -.012 < x < .024 and b - .013 * (1 - abs((x - .006) / .018)) - .001 < z <= b:
            return (.640, .360, .075)
        for y0 in (-.080, -.096):                                              # l'eau, deux filets ondulés
            if abs(z - y0 - .0055 * math.sin(x * 62)) < .0034:
                return (.090, .280, .310)
        return (.720, .650, .510)
    # une trame qui suit les contours : le long du poisson, puis en lignes
    pas = .0069
    P = []
    for i in range(-22, 23):
        for j in range(-22, 23):
            x, z = i * pas + r.normal(0, .0005), j * pas + (.5 * pas if i % 2 else 0) * .0 + r.normal(0, .0005)
            x2, z2 = x + .0022 * math.sin(z * 55), z + .0038 * math.sin(x * 42)
            if math.hypot(x2, z2) < bord(math.atan2(z2, x2)) - .0042:
                P.append((x2, z2, math.atan(.0038 * 42 * math.cos(x * 42)) * 1.0 + r.normal(0, .055)))
    V, F, C = [], [], []
    for x, z, a in P:
        if r.random() < .014:
            continue
        w, h = pas * .445 * r.uniform(.93, 1.05), pas * .445 * r.uniform(.93, 1.05)
        y = r.normal(0, .00035)
        ti = r.normal(0, .035, 2)
        coins = [(-w, -h), (w, -h), (w, h), (-w, h)]
        c = np.array(couleur(x, z)) * r.uniform(.80, 1.20) * (1 + r.normal(0, .03, 3))
        o0 = len(V)
        for rr_, yy in ((1.0, .0060), (1.0, -.0016), (.86, -.0030)):
            for u, v in coins:
                u, v = (u + r.normal(0, .00018)) * rr_, (v + r.normal(0, .00018)) * rr_
                V.append((x + u * math.cos(a) - v * math.sin(a), yy + y + ti[0] * u + ti[1] * v, z + u * math.sin(a) + v * math.cos(a)))
                C.append(c * (.75 if yy > -.001 else 1))
        for q in range(2):
            for k in range(4):
                F.append((o0 + q * 4 + k, o0 + q * 4 + (k + 1) % 4, o0 + q * 4 + 4 + (k + 1) % 4, o0 + q * 4 + 4 + k))
        F.append((o0 + 8, o0 + 9, o0 + 10, o0 + 11))
    objet('tesselles', np.array(V), F, te, np.clip(np.array(C), 0, 1), lisse=False)

    def dalle(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        q = np.hypot(x, z) - bord(np.arctan2(z, x)) - .0016 + .0040 * bruit(P, 45, 5) + .0022 * bruit(P, 120, 6) + .30 * np.clip(y - .006, 0, 1)
        return boite([q * .8, -y - .0008 + .0004 * bruit(P, 220, 3), y - .0260 + .0020 * bruit(P, 60, 4)], .0015)
    Vd, Fd = volume(dalle, (-.136, -.004, -.136), (.136, .032, .136), .0020)
    C = melanger((.360, .310, .250), (.600, .540, .450), .5 + .5 * bruit(Vd, 50, 2))
    C = melanger(C, (.420, .200, .110), np.clip((Vd[:, 1] - .010) / .004, 0, 1) * np.clip(bruit(Vd, 70, 9) * 3 - .9, 0, 1) * .8)      # tuileau pilé
    objet('dalle', Vd, Fd, mo, C)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(-14, 4, 22), loc=(.002, 0, .004), ech=1.12)
    return .152


def de():
    """Deux dés en os : des points cerclés, gravés à la pointe, les coins ronds d'avoir roulé ; les faces opposées font sept."""
    m = teinter(mat('os', (.7, .6, .45), .40, var=0, bump=.12, scale=130, sss=.12))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .15
    pts = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)], 5: [(-1, 1), (1, 1), (-1, -1), (1, -1), (0, 0)], 6: [(-1, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (1, -1)]}

    def un(a, faces, g):
        """faces : la valeur sur +X, +Y, +Z ; l'opposée est le complément à sept"""
        gr = []
        for ax, v in enumerate(faces):
            for s, val in ((1, v), (-1, 7 - v)):
                for u, w in pts[val]:
                    p = np.zeros(3)
                    p[ax] = s
                    p[(ax + 1) % 3], p[(ax + 2) % 3] = u * .50, w * .50
                    gr.append((p * a, ax))

        def champ(P):
            d = boite([np.abs(P[..., k]) - a for k in range(3)], a * .17)
            d = np.maximum(d, np.linalg.norm(P, axis=-1) - a * 1.50)
            d = d + .0007 * bruit(P, 45, g) + .0009 * np.clip(bruit(P * [1, 1, .22], 170, g + 1) - .42, 0, 1)
            for p, ax in gr:
                q = P - p
                e = np.sqrt(sum(q[..., k] ** 2 for k in range(3) if k != ax))
                pr = np.abs(q[..., ax])
                tr = np.minimum(np.maximum(e - a * .070, pr - a * .075), np.maximum(np.abs(e - a * .185) - a * .026, pr - a * .055))
                d = np.maximum(d, -tr)
            return d
        V, F = volume(champ, (-a * 1.06,) * 3, (a * 1.06,) * 3, a / 52)
        k = np.zeros(len(V))
        for p, ax in gr:
            q = V - p
            e = np.sqrt(sum(q[:, j] ** 2 for j in range(3) if j != ax))
            pr = a - np.abs(V[:, ax])
            k = np.maximum(k, (np.abs(q[:, ax]) < a * .3) * ((e < a * .090) | (np.abs(e - a * .185) < a * .042)) * np.clip((pr - a * .012) / (a * .03), 0, 1))
        C = melanger((.560, .420, .250), (.800, .700, .520), .5 + .5 * bruit(V, 28, g + 2))
        C = melanger(C, (.330, .200, .095), np.clip(bruit(V * [1, 1, .22], 170, g + 1) - .30, 0, 1) * .9)
        co = np.clip((np.linalg.norm(V, axis=1) - a * 1.34) / (a * .10), 0, 1)
        C = melanger(C, (.420, .270, .140), co * .45)
        return [objet('de', V, F, m, melanger(C, (.050, .030, .020), k * .92))]
    pose(un(.058, (3, 2, 6), 3), rot=(4, -4, 40), loc=(-.042, .006, -.020))
    pose(un(.044, (1, 4, 5), 9), rot=(0, 24, 24), loc=(.074, -.040, -.022))
    pose([o for o in bpy.data.objects if o.parent is None], loc=(.004, 0, .008), ech=1.12)
    return .152


def casque():
    """Casque de bronze : nasal droit, joues longues, une arête sur le crâne ; verdi par le temps, un nid de paille dedans."""
    m = teinter(mat('bronze', (.4, .3, .15), .36, .85, var=0, bump=.35, scale=110))
    b = m.node_tree.nodes['Principled BSDF']

    def forme(P, e=0.0):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        ym = y - .010 - .05 * np.clip(-z - .02, 0, 1)
        t = np.clip((.02 - z) / .12, 0, 1)
        rx = .070 - .010 * t + .012 * np.clip((-z - .078) / .05, 0, 1) * (y > .01)
        ry = .086 - .012 * t
        haut = np.sqrt((x / .070) ** 2 + (ym / .086) ** 2 + ((z - .020) / .082) ** 2) - 1
        cyl = np.sqrt((x / rx) ** 2 + (ym / ry) ** 2) - 1
        d = np.where(z > .020, haut, cyl) * .070
        ar = .0085 * np.exp(-(x / .0060) ** 2) * np.clip((z - .010) / .03, 0, 1)                 # l'arête du crâne
        fr = .0040 * np.exp(-((z - .026 - .012 * np.cos(x * 30)) / .0055) ** 2) * (y < .02)            # l'arcade
        return d - ar - fr + e

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        a = np.abs(x)
        d = np.maximum(forme(P), -forme(P, .0052))
        bas = -.112 + .040 * np.clip((y + .030) / .06, 0, 1) - .014 * np.clip((y - .045) / .04, 0, 1)
        d = np.maximum(d, bas - z)
        dev = y + .010                                                      # l'ouverture en T
        oe = np.sqrt(((a - .0265) / .0195) ** 2 + ((z - .0060 + .10 * (a - .026)) / .0125) ** 2) - 1
        oe = np.maximum(oe * .012, dev)
        fe = np.maximum.reduce([a - .0125 - .10 * np.clip(-z - .03, 0, 1), z - .002, dev])
        na = np.maximum.reduce([a - .0072 - .06 * np.clip(-z, 0, .05), -.050 - z])                # le nasal reste
        fe = np.maximum(fe, -na)
        d = np.maximum(d, -np.minimum(oe, fe))
        cr = np.linalg.norm((P - [.050, -.030, .070]) * [1, 1, 1], axis=-1) - .012                    # un coup, sur le côté
        return np.maximum(d, -cr * .0 - 9) + .0010 * bruit(P, 30, 3) + .0004 * bruit(P, 110, 4)
    V, F = volume(champ, (-.086, -.092, -.132), (.086, .110, .116), .00135)
    for c, q, h in (((.046, -.046, .062), .020, .0085), ((-.058, -.030, .040), .014, .0050), ((.058, .010, -.040), .016, .0050)):
        d = np.linalg.norm(V - c, axis=1)
        V = V - norme(np.array(c) - [0, .01, 0]) * (h * np.exp(-(d / q) ** 2 * 1.5))[:, None]
    x, y, z = V.T
    a = np.abs(x)
    de = forme(V, .0026) < 0
    b_ = .5 + .5 * bruit(V, 30, 6)
    C = melanger((.200, .115, .048), (.520, .340, .145), b_)
    ver = np.clip(bruit(V, 20, 9) * 1.3 + .42 + .35 * bruit(V, 75, 10), 0, 1)
    C = melanger(C, (.100, .265, .205), ver * .78)
    C = melanger(C, (.300, .470, .380), np.clip(bruit(V, 60, 13) * 1.6 - .65, 0, .7))
    oe = np.sqrt(((a - .0265) / .0195) ** 2 + ((z - .0060 + .10 * (a - .026)) / .0125) ** 2)
    li = np.exp(-((oe - 1.18) / .07) ** 2) * (y < -.01)
    C = melanger(C, (.60, .41, .18), np.clip(li + np.exp(-(x / .0030) ** 2) * (z > .03) * .7, 0, .8))
    C = np.where(de[:, None], C * [.30, .27, .22], C)
    o = objet('casque', V, F, m, C)
    me = o.data.attributes.new('metal', 'FLOAT', 'POINT')
    me.data.foreach_set('value', np.clip(.95 - ver * .75, 0, 1).astype(np.float32))
    n = m.node_tree.nodes.new('ShaderNodeAttribute')
    n.attribute_name = 'metal'
    m.node_tree.links.new(n.outputs['Fac'], b.inputs['Metallic'])
    # le nid : de la paille et de la terre, qui dépasse par l'ouverture, une plume bleue
    r = np.random.default_rng(6)
    pa = mat('paille', (.62, .43, .17), .65, var=.3)
    ne = teinter(mat('terre', (.3, .2, .1), .95, var=0, bump=1, scale=160))
    champ_objet('nid', Champ().oeuf((0, -.012, -.088), (.040, .040, .026), k=.01), .0022, ne, lambda V, N: melanger((.110, .070, .036), (.260, .175, .095), .5 + .5 * bruit(V, 120, 3)))
    for i in range(230):
        t = r.uniform(0, PI2)
        p = np.array([.030 * math.cos(t), -.018 + .034 * math.sin(t), -.080 + r.normal(0, .009)])
        d = norme(np.array([-math.sin(t), math.cos(t), r.normal(0, .35)]))
        l = r.uniform(.018, .042)
        q = p + d * l + np.array([0, -.004, r.normal(0, .004)])
        tube('brin', [tuple(p - d * l * .3), tuple((p + q) / 2 + r.normal(0, .003, 3)), tuple(q)], r.uniform(.00045, .0009), pa)
    for i in range(7):                                                     # quelques brins sortent par la fente
        p = np.array([r.uniform(-.009, .009), -.060, r.uniform(-.086, -.060)])
        q = p + np.array([r.normal(0, .012), -r.uniform(.010, .022), -r.uniform(.010, .030)])
        tube('brin', [tuple(p), tuple((p + q) / 2 + [0, 0, .004]), tuple(q)], r.uniform(.0005, .0010), pa)
    pm = teinter(mat('plume', (.02, .03, .08), .42, sheen=.3, var=0))
    remige((.003, -.062, -.074), (.34, -.50, -.80), (.3, -.8, .5), .058, .0066, pm, lambda v, s: np.array([.014, .040, .130]) * (1.7 - .8 * abs(s)) if v > .22 else np.array([.55, .52, .48]), courbe=.18, nv=34)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, 34), loc=(-.002, 0, .010), ech=1.16)
    studio(1.1)
    return .152


def chouette():
    """Chevêche : ronde, brune à gouttes blanches, sourcils clairs, deux yeux jaunes, sur un chapiteau tombé."""
    r = np.random.default_rng(44)
    T = dict(brun=(.200, .130, .078), clair=(.770, .700, .580), aile=(.165, .105, .062), face=(.560, .480, .370), patte=(.720, .650, .530))
    f = Champ()
    f.oeuf((0, .010, -.024), (.0480, .0430, .0560), k=.024, poil=.0130, teinte='brun', sens=(0, .25, -1), rot=Matrix.Rotation(.12, 3, 'X'))
    f.oeuf((0, -.004, .044), (.0440, .0350, .0310), k=.022, poil=.0090, teinte='brun', sens=(0, .8, -.4))
    f.paire('oeuf', (.0165, -.0270, .0455), (.0165, .0090, .0165), k=.010, poil=.0060, teinte='face', sens=(.7, .15, -.4))
    f.paire('oeuf', (.0440, .0140, -.020), (.0120, .0340, .0500), k=.010, poil=.0125, teinte='aile', sens=(0, .35, -.95), rot=Matrix.Rotation(.10, 3, 'X'))
    f.paire('cone', (.0155, -.006, -.070), (.0165, -.012, -.092), .0115, .0072, k=.010, poil=.0075, teinte='patte', sens=(0, -.1, -1))
    yeux = [toucher(f, (s * .0165, -.0240, .0480), (s * .30, -1, .06)) for s in (1, -1)]

    def robe(P, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 70, 3)
        dev = np.clip((-y - .006) / .008, 0, 1) * (z < .020)                    # le ventre clair, strié de brun
        C = melanger(C, T['clair'], dev * .92)
        st = np.clip(np.sin(P[:, 0] * 560 + 4 * n) * 2.0 + 1.4 * bruit(P * [1, 1, .4], 120, 5) - .75, 0, 1)
        C = melanger(C, T['brun'], dev * st * .85)
        C = melanger(C, T['clair'], np.clip(1 - np.abs(z - .0195 + .10 * x) / .0045, 0, 1) * (y < -.008) * .9)          # le collier
        go = np.clip(bruit(P * [1, 1, .75], 125, 8) * 3.2 - 1.15, 0, 1) * (y > -.018) * (z > .050)                        # le crâne piqueté
        C = melanger(C, T['clair'], go * .9)
        so = np.clip(1 - np.abs(z - .0600 - .34 * (x - .016)) / .0044, 0, 1) * (y < -.016) * (x > .003) * (x < .033)              # les sourcils
        C = melanger(C, (.86, .81, .72), so * .95)
        mo = np.clip(1 - np.abs(z - .0325) / .0045, 0, 1) * (y < -.020) * (x < .017)
        C = melanger(C, (.84, .79, .70), mo * .85)
        d = np.linalg.norm(np.stack([x, y, z], 1) - np.abs(yeux[0]) * [1, -1, 1], axis=1)
        return melanger(C, (.050, .034, .024), np.clip((.0112 - d) / .0018, 0, 1) * .85)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0088
            L = L * np.clip((d - .004) / .013, .30, 1)
        return g, L
    plumage(f, T, r, robe, ras, n=16000, nb=62000)
    pm = teinter(mat('remige', (.1, .07, .04), .6, sheen=.4, var=0))

    def aile(v, s):
        b = np.array([.150, .095, .055]) * (1.3 - .5 * abs(s))
        k = max(max(0, 1 - ((v - v0) / .055) ** 2) for v0 in (.30, .56, .82)) * (1 if abs(s) > .22 else .15)
        return melanger(b, np.array([.78, .71, .58]), min(1, k * 1.3) * .92)
    for s in (1, -1):
        for i in range(8):
            remige((s * (.0550 - .0010 * i), .012 + .0044 * i, -.010 - .0040 * i), (-s * .10, .26, -.96), (s, .15, .1), .072 - .0012 * i, .0082, pm, aile, .0052 + .0004 * i, f)
        for i in range(12):
            y, z = -.004 + .0092 * (i % 4) + .004 * (i // 4), .016 - .0040 * (i % 4) - .014 * (i // 4)
            remige((s * .0560, y, z), (-s * .02, .26, -.96), (s, .1, .1), .030, .0088, pm, lambda v, q: melanger(np.array([.155, .098, .058]) * (1.3 - .5 * abs(q)), np.array([.82, .75, .62]), .95 * max(0, 1 - ((v - .74) / .12) ** 2 - ((abs(q) - .45) / .34) ** 2)), .0085 - .0014 * (i // 4), f)
    for i in range(7):
        k = i - 3
        remige((k * .0046, .044, -.058), (k * .04, .22, -.97), (0, .9, .3), .046, .0086, pm, aile)
    be = mat('bec', (.560, .470, .200), .38, var=.15)
    nz = toucher(f, (0, -.030, .0415), (0, -1, 0))
    champ_objet('bec', Champ().cone(nz + [0, .004, .0020], nz + [0, -.0060, -.0020], .0046, .0034, k=.002).cone(nz + [0, -.0060, -.0020], nz + [0, -.0068, -.0092], .0032, .0007, k=.002), .0005, be)
    for s, e in zip((1, -1), yeux):
        oeil(e + np.array([-s * .0006, .0056, 0]), (s * .20, -1, -.02), .0100, (.860, .560, .030), pupille=(.42, .42))
    pa = mat('doigt', (.480, .400, .260), .5, bump=.6, scale=350, var=.2)
    for s in (1, -1):
        for a, l in ((-.45, .016), (0, .018), (.45, .016)):
            b0 = np.array([s * .0168, -.014, -.0955])
            e = b0 + np.array([math.sin(a) * l, -math.cos(a) * l, 0])
            tube('doigt', [tuple(b0), tuple((b0 + e) / 2 + [0, 0, .0026]), tuple(e)], .0026, pa)
            tube('griffe', [tuple(e), tuple(e + np.array([math.sin(a) * .003, -math.cos(a) * .004, .0004])), tuple(e + np.array([math.sin(a) * .005, -math.cos(a) * .006, -.0036]))], .0011, mat('gr', (.030, .024, .02), .3))
    pi = teinter(mat('pierre', (.4, .35, .3), .92, var=0, bump=.7, scale=150))
    pierre_taille((0, .004, -.1075), (.054, .048, .0085), pi, 8, ((.340, .300, .240), (.600, .540, .440)), pas=.0020, creux=.0020, rayon=.0045)

    def fut(P):                                                            # le tambour cannelé dessous
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        t = np.arctan2(y - .004, x)
        q = np.hypot(x, y - .004) - .0425 - .0016 * np.abs(np.sin(t * 10)) + .35 * np.clip(z + .122, 0, 1) * -1
        return boite([q, z + .114, -.150 - z + .004 * np.sin(x * 60) + .003 * bruit(P, 50, 3)], .002) + .0012 * bruit(P, 60, 4) + .0014 * np.clip(bruit(P, 110, 5) - .35, 0, 1)
    V, F = volume(fut, (-.056, -.050, -.158), (.056, .058, -.110), .0018)
    objet('fut', V, F, pi, melanger(melanger((.300, .262, .208), (.560, .500, .405), .5 + .5 * bruit(V, 36, 3)), (.440, .420, .250), np.clip(bruit(V, 42, 9) * 2.2 - 1.0, 0, .6)))
    pose(list(bpy.data.objects), rot=(0, 0, -20), loc=(0, 0, .036), ech=1.12)
    return .154


def sceau():
    """Lettre scellée : un parchemin plié, noué d'un cordon, un sceau de cire frappé d'une montagne, jamais brisé."""
    pa = teinter(mat('parchemin', (.7, .55, .35), .80, var=0, bump=.25, scale=120))
    ci = teinter(mat('cire', (.3, .05, .03), .30, var=0, bump=.10, scale=80, sss=.10))
    ci.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .35
    W, H = .122, .080

    def feuillet(Pf, g, ep=.0011, nu=90, nv=90, sale=.5):
        """Pf(u, v) -> point ; u, v dans 0..1"""
        X = np.array([[Pf(u, v) for u in np.linspace(0, 1, nu)] for v in np.linspace(0, 1, nv)])
        X = X + np.array([0, -1.0, 0]) * (.0011 * bruit(X, 18, g) + .0005 * bruit(X, 55, g + 1))[..., None]
        o = grid('pli', X, pa)
        P = X.reshape(-1, 3)
        u, v = np.tile(np.linspace(0, 1, nu), nv), np.repeat(np.linspace(0, 1, nv), nu)
        C = melanger((.500, .350, .190), (.745, .600, .400), np.clip(.55 + .55 * bruit(P, 22, g + 2), 0, 1))
        C = C * (1 + .06 * bruit(P * [.3, 1, 1], 300, 3))[:, None]
        bd = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
        C = melanger(C, (.330, .195, .090), np.clip(1 - bd / .045, 0, 1) * sale)
        C = melanger(C, (.400, .250, .120), np.clip(bruit(P, 34, g + 7) * 2 - 1.1, 0, .6))
        couleurs(o, C)
        s = o.modifiers.new('t', 'SOLIDIFY')
        s.thickness = ep
        return o
    feuillet(lambda u, v: ((u - .5) * 2 * W, .0040, (v - .5) * 2 * H), 3)
    for s in (1, -1):                                                      # les côtés, repliés d'abord
        feuillet(lambda u, v: (s * W * (1 - u * .62 * (1 - .10 * math.cos(v * 9))), -.0002 - .0052 * math.sin(min(1, u * 5) * math.pi / 2) + .0024 * u, (v - .5) * 2 * H * (1 - .02 * u)), 11 + s)
    ar = lambda u: .0045 * math.sin(u * 23) + .0025 * math.sin(u * 51)
    feuillet(lambda u, v: ((u - .5) * 2 * W * (1 - .012 * v), -.0030 - .0062 * math.sin(min(1, v * 5) * math.pi / 2) + .0020 * v, -H + .92 * H * v + ar(u) * v), 21, sale=.9)
    feuillet(lambda u, v: ((u - .5) * 2 * W * (1 - .955 * v), -.0052 - .0072 * math.sin(min(1, v * 5) * math.pi / 2) - .0022 * math.sin(v * 3), H - 1.26 * H * v + .3 * ar(u + .3) * v * (1 - v)), 31, sale=.95)
    # le cordon, croisé sous le sceau
    fi = mat('cordon', (.030, .120, .130), .7, sheen=.5, bump=.8, scale=500, var=.2)
    zc = -.012

    def corde(pts, R, n=260, tours=40):
        Q = smooth(pts, n)
        t = norme(np.gradient(Q, axis=0))
        n1 = norme(np.cross(t, [.1, 1.0, .05]))
        n2 = np.cross(t, n1)
        for i in range(3):
            a = np.linspace(0, tours, n) + i * PI2 / 3
            tube('toron', (Q + (n1 * np.cos(a)[:, None] + n2 * np.sin(a)[:, None]) * R * .52).tolist(), R * .58, fi)
    corde([(-W - .001, .004, zc + .004), (-W, -.0105, zc + .003), (-.060, -.0150, zc + .001), (0, -.0170, zc), (.060, -.0150, zc + .001), (W, -.0105, zc + .003), (W + .001, .004, zc + .004)], .0021)
    corde([(.004, .004, H + .001), (.004, -.0100, H), (.002, -.0165, .040), (0, -.0170, zc), (-.002, -.0135, -.050), (-.004, -.0080, -H), (-.004, .004, -H - .001)], .0021)
    for s in (1, -1):
        corde([(s * .006, -.0165, zc - .010), (s * .020, -.0190, zc - .036), (s * .026, -.0170, zc - .062), (s * (.034 + .004 * s), -.0140, zc - .084)], .0021, 120, 18)

    def montagne(poly, d, R):
        d.ellipse([*R(-.93, .93), *R(.93, -.93)], fill=120)
        d.ellipse([*R(-.84, .84), *R(.84, -.84)], fill=40)
        poly([(-.66, -.34), (-.30, .16), (-.18, .02), (.08, .50), (.34, .06), (.42, .14), (.68, -.34)], 215, droit=True)
        poly([(.08, .50), (.20, .27), (.12, .20), (.06, .28), (-.02, .18), (-.05, .26)], 255, droit=True)
        for i in range(3):
            y = -.44 - .10 * i
            w = .54 - .14 * i
            poly([(-w, y), (-w / 2, y + .035), (0, y), (w / 2, y + .035), (w, y), (w / 2, y - .02), (0, y - .05), (-w / 2, y - .02)], 200)
        for i in range(5):
            a = .75 + i * .41
            d.line([R(.08 + .30 * math.cos(a), .40 + .26 * math.sin(a)), R(.08 + .42 * math.cos(a), .40 + .36 * math.sin(a))], fill=190, width=22)
    rel = relief(montagne, 800, (3, 8))
    n = rel.shape[0]
    k = 420
    U = np.linspace(-1.35, 1.35, k)
    XX, ZZ = np.meshgrid(U, U, indexing='ij')
    t = np.arctan2(ZZ, XX)
    bord = 1.16 + .070 * np.sin(3 * t + 1) + .050 * np.sin(5 * t + 4) + .035 * np.sin(8 * t) + .10 * np.exp(-(np.angle(np.exp(1j * (t + 1.9))) / .22) ** 2)
    q = np.hypot(XX, ZZ)
    e = q / bord
    px, pz = np.clip(((XX + 1) / 2 * (n - 1)).astype(int), 0, n - 1), np.clip(((1 - ZZ) / 2 * (n - 1)).astype(int), 0, n - 1)
    RR = .0335
    ha = np.where(q < .97, .0036 + rel[pz, px] * .0044, .0036)
    bo = .0072 * np.exp(-((q - 1.055) / .075) ** 2)                         # le bourrelet chassé par le cachet
    h = (ha + bo) * np.sqrt(np.clip(1 - np.clip((e - .80) / .20, 0, 1) ** 2, 0, 1)) + .0003 * bruit(np.stack([XX, 0 * XX, ZZ], -1) * .1, 60, 3)
    P = np.stack([XX * RR, -.0165 - h, zc + ZZ * RR], -1)
    ok = e < .998
    id_ = np.arange(k * k).reshape(k, k)
    gg = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    F = np.stack([id_[1:, :-1], id_[1:, 1:], id_[:-1, 1:], id_[:-1, :-1]], -1)[gg]
    V = P.reshape(-1, 3)
    hh = np.clip(h.reshape(-1) / .0085, 0, 1)
    objet('cire', V, F, ci, melanger(melanger((.150, .018, .014), (.370, .058, .036), np.clip(hh * 1.1, 0, 1)), (.52, .15, .10), np.clip(hh - .80, 0, 1) * 1.6))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(-14, 8, 16), loc=(0, 0, .006), ech=1.10)
    return .152


TOUT = (monnaie, lierre, bouclier, lezard, amphore, mosaique, de, casque, chouette, sceau)
