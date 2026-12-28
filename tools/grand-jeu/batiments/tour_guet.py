"""La tour de guet. D'abord quatre troncs et une plate-forme, montés en une semaine. Puis une vieille souche de pierre retrouvée dans l'herbe porte une chambre de bois.
Enfin la pierre monte, la galerie s'élargit tout autour, et un grand miroir de fer renvoie le feu vers le lac. Les quatre troncs du début servent d'étais."""
from pieces import *

from monde import h, SITES


def tour(M, A, n, etat=None):
    c = Chantier(M, A, 300)
    M.setdefault('ardoise-b', matiere_bois('gj-ardoise-b', (.050, .056, .064), (.135, .142, .150), 0, (.55, 1.5), .4, mousse=.7, rug=.62))
    (un, deux, trois)[n - 1](c, etat)
    f = lambda x, y: float(np.exp(-((x - .3) / 1.6) ** 4 - ((y + 3.2) / 1.1) ** 4) * (.25 if n == 1 else .9))
    a = math.radians(SITES['tour'][2])
    sol_ = lambda x, y: min(0, h(SITES['tour'][0] + x * math.cos(a) - y * math.sin(a), SITES['tour'][1] + x * math.sin(a) + y * math.cos(a)) - SITES['tour'][4])
    pavage(c, f, -3, 3.6, -5, -1.6, h=sol_)
    c.poser()


def souche(c, h_, neuf=None, e=2.05):
    """Le carré de pierre : la souche ancienne, moussue, puis ce qu'on a monté dessus."""
    P = [(-e, -e), (e, -e), (e, e), (-e, e)]
    for i in range(4):
        a, b = np.array(P[i], float), np.array(P[(i + 1) % 4], float)
        d = uni(b - a)
        n = np.array([-d[1], d[0]]) * .28
        trous = [(e - .52, e + .52, -1, 1.55, .5)] if i == 0 else [(e - .16, e + .16, 1.9, 2.7)]
        if h_ > 5:
            trous += [(e - .16, e + .16, 4.4, 5.3)]
        c.mur(a + n, b + n, 0, perce(droit(h_), *trous), h_, .56, neuf=neuf)
        if i == 0:
            c.arc(a + n, b + n, 0, e, 1.04, 1.55, .5, .56, n=7, haut=.26)
    # les chaînes d'angle
    for x, y in P:
        z, k = .0, 0
        while z < h_ - .05:
            t = min(c.r.uniform(.28, .40), h_ - z)
            w = (.62, .38) if k % 2 else (.38, .62)
            c.pave((x - np.sign(x) * (w[0] / 2 - .07), y - np.sign(y) * (w[1] / 2 - .07), z + t / 2), (*w, t - .012), 'taille')
            z += t
            k += 1


def pavillon(c, z, w, R, deb=.55, m='bardeau', part=.0, neuf=None, trou=None, epi=True, coyau=True):
    """Un toit à quatre pans sur un carré de côté w, égout à la hauteur z."""
    e = w / 2 + deb
    a = math.atan2(R, w / 2)
    lo = e / math.cos(a)
    H = z + R
    for f in range(4):
        q = rotation(90 * f)
        c.pan(V3(0, 0, H) + q @ V3(-e, 0, 0), q @ V3(1, 0, 0), q @ V3(0, -math.cos(a), -math.sin(a)), 2 * e, lo, dans=lambda u, v: np.abs(u - e) < v * math.cos(a) + .03, m=m, m2='bardeau-neuf', part_neuf=part, pureau=.17, lb=.14,
              trou=trou if f == 0 else None, neuf=neuf if f == 0 else None, chevrons=.5)
    for x in (-1, 1):
        for y in (-1, 1):
            c.bois((x * .02, y * .02, H + .09), (x * e, y * e, H - e * math.tan(a) + .09), .12, .07, 'bois')
    if epi:
        c.tour([(0, .10), (.12, .09), (.20, .05), (.32, .075), (.40, .03), (.95, .008)], (0, 0, H + .02), 'fer', 12)


def cloche(c, p, t=.30):
    p = np.asarray(p, float)
    c.tour([(0, .0), (0, .14), (-.05, .19), (-.20, .215), (-.36, .25), (-.46, .315), (-.48, .325), (-.48, .29), (-.40, .23), (-.10, .16)], p, 'laiton', 28, None, True, t / .30)
    c.tube([p + V3(0, 0, .10), p - V3(0, 0, .44 * t / .3)], .012)
    c.tour([(-.52, 0), (-.50, .045), (-.45, .045), (-.43, 0)], p, 'fer', 12, None, True, t / .30)


def un(c, etat):
    b, h_, z = 1.75, 1.18, 4.9
    r = c.r
    for x in (-1, 1):
        for y in (-1, 1):
            k = (z + 2.15) / z
            c.rond([(x * b, y * b, -.4), (x * (b + (h_ - b) * .5) + r.normal(0, .02), y * (b + (h_ - b) * .5), z / 2), (x * h_, y * h_, z), (x * (b + (h_ - b) * k), y * (b + (h_ - b) * k), z + 2.1)], .125, .085, 'ecorce-b', 11)
            c.pave((x * b, y * b, .02), (.62, .55, .34), 'moellon', r.uniform(0, 90))
            c.ligature((x * h_ * 1.0, y * h_, z - .12), (0, 0, 1), .125, 7)
    P = lambda x, y, zz: V3(x * (b + (h_ - b) * zz / z), y * (b + (h_ - b) * zz / z), zz)
    for f in range(4):
        q = rotation(90 * f)
        for zz in (1.55, 3.25):
            c.rond([q @ P(-1.12, -1, zz), q @ P(1.12, -1, zz)], .062, .055, 'ecorce-b')
        c.rond([q @ (P(-1, -1, 1.6) + V3(0, -.09, 0)), q @ (P(1, -1, 3.2) + V3(0, -.09, 0))], .050, .044, 'ecorce-b')
        c.rond([q @ (P(1, -1, 3.3) + V3(0, -.09, 0)), q @ (P(-1, -1, 4.75) + V3(0, -.09, 0))], .050, .044, 'ecorce-b')
        for s_ in (-1, 1):
            c.ligature(q @ P(s_, -1, 1.55), (1, 0, 0) if f % 2 == 0 else (0, 1, 0), .10, 4)
        c.rond([q @ V3(-1.75, -1.18, z), q @ V3(1.75, -1.18, z)], .085, .075, 'ecorce-b')
    for i in range(6):
        c.rond([(-1.55 + i * .62, -1.72, z + .13), (-1.55 + i * .62, 1.72, z + .13)], .055, .05, 'ecorce-b')
    c.planches((-1.72, -1.68, z + .21), (1.72, -1.68, z + .21), (0, 1, 0), 3.36, 'bois-gris', .04, .21, .015, .07)
    # la rambarde : des branches croisées
    for f in range(4):
        q = rotation(90 * f)
        for s_ in (-1.6, 0, 1.6):
            c.rond([q @ V3(s_, -1.58, z + .1), q @ V3(s_, -1.58, z + 1.18)], .042, .036, 'ecorce-b')
        c.rond([q @ V3(-1.68, -1.58, z + 1.12), q @ V3(1.68, -1.58, z + 1.14)], .04, .036, 'ecorce-b')
        for a, b_ in ((-1.6, 0), (0, 1.6)):
            if f == 0 and a == 0:
                continue
            c.rond([q @ V3(a, -1.60, z + .28), q @ V3(b_, -1.60, z + 1.08)], .024, .020, 'ecorce-b', 7)
            c.rond([q @ V3(b_, -1.56, z + .28), q @ V3(a, -1.56, z + 1.08)], .024, .020, 'ecorce-b', 7)
    # un petit toit d'écorce et de branches de sapin
    H = z + 2.15
    for y in (-1.0, 1.0):
        c.rond([(-1.45, y * 1.04, H - .02), (1.45, y * 1.04, H - .02)], .06, .05, 'ecorce-b')
        for g in (-1, 1):
            c.rond([(g * 1.35, y * 1.04, H - .05), (0, y * 1.04, H + .92)], .05, .045, 'ecorce-b')
    c.rond([(0, -1.6, H + .93), (0, 1.6, H + .93)], .055, .05, 'ecorce-b')
    for g in (-1, 1):
        V = uni(V3(g * 1.35, 0, -.95))
        N = V3(-V[2] * g, 0, abs(V[0]))
        for i in range(9):
            c.rond([V3(0, -1.5 + i * .375, H + .98), V3(0, -1.5 + i * .375, H + .98) + V * 1.95], .032, .026, 'ecorce-b', 7)
        for j, (v0, v1) in enumerate(((.75, 2.05), (-.05, 1.05))):
            y = -1.62
            while y < 1.6:
                w = r.uniform(.24, .40)
                o = V3(0, y + w / 2, H + 1.03 + .045 * j) + N * .03
                c.bois(o + V * (v0 + r.uniform(-.05, .05)), o + V * (v1 + r.uniform(-.10, .10)), .026, w + .03, 'ecorce-b', V3(0, 1, 0), .1, .5, .006)
                y += w
        for v in (.5, 1.45):
            c.rond([V3(0, -1.7, H + 1.13) + V * v + N * .06, V3(0, 1.7, H + 1.13) + V * v + N * .06], .026, .022, 'ecorce-b', 7)
    c.echelle((.80, -3.35, -.05), (.80, -1.74, z + .95), .46, 'bois-gris')
    # la corne d'appel, la lanterne, une couverture
    c.lanterne((-1.1, -1.42, H - .12), 26, 1.05)
    c.tour([(0, .02), (.12, .03), (.30, .055), (.44, .10), (.45, .09), (.30, .04)], (1.58, -1.66, z + .72), 'cuir', 14, rotation(20, 30, 40))
    c.toile(np.array([[(-1.35 + u * .72, -1.62 - (.05 if t < .5 else -.09), z + 1.2 - abs(t - .5) * (1.5 if t < .5 else .9) + .012 * math.sin(u * 14)) for u in np.linspace(0, 1, 14)] for t in np.linspace(0, 1, 16)]), ('toile-sarcelle', 'toile-ecrue'), 3)
    # la souche oubliée : quelques pierres en carré sous les pieds
    ruine = lambda a, b_: (lambda s, z: z < a + b_ * np.sin(s * 1.7 + a * 9) + .08 * np.sin(s * 6))
    c.mur((-2.0, 1.75), (2.0, 1.75), 0, ruine(.75, .30), 1.2, .55)
    c.mur((-1.77, -2.0), (-1.77, 2.0), 0, ruine(.42, .26), .9, .55)
    gravats(c, (1.8, 1.2, 0), 14, .5, graine=5)
    gravats(c, (-1.6, -2.1, 0), 9, .5, graine=6)
    buche(c, (2.6, .6, 0), 1.1, .7, 74)


def chambre(c, z, w, H, m='bois-clair', baies=True):
    """Une chambre de guet en bois : planches debout, bande de fenêtres, corbeaux."""
    e = w / 2
    for f in range(4):
        q = rotation(90 * f)
        T = lambda x, y, d: q @ V3(x, y, 0) + V3(0, 0, z + d)
        for x in (-e, -e / 3, e / 3, e):
            c.bois(T(x * .985, -e, 0), T(x * .985, -e, H), .16, .16)
        c.bois(T(-e - .06, -e, .08), T(e + .06, -e, .08), .17, .18)
        c.bois(T(-e - .06, -e, H - .08), T(e + .06, -e, H - .08), .17, .18)
        c.bois(T(-e, -e, H * .48), T(e, -e, H * .48), .14, .12)
        c.planches(T(-e, -e + .02, .12), T(-e, -e + .02, H * .48), q @ V3(1, 0, 0), w, m, .035, .17)
        for x in (-e * .667, e * .667):                                         # l'ouverture du milieu reste libre pour regarder
            c.planches(T(x - e / 3, -e + .02, H * .5), T(x - e / 3, -e + .02, H - .15), q @ V3(1, 0, 0), e * .667, m, .035, .17)
        # le volet relevé, sous la pente du toit
        c.planches(T(-e / 3 + .05, -e - .10, H - .44), T(-e / 3 + .05, -e - .46, H - .82), q @ V3(1, 0, 0), e * .667 - .10, 'planche-verte', .03, .15)
        c.rond([T(e / 3 - .1, -e - .05, H * .5), T(e / 3 - .1, -e - .44, H - .84)], .014, .014, 'bois-clair', 6)


def deux(c, etat):
    vieux = lambda s, z: z > 1.0 + .35 * math.sin(s * 1.7 + 3)
    h_ = 4.3
    souche(c, h_, vieux)
    porte(c, (0, -2.05, 0), 0, .98, 1.5, 'planche-verte', arc=.5, creux=.30, seuil=2)
    z, w = h_ + .30, 4.5
    for x in np.linspace(-1.9, 1.9, 6):                                       # les solives en débord portent la chambre
        c.bois((x, -3.25, h_ + .12), (x, 2.75, h_ + .12), .18, .22)
        c.bois((x, -2.1, h_ - .72), (x, -2.95, h_ + .02), .13, .14)
    c.planches((-2.45, -3.30, z - .04), (2.45, -3.30, z - .04), (0, 1, 0), 6.0, 'bois-clair', .045, .20)
    if etat == 'abime':
        casser(c, z)
    else:
        garde_corps(c, [(-2.38, -2.3, z), (-2.38, -3.22, z), (2.38, -3.22, z), (2.38, -2.3, z)], m='bois-clair')
    chambre(c, z, w - .3, 2.35)
    k = {}
    if etat:
        t = tache(3.0, 2.0, 1.0, .85, 3)
        k = dict(trou=t) if etat == 'abime' else dict(neuf=tache(3.0, 2.0, 1.14, .98, 3))
    pavillon(c, z + 2.35, w - .3, 2.5, .62, part=.08, **k)
    if etat == 'repare':
        for x in (.55, 2.38):                                              # deux poteaux neufs, une moise bridée
            c.bois((x, -3.22, z - .3), (x, -3.22, z + 1.02), .115, .115, 'bois-neuf')
        c.bois((.45, -3.20, z + .95), (2.45, -3.20, z + .95), .12, .08, 'bois-neuf')
        for i in range(10):
            c.bois((.70 + i * .165, -3.22, z + .1), (.70 + i * .165, -3.22, z + .95), .05, .04, 'bois-neuf')
        for x in (1.14, 1.9):
            for g in (-1, 1):
                c.bois((x + g * .12, -3.32, h_ + .12), (x + g * .12, -2.2, h_ + .12), .055, .20, 'bois-neuf')
            for y in (-3.05, -2.5):
                c.bride((x, y, h_ + .12), (0, 1, 0), .31, .23, 'fer-neuf')
        c.echelle((1.62, -4.45, 0), (1.62, -3.36, z + 1.25), .46, 'bois-neuf')         # l'échelle du charpentier, appuyée à la main courante
    # la cloche, sous l'avant-toit, et sa corde
    potence(c, -1.5, -2.15, -2.98, z + 1.42, z + .72, .26)
    c.corde((-1.5, -2.98, z + .80), (-1.45, -3.0, z + .2), 0)
    c.tube([(1.5, -2.62, z + 1.66), (1.5, -2.62, z + 1.46)], .008)
    c.lanterne((1.5, -2.62, z + 1.46), 26, 1.0)
    lampe((0, 0, z + 1.5), 70 * c.M['nuit'], (1, .55, .24), .2, 'guet')
    c.lanterne((-.85, -2.30, 2.15), 14, .9)
    c.tube([(-.85, -2.0, 2.22), (-.85, -2.30, 2.22), (-.85, -2.30, 2.15)], .012)
    # l'échelle meunière, sur le côté droit
    escalier(c, (3.0, 2.3, 0), (3.0, -2.75, z), .85, garde=(True, False))
    c.bois((2.62, -3.0, -.1), (2.62, -3.0, h_), .15, .15)
    c.bois((-2.45, -3.08, h_ - .08), (2.72, -3.08, h_ - .08), .17, .18)                 # la sablière : étais et poteau portent les solives par elle
    etais(c, 2)
    buche(c, (-2.85, .6, 0), 1.5, .9, 90)


def etais(c, n):
    """Les troncs du mirador n'ont pas été jetés : ils étayent la chambre."""
    if n == 3:
        # au niveau 3 ils portent les deux coins de la galerie : tête dans la sablière, chapeau de chêne, colliers de fer, et une moise qui les tient au mur
        y, zs = -3.10, 6.80
        for x in (-1, 1):
            c.rond([(x * 2.95, y, -.3), (x * 2.95, y, 3.2), (x * 2.95, y, zs)], .155, .130, 'ecorce-b', 13)
            c.pave((x * 2.95, y, .06), (.62, .62, .34), 'taille', 0)
            c.bois((x * 2.95 - .42, y, zs + .02), (x * 2.95 + .42, y, zs + .02), .24, .16, 'bois')
            for s_ in (-1, 1):
                c.bois((x * 2.95, y, zs - .85), (x * 2.95 + s_ * .52, y, zs - .04), .12, .12, 'bois')
            for zz in (zs - .95, 3.55, 1.1):
                c.tour([(-.05, .168), (.05, .165)], (x * 2.95, y, zz), 'fer', 16)
            c.bois((x * 2.95, y + .1, 3.55), (x * 1.80, -1.9, 3.55), .15, .13, 'bois')
        c.bois((-3.05, y - .02, 3.72), (3.05, y - .02, 3.72), .13, .17, 'bois')
        return
    c.rond([(-2.95, -3.2, -.3), (-2.2, -3.08, 4.16)], .125, .10, 'ecorce-b', 11)                 # à droite, le poteau de l'escalier fait le même travail
    c.pave((-2.95, -3.2, .02), (.6, .52, .30), 'moellon', 20)
    c.tour([(-.05, .115), (.05, .112)], (-2.26, -3.09, 3.80), 'fer', 14)


def potence(c, x, y0, y1, z, zb, t, m='bois'):
    """La cloche pend à une potence qu'on voit : un bras qui sort du poteau, une jambe dessous, un étrier de fer. zb : le pied de la jambe."""
    c.bois((x, y0 + .25, z), (x, y1 - .22, z), .14, .15, m)
    c.bois((x, y0, zb), (x, y1 + .22, z - .05), .10, .11, m)
    c.bois((x, y0, zb - .15), (x, y0, z + .12), .13, .15, m)
    for d in (-.05, .05):
        c.bois((x + d * 1.7, y1, z + .10), (x + d * .6, y1, z - .20), .02, .05, 'fer', V3(1, 0, 0), .05, 9, 0)
    c.bois((x - .10, y1, z + .10), (x + .10, y1, z + .10), .06, .02, 'fer', None, .05, 9, 0)
    c.pave((x, y1, z - .19), (.09, .08, .10), 'fer')
    cloche(c, (x, y1, z - .22), t)


def casser(c, z):
    r = np.random.default_rng(2)
    garde_corps(c, [(-2.38, -2.3, z), (-2.38, -3.22, z), (.35, -3.22, z)], m='bois-clair')
    c.bois((.35, -3.22, z + .95), (1.25, -3.45, z + .62), .10, .065, 'bois-clair', casse=1)
    c.bois((.5, -3.2, z + .12), (1.5, -3.6, z - .55), .07, .06, 'bois-clair', casse=1)
    c.bois((2.38, -3.22, z - .1), (2.75, -3.5, z + .8), .09, .09, 'bois', casse=1)
    # la rambarde tombée au pied de la tour
    from monde import pente
    sol = pente('tour')
    pose = lambda x, y, d: (x, y, sol(x, y) + d)
    c.bois(pose(.2, -4.3, .05), pose(2.3, -5.0, .06), .10, .07, 'bois-clair', casse=1)
    for i in range(13):
        x, y = r.uniform(-.2, 2.8), r.uniform(-5.3, -3.5)
        a = r.uniform(0, 3.1)
        c.bois(pose(x, y, .03), pose(x + .8 * math.cos(a), y + .8 * math.sin(a), .04 + .08 * r.random()), .045, .04, 'bois-clair', casse=int(r.random() < .5))
    bardeaux_tombes(c, 'tour', (1.3, -4.2), (1.0, .7), 60, r)
    for i in range(4):
        q = rotation(r.uniform(0, 360), r.uniform(-20, 20), r.uniform(-20, 20))
        p = V3(1.0 + .35 * i, -2.8 - .1 * i, z + .06)
        c.bois(p - q[:, 0] * .18, p + q[:, 0] * .18, .14, .020, 'bardeau', q[:, 2])


def trois(c, etat):
    h_ = 6.9
    souche(c, h_, None)
    porte(c, (0, -2.05, 0), 0, .98, 1.5, 'planche-verte', arc=.5, creux=.30, seuil=3)
    for z in (3.6,):
        for f in range(4):
            q = rotation(90 * f)
            for x in np.linspace(-1.8, 1.8, 7):
                c.pave(q @ V3(x, -2.12, 0) + V3(0, 0, z), (.50, .28, .20), 'taille', 90 * f)
    # la galerie fait le tour, sur des corbeaux de pierre et des jambes de bois
    z, g_ = h_ + .34, 3.15
    for f in range(4):
        q = rotation(90 * f)
        for x in np.linspace(-1.9, 1.9, 5):
            for k in range(3):
                c.pave(q @ V3(x, -2.05 - .16 * k, 0) + V3(0, 0, h_ - .62 + .24 * k), (.26, .34 + .30 * k, .23), 'taille', 90 * f)
            c.bois(q @ V3(x, -1.0, 0) + V3(0, 0, h_ + .20), q @ V3(x, -g_ - .10, 0) + V3(0, 0, h_ + .20), .19, .22)
        c.bois(q @ V3(-g_ - .15, -g_ + .05, 0) + V3(0, 0, h_ + .02), q @ V3(g_ + .15, -g_ + .05, 0) + V3(0, 0, h_ + .02), .17, .17)
        for x in (-g_, g_ * .0, g_):
            c.bois(q @ V3(x * .98, -2.1 if abs(x) < 1 else -2.2, 0) + V3(0, 0, h_ - 1.15), q @ V3(x * .98, -g_ + .1, 0) + V3(0, 0, h_), .15, .15) if abs(x) < 1 else c.bois(q @ V3(x * .66, -2.05, 0) + V3(0, 0, h_ - 1.25), q @ V3(x * .97, -g_ + .08, 0) + V3(0, 0, h_), .16, .16)
    c.planches((-g_ - .1, -g_ - .1, z), (g_ + .1, -g_ - .1, z), (0, 1, 0), 2 * g_ + .2, 'bois-clair', .05, .21)
    # le hourd : un parapet de planches, des créneaux
    for f in range(4):
        q = rotation(90 * f)
        T = lambda x, y, d: q @ V3(x, y, 0) + V3(0, 0, z + d)
        for x in np.linspace(-g_, g_, 5):
            c.bois(T(x, -g_, -.2), T(x, -g_, 2.55), .16, .16)
        for x0 in np.linspace(-g_, g_, 5)[:-1]:
            w = g_ / 2
            c.planches(T(x0, -g_ - .03, .05), T(x0, -g_ - .03, .92), q @ V3(1, 0, 0), w, 'bois-clair', .035, .19)
            c.planches(T(x0, -g_ - .03, .92), T(x0, -g_ - .03, 1.42), q @ V3(1, 0, 0), w * .30, 'bois-clair', .035, .16)
            c.planches(T(x0 + w * .70, -g_ - .03, .92), T(x0 + w * .70, -g_ - .03, 1.42), q @ V3(1, 0, 0), w * .30, 'bois-clair', .035, .16)
        c.bois(T(-g_ - .1, -g_ - .06, .10), T(g_ + .1, -g_ - .06, .10), .10, .14)
        c.bois(T(-g_ - .1, -g_ - .06, .90), T(g_ + .1, -g_ - .06, .90), .10, .10)
        c.bois(T(-g_ - .1, -g_, 2.52), T(g_ + .1, -g_, 2.52), .18, .20)
        for x in (-g_, 0, g_):
            for s_ in (-1, 1):
                if abs(x + s_ * .5) < g_:
                    c.bois(T(x, -g_, 1.95), T(x + s_ * .55, -g_, 2.46), .11, .11)
    # le toit, percé d'une lanterne vitrée où brûle le feu
    e, R = g_ + .60, 2.5
    a = math.atan2(R, g_)
    H, zt = z + 2.6, z + 2.6 + R
    coupe = 1.0                                                              # le toit s'arrête sous la lanterne
    for f in range(4):
        q = rotation(90 * f)
        c.pan(V3(0, 0, zt) + q @ V3(-e, 0, 0), q @ V3(1, 0, 0), q @ V3(0, -math.cos(a), -math.sin(a)), 2 * e, e / math.cos(a), dans=lambda u, v: (np.abs(u - e) < v * math.cos(a) + .03) & (v * math.cos(a) > coupe - .15), m='ardoise-b', m2='bardeau', part_neuf=.0, pureau=.18, lb=.17, ep=.016, chevrons=.6)
        d = q @ V3(1, -1, 0)
        c.bois(V3(0, 0, zt + .09) + d * coupe - V3(0, 0, coupe * math.tan(a)), V3(0, 0, zt + .09) + d * e - V3(0, 0, e * math.tan(a)), .13, .07)
    zl = zt - coupe * math.tan(a) + .02
    for f in range(4):
        q = rotation(90 * f)
        c.bois(q @ V3(-coupe - .05, -coupe, 0) + V3(0, 0, zl + .02), q @ V3(coupe + .05, -coupe, 0) + V3(0, 0, zl + .02), .18, .22)
        c.bois(q @ V3(-coupe + .08, -coupe + .08, 0) + V3(0, 0, zl), q @ V3(-coupe + .08, -coupe + .08, 0) + V3(0, 0, zl + 1.72), .14, .14)
        c.bois(q @ V3(-coupe, -coupe + .08, 0) + V3(0, 0, zl + 1.70), q @ V3(coupe, -coupe + .08, 0) + V3(0, 0, zl + 1.70), .13, .14)
        for x in (-.31, .31):
            c.tube([q @ V3(x, -coupe + .08, 0) + V3(0, 0, zl + .1), q @ V3(x, -coupe + .08, 0) + V3(0, 0, zl + 1.65)], .016)
        c.tube([q @ V3(-.85, -coupe + .08, 0) + V3(0, 0, zl + .9), q @ V3(.85, -coupe + .08, 0) + V3(0, 0, zl + .9)], .013)
        if f != 0:
            c.toile(np.array([[q @ V3(u * .85, -coupe + .08, 0) + V3(0, 0, zl + .12 + v * 1.5) for u in (-1, 1)] for v in (0, 1)]), 'verre')
    d = Chantier(c.M, c.A, 5)
    pavillon(d, zl + 1.78, 1.8, 1.25, .30, 'ardoise-b')
    d.poser()
    fl = hameau.matiere_flamme(2.4)
    for i, (x, y, t) in enumerate(((0, 0, .95), (.14, -.06, .70), (-.15, .02, .72))):
        flamme(fl, t, t * .27, 40 + i).location = (x, y, zl + .52)
    c.tour([(.18, .10), (.30, .30), (.52, .46), (.54, .44), (.40, .20), (.36, 0)], (0, 0, zl), 'fer', 20)
    lampe((0, -.05, zl + 1.15), 420 * c.M['nuit'], (1, .50, .18), .22, 'balise')
    # le miroir de fer poli, derrière le feu
    r_ = np.linspace(0, 1, 9)
    A_ = np.linspace(0, PI2, 29)
    c.ajoute('laiton', np.array([[(.62 * q * math.cos(t), .55 - .28 * q * q, zl + .98 + .62 * q * math.sin(t)) for t in A_] for q in r_]).reshape(-1, 3), [(i * 29 + j, (i + 1) * 29 + j, (i + 1) * 29 + j + 1, i * 29 + j + 1) for i in range(8) for j in range(28)], lisse=True)
    # la cloche, la longue-vue, les lanternes
    potence(c, -g_ / 2, -g_, -g_ - .72, z + 1.86, z + 1.0, .34)
    c.tour([(0, .035), (.42, .042), (.43, .050), (.88, .058), (.90, .066), (.98, .066), (.98, .05)], (1.05, -g_ + .25, z + 1.18), 'laiton', 14, rotation(8, 82, 0))
    c.lanterne((1.9, -g_ + .35, z + 2.35), 30, 1.1)
    c.lanterne((-1.9, g_ - .5, z + 2.35), 24, 1.1)
    lampe((0, -2.6, z + 1.6), 60 * c.M['nuit'], (1, .55, .24), .3, 'guet')
    c.lanterne((-.85, -2.34, 2.15), 16, 1.0)
    c.tube([(-.85, -2.0, 2.22), (-.85, -2.34, 2.22), (-.85, -2.34, 2.15)], .012)
    # l'ancienne chambre de bois est devenue l'abri du guetteur, au pied de la tour
    c2 = Chantier(c.M, c.A, 8)
    x0, y0 = 0, 0
    for x in (-1.15, 1.15):
        for y in (-1.0, 1.0):
            c2.bois((x, y, -.1), (x, y, 2.05), .15, .15)
    c2.planches((-1.15, 1.0, 0), (1.15, 1.0, 0), (0, 0, 1), 2.0, 'bois-gris', .035, .19)
    for g in (-1, 1):
        c2.planches((g * 1.15, -1.0, 0), (g * 1.15, 1.0, 0), (0, 0, 1), 2.0, 'bois-gris', .035, .19)
    c2.planches((-1.15, -1.0, 0), (-1.15, -1.0, 2.0), (1, 0, 0), .75, 'planche-verte', .035, .16)
    an = math.radians(22)
    c2.pan((-1.45, 1.25, 2.95), (1, 0, 0), (0, -math.cos(an), -math.sin(an)), 2.9, 2.75 / math.cos(an), part_neuf=.06)
    c2.poser_en((3.45, -.4, 0))
    buche(c, (-2.8, .4, 0), 2.2, 1.25, 90)
    etais(c, 3)
    banc(c, -1.75, -2.45)


def banc(c, x, y, lg=1.2):
    c.bois((x - lg / 2, y, .43), (x + lg / 2, y, .43), .30, .07, 'bois-clair')
    for g in (-1, 1):
        c.bois((x + g * (lg / 2 - .18), y, -.05), (x + g * (lg / 2 - .18), y, .40), .24, .08, 'bois', V3(1, 0, 0))


def sol(u, v, n):
    e = 2.4 if n < 3 else 3.2
    d = np.hypot(np.clip(np.abs(u - .4) - e, 0, None), np.clip(np.abs(v + .8) - e - .4, 0, None))
    return np.exp(-(d / .7) ** 2)
