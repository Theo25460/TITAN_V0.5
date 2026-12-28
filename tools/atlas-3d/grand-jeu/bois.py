"""Un tronc couché, pour de vrai : l'écorce est sculptée en plaques et en sillons, la coupe montre ses cernes et ses fentes, la mousse vit sur le dessus."""
import math

import numpy as np
import bpy
from human import mesh
from plumes import faces_grille


def bruit3(P, graine, f, oct=4):
    """Bruit fractal lisse en trois dimensions, par interpolation d'une grille tirée au sort."""
    from scipy.ndimage import map_coordinates
    r = np.random.default_rng(graine)
    s = np.zeros(len(P))
    a, t = 1., 0.
    for k in range(oct):
        G = r.random((24, 24, 24))
        s += a * map_coordinates(G, (P * f * 2 ** k).T % 24, order=1, mode='grid-wrap')
        t += a
        a *= .5
    return s / t - .5


def cellules(U, graine, n):
    """Distance au bord des plaques d'écorce (cellules de Voronoï sur le cylindre déplié)."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(graine)
    G = np.c_[r.uniform(0, 1, n), r.uniform(0, 1, n)]
    G = np.concatenate([G + [0, k] for k in (-1, 0, 1)])
    ech = np.array([4.2, 17.])
    d, _ = cKDTree(G * ech).query(U * ech, 2)
    return d[:, 1] - d[:, 0]


def matiere(nom='ecorce'):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = 'teinte'
    tc = N.new('ShaderNodeTexCoord')
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = 60, 8, .7
    L.new(tc.outputs['Object'], n.inputs['Vector'])
    r = N.new('ShaderNodeMapRange')
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = .45, 1.55
    L.new(n.outputs['Fac'], r.inputs['Value'])
    x = N.new('ShaderNodeMix')
    x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
    x.inputs[0].default_value = 1
    L.new(a.outputs['Color'], x.inputs[6])
    L.new(r.outputs[0], x.inputs[7])
    L.new(x.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = .92, .25
    u = N.new('ShaderNodeBump')
    u.inputs['Strength'].default_value, u.inputs['Distance'].default_value = .6, .003
    L.new(n.outputs['Fac'], u.inputs['Height'])
    L.new(u.outputs[0], b.inputs['Normal'])
    return m


def teinter(o, C):
    o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[C, np.ones(len(C))].astype(np.float32).ravel())


def tronc(R=.215, long=1.75, graine=3):
    """Couché le long de X, centré. Rend la liste des objets."""
    n, k = 720, 420
    x, a = np.meshgrid(np.linspace(-.5, .5, n), np.linspace(0, math.tau, k, endpoint=False), indexing='ij')
    x, a = x.ravel(), a.ravel()
    u = np.c_[np.cos(a), np.sin(a)]
    P = np.c_[x * long, u * R]
    g = bruit3(P * [.5, 1, 1], graine, 5.0)
    w = np.c_[x + .035 * bruit3(P, graine + 1, 9), (a / math.tau + .030 * bruit3(P, graine + 2, 7)) % 1]
    b = cellules(w, graine, 560)
    plaque = np.clip(b / .20, 0, 1) ** .55                                     # 0 au fond du sillon, 1 sur la plaque
    fil = bruit3(P * [3, 34, 34], graine + 4, 1.0, 3)
    sciee = np.clip((np.abs(x) - .488) / .012, 0, 1)
    h = -.013 * (1 - plaque) + .010 * g + .0045 * fil * plaque + .004 * bruit3(P, graine + 5, 40, 3)
    r = (R + h * (1 - .5 * sciee)) * (1 + .035 * np.sin(2 * a + 1.1 + 2 * x) + .025 * np.sin(a * 3 - 3 * x)) * (1 - .05 * x)
    V = np.c_[P[:, 0], u * r[:, None]]
    haut = np.clip(u[:, 1] * 1.4 - .35 + 1.8 * bruit3(P, graine + 7, 7) - .15, 0, 1) * np.clip(plaque + .2, 0, 1)
    c0 = np.array([.022, .016, .012])
    c1 = np.array([.118, .088, .064])
    C = c0 + (c1 - c0) * (plaque * (.72 + .9 * fil + .5 * g))[:, None].clip(0, 1.2)
    C = C * (1 - .75 * haut[:, None]) + np.array([.030, .046, .012]) * (.7 + 1.4 * (fil + .5))[:, None] * .75 * haut[:, None]
    m = matiere()
    o = mesh('tronc', V, faces_grille(n, k, True), m)
    teinter(o, C)
    for f in o.data.polygons:
        f.use_smooth = True
    R_ = [o]
    for s in (-1, 1):                                                         # la coupe : cernes, fentes de séchage, bord d'écorce
        nr, na = 120, k
        q, t = np.meshgrid(np.linspace(0, 1, nr), np.arange(na), indexing='ij')
        bord = V.reshape(n, k, 3)[0 if s < 0 else -1]
        B = bord[t.ravel()]
        q = q.ravel()
        c = np.array([0, .018, -.012])
        W = c + (B - c) * q[:, None]
        an = a.reshape(n, k)[0][t.ravel()]
        cern = q * 25 + .8 * np.sin(an * 3 + 1) * q + 4 * bruit3(W, 11, 6) * q
        fente = np.zeros(len(q))
        for a_, l_ in ((.6, .95), (2.3, .5), (3.6, .8), (5.1, .6), (4.4, .35)):
            e = np.abs((an - a_ - .12 * np.sin(q * 9) + math.pi) % math.tau - math.pi) * q * R
            fente = np.maximum(fente, np.exp(-(e / (.0022 * (.4 + q))) ** 2) * (q < l_) * np.clip(q / .15, 0, 1))
        W[:, 0] = s * long / 2 + s * (.0012 * np.sin(cern * math.tau) - .010 * fente + .004 * bruit3(W, 5, 25)) * (q < .985)
        C = np.array([.235, .158, .088]) * (1 + .26 * np.sin(cern * math.tau) - .30 * q ** 3 + .5 * bruit3(W, 6, 12))[:, None] * (1 - .85 * fente[:, None])
        C = np.where((q > .955)[:, None], np.array([.050, .034, .024]), C)
        F = faces_grille(nr, na, True)
        e = mesh('coupe', W, F if s < 0 else [f[::-1] for f in F], m)
        teinter(e, C)
        for f in e.data.polygons:
            f.use_smooth = True
        R_.append(e)
    return R_


def sol_foule(h, feu, rayon=2.7, graine=5):
    """La terre battue autour du feu : mottes, pas, cendre claire, puis graviers, brindilles et feuilles tombées. h : la hauteur du terrain."""
    from decors import cailloux, semer, collection_cachee
    from hameau import limbes, feuillage, hauteur
    n = 760
    x, y = np.meshgrid(feu[0] + .25 + np.linspace(-rayon, rayon, n), feu[1] - .25 + np.linspace(-rayon, rayon, n))
    P = np.c_[x.ravel(), y.ravel(), np.zeros(n * n)]
    d = np.hypot(x - feu[0], y - feu[1]).ravel()
    q = np.hypot(x - feu[0] - .25, y - feu[1] + .25).ravel() / rayon
    gros, fin, grain = bruit3(P, graine, 1.7), bruit3(P, graine + 1, 9), bruit3(P, graine + 2, 46, 3)
    pas = np.zeros(len(P))                                                    # des empreintes, vers le feu et vers le tronc
    r = np.random.default_rng(graine)
    for _ in range(26):
        a, l = r.uniform(0, math.tau), r.uniform(.6, 1.9)
        p = np.array([feu[0] + .2 + math.cos(a) * l, feu[1] + math.sin(a) * l * .8])
        o = a + r.normal(0, .5)
        u = (P[:, 0] - p[0]) * math.cos(o) + (P[:, 1] - p[1]) * math.sin(o)
        v = -(P[:, 0] - p[0]) * math.sin(o) + (P[:, 1] - p[1]) * math.cos(o)
        e = (u / .125) ** 4 + (v / .046) ** 4
        pas = np.maximum(pas, np.exp(-e) * r.uniform(.5, 1)) - .25 * np.exp(-((e ** .25 - 1.12) / .10) ** 2)
    bord = np.clip((q - .80 + .22 * gros) / .20, 0, 1)
    z = hauteur(x, y).ravel() + .012 + .022 * gros + .013 * fin + .006 * grain - .011 * np.clip(pas, -1, 1) - .16 * bord ** 2
    C = np.array([.088, .061, .040]) * (1 + 1.0 * gros + .9 * fin + .9 * grain)[:, None].clip(.25, 2)
    C = C * (1 - .30 * np.clip(pas, 0, 1))[:, None]
    ce = np.clip((.66 - d + .30 * fin) / .30, 0, 1)[:, None]
    C = C * (1 - ce) + np.array([.105, .098, .090]) * (1 + 1.2 * grain + .6 * fin)[:, None] * ce
    su = np.clip((.40 - np.abs(d - .30)) / .2, 0, 1)[:, None] * .55            # noirci au bord des pierres
    C = C * (1 - su) + np.array([.016, .014, .013]) * su
    m = matiere('terre-foulee')
    o = mesh('terre-foulee', np.c_[P[:, :2], z], faces_grille(n, n, False), m)
    teinter(o, C)
    o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool))
    X, Y, Z = x, y, z.reshape(n, n)
    w = ((q < .82) & (d > .42)).reshape(n, n) * (1 + 2.5 * gros.reshape(n, n)).clip(.1)
    semer(cailloux('graviers', (.175, .155, .135), 5, 8), X, Y, Z - .001, w, 1500, .006, .026, 3, .5)
    B = []
    eb = matiere('brindille')
    for k in range(6):                                                        # des brindilles cassées, un peu courbes, fourchues parfois
        L_ = r.uniform(.07, .19)
        V, F = [], []
        for bras in range(1 + (k % 2)):
            t = np.linspace(.45 * bras, 1, 7)
            c = np.c_[(t - .5) * L_, (.10 * np.sin(t * 3 + k) + bras * .5 * (t - .45)) * L_, .004 + .10 * L_ * np.sin(t * 2.2)]
            i0 = len(V)
            for j, p in enumerate(c):
                for a in np.linspace(0, math.tau, 6)[:-1]:
                    V.append(p + np.array([0, math.cos(a), math.sin(a)]) * (.0034 - .0016 * t[j]) * (1 - .4 * bras))
            F += [(i0 + j * 5 + a, i0 + j * 5 + (a + 1) % 5, i0 + (j + 1) * 5 + (a + 1) % 5, i0 + (j + 1) * 5 + a) for j in range(6) for a in range(5)]
        b = mesh('brindille', np.array(V), F, eb)
        teinter(b, np.tile([.085, .058, .038], (len(V), 1)))
        B.append(b)
    semer(collection_cachee('brindilles', B), X, Y, Z + .002, w, 170, .6, 1.3, 7, .10)
    M = []
    for k, col in enumerate(((.115, .062, .022), (.088, .058, .026), (.060, .066, .022), (.135, .048, .016))):
        a = np.array([[1., 0, .10]])
        V, F, _ = limbes(np.array([[0, 0, .008]]), a / np.linalg.norm(a), np.array([[0, 1., .12]]), np.array([[.030]]), np.array([[.018]]), graine=k)
        M.append(mesh('feuille-morte', V, F, feuillage(f'feuille-morte-{k}', col)))
    semer(collection_cachee('feuilles-mortes', M), X, Y, Z + .003, w * (d > .75).reshape(n, n), 190, .7, 1.4, 9, .35)
    return o
