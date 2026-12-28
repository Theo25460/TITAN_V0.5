"""Le port sur pilotis des Marées : le même endroit à marée haute et à marée basse. Une unité = 1 m ; l'archipel de marees.py sert de lointain, à l'échelle.

usage : port.py haute basse [--essai] [--spp N]
"""
from marees import *
import marees
from hameau import matieres, barque, fenetre, porte, bardeaux, chaume
import hameau

HAUT, BAS, PONT = 3.2, -.55, 4.3                                              # la mer haute, la mer basse, le plancher
VUE = 33.0                                                                    # le port regarde vers la grande île
ALLEE = [(-3.4, -16), (-1.6, -6), (.6, 4), (1.8, 14), (.4, 25), (-4.2, 36), (-9.5, 46)]
#        x, y, sens, long, large, murs, toit, couverture
MAISONS = [(-7.4, 6.5, 78, 6.4, 4.4, 2.7, 2.3, 'bardeau'), (9.4, 10.5, -82, 7.4, 4.8, 2.9, 2.6, 'chaume'), (-6.6, 19.5, 96, 5.2, 4.0, 2.6, 2.1, 'bardeau'),
           (9.0, 24.0, -64, 5.6, 4.2, 4.2, 2.3, 'bardeau'), (-13.6, 32.0, 60, 6.6, 4.6, 2.7, 2.4, 'chaume'), (3.6, 37.0, -30, 6.2, 4.4, 2.8, 2.3, 'bardeau'),
           (-18.5, 47.0, 40, 5.8, 4.2, 2.7, 2.2, 'bardeau'), (-2.6, 53.0, 8, 7.0, 4.6, 2.8, 2.5, 'chaume'), (16.5, 38.5, -50, 5.4, 4.0, 2.6, 2.1, 'bardeau')]


def allee(y):
    P = np.array(ALLEE, float)
    return float(np.interp(y, P[:, 1], P[:, 0]))


def sol_marin(X, Y):
    n = .34 * bruit2(X, Y, .05, 1) + .12 * bruit2(X, Y, .22, 2)
    ride = .018 * np.sin((Y * .8 + X * .35) * 7 + 3 * bruit2(X, Y, .3, 3) + 2 * bruit2(X, Y, 1.0, 4)) * np.clip(.6 + bruit2(X, Y, .15, 5), 0, 1)
    ch = np.exp(-((X - (5.0 + 4.5 * np.sin(Y * .07) + .10 * Y)) / 3.0) ** 2) * 1.15             # le chenal qui reste en eau
    ch2 = np.exp(-((X + 17 - 3 * np.sin(Y * .09)) / 3.6) ** 2) * .85
    r = np.hypot(X, Y - 25)
    return .05 + n + ride - ch - ch2 - 2.2 * lisse((r - 55) / 45)


def pieu(M, x, y, zt, r, rayon=.13):
    """Un pieu : noir d'algues jusqu'à la marée haute, gris et sec au-dessus."""
    a, b = r.normal(0, .05, 2)
    z = HAUT - .15 + r.normal(0, .08)
    tube('pieu-bas', [(x + a, y + b, -3.2), (x + a * .5, y + b * .5, z)], rayon * 1.06, M['algue-bois'])
    tube('pieu-haut', [(x + a * .5, y + b * .5, z - .02), (x, y, zt)], rayon, M['gris'])
    from human import cyl
    cyl('bout', (x, y, zt - .01), rayon * 1.0, .05, M['gris-clair'], seg=14, r2=rayon * .72, bev=0)


def maison(M, k):
    x, y, rot, L_, l_, H_, R_, couv = MAISONS[k]
    r = np.random.default_rng(40 + k)
    z = PONT + .05
    mur = ('gris', 'gris-clair', 'ocre', 'gris', 'gris-clair', 'bleu', 'gris', 'ocre', 'gris-clair')[k]

    def f():
        boite((0, 0, -.10), (L_ + .3, l_ + 1.7, .12), M['gris'], biseau=.01)
        for i in range(int((L_ + 1.5) / .24)):                                # le plancher déborde en galerie
            boite((-L_ / 2 - .75 + (i + .5) * .24, r.normal(0, .02), r.normal(0, .006)), (.215, l_ + 2.3, .055), M['gris' if r.random() < .6 else 'gris-clair'], biseau=.006)
        boite((0, 0, H_ / 2), (L_ - .06, l_ - .06, H_), M['no'], biseau=0)
        for s in (-1, 1):                                                    # bardage debout, planche par planche
            for i in range(int(L_ / .19)):
                boite((-L_ / 2 + (i + .5) * .19, s * l_ / 2, H_ / 2 + r.normal(0, .012)), (.182, .035, H_), M[mur if r.random() < .86 else 'gris'], (0, 0, r.normal(0, .5)), .005)
            for i in range(int(l_ / .19)):
                v = -l_ / 2 + (i + .5) * .19
                hh = H_ + R_ * (1 - abs(v) / (l_ / 2))
                boite((s * L_ / 2, v, hh / 2), (.035, .182, hh - .04), M[mur if r.random() < .86 else 'gris'], biseau=.005)
            for t in (-1, 1):
                boite((s * L_ / 2, t * l_ / 2, H_ / 2), (.15, .15, H_), M['gris-clair'], biseau=.012)
        if couv == 'chaume':
            chaume(L_, l_, H_, R_, M, deb=.42, ep=.26, graine=k)
        else:
            bardeaux(M, L_, l_, H_, R_, .25, k)
        volets = ('volet-bleu', 'volet-gris', 'volet-vert')[k % 3]
        for t in (-1, 1):
            porte(M, (-.2 * t, t * (l_ / 2 + .02), .03), 0 if t < 0 else 180, m=volets)
            for a in (-1, 1):
                fenetre(M, (a * L_ * .32, t * (l_ / 2 + .02), 1.45), 0 if t < 0 else 180, .66, .74, volets=volets, force=10)
        for s in (-1, 1):
            fenetre(M, (s * (L_ / 2 + .02), 0, 1.5), 90 * s, .70, .80, volets=volets, force=10)
            if H_ > 3.5 or R_ > 2.35:
                fenetre(M, (s * (L_ / 2 + .02), 0, H_ + .55), 90 * s, .46, .52, volets=False, force=6)
        # ce qui pend et ce qui sèche
        tube('perche', [(-L_ / 2 + .2, -l_ / 2 - .9, 2.25), (0, -l_ / 2 - .9, 2.18), (L_ / 2 - .2, -l_ / 2 - .9, 2.25)], .028, M['gris'])
        for a in (-L_ / 2 + .2, L_ / 2 - .2):
            boite((a, -l_ / 2 - .9, 1.12), (.09, .09, 2.3), M['gris'], biseau=.01)
    groupe(f, loc=(x, y, z), rot=rot)
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    vers = lambda a, b: (x + a * c - b * s, y + a * s + b * c)
    xs, ys = np.linspace(-L_ / 2 - .4, L_ / 2 + .4, 4), (-l_ / 2 - .8, 0, l_ / 2 + .8)
    for a in xs:
        for b in ys:
            pieu(M, *vers(a, b), PONT - .02, r)
    for b in (ys[0], ys[-1]):                                                 # croix de Saint-André
        for i in range(3):
            p, q = vers(xs[i], b), vers(xs[i + 1], b)
            for u, v in ((1.0, 3.7), (3.7, 1.0)):
                tube('croix', [(*p, u), (*q, v)], .055, M['algue-bois' if u + v < 4 else 'gris'])
    filet(M, vers(-L_ / 2 + .5, -l_ / 2 - .9), vers(L_ / 2 - .6, -l_ / 2 - .9), z + 2.2, 1.25, k)


def filet(M, p, q, z, h_, graine):
    """Un filet qui sèche : de vraies mailles, qui retombent."""
    r = np.random.default_rng(graine)
    n, m_ = 46, 15
    G = np.zeros((m_, n, 3))
    for j, v in enumerate(np.linspace(0, 1, m_)):
        for i, u in enumerate(np.linspace(0, 1, n)):
            G[j, i] = (p[0] + (q[0] - p[0]) * u + .05 * math.sin(u * 19 + graine), p[1] + (q[1] - p[1]) * u + .07 * v * math.sin(u * 23 + graine), z - v * h_ * (.72 + .28 * abs(math.sin(u * 8.5 + graine))))
    o = grid('filet', G, M['filet'])
    o.modifiers.new('w', 'WIREFRAME').thickness = .011


def passerelle(M, P, la=1.7, corde=True, graine=0):
    """Une allée de planches sur pieux, avec sa main courante de corde."""
    r = np.random.default_rng(graine)
    P = np.array(P, float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    n = int(d[-1] / .235)
    from scipy.interpolate import CubicSpline
    c = CubicSpline(d, P) if len(P) > 2 else (lambda s: P[0] + (P[1] - P[0]) * s / d[-1])
    for i in range(n):
        s = (i + .5) * .235
        a, b = np.asarray(c(s)), np.asarray(c(min(s + .1, d[-1])))
        t = math.degrees(math.atan2(*(b - a)[::-1])) if s + .1 < d[-1] else t
        boite((a[0] + r.normal(0, .02), a[1], PONT + r.normal(0, .008)), (.205, la + r.normal(0, .06), .055), M['gris' if r.random() < .55 else 'gris-clair'], (r.normal(0, .5), 0, t + r.normal(0, .8)), .007)
    k = max(2, round(d[-1] / 2.6))
    B = {-1: [], 1: []}
    for s in np.linspace(.3, d[-1] - .3, k + 1):
        a, b = np.asarray(c(s)), np.asarray(c(s - .1))
        u = (a - b) / np.linalg.norm(a - b)
        v = np.array([-u[1], u[0]])
        for e in (-1, 1):
            q = a + v * e * la * .47
            pieu(M, *q, PONT + (1.0 if corde else .1) + r.normal(0, .03), r, .095)
            B[e].append((*q, PONT + .86))
        tube('lisse', [(*(a - v * la * .5), PONT - .12), (*(a + v * la * .5), PONT - .12)], .07, M['gris'])
    if corde:
        for e in (-1, 1):
            for p, q in zip(B[e], B[e][1:]):
                p, q = np.array(p), np.array(q)
                tube('corde', [tuple(p + (q - p) * t - [0, 0, .5 * t * (1 - t)]) for t in np.linspace(0, 1, 9)], .017, M['corde'])


def echelle(M, x, y, rot):
    def f():
        for s in (-1, 1):
            tube('montant', [(s * .24, -.75, -.3), (s * .24, 0, PONT + .7)], .04, M['gris'])
        for i in range(14):
            z = .1 + i * .32
            tube('barreau', [(-.24, -.75 * (1 - (z + .3) / (PONT + 1)), z), (.24, -.75 * (1 - (z + .3) / (PONT + 1)), z)], .024, M['algue-bois' if z < HAUT else 'gris'])
    groupe(f, loc=(x, y, 0), rot=rot)


def lanterne(M, x, y, z):
    boite((x, y, z + 1.0), (.10, .10, 2.0), M['gris'], biseau=.012)
    boite((x, y - .22, z + 1.96), (.06, .52, .06), M['gris'], biseau=.008)
    from human import cyl
    for zz, r1, r2, h_, m in ((1.86, .10, .02, .09, 'no'), (1.72, .065, .065, .19, 'lueur'), (1.61, .095, .095, .03, 'no')):
        cyl('lanterne', (x, y - .42, z + zz), r1, h_, M[m], seg=12, r2=r2, bev=0)
    lampe((x, y - .42, z + 1.70), 22, (1, .55, .24), .07, 'lanterne')


def lointain(maree):
    """L'archipel entier, remis à l'échelle et tourné, derrière le port."""
    avant = set(bpy.data.objects)
    niveau, mer = (HAUTE, HAUT) if maree == 'haute' else (BASSE, BAS)
    haut, X, Y, H, d = ensemble(niveau)
    hameau.detailler(bpy.data.materials['archipel'])
    for o in [o for o in bpy.data.objects if o not in avant]:
        if o.name.startswith(('archipel', 'mer')):
            P = np.zeros(len(o.data.vertices) * 3)
            o.data.vertices.foreach_get('co', P)
            P = P.reshape(-1, 3)
            r = np.hypot(P[:, 0] - PORT[0], P[:, 1] - PORT[1] - .25)
            P[:, 2] -= .06 * (1 - lisse((r - 1.0) / .25)) if o.name.startswith('mer') else (P[:, 2] + .09) * (1 - lisse((r - 1.05) / .5))
            o.data.vertices.foreach_set('co', P.ravel())
        a = math.radians(-VUE)
        c, s = math.cos(a), math.sin(a)
        o.rotation_euler, o.scale = (0, 0, a), (100,) * 3
        o.location = (-100 * (PORT[0] * c - PORT[1] * s), -100 * (PORT[0] * s + PORT[1] * c), mer - niveau * 100)


def port(maree):
    r = np.random.default_rng(3)
    A = AMB['matin']
    lointain(maree)
    mer = HAUT if maree == 'haute' else BAS
    M = matieres(dict(A, vitres=.40))
    for k, c in {'gris': (.215, .195, .172), 'gris-clair': (.300, .275, .240), 'ocre': (.345, .225, .105), 'bleu': (.125, .175, .205)}.items():
        M[k] = mat('bois-' + k, c, .88, bump=1, scale=10, var=.30)
        piece_(M[k])
    M['ba'], M['bn'] = mat('bardeau-mer', (.150, .138, .124), .88, bump=.8, scale=12, var=.2), mat('bardeau-mer-clair', (.235, .205, .170), .86, bump=.8, scale=12, var=.2)
    for k in ('ba', 'bn'):
        hameau.piece(M[k])
    M['bo'], M['pi'], M['bc'] = M['gris'], M['gris-clair'], M['gris-clair']
    M['algue-bois'] = mat('bois-algue', (.040, .042, .024), .55, bump=1, scale=14, var=.5)
    for k, c in {'volet-bleu': (.060, .130, .170), 'volet-gris': (.24, .26, .25), 'volet-vert': (.075, .135, .110), 'coque-creme': (.44, .39, .29)}.items():
        M[k] = mat(k + '-mer', c, .7, bump=.5, scale=10, var=.25)
    M['corde'] = mat('corde-mer', (.34, .27, .17), .95, var=.2)
    M['filet'] = mat('filet', (.105, .135, .120), .95, var=.2)
    M['lueur'] = mat('lueur-port', (1, .6, .3), 1, emit=((1, .55, .22), 9), var=0)
    # le fond : sable ridé, flaques, algues
    n = 720
    m, at = matiere_teinte('sable-port', .9, .5, 60)
    a2 = m.node_tree.nodes.new('ShaderNodeAttribute')
    a2.attribute_name = 'rug'
    m.node_tree.links.new(a2.outputs['Fac'], m.node_tree.nodes['Principled BSDF'].inputs['Roughness'])
    o, X, Y, Z = terrain(sol_marin, -75, 75, -30, 120, n, m, 'sable')
    o.data.shade_smooth()
    s = lambda x, a, b: lisse((x - a) / (b - a))
    L_ = lambda a, b, q: np.asarray(a) * (1 - q[..., None]) + np.asarray(b) * q[..., None]
    v = bruit2(X, Y, .5, 7)
    C = L_((.40, .315, .205), (.54, .435, .290), np.clip(.5 + .8 * bruit2(X, Y, .3, 8), 0, 1))
    al = s(bruit2(X, Y, .16, 9) + .5 * v, .42, .62)
    C = L_(C, (.055, .058, .022), al * .85)
    mouille = 1 - s(Z, BAS + .25, BAS + .95)
    C = C * (1 - .45 * mouille[..., None]) * (.18 if maree == 'haute' else 1)
    teinter(o, C)
    o.data.attributes.new('rug', 'FLOAT', 'POINT').data.foreach_set('value', (.92 - .72 * mouille * (1 - al)).astype(np.float32).ravel())
    ro = cailloux('rochers-port', (.115, .108, .095))
    w = s(bruit2(X, Y, .10, 12) + .4 * v, .35, .6)
    semer(ro, X, Y, Z, w, 520, .25, 1.5, 5, .3)
    semer(cailloux('galets-port', (.20, .185, .160)), X, Y, Z, np.exp(-((Y - 5) / 25) ** 2) * (.15 + w), 2600, .04, .20, 6, .3)
    va = touffes('varech', (.070, .062, .018), .10, .26, 24, 4, 7, (.5, 1.2))
    semer(va, X, Y, Z, al * np.exp(-((Y - 8) / 30) ** 2), 5200, .8, 2.2, 8, .3)
    # l'eau proche
    eau = mat('mer-port', (.010, .050, .062) if maree == 'haute' else (.030, .085, .085), .06, var=0)
    N, K, calc = noeud(eau)
    b = N['Principled BSDF']
    tc, mp, t1, bu = [N.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'Bump')]
    mp.inputs['Scale'].default_value = (.45, 1.1, 1)
    t1.inputs['Scale'].default_value, t1.inputs['Detail'].default_value = .85, 7
    K.new(tc.outputs['Object'], mp.inputs[0]); K.new(mp.outputs[0], t1.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = (.32 if maree == 'haute' else .12), .10
    K.new(t1.outputs['Fac'], bu.inputs['Height']); K.new(bu.outputs[0], b.inputs['Normal'])
    vo = N.new('ShaderNodeAttribute')
    vo.attribute_name = 'voile'
    K.new(vo.outputs['Fac'], b.inputs['Alpha'])
    q = np.linspace(-1, 1, 260)
    Xe, Ye = np.meshgrid(q * 130, q * 130 + 25)
    e = grid('mer-port', np.dstack([Xe, Ye, np.full_like(Xe, mer)]), eau)
    pr = mer - sol_marin(Xe, Ye)
    e.data.attributes.new('voile', 'FLOAT', 'POINT').data.foreach_set('value', np.clip(.35 + 1.1 * pr, .35, 1).astype(np.float32).ravel())
    # le port
    for k in range(len(MAISONS)):
        maison(M, k)
    passerelle(M, ALLEE, 1.9)
    for k, (x, y, *_) in enumerate(MAISONS):                                  # de l'allée à chaque porte
        a = min(np.linspace(-6, 46, 200), key=lambda t: math.hypot(allee(t) - x, t - y))
        u = np.array([x - allee(a), y - a])
        lg = np.linalg.norm(u)
        if lg > 4.5:
            passerelle(M, [(allee(a) + u[0] / lg * .8, a + u[1] / lg * .8), (x - u[0] / lg * 2.9, y - u[1] / lg * 2.9)], 1.3, False, 60 + k)
    echelle(M, allee(9) + 1.05, 9.0, 90)
    echelle(M, allee(-2) - 1.1, -2.0, -90)
    for y, s_ in ((-9, 1), (1.5, -1), (12, 1), (23, -1), (33, 1)):
        lanterne(M, allee(y) + s_ * .92, y, PONT)
    for x, y, a, c in ((3.9, 1.0, 8, 'volet-bleu'), (6.2, 5.0, -24, 'coque-creme'), (-5.4, -4.4, 30, 'volet-vert'), (4.8, 18.0, 12, 'volet-gris'), (15.0, 14.0, 60, 'volet-bleu'), (-15.0, 14.0, -30, 'coque-creme'), (24, 30, 100, 'volet-vert')):
        z = max(mer, float(sol_marin(np.array([[x]]), np.array([[y]]))[0, 0]) + .10)
        e = groupe(barque, M, (0, 0), 0, c, loc=(x, y, z - hameau.LAC), rot=a)
        if z > mer:
            e.rotation_euler = (0, math.radians(13), math.radians(a))
    for x, y, t in ((-1.1, -3.4, .46), (-.95, -4.0, .38), (1.5, 6.6, .44), (-7.6, 1.8, .5)):
        boite((x, y, PONT + .03 + t / 2), (t * 1.2, t, t), M['gris-clair'], (0, 0, r.uniform(0, 40)), .015)
    from human import cyl
    for x, y in ((-.55, -3.2), (1.0, 7.4), (-8.6, 2.0)):
        cyl('tonneau', (x, y, PONT + .40), .27, .74, M['gris'], seg=20, bev=.01)
        for z in (.2, .6):
            cyl('cercle', (x, y, PONT + .03 + z), .285, .04, M['no'], seg=20, bev=0)
    importer('porteur-tient', (allee(5.2) - .15, 5.2, PONT + .03), 184)
    if os.path.exists(travail('blend/h-perrine.blend')):
        importer('h-perrine', (allee(15.5) + .3, 15.5, PONT + .03), 18)
    # le phare de Solenne, au bout du chenal
    def phare():
        bl = mat('phare', (.50, .47, .42), .85, bump=1, scale=5, var=.25)
        cyl('fut', (0, 0, 9), 2.5, 18, bl, seg=40, r2=1.7, bev=0)
        cyl('galerie', (0, 0, 18.2), 2.5, .4, M['gris'], seg=40, bev=0)
        cyl('feu', (0, 0, 19.5), 1.15, 2.2, mat('feu', (1, .7, .4), 1, emit=((1, .60, .28), 14), var=0), seg=24, bev=0)
        cyl('toit', (0, 0, 21.4), 1.9, 1.7, M['ba'], seg=24, r2=.05, bev=0)
        for i in range(12):
            a = i * PI2 / 12
            boite((1.2 * math.cos(a), 1.2 * math.sin(a), 19.5), (.10, .10, 2.3), M['no'], biseau=0)
        rc = cailloux('socle-phare', (.125, .118, .105))
        for i in range(46):
            a, d = r.uniform(0, PI2), r.uniform(0, 7) ** 1.0
            q = bpy.data.objects.new('roc', r.choice(list(rc.objects)).data)
            bpy.context.scene.collection.objects.link(q)
            q.location, q.scale, q.rotation_euler = (d * math.cos(a), d * math.sin(a), .8 - d * .22), (r.uniform(2, 4.4),) * 3, tuple(r.uniform(0, 6, 3))
    groupe(phare, loc=(-86, 178, mer + .3 if maree == 'haute' else mer + 2.0), rot=0)
    ciel_degrade([(0, (.95, .74, .58)), (.05, (.78, .70, .68)), (.18, (.42, .52, .65)), (1, (.10, .22, .42))], .62)
    sun(13, 116, 11.5, (1, .66, .38), .02)
    brume(['archipel', 'mer', 'large'], (.66, .60, .58), 17000)
    brume(['phare', 'sable-port', 'mer-port'], (.66, .63, .63), 3200)
    for i, (x, y, z, ht, la, de) in enumerate(((0, 420, mer - 1, 34, 1500, .50), (60, 95, mer - .2, 4.0, 260, .30))):
        nappe(x, y, z, ht, la, (.82, .74, .69), de, .010 if i == 0 else .04, i + 3, (.40, .75), etire=(.45, 1, 2.2))
    cam((-1.0, -19.5, 7.5), (1.2, 20, 4.0), 27, (1600, 1000))
    return dict(exposition=-.05, rebonds=6), dict(bloom=.35, seuil=.80)


def piece_(m):
    hameau.piece(m)


if __name__ == '__main__':
    a = sys.argv[1:]
    v = lambda k, d: a[a.index(k) + 1] if k in a else d
    ess = '--essai' in a
    for n in [x for x in a if x in ('haute', 'basse')]:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        k, fin = port(n)
        c = bpy.context.scene.render
        e = .5 if ess else 1
        sc = reglages_rendu(int(c.resolution_x * e), int(c.resolution_y * e), int(v('--spp', 14 if ess else 64)), **k)
        sc.cycles.transparent_max_bounces = 16
        print('scène', round(time.time() - t, 1), 's', flush=True)
        p = rendre(travail(f'gj-port-{n}{"-essai" if ess else ""}.png'))
        finir(p, **fin).save(p[:-4] + '-fini.png')
        print('rendu', n, round(time.time() - t, 1), 's', flush=True)
