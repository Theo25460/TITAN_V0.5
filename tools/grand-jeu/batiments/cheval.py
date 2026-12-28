"""Les deux chevaux de l'écurie, modelés en code comme le renard : des capsules fondues, une robe peinte sur la peau, crins en courbes.

usage : cheval.py            écrit travail/blend/cheval-bai.blend et cheval-gris.blend
        cheval.py --voir     ajoute une image d'essai de chacun. Ils regardent vers -Y, garrot à 1,50 m.
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'atlas-3d'))
import bpy
import numpy as np
from scipy.spatial import cKDTree

from animaux import Forme, matiere_poil, objet
from communs import travail
from human import mat

ROBES = {                                      # dos et flancs, ventre, extrémités, crins, chaussettes
    'bai': dict(corps=(.088, .036, .016), clair=(.135, .068, .034), bout=(.018, .013, .011), crin=(.016, .012, .011), blanc=(1, 0, 0, 1)),
    'gris': dict(corps=(.082, .080, .079), clair=(.200, .194, .184), bout=(.022, .021, .021), crin=(.050, .047, .044), blanc=(0, 0, 0, 0)),
}


def corps(broute=False):
    f = Forme()
    f.chaine([(0, -.60, 1.10, .215), (0, -.42, 1.07, .285), (0, -.10, 1.04, .305), (0, .22, 1.07, .295), (0, .50, 1.16, .265)], k=.16)
    f.chaine([(0, -.46, 1.36, .115), (0, -.28, 1.32, .125), (0, .05, 1.27, .145), (0, .38, 1.33, .150), (0, .62, 1.29, .135)], k=.17)      # garrot, dos, croupe
    f.paire([(.095, -.58, 1.24, .125), (.150, -.56, 1.04, .150), (.140, -.62, .96, .115)], k=.09)                                             # l'épaule
    f.paire([(.120, .50, 1.22, .175), (.150, .62, 1.06, .175), (.150, .56, .90, .145)], k=.09)                                                 # la cuisse
    # les jambes ; la postérieure droite est au repos, sur la pince
    for sg in (-1, 1):
        a = .02 * sg
        f.chaine([(sg * .155, -.55 + a, .94, .108), (sg * .150, -.53 + a, .74, .076), (sg * .145, -.535 + a, .53, .056)], k=.05)
        f.chaine([(sg * .145, -.54 + a, .53, .057), (sg * .145, -.535 + a, .47, .050), (sg * .145, -.525 + a, .40, .036), (sg * .145, -.520 + a, .18, .035), (sg * .145, -.520 + a, .135, .046)], k=.03)
        f.chaine([(sg * .145, -.525 + a, .13, .040), (sg * .145, -.560 + a, .065, .044), (sg * .145, -.575 + a, .025, .058)], k=.02)
        r, z = (.10, .05) if sg > 0 else (0, 0)
        f.chaine([(sg * .150, .52 - r * .2, .92, .135), (sg * .150, .58 - r * .4, .74, .085), (sg * .145, .72 - r, .54 + z * .4, .056)], k=.05)
        f.chaine([(sg * .145, .735 - r, .56 + z * .4, .052), (sg * .145, .715 - r, .47 + z * .4, .050), (sg * .145, .690 - r, .38 + z * .3, .037), (sg * .145, .665 - r * .8, .18 + z * .3, .036), (sg * .145, .660 - r * .8, .14 + z * .3, .046)], k=.03)
        f.chaine([(sg * .145, .655 - r * .8, .13 + z * .3, .041), (sg * .145, .620 - r * .9, .070 + z * .2, .044), (sg * .145, .600 - r * .9, .028 + z * .1, .057)], k=.02)
    if broute:
        C = [(0, -.60, 1.20, .205), (0, -.86, 1.02, .160), (0, -1.10, .78, .122), (0, -1.24, .60, .102)]
        T = dict(nuque=(0, -1.27, .57), nez=(0, -1.40, .08))
    else:
        C = [(0, -.58, 1.22, .215), (0, -.76, 1.42, .165), (0, -.93, 1.63, .122), (0, -1.02, 1.76, .098)]
        T = dict(nuque=(0, -1.05, 1.79), nez=(0, -1.36, 1.37))
    f.chaine(C, k=.09)
    a, b = np.array(T['nuque'], float), np.array(T['nez'], float)
    d = (b - a) / np.linalg.norm(b - a)
    g = np.array([0, d[2], -d[1]]) * (1 if not broute else 1)                   # vers la ganache
    g = g if g[1] > 0 or broute else -g
    if broute:
        g = np.array([0, .96, .27])
    L = np.linalg.norm(b - a)
    P = lambda t, q, x=0.0: tuple(np.array([x, 0, 0]) + a + d * L * t + g * q)
    f.os(P(.00, .01), P(.35, .00), .083, .078, .05)
    f.os(P(.35, .00), P(.80, .012), .076, .050, .04)
    f.os(P(.80, .012), P(1.0, .016), .052, .054, .03)
    f.paire([(*P(.12, .060, .034), .072), (*P(.36, .055, .030), .068), (*P(.75, .045, .016), .034)], k=.04)       # ganaches
    f.paire([(*P(.96, .010, .022), .036), (*P(1.02, .022, .018), .034)], k=.02)                                    # naseaux
    return f, C, P, d, g


def crins(nom, B, D, L, col, r, chute=1.0, rayon=.0016, k=9):
    """B : les racines, D : le départ de chaque mèche, L : sa longueur. Ils partent, puis retombent."""
    n = len(B)
    t = np.linspace(0, 1, k)
    X = np.zeros((n, k, 3))
    X[:, 0] = B
    v = D / np.linalg.norm(D, axis=1, keepdims=True)
    on = r.normal(0, .10, (n, 3))
    for i in range(1, k):
        v = v + np.array([0, 0, -.42 * chute]) + on * .25 * math.sin(i * 1.7)
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        X[:, i] = X[:, i - 1] + v * (L / (k - 1))[:, None]
    X[..., 2] = np.maximum(X[..., 2], .03)
    c = bpy.data.hair_curves.new(nom)
    c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', X.astype(np.float32).ravel())
    q = c.attributes.new('radius', 'FLOAT', 'POINT')
    q.data.foreach_set('value', (rayon * np.broadcast_to(1 - .75 * t ** 2, (n, k))).astype(np.float32).ravel())
    q = c.attributes.new('teinte', 'FLOAT_COLOR', 'CURVE')
    C = np.asarray(col)[None] * r.uniform(.6, 1.5, (n, 1))
    q.data.foreach_set('color', np.c_[C, np.ones(n)].astype(np.float32).ravel())
    c.materials.append(matiere_poil('crin'))
    o = bpy.data.objects.new(nom, c)
    bpy.context.collection.objects.link(o)


def bruit3(P, f, graine):
    r = np.random.default_rng(graine)
    s = np.zeros(len(P))
    for o in range(3):
        for _ in range(7):
            w = r.normal(0, 1, 3)
            s += np.sin(P @ (w / np.linalg.norm(w)) * f * 2 ** o + r.uniform(0, 6.28)) / 2 ** o / 4
    return s


def cheval(robe='bai', broute=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    R, r = ROBES[robe], np.random.default_rng(3)
    f, C, P, d, g = corps(broute)
    V, F = f.maillage(.012)
    m = mat('robe', (.3, .2, .1), .58, sheen=0, bump=.25, scale=90, var=0)
    N, Lk = m.node_tree.nodes, m.node_tree.links
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = 'teinte'
    Lk.new(a.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    o = objet('cheval', V, F, m)
    # la robe : plus claire sous le ventre et aux flancs, les membres et le bout du nez foncés
    corps_, clair, bout = (np.array(R[k]) for k in ('corps', 'clair', 'bout'))
    x, y, z = V.T
    lerp = lambda A, B, k: A * (1 - k[:, None]) + B * k[:, None]
    T = np.repeat(corps_[None], len(V), 0)
    T = lerp(T, clair, np.clip((1.02 - z) / .22, 0, 1) * (z > .72) * .8)
    if robe == 'gris':                                                        # les pommelures
        g_ = V[r.choice(len(V), 1300, replace=False)]                           # des taches rondes, claires, serrées sur la croupe et les flancs
        e = cKDTree(g_).query(V)[0]
        T = lerp(T, clair, np.clip((.036 - e) / .030, 0, 1) * .55 * np.clip((z - .75) / .2, 0, 1) * np.clip((y + .75) / .4, .15, 1))
    T = lerp(T, bout, np.clip((.66 - z) / .22, 0, 1) * (y > -.80) * (np.abs(x) > .05))
    if broute:
        T = lerp(T, corps_, ((y < -.80)).astype(float))
    q = V - np.array(P(1.0, .012))
    T = lerp(T, bout, np.clip((.125 - np.linalg.norm(q, axis=1)) / .05, 0, 1) * .9)
    for i, (sx, av) in enumerate(((-1, 1), (1, 1), (-1, 0), (1, 0))):        # les balzanes
        if R['blanc'][i]:
            k = (np.sign(x) == sx) * ((y < 0) == bool(av)) * (np.abs(x) > .05) * (y > -.80) * np.clip((.27 + .02 * np.sin(y * 60) - z) / .02, 0, 1)
            T = lerp(T, np.array([.62, .59, .54]), k)
    sabot = (z < .055) * (y > -.80) if broute else z < .055
    T = lerp(T, np.array([.060, .050, .042]), sabot.astype(float))
    if robe == 'bai':                                                         # une liste claire sur le chanfrein
        t = (V - np.array(P(0, 0))) @ d
        k = np.clip((.020 + .008 * np.sin(t * 30) - np.abs(x)) / .008, 0, 1) * (t > .06) * (t < .42) * (((V - np.array(P(0, 0))) @ g) < -.02)
        T = lerp(T, np.array([.66, .63, .58]), k)
    T = T * (1 + .12 * bruit3(V, 9, 8))[:, None]
    c = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.c_[np.clip(T, .008, .9), np.ones(len(V))].astype(np.float32).ravel())
    # oreilles, yeux
    from human import mesh
    for sg in (-1, 1):
        b = np.array(P(-.03, -.045, sg * .048))
        h_ = -d * .55 - g * .75
        h_ = h_ / np.linalg.norm(h_)
        w = np.array([1.0, 0, 0])
        v = np.cross(h_, w)
        E = [b + h_ * .155 * t + (w * math.cos(u) + v * math.sin(u) * .8) * .034 * (math.sin(math.pi * min(1, .28 + .72 * t)) + .02) + w * sg * .02 * t for t in np.linspace(0, 1, 8) for u in np.linspace(.5, 5.8, 11)]
        me = mesh('oreille', E, [(i * 11 + j, i * 11 + j + 1, (i + 1) * 11 + j + 1, (i + 1) * 11 + j) for i in range(7) for j in range(10)], m)
        q = me.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
        q.data.foreach_set('color', np.tile(np.r_[corps_ * .8, 1], len(E)).astype(np.float32))
        me.modifiers.new('e', 'SOLIDIFY').thickness = .006
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.021, segments=20, ring_count=12, location=P(.27, -.022, sg * .068))
        bpy.context.object.data.materials.append(mat('oeil-cheval', (.012, .008, .006), .08, var=0))
        bpy.ops.object.shade_smooth()
    # la crinière tombe à droite, un toupet devant, la queue
    A = np.array([c_[:3] for c_ in C] + [P(-.02, -.02)], float)
    ra = np.array([c_[3] for c_ in C] + [.085])
    n = 4200
    s = r.uniform(.16, 1, n) * (len(A) - 1)
    i = np.minimum(s.astype(int), len(A) - 2)
    t = (s - i)[:, None]
    ax = A[i] * (1 - t) + A[i + 1] * t
    dir_ = A[i + 1] - A[i]
    dir_ /= np.linalg.norm(dir_, axis=1, keepdims=True)
    haut = np.cross(np.array([1.0, 0, 0])[None], dir_)
    haut *= np.sign(haut[:, 2:3] + 1e-6)
    rr = (ra[i] * (1 - t[:, 0]) + ra[i + 1] * t[:, 0])[:, None]
    B = ax + haut * rr * .97 + np.c_[r.normal(0, .012, n), np.zeros(n), np.zeros(n)]
    crins('criniere', B, haut * .5 + np.array([.95, 0, .1]) + r.normal(0, .12, (n, 3)), r.uniform(.18, .32, n), R['crin'], r, .8)
    n = 500
    B = np.array(P(-.02, -.07))[None] + r.normal(0, 1, (n, 3)) * [.020, .012, .012]
    crins('toupet', B, np.tile(d * .6 - g * .5, (n, 1)) + r.normal(0, .12, (n, 3)), r.uniform(.14, .24, n), R['crin'], r, .3)
    n = 3600
    u = r.uniform(0, 1, n)
    B = np.array([0, .735, 1.27])[None] + np.c_[r.normal(0, .016, n), .055 * u, -.24 * u]
    crins('queue', B, np.array([0, .75, -.15])[None] + r.normal(0, .16, (n, 3)) * [1.2, .6, .6], r.uniform(.55, .82, n), R['crin'], r, 1.0)


def voir(nom):
    from decors import sun
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.data.materials.append(mat('sol', (.12, .14, .07), .95))
    sun(32, 215, 3.2, (1, .86, .68), 1.5)
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .56, .70, 1)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.lens = 60
    from mathutils import Vector
    cam.location = (4.6, -4.4, 1.9)
    cam.rotation_euler = (Vector((0, -.25, .92)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 40
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 900, 760
    sc.render.filepath = travail(f'{nom}.png')
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    for robe, br in (('bai', False), ('gris', True)):
        cheval(robe, br)
        bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/cheval-{robe}.blend'))
        if '--voir' in sys.argv:
            voir(f'cheval-{robe}')
        print('cheval', robe, flush=True)
