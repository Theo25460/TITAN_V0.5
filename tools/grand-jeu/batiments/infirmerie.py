"""L'infirmerie, dans la vieille chapelle. Au début, une moitié de toit et une toile sur l'autre ; on soigne sous la toile. Puis le toit est refait,
une galerie abrite les herbes qui sèchent, le jardin de simples s'ouvre au soleil. Enfin une serre de verre et une petite maison de bains, chauffée par la source."""
from pieces import *

X, W, Y0, Y1, H, R = -1.15, 4.9, -3.0, 4.1, 3.05, 2.95                # la nef : le pignon nous regarde
SX, SW, S0, S1 = 5.15, 3.3, -1.7, 3.3                                  # la serre


def nef(c, n):
    L = Y1 - Y0
    x0, x1 = X - W / 2, X + W / 2
    cx = W / 2
    pig = pignon(W, H, R)
    haut = lambda s, z: ((z < H + (R + .42) * (1 - np.abs(np.asarray(s) - cx) / (W / 2)) + .12) & (np.asarray(s) >= 0)) | ((np.abs(np.asarray(s) - cx) < .92) & (z < H + R + 1.15) & (z > H))
    manque = {1: .60, 2: .34, 3: .26}[n]
    f = perce(haut, (cx - .66, cx + .66, -1, 1.65, .66), (cx - .40, cx + .40, 3.45, 3.85, .40), (cx - .36, cx + .36, H + R + .02, H + R + .52, .34))
    c.mur((x0, Y0 + .3), (x1, Y0 + .3), 0, f, H + R + 1.2, .6)
    c.enduit((x0, Y0 + .3), (x1, Y0 + .3), 0, perce(lambda s, z: haut(s, z) & (z < H + R - .3), (cx - .98, cx + .98, -1, 1.65, .98), (cx - .62, cx + .62, 3.3, 3.85, .62)), H + R, .6, 'chaux', manque, -1, graine=3)
    c.arc((x0, Y0 + .3), (x1, Y0 + .3), 0, cx, 1.30, 1.65, .66, .6, n=11, haut=.32)
    # l'œil-de-bœuf, son cercle de pierre
    for i in range(12):
        a = (i + .5) / 12 * PI2
        c.blocs([(X + .50 * math.cos(a), Y0 + .02, 3.85 + .50 * math.sin(a))], [np.array([[-math.sin(a), 0, math.cos(a)], [0, 1, 0], [math.cos(a), 0, math.sin(a)]])], [(.27, .22, .20)], 'taille', True)
    hameau_vitrail(c, (X, Y0 + .16, 3.85), .42)
    porte(c, (X, Y0, 0), 0, 1.24, 1.60, 'planche-verte', arc=.62, creux=.34, seuil=2)
    # la couverture de pierre du pignon, et le chapeau du clocher
    for g in (-1, 1):
        k = 7
        for i in range(k):
            t = (i + .5) / k
            if (1 - t) * W / 2 < .85 and i > 2 and (W / 2) * (1 - t) < .95:
                continue
            p = V3(X + g * (W / 2) * (1 - t), Y0 + .3, H + (R + .42) * t + .16)
            a = math.degrees(math.atan2(R + .42, W / 2))
            c.blocs([p], [rotation(0, 0, a * g)], [(.56, .74, .11)], 'taille', jeu=.03)
        c.pave((X + g * (W / 2 - .02), Y0 + .3, H + .04), (.40, .74, .26), 'taille')
    for g in (-1, 1):
        c.blocs([(X + g * .48, Y0 + .3, H + R + 1.33)], [rotation(0, 0, 27 * g)], [(1.12, .76, .11)], 'taille', jeu=.02)
    boules(c, [(X, Y0 + .3, H + R + 1.72)], .12, 'taille')
    # les longs murs et le chevet
    c.mur((x1 - .28, Y0 + .5), (x1 - .28, Y1), 0, perce(droit(H), *[(s - .36, s + .36, .95, 1.75, .36) for s in (1.4, 3.3, 5.2)]), H, .56)
    c.mur((x0 + .28, Y1), (x0 + .28, Y0 + .5), 0, droit(H), H, .56)
    c.mur((x1, Y1 - .28), (x0, Y1 - .28), 0, pig, H + R, .56)
    c.enduit((x1 - .28, Y0 + .5), (x1 - .28, Y1), 0, perce(droit(H), *[(s - .58, s + .58, .95, 1.75, .58) for s in (1.4, 3.3, 5.2)]), H, .56, 'chaux', manque + .06, -1, graine=6)
    for s in (1.4, 3.3, 5.2):
        c.arc((x1 - .28, Y0 + .5), (x1 - .28, Y1), 0, s, .74, 1.75, .36, .56, n=7, haut=.22)
        fenetre(c, (x1, Y0 + .5 + s, 1.42), 90, .68, .92, creux=.24, linteau='', force=26)
    for y in (Y0 + .72, Y0 + 2.85, Y0 + 4.75, Y1 - .3):                     # les contreforts
        for i in range(6 if n == 1 else 5):
            c.pave((x1 + .20 - .030 * i, y, .16 + i * .37), (.58 - .06 * i, .52, .36), 'taille')


def hameau_vitrail(c, p, r_):
    p = np.asarray(p, float)
    A_ = np.linspace(0, PI2, 25)
    c.ajoute('oculus', [p + V3(r_ * math.cos(a), 0, r_ * math.sin(a)) for a in A_[:-1]] + [p], [(i, (i + 1) % 24, 24) for i in range(24)])
    # une fleur à huit pétales ronds, sans aucun rayon droit : une étoile y prendrait un sens religieux
    c.tube([p + V3(r_ * .20 * math.cos(a), -.02, r_ * .20 * math.sin(a)) for a in A_], .012)
    for i in range(8):
        a, u = i / 8 * PI2 + .2, np.linspace(0, math.pi, 13)
        lo, la = r_ * (.20 + .76 * np.sin(u / 2) ** 1.0 * np.sin(u / 2)), r_ * .27 * np.sin(u) * (1 + .35 * (1 - np.cos(u)) / 2)
        G = [(q, s) for q, s in zip(lo, la)] + [(q, -s) for q, s in zip(lo[::-1], la[::-1])]
        c.tube([p + V3(q * math.cos(a) - s * math.sin(a), -.02, q * math.sin(a) + s * math.cos(a)) for q, s in G], .010)


def toit(c, n):
    ang = math.atan2(R, W / 2)
    lo = (W / 2 + .42) / math.cos(ang)
    L = Y1 - Y0 - .5 + .35
    # la première année, seul le devant est couvert : on voit les chevrons, puis la toile
    trou = None
    if n == 1:
        trou = lambda u, v: np.asarray(u) > 3.0 + .32 * np.sin(np.asarray(v) * 2.3 + 1) + .15 * np.sin(np.asarray(v) * 7)
    for g in (-1, 1):
        c.pan((X, Y0 + .5, H + R), (0, 1, 0), (g * math.cos(ang), 0, -math.sin(ang)), L, lo, trou=trou, part_neuf={1: .05, 2: .30, 3: .16}[n], neuf=(lambda u, v: np.asarray(u) > 3.0 + .32 * np.sin(np.asarray(v) * 2.3 + 1)) if n == 2 else None, m2='bardeau-neuf' if n != 2 else 'bardeau-neuf')
    c.faitage((X, Y0 + .5, H + R), (X, Y1 + .35 if n > 1 else Y0 + 3.3, H + R), ang)
    if n == 1:
        c.bois((X, Y0 + 3.2, H + R - .10), (X, Y1 + .3, H + R - .10), .16, .18)
        # la toile, jetée par-dessus le faîte et tirée jusqu'à des piquets
        U, V = np.meshgrid(np.linspace(0, 1, 34), np.linspace(-1, 1, 60), indexing='ij')
        d = np.abs(V) * 3.9
        lt = W / 2 + .12
        x = np.where(d < lt / math.cos(ang), d * math.cos(ang), lt + (d - lt / math.cos(ang)) * .84)
        z = np.where(d < lt / math.cos(ang), H + R + .16 - d * math.sin(ang), H + .16 - .12 * math.tan(ang) - (d - lt / math.cos(ang)) * .52)
        z = z - .10 * np.sin(U * math.pi * 3) ** 2 * np.clip(d - .2, 0, 1) + .02 * np.sin(V * 23 + U * 5)
        P = np.dstack([X + np.sign(V) * x, Y0 + 3.55 + U * 3.0, z])
        c.toile(P, 'toile-ecrue')
        P = np.dstack([X + np.sign(V[8:20, 34:46]) * x[8:20, 34:46], (Y0 + 3.55 + U * 3.0)[8:20, 34:46], z[8:20, 34:46] + .022])
        c.toile(P, 'toile-sarcelle')                                       # une pièce cousue
        for y in (Y0 + 3.6, Y0 + 5.0, Y0 + 6.5):
            a = V3(P[0, 0, 0], y, 0)
            a = V3(X + x.max(), y, z[:, -1].mean())
            c.corde(a, (a[0] + 1.35, y - .1, .02), .03)
            c.rond([(a[0] + 1.35, y - .1, -.15), (a[0] + 1.42, y - .1, .26)], .022, .016, 'bois-clair')
            c.rond([(a[0] - .03, y, -.1), (a[0] - .03, y, a[2] + .05)], .045, .038, 'bois-clair')


def lit(c, p, rot=0, m=('toile-sarcelle', 'toile-ecrue')):
    d = Chantier(c.M, c.A, 31)
    for g in (-1, 1):
        d.bois((-.95, g * .38, .38), (.95, g * .38, .38), .06, .12, 'bois-clair')
        for x in (-.92, .92):
            d.bois((x, g * .38, 0), (x, g * .38, .56 if x > 0 else .82), .07, .07, 'bois-clair')
    d.bois((-.92, -.38, .74), (-.92, .38, .74), .05, .12, 'bois-clair')
    d.blocs([(0, 0, .47)], [np.eye(3)], [(1.84, .74, .16)], 'toile-blanche', jeu=0, bosse=.03)
    d.toile(np.array([[(-.35 + u * 1.28, v * .44, .565 + .02 * math.sin(u * 8 + v * 4) - .26 * max(0, abs(v) - .82) * 5) for u in np.linspace(0, 1, 18)] for v in np.linspace(-1, 1, 20)]), m, 3)
    d.blocs([(-.70, 0, .60)], [np.eye(3)], [(.36, .56, .15)], 'toile-ecrue', jeu=0, bosse=.05)
    d.poser_en(p, rot)


def chaudron(c, p):
    p = np.asarray(p, float)
    for i in range(3):
        a = i / 3 * PI2 + .5
        c.rond([p + V3(.62 * math.cos(a), .62 * math.sin(a), -.05), p + V3(.03 * math.cos(a), .03 * math.sin(a), 1.42)], .026, .020, 'ecorce-b', 7)
    c.tube([p + V3(0, 0, 1.36), p + V3(0, 0, .86)], .008)
    c.tour([(0, .0), (.02, .14), (.12, .24), (.25, .25), (.33, .21), (.35, .23), (.35, .20), (.28, .19), (.28, 0)], p + V3(0, 0, .42), 'fer', 22)
    c.tube([p + V3(.22 * math.cos(a), 0, .74 + .17 * math.sin(a)) for a in np.linspace(0, math.pi, 9)], .009)
    for i in range(8):
        a = i / 8 * PI2
        c.pave(p + V3(.42 * math.cos(a), .42 * math.sin(a), .05), (.20, .17, .15), 'suie', math.degrees(a), .15)
    c.blocs([p + V3(c.r.normal(0, .12), c.r.normal(0, .12), .06) for _ in range(16)], [np.eye(3)] * 16, [(.07, .06, .05)] * 16, 'braise')
    fl = hameau.matiere_flamme(2.0)
    flamme(fl, .28, .10, 71).location = tuple(p + V3(0, 0, .10))
    lampe(tuple(p + V3(0, -.3, .35)), 30 * c.M['nuit'], (1, .45, .15), .1, 'feu')


def galerie(c, n, etat):
    """Contre la nef, au soleil : six poteaux, un toit bas, les bouquets pendus en rang, deux lits où l'on prend l'air."""
    x0, x1, y0, y1 = X + W / 2, X + W / 2 + 1.75, Y0 + 1.0, Y1 - .2
    Y = np.linspace(y0 + .1, y1 - .1, 4)
    for y in Y:
        c.pave((x1, y, .10), (.36, .36, .30), 'taille')
        c.bois((x1, y, .2), (x1, y, 2.12), .15, .15)
        for g in (-1, 1):
            if y0 < y + g * .6 < y1:
                c.bois((x1, y, 1.62), (x1, y + g * .50, 2.08), .09, .09)
        c.bois((x0, y, 2.55), (x1 + .1, y, 2.18), .11, .13)
        c.bois((x0, y, 2.06), (x1, y, 2.06), .10, .11)
    c.bois((x1, y0 - .15, 2.18), (x1, y1 + .15, 2.18), .16, .17)
    a = math.atan2(.72, 2.15)
    c.pan((x0 - .02, y0 - .30, 2.86), (0, 1, 0), (math.cos(a), 0, -math.sin(a)), y1 - y0 + .6, 2.15 / math.cos(a), part_neuf=.5 if n == 2 else .2, chevrons=.55)
    c.planches((x0, y0, .16), (x1 + .05, y0, .16), (0, 1, 0), y1 - y0, 'bois-clair', .05, .19)
    c.rond([(x1 - .35, y0, 1.98), (x1 - .35, y1, 1.98)], .025, .022, 'bois-clair')
    bouquets(c, (x1 - .35, y0 + .2, 1.96), (x1 - .35, y1 - .2, 1.96), 15, 5)
    c.rond([(x1 + .02, y0 - .12, 1.94), (x0 + .2, y0 - .12, 1.94)], .022, .02, 'bois-clair')
    bouquets(c, (x1 - .1, y0 - .12, 1.92), (x0 + .35, y0 - .12, 1.92), 5, 6, .40)
    lampe(((x0 + x1) / 2, y0 + 1.2, 1.9), 34 * c.M['nuit'], (1, .55, .24), .2, 'galerie')
    lampe(((x0 + x1) / 2, y1 - 1.2, 1.9), 34 * c.M['nuit'], (1, .55, .24), .2, 'galerie')
    lit(c, ((x0 + x1) / 2 + .05, y0 + 1.25, .18), 90)


def serre(c, etat):
    """Un muret, une cage de chêne, cent petites vitres."""
    x0, x1 = SX - SW / 2, SX + SW / 2
    H1, h0, R1 = 2.15, .72, 1.55
    for p, q in (((x0, S0), (x1, S0)), ((x1, S0), (x1, S1)), ((x1, S1), (x0, S1)), ((x0, S1), (x0, S0))):
        c.mur(p, q, 0, perce(droit(h0), (SW / 2 - .52, SW / 2 + .52, -1, 3)) if p[1] == S0 == q[1] else droit(h0), h0, .32, chaines=False)
    r = np.random.default_rng(13)
    from monde import pente
    sol_ = pente('infirmerie')
    neuf = etat == 'repare'
    cassee = lambda k: False
    if etat:
        cassee = lambda q: (abs(q[1] - S0 - 1.35) < 1.0 and q[0] > SX - .2 and q[2] > 1.0) or (abs(q[1] - S0) < .1 and q[0] > SX + .5 and q[2] > 1.3)
    def cage(a, u, v, lu, lv, nu, nv):
        """Un pan vitré : u et v ses axes, lu et lv ses longueurs."""
        a, u, v = np.asarray(a, float), uni(u), uni(v)
        w = np.cross(u, v)
        for i in range(nu + 1):
            q = a + u * lu * i / nu
            f = q + v * lv * .5
            br = etat and cassee(f) and 0 < i < nu
            if br and etat == 'abime':
                c.bois(q, q + v * lv * r.uniform(.25, .5), .055, .06, 'bois-clair', w, casse=1)
                continue
            c.bois(q, q + v * lv, .055 if 0 < i < nu else .10, .06 if 0 < i < nu else .10, 'bois-neuf' if br and neuf else 'bois-clair', w)
        for j in range(nv + 1):
            q = a + v * lv * j / nv
            if 0 < j < nv:
                for i in range(nu):
                    s = q + u * lu * i / nu
                    br = etat and cassee(s + u * lu * .5 / nu)
                    if not (br and etat == 'abime'):
                        c.bois(s, s + u * lu / nu, .035, .035, 'bois-neuf' if br else 'bois-clair', w)
            else:
                c.bois(q, q + u * lu, .09, .09, 'bois-clair', w)
        for i in range(nu):
            for j in range(nv):
                o = a + u * lu * i / nu + v * lv * j / nv
                U, V = u * lu / nu, v * lv / nv
                if etat and cassee(o + U / 2 + V / 2):
                    if etat == 'abime':
                        if r.random() < .5:                                  # un éclat resté dans la feuillure
                            k = r.uniform(.2, .6)
                            c.toile(np.array([[o, o + U * k], [o + V * r.uniform(.3, .8), o + V * .1 + U * k * .4]]), 'verre')
                        continue
                    if (i + j) % 4 == 0:                                      # faute de verre, une toile huilée
                        c.toile(np.array([[o + w * .012, o + U + w * .012], [o + V + w * .012, o + U + V + w * .012]]), 'toile-blanche')
                        continue
                c.toile(np.array([[o, o + U], [o + V, o + U + V]]), 'verre')
    Lz = V3(0, 0, 1)
    hh = H1 - h0
    LY = S1 - S0
    cage((x0, S0, h0), (1, 0, 0), Lz, SW / 2 - .52, hh, 3, 3)
    cage((SX + .52, S0, h0), (1, 0, 0), Lz, SW / 2 - .52, hh, 3, 3)
    cage((x1, S0, h0), (0, 1, 0), Lz, LY, hh, 9, 3)
    cage((x0, S0, h0), (0, 1, 0), Lz, LY, hh, 9, 3)
    a = math.atan2(R1, SW / 2)
    for g in (-1, 1):
        cage((SX + g * SW / 2, S0, H1), (0, 1, 0), (-g * math.cos(a), 0, math.sin(a)), LY, SW / 2 / math.cos(a), 9, 4)
    c.bois((SX, S0 - .1, H1 + R1 + .03), (SX, S1 + .1, H1 + R1 + .03), .12, .10, 'bois')
    for y in (S0, S1):
        for i in range(1, 8):
            x = x0 + i * SW / 8
            t = R1 * (1 - abs(x - SX) / (SW / 2))
            c.bois((x, y, H1), (x, y, H1 + t), .05, .05, 'bois-clair', V3(0, 1, 0))
        c.toile(np.array([[(x0, y, H1), (SX, y, H1)], [(SX, y, H1 + R1), (SX, y, H1 + R1)]]), 'verre')
        c.toile(np.array([[(SX, y, H1), (x1, y, H1)], [(SX, y, H1 + R1), (SX, y, H1 + R1)]]), 'verre')
        c.bois((x0, y, H1), (x1, y, H1), .10, .11, 'bois')
    # la porte vitrée, entrouverte
    for g in (-1, 1):
        c.bois((SX + g * .54, S0, 0), (SX + g * .54, S0, H1), .10, .10, 'bois')
    d = V3(-.55, -.80, 0)
    for u in (0, .92):
        c.bois(V3(SX + .48, S0 - .02, .06) + uni(d) * u, V3(SX + .48, S0 - .02, 2.05) + uni(d) * u, .07, .05, 'planche-verte')
    for z in (.10, .80, 1.42, 2.02):
        c.bois(V3(SX + .48, S0 - .02, z) , V3(SX + .48, S0 - .02, z) + uni(d) * .92, .05, .08, 'planche-verte')
    c.toile(np.array([[V3(SX + .48, S0 - .02, z) + uni(d) * u for u in (0, .92)] for z in (.8, 2.02)]), 'verre')
    # dedans : deux banquettes de plants, un citronnier
    for g in (-1, 1):
        plate_bande(c, SX + g * 1.02 - .42, S0 + .45, SX + g * 1.02 + .42, S1 - .3, ('feuille', 'sauge', 'jaune', 'lavande') if g > 0 else ('sauge', 'blanc'), 70 + g, .78)
    fleurs_en_pot(c, (SX - .05, S1 - .8, 0), .6, 'blanc', 5)
    lampe((SX, S0 + 1.6, 2.2), 70 * c.M['nuit'], (1, .60, .28), .2, 'serre')
    lampe((SX, S1 - 1.3, 2.2), 60 * c.M['nuit'], (1, .60, .28), .2, 'serre')
    if etat == 'abime':
        # une branche de sapin, arrachée par le grand vent, est tombée en travers
        bas = (SX + 2.9, S0 - .9, sol_(SX + 2.9, S0 - .9) + .08)
        c.rond([bas, (SX + 1.2, S0 + 1.15, 2.65), (SX + .3, S0 + 2.2, 3.55)], .125, .05, 'ecorce-b', 11)
        q = np.random.default_rng(3)
        P, N_ = [], []
        for i in range(34):
            t = q.uniform(.12, 1)
            o = V3(*bas) * (1 - t) + V3(SX + .3, S0 + 2.2, 3.55) * t
            e = uni(q.normal(0, 1, 3) + V3(-.5, .5, -.2)) * q.uniform(.45, .95) * (1.15 - .5 * t)
            c.rond([o, o + e * .5 - V3(0, 0, .02), o + e - V3(0, 0, .12)], .018, .006, 'ecorce-b', 5)
            s = q.uniform(.15, 1, 150)[:, None]
            P.append(o + e * s + q.normal(0, .055, (150, 3)))
            N_.append(uni_n(q.normal(0, 1, (150, 3)) + e))
        hameau.lierre(np.concatenate(P), np.concatenate(N_), .050, c.M['aiguille'], 'branche')
        for i in range(60):
            p = V3(SX + 1.9 + q.normal(0, .5), S0 + .9 + q.normal(0, .9), .035)
            p[2] += sol_(p[0], p[1])
            if p[0] < SX + SW / 2 + .2:
                continue
            w = rotation(q.uniform(0, 360), q.uniform(-20, 20), q.uniform(-20, 20)) * q.uniform(.06, .16)
            c.ajoute('verre', [p, p + w[:, 0], p + w[:, 1] * .8], [(0, 1, 2)])
    elif etat == 'repare':
        c.echelle((SX + 2.75, S0 + 1.2, sol_(SX + 2.75, S0 + 1.2)), (SX + 1.72, S0 + 1.25, 2.35), .44, 'bois-neuf')
        c.bois((x1 + .03, S0 - .1, H1 + .02), (x1 + .03, S0 + 2.7, H1 + .02), .07, .16, 'bois-neuf')
        c.caisse((SX + 2.35, S0 - .5, min(sol_(SX + 2.35 + a, S0 - .5 + b) for a in (-.4, .4) for b in (-.35, .35)) + .02), (.75, .5, .42), 20, 'bois-neuf', plein=(6, (.12, .2), 'foin'))


def bains(c):
    """La maison de bains : ronde, en pierre, un toit pointu, la vapeur qui sort par le haut."""
    x, y, r_, h_ = -5.55, .3, 1.75, 2.15
    p = Chantier(c.M, c.A, 33)
    n = 16
    for i in range(n):
        a, b = i / n * PI2, (i + 1) / n * PI2
        m = (a + b) / 2
        if abs((math.degrees(m) - 281)) < 14:
            p.mur((r_ * math.cos(a), r_ * math.sin(a)), (r_ * math.cos(b), r_ * math.sin(b)), 0, lambda s, z: z > 1.86, h_, .42, chaines=False)
            continue
        p.mur((r_ * math.cos(a), r_ * math.sin(a)), (r_ * math.cos(b), r_ * math.sin(b)), 0, droit(h_), h_, .42, chaines=False)
    q = rotation(11.25)
    porte(p, q @ V3(0, -r_ - .16, 0), 11.25, .66, 1.80, 'planche-verte', creux=.10, seuil=1, linteau=False)
    toit_conique(p, (0, 0, h_ - .02), r_ + .62, 1.95, 16, part=.35, epi=False)
    p.cheminee(0, 0, h_ + 1.6, h_ + 2.35, .46, .40)
    p.poser_en((x, y, 0))
    # le bassin dehors, où coule l'eau tiède
    for i in range(12):
        a = (i + .5) / 12 * PI2
        c.pave((-4.55 + .72 * math.cos(a), -2.65 + .55 * math.sin(a), .16), (.22, .36, .34), 'taille', math.degrees(math.atan2(.55 * math.sin(a), .72 * math.cos(a))), .05)
    A_ = np.linspace(0, PI2, 25)[:-1]
    c.ajoute('eau-b', [(-4.55 + .64 * math.cos(a), -2.65 + .47 * math.sin(a), .25) for a in A_], [tuple(range(24))])
    c.lanterne((-4.35, -1.95, 2.0), 20, 1.0)
    c.tube([(-4.75, -1.42, 2.08), (-4.35, -1.95, 2.10), (-4.35, -1.95, 2.0)], .012)


def infirmerie(M, A, n, etat=None):
    M.setdefault('eau-b', mat('gj-eau-bassin', (.020, .045, .048), .05))
    M.setdefault('oculus', mat('gj-oculus', (.16, .20, .17), .15, emit=((1, .55, .22), .12 + 2.2 * (M['nuit'] > 1)), var=.5))
    M.setdefault('aiguille', feuillage('gj-aiguille', (.035, .062, .032)))
    c = Chantier(M, A, 700)
    nef(c, n)
    toit(c, n)
    x1 = X + W / 2
    if n == 1:
        for y in (-3.15, ):
            for x in (2.2, 4.4):
                c.rond([(x - .22, y - .25, 0), (x + .02, y, 1.85)], .032, .026, 'bois-clair')
                c.rond([(x + .22, y + .25, 0), (x - .02, y, 1.85)], .032, .026, 'bois-clair')
            c.rond([(1.9, y, 1.78), (4.7, y, 1.80)], .030, .026, 'bois-clair')
            bouquets(c, (2.35, y, 1.76), (4.25, y, 1.76), 7, 4)
        chaudron(c, (2.4, -4.6, 0))
        lit(c, (x1 + 1.15, 1.9, 0), 90)
        c.lanterne((X + .95, Y0 - .22, 2.2), 20, 1.0)
        c.tube([(X + .95, Y0 + .05, 2.28), (X + .95, Y0 - .22, 2.28), (X + .95, Y0 - .22, 2.2)], .012)
        gravats(c, (-3.9, 2.0, 0), 34, .8, graine=8)
        gravats(c, (2.0, 3.9, 0), 26, .7, graine=9)
        plate_bande(c, 3.4, -.9, 4.8, .1, ('sauge', 'feuille'), 3, .24)
        c.tonneau((x1 + .45, -2.1, 0), .30, .8)
    else:
        galerie(c, n, etat)
        import tour_guet
        tour_guet.cloche(c, (X, Y0 + .3, H + R + .58), .16)
        c.bois((X - .34, Y0 + .3, H + R + .62), (X + .34, Y0 + .3, H + R + .62), .08, .08)
        for g in (-1, 1):
            c.lanterne((X + g * 1.05, Y0 - .24, 2.25), 22, 1.0)
            c.tube([(X + g * 1.05, Y0 + .05, 2.33), (X + g * 1.05, Y0 - .24, 2.33), (X + g * 1.05, Y0 - .24, 2.25)], .012)
        enseigne(c, (X - W / 2 + .35, Y0 - .02, 2.95), 0, .95, 'feuille')
        # le jardin de simples
        for i, (a, q) in enumerate((((1.6, -5.6), ('lavande', 'sauge')), ((3.4, -5.4), ('blanc', 'sauge')), ((1.5, -4.1), ('sauge', 'jaune')), ((3.3, -3.9), ('lavande', 'feuille')))):
            plate_bande(c, a[0], a[1], a[0] + 1.35, a[1] + .95, q, 20 + i, .32)
        if n == 2:
            plate_bande(c, 3.4, .3, 4.5, 2.6, ('feuille', 'jaune', 'sauge'), 31, .32)
        chaudron(c, (-3.6, -4.2, 0)) if n == 2 else None
        c.cheminee(X - .9, Y1 - 1.6, H + .8, H + R + .85, .70, pots=1)
    if n == 3:
        serre(c, etat)
        bains(c)
    f = {1: lambda x, y: 0, 2: lambda x, y: float(np.exp(-((x - X) / 1.5) ** 4 - ((y + 4.4) / 1.6) ** 4)), 3: lambda x, y: float(max(np.exp(-((x - X) / 1.7) ** 4 - ((y + 4.4) / 1.8) ** 4), np.exp(-((x - 1.0) / 5.0) ** 6 - ((y + 2.75) / .55) ** 4)))}[n]
    if n > 1:
        from monde import pente
        pavage(c, lambda x, y: f(x, y) * (y < -2.6) , -6.8, 6.6, -7, -2.0, h=pente('infirmerie'))
    c.poser()


FUMEES = {1: [], 2: [(X - .9, Y1 - 1.6, H + R + 1.1)], 3: [(X - .9, Y1 - 1.6, H + R + 1.1), (-5.55, .3, 4.7)]}


def sol(u, v, n):
    x0, x1 = {1: (-3.9, 4.6), 2: (-4.0, 5.0), 3: (-7.0, 7.0)}[n]
    d = np.hypot(np.clip(np.abs(u - (x0 + x1) / 2) - (x1 - x0) / 2, 0, None), np.clip(np.maximum(v - 4.2, -5.6 - v), 0, None))
    return np.exp(-(d / .8) ** 2) * (.7 if n == 1 else .95)
