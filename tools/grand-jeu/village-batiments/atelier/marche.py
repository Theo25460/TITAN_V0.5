"""Le marché : d'abord deux étals sous leurs toiles, puis une halle, puis la grande halle vitrée, sa fontaine et sa balance.
usage : marche.py [0 1 2 3], puis node emballer.mjs marche
Repère : z négatif vers la caméra, x positif à gauche de l'écran. Rien n'est aplani, les pieds suivent le sol."""
from commun import *
from commun import _tube, _planche
PATINE[0] = 1; PAS[0] = 12; SITE = 'marche'; BORDS[0] = 0
HX, Z0, Z1, HE, HF, FX, FZ = 2.75, .40, 3.30, 2.42, 4.30, 1.20, 1.85               # la halle : poteaux, bord du toit, faîte
TX, TA, TB, TY, TF = 1.62, .98, 2.72, 3.55, 5.55                                   # le lanterneau du niveau 3 : demi-largeur, devant, derrière, bas, faîte
FTX, FTZ, BAX, BAZ = 3.95, -1.60, -4.25, -2.25                                     # la fontaine, la balance
BLEU, OCRE, ECRU = (.40, .54, .68), (.94, .70, .42), (1.16, 1.09, .94)
ARDOISE = (.72, .54, .40)
TROU = {1: (2.0, 1.95, -1.65, .62), 2: (1.55, 3.05, .75, 1.05), 3: (1.75, 2.95, .65, 1.05)}
Y = lambda x, z: float(W.lieu.hauteur(x, z))
PILES = [(x, z) for z in (Z0, Z1) for x in (-HX, 0, HX)]


def pave(m, g, k, n=34):
    """Le vieux pavage de la place, disjoint."""
    for i in range(9 if LOIN[0] else n):
        a, q = i * 2.4, math.sqrt((i + .5) / (9 if LOIN[0] else n)); x, z = 3.3 * q * math.cos(a), -.9 + 2.9 * q * math.sin(a); k(.1 * q); dalle(m, x, z, g.uniform(.26, .40) * (1.7 if LOIN[0] else 1), g, tuple(np.array(W.DALLE) * g.uniform(.80, 1.06)))


def pile(m, g, x, z, h, te=VIEILLE, l=.27, casse=0):
    """Une pile de pierre, son pied, ses rangs."""
    y0 = Y(x, z) - .2; n = max(1, round((h + .2) / (.62 if LOIN[0] else .30)))
    for i in range(n): q = l * (1.25 if i == 0 else 1); m.t = tuple(np.array(te) * g.uniform(.86, 1.08)); pierre(m, (x + (g.uniform(-.05, .05) if casse and i == n - 1 else 0), y0 + (h + .2) * (i + .5) / n, z), (q, (h + .2) / n / 2 * 1.04, q), g, 1, .07, .03, 'mur', rot([0, 1, 0], .06 * (i % 3 - 1)))


def ruine(m, g):
    """L'ancienne halle : six bouts de piles, le pavage, un comptoir écroulé, une toile déchirée à son piquet."""
    pave(m, g, lambda u: None)
    for i, ((x, z), h) in enumerate(zip(PILES, (.55, 1.05, .35, 1.5, .5, 1.75))): pile(m, g, x, z, h, casse=1)
    eboulis(m, (-1.4, .3), .6, 10, g, (.09, .20)); eboulis(m, (2.2, 2.6), .7, 12, g, (.09, .22)); m.t = (.70, .60, .50); planche(m, (-2.6, 1.45, 3.2), (-.6, .12, 2.2), .17, .17, g, casse=.1); planche(m, (-.4, .15, -.3), (2.6, .13, .1), .15, .15, g, casse=.1)
    m.t = (.82, .68, .52); [planche(m, (.9 + .02 * i, .42 - .1 * i, -1.9 + .24 * i), (2.7, .12, -1.7 + .24 * i), .22, .04, g, casse=.05) for i in range(3)]; planche(m, (1.0, -.1, -1.75), (.95, .55, -1.55), .09, .09, g)
    m.t = (.76, .64, .52); perche(m, (-2.5, -.2, -1.6), (-2.35, 1.9, -1.5), .05, g, 6); toile(m, g, [(-2.36, 1.85, -1.5), (-1.2, .55, -1.35)], [(-2.6, .75, -2.3), (-1.7, .06, -2.2)], (.52, .62, .74), (1.02, .96, .84), 4, .12)
    roue(m, (3.4, .35, -.9), .42, (.5, .55, 1), g, casse=2); m.t = (1, 1, 1)


def toile(m, g, haut, bas, a, b, n=8, creux=.10, feston=0., nb=5):
    """Une toile rayée. haut, bas : les deux bouts de chaque bord. Elle se creuse sous son poids ; feston : les languettes du bord."""
    if LOIN[0]: n, nb = max(4, n // 2), 1
    H, B = (np.array([np.linspace(p[0][i], p[1][i], n + 1) for i in range(3)]).T for p in (np.array(haut, float), np.array(bas, float)))
    P_ = lambda i, j: H[i] * (1 - j / nb) + B[i] * (j / nb) - np.array([0, creux * math.sin(math.pi * j / nb) * (.55 + .45 * math.sin(math.pi * i / n)) + (.02 * (i % 2) if not LOIN[0] else 0), 0])
    for i in range(n):
        m.t = tuple(np.array(a if i % 2 else b) * g.uniform(.95, 1.04)); V = [P_(i + d, j) for j in range(nb + 1) for d in (0, 1)]; F = [[2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2] for j in range(nb)]
        if feston and not LOIN[0]: V += [B[i] - [0, feston * .6, 0], B[i + 1] - [0, feston * .6, 0], (B[i] + B[i + 1]) / 2 - [0, feston * 1.25, 0]]; q = 2 * nb; F += [[q, q + 1, q + 3, q + 4, q + 2]]
        h_ = np.random.default_rng(i * 31 + int(abs(H[0][0]) * 100)); v0 = len(m.V); nappe(m, V, F, 'toile', [[(V[p][0] * .8, V[p][2] * .8 + V[p][1] * .4) for p in f] for f in F])
        for p in range(len(V)):                                                    # le soleil l'a passée en haut, la pluie l'a salie dans le creux et au bord
            j = min(1, (p // 2) / nb); s_ = .10 * math.sin(math.pi * j) + .20 * j ** 3 + .13 * max(0, bruit3((np.array(V[p]) * 1.9)[None], 3)[0]) + h_.uniform(0, .05); m.T[v0 + p] = tuple(np.array(m.T[v0 + p]) * (1 - s_ * np.array((.85, 1.0, 1.35))))


POMME, POIRE, CHOU, PRUNE, CITR, PAIN, OEUF = (.90, .64, .24), (.60, .70, .28), (.44, .62, .34), (.42, .32, .50), (1.05, .46, .14), (1.05, .72, .40), (1.20, 1.10, .94)


def cageot(m, g, x, y, z, l, p, te, r, n, a=.30):
    """Un cageot penché vers le client, plein à ras bord."""
    h_ = np.random.default_rng(int(abs(x) * 977)); R = np.asarray(rot([0, 1, 0], h_.uniform(-.13, .13))) @ np.asarray(rot([1, 0, 0], -a * h_.uniform(.8, 1.35))); z += h_.uniform(-.05, .04); q = lambda u, v, w: np.array([x, y, z]) + R @ np.array([u, v, w]); m.t = tuple(np.array((1.06, .84, .58)) * g.uniform(.86, 1.08))
    if LOIN[0]: m.t = te; nappe(m, [q(-l / 2, .12, -p / 2), q(l / 2, .12, -p / 2), q(l / 2, .12, p / 2), q(-l / 2, .12, p / 2)], [[3, 2, 1, 0]]); return
    for s in (-1, 1): _planche(m, q(-l / 2, .06, s * p / 2), q(l / 2, .06, s * p / 2), .13, .025, g, haut=R @ np.array([0, 0, 1.]), seg=1); _planche(m, q(s * l / 2, .06, -p / 2), q(s * l / 2, .06, p / 2), .13, .025, g, haut=(1, 0, 0), seg=1)
    m.t = tuple(np.array(te) * .55); nappe(m, [q(-l / 2, .07, -p / 2), q(l / 2, .07, -p / 2), q(l / 2, .07, p / 2), q(-l / 2, .07, p / 2)], [[3, 2, 1, 0]])
    for i in range(n):
        for j in range(max(1, round(n * p / l))): boulette(m, g, q((-.5 + (i + .5) / n) * (l - .05) + g.uniform(-.01, .01) + h_.uniform(-.55, .55) * r, .085 + r * (.35 + h_.uniform(0, .75)), h_.uniform(-.5, .5) * r + (-.5 + (j + .5) / max(1, round(n * p / l))) * (p - .05)), r, tuple(np.array(te) * g.uniform(.70, 1.16) * (1 + np.array((.30, -.06, -.12)) * h_.random() ** 2.5)))


def boulette(m, g, c, r, te, e=1.):
    """Un fruit : six faces suffisent, on n'en voit que le dessus."""
    m.t = te; x, y, z = c; k = 5; V = [(x, y + r * e, z)] + [(x + r * math.cos(i / k * 6.2832 + x * 9), y, z + r * math.sin(i / k * 6.2832 + x * 9)) for i in range(k)]; nappe(m, V, [[1 + (i + 1) % k, 1 + i, 0] for i in range(k)])


def etal(m, g, k, x, z, a, coul, quoi):
    """Un étal : quatre perches, une toile rayée, un plateau sur tréteaux ; la marchandise déborde devant la toile."""
    f0 = len(m.V); l = 2.15; n0 = lambda u, w: Y(x + u, z + w)
    k(.15); m.t = (.94, .76, .56)
    for s in (-1, 1): perche(m, (s * l / 2, n0(s * l / 2, .55) - .25, .55), (s * l / 2, 2.38, .55), .045, g, 5); perche(m, (s * l / 2, n0(s * l / 2, -.30) - .25, -.30), (s * l / 2, 1.98, -.30), .042, g, 5)
    k(.2); perche(m, (-l / 2 - .15, 2.36, .55), (l / 2 + .15, 2.36, .55), .036, g, 5); perche(m, (-l / 2 - .15, 1.96, -.32), (l / 2 + .15, 1.96, -.32), .034, g, 5)
    k(.3); [planche(m, (-l / 2 + .02, .80, w), (l / 2 - .02, .80, w), .27, .045, g) for w in (-.82, -.54, -.26, .02)]
    for s in (-1, 1):
        for w in (-.80, -.05): k(.25); planche(m, (s * (l / 2 - .2), n0(0, w) - .1, w - .08), (s * (l / 2 - .2), .78, w + .06), .07, .07, g, haut=(1, 0, 0))
    k(.35); m.t = tuple(np.array(coul) * .92); nappe(m, [(-l / 2, .80, -.965), (l / 2, .80, -.965), (l / 2, .30, -.99), (-l / 2, .30, -.99)], [[0, 1, 2, 3]], 'toile')       # la nappe qui pend devant
    k(.5); toile(m, g, [(-l / 2 - .18, 2.42, .68), (l / 2 + .18, 2.42, .68)], [(-l / 2 - .18, 1.93, -.46), (l / 2 + .18, 1.93, -.46)], coul, ECRU, 9, .09, .13)
    k(.75)
    if quoi == 'fruits':
        for i, (te, r, n) in enumerate(((POMME, .055, 5), (CHOU, .095, 3), (POIRE, .050, 5), (PRUNE, .046, 5))): k(.72 + .05 * i); cageot(m, g, -l / 2 + .28 + i * .53, .86, -.70, .48, .46, te, r, n)
        for i, (u, r) in enumerate(((-.95, .20), (-.55, .16), (.9, .18))): k(.9); y = n0(u, -1.2); courge(m, g, u, y, -1.22 + .05 * i, r)
    else:
        for i, te in enumerate(((.34, .54, .60), (.86, .66, .34), (.56, .44, .66), (.50, .66, .42), (1.05, .98, .84))): k(.72 + .03 * i); m.t = te; u = -l / 2 + .20 + i * .20; d_ = (.05, -.07, .02, .09, -.04)[i]; _tube(m, [(u + d_ * .6, .93 + .03 * (i % 2), -.92 - abs(d_)), (u - d_ * .5, .93, -.38 + d_)], [.088, .088], 5 if LOIN[0] else 8, 'toile', g)
        for i, (u, r, h, te) in enumerate(((.18, .10, .26, (.86, .50, .32)), (.42, .13, .20, (.62, .66, .60)), (.70, .10, .32, (.92, .64, .40)), (.92, .08, .18, (.50, .60, .70)))): k(.88); m.t = te; q = 5 if LOIN[0] else 9; _tube(m, [(u, .82, -.70), (u, .82 + h * .45, -.70), (u, .82 + h * .85, -.70), (u, .82 + h, -.70)], [r * .6, r, r * .6, r * .72], q, 'uni', g); m.t = (.14, .11, .10); LOIN[0] or nappe(m, [(u + r * .6 * math.cos(p / 7 * 6.2832), .822 + h, -.70 + r * .6 * math.sin(p / 7 * 6.2832)) for p in range(7)], [list(range(7))[::-1]])
        k(.92); y = n0(-.7, -1.25); m.t = (1.06, .82, .52); _tube(m, [(-.7, y - .02, -1.25), (-.7, y + .34, -1.25)], [.19, .26], 6 if LOIN[0] else 10, 'bois', g); m.t = ECRU; LOIN[0] or [boulette(m, g, (-.7 + .11 * math.cos(p * 2.1), y + .33, -1.25 + .11 * math.sin(p * 2.1)), .12, tuple(np.array(t)), .8) for p, t in enumerate(((.34, .54, .60), (1.05, .98, .84), (.86, .66, .34)))]
    ca, sa = math.cos(a), math.sin(a)
    for i in range(f0, len(m.V)): u, y, w = m.V[i]; m.V[i] = [x + u * ca + w * sa, y, z - u * sa + w * ca]


def courge(m, g, x, y, z, r):
    n = 6 if LOIN[0] else 10; V = [(x, y + r * 1.30, z)] + [(x + r * q * (1 - .10 * (i % 2)) * math.cos(i / n * 6.2832), y + r * h, z + r * q * (1 - .10 * (i % 2)) * math.sin(i / n * 6.2832)) for q, h in ((.62, 1.36), (1.0, .75), (.70, .05)) for i in range(n)]
    for j in range(3): m.t = tuple(np.array(CITR) * (.92 + .1 * j)); nappe(m, V, [[1 + (i + 1) % n, 1 + i, 0] for i in range(n)] if j == 0 else [[1 + (j - 1) * n + (i + 1) % n, 1 + j * n + (i + 1) % n, 1 + j * n + i, 1 + (j - 1) * n + i] for i in range(n)])
    m.t = (.44, .50, .26); LOIN[0] or _planche(m, (x, y + r * 1.26, z), (x + r * .25, y + r * 1.72, z), .04, .04, g, seg=1)


def fanion(m, g, k, x, z, h, te, a=.3):
    k(.4); m.t = (.90, .72, .52); perche(m, (x, Y(x, z) - .3, z), (x + .05, h, z), .05, g, 6); k(.6); m.t = te; X, d = x + .05, np.array([-math.cos(a), 0, math.sin(a)]); q = [np.array([X, h - .08, z]) + d * .95 * u + np.array([0, .05 * math.sin(u * 5), .06 * math.sin(u * 6)]) for u in (0, .33, .66, 1)]
    nappe(m, [*q, *[p - np.array([0, .46 * (1 - .75 * i / 3), 0]) for i, p in enumerate(q)]], [[i, i + 1, i + 5, i + 4] for i in range(3)], 'toile')


def niveau(m, g, n):
    E1, E2, E3 = (Etapes(m, k) for k in (1, 4, 7)); k1 = lambda u=0.: E1(1, u) if n == 1 else E1.deja()
    e2 = (lambda s: lambda u=0.: E2(s, u)) if n == 2 else (lambda s: lambda u=0.: E2.deja())
    m.o = 0.; m.t = (1, 1, 1); pave(m, g, lambda u: E1.deja()); m.o = 0.
    etal(m, g, k1, 1.95, -1.55, -.10, BLEU, 'fruits'); etal(m, g, k1, -1.95, -1.60, .12, OCRE, 'etoffes'); fanion(m, g, k1, 3.3, -.75, 3.3, OCRE)
    if n == 1:
        for (x, z), h in zip(PILES, (.55, 1.05, .35, 1.5, .5, 1.75)): m.o = 0.; pile(m, g, x, z, h, casse=1)
        k1(.3); tonneau(m, .1, Y(.1, 1.0), 1.0, g); tonneau(m, .75, Y(.75, 1.2), 1.2, g, .7, .26)
    else: deux(m, g, e2, n)
    if n > 2: trois(m, g, lambda s: lambda u=0.: E3(s, u))
    m.o = 0.; m.t = (1, 1, 1)


def deux(m, g, e, n):
    """1 : les piles remontées et les poteaux. 2 : la charpente. 3 : les bardeaux. 4 : les liens, les tonneaux, les sacs."""
    k = e(1)
    for i, (x, z) in enumerate(PILES): k(.1 * i); pile(m, g, x, z, .72, NEUVE, .30); k(.55 + .05 * i); m.t = tuple(np.array((.98, .76, .54)) * g.uniform(.9, 1.06)); planche(m, (x, .70, z), (x, HE + .06, z), .21, .21, g, haut=(1, 0, 0))
    k = e(2); m.t = (1.0, .80, .58)
    for z in (Z0, Z1): k(.1); planche(m, (-HX - .2, HE + .12, z), (HX + .2, HE + .12, z), .18, .20, g)
    for x in (-HX, 0, HX): k(.3); planche(m, (x, HE + .10, Z0 - .15), (x, HE + .10, Z1 + .15), .16, .18, g)
    c = [np.array(p, float) for p in ((HX + .42, HE - .02, Z0 - .48), (-HX - .42, HE - .02, Z0 - .48), (-HX - .42, HE - .02, Z1 + .45), (HX + .42, HE - .02, Z1 + .45))]; f = [np.array([s * FX, HF, FZ]) for s in (1, -1)]
    for a, b in ((c[0], f[0]), (c[1], f[1]), (c[2], f[1]), (c[3], f[0])): k(.5); planche(m, a - [0, .10, 0], b - [0, .10, 0], .13, .15, g)
    for t in () if LOIN[0] else (-.66, 0, .66): k(.65); planche(m, (HX * t * 1.15, HE - .06, Z0 - .40), (FX * t, HF - .10, FZ), .11, .12, g, haut=(1, 0, 0))
    k(.85); planche(m, f[0] - [0, .06, 0], f[1] - [0, .06, 0], .13, .16, g)
    o = lambda u: e(3)(.05 + .85 * u); bardeaux(m, c[0], c[1], f[1], f[0], 14, 8, g, ARDOISE, ordre=o); bardeaux(m, c[1], c[2], f[1], f[1] + [.001, 0, 0], 7, 7, g, ARDOISE, ordre=o); bardeaux(m, c[3], c[0], f[0], f[0] + [.001, 0, 0], 7, 7, g, ARDOISE, ordre=o); par = c[2], c[3]; m.t = tuple(np.array(ARDOISE) * .9); o(.6); nappe(m, [par[0], par[1], f[0], f[1]], [[0, 1, 2, 3]], 'bois', [[(0, 0), (0, 6), (3, 4), (3, 2)]])
    for a, b in ((c[0], f[0]), (c[1], f[1])): e(3)(.95); m.t = tuple(np.array(ARDOISE) * 1.25); planche(m, a + [0, .05, 0], b + [0, .06, 0], .17, .05, g)
    k = e(4); m.t = (1.0, .80, .58)
    for x in (-HX, 0, HX):
        for s in (-1, 1):
            if abs(x + s * .7) < HX and not LOIN[0]: k(.2); planche(m, (x, 1.75, Z0), (x + s * .62, HE + .08, Z0), .10, .10, g, haut=(0, 0, 1))
    k(.5); [tonneau(m, x, Y(x, z), z, g, h, r) for x, z, h, r in ((-.55, .95, .78, .29), (.08, 1.15, .78, .29), (-.2, .45, .62, .24))]; m.t = (1.12, 1.02, .82)
    for x, z, r in ((.95, .75, .26), (1.45, .95, .24), (1.2, .45, .22)): k(.7); LOIN[0] or pierre(m, (x, Y(x, z) + r * .9, z), (r, r * 1.05, r * .85), g, 1, .22, .04, 'toile', np.eye(3))


def trois(m, g, e):
    """1 : les piles de pierre jusqu'en haut. 2 : les bois du lanterneau. 3 : son bandeau de verre. 4 : son toit et sa flèche. 5 : la fontaine. 6 : la balance. 7 : les guirlandes."""
    for i, (x, z) in enumerate(PILES[:3] if LOIN[0] else PILES): e(1)(.12 * i); pile(m, g, x, z, HE - .02 - 0 * Y(x, z), NEUVE, .285)
    k = e(2); m.t = (1.10, .88, .64); X, A, B = TX, TA, TB; y1 = TY + .78
    for x, z in ((X, A), (-X, A), (-X, B), (X, B)): k(.1); planche(m, (x, TY - .75, z), (x, y1, z), .14, .14, g, haut=(1, 0, 0))
    for y in (TY, y1): k(.5); planche(m, (-X - .05, y, A), (X + .05, y, A), .13, .13, g); [planche(m, (s * X, y, A), (s * X, y, B), .13, .13, g) for s in (-1, 1)]
    k(.7); m.t = ARDOISE; nappe(m, [(-X, TY - .8, A + .02), (X, TY - .8, A + .02), (X, TY, A + .02), (-X, TY, A + .02)], [[0, 1, 2, 3]], 'bois'); [nappe(m, [(s * X, TY - 1.0, A), (s * X, TY - 1.0, B), (s * X, TY, B), (s * X, TY, A)], [[0, 1, 2, 3]], 'bois') for s in (-1, 1)]
    k = e(3); nb = 4 if LOIN[0] else 8; V = ((1.28, .98, .46), (1.16, 1.06, .74), (.62, .82, .90), (1.30, 1.16, .66))
    v0 = len(m.V)
    for i in range(nb): u = -X + .1 + (2 * X - .2) * i / nb; w = (2 * X - .2) / nb; k(.1 * i); m.t = tuple(np.array(V[(i * 3) % 4]) * g.uniform(.94, 1.05)); nappe(m, [(u + .03, TY + .09, A - .03), (u + w - .03, TY + .09, A - .03), (u + w - .03, y1 - .09, A - .03), (u + .03, y1 - .09, A - .03)], [[0, 1, 2, 3]]); m.t = (1.10, .88, .64); LOIN[0] or planche(m, (u, TY, A - .02), (u, y1, A - .02), .075, .09, g, haut=(0, 0, 1))
    for s in (-1, 1):
        for i in range(2 if LOIN[0] else 3): w = (B - A - .2) / (2 if LOIN[0] else 3); u = A + .1 + w * i; k(.8); m.t = tuple(np.array(V[(i + s) % 4])); nappe(m, [(s * (X + .03), TY + .09, u + .03), (s * (X + .03), TY + .09, u + w - .03), (s * (X + .03), y1 - .09, u + w - .03), (s * (X + .03), y1 - .09, u + .03)], [[0, 1, 2, 3]])
    m.franc = getattr(m, 'franc', {}); m.franc.update({v: .8 for v in range(v0, len(m.V)) if v not in m.franc})      # le verre ne prend pas l'ombre des bardeaux
    k = e(4); c = [np.array(p, float) for p in ((X + .34, y1 - .04, A - .36), (-X - .34, y1 - .04, A - .36), (-X - .34, y1 - .04, B + .34), (X + .34, y1 - .04, B + .34))]; f = [np.array([s * .55, TF, (A + B) / 2]) for s in (1, -1)]; o = lambda u: k(.05 + .6 * u)
    bardeaux(m, c[0], c[1], f[1], f[0], 10, 5, g, ARDOISE, ordre=o); bardeaux(m, c[1], c[2], f[1], f[1] + [.001, 0, 0], 5, 4, g, ARDOISE, ordre=o); bardeaux(m, c[3], c[0], f[0], f[0] + [.001, 0, 0], 5, 4, g, ARDOISE, ordre=o); k(.6); m.t = ARDOISE; nappe(m, [c[2], c[3], f[0], f[1]], [[0, 1, 2, 3]], 'bois', [[(0, 0), (0, 4), (2, 3), (2, 1)]])
    k(.8); m.t = (.90, .70, .34); [(_tube(m, [f[i] + [0, -.05, 0], f[i] + [0, .16, 0], f[i] + [0, .24, 0], f[i] + [0, .62, 0]], [.05, .10, .06, .012], 4 if LOIN[0] else 7, 'uni', g)) for i in (0, 1)]
    fontaine(m, g, e(5)); balance(m, g, e(6))
    # deux guirlandes de fanions, de la halle au mât et à la balance
    k = e(7); C = (BLEU, OCRE, ECRU, (.46, .68, .48))
    for p, q in (((HX + .3, HE + .05, Z0 - .5), (3.35, 3.12, -.75)), ((-HX - .3, HE + .05, Z0 - .5), (BAX, 2.42, BAZ))):
        p, q = np.array(p), np.array(q); at = lambda t: p + (q - p) * t - np.array([0, .30 * math.sin(math.pi * t), 0]); L = np.linalg.norm(q - p); N = max(2, round(L / .30)); m.t = (.80, .70, .52); k(.1); LOIN[0] or _tube(m, [at(t) for t in np.linspace(0, 1, 6)], .012, 3, 'uni', g, bouts=False)
        for i in range(N): a, b = at((i + .15) / N), at((i + .85) / N); k(.2 + .6 * i / N); m.t = C[i % 4]; nappe(m, [a, b, (a + b) / 2 - [0, .27, 0]], [[0, 1, 2]], 'toile')


def fontaine(m, g, k):
    """Un bassin à huit pans, une colonne, une coupe, deux filets d'eau."""
    x, z = FTX, FTZ; y = Y(x, z); n = 8; R = .86; C = lambda r, h, w=0.: [(x + r * math.cos((i + .5) / n * 6.2832), y + h, z + r * math.sin((i + .5) / n * 6.2832)) for i in range(n)]
    V = C(R, -.35) + C(R, .46) + C(R * 1.06, .46) + C(R * 1.06, .56) + C(R * .80, .56) + C(R * .80, .30); m.t = NEUVE
    for j in range(5): k(.05 + .08 * j); m.t = tuple(np.array(NEUVE) * (1.08 if j in (2, 3) else .96)); nappe(m, V, [[j * n + (i + 1) % n, j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n] for i in range(n)], 'mur' if j == 0 else 'roche', [[(i * .66 + .66, j * .3), (i * .66, j * .3), (i * .66, j * .3 + (.8 if j == 0 else .16)), (i * .66 + .66, j * .3 + (.8 if j == 0 else .16))] for i in range(n)])
    k(.6); m.t = (.42, .68, .78); nappe(m, C(R * .84, .47), [list(range(n))[::-1]]); k(.5); m.t = NEUVE; q = 6 if LOIN[0] else 10; _tube(m, [(x, y + h, z) for h in (.1, .5, .62, 1.18, 1.26)], [.20, .20, .13, .11, .17], q, 'roche', g); _tube(m, [(x, y + h, z) for h in (1.24, 1.32, 1.44)], [.12, .34, .42], q, 'roche', g, bouts=False)
    k(.7); m.t = (.50, .76, .84); nappe(m, [(x + .38 * math.cos(i / q * 6.2832), y + 1.41, z + .38 * math.sin(i / q * 6.2832)) for i in range(q)], [list(range(q))[::-1]]); k(.65); m.t = NEUVE; _tube(m, [(x, y + 1.40, z), (x, y + 1.62, z), (x, y + 1.80, z)], [.10, .14, .02], 5 if LOIN[0] else 8, 'roche', g)
    for a in (-2.2, -.9, .6): k(.9); m.t = (.80, .98, 1.05); d = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-d[2], 0, d[0]]) * .028; P_ = [np.array([x, y, z]) + d * r + [0, h, 0] for r, h in ((.40, 1.43), (.50, 1.36), (.56, 1.10), (.60, .48))]; nappe(m, [p + s * t for p in P_ for t in (-1, 1)], [[2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2] for i in range(3)])
    # deux seaux au bord
    k(.95); m.t = (1.04, .80, .56); LOIN[0] or _tube(m, [(x - 1.15, y - .02, z - .35), (x - 1.15, y + .28, z - .35)], [.115, .15], 9, 'bois', g)


def balance(m, g, k):
    """La balance du village : un mât, un fléau de deux mètres, deux plateaux pendus à leurs chaînes ; un sac d'un côté, des poids de l'autre."""
    x, z = BAX, BAZ; y = Y(x, z); h = y + 2.18; k(.05); m.t = NEUVE; [pierre(m, (x, y + .06 + .12 * i, z), (.46 - .12 * i, .075, .46 - .12 * i), g, 1, .05, .03, 'mur') for i in (0, 1)]; k(.2); m.t = (.98, .76, .52); planche(m, (x, y + .1, z), (x, h + .16, z), .15, .15, g, haut=(1, 0, 0)); d = np.array([math.cos(.35), 0, math.sin(.35)]); a, b = np.array([x, h - .04, z]) - d * 1.02, np.array([x, h + .04, z]) + d * 1.02
    k(.45); m.t = FER; planche(m, a, b, .07, .10, g, mat='uni'); m.t = (.90, .70, .34); _tube(m, [(x, h, z - .10), (x, h, z + .10)], [.10, .10], 8, 'uni', g); m.t = (.90, .70, .34); LOIN[0] or planche(m, (x, h, z), (x + .02, h + .42, z), .04, .03, g, mat='uni')
    for p, f in ((a, 0), (b, 1)):
        q = p - np.array([0, 1.28 + .08 * f, 0]); n = 7 if LOIN[0] else 12; k(.6); m.t = SOMBRE = (.42, .42, .46)
        for i in range(3): u = i * 2.0944 + .4; LOIN[0] or _tube(m, [p, q + [.32 * math.cos(u), .05, .32 * math.sin(u)]], .009, 3, 'uni', g, bouts=False)
        k(.7); m.t = (.94, .74, .38); C = [(q[0] + r * math.cos(i / n * 6.2832), q[1] + e_, q[2] + r * math.sin(i / n * 6.2832)) for r, e_ in ((.36, .06), (.24, 0)) for i in range(n)]; nappe(m, C, [[(i + 1) % n, i, n + i, n + (i + 1) % n] for i in range(n)] + [list(range(n, 2 * n))[::-1]])
        k(.9)
        if f: m.t = (1.10, 1.0, .80); pierre(m, q + [0, .22, 0], (.19, .23, .17), g, 1, .2, .03, 'toile', np.eye(3))
        else: m.t = FER; [_tube(m, [q + [u, .01, w], q + [u, r * 1.5, w]], [r, r * .85], 7, 'uni', g) for u, w, r in ((-.10, .05, .10), (.09, .08, .08), (.02, -.12, .065))]


# ---- les dégâts : l'étal de gauche est renversé, la toile de l'autre se déchire, la halle s'ouvre par son coin de gauche.
gauche = DG.boite(.55, 3.32, .28, 2.75, -2.8, -.65); bois_ = lambda c, mat: mat == 'bois'
toile_ = lambda a, b: lambda c, mat: mat == 'toile' and a < c[0] < b and 1.6 < c[1] < 2.6 and -2.7 < c[2] < -.6 and ((c[0] - (a + b) / 2) / (b - a) / .60) ** 2 + ((c[2] + 1.75) / .85) ** 2 < .35 + 1.0 * DG.bruit(np.round(np.array(c) * 4), 3)      # la bourrasque a mordu dans la toile, pas découpé une bande
DEGATS = {1: {1: [toile_(1.5, 2.45), toile_(-1.6, -1.1)], 2: [gauche, toile_(-2.4, -.6), lambda c, mat, t: mat == 'ecorce' and -1.2 < c[0] < -.7 and c[2] < -1.6, lambda c, mat, t: mat == 'ecorce' and -2.3 < c[0] < -1.6 and c[2] < -1.7 and c[1] > 1.8]}}
DEGATS[2] = {1: [(1.55, 3.15, .75, 1.0, ('bois',)), toile_(1.5, 2.45)], 2: DEGATS[1][2] + [DG.tuile(-1.0, 3.6, -.4, 1.9, 2.2, 4.5, 1.2), DG.tuile(1.2, 3.6, -.4, 4, 2.2, 4.5, 1.2), lambda c, mat, t: mat == 'bois' and t > 1.8 and c[0] > .5 and c[2] < 1.4 and 2.9 < c[1] < 4, lambda c, mat, t: mat == 'bois' and t > 5 and abs(c[2] - Z0) < .2 and 2.3 < c[1] < 2.8, DG.boite(2.3, 3.2, .75, 2.65, Z0 - .5, Z0 + .5), DG.boite(1.6, 2.7, 1.7, 2.6, Z0 - .2, Z0 + .2, ('bois',))]}
DEGATS[3] = {1: DEGATS[2][1] + [DG.boite(.2, 1.1, TY, TY + .9, TA - .2, TA + .1, ('uni',))], 2: DEGATS[2][2] + [DG.boite(-1.0, 2.2, TY + .05, TY + .85, TA - .3, TB + .2, ('uni', 'bois')), lambda c, mat, t: mat == 'bois' and t < 1.2 and c[1] > TY + .7 and (c[2] < (TA + TB) / 2 or c[0] > .5) and c[0] > -1.4, lambda c, mat: mat == 'uni' and abs(c[0] - .55) < .25 and c[1] > TF - .2, lambda c, mat, t: mat == 'bois' and c[0] > .1 and TY - 1.05 < c[1] < TY and c[2] < 2,
    lambda c, mat, t: c[0] > 3.0 and 1.9 < c[1] < 3.4 and c[2] > -.7 and mat in ('toile', 'uni') and t < 1.6, DG.boite(FTX - .6, FTX + .7, .85, 2.2, FTZ - .7, FTZ + .7), lambda c, mat, t: abs(c[0] - BAX) < 1.7 and abs(c[2] - BAZ) < 1.2 and c[1] > .55 and mat != 'bois']}
ECLATS = {1: [(1, (2.2, 1.9, -1.7), 0), (2, (1.95, .8, -2.2), 3), (2, (1.9, .95, -2.2), 14), (2, (3.0, 1.3, -1.0), 1), (2, (-1.0, 1.3, -2.0), 1)],
          2: [(1, (1.55, 3.1, .6), 9), (2, (.4, 3.1, .7), 12), (2, (2.6, 3.1, 1.2), 9), (2, (1.95, .8, -2.2), 3), (2, (1.9, .95, -2.2), 14)]}
ECLATS[3] = ECLATS[2][:3] + [(2, (.6, TY + 1.4, TA), 12), (2, (FTX, 1.3, FTZ), -4, .6)]; ECLATS[1] = ECLATS[1][1:]


def tombe(d, m, g, n):
    B_ = (1.0, .80, .58); fr = (POMME, POIRE, CHOU, PRUNE)
    def fruits(x, z, r, k):
        for i in range(k): a, q = g.uniform(0, 6.28), r * g.random() ** .7; X, Z = x + math.cos(a) * q, z + math.sin(a) * q; s = (.055, .05, .095, .046)[i % 4]; boulette(m, g, (X, Y(X, Z) + s * .3, Z), s, tuple(np.array(fr[i % 4]) * g.uniform(.8, 1.15)))
    pend = lambda x, y, z, l, te: (setattr(m, 't', tuple(np.array(te) * g.uniform(.8, 1))), nappe(m, [(x, y, z), (x + (L := g.uniform(.10, .34)), y + .01, z), (x + L * g.uniform(.6, 1.15), y - l * g.uniform(.3, .8), z - .05), (x + L * g.uniform(.15, .8), y - l, z - .02), (x + L * g.uniform(-.2, .25), y - l * g.uniform(.3, .7), z - .06)], [[4, 3, 2, 1, 0]], 'toile'))
    d.etat(3); [pend(x, 1.94, -1.98, l, c) for x, l, c in ((1.45, .7, ECRU), (1.72, .4, BLEU), (2.2, .85, ECRU))]
    if n == 1: [pend(x, 1.94, -2.02, l, c) for x, l, c in ((-1.62, .6, OCRE), (-1.3, .8, ECRU))]
    fruits(1.9, -2.9, .5, 6)
    # l'étal renversé : le plateau penche, la toile est retombée dessus, les fruits ont roulé
    d.etat(5); d.deplace(lambda c, mat, k: k == 2 and gauche(c, mat) and mat == 'bois' and .3 < c[1] < .95, (3.0, .8, -1.7), (0, 0, 1), .27, (0, -.05, -.05), aussi=lambda p: (p[0], max(p[1], Y(p[0], p[2]) + .04), p[2]), trous=.12)
    d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'toile' and c[0] > .5 and 1.6 < c[1] < 2.7, (0, 0, 0), (0, 1, 0), 0, (.1, 0, -.2), aussi=lambda p: (p[0], .28 + .20 * (p[0] - .7) + .35 * max(0, p[1] - 1.95) + .10 * math.sin(p[0] * 5) + .12 * math.sin(p[2] * 4 + p[0]), p[2]), trous=.12)
    fruits(1.5, -3.0, .95, 20); [poutre(m, g, (x, y0, z), (x + a, y1, z + b), .085, (.94, .76, .56), .25) for x, y0, z, a, y1, b in ((3.02, -.1, -1.0, .1, .9, -.1), (.86, -.1, -1.0, -.05, .55, 0), (.7, .1, -2.2, 1.5, .16, -.5), (-.95, -.1, -1.95, .1, .8, -.1), (-1.0, .1, -2.6, -1.3, .15, -.35))]; [pend(x, 2.36, -1.06, l, c) for x, l, c in ((-2.2, .7, OCRE), (-1.7, 1.0, ECRU), (-1.2, .6, OCRE))]
    if n == 1: return
    toit = lambda c, mat, k: k in (1, 2) and mat == 'bois' and c[1] > 2.3 and c[2] > -.5 and c[0] > -1.6
    d.etat(3); poutre(m, g, (1.9, HE + .1, Z0 - .2), (1.75, HE + .62, .3), .10, B_, .3); d.etat(5)
    d.deplace(lambda c, mat, k: toit(c, mat, k) and c[1] < 4.4, (0, 0, 0), (0, 1, 0), .05, (0, 0, -.25), aussi=lambda p: (p[0] * .97, Y(p[0], p[2]) + .10 + .34 * max(0, p[1] - 2.4) + .32 * max(0, math.sin(p[0] * 2.0 + p[2])), p[2]), dos=False, trous=.52)
    poutre(m, g, (-HX - .2, HE + .12, Z0), (.55, HE + .10, Z0), .19, B_, .6); poutre(m, g, (.75, 1.9, Z0 - .05), (3.0, .3, Z0 - .5), .19, B_, .5); poutre(m, g, (HX, .7, Z0), (HX - .05, 1.15 if n == 2 else .95, Z0), .21, B_, .5); poutre(m, g, (.9, HF - .3, 1.75), (1.5, HE + .9, 1.2), .13, B_, .5)
    if n == 2: return
    gravats(m, g, HX - .1, Z0 - .7, .6, 6, NEUVE, (.16, .28)); eclaboussure(m, g, .6, -.4, 1.1, 14, (.95, .90, .62)); gravats(m, g, FTX - .3, FTZ - .9, .5, 5, NEUVE, (.12, .24)); a = np.array((BAX, Y(BAX, BAZ), BAZ))
    d.deplace(lambda c, mat, k: k == 2 and mat == 'uni' and abs(c[0] - BAX) < 1.7 and abs(c[2] - BAZ) < 1.2, a + [0, 2.18, 0], (0, 0, 1), .16, (.15, -1.98, -.55), aussi=lambda p: (p[0], max(p[1], Y(p[0], p[2]) + .03), p[2]))
    poutre(m, g, (TX, TY + .1, TA), (TX - .1, TY + .6, TA), .13, B_, .3); poutre(m, g, (-TX, TY + .78, TA), (-.5, TY + .74, TA), .12, B_, .4)


if __name__ == '__main__':
    fabriquer('marche', SITE, [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3], lambda m, g, n: ruine(m, g) if n == 0 else niveau(m, g, n), trous(SITE, TROU), (DEGATS, tombe, ECLATS)); print('trou', trous(SITE, TROU), 'base', ou_base(SITE))
