"""Les habitants, deuxième façon : ce qui fait la qualité des personnes cousues (vrais cheveux, vrais plis, vrai visage) passe dans le modèle du jeu au lieu de se perdre en route.

Ce qui change par rapport à habitants_village.cuire : le visage garde ses paupières, ses narines et ses lèvres ; les yeux sont deux globes peints ; les sourcils viennent des vrais poils ; les cheveux et la barbe
sont une masse peinte mèche par mèche d'après les cheveux cousus, avec des mèches détachées au bord ; chaque habit a une épaisseur à ses ouvertures ; ce qu'un autre habit cache s'en va ; le relief des plis est
une vraie image de relief, éclairée par le soleil du jeu ; chaque pièce dit de quelle matière elle est (peau, œil, poil, cuir, laine, lin).

usage : comme habitants_village.py (« cuire » et « gestes » passent ici tout seuls pour les noms de FINS).
"""
import os
import math

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

import habitants_du_jeu as H_
import temps_reel as TR
import visage_age as AG

GRIS = dict(anselme=(.40, .385, .355), gil=(.30, .275, .24), cyprien=(.36, .345, .32))          # blancs, mais pas brûlés par le soleil : les mèches doivent se lire
BANC = os.environ.get('BANC')                                                  # un dossier : cuire s'arrête aux cheveux et y laisse de quoi les essayer seuls
FINS = ('isaure', 'tomaz', 'sacha', 'cyprien', 'gil', 'anselme', 'ruben', 'thais', 'joren', 'marthe', 'odile', 'solene', 'basile', 'maia', 'lison', 'nine')
N_IMAGE = 768
BRAS_NUS = ('tomaz', 'sacha', 'gil', 'ruben', 'basile', 'cyprien', 'thais', 'marthe')          # manches retroussées : l'avant-bras se voit
PEAU, OEIL, POIL, CUIR, LAINE, LIN = range(6)
MATIERES = dict(bas=LAINE, tete=PEAU, mains=PEAU, oeil=OEIL, cheveux=POIL, barbe=POIL, tresse=POIL, chignon=POIL, cape=LAINE, chale=LAINE, coiffe=LAINE, gilet=CUIR, ceinture=CUIR, lien=CUIR, pantalon=LAINE, haut=LIN, revers=LIN, tablier=LIN, jupe=LAINE,
                foulard=LIN, bretelle=CUIR, corde=LIN)
AUTRE = dict(gil=dict(coiffe=LIN), marthe=dict(coiffe=LIN), lison=dict(coiffe=LIN), cyprien=dict(coiffe=LIN), basile=dict(tablier=CUIR), thais=dict(tablier=CUIR), odile=dict(gilet=LAINE), maia=dict(gilet=LAINE), nine=dict(gilet=LAINE), solene=dict(gilet=LAINE))
EPAIS = dict(cape=.010, gilet=.008, haut=.005, revers=.005, tablier=.005, jupe=.008, chale=.009, pantalon=.005, coiffe=.007)      # mètres : ce qu'on voit au bord d'un habit
PLUS = dict(chale=1.35, haut=1.35, gilet=1.2, pantalon=1.05, cape=1.35, revers=1.0)       # part de triangles de chaque habit, par rapport à la première façon
IRIS = dict(isaure=(.060, .085, .050), tomaz=(.105, .055, .024), sacha=(.050, .026, .014), gil=(.095, .125, .150), anselme=(.080, .115, .150), joren=(.070, .115, .125), marthe=(.110, .080, .036), lison=(.075, .110, .135), odile=(.045, .024, .013))
lisse = AG.lisse


def couvert(BV, c, n, noms, loin=.055, biais=.75):
    """Ce point est-il caché par un autre habit, de face et de biais ?"""
    from mathutils import Vector
    t = np.cross(n, [0, 0, 1.] if abs(n[2]) < .9 else [1., 0, 0])
    t /= np.linalg.norm(t)
    b = np.cross(n, t)
    for u in (0 * n, t, -t, b, -b):
        d = n + u * biais
        d /= np.linalg.norm(d)
        if not any(BV[k].ray_cast(Vector(c + n * 1e-3), Vector(d), loin)[0] is not None for k in noms):
            return False
    return True


def se_voit(c, n, arbres, loin=.15, D=np.random.default_rng(5).normal(size=(48, 3))):
    """Y a-t-il un seul côté d'où l'on voit ce point ? Plus sûr que « couvert » près d'une ouverture : une manche, une capuche."""
    from mathutils import Vector
    return any((d @ n) > .10 and all(b.ray_cast(Vector(c - n * 1e-3), Vector(d), loin)[0] is None for b in arbres) for d in D / np.linalg.norm(D, axis=1, keepdims=True))


def bords(V, F):
    """Les points des vraies ouvertures d'un habit cousu : col, poignets, bas."""
    E = np.sort(np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))]), 1)
    u, n = np.unique(E, axis=0, return_counts=True)
    return V[np.unique(u[n == 1])]


def alleger(K, o, n, poids=None, fort=.5):
    """Réduit à n triangles ; poids (0 à 1 par point) : là où il en faut plus."""
    import bpy
    t = K.triangles(o)
    for k in (.9, .7, .5, .3, .1, 0) if poids is not None else (0,):            # trop protégé, le compte n'est pas atteint : on protège un peu moins
        q = o.modifiers.new('d', 'DECIMATE')
        q.ratio = min(1, n / max(1, t))
        if k:
            g = o.vertex_groups.get('g') or o.vertex_groups.new(name='g')
            for i, p in enumerate(poids):
                g.add([i], float(p) * k, 'REPLACE')
            q.vertex_group, q.invert_vertex_group, q.vertex_group_factor = 'g', True, fort
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
        if sum(len(f.vertices) - 2 for f in me.polygons) < 1.06 * n + 20:
            break
    o.vertex_groups.clear()
    o.data = me
    for f in me.polygons:
        f.use_smooth = True
    return o


def au_bord(o, l=.012):
    """1 au bord d'une pièce, 0 à l centimètres : un bord net ne doit pas partir en dents de scie."""
    P, F = np.array([v.co for v in o.data.vertices]), [tuple(p.vertices) for p in o.data.polygons]
    b = bords(P, F)
    return np.clip(1.4 - cKDTree(b).query(P)[0] / l, 0, 1) if len(b) else None


def tailler(K, nom, morceaux, n, garde=None, mini=60, poids=None, fort=.5, doux=0):
    """Comme cuisson.reduire, sans les lambeaux que laisse la coupe de ce qui est caché : un lambeau devient un triangle qui flotte."""
    V = np.concatenate([a for a, _ in morceaux])
    F, b = [], 0
    for a, f in morceaux:
        F += [tuple(i + b for i in q) for q in f]
        b += len(a)
    if garde:
        C = np.array([V[list(f)].mean(0) for f in F])
        N_ = K.normales(V, F)
        M = np.array([N_[list(f)].mean(0) for f in F])
        k = np.array([garde(c, m) for c, m in zip(C, M)])
        E = np.array([(i, f[j]) for i, f in enumerate(F) for j in range(len(f))])
        for _ in range(3):                                                     # le bord de la coupe est lissé, et un peu large
            v = np.bincount(E[:, 1], k[E[:, 0]], len(V)) / np.maximum(1, np.bincount(E[:, 1], minlength=len(V)))
            k = np.bincount(E[:, 0], v[E[:, 1]], len(F)) / np.bincount(E[:, 0], minlength=len(F)) > .42
        F0 = F
        F = [f for f, q in zip(F, k) if q]
        if doux:                                                               # un petit trou n'est pas une ouverture : on le referme
            j = [f for f, q in zip(F0, k) if not q]
            grands = set(sans_iles_f(V, j, 160)) if j else set()
            F += [f for f in j if f not in grands]
    F = sans_iles_f(V, F, mini)
    if doux:                                                                   # le bord d'une coupe suit les mailles : on le détend
        E = np.sort(np.array([(f[i], f[(i + 1) % len(f)]) for f in F for i in range(len(f))]), 1)
        u, m = np.unique(E, axis=0, return_counts=True)
        u = u[m == 1]
        nb = np.bincount(u.ravel(), minlength=len(V))
        V = V.copy()
        for _ in range(doux):
            q = np.stack([np.bincount(u[:, 0], V[u[:, 1], i], len(V)) + np.bincount(u[:, 1], V[u[:, 0], i], len(V)) for i in range(3)], 1)
            k = nb == 2
            V[k] = .5 * V[k] + .5 * q[k] / 2
    o = K.reduire(nom, [(V, F)], 10 ** 9)
    if not len(o.data.polygons):                                               # rien n'en dépasse : la jupe longue de Lison cache ses bas
        return None
    return sans_iles(alleger(K, o, n, poids(K.pts(o)) if poids else au_bord(o), fort), 4)


def sans_iles_f(V, F, mini):
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, u = np.unique(np.round(V, 5), axis=0, return_inverse=True)
    u = u.ravel()
    A = np.array([(u[f[0]], u[q]) for f in F for q in f[1:]])
    l = connected_components(coo_matrix((np.ones(len(A)), (A[:, 0], A[:, 1])), (u.max() + 1,) * 2), False)[1]
    lf = np.array([l[u[f[0]]] for f in F])
    return [f for f, q in zip(F, np.bincount(lf)[lf] >= mini) if q]


def sans_iles(o, mini):
    import bpy
    V, F = np.array([v.co for v in o.data.vertices]), [tuple(p.vertices) for p in o.data.polygons]
    G = sans_iles_f(V, F, mini)
    if len(G) < len(F):
        me = bpy.data.meshes.new(o.data.name)
        i, j = np.unique(np.concatenate([list(f) for f in G]), return_inverse=True)
        L, a = [], 0
        for f in G:
            L.append(j[a:a + len(f)].tolist())
            a += len(f)
        me.from_pydata(V[i].tolist(), [], L)
        for f in me.polygons:
            f.use_smooth = True
        o.data = me
    return o


def moule(V, F, r, lissage=2):
    """Une seule peau autour d'une pièce faite de dix morceaux : une botte et ses lacets, un revers roulé."""
    import bpy
    me = bpy.data.meshes.new('m')
    me.from_pydata(V.tolist(), [], F)
    o = bpy.data.objects.new('m', me)
    bpy.context.scene.collection.objects.link(o)
    q = o.modifiers.new('e', 'SOLIDIFY')
    q.thickness, q.offset = r * 1.2, 0
    q = o.modifiers.new('r', 'REMESH')
    q.mode, q.voxel_size = 'VOXEL', r
    if lissage:
        q = o.modifiers.new('l', 'SMOOTH')
        q.iterations = lissage
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    P, G = np.array([v.co for v in me2.vertices]), [tuple(p.vertices) for p in me2.polygons]
    bpy.data.objects.remove(o)
    return P, G


def ourler(o, e, vrais):
    """Le bord d'un habit rentre d'une épaisseur : l'étoffe n'est plus une feuille. vrais : les points des ouvertures ; une coupe faite là où rien ne se voit reste comme elle est."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.normal_update()
    ab = cKDTree(vrais) if len(vrais) else None
    A = [a for a in bm.edges if a.is_boundary and ab is not None and max(ab.query(np.array(v.co))[0] for v in a.verts) < .012]
    if not A:
        bm.free()
        return o
    n = {v: v.normal.copy() for a in A for v in a.verts}
    r = bmesh.ops.extrude_edge_only(bm, edges=A)['geom']
    neufs = [q for q in r if isinstance(q, bmesh.types.BMVert)]
    ar = cKDTree(np.array([v.co for v in n]))
    L = list(n)
    for v in neufs:
        v.co = v.co - n[L[ar.query(np.array(v.co))[1]]] * e
    bmesh.ops.recalc_face_normals(bm, faces=[f for f in r if isinstance(f, bmesh.types.BMFace)])
    bm.to_mesh(o.data)
    bm.free()
    for f in o.data.polygons:
        f.use_smooth = True
    return o


def tete(K, V, F, garde, yeux, n=1500, caches=()):
    """La tête sans l'intérieur de la bouche ni des orbites ; les triangles vont aux yeux, au nez et à la bouche."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    ar = BVHTree.FromPolygons(V.tolist(), F)
    N_ = K.normales(V, F)
    r_ = np.random.default_rng(3)
    D = r_.normal(size=(90, 3))
    D /= np.linalg.norm(D, axis=1, keepdims=True)
    G_ = []
    for f in F:
        c, m = V[list(f)].mean(0), N_[list(f)].mean(0)
        if garde(c, m):
            G_.append((f, any((d @ m) > .10 and ar.ray_cast(Vector(c + m * 3e-4), Vector(d), .22)[0] is None and all(b.ray_cast(Vector(c - m * 2e-3), Vector(d), .15)[0] is None for b in caches) for d in D)))
    voit, E = np.array([v for _, v in G_]), {}
    for i, (f, _) in enumerate(G_):
        for a, b in zip(f, (*f[1:], f[0])):
            E.setdefault((min(a, b), max(a, b)), []).append(i)
    A2 = np.array([q for q in E.values() if len(q) == 2])
    for seuil in (2, 2, 2, 2, 1, 2, 2):                                          # un pli de la joue cache quelques facettes : on rebouche, puis on garde une rangée de plus au bord
        k = np.bincount(A2[:, 0], voit[A2[:, 1]], len(voit)) + np.bincount(A2[:, 1], voit[A2[:, 0]], len(voit))
        voit = voit | (k >= seuil)
    cou = np.array([V[list(f)][:, 2].mean() for f, _ in G_]) < yeux[0][0][2] - .10      # la peau descend sous le col : sinon le jour passe entre les deux
    for _ in range(4):
        voit = voit | cou & (np.bincount(A2[:, 0], voit[A2[:, 1]], len(voit)) + np.bincount(A2[:, 1], voit[A2[:, 0]], len(voit)) > 0)
    o = K.reduire('tete', [(V, sans_iles_f(V, [f for (f, _), v in zip(G_, voit) if v], 30))], 10 ** 9)
    ze, ye = yeux[0][0][2], yeux[0][0][1]
    P_ = K.pts(o)
    ax = np.abs(P_[:, 0])
    p = np.exp(-(((ax - abs(yeux[0][0][0])) / .024) ** 2 + ((P_[:, 2] - ze) / .017) ** 2)) + .8 * np.exp(-((ax / .030) ** 2 + ((P_[:, 2] - ze + .062) / .020) ** 2)) + .6 * np.exp(-((ax / .019) ** 2 + ((P_[:, 2] - ze + .032) / .020) ** 2))
    p = np.clip(p, 0, 1) * (P_[:, 1] < ye + .010)
    if n > 1700:                                                               # une tête rase : le crâne se découpe sur le ciel
        p = np.maximum(p, .75 * lisse(ze + .035, ze + .075, P_[:, 2]))
    alleger(K, o, n, p, .35)
    o['part'] = 'tete'
    return o


def globes(yeux):
    """Le devant de chaque œil, du centre de la pupille au bord caché par les paupières."""
    V, F = [], []
    for c, r in yeux:
        b, n, A = len(V), 12, np.radians([16, 32, 50, 72])
        V.append(c + [0, -r, 0])
        for a in A:
            V += [c + r * np.array([math.sin(a) * math.cos(t), -math.cos(a), math.sin(a) * math.sin(t)]) for t in np.linspace(0, math.tau, n, endpoint=False)]
        F += [[b, b + 1 + i, b + 1 + (i + 1) % n] for i in range(n)]
        F += [[b + 1 + k * n + i, b + 1 + (k + 1) * n + i, b + 1 + (k + 1) * n + (i + 1) % n, b + 1 + k * n + (i + 1) % n] for k in range(len(A) - 1) for i in range(n)]
    return AG.objet('oeil', V, F)


# ------------------------------------------------------------------ les cheveux
def brins(v):
    """Chaque sorte de poil, brin par brin : {sorte: (brins, points, 3)}."""
    r = {}
    for h in v.tetes:
        me, n = h.data, h.name.lower()
        k = 'chignon' if 'chignon' in n else 'barbe' if 'barbe' in n or 'moustache' in n else None if 'cil' in n and 'sourcil' not in n else 'sourcil' if 'sourcil' in n else 'cheveux'
        if not k or not len(me.curves):
            continue
        P_ = np.zeros(len(me.points) * 3, np.float32)
        me.points.foreach_get('position', P_)
        M = np.array(h.matrix_world)
        q = P_.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        d = np.zeros(len(me.curves), np.int32)
        me.curves.foreach_get('points_length', d)
        if d.min() != d.max():
            bouts = np.r_[0, np.cumsum(d)]
            q = np.stack([q[np.linspace(a, b - 1, 8).round().astype(int)] for a, b in zip(bouts[:-1], bouts[1:])])
        else:
            q = q.reshape(len(d), -1, 3)
        t = np.linspace(0, q.shape[1] - 1, 8)
        i = np.minimum(t.astype(int), q.shape[1] - 2)
        w = (t - i)[None, :, None]
        r.setdefault(k, []).append(q[:, i] * (1 - w) + q[:, i + 1] * w)
    return {k: np.concatenate(q) for k, q in r.items()}


class Meches:
    """Les brins rangés en mèches : la ligne du milieu de chacune, sa largeur."""

    def __init__(s, B, n, graine=1):
        from scipy.cluster.vq import kmeans2
        r_ = np.random.default_rng(graine)
        Q = B[r_.permutation(len(B))[:14000]]
        X_ = Q[:, [0, 3, 5, 7]].reshape(len(Q), -1) * np.repeat([.7, 1, 1, 1], 3)
        n = min(n, len(Q) // 6)
        C, l = kmeans2(X_, n, iter=7, minit='points', rng=1) if 'rng' in kmeans2.__code__.co_varnames else kmeans2(X_, n, iter=7, minit='points', seed=1)
        nb = np.bincount(l, minlength=n)
        ok = np.flatnonzero(nb > 3)
        s.C = np.stack([Q[l == i].mean(0) for i in ok])                        # (mèches, 8, 3)
        s.l = np.array([np.median(np.linalg.norm(Q[l == i] - Q[l == i].mean(0), axis=2)) for i in ok])
        t = np.linspace(0, 7, 29)
        i = np.minimum(t.astype(int), 6)
        w = (t - i)[None, :, None]
        s.D = s.C[:, i] * (1 - w) + s.C[:, i + 1] * w
        s.arbre = cKDTree(s.D.reshape(-1, 3))
        s.ton = r_.normal(0, 1, len(ok))

    def lire(s, P, N):
        """Pour chaque point d'une surface : la mèche du dessus, la distance à son milieu (0 à 1), la place de la racine (0) à la pointe (1)."""
        d, j = s.arbre.query(P, 14)
        k, t = j // s.D.shape[1], (j % s.D.shape[1]) / (s.D.shape[1] - 1)
        e = s.D.reshape(-1, 3)[j] - P[:, None]
        h = np.einsum('ijk,ik->ij', e, N)
        la = np.linalg.norm(e - h[..., None] * N[:, None], axis=2)
        cout = la / np.maximum(s.l[k], .0015) - 260 * h                        # la plus proche, ou une plus haute qui passe devant
        i = cout.argmin(1)
        a = np.arange(len(P))
        return k[a, i], np.clip(la[a, i] / (1.7 * np.maximum(s.l[k[a, i]], .0015)), 0, 1), t[a, i], h[a, i]


def chevelure(K, nom, B, M, n, V, F, r=.0066, creux=.0016, enfouit=.0040, garde=None, bas=-9., yeux=None):
    """Cheveux ou barbe : un seul volume plein, creusé entre les mèches, mince au bout, et qui entre dans la peau au bord. Rien n'est découpé dans une épaisseur : pas de tranche, pas d'éclat."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    from skimage import measure
    H = .0017
    t = np.linspace(0, 7, 43)
    i = np.minimum(t.astype(int), 6)
    P = B[:, i] * (1 - (t - i))[None, :, None] + B[:, i + 1] * (t - i)[None, :, None]
    u = np.broadcast_to(t / 7, P.shape[:2]).ravel()
    P = P.reshape(-1, 3)
    a, b = P.min(0) - .022, P.max(0) + .022
    T = np.ceil((b - a) / H).astype(int)
    D = np.zeros(T, np.float32)
    q = np.round((P - a) / H).astype(int)
    np.add.at(D, tuple(q.T), (1 - .55 * u ** 2).astype(np.float32))
    D = gaussian_filter(D, 1.1)
    D = 1 - np.exp(-D / max(1e-6, .35 * np.median(D[tuple(q.T)])))                # peu ou beaucoup de brins : la même masse
    D = gaussian_filter(D, r / H * .62)
    ar = BVHTree.FromPolygons(V.tolist(), F)

    def au_dessus(P):                                                          # hauteur au-dessus de la peau, négative dessous
        o = np.full(len(P), .05)
        for k, p in enumerate(P):
            j = ar.find_nearest(Vector(p), .05)
            if j[0] is not None:
                o[k] = j[3] * (1 if (p - np.array(j[0])) @ np.array(j[1]) > 0 else -1)
        return o
    g = [np.arange(0, m + 3, 3) for m in T]                                    # la peau, trois fois moins fine, suffit
    G_ = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3) * H + a
    S = au_dessus(G_).reshape([len(x) for x in g])
    from scipy.ndimage import zoom, grey_closing
    S = zoom(S, [t_ / m for t_, m in zip((np.array(S.shape) - 1) * 3 + 1, S.shape)], order=1)[:T[0], :T[1], :T[2]]
    if S.shape != D.shape:
        S = np.pad(S, [(0, d - e) for d, e in zip(D.shape, S.shape)], mode='edge')
    D = np.maximum(D, .62 * np.clip(-(S + enfouit) / .003, 0, 1))              # la tête bouche le dessous : pas de face cachée entre la peau et la masse
    D = np.maximum(D, .97 * grey_closing(D, size=(5, 5, 5)))
    if yeux is not None:                                                       # une barbe laisse la bouche libre : elle est à deux centimètres sous le nez
        ze = yeux[0][0][2]
        zs = ze - np.arange(.044, .071, .001)
        k = np.abs(V[:, 0]) < .006
        y = np.array([V[k & (np.abs(V[:, 2] - z) < .0025), 1].min() if (k & (np.abs(V[:, 2] - z) < .0025)).any() else np.nan for z in zs])
        y = np.interp(zs[::-1], zs[~np.isnan(y)][::-1], y[~np.isnan(y)][::-1])[::-1]
        zb = zs[np.argmax(y[4:] - y[:-4]) + 2] - .0205
        X, Z = np.arange(T[0]) * H + a[0], np.arange(T[2]) * H + a[2]
        D *= lisse(.75, 1.35, np.sqrt((X[:, None] / .0265) ** 2 + ((Z[None] - zb) / .0088) ** 2))[:, None, :]
    P, I, _, _ = measure.marching_cubes(gaussian_filter(D, .8), .30, spacing=(H,) * 3)
    P = P + a
    I = I[:, ::-1]
    N_ = K.normales(P, [tuple(f) for f in I])
    if (N_ * (P - P.mean(0))).sum() < 0:
        I, N_ = I[:, ::-1], -N_
    _, x, _, _ = M.lire(P, N_)
    x = np.minimum(x, 1)
    P = P + N_ * (creux * (1 - 1.7 * x ** 2))[:, None]                         # le creux entre deux mèches
    s_ = au_dessus(P)
    k = (s_[I] > -.0032).any(1)
    j = np.flatnonzero(~k)                                                     # là où une oreille affleure, la masse resterait percée
    grands = set(sans_iles_f(P, [tuple(int(e) for e in f) for f in I[j]], 1500)) if len(j) else set()
    k[j] = [tuple(int(e) for e in f) not in grands for f in I[j]]
    if garde is not None:
        C, N_ = P[I].mean(1), N_[I].mean(1)
        k &= np.array([bool(e) and garde(c, m) for e, c, m in zip(k, C, N_)])
    if bas > -9:
        k &= P[I].mean(1)[:, 2] > bas
    I = sans_iles_f(P, [tuple(int(e) for e in f) for f in I[k]], 400)
    return sans_iles(alleger(K, K.reduire(nom, [(P, I)], 10 ** 9), n), 40)


def natte(K, nom, L, anneaux=84, cotes=4):
    """Une vraie tresse garde ses trois brins : chacun redevient un tube simple, posé sur son propre fil. Une réduction à l'aveugle en faisait des pointes."""
    lots = []
    for P, F in L:
        n = np.unique(np.abs(np.diff(np.array([f[:4] for f in F]), axis=1)).ravel(), return_counts=True)
        s = [int(q) for q in n[0][np.argsort(-n[1])] if 3 <= q <= 64][0]       # le nombre de points d'un anneau
        R = P[:len(P) // s * s].reshape(-1, s, 3)
        c, r = R.mean(1), np.linalg.norm(R - R.mean(1, keepdims=True), axis=2).mean()
        i = np.linspace(0, len(c), anneaux, endpoint=False).astype(int)
        c = c[i]
        t = np.roll(c, -1, 0) - np.roll(c, 1, 0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        a = c - c.mean(0)
        a -= (a * t).sum(1, keepdims=True) * t
        a /= np.linalg.norm(a, axis=1, keepdims=True)
        b = np.cross(t, a)
        f = np.arange(cotes) / cotes * 2 * np.pi + np.pi / cotes
        V = (c[:, None] + 1.12 * r * (np.cos(f)[None, :, None] * a[:, None] + np.sin(f)[None, :, None] * b[:, None])).reshape(-1, 3)
        j = lambda x, y: (x % anneaux) * cotes + y % cotes
        G_ = [q for x in range(anneaux) for y in range(cotes) for q in ((j(x, y), j(x + 1, y), j(x + 1, y + 1)), (j(x, y), j(x + 1, y + 1), j(x, y + 1)))]
        N_ = K.normales(V, G_)
        if (N_ * (V - np.repeat(c, cotes, 0))).sum() < 0:
            G_ = [q[::-1] for q in G_]
        lots.append((V, G_))
        print('   brin de tresse', s, 'points par anneau, rayon', round(float(r), 4), flush=True)
    o = K.reduire(nom, lots, 10 ** 9)
    o['natte'] = [anneaux, cotes]
    return o


def touffe(K, nom, P, F, n, r=.0065):
    """Des couettes faites de brins épais deviennent deux touffes pleines : de près on voit des cheveux, pas des pailles."""
    from skimage import measure
    H = .0017
    Q = np.concatenate([P] + [P[[f[i] for f in F]] * (1 - w) + P[[f[(i + 1) % len(f)] for f in F]] * w for i in range(3) for w in (.25, .5, .75)])
    a = Q.min(0) - .02
    T = np.ceil((Q.max(0) + .02 - a) / H).astype(int)
    D = np.zeros(T, np.float32)
    q = np.round((Q - a) / H).astype(int)
    D[tuple(q.T)] = 1
    D = gaussian_filter(D, r / H * .6)
    D = 1 - np.exp(-D / (.45 * np.median(D[tuple(q.T)])))
    p, I, _, _ = measure.marching_cubes(gaussian_filter(D, 1.), .42, spacing=(H,) * 3)
    p, I = p + a, I[:, ::-1]
    N_ = K.normales(p, [tuple(f) for f in I])
    if (N_ * (p - Q[cKDTree(Q).query(p)[1]])).sum() < 0:
        I = I[:, ::-1]
    return alleger(K, K.reduire(nom, [(p, sans_iles_f(p, [tuple(int(e) for e in f) for f in I], 300))], 10 ** 9), n)


def coiffer(B, centre, marge=.005):
    """Aucune mèche ne pointe hors de la masse comme une corne : chaque point reste près du rayon de ses voisins."""
    q = B.reshape(-1, 3) - centre
    r = np.linalg.norm(q, axis=1)
    d = q / r[:, None]
    m = np.median(r[cKDTree(d).query(d, 400)[1]], 1)
    return (centre + d * np.minimum(r, m + marge)[:, None]).reshape(B.shape)


def normales_image(t, F, N_):
    w = np.clip(t.b[t.m], 0, 1)
    n = np.einsum('ij,ijk->ik', w / w.sum(1, keepdims=True), N_[F[t.i[t.m]]])
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def relief(h, m, force):
    """Une hauteur dans l'image devient une image de relief (X vers la droite, Y vers le haut)."""
    b = gaussian_filter(m.astype(float), 1.2)
    g = np.where(b > 1e-3, gaussian_filter(np.where(m, h, 0), 1.2) / np.maximum(b, 1e-3), 0)
    n = np.stack([-(np.roll(g, -1, 1) - np.roll(g, 1, 1)) * force, (np.roll(g, -1, 0) - np.roll(g, 1, 0)) * force, np.ones_like(g)], -1)
    return (n / np.linalg.norm(n, axis=2, keepdims=True)) * .5 + .5


def peindre_poils(R, V, U, F, N_, M, ton, N, gris=0., racine=.55):
    t = AG.Toile(V, U, F, N)
    P, n = t.P[t.m], normales_image(t, F, N_)
    k, x, u, h = M.lire(P, n)
    r_ = np.random.default_rng(4)
    fin = gaussian_filter(r_.normal(size=(len(M.C), 64)), (0, 1.0))
    fin /= fin.std()
    q = np.clip((x * 31 * np.where((P[:, 0] * 977 + P[:, 2] * 1399) % 1 > .5, 1, 1)).astype(int), 0, 63)
    v = (1 + .26 * M.ton[k] + .13 * fin[k, q]) * (1 - .50 * x ** 2) * (racine + (1.12 - racine) * lisse(0, .45, u)) * (1 + .22 * lisse(.55, 1, u))
    c = np.array(ton) * np.clip(v, .30, 2.1)[:, None]
    R['c'][t.m] = c * (1 - gris) + gris * c.mean(1, keepdims=True)
    H = np.zeros((N, N))
    H[t.m] = (1 - x ** 2) * 1.0 + .12 * fin[k, q]
    R['n'][t.m] = relief(H, t.m, 1.5)[t.m]
    return t


def peindre_visage(R, V, U, F, N_, yeux, B, ton, iris, N, nom, ferme=0.):
    t = AG.Toile(V, U, F['tete'], N)
    q, c = t.P[t.m], R['c'][t.m]
    x, y, z = q.T
    e0, r = yeux[0]
    ze, xe, ye = e0[2], abs(e0[0]), e0[1]
    dev = lisse(ye + .035, ye + .005, y) * (z > ze - .125)
    moy = np.median(c[dev > .9], 0)
    c = moy * (c / moy) ** .85
    ax = np.abs(x)
    f = lambda x_, dz, a, b, col, w: c * (1 - (g := (w * dev * np.exp(-(((ax - x_) / a) ** 2 + ((z - ze - dz) / b) ** 2)))[:, None])) + c * np.array(col) * g
    c = f(xe + .008, -.031, .017, .012, (1.14, .88, .83), .50)                    # les pommettes, le bout du nez, le menton : le sang sous la peau
    c = f(0, -.036, .011, .009, (1.13, .89, .85), .50)
    c = f(xe, -.0135, .013, .0050, (.88, .80, .82), .40)                       # sous l'œil
    c = f(xe + .001, .0120, .014, .0050, (1.22, 1.18, 1.15), .55)              # sous le sourcil : l'arcade prend le jour
    c = f(0, .040, .040, .020, (1.08, 1.05, 1.02), .5)
    # le bord des paupières et les cils
    for (o, ra) in yeux:
        d = q - o
        l = np.linalg.norm(d, axis=1)
        b = lisse(ra + .0036, ra + .0012, l) * (d[:, 1] < -.004) * (np.abs(d[:, 0]) < ra * 1.02)
        h = b * lisse(-.0012, .0014, d[:, 2])
        c = c * (1 - .88 * h[:, None]) + .88 * h[:, None] * np.array([.030, .018, .013])
        h = b * lisse(.0002, -.0018, d[:, 2])
        c = c * (1 - .45 * h[:, None]) + .45 * h[:, None] * np.array([.30, .12, .09])
    # les sourcils : là où poussent les vrais poils
    if 'sourcil' in B:
        S = B['sourcil']
        w = np.linspace(0, 1, 5)[None, :, None]
        S = np.concatenate([S[:, i][:, None] * (1 - w) + S[:, i + 1][:, None] * w for i in range(S.shape[1] - 1)], 1).reshape(-1, 3)
        a = cKDTree(S[:, [0, 2]])
        m = np.flatnonzero((dev > .2) & (z > ze) & (z < ze + .045))
        nb = np.array([len(i) for i in a.query_ball_point(q[m][:, [0, 2]], .0016)], float)
        s = np.zeros(len(c))
        s[m] = np.clip(nb / (np.percentile(nb[nb > 0], 45) + 1e-6), 0, 1) ** .9 if (nb > 0).any() else 0
        c = c * (1 - .80 * s[:, None]) + .80 * s[:, None] * np.array(ton) * .60
    # la racine des cheveux et l'ombre de la barbe
    for k, p in (('cheveux', .0052), ('barbe', .0040)):
        if k in B:
            d = cKDTree(B[k].reshape(-1, 3)[::2]).query(q, 6)[0].mean(1)
            s = lisse(p * 1.7, p * .55, d) * (.92 if k == 'cheveux' else .80)
            if k in F:                                                         # l'ombre s'arrête avec la masse : un brin isolé, sans rien dessus, ferait une tache
                s = s * lisse(.0085, .0040, cKDTree(np.concatenate([V[F[k]].reshape(-1, 3), V[F[k]].mean(1), (V[F[k]] + V[F[k][:, [1, 2, 0]]]).reshape(-1, 3) / 2])).query(q)[0])
            c = c * (1 - s[:, None]) + s[:, None] * np.array(ton) * (.75 if k == 'cheveux' else .9)
    R['c'][t.m] = c
    # les yeux
    f = F['oeil']
    t = AG.Toile(V, U, f, N)
    q = t.P[t.m]
    k = (q[:, 0] * yeux[0][0][0] < 0).astype(int)
    o, ra = np.array([a for a, _ in yeux])[k], np.array([b for _, b in yeux])[k]
    d = (q - o)
    a, b = d[:, 0], d[:, 2]
    l, an = np.hypot(a, b), np.arctan2(b, a)
    c = np.array([.44, .395, .35]) * (1 - .50 * lisse(.0060, .0125, np.abs(a)))[:, None]
    I_ = ra[0] * .435
    fib = .5 + .5 * np.sin(an * 23 + 2.2 * np.sin(an * 7)) * np.sin(an * 11 + 1.3)
    ir = np.array(iris) * (.60 + .6 * fib)[:, None] * (1 + .8 * lisse(.0018, -.0048, b))[:, None]
    ir *= (1 - .80 * lisse(I_ - .0016, I_, l))[:, None]
    m = lisse(I_ + .0003, I_ - .0004, l)[:, None]
    c = c * (1 - m) + ir * m
    m = lisse(I_ * .44, I_ * .36, l)[:, None]
    c = c * (1 - m) + .005 * m
    c *= (1 - .60 * lisse(.0012, .0058, b))[:, None]                               # l'ombre de la paupière
    m = lisse(.00190, .00110, np.hypot(a + .0022, b - .0022))[:, None]
    c = c * (1 - m) + 1.0 * m
    R['c'][t.m] = c
    for n_ in ('oeil',):
        R['n'][t.m] = [.5, .5, 1]
        k_ = N // R['a'].shape[0]
        R['a'][t.m[::k_, ::k_]] = .85


def combler(R, V, U, Fp, N):
    """Là où aucun rayon n'a rien touché (le dessous d'un ourlet), l'image est restée noire : elle prend la couleur du point le plus proche de la même pièce."""
    for q, f in Fp.items():
        if q == 'oeil':
            continue
        t = AG.Toile(V, U, f, N)
        c = R['c'][t.m]
        vide = c.max(1) < 1e-4
        if q == 'mains':                                                       # sous la manche, la peau cuite est noircie par l'étoffe qui la touchait
            vide |= c.mean(1) < .62 * np.median(c.mean(1))
        if vide.any() and (~vide).any():
            j = cKDTree(t.P[t.m][~vide]).query(t.P[t.m][vide])[1]
            c[vide] = c[~vide][j]
            R['c'][t.m] = c
            n = R['n'][t.m]
            n[vide] = [.5, .5, 1]
            R['n'][t.m] = n
            print('  comblé', q, int(vide.sum()), flush=True)


# ------------------------------------------------------------------ cuire
def cuire(nom):
    import bpy
    import cuisson as K
    import habitants_village as HV
    from mathutils.bvhtree import BVHTree
    from scipy.sparse import csr_matrix
    from types import SimpleNamespace
    G, M_, NOMS, base = HV.G, HV.M, HV.NOMS, HV.base
    G.TAILLE[nom] = HV.TAILLE[nom]
    v = G.Vivant(nom)
    c = v.c
    Wd = {n: v.D['W:' + n].astype(np.float32) for n in v.O}
    VS = {n: v.D['V:' + n].astype(float) for n in v.O}
    Gg = TR.reunir(c.os) @ HV.VERS
    for n in v.O:
        if base(n) in ('jupe', 'tablier'):
            W = G.sur_les_cuisses(v, VS[n], csr_matrix(Wd[n].astype(float))).toarray()
            for k in 'LR':
                m = W[:, c.os.index(f'lowerleg01.{k}')] * .72
                W[:, c.os.index(f'lowerleg01.{k}')] -= m
                W[:, c.os.index(f'upperleg01.{k}')] += m
            if base(n) == 'tablier' and nom in M_.NEUFS:
                b = np.array([k.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal', 'shoulder', 'clavicle')) for k in c.os])
                W[:, c.os.index('spine02')] += W[:, b].sum(1)
                W[:, b] = 0
            Wd[n] = W.astype(np.float32)
    F = {n: [tuple(p.vertices) for p in v.O[n].data.polygons] for n in v.O}
    cl = lambda k: [n for n in v.O if base(n) in k]
    B = brins(v)
    K.dit(nom, {k: q.shape for k, q in B.items()})
    for n, o in v.O.items():
        o.data.vertices.foreach_set('co', VS[n].astype(np.float32).ravel())
        o.data.update()
        o.parent = None
    bpy.context.view_layer.update()
    Wc = Wd['corps'] @ Gg
    qui = lambda *p: Wc[:, [i for i, k in enumerate(NOMS) if k.startswith(p)]].sum(1)
    main, crane = qui('hand', 'thumb', 'fingers', 'forearm'), qui('head', 'neck')
    bouts = Wd['corps'][:, [i for i, k in enumerate(c.os) if k.startswith('finger') and k.split('.')[0].endswith(('-3',) if not k.startswith('finger1') else ('-2', '-3'))]].sum(1)
    main_doigts = .55 * qui('thumb', 'fingers') + .25 * qui('hand') + .45 * bouts
    arb = cKDTree(VS['corps'])
    yeux = []
    for n in cl(('oeil',)):
        q = VS[n]
        r = (q[:, 0].max() - q[:, 0].min()) / 2
        yeux.append((np.array([(q[:, 0].max() + q[:, 0].min()) / 2, q[:, 1].max() - r, (q[:, 2].max() + q[:, 2].min()) / 2]), r * 1.004))
    ze = yeux[0][0][2]
    centre = np.array([0, yeux[0][0][1] + .075, ze + .035])
    BV = {n: BVHTree.FromPolygons(VS[n].tolist(), F[n]) for n in v.O if base(n) in ('tee', 'gilet', 'cape', 'chale', 'tablier', 'jupe', 'pantalon', 'chapeau', 'bonnet', 'foulard', 'tige', 'ceinture')}
    dessus = dict(haut=('gilet', 'chale', 'pantalon', 'jupe'), pantalon=('tee', 'gilet', 'jupe', 'tige'), mains=('tee',), tete=('tee', 'gilet', 'chapeau', 'bonnet', 'foulard', 'cheveux', 'cape'), jupe=('gilet', 'chale'), gilet=('chale',))
    G.droit(c, .22)

    def visible(a, autre=None):
        noms = [n for n in BV if base(n) in dessus.get(a, ())]
        return (lambda q, n: (autre is None or autre(q, n)) and not (noms and couvert(BV, np.asarray(q, float), np.asarray(n, float), noms)))
    te = cl(('tee',))[0]                                                       # la chemise elle-même dit où sont les bras : le corps, dessous, n'a pas de ventre
    bras_, arb_te = (Wd[te] @ Gg)[:, [i for i, k in enumerate(NOMS) if k.startswith(('upper_arm', 'forearm'))]].sum(1), cKDTree(VS[te])
    aisselle = qui('upper_arm')                                                # pas l'avant-bras : il pend contre la hanche, et l'ourlet de la chemise resterait en lambeaux
    zr = [VS[n][:, 2].mean() for n in cl(('revers',)) if nom in BRAS_NUS]

    def chemise(q, n, v=visible('haut')):
        b = bras_[arb_te.query(q)[1]]
        a_ = aisselle[arb.query(q)[1]]                                             # sous l'aisselle, la chemise reste : le bras se lève. Sous le revers roulé, elle s'arrête
        return (v(q, n) or b > .14 or a_ > .10) and not (zr and b > .5 and q[2] < max(zr) - .004)
    col = max(VS[n][:, 2].max() for n in cl(('chale',))) - .075 if cl(('chale',)) else 9.

    def sous_le_chale(q, n):                                                   # le col de la chemise, tout entier sous le châle, n'en dépasse pas en lambeaux
        return chemise(q, n) and not (q[2] > col and abs(q[0]) < .125)
    lots = [(a, cl(f), cl(b), int(n * PLUS.get(a, 1.1)), sous_le_chale if a == 'haut' else visible(a)) for a, (f, b, n) in HV.PIECES[nom].items()]
    lots += [('mains', ['corps'], ['corps'], 1500 if nom in (*HV.COUPE, 'thais') else 1150 if nom in BRAS_NUS else 960, lambda q, n: (main[arb.query(q)[1]] > .5 or nom == 'thais' and abs(q[0]) > .12 and np.linalg.norm(np.asarray(q) - c.T['lowerarm01.' + 'RL'[int(q[0] > 0)]]) < .13) and (nom in (*HV.COUPE, 'thais') or se_voit(np.asarray(q, float), np.asarray(n, float), [BV[k] for k in BV if base(k) == 'tee'], .06)))]      # une manche raccourcie après coup découvre tout l'avant-bras
    if cl(('jupe',)):                                                          # des bas de laine entre la jupe et les bottes
        ourlet = min(VS[n][:, 2].min() for n in cl(('jupe',)))
        lots.append(('bas', ['corps'], ['corps'], 170, lambda q, n: .15 < q[2] < ourlet + .16 and main[arb.query(q)[1]] < .05))
    for k, sg in (('G', 1), ('D', -1)):
        cote = lambda m: [n for n in cl(m) if VS[n][:, 0].mean() * sg > 0 and VS[n][:, 2].mean() < .4]
        lots.append((f'botte-{k}', cote(('chaussure', 'tige', 'chaussure-semelle')), cote(HV.BOTTE), 260, None))
    parts, paires, WL = [], [], []

    def ajoute(o, W, hauts):
        import bmesh
        m = bmesh.new()                                                        # un trou de quelques mailles n'est pas une ouverture
        m.from_mesh(o.data)
        n = len(m.faces)
        t = bmesh.ops.holes_fill(m, edges=[e for e in m.edges if e.is_boundary], sides=7)['faces']
        bmesh.ops.triangulate(m, faces=t)
        for f in m.faces:
            f.smooth = True
        if len(m.faces) > n:
            K.dit(o['part'], 'trous bouchés', len(t))
            m.to_mesh(o.data)
        m.free()
        parts.append(o); WL.append(W); paires.append((o, hauts))
        K.dit(o['part'], K.triangles(o), 'triangles')

    def os_tete(o):
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        return W

    ME, cheveux = {}, None
    capuche = [n for n in BV if base(n) in ('cape', 'chapeau', 'bonnet', 'foulard')]
    if 'cheveux' in B and len(B['cheveux']) < 400:                             # sous la coiffe de Lison, une poignée de brins ne fait pas une masse
        del B['cheveux']
    if 'cheveux' in B and nom not in HV.RAS:
        Bc = B['cheveux']
        nue = nom in HV.TETE_NUE
        if not nue:                                                            # sous une capuche, seuls comptent les cheveux qui dépassent autour du visage
            from mathutils import Vector
            d = Bc[:, 5] - centre
            d /= np.linalg.norm(d, axis=1, keepdims=True)
            vu = np.array([not any(BV[n].ray_cast(Vector(p), Vector(q), .12)[0] is not None for n in capuche) or p[1] < yeux[0][0][1] + .075 for p, q in zip(Bc[:, 5], d)])
            K.dit('cheveux visibles', int(vu.sum()), 'sur', len(vu))
            Bc = Bc[vu]
        Bc = coiffer(Bc, centre)
        bandeau = cl(('foulard',)) if nue else []
        if bandeau:                                                            # un bandeau serre les cheveux : rien ne le perce, rien n'en retombe sur le front
            Q = np.concatenate([VS[n] for n in bandeau])
            zf = np.median(Q[Q[:, 1] < Q[:, 1].min() + .02, 2])
            devant = lisse(.085, .065, np.abs(Bc[..., 0])) * (Bc[..., 1] < centre[1] - .045)
            Bc[..., 2] = np.maximum(Bc[..., 2], devant * (zf + .012) + (1 - devant) * Bc[..., 2])
            aq = cKDTree(Q)
            d, j = aq.query(Bc.reshape(-1, 3))
            e, f_ = Bc.reshape(-1, 3) - centre, Q[j] - centre
            le, lf = np.linalg.norm(e, axis=1), np.linalg.norm(f_, axis=1)
            Bc = (centre + e * np.where(d < .022, np.minimum(1, (lf - .0085) / le), 1)[:, None]).reshape(Bc.shape)
        ME['cheveux'] = Meches(Bc, 620 if nue else 320)
        if BANC:
            import pickle
            pickle.dump(dict(B=B, Bc=Bc, V=VS['corps'], F=F['corps'], centre=centre, yeux=yeux, cap=[(VS[n], F[n]) for n in capuche]), open(BANC + nom + '.pkl', 'wb'))
            os._exit(0)
        o = cheveux = chevelure(K, 'cheveux', Bc, Meches(Bc, 140 if nue else 90), 1350 if nue else 700, VS['corps'], F['corps'], garde=None if nue else (lambda c, m: abs(c[0]) <= .108 and se_voit(np.asarray(c, float), np.asarray(m, float), [BV[n] for n in capuche])), bas=-9. if nue else ze - .088)      # sous la capuche : rien plus bas que la mâchoire, la tête tourne et la cape non
        BV['cheveux'] = BVHTree.FromPolygons(K.pts(o).tolist(), [tuple(p.vertices) for p in o.data.polygons])
    o = tete(K, VS['corps'], F['corps'], lambda q, n: crane[arb.query(q)[1]] > .12, yeux, n=1900 if nom in (*HV.RAS, 'basile') else 1600, caches=[BV[n] for n in BV if base(n) in dessus['tete']])
    ajoute(o, K.verser(o, VS['corps'], K.normales(VS['corps'], F['corps']), Wc), K.reunir([K.fige(v.O['corps'])]))
    o = globes(yeux)
    ajoute(o, os_tete(o), [K.fige(o)])
    for a, b, f, n, g in lots:
        L = [(VS[k], F[k]) for k in b]
        if a.startswith('botte') or a == 'revers':                             # une seule peau, et seulement sa face du dehors
            q = np.concatenate([x for x, _ in L])
            P_, G_ = moule(q, [tuple(i + d for i in f) for (x, y), d in zip(L, np.r_[0, np.cumsum([len(x) for x, _ in L])]) for f in y], .0045 if a != 'revers' else .0035)
            T_ = BVHTree.FromPolygons(P_.tolist(), G_)
            from mathutils import Vector
            o = tailler(K, a, [(P_, G_)], n, lambda c, m: a == 'revers' or T_.ray_cast(Vector(c + m * .002), Vector(m), .12)[0] is None)
        elif a == 'tresse' and nom == 'solene':
            o = natte(K, a, L, 72, 3)
        elif a == 'tresse' and nom == 'nine':
            o = touffe(K, a, np.concatenate([x for x, _ in L]), [tuple(i + d for i in f) for (x, y), d in zip(L, np.r_[0, np.cumsum([len(x) for x, _ in L])]) for f in y], n)
        else:
            o = tailler(K, a, L, n, g, poids=(lambda P: np.clip(main_doigts[arb.query(P)[1]] * 1.0, .30 if nom in (*HV.COUPE, 'thais') else 0, 1)) if a == 'mains' else (lambda P: lisse(ze - .20, ze - .12, P[:, 2])) if a == 'cape' else (lambda P: lisse(.125, .085, np.hypot(P[:, 0], P[:, 1] - centre[1]))) if a == 'chale' else None, fort=.95 if a in ('mains', 'cape', 'chale') else .5)      # une capuche se découpe sur le ciel : pas d'angles
        if o is None:
            continue
        if a == 'gilet':                                                       # le cuir passe franchement par-dessus la chemise
            m_ = np.zeros(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get('normal', m_)
            o.data.vertices.foreach_set('co', (K.pts(o) + m_.reshape(-1, 3) * .004).astype(np.float32).ravel())
        if a in EPAIS:
            ourler(o, EPAIS[a], np.concatenate([bords(VS[k], F[k]) for k in b]))
        A, NA, WA = np.concatenate([VS[k] for k in b]), np.concatenate([K.normales(VS[k], F[k]) for k in b]), np.concatenate([Wd[k] @ Gg for k in b])
        W = K.verser(o, A, NA, WA)
        if a == 'haut':
            W = HV.manche_et_tronc(o, W, c, A, WA)
        ajoute(o, W, K.reunir([K.fige(v.O[k]) for k in f]))
    if cheveux is not None:
        ajoute(cheveux, os_tete(cheveux), [K.fige(cheveux)])
    if 'barbe' in B and nom not in HV.RAS:
        if nom == 'basile':                                                    # une moustache et rien d'autre : resserrée, d'un seul tenant au-dessus de la lèvre, les pointes un peu plus bas
            q = B['barbe']
            q[..., 0] *= .74
            q[..., 2] = np.maximum(q[..., 2], 1.5605 - .013 * lisse(.018, .040, np.abs(q[..., 0])))
        ME['barbe'] = Meches(B['barbe'], 300)
        o = chevelure(K, 'barbe', B['barbe'], Meches(B['barbe'], 60), 620, VS['corps'], F['corps'], .0055 if nom != 'basile' else .0036, yeux=yeux if nom != 'basile' else None)
        ajoute(o, os_tete(o), [K.fige(o)])
    import depliage
    depliage.deplier(parts, dict(tete=3, bas=2, mains=8, oeil=2, cape=5, haut=7, gilet=4, pantalon=6, revers=6, tablier=2, jupe=4, chale=4, coiffe=3, cheveux=7, barbe=4, **{'botte-G': 5, 'botte-D': 5}), dict(tete=2.5, oeil=3.6, cheveux=1.5, barbe=1.6, mains=1.25))
    K.dit('déplié')
    n = N_IMAGE
    gf = {o['part']: .018 for o in parts}
    gf.update(barbe=.003, cheveux=.003, oeil=.004, mains=.006, tete=.008, lien=.006)
    R = dict(c=K.cuire('EMIT', 'c', n * 2, paires, 4, .012, gf), n=K.cuire('NORMAL', 'n', n * 2, paires, 6, .012, gf), a=K.cuire('AO', 'a', n, paires, 24, .012, gf))
    V, U, W, F_, P_ = K.souder(list(zip(parts, WL)))
    noms = [o['part'] for o in parts]
    N_ = TR.normales(V, F_)
    N = n * 2
    Fp = {q: F_[P_[F_[:, 0]] == i] for i, q in enumerate(noms)}
    R['n'] = K.redresser(R['n'])
    combler(R, V, U, Fp, N)
    if 'bas' in Fp:
        m_ = AG.Toile(V, U, Fp['bas'], N, 2).m
        g_ = R['c'][m_].mean(1, keepdims=True)
        R['c'][m_] = np.array((.36, .31, .245)) * np.clip(g_ / g_.mean(), .8, 1.2)
    for q in ('cheveux', 'barbe'):
        if q in noms:
            peindre_poils(R, V, U, Fp[q], N_, ME[q], (GRIS.get(nom) or HV.CHEVEUX[nom]) if q == 'cheveux' else np.array((GRIS.get(nom) or HV.CHEVEUX[nom])) * 1.05, N, racine=.55 if q == 'cheveux' else .8)
    peindre_visage(R, V, U, Fp, N_, yeux, B, (GRIS.get(nom) or HV.CHEVEUX[nom]), IRIS.get(nom) or HV.IRIS[nom], N, nom)
    moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
    R['c'], R['n'] = moitie(R['c']), moitie(R['n'])
    mat = {**MATIERES, **AUTRE.get(nom, {})}
    t = np.zeros((n, n), bool)                                                 # le fond prend la couleur du morceau le plus proche : de loin, rien de noir ne remonte aux coutures
    for f in Fp.values():
        t |= AG.Toile(V, U, f, n, 2).m
    from scipy.ndimage import distance_transform_edt
    j = distance_transform_edt(~t, return_distances=False, return_indices=True)
    R['c'], R['n'], R['a'] = R['c'][tuple(j)], R['n'][tuple(j)], R['a'][tuple(j)]
    k = Fp['tete']
    x_ = V[k].mean(1)
    p_ = U[k][(np.abs(np.abs(x_[:, 0]) - abs(yeux[0][0][0])) < .012) & (np.abs(x_[:, 2] - ze - .012) < .007) & (x_[:, 1] < yeux[0][0][1])].reshape(-1, 2)
    paupiere = np.percentile(R['c'][np.clip(((1 - p_[:, 1]) * n).astype(int), 0, n - 1), np.clip((p_[:, 0] * n).astype(int), 0, n - 1)], 75, 0)
    K.dit('paupière', paupiere)
    np.savez(TR.dossier(f'v-{nom}.npz'), **R, paupiere=paupiere, V=V, U=U, W=W, F=F_, P=P_, parts=np.array(noms), M=np.array([mat.get(q, CUIR) for q in noms])[P_], fin=1)
    K.dit('fini', nom, len(F_), 'triangles', len(V), 'points')


# ------------------------------------------------------------------ gestes : ce qui change dans le fichier du jeu
TETE, MAIN = 1.075, 1.12                                                       # de haut, un visage et des mains à la taille exacte ne se lisent pas : un rien de plus, sans caricature


def sans_baton(d, nom):
    """Une mèche posée sur le bord de l'oreille restait dressée comme un bâton : on la rabat contre la tête, dans la masse."""
    q = {'solene': 1.643, 'odile': 1.543, 'anselme': 1.593}.get(nom)
    if q is None:
        return d
    V = d['V'].copy()
    k = (d['P'] == [str(x) for x in d['parts']].index('cheveux')) & (np.abs(V[:, 0]) > .0985) & (np.abs(V[:, 2] - q) < .012) & (V[:, 1] > -.036)
    V[k, 0] = np.sign(V[k, 0]) * (.080 + .15 * (np.abs(V[k, 0]) - .0985))
    print('   bâton rabattu', int(k.sum()), 'points', flush=True)
    return dict(d, V=V)


def coins_des_levres(d):
    """Au coin de la bouche, trois facettes se pincent et accrochent la lumière d'un trait clair : la peau y reprend la pente de la joue. Rend l'image de relief adoucie et de quoi adoucir les normales."""
    noms, V, F = [str(q) for q in d['parts']], d['V'], d['F']
    k = np.flatnonzero(d['P'] == noms.index('tete'))
    f = F[d['P'][F[:, 0]] == noms.index('tete')]
    devant = V[k][np.abs(V[k][:, 0]) < .02]
    nez = devant[devant[:, 1].argmin()]
    _, u = np.unique(V.round(5), axis=0, return_inverse=True)
    u = u.ravel()
    E = np.sort(u[np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])], 1)
    e, n = np.unique(E, axis=0, return_counts=True)
    b = k[np.isin(u[k], e[n == 1].ravel())]
    b = b[(np.abs(V[b, 0]) < .042) & (V[b, 2] < nez[2] - .012) & (V[b, 2] > nez[2] - .070) & (V[b, 1] < nez[1] + .05)]
    if len(b) < 4:
        return d['n'], lambda N: N
    C = V[b[[V[b, 0].argmin(), V[b, 0].argmax()]]]
    print('   coins des lèvres', C.round(3).tolist(), flush=True)
    r = lambda P: np.linalg.norm(P[:, None] - C[None], axis=2)

    def normales(N):
        N, D = N.copy(), r(V[k])
        M = N[k].copy()
        for c in (0, 1):
            autour = np.exp(-((D[:, c] - .021) / .006) ** 2) * (D[:, c] > .011)
            m = (N[k] * autour[:, None]).sum(0)
            w = lisse(.019, .009, D[:, c])[:, None]
            M = M * (1 - w) + m / np.linalg.norm(m) * w
        N[k] = M / np.linalg.norm(M, axis=1, keepdims=True)
        return N
    t = AG.Toile(V, d['U'], f, len(d['n']), 2)
    w = lisse(.017, .009, r(t.P[t.m]).min(1))[:, None]
    n_ = np.array(d['n'])
    n_[t.m] = n_[t.m] * (1 - w) + np.array([.5, .5, 1.]) * w
    return n_, normales


def rendre_au_tronc(d, c, NOMS, G, nom=''):
    """L'ourlet d'une chemise, à la taille, touche presque la main qui pend : il en prenait les os, et suivait la main en lambeau dès que le bras se levait. Sous l'aisselle, le tronc ne suit que le tronc."""
    import habitants_village as HV
    noms, W, V, P = [str(q) for q in d['parts']], d['W'].copy(), d['V'].astype(float), d['P']
    if len(P) != len(V):
        q = np.zeros(len(V), int)
        q[d['F'].ravel()] = np.repeat(P, 3)
        P = q
    G.droit(c, .22)
    bras = np.array([k.startswith(('upper_arm', 'forearm', 'hand', 'thumb', 'fingers')) for k in NOMS])
    Q = np.array([c.T[q + '.L'] for q in ('upperarm01', 'lowerarm01', 'wrist')])
    dedans = np.interp(-V[:, 2], -Q[:, 2], np.abs(Q[:, 0])) - np.abs(V[:, 0])      # de combien ce point est en dedans du bras : une manche bouffante sort vers le dehors, jamais de dix centimètres vers le ventre
    e = min(1., np.linalg.norm(Q[2] - Q[0]) / .44)
    ze = c.T['upperarm01.R'][2]
    for a in ('haut', 'gilet', 'pantalon', 'tablier', 'jupe', 'ceinture', 'lien', 'bretelle'):
        if a not in noms:
            continue
        k = P == noms.index(a)
        f = lisse(ze - .10, ze - .20, V[:, 2]) * (lisse(.078 * e, .105 * e, dedans) if a == 'haut' else 1.) * k
        b = W[:, bras].sum(1)
        W[:, bras] *= (1 - f)[:, None]
        reste = W[:, ~bras].sum(1)
        seul = k & (f * b > .02) & (reste < .05)                                               # il ne tenait qu'à la main : il prend les os du voisin qui n'en a pas
        if seul.any() and (k & ~seul & (b < .05)).any():
            la = np.flatnonzero(k & ~seul & (b < .05))
            W[seul] = W[la[cKDTree(V[la]).query(V[seul])[1]]]
        W[k] /= W[k].sum(1, keepdims=True)
        if (f * b > .02).any():
            print('  ', a, 'rendu au tronc', int((f * b > .02).sum()), flush=True)
    q = dict(d)
    q['W'] = W
    if 'haut' in noms and len(d['P']) == len(V):                               # une facette tendue de la manche au flanc devient une voile quand le bras se lève
        b, F = W[:, bras].sum(1), d['F']
        voile = (P[F[:, 0]] == noms.index('haut')) & (np.ptp(b[F], axis=1) > .25) & (V[F][:, :, 2].max(1) < ze - .14)
        if voile.any():
            print('   haut voiles retirées', int(voile.sum()), flush=True)
        if 'gilet' in noms and nom in HV.COUPE:                                # la chemise est rentrée dans le pantalon : aucun lambeau ne dépasse sous le gilet
            g = V[P == noms.index('gilet')]
            an = lambda p: np.floor((np.arctan2(p[:, 0], -p[:, 1]) + np.pi) / (2 * np.pi) * 36).astype(int) % 36
            bas = np.full(36, -9.)
            for i in range(36):
                if (an(g) == i).any():
                    bas[i] = g[an(g) == i, 2].min()
            m = V[F].mean(1)
            voile |= (P[F[:, 0]] == noms.index('haut')) & (b[F].max(1) < .2) & (m[:, 2] < bas[an(m)] + .025) & ~((np.abs(m[:, 0]) < .085) & (m[:, 1] < g[:, 1].mean()))
            print('   haut lambeaux', int(voile.sum()), flush=True)
        q['F'] = F[~voile]
        if nom == 'thais':                                                     # le bas de la chemise, déchiqueté par le tri de ce qui se voit : on le recoupe droit
            k = (P == noms.index('haut')) & (b < .2) & (V[:, 1] > -.02) & (V[:, 2] < .985)
            q['V'] = d['V'].copy()
            q['V'][k, 2] += .985 - V[k, 2]
    return q


def enfoncer(d, tours=4, marge=.005):
    """Après l'allègement, une grande facette de chemise peut encore traverser le gilet entre deux points bien placés : on regarde aussi le milieu des facettes."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    noms, V, F = [str(q) for q in d['parts']], d['V'].astype(float).copy(), d['F']
    pf = d['P'][F[:, 0]] if len(d['P']) == len(V) else d['P']
    B = np.array([(i, j, 6 - i - j) for i in range(7) for j in range(7 - i)], float) / 6
    for bas, hauts in (('haut', ('gilet', 'cape', 'chale', 'tablier')), ('pantalon', ('gilet', 'jupe', 'haut', 'botte-G', 'botte-D')), ('mains', ('haut',)), ('tete', ('haut',))):
        for h in hauts:
            if bas not in noms or h not in noms:
                continue
            T_, f, n = BVHTree.FromPolygons(V.tolist(), F[pf == noms.index(h)].tolist()), F[pf == noms.index(bas)], 0
            _, k_, g_ = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True)
            bord = cKDTree(bords(V[k_], g_.ravel()[F[pf == noms.index(h)]])) if h == 'gilet' else None      # loin du bord du gilet, la chemise a toute la place de rentrer davantage : les bras bougent
            for _ in range(tours):
                N = TR.normales(V, F)
                e = np.zeros(len(V))
                for t in f:
                    q, m = B @ V[t], B @ N[t]
                    for c, u in zip(q, m):
                        u = u / (np.linalg.norm(u) + 1e-9)
                        x = marge + (min(.013, .3 * bord.query(c)[0]) if bord else 0)
                        r = T_.ray_cast(Vector(c - u * .014), Vector(u), .014 + x)
                        if r[0] is not None and np.asarray(r[1]) @ u > .2:
                            e[t] = np.maximum(e[t], x + .014 - r[3])
                n += int((e > 0).sum())
                if not e.any():
                    break
                V -= N * np.minimum(e, .008)[:, None]
            if n:
                print('  ', bas, 'traversait', h, n)
    # ce qui est sous le gilet bouge comme le gilet : sinon, un bras qui se lève fait ressortir la chemise au travers
    if 'gilet' in noms and 'haut' in noms:
        import habitants_village as HV
        g, W, manche = F[pf == noms.index('gilet')], d['W'].copy(), [i for i, k in enumerate(HV.NOMS) if k.startswith(('upper_arm', 'forearm'))]
        T_ = BVHTree.FromPolygons(V.tolist(), g.tolist())
        for i in np.unique(F[pf == noms.index('haut')]):
            r = T_.find_nearest(Vector(V[i]), .040)
            if r[0] is not None and (b := d['W'][i][manche].sum()) < .30 and (V[i] - np.asarray(r[0])) @ np.asarray(r[1]) < .001:      # la manche, elle, suit le bras
                t = g[r[2]]
                k = 1 / (np.linalg.norm(V[t] - np.asarray(r[0]), axis=1) + 1e-4)
                b = min(1., (.30 - b) / .15)
                W[i] = d['W'][i] * (1 - b) + b * (d['W'][t] * (k / k.sum())[:, None]).sum(0)
        d['W'] = W
    d['V'] = V
    return d


def proportions(nom, V, W, B1, LB, NOMS, noms_os, prises):
    """La tête grandit depuis la nuque, chaque main depuis son poignet ; les os et les prises suivent. Rend les points, les os, et le facteur de chaque main."""
    V, B2 = V.copy(), B1.copy()
    i = NOMS.index
    p = B1[i('head')] - [0, 0, .012]
    w = W[:, i('head')][:, None]
    V += (V - p) * (TETE - 1) * w
    for c in 'LR':
        k = [j for j, n in enumerate(NOMS) if n.startswith(('hand', 'thumb', 'fingers')) and n.endswith('_' + c)]
        p = B1[i('hand_' + c)]
        V += (V - p) * (MAIN - 1) * W[:, k].sum(1)[:, None]
        for j in k:
            B2[j] = p + (B1[j] - p) * MAIN
    return V, B2


def teintes(d, c, V, F):
    """La couleur moyenne de l'étoffe autour de chaque point : le jeu y lit la teinte, et dans l'image seulement la clarté. La compression de l'image fait des carrés de couleur que l'on ne voit plus."""
    N, U = len(c), d['U']
    B = np.array([[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, .5], [2, .5, 2], [.5, 2, 2]], float)
    B /= B.sum(1, keepdims=True)
    q = np.einsum('sk,fkd->fsd', B, U[F])
    x = c[np.clip(((1 - q[..., 1]) * N).astype(int), 0, N - 1), np.clip((q[..., 0] * N).astype(int), 0, N - 1)].mean(1)
    a = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) + 1e-9
    pf = d['P'][F[:, 0]] if len(d['P']) == len(V) else d['P']
    pv = np.zeros(len(V), int)
    pv[F.ravel()] = np.repeat(pf, 3)
    _, u = np.unique(np.c_[np.round(d['V'], 5), pv], axis=0, return_inverse=True)      # un point coupé par une couture de l'image n'a qu'une teinte
    u = u.ravel()
    for _ in range(2):
        s, p = np.zeros((u.max() + 1, 3)), np.zeros(u.max() + 1)
        for k in range(3):
            np.add.at(s, u[F[:, k]], x * a[:, None])
            np.add.at(p, u[F[:, k]], a)
        s /= np.maximum(p, 1e-12)[:, None]
        x = s[u[F]].mean(1)
    s = s[u]
    return np.sqrt(np.clip(s / np.maximum(s.max(1, keepdims=True), 1e-4), 0, 1))


def images(HV, nom, d):
    """La couleur (les creux y restent peints, mais à demi : le relief fait le reste) et le relief : X dans le gris, Y dans la transparence."""
    ao, pli = np.clip(d['a'][..., :1] * 1.12, 0, 1), np.clip(d['n'][..., 2:3] * 2 - 1, 0, 1)
    c = HV.teinter(nom, d['c'], d) * (.50 + .50 * ao) * (.72 + .28 * pli ** 2)
    n = d['n']
    return c, np.concatenate([np.repeat(n[..., :1], 3, 2), n[..., 1:2]], 2)
