"""Les sept grades : sept lieux d'une même montagne, du départ à la cime.

usage : python grades.py [--essai] [nom...]
"""
import argparse

from socle import *


def butte(graine, haut, large=.80, **k):
    """Le morceau de montagne sous chaque lieu : dessus presque plat, flancs cassés, dessous net."""
    def f(p):
        r = np.hypot(p[:, 0], p[:, 1] * 1.15) + .10 * bruit(p * [1.6, 1.6, .8], graine) + .05 * bruit(p * 4, graine + 1)
        z = np.clip(p[:, 2] / haut, 0, 1)
        dessus = p[:, 2] - haut * (1 - .16 * (r / large) ** 2) - .05 * bruit(p * [2.4, 2.4, 0] + 3, graine + 2)
        flanc = (r - (large * (1 - .20 * z ** 1.5))) * .9
        return np.maximum(-smin(-dessus, -flanc, .09), -p[:, 2])
    return roche("butte", f, (-1.2, -1.1, -.04), (1.2, 1.1, haut + .25), graine=graine, plat=0, **k)


# ---------------------------------------------------------------- 1. Éclaireur : le cairn
def eclaireur():
    _, v, f = butte(3, .30, .84, force=.055, taille=.42, mousse=.55, lichen=.4)
    herbe(v, f, 5200, 1, .11, garder=lambda c: lisse(.18, .40, np.hypot(c[:, 0], c[:, 1])))
    z = .27
    piles = [(.44, .36, .150, .00, 2, 8), (.355, .30, .125, -.045, -3, 40), (.285, .25, .118, .040, 4, 100), (.215, .19, .098, -.015, -5, 160), (.140, .125, .092, .018, 6, 220)]
    for i, (a, b, c, dx, inc, rz) in enumerate(piles):
        z += c * .93
        pierre(f"c{i}", (dx, 0, z), (a, b, c), 20 + i, rot(inc * .6, inc, rz), force=.13, galet=True, lichen=.45, ton=1.12, pas=a / 44)
        z += c * .88
    for i, (x, y, s) in enumerate([(-.56, -.28, .085), (.52, -.36, .10), (.63, -.12, .06), (-.40, -.50, .055)]):
        pierre(f"p{i}", (x, y, .27 + s * .2), (s * 1.3, s, s * .75), 60 + i, rot(5, 8, 40 * i), galet=True, force=.15, mousse=.3)
    camera((0, 0, .70), 1.95, 9)


# ---------------------------------------------------------------- 2. Explorateur : le poteau des chemins
def fleche(nom, c, long, haut, graine, axes, ton=1.0, neuf=.35):
    """Planche taillée en pointe, d'un seul morceau."""
    e = .036
    v, f = surface(lambda p: np.maximum(boite(p, (0, 0, 0), (long, e, haut), .010), (np.abs(p[:, 2]) + (p[:, 0] - long) * .95) * .72), (-long - .03, -e - .03, -haut - .03), (long + .03, e + .03, haut + .03), .0075)
    fib = fbm(v * [2.4, 34, 34], 4, graine)
    n = normales(v, f)
    v = v + n * (.0036 * fib)[:, None]
    base = np.array([.245, .205, .165]) * (1 - neuf) + np.array([.36, .205, .09]) * neuf
    col = melange(base * .45, base * 1.2, lisse(-.35, .35, fib)) * (1 + .3 * fbm(v * 4, 3, graine))[:, None] * ton
    # Un trait de balisage, usé, comme sur un vrai sentier.
    k = (np.abs(v[:, 0] + long * .52) < .035) * (v[:, 1] < 0) * lisse(-.42, -.18, fib + .5 * fbm(v * 9, 3, 5))
    col = melange(col, np.array([.02, .22, .24]), k * .92)
    v = v @ np.asarray(axes) + np.asarray(c)
    return objet(nom, v, f, matiere("bois", rug=.78, bosse=.2, echelle=90), np.clip(col, 0, 1), .78)


def explorateur():
    _, v, f = butte(11, .36, .80, force=.065, taille=.42, mousse=.45, lichen=.35)
    herbe(v, f, 4200, 2, .10, garder=lambda c: lisse(.16, .34, np.hypot(c[:, 0], c[:, 1])))
    bois("poteau", (0, .02, 1.05), (.062, .062, .80), 7, rot(0, 1.5, 12), 1.0, .15)
    fleche("f1", (.20, -.075, 1.60), .46, .118, 21, rot(0, -4, 9), 1.05, .5)
    fleche("f2", (-.18, -.080, 1.30), .43, .112, 22, rot(0, 183, -7), 1.0, .3)
    fleche("f3", (.13, -.070, 1.02), .34, .100, 23, rot(0, 5, 20), .95, .2)
    fer = matiere("fer", (.10, .10, .11), .5, 1)
    for x, z in ((-.02, 1.60), (.02, 1.30), (0, 1.02)):
        for dz in (-.045, .045):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.013, location=(x, -.125, z + dz))
            bpy.context.object.data.materials.append(fer)
    for i, (x, y, s) in enumerate([(-.17, -.14, .13), (.15, -.17, .12), (.02, -.24, .10), (-.05, .18, .13), (.22, .05, .11), (-.24, .03, .10), (.50, -.30, .08), (-.55, -.25, .07)]):
        pierre(f"p{i}", (x, y, .37 + s * .25), (s * 1.15, s, s * .8), 70 + i, rot(12 * (-1) ** i, 9, 50 * i), rayon=.3, force=.16, mousse=.2)
    camera((0, 0, .90), 2.34, 7)


# ---------------------------------------------------------------- 3. Sentinelle : la tour de guet et son feu
def flamme(c, r, h, graine=0):
    m = bpy.data.materials.new("flamme")
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N["Principled BSDF"])
    a, em, tr, mx, lw = (N.new(k) for k in ("ShaderNodeAttribute", "ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeLayerWeight"))
    a.attribute_name = "couleur"
    em.inputs["Strength"].default_value = 1.35
    lw.inputs["Blend"].default_value = .32
    L.new(a.outputs["Color"], em.inputs["Color"])
    L.new(lw.outputs["Facing"], mx.inputs[0])
    L.new(em.outputs[0], mx.inputs[1])
    L.new(tr.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs["Surface"])
    langues = [(0, 0, 1.0, 1.0), (.42, -.1, .62, .66), (-.46, .1, .55, .72), (.1, -.42, .42, .6)]
    for i, (x, y, hh, rr) in enumerate(langues):
        t = np.linspace(0, 1, 60)
        a_ = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        T, A = np.meshgrid(t, a_, indexing="ij")
        R = r * rr * .62 * np.sin(np.pi * np.clip(T, 0, 1) ** .62) ** .9 * (1 - .35 * T) + 1e-4
        ond = .24 * r * np.sin(T * 5.2 + graine + i * 2.1) * T
        P = np.stack([c[0] + x * r * (1 - .4 * T) + ond + R * np.cos(A) * (1 + .12 * np.sin(3 * A + T * 9)), c[1] + y * r + R * np.sin(A), c[2] + h * hh * T], -1).reshape(-1, 3)
        F = [(j * 48 + k, j * 48 + (k + 1) % 48, (j + 1) * 48 + (k + 1) % 48, (j + 1) * 48 + k) for j in range(59) for k in range(48)]
        tt = T.reshape(-1)
        col = melange(np.array([1, .46, .05]), np.array([.90, .055, .002]), lisse(.10, .85, tt))
        objet("flamme", P, np.array(F), m, col)
    l = bpy.data.lights.new("feu", "POINT")
    l.energy, l.color, l.shadow_soft_size = 32, (1, .42, .12), .10
    o = bpy.data.objects.new("feu", l)
    o.location = (c[0], c[1], c[2] + h * .42)
    bpy.context.collection.objects.link(o)


def assise(z, r, h, n, dec, graine, ep=.11, ton=1.0, saut=(), **k):
    """Une rangée de pierres en cercle."""
    for i in range(n):
        if i in saut:
            continue
        a = 2 * math.pi * (i + dec) / n
        if math.sin(a) > .55:
            continue
        w = math.pi * r / n * 1.02
        pierre("a", (r * math.cos(a), r * math.sin(a), z + h / 2), (ep / 2 * 1.1, w, h / 2 * 1.02), graine * 40 + i, rot(0, 0, math.degrees(a)), rayon=.30, force=.13, pas=.0105, ton=ton, **k)


def sentinelle():
    _, v, f = butte(23, .42, .80, force=.075, taille=.45, mousse=.25, lichen=.35)
    herbe(v, f, 1500, 3, .075)
    z, r = .36, .335
    for k in range(11):
        h = .098
        rr = r * (1 - .022 * k)
        assise(z, rr, h, 12, .5 * (k % 2), k + 1, ton=1.05, lichen=.3)
        z += h
    noir = matiere("noir", (.004, .004, .005), 1)
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=.31, radius2=.24, depth=z - .30, location=(0, 0, (z + .36) / 2))
    bpy.context.object.data.materials.append(noir)
    # Meurtrière : une fente sombre, bordée de deux pierres claires.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(.03, -.335, .98), scale=(.052, .10, .20))
    bpy.context.object.data.materials.append(noir)
    # Encorbellement, chemin de ronde, créneaux.
    assise(z, .305, .085, 12, .25, 31, ep=.17)
    z += .083
    assise(z, .355, .095, 14, .1, 32, ep=.17)
    z += .093
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.33, depth=.03, location=(0, 0, z))
    bpy.context.object.data.materials.append(noir)
    assise(z, .385, .10, 14, .6, 33, ep=.11)
    z += .098
    for i in range(7):
        a = 2 * math.pi * (i + .25) / 7
        pierre("m", (.385 * math.cos(a), .385 * math.sin(a), z + .062), (.055, .098, .068), 900 + i, rot(0, 0, math.degrees(a)), rayon=.28, force=.13, pas=.010, ton=1.1)
    fer = matiere("fer", (.045, .042, .042), .55, 1)
    for i in range(8):
        a = 2 * math.pi * i / 8
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.012, depth=.24, location=(.15 * math.cos(a), .15 * math.sin(a), z + .10), rotation=(0, .22, a))
        bpy.context.object.data.materials.append(fer)
    for zz, rr in ((z + .20, .178), (z + .10, .152)):
        bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=.013, location=(0, 0, zz))
        bpy.context.object.data.materials.append(fer)
    for i in range(5):
        a = i * 1.26
        bois(f"b{i}", (.05 * math.cos(a), .05 * math.sin(a), z + .09), (.028, .028, .13), 50 + i, rot(24 * math.cos(a), 24 * math.sin(a), 0), .35)
    flamme((0, 0, z + .15), .185, .52, 1.3)
    camera((0, 0, 1.14), 2.76, 6)


# ---------------------------------------------------------------- 4. Gardien : la porte de pierre et sa cloche
def tour(profil, m, n=96, nom="tour", loc=(0, 0, 0)):
    """Pièce tournée autour de l'axe vertical."""
    p = np.array(profil, float)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    V = np.stack([p[:, :1] * np.cos(a), p[:, :1] * np.sin(a), np.repeat(p[:, 1:], n, 1)], -1).reshape(-1, 3) + np.asarray(loc)
    k = len(p)
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
    o = objet(nom, V, np.array(F), m)
    s = o.modifiers.new("s", "SUBSURF")
    s.levels = s.render_levels = 2
    return o


def tube(pts, r, m, ferme=False, nom="tube"):
    c = bpy.data.curves.new(nom, "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = "3D", 1, 6, 8
    s = c.splines.new("NURBS")
    s.points.add(len(pts) - 1)
    r = np.broadcast_to(r, len(pts))
    for p, q, e in zip(s.points, pts, r):
        p.co = (*q, 1)
        p.radius = float(e)
    s.use_endpoint_u, s.order_u, s.use_cyclic_u = True, 3, ferme
    o = bpy.data.objects.new(nom, c)
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    return o


def cloche(c, e, m):
    x, y, z = c
    tour([(.96 * e, -1.10 * e), (1.0 * e, -1.05 * e), (.95 * e, -.92 * e), (.80 * e, -.68 * e), (.68 * e, -.25 * e), (.61 * e, .15 * e), (.50 * e, .42 * e), (.30 * e, .58 * e), (.01 * e, .62 * e)], m, loc=c)
    tour([(.93 * e, -1.10 * e), (.75 * e, -.7 * e), (.6 * e, -.2 * e), (.5 * e, .3 * e), (.01, .5 * e)], m, loc=c)
    for zz, rr in ((-.82, .905), (.10, .64), (.17, .63)):
        bpy.ops.mesh.primitive_torus_add(major_radius=rr * e, minor_radius=.022 * e, location=(x, y, z + zz * e), major_segments=80)
        bpy.context.object.data.materials.append(m)
    tube([(x + .16 * e * math.cos(t), y, z + .62 * e + .22 * e * math.sin(t)) for t in np.linspace(0, math.pi, 12)], .055 * e, m)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.19 * e, location=(x + .03 * e, y, z - 1.18 * e))
    bpy.context.object.data.materials.append(m)
    bpy.context.object.data.shade_smooth()


def gardien():
    _, v, f = butte(37, .42, .92, force=.075, taille=.45, neige=.50, lichen=.2, froid=.45)
    ri, re, prof, z0 = .40, .685, .20, .40
    rm = (ri + re) / 2
    zc = z0 + 4 * .155
    for s in (-1, 1):
        for k in range(4):
            d = .028 * (-1) ** (k + (s > 0))
            pierre("j", (s * (rm + d * .3), 0, z0 + .155 * (k + .5)), ((re - ri) / 2 + .012 + abs(d) * .3, prof, .0795), 300 + k + (s > 0) * 10, rot(0, 0, 1.5 * (-1) ** k), rayon=.20, force=.10, pas=.0125, ton=1.08, lichen=.3)
        pierre("i", (s * (rm + .01), 0, zc + .028), ((re - ri) / 2 + .05, prof + .03, .040), 330 + (s > 0), rayon=.25, force=.09, pas=.011, ton=1.2, neige=.35)
    n = 9
    for i in range(n):
        a = math.pi * (i + .5) / n
        cle = i == n // 2
        r = rm + (.045 if cle else 0) + .010 * (-1) ** i
        w = math.pi * rm / n / 2 * .985
        pierre("v", (r * math.cos(a), -.03 if cle else 0, zc + .068 + r * math.sin(a)), (((re - ri) / 2 + (.035 if cle else 0)), prof + (.03 if cle else 0), w), 350 + i, rot(0, -math.degrees(a), 0), rayon=.17, force=.09, pas=.0125, ton=1.25 if cle else 1.08, neige=.6 if 1 < i < n - 2 else 0, lichen=.3, coin=1 / r)
    for i, (y, z, l) in enumerate([(-.62, .30, .46), (-.42, .37, .43), (-.20, .44, .41)]):
        pierre("s", (.0, y, z), (l, .16, .055), 380 + i, rot(0, 0, 2 * i - 2), rayon=.3, force=.12, pas=.013, ton=1.2, neige=.18)
    fer = matiere("fer", (.05, .048, .048), .5, 1)
    tube([(0, 0, zc + .068 + ri + .02), (0, 0, zc + ri - .02)], .016, fer)
    bronze = matiere("bronze", (.20, .125, .055), .34, 1, usure=.55)
    cloche((0, 0, zc + .20), .205, bronze)
    for i, (x, y, s) in enumerate([(-.78, -.30, .10), (.80, -.22, .12), (.62, -.48, .07)]):
        pierre(f"p{i}", (x, y, .36 + s * .3), (s * 1.2, s, s * .85), 400 + i, rot(9, 12, 60 * i), force=.16, neige=.4)
    camera((0, 0, .87), 2.26, 8)


# ---------------------------------------------------------------- 5. Champion : le bouquetin de laiton
def bouquetin(ech=1.0, pas=.0068):
    """Rend (sommets, faces) d'un bouquetin debout, tourné vers la droite, pattes avant plus hautes."""
    def corps(p):
        q = np.c_[p[:, 0], np.abs(p[:, 1]), p[:, 2]]
        # Le tronc : garrot haut, ventre qui remonte vers le flanc.
        d = ellipsoide(p, (-.03, 0, .665), (.36, .150, .158), rot(0, -5, 0))
        d = smin(d, ellipsoide(p, (.20, 0, .655), (.175, .158, .205), rot(0, 12, 0)), .07)
        d = smin(d, ellipsoide(p, (-.265, 0, .655), (.175, .150, .165), rot(0, 14, 0)), .06)
        d = smin(d, ellipsoide(p, (.155, 0, .815), (.13, .060, .055), rot(0, -16, 0)), .06)
        # L'encolure, large à la base, et la tête courte au front bombé.
        d = smin(d, capsule(p, (.255, 0, .745), (.415, 0, 1.000), .150, .088), .07)
        d = smin(d, ellipsoide(p, (.330, 0, .800), (.105, .088, .165), rot(0, 28, 0)), .05)
        d = smin(d, ellipsoide(p, (.435, 0, 1.065), (.100, .074, .082), rot(0, 28, 0)), .035)
        d = smin(d, capsule(p, (.470, 0, 1.050), (.605, 0, .965), .066, .044), .035)
        d = smin(d, ellipsoide(p, (.618, 0, .955), (.047, .043, .040), rot(0, 30, 0)), .018)
        d = smin(d, ellipsoide(q, (.420, .040, 1.020), (.060, .034, .048)), .025)                 # ganaches
        d = smin(d, capsule(q, (.448, .052, 1.092), (.505, .050, 1.070), .017, .012), .014)       # arcade
        d = np.maximum(d, -ellipsoide(q, (.489, .069, 1.052), (.022, .016, .014), rot(0, 26, 0))) # orbite
        d = np.minimum(d, ellipsoide(q, (.488, .054, 1.051), (.0165, .0165, .0135)))              # œil
        d = np.maximum(d, -ellipsoide(q, (.645, .024, .966), (.013, .010, .008), rot(0, 40, 0)))  # naseau
        d = np.maximum(d, -capsule(q, (.655, .022, .938), (.575, .054, .955), .0045, .0035))      # bouche
        d = smin(d, capsule(p, (.545, 0, .935), (.520, 0, .800), .034, .009), .025)               # barbiche
        d = smin(d, capsule(q, (.392, .058, 1.088), (.300, .150, 1.085), .021, .009), .016)       # oreilles
        d = smin(d, capsule(p, (-.415, 0, .745), (-.475, 0, .705), .032, .016), .03)              # queue
        for s, dx in ((1, .055), (-1, -.055)):
            r = np.c_[p[:, 0] - dx, p[:, 1] * s, p[:, 2]]
            d = smin(d, ellipsoide(r, (-.285, .080, .565), (.125, .068, .170), rot(0, 14, 0)), .045)   # cuisse
            d = smin(d, capsule(r, (-.265, .095, .455), (-.325, .098, .295), .066, .036), .035)        # jambe
            d = smin(d, ellipsoide(r, (-.346, .098, .268), (.036, .030, .044), rot(0, -18, 0)), .014)  # jarret
            d = smin(d, capsule(r, (-.340, .098, .262), (-.312, .098, .095), .0275, .0245), .012)      # canon
            d = smin(d, ellipsoide(r, (-.308, .098, .082), (.033, .031, .030)), .012)                  # boulet
            d = np.minimum(d, sabot(r, -.292, .098, .0))
            r = np.c_[p[:, 0] + dx * .8, p[:, 1] * s, p[:, 2] - (.05 if s < 0 else 0)]
            d = smin(d, ellipsoide(r, (.225, .092, .610), (.085, .064, .165), rot(0, 16, 0)), .04)     # épaule
            d = smin(d, capsule(r, (.262, .096, .500), (.268, .098, .345), .057, .037), .035)          # avant-bras
            d = smin(d, ellipsoide(r, (.272, .098, .328), (.037, .034, .040)), .014)                   # genou
            d = smin(d, capsule(r, (.270, .098, .315), (.266, .098, .195), .0275, .0245), .012)
            d = smin(d, ellipsoide(r, (.268, .098, .182), (.033, .031, .030)), .012)
            d = np.minimum(d, sabot(r, .284, .098, .10))
        return d

    def sabot(r, x, y, z):
        """Deux onglons, larges en bas, fendus au milieu."""
        h = np.clip((r[:, 2] - z) / .085, 0, 1)
        d = boite(np.c_[(r[:, 0] - x - .012 * (1 - h)) / (1.18 - .34 * h), np.abs(r[:, 1] - y) / (1.12 - .22 * h), r[:, 2]], (0, .018, z + .036), (.037, .0145, .036), .010)
        return d

    def cornes(p):
        y = np.abs(p[:, 1])
        X, Z = p[:, 0] - .118, p[:, 2] - 1.115
        a = np.arctan2(Z, X)
        a = np.where(a < -2.2, a + 2 * np.pi, a)
        t = np.clip(a / math.radians(186), 0, 1)
        R = .325 - .030 * t
        aa = t * math.radians(186)
        cy = .046 + .125 * t ** 1.2
        e = .060 * (1 - t) ** .62 + .0065
        # Les nœuds : un bourrelet net sur la face avant, presque rien derrière, et la pointe lisse.
        dehors = np.hypot(X, Z) - R
        avant = lisse(-.6, .7, dehors / e)
        onde = (t * 1.0) ** .82 * 13.5
        creneau = np.exp(-(((onde % 1) - .5) / .19) ** 2)
        e = e * (.93 + .27 * creneau * (.18 + .82 * avant) * np.clip(1.15 - t * 1.35, 0, 1))
        dev = np.hypot(np.hypot(X - R * np.cos(aa), Z - R * np.sin(aa)), (y - cy) * 1.22)
        return (dev - e) * .75
    f = lambda p: smin(corps(p), cornes(p), .010)
    v, t = surface(f, (-.62, -.30, -.05), (.72, .30, 1.52), pas)
    v = adoucir(v, t, np.ones(len(v)), 2, .5)
    n = normales(v, t)
    # La main du sculpteur : un modelé large, et la toison peignée de l'encolure à l'épaule.
    toison = np.exp(-(((v - [.34, 0, .83]) * [5.2, 0, 4.4]) ** 2).sum(1)) * (v[:, 2] < 1.02)
    w = v @ rot(0, 32, 0).T
    meches = fbm(np.c_[w[:, 0] * 34, w[:, 1] * 34, w[:, 2] * 7], 2, 3)
    v = v + n * (.0045 * bruit(v * 9, 5) + .0018 * bruit(v * 24, 6) + .0085 * toison * meches)[:, None]
    return v * ech, t


def champion():
    def f(p):
        ax = .30 * p[:, 2] - .12
        r = np.hypot((p[:, 0] - ax * .35) * .92, p[:, 1] * 1.12) + .12 * bruit(p * [1.7, 1.7, .9], 51) + .05 * bruit(p * 4.5, 52)
        flanc = (r - (.86 - .62 * np.clip(p[:, 2], 0, 1.2) ** .8)) * .75
        # Deux marches : arrière basse, avant haute.
        palier = .60 + .17 * lisse(.00, .12, p[:, 0])
        d = -smin(-flanc, -(p[:, 2] - palier - .02 * bruit(p * 5, 53)), .05)
        return np.maximum(d, -p[:, 2])
    roche("rocher", f, (-1.2, -1.1, -.04), (1.2, 1.1, 1.1), force=.10, taille=.46, graine=51, neige=.52, lichen=.10, plat=0, froid=.9, ocre=.2)
    v, t = bouquetin()
    v = v @ rot(0, 0, 14)
    o = objet("bouquetin", v + [.0, -.02, .585], t, matiere("laiton-vieux", LAITON, .30, 1, bosse=.035, echelle=60, usure=.55))
    camera((0.02, 0, 1.00), 2.44, 5)


# ---------------------------------------------------------------- 6. Titan : le colosse qui porte la sphère
def anneau(c, r, larg, ep, axes, m, n=160):
    """Bande plate en cercle, comme les cercles d'une sphère armillaire."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    prof = np.array([(-1, -1), (-.82, -1.0), (.82, -1.0), (1, -1), (1, 1), (.82, 1.0), (-.82, 1.0), (-1, 1)]) * [larg / 2, ep / 2]
    V = np.stack([(r + prof[:, 1:2]) * np.cos(a), (r + prof[:, 1:2]) * np.sin(a), np.repeat(prof[:, :1], n, 1)], -1).reshape(-1, 3)
    k = len(prof)
    F = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % k) * n + (j + 1) % n, ((i + 1) % k) * n + j) for i in range(k) for j in range(n)]
    o = objet("anneau", V @ np.asarray(axes) + np.asarray(c), np.array(F), m)
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments, b.limit_method = ep * .22, 2, "ANGLE"
    return o


def sphere_armillaire(c, r, m, sombre):
    anneau(c, r, .085 * r / .38, .022, rot(0, 24, 0), m)
    anneau(c, r * .985, .040, .020, rot(90, 24, 0), m)
    anneau(c, r * .985, .040, .020, rot(90, 24, 62), m)
    anneau(c, r * .985, .040, .020, rot(90, 24, -62), m)
    anneau(c, r * .90, .075, .016, rot(20, 47, 0), m)
    for s in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.034, location=Vector(c) + Vector((math.sin(math.radians(24)), 0, math.cos(math.radians(24)))) * r * 1.03 * s)
        bpy.context.object.data.materials.append(m)
        bpy.context.object.data.shade_smooth()
    d = np.array([math.sin(math.radians(24)), 0, math.cos(math.radians(24))]) * r
    tube([np.array(c) - d, np.array(c), np.array(c) + d], .011, m)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r * .36, location=c, segments=64, ring_count=32)
    bpy.context.object.data.materials.append(m)
    bpy.context.object.data.shade_smooth()


def titan():
    cs, rs = (0, -.02, 1.735), .385

    def f(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]
        # Montagne : elle monte jusqu'à la taille.
        r = np.hypot(p[:, 0], p[:, 1] * 1.15) + .13 * bruit(p * [1.7, 1.7, .9], 61) + .05 * bruit(p * 4.2, 62)
        m = np.maximum((r - (.90 - .78 * np.clip(p[:, 2], 0, 1) ** .72)) * .75, p[:, 2] - .74)
        d = capsule(p, (0, .02, .45), (0, .0, .80), .235, .215)
        d = smin(d, ellipsoide(q, (.155, -.02, .93), (.215, .185, .165)), .07)          # poitrine
        d = smin(d, ellipsoide(q, (.13, -.155, .925), (.145, .065, .095)), .035)        # pectoraux
        d = smin(d, capsule(q, (.10, .06, 1.10), (.36, .03, 1.075), .095, .115), .07)   # trapèzes
        d = smin(d, ellipsoide(q, (.405, .0, 1.075), (.145, .140, .140)), .05)          # épaules
        d = smin(d, capsule(q, (.43, .0, 1.08), (.655, -.06, 1.235), .112, .098), .045) # bras
        d = smin(d, capsule(q, (.655, -.06, 1.235), (.425, -.05, 1.50), .098, .066), .04)
        d = smin(d, ellipsoide(q, (.408, -.055, 1.535), (.062, .098, .082), rot(0, 16, 0)), .03)  # paumes
        for k in range(4):                                                              # doigts, posés sur le cercle
            y0 = -.135 + .052 * k
            d = smin(d, capsule(q, (.424, y0, 1.585), (.436, y0 * 1.05, 1.665), .029, .027), .008)
            d = smin(d, capsule(q, (.436, y0 * 1.05, 1.665), (.418, y0 * 1.05, 1.735), .026, .021), .006)
        d = smin(d, capsule(q, (.400, -.150, 1.525), (.372, -.190, 1.610), .031, .023), .012)     # pouce
        d = smin(d, capsule(p, (0, .0, 1.05), (0, -.05, 1.17), .10, .09), .05)          # cou
        t = ellipsoide(p, (0, -.075, 1.245), (.116, .132, .140))                        # crâne
        t = smin(t, ellipsoide(p, (0, -.135, 1.175), (.094, .085, .085)), .03)          # mâchoire
        t = smin(t, boite(p, (0, -.186, 1.268), (.094, .030, .017), .013), .014)        # arcade
        t = smin(t, capsule(p, (0, -.208, 1.262), (0, -.240, 1.205), .014, .023), .010) # nez
        t = smin(t, ellipsoide(q, (.055, -.178, 1.200), (.030, .028, .022)), .018)      # pommettes
        t = smin(t, ellipsoide(p, (0, -.168, 1.095), (.088, .070, .120), rot(-14, 0, 0)), .02)   # barbe
        t = smin(t, capsule(q, (.012, -.222, 1.172), (.062, -.200, 1.135), .017, .010), .010)    # moustache
        for a_ in (.0, .035, .07):                                                              # mèches de la barbe
            t = np.maximum(t, -capsule(q, (.012 + a_ * .8, -.252 + a_ * .35, 1.125), (.008 + a_ * .45, -.245 + a_ * .3, .99), .0065, .005))
        t = np.maximum(t, -ellipsoide(q, (.044, -.214, 1.240), (.026, .026, .014)))             # orbites
        t = smin(t, boite(p, (0, -.075, 1.325), (.122, .135, .018), .014), .008)                # bandeau
        d = smin(d, t, .025)
        d = np.maximum(d, -(capsule(p, (0, -.225, .60), (0, -.215, .98), .016, .020)))  # ligne du torse
        for z in (.62, .72):
            d = np.maximum(d, -capsule(q, (0, -.232, z), (.13, -.205, z + .01), .013, .008))
        return np.maximum(smin(d, m, .13), -p[:, 2])
    v, t = surface(f, (-1.2, -1.05, -.03), (1.2, 1.05, 1.80), .0095)
    n0 = normales(v, t)
    corps = lisse(.66, .86, v[:, 2])
    tete = corps * np.exp(-((v - [0, -.12, 1.2]) ** 2 @ [30, 14, 22]))
    a, fa = facettes(v * [1, 1, 1.2], .42, 63)
    b, fb = facettes(v, .15, 64)
    c, fc = facettes(v, .065, 65)
    d = (1 - corps) * (.085 * a + .034 * b + .014 * c) + corps * (1 - .85 * tete) * (.022 * b + .011 * c) + .010 * (1 - tete) * fbm(v * 7, 4, 66)
    main = lisse(1.40, 1.50, v[:, 2]) * (np.abs(v[:, 0]) > .3)
    d = d * (1 - .8 * main)
    creux = ((1 - lisse(0, .1, fa)) * .8 * (1 - corps) + (1 - lisse(0, .1, fb)) * .45 * (1 - .8 * tete))
    v = adoucir(v + n0 * (d - .012 * creux)[:, None], t, 1 - .85 * tete, 1, .5)
    v[:, 2] = np.maximum(v[:, 2], 0)
    n = normales(v, t)
    col = teinte_roche(v, n, creux, 67, .15, .05, 1.05, .85)
    n2 = normales(adoucir(v, t, np.ones(len(v)), 10), t)
    k = lisse(.74, .82, n2[:, 2] + .22 * fbm(v * 2.6, 4, 68)) * (1 - .95 * tete)
    v = adoucir(v, t, k, 30)
    v[:, 2] += .020 * k
    col = melange(col, NEIGE, k)
    objet("titan", v, t, matiere("roche", bosse=.35, echelle=70), col, .86 - .3 * k)
    la = matiere("laiton-vieux", LAITON, .26, 1, bosse=.08, echelle=26, usure=.55)
    sphere_armillaire(cs, rs, la, None)
    camera((0, 0, 1.03), 2.5, 5)


# ---------------------------------------------------------------- 7. Légende : la montagne entière, et le soleil derrière
def relief(n=520, graine=4):
    """Une cime calculée : arêtes, puis pluie qui creuse (gouttes) et éboulis."""
    from numba import njit
    x = np.linspace(-1, 1, n)
    X, Y = np.meshgrid(x, x, indexing="ij")
    P = np.c_[X.ravel(), Y.ravel(), np.zeros(n * n)]
    w = .16 * np.c_[fbm(P * 1.7, 4, graine), fbm(P * 1.7 + 5, 4, graine + 1)]
    px, py = P[:, 0] + w[:, 0], P[:, 1] + w[:, 1]
    S0, S1, S2 = (.10, .06), (-.40, .02), (.55, .22)
    # (départ, arrivée, haut du départ, haut de l'arrivée, pente des faces)
    aretes = [(S0, (-.16, .10), 1.62, .98, 2.5), ((-.16, .10), S1, .98, 1.06, 2.3), (S1, (-.92, .28), 1.06, .16, 1.7), (S1, (-.62, -.62), 1.06, .12, 1.8),
              (S0, (.06, -.42), 1.62, .60, 2.2), ((.06, -.42), (-.12, -.92), .60, .12, 1.6), (S0, (.36, .12), 1.62, .84, 2.4), ((.36, .12), S2, .84, .88, 2.2), (S2, (.95, .10), .88, .14, 1.7),
              ((.36, .12), (.62, -.60), .84, .12, 1.8), (S0, (.10, .9), 1.62, .3, 2.0)]
    dent = .5 + .5 * fbm(P * 5.5, 4, graine + 7, crete=True)
    h = np.full(n * n, -9.0)
    for a, b, ha, hb, pente in aretes:
        a, b = np.array(a), np.array(b)
        d = b - a
        t = np.clip(((px - a[0]) * d[0] + (py - a[1]) * d[1]) / (d @ d), 0, 1)
        e = np.hypot(px - a[0] - t * d[0], py - a[1] - t * d[1])
        haut = ha + (hb - ha) * t ** .72 - .10 * dent * np.sin(np.pi * t)
        h = np.maximum(h, haut - pente * e ** .92)
    h = np.maximum(h, .09 + .05 * fbm(P * 2.2, 4, graine + 2))
    k = lisse(.12, .45, h)
    h = h + k * (.150 * fbm(P * np.array([3.4, 3.4, 1]), 6, graine + 3, crete=True) + .045 * fbm(P * 11, 4, graine + 4, crete=True))
    H = h.reshape(n, n)

    @njit(cache=True)
    def pluie(H, gouttes, graine):
        np.random.seed(graine)
        n = H.shape[0]
        for _ in range(gouttes):
            x, y = np.random.random() * (n - 3) + 1, np.random.random() * (n - 3) + 1
            dx = dy = 0.0
            v, eau, s = 1.0, 1.0, 0.0
            for _ in range(70):
                i, j = int(x), int(y)
                u, w = x - i, y - j
                a, b, c, d = H[i, j], H[i + 1, j], H[i, j + 1], H[i + 1, j + 1]
                gx = (b - a) * (1 - w) + (d - c) * w
                gy = (c - a) * (1 - u) + (d - b) * u
                z = a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + d * u * w
                dx, dy = dx * .08 - gx * .92, dy * .08 - gy * .92
                l = (dx * dx + dy * dy) ** .5
                if l < 1e-9:
                    break
                dx /= l
                dy /= l
                x2, y2 = x + dx, y + dy
                if x2 < 1 or y2 < 1 or x2 > n - 3 or y2 > n - 3:
                    break
                i2, j2 = int(x2), int(y2)
                u2, w2 = x2 - i2, y2 - j2
                z2 = H[i2, j2] * (1 - u2) * (1 - w2) + H[i2 + 1, j2] * u2 * (1 - w2) + H[i2, j2 + 1] * (1 - u2) * w2 + H[i2 + 1, j2 + 1] * u2 * w2
                dz = z2 - z
                cap = max(-dz, .0004) * v * eau * 7.0
                if s > cap or dz > 0:
                    m = min(dz, s) if dz > 0 else (s - cap) * .25
                    s -= m
                    sg = m
                else:
                    m = min((cap - s) * .28, -dz)
                    s += m
                    sg = -m
                H[i, j] += sg * (1 - u) * (1 - w)
                H[i + 1, j] += sg * u * (1 - w)
                H[i, j + 1] += sg * (1 - u) * w
                H[i + 1, j + 1] += sg * u * w
                v = max(0.2, (v * v - dz * 60)) ** .5
                eau *= .975
                x, y = x2, y2
    pluie(H, 150000, graine)
    return x, H


def legende():
    x, H = relief()
    n = len(x)
    from scipy.ndimage import gaussian_filter, map_coordinates
    H = gaussian_filter(H, .7)
    X, Y = np.meshgrid(x, x, indexing="ij")
    R = np.hypot(X, Y)
    ang = np.arctan2(Y, X)
    contour = lambda t: .90 + .055 * bruit(np.c_[np.cos(t) * 1.6, np.sin(t) * 1.6, np.full(np.shape(t), 2.0)], 3) + .022 * bruit(np.c_[np.cos(t) * 7, np.sin(t) * 7, np.full(np.shape(t), 5.0)], 4)
    bord = contour(ang.ravel())
    alt = lambda a, b: map_coordinates(H, [[(a + 1) / 2 * (n - 1)], [(b + 1) / 2 * (n - 1)]], order=1)[0]
    # Surface, puis la tranche ronde, coupée net comme les blocs de l'Atlas.
    V = np.c_[X.ravel(), Y.ravel(), H.ravel()]
    idx = np.arange(n * n).reshape(n, n)
    q = np.stack([idx[:-1, :-1], idx[1:, :-1], idx[1:, 1:], idx[:-1, 1:]], -1).reshape(-1, 4)
    q = q[(R.ravel()[q] < bord[q]).all(1)]
    f = np.r_[q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    nn = normales(V, f)
    lar = np.array([1, 1, 1.0])
    z = V[:, 2]
    br = fbm(V * 6, 5, 9)
    col = teinte_roche(V * 1.7, nn, np.zeros(len(V)), 71, .35, 0, .95)
    pre = lisse(.72, .88, nn[:, 2] + .15 * br) * lisse(.52, .34, z + .10 * br)
    col = melange(col, np.array([.075, .105, .030]) * (1 + .6 * bruit(V * 30, 4))[:, None], pre)
    nei = lisse(.40, .56, nn[:, 2] * .9 + .20 * br + .55 * (z - .72)) * lisse(.46, .66, z + .12 * br)
    col = melange(col, NEIGE, nei)
    objet("cime", V, f, matiere("roche", bosse=.25, echelle=120), np.clip(col, 0, 1), .86 - .3 * nei)
    m, k = 720, 26
    a = np.linspace(0, 2 * np.pi, m, endpoint=False)
    rb = contour(a) - .004
    top = map_coordinates(H, [(rb * np.cos(a) + 1) / 2 * (n - 1), (rb * np.sin(a) + 1) / 2 * (n - 1)], order=1) + .004
    T = np.linspace(0, 1, k)[:, None]
    zz = -.11 + (top[None] + .11) * T
    S = np.stack([np.broadcast_to(rb * np.cos(a), zz.shape), np.broadcast_to(rb * np.sin(a), zz.shape), zz], -1).reshape(-1, 3)
    cass, _ = facettes(S, .16, 77)
    cass2, _ = facettes(S, .06, 78)
    S[:, :2] *= (1 + (.045 * cass + .018 * cass2) * (1 - T.repeat(m, 1).ravel() ** 6) - .05 * (1 - T.repeat(m, 1).ravel()))[:, None]
    F = np.array([(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(k - 1) for j in range(m)])
    cs = teinte_roche(S * 2, normales(S, F[:, :3]), np.zeros(len(S)), 79, .3, 0, .85)
    objet("tranche", S * np.array([1, 1, 1]), F, matiere("roche", bosse=.25, echelle=120), np.clip(cs, 0, 1), .9)
    # Une forêt minuscule au pied.
    rng = np.random.default_rng(8)
    TV, TF, TC, o = [], [], [], 0
    pose = 0
    while pose < 900:
        px, py = rng.uniform(-.9, .9, 2)
        if math.hypot(px, py) > .88:
            continue
        i, j = int((px + 1) / 2 * (n - 1)), int((py + 1) / 2 * (n - 1))
        zb = H[i, j]
        if zb > .50 or nn[idx[i, j], 2] < .66 or bruit(np.array([[px * 4, py * 4, 3.0]]), 12)[0] < -.05:
            pose += .2
            continue
        ht = rng.uniform(.035, .062) * (1 - .5 * lisse(.25, .5, zb))
        for e in range(3):
            c = 7
            aa = np.linspace(0, 2 * np.pi, c, endpoint=False) + rng.random()
            rr = ht * .27 * (1 - e * .27)
            z0 = zb + ht * (.12 + .26 * e)
            TV.append(np.r_[np.c_[px + rr * np.cos(aa), py + rr * np.sin(aa), np.full(c, z0)], [[px, py, z0 + ht * .45]]])
            TF.append(np.array([(o + g, o + (g + 1) % c, o + c) for g in range(c)]))
            TC.append(np.tile(np.array([.018, .042, .022]) * rng.uniform(.7, 1.7), (c + 1, 1)))
            o += c + 1
        pose += 1
    objet("foret", np.concatenate(TV), np.concatenate(TF), matiere("herbe", rug=.6), np.concatenate(TC), .9, doux=False)
    # Le chemin : les lieux déjà gravis, reliés par des lanternes.
    pts = [(-.10, -.86), (.26, -.74), (.44, -.56), (.20, -.50), (-.08, -.52), (-.28, -.42), (-.12, -.30), (.10, -.27), (.17, -.17), (.05, -.10)]
    from scipy.interpolate import splprep, splev
    tck, _ = splprep(np.array(pts).T, s=0, k=3)
    lum = matiere("lanterne", (1, .6, .2), 1, emission=((1, .52, .16), 26))
    for u in np.linspace(.02, .97, 34):
        a_, b_ = splev(u, tck)
        bpy.ops.mesh.primitive_ico_sphere_add(radius=.0068, location=(a_, b_, alt(a_, b_) + .012), subdivisions=2)
        bpy.context.object.data.materials.append(lum)
    la = matiere("laiton-vieux", LAITON, .25, 1, bosse=.05, echelle=26, usure=.35)
    # Les lieux des grades passés, en tout petit : cairn, tour allumée, porte, bouquetin.
    def sommet(cx, cy, r=.12):
        g = [(alt(cx + i, cy + j), cx + i, cy + j) for i in np.linspace(-r, r, 25) for j in np.linspace(-r, r, 25)]
        return max(g)
    z, a_, b_ = sommet(-.40, .02)
    for i in range(5):
        pierre("tm", (a_, b_, z + .012 + .036 * i), (.036 - .001 * i, .036 - .001 * i, .019), 500 + i, rayon=.5, force=.12, ton=1.3)
    pierre("tm", (a_, b_, z + .20), (.047, .047, .020), 506, rayon=.4, force=.12, ton=1.3)
    for i in range(6):
        t = i * math.pi / 3 + .3
        pierre("tm", (a_ + .040 * math.cos(t), b_ + .040 * math.sin(t), z + .228), (.011, .011, .012), 510 + i, rayon=.3, force=.1, ton=1.4)
    bpy.ops.mesh.primitive_ico_sphere_add(radius=.020, location=(a_, b_, z + .25), subdivisions=3)
    bpy.context.object.data.materials.append(lum)
    z, a_, b_ = sommet(.55, .22, .10)
    v, t = bouquetin(.15, .016)
    objet("petit", v @ rot(0, 0, 10) + [a_ - .01, b_, z - .012], t, la)
    # Le soleil : sept rayons, un par grade.
    c, r = (.06, .30, 1.22), .62
    ax = rot(90, 0, 0)
    anneau(c, r, .040, .050, ax, la, 220)
    anneau(c, r * .885, .022, .016, ax, la, 220)
    for i in range(7):
        t = math.radians(-6 + 32 * i)
        d, p = np.array([math.cos(t), 0, math.sin(t)]), np.array([-math.sin(t), 0, math.cos(t)])
        l0, l1, w = r + .005, r + (.37 if i % 2 else .27), .050
        cc = np.array(c)
        y = np.array([0, .026, 0])
        A, B, C_, D = cc + d * l0, cc + d * (l0 + .10) + p * w, cc + d * l1, cc + d * (l0 + .10) - p * w
        M = cc + d * (l0 + .10)
        VV = np.array([A, B, C_, D, M - y, M + y])
        FF = np.array([(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (1, 0, 5), (2, 1, 5), (3, 2, 5), (0, 3, 5)])
        objet("rayon", VV, FF, la, doux=False)
    camera((0, 0, .97), 2.76, 10)


GRADES = {k: v for k, v in list(globals().items()) if k in ("eclaireur", "explorateur", "sentinelle", "gardien", "champion", "titan", "legende")}


def main():
    a = argparse.ArgumentParser()
    a.add_argument("noms", nargs="*")
    a.add_argument("--essai", action="store_true")
    a.add_argument("--spp", type=int, default=160)
    o = a.parse_args()
    for k in o.noms or GRADES:
        vider()
        lumiere()
        GRADES[k]()
        rendre(("essai-" if o.essai else "grade-") + k, 512 if o.essai else 1024, 40 if o.essai else o.spp)


if __name__ == "__main__":
    main()
