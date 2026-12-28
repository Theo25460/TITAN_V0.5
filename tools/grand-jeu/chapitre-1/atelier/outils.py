"""Petits outils communs : bruit, maillages en tableaux numpy, pierres, planches, branches.

Repère du JEU partout ici : x à droite, y en haut, z vers le lac (sud). Blender reçoit (x, -z, y) et le glTF rend le repère du jeu.
"""
import math
import numpy as np


# ------------------------------------------------------------------ bruit
def _h(ix, iy, iz, s):
    n = (ix * 374761393 + iy * 668265263 + iz * 2147483647 + s * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFF) / 0xFFFFFF


def bruit3(p, s=0):
    """Bruit de valeur lissé, -1..1, p (N,3)."""
    p = np.asarray(p, float)
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = np.where(dx, f[:, 0], 1 - f[:, 0]) * np.where(dy, f[:, 1], 1 - f[:, 1]) * np.where(dz, f[:, 2], 1 - f[:, 2])
                r = r + w * _h(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, s)
    return r * 2 - 1


def fbm(p, o=4, s=0, k=.5):
    p = np.asarray(p, float)
    a, r, t = 1., 0., 0.
    for i in range(o):
        r = r + a * bruit3(p, s + i * 17)
        t += a
        a *= k
        p = p * 2.03 + 11.7
    return r / t


def fbm2(x, z, o=4, s=0, k=.5):
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    return fbm(np.stack([x.ravel(), np.zeros(x.size), z.ravel()], 1), o, s, k).reshape(x.shape)


def rampe(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ maillages
class M:
    """Un maillage : sommets, faces (listes), coordonnées d'image par coin, matière par face, vent (0 fixe, 1 libre) par sommet."""

    def __init__(s):
        s.V, s.F, s.U, s.m, s.lisse = [], [], [], [], []
        s.P = None                                                              # si présent : les pierres seules vont là (leur lumière est cuite par sommet)

    def ajoute(s, V, F, U=None, mat='mur', lisse=False):
        b = len(s.V)
        V = np.asarray(V, float)
        s.V.extend(V.tolist())
        for i, f in enumerate(F):
            s.F.append([b + int(k) for k in f])
            s.m.append(mat)
            s.lisse.append(lisse)
            s.U.append([tuple(q) for q in (U[i] if U is not None else boite(V[list(f)]))])
        return b

    def joint(s, o):
        b = len(s.V)
        s.V.extend(o.V)
        s.F.extend([[b + k for k in f] for f in o.F])
        s.U.extend(o.U)
        s.m.extend(o.m)
        s.lisse.extend(o.lisse)


def boite(P):
    """Projection en boîte, en mètres : la matière garde son échelle partout."""
    P = np.asarray(P, float)
    n = np.zeros(3)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        n += np.cross(a, b)
    k = int(np.argmax(np.abs(n)))
    if k == 0:
        return P[:, [2, 1]]
    if k == 1:
        return P[:, [0, 2]]
    return P[:, [0, 1]]


def rot(axe, a):
    axe = np.asarray(axe, float)
    axe = axe / np.linalg.norm(axe)
    c, s = math.cos(a), math.sin(a)
    x, y, z = axe
    return np.array([[c + x * x * (1 - c), x * y * (1 - c) - z * s, x * z * (1 - c) + y * s],
                     [y * x * (1 - c) + z * s, c + y * y * (1 - c), y * z * (1 - c) - x * s],
                     [z * x * (1 - c) - y * s, z * y * (1 - c) + x * s, c + z * z * (1 - c)]])


CUBE_V = np.array([[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], float)
CUBE_F = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [2, 3, 7, 6], [1, 2, 6, 5], [0, 4, 7, 3]]


def cube_fin(n):
    """Un cube découpé n fois par côté, sommets soudés."""
    V, F, ix = [], [], {}

    def v(p):
        k = tuple(np.round(p, 5))
        if k not in ix:
            ix[k] = len(V)
            V.append(p)
        return ix[k]
    for f in CUBE_F:
        a, b, c, d = CUBE_V[f]
        for i in range(n):
            for j in range(n):
                q = lambda u, w: a + (b - a) * u / n + (d - a) * w / n
                F.append([v(q(i, j)), v(q(i + 1, j)), v(q(i + 1, j + 1)), v(q(i, j + 1))])
    return np.array(V), F


_CF = {n: cube_fin(n) for n in (1, 2, 3, 4, 6, 8)}


def pierre(m, c, t, g, n=2, rond=.45, rug=.10, mat='roche', R=None, ech=1.):
    """Une pierre : un cube à moitié arrondi, cabossé. c centre, t demi-tailles, g hasard."""
    m = m.P or m
    V, F = _CF[n]
    s = V / np.linalg.norm(V, axis=1, keepdims=True) * 1.25
    P = V * (1 - rond) + s * rond
    P = P * (1 + rug * bruit3(P * 1.3 + g.uniform(0, 99, 3), 3)[:, None] * 2)
    P = P * np.asarray(t, float)
    if R is None:
        R = rot(g.normal(size=3), g.uniform(0, 6.3)) if rond > .3 else rot([0, 1, 0], g.uniform(0, 6.3))
    P = P @ R.T
    o = g.uniform(0, 9, 2)
    U = [boite(P[f]) * ech + o for f in F]
    m.ajoute(P + np.asarray(c, float), F, U, mat, lisse=n >= 2)


def planche(m, a, b, l, e, g, haut=(0, 1, 0), mat='bois', plie=.0, casse=0., seg=1):
    """Une planche (ou une poutre) de a vers b, largeur l, épaisseur e ; fil du bois le long de u ; bout cassé en option."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = b - a
    L = np.linalg.norm(d)
    d /= L
    h = np.asarray(haut, float)
    s = np.cross(h, d)
    s /= np.linalg.norm(s)
    h = np.cross(d, s)
    V, F, U = [], [], []
    v0 = g.integers(0, 5) * .32
    u0 = g.uniform(0, 5)
    for i in range(seg + 1):
        t = i / seg
        p = a + d * L * t + h * (-plie * 4 * t * (1 - t)) + g.normal(0, .004, 3) * (seg > 1)
        for k, (x, y) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
            q = p + s * x * l / 2 + h * y * e / 2
            if casse and i == seg:
                q = q + d * g.uniform(-casse, casse)
            V.append(q)
    larg = [l, e, l, e]
    acc = [0, l, l + e, 2 * l + e]
    for i in range(seg):
        for k in range(4):
            k2 = (k + 1) % 4
            F.append([i * 4 + k, i * 4 + k2, (i + 1) * 4 + k2, (i + 1) * 4 + k])
            u1, u2 = u0 + L * i / seg, u0 + L * (i + 1) / seg
            va, vb = v0 + acc[k], v0 + acc[k] + larg[k]
            U.append([(u1, va), (u1, vb), (u2, vb), (u2, va)])
    F.append([3, 2, 1, 0])
    U.append([(u0, v0 + e), (u0 + .02, v0 + e), (u0 + .02, v0), (u0, v0)])
    n = seg * 4
    F.append([n, n + 1, n + 2, n + 3])
    U.append([(u0, v0), (u0 + .02, v0), (u0 + .02, v0 + e), (u0, v0 + e)])
    m.ajoute(V, F, U, mat)


def tube(m, P, R, n=8, mat='bois', g=None, uL=1., bouts=True, lisse=True, vL=None):
    """Un tube le long des points P, rayons R. u fait le tour, v suit la longueur (écorce : fil vertical)."""
    P = np.asarray(P, float)
    k = len(P)
    R = np.broadcast_to(np.asarray(R, float), (k,))
    T = np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9
    r = np.array([1., 0, 0]) if abs(T[0][0]) < .8 else np.array([0, 0, 1.])
    V, L = [], 0.
    Ls = []
    for i in range(k):
        r = r - T[i] * (r @ T[i])
        r /= np.linalg.norm(r)
        b = np.cross(T[i], r)
        if i:
            L += np.linalg.norm(P[i] - P[i - 1])
        Ls.append(L)
        for j in range(n):
            a = 2 * math.pi * j / n
            V.append(P[i] + (r * math.cos(a) + b * math.sin(a)) * R[i])
    F, U = [], []
    tour = max(1, round(2 * math.pi * R.max() / uL * 2) / 2) if vL is None else vL
    for i in range(k - 1):
        for j in range(n):
            j2 = (j + 1) % n
            F.append([i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j])
            u1, u2 = j / n * tour, (j + 1) / n * tour
            if mat == 'bois':                                       # le bois a son fil le long de u
                U.append([(Ls[i], u1), (Ls[i], u2), (Ls[i + 1], u2), (Ls[i + 1], u1)])
            else:
                U.append([(u1, Ls[i]), (u2, Ls[i]), (u2, Ls[i + 1]), (u1, Ls[i + 1])])
    if bouts:
        a = np.linspace(0, 2 * math.pi, n, endpoint=False)
        c = np.stack([np.cos(a), np.sin(a)], 1) * R[0] + .5
        F.append(list(range(n))[::-1])
        U.append([tuple(q) for q in c[::-1]])
        F.append([(k - 1) * n + j for j in range(n)])
        U.append([tuple(q) for q in c])
    m.ajoute(V, F, U, mat, lisse)


def carte(m, base, droite, haut, case, mat='plantes', creux=0.):
    """Un rectangle qui porte une plante de la planche : base (milieu du pied), vecteurs droite et haut (taille comprise), case x,y,w,h (haut-gauche)."""
    base, droite, haut = (np.asarray(q, float) for q in (base, droite, haut))
    x, y, w, h = case
    V = [base - droite / 2, base + droite / 2, base + droite / 2 + haut, base - droite / 2 + haut]
    U = [[(x, 1 - y - h), (x + w, 1 - y - h), (x + w, 1 - y), (x, 1 - y)]]
    m.ajoute(V, [[0, 1, 2, 3]], U, mat)


# ------------------------------------------------------------------ vers Blender
def objet(m, nom, mats):
    import bpy
    me = bpy.data.meshes.new(nom)
    V = np.asarray(m.V, float)
    B = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1)
    me.from_pydata(B.tolist(), [], m.F)
    uv = me.uv_layers.new(name='UVMap')
    uv.data.foreach_set('uv', np.asarray([q for f in m.U for q in f], np.float32).ravel())
    noms = [n for n in mats if n in set(m.m)]
    for n in noms:
        me.materials.append(mats[n])
    ix = {n: i for i, n in enumerate(noms)}
    me.polygons.foreach_set('material_index', np.array([ix[q] for q in m.m], np.int32))
    me.polygons.foreach_set('use_smooth', np.array(m.lisse, bool))
    me.update()
    ob = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(ob)
    return ob
