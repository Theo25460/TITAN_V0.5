"""Les trouvailles du carnet : un objet, un animal, une plante ou une pierre par image, fond transparent, même lumière que le sac de l'Atlas.

usage : trouvailles.py [--essai] nom…       (sans nom : toutes)
Chaque fonction pose son modèle autour de l'origine et rend le rayon de cadrage. Elles doivent se reconnaître à 64 px.
"""
import argparse

from formes import *
from objets import biseau, cercle, disque, laiton, nouveaux, plaque, pose, verre_mince

PI2 = 2 * math.pi


def surface(nom, f, nu, nv, m, close=False, sub=0, ep=0):
    """surface paramétrée f(u, v), u et v de 0 à 1"""
    P = np.array([[f(u, v) for u in np.linspace(0, 1, nu, endpoint=not close)] for v in np.linspace(0, 1, nv)])
    o = grid(nom, P, m, close=close, sub=sub)
    if ep:
        o.modifiers.new('t', 'SOLIDIFY').thickness = ep
    return o


def teinter(m, attribut='teinte'):
    """la matière prend sa couleur dans un attribut de sommet"""
    N, L = m.node_tree.nodes, m.node_tree.links
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = attribut
    b = N['Principled BSDF']
    for l in list(b.inputs['Base Color'].links):
        L.remove(l)
    L.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def couleurs(o, C):
    c = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.c_[np.clip(C, 0, 1), np.ones(len(C))].astype(np.float32).ravel())


def sommets(o):
    V = np.zeros(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', V)
    return V.reshape(-1, 3)


def champ_objet(nom, f, pas, m, couleur=None):
    V, F = f.peau(pas)
    return objet(nom, V, F, m, None if couleur is None else couleur(V, f.normale(V)))


# ------------------------------------------------------------------ pierres
def ammonite():
    """Spirale à côtes fines, ouverture prise dans la vase durcie."""
    m = teinter(mat('fossile', (.3, .2, .12), .34, bump=.30, scale=90, var=0))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .45
    tours, n, nv, k = 4.2, 2600, 36, 1.62                # k : agrandissement par tour
    t = np.linspace(-tours * PI2, 0, n)
    R = .118 * k ** (t / PI2)
    w = R * (1 - 1 / k) * .56                              # demi-largeur d'un tour, un peu recouvrante
    ph = t * 34 / PI2 * PI2
    P, C = np.zeros((n, nv, 3)), np.zeros((n, nv, 3))
    ang = 34 * t
    for j, a in enumerate(np.linspace(0, PI2, nv, endpoint=False)):
        ext = .5 + .5 * math.cos(a)
        cote = np.sin(ang - 1.1 * math.cos(a)) * .5 + .5
        cote = cote ** 1.4
        rel = 1 + .115 * cote * (.30 + .70 * abs(math.sin(a))) - .03
        rad = R - w + w * math.cos(a) * rel
        z = w * .92 * math.sin(a) * rel
        P[:, j] = np.stack([rad * np.cos(t), rad * np.sin(t), z], 1)
        q = cote[:, None]
        b = np.array([.150, .070, .030]) * (1 - q) + np.array([.50, .315, .165]) * q
        C[:, j] = b * (.86 + .22 * np.sin(t * 2.3 + 1)[:, None]) * (1 - .35 * (1 - ext))
    o = grid('spire', P, m, close=True)
    couleurs(o, C.reshape(-1, 3))
    f = Champ()
    c = P[-1].mean(0)
    f.oeuf(c + [0, .002, 0], (w[-1] * .97, .010, w[-1] * .90), k=.004)
    champ_objet('bouche', f, .0020, mat('vase', (.20, .145, .095), .85, bump=.8, scale=90, var=.25))
    f = Champ()
    f.oeuf((R[0] * .2, 0, 0), (R[0] * 1.1, R[0] * 1.1, w[0] * 2.2), k=.004)
    champ_objet('coeur', f, .0010, mat('coeur', (.30, .17, .085), .5, var=.1))
    pose(list(bpy.data.objects), rot=(74, 0, 20), loc=(.010, 0, .004), ech=1.16)
    return .150


def geode():
    """Demi-géode d'améthyste : écorce grise, liseré d'agate, cristaux violets serrés."""
    r = np.random.default_rng(5)
    ec = mat('ecorce', (.135, .120, .105), .92, bump=1, scale=38, var=.30)
    ag = teinter(mat('agate', (.5, .5, .5), .22, var=0))
    ag.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .8

    def rayon(a, k=1.0):
        return .118 * k * (1 + .07 * math.sin(2 * a + .5) + .045 * math.sin(3 * a + 2) + .02 * math.sin(7 * a))
    # coque extérieure : demi-sphère cabossée, tournée vers le bas
    def coque(u, v):
        a, q = u * PI2, v * math.pi / 2
        R = rayon(a)
        g = 1 + .035 * math.sin(5 * a + 3 * q) + .03 * math.sin(9 * a - 6 * q)
        return (R * math.cos(q) * g * math.cos(a), R * math.cos(q) * g * math.sin(a), -.088 * math.sin(q) * g)
    surface('coque', coque, 120, 40, ec, close=True, sub=1)
    # tranche polie : bandes concentriques jusqu'au creux
    n, k = 160, 34
    P, C = np.zeros((k, n, 3)), np.zeros((k, n, 3))
    bandes = np.array([(.30, .25, .20), (.62, .58, .54), (.24, .17, .22), (.70, .66, .66), (.30, .18, .34), (.66, .58, .70), (.20, .09, .27)])
    for i, q in enumerate(np.linspace(1.012, .70, k)):
        for j, a in enumerate(np.linspace(0, PI2, n, endpoint=False)):
            P[i, j] = (rayon(a, q) * math.cos(a), rayon(a, q) * math.sin(a), .0015 * math.sin(3 * a) - .010 * max(0, (.76 - q) / .06) ** 2)
            C[i, j] = bandes[min(6, int((1.012 - q) / .312 * 7 + .25 * math.sin(4 * a)))]
    o = grid('tranche', P, ag, close=True)
    couleurs(o, C.reshape(-1, 3))
    # cuvette et cristaux
    am = bpy.data.materials.new('amethyste')
    am.use_nodes = True
    b = am.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.36, .10, .62, 1)
    b.inputs['Roughness'].default_value = .08
    b.inputs['Transmission Weight'].default_value = .55
    b.inputs['IOR'].default_value = 1.54
    b.inputs['Emission Color'].default_value = (.25, .05, .50, 1)
    b.inputs['Emission Strength'].default_value = .10
    fo = mat('fond', (.10, .030, .17), .5, var=.3)

    def cuve(u, v):
        a, q = u * PI2, v * math.pi / 2
        R = rayon(a, .72)
        return (R * math.cos(q) * math.cos(a), R * math.cos(q) * math.sin(a), -.006 - .062 * math.sin(q))
    surface('cuve', cuve, 90, 24, fo, close=True)
    for i in range(330):
        a, q = r.uniform(0, PI2), math.asin(r.uniform(.02, 1))
        c = np.array(cuve(a / PI2, q / (math.pi / 2)))
        d = norme(np.array([0, 0, .030]) - c + r.normal(0, .012, 3))
        w, h = r.uniform(.0050, .0105), r.uniform(.012, .026)
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=w, radius2=w * .92, depth=h, location=tuple(c + d * h * .30))
        o = bpy.context.object
        o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
        o.rotation_euler.rotate_axis('Z', r.uniform(0, 1))
        o.data.materials.append(am)
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=w * .92, radius2=w * .10, depth=w * 1.15, location=tuple(c + d * (h * .80 + w * .575)))
        p = bpy.context.object
        p.rotation_euler = o.rotation_euler
        p.data.materials.append(am)
    pose(list(bpy.data.objects), rot=(52, 0, 14), loc=(0, 0, .012), ech=1.08)
    return .152


def ambre():
    """Goutte d'ambre, un moucheron pris dedans.

    Un seul corps : la lumière intérieure et le moucheron sont peints dans la masse, le vernis passe devant.
    """
    f = Champ()
    f.oeuf((0, 0, -.018), (.086, .052, .082), k=.05)
    f.cone((0, 0, .020), (.014, 0, .098), .052, .010, k=.05)
    f.oeuf((-.040, .010, -.040), (.040, .034, .036), k=.03)
    m = teinter(mat('ambre', (.9, .4, .05), .45, var=0))
    b = m.node_tree.nodes['Principled BSDF']
    a = [x for x in m.node_tree.nodes if x.type == 'ATTRIBUTE'][0]
    m.node_tree.links.new(a.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = .42
    b.inputs['Coat Weight'].default_value = 1
    b.inputs['Coat Roughness'].default_value = .13

    def trait(x, z, p, q, r, r2=None):
        """Trait doux de p à q, épaisseur r puis r2."""
        p, q = np.array(p), np.array(q)
        d = q - p
        t = np.clip(((x - p[0]) * d[0] + (z - p[1]) * d[1]) / (d @ d), 0, 1)
        e = np.hypot(x - p[0] - t * d[0], z - p[1] - t * d[1]) - (r + ((r if r2 is None else r2) - r) * t)
        return np.clip(.5 - e / .0016, 0, 1)

    def miel(V, Nn):
        x, y, z = V.T
        h = np.clip((z + .10) / .19, 0, 1)[:, None]
        face = np.abs(Nn[:, 1])[:, None]
        n = (.5 + .5 * bruit(V * [1, .3, 1.6], 46, 3))[:, None]
        c = np.array([.34, .060, .002]) * (1 - h) + np.array([.62, .170, .006]) * h
        c = c * (.22 + .78 * face ** 1.4) * (.72 + .5 * n)
        c = c + np.exp(-((x - .026) ** 2 + (z + .034) ** 2) / .0016)[:, None] * np.array([.52, .27, .030]) * face
        # le moucheron, incliné, vu de dos
        an = math.radians(-24)
        X, Z = (x - .000) * math.cos(an) + (z + .016) * math.sin(an), -(x - .000) * math.sin(an) + (z + .016) * math.cos(an)
        X, Z = X / 1.18, Z / 1.18
        devant = np.clip((-y - .010) / .010, 0, 1)
        aile, noir, nerv = (np.zeros(len(V)) for _ in range(3))
        for s in (1, -1):
            for ang, lo, la in ((-52, .040, .0105), (-24, .032, .0085)):
                t = math.radians(ang)
                u, w = np.array([s * math.cos(t), math.sin(t)]), np.array([-s * math.sin(t), math.cos(t)])
                p, q = X * u[0] + (Z - .010) * u[1], X * w[0] + (Z - .010) * w[1]
                e = np.hypot((p - lo * .56) / (lo * .5), q / la)
                aile = np.maximum(aile, np.clip((1.04 - e) / .10, 0, 1))
                nerv = np.maximum(nerv, np.exp(-((e - .97) / .07) ** 2) + np.exp(-(q / .0007) ** 2) * (e < .95))
            for x1, z1, x2, z2 in ((.015, .024, .022, .036), (.019, .006, .034, .010), (.014, -.008, .026, -.026)):
                noir = np.maximum(noir, np.maximum(trait(X, Z, (s * .004, .010), (s * x1, z1), .0009), trait(X, Z, (s * x1, z1), (s * x2, z2), .0009, .0005)))
            noir = np.maximum(noir, trait(X, Z, (s * .002, .026), (s * .009, .043), .0007, .0004))
        for p, q, r, r2 in (((0, .004), (0, -.024), .0062, .0024), ((0, .013), (0, .008), .0074, .0066), ((0, .0235), (0, .0235), .0052, .0052)):
            q = (q[0], q[1] - 1e-5)
            noir = np.maximum(noir, trait(X, Z, p, q, r, r2))
        aile, noir, nerv = (v[:, None] * devant[:, None] for v in (aile, noir, np.clip(nerv, 0, 1)))
        c = c * (1 - .42 * aile) + np.array([1.0, .66, .26]) * .42 * aile
        c = c * (1 - .55 * nerv) + np.array([.22, .07, .010]) * .55 * nerv
        c = c * (1 - .95 * noir) + np.array([.035, .012, .004]) * .95 * noir
        # quelques bulles
        r = np.random.default_rng(4)
        for _ in range(16):
            u, w, d = r.uniform(-.055, .060), r.uniform(-.080, .030), r.uniform(.0014, .0034)
            e = np.hypot(x - u, z - w) / d
            c = c + (np.exp(-((e - .9) / .22) ** 2) * .30 + np.exp(-((x - u + d * .3) ** 2 + (z - w - d * .3) ** 2) / (d * .35) ** 2) * .6)[:, None] * np.array([.8, .5, .18]) * devant[:, None]
        return np.clip(c, 0, 1)
    champ_objet('ambre', f, .0011, m, miel)
    pose([o for o in bpy.data.objects], rot=(0, -14, 12), loc=(.004, 0, -.012), ech=1.05)
    return .135


# ------------------------------------------------------------------ objets anciens
def fer():
    """Fer à cheval usé, quatre clous restés en place."""
    m = mat('fer', (.150, .118, .098), .50, 1, bump=.9, scale=34, var=.40)
    ro = mat('rouille', (.215, .085, .030), .82, .35, bump=.8, scale=40, var=.40)
    T = np.linspace(math.radians(-50), math.radians(230), 90)
    def ligne(k):
        return [((.080 + .036 * k) * math.cos(t) * (1 - .10 * max(0, -math.sin(t))), (.088 + .036 * k) * math.sin(t) * (1.06 if math.sin(t) > 0 else 1.02)) for t in T]
    ext, inn = ligne(.62), ligne(-.62)
    trous = []
    for i, k in enumerate((.17, .25, .33, .41, .59, .67, .75, .83)):
        j = int(k * 89)
        a, b = np.array(ligne(.10)[j]), np.array(ligne(.10)[j + 1])
        u = norme(b - a)
        v = np.array([-u[1], u[0]])
        trous.append([tuple(a + u * x * .0066 + v * y * .0044) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
        if i in (0, 2, 5, 7):
            c = nouveaux(lambda: bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=.0060, radius2=.0082, depth=.016, location=(*a, .0100)))[0]
            c.rotation_euler.z = math.atan2(u[1], u[0]) + math.pi / 4
            c.data.materials.append(ro)
            biseau(c, .0012)
    o = plaque(ext + inn[::-1], .0190, m, trous, l=.0040)
    # rainure où se logent les clous
    no = mat('creux', (.022, .016, .012), .9, var=.2)
    for s in (slice(12, 40), slice(50, 78)):
        tube('rainure', [(*p, .0122) for p in ligne(.10)[s]], .0032, no)
    pose(list(bpy.data.objects), rot=(80, 0, -16), loc=(0, 0, .000), ech=1.05)
    return .150


def ballon():
    """Vieux ballon de cuir à panneaux, lacé."""
    cu = teinter(mat('cuir', (.3, .15, .06), .46, bump=.55, scale=70, var=0))
    fil = mat('lacet', (.62, .50, .34), .85, bump=.5, scale=200, var=.12)
    R = .118
    n = 220
    V = []
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
    o = bpy.context.object
    P = sommets(o)
    # 18 panneaux : trois bandes par face de cube
    a = np.abs(P)
    ax = a.argmax(1)
    u = np.where(ax == 0, P[:, 1], np.where(ax == 1, P[:, 2], P[:, 0]))
    w = np.where(ax == 0, P[:, 2], np.where(ax == 1, P[:, 0], P[:, 1]))
    m_ = a.max(1)
    u, w = u / m_, w / m_
    d = np.minimum(1 - np.abs(u), 1 - np.abs(w)) * .62                # bord de la face
    d = np.minimum(d, np.abs(np.abs(u) - .36) * .75)                   # bandes
    creux = np.exp(-(d / .020) ** 2)
    bombe = np.clip(d / .22, 0, 1) ** .5 * .022
    r = R * (1 + bombe - .034 * creux) * (1 + .010 * bruit(P, 3, 1))
    o.data.vertices.foreach_set('co', (P * r[:, None]).astype(np.float32).ravel())
    o.data.update()
    o.data.shade_smooth()
    pan = (ax * 3 + np.where(u < -.36, 0, np.where(u > .36, 2, 1)) + 9 * (P[np.arange(len(P)), ax] > 0)).astype(int)
    t = np.random.default_rng(3).uniform(.78, 1.22, 40)[pan]
    us = .5 + .5 * bruit(P, 9, 4)
    C = (np.array([.300, .125, .042]) * t[:, None]) * (1 - .45 * us[:, None]) + np.array([.42, .225, .100]) * (.32 * us[:, None])
    C = C * (1 - .78 * creux[:, None])
    couleurs(o, C)
    o.data.materials.append(cu)
    # coutures de part et d'autre des bandes, puis le lacet sur la face avant (-Y)
    k = R * 1.024
    def sur(x, z, h=0.0):
        p = norme(np.array([x, -1.0, z]))
        return tuple(p * (k + h))
    no = mat('fente', (.020, .012, .008), .9, var=0)
    tube('fente', [sur(x, .02 + .004 * math.sin(20 * x), -.0030) for x in np.linspace(-.27, .27, 14)], .0042, no)
    for i in range(6):
        x = -.22 + i * .088
        tube('lacet', [sur(x - .012, -.075, -.002), sur(x - .004, -.03, .0045), sur(x + .004, .06, .0045), sur(x + .012, .115, -.002)], .0036, fil)
    for s in (1, -1):
        tube('bout', [sur(s * .22, .02, .004), sur(s * .275, .03, .010), sur(s * .33, -.03, .006), sur(s * .345, -.11, .0035)], .0032, fil)
    pose(list(bpy.data.objects), rot=(10, 8, 22), ech=1.0)
    return .150


def bouteille():
    """Bouteille à la mer : verre vert, lettre roulée, bouchon, bout de filet."""
    ve = bpy.data.materials.new('verre')
    ve.use_nodes = True
    N, L = ve.node_tree.nodes, ve.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [x for x in N if x.type == 'OUTPUT_MATERIAL'][0]
    tr, gl, lw, mx, cr = (N.new('ShaderNode' + k) for k in ('BsdfTransparent', 'BsdfGlossy', 'LayerWeight', 'MixShader', 'ValToRGB'))
    lw.inputs['Blend'].default_value = .38
    e = cr.color_ramp.elements
    e[0].color, e[1].color = (.66, .88, .74, 1), (.03, .16, .095, 1)
    e[0].position, e[1].position = .15, .95
    gl.inputs['Roughness'].default_value = .05
    fr = N.new('ShaderNodeFresnel')
    fr.inputs['IOR'].default_value = 1.5
    L.new(lw.outputs['Facing'], cr.inputs[0])
    L.new(cr.outputs[0], tr.inputs[0])
    L.new(fr.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1])
    L.new(gl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    pa = mat('papier', (.70, .54, .33), .85, bump=.4, scale=120, var=.14)
    li = mat('liege', (.34, .20, .10), .9, bump=.8, scale=110, var=.25)
    ch = mat('chanvre', (.42, .30, .16), .92, sheen=.3, bump=.8, scale=170, var=.22)

    def corps():
        lathe([(.001, -.130), (.030, -.131), (.046, -.128), (.050, -.118), (.050, .020), (.047, .042), (.036, .062), (.0215, .078), (.0175, .092), (.0170, .128), (.0205, .130), (.0215, .136), (.0205, .142), (.0160, .143)], ve, sub=1)
        lathe([(.001, .152), (.0155, .152), (.0165, .149), (.0160, .118), (.001, .117)], li, sub=1)
        # la lettre roulée et son lien
        def rouleau(u, v):
            a = u * PI2 * 2.3
            r = .0150 + .0032 * u * 2.3
            return (r * math.cos(a), r * math.sin(a), -.100 + .150 * v + .004 * u)
        surface('lettre', rouleau, 150, 12, pa, ep=.0007)
        rope([(.0235 * math.cos(t), .0235 * math.sin(t), -.026 + .001 * math.sin(3 * t)) for t in np.linspace(0, PI2, 60)], .0018, ch)
        for k in range(3):
            rope([(.0205 * math.cos(t), .0205 * math.sin(t), .094 + .0062 * (k + t / PI2)) for t in np.linspace(0, PI2, 60)], .0031, ch)
        rope(smooth([(.020, -.004, .102), (.034, -.012, .098), (.046, -.016, .074), (.056, -.014, .040), (.054, -.030, .006)], 60), .0027, ch)
    pose(nouveaux(corps), rot=(6, 32, -8), loc=(-.004, 0, -.006), ech=1.04)
    return .155


# ------------------------------------------------------------------ plantes
def tige(pts, r, m):
    return tube('tige', smooth(pts, 40).tolist(), r, m)


def edelweiss():
    """Étoile de feutre blanc, petits capitules jaunes au cœur, tige laineuse."""
    r = np.random.default_rng(6)
    fe = mat('feutre', (.70, .70, .62), .95, sheen=.5, var=.06)
    ve = mat('vert', (.170, .215, .105), .85, sheen=.4, var=.18)
    po = matiere_poil('duvet', .5, .6, .8)
    PP, NN, GG = [], [], []

    def feuille(base, a, lon, lar, leve, m, graine, courbe=.35, tor=0):
        """feuille lancéolée : part de base dans la direction a (radians), relevée de leve"""
        d = np.array([math.cos(a), math.sin(a), 0])
        c = np.array([-math.sin(a), math.cos(a), 0])
        q = np.random.default_rng(graine)
        k, g = q.uniform(-.10, .10), q.uniform(-.004, .004)

        def f(u, v):
            w = lar * math.sin(math.pi * min(1, v * .93 + .07)) ** .72 * (1 - .30 * v)
            s = (u - .5) * 2
            h = leve * lon * v - courbe * lon * v * v + .16 * w * (1 - s * s) * -1 + g * math.sin(6 * v + s)
            return tuple(np.array(base) + d * lon * v + c * (s * w + k * lon * v * v) + np.array([0, 0, h]))
        o = surface('feuille', f, 11, 26, m, sub=1, ep=.0014)
        V, F = sommets(o), [tuple(p.vertices) for p in o.data.polygons]
        n = 1500
        P, N = semis(V, F, n, q)
        N = N * np.sign(N[:, 2:3] + 1e-6)
        PP.append(P); NN.append(N); GG.append(np.tile(d, (n, 1)))
    n = 7
    for i in range(n):
        feuille((0, 0, .001), i / n * PI2 + r.normal(0, .07), r.uniform(.088, .108), .0165, .10, fe, 10 + i, .16)
    for i in range(6):
        feuille((0, 0, .006), (i + .5) / 6 * PI2 + r.normal(0, .1), r.uniform(.054, .070), .0135, .22, fe, 30 + i, .20)
    P, N, G = map(np.concatenate, (PP, NN, GG))
    poser_poil('duvet', P, N, G, np.full(len(P), .0062), np.tile([.86, .85, .78], (len(P), 1)) * r.uniform(.88, 1.05, (len(P), 1)), po, r, couche=.45, rayon=.00022, k=5, meche=.35, taille=.004, fouillis=.45, tombe=0, courbe=.3)
    ja = mat('jaune', (.62, .46, .085), .8, bump=1, scale=500, var=.25)
    cr = mat('creme', (.62, .56, .36), .85, bump=1, scale=400, var=.15)
    for x, y, q in [(0, 0, .0175)] + [(.029 * math.cos(a), .029 * math.sin(a), .0125) for a in np.linspace(0, PI2, 6, endpoint=False) + .3]:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=q, location=(x, y, .012), segments=32, ring_count=16)
        o = bpy.context.object
        o.scale.z = .72
        o.data.materials.append(cr)
        o.data.shade_smooth()
        for i in range(int(56 * (q / .0175) ** 2)):
            b, t = r.uniform(0, PI2), math.sqrt(r.random()) * .92
            p = np.array([x + q * t * math.cos(b), y + q * t * math.sin(b), .012 + q * .72 * math.sqrt(1 - t * t)])
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.00165, location=tuple(p), segments=8, ring_count=6)
            bpy.context.object.data.materials.append(ja if t < .72 else cr)
    fleur = list(bpy.data.objects)
    F_ = pose(fleur, rot=(50, 0, 10), loc=(0, -.006, .040))
    tige([(0, .010, .030), (.004, .020, -.030), (-.003, .016, -.070), (.002, .012, -.104)], .0052, ve)
    PP, NN, GG = [], [], []
    for z, a, l, s in ((-.045, 3.35, .076, 1), (-.075, -.25, .086, 1), (-.094, 3.7, .062, 1)):
        feuille((0, .015, z), a, l, .0105, .75, ve, 60 + int(l * 1e3), .35)
    P, N, G = map(np.concatenate, (PP, NN, GG))
    poser_poil('duvet2', P, N, G, np.full(len(P), .0045), np.tile([.50, .54, .42], (len(P), 1)), po, r, couche=.5, rayon=.00018, k=4, meche=.3, taille=.004, fouillis=.4, tombe=0)
    pose([o for o in bpy.data.objects if o.parent is None], ech=1.22, loc=(0, 0, .002))
    return .150


def cepe():
    """Cèpe de Bordeaux : chapeau brun bombé, pied ventru, une touffe de mousse."""
    r = np.random.default_rng(3)
    ch = teinter(mat('chapeau', (.2, .1, .05), .62, bump=.40, scale=46, var=0))
    ch.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .10
    ch.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .35
    f = Champ()
    f.oeuf((0, 0, .040), (.112, .106, .052), k=.02)
    f.oeuf((.020, -.008, .052), (.080, .080, .050), k=.03)
    f.oeuf((-.050, -.030, .044), (.050, .050, .040), k=.03)
    f.oeuf((0, 0, -.030), (.100, .096, .052), k=.014, creux=True)

    def brun(V, N):
        h = np.clip((V[:, 2] - .020) / .080, 0, 1)[:, None]
        n = (.5 + .5 * bruit(V, 38, 5))[:, None]
        c = np.array([.300, .140, .055]) * (1 - h) + np.array([.150, .058, .022]) * h
        c = c * (.82 + .34 * n)
        bord = np.exp(-((V[:, 2] - .016) / .007) ** 2)[:, None]
        c = c * (1 - .6 * bord) + np.array([.52, .36, .19]) * .6 * bord
        dessous = np.clip((-N[:, 2] - .15) / .3, 0, 1)[:, None]
        return c * (1 - dessous) + np.array([.50, .44, .235]) * dessous
    champ_objet('chapeau', f, .0024, ch, brun)
    pi = teinter(mat('pied', (.6, .5, .35), .72, bump=.35, scale=90, var=0))
    f = Champ()
    f.cone((0, 0, .030), (0, .002, -.040), .034, .046, k=.02)
    f.oeuf((0, .002, -.066), (.058, .056, .050), k=.03)

    def reseau(V, N):
        a = np.arctan2(V[:, 1], V[:, 0])
        g = np.abs(np.sin(a * 11 + V[:, 2] * 120)) * np.abs(np.sin(a * 11 - V[:, 2] * 120))
        g = np.clip(1 - g * 3.2, 0, 1)[:, None] * np.clip((V[:, 2] + .070) / .06, .15, 1)[:, None]
        b = np.array([.56, .43, .275]) * (1 - .30 * np.clip((-.050 - V[:, 2]) / .05, 0, 1))[:, None]
        return b * (1 - .10 * bruit(V, 60, 2))[:, None] * (1 - g * .30) + np.array([.74, .64, .46]) * g * .30
    champ_objet('pied', f, .0022, pi, reseau)
    mousse(r, (0, 0, -.108), .092)
    pose(list(bpy.data.objects), rot=(0, 7, 0), loc=(0, 0, .012), ech=1.12)
    return .150


def mousse(r, c, rayon, n=9000, haut=.010):
    """une galette de mousse où posent les plantes et les bêtes"""
    f = Champ()
    c = np.array(c, float)
    f.oeuf(c, (rayon, rayon * .8, .017), k=.01)
    for i in range(6):
        a = i * 1.05
        f.oeuf(c + [rayon * .66 * math.cos(a), rayon * .50 * math.sin(a), .001], (rayon * .36, rayon * .30, .015), k=.02)
    t = mat('humus', (.045, .042, .018), .95, bump=1, scale=60, var=.4)
    V, F = f.peau(.004)
    objet('motte', V, F, t)
    P, N = semis(V, F, n * 2, r)
    N = f.normale(P)
    k = N[:, 2] > -.25
    P, N = P[k], N[k]
    b = (.5 + .5 * bruit(P, 70, 8))[:, None]
    C = np.array([.075, .105, .018]) * (1 - b) + np.array([.170, .200, .036]) * b
    poser_poil('mousse', P, N, r.normal(0, 1, P.shape), np.full(len(P), haut), C * r.uniform(.7, 1.3, (len(P), 1)), matiere_poil('mousse', .6, .6, .4), r, couche=.35, rayon=.00055, k=4, meche=.5, taille=.006, fouillis=.35, tombe=.1)


def nenuphar():
    """Nénuphar rosé ouvert sur sa feuille ronde."""
    r = np.random.default_rng(9)
    pe = teinter(mat('petale', (.9, .7, .75), .42, var=0, sss=.12))
    b = pe.node_tree.nodes['Principled BSDF']
    b.inputs['Sheen Weight'].default_value = .25
    ve = teinter(mat('feuille', (.1, .2, .05), .30, var=0))
    ve.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .35

    # la feuille, fendue
    n, k = 200, 26
    A = np.linspace(math.radians(-62), math.radians(284), n)
    P, C = np.zeros((k, n, 3)), np.zeros((k, n, 3))
    for i, q in enumerate(np.linspace(.02, 1, k)):
        for j, a in enumerate(A):
            R = .148 * q * (1 + .014 * math.sin(9 * a))
            P[i, j] = (R * math.cos(a), R * math.sin(a), -.052 + .010 * q ** 5 + .0022 * math.sin(7 * a) * q * q)
            v = abs(math.sin((a + .3) * 9.5)) ** .35
            C[i, j] = np.array([.050, .135, .030]) * (.72 + .38 * v) * (1 - .10 * q) + np.array([.10, .015, .008]) * max(0, q - .90) * 5
    o = grid('feuille', P, ve, sub=1)
    couleurs(o, C.reshape(-1, 3))
    o.modifiers.new('t', 'SOLIDIFY').thickness = .0022

    def petale(a, lon, lar, leve, graine, rose):
        q = np.random.default_rng(graine)
        d, c = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
        nu, nv = 13, 24
        X, K = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 3))
        for i, v in enumerate(np.linspace(0, 1, nv)):
            w = lar * (math.sin(math.pi * min(1, .10 + .86 * v)) ** .65) * (1 if v < .55 else 1 - ((v - .55) / .45) ** 2.4 * .93)
            t = leve * (1 - .18 * v)                      # angle d'ouverture, le pétale se redresse
            for j, s in enumerate(np.linspace(-1, 1, nu)):
                creux = .42 * w * s * s
                p = d * (lon * v * math.cos(t) - creux * math.sin(t)) + np.array([0, 0, lon * v * math.sin(t) + creux * math.cos(t) - .10 * lon * v * v * (1 - math.sin(t))]) + c * s * w
                X[i, j] = p + [0, 0, -.034]
                g = (.30 + .70 * v ** 1.6) * rose * (1 + .12 * math.sin(16 * s))
                K[i, j] = np.array([.90, .82, .80]) * (1 - g) + np.array([.80, .30, .42]) * g
        o = grid('petale', X, pe, sub=1)
        couleurs(o, K.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0009
    for rang, (nb, lon, lar, leve, rose) in enumerate(((8, .104, .0230, .22, .78), (8, .098, .0215, .55, .60), (7, .086, .0185, .90, .45), (6, .070, .0150, 1.17, .30))):
        for i in range(nb):
            petale((i + .5 * (rang % 2)) / nb * PI2 + r.normal(0, .04) + rang * .13, lon * r.uniform(.95, 1.04), lar, leve + r.normal(0, .03), rang * 10 + i, rose)
    ja = mat('etamine', (.86, .52, .055), .5, var=.12, emit=((.8, .42, .03), .12))
    for i in range(90):
        a, t = r.uniform(0, PI2), r.uniform(.25, 1)
        b0 = np.array([.010 * math.cos(a) * t, .010 * math.sin(a) * t, -.028])
        d = norme(np.array([math.cos(a) * t * .75, math.sin(a) * t * .75, 1.0]))
        h = r.uniform(.028, .040)
        tube('etamine', [tuple(b0), tuple(b0 + d * h * .6), tuple(b0 + d * h + [0, 0, .003])], .00125, ja)
    pose(list(bpy.data.objects), rot=(14, 0, 8), loc=(0, 0, .010), ech=1.03)
    return .160


# ------------------------------------------------------------------ animaux
def salamandre():
    """Salamandre tachetée : peau noire luisante, taches jaunes, corps en S."""
    pe = teinter(mat('peau', (.02, .02, .02), .26, bump=.25, scale=210, var=0))
    b = pe.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = .7
    b.inputs['Coat Roughness'].default_value = .12
    ax = smooth([(-.088, -.070, .024), (-.064, -.058, .024), (-.030, -.030, .023), (.012, -.012, .024), (.046, .012, .022), (.070, .046, .016), (.060, .084, .010), (.020, .104, .007), (-.034, .096, .005), (-.072, .070, .004)], 46)
    ra = np.interp(np.linspace(0, 1, 46), [0, .05, .11, .17, .30, .42, .50, .60, .80, 1], [.0135, .0185, .0190, .0150, .0205, .0200, .0165, .0125, .0080, .0024])
    f = Champ()
    for i in range(45):
        f.cone(ax[i], ax[i + 1], ra[i], ra[i + 1], k=.010)
    t = norme(np.gradient(ax, axis=0))
    c = np.stack([-t[:, 1], t[:, 0], np.zeros(46)], 1)
    # museau large, glandes derrière les yeux
    f.oeuf(ax[0] + t[0] * -.004 + [0, 0, -.002], (.0165, .0165, .0095), k=.010)
    yeux = []
    for s in (1, -1):
        f.oeuf(ax[6] + c[6] * s * .0135 + [0, 0, .006], (.0080, .0080, .0070), k=.006)
        y = ax[2] + c[2] * s * .0125 + np.array([0, 0, .0125])
        f.oeuf(y, (.0066, .0066, .0060), k=.004)
        yeux.append((y + c[2] * s * .0024 + [0, 0, .0022], s))
    orteils = mat('doigt', (.018, .016, .015), .3, var=.1)
    for i, av in ((11, 1), (23, -1)):
        for s in (1, -1):
            e = ax[i] + c[i] * s * ra[i] * .75 + [0, 0, -.006]
            g = e + c[i] * s * .026 - t[i] * .010 * av + [0, 0, .004]
            m_ = g + c[i] * s * .012 - t[i] * .016 * av * (1 if s > 0 else .5)
            m_[2] = .0045
            f.cone(e, g, .0080, .0062, k=.007).cone(g, m_, .0060, .0046, k=.004)
            for k in range(4):
                a = (k - 1.5) * .42
                d = norme(c[i] * s * .5 - t[i] * av * .8)
                d = np.array([d[0] * math.cos(a) - d[1] * math.sin(a), d[0] * math.sin(a) + d[1] * math.cos(a), 0])
                f.cone(m_, m_ + d * .0125 + [0, 0, -.0022], .0036, .0019, k=.0028)

    def taches(V, N):
        d = np.linalg.norm(V[:, None] - ax[None, ::2], axis=2).argmin(1) * 2
        lat = ((V - ax[d]) * c[d]).sum(1) / ra[d]
        n = bruit(V, 105, 12) * .55 + bruit(V, 210, 4) * .22
        rang = np.exp(-((np.abs(lat) - .55) / .34) ** 2)            # deux rangées sur le dos
        k = np.clip((n + rang * .62 - .46) / .045, 0, 1) * np.clip((N[:, 2] + .15) / .2, 0, 1)
        for y, s in yeux:                                            # au-dessus de chaque œil et sur les glandes : toujours jaune
            k = np.maximum(k, np.clip((.0072 - np.linalg.norm(V - y - [0, 0, .003], axis=1)) / .0012, 0, 1))
        for s in (1, -1):
            k = np.maximum(k, np.clip((.0098 - np.linalg.norm(V - ax[6] - c[6] * s * .012 - [0, 0, .010], axis=1)) / .0015, 0, 1))
        k = k[:, None]
        return np.array([.0095, .0085, .0085]) * (1 - k) + np.array([.83, .46, .012]) * k
    champ_objet('peau', f, .0013, pe, taches)
    no = mat('oeil', (.004, .004, .004), .04, var=0)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    for y, s in yeux:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0054, location=tuple(y), segments=32, ring_count=16)
        bpy.context.object.data.materials.append(no)
        bpy.context.object.data.shade_smooth()
    pose(list(bpy.data.objects), rot=(38, 0, 16), loc=(.006, 0, -.006), ech=1.30)
    return .150


def rougegorge():
    """Rouge-gorge : boule de plumes, gorge orangée, œil noir, posé sur une branche."""
    r = np.random.default_rng(8)
    T = dict(dos=(.150, .098, .046), gorge=(.72, .185, .022), gris=(.255, .265, .270), ventre=(.76, .72, .64), aile=(.115, .070, .034))
    pl = matiere_poil('plume', .5, .6, .62)
    f = Champ()
    f.oeuf((0, .006, 0), (.0430, .0520, .0440), k=.02, poil=.016, teinte='ventre', sens=(0, .8, -.5), rot=Matrix.Rotation(-.55, 3, 'X'))
    f.oeuf((0, .022, .012), (.0390, .0500, .0360), k=.02, poil=.014, teinte='dos', sens=(0, .85, -.5), rot=Matrix.Rotation(-.62, 3, 'X'))
    f.oeuf((0, -.024, .046), (.0300, .0320, .0300), k=.026, poil=.0085, teinte='dos', sens=(0, 1, .05))
    f.oeuf((0, -.026, .012), (.0330, .0290, .0330), k=.026, poil=.013, teinte='gorge', sens=(0, .1, -1))
    f.paire('oeuf', (.0355, .020, .004), (.0110, .0440, .0230), k=.008, poil=.014, teinte='aile', sens=(0, .86, -.5), rot=Matrix.Rotation(-.58, 3, 'X'))
    V, F = f.peau(.0022)
    bec = np.array([0, -.0560, .0440])

    def robe(P, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 150, 3) * .0035
        # la bavette orangée couvre la face, le front et la poitrine
        d = np.maximum(np.linalg.norm((P - [0, -.050, .034]) / [1.0, 1.0, 1.15], axis=1) - .0300, -1)
        d2 = np.linalg.norm((P - [0, -.050, .004]) / [1.12, 1, 1.20], axis=1) - .0335
        k = np.clip((n - np.minimum(d, d2)) / .0035 + .5, 0, 1)[:, None]
        g = np.clip(1 - np.abs(np.minimum(d, d2) - .0045 - n) / .0055, 0, 1)[:, None] * (1 - k) * .75        # liseré gris
        C = C * (1 - g) + np.array(T['gris']) * g
        return C * (1 - k) + np.array(T['gorge']) * k
    G, L, C = f.guide(V, T, .004)
    objet('corps', V, F, matiere_peau(), robe(V, C) * .4)
    P, N = semis(V, F, 150000, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .004)
    C = robe(P, C) * (1 + r.normal(0, .12, (len(P), 1)))
    yx = [np.array([s * .0232, -.0402, .0500]) for s in (1, -1)]
    g = np.ones(len(P), bool)
    for y in yx:
        e = np.linalg.norm(P - y, axis=1)
        g &= e > .0056
        L = L * np.clip((e - .004) / .012, .25, 1)
    e = np.linalg.norm(P - bec, axis=1)
    L = L * np.clip(e / .022, .22, 1)
    poser_poil('plumes', P[g], N[g], G[g], L[g], C[g], pl, r, couche=.80, rayon=.00026, k=5, meche=.55, taille=.0050, fouillis=.10, tombe=.05, courbe=.22)
    # rémiges et queue : de vraies plumes plates
    pm = teinter(mat('remige', (.1, .06, .03), .6, sheen=.2, var=0))

    def plume(a, d, n_, lon, lar, clair=.0):
        a, d = np.array(a, float), norme(np.array(d, float))
        n_ = norme(np.array(n_, float) - d * (np.array(n_, float) @ d))
        c = np.cross(d, n_)
        X, K = np.zeros((22, 9, 3)), np.zeros((22, 9, 3))
        for i, v in enumerate(np.linspace(0, 1, 22)):
            w = lar * (1 - max(0, (v - .72) / .28) ** 2.2 * .92) * min(1, .45 + 2 * v)
            for j, s in enumerate(np.linspace(-1, 1, 9)):
                X[i, j] = a + d * lon * v + c * s * w - n_ * (.35 * w * s * s + .06 * lon * v * v)
                K[i, j] = np.array(T['aile']) * (1.25 - .45 * abs(s)) * (.80 if abs(s) < .12 else 1) + clair * np.array([.25, .16, .07]) * (abs(s) > .8)
        o = grid('plume', X, pm)
        couleurs(o, K.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0006
    for s in (1, -1):
        for i in range(8):
            plume((s * (.0435 - .0010 * i), .016 + .0030 * i, .006 - .0052 * i + .012), (-s * .16, .90, -.40 - .035 * i), (s * 1, .1, .25), .056 - .0014 * i, .0068, .7)
        for i in range(6):
            plume((s * (.0450 - .0004 * i), .000 + .0040 * i, .012 - .0050 * i), (-s * .05, .86, -.52), (s * 1, .05, .15), .024, .0062, 1)
    for i in range(7):
        k = i - 3
        plume((k * .0028, .054, -.010 + .0006 * abs(k)), (k * .045, .93, -.34), (0, .3, 1), .062, .0062, .5)
    # bec, œil, pattes
    be = mat('bec', (.040, .030, .026), .35, var=.15)
    q = Champ()
    q.cone(bec + [0, .004, .0006], bec + [0, -.0125, -.0012], .0042, .0007, k=.002).cone(bec + [0, .004, -.0018], bec + [0, -.0105, -.0024], .0032, .0006, k=.001)
    champ_objet('bec', q, .0005, be)
    no = mat('oeil', (.006, .004, .003), .03, var=0)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    for y in yx:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0056, location=tuple(y), segments=32, ring_count=16)
        bpy.context.object.data.materials.append(no)
        bpy.context.object.data.shade_smooth()
    pa = mat('patte', (.085, .048, .030), .45, bump=.5, scale=400, var=.2)
    for s in (1, -1):
        a, b = np.array([s * .015, .006, -.040]), np.array([s * .017, -.002, -.0745])
        tube('patte', [tuple(a), tuple((a + b) / 2 + [0, .003, 0]), tuple(b)], .0015, pa)
        for dx, dy in ((-.30, -1), (0, -1), (.30, -1), (0, .9)):
            e = b + np.array([dx * .012, dy * .012, .0]) * 1.0
            tube('doigt', [tuple(b), tuple((b + e) / 2 + [0, 0, .0030]), tuple(e + [0, 0, -.0035]), tuple(e + [0, dy * .002, -.0095])], .0012, pa)
    # la branche et ses lichens
    ec = mat('ecorce', (.120, .082, .055), .92, bump=1, scale=60, var=.35)
    from animaux import ruissele
    ruissele([(-.125, .012, -.094), (-.070, .002, -.084), (-.020, -.004, -.0840), (.030, .000, -.0835), (.080, .004, -.0790), (.128, -.006, -.066)], .0100, .0062, ec, 3)
    ruissele([(.060, .003, -.081), (.082, -.010, -.096), (.104, -.016, -.118)], .0052, .0022, ec, 4)
    vf = mat('feuille', (.130, .170, .040), .45, var=.2)
    for (x, y, z), a, l in (((.104, -.016, -.118), -.6, .034), ((.094, -.013, -.106), .5, .030), ((-.108, .010, -.090), 2.7, .030)):
        d, c = np.array([math.cos(a), -.25, math.sin(a) * .6 - .3]), np.array([-math.sin(a) * .6, -.6, math.cos(a)])
        d, c = norme(d), norme(c)
        surface('feuille', lambda u, v: tuple(np.array([x, y, z]) + d * l * v + c * (u - .5) * l * .62 * math.sin(math.pi * min(1, v + .02)) ** .8 + np.array([0, -.10 * l * math.sin(3 * v), 0])), 9, 16, vf, ep=.0006)
    pose(list(bpy.data.objects), rot=(0, 0, 58), loc=(.004, 0, .014), ech=1.16)
    return .150


def machaon():
    """Machaon, ailes ouvertes : jaune pâle, nervures noires, poudre bleue, ocelle orangé, queues."""
    from PIL import ImageDraw, ImageFilter
    r = np.random.default_rng(11)
    S = 1000

    def spline(p, n=260):
        from scipy.interpolate import splev, splprep
        p = np.array(p + [p[0]], float)
        t, _ = splprep(p.T, s=0, per=1, k=3)
        return np.array(splev(np.linspace(0, 1, n), t)).T
    # contours dans un carré : x vers l'extérieur, y vers le haut, attache en (0, .5)
    AV = spline([(.00, .47), (.10, .60), (.40, .80), (.74, .95), (.95, .985), (.985, .93), (.93, .74), (.86, .52), (.78, .40), (.52, .39), (.22, .41)])
    AR = spline([(.00, .55), (.20, .57), (.46, .56), (.66, .48), (.725, .36), (.70, .25), (.655, .17), (.645, .055), (.615, -.055), (.575, -.050), (.570, .060), (.555, .120), (.46, .075), (.36, .055), (.25, .075), (.16, .16), (.06, .34)])
    ec = lambda p: [(float(x) * S * .9 + 40, S * 1.16 - (float(y) * S * .9 + 120)) for x, y in p]

    def aile(contour, avant):
        W, H = S + 40, int(S * 1.2)
        ma = Image.new('L', (W, H), 0)
        ImageDraw.Draw(ma).polygon(ec(contour), fill=255)
        im = Image.new('RGB', (W, H), (255, 214, 78))
        d = ImageDraw.Draw(im)
        noir = (24, 20, 18)
        o = np.array((-.02, .52) if avant else (-.02, .50))
        from scipy.ndimage import distance_transform_edt
        D = distance_transform_edt(np.array(ma) > 128) / (S * .9)
        yy, xx = np.mgrid[0:H, 0:W]
        X, Y = (xx - 40) / (S * .9), (S * 1.16 - yy - 120) / (S * .9)
        a = np.asarray(im).astype(float)
        # bord extérieur large et noir, avec des lunules jaunes
        ext = (X > (.74 + .20 * (Y - .4)) if avant else (np.hypot(X - .10, Y - .52) > .30))
        larg = .135 if avant else .185
        ang = np.arctan2(Y - o[1], X - o[0])
        k = (D < larg) & ext
        a[k] = noir
        if not avant:
            po = k & (np.abs(D - .125) < .045)
            q = np.clip(1 - np.abs(D - .125) / .045, 0, 1)[..., None] * (.55 + .45 * r.random((H, W, 1)))
            a = np.where(po[..., None], a * (1 - q) + np.array([70, 108, 178]) * q, a)
        nb = 8 if avant else 7
        an = np.linspace(-.22, .80, nb + 1) if avant else np.linspace(-1.28, .02, nb + 1)
        for b in (an[:-1] + an[1:]) / 2:
            u = np.array([math.cos(b), math.sin(b)])
            t = np.linspace(.2, 1.2, 500)
            p = o + u * t[:, None]
            i = np.clip((S * 1.16 - (p[:, 1] * S * .9 + 120)).astype(int), 0, H - 1), np.clip((p[:, 0] * S * .9 + 40).astype(int), 0, W - 1)
            dd = D[i]
            ok = np.where((dd > .030) & (dd < .055) & (t > .4))[0]
            if len(ok):
                x, y = ec([p[ok[-1]]])[0]
                R1, R2 = (.026, .020) if avant else (.034, .017)
                m2 = Image.new('L', (W, H), 0)
                ImageDraw.Draw(m2).ellipse([x - R1 * S, y - R2 * S, x + R1 * S, y + R2 * S], fill=255)
                m2 = m2.rotate(math.degrees(b) + 90, center=(x, y))
                a[np.array(m2) > 128] = (255, 214, 78)
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        d = ImageDraw.Draw(im)
        for b in an:                                       # nervures
            p = [o + np.array([math.cos(b * (1 - .10 * (1 - q))), math.sin(b)]) * q * 1.2 for q in np.linspace(.18, 1, 20)]
            d.line(ec(p), fill=noir, width=11 if avant else 10, joint='curve')
        if avant:
            for q, l in ((.36, 58), (.52, 52), (.66, 40)):      # taches le long du bord d'attaque
                x, y = ec([(q, .50 + q * .40)])[0]
                d.line([(x - 8, y - 70), (x + 26, y + 42)], fill=noir, width=l)
        cote = Image.new('L', (W, H), 0)
        ImageDraw.Draw(cote).line(ec(contour[:int(len(contour) * (.42 if avant else .22))]), fill=255, width=34 if avant else 10)
        im.paste(noir, mask=cote)
        # base sombre, poudrée
        t = np.clip(1 - np.hypot(X - o[0], Y - o[1]) / (.26 if avant else .20), 0, 1)[..., None] ** .8
        a = np.asarray(im).astype(float)
        a = a * (1 - t * .9) + np.array([44, 38, 30]) * t * .9
        if not avant:
            x, y = ec([(.335, .125)])[0]
            q = np.hypot(xx - x, yy - y) / S
            a[q < .050] = noir
            a[q < .040] = (214, 82, 30)
        a = a * (1 + r.normal(0, .035, (H, W, 1)))
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6))
        return im, ma.filter(ImageFilter.GaussianBlur(1))

    def poser_aile(contour, avant, s, leve, ech):
        im, ma = aile(contour, avant)
        im.putalpha(ma)
        p = travail(f"tex-machaon-{'av' if avant else 'ar'}.png")
        im.save(p)
        m = bpy.data.materials.new('aile')
        m.use_nodes = True
        N, L = m.node_tree.nodes, m.node_tree.links
        b = N['Principled BSDF']
        b.inputs['Roughness'].default_value = .62
        b.inputs['Sheen Weight'].default_value = .25
        t = N.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(p)
        t.image.pack()
        L.new(t.outputs['Color'], b.inputs['Base Color'])
        L.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = .10
        L.new(t.outputs['Alpha'], b.inputs['Alpha'])
        W, H = im.size
        nu, nv = 40, 44
        X = np.zeros((nv, nu, 3))
        for i in range(nv):
            for j in range(nu):
                x, y = ((j / (nu - 1)) * W - 40) / (S * .9), (S * 1.16 - (i / (nv - 1)) * H - 120) / (S * .9)
                q = max(x, 0)
                X[i, j] = (s * x * ech * math.cos(leve), (y - .52) * ech, q * ech * math.sin(leve) - .055 * ech * math.sin(math.pi * min(1, q)) + .010 * ech * math.sin(12 * y) * q)
        o = grid('aile', X, m)
        uv = o.data.uv_layers.new(name='uv')
        for l in o.data.loops:
            i, j = divmod(l.vertex_index, nu)
            uv.data[l.index].uv = (j / (nu - 1), 1 - i / (nv - 1))
        return o
    for s in (1, -1):
        a = poser_aile(AR, False, s, .20, .150)
        a.location = (s * .003, -.012, -.0020)
        a = poser_aile(AV, True, s, .26, .150)
        a.location = (s * .004, .006, .0015)
    f = Champ()
    f.oeuf((0, .006, .002), (.0085, .0165, .0085), k=.004, poil=.007, teinte='n', sens=(0, -1, .1))
    f.cone((0, -.006, .001), (0, -.060, -.006), .0066, .0028, k=.005, poil=.0035, teinte='j', sens=(0, -1, 0))
    f.oeuf((0, .026, .002), (.0062, .0060, .0058), k=.003, poil=.0035, teinte='n', sens=(0, 1, 0))
    T = dict(n=(.030, .024, .016), j=(.40, .30, .10))
    V, F = f.peau(.0011)
    G, L, C = f.guide(V, T, .003)
    objet('corps', V, F, matiere_peau(), C * .6)
    P, N = semis(V, F, 14000, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .003)
    C = np.where((np.abs(P[:, 0]) < .0024)[:, None] & (N[:, 2:3] > 0), np.array(T['n']), C)
    poser_poil('poil', P, N, G, L, C * r.uniform(.7, 1.3, (len(P), 1)), matiere_poil(), r, couche=.6, rayon=.00020, k=4, meche=.3, taille=.003, fouillis=.2, tombe=0)
    no = mat('noir', (.014, .012, .011), .4, var=0)
    for s in (1, -1):
        tube('antenne', smooth([(s * .002, .031, .004), (s * .012, .052, .012), (s * .026, .072, .016), (s * .034, .080, .016)], 24).tolist(), .00085, no)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0022, location=(s * .0355, .0815, .016))
        bpy.context.object.scale = (1, 1.5, .8)
        bpy.context.object.data.materials.append(no)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0030, location=(s * .0048, .029, .003))
        bpy.context.object.data.materials.append(no)
    pose(list(bpy.data.objects), rot=(58, 0, 16), loc=(0, 0, .006), ech=1.0)
    return .152


TOUT = {f.__name__: f for f in (machaon, salamandre, rougegorge, edelweiss, cepe, nenuphar, ammonite, geode, ambre, fer, ballon, bouteille)}



def lumiere_et_camera(R):
    """La lumière et le cadre des objets du sac (tools/atlas-3d/objets.py)."""
    from objets import lumiere_et_camera as l
    return l(R)


def main(tout):
    p = argparse.ArgumentParser()
    p.add_argument('noms', nargs='*')
    p.add_argument('--spp', type=int, default=160)
    p.add_argument('--taille', type=int, default=800)
    p.add_argument('--essai', action='store_true')
    a = p.parse_args()
    for k in a.noms or tout:
        vider()
        R = tout[k]()
        lumiere_et_camera(R)
        t = 420 if a.essai else a.taille
        reglages_rendu(t, t, 24 if a.essai else a.spp, transparent=True, rebonds=10)
        bpy.context.scene.cycles.transparent_max_bounces = 24
        bpy.context.scene.cycles_curves.shape = 'RIBBONS'
        rendre(travail(f't-{k}.png'))


if __name__ == '__main__':
    main(TOUT)
