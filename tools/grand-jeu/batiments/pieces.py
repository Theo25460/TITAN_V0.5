"""Ce que plusieurs bâtiments partagent : quatre murs, une fenêtre dans son ébrasement, une porte, une enseigne, un escalier, de l'eau."""
from atelier import *


def quatre_murs(c, L, l, H, R=0.0, faite='x', ep=.5, centre=(0, 0), z0=0.0, baies=None, m='moellon', chaux=None, manque=.40, neuf=None, sauf=(), interieur=False, graine=0, m_haut=None, **k):
    """Quatre murs de pierre. baies : {'av': [(x0, x1, z0, z1[, flèche])], 'd': [(y0, y1, …)], 'ar', 'g'}, en coordonnées du bâtiment. faite : l'axe du toit."""
    x, y = centre
    e = ep / 2
    X0, X1, Y0, Y1 = x - L / 2 + e, x + L / 2 - e, y - l / 2 + e, y + l / 2 - e
    baies = baies or {}
    for i, (cote, p0, p1, sens, o) in enumerate((('av', (x - L / 2, Y0), (x + L / 2, Y0), 1, x - L / 2), ('d', (X1, y - l / 2), (X1, y + l / 2), 1, y - l / 2),
                                                 ('ar', (x + L / 2, Y1), (x - L / 2, Y1), -1, x + L / 2), ('g', (X0, y + l / 2), (X0, y - l / 2), -1, y + l / 2))):
        if cote in sauf:
            continue
        lg = L if cote in ('av', 'ar') else l
        pi = R and ((faite == 'x') == (cote in ('d', 'g')))
        f = pignon(lg, H, R) if pi else droit(H)
        tr = [((sens * (t[0] - o)), (sens * (t[1] - o)), *t[2:]) for t in baies.get(cote, ())]
        tr = [(min(t[0], t[1]), max(t[0], t[1]), *t[2:]) for t in tr]
        f = perce(f, *tr)
        hm = H + (R if pi else 0)
        c.mur(p0, p1, z0, f, hm, ep, m, neuf=neuf, faces=(True, interieur), **k)
        if chaux:
            c.enduit(p0, p1, z0, f, hm, ep, chaux, manque, -1, graine=graine + i)


def fenetre(c, p, rot=0, w=.74, hh=.90, volets=None, fleurs=None, force=22, creux=.13, linteau='bois', lum=True, ouvert=(158, 150), croisee=True):
    """Une fenêtre au fond de son ébrasement ; p : le centre de la baie, au nu du mur. La baie percée dans la pierre doit mesurer w + .06 sur hh + .06."""
    R = rotation(rot)
    p = np.asarray(p, float)
    T = lambda x, y, z: p + R @ V3(x, y, z)
    M = c.M
    hameau.fenetre(M, tuple(T(0, creux, 0)), rot, w, hh, lum, False, fleurs, force)
    if fleurs and creux > .05:
        pass
    c.bois(T(-w / 2 - .22, .06, hh / 2 + .13), T(w / 2 + .22, .06, hh / 2 + .13), .26, .20, linteau) if linteau in ('bois', 'bois-neuf') else c.pave(T(0, .06, hh / 2 + .13), (w + .44, .30, .22), 'taille', rot)
    c.pave(T(0, -.02, -hh / 2 - .08), (w + .30, .34, .10), 'taille', rot)
    if volets:
        lv = w / 2 + .02
        for g, a in zip((-1, 1), ouvert):
            q = math.radians(180 - a)
            # le gond est au bord de la baie, le battant s'ouvre vers le dehors
            d = V3(g * math.cos(q), -math.sin(q) - .0, 0)
            n = V3(g * math.sin(q), math.cos(q), 0)
            o = V3(g * (w / 2 + .05), -.075, 0)
            k = 3
            for i in range(k):
                u = (i + .5) * lv / k
                c.bois(T(*(o + d * u + V3(0, 0, -hh / 2 - .02))), T(*(o + d * u + V3(0, 0, hh / 2 + .02))), .026, lv / k - .008, volets, R @ d)
            for z in (-hh * .30, hh * .30):
                c.bois(T(*(o + d * .02 - n * .028 + V3(0, 0, z))), T(*(o + d * (lv - .02) - n * .028 + V3(0, 0, z))), .022, .075, volets, V3(0, 0, 1))


def porte(c, p, rot=0, w=1.0, hh=2.05, m='planche-verte', ouverte=0, creux=.16, arc=0.0, seuil=2, force=30, linteau=True, ferrures=True):
    """Porte de planches, pentures de fer, seuil de pierre ; p : le pied de la baie, au nu du mur."""
    R = rotation(rot)
    p = np.asarray(p, float)
    T = lambda x, y, z: p + R @ V3(x, y, z)
    M = c.M
    if ouverte:
        o = boite(tuple(T(0, creux + .10, hh / 2)), (w + .1, .02, hh + .1), M['fe'], (0, 0, rot), 0)
        lampe(tuple(T(0, -.7, 1.3)), force, (1, .54, .22), .35, 'porte')
    q = math.radians(ouverte)
    g = V3(-w / 2, creux, 0)
    d, n = V3(math.cos(q), -math.sin(q), 0), V3(math.sin(q), math.cos(q), 0)
    k = 6
    for i in range(k):
        u = (i + .5) * w / k
        t = hh + arc * math.sqrt(max(0, 1 - ((u - w / 2) / (w / 2)) ** 2)) if arc else hh
        c.bois(T(*(g + d * u)), T(*(g + d * u + V3(0, 0, t))), .05, w / k - .010, m, R @ d)
    if ferrures:
        for z in (.38, hh - .38):
            c.bois(T(*(g + d * .0 - n * .032 + V3(0, 0, z))), T(*(g + d * (w * .82) - n * .032 + V3(0, 0, z))), .014, .06, 'fer', V3(0, 0, 1), .05, 9, 0, bout=.35)
        c.tour([(0, .05), (.012, .05), (.018, .035), (.018, 0)], T(*(g + d * (w * .87) - n * .03 + V3(0, 0, 1.02))), 'fer', 14, R @ np.stack([d, V3(0, 0, 1), -n], 1))
    if not arc:
        for a in (-1, 1):
            c.bois(T(a * (w / 2 + .05), creux - .03, 0), T(a * (w / 2 + .05), creux - .03, hh + .06), .16, .11, 'bois')
        c.bois(T(-w / 2 - .30, .07, hh + .15), T(w / 2 + .30, .07, hh + .15), .28, .24, 'bois')
    for i in range(seuil):
        c.pave(T(.03 * i, -.12 - .34 * i, -.02 - .15 * i), (w + .35 + .25 * i, .62, .16), 'taille', rot + 2 * i)


def escalier(c, a, b, larg=1.0, m='bois-clair', garde=(True, True), haut=.95):
    """Volée droite de bois entre le pied a et le haut b (points de l'axe) ; limons, marches, garde-corps."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = uni((b - a) * V3(1, 1, 0))
    n = V3(-d[1], d[0], 0)
    k = max(3, int(round((b[2] - a[2]) / .19)))
    for g in (-1, 1):
        o = n * g * larg / 2
        c.bois(a + o + V3(0, 0, -.02), b + o + V3(0, 0, -.14), .07, .26, 'bois')
        if garde[(g + 1) // 2]:
            P = [a + (b - a) * t + o for t in np.linspace(.06, 1, 3 + int(k > 9))]
            for q in P:
                c.bois(q - V3(0, 0, .12), q + V3(0, 0, haut), .075, .075, 'bois')
            c.bois(P[0] + V3(0, 0, haut), P[-1] + V3(0, 0, haut), .08, .07, m)
            c.bois(P[0] + V3(0, 0, haut * .52), P[-1] + V3(0, 0, haut * .52), .05, .05, m)
    for i in range(k):
        q = a + (b - a) * (i + .5) / k + V3(0, 0, .05)
        c.bois(q - n * larg / 2, q + n * larg / 2, .29, .045, m)


def garde_corps(c, P, haut=.95, m='bois-clair', pas=.15, poteaux=1.6, balustres=True):
    P = [np.asarray(p, float) for p in P]
    for a, b in zip(P, P[1:]):
        L = np.linalg.norm(b - a)
        k = max(1, int(round(L / poteaux)))
        for i in range(k + 1):
            q = a + (b - a) * i / k
            c.bois(q - V3(0, 0, .1), q + V3(0, 0, haut + .04), .09, .09, 'bois')
        c.bois(a + V3(0, 0, haut), b + V3(0, 0, haut), .10, .065, m)
        c.bois(a + V3(0, 0, .12), b + V3(0, 0, .12), .07, .06, m)
        if balustres:
            for i in range(int(L / pas)):
                q = a + (b - a) * (i + .5) * pas / L
                c.bois(q + V3(0, 0, .12), q + V3(0, 0, haut), .035, .035, m, None, .2, .5)


def console(c, p, rot=0, a=.8, b=.8, w=.12):
    """Une potence de bois : poteau contre le mur, bras, jambe de force."""
    R = rotation(rot)
    T = lambda x, y, z: np.asarray(p, float) + R @ V3(x, y, z)
    c.bois(T(0, -.06, -b), T(0, -.06, .12), w, w)
    c.bois(T(0, .1, 0), T(0, -a, 0), w, w)
    c.bois(T(0, -.06, -b * .86), T(0, -a * .82, -.05), w * .8, w * .8)


def pavage(c, f, x0, x1, y0, y1, dens=1.0, z=0.0, m='taille', pas=.40, h=None):
    """Des dalles irrégulières là où f(x, y) > 0 ; f décroît vers le bord, et les dalles se raréfient."""
    Q, X, T = [], [], []
    for j in range(int((y1 - y0) / pas) + 1):
        for i in range(int((x1 - x0) / pas) + 1):
            x, y = x0 + (i + (.5 if j % 2 else 0)) * pas + c.r.normal(0, .04), y0 + j * pas * .94 + c.r.normal(0, .04)
            if c.r.random() < f(x, y) * dens:
                Q.append((x, y, z + (h(x, y) if h else 0) - .035 + c.r.normal(0, .008)))
                X.append(rotation(c.r.uniform(0, 360) if c.r.random() < .3 else c.r.normal(0, 8), *c.r.normal(0, 1.2, 2)))
                T.append((pas * c.r.uniform(.84, 1.06), pas * c.r.uniform(.80, 1.0), .15))
    c.blocs(Q, np.array(X), T, m, jeu=.13, bosse=.04)


def gravats(c, C, n, etal, t=(.12, .34), m='moellon', graine=0):
    r = np.random.default_rng(graine)
    P, X, T = [], [], []
    for i in range(n):
        q = r.uniform(*t)
        d = abs(r.normal(0, 1)) * etal
        a = r.uniform(0, PI2)
        P.append((C[0] + d * math.cos(a), C[1] + d * math.sin(a) * .8, C[2] + q * .22 + max(0, .30 - d * .5 / etal) * r.uniform(0, 1)))
        X.append(rotation(r.uniform(0, 360), r.uniform(-30, 30), r.uniform(-30, 30)))
        T.append((q * 1.25, q, q * .75))
    c.blocs(P, np.array(X), T, m)


def bardeaux_tombes(c, nom, C, etal, n, r, garde=lambda x, y: True, h=.014):
    """Les bardeaux tombés d'un toit : au bord ils épousent le terrain, seuls ceux du milieu s'empilent. Aucun ne flotte. h : l'épaisseur de ce qui couvre le sol, pavés compris."""
    from monde import pente
    sol = pente(nom)
    for _ in range(n):
        x, y = C[0] + r.normal(0, etal[0]), C[1] + r.normal(0, etal[1])
        if not garde(x, y):
            continue
        tas = math.exp(-(((x - C[0]) / etal[0]) ** 2 + ((y - C[1]) / etal[1]) ** 2))
        a = r.uniform(0, PI2)
        e = V3(math.cos(a), math.sin(a), 0) * .19
        p, q = (V3(x, y, 0) + f * e for f in (-1, 1))
        for k in (p, q):
            k[2] = sol(k[0], k[1]) + h + tas * r.uniform(0, .17)
        c.bois(p, q, r.uniform(.10, .17), .02, 'bardeau', V3(r.normal(0, .25) * tas, r.normal(0, .25) * tas, 1))


def enclume(c, p, rot=0, ech=1.0):
    """L'enclume sur son billot de chêne, cerclé de fer."""
    p = np.asarray(p, float)
    R = rotation(rot)
    T = lambda x, y, z: p + R @ (V3(x, y, z) * ech)
    c.tour([(-.1, .30), (.0, .305), (.28, .28), (.55, .275), (.56, .26), (.56, 0)], p, 'ecorce-b', 18, None, True, ech)
    c.tour([(.561, .255), (.562, 0)], p, 'bois-clair', 18, None, False, ech)
    for z in (.12, .46):
        c.tour([(z - .025, .29), (z - .025, .302), (z + .025, .302), (z + .025, .29)], p, 'fer', 22, None, True, ech)
    B = lambda *a, **k: c.bois(*a, m='fer', seg=9, usure=.001, **k)
    B(T(-.16, 0, .60), T(.16, 0, .60), .26 * ech, .08 * ech)
    B(T(-.09, 0, .70), T(.09, 0, .70), .15 * ech, .13 * ech)
    B(T(-.22, 0, .81), T(.20, 0, .81), .15 * ech, .12 * ech)
    B(T(.20, 0, .825), T(.50, 0, .85), .13 * ech, .09 * ech, bout=.12)
    B(T(-.22, 0, .835), T(-.36, 0, .845), .13 * ech, .055 * ech, bout=.7)
    c.bois(T(-.30, -.03, .885), T(.05, .06, .885), .026 * ech, .026 * ech, 'bois-clair')
    c.bois(T(.06, -.03, .89), T(.12, .13, .89), .07 * ech, .065 * ech, 'fer', seg=9)


def soufflet(c, p, rot=0, ech=1.0):
    """Grand soufflet de forge : deux planches en poire, le cuir plissé, la tuyère."""
    p = np.asarray(p, float)
    R = rotation(rot)
    n = 40
    A_ = np.linspace(0, PI2, n, endpoint=False)
    # la poire : large à l'arrière, pointue devant (+X)
    F_ = np.c_[np.where(np.cos(A_) > 0, .95 * np.cos(A_), .48 * np.cos(A_)), .46 * np.sin(A_) * np.where(np.cos(A_) > 0, (1 - np.cos(A_) ** 2 * .72), 1)]
    couches = []
    for i in range(9):
        t = i / 8
        k = 1.0 if i in (0, 8) else (.97 if i % 2 else .80)
        incl = t * .36
        z = t * .62
        couches.append(np.c_[F_[:, 0] * k, F_[:, 1] * k, z + incl * (-F_[:, 0]) * .55])
    V = np.concatenate(couches) * ech @ R.T + p
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(8) for j in range(n)]
    c.ajoute('cuir', V, F)
    for i, s in ((0, -1), (8, 1)):
        q = couches[i]
        P = np.r_[q * V3(1.04, 1.06, 1), (q + V3(0, 0, .05 * s)) * V3(1.04, 1.06, 1)] * ech @ R.T + p
        ce = np.r_[P, [P[n:].mean(0)], [P[:n].mean(0)]]
        f3 = [(n + j, n + (j + 1) % n, 2 * n)[::s] for j in range(n)] + [(j, (j + 1) % n, 2 * n + 1)[::-s] for j in range(n)]
        t = c.r.random()
        fil = np.r_[np.r_[q, q], [[0, 0, 0]] * 2] + c.r.uniform(0, 30, 3)
        c.ajoute('bois-clair', ce, f3, fil, t)
        c.ajoute('bois-clair', ce, [(j, (j + 1) % n, n + (j + 1) % n, n + j)[::s] for j in range(n)], fil, t)
    T = lambda x, y, z: p + R @ (V3(x, y, z) * ech)
    c.tour([(0, .075), (.55, .035), (.55, .02)], T(.86, 0, .02), 'fer', 12, R @ np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]), True, ech)
    for g in (-1, 1):
        c.bois(T(.35, g * .52, -.55), T(.35, g * .52, .95), .08, .08)
        c.bois(T(-.35, g * .52, -.55), T(-.35, g * .52, .12), .08, .08)
    c.bois(T(.35, -.60, .95), T(.35, .60, .95), .09, .09)
    c.bois(T(-1.2, 0, 1.12), T(.50, 0, .98), .06, .06, 'bois-clair')
    c.tube([T(-.45, 0, 1.06), T(-.42, 0, .86)], .008, 'fer')


def roue_charrette(c, p, axe, R=.55, rais=10, incl=0.0):
    """Une roue cerclée de fer, posée ou appuyée ; axe : son moyeu."""
    x = uni(axe)
    u = uni(np.cross(x, V3(0, 0, 1) if abs(x[2]) < .9 else V3(1, 0, 0)))
    v = np.cross(x, u)
    p = np.asarray(p, float)
    n = 36
    A_ = np.linspace(0, PI2, n, endpoint=False)
    C = [p + (u * math.cos(a) + v * math.sin(a)) * R * .93 for a in A_]
    for i in range(n):
        c.bois(C[i], C[(i + 1) % n], .065, .085, 'bois', C[i] - p, .1, 9, .001)
    D = [p + (u * math.cos(a) + v * math.sin(a)) * (R * .93 + .05) for a in A_]
    for i in range(n):
        c.bois(D[i], D[(i + 1) % n], .07, .012, 'fer', C[i] - p, .05, 9, 0)
    for i in range(rais):
        a = (i + .5) / rais * PI2
        e = u * math.cos(a) + v * math.sin(a)
        c.bois(p + e * .07, p + e * R * .92, .042, .042, 'bois-clair', x, .25, 9)
    A3 = np.stack([u, v, x], 1)
    c.tour([(-.13, 0), (-.13, .055), (-.06, .085), (.06, .085), (.13, .055), (.13, 0)], p, 'bois', 16, A3)
    for z in (-.09, .09):
        c.tour([(z - .012, .07), (z - .012, .079), (z + .012, .079), (z + .012, .07)], p, 'fer', 18, A3)


def buche(c, p, larg, haut, rot=0, long=.48, r0=.075):
    """Un bûcher bien rangé, bouts clairs vers nous."""
    R = rotation(rot)
    T = lambda x, y, z: np.asarray(p, float) + R @ V3(x, y, z)
    j, z = 0, r0
    while z < haut:
        x = -larg / 2 + (r0 if j % 2 else 0)
        while x < larg / 2:
            q = r0 * c.r.uniform(.72, 1.14)
            y = c.r.normal(0, .025)
            xx, zz = x + c.r.normal(0, .008), z + c.r.normal(0, .008)
            c.rond([T(xx, -long / 2 + y, zz), T(xx, long / 2 + y, zz)], q, q * .97, 'ecorce-b', 9, .06, False)
            for g in (-1, 1):
                A_ = np.linspace(0, PI2, 9, endpoint=False)
                e = T(xx, g * (long / 2 + .003) + y, zz)
                V = [e + R @ V3(math.cos(a) * q * .97, 0, math.sin(a) * q * .97) for a in A_] + [e]
                c.ajoute('bois-clair', V, [(i, (i + 1) % 9, 9)[::-g] for i in range(9)], np.c_[c.r.uniform(0, 1, 10) * .02, [math.cos(a) * q for a in A_] + [0], [math.sin(a) * q for a in A_] + [0]] + c.r.uniform(0, 30, 3))
            x += r0 * 2.02
        z += r0 * 1.76
        j += 1


def enseigne(c, p, rot=0, bras=1.0, motif='chope', chaine=.10):
    """Une enseigne de bois au bout d'une potence de fer, avec son motif découpé."""
    R = rotation(rot)
    T = lambda x, y, z: np.asarray(p, float) + R @ V3(x, y, z)
    c.tube([T(0, .05, 0), T(0, -bras, 0)], .020)
    c.tube([T(0, -bras, 0), T(0, -bras - .10, .03), T(0, -bras - .13, .10), T(0, -bras - .08, .13)], .012)
    c.tube([T(0, .03, -.55)] + [T(0, -bras * .72 * math.sin(a), -.55 * math.cos(a)) for a in np.linspace(.2, math.pi / 2, 7)], .014)
    y0 = -bras * .56
    for g in (-1, 1):
        c.tube([T(0, y0 + g * .30, 0), T(0, y0 + g * .30, -chaine - .02)], .007)
    B = lambda y, z: T(0, y0 + y, -chaine - .36 + z)
    # le panneau : planches verticales, bas arrondi, dans le plan de la potence
    for i in range(5):
        y = (i - 2) * .15
        c.bois(B(y, -.32 + .10 * (abs(i - 2) / 2) ** 2), B(y, .33), .042, .145, 'planche-verte' if motif != 'enclume' else 'bois', R @ V3(0, 1, 0))
    c.bois(B(-.40, .34), B(.40, .34), .07, .06)
    for g in (-1, 1):
        o = V3(g * .035, 0, 0)
        K = lambda y0_, z0_, y1_, z1_, w: c.bois(B(y0_, z0_) + R @ o, B(y1_, z1_) + R @ o, .022, w, 'laiton', None, .08, 9, 0)
        if motif == 'chope':
            K(-.02, -.18, -.02, .10, .23) if False else None
            c.bois(B(-.03, -.18) + R @ o, B(-.03, .10) + R @ o, .022, .22, 'laiton', R @ V3(0, 1, 0), .08, 9, 0)
            c.tube([B(.08, .05) + R @ o, B(.17, .05) + R @ o, B(.19, -.03) + R @ o, B(.17, -.11) + R @ o, B(.08, -.11) + R @ o], .016, 'laiton')
            for q in (-.10, -.03, .04):
                c.blocs([B(q, .135) + R @ o], [np.eye(3)], [(.03, .085, .075)], 'toile-ecrue')
        elif motif == 'enclume':
            K(-.14, -.16, .14, -.16, .07)
            K(-.07, -.07, .07, -.07, .13)
            K(-.16, .05, .14, .05, .12)
            c.bois(B(.13, .06) + R @ o, B(.29, .09) + R @ o, .022, .09, 'laiton', None, .08, 9, 0, bout=.1)
        elif motif == 'feuille':
            for q in (-1, 0, 1):
                c.bois(B(0, -.18) + R @ o, B(q * .16, .14 - .05 * abs(q)) + R @ o, .02, .11, 'laiton', None, .3, 9, 0, bout=.25)
        elif motif == 'fer':
            c.tube([B(-.10, -.16) + R @ o] + [B(.14 * math.cos(a), .02 + .14 * math.sin(a)) + R @ o for a in np.linspace(math.pi * 1.1, -.1 * math.pi, 9)] + [B(.10, -.16) + R @ o], .026, 'laiton')


def fleurs_en_pot(c, p, t=.30, m='lavande', graine=0, pot='argile'):
    r = np.random.default_rng(graine)
    if pot:
        c.tour([(0, .10), (.02, .13), (.22, .17), (.26, .18), (.26, .15), (.20, .14), (.20, 0)], p, pot, 16, None, True, t / .30)
    n = 170
    a, q = r.uniform(0, PI2, n), np.sqrt(r.uniform(0, 1, n)) * .17 * t / .30
    P = np.c_[p[0] + q * np.cos(a), p[1] + q * np.sin(a), p[2] + .24 * t / .30 + r.uniform(0, .20, n) * t / .30]
    N_ = np.c_[np.cos(a), np.sin(a), .5 + 0 * a]
    hameau.lierre(P[:130], N_[:130], .036, c.M['feuille'], 'pot-feuilles')
    if m:
        hameau.lierre(P[130:] + [0, 0, .05], N_[130:], .022, c.M[m], 'pot-fleurs')


def vigne(c, P, n=1800, larg=.22, taille=.075, m='vigne', graine=0):
    """Une vigne le long des points P : le cep, puis ses feuilles."""
    r = np.random.default_rng(graine)
    P = np.asarray(P, float)
    c.rond(P, .035, .012, 'ecorce-b', 7)
    lo = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = r.uniform(0, lo[-1], n)
    C = np.stack([np.interp(t, lo, P[:, i]) for i in range(3)], 1) + r.normal(0, larg, (n, 3)) * V3(1, 1, .7)
    hameau.lierre(C, uni_n(r.normal(0, 1, (n, 3)) + V3(0, -.4, .9)), taille, c.M[m], 'vigne')


def uni_n(v):
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def quatre_pans(c, L, l, H, R, deb=.5, centre=(0, 0), m='bardeau', m2='bardeau-neuf', part=.0, trou=None, neuf=None, pureau=.19, lb=.155, coupe=0.0, **k):
    """Un toit à croupes sur L x l (L >= l), égout à la hauteur H au nu des murs. trou et neuf ne valent que pour le versant de devant. coupe : le toit s'arrête là (lanterneau)."""
    x, y = centre
    a = math.atan2(R, l / 2)
    e, demi = l / 2 + deb, max(0, (L - l) / 2)
    lo = e / math.cos(a)
    for f in range(4):
        q = rotation(90 * f)
        w = (L if f % 2 == 0 else l) + 2 * deb
        d = demi if f % 2 == 0 else 0
        s = V3(x, y, H + R) + (q @ V3(0, -demi, 0) if f % 2 else V3(0, 0, 0))
        c.pan(s + q @ V3(-w / 2, 0, 0), q @ V3(1, 0, 0), q @ V3(0, -math.cos(a), -math.sin(a)), w, lo, dans=lambda u, v, d=d, w=w: (np.abs(u - w / 2) < d + v * math.cos(a) + .03) & (v * math.cos(a) > coupe - .1),
              m=m, m2=m2, part_neuf=part, trou=trou if f == 0 else None, neuf=neuf if f == 0 else None, pureau=pureau, lb=lb, **k)
    for g in (-1, 1):
        for h_ in (-1, 1):
            s = V3(x + g * demi, y, H + R + .10)
            t = V3(g, h_, -math.tan(a))
            c.bois(s + t * max(coupe, .02), s + t * e, .13, .075)
    if demi and not coupe:
        c.faitage((x - demi, y, H + R), (x + demi, y, H + R), a)
    return a


def boules(c, P, r0, m, aplati=.92):
    """Des fruits, des pots, des choux : de petites sphères un peu écrasées, une par point."""
    for p in P:
        t = r0 * c.r.uniform(.86, 1.12)
        a = np.linspace(-math.pi / 2, math.pi / 2, 7)
        c.tour([(t * aplati * math.sin(q), max(.001, t * math.cos(q))) for q in a], p, m, 11, rotation(c.r.uniform(0, 360), c.r.uniform(-25, 25), c.r.uniform(-25, 25)))


def cloture(c, P, h_=1.05, lisses=3, m='ecorce-b', pas=1.7, z=None):
    """Des perches refendues entre des piquets."""
    z = z or (lambda x, y: 0)
    for a, b in zip(P, P[1:]):
        a, b = np.array(a, float), np.array(b, float)
        k = max(1, int(round(np.linalg.norm(b - a) / pas)))
        Q = [a + (b - a) * i / k for i in range(k + 1)]
        for q in Q:
            c.rond([(q[0], q[1], z(*q) - .3), (q[0] + c.r.normal(0, .02), q[1] + c.r.normal(0, .02), z(*q) + h_ + c.r.uniform(.02, .14))], .062, .052, m)
        for q, s in zip(Q, Q[1:]):
            for i in range(lisses):
                t = h_ * (i + .75) / lisses
                d = uni(np.r_[s - q, 0]) * .14
                c.rond([V3(*q, z(*q) + t + c.r.normal(0, .02)) - d, V3(*s, z(*s) + t + c.r.normal(0, .02)) + d], .040, .034, m, 7)


def toit_conique(c, p, r, h_, n=10, m='bardeau', part=.1, pureau=.16, lb=.13, epi=True, **k):
    """Un toit en pointe, à n facettes ; p : le centre, à la hauteur de l'égout ; r : le rayon de l'égout."""
    p = np.asarray(p, float)
    a = math.atan2(h_, r)
    t = math.tan(math.pi / n)
    for i in range(n):
        q = rotation(360 * i / n)
        w = 2 * r * t
        c.pan(p + V3(0, 0, h_) + q @ V3(-w / 2, 0, 0), q @ V3(1, 0, 0), q @ V3(0, -math.cos(a), -math.sin(a)), w, r / math.cos(a), dans=lambda u, v, w=w: np.abs(u - w / 2) < v * math.cos(a) * t + .035, m=m, part_neuf=part, pureau=pureau, lb=lb, chevrons=0, **k)
    if epi:
        c.tour([(-.10, .13), (.05, .10), (.14, .05), (.24, .07), (.32, .03), (.62, .008)], p + V3(0, 0, h_), 'fer', 12)


def bouquets(c, a, b, n=9, graine=0, long=.46):
    """Des herbes qui sèchent, la tête en bas, sous une perche."""
    r = np.random.default_rng(graine)
    a, b = np.asarray(a, float), np.asarray(b, float)
    par = {}
    for i in range(n):
        p = a + (b - a) * (i + .5) / n
        l = long * r.uniform(.75, 1.2)
        c.tube([p + V3(0, 0, .04), p - V3(0, 0, .10)], .006, 'corde')
        for _ in range(9):
            d = r.normal(0, .045, 2)
            c.rond([p - V3(0, 0, .06), p + V3(d[0], d[1], -l * .7)], .005, .003, 'sauge', 4)
        k = 130
        t = r.uniform(.25, 1, k)
        w = r.uniform(0, PI2, k)
        q = .115 * t ** .7 * np.sqrt(r.random(k))
        P = np.c_[p[0] + q * np.cos(w), p[1] + q * np.sin(w), p[2] - .05 - l * t]
        par.setdefault(('sauge', 'feuille', 'lavande', 'sauge', 'blanc')[i % 5], []).append(P)
    for m, L in par.items():
        P = np.concatenate(L)
        N_ = uni_n(r.normal(0, 1, P.shape) + V3(0, 0, -.6))
        hameau.lierre(P, N_, .030 if m not in ('lavande', 'blanc') else .019, c.M[m], 'bouquets')


def plate_bande(c, x0, y0, x1, y1, quoi, graine=0, hh=.34, z=0.0, neuf=False):
    """Une planche du jardin, bordée d'osier tressé, et ce qui y pousse."""
    r = np.random.default_rng(graine)
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        a, b = V3(*a, z), V3(*b, z)
        L = np.linalg.norm(b - a)
        k = max(2, int(round(L / .28)))
        n = np.array([-(b - a)[1], (b - a)[0], 0]) / L
        for i in range(k + 1):
            q = a + (b - a) * i / k
            c.rond([q - V3(0, 0, .15), q + V3(0, 0, hh + r.uniform(.04, .10))], .017, .014, 'ecorce-b', 6)
        for j in range(int(hh / .032)):
            P = [a + (b - a) * i / (2 * k) + n * (.024 * (1 if (i // 2 + j) % 2 else -1) if i % 2 == 0 else 0) + V3(0, 0, .02 + j * .032) for i in range(2 * k + 1)]
            c.tube(P, .0135, 'bois-clair' if neuf else ('bois', 'bois-clair', 'bois-gris')[j % 3], 5)
    c.bois(((x0 + x1) / 2, y0 + .03, z + hh - .08), ((x0 + x1) / 2, y1 - .03, z + hh - .08), x1 - x0 - .06, .10, 'terreau')
    par = {}
    lx, ly = x1 - x0, y1 - y0
    nx, ny = max(2, int(lx / .30)), max(1, int(ly / .34))
    for i in range(nx):
        for j in range(ny):
            m = quoi[(j + (i // 3)) % len(quoi)]
            p = V3(x0 + (i + .5) * lx / nx + r.normal(0, .02), y0 + (j + .5) * ly / ny + r.normal(0, .02), z + hh - .04)
            k = 120
            w, t = r.uniform(0, PI2, k), r.random(k)
            ht = {'lavande': .40, 'sauge': .30, 'blanc': .34, 'jaune': .36, 'feuille': .26}[m] * r.uniform(.8, 1.2)
            q = .15 * np.sqrt(r.random(k)) * (.6 + .5 * t)
            P = np.c_[p[0] + q * np.cos(w), p[1] + q * np.sin(w), p[2] + ht * t]
            fleur = m in ('lavande', 'blanc', 'jaune')
            par.setdefault('sauge' if m in ('sauge', 'lavande') else 'feuille', []).append(P[P[:, 2] < p[2] + ht * (.72 if fleur else 2)])
            if fleur:
                par.setdefault(m, []).append(P[P[:, 2] > p[2] + ht * .72])
    for m, L in par.items():
        P = np.concatenate(L)
        hameau.lierre(P, uni_n(r.normal(0, 1, P.shape) + V3(0, 0, .8)), .034 if m in ('sauge', 'feuille') else .017, c.M[m], 'simples')
