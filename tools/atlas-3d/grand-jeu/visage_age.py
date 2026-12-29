"""Le visage de la personne voûtée : c'est le moment où l'ombre redevient quelqu'un, on la regarde donc de près.

La tête garde le maillage du corps MakeHuman (CC0) devant, au lieu d'être allégée ; les yeux sont deux globes neufs ; les mèches sont des rubans épais posés sur le crâne, plus quelques-unes, folles,
qui sortent de la capuche. Les rides, l'iris, le reflet et les sourcils sont peints par calcul, d'après la place de chaque point du visage (mètres, posture de la couture).
"""
import math

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

OEIL, RAY = np.array([.02794, -.1545, 1.4077]), .0148                                                     # le centre et le rayon du globe gauche
REGARD = np.array([0, -math.cos(.045), -math.sin(.045)])                                                 # droit devant, à peine baissé : le dos est voûté, la tête se relève pour voir
lisse = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def tete(K, V, F, garde, dessus):
    """La tête, sans l'intérieur de la bouche ni ce qui ne se voit jamais de devant ou d'en haut. dessus : (points, faces) de la chemise."""
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    V = V.copy()
    E = np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))])
    ax = np.abs(V[:, 0])
    face = V[:, 1] < -.115
    for cx, cz, r, n in ((.046, 1.394, .013, 26), (.0295, 1.3445, .009, 18)):                               # deux petits replis du modèle, qui faisaient des traits sur la joue
        m = face * np.clip(1.5 - np.hypot(ax - cx, V[:, 2] - cz) / r * 1.5, 0, 1)
        for _ in range(n):
            b = np.stack([np.bincount(E[:, 0], V[E[:, 1], k], len(V)) for k in range(3)], 1) / np.maximum(1, np.bincount(E[:, 0], minlength=len(V)))[:, None]
            V += (b - V) * (m * .7)[:, None]
    g = face * np.exp(-(((ax - .0225) / .009) ** 2 + ((V[:, 2] - 1.347) / .008) ** 2))                       # un sourire à peine posé
    V += g[:, None] * np.stack([np.sign(V[:, 0]) * .0007, 0 * ax + .0004, 0 * ax + .0030], 1)
    g = face * np.exp(-(((ax - .034) / .014) ** 2 + ((V[:, 2] - 1.383) / .011) ** 2))                        # la pommette monte avec lui
    V += g[:, None] * np.stack([0 * ax, 0 * ax - .0018, 0 * ax + .0012], 1)
    zl = 1.3472 + .0032 * np.clip(ax / .022, 0, 1) ** 2.2                        # les lèvres se touchent
    m = (V[:, 1] < -.160) & (ax < .025) * (np.abs(V[:, 2] - zl) < .0030)
    V[m, 2] = zl[m] + (V[m, 2] - zl[m]) * .12
    ar = BVHTree.FromPolygons(V.tolist(), F)
    r_ = np.random.default_rng(3)
    D = r_.normal(size=(150, 3))
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    D = D[(D[:, 1] < -.15) & (D[:, 2] > -.45)]
    ch = BVHTree.FromPolygons(dessus[0].tolist(), dessus[1])
    N_ = K.normales(V, F)
    L_ = []
    for f in F:
        c, n = V[list(f)].mean(0), N_[list(f)].mean(0)
        if not garde(c, n) or (c[1] > -.090 and c[2] > 1.335) or c[2] > 1.497:
            continue
        L_.append((f, any((d @ n) > .08 and ar.ray_cast(Vector(c + n * 3e-4), Vector(d), .25)[0] is None and ch.ray_cast(Vector(c + n * 3e-4), Vector(d), .25)[0] is None for d in D)))
    voit = np.array([v for _, v in L_])
    aretes = {}
    for i, (f, _) in enumerate(L_):
        for a, b in zip(f, (*f[1:], f[0])):
            aretes.setdefault((min(a, b), max(a, b)), []).append(i)
    A2 = np.array([q for q in aretes.values() if len(q) == 2])
    for seuil in (2, 2, 2, 2, 1, 2, 2):                                          # un pli de la joue cachait quelques facettes : on rebouche, puis on garde une rangée de plus au bord
        n = np.bincount(A2[:, 0], voit[A2[:, 1]], len(voit)) + np.bincount(A2[:, 1], voit[A2[:, 0]], len(voit))
        voit = voit | (n >= seuil)
    G_ = [f for (f, _), v in zip(L_, voit) if v]
    u, inv = np.unique(np.concatenate([list(f) for f in G_]), return_inverse=True)
    G2, i = [], 0
    for f in G_:
        G2.append(inv[i:i + len(f)].tolist()); i += len(f)
    me = bpy.data.meshes.new('leger-tete')
    me.from_pydata(V[u].tolist(), [], G2)
    o = bpy.data.objects.new('leger-tete', me)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    q = o.modifiers.new('d', 'DECIMATE')                                        # un allègement égal partout : protéger les yeux et la bouche aplatissait le front
    q.ratio = min(1, 4300 / K.triangles(o))
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me2
    for f in me2.polygons:
        f.use_smooth = True
    o['part'] = 'tete'
    return o


def objet(nom, V, F):
    import bpy
    me = bpy.data.meshes.new('leger-' + nom)
    me.from_pydata([tuple(map(float, q)) for q in V], [], F)
    o = bpy.data.objects.new(me.name, me)
    bpy.context.scene.collection.objects.link(o)
    for f in me.polygons:
        f.use_smooth = True
    o['part'] = nom
    return o


def yeux():
    V, F = [], []
    for s in (1, -1):
        c, b = OEIL * [s, 1, 1], len(V)
        V.append(c + [0, -RAY, 0])
        n, A = 18, np.radians([14, 26, 38, 52, 68, 84])
        for a in A:
            V += [c + RAY * np.array([math.sin(a) * math.cos(t), -math.cos(a), math.sin(a) * math.sin(t)]) for t in np.linspace(0, math.tau, n, endpoint=False)]
        F += [[b, b + 1 + i, b + 1 + (i + 1) % n] for i in range(n)]
        F += [[b + 1 + k * n + i, b + 1 + (k + 1) * n + i, b + 1 + (k + 1) * n + (i + 1) % n, b + 1 + k * n + (i + 1) % n] for k in range(len(A) - 1) for i in range(n)]
    return objet('oeil', V, F)


def courbe(P, n):
    from scipy.interpolate import CubicSpline
    P = np.array(P, float)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    return CubicSpline(t / t[-1], P)(np.linspace(0, 1, n))


def meches(VC, FC, VH, FH):
    """La raie au milieu, les cheveux tirés vers les tempes et derrière les oreilles ; puis des mèches folles. VH, FH : la capuche légère, qu'aucune ne traverse. Rend l'objet, et pour chaque point : la mèche, sa place le long, sa place en travers."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    ar = BVHTree.FromPolygons(VC.tolist(), FC)
    hc = BVHTree.FromPolygons(VH.tolist(), FH)
    O, r_ = np.array([0, -.088, 1.425]), np.random.default_rng(8)
    V, F, A = [], [], []

    def pose(q, h):
        d = q - O
        d /= np.linalg.norm(d)
        x = ar.ray_cast(Vector(O + d * .25), Vector(-d), .25)
        p = np.array(x[0]) if x[0] is not None and np.linalg.norm(np.array(x[0]) - q) < .02 else q
        return dedans(p + d * h, d), d

    def dedans(p, d, marge=.0055):
        y = hc.ray_cast(Vector(O), Vector(d), .3)
        l = np.linalg.norm(p - O)
        return O + d * min(l, y[3] - marge) if y[0] is not None else p

    def ruban(P_, D_, l, bombe, k, coupe=(-1, -.42, .42, 1)):
        b, m = len(V), len(P_)
        T = np.gradient(P_, axis=0)
        for i in range(m):
            t = T[i] / np.linalg.norm(T[i])
            c = np.cross(t, D_[i])
            c /= np.linalg.norm(c)
            n = np.cross(c, t)
            for s in coupe:
                p = P_[i] + c * s * l[i] + n * bombe * l[i] * (1 - s * s)
                V.append(dedans(p, (p - O) / np.linalg.norm(p - O), .0045)); A.append((k, i / (m - 1), s))
        w = len(coupe)
        for i in range(m - 1):
            for j in range(w - 1):
                F.append([b + i * w + j, b + i * w + j + 1, b + (i + 1) * w + j + 1, b + (i + 1) * w + j])

    devant = [(.0004, -.158, 1.470), (.021, -.158, 1.4640), (.040, -.148, 1.4460), (.0530, -.130, 1.420), (.061, -.108, 1.392), (.063, -.092, 1.366), (.058, -.082, 1.340)]
    derriere = [(.0004, -.095, 1.522), (.030, -.092, 1.516), (.056, -.084, 1.488), (.069, -.074, 1.450), (.072, -.064, 1.410), (.068, -.058, 1.380), (.062, -.054, 1.352)]
    k, N = 0, 9
    for s in (1, -1):
        for i in range(N - 1, -1, -1):
            f = (i / (N - 1)) ** 1.0
            g = np.array(devant) * (1 - f) + np.array(derriere) * f + r_.normal(0, .0011, (7, 3))
            q = courbe(g * [s, 1, 1], 10)
            t = np.linspace(0, 1, 10)
            h = .0030 + .0050 * lisse(0, .30, t) + .0030 * (1 - f) + .0010 * (i % 2)
            P_, D_ = zip(*[pose(a, b) for a, b in zip(q, h)])
            ruban(np.array(P_), np.array(D_), .0125 * (.62 + .48 * lisse(0, .35, t)) * (1 - .35 * lisse(.8, 1, t)), .17, k)
            k += 1
    folles = [  # (côté, points, largeur) : elles pendent entre la joue et la capuche
        (1, [(.030, -.160, 1.464), (.0475, -.163, 1.447), (.0560, -.165, 1.418), (.0545, -.164, 1.388), (.0590, -.166, 1.358), (.0560, -.168, 1.330), (.0610, -.168, 1.312)], .0036),
        (1, [(.038, -.153, 1.456), (.0540, -.153, 1.432), (.0625, -.156, 1.400), (.0605, -.158, 1.368), (.0650, -.162, 1.340)], .0042),
        (1, [(.012, -.164, 1.4675), (.0290, -.1705, 1.4605), (.0400, -.1675, 1.443), (.0465, -.1620, 1.424)], .0020),
        (-1, [(.026, -.161, 1.465), (.0450, -.164, 1.449), (.0545, -.166, 1.422), (.0585, -.165, 1.392), (.0555, -.166, 1.364), (.0590, -.168, 1.342)], .0038),
        (-1, [(.036, -.154, 1.457), (.0550, -.153, 1.430), (.0610, -.156, 1.396), (.0645, -.160, 1.360), (.0610, -.165, 1.326), (.0640, -.167, 1.314)], .0036),
        (-1, [(.008, -.164, 1.468), (.0230, -.1715, 1.463), (.0345, -.1700, 1.449), (.0400, -.1660, 1.434), (.0480, -.160, 1.421)], .0022),
    ]
    for s, P_, l in folles:
        q = courbe(np.array(P_) * [s, 1, 1], 12)
        q = np.array([dedans(a, (a - O) / np.linalg.norm(a - O), .007) for a in q])
        t = np.linspace(0, 1, 12)
        ruban(q, np.array([[s * .55, -.83, 0]] * 12), .66 * l * (.55 + .45 * lisse(0, .2, t)) * (1 - .92 * lisse(.45, 1, t)), .45, k, (-1, 0, 1))
        k += 1
    return objet('cheveux', V, F), np.array(V), np.array(A)


# ------------------------------------------------------------------ peindre
class Toile:
    """Pour chaque point de l'image d'une pièce : sa place dans l'espace."""

    def __init__(s, V, U, F, N, marge=3):
        s.N = N
        s.P, s.i, s.b = np.zeros((N, N, 3)), np.full((N, N), -1), np.zeros((N, N, 3), np.float32)
        T = np.c_[U[:, 0] * N - .5, (1 - U[:, 1]) * N - .5]
        for k, f in enumerate(F):
            a = T[f]
            x0, y0 = np.maximum(np.floor(a.min(0)).astype(int) - marge, 0)
            x1, y1 = np.minimum(np.ceil(a.max(0)).astype(int) + marge + 1, N)
            X_, Y_ = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
            M = np.array([[a[0, 0] - a[2, 0], a[1, 0] - a[2, 0]], [a[0, 1] - a[2, 1], a[1, 1] - a[2, 1]]])
            de = np.linalg.det(M)
            if abs(de) < 1e-9 or not X_.size:
                continue
            w = np.einsum('ab,bij->aij', np.linalg.inv(M), np.stack([X_ - a[2, 0], Y_ - a[2, 1]]))
            w = np.stack([w[0], w[1], 1 - w[0] - w[1]], -1)
            dedans = w.min(-1)
            e = marge / max(1., np.sqrt(abs(de)))
            z = s.i[y0:y1, x0:x1]
            vieux = s.b[y0:y1, x0:x1].min(-1)
            m = (dedans > -min(e, .8)) & ((z < 0) | (dedans > np.where(z < 0, -9, vieux)))
            z[m] = k
            s.b[y0:y1, x0:x1][m] = w[m]
            s.P[y0:y1, x0:x1][m] = (w @ V[f])[m]
        s.m = s.i >= 0

    def valeur(s, F, A):
        w = np.clip(s.b[s.m], 0, 1)
        return np.einsum('ij,ijk->ik', w / w.sum(1, keepdims=True), A[F[s.i[s.m]]])


def ride(x, z, P, l0, l1=None):
    """La distance à un trait courbe, en largeurs : (creux 0 à 1, bord éclairé 0 à 1). Il s'éteint aux deux bouts."""
    q = courbe(P, 40) if len(P) > 2 else np.linspace(P[0], P[1], 40)
    d, j = cKDTree(q).query(np.c_[x, z])
    t = j / 39
    f = np.clip(np.sin(np.pi * np.clip(t, .02, .98)) * 1.7, 0, 1)
    haut = z - q[j, 1]
    creux = np.exp(-(d / l0) ** 2) * f
    bord = np.exp(-((d - 1.9 * l0) / (1.1 * l0)) ** 2) * f * (haut < 0)
    return creux, bord


RIDES = [  # points (x, z) du côté gauche, largeur, force
    ([(.0420, 1.4070), (.0480, 1.4105), (.0545, 1.4165)], .00065, .42), ([(.0425, 1.4052), (.0495, 1.4055), (.0565, 1.4065)], .00065, .45), ([(.0420, 1.4032), (.0480, 1.4000), (.0535, 1.3955)], .00065, .40), ([(.0405, 1.4015), (.0445, 1.3965), (.0480, 1.3905)], .0006, .25),
    ([(.0165, 1.4015), (.0230, 1.3965), (.0310, 1.3955), (.0385, 1.3985)], .0009, .34), ([(.0150, 1.3985), (.0215, 1.3915), (.0310, 1.3890), (.0400, 1.3925)], .0012, .30),
    ([(.0165, 1.4095), (.0225, 1.4140), (.0300, 1.4150), (.0370, 1.4128), (.0420, 1.4085)], .0008, .50),
    ([(.0160, 1.3745), (.0215, 1.3680), (.0262, 1.3595), (.0290, 1.3500)], .0013, .40), ([(.0290, 1.3530), (.0312, 1.3455), (.0305, 1.3370)], .0010, .22),
    ([(.0385, 1.3790), (.0425, 1.3690), (.0420, 1.3580)], .0012, .20), ([(.0440, 1.3760), (.0475, 1.3660), (.0465, 1.3560)], .0012, .15),
    ([(.0245, 1.3530), (.0262, 1.3500), (.0262, 1.3465)], .0011, .24),
    ([(.0050, 1.4170), (.0058, 1.4225), (.0052, 1.4285)], .0009, .20),
]
FRONT = [([(-.034, 1.4330), (-.020, 1.4362), (0, 1.4340), (.019, 1.4366), (.035, 1.4336)], .0011, .24), ([(-.036, 1.4415), (-.016, 1.4442), (.002, 1.4425), (.021, 1.4447), (.034, 1.4420)], .0011, .22), ([(-.028, 1.4500), (-.010, 1.4518), (.012, 1.4506), (.029, 1.4516)], .0011, .16), ([(-.011, 1.3245), (0, 1.3268), (.011, 1.3245)], .0013, .26)]


def peindre(R, V, U, F, P, noms, A):
    """R['c'] : la couleur cuite. A : pour chaque point de la pièce « cheveux », la mèche, le long, le travers."""
    N, r_ = R['c'].shape[0], np.random.default_rng(5)
    C, k = R['c'], lambda n: F[P[F[:, 0]] == noms.index(n)]
    # la peau
    f = k('tete')
    t = Toile(V, U, f, N)
    q, c = t.P[t.m], C[t.m]
    x, y, z = q.T
    ax, dev = np.abs(x), lisse(-.10, -.135, y)
    moy = np.median(c[dev > .9], 0)
    c = moy * (c / moy) ** .35 * 1.10                                                  # les grandes taches de la peau cuite, adoucies
    tache = lambda x_, z_, a, b, col, w: c * (1 - (g := (w * dev * np.exp(-(((ax - x_) / a) ** 2 + ((z - z_) / b) ** 2)))[:, None])) + c * np.array(col) * g
    c = tache(.034, 1.378, .015, .011, (1.16, .86, .80), .50)                    # les joues, le nez, le menton
    c = tache(.0, 1.3745, .010, .008, (1.15, .86, .80), .50)
    c = tache(.0, 1.3190, .012, .007, (1.10, .92, .88), .5)
    c = tache(.028, 1.3985, .012, .0055, (.86, .76, .78), .45)                   # le dessous des yeux
    c = tache(.031, 1.4165, .014, .0045, (1.30, 1.26, 1.24), .8)                 # sous l'arcade, sinon le regard se ferme
    c = tache(.0, 1.448, .040, .018, (1.08, 1.07, 1.05), .6)
    for L, deux in ((RIDES, 1), (FRONT, 0)):
        for i, (pts, l, w) in enumerate(L):
            for s in ((1, -1) if deux else (1,)):
                pp = np.array(pts) + (r_.normal(0, .00035, (len(pts), 2)) if deux else 0)
                a, b = ride(x * s, z, pp, l)
                c = c * (1 - (w * dev * a)[:, None] * np.array([.62, .82, .90])) * (1 + (.16 * w * dev * b)[:, None])
    # la bouche : des lèvres minces, un rose éteint, la ligne sombre entre les deux
    zl = 1.3472 + .0032 * np.clip(ax / .022, 0, 1) ** 2.2
    haut, bas = .0050 * np.sqrt(np.clip(1 - (ax / .0225) ** 2, 0, 1)) * (1 - .22 * np.exp(-(ax / .003) ** 2)), .0068 * np.sqrt(np.clip(1 - (ax / .021) ** 2, 0, 1))
    l = lisse(0, .0012, np.where(z > zl, haut - (z - zl), bas - (zl - z))) * dev * (ax < .0232)
    c = c * (1 - .62 * l[:, None]) + .62 * l[:, None] * np.array([.44, .185, .150]) * (1 + .25 * lisse(0, -.004, z - zl) * np.exp(-(ax / .010) ** 2))[:, None]
    l = np.exp(-((z - zl) / .00065) ** 2) * dev * lisse(.0245, .021, ax)
    c = c * (1 - .72 * l[:, None])
    for xx in (-.0125, -.0082, -.0040, .0040, .0078, .0122):                       # de fines rides au-dessus
        a, _ = ride(x, z, [(xx * 1.12, 1.3600), (xx, 1.3530)], .00055)
        c = c * (1 - .20 * (a * dev)[:, None])
    # le bord des paupières : l'ombre des cils en haut, un trait humide en bas
    for s in (1, -1):
        d = q - OEIL * [s, 1, 1]
        r = np.linalg.norm(d, axis=1)
        b = lisse(RAY + .0024, RAY + .0006, r) * (d[:, 1] < -.004)
        h = b * lisse(-.001, .0015, d[:, 2] - .0008)
        c = c * (1 - .80 * h[:, None]) + .80 * h[:, None] * np.array([.055, .036, .028])
        h = b * lisse(.0002, -.0016, d[:, 2])
        c = c * (1 - .55 * h[:, None]) + .55 * h[:, None] * np.array([.56, .27, .22])
    # les sourcils : des poils gris, un par un
    so = np.zeros(len(c))
    for s in (1, -1):
        for i in range(95):
            u = r_.uniform(0, 1)
            a = np.array([.0115 + .0335 * u, 1.4185 + .0058 * math.sin(math.pi * min(1, u * .82)) - .0010 * u]) + r_.normal(0, (.0005, .0012))
            an = math.radians(62 - 58 * u + r_.normal(0, 9))
            b = a + np.array([math.cos(an), math.sin(an) * (1 if u < .75 else -.4)]) * r_.uniform(.0035, .0060)
            m = np.flatnonzero((np.abs(x * s - a[0]) < .009) & (np.abs(z - a[1]) < .009) & (dev > .3))
            e = b - a
            v = np.clip(((np.c_[x[m] * s, z[m]] - a) @ e) / (e @ e), 0, 1)
            d = np.linalg.norm(np.c_[x[m] * s, z[m]] - a - v[:, None] * e, axis=1)
            so[m] = np.maximum(so[m], np.exp(-(d / (.00028 * (1.1 - .6 * v))) ** 2) * r_.uniform(.45, .90))
    c = c * (1 - so[:, None]) + so[:, None] * np.array([.30, .275, .255])
    # la racine des cheveux, sous les mèches
    ch = lisse(1.4675, 1.4745, z + .35 * np.clip(ax - .022, 0, 1) * -1 + 1.05 * np.clip(ax - .020, 0, 1) + .0008 * np.sin(x * 900)) * 1.
    ch = np.maximum(ch, lisse(-.112, -.100, y) * (z > 1.35))
    c = c * (1 - ch[:, None]) + ch[:, None] * np.array([.23, .22, .21])
    C[t.m] = c
    # les yeux
    f = k('oeil')
    t = Toile(V, U, f, N)
    q = t.P[t.m]
    s = np.sign(q[:, 0])
    d = (q - OEIL * np.c_[s, np.ones(len(s)), np.ones(len(s))]) / RAY
    g = REGARD / np.linalg.norm(REGARD)
    h = np.array([0, 0, 1.]) - g * g[2]
    h /= np.linalg.norm(h)
    a, b = d @ np.cross(h, g) * RAY, d @ h * RAY                                    # dans le plan de l'iris, en mètres ; a > 0 : à droite de l'image, vu de face
    if np.cross(h, g)[0] < 0:
        a = -a
    r, an = np.hypot(a, b), np.arctan2(b, a)
    c = np.array([.66, .60, .53]) * (1 - .40 * lisse(.0065, .0120, np.abs(a)))[:, None] * np.array([1, .97, .95])
    I_ = .0066
    fib = .5 + .5 * np.sin(an * 23 + 2.2 * np.sin(an * 7)) * np.sin(an * 11 + 1.3)
    iris = np.array([.115, .150, .150]) * (.65 + .8 * fib)[:, None] * (1 + .9 * lisse(.002, -.005, b))[:, None]      # gris-vert, plus clair en bas : la lumière traverse
    iris = iris * (1 - .55 * lisse(.0035, .0024, r))[:, None] + np.array([.20, .125, .050]) * (.55 * lisse(.0042, .0028, r))[:, None]
    iris *= (1 - .78 * lisse(I_ - .0014, I_, r))[:, None]
    m = lisse(I_ + .0003, I_ - .0004, r)[:, None]
    c = c * (1 - m) + iris * m
    m = lisse(.0028, .0022, r)[:, None]
    c = c * (1 - m) + .006 * m
    c *= (1 - .52 * lisse(.0010, .0048, b))[:, None]                               # l'ombre de la paupière
    m = lisse(.00155, .00090, np.hypot(a + .0021, b - .0019))[:, None]
    c = c * (1 - m) + 1.0 * m
    m = .45 * lisse(.0011, .0004, np.hypot(a - .0024, b + .0026))[:, None]
    c = c * (1 - m) + np.array([.80, .84, .86]) * m
    C[t.m] = c
    # les mèches
    f = k('cheveux')
    t = Toile(V, U, f, N)
    q = t.valeur(f, A)
    j = np.clip(np.round(A[f[t.i[t.m]]][:, 0, 0]).astype(int), 0, int(A[:, 0].max()))
    lo, tr = q[:, 1], np.clip((q[:, 2] + 1) / 2, 0, 1)
    raies = gaussian_filter(r_.normal(size=(int(A[:, 0].max()) + 1, 90)), (0, .75))
    raies /= raies.std()
    v = raies[j, np.clip((tr * 88).astype(int), 0, 89)]
    ton = np.clip(.33 + .115 * v + .035 * (j % 3 - 1), .13, .80) * (.62 + .38 * lisse(0, .22, lo)) * (1 - .55 * np.abs(2 * tr - 1) ** 3)
    C[t.m] = ton[:, None] * np.array([1.0, .975, .94])
    for n in ('tete', 'oeil', 'cheveux'):                                       # vus de près, ils ne sont pas noyés dans l'ombre de la capuche
        t = Toile(V, U, k(n), N) if n != 'cheveux' else t
        m = t.m
        R['n'][m] = R['n'][m] * (0 if n == 'oeil' else .4) + np.array([.5, .5, 1]) * (1 if n == 'oeil' else .6)
        a_ = R['a'].shape[0]
        k_ = N // a_
        p = m[::k_, ::k_]
        R['a'][p] = {'tete': .52, 'oeil': .80, 'cheveux': .40}[n] + R['a'][p] * {'tete': .48, 'oeil': .10, 'cheveux': .60}[n]
