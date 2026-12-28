"""Les huit scènes plein écran de la région 1 (780 x 1688).

usage : scenes.py [--essai] [--spp N] nom...
  --essai : rendu à 40 % dans travail/, sans écrire de webp.
Avant : personnages.py et animaux.py (modèles dans travail/blend).
Chaque scène tient dans une fonction : décor proche (decors.py), relief réel derrière, lumière, caméra. L'œil est à l'origine du relief.
"""
from communs import *
import json
import bpy
from mathutils import Vector
from human import mat, mesh, grid, tube
import land
from land import RG, world
from decors import *
from scipy.ndimage import gaussian_filter

L, H = 780, 1688


# ------------------------------------------------------------------ outils de scène
def relief(lieu, cap, dh, col, D, arbres=5, taille=.24):
    """Relief réel vu de dh mètres au-dessus d'un lieu de la carte, regard au cap donné (degrés). Brume de couleur col à la distance D."""
    land.DENS = arbres
    p = next(q for q in RG['places'] if q['id'] == lieu)
    x, y, z = world(p['x'], p['y'])
    avant = set(bpy.data.objects)
    backdrop((x, y, z + dh / 100), cap, col, D, None, taille)
    return {o.name for o in bpy.data.objects if o not in avant}


def finir(png, bas=.62, force=.62, bloom=0.0, seuil=.75, rayon=9, teinte=(.02, .025, .03)):
    """Finition : halo doux des lumières, puis tiers bas assombri et adouci pour le texte."""
    a = np.asarray(Image.open(png).convert('RGB')).astype(np.float32) / 255
    h, w = a.shape[:2]
    # l'herbe du tiers bas perd son grain peu à peu : le texte s'y lit mieux et l'image pèse moins
    y = np.linspace(0, 1, h)[:, None, None]
    for s0, s1, q in ((.64, .72, 1.1), (.72, .84, 2.6), (.82, .95, 5.0)):
        k = np.clip((y - s0) / (s1 - s0), 0, 1)
        g = gaussian_filter(a, (q * h / 1688, q * h / 1688, 0))
        a = a * (1 - k) + g * k
    if bloom:
        s = np.clip((a.max(2, keepdims=True) - seuil) / (1 - seuil), 0, 1) * a
        k = h / 1688
        g = sum(gaussian_filter(s, (rayon * k * q, rayon * k * q, 0)) * p for q, p in ((1, .5), (3, .32), (8, .26)))
        a = 1 - (1 - a) * (1 - np.clip(g * bloom, 0, 1))
    y = np.linspace(0, 1, h)[:, None, None]
    t = np.clip((y - bas) / (1 - bas), 0, 1)
    t = t * t * (3 - 2 * t)
    a = a * (1 - force * t) + np.array(teinte) * force * t * .55
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


# ------------------------------------------------------------------ les scènes
def clairiere():
    """Soir, sous-bois ouvert : le renard gris-brume nous regarde, le porteur est de dos."""
    FOG = (.205, .145, .080)
    ec = mat('ecorce', (.085, .060, .043), .95, bump=1.0, scale=11, var=.38)
    sol = mat('humus', (.052, .040, .026), .96, bump=1, scale=14, var=.45)
    f = lambda X, Y: .10 * bruit2(X, Y, .55, 2) + .030 * bruit2(X, Y, 2.6, 5) + .012 * bruit2(X, Y, 9, 6) + np.clip(np.abs(X) - 1.6, 0, 9) * .05 - np.clip(-3.0 - Y, 0, 9) * .30
    _, X, Y, Z = terrain(f, -12, 12, -6, 40, 420, sol, 'humus')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    r = np.random.default_rng(12)
    gauche = [(-1.75, .2, .24), (-2.35, 2.9, .27), (-3.6, 5.5, .30), (-1.35, 7.4, .22), (-4.6, 9, .3), (-2.4, 11.5, .27)]
    droite = [(1.72, -.9, .22), (2.45, 3.2, .30), (1.75, 6.4, .21), (3.8, 6.0, .3), (2.9, 9.8, .26), (4.9, 12, .3)]
    loin = [(r.uniform(-10, 10), r.uniform(12, 34), r.uniform(.18, .32)) for _ in range(44)]
    for i, (x, y, q) in enumerate(gauche + droite + [p for p in loin if abs(p[0] - .35) > .055 * p[1]]):
        o = fut(17 if y < 12 else 20, q, i, ec)
        o.location = (x, y, h(x, y) - .05)
        o.rotation_euler = (r.normal(0, .015), r.normal(0, .02), 0)
    # couronnes : conifères à tronc nu, et jeunes sapins
    cour = collection_cachee('couronnes', [conifere(17, 30 + i, (.055, .080, .030), .42, .8, .20) for i in range(2)])
    P = [(x, y, h(x, y)) for x, y, _ in gauche[1:] + droite[1:] + loin[:26]]
    inst(np.array(P), r.uniform(.9, 1.15, len(P)), cour, .02)
    jeune = collection_cachee('jeunes', [conifere(2.6, 40 + i, (.060, .095, .034), .03, 1.6, .26) for i in range(2)])
    P = [(-2.6, 1.4), (2.9, 1.5), (-3.2, 7.4), (3.3, 7.8), (-5.0, 11), (5.4, 9.8), (.9, 17), (-1.6, 19), (4.0, 17), (-6, 16)]
    inst(np.array([(x, y, h(x, y) - .03) for x, y in P]), r.uniform(.5, 1.15, len(P)), jeune, .03)
    vide_perso = np.hypot(X - .60, (Y - .35) * .55) > .62
    b = bruit2(X, Y, 1.1, 9)
    semer(touffes('herbe', (.085, .095, .030), .08, .26, 26, 4, 1), X, Y, Z, np.clip(b + .9, .05, 2) * (Y > -4.6) * (Y < 14) * (.25 + .75 * vide_perso) * np.exp(-np.clip(Y - 2, 0, 99) / 7), 9000, .5, 1.25, 1)
    semer(fougeres(), X, Y, Z, np.clip(-b + .3, 0, 2) * (np.abs(X - .2) > 1.0 + .06 * Y) * (Y > -3) * (Y < 13), 190, .5, 1.05, 2, .15)
    semer(cailloux('cailloux', (.13, .125, .115)), X, Y, Z, (np.abs(X) > .5) * (Y > -4.5) * (Y < 8) * 1.0, 70, .05, .22, 3, .4)
    importer('porteur-aucune', (-.62, -.35, h(-.62, -.35)), 163, 1.07)
    importer('renard-clairiere', (.62, .35, h(.62, .35) - .005), 8, 1.95)
    # lucioles
    lu = mat('luciole', (1, .8, .3), 1, emit=((1.0, .80, .12), 5), var=0)
    n = 0
    while n < 85:
        x, y, z = r.normal(.1, 1.7), r.uniform(-2.4, 9), r.gamma(3, .42)
        if z > 3.4 or np.hypot(x + .62, y + .35) < .5 or (abs(x - .62) < .3 and y < .6 and z < 1):
            continue
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r.uniform(.006, .012) * (1 + .06 * max(y, 0)), location=(x, y, h(x, y) + .12 + z))
        bpy.context.object.data.materials.append(lu)
        n += 1
        if n % 6 == 0:
            lampe((x, y, h(x, y) + .12 + z), 1.6, (.85, 1, .35), .03, 'luciole')
    ciel_degrade([(0, (.78, .42, .17)), (.10, (.66, .40, .22)), (.35, (.26, .29, .32)), (1, (.10, .16, .24))], .62, soleil=(4, 7, (.9, .42, .12), 20))
    sun(11, 6, 5.0, (1, .55, .24), .03)
    panneau((-3.2, -4.0, 3.4), (.4, .3, .5), 120, (.60, .78, 1), 2.4)
    for k in ('humus', 'ecorce*', 'aiguilles*', 'herbe', 'fougeres', 'cailloux'):
        brume([k], FOG, 75)
    cam((.02, -6.0, 1.55), (0, 0, 1.02), 27, (L, H))
    return dict(exposition=.35, bloom=.9, seuil=.70, force=.72)


def halte():
    """Jour : la tente d'Osmin, le carnet posé sur la caisse, Osmin de dos."""
    loin = relief('halte', 225, 80, (.50, .50, .52), 21000)
    s = Sol(graine=5)
    groupe(tente, loc=s.p(.72, 1.55, -.03), rot=24)
    de = bpy.data.lights.new('dans-la-tente', 'POINT')                         # le jour traverse la toile : dedans il fait sombre, pas noir
    de.color, de.energy, de.shadow_soft_size = (1, .74, .48), 7, .35
    dd = bpy.data.objects.new('dans-la-tente', de)
    dd.location = Vector(s.p(.72, 1.55)) + Vector((0, 0, .95))
    bpy.context.scene.collection.objects.link(dd)
    importer('osmin', s.p(-.68, .10), 160, 1.05)
    groupe(caisse, loc=s.p(.46, -.95, -.02), rot=-9)
    z = s.h(.46, -.95) + .36
    e = groupe(carnet, loc=(.44, -.98, z + .062), rot=-5, ech=1.45)
    e.rotation_euler[0] = math.radians(17)
    cu = mat('cale', (.12, .07, .04), .8, bump=.6, scale=30)
    boite((.44, -.83, z + .045), (.36, .07, .07), cu, (0, 0, -5), .01)
    pre_devant(s, ((.46, -1.05, .46), (-.06, -1.08, .34), (-.03, -1.45, .30), (.02, -1.80, .24)))
    groupe(gamelle, loc=s.p(-.06, -1.02))
    sky(24, -112, .23)
    soleils(loin, 24, -112, 5.6, (1, .74, .50), .02, 5.0, 26, -120)
    cam((.10, -6.0, 1.75), (0, 0, .98), 27, (L, H))
    return dict(exposition=.50, force=.45)


def gamelle():
    fe = mat('fer-blanc', (.30, .29, .27), .38, .9, bump=.25, scale=30, var=.2)
    r = [(0, .004), (.085, .004), (.095, .02), (.098, .13), (.103, .135), (.092, .13), (.088, .02), (0, .014)]
    P = np.array([[(q * math.cos(a), q * math.sin(a), z) for a in np.linspace(0, PI2, 40, endpoint=False)] for q, z in r])
    grid('gamelle', P, fe, close=True)
    tube('anse', [(.1 * math.cos(a), .0, .13 + .11 * math.sin(a)) for a in np.linspace(0, math.pi, 14)], .003, fe)


def pre_devant(s, vides=((.36, .22, .75),)):
    """Devant la saillie, le pré descend jusqu'à nous : le bas de l'image vit au lieu de se boucher."""
    libre = lambda X, Y: np.min([np.hypot(X - x, Y - y) > q for x, y, q in vides], 0)      # l'herbe laisse leur place aux objets posés
    te = mat('pre', (.050, .046, .026), .95, bump=1, scale=10, var=.38)
    k = (s.Y < -1.4) & (s.Y > -3.2) & (np.abs(s.X) < 2.2)
    z0 = float(np.percentile(s.Z[k & (s.Y > -2.2)], 92)) + .02
    f = lambda X, Y: z0 + .05 * bruit2(X, Y, .8, 4) + .015 * bruit2(X, Y, 4, 3) - .05 * np.clip(-1.9 - Y, 0, 9) - .5 * np.clip(Y + 1.2, 0, 9)
    _, X, Y, Z = terrain(f, -4, 4, -6, -.6, 300, te, 'pre')
    b = bruit2(X, Y, 1.3, 4)
    semer(touffes('herbe-haute', (.100, .105, .040), .10, .34, 26, 4, 1), X, Y, Z, np.clip(b + 1.1, .45, 2) * (Y > -5.2) * (Y < -.95) * libre(X, Y), 13000, .55, 1.35, 5)
    b = bruit2(s.X, s.Y, 1.3, 4)
    semer(touffes('herbe-pres', (.100, .105, .040), .10, .34, 26, 4, 2), s.X, s.Y, s.Z, np.clip(b + .75, .04, 2) * (s.Y < -.55) * (s.Y > -1.7) * (np.abs(s.X) < 3) * libre(s.X, s.Y), 1500, .55, 1.3, 6)


def bivouac():
    """Nuit : petit feu, porteur assis de dos sur une souche couchée, renard en rond, voie lactée."""
    relief('clairiere', 315, 110, (.016, .030, .044), 7500)
    s = Sol(graine=8)
    a = importer('assis', s.p(-.56, -.30), 150)
    tr = mat('ecorce', (.085, .060, .042), .95, bump=1.0, scale=11, var=.38)
    o = fut(1.75, .205, 3, tr)
    o.location = (.04 + .875, .20, .205)
    o.rotation_euler = (0, math.radians(-90), 0)
    o.parent = a
    groupe(feu, 1.0, 58, loc=s.p(.36, .22, -.01))
    pre_devant(s)
    importer('renard-couche', s.p(1.10, .50, .005), 2, 1.60)
    ciel_degrade([(0, (.050, .085, .115)), (.10, (.026, .052, .080)), (.45, (.0065, .015, .032)), (1, (.0025, .0060, .015))], 1.0, etoiles=9.0, dens=120, voie=.16)
    sun(38, -52, .75, (.60, .78, 1), .01)
    panneau((-2.6, 2.2, 2.7), (-.5, -.2, .8), 70, (.50, .72, 1), 1.0)
    panneau((-2.4, -4.6, 2.6), (-.4, -.2, .7), 16, (.50, .70, 1), 2.0)
    panneau((2.6, -5.6, 3.4), (.1, -3.0, -.1), 72, (.52, .72, 1), 2.6)           # la lune sur l'herbe
    cam((.06, -6.0, 1.62), (.06, 0, 1.06), 27, (L, H))
    return dict(exposition=.55, bloom=.75, seuil=.72, force=.40, bas=.68)


def atelier():
    """Jour doré : le moulin et sa roue à aubes au bord du bief, Balt de dos."""
    loin = relief('atelier', 180, 60, (.62, .50, .38), 11000)
    M = matieres_batiment()
    te = mat('pre', (.070, .064, .034), .95, bump=1, scale=10, var=.38)
    rot = 60                                     # axe de la roue et du moulin
    W = np.array([.72, 7.5])                     # pied de la roue
    ax, am = np.array([math.cos(math.radians(rot)), math.sin(math.radians(rot))]), np.array([-math.sin(math.radians(rot)), math.cos(math.radians(rot))])
    d = lambda X, Y: (X - W[0]) * ax[0] + (Y - W[1]) * ax[1]
    q = lambda X, Y: (X - W[0]) * am[0] + (Y - W[1]) * am[1]
    # le bief : il longe la roue, puis tourne et descend vers nous à droite
    from scipy.interpolate import splprep, splev
    from scipy.spatial import cKDTree
    pts = [W + am * 11, W + am * 6, W + am * 2.5, W, W - am * 1.2, (2.15, 5.7), (2.05, 4.0), (1.62, 2.2), (1.45, .4), (1.62, -1.6), (1.9, -4.2)]
    t, _ = splprep(np.array(pts, float).T, s=0)
    axe = np.array(splev(np.linspace(0, 1, 900), t)).T
    arbre = cKDTree(axe)

    def ecart(X, Y):
        X, Y = np.asarray(X, float), np.asarray(Y, float)
        return arbre.query(np.c_[X.ravel(), Y.ravel()])[0].reshape(X.shape)
    f = lambda X, Y: .05 * bruit2(X, Y, .7, 4) + .012 * bruit2(X, Y, 5, 3) - .55 * np.exp(-(ecart(X, Y) / .74) ** 4) - .06 * np.exp(-(np.clip(ecart(X, Y) - .8, 0, 9) / 1.2) ** 2) + .10 * np.clip(d(X, Y) - 1, 0, 40) - np.clip(-2.9 - Y, 0, 9) * .5
    _, X, Y, Z = terrain(f, -11, 11, -6, 28, 440, te, 'pre')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    N_ = np.gradient(axe, axis=0)
    N_ = np.c_[N_[:, 1], -N_[:, 0]] / np.linalg.norm(N_, axis=1, keepdims=True)
    P = np.array([[(*(p + n * k * .95), -.165 + .006 * math.sin(i * .34 + 5 * k) + .004 * math.sin(i * .9 - 9 * k)) for k in np.linspace(-1, 1, 24)] for i, (p, n) in enumerate(zip(axe, N_)) if p[1] > -3.4])
    ea = mat('bief', (.020, .038, .040), .07, var=.1, bump=.25, scale=7)
    grid('bief', P, ea)
    c = W + ax * (2.3 + .62) - am * .95
    groupe(maison, M, 4.6, 4.4, 2.6, 2.35, loc=(*c, .03), rot=rot, porte_x=-.9, fen=(1.1,), neuf=.30, graine=3, cheminee=True, fen_pignon=((-1, -1.45, 1.55),))
    groupe(roue_et_auge, M, loc=(*W, .14), rot=rot)
    ec = mat('ecume', (.72, .74, .74), .6, var=.1, bump=1, scale=22)
    r = np.random.default_rng(2)
    for i in range(60):
        p = W - am * r.gamma(2, .45) + ax * r.normal(0, .30)
        k = r.uniform(.03, .10)
        roche((*p, -.15), (k * 1.7, k * 1.7, k * .5), ec, i, 2, .3, False)
    libre = ~((np.abs(d(X, Y) - 2.9) < 2.5) & (np.abs(q(X, Y) + .95) < 2.4))
    semer(touffes('herbe', (.150, .138, .042), .07, .20, 26, 4, 1), X, Y, Z, (ecart(X, Y) > .86) * (Y > -3.6) * np.exp(-np.clip(Y - 1, 0, 99) / 6) * (.3 + np.clip(bruit2(X, Y, 1.2, 5) + .8, 0, 2)) * libre, 12000, .5, 1.25, 1)
    semer(touffes('joncs', (.130, .135, .042), .25, .60, 20, 3, 4, (.05, .35)), X, Y, Z, np.exp(-((ecart(X, Y) - .90) / .12) ** 2) * (Y < 14) * np.clip(bruit2(X, Y, 1.6, 8), 0, 2), 170, .6, 1.1, 2)
    semer(cailloux('cailloux', (.24, .22, .19)), X, Y, Z, np.exp(-((ecart(X, Y) - .80) / .13) ** 2) * (Y > -3) * libre, 300, .07, .34, 3, .4)
    sa = collection_cachee('sapins-pres', [conifere(9, 50 + i, (.060, .088, .034), .06, 1.0, .19) for i in range(3)])
    P = [(-4.6, 14.5), (-6.4, 16), (-3.4, 19), (5.6, 17.5), (4.6, 21), (-7.8, 20), (-5.4, 22), (7.5, 19), (-1.4, 23)]
    inst(np.array([(x, y, h(x, y) - .05) for x, y in P]), r.uniform(.75, 1.25, len(P)), sa, .02)
    # bûches près de Balt
    bu = mat('ecorce', (.095, .068, .046), .95, bump=1, scale=12, var=.35)
    co = mat('coupe', (.40, .27, .15), .85, bump=.6, scale=30, var=.25)
    for i, (x, y, z) in enumerate([(-1.60, 1.9, .12), (-1.33, 1.93, .12), (-1.46, 1.9, .35), (-1.88, 1.86, .12), (-1.74, 1.9, .35)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.135, depth=1.0 + .1 * (i % 3), location=(x, y, z + h(-1.6, 1.9)), rotation=(math.radians(90), 0, math.radians(-12)))
        o = bpy.context.object
        o.data.materials.append(bu)
        o.data.materials.append(co)
        for g in o.data.polygons:
            g.material_index = 1 if len(g.vertices) > 4 else 0
    importer('balt', (-.62, -.10, h(-.62, -.10)), 166, 1.0)
    sky(17, -98, .22)
    soleils(loin, 19, -112, 6.4, (1, .62, .33), .025, 5.6, 22, -118)
    brume(['aiguilles*', 'ecorce-sapin'], (.40, .34, .28), 330)
    cam((.12, -6.0, 1.70), (0, 0, 1.04), 27, (L, H))
    return dict(exposition=.45, force=.72)


def belvedere():
    """Grand panorama : le lac, les versants, Solenne et sa lanterne."""
    loin = relief('vigie', 282, 190, (.60, .51, .46), 24000, 6)
    s = Sol(graine=11)
    pre_devant(s)
    importer('solenne', s.p(.26, .10), 134)
    from roc import pierre_brute
    ga = pierre_brute(mat('cairn', (.23, .21, .18), .95, bump=None, var=.16), .35, .6)
    x, y, z = -1.12, .35, s.h(-1.12, .35)
    for i, (w, q) in enumerate(((.62, .20), (.52, .18), (.44, .17), (.35, .14), (.27, .13), (.19, .12), (.12, .12))):
        o = roche((0, 0, 0), (w * (1 + .16 * math.sin(i * 5.1)), w * (.84 + .12 * math.cos(i * 3.7)), q * 1.22), ga, 40 + i, 5, .15)
        o.location = (x + .035 * math.sin(i * 2.3), y + .02 * math.cos(i * 1.9), z + q * .42)
        o.rotation_euler = (.07 * math.sin(i * 4.1), .08 * math.cos(i * 2.7), i * 2.4)
        z += q * .84
    sky(13, 66, .25)
    soleils(loin, 16, 74, 6.2, (1, .60, .34), .02, 5.6, 22, 128)
    cam((.05, -6.0, 1.95), (0, 0, .96), 27, (L, H))
    return dict(exposition=.55, force=.45)


def cercle_de_pierres(chaude=6, centre=(.15, 5.2), rayon=3.9, ech=1.0, depart=18):
    """Dix pierres levées ; une seule porte une veine. Rend la liste des pierres."""
    r = np.random.default_rng(5)
    os_ = []
    for i in range(10):
        a = math.radians(-90 + depart + 36 * i)
        x, y = centre[0] + rayon * math.cos(a), centre[1] + rayon * math.sin(a)
        ht, w = r.uniform(2.0, 2.9) * ech, r.uniform(.74, 1.0) * ech
        rot = math.degrees(a) + 90 + r.normal(0, 7)
        # la veine regarde l'œil
        v = (math.radians(-90 - rot),) if i == chaude else False
        o = pierre_levee((x, y, -.1), ht, w, i, rot, r.normal(0, 2.4), None, v)
        os_.append(o)
    return os_


def cercle():
    """Soir : les dix pierres, une seule est tiède, le porteur entre dans le cercle."""
    FOG = (.26, .20, .22)
    loin = relief('cercle', 225, 60, (.23, .19, .24), 15000)
    sol = mat('lande', (.060, .055, .038), .96, bump=1, scale=11, var=.4)
    P = cercle_de_pierres(0, (.30, 7.0), 2.85, .95)
    pieds = [(o.location.x, o.location.y) for o in P]
    pres = lambda X, Y, l: np.max([np.exp(-((X - x) ** 2 + (Y - y) ** 2) / l ** 2) for x, y in pieds], 0)
    # la terre remonte un peu contre chaque pierre : elle est plantée là depuis longtemps
    f = lambda X, Y: .06 * bruit2(X, Y, .55, 7) + .014 * bruit2(X, Y, 4, 8) + .16 * pres(X, Y, .62) - np.clip(-2.8 - Y, 0, 9) * .22 - np.clip(Y - 11, 0, 60) * .06 + .0 * X
    _, X, Y, Z = terrain(f, -11, 11, -6, 24, 400, sol, 'lande')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    q = P[0]
    lampe((q.location.x - .15, q.location.y - .75, 1.2), 7, (1, .50, .16), .35, 'veine')
    semer(touffes('herbe', (.105, .098, .045), .07, .21, 26, 4, 1), X, Y, Z, (Y > -5.3) * np.exp(-np.clip(Y - 2, 0, 99) / 7) * (.35 + np.clip(bruit2(X, Y, 1.1, 5) + .8, 0, 2)), 11500, .5, 1.2, 1)
    semer(touffes('herbe-pied', (.105, .098, .045), .12, .34, 26, 4, 3), X, Y, Z, np.clip(pres(X, Y, .60) - .30, 0, 1) * (pres(X, Y, .60) < .72), 900, .6, 1.3, 7)
    semer(touffes('herbe-devant', (.105, .098, .045), .10, .30, 26, 4, 4), X, Y, Z, (Y < -1.2) * (Y > -5.3) * np.clip(bruit2(X, Y, 1.3, 4) + 1.0, .3, 2), 6500, .55, 1.3, 8)
    semer(cailloux('cailloux', (.19, .18, .165)), X, Y, Z, (Y > -3.5) * (Y < 12) * 1.0, 60, .05, .22, 3, .4)
    importer('porteur-aucune', (-.66, -.10, h(-.66, -.10)), 194)
    ciel_degrade([(0, (.80, .40, .22)), (.07, (.66, .36, .25)), (.22, (.30, .25, .30)), (.50, (.105, .135, .215)), (1, (.040, .065, .125))], .75, etoiles=.35, dens=120, soleil=(-24, 2, (.9, .36, .12), 22))
    soleils(loin, 10, -68, 4.2, (1, .50, .25), .04, 5.0, 17, -112, (1, .47, .28))
    panneau((3.6, -4.5, 3.6), (0, 2, 1), 150, (.50, .68, 1), 3)
    panneau((-2.4, -5.8, 3.8), (0, -3.0, -.1), 46, (.62, .68, .95), 2.8)
    brume(['lande', 'menhir*', 'herbe'], FOG, 420)
    cam((.05, -6.0, 2.30), (0, 0, 1.12), 23, (L, H))
    return dict(exposition=.50, bloom=.5, seuil=.62, force=.42, bas=.70)


def ouvert():
    """Aube : la porte ouverte, la mer derrière la montagne, porteur et renard de dos."""
    FOG = (.46, .33, .29)
    loin = relief('belvedere', 258, 85, FOG, 26000)
    # la mer, au niveau du lac, jusqu'à l'horizon
    me = mat('mer', (.018, .045, .060), .27, var=.05, bump=.0)
    b = me.node_tree.nodes['Principled BSDF']
    N, Lk = me.node_tree.nodes, me.node_tree.links
    no = N.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = .020, 9
    g = N.new('ShaderNodeNewGeometry')
    Lk.new(g.outputs['Position'], no.inputs['Vector'])
    bu = N.new('ShaderNodeBump')
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .55, 14
    Lk.new(no.outputs['Fac'], bu.inputs['Height'])
    Lk.new(bu.outputs[0], b.inputs['Normal'])
    p = next(q for q in RG['places'] if q['id'] == 'belvedere')
    zmer = -(world(p['x'], p['y'])[2] * 100 + 60) + 4
    mesh('mer', [(-39000, 0, zmer), (39000, 0, zmer), (39000, 39000, zmer), (-39000, 39000, zmer)], [(0, 1, 2, 3)], me, smooth=False)
    fog(me, FOG, 60000, -1e5, 1e5)
    s = Sol(graine=9)
    from roc import pierre_brute
    st = pierre_brute(mat('pierre-taille', (.27, .245, .21), .92, bump=None, var=.12), .55, .6)
    bz = mat('bronze', (.42, .245, .085), .34, 1, bump=.35, scale=26, var=.22)
    groupe(anneau_de_pierre, 1.72, .56, .95, 26, st, bz, loc=(0, 1.55, 1.50))
    pre_devant(s)
    importer('porteur-aucune', s.p(-.36, .05), 176)
    importer('renard-dos', s.p(.62, .02, -.005), 172, 1.80)
    ciel_degrade([(0, (.86, .44, .20)), (.05, (.84, .48, .27)), (.16, (.58, .45, .42)), (.38, (.28, .36, .48)), (1, (.12, .20, .35))], .80, soleil=(6, 3.2, (1.7, .75, .22), 9))
    loin.add('mer')
    soleils(loin, 6.5, 7, 5.5, (1, .60, .32), .02, .45, 8, 6)
    panneau((-2.8, -4.6, 3.0), (0, 1.0, 1.4), 42, (.60, .74, 1), 2.6)
    panneau((2.4, -5.8, 3.4), (0, -3.0, -.1), 105, (.74, .76, .88), 2.8)          # le ciel derrière nous, sur l'herbe
    cam((.02, -6.0, 1.60), (0, 0, 1.10), 24, (L, H))
    return dict(exposition=.35, bloom=.45, seuil=.80, force=.40, bas=.72)


def refuge():
    """Fin de jour : le refuge des cèdres, son toit refait, ses fenêtres éclairées."""
    FOG = (.34, .30, .33)
    loin = relief('refuge', 45, 70, FOG, 15000)
    M = matieres_batiment()
    sol = mat('pre', (.062, .058, .036), .96, bump=1, scale=11, var=.4)
    sen = lambda Y: .10 + .16 * np.sin(Y * .7) + .02 * Y
    f = lambda X, Y: .05 * bruit2(X, Y, .6, 3) + .012 * bruit2(X, Y, 5, 8) + .045 * np.clip(Y, 0, 9) - .05 * np.exp(-((X - sen(Y)) / .42) ** 4) * (Y < 10.5) - np.clip(-2.8 - Y, 0, 9) * .55
    _, X, Y, Z = terrain(f, -11, 12, -6, 26, 420, sol, 'pre')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    groupe(maison, M, 5.4, 4.4, 2.6, 2.35, loc=(1.15, 13.4, h(.95, 11.0) - .02), rot=-33, porte_x=-1.05, fen=(1.15,), neuf=.97, graine=5, fen_pignon=((1, 0, 1.45),))
    ce = [conifere(12, 70 + i, (.052, .080, .048), .14, .85, .30, .10) for i in range(3)]
    ce = collection_cachee('cedres', ce)
    r = np.random.default_rng(4)
    P = [(-3.6, 14.5, 1.0), (-2.2, 20, 1.15), (6.2, 17.5, 1.05), (-6.4, 19, 1.2), (2.6, 21.5, 1.25), (6.4, 12.0, .85), (-4.4, 24, 1.1)]
    inst(np.array([(x, y, h(x, y) - .05) for x, y, _ in P]), np.array([q for *_, q in P]), ce, .015)
    semer(touffes('herbe', (.100, .096, .038), .07, .20, 26, 4, 1), X, Y, Z, (np.abs(X - sen(Y)) > .30) * (Y > -3.6) * np.exp(-np.clip(Y - 1, 0, 99) / 6) * (.35 + np.clip(bruit2(X, Y, 1.1, 5) + .8, 0, 2)), 11000, .5, 1.2, 1)
    semer(cailloux('cailloux', (.20, .185, .165)), X, Y, Z, np.exp(-((np.abs(X - sen(Y)) - .36) / .10) ** 2) * (Y > -3.2) * (Y < 9), 150, .04, .16, 3, .4)
    importer('porteur-aucune', (-.60, -.20, h(-.60, -.20)), 158, 1.07)
    ciel_degrade([(0, (.78, .42, .26)), (.08, (.66, .40, .30)), (.25, (.34, .31, .38)), (.55, (.135, .175, .275)), (1, (.055, .085, .155))], .80, etoiles=.25, dens=120, soleil=(38, 3, (.8, .34, .12), 22))
    soleils(loin, 13, -112, 4.6, (1, .55, .29), .03, 4.6, 17, -100, (1, .49, .29))
    panneau((-4.2, -4.5, 3.6), (0, 2, 1), 110, (.52, .70, 1), 3)
    brume(['pre', 'aiguilles*', 'ecorce-sapin', 'bardeau*', 'mur', 'herbe'], FOG, 600)
    cam((.05, -6.1, 1.72), (0, 0, 1.12), 27, (L, H))
    return dict(exposition=.50, bloom=.6, seuil=.70, force=.58)


def vue(J, I, dh, cap, col, D):
    """Le relief vu depuis une case de la carte (les trois premières scènes de l'histoire), regard au cap donné."""
    from land import KM, LAKE, NY, U, wz
    land.DENS = 5
    avant = set(bpy.data.objects)
    backdrop(((J + .5) * U - KM * 5, -((I + .5) * U - NY * U / 2), wz(LAKE + dh)), cap, col, D)
    return {o.name for o in bpy.data.objects if o not in avant}


def debut():
    """Premier matin : Isaure et le porteur de dos au bord de la vallée."""
    loin = vue(700, 930, 120, -24, (.52, .44, .40), 16000)
    s = Sol()
    pre_devant(s)
    importer('porteur-aucune', s.p(-.52, .1), 160, 1.07)
    importer('isaure-sac', s.p(.50, .05), 200)
    sky(7, -60, .22)
    soleils(loin, 16, -72, 5.2, (1, .60, .42), .02, 6.4, 27, -122)
    panneau((2.4, -5.8, 3.4), (0, -3.0, -.1), 70, (.80, .80, .90), 2.8)
    cam((.1, -6.0, 1.75), (0, 0, .98), 27, (L, H))
    return dict(exposition=.10, bloom=.25, seuil=.85, force=.42, bas=.70)


def pont():
    """Le lac au petit jour : le porteur, Osmin et le renard."""
    loin = vue(620, 1000, 150, 3, (.52, .44, .40), 16000)
    s = Sol()
    pre_devant(s)
    importer('porteur-aucune', s.p(-.50, .15), 174, 1.07)
    importer('osmin', s.p(.52, .0), 172, 1.05)
    importer('renard-dos', s.p(-1.06, -.25), 158, 1.80)
    sky(14, 72, .27)
    soleils(loin, 21, 72, 6.0, (1, .66, .40), .02, 6.0, 24, 84)
    panneau((-2.4, -5.8, 3.4), (0, -3.0, -.1), 60, (.80, .82, .92), 2.8)
    cam((.15, -6.0, 1.75), (0, 0, .98), 27, (L, H))
    return dict(exposition=.0, bloom=.25, seuil=.85, force=.42, bas=.70)


def oeil_de_roche(q, n=512):
    """Une fente dans la paroi, avec le feu derrière : coeur clair, bords rougis et rongés par la pierre, quelques fissures qui luisent. q : -1 l'oeil gauche, 1 le droit."""
    r = np.random.default_rng(7 + q)
    bruit = lambda k: (lambda g: g / g.std())(gaussian_filter(r.standard_normal((n, n)), k))
    v, u = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    u = u * q                                                                 # le coin extérieur est du côté de q
    u, v = u + .010 * bruit(9), v + .009 * bruit(9) + .004 * bruit(3)
    e = np.clip(1 - (u / .62) ** 2, 0, 1)
    haut, bas = .055 * e ** .55 + .045 * u, -.185 * e ** .8 + .045 * u         # paupière lourde et presque droite, dessous arrondi, coin externe un peu relevé
    dedans = np.minimum(haut - v, v - bas) * (e > 0) + np.where(e > 0, 0, -.2)
    a = np.clip(dedans / .030 + .35, 0, 1)
    c = np.clip(dedans / .075, 0, 1)
    for x0, dx, L_ in ((-.30, -.35, .34), (.12, .10, .46), (.42, .55, .30)):     # la roche a cédé autour : trois fissures courtes
        t = np.linspace(0, 1, 160)
        y = -.09 - t * L_
        x = x0 + dx * t * L_ + .018 * np.cumsum(r.standard_normal(160)) / 9
        g = np.zeros((n, n))
        ii, jj = ((y + 1) * n / 2).astype(int), ((x * q + 1) * n / 2).astype(int)
        g[ii, jj] = (1 - t) ** 1.3
        a = np.maximum(a, np.clip(gaussian_filter(g, 2.2) * 9, 0, .85))
    c, a = c[..., None], np.clip(a, 0, 1)
    f = np.array([.80, .27, .05]) * (1 - c) + np.array([1, .58, .20]) * c
    f = f * (1 + 5 * c ** 1.3)
    creux = np.where(e > 0, np.clip(1 + dedans / (.10 + .05 * (v > haut)), 0, 1), np.clip(1 - np.hypot(np.abs(u) - .62, v - .045 * u) / .10, 0, 1))
    creux = gaussian_filter(creux, 6) ** 1.2 * .86                              # l'orbite : la roche s'enfonce et noircit autour de la fente
    A_ = np.maximum(a, creux)
    f = (f * a[..., None] + np.array([.012, .006, .003]) * (1 - a[..., None])) / 1.0
    a = A_
    im = bpy.data.images.new(f'oeil{q}', n, n, alpha=True, float_buffer=True)
    im.pixels.foreach_set(np.dstack([f, a]).astype(np.float32).ravel())
    im.pack()
    m = bpy.data.materials.new('oeil')
    m.use_nodes = True
    N, K = m.node_tree.nodes, m.node_tree.links
    N.clear()
    t, em, tr, mx, so = (N.new('ShaderNode' + k) for k in ('TexImage', 'Emission', 'BsdfTransparent', 'MixShader', 'OutputMaterial'))
    t.image, t.extension = im, 'CLIP'
    K.new(t.outputs['Color'], em.inputs['Color'])
    K.new(t.outputs['Alpha'], mx.inputs[0])
    K.new(tr.outputs[0], mx.inputs[1])
    K.new(em.outputs[0], mx.inputs[2])
    K.new(mx.outputs[0], so.inputs[0])
    return m


def porte():
    """La nuit : la Montagne ouvre les yeux au-dessus de la vallée, le porteur la regarde."""
    loin = vue(690, 1040, 120, 23, (.018, .034, .046), 6500)
    s = Sol()
    pre_devant(s)
    importer('porteur-tient', s.p(-.05, .25), 180, 1.07)
    ciel_degrade([(0, (.030, .062, .085)), (.12, (.020, .044, .066)), (.45, (.0065, .015, .032)), (1, (.0030, .0065, .015))], 1.0, etoiles=7.0, dens=135)
    sun(34, -38, .55, (.62, .80, 1), .01)
    panneau((-2.6, 2.4, 2.9), (-.05, .25, 1.0), 210, (.50, .74, 1), .8)
    panneau((2.4, 1.9, 2.2), (-.05, .25, 1.0), 70, (1, .62, .30), .6)
    panneau((2.4, -5.6, 3.4), (0, -3.0, -.1), 46, (.52, .70, 1), 2.8)
    o = cam((.0, -5.6, 1.45), (0, 0, 1.62), 25, (L, H)) or bpy.context.scene.camera
    # les deux yeux : posés sur la paroi, une lueur dans la roche plutôt que deux lampes
    bpy.context.view_layer.update()
    dg, cd = bpy.context.evaluated_depsgraph_get(), bpy.context.scene.camera.location
    for q in (-1, 1):
        d = Vector((math.sin(math.radians(q * 3.4)), 1, math.tan(math.radians(12.5)))).normalized()
        ok, loc, _, _, _, _ = bpy.context.scene.ray_cast(dg, cd + d * 40, d)
        D0 = (loc - cd).length
        bpy.ops.mesh.primitive_plane_add(size=2, location=cd + d * (D0 * .985))
        o = bpy.context.object
        o.rotation_euler = ((cd - o.location).to_track_quat('Z', 'Y')).to_euler()
        o.scale = (D0 * .025, D0 * .025, 1)
        o.data.materials.append(oeil_de_roche(q))
        o.visible_shadow = False
        for dz, e in ((-.0015, .30), (.0045, .10)):                            # la lueur sort de la fente : elle lèche surtout la roche en dessous
            l = bpy.data.lights.new('le', 'POINT')
            l.color, l.energy, l.shadow_soft_size = (1, .56, .22), D0 * D0 * e, D0 * .008
            lo = bpy.data.objects.new('le', l)
            lo.location = cd + d * (D0 * .945) + Vector((0, 0, D0 * dz))
            bpy.context.scene.collection.objects.link(lo)
    return dict(exposition=.35, bloom=.60, seuil=.72, force=.38, bas=.72)


SCENES = {f.__name__: f for f in (clairiere, halte, bivouac, atelier, belvedere, cercle, ouvert, refuge, debut, pont, porte)}


def produire(nom, f, essai, spp, prefixe, ko, zone=None):
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k = f()
    fin = {q: k.pop(q) for q in ('bloom', 'seuil', 'force', 'rayon', 'bas') if q in k}
    q = .4 if essai else 1
    sc = reglages_rendu(int(L * q), int(H * q), spp or (24 if essai else 110), **k)
    if zone:                                     # contrôle d'un détail à la taille finale
        rd = sc.render
        rd.resolution_x, rd.resolution_y = L, H
        rd.use_border = rd.use_crop_to_border = True
        rd.border_min_x, rd.border_max_x, rd.border_min_y, rd.border_max_y = zone[0] / L, zone[2] / L, 1 - zone[3] / H, 1 - zone[1] / H
        rendre(travail(f'zone-{prefixe}-{nom}.png'))
        return
    p = rendre(travail(f'{"essai-" if essai else ""}{prefixe}-{nom}.png'))
    json.dump(fin, open(p[:-4] + '.json', 'w'))
    im = finir(p, **fin)
    if essai:
        im.save(travail(f'essai-{prefixe}-{nom}.png'))
    else:
        im.save(travail(f'{prefixe}-{nom}-fini.png'))
        webp(im, f'{prefixe}-{nom}.webp', ko, 80)
    print(prefixe, nom, round(time.time() - t), 's en tout', flush=True)


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('noms', nargs='*')
    a.add_argument('--essai', action='store_true')
    a.add_argument('--spp', type=int, default=0)
    a.add_argument('--finir', action='store_true', help='reprend le PNG déjà calculé : finition et webp seulement')
    a.add_argument('--zone', type=lambda t: [int(v) for v in t.split(',')], help='x0,y0,x1,y1 en pixels : ne calcule que ce détail')
    o = a.parse_args()
    if o.finir:
        for n in o.noms or SCENES:
            webp(finir(travail(f'sc-{n}.png'), **json.load(open(travail(f'sc-{n}.json')))), f'sc-{n}.webp', 57, 80)
        sys.exit()
    for n in o.noms or SCENES:
        produire(n, SCENES[n], o.essai or bool(o.zone), o.spp, 'sc', 57, o.zone)
