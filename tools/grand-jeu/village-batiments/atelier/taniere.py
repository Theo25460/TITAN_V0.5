"""La tanière du renard : tout est à sa taille, un adulte doit se baisser. La souche ne bouge jamais.
usage : taniere.py [0 1 2 3], puis node emballer.mjs taniere
Repère : z négatif vers la caméra, x positif à gauche de l'écran."""
from commun import *
from commun import _tube, _planche
PATINE[0] = 1; PAS[0] = 12; SITE = 'taniere'; BORDS[0] = 0
SX, SZ, SR = 1.05, .35, .60                                                       # la souche
BX, BZ, BR, BH, BF = -.75, .75, 1.75, 1.30, -.55                                   # la butte : milieu, rayon, hauteur, plan de sa façade
TX, TZ, TH = -1.95, 1.35, 2.05                                                     # la tourelle d'osier
PX, PZ, PH = 2.35, -.35, 1.95                                                      # le perchoir
HERBE, MOUSSE, OSIER, VERT = (.62, .92, .30), (.60, .72, .34), (1.10, .80, .46), (.38, .56, .36)
TROU = {1: (SX, 1.45, SZ - .15, .50), 2: (BX, .62, BF, .60), 3: (TX, TH + .75, TZ - .2, .62)}
Y = lambda x, z: float(W.lieu.hauteur(x, z))


def souche(m, g, k, porte=0, vive=1):
    """Une grosse souche creuse, ses racines en griffes, son bord déchiqueté."""
    n = 7 if LOIN[0] else 13; k(0); m.t = (1.0, .86, .70); w = np.arange(n) / n * 6.2832; f = 1 + .10 * np.sin(3 * w + 1) + .07 * np.sin(5 * w); R = [(-.15, 1.42), (.10, 1.16), (.40, 1.0), (.80, .95), (1.02, .93)]; R = R[::2] if LOIN[0] else R; V, F, U = [], [], []; h = [g.uniform(-.06, .16) for _ in w]
    for j, (y, q) in enumerate(R):
        for i in range(n): V.append((SX + math.cos(w[i]) * SR * q * f[i], y + (h[i] if j == len(R) - 1 else 0), SZ + math.sin(w[i]) * SR * q * f[i]))
    N = len(V); V += [(SX + (x - SX) * .72, y - .30, SZ + (z - SZ) * .72) for x, y, z in V[-n:]] + [(SX + (x - SX) * .95, y + .005, SZ + (z - SZ) * .95) for x, y, z in V[-n:]]
    for j in range(len(R) - 1):
        for i in range(n): c = (i + 1) % n; F.append([j * n + i, (j + 1) * n + i, (j + 1) * n + c, j * n + c]); U.append([(i * .22, R[j][0]), (i * .22, R[j + 1][0]), (i * .22 + .22, R[j + 1][0]), (i * .22 + .22, R[j][0])])
    m.ajoute(V, F, U, 'ecorce', True); t0 = (len(R) - 1) * n; m.t = (1.10, .88, .62); m.ajoute(V, [[t0 + i, N + i, N + (i + 1) % n, t0 + (i + 1) % n] for i in range(n)], [[(i * .2, 0), (i * .2, .3), (i * .2 + .2, .3), (i * .2 + .2, 0)] for i in range(n)], 'bois'); m.t = (.22, .17, .13); nappe(m, V, [[N + i for i in range(n)][::-1]])
    for i, (a, L) in enumerate(((-2.45, 1.05), (-.75, .95), (.35, .9), (1.5, .7), (2.9, .95))): m.t = tuple(np.array([.96, .82, .66]) * g.uniform(.86, 1.05)); d = np.array([math.cos(a), 0, math.sin(a)]); q = d + np.array([-d[2], 0, d[0]]) * .3; P_ = [np.array([SX, .30, SZ]) + d * SR * .85, np.array([SX, .16, SZ]) + d * (SR + L * .35), np.array([SX, 0, SZ]) + q * (SR + L) * .9]; P_[2][1] = Y(P_[2][0], P_[2][2]) - .05; _tube(m, P_, [.20, .13, .05], 4 if LOIN[0] else 6, 'ecorce', g)
    m.t = (.15, .11, .09); z = SZ - SR * 1.10; bloc(m, (SX, .24, z + .05), (.46, .52, .06), g) if not porte else None
    m.t = MOUSSE
    for a, y in ((2.2, .62), (.4, .78), (-2.9, .30)) if not LOIN[0] and vive else (): pierre(m, (SX + math.cos(a) * SR * 1.0, y, SZ + math.sin(a) * SR * 1.0), (.20, .13, .13), g, 1, .2, .1, 'chaume', rot([0, 1, 0], -a))


def champignons(m, g, k):
    k(.9)
    for a, y, s in () if LOIN[0] else ((-2.75, .52, .11), (-2.60, .66, .08), (-.35, .44, .10), (-.22, .58, .075), (-.45, .30, .07)): m.t = (1.18, .74, .40); pierre(m, (SX + math.cos(a) * SR * 1.04, y, SZ + math.sin(a) * SR * 1.04), (s, s * .36, s), g, 1, .3, .02, 'uni', np.eye(3))


def porte_ronde(m, g, k, x, y, z, r, ouvre, te=VERT, pierres=1):
    """Une porte ronde à sa mesure : le cadre, les planches sciées au rond, une penture de fer."""
    k(0); n = 8 if LOIN[0] else 14; m.t = (.13, .10, .09); A = np.arange(n) / n * 6.2832; nappe(m, [(x + r * math.cos(a), y + r * math.sin(a), z + .04) for a in A], [list(range(n))[::-1]])
    m.t = (.07, .06, .055); nappe(m, [(x + r * 1.12 * math.cos(a), max(y + r * 1.12 * math.sin(a), y - r * .96), z + .34) for a in A], [list(range(n))[::-1]], 'roche')   # le noir du terrier : reste quand la porte est arrachée
    k(.15); q = 8 if LOIN[0] else 12
    for i in range(q):
        a, b = i / q * 6.2832, (i + 1) / q * 6.2832; m.t = tuple(np.array([.98, .78, .56]) * g.uniform(.84, 1.1)); _planche(m, (x + (r + .04) * math.cos(a), y + (r + .04) * math.sin(a), z - .02), (x + (r + .04) * math.cos(b), y + (r + .04) * math.sin(b), z - .02), .09, .12, g, haut=(math.cos((a + b) / 2), math.sin((a + b) / 2), 0), seg=1)
    k(.6); d, o = np.array([-math.cos(ouvre), 0, -math.sin(ouvre)]), np.array([x + r, y, z - .06]); w = np.cross(d, [0, 1, 0]); p = 3 if LOIN[0] else 5
    for i in range(p): u = 2 * r * (i + .5) / p; h = math.sqrt(max(.01, (r - .02) ** 2 - (u - r) ** 2)); m.t = tuple(np.array(te) * g.uniform(.84, 1.14)); planche(m, o + d * u - [0, h, 0], o + d * u + [0, h, 0], 2 * r / p - .008, .04, g, haut=w)
    if not LOIN[0]: m.t = (.40, .41, .45); s = -np.sign(w[2]) if w[2] else 1; [planche(m, o + [0, v, 0] + w * s * .035, o + d * r * 1.3 + [0, v * .3, 0] + w * s * .035, .045, .015, g, haut=w, mat='uni') for v in (-.14, .14)]


def ruine(m, g):
    """Une souche et un terrier effondré : quelqu'un vivait là."""
    k = lambda u=0.: None; souche(m, g, k, 0); butte(m, g, k, .55, casse=1); m.t = (.74, .66, .58); eboulis(m, (BX, BF - .25), .75, 17, g, (.09, .20), tas=.30); eboulis(m, (-2.2, -.2), .5, 7, g, (.08, .17))
    m.t = (.60, .52, .46); planche(m, (-.9, .10, -1.1), (.05, .20, -.75), .14, .05, g, casse=.1); planche(m, (-1.6, .06, -1.05), (-1.25, .55, -.55), .13, .05, g, casse=.1)
    perche(m, (2.3, -.1, .3), (2.55, .9, .1), .06, g, 6); perche(m, (1.7, .08, -1.0), (2.9, .10, -.75), .05, g, 5); m.t = (1, 1, 1)


def herbe(p):
    """La teinte d'une butte vivante : herbe verte au nord, roussie en haut, la terre à nu au bord et par plaques."""
    f = lambda e, n_: float(bruit3((p * e)[None], n_)[0]); t = np.clip(f(.9, 11) * 1.6 + .25, 0, 1); c = np.array((.40, .56, .22)) * (1 - t) + np.array((.60, .62, .30)) * t; nu = np.clip(f(2.1, 12) * 3.0 - .55, 0, 1) * .85 + np.clip(.42 - p[1], 0, .4) * 1.5; nu = min(nu, .85); return c * (1 - nu) + np.array((.56, .43, .32)) * nu


def butte(m, g, k, h=1., casse=0):
    """La butte de terre et d'herbe ; devant la porte elle est coupée net."""
    nr, na = (3, 9) if LOIN[0] else (7, 25); V, U = [(BX, BH * h, BZ)], []; H = lambda q: BH * h * max(0, 1 - q ** 2.3) ** .75
    if casse: V = [(BX, BH * h * .55, BZ)]
    for j in range(1, nr + 1):
        q = j / nr
        for i in range(na):
            a = i / na * 6.2832; x, z = BX + BR * q * math.cos(a) * 1.10, BZ + BR * q * math.sin(a) * .95; y = H(q) * (.55 + .45 * q if casse else 1) + (g.uniform(-.05, .05) if j < nr else -.12) + Y(x, z) + (0 if casse or j == nr else .13 * bruit3(np.array([[x * 1.5, 3., z * 1.5]]), 8)[0])
            if z < BF: z = BF - .02 * (1 - q); y = min(y, H(min(1, abs(x - BX) / BR)) + .02) if j < nr else -.12
            V.append((x, y, z))
    F = [[0, 1 + (i + 1) % na, 1 + i] for i in range(na)] + [[1 + (j - 1) * na + i, 1 + (j - 1) * na + (i + 1) % na, 1 + j * na + (i + 1) % na, 1 + j * na + i] for j in range(1, nr) for i in range(na)]
    F = [f[::-1] if sum(np.cross(np.array(V[f[a]]) - V[f[0]], np.array(V[f[a + 1]]) - V[f[0]])[1] for a in range(1, len(f) - 1)) < 0 else f for f in F]
    # une pelouse rase : le grain de la pierre teinté d'herbe, chaque sommet sa teinte, plus sèche vers le haut
    te = lambda p: herbe(np.array(p, float)) * (.90 + .30 * bruit3((np.array(p) * 1.7)[None], 5)[0] + .16 * bruit3((np.array(p) * 5.1)[None], 6)[0]) * (1 + np.array((.16, .03, -.05)) * max(0, p[1] / BH - .35))
    for f in F:
        q = np.mean([V[i] for i in f], 0); k(.05 + .6 * q[1] / BH); s = len(m.V); m.ajoute([V[i] for i in f], [list(range(len(f)))], [[(V[i][0] * 1.3 + V[i][1] * (.7 if q[0] < BX else -.7), V[i][2] * 1.3 + V[i][1] * (1. if q[2] < BZ else -1.)) for i in f]], 'roche', True)
        for j, i in enumerate(f): m.T[s + j] = tuple(te(V[i]))
    if not LOIN[0]:                                                              # des touffes et trois fleurs
        for i in range(95):
            a, q = i * 2.4, math.sqrt((i + .7) / 95) * .985; x, z = BX + BR * q * math.cos(a) * 1.08, BZ + BR * q * math.sin(a) * .93; haute = i % 13 == 5
            if z < BF + .10: continue
            y = H(q) * (.55 + .45 * q if casse else 1) + Y(x, z) - .02; k(.8); s = g.uniform(.13, .18) if haute else g.uniform(.045, .075)
            for j in range(4 if haute else 2): b_ = i + j * 1.7; dx, dz = math.cos(b_) * s, math.sin(b_) * s * .6; w = .020 if haute else .030; m.t = tuple(np.array((.78, 1.0, .36) if not casse else (.92, .94, .44)) * g.uniform(.80, 1.15)); nappe(m, [(x + dx * .3 - w, y, z + dz * .3), (x + dx * .3 + w, y, z + dz * .3), (x + dx * 1.1, y + s * 1.3, z + dz - .02)], [[0, 1, 2]], 'uni')
        for i in range(0 if casse else 7): a, q = i * 2.1 + .5, .35 + .07 * i; x, z = BX + BR * q * math.cos(a), max(BF + .2, BZ + BR * q * math.sin(a) * .9); y = H(math.hypot((x - BX) / BR, (z - BZ) / BR / .95)) + Y(x, z); m.t = ((1.3, 1.28, 1.15), (1.35, 1.05, .35), (.62, .66, 1.25))[i % 3]; nappe(m, [(x - .045, y + .12, z), (x, y + .13, z - .045), (x + .045, y + .12, z), (x, y + .14, z + .045)], [[0, 3, 2, 1]], 'uni')


def mur_rond(m, g, k, casse=0):
    """Le mur qui retient la terre, monté autour du cadre."""
    r = .52
    for i in range(6 if LOIN[0] else 9): a = math.pi * (i + .5) / (6 if LOIN[0] else 9); k(.1 + .3 * abs(math.cos(a))); m.t = tuple(np.array(NEUVE) * g.uniform(.84, 1.06)); pierre(m, (BX + math.cos(a) * r * 1.16, .46 + math.sin(a) * r * 1.16, BF - .05), (.13, .15, .15), g, 1, .16, .05, 'mur', rot([0, 0, 1], a))
    for s in (-1, 1):
        for i in range(2 if LOIN[0] else 5): u = .70 + .24 * (i // 2 * 1.0) + .08 * (i % 2); k(.05 + .05 * i); m.t = tuple(np.array(VIEILLE if i % 2 else NEUVE) * g.uniform(.86, 1.06)); pierre(m, (BX + s * u, .10 + .22 * (i % 2) + Y(BX + s * u, BF), BF - .04), (.16, .125, .15), g, 1, .16, .05, 'mur')


def chapeau(m, g, k, x, y, z, r, h, n=11, te=(1.22, 1.06, .74)):
    """Un petit chapeau de chaume, un peu de travers, noué au bout."""
    n = 6 if LOIN[0] else n; T_ = (x + .06, y + h, z + .04); R = [(1.0, 0), (.62, .40), (.28, .74)] if not LOIN[0] else [(1.0, 0)]; V = [(x + r * q * math.cos(i / n * 6.2832) * g.uniform(.95, 1.06), y + h * b + g.uniform(-.03, .03), z + r * q * math.sin(i / n * 6.2832) * g.uniform(.95, 1.06)) for q, b in R for i in range(n)] + [T_]; F, U = [], []
    for j in range(len(R) - 1):
        for i in range(n): c = (i + 1) % n; F.append([j * n + i, (j + 1) * n + i, (j + 1) * n + c, j * n + c]); U.append([(i * .25, j * .4), (i * .25, j * .4 + .4), (i * .25 + .25, j * .4 + .4), (i * .25 + .25, j * .4)])
    j = (len(R) - 1) * n; F += [[j + i, len(V) - 1, j + (i + 1) % n] for i in range(n)]; U += [[(i * .25, 1.2), (i * .25 + .12, 1.6), (i * .25 + .25, 1.2)] for i in range(n)]
    k(.3); m.t = te; nappe(m, V, F, 'chaume', U); k(.8); m.t = (.60, .46, .32); tube(m, [(T_[0], T_[1] - .12, T_[2]), (T_[0] + .02, T_[1] + .13, T_[2])], [.05, .025], 5, 'bois', g)


def niveau(m, g, n):
    E1, E2, E3 = (Etapes(m, k) for k in (1, 4, 7)); k1 = lambda u=0.: E1(1, u) if n == 1 else E1.deja()
    e2 = (lambda s: lambda u=0.: E2(s, u)) if n == 2 else (lambda s: lambda u=0.: E2.deja())
    m.o = 0; souche(m, g, lambda u: E1.deja(), 1)
    # niveau 1 : une petite porte entre deux racines, un chapeau de chaume posé sur la souche, le terrier d'à côté dégagé
    porte_ronde(m, g, lambda u=0.: k1(.2 + .4 * u), SX, .33, SZ - SR * 1.16, .27, .75); k1(.3)
    for i in range(3 if LOIN[0] else 5): a = -2.6 + i * (.52 if not LOIN[0] else 1.05); m.t = (.84, .68, .52); perche(m, (SX + math.cos(a) * .52, .85, SZ + math.sin(a) * .52), (SX + math.cos(a) * .56, 1.34, SZ + math.sin(a) * .56), .035, g, 4)
    chapeau(m, g, lambda u=0.: k1(.5 + .4 * u), SX, 1.24, SZ, .86, .92)
    for i in range(3 if LOIN[0] else 6): k1(.8); dalle(m, SX - .15 + .28 * math.sin(i * 1.7), SZ - 1.12 - .22 * i, g.uniform(.15, .21), g, tuple(np.array(W.DALLE) * g.uniform(.80, 1.02)))
    if n == 1: m.o = 0; butte(m, g, lambda u: None, .55, casse=1); m.t = (.74, .66, .58); eboulis(m, (BX, BF - .25), .75, 10, g, (.09, .20), tas=.30)
    m.o = 0; champignons(m, g, lambda u: None)
    if n > 1: deux(m, g, e2)
    if n > 2: trois(m, g, lambda s: lambda u=0.: E3(s, u))
    m.o = 0.; m.t = (1, 1, 1)


CX_, CZ_ = BX - .55, BZ + .35                                                      # la cheminée
def deux(m, g, e):
    """1 : la butte. 2 : le mur et la porte ronde. 3 : la cheminée. 4 : les jeux."""
    butte(m, g, e(1)); mur_rond(m, g, e(2)); porte_ronde(m, g, lambda u=0.: e(2)(.5 + .45 * u), BX, .46, BF - .10, .44, .62)
    e(3)(.2); m.t = NEUVE; h = BH * .84
    for i in range(3 if LOIN[0] else 5): e(3)(.1 + .12 * i); m.t = tuple(np.array(NEUVE) * g.uniform(.84, 1.06)); pierre(m, (CX_, h + .02 + .135 * i * (5 / 3 if LOIN[0] else 1), CZ_), (.16 - .008 * i, .08 * (5 / 3 if LOIN[0] else 1), .16 - .008 * i), g, 1, .05, .04, 'mur', rot([0, 1, 0], .4 * i))
    e(3)(.8); m.t = (.86, .46, .30); tube(m, [(CX_, h + .60, CZ_), (CX_, h + .90, CZ_)], [.085, .10], 7, 'uni', g); m.t = (.12, .09, .08); LOIN[0] or tube(m, [(CX_, h + .895, CZ_), (CX_, h + .905, CZ_)], [.075, .07], 7, 'uni', g)
    # les jeux : un tronc creux, un cerceau d'osier, deux haies à sauter
    a, b = np.array([-3.05, 0, -.95]), np.array([-1.95, 0, -1.30]); a[1], b[1] = Y(a[0], a[2]) + .25, Y(b[0], b[2]) + .25; e(4)(.1); m.t = (.94, .80, .64); nt = 6 if LOIN[0] else 10; d = (b - a) / np.linalg.norm(b - a); s = np.cross([0, 1, 0], d); C = [(math.cos(i / nt * 6.2832), math.sin(i / nt * 6.2832)) for i in range(nt)]; V = [tuple(p + s * c * r + np.array([0, 1, 0]) * q * r) for p, r in ((a, .29), (b, .26), (b, .20), (a, .22)) for c, q in C]
    nappe(m, V, [[j * nt + i, j * nt + (i + 1) % nt, (j + 1) * nt + (i + 1) % nt, (j + 1) * nt + i] for j in (0,) for i in range(nt)], 'ecorce', [[(i * .2, 0), (i * .2 + .2, 0), (i * .2 + .2, 1.1), (i * .2, 1.1)] for i in range(nt)]); m.t = (1.10, .88, .62); nappe(m, V, [[j * nt + i, j * nt + (i + 1) % nt, (j + 1) % 4 * nt + (i + 1) % nt, (j + 1) % 4 * nt + i] for j in (1, 3) for i in range(nt)], 'bois'); m.t = (.30, .23, .18); nappe(m, V, [[2 * nt + i, 2 * nt + (i + 1) % nt, 3 * nt + (i + 1) % nt, 3 * nt + i] for i in range(nt)])
    e(4)(.4); x, z = 3.45, -1.15; y = Y(x, z); q = 7 if LOIN[0] else 12; m.t = OSIER; P_ = [(x + .36 * math.cos(i / q * 6.2832), y + .58 + .36 * math.sin(i / q * 6.2832), z + .10 * math.cos(i / q * 6.2832)) for i in range(q)]
    for i in range(q): _planche(m, P_[i], P_[(i + 1) % q], .05, .05, g, haut=(0, 0, 1), seg=1)
    m.t = (.80, .66, .52); [perche(m, (x + s * .40, y - .1, z + .11 * s), (x + s * .40, y + .82, z + .11 * s), .035, g, 5) for s in (-1, 1)]
    for x, z, h in ((1.95, -1.62, .30), (2.70, -1.40, .40)):
        y = Y(x, z); e(4)(.7)
        for s in (-1, 1): m.t = (.82, .68, .54); perche(m, (x + s * .32, y - .1, z - s * .24), (x + s * .32, y + h + .14, z - s * .24), .035, g, 5)
        m.t = (1.02, .82, .58); perche(m, (x - .38, y + h, z + .28), (x + .38, y + h, z - .28), .028, g, 5)


def trois(m, g, e):
    """1 : les pieds de la tourelle. 2 : l'osier tressé. 3 : son chapeau. 4 : le perchoir. 5 : le pont de rondins. 6 : la rampe et les coussins. 7 : le fanion et la lanterne."""
    y0 = .55; r = .50; n = 8 if LOIN[0] else 12
    for i in range(4 if LOIN[0] else 6): a = i / (4 if LOIN[0] else 6) * 6.2832 + .3; e(1)(.1 * i); m.t = (.86, .70, .54); perche(m, (TX + math.cos(a) * .52, Y(TX, TZ) - .2, TZ + math.sin(a) * .52), (TX + math.cos(a) * .49, TH + .45, TZ + math.sin(a) * .49), .045, g, 5)
    R = 4 if LOIN[0] else 8                                                       # des anneaux d'osier, un dedans un dehors ; une fenêtre ronde devant
    for j in range(R):
        ya, yb = y0 + (TH - y0) * j / R, y0 + (TH - y0) * (j + 1) / R; V = [(TX + (r + (.035 if (i + j) % 2 else -.015)) * math.cos(i / n * 6.2832), y, TZ + (r + (.035 if (i + j) % 2 else -.015)) * math.sin(i / n * 6.2832)) for y in (ya, yb) for i in range(n)]; e(2)(.9 * j / R); m.t = tuple(np.array(OSIER) * (.86 if j % 2 else 1.06)); m.ajoute(V, [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)], [[(0, j * .2 + i * .1), (.0, j * .2 + i * .1 + .15), (.25, j * .2 + i * .1 + .15), (.25, j * .2 + i * .1)] for i in range(n)], 'bois')
    e(2)(.95); m.t = (.15, .11, .09); q = 7; nappe(m, [(TX + .10 + .17 * math.cos(i / q * 6.2832), 1.42 + .19 * math.sin(i / q * 6.2832), TZ - r - .045) for i in range(q)], [list(range(q))[::-1]]); chapeau(m, g, e(3), TX, TH + .34, TZ, .84, .95, 12)
    # le perchoir : un pieu fourchu et son plateau, d'où il surveille le potager
    y = Y(PX, PZ); e(4)(.1); m.t = (.90, .74, .58); perche(m, (PX, y - .3, PZ), (PX, PH - .05, PZ), .10, g, 7)
    for a in (.6, 2.7, 4.6): e(4)(.3); LOIN[0] or perche(m, (PX, PH - .60, PZ), (PX + .38 * math.cos(a), PH - .06, PZ + .38 * math.sin(a)), .045, g, 5)
    for i in range(3 if LOIN[0] else 6): u = -.46 + .92 * (i + .5) / (3 if LOIN[0] else 6); e(4)(.5 + .06 * i); m.t = tuple(np.array([1.02, .82, .60]) * g.uniform(.82, 1.12)); L = math.sqrt(max(.05, .50 ** 2 - u * u * .8)); planche(m, (PX + u, PH, PZ - L), (PX + u, PH, PZ + L), .92 / (3 if LOIN[0] else 6) - .012, .05, g)
    # le pont : de la butte au perchoir, par-dessus la souche, deux cordes
    A, B = np.array([BX + .55, BH * .86, BZ - .25]), np.array([PX - .42, PH + .01, PZ + .02]); C = [np.array([SX, 0, SZ])]; N = 9 if LOIN[0] else 19; d = B - A; s = np.cross([0, 1, 0], d); s /= np.linalg.norm(s); at = lambda t: A + d * t + np.array([0, .62 * math.sin(math.pi * min(1, t * 1.05)) * (1 - t * .3), 0]) + np.array([0, 0, -1]) * .55 * math.sin(math.pi * t)
    for i in range(N): t = (i + .5) / N; e(5)(.1 + .7 * t); m.t = tuple(np.array([1.0, .82, .62]) * g.uniform(.8, 1.12)); p = at(t); perche(m, p - s * .24, p + s * .24, .058, g, 5)
    for q in (-1, 1):
        P_ = [at(t) + s * .24 * q + np.array([0, .30, 0]) for t in np.linspace(0, 1, 3 if LOIN[0] else 7)]; e(5)(.9); m.t = (.80, .66, .44); _tube(m, P_, .016, 3, 'uni', g, bouts=False)
        for t in () if LOIN[0] else (.02, .5, .98): m.t = (.82, .68, .52); perche(m, at(t) + s * .24 * q - [0, .06, 0], at(t) + s * .24 * q + [0, .36, 0], .025, g, 4)
    # la rampe qui monte au perchoir, du côté des jeux ; le coussin rouge brique du guetteur
    a, b = np.array([PX + 1.25, Y(PX + 1.25, PZ + .5) + .04, PZ + .5]), np.array([PX + .42, PH, PZ + .1]); e(6)(.2); m.t = (.98, .78, .56); planche(m, a, b, .28, .045, g); [planche(m, a + (b - a) * t - [0, -.04, .14], a + (b - a) * t + [0, .04, .14], .035, .03, g) for t in (() if LOIN[0] else np.linspace(.12, .9, 7))]
    e(6)(.7); m.t = (.36, .54, .76); W.pierre(m, (PX - .02, PH + .07, PZ), (.27, .06, .24), g, 1, .05, .02, 'toile') if not LOIN[0] else None
    e(7)(.2); m.t = (.80, .64, .48); perche(m, (PX + .40, PH - .1, PZ + .30), (PX + .44, PH + 1.15, PZ + .30), .025, g, 4); m.t = (.95, .62, .22); nappe(m, [(PX + .44, PH + 1.12, PZ + .30), (PX + .44, PH + .74, PZ + .30), (PX - .20, PH + .90, PZ + .24)], [[0, 1, 2]], 'toile')
    e(7)(.6); m.t = (.35, .36, .40); x, z = BX + .62, BF - .28; LOIN[0] or planche(m, (x, 1.16, BF + .1), (x, 1.18, z - .05), .035, .03, g, mat='uni'); m.t = (1.5, 1.05, .45); bloc(m, (x, 1.00, z), (.11, .16, .11), g); m.t = (.35, .36, .40); LOIN[0] or bloc(m, (x, 1.10, z), (.15, .03, .15), g)


# ---- les dégâts : le chapeau de la souche s'envole, la butte s'effondre sur le terrier, la tourelle est décoiffée. La souche tient.
DG.LEVRES[0] = 0; CH = BH * .84; chap = lambda x, z, y0: lambda c, mat: mat in ('chaume', 'bois') and c[1] > y0 and math.hypot(c[0] - x, c[2] - z) < 1.05
porte = lambda x, y, r, z: lambda c, mat: mat in ('bois', 'uni') and abs(c[0] - x) < r + .25 and y - r - .1 < c[1] < y + r + .1 and z - .75 < c[2] < z + .02
creux = lambda r: lambda c, mat: mat != 'mur' and c[1] > .42 and math.hypot(c[0] - BX - .1, (c[2] - BZ + .15) * 1.05) < r + .14 * DG.bruit(np.round(c * 3.1)) and c[1] < 1.7
s_ = [chap(SX, SZ, 1.17), porte(SX, .33, .27, SZ - SR * 1.16)]
DEGATS = {1: {1: [(SX + .1, 1.5, SZ - .4, .50, ('chaume',))], 2: s_ + [lambda c, mat: mat == 'ecorce' and 1.0 < c[1] < 1.2 and c[0] > SX]},
          2: {1: [(SX + .1, 1.5, SZ - .4, .50, ('chaume',)), lambda c, mat: c[1] > CH + .28 and math.hypot(c[0] - CX_, c[2] - CZ_) < .3], 2: s_ + [creux(1.12), porte(BX, .46, .44, BF - .10), lambda c, mat: mat == 'mur' and c[1] > .72 and abs(c[2] - BF) < .3 and c[0] > BX - .35, lambda c, mat: mat in ('mur', 'uni') and c[1] > CH - .1 and math.hypot(c[0] - CX_, c[2] - CZ_) < .3]}}
pont = lambda c, mat: mat in ('ecorce', 'uni') and -.45 < c[0] < 1.75 and c[1] > 1.35 and abs(c[2] - .3) < 1.1
DEGATS[3] = {1: DEGATS[2][1] + [(TX + .1, TH + .75, TZ - .35, .45, ('chaume',))], 2: DEGATS[2][2] + [chap(TX, TZ, TH + .2), pont, lambda c, mat: math.hypot(c[0] - TX, c[2] - TZ) < .7 and c[1] > 1.25 + .5 * (c[0] - TX + .4) and mat != 'ecorce', lambda c, mat: mat == 'bois' and abs(c[1] - PH) < .06 and c[0] - PX < -.05 and abs(c[0] - PX) < .6, lambda c, mat: abs(c[0] - BX - .62) < .2 and .9 < c[1] < 1.3 and c[2] < BF + .1 and mat == 'uni']}
ECLATS = {1: [(1, (SX + .1, 1.5, SZ - .5), 6), (2, (SX - .4, 1.7, SZ), 6), (2, (SX, .33, SZ - .75), 5)]}
ECLATS[2] = ECLATS[1][:1] + [(1, (CX_, CH + .5, CZ_), -2, .5), (2, (BX, .46, BF - .15), 7), (2, (BX, .9, BF), -4, .55)]; ECLATS[3] = ECLATS[2][:3] + [(2, (TX, TH + .8, TZ - .2), 7), (2, (.8, 2.0, .2), 6)]


def tombe(d, m, g, n):
    G_ = lambda x, z, h=.0: (x, Y(x, z) + h, z); paille = (.95, .84, .62)
    d.etat(3); botte(m, g, SX + .5, SZ - 1.35, .45, 5, paille)
    if n > 1: gravats(m, g, CX_ + .1, CZ_ - .5, .3, 3, NEUVE, (.10, .15))
    d.etat(5); botte(m, g, SX + .2, SZ - 1.2, .8, 6, paille)
    d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'chaume' and math.hypot(c[0] - SX, c[2] - SZ) < 1, (SX, 1.24, SZ), (1, 0, .35), -.30, (.95, -1.20, -1.55), aussi=lambda p: (p[0], max(p[1], Y(p[0], p[2]) + .03), p[2]), trous=.18)
    d.deplace(lambda c, mat, k: k == 2 and s_[1](c, mat), (SX, .05, SZ - .72), (1, 0, .1), -1.35, (-.25, .03, -.25))
    if n == 1: return
    # la butte crevée : une cuvette de terre noire, les étais rompus, les pierres du mur devant
    n_ = 13; R = [(1.22, .62), (.80, .36), (.34, .20)]; V = [(BX + .1 + r * math.cos(i / n_ * 6.2832) * (1 + .1 * math.sin(i * 2.3)), max(h + .10 * math.sin(i * 1.7 + r * 5), .10), max(BF + .04, BZ - .15 + r * .95 * math.sin(i / n_ * 6.2832))) for r, h in R for i in range(n_)] + [(BX + .1, .16, BZ - .2)]
    f = [[j * n_ + (i + 1) % n_, j * n_ + i, (j + 1) * n_ + i, (j + 1) * n_ + (i + 1) % n_] for j in range(2) for i in range(n_)] + [[2 * n_ + (i + 1) % n_, 2 * n_ + i, 3 * n_] for i in range(n_)]
    for q in f: m.t = tuple(np.array((.46, .36, .27)) * g.uniform(.7, 1.15)); v = [V[i] for i in q]; nappe(m, v, [list(range(len(q)))], 'roche', [[(p[0], p[2]) for p in v]])
    for a, b in (((BX - .9, .75, .5), (BX + .1, .30, .3)), ((BX + .95, .80, 1.2), (BX + .2, .35, .5)), ((BX - .35, .25, 1.5), (BX - .15, 1.05, .9))): poutre(m, g, a, b, .10, (.80, .64, .48), .25)
    for k in range(9): a = k * .72; r = g.uniform(1.0, 1.25); X, Z = BX + .1 + r * math.cos(a), BZ - .15 + r * math.sin(a); m.t = tuple(np.array((.62, .74, .24) if k % 2 else (.50, .38, .28)) * g.uniform(.8, 1.1)); Z > BF + .1 and pierre(m, (X, .62 + .1 * g.random(), Z), (.22, .11, .18), g, 1, .25, .1, 'roche', rot([0, 1, 0], a))
    gravats(m, g, BX + .15, BF - .55, .7, 12, NEUVE, (.12, .20)); d.deplace(lambda c, mat, k: k == 2 and porte(BX, .46, .44, BF - .10)(c, mat), (BX, .02, BF - .12), (1, 0, .16), -1.30, (.45, .10, -.55))
    if n == 2: return
    d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'chaume' and math.hypot(c[0] - TX, c[2] - TZ) < 1, (TX, TH + .34, TZ), (1, 0, -.6), -.45, (-1.05, -TH - .22, -1.05), aussi=lambda p: (p[0], max(p[1], Y(p[0], p[2]) + .03), p[2]), trous=.2)
    for x, z, a, h in ((.75, -1.5, .4, .1), (1.7, -1.35, 1.3, .1), (.2, -1.0, .1, .3), (1.35, -.55, 2.0, .15), (.45, -.45, .9, .5)): p = np.array([math.cos(a), 0, math.sin(a)]) * .24; q = np.array([x, Y(x, z) + .05, z]); m.t = tuple(np.array((1.0, .82, .62)) * g.uniform(.8, 1.1)); perche(m, q - p, q + p + [0, h * .4, 0], .058, g, 5)
    m.t = (.80, .66, .44); [tube(m, [np.array(p, float) for p in L], [.018] * len(L), 3, 'uni', g, bouts=False) for L in ([(1.88, 2.2, -.55), (1.72, 1.5, -.60), (1.70, .75, -.62)], [(1.88, 2.2, -.12), (1.75, 1.3, -.14), (1.62, .5, -.2)])]      # les deux cordes du pont pendent


if __name__ == '__main__':
    fabriquer('taniere', SITE, [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3], lambda m, g, n: ruine(m, g) if n == 0 else niveau(m, g, n), trous(SITE, TROU), (DEGATS, tombe, ECLATS)); print('trou', trous(SITE, TROU), 'base', ou_base(SITE), 'fumée', monde(SITE, CX_, BH * .84 + .95, CZ_))
