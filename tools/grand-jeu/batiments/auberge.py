"""L'auberge. Au départ, une seule salle sous le chaume : les voyageurs dorment à côté, sous une toile tendue dans une maison sans toit. Puis cette maison est relevée,
avec des chambres et une galerie. Enfin on passe sous un porche pour entrer dans la cour. La salle au chaume, elle, n'a jamais bougé."""
from pieces import *

L0, P0, H0, R0 = 6.2, 4.8, 2.45, 3.0                      # la première salle, au centre
AX, AL, AP = 5.75, 4.9, 7.4                               # l'aile de droite : centre en x, largeur, profondeur


def salle(c, n):
    """La salle d'origine : pierre, chaux ocre, chaume."""
    A = c.A
    y = -P0 / 2
    quatre_murs(c, L0, P0, H0, R0, 'x', .5, baies={'av': [(-.55, .55, -1, 2.12), (1.17, 2.03, .95, 1.93), (-2.33, -1.47, .95, 1.93)], 'd': [], 'g': []}, chaux='chaux-ocre', manque=.46, graine=2)
    c.chaume(L0, P0, H0, R0, graine=4)
    porte(c, (0, y, 0), 0, 1.0, 2.05, 'planche-bleue')
    fenetre(c, (1.6, y, 1.44), 0, .80, .92, 'planche-bleue', ouvert=(172, 166))
    fenetre(c, (-1.9, y, 1.44), 0, .80, .92, 'planche-bleue', ouvert=(168, 174))
    # la grande cheminée, contre le pignon de gauche quand il est libre
    c.cheminee(-L0 / 2 + .35, .55, -.2 if n < 3 else 3.2, 6.5, 1.55 if n < 3 else 1.05, .92, prof=1.15, exp=2.2)
    c.lanterne((-.78, y - .22, 2.30), 16, 1.0)
    c.tube([(-.78, y + .1, 2.36), (-.78, y - .22, 2.36), (-.78, y - .22, 2.30)], .012)


def banc(c, x, y, lg=1.5, rot=0):
    R = rotation(rot)
    T = lambda a, b, z: V3(x, y, 0) + R @ V3(a, b, z)
    c.bois(T(-lg / 2, 0, .43), T(lg / 2, 0, .43), .32, .07, 'bois-clair')
    for g in (-1, 1):
        c.bois(T(g * (lg / 2 - .22), 0, -.05), T(g * (lg / 2 - .22), 0, .40), .26, .08, 'bois', R[:, 0])


def bivouac(c):
    """À droite, la maison sans toit : une toile entre ses murs, une paillasse, trois sacs. C'est la première « chambre »."""
    x0, x1, y0, y1 = AX - AL / 2, AX + AL / 2, -AP / 2 + .6, AP / 2 - .8
    r = np.random.default_rng(5)
    a = r.uniform(0, 6, 6)
    ronge = lambda b, h_, k: (lambda s, z: z < h_ * (b + (1 - b) * np.sin(s * 1.05 + a[k]) ** 2) + .14 * np.sin(s * 4.1 + a[k]))
    c.mur((x0 + .5, y0), (x1, y0), 0, perce(ronge(.30, 1.7, 0), (1.3, 2.7, -1, 3)), 2.2)
    c.mur((x1 - .25, y0), (x1 - .25, y1), 0, lambda s, z: z < np.interp(s, [0, 1.5, 3.4, 4.6, 6.2], [1.3, 1.7, 3.5, 2.8, 2.7]) + .13 * np.sin(s * 5), 3.7)
    c.mur((x1, y1), (x0, y1), 0, perce(lambda s, z: z < np.interp(s, [0, 1.2, 2.6, 4.9], [2.7, 2.9, 2.3, 2.5]) + .12 * np.sin(s * 4), (2.0, 2.8, 1.0, 1.9)), 3.0)
    # la toile, tendue de la maison au mur du fond et tirée par des cordes
    e, f = V3(x0 + .25, -1.6, 2.9), V3(x1 - .2, -1.5, 2.45)
    g, h_ = V3(x0 + .25, 2.6, 2.7), V3(x1 - .2, 2.6, 2.65)
    n, k = 26, 30
    T, U = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, k), indexing='ij')
    P = (e * (1 - U[..., None]) + f * U[..., None]) * (1 - T[..., None]) + (g * (1 - U[..., None]) + h_ * U[..., None]) * T[..., None]
    P[..., 2] -= .42 * np.sin(T * math.pi) * np.sin(U * math.pi) + .03 * np.sin(U * 21 + T * 3) * np.sin(T * math.pi)
    P[..., 1] += .30 * np.sin(U * math.pi) * (1 - T)
    c.toile(P, 'toile-ecrue')
    c.rond([(x0 + .3, -1.62, 2.93), (x1 - .15, -1.52, 2.48)], .045, .038)
    for q, w in (((x1 - .15, -1.52, 2.46), (x1 + 1.4, -3.0, .02)), ((AX, -1.35, 2.62), (AX - .1, -3.9, .02))):
        c.corde(q, w, .02)
        c.rond([V3(*w) + V3(0, 0, -.1), V3(*w) + V3(.02, -.05, .28)], .025, .02)
    c.rond([(AX, -1.34, -.1), (AX, -1.36, 2.70)], .055, .045)
    c.foin((AX + .6, .9, 0), (2.2, 1.3, .34), 3, 1500)
    c.toile(np.array([[(AX - .35 + u * 1.75, .42 + v * 1.0, .33 + .04 * math.sin(u * 6 + v * 4) - .30 * max(0, abs(v - .5) - .42) * 6) for u in np.linspace(0, 1, 16)] for v in np.linspace(0, 1, 14)]), ('toile-sarcelle', 'toile-ecrue'), 4)
    c.sacs([(AX - 1.35, 1.2, 0, 1.0, 20), (AX - 1.55, .72, 0, .85, 80)])
    for i in range(3):                                      # les bâtons de marche, contre le mur
        c.rond([(x1 - .85 - i * .22, y0 - .75 + .05 * i, 0), (x1 - .70 - i * .20, y0 - .30, 1.75 - .08 * i)], .019, .015)
    gravats(c, (x0 + .9, y0 - .5, 0), 16, .6, graine=2)
    gravats(c, (x1 + .3, 1.6, 0), 22, .7, graine=3)
    c.lanterne((AX, -1.45, 2.42), 14, .9)


def aile(c, n, etat=None):
    """L'aile des chambres : le bas de pierre de l'ancienne ruine, un étage à pans de bois, la galerie et son escalier."""
    H1, H2, R = 2.65, 5.15, 2.55
    x0, x1, y0, y1 = AX - AL / 2, AX + AL / 2, -AP / 2 + .2, AP / 2 + .2
    vieux = lambda s, z: ~(z < 1.35 + .45 * np.sin(s * 1.3 + 1) + .15 * np.sin(s * 4))
    M = c.M
    quatre_murs(c, AL, AP, H1, 0, ep=.5, centre=(AX, .2), baies={'av': [(AX - .98, AX + .98, -1, 1.55, .72)], 'd': [(-1.6, -.8, 1.0, 1.9), (1.2, 2.0, 1.0, 1.9)]}, graine=7, interieur=True)
    c.arc((x0, y0 + .25), (x1, y0 + .25), 0, AL / 2, 1.96, 1.55, .72)
    # le grand cellier sous l'arche : deux battants, l'un ouvert
    lampe((AX + .3, y0 + 2.6, 2.1), 40 * M['nuit'], (1, .54, .22), .2, 'cellier')
    for i, x in enumerate((-1.5, -.8, -.1, .6, 1.3)):
        c.tonneau((AX + x, y1 - 1.35, .42), .33, .9, 90)
    c.bois((AX - 2, y1 - .75, .22), (AX + 2, y1 - .75, .22), .8, .30, 'bois')
    for g, q in ((-1, 0), (1, 1)):
        for i in range(5):
            u = .10 + i * .185
            hh = 1.55 + .70 * math.sqrt(max(0, 1 - ((.94 - u) / .98) ** 2))
            if q:
                c.bois((AX + .96 + .10 * i * .4, y0 - .05 - u, 0), (AX + .96 + .10 * i * .4, y0 - .05 - u, hh), .05, .175, 'planche-bleue', (.3, -1, 0))
            else:
                c.bois((AX - .96 + u, y0 + .30, 0), (AX - .96 + u, y0 + .30, hh), .05, .175, 'planche-bleue', (1, 0, 0))
    c.tonneau((AX + .30, y0 + .48, 0), .30, .82)
    fenetre(c, (x1, -1.2, 1.45), 90, .74, .84, 'planche-bleue')
    fenetre(c, (x1, 1.6, 1.45), 90, .74, .84, 'planche-bleue')
    # l'étage
    e = .22
    X0, X1, Y0, Y1 = x0 - .12, x1 + .12, y0 - .12, y1 + .12
    for y in np.linspace(Y0 + .15, Y1 - .15, 11):
        c.bois((X0 - .10, y, H1 + .10), (X1 + .12, y, H1 + .10), .15, .20)
    W = X1 - X0
    gab = lambda s: (H2 - H1 - .2) + R * (1 - np.abs(s - W / 2) / (W / 2))
    z = H1 + .2
    trou_f = lambda s0, z0_, w=.36, h_=.46: (lambda s, q: ~((np.abs(s - s0) < w) & (np.abs(q - z0_) < h_)))
    c.pan_de_bois((X0, Y0 + e / 2), (X1, Y0 + e / 2), z, H2, e, 'chaux', haut=gab, montants=[.1, W * .27, W * .5 - .50, W * .5 + .50, W * .73, W - .1], graine=20, plein=trou_f(W / 2, 1.25, .46, 1.3))
    c.pan_de_bois((X1 - e / 2, Y0), (X1 - e / 2, Y1), z, H2, e, 'chaux', croix=(2, 4), graine=21)
    c.pan_de_bois((X1, Y1 - e / 2), (X0, Y1 - e / 2), z, H2, e, 'chaux', haut=gab, graine=22)
    c.pan_de_bois((X0 + e / 2, Y1), (X0 + e / 2, Y0), z, H2, e, 'chaux', graine=23)
    for q in (-1.95, .75, 2.55):
        fenetre(c, (X1, q, z + 1.25), 90, .60, .80, linteau='bois', creux=.02, force=14)
    # la galerie, devant, sur des poteaux
    yg = Y0 - 1.35
    c.planches((X0, yg, z), (X1, yg, z), (0, 1, 0), 1.35, 'bois-clair', .045, .19)
    for x in (X0 + .08, AX - 1.32, AX + 1.32, X1 - .08):
        c.bois((x, yg + .08, -.05), (x, yg + .08, H2 + .04), .17, .17)
        c.pave((x, yg + .08, .05), (.36, .36, .24), 'taille')
        c.bois((x, yg + .08, H1 - .65), (x + (.62 if x < AX else -.62), yg + .08, H1 + .02), .11, .11)
    c.bois((X0 - .1, yg + .08, H1 + .06), (X1 + .1, yg + .08, H1 + .06), .18, .22)
    c.bois((X0 - .1, yg + .08, H2 + .02), (X1 + .1, yg + .08, H2 + .02), .16, .18)
    garde_corps(c, [(X0 + .06, yg + .08, z + .02), (X1 - .08, yg + .08, z + .02), (X1 - .08, Y0, z + .02)])
    porte(c, (AX, Y0, z), 0, .84, 1.86, 'planche-bleue', seuil=0, creux=.05, linteau=False)
    lampe((AX, yg + .3, z + 1.8), 18 * M['nuit'], (1, .55, .24), .10, 'galerie')
    c.lanterne((AX + .75, Y0 - .18, z + 2.0), 0, .8)
    # le linge des chambres, sur la rambarde
    for x, w, mm in ((AX + .35, .72, ('toile-sarcelle', 'toile-ecrue')), (AX + 1.35, .60, 'toile-blanche')):
        P = np.array([[(x + u * w, yg + .08 + (.075 if t < .5 else -.085) + .02 * math.sin(u * 9), z + 1.03 - abs(t - .5) * (1.3 if t > .5 else .8) + .012 * math.sin(u * 14)) for u in np.linspace(0, 1, 16)] for t in np.linspace(0, 1, 18)])
        c.toile(P, mm, 3 if isinstance(mm, tuple) else None)
    # l'escalier, au ras de la salle
    escalier(c, (X0 - 3.05, yg + .62, 0), (X0 + .02, yg + .62, z), 1.0)
    # le toit : son débord couvre la galerie
    ang = math.atan2(R, W / 2)
    lo = (W / 2 + .50) / math.cos(ang)
    fa, ba = yg - .32, Y1 + .40
    trou = neuf = None
    if etat:
        tr = tache(2.3, 1.75, 1.25, .95, 5)
        trou, neuf = (tr, None) if etat == 'abime' else (None, tache(2.3, 1.75, 1.38, 1.08, 5))
    for g in (-1, 1):
        # vu de face, U va vers le fond : le versant de droite est celui que l'on voit
        c.pan((AX, fa, H2 + R), (0, 1, 0), (g * math.cos(ang), 0, -math.sin(ang)), ba - fa, lo, part_neuf=.05, trou=trou if g > 0 else None, neuf=neuf if g > 0 else None)
        for y in (fa + .03, ba - .03):
            nn = V3(g * math.sin(ang), 0, math.cos(ang))
            c.bois(V3(AX, y, H2 + R) - nn * .04, V3(AX + g * (W / 2 + .50), y, H2 - .50 * math.tan(ang)) - nn * .04, .045, .21, 'bois', nn)
    c.faitage((AX, fa - .03, H2 + R), (AX, ba + .03, H2 + R), ang)
    c.ferme_av = None
    for q in (0,):
        c.bois((X0, yg + .08, H2 + .10), (AX, yg + .08, H2 + R - .05), .14, .15)
        c.bois((X1, yg + .08, H2 + .10), (AX, yg + .08, H2 + R - .05), .14, .15)
        c.bois((AX, yg + .08, H2 + .10), (AX, yg + .08, H2 + R - .1), .14, .14)
        c.bois((AX - W * .28, yg + .08, H2 + R * .44), (AX + W * .28, yg + .08, H2 + R * .44), .12, .13)
    c.cheminee(AX - .9, 2.4, H2 + .8, H2 + R + .95, .72, pots=2)
    return dict(X0=X0, X1=X1, Y0=Y0, yg=yg, z=z, H2=H2, R=R, ang=ang, lo=lo, fa=fa, W=W)


def porche(c):
    """À gauche, le dernier venu : on passe dessous avec une charrette. Une grande chambre au-dessus, une tourelle d'escalier à l'angle, le colombier au faîte."""
    M = c.M
    PX, PL, PP, H1, H2, R = -5.35, 4.5, 5.6, 3.05, 5.75, 3.0
    x0, x1, y0, y1 = PX - PL / 2, PX + PL / 2, -PP / 2 - .4, PP / 2 - .4
    for y, k in ((y0 + .3, 1), (y1 - .3, 0)):
        p0, p1 = ((x0, y), (x1, y)) if k else ((x1, y), (x0, y))
        c.mur(p0, p1, 0, perce(droit(H1), (PL / 2 - 1.35, PL / 2 + 1.35, -1, 1.65, 1.05)), H1, .6)
        c.arc(p0, p1, 0, PL / 2, 2.70, 1.65, 1.05, .6, n=13, haut=.34)
    for x, p in ((x0 + .25, ((x0 + .25, y1), (x0 + .25, y0))), (x1 - .25, ((x1 - .25, y0), (x1 - .25, y1)))):
        c.mur(*p, 0, droit(H1), H1, .5)
    for i in range(9):
        y = y0 + .5 + i * (PP - 1.0) / 8
        c.bois((x0 - .15, y, H1 + .10), (x1 + .15, y, H1 + .10), .17, .22)
    c.planches((x0 + .3, y0 + .3, H1 + .22), (x1 - .3, y0 + .3, H1 + .22), (0, 1, 0), PP - .6, 'bois')
    e, z = .22, H1 + .22
    X0, X1, Y0, Y1 = x0 - .16, x1 + .16, y0 - .30, y1 + .16
    W = X1 - X0
    gab = lambda s: (H2 - z) + R * (1 - np.abs(s - W / 2) / (W / 2))
    c.pan_de_bois((X0, Y0 + e / 2), (X1, Y0 + e / 2), z, H2, e, 'chaux-ocre', haut=gab, montants=[.1, W * .25, W * .5 - .62, W * .5 + .62, W * .75, W - .1], graine=40)
    c.pan_de_bois((X1 - e / 2, Y0), (X1 - e / 2, Y1), z, H2, e, 'chaux-ocre', graine=41)
    c.pan_de_bois((X1, Y1 - e / 2), (X0, Y1 - e / 2), z, H2, e, 'chaux-ocre', haut=gab, graine=42)
    c.pan_de_bois((X0 + e / 2, Y1), (X0 + e / 2, Y0), z, H2, e, 'chaux-ocre', croix=(2,), graine=43)
    fenetre(c, (PX - .30, Y0, z + 1.28), 0, .52, .92, creux=.02, force=16, linteau='bois')
    fenetre(c, (PX + .30, Y0, z + 1.28), 0, .52, .92, creux=.02, force=16, linteau='bois')
    fenetre(c, (PX, Y0, H2 + .95), 0, .52, .66, creux=.02, force=10)
    for x in (x0 + .25, x1 - .25):                                          # les consoles qui portent l'étage
        c.bois((x, y0 + .05, H1 - .75), (x, y0 - .30, H1 + .06), .15, .15)
    ang = math.atan2(R, W / 2)
    lo = (W / 2 + .48) / math.cos(ang)
    fa, ba = Y0 - .50, Y1 + .40
    for g in (-1, 1):
        c.pan((PX, fa, H2 + R), (0, 1, 0), (g * math.cos(ang), 0, -math.sin(ang)), ba - fa, lo, part_neuf=.55, m2='bardeau-neuf')
        nn = V3(g * math.sin(ang), 0, math.cos(ang))
        for y in (fa + .03, ba - .03):
            c.bois(V3(PX, y, H2 + R) - nn * .04, V3(PX + g * (W / 2 + .48), y, H2 - .48 * math.tan(ang)) - nn * .04, .045, .21, 'bois', nn)
    c.faitage((PX, fa - .03, H2 + R), (PX, ba + .03, H2 + R), ang)
    # le colombier : une petite tour carrée à cheval sur le faîte
    y, zb = .2, H2 + R - .45
    for a in (-.5, .5):
        for b in (-.5, .5):
            c.bois((PX + a, y + b, zb - .3), (PX + a, y + b, zb + 1.25), .13, .13)
    for f in range(4):
        q = rotation(90 * f)
        T = lambda a, b, d: V3(PX, y, zb) + q @ V3(a, b, d)
        c.planches(T(-.46, -.53, .10), T(.46, -.53, .10), (0, 0, 1), .74, 'bois-clair', .03, .15)
        for i in range(3):
            c.tour([(0, .075), (.012, .075), (.013, 0)], T(-.28 + i * .28, -.552, .62), 'charbon', 12, q @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))
        c.bois(T(-.5, -.62, .48), T(.5, -.62, .48), .16, .03, 'bois-clair')
        a4 = math.atan2(1.25, .78)
        c.pan(V3(PX, y, zb + 2.35) + q @ V3(-.80, 0, 0), q @ V3(1, 0, 0), q @ V3(0, -math.cos(a4), -math.sin(a4)), 1.60, .78 / math.cos(a4), dans=lambda u, v, a4=a4: np.abs(u - .80) < v * math.cos(a4) + .02, chevrons=0, pureau=.14, lb=.12, m2='bardeau-neuf', part_neuf=.5)
        d4 = V3(PX, y, zb + 2.35) + q @ V3(-.80, -.80, -1.28)
        c.bois(V3(PX, y, zb + 2.42), d4 + V3(0, 0, .05), .09, .05)
    c.rond([(PX, y, zb + 2.3), (PX, y, zb + 2.95)], .03, .015, 'fer')
    c.lanterne((PX, y0 - .10, 2.62), 26, 1.15)
    lampe((PX, 0, 2.4), 60 * M['nuit'], (1, .55, .24), .2, 'porche')
    return PX


def dehors(c, n):
    """Ce qui traîne devant : on sait qui est là en regardant la table."""
    y = -P0 / 2
    banc(c, 1.62, y - .42, 1.6)
    if n == 1:
        c.table((-2.6, y - 2.2, 0), 14, 1.9)
        c.tonneau((-3.05, y - .45, 0), .30, .82)
        c.tour([(0, .05), (.01, .075), (.16, .070), (.17, .055)], (-2.85, y - 2.2, .77), 'argile', 14)
        c.tour([(0, .10), (.05, .16), (.06, .15), (.02, 0)], (-2.4, y - 2.1, .77), 'bois-clair', 18)
        c.blocs([(-2.4, y - 2.1, .83)], [rotation(20)], [(.22, .16, .12)], 'pain')
        # le poteau de l'enseigne, au bord du chemin
        c.bois((2.95, y - 2.7, -.3), (2.98, y - 2.7, 3.0), .16, .16)
        enseigne(c, (2.98, y - 2.72, 2.72), -62, .95)
        c.lanterne((2.80, y - 2.62, 2.35), 12, .85)
        c.tube([(2.95, y - 2.68, 2.42), (2.80, y - 2.62, 2.42), (2.80, y - 2.62, 2.35)], .010)
        buche(c, (-L0 / 2 - 1.35, .9, 0), 1.6, 1.15, 90)
    else:
        enseigne(c, (AX - AL / 2 - .12, -4.62, 4.75) if n == 2 else (-3.0, -3.5, 4.55), 0 if n == 2 else -16, 1.05, chaine=.12)
        c.tonneau((AX + AL / 2 - .5, -5.55, 0), .32, .86)
        c.tonneau((AX + AL / 2 - .45, -4.85, 0), .32, .86)
        c.tonneau((AX + AL / 2 - .5, -5.2, .86), .30, .80)
        buche(c, (AX + .95, -4.55, 0), 1.1, .95, 0)
    if n == 2:
        c.table((-2.3, y - 2.7, 0), 8, 2.1)
        for x, yy, g in ((-3.2, y - .45, 1), (-.95, y - .40, 2)):
            fleurs_en_pot(c, (x, yy, 0), .36, 'lavande', g)
        buche(c, (-L0 / 2 - .95, .9, 0), 2.2, 1.45, 90)
    if n == 3:
        # la treille, au-dessus des tables
        for x in (-2.2, .2, 2.5):
            c.bois((x, y - 3.3, -.1), (x, y - 3.3, 2.62), .14, .14)
            c.bois((x, y - 3.65, 2.68), (x, y + .02, 2.78 if x else 2.78), .11, .15, 'bois')
            c.bois((x, y - 3.3, 2.0), (x + .5, y - 3.3, 2.58), .09, .09)
        c.bois((-2.6, y - 3.3, 2.58), (2.9, y - 3.3, 2.58), .13, .15)
        for i in range(8):
            c.rond([(-2.6, y - .35 - i * .42, 2.83), (2.95, y - .33 - i * .42, 2.82)], .028, .022)
        r = np.random.default_rng(8)
        for i, x in enumerate((-2.1, 2.45)):
            s_ = 1 if i == 0 else -1
            P = [(x, y - 3.2, 0), (x + .06, y - 3.22, 1.2), (x + .02, y - 3.2, 2.6), (x + .7 * s_, y - 2.7, 2.9), (x + 1.7 * s_, y - 1.9, 2.92), (x + 2.6 * s_, y - 1.2, 2.93)]
            vigne(c, P, 1700, .27, .080, 'vigne', 30 + i)
        c.table((-1.05, y - 1.95, 0), 0, 1.9)
        c.table((1.45, y - 1.95, 0), 4, 1.9)
        for x in (-1.05, 1.45):
            c.lanterne((x, y - 1.95, 2.60), 14, .8)
        for x, yy, g in ((-2.9, y - .40, 1), (-.95, y - .40, 2), (3.3, y - 3.4, 3)):
            fleurs_en_pot(c, (x, yy, 0), .38, 'lavande' if g % 2 else 'blanc', g)
        # une charrette de voyage sous le porche
        roue_charrette(c, (-6.1, -.2, .62), (1, 0, 0), .62)
        roue_charrette(c, (-4.6, -.2, .62), (1, 0, 0), .62)
        c.caisse((-5.35, -.1, .72), (1.25, 2.3, .52), 0, 'bois-clair')
        c.toile(np.array([[(-5.35 + .66 * math.cos(a), yy, 1.22 + .72 * math.sin(a) - .05 * math.sin(yy * 5) ** 2) for a in np.linspace(math.pi, 0, 18)] for yy in np.linspace(-1.2, 1.0, 14)]), 'toile-ecrue')


def abimer(c, a, etat):
    """Le toit de l'aile est percé, la panne est tombée sur la galerie et la rambarde a cédé. Une fois réparé, le bois neuf reste clair."""
    M = c.M
    if etat == 'abime':
        # la panne sortie du trou, un bout dans la chambre, l'autre sur la galerie
        c.bois((AX + 1.55, -1.35, 5.9), (AX + 2.75, -4.9, 2.2), .19, .21, 'bois', casse=1)
        c.bois((AX + 1.0, -1.9, 5.6), (AX + 3.35, -2.3, 4.55), .11, .12, 'bois', casse=1)
        r = np.random.default_rng(4)
        for i in range(70):
            x, y = AX + AL / 2 + .7 + r.normal(0, .75), -2.3 + r.normal(0, 1.25)
            if x < AX + AL / 2 + .15:
                continue
            q = rotation(r.uniform(0, 360), r.uniform(-14, 14), r.uniform(-14, 14))
            p = V3(x, y, .03 + r.uniform(0, .07))
            c.bois(p - q[:, 0] * .19, p + q[:, 0] * .19, r.uniform(.10, .17), .020, 'bardeau', q[:, 2])
        for i in range(5):
            q = rotation(r.uniform(0, 360), 0, r.uniform(-8, 8))
            p = V3(AX + AL / 2 + .6 + r.uniform(0, 1.2), -2.2 + r.normal(0, .9), .10)
            c.bois(p - q[:, 0] * r.uniform(.3, .8), p + q[:, 0] * .7, .10, .07, 'bois', casse=1)
    else:
        # une panne éclissée et bridée, visible sous le débord ; une échelle encore appuyée
        c.echelle((AX + AL / 2 + 1.55, -2.0, 0), (AX + AL / 2 + .38, -1.95, 4.75), .46, 'bois-neuf')
        c.planches((AX + AL / 2 + 1.0, .6, .10), (AX + AL / 2 + 1.0, 2.6, .10), (1, 0, 0), .55, 'bois-neuf', .04)


def auberge(M, A, n, etat=None):
    c = Chantier(M, A, 100)
    salle(c, n)
    if n == 1:
        bivouac(c)
    else:
        a = aile(c, n, etat)
        if etat:
            abimer(c, a, etat)
    if n == 3:
        porche(c)
    dehors(c, n)
    f = {1: lambda x, y: float(np.exp(-((x / 1.1) ** 2 + ((y + 3.1) / .7) ** 2))), 2: lambda x, y: float(np.exp(-((x - .6) / 3.6) ** 4 - ((y + 4.4) / 1.9) ** 4) * .9), 3: lambda x, y: float(np.exp(-((x + .4) / 7.2) ** 6 - ((y + 5.0) / 2.7) ** 6))}[n]
    from monde import pente
    pavage(c, lambda x, y: f(x, y) * (y < -2.6), -8, 8.2, -8.2, -2.4, h=pente('auberge'))
    c.poser()


FUMEES = {1: [(-L0 / 2 + .35, .55, 6.9)], 2: [(-L0 / 2 + .35, .55, 6.9), (AX - .9, 2.4, 9.3)], 3: [(-L0 / 2 + .35, .55, 6.9), (AX - .9, 2.4, 9.3)]}


def sol(u, v, n):
    """La terre battue devant et autour, de 0 à 1 ; u, v dans le repère du bâtiment."""
    x0, x1 = (-4.6, 8.6) if n < 3 else (-8.4, 8.8)
    d = np.hypot(np.clip(np.abs(u - (x0 + x1) / 2) - (x1 - x0) / 2, 0, None), np.clip(np.maximum(v - 3.6, {1: -4.6, 2: -6.4, 3: -7.6}[n] - v), 0, None))
    return np.exp(-(d / .75) ** 2)
