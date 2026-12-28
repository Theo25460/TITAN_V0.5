"""Le village de l'Aube, vu de face, large de 42 mètres : une scène où l'on marche.

usage : village.py [--echelle .5] [--spp 32] [--passes ciel,matin…] [--seul couche,couche]
Les bâtiments viennent de tools/grand-jeu/batiments et tools/atlas-3d, sans modification. Ici : le terrain, les places, les ruines et les chantiers.
"""
from outils import *
import argparse
import monde

LAC = -1.15
hameau.LAC = LAC
SENTIERS = [
    [(-24, .9), (-18, .5), (-12, -.6), (-7, .2), (-2, -.9), (3, -.7), (8, .3), (13, -.5), (18, .4), (24, .9)],
    [(-7, .2), (-7.6, 2.6), (-8.4, 4.0)], [(-12, -.6), (-15.0, 3.0), (-16.6, 7), (-17.0, 13), (-17, 18)], [(3, -.7), (2.9, 1.6), (2.6, 2.6)],
    [(8, .3), (8.4, 3.0), (8.3, 5.4)], [(13, -.5), (15.0, 2.0), (16.0, 4.8)], [(-2, -.9), (-3.2, .6)], [(2.6, 5), (-.5, 8.4), (-6, 11.6), (-15.6, 12)], [(8.4, 3.0), (2.6, 5)],
]
PLACES = {                                                      # centre, sens, rayon aplani, hauteur
    'mur': (-10.2, 7.6, 22, 4.2, .05), 'auberge': (7.4, 8.8, -6, 6.4, .05), 'tour': (16.6, 8.0, -14, 3.4, .10), 'puits': (2.6, 3.6, 18, 2.0, 0), 'foyer': (-3.4, 1.7, 0, 2.6, 0), 'cloche': (-17.9, 8.6, 0, 1.5, 0),
}
PONTON = (-17.2, 18.6)


def rive(X):
    """La ligne d'eau : plus proche à gauche, là où est le ponton."""
    return np.interp(X, [-60, -24, -14, -6, 4, 20, 60], [20, 20, 20.5, 24, 27, 28, 30])


def hauteur(X, Y):
    X, Y = np.asarray(X, float), np.asarray(Y, float)
    b = rive(X)
    z = np.where(Y < b - 9, 0, -((np.clip(Y - b + 9, 0, 60) / 9) ** 1.35) * abs(LAC)) * 1.0
    z = z + np.clip(-3 - Y, 0, 30) * .015
    cote = np.clip((b + 2 - Y) / 12, .10, 1)
    z = z + (np.clip(np.abs(X) - 21, 0, 60) ** 1.2 * .20 * np.clip((Y - 3) / 7, 0, 1)) * cote
    z = z + (.075 * bruit2(X, Y, .42, 3) + .028 * bruit2(X, Y, 1.7, 8)) * np.clip((b + 3 - Y) / 5, .15, 1)
    for x, y, _, r, h_ in PLACES.values():
        w = np.exp(-(np.clip(np.hypot(X - x, Y - y) - r * .75, 0, 99) / 1.2) ** 2)
        z = z * (1 - w) + h_ * w
    return z - .06 * np.exp(-(hameau.distance(X, Y, SENTIERS[0]) / .9) ** 4)


hameau.hauteur = monde.hauteur = hauteur
h = hameau.h
monde.SITES['tour'] = (*PLACES['tour'][:2], PLACES['tour'][2], 3.4, PLACES['tour'][4])


def fouler(X, Y):
    b1, b2 = bruit2(X, Y, .55, 21), bruit2(X, Y, 1.9, 22)
    f = np.exp(-(np.clip(hameau.distance(X, Y, SENTIERS[0]) + .20 * b1 + .08 * b2, 0, 99) / 1.05) ** 4)
    for q in SENTIERS[1:]:
        f = np.maximum(f, .93 * np.exp(-(np.clip(hameau.distance(X, Y, q) + .13 * b1 + .08 * b2, 0, 99) / .62) ** 4))
    for n, (rx, ry, dy) in {'foyer': (2.7, 1.9, -.2), 'puits': (2.2, 1.6, -.2), 'auberge': (6.6, 2.0, -4.6), 'tour': (2.8, 2.6, -.8)}.items():
        x, y = PLACES[n][:2]
        f = np.maximum(f, .9 * np.exp(-((np.hypot((X - x) / rx, (Y - y - dy) / ry) + .10 * b1) ** 6)))
    return np.clip(f, 0, 1)


# ------------------------------------------------------------------ le sol, l'herbe, ce qui ne bouge jamais
def sol(M, A):
    c = dict(hameau.TEINTES['ete'], herbe=(.088, .128, .036), pre=(.074, .084, .035))
    m = mat('pre', c['pre'], .97, bump=1, scale=11, var=.35)
    o, X, Y, Z = terrain(hauteur, -46, 46, -9, 46, 900, m, 'pre')
    b1, b2, b3 = bruit2(X, Y, .55, 21), bruit2(X, Y, 1.9, 22), bruit2(X, Y, 5, 23)
    f = fouler(X, Y)
    bord = np.clip((Y - rive(X) + 1.5 + .5 * b1) / 1.3, 0, 1)
    hameau.salir(o, [(np.clip(b1 * .8 + .1, 0, .7), tuple(q * 1.25 for q in c['pre'])), (np.clip(bruit2(X, Y, 1.0, 26) - .2, 0, .6), tuple(q * .62 for q in c['pre'])),
                     (f * np.clip(.86 + .25 * b2, 0, 1), (.165, .122, .078)), (f * np.clip(.35 + .5 * b3, 0, .7), (.215, .168, .112)), (bord, (.135, .120, .095))])
    # le lac : la caméra ne le voit pas, le jeu dessine l'eau lui-même. Il cache quand même ce qui est dessous.
    e = mat('eau', (.02, .04, .045), .3)
    mesh('lac', [(-300, 14, LAC), (300, 14, LAC), (300, 400, LAC), (-300, 400, LAC)], [(0, 1, 2, 3)], e, smooth=False)['eau'] = 1
    lib = np.clip(1 - f * 1.15, 0, 1) * (Y < rive(X) - .8) * (np.abs(X) < 23 + (Y + 9) * .62)
    d = Y - OEIL[1]
    pres = np.exp(-np.clip(d - 32, 0, 99) / 22)
    semer(touffes('herbe', c['herbe'], .07, .19, 26, 5, 1), X, Y, Z, lib * (.35 + np.clip(b1 + .6, 0, 2)) * pres, 120000, .7, 1.45, 1)
    large = touffes('herbe-large', tuple(q * .95 for q in c['herbe']), .12, .26, 40, 4, 3, (.3, .9))
    for q in large.objects:
        q.data.transform(__import__('mathutils').Matrix.Diagonal((1.8, 1.8, .8, 1)))
    semer(large, X, Y, Z, lib * (Y > 3) * (.5 + np.clip(b1 + .5, 0, 2)), 70000, .7, 1.3, 2)
    haut_ = touffes('herbe-haute', c['haute'], .30, .66, 34, 4, 7, (.12, .55))
    loin = np.clip(hameau.distance(X, Y, SENTIERS[0]) / 4 - .3, 0, 1)
    semer(haut_, X, Y, Z, lib * np.clip(bruit2(X, Y, .35, 6) + b1 * .5 + .15, 0, 1.5) * (.12 + loin) * (.4 + .6 * (np.abs(Y - 4) > 5)), 9000, .5, 1.0, 3)
    for i, (n, col, k, g) in enumerate((('marguerites', (.72, .70, .62), 1100, 3), ('boutons-d-or', (.80, .55, .05), 800, 4), ('bleuets', (.10, .16, .46), 420, 5), ('pavots', (.60, .060, .030), 260, 6))):
        semer(hameau.fleurs_de_pre(n, col, .26, g), X, Y, Z, lib * np.clip(bruit2(X, Y, .6, 70 + i) - .2, 0, 1) * pres, k, .5, .9, 80 + i)
    ca = cailloux('cailloux-sentier', (.255, .230, .195))
    semer(ca, X, Y, Z, f * np.clip(b1 + .4, .05, 1) * (np.abs(X) < 26), 1700, .02, .08, 10, .4)
    semer(ca, X, Y, Z, bord * (Y < rive(X) + 2.5) * (np.abs(X) < 40) + 1e-9, 2600, .05, .34, 11, .4)
    from decor import roseaux
    semer(roseaux(col=(.150, .150, .060)), X, Y, Z, (np.abs(Y - rive(X) + .3) < 1.1) * (np.abs(X + 17) > 2.6) * np.clip(bruit2(X, Y, .5, 44) + .1, 0, 1), 230, .7, 1.05, 4, .05)
    # la lisière, des deux côtés
    ce = collection_cachee('sapins', [conifere(12, 40 + i, (.040, .064, .034), .06, .8, .22, .28) for i in range(3)])
    P = [(-24.5, 10, 1.0), (-27, 14, 1.2), (-23.2, 14.6, .85), (-30, 9, 1.25), (-28.5, 18, 1.1), (-32, 14, 1.3), (-35, 18, 1.3), (22.6, 12.5, .95), (25, 9.5, 1.1), (27, 14, 1.25), (24.2, 17, 1.05), (30, 11, 1.3), (29, 19, 1.2),
         (21.4, 21, 1.0), (33, 16, 1.3), (26, 23, 1.15), (18.8, 23.5, .8), (-22.0, 18.0, .7)]
    r = np.random.default_rng(31)
    inst(np.array([(x, y, h(x, y) - .1) for x, y, _ in P]), np.array([q * r.uniform(.9, 1.1) for *_, q in P]), ce, .015)
    # une troisième maison, tout au fond, que personne n'a encore relevée ; la clôture du pré ; le ponton
    groupe(hameau.ruine, M, 5.4, 4.4, 2.2, 1.9, 23, porte=1.2, fen=(-1.3,), pignon=(1, 0), usure=.75, loc=(1.6, 17.2, h(1.6, 17.2) - .1), rot=-24)
    hameau.barriere([(10.5, 14.6), (15.5, 15.6), (20.5, 14.4)], M, 1.7, .95, 3)
    hameau.barriere([(-23.0, 4.6), (-21.2, 9.4), (-20.4, 13.4)], M, 1.7, .95, 4)
    groupe(hameau.ponton, M, 1, A, loc=(*PONTON, 0), rot=4)
    return X, Y, Z


def lierres(M, base, sens, L_, l_, hh, graine=0, m=2600):
    r = np.random.default_rng(graine)
    a = math.radians(sens)
    for u0 in (r.uniform(-L_ * .42, -L_ * .15), r.uniform(L_ * .2, L_ * .45)):
        w = np.abs(r.normal(0, 1, m))
        u = u0 + r.normal(0, .55, m) * (1 + .3 * np.sin(w * 5))
        z = np.clip(hh * (1 - w * .5) + r.normal(0, .15, m), 0, hh)
        y = np.full(m, -l_ / 2 - .26)
        P = np.c_[base[0] + u * math.cos(a) - y * math.sin(a), base[1] + u * math.sin(a) + y * math.cos(a), base[2] + z]
        hameau.lierre(P, np.tile([math.sin(a), -math.cos(a), .25], (m, 1)), .085, M['vigne'])


# ------------------------------------------------------------------ les objets
def pose(n, f, *a, **k):
    x, y, s, r, z = PLACES[n]
    return groupe(f, *a, loc=(x, y, z), rot=s, **k)


def mur(M):
    pose('mur', hameau.ruine, M, 7.0, 5.0, 2.9, 2.7, 11, porte=-.6, fen=(1.5, -2.4), pignon=(1, 0), usure=.42)
    lierres(M, (*PLACES['mur'][:2], PLACES['mur'][4]), PLACES['mur'][2], 7, 5, 2.6, 9)


def foyer_base(M):
    x, y = PLACES['foyer'][:2]
    pi = mat('pierre-feu', (.115, .105, .095), .95, bump=1, scale=26, var=.35)
    bu = mat('buche', (.070, .046, .030), .9, bump=1, scale=22, var=.4)
    r = np.random.default_rng(6)
    for i in range(12):
        a, t = i / 12 * PI2, r.uniform(.15, .22)
        roche((x + .46 * math.cos(a), y + .46 * math.sin(a), t * .22), (t * 1.2, t, t * .8), pi, graine=20 + i, sub=4)
    for i in range(7):
        a = i / 7 * PI2 + r.normal(0, .15)
        u = np.array([math.cos(a), math.sin(a), 0])
        o = np.array([x, y, 0])
        tube('buche', [tuple(o + u * .36 + [0, 0, .05]), tuple(o + u * .14 + [0, 0, .14]), tuple(o - u * .03 + [0, 0, .26])], .034 * r.uniform(.8, 1.2), bu)
    for i in range(46):
        a, d, t = r.uniform(0, PI2), .22 * math.sqrt(r.random()), r.uniform(.02, .05)
        roche((x + d * math.cos(a), y + d * math.sin(a), .035), (t, t, t * .7), mat_braise(), graine=60 + i, sub=2)


def mat_braise():
    return bpy.data.materials.get('braise') or mat('braise', (.12, .05, .03), 1, emit=((1, .20, .025), 7), var=.3)


def bancs(M):
    """Deux troncs autour du feu : Isaure s'assoit sur celui de gauche."""
    x, y = PLACES['foyer'][:2]
    c = Chantier(M, None, 77)
    for (ax, ay), (bx, by), r in (((-2.1, .15), (-.85, 1.05), .20), ((.95, 1.2), (2.2, .5), .19)):
        c.rond([(x + ax, y + ay, r * .9), (x + (ax + bx) / 2, y + (ay + by) / 2, r * .94), (x + bx, y + by, r * .9)], r, r * .94, 'ecorce-b', 14)
    c.poser()


def souches_de_la_tour(M):
    """Ce qui reste de la tour : quatre troncs cassés, la plate-forme par terre."""
    c = Chantier(M, None, 301)
    r = c.r
    for i, (x, y) in enumerate(((-1.75, -1.75), (1.75, -1.75), (1.75, 1.75), (-1.75, 1.75))):
        H = (1.5, .9, 2.9, 2.1)[i]
        c.rond([(x, y, -.4), (x * .94 + r.normal(0, .04), y * .94, H * .6), (x * .88 + r.normal(0, .08), y * .88, H)], .13, .10, 'ecorce-b', 11)
        c.pave((x, y, .02), (.62, .55, .34), 'moellon', r.uniform(0, 90))
    for i in range(13):
        a, d = r.uniform(0, 360), r.uniform(.2, 1.9)
        p = np.array([r.uniform(-1.6, 1.7), r.uniform(-1.9, 1.2), .10 + .05 * (i % 4)])
        u = rotation(a) @ V3(r.uniform(.6, 1.2), 0, r.normal(0, .10))
        c.bois(p - u, p + u, .19, .04, 'bois-gris', casse=1)
    c.rond([(-2.6, -2.2, .12), (.4, -2.7, .16), (2.4, -2.3, .5)], .12, .09, 'ecorce-b', 11)
    c.poser()


def ruine_auberge(M):
    """Avant l'auberge : la salle sans chaume, son grand pignon et sa cheminée."""
    hameau.ruine(M, 6.2, 4.8, 2.45, 3.0, 31, porte=0.0, fen=(1.9, -1.9), pignon=(1, 0), usure=.5)
    c = Chantier(M, None, 102)
    c.cheminee(-2.75, .55, -.2, 5.6, 1.55, .92, prof=1.15, exp=2.2, coiffe=False)
    x0, x1, y0, y1 = 3.3, 8.2, -3.1, 2.9
    c.mur((x1 - .25, y0), (x1 - .25, y1), 0, lambda s, z: z < np.interp(s, [0, 1.5, 3.4, 4.6, 6.2], [.7, 1.1, 2.6, 1.8, 1.6]) + .13 * np.sin(s * 5), 3.7)
    c.mur((x1, y1), (x0, y1), 0, lambda s, z: z < np.interp(s, [0, 1.2, 2.6, 4.9], [1.7, 2.1, 1.2, .7]) + .12 * np.sin(s * 4), 3.0)
    gravats(c, (5.6, -1.5, 0), 34, 1.6, graine=2)
    gravats(c, (0, -3.3, 0), 22, 1.4, graine=5)
    c.poser()


def echafaudage(M, x0, x1, y, H, graine=0):
    """Le chantier : perches, traverses, planches, une échelle, un tas de bois neuf, un tréteau."""
    c = Chantier(M, None, 400 + graine)
    r = c.r
    n = max(2, round((x1 - x0) / 1.9))
    X = np.linspace(x0, x1, n + 1)
    for yy in (y, y - 1.05):
        for x in X:
            c.rond([(x + r.normal(0, .03), yy, -.3), (x + r.normal(0, .04), yy, H / 2), (x + r.normal(0, .05), yy, H + r.uniform(.2, .7))], .055, .042, 'bois-clair', 8)
        for z in np.arange(1.9, H + .1, 1.9):
            c.rond([(x0 - .4, yy - .06, z), (x1 + .4, yy - .06, z + r.normal(0, .04))], .045, .04, 'bois-clair', 8)
    for z in np.arange(1.9, H + .1, 1.9):
        for x in X:
            c.rond([(x + .06, y + .15, z + .07), (x + .06, y - 1.25, z + .07)], .04, .036, 'bois-clair', 8)
            c.ligature((x, y - 1.05, z), (0, 0, 1), .06, 5)
        for k in range(4):
            c.bois((x0 - .2, y - .15 - k * .25, z + .14), (x1 + .2, y - .15 - k * .25, z + .14 + r.normal(0, .015)), .23, .04, 'bois-neuf')
    c.rond([(X[0], y - 1.1, .2), (X[1], y - 1.1, min(H, 3.6))], .04, .036, 'bois-clair', 8)
    c.echelle((x1 - .9, y - 2.0, 0), (x1 - .7, y - 1.15, min(H, 1.9) + .8))
    for i in range(9):
        c.bois((x0 + .1, y - 2.5 - .22 * (i % 4), .10 + .09 * (i // 4)), (x0 + 2.7 + r.normal(0, .1), y - 2.5 - .22 * (i % 4), .10 + .09 * (i // 4)), .19, .07, 'bois-neuf')
    c.poser()


def panneau_de_route(M):
    c = Chantier(M, None, 55)
    x, y = 19.6, 2.6
    c.rond([(x, y, -.3), (x + .03, y, 1.2), (x - .02, y, 2.5)], .085, .075, 'ecorce-b', 9)
    for z, s, a, l, g in ((2.12, 1, 7, 1.15, 1), (1.72, -1, 4, .95, 2)):           # deux planches taillées en flèche : la vallée, le village
        F = [(-.28, -.13), (l - .2, -.12), (l, .01), (l - .21, .14), (-.26, .12)]
        q = math.radians(a)
        V = [(x + s * (u * math.cos(q) - v * math.sin(q)), y - .10 - e, z + u * math.sin(q) + v * math.cos(q)) for e in (0, .045) for u, v in F]
        mesh('fleche', V, [(0, 1, 2, 3, 4), (5, 6, 7, 8, 9), *[(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)]], mat(f'planche-f{g}', (.30, .215, .125), .8, bump=.7, scale=18, var=.4), smooth=False)
    c.pave((x - .25, y - .2, .05), (.5, .4, .3), 'moellon', 20)
    c.pave((x + .3, y - .15, .04), (.4, .34, .26), 'moellon', 60)
    c.poser()


def cloche_du_ponton(M):
    """La potence et sa cloche : c'est elle qui arrête le Héron. Le battant bouge dans le jeu, la cloche est donc une couche à part."""
    x, y, _, _, z = PLACES['cloche']
    c = Chantier(M, None, 56)
    c.bois((x + .95, y, z - .3), (x + .95, y, z + 3.05), .20, .20, 'bois')
    c.bois((x + 1.15, y, z + 2.85), (x - .75, y, z + 2.85), .17, .17, 'bois')
    c.bois((x + .95, y, z + 2.0), (x + .15, y, z + 2.80), .11, .11, 'bois')
    for q, w in (((x + .95, y - .3), (.6, .5, .4)), ((x + 1.25, y + .1), (.5, .45, .3)), ((x + .6, y + .1), (.45, .4, .3))):
        c.pave((*q, z + .1), w, 'moellon', 30)
    c.poser()


def cloche_seule(M):
    from tour_guet import cloche
    x, y, _, _, z = PLACES['cloche']
    c = Chantier(M, None, 57)
    cloche(c, (x - .35, y, z + 2.60), .52)
    c.corde((x - .35, y, z + 1.85), (x - .33, y - .02, z + .75), .0, .016)
    c.poser()


def tilleul(M):
    c = hameau.TEINTES['ete']
    t = hameau.feuillus(11.5, 3, c['feuilles'], 1.35, .92, 'tilleul')
    t.location = (12.6, 12.6, h(12.6, 12.6) - .1)


def chene(M):
    """Le grand arbre derrière le feu : le repère du village, on le voit de partout."""
    t = hameau.feuillus(11.0, 8, (.062, .092, .026), 1.25, 1.12, 'chene')
    t.location = (-3.6, 12.4, h(-3.6, 12.4) - .1)
    t.rotation_euler = (0, 0, 2.1)


def camp(M):
    """Là où Isaure dort : une toile tendue contre le vent, ses affaires. On comprend qu'elle est seule, et depuis un moment."""
    c = Chantier(M, None, 91)
    r = np.random.default_rng(12)
    x0, x1, y0 = -7.6, -5.0, 3.5
    for x in (x0, x1):
        c.rond([(x, y0, -.2), (x + r.normal(0, .03), y0, 1.0), (x + r.normal(0, .04), y0, 1.98)], .045, .036, 'ecorce-b', 8)
        c.rond([(x, y0, 1.86), (x + (.5 if x > -6 else -.5), y0 - 1.15, .02)], .009, .009, 'ecorce-b', 5)
        c.rond([(x, y0 + 1.75, .02), (x, y0 + 1.75, .30)], .03, .02, 'ecorce-b', 6)
    c.rond([(x0 - .2, y0, 1.87), (x1 + .2, y0, 1.90)], .035, .032, 'ecorce-b', 8)
    U, V = np.meshgrid(np.linspace(0, 1, 40), np.linspace(0, 1, 26))
    creux = .13 * np.sin(math.pi * U) * np.sin(math.pi * V) + .02 * np.sin(U * 19 + V * 4) * V
    P = np.stack([x0 - .12 + U * (x1 - x0 + .24), y0 - .22 + V * 2.0, 1.93 - .16 * (V < .12) * (1 - V / .12) - 1.72 * np.clip(V - .1, 0, 1) - creux], 2)
    grid('toile', P, mat('toile-camp', (.40, .345, .255), .95, bump=.5, scale=60, var=.35))
    c.caisse((-7.2, 3.05, 0), (.62, .42, .40), 14)
    c.caisse((-7.05, 3.12, .41), (.44, .34, .28), -12)
    c.tonneau((-8.05, 2.75, 0), .26, .72)
    grid('paillasse', np.stack([-5.7 + (U - .5) * 1.75, 4.2 + (V - .5) * .78, .10 + .07 * np.sin(math.pi * U) ** .3 * np.sin(math.pi * V) ** .3 + .012 * np.sin(U * 31) * np.sin(V * 13)], 2), mat('laine', (.30, .10, .07), .95, bump=.6, scale=40, var=.3))
    c.poser()


def charrette(M):
    """Une charrette qui n'est jamais repartie : une roue manque, l'autre est posée contre."""
    c = Chantier(M, None, 92)
    x, y, a = 13.0, 1.5, math.radians(16)
    R = lambda u, v, z: V3(x + u * math.cos(a) - v * math.sin(a), y + u * math.sin(a) + v * math.cos(a), z)
    pente = lambda u: .62 + .24 * u
    for v in np.linspace(-.52, .52, 6):
        c.bois(R(-1.1, v, pente(-1.1)), R(1.05, v, pente(1.05)), .19, .035, 'bois-gris')
    for v in (-.62, .62):
        c.bois(R(-1.15, v, pente(-1.15) + .06), R(2.2, v * .8, pente(2.2) - .04), .09, .08, 'bois')
        c.bois(R(-1.1, v, pente(-1.1) + .33), R(1.0, v, pente(1.0) + .30), .16, .03, 'bois-gris')
        for u in (-1.0, 0, .95):
            c.bois(R(u, v, pente(u)), R(u, v * 1.03, pente(u) + .46), .06, .05, 'bois')
    n = np.array(R(0, 1, 0)) - np.array(R(0, 0, 0))
    roue_charrette(c, R(.15, .80, .56), tuple(n))
    roue_charrette(c, R(-.75, -1.0, .53), tuple(n + np.array([.05, 0, .30])))
    for u, v in ((-.95, -.4), (-.9, .4)):
        c.pave(R(u, v, .14), (.42, .36, .26), 'moellon', 30)
    c.poser()


def barque_au_ponton(M):
    """La barque du pêcheur, si on l'a ramenée : amarrée, encore crevée."""
    g = hameau.barque(M, (-13.6, 17.4), 74, 'volet-bleu')
    g.rotation_euler = (0, math.radians(-7), math.radians(74))
    c = Chantier(M, None, 72)
    c.corde((-15.3, 17.6, LAC + .45), (-16.4, 17.8, LAC + 1.0), .12, .016)
    c.poser()


def avant(M):
    """Les herbes tout près de l'œil : elles passent devant nous quand on avance."""
    X = np.linspace(-24, 24, 1200)
    Y = np.linspace(-11.2, -9.3, 60)
    X, Y = np.meshgrid(X, Y)
    Z = hauteur(X, Y)
    c = hameau.TEINTES['ete']
    b = np.clip(bruit2(X, Y, .30, 61) + .25, 0, 1)
    semer(touffes('avant-haute', c['haute'], .45, .95, 30, 4, 17, (.12, .55)), X, Y, Z, b ** 3 + 1e-6, 900, .55, 1.05, 5)
    semer(touffes('avant-large', tuple(q * .9 for q in c['herbe']), .25, .5, 40, 4, 13, (.3, .9)), X, Y, Z, b ** 3 + .01, 700, .7, 1.4, 6)
    for i, (n, col, k) in enumerate((('a-marguerites', (.72, .70, .62), 130), ('a-pavots', (.60, .060, .030), 60), ('a-bleuets', (.10, .16, .46), 70))):
        semer(hameau.fleurs_de_pre(n, col, .5, 13 + i), X, Y, Z, np.clip(bruit2(X, Y, .5, 90 + i), 0, 1), k, .8, 1.3, 95 + i)


def construire():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    A = dict(hameau.AMB['jour'], saison='ete', vitres=1.0)
    M = matieres(A)
    M['nuit'] = 1.6
    M['flamme-l'] = mat('gj-flamme', (1, .6, .2), 1, emit=((1, .47, .13), 26), var=0)
    from auberge import auberge
    from tour_guet import tour
    K = Couches()
    K.sol = K.ajoute('sol', sol, M, A)
    K.ajoute('mur', mur, M)
    K.ajoute('foyer', foyer_base, M)
    K.ajoute('bancs', bancs, M)
    K.ajoute('puits-0', lambda: pose('puits', hameau.puits, M, 0, A))
    K.ajoute('puits-1', lambda: pose('puits', hameau.puits, M, 1, A))
    K.ajoute('auberge-0', lambda: pose('auberge', ruine_auberge, M))
    K.ajoute('auberge-1', lambda: pose('auberge', auberge, M, A, 1))
    K.ajoute('auberge-chantier', lambda: pose('auberge', echafaudage, M, -3.4, 3.4, -3.0, 3.9))
    K.ajoute('tour-0', lambda: pose('tour', souches_de_la_tour, M))
    K.ajoute('tour-1', lambda: pose('tour', tour, M, A, 1))
    K.ajoute('tour-chantier', lambda: pose('tour', echafaudage, M, -2.1, 2.1, -2.5, 5.7, 3))
    K.ajoute('cloche-bois', cloche_du_ponton, M)
    K.ajoute('cloche', cloche_seule, M)
    K.ajoute('panneau', panneau_de_route, M)
    K.ajoute('tilleul', tilleul, M)
    K.ajoute('chene', chene, M)
    K.ajoute('camp', camp, M)
    K.ajoute('charrette', charrette, M)
    K.ajoute('barque-p', barque_au_ponton, M)
    K.ajoute('avant', avant, M)
    K.fini()
    # le feu de camp éclaire tout ce qui l'entoure : sa lampe est une lumière à part
    x, y = PLACES['foyer'][:2]
    K.lampes['foyer'] = [lampe((x, y, .62), 300, (1, .47, .16), .16, 'feu'), lampe((x + .05, y - .1, 1.1), 90, (1, .52, .20), .14, 'feu')]
    for o in K.c['sol']:
        if o.get('eau'):
            K.eau = o
    return K


# l'état du village au premier soir : c'est lui qui donne les ombres des autres couches
DEPART = {'sol', 'mur', 'foyer', 'bancs', 'puits-0', 'auberge-0', 'tour-0', 'cloche-bois', 'cloche', 'panneau', 'tilleul', 'chene', 'camp', 'charrette'}
FRERES = {'puits-1': 'puits-0', 'auberge-1': 'auberge-0', 'tour-1': 'tour-0', 'auberge-chantier': 'auberge-0', 'tour-chantier': 'tour-0'}
OBJETS = ['mur', 'foyer', 'bancs', 'puits-0', 'puits-1', 'auberge-0', 'auberge-1', 'auberge-chantier', 'tour-0', 'tour-1', 'tour-chantier', 'cloche-bois', 'cloche', 'panneau', 'tilleul', 'chene', 'camp', 'charrette', 'barque-p', 'avant']
AVEC_FEUX = {'auberge-1', 'tour-1'}
AVEC_FOYER = {'camp', 'chene', 'mur', 'foyer', 'bancs', 'puits-0', 'puits-1', 'auberge-0', 'auberge-1'}


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--echelle', type=float, default=.5)
    a.add_argument('--spp', type=int, default=32)
    a.add_argument('--passes')
    a.add_argument('--seul')
    o = a.parse_args()
    t = time.time()
    K = construire()
    print('scène', round(time.time() - t), 's', flush=True)
    passes = o.passes.split(',') if o.passes else list(PASSES) + ['feux', 'foyer']
    couches = o.seul.split(',') if o.seul else ['sol', *OBJETS, 'ombre-auberge-1', 'ombre-tour-1', 'ombre-puits-1']
    K.eau.hide_render = False
    bati = set(FRERES)
    lots = [({n: None}, DEPART | ({n} - {'avant'})) for n in couches if n == 'sol']
    lots += [(g, DEPART) for g in K.grouper([n for n in couches if n in OBJETS and n not in bati])]
    lots += [(g, (DEPART - {FRERES[n] for n in g}) | set(g)) for g in K.grouper([n for n in couches if n in bati])]
    lots += [({n: None}, (DEPART - {FRERES[n[6:]]}) | {n[6:]}) for n in couches if n.startswith('ombre-')]
    for k, (g, presentes) in enumerate(lots):
        noms = list(g)
        n = noms[0]
        sol_ = n == 'sol' or n.startswith('ombre-')
        if n == 'sol':
            cadre = [0, 20, LARG, HAUT]
        elif sol_:                                              # l'ombre portée déborde de l'objet, surtout au sol
            cadre = K.boite([n[6:]], .35)
            w = cadre[2] - cadre[0]
            cadre = [max(0, cadre[0] - w // 3), HORIZON + 60, min(LARG, cadre[2] + w // 3), min(HAUT, cadre[3] + 60)]
        for p in passes:
            q = [m[6:] if m.startswith('ombre-') else m for m in noms]
            if p == 'feux':
                q = [m for m in q if m in AVEC_FEUX]
            if p == 'foyer' and n != 'sol':
                q = [] if sol_ else [m for m in q if m in AVEC_FOYER]
            if not q:
                continue
            boites = None if sol_ else {m: g[m] for m in q}
            if boites:
                b = np.array(list(boites.values()))
                cadre = [int(b[:, 0].min()), int(b[:, 1].min()), int(b[:, 2].max()), int(b[:, 3].max())]
            K.montre(['sol'] if sol_ else q, presentes)
            K.eau.is_holdout = True
            K.eclaire(p, ['foyer'] if p == 'foyer' else q)
            c = [LARG // 2 - 1500, HORIZON + 40, LARG // 2 + 900, HAUT] if p == 'foyer' and n == 'sol' else cadre
            K.calcule(n if sol_ else f'groupe-{noms[0]}', p, c, o.echelle, o.spp, 3 if p in SOLEILS else 4, boites)
