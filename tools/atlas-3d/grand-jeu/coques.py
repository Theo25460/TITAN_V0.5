"""Les trois coupes de l'aventurier, pour le jeu : une calotte fine qui suit le crâne, puis des mèches effilées posées dessus, une par une. Le jeu en montre une seule.
Une seule petite image de mèches, neutre, pour les trois : la couleur choisie la multiplie. Tout est calculé à partir de la forme de la tête, aucun modèle extérieur."""
import numpy as np
from scipy.ndimage import gaussian_filter
TAU = 2 * np.pi
COUPES = ('court', 'noue', 'carre')
NA, NT = 72, 60                                                                # la table du crâne : le tour, puis du sommet vers le cou


def ranger(v):
    """Les noms des coupes cousues sur la personne : le volume du jeu est dessiné sur la tête, plus sur leurs brins."""
    return {k: [] for k in COUPES}


class Crane:
    """La distance du centre de la tête à la peau, dans toutes les directions. a : le tour, 0 devant, + vers la gauche de la personne ; t : 0 au sommet, en radians."""
    def __init__(s, V, F):
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        s.h = V[:, 2].max()
        c = V[V[:, 2] > s.h - .10]
        s.c = np.array([0, np.median(c[:, 1]), s.h - .095])
        i = np.flatnonzero((np.abs(V - s.c) < (.13, .16, .26)).all(1))
        m = np.zeros(len(V), bool)
        m[i] = 1
        f = F[m[F].all(1)]
        ar = BVHTree.FromPolygons([tuple(p) for p in V], [tuple(map(int, q)) for q in f])
        s.T = np.linspace(0, 2.5, NT)
        s.R = np.full((NA, NT), np.nan)
        for a in range(NA):
            for t in range(NT):
                d = s.dir(a / NA * TAU, s.T[t])
                r = ar.ray_cast(Vector(s.c + d * .30), Vector(-d), .29)
                if r[0] is not None:
                    s.R[a, t] = np.linalg.norm(np.array(r[0]) - s.c)
        for t in range(NT):                                                    # une direction sans peau prend la valeur de ses voisines
            k = np.isnan(s.R[:, t])
            s.R[k, t] = np.nanmedian(s.R[:, t]) if not k.all() else s.R[:, t - 1][k]
        from scipy.ndimage import median_filter
        lisse = np.minimum(s.R, median_filter(np.pad(s.R, ((8, 8), (0, 0)), mode='wrap'), (13, 9), mode='nearest')[8:-8])
        a = np.abs((np.arange(NA) / NA * TAU + np.pi) % TAU - np.pi)[:, None]
        o = np.clip((.80 - np.abs(a - 1.75)) / .15, 0, 1) * np.clip((s.T - 1.15) / .15, 0, 1)      # seulement là où est l'oreille
        s.L = gaussian_filter(s.R * (1 - o) + lisse * o, (.8, .8), mode=('wrap', 'nearest'))      # le crâne sans les oreilles

    @staticmethod
    def dir(a, t):
        return np.stack([np.sin(t) * np.sin(a), -np.sin(t) * np.cos(a), np.cos(t) + 0 * a], -1)

    def r(s, a, t, oreille=0.):
        """Le rayon, lissé ; oreille : 1 passe par-dessus les oreilles."""
        x, y = np.asarray(a) / TAU * NA % NA, np.clip(np.asarray(t) / s.T[-1] * (NT - 1), 0, NT - 1.001)
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        u, v = x - i, y - j
        g = lambda M: (M[i % NA, j] * (1 - u) + M[(i + 1) % NA, j] * u) * (1 - v) + (M[i % NA, j + 1] * (1 - u) + M[(i + 1) % NA, j + 1] * u) * v
        q = g(s.L)
        return q + oreille * np.maximum(0, g(s.R) - q)

    def p(s, a, t, e=0., oreille=0.):
        return s.c + s.dir(np.asarray(a, float), np.asarray(t, float)) * (s.r(a, t, oreille) + e)[..., None]

    def descendre(s, a, bas):
        """L'angle t où la peau passe à « bas » mètres sous le sommet."""
        z = s.h - s.p(np.full(NT, a), s.T)[:, 2]
        k = np.flatnonzero(z >= bas)
        return s.T[k[0]] if len(k) else s.T[-1]


def racines(a, front):
    """La ligne où commencent les cheveux, en mètres sous le sommet, selon le tour de tête. front : la hauteur du front."""
    x = np.abs((a + np.pi) % TAU - np.pi)
    return np.interp(np.degrees(x), (0, 22, 40, 56, 70, 84, 98, 118, 140, 180), (front, front + .002, front - .004, front + .016, front + .058, front + .046, front + .038, front + .076, front + .112, front + .116))


class Tas:
    def __init__(s):
        s.V, s.F, s.U, s.N = [], [], [], []

    def pose(s, V, F, U, N):
        b = sum(map(len, s.V))
        s.V.append(np.asarray(V, float)), s.U.append(np.asarray(U, float)), s.N.append(np.asarray(N, float)), s.F.append(np.asarray(F, int) + b)

    def rend(s):
        N = np.concatenate(s.N)
        return np.concatenate(s.V), np.concatenate(s.F), np.concatenate(s.U), N / np.linalg.norm(N, axis=1, keepdims=True)


def calotte(T, C, bas, ep, g, nu=26, nv=6, dents=.006, oreille=0., tombe=None):
    """La masse près du crâne. Son bord s'amincit jusqu'à la peau : jamais un casque. ep(a, s) : l'épaisseur."""
    A = np.arange(nu + 1) / nu * TAU
    j = g.uniform(-1, 1, nu) * dents
    B = np.array([C.descendre(a, bas(a) + (j[i % nu])) for i, a in enumerate(A)])
    V, N, U = [], [], []
    for i, a in enumerate(A):
        for k in range(nv + 1):
            q = (k / nv) ** .85
            e = ep(a, q) * min(1, (1 - q) / .16) ** .6 + .0008
            sil = 1 + .10 * np.sin(i * 2.4 + k) * (0 < k < nv)                 # le dessus n'est jamais une bille
            V.append(C.p(a, B[i] * q, e * sil, oreille * q))
            N.append(C.dir(a, B[i] * q))
            U.append((i / nu * 3, .10 + .55 * q))
    f = lambda i, k: i * (nv + 1) + k
    F = [t for i in range(nu) for k in range(nv) for t in ((f(i, k), f(i, k + 1), f(i + 1, k + 1)), (f(i, k), f(i + 1, k + 1), f(i + 1, k)))][0:]
    F = [t for t in F if not (t[0] % (nv + 1) == 0 and t[2] % (nv + 1) == 0)]       # au sommet, un seul triangle par quartier
    T.pose(V, F, U, N)


def meche(T, P, N, l, g, creux=.0022, fine=1):
    """Une mèche : un ruban plié en long, large au milieu, en pointe au bout. P : son chemin ; N : le dehors ; l : sa largeur."""
    P, N = np.asarray(P, float), np.asarray(N, float)
    if fine:                                                                   # la racine sort de la masse : vue d'en face, elle ne montre pas son envers
        P = P.copy()
        P[0] -= N[0] * .006
    t = np.gradient(P, axis=0)
    c = np.cross(t, N)
    c /= np.linalg.norm(c, axis=1, keepdims=True) + 1e-9
    m = len(P)
    u = np.linspace(0, 1, m)
    w = l * .5 * np.interp(u, (0, .25, .65, 1), (.18 if fine else .55, 1., .85, .0))[:, None]
    o = g.uniform(0, 3)
    V = np.concatenate([P - c * w - N * creux * .5, P + N * creux * (1 - u[:, None] * .5), P + c * w - N * creux * .5])
    Nn = np.concatenate([N - c * .55, N, N + c * .55])
    U = np.concatenate([np.c_[np.full(m, o + q), .30 + .68 * u] for q in (0, l * 3.2, l * 6.4)])
    F = []
    for i in range(m - 1):
        for a, b in ((0, m), (m, 2 * m)):
            F.append((a + i, a + i + 1, b + i + 1))
            if i:
                F.append((a + i, b + i + 1, b + i))
            else:
                F.append((a + i, b + i + 1, b + i))
    F = [f for f in F if not (f[0] % m == m - 1 and f[1] % m == m - 1)]
    k = lambda f: np.linalg.norm(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]])) > 1e-9
    F = [f if np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]) @ N[f[0] % m] > 0 else (f[0], f[2], f[1]) for f in F if k(f)]
    T.pose(V, F, U, Nn)


def sur_le_crane(C, a0, a1, t0, t1, e0, e1, n=5, bombe=.004, oreille=0., courbe=1.):
    """Le chemin d'une mèche couchée sur le crâne : de (a0, t0) à (a1, t1), à e0 puis e1 de la peau."""
    u = np.linspace(0, 1, n)
    a, t = a0 + (a1 - a0) * u ** courbe, t0 + (t1 - t0) * u
    e = e0 + (e1 - e0) * u + bombe * np.sin(np.pi * u)
    return C.p(a, t, e, oreille), C.dir(a, t)


def court(C, g):
    """Court et souple : peigné du sommet vers le devant et le côté, le front dégagé, la nuque nette."""
    T, R = Tas(), lambda a: racines(a, .050)
    calotte(T, C, R, lambda a, s: .0135 + .0060 * np.clip(np.cos(a), 0, 1) - .0070 * s, g)
    for i in range(13):                                                        # le devant : relevé, puis versé sur le côté
        a = np.radians(-58 + 116 * (i + g.uniform(-.25, .25)) / 12)
        b = C.descendre(a, R(a))
        P, N = sur_le_crane(C, a * .45 - .10, a + .20 + g.uniform(-.05, .12), b * .30, b * g.uniform(.98, 1.20), .0165, .0085, bombe=.0110)
        meche(T, P, N, g.uniform(.019, .027), g)
    for i in range(15):                                                        # le tour : deux rangs qui se recouvrent
        a = np.radians(66 + 228 * i / 14) + g.uniform(-.06, .06)
        b = C.descendre(a, R(a))
        s = 1 if a < np.pi else -1
        P, N = sur_le_crane(C, a - .05 * s, a + .16 * s, b * .50, b * g.uniform(.98, 1.07), .0115, .0028, bombe=.004, n=4)
        meche(T, P, N, g.uniform(.022, .030), g)
    for i in range(9):                                                         # l'épi du sommet
        a = i * 2.4 + g.uniform(-.2, .2)
        P, N = sur_le_crane(C, a, a + .7, .06, g.uniform(.6, .9), .0145, .0125, bombe=.0040, n=4)
        meche(T, P, N, g.uniform(.020, .026), g)
    return T.rend()


def noue(C, g):
    """Tiré vers l'arrière et noué : une calotte rase, des mèches qui filent vers le nœud, deux petites échappées aux tempes."""
    T, R = Tas(), lambda a: racines(a, .046)
    calotte(T, C, R, lambda a, s: .0062 + .0020 * (1 - s), g, dents=.003)
    tn = 1.18                                                                  # le nœud, à l'arrière du crâne
    for i in range(17):
        a = np.radians(-128 + 256 * i / 16) + g.uniform(-.04, .04)
        b = C.descendre(a, R(a))
        d0, d1 = C.dir(a, b * .97), C.dir(np.pi, tn)
        u = np.linspace(0, .93, 6)[:, None]
        d = d0 * (1 - u) + d1 * u + np.array([0, 0, .32]) * np.sin(np.pi * u) * (abs(a) < 1.2)      # du front, la mèche passe par le dessus
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        t, aa = np.arccos(d[:, 2]), np.arctan2(d[:, 0], -d[:, 1])
        meche(T, C.p(aa, t, .0012 + .0082 * np.minimum(1, u[:, 0] * 4)), d, g.uniform(.020, .027), g, creux=.0016, fine=0)
    c, ax = C.p(np.pi, tn, .021), C.dir(np.pi, tn)
    x = np.array([1., 0, 0])
    y = np.cross(ax, x)
    V, N, U = [], [], []                                                       # le chignon : une torsade écrasée
    nu, nv = 10, 5
    for i in range(nu + 1):
        for k in range(nv + 1):
            th, ph = i / nu * TAU, k / nv * np.pi
            q = np.sin(ph) * (1 + .13 * np.sin(3 * th + 5 * ph))
            d = (x * np.cos(th) + y * np.sin(th)) * q + ax * np.cos(ph) * .80
            V.append(c + d * .0285), N.append(d + 1e-6), U.append((i / nu * 2 + k * .18, .15 + .5 * k / nv))
    f = lambda i, k: i * (nv + 1) + k
    T.pose(V, [t for i in range(nu) for k in range(nv) for t in ((f(i, k), f(i, k + 1), f(i + 1, k + 1)), (f(i, k), f(i + 1, k + 1), f(i + 1, k)))], U, N)
    for a0 in np.linspace(0, TAU, 5, endpoint=False):
        w = np.linspace(0, 2.0, 5)
        P = np.array([c + (x * np.cos(a0 + q) + y * np.sin(a0 + q)) * .030 * (1 - .12 * q) + ax * (.002 + .012 * q) for q in w])
        meche(T, P, P - c, .017, g, fine=0)
    for i in range(6):                                                         # quelques cheveux courts sur la nuque
        a = np.pi + (i - 2.5) * .22
        b = C.descendre(a, R(a))
        P, N = sur_le_crane(C, a, a + g.uniform(-.1, .1), b * .93, b * g.uniform(1.03, 1.10), .003, .002, n=3, bombe=.001)
        meche(T, P, N, .013, g)
    return T.rend()


def carre(C, g):
    """Au carré : une raie sur le côté, les mèches passent derrière la tempe et tombent droit jusqu'à la mâchoire. Rien devant le visage."""
    T, R, raie = Tas(), lambda a: racines(a, .048), np.radians(24)
    calotte(T, C, R, lambda a, s: .0075 + .0010 * s, g, dents=.004)
    ec = lambda a: abs((a + np.pi) % TAU - np.pi)

    def tombee(a, a0, t0, fin, e, l, n=6):
        """Du sommet jusqu'à « fin » mètres sous le sommet : la mèche épouse le crâne, puis tombe droit."""
        tm = C.descendre(a, .098)
        t = np.linspace(t0, tm, 4)
        aa = a0 + (a - a0) * np.linspace(0, 1, 4) ** .75
        P, N = C.p(aa, t, e + np.array([-.001, .003, .001, 0]), .5), C.dir(aa, t)
        k = C.dir(np.array(a), np.array(np.pi / 2))
        r = np.linalg.norm((P[-1] - C.c)[:2])
        b = []
        for q in np.linspace(0, 1, n - 2)[1:]:
            z = C.h - .098 - (fin - .098) * q
            b.append(np.array([C.c[0], C.c[1], z]) + k * [1, 1, 0] * (r + .004 * np.sin(np.pi * q) - .010 * q))      # la pointe rentre un peu
        meche(T, np.r_[P, b], np.r_[N, np.tile(k, (len(b), 1))], l, g, creux=.003)
    for rang, (nb, e, l) in enumerate(((15, .0080, .062), (15, .0125, .034))):
        for i in range(nb):
            a = np.radians(88 + 184 * (i + .5 * rang) / (nb - 1 + .5 * rang)) + g.uniform(-.03, .03)
            fin = .186 + .012 * np.cos(ec(a)) * -1 + g.uniform(-.012, .010)
            s = 1 if a < np.pi else -1
            tombee(a, a - s * .45 if ec(a) < 2.2 else a, .30 + .15 * rang, fin, e, l * g.uniform(.9, 1.1))
    for s, nb in ((-1, 7), (1, 4)):                                            # du côté de la raie vers les tempes : le front reste libre
        for i in range(nb):
            u = (i + .5) / nb
            a0, a1 = raie + s * .05, s * np.radians(84 + 14 * u)
            t0 = C.descendre(raie, .050) * (.98 - .62 * u)
            P, N = sur_le_crane(C, a0, a1, t0, C.descendre(a1, .092 + .020 * (1 - u)), .006, .0115, bombe=.006, n=6, courbe=.85, oreille=.4)
            meche(T, P, N, g.uniform(.022, .030), g)
    return T.rend()


def volume(nom, H, VC, FC, NC, n):
    """VC, FC : la peau. Rend V, F, U, N de la coupe."""
    F = np.array([(f[0], f[i], f[i + 1]) for f in FC for i in range(1, len(f) - 1)])
    V, F, U, N = globals()[nom](Crane(VC, F), np.random.default_rng(5))
    return V, F, U, N


def image(n=256, graine=3):
    """Des mèches de haut en bas, qui se referment d'un bord à l'autre ; la racine est sombre, la pointe attrape la lumière. Teinte moyenne : celle de coupes.TON."""
    from coupes import TON
    r = np.random.default_rng(graine)
    fin = gaussian_filter(r.normal(0, 1, (n, n)), (60, .6), mode='wrap')
    gros = gaussian_filter(r.normal(0, 1, (n, n)), (70, 4.), mode='wrap')
    m = 1 + fin / fin.std() * .13 + gros / gros.std() * .17
    v = np.linspace(0, 1, n)[:, None]
    m = np.clip(m, .45, 1.6) * np.interp(v, (0, .12, .32, .55, .85, 1), (1.0, .98, .80, 1.02, 1.12, .92))
    return np.clip(m[..., None] * np.array(TON), 0, 1)
