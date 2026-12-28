"""Le marché. Deux étals sous une toile, ouverts quand quelqu'un a quelque chose à vendre. Puis une halle de bois, avec le premier étal resté devant.
Enfin une grande halle sur piles de pierre, un lanterneau, une fontaine et la balance du village, où l'on pèse devant tout le monde."""
from pieces import *

FRUITS = {'pomme-j': (.52, .36, .07), 'pomme-v': (.22, .32, .06), 'prune-f': (.11, .045, .10), 'carotte': (.62, .235, .040), 'courge': (.56, .285, .055), 'poterie': (.36, .205, .120), 'fromage': (.62, .45, .19), 'miel': (.50, .235, .03)}


def etal(c, p, rot, lg, couleurs, quoi, graine=0, prof=1.25, haut=2.55, auvent=True, etat=None):
    """Un étal : quatre perches, un auvent rayé, un plateau sur tréteaux, des caisses pleines."""
    d = Chantier(c.M, c.A, 600 + graine)
    r = d.r
    y0, y1 = -prof / 2, prof / 2
    if auvent:
        for g in (-1, 1):
            neuf = etat == 'repare' and g < 0
            d.rond([(g * (lg / 2 + .10), y0 - .08, -.25), (g * (lg / 2 + .10), y0 - .08, haut - .42)], .048, .04, 'bois-neuf' if neuf else 'bois-clair')
            d.rond([(g * (lg / 2 + .10), y1 + .10, -.25), (g * (lg / 2 + .10), y1 + .10, haut)], .048, .04, 'bois-clair')
            d.rond([(g * (lg / 2 + .10), y1 + .12, haut - .02), (g * (lg / 2 + .10), y0 - .62, haut - .58)], .035, .03, 'bois-clair')
        d.rond([(-lg / 2 - .22, y1 + .10, haut), (lg / 2 + .22, y1 + .10, haut)], .040, .035, 'bois-clair')
        d.rond([(-lg / 2 - .22, y0 - .10, haut - .43), (lg / 2 + .22, y0 - .10, haut - .43)], .036, .032, 'bois-clair')
        d.auvent((-lg / 2 - .18, y1 + .14, haut + .05), (lg / 2 + .18, y1 + .14, haut + .05), (-lg / 2 - .18, y0 - .68, haut - .58), (lg / 2 + .18, y0 - .68, haut - .58), couleurs, 5, .07, .20, 18, 70)
        if etat == 'repare':                                                # la pièce cousue, d'une autre toile
            P = np.array([[(-.75 + .62 * u, y0 - .02 - .42 * v, haut - .405 - .148 * v + .012) for u in np.linspace(0, 1, 8)] for v in np.linspace(-.9, .9, 8)])
            d.toile(P + [0, 0, .028], 'toile-blanche')
            for v in np.linspace(-.9, .9, 9):
                for u in (0, .62):
                    d.tube([(-.79 + u, y0 - .02 - .42 * v, haut - .355 - .148 * v), (-.71 + u, y0 - .05 - .42 * v, haut - .36 - .148 * v)], .006, 'corde', 5)
        d.lanterne((lg / 2 - .25, y0 - .10, haut - .47), 14, .8)
    for i in range(int(prof / .2)):
        d.bois((-lg / 2, y0 + .1 + i * .2, .80), (lg / 2, y0 + .1 + i * .2, .80), .19, .04, 'bois-clair')
    for g in (-1, 1):
        for f in (-1, 1):
            d.bois((g * (lg / 2 - .22), f * (prof / 2 - .08), 0), (g * (lg / 2 - .22), f * (prof / 2 - .28), .78), .065, .065)
        d.bois((g * (lg / 2 - .22), y0 + .2, .35), (g * (lg / 2 - .22), y1 - .2, .35), .05, .07)
    garnir(d, quoi, lg, y0, y1, r)
    d.poser_en(p, rot)


def garnir(d, quoi, lg, y0, y1, r):
    """Ce que l'on vend. Les fruits ont leur vraie taille : une pomme fait sept centimètres."""
    n = max(2, int(lg / .62))
    X = [-lg / 2 + (i + .5) * lg / n for i in range(n)]
    if quoi == 'fruits':
        for i, x in enumerate(X):
            m, t = (('pomme-j', .036), ('chou', .085), ('carotte', .024), ('pomme-v', .036), ('prune-f', .022))[i % 5]
            d.caisse((x, y0 + .36, .83), (.54, .50, .17), 0, 'bois-clair', None, (-12, 0))
            q = {'chou': 7, 'prune-f': 70, 'carotte': 0}.get(m, 34)
            if m == 'carotte':
                for k in range(24):
                    a = V3(x - .20 + r.uniform(0, .40), y0 + .20 + r.uniform(-.02, .05), .96 + r.uniform(0, .07))
                    d.rond([a, a + V3(r.normal(0, .02), .20, .035)], .021, .006, m, 7, .02)
                    hameau_brins(d, a + V3(0, .20, .035), r)
            else:
                P = [V3(x + r.uniform(-.21, .21), y0 + .36 + r.uniform(-.19, .19), 0) for _ in range(q)]
                P = [p + V3(0, 0, .93 + .21 * (p[1] - y0 - .36) + r.uniform(0, .05 if m != 'chou' else .03)) for p in P]
                boules(d, P, t, m)
        d.sacs([(-lg / 2 + .3, y1 + .05, 0, .95, 20), (lg / 2 - .35, y1 + .08, 0, .85, 60)])
    elif quoi == 'etoffes':
        C = ('toile-sarcelle', 'toile-ecrue', 'toile-bleue', 'toile-prune', 'toile-ocre', 'toile-blanche')
        for j in range(3):
            for i in range(5 - j):
                x = -lg * .30 + (i + j / 2) * .19
                d.tour([(-.42, .0), (-.42, .085), (.42, .085), (.42, 0)], (x, y0 + .55, .91 + j * .155), C[(i + 2 * j) % 6], 16, np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]]))
        x = lg * .24
        d.toile(np.array([[(x - .32 + u * .64, y0 + .60 - .62 * min(v, .66) / .66 - .02 * (v > .66), .84 - (max(0, v - .66) / .34) * .55 + .012 * math.sin(u * 13)) for u in np.linspace(0, 1, 18)] for v in np.linspace(0, 1, 16)]), ('toile-bleue', 'toile-ecrue'), 3)
        for k in range(4):
            d.blocs([(x, y1 - .35, .86 + .055 * k)], [rotation(r.normal(0, 4))], [(.46, .34, .05)], C[k + 1], jeu=0, bosse=.05)
    elif quoi == 'pots':
        for i in range(int(lg / .30)):
            for k, y in enumerate((y0 + .26, y0 + .62, y0 + .95)):
                t = r.uniform(.75, 1.15)
                x = -lg / 2 + .2 + i * .30 + r.normal(0, .02)
                m = 'poterie' if (i + k) % 3 else 'toile-ecrue'
                m = 'poterie' if m != 'poterie' and k else 'poterie'
                f = [[(0, .05), (.02, .07), (.11, .105), (.19, .085), (.23, .055), (.26, .065), (.26, .05), (.20, .04)], [(0, .06), (.04, .10), (.09, .125), (.095, .115), (.03, .02)], [(0, .05), (.14, .055), (.15, .05), (.02, .03)]][(i * 2 + k) % 3]
                d.tour(f, (x, y, .82), m, 16, None, True, t)
    else:                                                                   # fromages, miel, pains
        for i, x in enumerate(X):
            if i % 3 == 0:
                for k in range(3):
                    d.tour([(0, 0), (0, .14), (.015, .155), (.085, .155), (.10, .14), (.10, 0)], (x + .02 * (k % 2), y0 + .45, .825 + .102 * k), 'fromage', 22)
            elif i % 3 == 1:
                for k in range(8):
                    q = (x - .19 + (k % 4) * .125, y0 + .30 + (k // 4) * .16, .82)
                    d.tour([(0, .045), (.10, .045), (.115, .03), (.125, .035)], q, 'miel', 12)
                    d.tour([(.115, .044), (.135, .040), (.14, 0)], q, 'toile-ecrue', 10)
            else:
                d.blocs([(x + r.uniform(-.18, .18), y0 + .32 + .22 * (k % 3), .885 + .05 * (k > 5)) for k in range(8)], [rotation(r.uniform(-25, 25)) for _ in range(8)], [(.27, .15, .11)] * 8, 'pain', jeu=.06, bosse=.05)


def hameau_brins(d, p, r):
    for _ in range(4):
        d.rond([p, p + V3(r.normal(0, .03), r.uniform(.05, .11), r.uniform(.01, .05))], .003, .002, 'chou', 4)


def renverse(c, p):
    """Le premier étal, renversé : le plateau sur le flanc, la toile à terre, les pommes parties dans la pente."""
    d = Chantier(c.M, c.A, 640)
    r = d.r
    q = rotation(-9, -74, 0)
    T = lambda x, y, z: q @ V3(x, y, z) + V3(0, .1, .58)
    for i in range(6):
        d.bois(T(-1.2, -.5 + i * .2, 0), T(1.2 - .35 * (i == 1), -.5 + i * .2, 0), .19, .04, 'bois-clair', q[:, 2], casse=int(i in (1, 4)))
    for g in (-1, 1):
        for f in (-1, 1):
            d.bois(T(g * .98, f * .5, -.03), T(g * .98, f * .32, -.76), .065, .065, 'bois', casse=int(g * f > 0))
    d.rond([(-1.35, .75, -.2), (-1.30, .72, 2.4)], .048, .04, 'bois-clair')
    d.rond([(1.35, .72, -.2), (1.42, .68, .85)], .048, .044, 'bois-clair')
    d.rond([(1.30, .62, .86), (.2, -1.15, .08)], .044, .036, 'bois-clair')
    d.rond([(-1.32, .72, 2.36), (1.2, -.95, .10)], .040, .035, 'bois-clair')
    # la toile, accrochée d'un côté, tombée de l'autre
    U, V = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, 1, 26), indexing='ij')
    z = 2.40 * np.clip(1 - U * 1.25, 0, 1) ** 1.35 * (1 - .30 * V)
    x = -1.32 + U * 2.75
    y = .72 - V * (1.0 + .5 * U) - .55 * U
    z = np.maximum(z - .28 * np.sin(V * math.pi) * (1 - U), .035 + .07 * np.abs(np.sin(U * 17 + V * 5)) * np.abs(np.sin(V * 7 + U * 3)) + .05 * (1 + np.sin(U * 9 - V * 6)) * (V > .05))
    d.toile(np.dstack([x, y, z]).transpose(1, 0, 2), ('toile-ocre', 'toile-ecrue'), 5)
    d.caisse((-.9, -1.55, .30), (.54, .50, .20), 24, 'bois-clair', None, (82, 0))
    d.caisse((.95, -1.75, .0), (.54, .50, .20), -30)
    P = [V3(-.75 + r.normal(0, .55), -1.95 + r.normal(0, .42), .034) for _ in range(46)]
    boules(d, [q_ for q_ in P if q_[1] < -1.3], .036, 'pomme-j')
    boules(d, [V3(.6 + r.normal(0, .8), -2.2 + r.normal(0, .35), .034) for _ in range(26)], .036, 'pomme-v')
    boules(d, [V3(.2, -2.5, .08), V3(1.5, -2.05, .08), V3(-.1, -1.75, .08)], .085, 'chou')
    d.sacs([(-1.75, -.5, .05, .95, 20)])
    d.poser_en(p, 6)


def halle(c, n, etat):
    """La halle : des poteaux sur des dés de pierre, de grandes jambes de force, un toit à quatre pans qui descend bas."""
    L, P, H, R = 7.4, 4.8, 3.0, 2.7
    y = 1.5
    X = np.linspace(-L / 2, L / 2, 4)
    for x in X:
        for g in (-1, 1):
            q = y + g * P / 2
            casse = etat == 'abime' and g < 0 and x == X[2]
            c.pave((x, q, .12), (.52, .52, .42), 'taille')
            if casse:
                c.bois((x, q, .3), (x + .08, q - .02, 1.35), .24, .24, casse=1)
                c.bois((x - .5, q - 1.35, .14), (x + 1.15, q - .75, .20), .23, .23, casse=1)
            elif etat == 'repare' and g < 0 and x == X[2]:
                c.bois((x, q, .3), (x, q, 1.3), .24, .24)
                c.bois((x, q, 1.05), (x, q, H), .24, .24, 'bois-neuf')
                for f in (-1, 1):
                    c.bois((x + f * .155, q, .75), (x + f * .155, q, 1.75), .06, .22, 'bois-neuf', V3(1, 0, 0))
                for z in (.90, 1.60):
                    c.bride((x, q, z), (0, 0, 1), .38, .26, 'fer-neuf')
            else:
                c.bois((x, q, .3), (x, q, H), .24, .24)
            for f in (-1, 1):
                if X[0] - .1 < x + f * 1 < X[-1] + .1 and not casse:
                    c.bois((x, q, H - .95), (x + f * .85, q, H - .04), .14, .15, 'bois-neuf' if etat == 'repare' and g < 0 and x == X[2] else 'bois')
            if not casse:
                c.bois((x, q, H - .95), (x, q - g * .85, H - .04), .14, .15)
        c.bois((x, y - P / 2 - .25, H + .08), (x, y + P / 2 + .25, H + .08), .20, .24)
        if abs(x) < 2:
            c.ferme(x, P, H + .1, R, y0=y)
    for g in (-1, 1):
        c.bois((-L / 2 - .25, y + g * P / 2, H + .05), (L / 2 + .25, y + g * P / 2, H + .05), .22, .24)
        c.bois((g * L / 2, y - P / 2, H + .05), (g * L / 2, y + P / 2, H + .05), .20, .22)
    k = {}
    W = L + 1.32
    if etat:
        t = tache(5.6, 2.55, 1.05, .95, 8)
        k = dict(trou=t) if etat == 'abime' else dict(neuf=tache(5.6, 2.55, 1.2, 1.08, 8))
    quatre_pans(c, L, P, H + .34, R, .66, (0, y), part=.06, **k)
    for x in (-1.25, 1.25):
        c.lanterne((x, y - .4, H + .0), 34, 1.1, .1)
    c.tour([(0, .11), (.12, .09), (.20, .05), (.32, .08), (.42, .03), (.95, .008)], (0, y, H + R + .39), 'fer', 12)
    etal(c, (-2.3, y - .8, 0), 0, 2.1, None, 'etoffes', 2, auvent=False)
    etal(c, (2.35 if not etat else 2.5, y + .5, 0), 0, 2.0, None, 'pots', 3, auvent=False)
    etal(c, (0, y + 1.2, 0), 0, 2.2, None, 'fromages', 4, auvent=False)
    if etat == 'abime':
        r = np.random.default_rng(6)
        for i in range(60):
            q = rotation(r.uniform(0, 360), r.uniform(-16, 16), r.uniform(-16, 16))
            p = V3(1.3 + r.normal(0, .7), y - P / 2 - .2 + r.normal(0, .5), .04 + r.uniform(0, .08))
            c.bois(p - q[:, 0] * .19, p + q[:, 0] * .19, r.uniform(.10, .17), .02, 'bardeau', q[:, 2])


def grande(c):
    """Huit piles de pierre, deux étages de toit : entre les deux, un bandeau vitré qui fait lanterne la nuit."""
    L, P, H, R = 11.2, 6.6, 3.45, 3.4
    y = 2.0
    X = np.linspace(-L / 2 + .3, L / 2 - .3, 5)
    for x in X:
        for g in (-1, 1):
            q = y + g * (P / 2 - .25)
            c.cheminee(x, q, -.2, H - .55, .66, .60, 'taille', False, prof=.66)
            c.pave((x, q, .10), (.92, .92, .42), 'taille')
            c.pave((x, q, H - .48), (.86, .86, .18), 'taille')
            for f in (-1, 1):
                if X[0] - .1 < x + f < X[-1] + .1:
                    c.bois((x + f * .22, q, H - .40), (x + f * 1.05, q, H + .06), .17, .17)
            c.bois((x, q - g * .2, H - .40), (x, q - g * 1.15, H + .06), .17, .17)
        c.bois((x, y - P / 2 - .15, H + .22), (x, y + P / 2 + .15, H + .22), .24, .28)
        if abs(x) < 4:
            c.ferme(x, P - .5, H + .22, R - .1, w=.2, y0=y)
    for g in (-1, 1):
        c.bois((-L / 2 - .15, y + g * (P / 2 - .25), H + .12), (L / 2 + .15, y + g * (P / 2 - .25), H + .12), .26, .28)
        c.bois((g * (L / 2 - .3), y - P / 2, H + .12), (g * (L / 2 - .3), y + P / 2, H + .12), .24, .26)
    # le toit du bas s'arrête sous le bandeau
    cp = 1.35
    a = quatre_pans(c, L, P, H + .50, R, .72, (0, y), part=.05, coupe=cp)
    zb = H + .50 + R - cp * math.tan(a)
    l2, p2 = L - P + 2 * cp, 2 * cp
    hb = 1.12
    for f in (-1, 1):
        yy = y + f * (p2 / 2 - .05)
        for z in (zb - .02, zb + hb):
            c.bois((-l2 / 2, yy, z), (l2 / 2, yy, z), .16, .15)
            c.bois((f * (l2 / 2 - .05), y - p2 / 2, z), (f * (l2 / 2 - .05), y + p2 / 2, z), .16, .15)
        n = 12
        for i in range(n + 1):
            x = -l2 / 2 + .06 + i * (l2 - .12) / n
            c.bois((x, yy, zb), (x, yy, zb + hb), .09 if i % 3 else .15, .10)
        for i in range(5):
            q = y - p2 / 2 + .06 + i * (p2 - .12) / 4
            c.bois((f * (l2 / 2 - .05), q, zb), (f * (l2 / 2 - .05), q, zb + hb), .10, .10)
        c.toile(np.array([[(-l2 / 2, yy, z), (l2 / 2, yy, z)] for z in (zb, zb + hb)]), 'vitre-h')
        c.toile(np.array([[(f * (l2 / 2 - .05), y - p2 / 2, z), (f * (l2 / 2 - .05), y + p2 / 2, z)] for z in (zb, zb + hb)]), 'vitre-h')
    quatre_pans(c, l2, p2, zb + hb + .16, 1.45, .30, (0, y), part=.35, pureau=.17)
    # le clocheton, sa cloche d'ouverture
    zc = zb + hb + 1.53
    for sx in (-.36, .36):
        for sy in (-.36, .36):
            c.bois((sx, y + sy, zc - .45), (sx, y + sy, zc + 1.0), .11, .11)
    for f in range(4):
        q = rotation(90 * f)
        c.bois(V3(0, y, zc + .12) + q @ V3(-.40, -.36, 0), V3(0, y, zc + .12) + q @ V3(.40, -.36, 0), .09, .09)
    quatre_pans(c, .74, .74, zc + 1.0, 1.05, .24, (0, y), pureau=.13, lb=.11, chevrons=0, part=.3)
    c.tour([(0, .0), (0, .10), (-.05, .14), (-.20, .16), (-.32, .22), (-.33, .19)], (0, y, zc + .85), 'laiton', 20)
    c.tour([(0, .06), (.10, .05), (.16, .025), (.24, .05), (.30, .02), (.75, .006)], (0, y, zc + 2.03), 'fer', 12)
    for x in (-3.9, -1.3, 1.3, 3.9):
        c.lanterne((x, y - 1.6, H + .12), 40, 1.2, .15)
        c.lanterne((x, y + 1.4, H + .12), 26, 1.2, .15)
    etal(c, (-3.9, y - 1.4, 0), 0, 2.2, None, 'etoffes', 2, auvent=False)
    etal(c, (3.9, y - 1.2, 0), 0, 2.2, None, 'pots', 3, auvent=False)
    etal(c, (-1.3, y + 1.2, 0), 0, 2.3, None, 'fromages', 4, auvent=False)
    etal(c, (2.0, y + 1.3, 0), 0, 2.3, None, 'fruits', 5, auvent=False)
    balance(c, (.0, y - P / 2 + .25, H - .05))


def balance(c, p):
    """La grande balance : un fléau, deux plateaux de laiton, des sacs d'un côté, des poids de pierre de l'autre."""
    p = np.asarray(p, float)
    c.tube([p + V3(0, 0, .2), p - V3(0, 0, .45)], .016)
    b = p - V3(0, 0, .52)
    c.bois(b - V3(.92, 0, .05), b + V3(.92, 0, .05), .05, .09, 'fer', None, .1, 9, 0)
    c.tour([(-.05, 0), (-.05, .07), (.05, .07), (.05, 0)], b, 'laiton', 16, np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))
    for g in (-1, 1):
        h_ = b + V3(g * .90, 0, g * .05)
        q = h_ - V3(0, 0, 1.05)
        for a in range(3):
            c.tube([h_, q + V3(.33 * math.cos(a * PI2 / 3 + .5), .33 * math.sin(a * PI2 / 3 + .5), .03)], .006)
        c.tour([(-.03, 0), (-.02, .24), (.03, .35), (.045, .355), (.0, .25), (-.005, 0)], q, 'laiton', 26)
        if g < 0:
            c.sacs([(q[0], q[1], q[2], .75, 30)])
        else:
            for k, t in enumerate((.20, .16, .12)):
                c.pave(q + V3(-.08 + .11 * k, .06 * (k % 2), t / 2), (t, t, t), 'taille', 20 * k)


def fontaine(c, p):
    """Un bassin rond, une pile, deux goulots. L'eau du village, au milieu du bruit."""
    p = np.asarray(p, float)
    n = 15
    for k, (z, R, t) in enumerate(((.13, 1.12, .28), (.40, 1.08, .26))):
        for i in range(n):
            a = (i + .5 * k) / n * PI2
            c.pave(p + V3(R * math.cos(a), R * math.sin(a), z), (.24, PI2 * R / n - .015, t), 'taille', math.degrees(a), .03)
    c.tour([(.44, 0), (.44, 1.0)], p, 'eau-b', 34)
    c.cheminee(p[0], p[1], -.1, 1.55, .44, .36, 'taille', False)
    c.pave(p + V3(0, 0, 1.62), (.56, .56, .15), 'taille')
    boules(c, [p + V3(0, 0, 1.86)], .19, 'taille')
    for g in (-1, 1):
        a = V3(g * .8, -.6, 0)
        c.tube([p + a * .15 + V3(0, 0, 1.18), p + a * .40 + V3(0, 0, 1.16), p + a * .44 + V3(0, 0, 1.12)], .025, 'laiton')
        c.tube([p + a * (.44 + .20 * t) + V3(0, 0, 1.12 - .68 * t * t) for t in np.linspace(0, 1, 9)], .014, 'eau-b')


def marche(M, A, n, etat=None):
    for k, v in FRUITS.items():
        M.setdefault(k, mat('gj-' + k, v, .55, bump=.25, scale=30, var=.35))
    M.setdefault('eau-b', mat('gj-eau-bassin', (.020, .045, .048), .05))
    M.setdefault('vitre-h', mat('gj-vitre-halle', (.10, .09, .07), .18, emit=((1, .50, .18), .30 * M['nuit'] + (1.5 if M['nuit'] > 1 else 0)), var=.3))
    c = Chantier(M, A, 550)
    ocre, sar = ('toile-ocre', 'toile-ecrue'), ('toile-sarcelle', 'toile-ecrue')
    if n == 1:
        etal(c, (-2.1, -.6, 0), -14, 2.4, ocre, 'fruits', 1)
        etal(c, (1.7, .7, 0), 10, 2.3, sar, 'etoffes', 2)
        # une couverture par terre, avec trois pots : le troisième marchand n'a pas encore d'étal
        c.toile(np.array([[(.9 + u * 1.5 + .1 * v, -2.7 + v * 1.0, .035 + .012 * math.sin(u * 11 + v * 7)) for u in np.linspace(0, 1, 22)] for v in np.linspace(0, 1, 14)]), ('toile-prune', 'toile-ecrue'), 4)
        for i, (x, y) in enumerate(((1.25, -2.4), (1.7, -2.1), (2.1, -2.45), (1.75, -2.55), (1.2, -2.0))):
            c.tour([[(0, .05), (.02, .07), (.11, .105), (.19, .085), (.23, .055), (.26, .065), (.26, .05), (.20, .04)], [(0, .06), (.04, .10), (.09, .125), (.095, .115), (.03, .02)]][i % 2], (x, y, .05), 'poterie', 16)
        import ecurie
        ecurie.chariot(c, (-4.9, 1.9, 0), 62, False)
        c.sacs([(-3.75, .75, 0, 1.0, 10), (-3.4, 1.15, 0, .9, 50)])
        c.caisse((3.5, .35, 0), (.62, .52, .40), 14)
        c.caisse((3.55, .4, .41), (.56, .48, .34), 30, plein=(5, (.10, .16), 'toile-ecrue'))
        # le mât du marché : un fanion dit que c'est ouvert
        c.rond([(-.15, 1.7, -.3), (-.10, 1.7, 4.3)], .06, .038, 'ecorce-b')
        fanion(c, (-.10, 1.7, 4.2), 1.15)
    elif n == 2:
        halle(c, n, etat)
        if etat == 'abime':
            renverse(c, (-1.9, -2.9, 0))
        else:
            etal(c, (-2.2, -2.75, 0), -10, 2.4, ocre, 'fruits', 1, etat=etat)
        etal(c, (4.9, -1.2, 0), 26, 2.0, sar, 'pots', 7) if not etat else None
        c.sacs([(3.3, -1.45, 0, 1.0, 10), (3.0, -1.15, 0, .9, 50)]) if not etat else None
        c.tonneau((-4.4, -.9, 0), .30, .8)
        c.tonneau((-4.45, -.2, 0), .30, .8)
    else:
        grande(c)
        etal(c, (-3.7, -3.2, 0), -12, 2.4, ocre, 'fruits', 1)
        etal(c, (4.4, -3.0, 0), 14, 2.3, sar, 'fromages', 7)
        fontaine(c, (.5, -3.6, 0))
        for i, x in enumerate((-6.2, 6.1)):
            c.rond([(x, -2.0, -.3), (x, -2.0, 4.4)], .06, .04, 'bois-clair')
            fanion(c, (x, -2.0, 4.3), 1.2, i)
        c.tonneau((6.3, -.6, 0), .30, .8)
        c.caisse((6.2, .3, 0), (.7, .6, .45), 14)
    f = {1: lambda x, y: 0, 2: lambda x, y: float(np.exp(-(x / 4.6) ** 8 - ((y - .8) / 3.6) ** 8)) * .92, 3: lambda x, y: float(np.exp(-(x / 6.9) ** 8 - ((y - .2) / 5.4) ** 8))}[n]
    if n > 1:
        from monde import pente
        pavage(c, f, -7.6, 7.6, -6.0, 5.8, h=pente('marche'))
    c.poser()


def fanion(c, p, l=1.1, k=0):
    p = np.asarray(p, float)
    P = np.array([[p + V3(u * l, .10 * math.sin(u * 7 + k) * u, -.10 * u - v * (.46 * (1 - .75 * u)) - .03 * math.sin(u * 6)) for u in np.linspace(.03, 1, 22)] for v in np.linspace(0, 1, 8)])
    c.toile(P, 'toile-sarcelle' if k else 'toile-ocre')


def sol(u, v, n):
    L, y0, y1 = {1: (3.9, -3.2, 2.2), 2: (5.0, -4.2, 4.4), 3: (6.8, -5.4, 5.6)}[n]
    d = np.hypot(np.clip(np.abs(u) - L, 0, None), np.clip(np.maximum(v - y1, y0 - v), 0, None))
    return np.exp(-(d / .9) ** 2) * (.75 if n == 1 else 1)
