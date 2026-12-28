"""Outils du grand jeu : plumes, tubes et rubans dont les points se recalculent à chaque image (la topologie ne change jamais).

Tout est écrit en numpy : poser une bête coûte quelques millièmes de seconde, l'animation n'a besoin d'aucun squelette Blender.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from communs import *                                                    # noqa: F401,F403  (met aussi socle/ sur le chemin)
import bpy
from mathutils import Matrix, Vector
from human import mat

PI2 = 2 * math.pi


def norme(a):
    return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)


def lisse(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def courbe(P, n):
    """Courbe lisse qui passe par les points P, échantillonnée à pas régulier."""
    from scipy.interpolate import CubicSpline
    P = np.asarray(P, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1) ** .7)]
    s = CubicSpline(d / d[-1], P, bc_type='natural')
    F = s(np.linspace(0, 1, 160))
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(F, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, l[-1], n), l, F[:, i]) for i in range(3)], 1)


def reperes(C, cote=(1, 0, 0)):
    """Le long d'une courbe : tangente, côté, dessus. Transport parallèle, sans vrille."""
    T = norme(np.gradient(C, axis=0))
    U = np.zeros_like(C)
    u = np.array(cote, float)
    for i, t in enumerate(T):
        u = u - t * (u @ t)
        u = u / (np.linalg.norm(u) + 1e-12)
        U[i] = u
    return T, U, np.cross(T, U)


class Peau:
    """Un maillage à topologie fixe : on lui donne ses points, il les prend."""

    def __init__(s, nom, V, F, m, couleur=None, uv=None, lisse_=True):
        me = bpy.data.meshes.new(nom)
        V, F = np.asarray(V, np.float32).reshape(-1, 3), np.asarray(F, np.int32)
        me.vertices.add(len(V))
        me.vertices.foreach_set('co', V.ravel())
        me.loops.add(F.size)
        me.loops.foreach_set('vertex_index', F.ravel())
        me.polygons.add(len(F))
        me.polygons.foreach_set('loop_start', np.arange(0, F.size, F.shape[1], dtype=np.int32))
        me.update(calc_edges=True)
        if lisse_:
            me.shade_smooth()
        if couleur is not None:
            me.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[couleur, np.ones(len(V))].astype(np.float32).ravel())
        if uv is not None:
            me.attributes.new('barbe', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.asarray(uv, np.float32).ravel())
        me.materials.append(m)
        s.o = bpy.data.objects.new(nom, me)
        bpy.context.scene.collection.objects.link(s.o)

    def poser(s, V):
        s.o.data.vertices.foreach_set('co', np.asarray(V, np.float32).ravel())
        s.o.data.update()


def faces_grille(n, m, ferme=False):
    k = m if ferme else m - 1
    i, j = np.meshgrid(np.arange(n - 1), np.arange(k), indexing='ij')
    i, j = i.ravel(), j.ravel()
    return np.stack([i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j], 1)


def tuyau(C, R, m=12, aplati=1.0, cote=(1, 0, 0), relief=None):
    """Tube de rayon variable autour d'une courbe. aplati : rapport entre l'épaisseur et la largeur."""
    T, U, N = reperes(C, cote)
    a = np.linspace(0, PI2, m, endpoint=False)
    R = np.asarray(R)[:, None] * (1 if relief is None else relief)
    return C[:, None] + U[:, None] * (np.cos(a) * R)[..., None] + N[:, None] * (np.sin(a) * R * aplati)[..., None]


# ------------------------------------------------------------------ plumes
RANGS = 11


def faces_plumes(n):
    f = faces_grille(RANGS, 3)
    return (f[None] + np.arange(n)[:, None, None] * RANGS * 3).reshape(-1, 4)


class Lot:
    """Des plumes : base, direction, dessus, longueur, largeur, courbure, couleurs. Le hasard de chaque plume est tiré une fois pour toutes."""

    def __init__(s, graine=0):
        s.r = np.random.default_rng(graine)
        s.P, s.D, s.N, s.L, s.W, s.K, s.C, s.C2, s.pt = ([] for _ in range(9))

    def plus(s, P, D, N, L, W, K=.15, C=(.3, .3, .3), C2=None, pointe=.0):
        P = np.atleast_2d(np.asarray(P, float))
        n = len(P)
        e = lambda v, k: np.broadcast_to(np.asarray(v, float), (n, k) if k > 1 else (n,)).copy()
        s.P.append(P); s.D.append(e(D, 3)); s.N.append(e(N, 3)); s.L.append(e(L, 1)); s.W.append(e(W, 1)); s.K.append(e(K, 1))
        s.C.append(e(C, 3)); s.C2.append(e(C if C2 is None else C2, 3)); s.pt.append(e(pointe, 1))
        return s

    def finir(s, dechire=.10):
        for k in ('P', 'D', 'N', 'L', 'W', 'K', 'C', 'C2', 'pt'):
            setattr(s, k, np.concatenate(getattr(s, k)))
        n = len(s.P)
        s.t = np.linspace(0, 1, RANGS)
        t = s.t[None]
        rond = np.sin(np.pi * np.clip(t * .93 + .05, 0, 1) ** .75) ** .55
        lance = (1 - t) ** .75 * np.clip(t * 9 + .25, 0, 1)
        w = rond * (1 - s.pt[:, None]) + lance * s.pt[:, None]
        s.bord = np.stack([w * np.clip(1 + s.r.normal(0, dechire, (n, RANGS)), .15, 1.4) for _ in range(2)], 2)
        s.tors = s.r.normal(0, .10, n)
        s.F = faces_plumes(n)
        al = s.r.uniform(0, 1, n)
        s.uv = np.stack(np.broadcast_arrays(np.array([-1., 0, 1])[None, None], s.t[None, :, None], al[:, None, None]), -1).reshape(-1, 3)
        q = (t[..., None] ** 1.6)
        c = s.C[:, None] * (1 - q) + s.C2[:, None] * q
        s.col = np.repeat((c * s.r.uniform(.80, 1.20, (n, 1, 1)))[:, :, None], 3, 2).reshape(-1, 3)
        return s

    def points(s, P=None, D=None, N=None):
        P, D, N = (s.P if P is None else P), norme(s.D if D is None else D), (s.N if N is None else N)
        N = norme(N - D * (N * D).sum(1, keepdims=True))
        S = np.cross(D, N)
        S = S * np.cos(s.tors)[:, None] + N * np.sin(s.tors)[:, None]
        t, L = s.t[None, :, None], s.L[:, None, None]
        ax = P[:, None] + D[:, None] * L * t - N[:, None] * (s.K[:, None, None] * L * t * t)
        l = s.W[:, None, None] * S[:, None]
        creux = N[:, None] * s.W[:, None, None] * .30
        return np.stack([ax - l * s.bord[..., :1] - creux * s.bord[..., :1], ax, ax + l * s.bord[..., 1:] - creux * s.bord[..., 1:]], 2).reshape(-1, 3)


def matiere_plume(nom, cendre=0.0, rug=.62, brillant=.12):
    """Couleur portée par les points, barbes en fines rayures obliques, tige plus claire. cendre : part de la couleur perdue."""
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rug
    b.inputs['Sheen Weight'].default_value = brillant
    c, a, sp = N.new('ShaderNodeAttribute'), N.new('ShaderNodeAttribute'), N.new('ShaderNodeSeparateXYZ')
    c.attribute_name, a.attribute_name = 'teinte', 'barbe'
    L.new(a.outputs['Vector'], sp.inputs[0])

    def calc(op, x, y=0.0, z=0.0):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((x, y, z)):
            if hasattr(v, 'links'):
                L.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]
    ab = calc('ABSOLUTE', sp.outputs['X'])
    on = calc('SINE', calc('MULTIPLY', calc('ADD', calc('MULTIPLY', sp.outputs['Y'], 26), calc('SUBTRACT', calc('MULTIPLY', sp.outputs['Z'], 9), calc('MULTIPLY', ab, 5))), PI2))
    k = calc('ADD', calc('MULTIPLY', on, .16), calc('ADD', .92, calc('MULTIPLY', calc('LESS_THAN', ab, .10), .35)))
    hs, mu = N.new('ShaderNodeHueSaturation'), N.new('ShaderNodeVectorMath')
    hs.inputs['Saturation'].default_value = 1 - cendre
    L.new(c.outputs['Color'], hs.inputs['Color'])
    mu.operation = 'SCALE'
    L.new(hs.outputs[0], mu.inputs[0])
    L.new(k, mu.inputs['Scale'])
    L.new(mu.outputs[0], b.inputs['Base Color'])
    bu = N.new('ShaderNodeBump')
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .35, .002
    L.new(on, bu.inputs['Height'])
    L.new(bu.outputs[0], b.inputs['Normal'])
    return m
