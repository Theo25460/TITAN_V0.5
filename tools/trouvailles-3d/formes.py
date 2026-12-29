"""Formes, matières et pelage communs aux trouvailles et au compagnon (F25). Tout est calculé ici : aucune image d'IA, aucun modèle téléchargé.

Un animal est un champ de distance : des cônes arrondis et des ellipsoïdes fondus entre eux. On en tire la peau (marching cubes), puis le poil en courbes :
un duvet court et serré, puis des jarres plus longues, réunies en mèches. Chaque forme porte la longueur, la teinte et le sens de son poil.
Les animaux regardent vers -Y, le haut est +Z, l'unité est le mètre.
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', 'atlas-3d'))
from communs import *          # chemins, réglages de rendu, écriture webp
import bpy
from mathutils import Matrix, Vector
from human import mat, mesh, grid, tube
from obj import lathe, rope, smooth
from personnages import semis


def norme(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


# ------------------------------------------------------------------ champ de distance
class Champ:
    """Une liste de formes. poil : longueur en mètres ; teinte : nom de couleur ; sens : direction du poil (par défaut, de a vers b)."""

    def __init__(s):
        s.f = []

    def cone(s, a, b, ra, rb, k=.02, poil=.02, teinte='roux', sens=None, creux=False):
        a, b = np.array(a, float), np.array(b, float)
        s.f.append(dict(t='c', a=a, b=b, ra=ra, rb=rb, k=k, poil=poil, teinte=teinte, sens=norme(b - a) if sens is None else norme(np.array(sens, float)), creux=creux))
        return s

    def oeuf(s, c, r, k=.02, poil=.02, teinte='roux', sens=(0, 1, 0), rot=None, creux=False):
        """ellipsoïde de rayons r, tourné par rot (matrice 3x3)"""
        R = np.eye(3) if rot is None else np.array(rot, float)
        s.f.append(dict(t='o', c=np.array(c, float), r=np.array(r, float), R=R, k=k, poil=poil, teinte=teinte, sens=norme(np.array(sens, float)), creux=creux))
        return s

    def chaine(s, pts, **o):
        for p, q in zip(pts, pts[1:]):
            s.cone(p[:3], q[:3], p[3], q[3], **o)
        return s

    def paire(s, nom, *a, **o):
        """la même forme à gauche et à droite"""
        def miroir(v):
            return (-v[0], *v[1:])
        for sg in (1, -1):
            if sg == 1:
                getattr(s, nom)(*a, **o)
                continue
            b = list(a)
            if nom == 'cone':
                b[0], b[1] = miroir(a[0]), miroir(a[1])
            elif nom == 'oeuf':
                b[0] = miroir(a[0])
            elif nom == 'chaine':
                b[0] = [miroir(p) for p in a[0]]
            o2 = dict(o)
            if o.get('sens') is not None:
                o2['sens'] = miroir(o['sens'])
            if o.get('rot') is not None:
                D = np.diag([-1., 1, 1])
                o2['rot'] = D @ np.array(o['rot']) @ D
            getattr(s, nom)(*b, **o2)
        return s

    def passer(s, autre, M):
        """ajoute les formes d'un autre champ, déplacées par la matrice M (rotation et translation)"""
        R, T = np.array(M.to_3x3()), np.array(M.translation)
        for f in autre.f:
            g = dict(f)
            g['sens'] = R @ f['sens']
            if f['t'] == 'c':
                g['a'], g['b'] = R @ f['a'] + T, R @ f['b'] + T
            else:
                g['c'], g['R'] = R @ f['c'] + T, R @ f['R']
            s.f.append(g)
        return s

    @staticmethod
    def dist(f, P):
        if f['t'] == 'c':
            ab = f['b'] - f['a']
            t = np.clip(((P - f['a']) @ ab) / max(ab @ ab, 1e-12), 0, 1)
            return np.linalg.norm(P - f['a'] - t[..., None] * ab, axis=-1) - (f['ra'] + (f['rb'] - f['ra']) * t)
        q = (P - f['c']) @ f['R']
        a = np.linalg.norm(q / f['r'], axis=-1)
        b = np.linalg.norm(q / f['r'] ** 2, axis=-1)
        return np.where(a < 1e-6, -f['r'].min(), a * (a - 1) / np.maximum(b, 1e-9))

    def champ(s, P):
        d = None
        for f in s.f:
            e, k = s.dist(f, P), f['k']
            if d is None:
                d = e
            elif f['creux']:
                h = np.clip(.5 - .5 * (d + e) / k, 0, 1)
                d = d * (1 - h) - e * h + k * h * (1 - h)
            else:
                h = np.clip(.5 + .5 * (d - e) / k, 0, 1)
                d = d * (1 - h) + e * h - k * h * (1 - h)
        return d

    def bornes(s, m=.03):
        lo, hi = [], []
        for f in s.f:
            if f['t'] == 'c':
                lo += [f['a'] - f['ra'], f['b'] - f['rb']]
                hi += [f['a'] + f['ra'], f['b'] + f['rb']]
            else:
                lo.append(f['c'] - f['r'].max())
                hi.append(f['c'] + f['r'].max())
        return np.min(lo, 0) - m, np.max(hi, 0) + m

    def peau(s, pas=.004):
        from skimage.measure import marching_cubes
        lo, hi = s.bornes()
        ax = [np.arange(l, h, pas, dtype=np.float32) for l, h in zip(lo, hi)]
        D = np.empty([len(a) for a in ax], np.float32)
        Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
        for i, x in enumerate(ax[0]):
            D[i] = s.champ(np.stack([np.full_like(Y, x), Y, Z], -1))
        v, f, _, _ = marching_cubes(D, 0, spacing=(pas,) * 3)
        return v + lo, f[:, ::-1]

    def normale(s, P, e=.0008):
        return norme(np.stack([s.champ(P + d) - s.champ(P - d) for d in np.eye(3) * e], -1))

    def guide(s, P, teintes, doux=.007):
        """sens, longueur et couleur du poil en chaque point : les formes les plus proches se partagent la voix"""
        W = np.zeros((len(P), 1))
        D, L, C = np.zeros((len(P), 3)), np.zeros((len(P), 1)), np.zeros((len(P), 3))
        for f in s.f:
            if f['creux']:
                continue
            w = np.exp(-np.clip(s.dist(f, P), -.004, None) / doux)[:, None] + 1e-12
            W += w
            D += w * f['sens']
            L += w * f['poil']
            C += w * np.array(teintes[f['teinte']])
        return norme(D / W), (L / W)[:, 0], C / W


# ------------------------------------------------------------------ objets et matières
def lier(o):
    bpy.context.collection.objects.link(o)
    return o


def objet(nom, V, F, m, couleurs=None, lisse=True):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist())
    me.update()
    if lisse:
        me.shade_smooth()
    if m:
        me.materials.append(m)
    if couleurs is not None:
        c = me.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
        c.data.foreach_set('color', np.c_[couleurs, np.ones(len(couleurs))].astype(np.float32).ravel())
    return lier(bpy.data.objects.new(nom, me))


def matiere_peau(nom='peau', rug=.6):
    m = mat(nom, (.5, .5, .5), rug, var=0)
    N, L = m.node_tree.nodes, m.node_tree.links
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = 'teinte'
    L.new(a.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    return m


def matiere_poil(nom='poil', rug=.42, radial=.55, racine=.55):
    """Poil : la vraie diffusion d'un cheveu (Principled Hair), plus sombre à la racine."""
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    out = N.new('ShaderNodeOutputMaterial')
    h = N.new('ShaderNodeBsdfHairPrincipled')
    h.parametrization = 'COLOR'
    h.inputs['Roughness'].default_value = rug
    h.inputs['Radial Roughness'].default_value = radial
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = 'teinte'
    i = N.new('ShaderNodeHairInfo')
    r = N.new('ShaderNodeMapRange')
    r.inputs['From Max'].default_value = .65
    r.inputs['To Min'].default_value = racine
    r.inputs['To Max'].default_value = 1
    x = N.new('ShaderNodeVectorMath')
    x.operation = 'SCALE'
    L.new(i.outputs['Intercept'], r.inputs['Value'])
    L.new(a.outputs['Color'], x.inputs[0])
    L.new(r.outputs[0], x.inputs['Scale'])
    L.new(x.outputs[0], h.inputs['Color'])
    L.new(h.outputs[0], out.inputs['Surface'])
    return m


def poser_poil(nom, P, N, G, L, C, m, r, couche=.75, rayon=.00032, k=6, meche=.55, taille=.010, fouillis=.10, tombe=.12, courbe=.25, sol=None, nuance=0):
    """Pose un poil par point. couche : 0 dressé, 1 plaqué ; meche : part de regroupement des pointes ; taille : écart entre les mèches ; nuance : écart de clarté d'une mèche à l'autre."""
    from scipy.spatial import cKDTree
    n = len(P)
    if not n:
        return
    G = norme(G - N * (G * N).sum(1, keepdims=True))
    co = np.asarray(couche).reshape(-1, 1) if np.ndim(couche) else couche
    d = norme(N * (1 - co) + G * co + r.normal(0, fouillis, (n, 3)))
    l = L * r.uniform(.72, 1.18, n)
    if meche:
        c = r.choice(n, max(8, int(n * min(1, (.0012 / taille) ** 1.2))), replace=False)
        _, j = cKDTree(P[c]).query(P)
        if nuance:                                      # chaque mèche a sa clarté : c'est ce qui fait voir un pelage court
            C = C * (1 + np.clip(r.normal(0, nuance, len(c)), -.45, .6)[j])[:, None]
        c = c[j]
        bout = P[c] + d[c] * l[c][:, None]
        cible = P + d * l[:, None]
        cible = cible * (1 - meche) + (bout + (cible - bout) * .25) * meche
        d2 = norme(cible - P)
    else:
        d2 = d
    t = np.linspace(0, 1, k)
    ll = l[:, None]
    X = np.stack([P + (d * (1 - q) + d2 * q) * ll * q + (G * courbe - N * courbe * .35 + np.array([0, 0, -tombe])) * ll * q * q for q in t], 1)
    if sol is not None:
        X[..., 2] = np.maximum(X[..., 2], sol + .0012)
    c = bpy.data.hair_curves.new(nom)
    c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', X.astype(np.float32).ravel())
    ra = rayon * np.clip(L / .02, .60, 1.3)[:, None] * np.interp(t, [0, .3, .7, 1], [.9, 1, .7, .10])[None]
    c.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', ra.astype(np.float32).ravel())
    c.attributes.new('teinte', 'FLOAT_COLOR', 'CURVE').data.foreach_set('color', np.c_[np.clip(C, .003, .97), np.ones(n)].astype(np.float32).ravel())
    c.materials.append(m)
    return lier(bpy.data.objects.new(nom, c))


def bruit(P, e, g=0):
    """bruit doux, sans bibliothèque : somme de sinus tournés, entre -1 et 1"""
    r = np.random.default_rng(g)
    s = 0
    for i in range(6):
        d = norme(r.normal(0, 1, 3)) * e * (1 + .55 * i)
        s = s + np.sin(P @ d + r.uniform(0, 6.28)) / (1 + .45 * i)
    return s / 2.6


def lampe(loc, e, c, taille, vers=(0, 0, 0)):
    l = bpy.data.lights.new('a', 'AREA')
    l.energy, l.color, l.size = e, c, taille
    o = bpy.data.objects.new('a', l)
    o.location = loc
    o.rotation_euler = (Vector(vers) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return lier(o)


def monde(c=(.5, .62, .75), f=.35):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (*c, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = f


def camera(loc, vers, focale=85):
    d = bpy.data.cameras.new('c')
    d.lens = focale
    o = lier(bpy.data.objects.new('c', d))
    o.location = loc
    o.rotation_euler = (Vector(vers) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    return o


def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)
