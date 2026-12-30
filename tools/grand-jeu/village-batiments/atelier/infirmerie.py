"""L'infirmerie, dans ce qui reste de la vieille chapelle. L'arche ne bouge jamais : à chaque niveau, on la reconnaît.
usage : infirmerie.py [0 1 2 3], puis node emballer.mjs infirmerie
Repère de l'arche : z négatif vers la caméra, x positif à gauche de l'écran."""
from commun import *
from commun import _tube, _planche
PATINE[0] = 1; PAS[0] = 6; SITE = 'arche'; BORDS[0] = 0
NX, ZF, HE, HR = 2.12, 3.15, 2.90, 5.75                                             # la nef : demi-largeur, fond, bas et haut du toit
RX, RP, RL = 4.75, 1.62, 2.36                                                      # le toit du niveau 1, plus bas, qui reste sous le grand
GX0, GX1, GZ = 2.05, 4.95, -1.45                                                   # la galerie aux herbes
SX0, SX1, SZ0, SZ1, SM, SE, SR = -5.15, -2.55, -.75, 2.05, .62, 1.62, 2.62          # la serre : ses côtés, son muret, son bord, son faîte
BX, BZ, BL, BP, BH = 6.05, .55, .98, .92, 1.75                                     # les bains
TOILE, HERBE, VERT = (1.18, 1.10, .92), (.60, .90, .32), (.40, .62, .42)
TROU = {1: (1.25, 3.75, 1.5, .85), 2: (3.7, 2.45, -.7, .95), 3: (-3.35, 2.25, .1, .95)}
Y = lambda x, z: float(W.lieu.hauteur(x, z))


def arche(m, g, ruine_=0):
    """Celle du village, pierre pour pierre."""
    for s in (-1, 1): mur(m, (s * 1.55 - .45, 0), (s * 1.55 + .45, 0), .85, lambda t: 2.5, g, cel=(.30, .24), pierres=0)
    for i in range(7 if LOIN[0] else 13):
        a = math.pi * (i + .5) / (7 if LOIN[0] else 13); pierre(m, (math.cos(a) * 1.55, 2.5 + math.sin(a) * 1.75, 0), (.36, .37 if LOIN[0] else .21, .42), g, 1, .10, .05, 'mur', rot([0, 0, 1], a))
    # le dessus : une assise serrée de pierres plates, inégales, qui se touchent ; la ruine en a perdu deux
    r2, a = np.random.default_rng(8), .50
    while a < math.pi - .46 and not LOIN[0]:
        l, h = r2.uniform(.19, .31), r2.uniform(.10, .19); a += l / 2.02
        if not (ruine_ and (1.02 < a < 1.22 or 2.22 < a < 2.40)): pierre(m, (math.cos(a) * (1.90 + h * .82), 2.5 + math.sin(a) * (2.10 + h * .82), r2.uniform(-.05, .05)), (h, l * 1.04, r2.uniform(.30, .39)), g, 1, .16, .06, 'mur', rot([0, 0, 1], a + r2.uniform(-.05, .05)))
        a += l / 2.02


def vieux(m, g, h=1.):
    """Ce qui tient encore : le mur qui descend à gauche, deux bouts de nef."""
    m.t = (1, 1, 1); mur(m, (2.0, .05), (4.75, .28), .62, lambda t: max(.35, 1.9 - 1.5 * r_(t, .2, 2.4)) if h == 1. else h, g, cel=(.33, .22))
    if h == 1.: mur(m, (NX, .45), (NX, ZF), .46, lambda t: 1.5 - .9 * r_(t, .4, 2.4) + .12 * math.sin(t * 5), g, cel=(.36, .24)); mur(m, (-NX, ZF), (-NX, .45), .46, lambda t: .75 + .5 * r_(t, 1.2, 2.4) + .12 * math.sin(t * 4), g, cel=(.36, .24))


def touffe(m, x, z, h, te, g, n=5, y=None, r=.10):
    """Une touffe d'herbes : des lames qui s'écartent, la fleur au bout."""
    y = Y(x, z) if y is None else y
    if LOIN[0]: m.t = te; nappe(m, [(x - r * 1.4, y, z), (x + r * 1.4, y, z), (x, y + h * 1.05, z)], [[0, 1, 2]], 'uni'); return
    for i in range(n):
        a = i * 2.4 + x * 9; dx, dz = math.cos(a) * r, math.sin(a) * r; q = h * g.uniform(.75, 1.15); m.t = tuple(np.array((.50, .72, .30)) * g.uniform(.8, 1.2)); nappe(m, [(x + dx * .3 - .022, y - .02, z + dz * .3), (x + dx * .3 + .022, y - .02, z + dz * .3), (x + dx * 1.5, y + q, z + dz * 1.5)], [[0, 1, 2]], 'uni')
        m.t = tuple(np.array(te) * g.uniform(.85, 1.15)); X, Yy, Z = x + dx * 1.4, y + q * .86, z + dz * 1.4; s = .042; nappe(m, [(X - s, Yy, Z), (X, Yy - s * .4, Z - s), (X + s, Yy, Z), (X, Yy + s * 2.6, Z)], [[0, 1, 3], [1, 2, 3]], 'uni')


LAVANDE, SAUGE, SOUCI, REINE, MENTHE = (.62, .50, .92), (.62, .76, .54), (1.20, .80, .26), (1.18, 1.14, .96), (.38, .66, .34)


def cloche(m, g, x, y, z, s=1., penche=0.):
    m.t = (.86, .66, .34); R = rot([0, 0, 1], penche); q = 6 if LOIN[0] else 9; P_ = [np.array([x, y, z]) + R @ np.array([0, b * s, 0]) for b in ((0, .34) if LOIN[0] else (0, .06, .20, .32, .38))]; _tube(m, P_, [.21 * s, .10 * s] if LOIN[0] else [.215 * s, .175 * s, .125 * s, .105 * s, .04 * s], q, 'uni', g)


def lit(m, g, x, z, a=0., drap=(.92, 1.0, 1.10), y=None):
    """Une couche : un cadre, une paillasse, une couverture repliée."""
    y = Y(x, z) if y is None else y; R = rot([0, 1, 0], a); q = lambda u, v, w: np.array([x, y, z]) + R @ np.array([u, v, w])
    m.t = (.92, .74, .54); [planche(m, q(s * .33, .30, -.82), q(s * .33, .30, .82), .07, .10, g) for s in (-1, 1)]; [planche(m, q(-.36, .30, w), q(.36, .30, w), .07, .10, g) for w in (-.82, .82)]; LOIN[0] or [planche(m, q(s * .33, -.05, w), q(s * .33, .34, w), .07, .07, g) for s in (-1, 1) for w in (-.78, .78)]
    m.t = (1.15, 1.08, .90); planche(m, q(0, .36, -.80), q(0, .36, .80), .62, .12, g, mat='toile'); m.t = drap; planche(m, q(0, .40, -.78), q(0, .40, .28), .68, .13, g, mat='toile'); m.t = (1.3, 1.26, 1.12); LOIN[0] or pierre(m, q(0, .46, .62), (.22, .07, .13), g, 1, .1, .02, 'toile', R)


def ruine(m, g):
    """L'arche, trois bouts de murs, la cloche tombée dans l'herbe, des simples partout."""
    m.t = (1, 1, 1); arche(m, g, 1); vieux(m, g); eboulis(m, (-2.7, .4), .9, 14, g, (.1, .3), tas=.25); eboulis(m, (.3, 1.7), .9, 10, g, (.1, .24)); eboulis(m, (3.6, -.6), .55, 7, g, (.08, .18))
    cloche(m, g, .95, .17, -1.25, 1.35, 1.25); m.t = (.70, .58, .48); planche(m, (-.9, .06, -1.7), (1.3, .10, -2.3), .16, .14, g, casse=.1); planche(m, (-1.4, .1, .6), (-.6, 2.3, .35), .14, .13, g, haut=(0, 0, 1), casse=.1)
    for i, (x, z) in enumerate(((2.6, -1.4), (3.4, -1.9), (4.2, -1.3), (3.0, -2.5), (-1.7, -1.1), (-2.6, -1.0), (4.6, -2.2), (.2, -1.0))): touffe(m, x, z, .42, (LAVANDE, SAUGE, SOUCI, REINE)[i % 4], g)
    m.t = (1, 1, 1)


def niveau(m, g, n):
    E1, E2, E3 = (Etapes(m, k) for k in (1, 4, 7)); k1 = lambda u=0.: E1(1, u) if n == 1 else E1.deja()
    e2 = (lambda s: lambda u=0.: E2(s, u)) if n == 2 else (lambda s: lambda u=0.: E2.deja())
    m.o = 0.; m.t = (1, 1, 1); arche(m, g); m.o = 0.
    if n == 1: vieux(m, g); eboulis(m, (-2.75, .1), .5, 7, g, (.1, .22)); un(m, g, k1)
    else: deux(m, g, e2, n); demi_toit(m, g, lambda u=0.: E1.deja(), 1)
    if n > 2: trois(m, g, lambda s: lambda u=0.: E3(s, u))
    m.o = 0.; m.t = (1, 1, 1)


def demi_toit(m, g, k, cache=0):
    """La moitié gauche du premier toit : des planches, de l'arche au mur."""
    N = 4 if LOIN[0] else 9
    if cache and LOIN[0]: return
    for i in range(N): z = .30 + (ZF - .1) * (i + .5) / N; k(.35 + .4 * i / N); m.t = tuple(np.array([1.0, .84, .62]) * g.uniform(.82, 1.14)); lame(m, (2.42 - .1 * cache + g.uniform(-.08, .08) * (1 - cache), 2.28, z), (-.06, 4.32, z), (ZF - .1) / N - .012, .04, g)
    if not cache: k(.78); m.t = (.95, .76, .56); planche(m, (0, 4.30, .30), (0, 4.30, ZF + .25), .16, .16, g); [planche(m, (x, -.1, ZF), (x * .3, y, ZF), .13, .13, g, haut=(0, 0, 1)) for x, y in ((-1.7, 4.25), (1.7, 4.25))]


def un(m, g, k):
    """Un seul jour de chantier : la moitié d'un toit, une toile sur l'autre, trois couches, la cloche à une branche."""
    demi_toit(m, g, k)
    # la toile : du faîte à deux longs piquets, un creux au milieu
    na, nb = (2, 2) if LOIN[0] else (7, 6); V = []; U = []
    for j in range(nb + 1):
        v = j / nb
        for i in range(na + 1): u = i / na; x = -.02 - 3.55 * v; V.append((x, 4.36 - 2.42 * v - .34 * math.sin(math.pi * v) * (.6 + .4 * math.sin(math.pi * u)) - .10 * math.sin(math.pi * u) * v, .20 + (ZF + .05) * u)); U.append((u * 3, v * 3.6))
    w = na + 1; k(.8); q = [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(nb) for i in range(na)]; m.t = TOILE; nappe(m, V, q, 'toile', [[U[p] for p in f] for f in q])
    if not LOIN[0]: m.t = VERT; q = [f for f in q if f[0] % w in (1, na - 2)]; nappe(m, [(x, y + .012, z) for x, y, z in V], q, 'toile', [[U[p] for p in f] for f in q])
    for z in (.24, ZF + .2): k(.7); m.t = (.86, .70, .54); perche(m, (-3.62, -.25, z), (-3.55, 2.14, z), .05, g, 6); m.t = (.86, .74, .50); LOIN[0] or _tube(m, [(-3.56, 2.0, z), (-4.35, .1, z - .1)], .012, 3, 'uni', g, bouts=False)
    for x, z, d in ((-.95, 1.35, (.52, .74, .98)), (-2.05, 1.35, (.92, .70, .40)), (.35, 1.6, (.56, .80, .60))): k(.9); lit(m, g, x, z, 0., d)
    # la cloche, à une potence
    k(.6); m.t = (.86, .70, .54); perche(m, (4.35, -.2, -.75), (4.35, 2.35, -.75), .06, g, 6); perche(m, (4.45, 2.2, -.75), (3.35, 2.32, -.75), .045, g, 5); perche(m, (4.35, 1.6, -.75), (3.85, 2.24, -.75), .035, g, 5); cloche(m, g, 3.55, 1.82, -.75, 1.1)
    for i, (x, z) in enumerate(((2.6, -1.4), (3.2, -1.9), (2.8, -2.3), (4.6, -2.2), (-3.1, -.9), (3.7, -2.4))): k(.5); touffe(m, x, z, .42, (LAVANDE, SAUGE, SOUCI, REINE)[i % 4], g)


def fronton(m, z, ep, bas, w, te, k, n=16, g=None):
    """Un pignon de pierre au-dessus d'une ligne bas(x), entre les deux pans du toit. Devant, derrière et dessus."""
    n = 6 if LOIN[0] else n; X = np.linspace(-w, w, n + 1); haut = lambda x: HE + .06 + (HR - HE) * (1 - abs(x) / (NX + .12)); m.t = te
    for i in range(n):
        a, b = X[i], X[i + 1]; ya, yb, ha, hb = bas(a), bas(b), haut(a), haut(b)
        if max(ha - ya, hb - yb) < .03: continue
        ha, hb = max(ha, ya), max(hb, yb); k(.35 + .5 * ((ha + hb) / 2 - 2.5) / 3.4); m.t = tuple(np.array(te) * g.uniform(.95, 1.04)); V = [(a, ya, z), (b, yb, z), (b, hb, z), (a, ha, z), (b, hb, z + ep), (a, ha, z + ep)]
        nappe(m, V, [[0, 3, 2, 1], [2, 4, 5, 3]], 'mur', [[(p[0], p[1]) for p in (V[0], V[3], V[2], V[1])], [(b, 0), (b, ep), (a, ep), (a, 0)]])


def deux(m, g, e, n):
    """1 : les murs et le pignon. 2 : la charpente et les bardeaux. 3 : la cloche, la porte, l'œil-de-bœuf. 4 : la galerie aux herbes et le jardin."""
    k = e(1)
    k(.1); m.t = NEUVE; f0 = len(m.F); mur(m, (NX - .02, .40), (NX - .02, ZF), .46, lambda t: HE, g, cel=(.55, .40), pierres=.15); mur(m, (-NX + .02, ZF), (-NX + .02, .40), .46, lambda t: HE, g, trous=((.9, 1.7, 1.1, 2.0),), cel=(.52, .36), pierres=.15); mur(m, (-NX, ZF), (NX, ZF), .46, lambda t: HE, g, cel=(2., 1.4), pierres=0)
    m.t = NEUVE; mur(m, (2.0, .05), (4.95, .28), .55, lambda t: 2.25, g, cel=(.55, .38), pierres=.12); par_blocs(m, f0, lambda u: k(.05 + .55 * u)) if n == 2 else None
    arc = lambda x: 2.5 + 2.02 * math.sqrt(max(0, 1 - (x / 1.93) ** 2)) - .10; fronton(m, -.30, .60, arc, NX + .10, NEUVE, k, 18, g)
    for s in (-1, 1):                                                            # la pierre plate qui coiffe les rampants
        for i in range(3 if LOIN[0] else 7): t = (i + .5) / (3 if LOIN[0] else 7); k(.80 + .15 * t); m.t = tuple(np.array((1.20, 1.16, 1.06)) * g.uniform(.88, 1.06)); x = s * (NX + .20) * (1 - t); pierre(m, (x, HE + .14 + (HR - HE) * t, 0), (.25 * (7 / 3 if LOIN[0] else 1), .075, .37), g, 1, .05, .03, 'roche', rot([0, 0, 1], -s * math.atan2(HR - HE, NX + .12)))
    # le remplissage de l'arche : pans de bois et chaux
    z = -.14; q = 6 if LOIN[0] else 11; k = e(3); k(.35); m.t = (1.30, 1.22, 1.02); A = [(1.14 * math.cos(math.pi * i / q), 2.45 + 1.42 * math.sin(math.pi * i / q)) for i in range(q + 1)]; nappe(m, [(x, y, z) for x, y in A], [list(range(q + 1))], 'uni'); [nappe(m, [(s * 1.14, b, z), (s * .5, b, z), (s * .5, b + .82, z), (s * 1.14, b + .82, z)][::s], [[0, 1, 2, 3]], 'uni') for s in (-1, 1) for b in (0, .82, 1.64)]
    m.t = (.78, .60, .44); [planche(m, a, b, .13, .10, g, haut=(0, 0, 1)) for a, b in (((-.62, -.05, z - .04), (-.62, 3.55, z - .04)), ((.62, -.05, z - .04), (.62, 3.55, z - .04)), ((-1.12, 2.42, z - .05), (1.12, 2.42, z - .05)), ((-1.1, 1.25, z - .04), (-.64, 1.25, z - .04)), ((.64, 1.25, z - .04), (1.1, 1.25, z - .04)))]
    k(.6); P = 1.05; a, b = (.62, .47, .32), (.17, .14, .12)                      # derrière la porte, une vraie pièce : le sol éclairé qui s'enfonce, les murs qui s'assombrissent, un lit au fond
    def pan(V, C): v0 = len(m.V); nappe(m, V, [[0, 1, 2, 3]]); m.franc = getattr(m, 'franc', {}); [(m.T.__setitem__(v0 + q, c), m.franc.__setitem__(v0 + q, .92)) for q, c in enumerate(C)]
    pan([(-.55, .02, z), (.55, .02, z), (.55, .02, z + P), (-.55, .02, z + P)], (a, a, (.30, .23, .17), (.30, .23, .17)))
    pan([(-.55, .02, z + P), (.55, .02, z + P), (.55, 2.42, z + P), (-.55, 2.42, z + P)], ((.33, .27, .21), (.33, .27, .21), b, b))
    if not LOIN[0]:
        for s in (-1, 1): pan([(s * .55, .02, z), (s * .55, .02, z + P), (s * .55, 2.42, z + P), (s * .55, 2.42, z)], ((.70, .60, .46), (.36, .30, .23), b, (.40, .34, .27)))
        pan([(-.50, .46, z + .55), (.30, .46, z + .55), (.30, .46, z + P - .02), (-.50, .46, z + P - .02)], ((1.0, .95, .84),) * 2 + ((.62, .60, .55),) * 2); pan([(-.50, .06, z + .55), (.30, .06, z + .55), (.30, .46, z + .55), (-.50, .46, z + .55)], ((.26, .38, .30),) * 2 + ((.42, .58, .44),) * 2)
    p = 3 if LOIN[0] else 6; o, d = np.array([.55, 0, z - .06]), np.array([-math.cos(.5), 0, -math.sin(.5)]); w = np.cross(d, [0, 1, 0])
    for i in range(p): m.t = tuple(np.array(VERT) * g.uniform(.84, 1.14)); u = 1.08 * (i + .5) / p; planche(m, o + d * u + [0, .04, 0], o + d * u + [0, 2.28, 0], 1.08 / p - .01, .05, g, haut=w)
    if not LOIN[0]: m.t = (.36, .37, .41); [planche(m, o + d * .02 + [0, y, 0] + w * -.035, o + d * .80 + [0, y, 0] + w * -.035, .06, .015, g, haut=w, mat='uni') for y in (.5, 1.85)]
    k(.8); q = 7 if LOIN[0] else 12; m.t = (.98, .80, .58); C = [(.36 * math.cos(i / q * 6.2832), 2.98 + .36 * math.sin(i / q * 6.2832), z - .06) for i in range(q)]; [_planche(m, C[i], C[(i + 1) % q], .07, .09, g, haut=(0, 0, 1), seg=1) for i in range(q)]
    for i in range(0 if LOIN[0] else 6): m.t = ((.40, .66, .92), (.92, .78, .36), (.46, .74, .56))[i % 3]; a, b = i / 6 * 6.2832, (i + 1) / 6 * 6.2832; nappe(m, [(0, 2.98, z - .07), (.34 * math.cos(a), 2.98 + .34 * math.sin(a), z - .07), (.34 * math.cos(b), 2.98 + .34 * math.sin(b), z - .07)], [[0, 1, 2]])
    # le mur à cloche, au-dessus du pignon
    k = e(3); y0 = HR - .28
    for s in (-1, 1): k(.05); m.t = NEUVE; bloc(m, (s * .42, y0 + .50, 0), (.26, 1.06, .50), g, 'mur')
    for i in range(3 if LOIN[0] else 5): a = math.pi * (i + .5) / (3 if LOIN[0] else 5); k(.2); m.t = tuple(np.array(NEUVE) * g.uniform(.88, 1.06)); pierre(m, (.42 * math.cos(a), y0 + 1.02 + .36 * math.sin(a), 0), (.15, .13 * (5 / 3 if LOIN[0] else 1), .26), g, 1, .10, .04, 'mur', rot([0, 0, 1], a))
    k(.5); cloche(m, g, 0, y0 + .52, -.02, 1.35); m.t = (.70, .54, .40); planche(m, (-.36, y0 + 1.03, 0), (.36, y0 + 1.03, 0), .09, .09, g)
    # la charpente et les bardeaux
    k = e(2); m.t = (.98, .78, .56)
    for z in (ZF * .5, ZF + .12) if not LOIN[0] else (): k(.1); [planche(m, (s * (NX + .22), HE - .12, z), (0, HR - .06, z), .12, .13, g, haut=(0, 0, 1)) for s in (-1, 1)]
    for s in (-1, 1): bardeaux(m, (s * (NX + .46), HE - .36, .30), (s * (NX + .46), HE - .36, ZF + .42), (0, HR + .03, ZF + .42), (0, HR + .03, .30), 10, 8, g, (.86, .84, .80), ordre=lambda u, s=s: k(.25 + .65 * u))
    k(.95); m.t = (.74, .62, .50); planche(m, (0, HR + .08, .28), (0, HR + .08, ZF + .45), .20, .07, g); m.t = (.98, .78, .56)
    galerie(m, g, e(4)); jardin(m, g, e(4))


def galerie(m, g, k):
    """Le long du vieux mur : trois poteaux, un petit toit, les herbes qui sèchent la tête en bas."""
    k(.05); m.t = (.90, .70, .50); [planche(m, (x, -.15, GZ), (x, 2.02, GZ), .13, .13, g, haut=(1, 0, 0)) for x in (GX0 + .28, 3.55, GX1 - .05)]; k(.12); planche(m, (GX0 + .08, 2.06, GZ), (GX1 + .12, 2.06, GZ), .13, .15, g); bardeaux(m, (GX0 - .02, 1.98, GZ - .30), (GX1 + .20, 1.98, GZ - .30), (GX1 + .20, 2.78, .20), (GX0 + .16, 2.78, .20), 9, 5, g, (1.06, .90, .68), ordre=lambda u: k(.2 + .3 * u))
    for i in range(5 if LOIN[0] else 9):
        x = GX0 + .52 + (GX1 - GX0 - .75) * i / (4 if LOIN[0] else 8); te = (LAVANDE, SAUGE, SOUCI, (.78, .62, .34), REINE)[i % 5]; k(.55 + .02 * i); y, z = 1.93, GZ - .13; l = g.uniform(.34, .46); m.t = tuple(np.array(te) * .92); q = 4 if LOIN[0] else 6
        c = lambda r, h, w=0.: [(x + r * g.uniform(.85, 1.15) * math.cos(a / q * 6.2832), y - h - w * (a % 2), z + r * math.sin(a / q * 6.2832)) for a in range(q)]; V = c(.055, -.07) + c(.026, .015) + c(.062, l * .45) + c(.115, l, .07)
        for j, te_ in enumerate(((.62, .60, .34), (.52, .60, .32), te)): m.t = tuple(np.array(te_) * g.uniform(.72, .92)); nappe(m, V, [[(j + (j > 0)) * 0 + j * q + (a + 1) % q, (j + 1) * q + (a + 1) % q, (j + 1) * q + a, j * q + a] for a in range(q)], 'uni')


def jardin(m, g, k):
    """Le jardin de simples : trois carrés bordés d'osier, un sentier de dalles."""
    for j, (x, z, l, p) in enumerate(((2.75, -2.65, 1.15, .95), (4.25, -2.75, 1.35, .95), (3.50, -3.95, 1.9, .85))):
        y = Y(x, z); k(.6 + .06 * j); m.t = (.62, .46, .34); c = [(x - l / 2, z - p / 2), (x + l / 2, z - p / 2), (x + l / 2, z + p / 2), (x - l / 2, z + p / 2)]; nappe(m, [(a, Y(a, b) + .205, b) for a, b in c], [[3, 2, 1, 0]], 'roche', [[(a * .8, b * .8) for a, b in c[::-1]]])
        m.t = (1.02, .78, .50); [_planche(m, (a[0], Y(*a) + .07, a[1]), (b[0], Y(*b) + .07, b[1]), .05, .26, g, seg=1) for a, b in zip(c, c[1:] + c[:1])]
        N = (4, 2) if LOIN[0] else (6 if l > 1.5 else 4, 3)
        for a in range(N[0]):
            for b in range(N[1]): k(.75 + .05 * j); touffe(m, x - l / 2 + l * (a + .5) / N[0], z - p / 2 + p * (b + .5) / N[1], (.40, .30, .36)[b % 3], ((LAVANDE, LAVANDE, SAUGE), (SOUCI, MENTHE, REINE), (MENTHE, REINE, LAVANDE))[j][b % 3], g, 4, Y(x, z) + .20, .10)
    for i in range(0 if LOIN[0] else 7): k(.9); dalle(m, 1.15 + .22 * math.sin(i * 1.9) - .10 * i, -.95 - .52 * i, g.uniform(.20, .28), g, tuple(np.array(W.DALLE) * g.uniform(.84, 1.02)))


def trois(m, g, e):
    """1 : le muret de la serre. 2 : ses bois blancs. 3 : ses carreaux. 4 : ce qui y pousse. 5 : les murs des bains. 6 : leur toit. 7 : la cuve, le tuyau de terre, la toile verte."""
    A, B = np.array([SX0, 0, 0]), np.array([SX1, 0, 0]); xm = (SX0 + SX1) / 2; f0 = len(m.F); m.t = NEUVE; e(1)(.1)
    mur(m, (SX1, SZ0), (SX0, SZ0), .26, lambda t: SM, g, trous=((.95, 1.65, -.5, 1.0),), cel=(.42, .30), pierres=0); mur(m, (SX0, SZ0), (SX0, SZ1), .26, lambda t: SM, g, cel=(.42, .30), pierres=0); mur(m, (SX1, SZ1), (SX1, SZ0), .26, lambda t: SM, g, cel=(.5, .30), pierres=0); par_blocs(m, f0, lambda u: e(1)(.1 + .8 * u))
    BL_ = (1.32, 1.26, 1.12); z0, z1 = SZ0 - .02, SZ1; nz = 3 if LOIN[0] else 6; Zs = np.linspace(z0, z1, nz + 1); k = e(2); b = lambda p, q, t=.055, h=(0, 0, 1): (setattr(m, 't', tuple(np.array(BL_) * g.uniform(.92, 1.04))), _planche(m, p, q, t, t, g, haut=h, seg=1))
    for i, z in enumerate(Zs if not LOIN[0] else (z0, z1)): k(.1 + .6 * i / nz); [b((s_, SM, z), (s_, SE, z)) for s_ in (SX0, SX1)]; [b((s_, SE, z), (xm, SR, z)) for s_ in (SX0, SX1)]
    for x, y in ((SX0, SE), (SX1, SE), (xm, SR), (SX0, SM + .02), (SX1, SM + .02)): k(.75); b((x, y, z0 - .03), (x, y, z1 + .03), .075, (0, 1, 0))
    if not LOIN[0]: [(k(.85), b((s_ + (xm - s_) * .5, (SE + SR) / 2, z0), (s_ + (xm - s_) * .5, (SE + SR) / 2, z1), .035, (0, 1, 0))) for s_ in (SX0, SX1)]
    for x in (xm - .37, xm + .37): k(.4); b((x, SM - .6, z0), (x, 1.92, z0))
    k(.5); b((SX0, SE, z0), (SX1, SE, z0)); b((xm - .37, 1.90, z0), (xm + .37, 1.90, z0))
    # des carreaux, chacun son reflet ; un sur cinq laisse voir le vert
    k = e(3); VR = ((.46, .66, .70), (.56, .76, .78), (.70, .88, .88), (.38, .58, .60), (.34, .56, .38)); nb = [0]
    def carreau(p, d=.034):
        P_ = np.array(p, float); c = P_.mean(0); p = [tuple(q + (c - q) * d / np.linalg.norm(c - q) * 1.4) for q in P_]
        i = nb[0]; nb[0] += 1; k(.05 + .02 * (i % 45)); m.t = tuple(np.array(VR[(i * 7 + i // 5) % 5]) * g.uniform(.92, 1.10)); nappe(m, p, [[0, 1, 2, 3][:len(p)]])
    for s_ in (SX0, SX1):
        for za, zb in zip(Zs[:-1], Zs[1:]):
            for ta, tb in ((0, 1),) if LOIN[0] else ((0, .5), (.5, 1)): carreau([(s_ + (xm - s_) * ta, SE + (SR - SE) * ta, za), (s_ + (xm - s_) * ta, SE + (SR - SE) * ta, zb), (s_ + (xm - s_) * tb, SE + (SR - SE) * tb, zb), (s_ + (xm - s_) * tb, SE + (SR - SE) * tb, za)])
            if s_ == SX0 or not LOIN[0]: carreau([(s_, SM, za), (s_, SM, zb), (s_, SE, zb), (s_, SE, za)])
    for a, b_ in ((SX0, xm - .37), (xm + .37, SX1)): c = (a + b_) / 2; [carreau([(p, SM, z0), (q, SM, z0), (q, SE, z0), (p, SE, z0)]) for p, q in (((a, b_),) if LOIN[0] else ((a, c), (c, b_)))]
    carreau([(SX0, SE, z0), (xm - .37, SE, z0), (xm - .37, 1.90, z0), (xm - .37, SE + (SR - SE) * .72, z0)]); carreau([(xm + .37, SE, z0), (SX1, SE, z0), (xm + .37, SE + (SR - SE) * .72, z0), (xm + .37, 1.90, z0)]); carreau([(xm - .37, 1.90, z0), (xm + .37, 1.90, z0), (xm + .10, SR - .06, z0), (xm - .10, SR - .06, z0)])
    k = e(4); k(.1); m.t = (.14, .20, .13); nappe(m, [(xm - .35, .02, z0 + .03), (xm + .35, .02, z0 + .03), (xm + .35, 1.88, z0 + .03), (xm - .35, 1.88, z0 + .03)], [[0, 1, 2, 3]])
    for i, (x, h) in enumerate(((xm - .22, 1.0), (xm + .16, .8), (xm - .02, 1.25))): k(.3); touffe(m, x, z0 - .02, h, (SOUCI, REINE, MENTHE)[i], g, 4, Y(x, z0), .11)
    for i, (x, z) in enumerate(((SX0 + .35, SZ0 - .45), (SX0 + .80, SZ0 - .50), (SX1 - .40, SZ0 - .45), (SX1 - .05, SZ0 - .62))): k(.6); y = Y(x, z); m.t = (.98, .54, .34); _tube(m, [(x, y - .02, z), (x, y + .26, z)], [.10, .145], 5 if LOIN[0] else 8, 'uni', g); touffe(m, x, z, .46, (LAVANDE, MENTHE, SOUCI, REINE)[i], g, 6, y + .22, .11)
    # les bains
    f0 = len(m.F); e(5)(.1); m.t = NEUVE; x0, x1, z0, z1 = BX - BL, BX + BL, BZ - BP, BZ + BP; mur(m, (x1, z0), (x0, z0), .34, lambda t: BH, g, trous=((.62, 1.32, -.5, 1.42),), cel=(.46, .34), pierres=.15); mur(m, (x0, z0), (x0, z1), .34, lambda t: BH, g, cel=(.46, .34), pierres=.15); mur(m, (x1, z1), (x1, z0), .34, lambda t: BH, g, cel=(.46, .34), pierres=.15); par_blocs(m, f0, lambda u: e(5)(.1 + .8 * u))
    e(5)(.9); m.t = (.10, .09, .10); nappe(m, [(BX - .36, .0, z0 + .10), (BX + .36, .0, z0 + .10), (BX + .36, 1.42, z0 + .10), (BX - .36, 1.42, z0 + .10)], [[0, 1, 2, 3]]); m.t = (.62, .78, .98); LOIN[0] or nappe(m, [(BX - .35, 1.42, z0 - .19), (BX + .35, 1.42, z0 - .19), (BX + .32, .35, z0 - .26), (BX + .10, .30, z0 - .20), (BX - .05, .55, z0 - .24), (BX - .34, .62, z0 - .20)], [[0, 1, 2, 3, 4, 5]], 'toile')
    T_ = np.array([BX, BH + 1.05, BZ]); c = [np.array([BX + a * (BL + .30), BH - .10, BZ + b_ * (BP + .30)]) for a, b_ in ((1, -1), (-1, -1), (-1, 1), (1, 1))]; t = lambda q: T_ + (q - T_) * .20
    for i in (0, 1, 3): a, b_ = c[i], c[(i + 1) % 4]; bardeaux(m, a, b_, t(b_), t(a), 6, 5, g, (.80, .84, .88), ordre=lambda u, i=i: e(6)(.1 + .7 * u))
    e(6)(.85); m.t = (.30, .24, .20); bloc(m, (BX, BH + .92, BZ), (.36, .30, .34), g); m.t = (.98, .78, .56); [planche(m, (BX + s * .19, BH + .75, BZ - .19), (BX + s * .19, BH + 1.18, BZ - .19), .05, .05, g, haut=(0, 0, 1)) for s in (-1, 1)]; m.t = (.88, .72, .54); [nappe(m, [(BX - .34, BH + 1.12, BZ + s * .34), (BX + .34, BH + 1.12, BZ + s * .34), (BX + .34, BH + 1.38, BZ), (BX - .34, BH + 1.38, BZ)], [[0, 1, 2, 3]], 'bois') for s in (-1, 1)]
    k = e(7); k(.1); x, z = BX - .55, BZ - 1.75; y = Y(x, z); q = 8 if LOIN[0] else 14; m.t = (1.0, .78, .54); _tube(m, [(x, y - .05, z), (x, y + .50, z)], [.44, .50], q, 'bois', g, bouts=False); m.t = (.44, .70, .78); nappe(m, [(x + .47 * math.cos(i / q * 6.2832), y + .43, z + .47 * math.sin(i / q * 6.2832)) for i in range(q)], [list(range(q))[::-1]]); m.t = (.40, .41, .45); LOIN[0] or [_tube(m, [(x, y + h, z), (x, y + h + .045, z)], [.475 + .02 * h * 4, .48 + .02 * h * 4], q, 'uni', g, bouts=False) for h in (.10, .36)]
    k(.4); m.t = (.86, .46, .30); LOIN[0] or _tube(m, [(BX - .55, .95, z0 - .1), (BX - .55, .92, z0 - .42), (BX - .55, .78, z0 - .50)], .055, 6, 'uni', g)
    k(.7); m.t = (.70, .54, .40); planche(m, (-.95, 3.02, -.40), (-1.75, 3.02, -.85), .06, .06, g); m.t = VERT; a, b_ = np.array([-1.0, 3.0, -.44]), np.array([-1.72, 3.0, -.84]); nappe(m, [a, b_, b_ - [0, 1.05, 0], (a + b_) / 2 - [0, 1.32, 0], a - [0, 1.05, 0]], [[0, 1, 2, 3, 4]], 'toile')
    c_ = (a + b_) / 2 + np.array([-.03, -.56, -.05]); d = (b_ - a) / np.linalg.norm(b_ - a); m.t = (1.35, 1.28, 1.05); LOIN[0] or [nappe(m, [c_ + [0, -.30, 0], c_ + d * s * .17 + [0, -.02, 0], c_ + [0, .30, 0], c_ + d * s * .02], [[0, 1, 2, 3]], 'uni') for s in (-1, 1)]       # une feuille


# ---- les dégâts : le toit de la nef, son mur de gauche, la galerie, puis la serre et les bains. L'arche, elle, ne bouge jamais : on la reconnaît encore.
ouv = lambda c, mat: mat in ('mur', 'roche') and abs(c[0] - NX) < .5 and c[2] > .45 and c[1] > .55 + 1.25 * abs(c[2] - 1.75) + .3 * DG.bruit(np.round(c * 2.3)) and c[1] < HE + .3
planc = lambda c, mat, t: mat == 'bois' and t > 2.4 and 2.9 < c[1] < 3.7 and .7 < c[0] < 1.6 and c[2] > .3
serre = lambda k: lambda c, mat, t: mat == 'uni' and SX0 - .1 < c[0] < SX1 + .1 and c[1] > SM and SZ0 - .1 < c[2] < SZ1 + .1 and DG.bruit(np.round(c * 5)) > k and t < 2
DEGATS = {1: {1: [lambda c, mat, t: planc(c, mat, t) and 1.0 < c[2] < 1.95, (-1.55, 3.0, .8, .62, ('toile',))], 2: [lambda c, mat, t: planc(c, mat, t) and c[2] > .75, lambda c, mat: mat == 'toile' and c[1] > .9, (3.1, 1.7, .1, .75, ('mur', 'roche')), (4.2, .95, .2, .45, ('mur', 'roche')), DG.boite(3.1, 4.6, 1.0, 2.7, -1, -.5), lambda c, mat, t: mat == 'ecorce' and c[0] < -3 and c[2] < 1 and c[1] > .5, lambda c, mat, t: mat == 'uni' and c[0] < -3.4 and c[2] < 1, (NX, 1.3, 1.0, .5, ('mur', 'roche'))]},
          2: {1: [(3.7, 2.45, -.85, .85, ('bois',)), (1.45, 4.2, 1.5, .85, ('bois',))],
              2: [DG.tuile(.05, 3, .2, 3.9, 2.3, 6.4, 1.2), DG.tuile(-1.5, .05, .2, 2.4, 2.3, 6.4, 1.2), planc, ouv, DG.boite(-.95, .95, HR - .32, HR + 1.7, -.6, .6), DG.boite(.62, 3, 3.55, 6, -.6, .5, ('mur', 'roche')), DG.boite(-.3, .7, 4.9, 6, -.6, .5, ('mur', 'roche')), DG.tuile(1.7, 5.3, -2.1, .2, 1.95, 3.1, 1.6), DG.boite(4.5, 5.2, .5, 2.0, GZ - .2, GZ + .2, ('bois',)),
                  lambda c, mat, t: mat == 'bois' and abs(c[0]) < .62 and .9 < c[1] < 1.4 and -1.2 < c[2] < -.15 and t > 2, lambda c, mat, t: mat == 'uni' and abs(c[0]) < .7 and .4 < c[1] < 2 and c[2] < -.24 and t < 1.2, lambda c, mat, t: mat == 'bois' and t > 3 and 4 < c[1] < 4.7 and c[0] > .5 and c[2] < 2]}}
DEGATS[3] = {1: DEGATS[2][1][:1] + [(-3.35, 2.25, .0, .75, ('uni',))], 2: DEGATS[2][2] + [DG.boite(.3, 2.6, 3.2, 5.6, .9, 2.2, ('bois',)), serre(.28), DG.boite(-3.75, -2.4, 1.7, 2.75, -.9, .65, ('bois',)), (-4.5, .45, SZ0, .5, ('mur', 'roche')), DG.tuile(BX - 1.5, BX + 1.5, BZ - 1.5, BZ + .2, 1.5, 3.2, 1.0), lambda c, mat, t: c[1] > BH + .62 and abs(c[0] - BX) < .6, (BX + .75, 1.45, BZ - BP, .62, ('mur', 'roche'))]}
ECLATS = {1: [(1, (1.2, 3.3, 1.5), 1), (2, (1.2, 3.3, 2.6), 3), (2, (3.1, 1.7, .1), -5), (2, (3.55, 1.6, -.75), 1)],
          2: [(1, (3.7, 2.5, -.9), 7), (1, (1.45, 4.2, 1.4), 8), (2, (0, HR + .5, 0), -6), (2, (2.0, 3.35, 2.3), 9), (2, (0, 1.2, -.5), 5)],
          3: [(1, (3.7, 2.5, -.9), 7), (1, (-3.3, 2.2, -.2), 5), (2, (0, HR + .5, 0), -6), (2, (2.0, 3.35, 2.3), 9), (2, (BX, BH + .5, BZ - .7), 9)]}


def tombe(d, m, g, n):
    P2 = (.98, .78, .56); nef = lambda c, mat, k: k in (1, 2) and mat == 'bois' and c[1] > 2.4 and abs(c[0]) < 3 and c[2] > .1
    if n == 1:
        d.etat(3); bris(m, g, .9, -1.2, .7, 4, P2, (.6, 1.2), (.18, .035)); d.etat(5); bris(m, g, 1.2, 1.6, 1.0, 7, P2, (.7, 1.7), (.18, .04), .8); gravats(m, g, 3.2, -.9, .9, 12); gravats(m, g, NX - .3, 1.0, .5, 5)
        # la toile s'est affalée sur les couches
        d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'toile' and c[1] > .9, (0, 0, 0), (0, 1, 0), .04, (.1, 0, -.15), aussi=lambda p: (p[0] * .93, .12 + .16 * max(0, p[1] - 1.9) + .42 * max(0, math.sin(p[0] * 2.6 + .8)) * (.4 + .6 * abs(math.sin(p[2] * 1.4))) + .06 * math.sin(p[2] * 6), p[2] * .92), trous=.08)
        m.t = (.86, .70, .54); poutre(m, g, (-3.6, -.2, .24), (-3.5, .7, .1), .10, (.86, .70, .54), .3); poutre(m, g, (-3.3, .08, -.6), (-2.0, .14, -.95), .09, (.86, .70, .54), .3); poutre(m, g, (4.35, .9, -.75), (4.3, 1.35, -.8), .11, (.86, .70, .54), .4); poutre(m, g, (4.3, .08, -1.4), (3.2, .22, -1.75), .10, (.86, .70, .54), .3)
        d.deplace(lambda c, mat, k: k == 2 and mat == 'uni' and 3.2 < c[0] < 3.9 and c[1] > 1.1, (3.55, 1.5, -.75), (.2, 0, 1), 1.35, (-.3, -1.32, -.55)); return
    d.etat(3); bris(m, g, 3.9, -2.0, .6, 6, (.86, .84, .80), (.3, .6), (.17, .035)); poutre(m, g, (3.75, 2.2, -1.3), (3.75, 2.42, -.75), .09, P2, .25)
    d.etat(5); m.t = (1.10, 1.05, .95); [pierre(m, p, t, g, 1, .12, .06, 'mur', rot([0, 0, 1], -.85)) for p, t in (((1.88, 3.50, -.02), (.52, .17, .66)), ((2.16, 3.24, .02), (.34, .16, .62)), ((.66, 5.02, -.02), (.40, .16, .66)))]
    d.effondre(lambda c, mat: mat == 'bois' and c[1] > 2.4 and abs(c[0]) < 3 and c[2] > .1, 2.6, .10, .60, .34, .40); d.vide(-.62, .62, .1, 2.5, -.12, .95); gravats(m, g, .9, -1.15, 1.0, 13, NEUVE); gravats(m, g, NX + .1, 1.5, .7, 8, NEUVE); cloche(m, g, -.35, Y(-.35, -1.6) + .14, -1.6, 1.35, 1.2)
    d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'bois' and 1.9 < c[1] < 3.1 and c[0] > 1.7 and c[2] < .2, (0, 0, 0), (0, 1, 0), 0, (.1, 0, -.35), aussi=lambda p: (p[0], Y(p[0], p[2]) + .10 + .35 * max(0, p[1] - 2.1) + .12 * max(0, math.sin(p[0] * 3)), p[2]), dos=False, trous=.45)
    for x, h, s in ((2.0, 1.4, 1), (-1.9, 2.0, -1)): poutre(m, g, (s * (NX + .1), HE - .1, ZF * .5), (s * (NX + .1 - h * .62), HE - .1 + h * .8, ZF * .5), .13, P2)
    poutre(m, g, (1.7, 2.7, 2.8), (-.4, .7, 1.75), .15, P2); poutre(m, g, (GX1 - .05, -.1, GZ), (GX1 - .02, .8, GZ - .05), .13, P2, .4); poutre(m, g, (-.5, .08, -1.1), (.5, .16, -2.0), .13, (.78, .60, .44)); d.deplace(lambda c, mat, k: k == 2 and mat == 'bois' and abs(c[0]) < .7 and c[1] < 2.3 and c[2] < -.15, (0, .05, -.4), (1, 0, .2), -1.36, (-.9, .10, -.9))
    if n == 2: return
    xm = (SX0 + SX1) / 2; d.etat(3); eclaboussure(m, g, -3.1, -1.4, .5, 7, (.62, .80, .82)); d.etat(5); eclaboussure(m, g, xm, SZ0 - .7, 1.1, 14, (.62, .80, .82)); eclaboussure(m, g, xm, .5, .9, 9, (.50, .70, .72)); gravats(m, g, -4.6, SZ0 - .4, .5, 5, NEUVE, (.14, .26))
    for a, b in (((SX1, SE, .1), (SX1 - .5, SE + .4, .1)), ((xm + .1, .1, -.2), (SX1 - .2, .9, .6)), ((-3.2, .1, -1.6), (-2.3, .2, -1.2))): poutre(m, g, a, b, .06, (1.2, 1.14, 1.0), .2)
    d.effondre(lambda c, mat: mat == 'bois' and abs(c[0] - BX) < 1.6 and c[1] > 1.6, BH, .30, .55, .3, .15, serre=1); gravats(m, g, BX + .7, BZ - 1.5, .6, 7, NEUVE); poutre(m, g, (BX - .8, BH, BZ + .3), (BX - .1, BH + .7, BZ - .1), .10, P2, .3)


if __name__ == '__main__':
    fabriquer('infirmerie', SITE, [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3], lambda m, g, n: ruine(m, g) if n == 0 else niveau(m, g, n), trous(SITE, TROU), (DEGATS, tombe, ECLATS)); print('trou', trous(SITE, TROU), 'vapeur', monde(SITE, BX, BH + 1.4, BZ))
