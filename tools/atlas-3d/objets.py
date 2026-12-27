"""Objets du sac : fond transparent, 400 x 400, même cadrage et même lumière que « o-cloche ».

usage : objets.py [--spp N] nom...      (sans nom : tous)
"""
import argparse

from communs import *
import bpy
from mathutils import Matrix, Vector
from human import mat, mesh, grid, tube
from obj import lathe, rope, smooth

PI2 = 2 * math.pi


# ---------------------------------------------------------------- petites aides
def nouveaux(f, *a, **k):
    """Exécute f et rend la liste des objets créés."""
    avant = set(bpy.data.objects)
    f(*a, **k)
    return [o for o in bpy.data.objects if o not in avant]


def pose(objets, rot=(0, 0, 0), loc=(0, 0, 0), ech=1.0):
    """Regroupe des objets sous un point d'ancrage orienté (degrés)."""
    e = bpy.data.objects.new('pose', None)
    bpy.context.collection.objects.link(e)
    for o in objets:
        if o.parent is None:
            o.parent = e
    e.rotation_euler = [math.radians(a) for a in rot]
    e.location = loc
    e.scale = (ech,) * 3
    return e


def biseau(o, l=.0015, seg=3, angle=35):
    m = o.modifiers.new('b', 'BEVEL')
    m.width = l
    m.segments = seg
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)
    o.data.shade_smooth()
    m = o.modifiers.new('n', 'WEIGHTED_NORMAL')
    m.keep_sharp = True
    return o


def plaque(contour, ep, m, trous=(), z=0.0, l=.0012):
    """Extrude un contour 2D (plan XY) d'épaisseur ep, avec trous éventuels."""
    c = bpy.data.curves.new('pl', 'CURVE')
    c.dimensions = '2D'
    c.fill_mode = 'BOTH'
    c.extrude = ep / 2
    c.bevel_depth = l
    c.bevel_resolution = 2
    for pts in (contour, *trous):
        s = c.splines.new('POLY')
        s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts):
            p.co = (q[0], q[1], 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new('pl', c)
    o.location.z = z
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    return o


def cercle(r, n=64, c=(0, 0), a0=0, a1=PI2):
    ferme = abs(a1 - a0 - PI2) < 1e-6
    return [(c[0] + r * math.cos(t), c[1] + r * math.sin(t)) for t in np.linspace(a0, a1, n, endpoint=not ferme)]


def disque(r, z, m, n=96):
    return mesh('disque', [(r * math.cos(t), r * math.sin(t), z) for t in np.linspace(0, PI2, n, endpoint=False)],
                [tuple(range(n))], m, smooth=False)


def laiton(nom='laiton', col=(.36, .225, .085), rug=.30, bosse=.30, var=.35):
    return mat(nom, col, rug, 1, bump=bosse, scale=18, var=var)


def verre_mince(nom='verre', teinte=(1, 1, 1), reflet=1.0):
    """Verre sans épaisseur : transparent + reflet de Fresnel, donc compatible avec un fond transparent."""
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [n for n in N if n.type == 'OUTPUT_MATERIAL'][0]
    tr = N.new('ShaderNodeBsdfTransparent')
    tr.inputs[0].default_value = (*teinte, 1)
    gl = N.new('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = .06
    lw = N.new('ShaderNodeFresnel')
    lw.inputs['IOR'].default_value = 1.5
    k = N.new('ShaderNodeMath')
    k.operation = 'MULTIPLY'
    k.inputs[1].default_value = reflet
    mx = N.new('ShaderNodeMixShader')
    L.new(lw.outputs[0], k.inputs[0])
    L.new(k.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1])
    L.new(gl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    return m


def image_matiere(nom, im, rug=.85, bosse=.15):
    """Matière à partir d'une image dessinée ici même avec Pillow (aucun fichier extérieur)."""
    p = travail(f'tex-{nom}.png')
    im.save(p)
    m = mat(nom, (.8, .8, .8), rug, bump=bosse, scale=220, var=0)
    N, L = m.node_tree.nodes, m.node_tree.links
    t = N.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(p)
    t.image.pack()
    L.new(t.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    return m


def uv_grille(o, nu, nv):
    """UV pour une surface créée par grid() : u suit la deuxième dimension, v la première."""
    me = o.data
    uv = me.uv_layers.new(name='uv')
    for l in me.loops:
        i, j = divmod(l.vertex_index, nu)
        uv.data[l.index].uv = (j / (nu - 1), 1 - i / (nv - 1))


# ---------------------------------------------------------------- les dix objets
def boussole():
    la = laiton()
    lf = laiton('laiton-fonce', (.09, .052, .022), .5)
    iv = mat('cadran', (.62, .55, .42), .6, bump=.15, scale=140, var=.10)
    en = mat('encre', (.018, .022, .028), .6, var=.05)
    sa = mat('sarcelle', (.020, .085, .100), .45, var=.08)
    ga = mat('garance', (.42, .040, .022), .35, var=.05)
    ac = mat('acier', (.45, .47, .50), .28, 1, var=.1)

    def boite():
        lathe([(.002, -.030), (.070, -.030), (.094, -.026), (.105, -.014), (.107, .000), (.105, .010), (.107, .014),
               (.106, .018), (.098, .020), (.093, .017), (.0915, .006)], la, sub=2)
        disque(.0925, .004, iv)
        for r, z, e in ((.0915, .0165, .0022), (.107, .0135, .0013), (.105, -.012, .0013)):
            tube('f', [(r * math.cos(t), r * math.sin(t), z) for t in np.linspace(0, PI2, 80)], e, la, True)
        # graduation
        for i in range(72):
            a = i / 72 * PI2
            l, w = (.0095, .0011) if i % 6 == 0 else (.0050, .0006)
            r = .0835 - l / 2
            c, s = math.cos(a), math.sin(a)
            V = [(r * c + x * c - y * s, r * s + x * s + y * c, .0046) for x, y in
                 ((-l / 2, -w), (l / 2, -w), (l / 2, w), (-l / 2, w))]
            mesh('g', V, [(0, 1, 2, 3)], en, smooth=False)
        tube('c', [(.0725 * math.cos(t), .0725 * math.sin(t), .0046) for t in np.linspace(0, PI2, 80)], .0006, en, True)
        # rose des vents en relief : moitié claire, moitié sombre
        for i in range(8):
            a = i * math.pi / 4 + math.pi / 2
            L, w, z = (.066, .0125, .0085) if i % 2 == 0 else (.044, .0095, .0068)
            u, v = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
            c0, som = np.array([0, 0, z]), u * L + [0, 0, .0048]
            for s, m in ((1, sa if i % 2 == 0 else en), (-1, iv if i % 2 else la)):
                b = u * w * 1.25 + v * s * w + [0, 0, .0048]
                mesh('r', [tuple(c0), tuple(b), tuple(som)], [(0, 1, 2)], m, smooth=False)
        # aiguille
        for s, m in ((1, ga), (-1, ac)):
            mesh('ai', [(-.0062, 0, .0125), (0, s * .068, .0125), (.0062, 0, .0125), (0, 0, .0158)],
                 [(0, 1, 3), (1, 2, 3)], m, smooth=False)
        lathe([(.0002, .0195), (.004, .0185), (.0055, .015), (.0055, .012)], la, n=32)
        # anneau de suspension et charnière
        tube('an', [(.0165 * math.cos(t), -.128 + .0165 * math.sin(t), -.004) for t in np.linspace(0, PI2, 40)], .0034, la, True)
        lathe([(.0075, -.011), (.0075, .004), (.002, .006)], la, n=24)

    P = pose(nouveaux(boite), rot=(43, 0, 20), loc=(.004, 0, -.050), ech=.79)

    def couvercle():
        lathe([(.002, .010), (.060, .0095), (.088, .006), (.103, .000), (.107, -.006), (.105, -.009), (.099, -.006),
               (.085, .001), (.060, .0045), (.002, .005)], la, sub=2)
        # soleil gravé à l'intérieur du couvercle
        tube('s', [(.020 * math.cos(t), .020 * math.sin(t), .0035) for t in np.linspace(0, PI2, 40)], .0014, lf, True)
        for i in range(16):
            a = i / 16 * PI2
            r1 = .060 if i % 2 == 0 else .046
            tube('ra', [(r * math.cos(a), r * math.sin(a), .0036) for r in (.028, (.028 + r1) / 2, r1)], .0012, lf)
        tube('b', [(.074 * math.cos(t), .074 * math.sin(t), .0020) for t in np.linspace(0, PI2, 60)], .0009, lf, True)

    ouv = math.radians(116)
    C = pose(nouveaux(couvercle), rot=(-116, 0, 0), loc=(0, .110 - .109 * math.cos(ouv), .014 + .109 * math.sin(ouv)))
    C.parent = P
    ch = nouveaux(lambda: tube('ch', [(x, .110, .013) for x in np.linspace(-.024, .024, 6)], .0062, la))
    for o in ch:
        o.parent = P
    # le disque du corps d'anneau se place au bord
    for o in bpy.data.objects:
        if o.name.startswith('l') and o.data and len(o.data.vertices) == 24 * 3:
            o.location = (0, -.110, 0)
            o.rotation_euler = (math.radians(90), 0, 0)
    return .150


def longuevue():
    la = laiton()
    cu = mat('cuir', (.115, .050, .024), .50, bump=.75, scale=34, var=.28)
    fil = mat('fil', (.40, .30, .17), .9, var=.1)
    ve = bpy.data.materials.new('lentille')
    ve.use_nodes = True
    b = ve.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.010, .022, .030, 1)
    b.inputs['Roughness'].default_value = .04
    b.inputs['Coat Weight'].default_value = 1

    def corps():
        # du gros bout (objectif) au petit (oculaire), axe Z
        lathe([(.0385, .170), (.0425, .172), (.0440, .168), (.0440, .148), (.0425, .145), (.0395, .144)], la, sub=2)
        lathe([(.0390, .146), (.0395, .100), (.0395, .040), (.0390, -.006)], cu, sub=1)
        lathe([(.0385, -.004), (.0425, -.005), (.0430, -.010), (.0430, -.022), (.0420, -.026), (.0310, -.0275)], la, sub=2)
        lathe([(.0300, -.022), (.0300, -.082)], la)
        lathe([(.0300, -.080), (.0335, -.081), (.0340, -.085), (.0340, -.094), (.0330, -.097), (.0245, -.098)], la, sub=2)
        lathe([(.0238, -.094), (.0238, -.148)], la)
        lathe([(.0238, -.146), (.0275, -.148), (.0285, -.153), (.0285, -.170), (.0265, -.178), (.0200, -.181), (.0110, -.179),
               (.0100, -.172)], la, sub=2)
        lathe([(.0002, .1625), (.020, .1615), (.0385, .158)], ve)
        lathe([(.0385, .172), (.0375, .158)], la)
        # filets et couture du cuir
        for z in (.166, .151):
            tube('f', [(.0443 * math.cos(t), .0443 * math.sin(t), z) for t in np.linspace(0, PI2, 60)], .0011, la, True)
        for i in range(17):
            z = .004 + i * .0082
            a = math.radians(-118)
            r = .0402
            tube('co', [(r * math.cos(a - .07), r * math.sin(a - .07), z), (r * 1.012 * math.cos(a), r * 1.012 * math.sin(a), z + .0018),
                        (r * math.cos(a + .07), r * math.sin(a + .07), z + .0036)], .0011, fil)
        # lanière
        tube('la', smooth([(.0, -.042, .088), (.012, -.054, .060), (.030, -.066, .0), (.018, -.062, -.05), (.002, -.046, -.030), (0, -.042, -.014)], 80).tolist(),
             .0034, cu)
        for z in (.090, -.0145):
            tube('at', [(.0405 * math.cos(t), .0405 * math.sin(t), z) for t in np.linspace(0, PI2, 50)], .0030, cu, True)

    pose(nouveaux(corps), rot=(24, -52, 0), loc=(.004, .0, .0), ech=.92)
    return .155


def enveloppe(L, H, papier, dos, ep=.0035, courbe=.004, graine=0):
    """Une lettre pliée : faces légèrement bombées, rabat en V au dos (côté +Z)."""
    r = np.random.default_rng(graine)
    n, k = 41, 27
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, k))
    b = courbe * (1 - u ** 2) + courbe * .6 * u * v * r.uniform(-1, 1)
    X, Y = u * L / 2, v * H / 2
    ha = np.dstack([X, Y, ep / 2 + b])
    ba = np.dstack([X, Y, -ep / 2 + b])[::-1]
    o1 = grid('dessus', ha, dos)
    o2 = grid('dessous', ba, papier)
    bord = np.concatenate([ha[0], ha[1:, -1], ha[-1, -2::-1], ha[-2:0:-1, 0]])
    bas = bord - [0, 0, ep]
    grid('tranche', np.stack([bas, bord]), papier, close=True)
    f = lambda x, y: ep / 2 + courbe * (1 - (2 * x / L) ** 2) + .0006
    # rabat
    pts = []
    for t in np.linspace(0, 1, 16):
        l = (1 - t)
        w = L / 2 * .985 * l
        y = H / 2 - t * H * .60
        pts.append([(x, y, f(x, y) + .0010 * math.sin(math.pi * t) + .0004) for x in np.linspace(-w, w, 21)])
    ra = grid('rabat', np.array(pts), dos)
    s = ra.modifiers.new('t', 'SOLIDIFY')
    s.thickness = .0009
    s.offset = 1
    return f


def lettres():
    p1 = mat('papier1', (.52, .40, .25), .88, bump=.35, scale=160, var=.12)
    p2 = mat('papier2', (.44, .33, .20), .90, bump=.35, scale=150, var=.14)
    p3 = mat('papier3', (.60, .48, .32), .88, bump=.35, scale=170, var=.10)
    fi = mat('ficelle', (.36, .25, .13), .92, sheen=.3, bump=.6, scale=200, var=.2)
    ci = mat('cire', (.30, .022, .016), .30, bump=.25, scale=40, var=.10)
    L, H = .205, .138

    def paquet():
        for i, (p, rz, dx, dy) in enumerate(((p2, 5.5, .004, -.004), (p1, -4.5, -.003, .003), (p3, 1.0, 0, 0))):
            ob = nouveaux(enveloppe, L, H, p, p, graine=i)
            pose(ob, rot=(0, 0, rz), loc=(dx, dy, i * .0085))
        z = .0170 + .0018
        f = lambda x: z + .004 * (1 - (2 * x / L) ** 2) + .0030
        # ficelle en croix, passée sous le paquet
        xs = np.linspace(-L / 2 - .004, L / 2 + .004, 40)
        tour = [(x, .004 + .0015 * math.sin(x * 40), f(min(abs(x), L / 2))) for x in xs]
        tour += [(L / 2 + .0075, .004, .008), (L / 2 + .004, .004, -.006)] + [(x, .004, -.0060) for x in xs[::-3]] + [(-L / 2 - .0075, .004, .008)]
        rope(tour + [tour[0]], .0021, fi)
        ys = np.linspace(-H / 2 - .004, H / 2 + .004, 30)
        tour = [(.030 + .0012 * math.sin(y * 50), y, f(.03) + .0012) for y in ys]
        tour += [(.030, H / 2 + .0075, .008), (.030, H / 2 + .004, -.006)] + [(.030, y, -.0060) for y in ys[::-3]] + [(.030, -H / 2 - .0075, .008)]
        rope(tour + [tour[0]], .0021, fi)
        # nœud à deux boucles
        c = np.array([.030, .004, f(.03) + .0035])
        for s in (-1, 1):
            q = np.array([(0, 0, .001), (s * .020, .010, .011), (s * .043, .013, .010), (s * .050, -.001, .004), (s * .034, -.010, .004),
                          (s * .012, -.003, .003), (0, 0, .002)]) + c
            rope(smooth(q, 70), .0020, fi)
            q = np.array([(0, 0, .001), (s * .010, -.012, .006), (s * .020, -.030, .002), (s * .017 + .004, -.048, .0010)]) + c
            rope(smooth(q, 50), .0020, fi)
        tube('noeud', [(c[0] - .006, c[1] - .001, c[2] + .003), (c[0], c[1] + .003, c[2] + .0055), (c[0] + .006, c[1] - .001, c[2] + .003)], .0044, fi)
        # sceau de cire
        x0, y0 = -.045, -.012
        n = 60
        r = [.0195 * (1 + .06 * math.sin(3 * t + 1) + .05 * math.sin(5 * t)) for t in np.linspace(0, PI2, n, endpoint=False)]
        P = np.array([[(x0 + r[j] * k * math.cos(j / n * PI2), y0 + r[j] * k * math.sin(j / n * PI2), f(x0) - .002 + h) for j in range(n)]
                      for k, h in ((1.0, 0), (1.02, .0025), (.93, .0046), (.76, .0044), (.70, .0030), (.35, .0030), (.01, .0030))])
        grid('sceau', P, ci, close=True, sub=1)
        for i in range(7):
            a = math.pi * i / 6
            tube('sr', [(x0 + q * math.cos(a), y0 - .004 + q * math.sin(a), f(x0) + .0016) for q in (.0062, .0085, .0112)], .0008, ci)
        tube('sh', [(x0 - .0105, y0 - .004, f(x0) + .0016), (x0, y0 - .004, f(x0) + .0016), (x0 + .0105, y0 - .004, f(x0) + .0016)], .0009, ci)

    pose(nouveaux(paquet), rot=(42, 0, 17), loc=(.0, 0, -.004), ech=1.16)
    return .155


def engrenage():
    m = mat('laiton-use', (.30, .185, .072), .38, 1, bump=.55, scale=26, var=.45)
    fe = mat('fer', (.13, .115, .10), .48, 1, bump=.6, scale=30, var=.35)

    def roue(R, dents, rm, moyeu, bras, ep, mt, l=.0022):
        c = []
        for i in range(dents):
            a = i / dents * PI2
            for d, r in ((-.235, R * .865), (-.135, R), (.135, R), (.235, R * .865), (.35, R * .855), (.5, R * .852), (.65, R * .855)):
                t = a + d * PI2 / dents
                c.append((r * math.cos(t), r * math.sin(t)))
        trous = [cercle(moyeu * .42, 40)]
        ri, re = moyeu * 1.32, rm
        for i in range(bras):
            a, da = (i + .5) / bras * PI2, PI2 / bras / 2
            de, di = da - .105 * R / re * .9, da - .105 * R / ri * .72
            e = [(re * math.cos(t), re * math.sin(t)) for t in np.linspace(a - de, a + de, 18)]
            i2 = [(ri * math.cos(t), ri * math.sin(t)) for t in np.linspace(a + di, a - di, 10)]
            trous.append(e + i2)
        plaque(c, ep, mt, trous, l=l)
        # moyeu et jante en relief, des deux côtés
        z = ep / 2 + l
        for s in (1, -1):
            lathe([(moyeu * .42, s * z * .5), (moyeu * .42, s * (z + .009)), (moyeu * .50, s * (z + .011)), (moyeu * .90, s * (z + .011)),
                   (moyeu * 1.0, s * (z + .009)), (moyeu * 1.04, s * z * .9)], mt, n=64, sub=1)
            lathe([(rm * 1.0, s * z * .8), (rm * 1.005, s * (z + .0035)), (rm * 1.03, s * (z + .0045)), (rm * 1.10, s * (z + .0045)),
                   (rm * 1.125, s * (z + .0035)), (rm * 1.13, s * z * .8)], mt, n=96, sub=1)
        for i in range(bras):
            a = i / bras * PI2
            lathe([(.0055, 0), (.0055, .0025), (.0035, .0042), (.0002, .0046)], fe, n=20).location = \
                (rm * 1.065 * math.cos(a), rm * 1.065 * math.sin(a), z + .0035)

    pose(nouveaux(roue, .116, 16, .076, .030, 5, .018, m), rot=(62, 0, 26), loc=(-.012, 0, .008))
    pose(nouveaux(roue, .056, 9, .032, .0155, 3, .015, fe, .0016), rot=(62, 0, 26), loc=(.098, -.045, -.082))
    return .155


def page():
    from PIL import ImageDraw, ImageFilter
    r = np.random.default_rng(12)
    W, H = 1100, 1500
    im = Image.new('RGB', (W, H), (226, 205, 164))
    d = ImageDraw.Draw(im)
    for i in range(27):   # réglure pâle
        y = 170 + i * 48
        d.line([(60, y), (W - 60, y)], fill=(196, 178, 146), width=2)
    d.line([(150, 0), (150, H)], fill=(176, 116, 92), width=3)
    encre = (44, 38, 48)

    def mot(x, y, l, h=20):
        """Écriture cursive inventée : des boucles, aucune lettre réelle."""
        pts, t, xx = [], 0, x
        n = max(3, int(l / 13))
        for i in range(n):
            k = r.integers(0, 6)
            up = h * (1.0 if k < 3 else 1.9 if k == 3 else .9)
            dn = h * (1.2 if k == 4 else 0)
            ph = np.linspace(0, PI2, 9)[:-1]
            for p in ph:
                xx += 13 / 8 + 2.4 * math.cos(p + 2.4)
                pts.append((xx + r.normal(0, .3), y - (up * .5 * (1 - math.cos(p))) + dn * max(0, math.sin(p)) * .8))
        for a, b in zip(pts, pts[1:]):
            e = 3.0 + 1.5 * (b[1] > a[1])
            d.line([a, b], fill=encre, width=int(round(e)))
        return xx

    for i in range(27):
        y = 165 + i * 48
        if 8 <= i <= 16 or i in (2, 25):
            continue
        x = 180 + r.uniform(-6, 8) + (60 if i in (3, 17) else 0)
        fin = W - 90 - (r.uniform(120, 480) if i in (7, 21, 24) else r.uniform(0, 70))
        while x < fin - 50:
            x = mot(x, y - 4, min(r.uniform(45, 150), fin - x)) + r.uniform(16, 26)
    # croquis : une montagne, un sentier, un soleil
    y0 = 165 + 16 * 48 - 6
    ligne = [(200, y0 - 40), (330, y0 - 190), (385, y0 - 150), (520, y0 - 330), (600, y0 - 240), (650, y0 - 265), (830, y0 - 60), (960, y0 - 20)]
    d.line(ligne, fill=encre, width=7, joint='curve')
    for a, b in zip(ligne, ligne[1:]):
        for q in np.linspace(.1, .95, 7):
            x, y = a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q
            if b[1] > a[1]:
                d.line([(x, y + 6), (x + 16, y + 30 + 50 * q)], fill=(70, 62, 70), width=4)
    d.arc([800, y0 - 330, 900, y0 - 230], 0, 360, fill=(140, 66, 40), width=6)
    for i in range(10):
        a = i / 10 * PI2
        d.line([(850 + 62 * math.cos(a), y0 - 280 + 62 * math.sin(a)), (850 + 82 * math.cos(a), y0 - 280 + 82 * math.sin(a))], fill=(140, 66, 40), width=5)
    s = [(470 + 90 * math.sin(q * 5) * (1 - q * .6), y0 + 10 - q * 230) for q in np.linspace(0, 1, 30)]
    for a, b in list(zip(s, s[1:]))[::2]:
        d.line([a, b], fill=(140, 66, 40), width=6)
    # vieillissement : bords brunis, taches
    a = np.asarray(im).astype(np.float32)
    from scipy.ndimage import gaussian_filter as G
    n = G(r.normal(0, 1, (H, W)), 60)
    n /= n.std()
    yy, xx = np.mgrid[0:H, 0:W]
    b = np.minimum.reduce([xx, W - xx, yy, H - yy]) / 90 + n * .25
    k = np.clip(1 - b, 0, 1)[..., None]
    a = a * (1 - .34 * k * np.array([.5, .8, 1.1])) * (1 + .035 * n[..., None])
    ta = np.hypot(xx - 850, yy - 1240)
    an = np.exp(-((ta - 92 + 6 * n) / 6) ** 2) * .20
    a *= 1 - an[..., None] * np.array([.6, .9, 1.2])
    pa = image_matiere('page', Image.fromarray(a.clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.7)), .85, .25)
    # la couleur dessinée est déjà en sRGB : la page est une surface courbe, bord gauche déchiré
    L, Hh, nu, nv = .186, .250, 90, 120
    P = np.zeros((nv, nu, 3))
    dech = np.interp(np.arange(nv), np.arange(0, nv, 3), r.uniform(0, .0055, len(np.arange(0, nv, 3)))) + .0015 * r.random(nv)
    for i in range(nv):
        v = i / (nv - 1)
        for j in range(nu):
            u = j / (nu - 1)
            x = -L / 2 + dech[i] + (L - dech[i]) * u
            y = Hh / 2 - Hh * v
            z = .012 * math.sin(u * 3.0) + .006 * math.sin(v * 5 + 1)
            c = max(0, (u - .62) / .38) * max(0, (v - .66) / .34)       # coin bas droit qui se relève
            z += .060 * c ** 1.3
            x -= .020 * c ** 2
            y += .022 * c ** 2
            c2 = max(0, (.30 - u) / .3) * max(0, (.25 - v) / .25)
            z += .022 * c2
            P[i, j] = (x, y, z)
    o = grid('page', P, pa)
    uv_grille(o, nu, nv)
    s = o.modifiers.new('t', 'SOLIDIFY')
    s.thickness = .0012
    pose([o], rot=(62, -4, 13), loc=(.0, 0, .0), ech=.98)
    return .155


def bocal():
    ve = verre_mince(reflet=1.6)
    li = mat('liege', (.30, .19, .10), .9, bump=.7, scale=120)
    co = mat('ficelle', (.40, .30, .17), .92, sheen=.3, bump=.6, scale=190, var=.2)
    mo = mat('mousse', (.060, .085, .022), .9, sheen=.3, bump=1, scale=80, var=.35)
    he = mat('herbe', (.095, .120, .030), .8, var=.3)
    bo = mat('brindille', (.11, .065, .035), .85, bump=.6, scale=60, var=.3)
    r = np.random.default_rng(5)
    prof = [(.002, -.132), (.066, -.132), (.078, -.127), (.082, -.115), (.082, .040), (.079, .060), (.066, .078), (.054, .086), (.052, .094), (.052, .104),
            (.057, .107), (.057, .113), (.052, .115)]
    lathe(prof, ve, sub=2)
    lathe([(r0 * .945 if z > -.13 else r0 * .9, z + .004) for r0, z in prof[1:-3]], verre_mince('verre2', reflet=.7), sub=2)
    lathe([(.0002, .100), (.0485, .100), (.0505, .112), (.0530, .134), (.0515, .138), (.0002, .139)], li, sub=1)
    for i, z in enumerate((.0925, .0965, .1005)):
        tube('fi', [(.0545 * math.cos(t), .0545 * math.sin(t), z + .0006 * math.sin(3 * t + i)) for t in np.linspace(0, PI2, 50)], .0021, co, True)
    for s in (-1, 1):
        rope(smooth([(.004 * s, -.055, .0965), (.014 * s, -.064, .090), (.020 * s, -.068, .072), (.017 * s + .003, -.076, .054)], 40), .0019, co)
    # mousse au fond, brins et brindille
    n = 60
    P = []
    for k in np.linspace(0, 1, 16):
        P.append([(.074 * k * math.cos(t), .074 * k * math.sin(t), -.108 + .014 * math.cos(k * 1.5) + .006 * math.sin(5 * t + 9 * k) * k * (1 - k) * 4 - .012 * k ** 4)
                  for t in np.linspace(0, PI2, n, endpoint=False)])
    P.append([(.0755 * math.cos(t), .0755 * math.sin(t), -.125) for t in np.linspace(0, PI2, n, endpoint=False)])
    o = grid('mousse', np.array(P), mo, close=True, sub=1)
    for i in range(46):
        a, d = r.uniform(0, PI2), .062 * math.sqrt(r.random())
        x, y, l, le, b = d * math.cos(a), d * math.sin(a), r.uniform(.03, .095), r.uniform(-.016, .016), r.uniform(0, PI2)
        V = []
        for t in np.linspace(0, 1, 6):
            w = .0016 * (1 - t) + .0002
            X, Y = x + le * t * t * math.cos(b), y + le * t * t * math.sin(b)
            V += [(X - w, Y, -.102 + l * t), (X + w, Y, -.102 + l * t)]
        mesh('br', V, [(2 * q, 2 * q + 1, 2 * q + 3, 2 * q + 2) for q in range(5)], he, smooth=False)
    tube('bri', [(-.040, .012, -.100), (-.022, .004, -.040), (.012, .010, .016), (.030, .004, .052)], .0030, bo)
    tube('bri', [(-.012, .006, -.018), (-.026, -.002, .012), (-.032, -.004, .036)], .0019, bo)
    # lucioles : un point très clair et une petite lumière
    lum = mat('luciole', (1, .8, .3), 1, emit=((1, .66, .20), 60), var=0)
    aile = mat('corps', (.03, .025, .02), .5)
    halo = []
    for x, y, z, s in ((-.030, -.030, .000, 1.1), (.034, -.018, .030, 1.0), (.008, -.044, -.048, 1.25), (-.044, .010, .046, .8), (.046, .012, -.022, .8),
                       (-.006, .022, .062, .7), (-.048, -.010, -.070, .75), (.020, .034, -.006, .6), (.030, -.040, -.084, .7)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0031 * s, location=(x, y, z))
        bpy.context.object.data.materials.append(lum)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0026 * s, location=(x + .0035 * s, y + .001, z + .0030 * s))
        q = bpy.context.object
        q.scale = (1.5, .9, .9)
        q.data.materials.append(aile)
        l = bpy.data.lights.new('lu', 'POINT')
        l.energy = .055 * s
        l.color = (1, .66, .25)
        l.shadow_soft_size = .006
        e = bpy.data.objects.new('lu', l)
        e.location = (x, y - .006, z)
        bpy.context.collection.objects.link(e)
        halo.append((x, y, z, s))
    bpy.context.scene['halos'] = [v for h in halo for v in h]
    return .158


def graine():
    ec = mat('ecaille', (.27, .165, .092), .70, bump=.65, scale=60, var=.30)
    bo = mat('rameau', (.20, .125, .075), .85, bump=.8, scale=50, var=.3)
    ai = mat('aiguille', (.105, .170, .095), .6, var=.3)
    r = np.random.default_rng(8)
    # cône de cèdre : tonneau dressé, écailles larges et minces en spirale serrée
    H, R = .180, .064
    prof = lambda v: R * (math.sin(math.pi * (.09 + .872 * v)) ** .46)
    N, phi = 230, math.pi * (3 - math.sqrt(5))
    na, nr = 13, 7
    for i in range(N):
        v = (i + .5) / N
        a = i * phi
        rr = prof(v)
        z = -H / 2 + H * v
        dz = .012
        s1 = (prof(min(1, v + .02)) - prof(max(0, v - .02))) / (H * .04)
        inc = math.atan(s1)
        w = .0235 * (rr / R) ** .6
        l = .021
        ouv = .055 + .03 * r.random() + .10 * max(0, .12 - v) / .12
        V = []
        for q in range(nr):
            t = q / (nr - 1)
            la = w * (.55 + .45 * math.sin(min(1, t * 1.25) * math.pi / 2)) * math.sqrt(max(0, 1 - max(0, t - .62) ** 2 / .16 * .98))
            for j in range(na):
                s = -1 + 2 * j / (na - 1)
                th = a + s * la / rr
                rad = rr * (.90 + .0) + l * t * math.sin(inc) + .0125 * t ** 1.5 * (ouv / .12) * (1 - .25 * s * s) + .0015
                V.append((rad * math.cos(th), rad * math.sin(th), z - dz + l * t * math.cos(inc) - .0012 * (1 - s * s) * 0))
        F = [(q * na + j, q * na + j + 1, (q + 1) * na + j + 1, (q + 1) * na + j) for q in range(nr - 1) for j in range(na - 1)]
        o = mesh('ec', V, F, ec)
        m = o.modifiers.new('t', 'SOLIDIFY')
        m.thickness = .0021
        m.offset = -1
        m = o.modifiers.new('s', 'SUBSURF')
        m.levels = m.render_levels = 1
    lathe([(.002, -H / 2), *[(prof(v) * (.84 - .34 * max(0, (v - .72) / .28)), -H / 2 + H * v) for v in np.linspace(.03, .97, 20)], (.002, H / 2 - .002)],
          mat('fond', (.075, .040, .022), .9, bump=.6, scale=60))
    # rameau et bouquets d'aiguilles
    tube('ra', smooth([(.0, 0, -.080), (.002, -.002, -.100), (.020, -.004, -.116), (.062, -.010, -.122), (.105, -.014, -.112)], 60).tolist(), .0052, bo)
    for x, y, z in ((.040, -.008, -.119), (.070, -.012, -.120), (.102, -.014, -.112), (.016, -.004, -.112)):
        for k in range(34):
            d = r.normal(0, 1, 3)
            d[2] = abs(d[2]) * .8 - .15
            d[1] -= .25
            d /= np.linalg.norm(d)
            l = r.uniform(.026, .040)
            p = np.array([x, y, z])
            tube('ai', [tuple(p), tuple(p + d * l * .55 + [0, 0, .0015]), tuple(p + d * l)], .00085, ai)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(4, -9, 0), loc=(-.020, 0, .018), ech=1.08)
    return .155


def broche():
    la = laiton(rug=.26)
    lf = laiton('laiton-fonce', (.16, .10, .04), .5)
    em = mat('email', (.012, .060, .075), .16, bump=.05, scale=40, var=.18)
    em.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .8
    ray = mat('rayons', (.62, .40, .15), .42, 1, var=.10)
    or_ = mat('soleil', (.62, .33, .085), .22, 1, bump=.15, scale=20, var=.15)

    def tout():
        lathe([(.002, -.010), (.100, -.010), (.112, -.006), (.116, .001), (.114, .008), (.108, .0105), (.102, .008), (.100, .002)], la, sub=2)
        disque(.1015, .0012, em)
        # cordon perlé sur le bord
        for i in range(60):
            a = i / 60 * PI2
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.0036, segments=14, ring_count=8, location=(.1085 * math.cos(a), .1085 * math.sin(a), .0100))
            o = bpy.context.object
            o.data.materials.append(la)
            o.data.shade_smooth()
        y0 = -.018
        # soleil : demi-disque bombé
        P = []
        for k in np.linspace(1, 0.001, 12):
            P.append([(.036 * k * math.cos(t), y0 + .036 * k * math.sin(t), .002 + .013 * math.sqrt(max(0, 1 - k * k))) for t in np.linspace(0, math.pi, 48)])
        grid('so', np.array(P), or_)
        # rayons alternés
        for i in range(13):
            a = math.pi * (i + .0) / 12
            lg = i % 2 == 0
            r1 = min(.094, .092) if lg else .074
            w = .0052 if lg else .0036
            c, s = math.cos(a), math.sin(a)
            u, v = np.array([c, s, 0]), np.array([-s, c, 0])
            o = np.array([0, y0, 0])
            r1 = r1 if s > .1 else .090
            # reste dans le disque
            while np.linalg.norm((o + u * r1)[:2]) > .097:
                r1 -= .001
            b = o + u * .043
            V = [b - v * w + [0, 0, .001], b + v * w + [0, 0, .001], o + u * r1 + [0, 0, .001], b + u * .006 + [0, 0, .0075]]
            mesh('ray', [tuple(q) for q in V], [(0, 3, 2), (3, 1, 2), (0, 1, 3)], ray, smooth=False)
        # horizon et lignes de crête
        for k, (y, amp, e, m) in enumerate(((y0 - .003, .0, .0032, la), (y0 - .020, .0065, .0026, la), (y0 - .038, .0055, .0024, la), (y0 - .055, .004, .0022, la))):
            lx = math.sqrt(max(0, .0995 ** 2 - y ** 2)) - .003
            tube('hz', [(x, y + amp * math.sin(x * 95 + k * 1.7) * (1 - (x / lx) ** 2 * .4), .0035) for x in np.linspace(-lx, lx, 60)], e, m)

    pose(nouveaux(tout), rot=(68, 0, 16), loc=(0, 0, 0))
    return .150


def pierre():
    """Galet tiède : une veine lumineuse court à sa surface."""
    from scipy.ndimage import gaussian_filter as G
    r = np.random.default_rng(21)
    n, k = 720, 360
    th = np.linspace(0, PI2, n, endpoint=False)
    ph = np.linspace(.0001, math.pi - .0001, k)
    T, F = np.meshgrid(th, ph)
    D = np.dstack([np.sin(F) * np.cos(T), np.sin(F) * np.sin(T), np.cos(F)])

    def bruit(freq, graine, oct=4):
        """Bruit de Perlin simple échantillonné sur la sphère (sans couture)."""
        g = np.random.default_rng(graine)
        s = np.zeros((k, n))
        for o in range(oct):
            f = freq * 2 ** o
            for _ in range(10):
                w = g.normal(0, 1, 3)
                w /= np.linalg.norm(w)
                s += np.sin((D @ w) * f + g.uniform(0, PI2)) / 2 ** o / 5
        return s
    R = 1 + .050 * bruit(1.6, 1, 2) + .014 * bruit(5, 2, 3) + .0022 * bruit(30, 3, 2)
    ax = np.array([.128, .104, .074])
    # veine : ligne de niveau d'un champ lisse, avec deux ramifications, visible de face
    w1 = .55 * bruit(1.9, 9, 3)
    c1 = D[..., 2] * .85 - D[..., 0] * .42 + w1 * .42 - .10
    c2 = D[..., 0] * .95 + D[..., 2] * .55 + .5 * bruit(2.6, 14, 3) - .30
    c3 = D[..., 0] * -.9 + D[..., 2] * .75 + .45 * bruit(2.8, 23, 3) - .55
    la1 = .020 * (1 + .55 * bruit(5, 31, 2))
    v1 = np.exp(-(c1 / np.maximum(la1, .008)) ** 2)
    v2 = np.exp(-(c2 / .012) ** 2) * (c1 < .0) * np.clip(1 + c1 / .75, 0, 1)
    v3 = np.exp(-(c3 / .011) ** 2) * (c1 > .0) * np.clip(1 - c1 / .55, 0, 1)
    V = np.clip(np.maximum.reduce([v1, v2, v3]), 0, 1)
    R = R - .012 * V
    P = D * R[..., None] * ax
    m = mat('galet', (.115, .112, .105), .72, bump=.9, scale=130, var=.34)
    o = grid('galet', P, m, close=True)
    a = o.data.attributes.new('veine', 'FLOAT', 'POINT')
    a.data.foreach_set('value', V.astype(np.float32).ravel())
    halo = np.clip(G(V, 9, mode=('nearest', 'wrap')) * 1.6, 0, 1)
    a = o.data.attributes.new('halo', 'FLOAT', 'POINT')
    a.data.foreach_set('value', halo.astype(np.float32).ravel())
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    at, ah = N.new('ShaderNodeAttribute'), N.new('ShaderNodeAttribute')
    at.attribute_name, ah.attribute_name = 'veine', 'halo'
    rp = N.new('ShaderNodeValToRGB')
    e = rp.color_ramp.elements
    e[0].position, e[0].color = .0, (0, 0, 0, 1)
    e[1].position, e[1].color = 1.0, (1.0, .60, .11, 1)
    e2 = e.new(.45)
    e2.color = (.62, .17, .010, 1)
    L.new(at.outputs['Fac'], rp.inputs[0])
    mx = N.new('ShaderNodeMixRGB')
    mx.blend_type = 'ADD'
    mx.inputs[0].default_value = 1
    ml = N.new('ShaderNodeMixRGB')
    ml.blend_type = 'MULTIPLY'
    ml.inputs[0].default_value = 1
    ml.inputs[2].default_value = (.13, .040, .003, 1)
    L.new(ah.outputs['Fac'], ml.inputs[1])
    L.new(rp.outputs[0], mx.inputs[1])
    L.new(ml.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 2.1
    pose([o], rot=(8, -10, 0), loc=(0, 0, -.004))
    return .155


def cle():
    m = mat('bronze', (.30, .19, .075), .34, 1, bump=.45, scale=22, var=.42)
    co = mat('cuir', (.095, .045, .024), .6, bump=.6, scale=50, var=.25)

    def tout():
        # tige (axe Y), panneton, anneau ajouré au soleil levant
        P = [(.0112, -.150), (.0124, -.146), (.0124, -.120), (.0112, -.116), (.0112, .012), (.0125, .016), (.0135, .021), (.0125, .026), (.0095, .030),
             (.0095, .038), (.0140, .042), (.0150, .047), (.0140, .052), (.0090, .058)]
        for o in nouveaux(lathe, [(.0003, -.150)] + P, m, 40, 1):
            o.rotation_euler = (math.radians(-90), 0, 0)
        c = (0, .101)
        R = .047
        plaque(cercle(R, 80, c), .0085, m, [cercle(R - .0095, 80, c)], l=.0022)
        # demi-soleil dans l'anneau
        y = c[1] - .012
        ho = R - .0092
        lx = math.sqrt(ho ** 2 - .012 ** 2) + .002
        plaque([(-lx, y - .0028), (lx, y - .0028), (lx, y + .0028), (-lx, y + .0028)], .0060, m, l=.0012)
        plaque([(.0150 * math.cos(t), y + .0150 * math.sin(t)) for t in np.linspace(0, math.pi, 30)], .0070, m, l=.0014)
        for i in range(1, 8):
            a = math.pi * i / 8
            u = np.array([math.cos(a), math.sin(a)])
            p0 = np.array([0, y]) + u * .0185
            t = 0
            while np.hypot(*(p0 + u * t - c)) < ho + .001:
                t += .0005
            p1 = p0 + u * t
            tube('ra', [(*p0, 0), (*((p0 + p1) / 2), 0), (*p1, 0)], .0019, m)
        # panneton découpé
        plaque([(.004, -.142), (.046, -.142), (.046, -.128), (.036, -.128), (.036, -.121), (.046, -.121), (.046, -.104), (.030, -.104), (.030, -.097),
                (.046, -.097), (.046, -.086), (.004, -.086)], .0078, m, l=.0013)
        # lien de cuir passé dans l'anneau
        tube('li', smooth([(.010, .142, .006), (.014, .150, .001), (.018, .144, -.008), (.030, .118, -.012), (.052, .070, -.006), (.060, .020, .0), (.050, -.018, .002),
                           (.056, -.050, .001)], 90).tolist(), .0040, co)
        tube('li', smooth([(.010, .142, .006), (.020, .136, .010), (.040, .110, .008), (.066, .062, .004), (.076, .010, .001), (.070, -.030, .0), (.078, -.060, .002)], 90).tolist(),
             .0040, co)

    pose(nouveaux(tout), rot=(74, 0, 0), loc=(-.004, 0, .0), ech=1.06).rotation_mode = 'XYZ'
    e = bpy.data.objects.new('incline', None)
    bpy.context.collection.objects.link(e)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not e:
            o.parent = e
    e.rotation_euler = (0, math.radians(36), 0)
    return .155


OBJETS = dict(boussole=boussole, longuevue=longuevue, lettres=lettres, engrenage=engrenage, page=page, bocal=bocal, graine=graine, broche=broche,
              pierre=pierre, cle=cle)


def lumiere_et_camera(R):
    """Reprise exacte de la lumière et du cadrage de « o-cloche »."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    fond = w.node_tree.nodes['Background']
    fond.inputs[0].default_value = (.5, .62, .75, 1)
    fond.inputs[1].default_value = .35
    for loc, e, c, s in (((-.55, -.6, .75), 9, (1, .82, .62), .35), ((.7, .35, .5), 7, (.60, .78, 1), .5), ((.1, -.9, -.1), 1.2, (1, 1, 1), .8)):
        l = bpy.data.lights.new('a', 'AREA')
        l.energy, l.color, l.size = e, c, s
        o = bpy.data.objects.new('a', l)
        o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)
    cd = bpy.data.cameras.new('c')
    cd.lens = 85
    co = bpy.data.objects.new('c', cd)
    sc.collection.objects.link(co)
    co.location = Vector((.22, -1.0, .30)) * (R / .155)
    co.rotation_euler = (-co.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = co
    return co


def halos(im, cam, pts):
    """Halo doux autour des lucioles, ajouté en alpha prémultiplié."""
    from bpy_extras.object_utils import world_to_camera_view
    a = np.asarray(im).astype(np.float32) / 255
    A = a[..., 3:]
    C = a[..., :3] * A
    h, w = A.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    for x, y, z, s in np.array(pts).reshape(-1, 4):
        q = world_to_camera_view(bpy.context.scene, cam, Vector((x, y, z)))
        d = np.hypot(xx - q.x * w, yy - (1 - q.y) * h) / (w / 460) / s
        g = (.75 * np.exp(-(d / 5.0) ** 2) + .30 * np.exp(-(d / 14.0) ** 2) + .10 * np.exp(-(d / 30) ** 2))[..., None]
        C = C + g * np.array([1, .72, .30])
        A = A + (1 - A) * np.clip(g, 0, 1)
    C = np.minimum(C, A)
    out = np.dstack([np.where(A > 1e-4, C / np.maximum(A, 1e-4), 0), A])
    return Image.fromarray((out.clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA')


def main():
    p = argparse.ArgumentParser()
    p.add_argument('noms', nargs='*')
    p.add_argument('--spp', type=int, default=160)
    p.add_argument('--taille', type=int, default=800)
    p.add_argument('--essai', action='store_true', help='petit rendu, rien dans la sortie')
    a = p.parse_args()
    for k in a.noms or OBJETS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        R = OBJETS[k]()
        cam = lumiere_et_camera(R)
        t = 400 if a.essai else a.taille
        reglages_rendu(t, t, 24 if a.essai else a.spp, transparent=True, rebonds=8)
        bpy.context.scene.cycles.transparent_max_bounces = 16
        f = rendre(travail(f'o-{k}.png'))
        im = Image.open(f).convert('RGBA')
        if 'halos' in bpy.context.scene:
            im = halos(im, cam, bpy.context.scene['halos'])
            im.save(f)
        if not a.essai:
            # réduction en alpha prémultiplié : pas de liseré sombre
            im = im.convert('RGBa').resize((400, 400), Image.LANCZOS).convert('RGBA')
            webp(im, f'o-{k}.webp', 18)


if __name__ == '__main__':
    main()
