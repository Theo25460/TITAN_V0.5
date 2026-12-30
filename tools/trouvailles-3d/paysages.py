"""Les huit paysages de page, à mettre derrière le compagnon : même œil, même cadre et même soleil du matin que aube.py --loin.

usage : paysages.py [--spp 64] [--taille 720] [--prefixe p-] chemin clairiere rive pre cretes forge place ruines   →  $ATLAS_TRAVAIL/p-<nom>.png
Le premier plan de renard.py --sol cache le bas de l'image, à partir de la moitié : tout ce qui compte est au-dessus. L'œil est à l'origine, le regard vers +Y.
"""
import argparse
import math

from formes import *                                                    # met aussi tools/atlas-3d sur le chemin
from decors import bruit2, boite, brume, caisse, cailloux, ciel_degrade, collection_cachee, conifere, cam, flamme, fut, groupe, inst, lampe, maison, matieres_batiment, panneau, pierre_levee, roche, \
    roue_et_auge, semer, sky, soleils, sun, terrain, touffes, fougeres, anneau_de_pierre
from scenes import relief

MATIN = (1, .70, .44)


def sol(f, m, x=26, y0=8, y1=90, n=420, nom='pre'):
    _, X, Y, Z = terrain(f, -x, x, y0, y1, n, m, nom)
    return X, Y, Z, lambda a, b: float(f(np.array([[a]], float), np.array([[b]], float))[0, 0])


def herbe(X, Y, Z, w, n=16000, col=(.150, .150, .045), hmin=.16, hmax=.50, graine=1):
    semer(touffes('herbe', col, hmin, hmax, 30, 4, graine), X, Y, Z, w * np.exp(-np.clip(Y - 14, 0, 99) / 18), n, .7, 1.5, graine)


def sapins(P, h, haut=10, graine=50, col=(.058, .088, .036)):
    r = np.random.default_rng(graine)
    co = collection_cachee('sapins-pres', [conifere(haut, graine + i, col, .06, 1.0, .20) for i in range(3)])
    inst(np.array([(x, y, h(x, y) - .05) for x, y in P]), r.uniform(.75, 1.25, len(P)), co, .02)


def feuillu(x, y, z, haut, graine=0, col=(.115, .135, .036), large=.36):
    """un grand arbre rond : un tronc, des boules de feuilles"""
    r = np.random.default_rng(graine)
    ec = mat('ecorce', (.095, .070, .050), .95, bump=1, scale=9, var=.35)
    fut(haut * .55, haut * .026, graine, ec).location = (x, y, z - .1)
    m = mat('feuillage', col, .75, var=.5, bump=1, scale=3.0)
    P, S = [], []
    for i in range(1500):
        d = norme(r.normal(0, 1, 3))
        q = r.uniform(.55, 1) ** .5
        c = np.array([d[0] * large, d[1] * large, d[2] * .33 + .64]) * haut * q + np.array([0, 0, haut * .64 * (1 - q)])
        if bruit(c[None] * .9, 1.0 / haut * 7, graine)[0] > .02 - .5 * (q < .8):
            P.append(c + [x, y, z])
            S.append(haut * r.uniform(.025, .055))
    V, F = [], []
    for k in range(60):
        a, e = r.uniform(0, 6.28), r.uniform(-1, 1)
        c = np.array([math.cos(a) * (1 - e * e) ** .5, math.sin(a) * (1 - e * e) ** .5, e]) * r.uniform(.5, 1)
        u, v = norme(r.normal(0, 1, 3)) * .26, norme(r.normal(0, 1, 3)) * .26
        n = len(V)
        V += [tuple(c - u), tuple(c + v), tuple(c + u), tuple(c - v)]
        F.append((n, n + 1, n + 2, n + 3))
    co = collection_cachee('boules', [mesh('boule', V, F, m, smooth=False)])
    inst(np.array(P), np.array(S), co, 1.2)


def ruban(axe, larg, h, m, nom, dz=.02, n=9):
    """un chemin qui épouse le sol"""
    axe = np.array(axe, float)
    d = np.gradient(axe, axis=0)
    N = np.c_[d[:, 1], -d[:, 0]] / np.linalg.norm(d, axis=1, keepdims=True)
    P = np.array([[(*(p + q * k * larg / 2), h(*(p + q * k * larg / 2)) + dz * (1 - k * k)) for k in np.linspace(-1, 1, n)] for p, q in zip(axe, N)])
    return grid(nom, P, m)


def courbe(pts, n=260):
    from scipy.interpolate import splprep, splev
    t, _ = splprep(np.array(pts, float).T, s=0, k=min(3, len(pts) - 1))
    return np.array(splev(np.linspace(0, 1, n), t)).T


# ------------------------------------------------------------------ les huit pages

def chemin():
    """Le chemin monte en lacets vers le col, un poteau à la croisée."""
    loin = relief('montee', 246, 60, (.60, .52, .46), 21000, 6)
    f = lambda X, Y: -3.1 + .030 * np.clip(Y - 14, 0, 99) + .0005 * np.clip(Y - 30, 0, 99) ** 2 + .22 * bruit2(X, Y, .16, 4) + .04 * bruit2(X, Y, .9, 5) + .02 * np.abs(X)
    X, Y, Z, h = sol(f, mat('pre', (.105, .100, .042), .95, bump=1, scale=6, var=.4))
    axe = courbe([(1.2, 12), (-.4, 22), (-2.6, 31), (1.6, 41), (5.2, 50), (.8, 60), (-3.4, 68), (1.5, 78), (4.0, 89)], 500)
    ruban(axe, 1.9, h, mat('terre', (.300, .225, .150), .95, bump=.5, scale=2, var=.18), 'chemin', .10)
    from scipy.spatial import cKDTree
    e = cKDTree(axe).query(np.c_[X.ravel(), Y.ravel()])[0].reshape(X.shape)
    herbe(X, Y, Z, (e > 1.05) * 1.0)
    semer(cailloux('cailloux', (.36, .33, .28)), X, Y, Z, np.exp(-((e - 1.15) / .25) ** 2) * (Y < 60), 420, .10, .40, 3, .4)
    sapins([(-6.5, 38), (-8, 44), (-7, 52), (8.5, 42), (10.5, 50), (9, 60), (-10, 62), (-6.8, 74), (8, 76), (12, 70), (-12.5, 50), (-5.4, 45)], h, 8)
    bo = mat('bois', (.230, .165, .110), .85, bump=.8, scale=14, var=.3)
    x, y = -2.5, 24.5
    boite((x, y, h(x, y) + 1.45), (.17, .17, 3.1), bo)
    for z, s, a in ((2.65, 1, 4), (2.15, -1, -5)):
        boite((x + s * .55, y - .12, h(x, y) + z), (1.45, .07, .34), bo, (0, a, 0))
    return loin, dict()


def clairiere():
    """Des fûts dorés, la lumière entre eux."""
    ec = mat('ecorce', (.120, .086, .060), .95, bump=1.0, scale=11, var=.38)
    f = lambda X, Y: -2.1 + .16 * bruit2(X, Y, .3, 2) + .04 * bruit2(X, Y, 1.6, 5) + .02 * np.clip(Y - 20, 0, 99)
    X, Y, Z, h = sol(f, mat('humus', (.100, .092, .038), .96, bump=1, scale=8, var=.45), nom='humus')
    r = np.random.default_rng(12)
    P = [(-2.6, 15, .30), (3.1, 17, .33), (-4.4, 21, .30), (4.6, 24, .28), (1.9, 27, .26), (-2.9, 29, .30), (-6.4, 27, .34), (6.6, 31, .30)]
    P += [(x, y, r.uniform(.24, .40)) for x, y in zip(r.uniform(-19, 19, 150), r.uniform(30, 86, 150)) if abs(x - .4) > .045 * y]
    for i, (x, y, q) in enumerate(P):
        o = fut(22, q, i, ec)
        o.location = (x, y, h(x, y) - .05)
        o.rotation_euler = (r.normal(0, .012), r.normal(0, .018), 0)
    co = collection_cachee('couronnes', [conifere(20, 30 + i, (.085, .120, .034), .46, .8, .20) for i in range(2)])
    Q = [(x, y, h(x, y)) for x, y, _ in P[4:70]]
    inst(np.array(Q), r.uniform(.9, 1.15, len(Q)), co, .02)
    je = collection_cachee('jeunes', [conifere(3.4, 40 + i, (.080, .125, .040), .03, 1.6, .28) for i in range(2)])
    J = [(-3.7, 24), (3.6, 30), (-5.2, 33), (5.8, 36), (-1.9, 44), (2.6, 48), (-7.5, 40), (8.4, 44)]
    inst(np.array([(x, y, h(x, y)) for x, y in J]), r.uniform(.6, 1.1, len(J)), je, .03)
    b = bruit2(X, Y, .5, 9)
    semer(fougeres('fougeres', (.110, .160, .045)), X, Y, Z, np.clip(b + .4, 0, 2) * (Y < 48), 1500, 1.0, 2.1, 2, .15)
    herbe(X, Y, Z, np.clip(.9 - b, .05, 2), 9000, (.140, .150, .045))
    ciel_degrade([(0, (1.0, .70, .36)), (.12, (.90, .66, .40)), (.40, (.50, .54, .50)), (1, (.26, .38, .50))], .85, soleil=(5, 9, (1.0, .62, .26), 24))
    sun(24, 8, 5.5, (1, .66, .36), .03)
    panneau((-9, -6, 9), (0, 26, 2), 2200, (.80, .90, 1), 9)
    for k in ('humus', 'ecorce*', 'aiguilles*', 'herbe', 'fougeres'):
        brume([k], (.60, .47, .24), 170)
    return None, dict(exposition=-.05)


def rive():
    """Le lac au matin, un ponton, une barque."""
    loin = relief('ponton', 268, 46, (.62, .55, .50), 19000, 6)
    ea = mat('eau', (.030, .070, .085), .045, var=.05)
    N, Lk = ea.node_tree.nodes, ea.node_tree.links
    g, no, bu = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump')
    mp = N.new('ShaderNodeVectorMath')
    mp.operation, mp.inputs[1].default_value = 'MULTIPLY', (.5, 1.6, 1)
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 1.1, 4
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .20, .22
    Lk.new(g.outputs['Position'], mp.inputs[0])
    Lk.new(mp.outputs[0], no.inputs['Vector'])
    Lk.new(no.outputs['Fac'], bu.inputs['Height'])
    Lk.new(bu.outputs[0], N['Principled BSDF'].inputs['Normal'])
    zl = -1.75
    mesh('lac', [(-900, 4, zl), (900, 4, zl), (900, 1100, zl), (-900, 1100, zl)], [(0, 1, 2, 3)], ea, smooth=False)
    bo = mat('bois', (.300, .235, .170), .85, bump=.8, scale=9, var=.35)
    r = np.random.default_rng(3)
    a, b = np.array([3.6, 14.0]), np.array([-.6, 33.0])
    d = norme(b - a)
    t = np.array([-d[1], d[0]])
    cap = math.degrees(math.atan2(d[1], d[0]))
    for i in range(int(np.linalg.norm(b - a) / .26)):
        p = a + d * .26 * i
        boite((*p, zl + .62 + r.normal(0, .008)), (.235, 1.7 + r.normal(0, .03), .06), bo, (0, 0, cap + r.normal(0, .7)))
        if i % 9 == 0:
            for s in (-.82, .82):
                q = p + t * s
                boite((*q, zl + .55), (.17, .17, 1.5), bo, (r.normal(0, 1.5), r.normal(0, 1.5), cap))
    # la barque : une coque, un plat-bord, deux bancs
    co = mat('coque', (.360, .130, .062), .55, var=.2, bump=.3, scale=8)
    c, k = np.array([-3.6, 27.0]), math.radians(24)
    R = np.array([[math.cos(k), -math.sin(k)], [math.sin(k), math.cos(k)]])
    P = np.zeros((40, 25, 3))
    for i, u in enumerate(np.linspace(-1, 1, 40)):
        w = .78 * (1 - abs(u) ** 2.6) ** .7 + .02
        for j, v in enumerate(np.linspace(-1, 1, 25)):
            P[i, j, :2] = c + R @ np.array([u * 2.3, w * math.sin(v * 1.45) / math.sin(1.45)])
            P[i, j, 2] = zl - .16 + .62 * abs(v) ** 2.4 + .26 * abs(u) ** 3
    o = grid('barque', P, co)
    s = o.modifiers.new('ep', 'SOLIDIFY')
    s.thickness = .05
    for u in (-.75, .55):
        boite((*(c + R @ np.array([u, 0])), zl + .26), (.28, 1.25, .05), bo, (0, 0, 24))
    f = lambda X, Y: zl - .5 + .9 * np.clip((np.abs(X + .4) - .155 * Y - .5) / 3, 0, 1.2) + .10 * bruit2(X, Y, .5, 3)
    X, Y, Z, _ = sol(f, mat('berge', (.130, .115, .065), .95, bump=1, scale=6, var=.4), 26, 8, 46, 340, 'berge')
    semer(touffes('joncs', (.185, .180, .060), .9, 2.0, 26, 3, 4, (.04, .26)), X, Y, Z, np.exp(-((Z - zl - .05) / .16) ** 2) * np.clip(bruit2(X, Y, .55, 8) + .5, 0, 2), 900, .7, 1.15, 2)
    herbe(X, Y, Z, (Z > zl + .2) * 1.0, 9000)
    return loin | {'lac'}, dict(vise=-.50)                                 # l'œil plus bas : l'eau remonte au-dessus de l'herbe


def pre():
    """Le pré en fleurs, une barrière, des meules et un vieux tilleul."""
    loin = relief('montee', 96, 260, (.62, .56, .50), 21000, 6)
    f = lambda X, Y: -2.5 + .30 * bruit2(X, Y, .10, 6) + .05 * bruit2(X, Y, .6, 5) + .028 * np.clip(Y - 20, 0, 99)
    X, Y, Z, h = sol(f, mat('pre', (.150, .165, .045), .95, bump=1, scale=5, var=.35), 30, 8, 100)
    herbe(X, Y, Z, np.ones_like(X), 20000, (.190, .200, .050), .20, .55)
    r = np.random.default_rng(6)
    for i, (n, col) in enumerate((('coquelicots', (.72, .070, .030)), ('marguerites', (.86, .84, .78)), ('boutons', (.90, .62, .050)), ('bleuets', (.150, .200, .640)))):
        m = mat(n, col, .6, var=.12)
        V, F = [], []
        for k in range(14):
            c = np.array([*r.normal(0, .42, 2), r.uniform(.38, .72)])
            q = r.uniform(.045, .075)
            j = len(V)
            V += [tuple(c + q * np.array([math.cos(a), math.sin(a), .35 * math.sin(2 * a + k)])) for a in np.linspace(0, 6.28, 7)[:-1]]
            F.append(tuple(range(j, j + 6)))
            V += [tuple(c + q * np.array([math.cos(a), .2, math.sin(a)])) for a in np.linspace(0, 6.28, 7)[:-1]]
            F.append(tuple(range(j + 6, j + 12)))
        w = np.clip(bruit2(X, Y, .22, 20 + i) + .25, 0, 2) ** 1.5 * np.exp(-np.clip(Y - 16, 0, 99) / 22)
        semer(collection_cachee(n, [mesh(n, V, F, m, smooth=False)]), X, Y, Z, w, (1500, 520, 1000, 900)[i], .7, 1.25, 30 + i)
    feuillu(4.6, 46, h(4.6, 46), 10.5, 3)
    bo = mat('bois', (.270, .215, .160), .88, bump=.8, scale=12, var=.35)
    axe = courbe([(-13, 30), (-6, 27.5), (.5, 29.5), (7, 35), (15, 38)], 15)
    for i, (p, q) in enumerate(zip(axe, axe[1:])):
        boite((*p, h(*p) + .62), (.17, .17, 1.5), bo, (r.normal(0, 3), r.normal(0, 3), r.uniform(0, 90)))
        c, d = (p + q) / 2, q - p
        for z in (.62, 1.08):
            boite((*c, h(*c) + z + r.normal(0, .03)), (np.linalg.norm(d) + .2, .07, .15), bo, (0, r.normal(0, 1.5), math.degrees(math.atan2(d[1], d[0]))))
    fo = mat('foin', (.520, .390, .150), .95, bump=1, scale=9, var=.3)
    for i, (x, y, k) in enumerate(((-5.4, 48, 1.0), (-9.0, 60, 1.1), (-2.2, 66, 1.05))):
        P = np.array([[(x + k * q * math.cos(a) * (1 + .05 * math.sin(5 * a + i)), y + k * q * math.sin(a), h(x, y) + k * z) for a in np.linspace(0, 6.283, 40, endpoint=False)]
                      for q, z in ((1.45, -.1), (1.65, .5), (1.60, 1.2), (1.25, 2.0), (.72, 2.7), (.20, 3.15), (.02, 3.25))])
        o = grid('meule', P, fo, close=True)
        s = o.modifiers.new('lisse', 'SUBSURF')
        s.levels = s.render_levels = 2
    sapins([(-13, 78), (-16, 84), (-10, 86), (13, 72), (16, 80), (11, 86), (19, 68)], h, 9)
    return loin, dict(ciel=(28, 66, .27))


def cretes():
    """Au-dessus de la mer de nuages, des pics enneigés."""
    def pic(X, Y):
        r = 1 - np.abs(bruit2(X, Y, .0021, 13, 3)) * .9
        d = 1 - np.abs(bruit2(X, Y, .0065, 5, 5)) * .8
        k = np.exp(-((X + 210) / 330) ** 2 - ((Y - 1500) / 420) ** 2) * 1.0 + np.exp(-((X - 330) / 250) ** 2 - ((Y - 1900) / 400) ** 2) * .92 + np.exp(-((X + 60) / 900) ** 2 - ((Y - 3000) / 500) ** 2) * 1.05
        return -330 + k * (360 + 190 * r + 90 * d)
    X, Y = np.meshgrid(np.linspace(-1500, 1500, 760), np.linspace(700, 3900, 760))
    Z = pic(X, Y)
    m = mat('roc', (.3, .3, .3), .85, var=0, bump=.0)
    gx, gy = np.gradient(Z, X[0, 1] - X[0, 0])[1], np.gradient(Z, Y[1, 0] - Y[0, 0])[0]
    pente = np.hypot(gx, gy) + .20 * bruit2(X, Y, .02, 9)
    n = np.clip((1.15 - pente) / .35, 0, 1) * np.clip((Z + 140) / 90, 0, 1)
    C = np.array([.215, .180, .160]) * (1 + .25 * bruit2(X, Y, .03, 4))[..., None] * (1 - n[..., None]) + np.array([.84, .85, .88]) * n[..., None]
    o = grid('pics', np.dstack([X, Y, Z]), teinter_sommets(m))
    a = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([np.clip(C, 0, 1), np.ones((*X.shape, 1))], 2).astype(np.float32).ravel())
    # les nuages : des bosses douces, très claires
    nu = mat('nuage', (.88, .86, .85), 1, var=0)
    nu.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 0
    X, Y = np.meshgrid(np.linspace(-2600, 2600, 700), np.linspace(120, 7000, 700))
    b = np.abs(bruit2(X, Y, .0046, 21, 5))
    Z = -128 - .012 * np.clip(Y - 1500, 0, 9e3) + 62 * b ** .8 + 26 * bruit2(X, Y, .0016, 22, 2)
    grid('nuages', np.dstack([X, Y, Z]), nu)
    # l'arête où l'on se tient continue devant nous, avec son cairn
    f = lambda X, Y: -2.7 - .85 * np.abs(X - 3.6 - 1.6 * np.sin((Y - 30) * .07)) ** 1.25 * .42 + .35 * bruit2(X, Y, .35, 3) + .12 * bruit2(X, Y, 1.4, 4) + .035 * np.clip(Y - 26, 0, 60)
    X, Y, Z, h = sol(f, mat('arete', (.270, .235, .200), .92, bump=1, scale=3.5, var=.35), 26, 10, 66, 420, 'arete')
    ga = mat('cairn', (.300, .265, .225), .95, bump=1, scale=6, var=.32)
    x, y = 3.7, 30
    z = h(x, y) - .1
    for i, (w, q) in enumerate(((1.7, .52), (1.45, .48), (1.2, .45), (.98, .40), (.76, .36), (.54, .30), (.34, .28))):
        roche((x + .06 * math.sin(i * 2), y, z + q * .42), (w, w * .8, q * 1.25), ga, 40 + i, 5, .12)
        z += q * .84
    herbe(X, Y, Z, np.clip(bruit2(X, Y, .5, 3), 0, 1), 3500, (.200, .180, .070))
    brume(['roc'], (.66, .66, .72), 5200)
    brume(['nuage'], (.80, .74, .72), 9000)
    ciel_degrade([(0, (.95, .74, .56)), (.05, (.80, .72, .68)), (.13, (.42, .58, .80)), (.35, (.16, .34, .68)), (1, (.07, .20, .50))], .95)
    sun(22, -112, 6.6, (1, .74, .50), .02)
    return None, dict(exposition=-.25)


def teinter_sommets(m):
    a = m.node_tree.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'teinte'
    b = m.node_tree.nodes['Principled BSDF']
    for l in list(b.inputs['Base Color'].links):
        m.node_tree.links.remove(l)
    m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def fumee(x, y, z, n=26, vent=(.55, .15), graine=0):
    """un panache clair, qui s'effile"""
    m = bpy.data.materials.new('fumee')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    s, v, c, g, mu = (N.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeVolumePrincipled', 'ShaderNodeTexCoord', 'ShaderNodeVectorMath', 'ShaderNodeMapRange'))
    g.operation = 'LENGTH'
    mu.inputs['From Min'].default_value, mu.inputs['From Max'].default_value, mu.inputs['To Min'].default_value, mu.inputs['To Max'].default_value = 1, .2, 0, .75
    L.new(c.outputs['Object'], g.inputs[0])
    L.new(g.outputs['Value'], mu.inputs['Value'])
    L.new(mu.outputs[0], v.inputs['Density'])
    v.inputs['Color'].default_value = (.86, .84, .82, 1)
    L.new(v.outputs[0], s.inputs['Volume'])
    r = np.random.default_rng(graine)
    for i in range(n):
        t = i / (n - 1)
        q = .22 + .85 * t
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1, location=(x + vent[0] * 6 * t ** 1.5 + r.normal(0, .12 + .3 * t), y + vent[1] * 6 * t + r.normal(0, .1), z + 4.6 * t))
        o = bpy.context.object
        o.scale = (q, q, q * .8)
        o.data.materials.append(m)


def forge():
    """La forge au bord du bief : sa roue, son foyer allumé, sa fumée."""
    loin = relief('montee', 124, 170, (.62, .52, .42), 17000, 6)
    M = matieres_batiment()
    f = lambda X, Y: -2.3 + .07 * bruit2(X, Y, .5, 4) + .02 * bruit2(X, Y, 2, 5) + .03 * np.clip(Y - 30, 0, 99)
    X, Y, Z, h = sol(f, mat('pre', (.125, .110, .055), .95, bump=1, scale=6, var=.4))
    g = h(0, 26)
    groupe(maison, M, 6.0, 4.8, 2.7, 2.4, loc=(1.2, 27.5, g), rot=-24, porte_x=-1.1, fen=(1.35,), neuf=.45, graine=3, cheminee=True, porte_ouverte=True, fen_pignon=((-1, 0, 1.5),))
    groupe(roue_et_auge, M, loc=(-3.7, 27.4, g + .1), rot=-24, ech=1.12)
    k = math.radians(-24)
    p = np.array([1.2, 27.5]) + np.array([math.cos(k) * -1.1 + math.sin(k) * 2.6, math.sin(k) * -1.1 - math.cos(k) * 2.6])
    lampe((*p, g + 1.2), 260, (1, .42, .12), .35, 'foyer')
    lampe((p[0] - .3, p[1] - .8, g + .5), 60, (1, .45, .15), .3, 'foyer')
    fumee(3.0, 28.5, g + 5.7, graine=2)
    fe = mat('fer', (.090, .088, .090), .42, .9, var=.2, bump=.3, scale=20)
    bu = mat('ecorce', (.150, .110, .075), .95, bump=1, scale=8, var=.35)
    x, y = -1.1, 21.5
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.36, depth=.9, location=(x, y, h(x, y) + .35))
    bpy.context.object.data.materials.append(bu)
    boite((x, y, h(x, y) + .92), (.34, .26, .26), fe)                    # l'enclume sur son billot
    boite((x + .03, y, h(x, y) + 1.12), (.95, .32, .18), fe, biseau=.05)
    for i, (a, b, c) in enumerate(((3.9, 22.4, .2), (4.35, 22.5, .2), (4.8, 22.4, .2), (4.12, 22.4, .58), (4.58, 22.5, .58), (4.35, 22.4, .95))):
        bpy.ops.mesh.primitive_cylinder_add(vertices=30, radius=.21, depth=1.6, location=(a, b, h(a, b) + c), rotation=(math.radians(90), 0, math.radians(-14)))
        bpy.context.object.data.materials.append(bu)
    herbe(X, Y, Z, (np.hypot(X - .6, (Y - 25) * .8) > 3.0) * 1.0, 13000)
    sapins([(-8.4, 38), (-6.6, 44), (-11, 46), (8.6, 40), (10.4, 46), (7.2, 50), (-3.4, 54), (12.5, 38)], h, 10)
    return loin, dict(el=19)


def place():
    """La place du village : des façades, le tilleul, la fontaine et ses fanions."""
    loin = relief('montee', 276, 200, (.62, .54, .47), 19000, 6)
    M = matieres_batiment()
    f = lambda X, Y: -2.5 + .03 * bruit2(X, Y, .5, 4) + .02 * np.clip(Y - 40, 0, 99)
    X, Y, Z, h = sol(f, mat('pave', (.330, .285, .225), .92, bump=1, scale=7, var=.30), nom='pave')
    g = -2.5
    for i, (x, y, r_, L, l) in enumerate(((-6.9, 31, 34, 6.0, 4.6), (7.0, 33, -36, 6.2, 4.6), (-3.1, 44, 10, 6.4, 4.8), (4.4, 47, -10, 6.0, 4.8), (-11.5, 45, 25, 6, 4.6), (12.5, 46, -30, 6, 4.6))):
        groupe(maison, M, L, l, 2.9, 2.4, loc=(x, y, g), rot=r_, neuf=.75, graine=11 + i, fen=(1.2,), porte_x=-1.2, fen_pignon=((1 if x < 0 else -1, 0, 1.5),))
    feuillu(.8, 38.5, g, 8.2, 9, (.150, .165, .040), .34)
    pi = mat('pierre', (.400, .360, .300), .9, bump=1, scale=7, var=.25)
    P = lambda prof, x, y: grid('fontaine', np.array([[(x + q * math.cos(a), y + q * math.sin(a), g + z) for a in np.linspace(0, 6.283, 48, endpoint=False)] for q, z in prof]), pi, close=True)
    x, y = -3.7, 27
    P(((1.45, 0), (1.45, .62), (1.55, .66), (1.55, .80), (1.28, .80), (1.25, .30), (0, .30)), x, y)
    P(((.26, .3), (.20, .6), (.17, 1.5), (.30, 1.62), (.74, 1.80), (.78, 1.92), (.60, 1.90), (.10, 1.76), (.09, 2.3), (.02, 2.42)), x, y)
    ea = mat('eau', (.14, .24, .28), .05, var=0)
    for q, z in ((1.27, .68), (.62, 1.89)):
        bpy.ops.mesh.primitive_circle_add(vertices=48, radius=q, fill_type='NGON', location=(x, y, g + z))
        bpy.context.object.data.materials.append(ea)
    # une guirlande de fanions d'une façade à l'autre
    fil = mat('fil', (.20, .16, .12), .9)
    T = [mat(f'fanion{i}', c, .8, var=.08) for i, c in enumerate(((.62, .30, .075), (.13, .26, .27), (.78, .70, .54)))]
    for a, b, fl in ((np.array([-4.8, 29.4, .95]), np.array([5.2, 31.2, 1.15]), 1.0), (np.array([-4.9, 34.0, 1.6]), np.array([5.4, 36.0, 1.7]), .9)):
        pt = lambda t: a + (b - a) * t + np.array([0, 0, -4 * fl * t * (1 - t)])
        tube('fil', [tuple(pt(t)) for t in np.linspace(0, 1, 30)], .018, fil)
        for i in range(22):
            p, q = pt((i + .12) / 22), pt((i + .88) / 22)
            mesh('fanion', [tuple(p), tuple(q), tuple((p + q) / 2 + [0, .05 * (-1) ** i, -.42])], [(0, 1, 2)], T[i % 3], smooth=False)
    return loin, dict(el=26)


def ruines():
    """Une arche encore debout, des colonnes couchées dans l'herbe."""
    loin = relief('montee', 214, 170, (.60, .50, .47), 19000, 6)
    f = lambda X, Y: -2.4 + .16 * bruit2(X, Y, .22, 7) + .03 * bruit2(X, Y, 1.5, 8) + .02 * np.clip(Y - 30, 0, 99)
    X, Y, Z, h = sol(f, mat('lande', (.135, .125, .055), .96, bump=1, scale=6, var=.4), nom='lande')
    st = mat('pierre-taille', (.430, .370, .290), .92, bump=1, scale=4, var=.30)
    r = np.random.default_rng(8)

    def bloc(x, y, z, t, rot=0, jeu=.02):
        boite((x, y, z), t, st, (r.normal(0, .8), r.normal(0, .8), rot + r.normal(0, 1.2)), .05, jeu, r)
    # l'arche : deux piles, un cintre dont il manque un morceau de mur au-dessus
    x0, y0, g = .5, 30, h(.5, 30)
    for s in (-1, 1):
        z = g - .1
        for i in range(7):
            e = r.uniform(.46, .56)
            bloc(x0 + s * 2.15, y0, z + e / 2, (1.15 + r.normal(0, .03), 1.25, e - .015))
            z += e
    zc = g + 3.35
    n = 15
    for i in range(n):
        a = math.pi * (i + .5) / n
        boite((x0 + 2.05 * math.cos(a), y0, zc + 2.05 * math.sin(a)), (.80, 1.2, .43), st, (r.normal(0, .8), -math.degrees(a), 0), .04, .015, r)
    for (x, z, l) in ((-2.75, 4.0, 1.0), (-2.9, 4.6, .9), (-2.6, 5.2, 1.0), (-1.95, 5.75, 1.3), (2.75, 4.0, 1.0), (2.85, 4.6, .8)):
        bloc(x0 + x, y0, g + z, (l, 1.1, .56))
    for x, y, n in ((-5.6, 33, 9), (5.6, 35, 5), (-4.0, 24, 2)):                     # des colonnes à tambours
        z = h(x, y)
        for i in range(n):
            q = .46 - .008 * i
            P = np.array([[(x + k * (1 - .05 * abs(math.sin(9 * a))) * math.cos(a), y + k * (1 - .05 * abs(math.sin(9 * a))) * math.sin(a), z + .01 + dz) for a in np.linspace(0, 6.283, 90, endpoint=False)]
                          for k, dz in ((q - .02, 0), (q, .02), (q, .56), (q - .02, .58), (0, .58))])
            grid('tambour', P, st, close=True)
            z += .59
        if n > 8:
            bloc(x, y, z + .14, (1.15, 1.15, .28))
    for x, y, a in ((3.3, 23.5, 20), (2.2, 24.4, 12), (-1.5, 22.6, -50)):            # les couchés
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.44, depth=1.1, location=(x, y, h(x, y) + .30), rotation=(math.radians(90), 0, math.radians(a + 90)))
        bpy.context.object.data.materials.append(st)
    for i in range(46):
        x, y = r.normal(0, 4.6), r.uniform(21, 38)
        k = r.uniform(.2, .55)
        bloc(x, y, h(x, y) + k * .2, (k * 1.5, k, k * .8), r.uniform(0, 180), .05)
    herbe(X, Y, Z, .4 + np.clip(bruit2(X, Y, .5, 5), 0, 2), 17000, (.180, .165, .055))
    li = collection_cachee('lierre', [conifere(1.0, 90 + i, (.085, .130, .040), .0, 2.2, .5) for i in range(2)])
    P = [(x0 - 2.1 + r.normal(0, .5), y0 - .68, g + r.uniform(1.6, 5.6)) for _ in range(70)] + [(x0 + 2.05 * math.cos(a) - .1, y0 - .66, zc + 2.05 * math.sin(a) + r.normal(0, .2)) for a in r.uniform(1.5, 3.1, 50)]
    inst(np.array(P), r.uniform(.25, .55, len(P)), li, 1.4)
    sapins([(-9.5, 50), (-12, 56), (9.5, 48), (12, 56), (7.4, 60), (-7, 64)], h, 9)
    return loin, dict(el=20)


PAGES = {f.__name__: f for f in (chemin, clairiere, rive, pre, cretes, forge, place, ruines)}

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('noms', nargs='+', choices=list(PAGES))
    p.add_argument('--spp', type=int, default=64)
    p.add_argument('--taille', type=int, default=720)
    p.add_argument('--prefixe', default='p-')
    a = p.parse_args()
    for nom in a.noms:
        vider()
        loin, o = PAGES[nom]()
        if loin is not None:
            sky(*o.get('ciel', (13, 66, .25)))
            soleils(loin, o.get('el', 25), -132, 5.6, MATIN, .02, 5.6, 22, -128)
        l, h = a.taille, round(a.taille * 824 / 640)
        cam((0, 0, 0), (0, 3.6, o.get('vise', -.30)), 44, (l, h))
        c = bpy.context.scene.camera.data
        c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, 3.6, 1.7
        reglages_rendu(l, h, a.spp, transparent=False, rebonds=6)
        if o.get('exposition') is not None:
            bpy.context.scene.view_settings.exposure = o['exposition']
        rendre(travail(f'{a.prefixe}{nom}.png'))
