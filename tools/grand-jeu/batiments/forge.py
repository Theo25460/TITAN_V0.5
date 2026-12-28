"""La forge. Un foyer rallumé contre le mur d'une maison tombée, sous des planches lestées de pierres. Puis le mur est remonté et l'atelier se ferme. Enfin le ruisseau
travaille : une roue, un martinet, une seconde cheminée. Le vieux mur moussu, l'enclume et l'appentis sont encore là, au même endroit."""
from pieces import *

ANG0 = 17.0                                                # la pente de l'appentis, en degrés
FX, FY = .0, 1.75                                          # le foyer
VIEUX = lambda s, z: z < np.interp(s, [0, .8, 1.9, 2.8, 4.6, 5.8, 6.6, 7.4, 8.2], [1.2, 1.9, 2.75, 3.25, 3.3, 3.05, 2.3, 2.0, 1.1]) + .10 * np.sin(np.asarray(s) * 5)


def foyer(c, n, etat=None):
    """Le cœur : deux joues noircies, un manteau de chêne, la hotte qui s'effile, la braise."""
    M = c.M
    ht = {1: 5.2, 2: 7.5, 3: 7.9}[n]
    for g in (-1, 1):
        c.cheminee(FX + g * .92, FY + .10, -.2, 2.02, .44, .44, 'moellon', False, prof=1.35)
    c.mur((FX - .8, FY + .55), (FX + .8, FY + .55), 0, droit(2.1), 2.1, .3, 'suie', chaines=False)
    # la table du foyer
    c.mur((FX - .72, FY - .36), (FX + .72, FY - .36), 0, droit(.78), .78, .34, 'moellon')
    c.pave((FX, FY - .10, .84), (1.44, 1.05, .15), 'taille')
    r = c.r
    n_ = 90
    a, q = r.uniform(0, PI2, n_), np.sqrt(r.random(n_))
    c.blocs(np.c_[FX + .46 * q * np.cos(a), FY + .02 + .32 * q * np.sin(a), .93 + .13 * (1 - q)], np.array([rotation(x) for x in r.uniform(0, 360, n_)]), r.uniform(.06, .12, (n_, 3)), 'charbon')
    n_ = 34
    a, q = r.uniform(0, PI2, n_), np.sqrt(r.random(n_))
    c.blocs(np.c_[FX + .24 * q * np.cos(a), FY + .02 + .18 * q * np.sin(a), 1.02 + .07 * (1 - q)], np.array([rotation(x) for x in r.uniform(0, 360, n_)]), r.uniform(.05, .09, (n_, 3)), 'braise')
    f = hameau.matiere_flamme(2.2)
    for i, (x, y, t) in enumerate(((0, 0, .55), (.15, .03, .40), (-.16, .02, .42))):
        flamme(f, t, t * .24, 60 + i).location = (FX + x, FY + y, 1.02)
    lampe((FX, FY - .25, 1.42), 260 * M['nuit'], (1, .44, .14), .14, 'foyer')
    lampe((FX, FY - 1.0, 1.5), 120 * M['nuit'], (1, .46, .16), .25, 'foyer')
    # le manteau, puis la hotte
    c.bois((FX - 1.28, FY - .52, 2.12), (FX + 1.28, FY - .52, 2.12), .34, .30, 'bois-brule')
    zh = {1: 4.0, 2: 4.6, 3: 4.6}[n]
    c.cheminee(FX, FY + .02, 2.24, zh, 2.34, .98, prof=1.55, exp=.92, coiffe=False)
    c.cheminee(FX, FY + .02, zh, ht, .98, .84, neuf_z={None: None, 'abime': None, 'repare': 5.55}[etat] if n == 2 else None) if etat != 'abime' else None
    return ht


def outils(c, x, y, z, lg=1.5, rot=0):
    """Le râtelier : pinces, marteaux, fers à cheval."""
    R = rotation(rot)
    T = lambda a, b, d: V3(x, y, z) + R @ V3(a, b, d)
    c.bois(T(-lg / 2, 0, 0), T(lg / 2, 0, 0), .05, .09, 'bois-clair')
    for i in range(int(lg / .17)):
        q = -lg / 2 + .10 + i * .17
        k = i % 4
        if k in (0, 2):
            l = .52 + .08 * (i % 3)
            for g in (-1, 1):
                c.tube([T(q + g * .012, -.05, .03), T(q + g * .022, -.05, -l * .62), T(q - g * .02, -.05, -l * .72), T(q - g * .012, -.05, -l)], .008, n=5)
        elif k == 1:
            c.rond([T(q, -.05, .02), T(q, -.05, -.40)], .014, .012, 'bois-clair', 7)
            c.bois(T(q - .08, -.05, -.02), T(q + .07, -.05, -.02), .05, .05, 'fer', None, .1, 9, 0)
        else:
            c.tube([T(q + .065 * math.cos(a), -.05, -.12 + .075 * math.sin(a)) for a in np.linspace(-.35 * math.pi, 1.35 * math.pi, 11)], .011, n=5)


def cour(c, n):
    """L'enclume et ce qui l'entoure. Rien ne change de place d'un niveau à l'autre."""
    enclume(c, (.25, -.55, 0), 24, 1.05)
    c.tonneau((-1.05, -.30, 0), .27, .62, ouvert=True)                      # le bac de trempe
    c.tour([(.52, 0), (.52, .235)], (-1.05, -.30, 0), 'eau-bac', 20, None, True)
    soufflet(c, (-2.30, FY - .05, .82), 0, .98)
    # la masse, posée contre le billot
    c.rond([(.72, -.86, .03), (.56, -.62, .92)], .020, .016, 'bois-clair', 7)
    c.bois((.62, -.98, .06), (.82, -.80, .06), .09, .09, 'fer', None, .12, 9, 0)


def tas_de_charbon(c, x, y, t=1.0, graine=0):
    r = np.random.default_rng(graine)
    n = int(330 * t)
    a, q = r.uniform(0, PI2, n), np.sqrt(r.random(n))
    c.blocs(np.c_[x + .95 * t * q * np.cos(a), y + .75 * t * q * np.sin(a), np.maximum(.04, .62 * t * (1 - q) ** .9 * r.uniform(.4, 1.0, n))], np.array([rotation(u, v) for u, v in zip(r.uniform(0, 360, n), r.uniform(-40, 40, n))]), r.uniform(.09, .22, (n, 3)), 'charbon')
    c.rond([(x + .5, y - .75, .05), (x + .10, y - .10, 1.20)], .018, .015, 'bois-clair', 7)
    c.bois((x + .52, y - .79, .02), (x + .62, y - .98, .0), .24, .02, 'fer', (0, 0, 1), .1, 9, 0)


def appentis_1(c):
    """Le premier toit : des planches de récupération, tenues par des perches et des pierres."""
    x0, x1, ya, yb, za = -3.3, 3.2, 1.35, -2.35, 3.20
    zb = za - (ya - yb) * math.tan(math.radians(ANG0))
    V = uni(V3(0, yb - ya, zb - za))
    N = V3(0, V[2], -V[1])
    N = N if N[2] > 0 else -N
    lo = math.hypot(ya - yb, za - zb)
    for x in (x0 + .22, -.35, x1 - .22):                                     # des troncs à peine écorcés
        y = yb + .35
        z = zb + .35 * math.tan(math.radians(ANG0)) - .18
        c.rond([(x, y, -.35), (x + .03, y + .02, z * .5), (x, y, z)], .105, .085, 'ecorce-b', 11)
        for g in (-1, 1):
            if x0 + .3 < x + g * .5 < x1 - .3:
                c.rond([(x, y, z - .62), (x + g * .58, y, z + .02)], .042, .038, 'ecorce-b')
    c.rond([(x0 - .1, yb + .35, zb + .35 * math.tan(math.radians(ANG0)) - .11), (x1 + .1, yb + .35, zb + .35 * math.tan(math.radians(ANG0)) - .13)], .085, .075, 'ecorce-b', 11)
    for x in np.linspace(x0 + .1, x1 - .1, 8):
        c.rond([V3(x, ya, za) + N * .02, V3(x, ya, za) + V * (lo + .12) + N * .02], .052, .042, 'ecorce-b')
    # deux couches de planches qui se recouvrent, de longueurs inégales
    r = c.r
    for j, (v0, v1) in enumerate(((lo * .46, lo + .16), (-.05, lo * .56))):
        x = x0 - .15
        while x < x1 + .1:
            w = r.uniform(.15, .27)
            if not (j == 1 and abs(x + w / 2 - FX) < .98):
                a, b = V3(x + w / 2, ya, za) + N * (.085 + .045 * j + r.normal(0, .006)), V3(x + w / 2 + r.normal(0, .02), ya, za) + N * (.085 + .045 * j + r.normal(0, .010))
                c.bois(a + V * (v0 + r.uniform(-.05, .08)), b + V * (v1 + r.uniform(-.14, .12)), .028, w - .012, 'bois-gris' if r.random() < .8 else 'bois-clair', V3(1, 0, 0), .12, .7, .003)
            x += w
    for v, m in ((lo * .30, 0), (lo * .80, 1)):
        for a, b in ((x0 - .1, -1.05), (1.05, x1 + .1)) if not m else ((x0 - .1, x1 + .1),):
            c.rond([V3(a, ya, za) + V * v + N * .175, V3(b, ya, za) + V * v + N * .17], .034, .028, 'ecorce-b')
    C = [(x, v) for x, v in ((-2.8, .30), (-1.75, .31), (1.5, .30), (2.7, .29), (-2.9, .80), (-1.6, .81), (-.4, .79), (.9, .80), (2.2, .81), (2.95, .8))]
    c.blocs([V3(x, ya, za) + V * (lo * v - .10) + N * .245 for x, v in C], np.array([rotation(r.uniform(0, 360), ANG0) for _ in C]), [(r.uniform(.24, .36), r.uniform(.20, .28), r.uniform(.13, .18)) for _ in C], 'moellon')


def appentis_g(c, H=2.9):
    """Le même appentis, déplacé à gauche : il abrite le charbon et le bois."""
    x0, x1, y0, y1 = -7.15, -4.35, -1.7, 2.1
    za, zb = H - .1, H - 1.0
    for y in (y0 + .2, y1 - .2):
        c.rond([(x0 + .22, y, -.3), (x0 + .22, y, zb - .06)], .10, .085, 'ecorce-b', 11)
    c.rond([(x0 + .22, y0 - .1, zb + .02), (x0 + .22, y1 + .1, zb + .02)], .08, .07, 'ecorce-b')
    V = uni(V3(x0 - x1 - .25, 0, zb - za))
    N = V3(-V[2], 0, V[0]) if V[0] > 0 else V3(V[2], 0, -V[0])
    N = N if N[2] > 0 else -N
    lo = np.linalg.norm(V3(x0 - x1 - .25, 0, zb - za)) + .15
    for y in np.linspace(y0, y1, 6):
        c.rond([V3(x1, y, za), V3(x1, y, za) + V * lo], .05, .042, 'ecorce-b')
    c.planches(V3(x1, y0 - .15, za) + N * .08, V3(x1, y0 - .15, za) + N * .08 + V * lo, (0, 1, 0), y1 - y0 + .3, 'bois-gris', .028, .20, .012, .10)
    C = [(y, v) for y, v in ((-1.3, .75), (-.1, .78), (1.2, .74), (.5, .25), (-1.0, .27))]
    c.blocs([V3(x1, y, za) + V * lo * v + N * .17 for y, v in C], np.array([rotation(c.r.uniform(0, 360)) for _ in C]), [(.32, .25, .15)] * len(C), 'moellon')
    tas_de_charbon(c, -5.75, -.55, 1.0, 3)
    buche(c, (-5.6, 1.55, 0), 2.1, 1.35, 0)


def atelier_2(c, n, etat=None):
    """L'atelier : le vieux mur sert de dos, on a remonté le reste en pierre claire. Devant, tout est ouvert."""
    L, l, H, R = 8.2, 6.4, 3.0, 2.65
    y0, y1 = -2.75, 3.65
    cy = (y0 + y1) / 2
    # le mur du fond : moussu en bas, clair en haut. On lit encore le contour de la ruine.
    neuf = lambda s, z: not bool(VIEUX(np.array(L - s), np.array(z)))
    c.mur((L / 2, y1 - .25), (-L / 2, y1 - .25), 0, perce(droit(H), (1.1, 1.9, 1.2, 2.1)), H, .5, neuf=neuf)
    quatre_murs(c, L, l, H, R, 'x', .5, centre=(0, cy), baies={'g': [(-1.0, -.2, 1.1, 2.0)], 'd': [(-1.2, .1, -1, 2.3)] if n < 3 else [(-.4, .9, -1, 2.2)]}, sauf=('av', 'ar'), neuf=lambda s, z: z > 1.5 + .4 * math.sin(s * 1.4 + 1))
    fenetre(c, (-L / 2, -.6, 1.55), -90, .74, .84, None)
    if n == 2:
        for x in (-L / 2 + .22, -1.75, 1.75, L / 2 - .22):                 # des poteaux de chêne sur des dés de pierre
            c.pave((x, y0 + .22, .10), (.50, .50, .42), 'taille')
            c.bois((x, y0 + .22, .28), (x, y0 + .22, H - .12), .25, .25, 'bois')
            for g in (-1, 1):
                if -L / 2 + .3 < x + g * .4 < L / 2 - .3:
                    c.bois((x + g * .05, y0 + .22, H - .95), (x + g * .80, y0 + .22, H - .22), .14, .15, 'bois')
    else:
        # les poteaux sont devenus des piles, et deux grands arcs tiennent la façade
        cx = [-2.02, 2.02]
        p0, p1 = (-L / 2, y0 + .28), (L / 2, y0 + .28)
        c.mur(p0, p1, 0, perce(droit(H), *[(x + L / 2 - 1.55, x + L / 2 + 1.55, -1, 1.42, 1.02) for x in cx]), H, .56, neuf=lambda s, z: False)
        for x in cx:
            c.arc(p0, p1, 0, x + L / 2, 3.10, 1.42, 1.02, .56, n=13, haut=.36)
    c.bois((-L / 2 - .3, y0 + .22, H + .02), (L / 2 + .3, y0 + .22, H + .02), .26, .30, 'bois')
    for x in (-L / 2 + .55, -1.75, 1.75, L / 2 - .55):
        c.ferme(x, l - .3, H + .10, R - .15, 'bois', .19, y0=cy)
    sans = lambda u, v: (np.abs(u - (L / 2 + .4)) < .68) & (np.abs(v - .2) < 0)
    k = {}
    if etat:
        tr = tache(5.35, 1.55, 1.55, 1.15, 11)
        k = dict(trou_av=tr) if etat == 'abime' else dict(neuf_av=tache(5.35, 1.55, 1.68, 1.28, 11))
    C0 = Chantier(c.M, c.A, 7)
    ang, lo = C0.deux_pans(L, l, H + .10, R, .50, .40, part_neuf=.06 if n == 2 else .16, **k)
    C0.poser_en((0, cy, 0))
    # le sol de pierre, le râtelier, l'établi
    outils(c, -2.6, y1 - .62, 2.35, 1.7)
    outils(c, 2.55, y1 - .62, 2.35, 1.9)
    c.bois((1.75, y1 - .95, .86), (3.65, y1 - .95, .86), .62, .10, 'bois-clair')
    for x in (1.95, 3.45):
        c.bois((x, y1 - 1.15, 0), (x, y1 - 1.15, .82), .12, .12)
        c.bois((x, y1 - .75, 0), (x, y1 - .75, .82), .12, .12)
    c.caisse((2.3, y1 - .95, .92), (.45, .3, .16), 8, plein=(16, (.05, .09), 'fer'))
    lampe((2.4, -.2, 2.5), 95 * c.M['nuit'], (1, .55, .24), .2, 'atelier')
    lampe((-2.4, -.2, 2.5), 80 * c.M['nuit'], (1, .55, .24), .2, 'atelier')
    c.lanterne((1.75 if n == 2 else 0, y0 - .18, 2.55), 16, 1.0)
    c.tube([(1.75 if n == 2 else 0, y0 + .10, 2.60), (1.75 if n == 2 else 0, y0 - .18, 2.60), (1.75 if n == 2 else 0, y0 - .18, 2.55)], .012)
    enseigne(c, (-L / 2 + .22, y0 + .05, 2.62) if n == 2 else (-L / 2 + .3, y0, 2.75), 0 if n == 2 else -20, 1.0, 'enclume')
    return dict(L=L, l=l, H=H, R=R, y0=y0, y1=y1, cy=cy, ang=ang, lo=lo)


def meule(c, x, y, rot=0):
    """La meule à eau, sur son bâti."""
    R = rotation(rot)
    T = lambda a, b, d: V3(x, y, 0) + R @ V3(a, b, d)
    ax = R @ V3(0, 1, 0)
    A3 = np.stack([R @ V3(1, 0, 0), V3(0, 0, 1), ax], 1)
    c.tour([(-.065, 0), (-.065, .40), (-.05, .42), (.05, .42), (.065, .40), (.065, 0)], T(0, 0, .72), 'taille', 40, A3)
    c.tube([T(0, -.42, .72), T(0, .34, .72)], .022)
    c.tube([T(0, -.42, .72), T(.20, -.42, .60), T(.20, -.54, .60)], .016)
    for g in (-1, 1):
        for a in (-.42, .42):
            c.bois(T(a, g * .20, 0), T(a * .28, g * .20, .80), .08, .08)
        c.bois(T(-.44, g * .20, .34), T(.44, g * .20, .34), .07, .09)
    c.bois(T(-.42, 0, .30), T(.42, 0, .30), .28, .05, 'bois-clair')


def roue_et_martinet(c):
    """À droite, l'eau du ruisseau : l'auge arrive par la droite, la roue tourne face à nous, et le martinet qu'elle soulève frappe sous le grand arc."""
    M = c.M
    x0, x1, y0, y1, H = 4.1, 8.0, -1.35, 3.3, 2.75
    c.mur((x0, y0 + .25), (x1, y0 + .25), 0, perce(droit(H), (2.95, 3.5, 1.2, 1.95)), H, .5)
    c.mur((x1 - .25, y0), (x1 - .25, y1), 0, droit(H), H, .5)
    c.mur((x1, y1 - .25), (x0, y1 - .25), 0, droit(H), H, .5)
    fenetre(c, (x0 + 3.225, y0, 1.575), 0, .49, .69, None, force=12)
    a = math.radians(24)
    za = H + (x1 - x0 + .1) * math.tan(a)
    c.pan((x0 - .02, y1 + .35, za), (0, -1, 0), (math.cos(a), 0, -math.sin(a)), y1 - y0 + .80, (x1 - x0 + .50) / math.cos(a), m='ardoise-b', m2='ardoise-b', lb=.20, pureau=.20, ep=.016)
    for y, g in ((y0, -1), (y1, 1)):
        c.bois((x0, y + g * .36, za - .03), (x1 + .45, y + g * .36, H - .45 * math.tan(a) - .01), .05, .22, 'bois')
        for i in range(13):
            xx = x0 + .15 + i * .30
            c.bois((xx, y + g * -.02, H - .1), (xx, y + g * -.02, za - (xx - x0) * math.tan(a) - .08), .285, .035, 'bois-gris', V3(0, 1, 0))
        c.bois((x0, y + g * .03, H + .02), (x1, y + g * .03, H + .02), .12, .16)
    c.cheminee(6.6, 2.35, H + .3, 6.35, .88, .74)
    # le martinet, sous l'arc de droite : la poutre qui sort du mur, la tête de fer, son enclume
    X, Y = 2.25, -1.25
    c.bois((x0 + .3, Y + .1, 1.12), (X - .12, Y, .98), .22, .24, 'bois')
    c.bois((X, Y, .74), (X, Y, 1.32), .28, .26, 'fer', V3(1, 0, 0), .1, 9, .001)
    for q in (.35, .55, 1.0):
        c.bride((X + q, Y + .02, .98 + q * .07), (1, .06, .07), .24, .26)
    c.pave((X, Y, .30), (.62, .60, .70), 'taille')
    c.bois((X - .14, Y, .68), (X + .14, Y, .68), .24, .11, 'fer', None, .1, 9, .001)
    for g in (-1, 1):
        c.bois((3.25, Y + g * .30, 0), (3.25, Y + g * .30, 1.75), .17, .17)
    c.bois((3.25, Y - .42, 1.70), (3.25, Y + .42, 1.70), .17, .18)
    # la roue, contre la façade de l'aile, dans son bassin de pierre
    R, larg, xr, yr = 1.72, .74, 6.0, y0 - .62
    zr = R + .16
    e = groupe(roue_a_aubes, M, R, larg, 16, loc=(xr, yr, zr), rot=90)
    c.pave((xr, yr - .78, .72), (.62, .40, 1.62), 'taille')
    c.pave((xr, yr - .78, 1.58), (.50, .44, .16), 'taille')
    for g in (-1, 1):
        c.mur((3.98, yr + g * .55 - (.0 if g < 0 else 0)), (8.9, yr + g * .55), 0, droit(.44), .44, .26, 'moellon')
    c.mur((4.1, yr + .5), (4.1, yr - .5), 0, droit(.44), .44, .26, 'moellon')
    grid('bassin', np.array([[(xx, y, .27 + .010 * math.sin(7 * y + 4 * xx) - .02 * (xx > 8.7)) for y in np.linspace(yr - .5, yr + .5, 9)] for xx in np.linspace(4.1, 9.6, 60)]), bpy.data.materials['ruisseau'])
    # l'auge de bois qui vient du ruisseau
    from monde import h, SITES
    h_, xa = zr + R + .14, xr + .10
    LA = 18.5                                                              # elle part du coteau, assez haut pour que l'eau descende toute seule
    px = lambda q: (yr + .5 * q / 7.6, h_ + .2 * q / 7.6)
    ro = math.radians(SITES['forge'][2])
    sol_ = lambda x, y: float(h(SITES['forge'][0] + x * math.cos(ro) - y * math.sin(ro), SITES['forge'][1] + x * math.sin(ro) + y * math.cos(ro))) - SITES['forge'][4]
    for i in range(5):
        q0, q1 = LA * i / 5, LA * (i + 1) / 5
        (ya, za_), (yb, zb_) = px(q0), px(q1)
        for g in (-1, 1):
            c.bois((xa + q0, ya + g * .30, za_ + .10), (xa + q1 + .1, yb + g * .30, zb_ + .10), .05, .27, 'bois-clair')
        c.bois((xa + q0, ya, za_), (xa + q1 + .1, yb, zb_), .60, .05, 'bois-clair')
    for q in np.arange(2.55, LA - 1, 2.35):
        yy, zz = px(q)
        zs = sol_(xa + q, yy)
        for g in (-1, 1):
            c.bois((xa + q, yy + g * (.36 + .04 * max(0, zz - zs)), min(zs, zz - .3) - .4), (xa + q, yy + g * .36, zz + .2), .13, .13)
        c.bois((xa + q, yy - .5, zz - .08), (xa + q, yy + .5, zz - .08), .13, .14)
        if zz - zs > 1.6:
            c.bois((xa + q, yy - .46, zs + .5), (xa + q, yy + .40, zz - .4), .08, .09)
    yy, zz = px(LA)                                                        # la prise d'eau : quelques grosses pierres
    gravats(c, (xa + LA + .3, yy, sol_(xa + LA + .3, yy)), 22, .55, (.25, .55), graine=9)
    vo = mat('gj-chute', (.80, .84, .86), .30, var=.05)
    vo.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .60
    grid('chute', np.array([[(xa + .02 - .50 * t - .42 * t * t + .02 * math.sin(9 * k + 5 * t), yr + k * .27, h_ + .13 - .05 * t - .95 * t * t) for k in np.linspace(-1, 1, 18)] for t in np.linspace(0, 1, 26)]), vo)
    grid('auge', np.array([[(xx, yr + k * .28 + .5 * (xx - xa) / 7.6, h_ + .14 + (xx - xa) * .026 + .007 * math.sin(5 * xx + 3 * k)) for k in np.linspace(-1, 1, 8)] for xx in np.linspace(xa, xa + LA, 150)]), vo)


def lanterneau(c, a):
    """Sur le faîte, une petite lucarne à claire-voie laisse sortir la fumée et la lueur."""
    x, y, z = -2.3, a['cy'], a['H'] + a['R'] + .10
    L, l = 1.9, 1.05
    for g in (-1, 1):
        c.bois((x - L / 2, y + g * l / 2, z - .52), (x + L / 2, y + g * l / 2, z - .52), .10, .16)
        c.bois((x - L / 2, y + g * l / 2, z + .42), (x + L / 2, y + g * l / 2, z + .42), .11, .12)
        for q in np.linspace(-L / 2 + .05, L / 2 - .05, 4):
            c.bois((x + q, y + g * l / 2, z - .55), (x + q, y + g * l / 2, z + .42), .10, .10)
        for k in range(5):
            zz = z - .36 + k * .155
            c.bois((x - L / 2, y + g * (l / 2 + .0), zz), (x + L / 2, y + g * (l / 2 + .0), zz), .13, .022, 'bois-clair', V3(0, g * .55, .83))
        c.planches((x + g * L / 2, y - l / 2, z - .5), (x + g * L / 2, y + l / 2, z - .5), (0, 0, 1), .95, 'bois-clair', .03, .16)
    boite((x, y, z), (L - .1, l - .35, .8), c.M['dedans'], biseau=0)
    d = Chantier(c.M, c.A, 9)
    d.deux_pans(L, l, z + .46, .52, .24, .18, chevrons=0, pureau=.15, lb=.13, part_neuf=.35)
    d.poser_en((x, y, 0))


def forge(M, A, n, etat=None):
    c = Chantier(M, A, 200)
    M.setdefault('eau-bac', mat('gj-eau-bac', (.012, .020, .020), .04))
    M.setdefault('ardoise-b', matiere_bois('gj-ardoise-b', (.050, .056, .064), (.135, .142, .150), 0, (.55, 1.5), .4, mousse=.7, rug=.62))
    ht = foyer(c, n, etat)
    cour(c, n)
    if n == 1:
        c.mur((-4.1, 2.45), (4.1, 2.45), 0, VIEUX, 3.6, .6, neuf=None)
        c.mur((-3.85, 2.45), (-3.85, -.4), 0, lambda s, z: z < np.interp(s, [0, .9, 1.7, 2.9], [1.5, 1.1, .65, .2]) + .1 * np.sin(s * 6), 1.7, .55)
        gravats(c, (3.9, 1.7, 0), 26, .75, graine=1)
        gravats(c, (-3.9, -.6, 0), 12, .5, graine=2)
        appentis_1(c)
        tas_de_charbon(c, 2.75, .55, .82, 3)
        buche(c, (-3.05, .55, 0), 1.0, .72, 90)
        c.bois((1.2, 1.55, .80), (2.35, 1.55, .80), .50, .09, 'bois-clair')
        for x in (1.35, 2.2):
            c.bois((x, 1.55, 0), (x, 1.55, .76), .30, .09, 'bois', V3(1, 0, 0))
        outils(c, 1.95, 2.10, 1.95, 1.5)
        roue_charrette(c, (3.62, -1.75, .60), V3(-.55, -1, .32), .60)
        roue_charrette(c, (-2.72, -2.55, .50), V3(.25, -1, .42), .52)
        c.caisse((1.75, -1.55, 0), (.62, .42, .30), 24, plein=(26, (.06, .15), 'fer'))
        c.lanterne((-.35, -2.10, 2.02), 12, .9)
    else:
        a = atelier_2(c, n, etat)
        appentis_g(c)
        meule(c, 3.05, -.95, 14) if n == 2 else meule(c, -3.0, -1.0, 24)
        roue_charrette(c, (-3.55, -3.35, .62), V3(.12, -1, .30), .62)
        roue_charrette(c, (-3.05, -3.52, .56), V3(.02, -1, .34), .56)
        c.caisse((2.55 if n < 3 else .1, -3.3 if n < 3 else -3.5, 0), (.75, .5, .34), -12, plein=(34, (.07, .17), 'fer'))
        c.tonneau((3.6, -3.35 if n < 3 else -3.1, 0), .29, .78)
        if n == 3:
            roue_et_martinet(c)
            lanterneau(c, a)
            # ce qui part pour la porte du village : une grille, deux pentures géantes
            for i in range(6):
                c.tube([(-.95 + i * .19, -3.30, .02), (-.95 + i * .19, -2.86, 1.75)], .018)
            for z in (.35, 1.30):
                q = -3.30 + .44 * z / 1.75
                c.bois((-1.03, q - .02, z), (.08, q - .02, z), .02, .07, 'fer', V3(0, .16, 1), .05, 9, 0)
        if etat:
            abimer(c, a, etat, ht)
    f = {1: lambda x, y: float(np.exp(-((x + .2) / 1.7) ** 4 - ((y + .7) / 1.1) ** 4) * .85), 2: lambda x, y: float(np.exp(-((x) / 4.3) ** 6 - ((y + 1.2) / 3.1) ** 6)), 3: lambda x, y: float(np.exp(-((x + .4) / 6.6) ** 6 - ((y + 1.9) / 3.9) ** 6))}[n]
    from monde import pente
    pavage(c, f, -7, 7, -6, 2.0, h=pente('forge'))
    c.poser()


def abimer(c, a, etat, ht):
    """La cheminée s'est couchée sur le toit et l'a crevé. Réparée, elle est de deux couleurs, et une ferme porte ses éclisses."""
    r = np.random.default_rng(3)
    if etat == 'abime':
        c.cheminee(FX, FY + .02, 4.6, 5.55, .98, .92, coiffe=False)
        C = [(FX + r.uniform(-.40, .40), FY + r.uniform(-.40, .40), 5.62 + .12 * r.random()) for _ in range(9)]
        c.blocs(C, np.array([rotation(r.uniform(0, 360), r.uniform(-20, 20)) for _ in C]), r.uniform(.18, .34, (len(C), 3)), 'moellon')
        # les pierres de la souche : sur l'établi, au sol, et deux encore accrochées au bord du trou
        gravats(c, (1.7, -.6, 0), 46, .75, (.16, .38), graine=8)
        gravats(c, (1.9, -2.9, 0), 26, .85, (.14, .34), graine=9)
        c.bois((1.35, .9, 4.7), (2.35, -2.1, .12), .20, .22, 'bois', casse=1)
        c.bois((2.7, .3, 3.6), (1.2, -1.5, .30), .12, .13, 'bois', casse=1)
        for i in range(60):
            x, y = 1.7 + r.normal(0, 1.0), -2.4 + r.normal(0, 1.0)
            q = rotation(r.uniform(0, 360), r.uniform(-16, 16), r.uniform(-16, 16))
            p = V3(x, y, .04 + r.uniform(0, .08))
            c.bois(p - q[:, 0] * .19, p + q[:, 0] * .19, r.uniform(.10, .17), .020, 'bardeau', q[:, 2])
    else:
        # éclisses de bois neuf, colliers de fer, un tas de bardeaux qui reste
        x, H, R, l = 1.75, a['H'] + .10, a['R'] - .15, a['l'] - .3
        p, q = V3(x, a['cy'] - l / 2 + .05, H + .05), V3(x, a['cy'], H + R - .10)
        d = uni(q - p)
        m = p + (q - p) * .30
        for g in (-1, 1):
            c.bois(m - d * .75 + V3(g * .12, 0, 0), m + d * .75 + V3(g * .12, 0, 0), .06, .19, 'bois-neuf')
        for t in (-.55, 0, .55):
            c.bride(m + d * t, d, .32, .21, 'fer-neuf')
        c.bois((1.75, a['y0'] + .22, .28), (1.75, a['y0'] + .22, 2.88), .27, .27, 'bois-neuf')
        for j in range(5):
            for i in range(4):
                c.bois((3.0 + .0, -3.95 + i * .17, .03 + j * .035), (3.42, -3.95 + i * .17, .03 + j * .035), .15, .026, 'bardeau-neuf')


FUMEES = {1: [(FX, FY, 5.7)], 2: [(FX, FY, 8.0)], 3: [(FX, FY, 8.4), (6.6, 2.35, 6.8)]}


def sol(u, v, n):
    x0, x1 = {1: (-3.8, 3.9), 2: (-7.0, 4.6), 3: (-7.2, 8.6)}[n]
    d = np.hypot(np.clip(np.abs(u - (x0 + x1) / 2) - (x1 - x0) / 2, 0, None), np.clip(np.maximum(v - 3.4, {1: -3.4, 2: -4.8, 3: -5.6}[n] - v), 0, None))
    return np.exp(-(d / .75) ** 2)
