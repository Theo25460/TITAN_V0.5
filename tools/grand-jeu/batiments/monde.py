"""La vallée où tiennent les huit bâtiments : un seul terrain, celui du hameau (F24) élargi, et les maisons déjà livrées à leur place exacte.

usage : monde.py nom-niveau[-abime|-repare] … [--lumiere matin] [--echelle .5] [--spp 48] [--zone x0,y0,x1,y1] [--nu]
        monde.py village-1 village-3 --lumiere jour
Avant : `python ../../atlas-3d/hameau.py fond matin jour soir nuit` et, pour les habitants, `python ../../atlas-3d/habitants.py`.
"""
from pieces import *
import argparse
import importlib
import hameau
import lointain
from hameau import AMB, monde as ciel_du_lac
from human import grid
from decors import sun
from scipy.ndimage import map_coordinates

ICI = os.path.dirname(os.path.abspath(__file__))

# ------------------------------------------------------------------ le plan : place, sens (0 : la façade nous regarde), rayon aplani, hauteur du sol
SITES = {
    'auberge': (-14.7, 13.5, 22, 8.6, 1.25),
    'marche': (15.0, 9.2, 6, 7.6, 1.50),
    'ecurie': (-25.6, 30.6, 38, 9.0, .95),
    'forge': (18.2, 30.4, 4, 7.4, .55),
    'infirmerie': (-14.6, 42.4, 28, 7.6, -.35),
    'taniere': (22.5, 42.5, 6, 5.4, .55),
    'tour': (-25.0, 52.0, 24, 6.8, 2.0),
    'remparts': (1.9, .6, 0, 0, 0),
}
CHEMIN = [(3.4, -40), (2.4, -14), (1.9, -2), (1.9, 5), (1.5, 11), (-.4, 16), (-.7, 20), (.2, 26), (.5, 31), (-.4, 38), (-.9, 46), (-6.2, 52.5), (-12.6, 57.4)]
BRANCHES = hameau.BRANCHES + [[(.4, 12.5), (-4.0, 13.0), (-8.0, 9.4), (-11.4, 6.6)], [(1.2, 11.5), (6.6, 7.4), (12.4, 5.4)], [(.2, 25.0), (6, 24.4), (12, 23.6), (15.6, 23.2)],
                              [(-.6, 20), (-8, 23.4), (-14, 25.8), (-20.4, 27.0)], [(-.4, 37.5), (-7, 38.2), (-12.6, 37.2)], [(-12.6, 37.2), (-19, 45), (-23.4, 48)], [(.4, 33.5), (9, 36.5), (16, 37.6), (20.4, 38.0)]]
RUISSEAU = [(46, 15), (36, 20.5), (29.0, 23.4), (25.6, 26.6), (25.0, 30.5), (26.8, 35.5), (27.6, 41), (26.0, 48), (22.5, 55), (19.0, 61), (17, 70)]
TERTRES = list(hameau.TERTRES) + [(x, y, r_, z) for x, y, _, r_, z in SITES.values() if r_]


def profil(Y):
    return np.interp(Y, [-60, -20, -5, 6, 12, 19, 27, 34, 46, 55, 59.5, 63, 90], [4.6, 3.6, 3.0, 2.0, 1.35, .6, .1, -.15, -1.35, -2.35, -2.95, -4.2, -9])


def hauteur(X, Y):
    X, Y = np.asarray(X, float), np.asarray(Y, float)
    z = profil(Y)
    cote = 1 - .82 * np.clip((Y - 48) / 10, 0, 1)
    z = z + (np.clip(-X - 27, 0, 60) ** 1.25 * .20 + np.clip(X - 28, 0, 60) ** 1.25 * .17) * cote
    z = z + (.12 * bruit2(X, Y, .36, 3) + .035 * bruit2(X, Y, 1.7, 8)) * np.clip((62 - Y) / 6, 0, 1)
    for x, y, r, h_ in TERTRES:
        w = np.exp(-(np.clip(np.hypot(X - x, Y - y) - r * .72, 0, 99) / (1.3 + .10 * r)) ** 2)
        z = z * (1 - w) + h_ * w
    w = np.exp(-(np.clip(np.hypot(X - hameau.PLACE[0], Y - hameau.PLACE[1]) - 2.6, 0, 99) / 1.6) ** 2)
    z = z * (1 - w)
    if getattr(hameau, 'BUTTE', None):
        z = z + hameau.BUTTE(X, Y)
    d = hameau.distance(X, Y, RUISSEAU)
    b = profil(Y) - .55
    k = np.exp(-(d / 1.35) ** 4)
    z = z * (1 - k) + np.minimum(z, b - .25) * k
    return z - .07 * np.exp(-(hameau.distance(X, Y, CHEMIN) / .8) ** 4)


hameau.hauteur = hauteur                                     # le potager, la clôture et le linge du hameau se posent sur ce terrain-ci
h = hameau.h


# ------------------------------------------------------------------ les vues : d'où l'on regarde chaque bâtiment, dans son propre repère (mètres)
VUES = {
    'auberge': dict(oeil=(5.4, -20.5, 4.6), vers=(.7, 0, 3.0), mm=31),
    'forge': dict(oeil=(5.2, -19.5, 3.9), vers=(1.05, .2, 2.95), mm=33),
    'ecurie': dict(oeil=(3.6, -20.5, 4.8), vers=(-1.7, 0, 2.7), mm=(35, 31, 28)),
    'infirmerie': dict(oeil=(8.2, -17.6, 4.2), vers=(1.7, 0, 2.9), mm=(35, 33, 31)),
    'marche': dict(oeil=(-4.6, -18.5, 3.2), vers=(.1, 0, 2.9), mm=(40, 33, 29)),
    'taniere': dict(oeil=(-3.8, -13.5, 2.7), vers=(.3, .2, 1.75), mm=(40, 35, 31)),
    'tour': dict(oeil=(7.4, -19.5, 3.4), vers=(.5, 0, 5.9), mm=26),
    'remparts': dict(oeil=(-6.4, -17.0, 3.9), vers=(.1, 0, 3.15), mm=29),
}
VUES_ETAT = {'auberge': dict(oeil=(14.0, -18.8, 6.2), vers=(4.6, -.6, 3.1), mm=31)}      # le toit percé de l'aile se voit de la droite
FORMAT = {k: (1200, 960) for k in VUES}
FORMAT['tour'] = (1200, 960)
VILLAGE = dict(oeil=(-1.0, -37.0, 38.0), vers=(.4, 25.0, 10.0), mm=29, taille=(1600, 1200))


def pente(nom):
    """La hauteur du terrain sous un bâtiment, dans son repère : ce qui se pose dehors suit la pente au lieu de flotter."""
    x0, y0, s, r_, z = SITES[nom]
    z, s = z if r_ else h(x0, y0), math.radians(s)
    return lambda x, y: min(0.0, float(h(x0 + x * math.cos(s) - y * math.sin(s), y0 + x * math.sin(s) + y * math.cos(s))) - z)


def dans_le_monde(nom, p):
    x, y, rot, _, z = SITES[nom]
    z = z if SITES[nom][3] else h(x, y)
    return V3(x, y, z) + rotation(rot) @ np.asarray(p, float)


# ------------------------------------------------------------------ l'eau du ruisseau
def ruisseau(M):
    P = np.array(RUISSEAU, float)
    lo = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    t = np.linspace(0, lo[-1], 220)
    x, y = (gaussian_filter(np.interp(t, lo, P[:, i]), 5, mode='nearest') for i in (0, 1))
    dx, dy = np.gradient(x), np.gradient(y)
    n = np.hypot(dx, dy)
    z = profil(y) - .55 + .06
    z = np.maximum(np.minimum.accumulate(z), hameau.LAC + .01)
    G = np.array([[(x[i] - dy[i] / n[i] * u, y[i] + dx[i] / n[i] * u, z[i] + .012 * math.sin(i * 1.3 + u * 5)) for u in np.linspace(-1.5, 1.5, 13)] for i in range(len(t))])
    m = mat('ruisseau', (.030, .050, .044), .07, var=.1)
    q = Noeuds(m)
    o = q.n('TexCoord').outputs['Object']
    q.relief((q.bruit(o, 2.6, 6, .6), .35, .06), (q.bruit(o, 14, 4), .22, .012))
    grid('ruisseau', G, m)
    r = np.random.default_rng(12)
    C, X, T = [], [], []
    for i in range(210):
        k = r.integers(4, 215)
        g = r.choice([-1, 1]) * r.uniform(.75, 1.75)
        a = r.uniform(.14, .50)
        C.append((x[k] - dy[k] / n[k] * g, y[k] + dx[k] / n[k] * g, z[k] + r.uniform(-.06, .06)))
        X.append(rotation(r.uniform(0, 360), r.uniform(-14, 14), 0))
        T.append((a * 1.3, a, a * .7))
    c = Chantier(M, None, 3)
    c.blocs(C, np.array(X), T, 'moellon')
    c.poser()


# ------------------------------------------------------------------ l'herbe, les arbres
ARBRES = [(-38.5, 21.0, 1.1), (-39.5, 27, 1.2), (-29.5, 36.5, .95), (-32, 41, 1.2), (-35, 47, 1.1), (-31, 56, 1.05), (-37, 35, 1.3), (-36, 53, 1.2), (-40, 42, 1.3), (-41, 28, 1.2), (-28.5, 13, 1.0),
          (31, 47, 1.0), (33.5, 50.5, 1.2), (30, 56.5, .95), (41, 50, 1.3),
          (28.5, 50, .85), (-36.5, 14.5, .85), (-38, 18, 1.25), (-33, 9, 1.1), (18.6, 52.5, .9)]


def paver_la_rue(M, A, niveaux):
    """De la porte au puits, la terre battue, puis une traînée de dalles, puis une vraie rue qui s'ouvre sur la place : on voit par où l'on passe."""
    from pieces import pavage
    n = max(niveaux.values(), default=0)
    if n < 2:
        return
    c = Chantier(M, A, 77)
    larg, place = (.75, 4.2) if n == 2 else (1.35, 5.6)

    def f(x, y):
        d = float(hameau.distance(np.array([x]), np.array([y]), CHEMIN[3:9])[0])
        q = math.hypot(x - hameau.PLACE[0], (y - hameau.PLACE[1]) * 1.15)
        if q < 3.2 or math.hypot(x - 2.0, y - 27.0) < 1.15 or any(abs(u) < 3.9 and abs(v) < 3.2 for u, v in (local(x, y, *p, s) for p, s in (((-6.1, 25.8), 36), ((6.9, 31.2), -40)))):        # la place du hameau a déjà ses pierres ; le puits ; les maisons
            return 0
        return max(math.exp(-(d / larg) ** 6) * (.45 if n == 2 else .94), math.exp(-(q / place) ** 10) * (.5 if n == 2 else .92))
    pavage(c, f, -6.5, 7.5, 5.5, 36, pas=.44, h=h)
    c.poser()


def rive_d_en_face(c):
    """Vue de haut, l'eau s'arrêtait sur un trait droit, celui du panorama. Ici, une vraie berge : des anses, deux pointes, un bois qui monte derrière."""
    X, Y = np.meshgrid(np.linspace(-330, 330, 420), np.linspace(120, 420, 190))
    bord = 168 + 26 * np.sin(X * .021 + 1.1) + 13 * np.sin(X * .057 + .4) + 5 * np.sin(X * .15 + 2) + 5 * bruit2(X, Y, .08, 91) - 22 * np.exp(-((X + 62) / 26) ** 2) - 30 * np.exp(-((X - 74) / 30) ** 2)
    d = Y - bord
    Z = hameau.LAC + np.where(d < 0, d * .12, 1.1 * (1 - np.exp(-np.clip(d, 0, None) / 3)) + np.clip(d - 6, 0, None) * .20 + 5 * bruit2(X, Y, .035, 92) * np.clip(d / 40, 0, 1))
    m = mat('rive-loin', tuple(q * k for q, k in zip(c['pre'], (.62, .82, .62))), .97, bump=1, scale=3, var=.4)
    o = grid('rive-loin', np.dstack([X, Y, Z]), m)
    hameau.salir(o, [(np.clip(1 - np.abs(d - .2) / 1.5, 0, 1) * .8, (.200, .185, .155)), (np.clip(bruit2(X, Y, .05, 93) - .1, 0, .8) * (d > 5), tuple(q * .70 for q in c['pre']))])
    r = np.random.default_rng(94)
    w = np.clip((d - 5) / 12, 0, 1) * np.clip(bruit2(X, Y, .045, 95) + .8, .06, 1.2)
    ce = collection_cachee('sapins-loin', [conifere(11, 60 + i, (.040, .064, .034), .04, .5, .23, .28) for i in range(3)])
    semer(ce, X, Y, Z, w, 4200, .45, 1.2, 96, .02)
    fe = collection_cachee('feuillus-loin', [hameau.feuillus(7.5, 70 + i, c['feuilles'], .5, 1.0, f'arbre-loin{i}') for i in range(2)])
    semer(fe, X, Y, Z, np.clip((d - 1.5) / 3, 0, 1) * np.exp(-np.clip(d - 6, 0, None) / 30) * np.clip(bruit2(X, Y, .06, 98) + .4, .02, 1), 420, .5, 1.1, 99, .03)
    ro = cailloux('roches-rive', (.30, .28, .24))
    semer(ro, X, Y, Z, np.exp(-((d - .3) / 1.6) ** 2), 500, .3, 1.5, 97, .3)


def semer(co, X, Y, Z, w, n, smin, smax, graine=0, tilt=.12):
    """Comme decors.semer, mais chaque touffe prend la hauteur du sol à sa place exacte : sur une pente, l'herbe ne fait plus de rangées."""
    r = np.random.default_rng(graine)
    w = np.clip(w, 0, None).ravel()
    i, j = np.unravel_index(r.choice(w.size, n, p=w / w.sum()), X.shape)
    dx, dy = r.uniform(-.5, .5, n), r.uniform(-.5, .5, n)
    P = np.c_[X[i, j] + dx * (X[0, 1] - X[0, 0]), Y[i, j] + dy * (Y[1, 0] - Y[0, 0]), map_coordinates(Z, [i + dy, j + dx], order=1, mode='nearest') - .006]
    return inst(P, r.uniform(smin, smax, n), co, tilt)


def semer_tout(M, A, c, X, Y, Z, foule, rive, eau, oeil, vise, niveau, nu):
    S = A['saison']
    hiver = S == 'hiver'
    d = np.hypot(X - oeil[0], Y - oeil[1])
    v = V3(vise[0] - oeil[0], vise[1] - oeil[1], 0)
    v = v / np.linalg.norm(v)
    av, co = (X - oeil[0]) * v[0] + (Y - oeil[1]) * v[1], -(X - oeil[0]) * v[1] + (Y - oeil[1]) * v[0]
    vu = (av > 1.2) & (np.abs(co) < 1.6 + av * .80)
    lib = np.clip(1 - foule * 1.15, 0, 1) * (1 - rive) * (1 - eau) * vu
    b1, b2 = bruit2(X, Y, .8, 5), bruit2(X, Y, .35, 6)
    k = .12 if nu else 1.0
    pres = np.exp(-np.clip(d - 6, 0, 99) / 15)
    semer(touffes('herbe', c['herbe'], .06, .17, 26, 5, 1), X, Y, Z, lib * (.35 + np.clip(b1 + .6, 0, 2)) * pres, int(90000 * k), .7, 1.4, 1)
    large = touffes('herbe-large', tuple(q * .95 for q in c['herbe']), .11, .24, 40, 4, 3, (.3, .9))
    for o in large.objects:
        o.data.transform(__import__('mathutils').Matrix.Diagonal((1.8, 1.8, .8, 1)))
    semer(large, X, Y, Z, lib * (d > 14) * (.5 + np.clip(b1 + .5, 0, 2)) * np.exp(-d / 60), int(60000 * k), .7, 1.3, 2)
    haut_ = touffes('herbe-haute', c['haute'], .28, .62, 34, 4, 7, (.12, .55))
    bord = np.clip(b2 + b1 * .5 + (.25 if niveau == 1 else -.10), 0, 1.5) * (.35 + .8 * np.clip(foule * 4, 0, 1) * (foule < .6))
    semer(haut_, X, Y, Z, lib * bord * np.exp(-d / 34), int((9000 if niveau == 1 else 5000) * k), .5, 1.0, 3)
    if S in ('printemps', 'ete') and not nu:                          # des fleurs de pré à leur vraie taille : deux centimètres, pas dix
        for i, (nom, col, n, g) in enumerate((('marguerites', (.72, .70, .62), 900, 3), ('boutons-d-or', (.80, .55, .05), 620, 4), ('bleuets', (.10, .16, .46), 300, 5))):
            semer(hameau.fleurs_de_pre(nom, col, .20, g), X, Y, Z, lib * np.clip(bruit2(X, Y, .6, 70 + i) - .25, 0, 1) * np.exp(-d / 26), n, .35, .62, 80 + i)
    ca = cailloux('cailloux-sentier', (.255, .230, .195))
    semer(ca, X, Y, Z, foule * vu * np.clip(b1 + .4, .05, 1) * np.exp(-d / 40), 1500, .02, .075, 10, .4)
    semer(ca, X, Y, Z, rive * (Y < 61.5) * vu + 1e-9, 1200, .05, .30, 11, .4)
    ce = collection_cachee('sapins-proches', [conifere(12, 40 + i, (.040, .064, .034), .06, .8, .22, .28) for i in range(3)])
    r = np.random.default_rng(31)
    P = [q for q in ARBRES if math.hypot(q[0] - oeil[0], q[1] - oeil[1]) > 7]
    inst(np.array([(x, y, h(x, y) - .1) for x, y, _ in P]), np.array([q * r.uniform(.9, 1.1) for *_, q in P]), ce, .015)
    dens = {'hiver': 0, 'automne': .75, 'printemps': .8, 'ete': 1.1}[S]
    for i, (x, y, ht, g) in enumerate(((5.2, 41.4, 12.0, 3), (-25.6, 40.0, 9.5, 11), (12.6, 55.0, 9.0, 12))):
        if math.hypot(x - oeil[0], y - oeil[1]) < 6:
            continue
        t = hameau.feuillus(ht, g, c['feuilles'], dens * (1.3 if ht > 10 else 1.1), .95, f'arbre{i}')
        t.location = (x, y, h(x, y) - .1)


# ------------------------------------------------------------------ tout poser
POSES = {}


def boites(taille):
    """Le cadre de chaque bâtiment dans l'image, en fractions : c'est de là que part l'étude du poids (poids.py)."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = taille
    bpy.context.view_layer.update()
    R = {}
    for nom, e in POSES.items():
        P = [world_to_camera_view(sc, sc.camera, o.matrix_world @ __import__('mathutils').Vector(q)) for o in e.children_recursive if o.type == 'MESH' for q in o.bound_box]
        P = np.array([(p.x, 1 - p.y) for p in P if p.z > 0])
        R[nom] = [round(float(v), 4) for v in (*np.clip(P.min(0), 0, 1), *np.clip(P.max(0), 0, 1))]
    return R


def libre(oeil, vise):
    """Vu de près, un bâtiment ne se cache pas derrière ses voisins : ce qui se tient entre l'œil et lui n'est pas posé. Rend un test sur une place (x, y)."""
    o, c = np.asarray(oeil[:2], float), np.asarray(vise[:2], float)
    d = (c - o) / np.hypot(*(c - o))

    def g(p):
        q = np.asarray(p[:2], float) - o
        av, co = q @ d, abs(q[0] * d[1] - q[1] * d[0])
        return not (-4 < av < 14 and co < av * .65 + 6)
    return g


def village(niveaux, amb, oeil, vise, mm, taille, etats=None, nu=False, habitants=True, loin=False, seul=None, visible=lambda p: True):
    """niveaux : {bâtiment: 0 à 3}. etats : {bâtiment: 'abime' ou 'repare'}. seul : ne poser que ce bâtiment (essais)."""
    A = AMB[amb]
    c = hameau.TEINTES[A['saison']]
    nuit = amb in hameau.NUITS
    etats = etats or {}
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = matieres(A)
    M['nuit'] = 1.6 if nuit else .5
    M['flamme-l'] = mat('gj-flamme', (1, .6, .2), 1, emit=((1, .47, .13), 26 if nuit else 14), var=0)
    n = max(niveaux.values())
    # la butte de la tanière fait partie du terrain : l'herbe y pousse comme ailleurs
    if niveaux.get('taniere'):
        import taniere
        x_, y_, s_, _, _ = SITES['taniere']
        hameau.BUTTE = lambda X, Y: taniere.butte(*local(np.asarray(X, float), np.asarray(Y, float), x_, y_, s_), niveaux['taniere'])
    else:
        hameau.BUTTE = None
    # le sol
    sol = mat('pre', c['pre'], .97, bump=1, scale=11, var=.35)
    o_sol, X, Y, Z = terrain(hauteur, -52, 52, -42, 64, 380 if nu else 900, sol, 'pre')
    b1, b2, b3 = bruit2(X, Y, .55, 21), bruit2(X, Y, 1.9, 22), bruit2(X, Y, 5, 23)
    dist = lambda P, L=0: hameau.distance(X, Y, P)
    dc = dist(CHEMIN) + .16 * b1 + .07 * b2
    db = np.min([dist(q) for q in BRANCHES], 0) + .12 * b1 + .08 * b2
    ch = np.maximum(np.exp(-(np.clip(dc, 0, 99) / (1.0 + .08 * n)) ** 4), np.exp(-(np.clip(db, 0, 99) / (.60 + .08 * n)) ** 4) * .94)
    place = np.exp(-((np.hypot((X - .5) * .92, Y - 29.5) + .28 * b1) / (3.9 + .55 * n)) ** 6) * .95
    pieds = np.zeros_like(X)
    maisons = [((-6.1, 25.8), 36, (7, 5)), ((6.9, 31.2), -40, (7.6, 5.4)), ((-4.7, 45.2), 20, (6.2, 4.7)), ((9.6, 46.8), -24, (6.6, 5.2))]
    for (x, y), s, (L_, l_) in maisons:
        q = local(X, Y, x, y, s)
        pieds = np.maximum(pieds, np.exp(-np.hypot(np.clip(abs(q[0]) - L_ / 2, 0, None), np.clip(abs(q[1]) - l_ / 2, 0, None)) / .42))
    for nom, k in niveaux.items():
        mod = importlib.import_module(nom if nom != 'tour' else 'tour_guet')
        if k and hasattr(mod, 'sol'):
            x, y, s, _, _ = SITES[nom]
            u, v = local(X, Y, x, y, s)
            pieds = np.maximum(pieds, np.clip(mod.sol(u + .22 * b1, v + .22 * b2, k), 0, 1))
    foule = np.clip(np.maximum(np.maximum(ch, place), pieds * .95), 0, 1)
    rive = np.clip((Y - 56.8 + .5 * b1) / 1.6, 0, 1)
    dr = dist(RUISSEAU)
    eau = np.exp(-(dr / 1.75) ** 6)
    ter, cla = ((.165, .122, .078), (.215, .168, .112)) if A['saison'] != 'automne' else ((.135, .095, .060), (.180, .135, .088))
    hameau.salir(o_sol, [(np.clip(b1 * .8 + .1, 0, .7), tuple(q * 1.25 for q in c['pre'])), (np.clip(bruit2(X, Y, 1.0, 26) - .2, 0, .6), tuple(q * .62 for q in c['pre'])),
                         (foule * np.clip(.86 + .25 * b2, 0, 1), ter), (np.maximum(np.maximum(ch, place), pieds * .8) * np.clip(.35 + .5 * b3, 0, .7), cla), (pieds * .35 * np.clip(.4 + .5 * b1, 0, 1), (.060, .046, .032)),
                         (np.maximum(rive, eau), (.115, .102, .082))])
    # l'eau du lac
    ea = mat('eau', (.010, .034, .040), .05)
    q = Noeuds(ea)
    ea.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .55
    # vu de haut, le même clapot étire le reflet en longues coulures : l'eau y est plus calme
    q.relief((q.bruit(q.n('TexCoord').outputs['Object'], 1.15, 7, .5, (.35, 1.1, 1)), .16 if not loin else .05, .05),)
    mesh('lac', [(-900, 54, hameau.LAC), (900, 54, hameau.LAC), (2600, 3600, hameau.LAC), (-2600, 3600, hameau.LAC)], [(0, 1, 2, 3)], ea, smooth=False)
    if loin:
        rive_d_en_face(c)
    ruisseau(M)
    # le hameau déjà livré
    if not seul:
        E = dict(tour=1, four=1)
        hameau.paver(M, E)
        paver_la_rue(M, A, niveaux)
        groupe_ = lambda f, *a, loc, **k: groupe(f, *a, loc=loc, **k) if visible(loc) else None
        groupe_(hameau.maison_a, M, 3, A, loc=(*hameau.A_, .27), rot=36)
        groupe_(hameau.maison_b, M, 2, A, loc=(*hameau.B_, .12), rot=-40)
        groupe_(hameau.maison_c, M, 2, A, loc=(*hameau.C_, -.93), rot=20)
        groupe_(hameau.maison_d, M, 2, A, loc=(*hameau.D_, 1.02), rot=-24)
        groupe_(hameau.tour, M, 1, A, loc=(*hameau.T_, -1.48))
        groupe_(hameau.puits, M, 1, A, loc=(2.0, 27.0, .02), rot=24)
        groupe_(hameau.ponton, M, 2, A, loc=(*hameau.PONTON, 0), rot=9)
        hameau.voilier(M, (-6.6, 102), -108, 'toile-blanche', 'volet-bleu')
        hameau.potager(M, A, 1)
        groupe_(hameau.four_a_pain, M, A, loc=(-3.4, 33.6, h(-3.4, 33.6)), rot=28, ech=.92)
        hameau.tas_de_bois((9.3, 25.6), h, M['bc'], 7, 3.0, 62, 5, .16)
        hameau.bucher((-1.95, 28.4), h, 1.7, 1.15, 126, 6)
        hameau.linge(M, (2.2, 44.6), (5.4, 45.6), 3)
        for (qx, qy), z0, sens, dx, dy, zt in ((hameau.A_, .27, 36, 1.89, .5, 6.95), (hameau.B_, .12, -40, -1.82, .6, 7.2), (hameau.C_, -.93, 20, -1.61, .5, 6.55), (hameau.D_, 1.02, -24, 1.65, .4, 8.55)):
            if visible((qx, qy)):
                souffle((qx, qy, z0), sens, (dx, dy, zt), amb, 3.8, .18)
    for nom, k in niveaux.items():
        if k and (not seul or nom == seul):
            mod = importlib.import_module(nom if nom != 'tour' else 'tour_guet')
            x, y, s, r_, z = SITES[nom]
            z = z if r_ else h(x, y)
            t = time.time()
            POSES[nom] = groupe(getattr(mod, nom), M, A, k, etats.get(nom), loc=(x, y, z), rot=s)
            for p in getattr(mod, 'FUMEES', {}).get(k, ()) if etats.get(nom) != 'abime' else ():
                souffle((x, y, z), s, p, amb, 4.4, .24)
            print(nom, k, etats.get(nom) or '', round(time.time() - t, 1), 's', flush=True)
    semer_tout(M, A, c, X, Y, Z, foule, rive, eau, oeil, vise, n, nu)
    if habitants:
        peupler(niveaux, amb, seul)
    if not nuit:
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.data.type == 'POINT':
                o.data.energy *= .55 if amb in ('soir', 'hiver') else .30
    ciel_du_lac(A, amb)
    el, az, e, col, dia = A['soleil']
    sun(el, az, e, col, dia)
    if nuit:
        panneau((oeil[0] - 14, oeil[1] + 10, 20), (0, 32, 0), 620, (.40, .56, 1), 12)
    hameau.brume([m.name for m in bpy.data.materials if m.name.split('.')[0] not in ('eau', 'fumee', 'flamme', 'fenetre-habitee', 'gj-flamme', 'gj-braise')], A['brume'], A['pres'], -4, 30)
    hameau.cam(tuple(oeil), tuple(vise), mm, taille)
    return A


def local(X, Y, x, y, sens):
    a = math.radians(sens)
    return (X - x) * math.cos(a) + (Y - y) * math.sin(a), -(X - x) * math.sin(a) + (Y - y) * math.cos(a)


def souffle(base, sens, p, amb, haut, larg):
    q = np.asarray(base, float) + rotation(sens) @ np.asarray(p, float)
    clair = (.075, .09, .13) if amb in hameau.NUITS else (1.0, .80, .66) if amb == 'soir' else (.86, .84, .82)
    fumee(tuple(q), haut, larg, .35, .30 if amb not in hameau.NUITS else .5, int(abs(q[0] * 7)) % 50, clair)


# qui est là : (modèle, bâtiment ou None, place dans son repère, sens, à partir du niveau)
GENS = [('joren', 'forge', (1.15, -1.75), -28, 1), ('odile', 'auberge', (1.0, -4.9), 150, 1), ('perrine', 'auberge', (-3.4, -3.6), 40, 2), ('tomaz', None, (3.9, 26.9), -62, 1), ('marthe', None, (5.0, 19.9), 35, 1),
        ('sacha', None, (-.2, 29.2), -35, 2), ('lison', None, (1.2, 31.4), 10, 2), ('gil', None, (-12.4, 56.2), -20, 1), ('tomaz_libre', 'ecurie', (3.2, -3.6), -30, 1), ('marthe_libre', 'infirmerie', (2.6, -3.9), -30, 1),
        ('lison', 'marche', (2.1, -3.4), 160, 1), ('perrine', 'marche', (-2.2, -3.2), 60, 3)]


def peupler(niveaux, amb, seul):
    for nom, bat, (x, y), s, depuis in GENS:
        f = travail(f'blend/h-{nom}.blend')
        if not os.path.exists(f) or (seul and bat != seul):
            continue
        if bat:
            if niveaux.get(bat, 0) < depuis:
                continue
            p, s = dans_le_monde(bat, (x, y, 0)), s + SITES[bat][2]
        else:
            p = V3(x, y, h(x, y))
        importer(f'h-{nom}', tuple(p + V3(0, 0, .01)), s, 1.04)
    if niveaux.get('taniere') and not (seul and seul != 'taniere'):
        import taniere
        q, x, y, z, s = taniere.RENARD[niveaux['taniere']]
        importer(q, tuple(dans_le_monde('taniere', (x, y, z))), s + SITES['taniere'][2], 1.0)
    if niveaux.get('ecurie') and not (seul and seul != 'ecurie'):
        import ecurie
        for q, x, y, s in ecurie.CHEVAUX[niveaux['ecurie']]:
            if os.path.exists(travail(f'blend/{q}.blend')):                    # cheval.py les écrit
                importer(q, tuple(dans_le_monde('ecurie', (x, y, pente('ecurie')(x, y)))), s + SITES['ecurie'][2], 1.0)


def produire(quoi, amb='matin', echelle=1.0, spp=0, zone=None, nu=False, seul=False, vue=None):
    t = time.time()
    nom, k, *e = quoi.split('-')
    k = int(k)
    sites = [q for q in SITES if os.path.exists(os.path.join(ICI, ('tour_guet' if q == 'tour' else q) + '.py'))]
    if nom == 'village':
        v = VILLAGE
        oeil, vers, mm, taille = v['oeil'], v['vers'], v['mm'], v['taille']
        niveaux = {q: k for q in sites}
    else:
        v = dict(VUES[nom], **(VUES_ETAT.get(nom, {}) if e else {}), **(vue or {}))
        oeil, vers, mm, taille = dans_le_monde(nom, v['oeil']), dans_le_monde(nom, v['vers']), v['mm'], FORMAT[nom]
        mm = mm[k - 1] if isinstance(mm, tuple) else mm
        voit = libre(oeil, vers)
        niveaux = {q: k for q in sites if nom == q or (q != 'remparts' and voit(SITES[q]))}    # et l'on se tient à l'intérieur des murs
    if nom == 'village' or nu:
        import atelier
        atelier.pierres_de_loin()
    elif quoi.startswith('remparts-3'):                                # sept mille pierres : un cran de moins, sinon la mémoire ne suffit pas
        import atelier
        atelier.pierres_de_loin(3)
    A = village(niveaux, amb, oeil, vers, mm, taille, {nom: e[0]} if e else None, nu, loin=nom == 'village', seul=nom if seul else None, visible=lambda p: True if nom == 'village' else libre(oeil, vers)(p))
    sc = reglages_rendu(round(taille[0] * echelle), round(taille[1] * echelle), spp or 64, exposition=A['expo'], rebonds=6)
    if nom == 'village':
        import json
        json.dump(boites(taille), open(travail(f'gj-boites-{quoi}.json'), 'w'))
    sc.cycles.adaptive_threshold = .03 if not nu else .08
    if zone:
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = zone[0], zone[2]
        sc.render.border_min_y, sc.render.border_max_y = 1 - zone[3], 1 - zone[1]
    print('scène', quoi, round(time.time() - t, 1), 's', flush=True)
    p = rendre(travail(f'gj-{quoi}-{amb}{"" if echelle == 1 and not zone and not nu else "-essai"}.png'))
    q = p[:-4] + '-fini.png'
    hameau.finir(p, .40, .74, .30, 1.08).save(q)
    return q


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('quoi', nargs='+')
    a.add_argument('--lumiere', default='matin', choices=list(AMB))
    a.add_argument('--echelle', type=float, default=1.0)
    a.add_argument('--spp', type=int, default=0)
    a.add_argument('--zone')
    a.add_argument('--nu', action='store_true', help='essai : peu d’herbe, terrain grossier')
    a.add_argument('--seul', action='store_true', help='essai : le bâtiment sans le reste du village')
    o = a.parse_args()
    for x in o.quoi:
        produire(x, o.lumiere, o.echelle, o.spp, tuple(float(v) for v in o.zone.split(',')) if o.zone else None, o.nu, o.seul)
