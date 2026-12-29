"""Le four à pain, à côté de l'auberge : la ruine et un seul niveau, en deux étapes.
usage : four.py [0 1], puis node emballer.mjs four
Repère du site : z négatif vers la caméra (la bouche du four), x positif à gauche de l'écran."""
from commun import *
from commun import _tube, _planche, _flou
PATINE[0] = 1
SITE = 'four'; CZ, RB, HB = .10, 1.12, .86                                          # le milieu du four, son socle rond, sa hauteur
TERRE, CUIT, CLAIR = (.84, .68, .52), (.62, .40, .28), (1.12, 1.04, .92)
TROU = {1: (.25, 1.62, .15, .62)}
Y = lambda x, z: float(W.lieu.hauteur(x, z))
P_ = lambda y, r, a, ec=1.: (math.sin(a) * r, y, CZ - math.cos(a) * r * ec)              # a : 0 devant


def tourne(m, R, g, te, mat, n, bosse=0., garde=lambda j, i: True, gr=0., ordre=None, u=1.):
    """Une forme ronde. R : (hauteur, rayon) du bas vers le haut."""
    n = max(7, round(n * .6)) if LOIN[0] else n; V = [[P_(y + bosse * .4 * bruit3(np.array([[i * 1.7 + gr, j * 2.1, gr]]), 1)[0], r + bosse * bruit3(np.array([[i * .9 + gr, j * 1.3, gr + 4]]), 2)[0], (i + .5 * (j % 2) * 0) / n * 2 * math.pi) for i in range(n)] for j, (y, r) in enumerate(R)]; o = g.uniform(0, 3, 2)
    for j in range(len(R) - 1):
        for i in range(n):
            if not garde(j, i / n): continue
            k = (i + 1) % n; q = [V[j][i], V[j][k], V[j + 1][k], V[j + 1][i]]; rm = max(R[j][1], R[j + 1][1]); L = 2 * math.pi * rm / n * u; t = [i * L + o[0], (i + 1) * L + o[0]]; h = [sum(math.dist(R[a], R[a + 1]) for a in range(b)) * u + o[1] for b in (j, j + 1)]
            if ordre: ordre(j, i / n)
            m.t = te(j, i / n) if callable(te) else te
            if R[j + 1][1] < .03: m.ajoute(q[:3], [[2, 1, 0]], [[((t[0] + t[1]) / 2, h[1]), (t[1], h[0]), (t[0], h[0])]], mat, True)
            else: m.ajoute(q, [[3, 2, 1, 0]], [[(t[0], h[1]), (t[1], h[1]), (t[1], h[0]), (t[0], h[0])]], mat, True)


def socle(m, g, haut=HB, casse=None, te=NEUVE):
    pas = [(-.45, RB + .10), (.12, RB + .07), (.45, RB + .02), (haut, RB)] if casse is None else [(-.45, RB + .10), (.12, RB + .07), (.40, RB + .02)]
    tourne(m, pas, g, lambda j, a: tuple(np.array(te if j else VIEILLE) * g.uniform(.86, 1.08)), 'mur', 15, .035, gr=3)


def pain(m, x, y, z, l, r, a, g):
    m.t = tuple(np.array((.58, .385, .25)) * g.uniform(.74, 1.12)); d = np.array([math.cos(a), 0, math.sin(a)]) * l / 2; n = 4 if LOIN[0] else 7; c = np.array([x, y + r * .6, z]); _tube(m, [c - d, c - d * .7, c, c + d * .7, c + d] if not LOIN[0] else [c - d, c, c + d], [.02, r * .8, r, r * .8, .02] if not LOIN[0] else [.03, r, .03], n, 'uni', g)


def pose(m, x, z, r, te, g, n=5):
    for i in range(n if not LOIN[0] else 2): a, q = g.uniform(0, 6.3), g.uniform(0, r); m.t = tuple(np.array(te) * g.uniform(.8, 1.15)); s = g.uniform(.10, .22); xx, zz = x + math.cos(a) * q, z + math.sin(a) * q; pierre(m, (xx, Y(xx, zz) + s * .3, zz), (s * 1.3, s, s), g, 1, .2, .06, 'mur', rot([0, 1, 0], g.uniform(0, 3)))


def ruine(m, g):
    """Le socle ouvert d'un côté, un quartier de coupole encore debout, la voûte tombée en morceaux."""
    n = 15; H = lambda i: .40 + .38 * max(0, math.cos((i / n - .55) * 2 * math.pi)) + g.uniform(-.06, .06); h = [H(i) for i in range(n)]; m.t = VIEILLE
    for i in range(n):
        k = (i + 1) % n; a, b = i / n * 2 * math.pi, (i + 1) / n * 2 * math.pi; m.t = tuple(np.array(VIEILLE) * g.uniform(.78, 1.04)); q = [P_(-.45, RB + .1, a), P_(-.45, RB + .1, b), P_(h[k], RB, b), P_(h[i], RB, a)]; r = [P_(h[i], RB, a), P_(h[k], RB, b), P_(h[k] - .04, .74, b), P_(h[i] - .04, .74, a)]; s = [P_(h[i] - .04, .74, a), P_(h[k] - .04, .74, b), P_(.02, .70, b), P_(.02, .70, a)]; u0 = i * .47
        m.ajoute(q, [[3, 2, 1, 0]], [[(u0, h[i] + .45), (u0 + .47, h[k] + .45), (u0 + .47, 0), (u0, 0)]], 'mur', True); m.t = (.80, .84, .62); m.ajoute(r, [[3, 2, 1, 0]], [[(u0, .4), (u0 + .3, .4), (u0 + .47, 0), (u0, 0)]], 'mur'); m.t = (.50, .45, .42); m.ajoute(s, [[3, 2, 1, 0]], [[(u0, .5), (u0 + .3, .5), (u0 + .3, 0), (u0, 0)]], 'mur')
    # le quartier de coupole : deux peaux, la suie dedans
    D = [(.62, .98), (.98, .97), (1.28, .86), (1.50, .66)]; top = lambda a: 1.0 if .42 < a < .70 else .55 if .34 < a < .78 else 0
    tourne(m, D, g, lambda j, a: tuple(np.array((.92, .72, .54)) * g.uniform(.78, 1.05)), 'toile', 18, .03, lambda j, a: .33 < a < .76 and j / 3 < top(a), 7, u=.6)
    for i in range(18):
        for j in range(3):
            a = i / 18
            if .33 < a < .76 and j / 3 < top(a): t, b = a * 2 * math.pi, (i + 1) / 18 * 2 * math.pi; m.t = (.24, .20, .18); nappe(m, [P_(D[j][0], D[j][1] - .10, t), P_(D[j][0], D[j][1] - .10, b), P_(D[j + 1][0], D[j + 1][1] - .10, b), P_(D[j + 1][0], D[j + 1][1] - .10, t)], [[0, 1, 2, 3]])
    m.t = (.70, .72, .48); q = 7; m.ajoute([(0, .30, CZ)] + [P_(.14, .72, i / q * 6.2832) for i in range(q)], [[0, 1 + (i + 1) % q, 1 + i] for i in range(q)], None, 'roche')
    pose(m, .55, -.95, .55, VIEILLE, g, 8); pose(m, -.9, -.7, .4, (.92, .70, .52), g, 6); pose(m, .15, .0, .35, (.92, .70, .52), g, 5)
    m.t = (.52, .44, .38); planche(m, (-1.25, Y(-1.25, -.9) + .05, -.9), (-.35, .42, -.75), .20, .05, g)


def niveau(m, g, n):
    if n == 0: m.o = 0.; ruine(m, g); return
    def e(k):
        def f(u=0.): m.o = (.02 + .33 * u) if k == 1 else (.58 + .40 * u)             # deux journées : le socle, puis la coupole
        return f
    k = e(1); f0 = len(m.F); socle(m, g); par_blocs(m, f0, lambda h: k(min(1, max(0, h) / HB)))
    k(.9); tourne(m, [(HB - .03, RB + .09), (HB + .07, RB + .08), (HB + .08, .02)], g, lambda j, a: tuple(np.array((.92, .90, .86)) * g.uniform(.94, 1.05)), 'roche', 15, 0)
    z = CZ - RB - .02; k(.7); m.t = (.10, .09, .09); nappe(m, [(-.40, .05, z), (.40, .05, z), (.40, .42, z), (.24, .60, z), (0, .67, z), (-.24, .60, z), (-.40, .42, z)], [[6, 5, 4, 3, 2, 1, 0]])      # la réserve à bois, sous le four
    for i in range(3 if LOIN[0] else 8): k(.8); x, y = ((i % 4) - 1.5) * .185 + .09 * (i // 4), .13 + .17 * (i // 4); m.t = tuple(np.array((.92, .76, .60)) * g.uniform(.8, 1.15)); tube(m, [(x, y, z - .10), (x, y, z + .12)], .085, 6, 'ecorce', g); m.t = (1.25, 1.0, .72); nappe(m, [(x + math.cos(a) * .072, y + math.sin(a) * .072, z - .105) for a in np.arange(6) / 6 * 6.2832], [[0, 1, 2, 3, 4, 5]], 'bois', [[(math.cos(a) * .1, math.sin(a) * .1) for a in np.arange(6) / 6 * 6.2832]])
    k = e(2); h0 = HB + .06; D = [(0, .97), (.26, .975), (.50, .90), (.70, .74), (.84, .52), (.93, .27), (.955, .01)]                                 # la coupole de terre
    v0 = len(m.V); tourne(m, [(h0 + a * .98, b) for a, b in D], g, lambda j, a: tuple(np.array(TERRE) * g.uniform(.95, 1.04) * (1 - .06 * j)), 'toile', 20, .040, gr=11, ordre=lambda j, a: k(.05 + .5 * j / 6), u=.55)
    q = np.array(m.V[v0:], float); h = np.clip((q[:, 1] - h0) / .95, 0, 1); a_, b_, c_ = _flou(q, .55, 3), _flou(q, .20, 4), _flou(q, 1.1, 6)      # la terre : recuite en haut, lavée par la pluie, reprise à la main par plaques plus claires
    T_ = np.array(m.T[v0:], float) * (1 + .20 * a_ + .13 * b_)[:, None]; k_ = (np.clip(c_ * 2.4 - .35, 0, 1) * .75)[:, None]; T_ = T_ * (1 - k_) + np.array((1.08, .98, .82)) * k_ * (1 + .1 * b_)[:, None]; k_ = (np.clip(h * 1.5 - .7 + .35 * a_, 0, 1) * .5)[:, None]; T_ *= 1 - k_ * np.array((.42, .50, .56)); m.T[v0:] = [tuple(t) for t in T_]
    m.franc = getattr(m, 'franc', {}); m.franc.update({i: .62 for i in range(v0, len(m.V))})
    # des lauzes : des pierres plates en rangs qui se recouvrent, comme sur les vieux fours de village ; la terre réapparaît là où il en manque
    lg = np.cumsum([0] + [math.dist(D[q], D[q + 1]) for q in range(len(D) - 1)]); K = 4 if LOIN[0] else 9; prof = lambda t: (h0 + .98 * float(np.interp(t * lg[-1], lg, [d[0] for d in D])), float(np.interp(t * lg[-1], lg, [d[1] for d in D])))
    for j in range(K):
        t0, t1 = j / K, min(.995, (j + 1.28) / K); ym, rm = prof((t0 + t1) / 2); N_ = max(4, round((9 if LOIN[0] else 21) * (rm / .97) ** .85)); U = np.cumsum(np.r_[0, g.uniform(.55, 1.5, N_)]); U = U / U[-1] * 6.2832 + g.uniform(0, 6)
        for i in range(N_):
            a, b = U[i] + .012, U[i + 1] - .012; c_ = (a + b) / 2; de = abs((c_ + math.pi) % 6.2832 - math.pi)
            if de < .60 and j < K * .75 or g.random() < .05 and 0 < j < K - 2: continue
            k(.08 + .45 * j / K); e_ = g.uniform(.030, .060); t_ = g.random(); m.t = tuple(np.array((.96, .93, .86)) * g.uniform(.66, 1.06) * np.array((.92, .98, 1.06) if t_ < .35 else (1.08, .98, .84) if t_ < .65 else (.70, .70, .68) if t_ < .80 else (1, 1, 1)))
            y0, r0 = prof(max(0, t0 - g.uniform(0, .25) / K)); y1, r1 = prof(t1); o = g.uniform(-.35, .35) * (b - a) * .3; w = g.uniform(0, 3); L = rm * (b - a); q = [P_(y0 + e_ * .55, r0 + e_, a), P_(y0 + e_ * .55 + g.uniform(-.02, .02), r0 + e_ * 1.1, b), P_(y1 + .012, r1 + .014, b + o), P_(y1 + .012, r1 + .014, a + o)]
            m.ajoute(q, [[3, 2, 1, 0]], [[(w, .5), (w + L, .5), (w + L, 0), (w, 0)]], 'roche')
            if not LOIN[0]: m.t = tuple(np.array(m.t) * .52); m.ajoute([q[0], q[1], P_(y0 - .03, r0 - .02, b), P_(y0 - .03, r0 - .02, a)], [[0, 1, 2, 3]], [[(w, 0), (w + L, 0), (w + L, .1), (w, .1)]], 'roche')
    # la façade de pierre, sa bouche, son arc
    zf, y0, y1, l = CZ - 1.10, h0, h0 + .72, .60; k(.45); m.t = (1, 1, 1); B, A = .27, [(-.27, y0), (-.27, y0 + .22), (-.19, y0 + .37), (0, y0 + .43), (.19, y0 + .37), (.27, y0 + .22), (.27, y0)]
    f0 = len(m.F); S = [(-l, y0), (-l, y0 + .30), (-.44, y1 - .10), (0, y1 + .06), (.44, y1 - .10), (l, y0 + .30), (l, y0)]; m.t = NEUVE; uv = lambda p: (p[0] + 2.3, p[1])
    for i in range(6): q = [A[i], A[i + 1], S[i + 1], S[i]]; m.ajoute([(x, y, zf) for x, y in q], [[0, 1, 2, 3]], [[uv(p) for p in q]], 'mur')
    m.franc.update({i: .60 for i in range(len(m.V), len(m.V) + 24)})
    for i in range(6): q = [S[i], S[i + 1]]; m.t = tuple(np.array((1.06, 1.02, .94)) * g.uniform(.94, 1.05)); m.ajoute([(*q[0], zf), (*q[1], zf), (*q[1], CZ - .55), (*q[0], CZ - .55)], [[0, 1, 2, 3]], [[(0, i * .3), (0, i * .3 + .3), (.5, i * .3 + .3), (.5, i * .3)]], 'mur')
    m.t = (.17, .11, .09); zi = zf + .34; nappe(m, [(x, y, zi) for x, y in A], [[6, 5, 4, 3, 2, 1, 0]])
    for i in range(6): m.t = (.42, .28, .22); q = [A[i], A[i + 1]]; nappe(m, [(*q[0], zf), (*q[1], zf), (*q[1], zi), (*q[0], zi)], [[3, 2, 1, 0]])
    m.t = BRAISE2; m.ajoute([(-.22, y0 + .02, zi - .02), (.22, y0 + .02, zi - .02), (.20, y0 + .13, zi - .01), (.05, y0 + .20, zi - .01), (-.08, y0 + .15, zi - .01), (-.20, y0 + .17, zi - .01)], [[5, 4, 3, 2, 1, 0]], None, 'uni'); m.t = (.95, .34, .10); m.ajoute([(-.26, y0 + .012, zf + .02), (.26, y0 + .012, zf + .02), (.22, y0 + .03, zi), (-.22, y0 + .03, zi)], [[3, 2, 1, 0]], None, 'uni')
    for i in range(7 if not LOIN[0] else 0): k(.55); a = math.pi * (i + .5) / 7; m.t = tuple(np.array((1.22, 1.12, .96)) * g.uniform(.84, 1.06)); pierre(m, (-math.cos(a) * .35, y0 + .14 + math.sin(a) * .36, zf - .02), (.155, .13, .13), g, 1, .08, .03, 'mur', rot([0, 0, 1], math.pi / 2 - a if a < 9 else 0))
    m.t = (.90, .88, .84); k(.5); bloc(m, (0, y0 + .01, zf - .16), (.98, .10, .38), g, 'roche')      # la tablette, où le pain attend
    # la cheminée, juste derrière la façade
    R = rangs([(y1 - .12, 0, CZ - .80, .24, .24), (y1 + .84, 0, CZ - .80, .17, .17)], .30); f0 = len(m.F); souche(m, R, g, lambda y, c: tuple(np.array(NEUVE) * g.uniform(.9, 1.05)), .30, .02, (.08, .07, .07)); par_blocs(m, f0, lambda h: k(.55 + .25 * min(1, max(0, (h - y1) / .8)))); k(.82); y = y1 + .84
    m.t = (.86, .84, .80); [bloc(m, (x, y + .06, CZ - .80 + z_), (.09, .14, .09), g, 'mur') for x in (-.13, .13) for z_ in (-.13, .13)]; bloc(m, (0, y + .16, CZ - .80), (.50, .07, .50), g, 'roche')
    # la planche aux pains et la panière, à gauche ; la réserve de fagots, à droite
    k(.88); X = 1.25; m.t = (.96, .78, .58); yb = Y(X, -1.15)
    for s in (-.50, .50): m.t = (.74, .58, .44); planche(m, (X, yb - .1, -1.15 + s), (X, yb + .80, -1.15 + s), .09, .30, g, haut=(1, 0, 0))
    m.t = (1.0, .82, .60); planche(m, (X, yb + .82, -1.80), (X, yb + .82, -.50), .44, .05, g)
    for i in range(3 if LOIN[0] else 5): k(.94); pain(m, X - .10 + .20 * (i % 2), yb + .845, -1.06 + .12 * i, .32 if i % 3 else .24, .075 if i % 3 else .10, g.uniform(-.3, .3), g)
    k(.90); xb = -1.42
    for i in range(3 if LOIN[0] else 11): j = i if i < 5 else i - 5 if i < 9 else i - 9; h = 0 if i < 5 else 1 if i < 9 else 2; r = .082; zz = -.50 + (j + .5 * h) * .172; m.t = tuple(np.array((.90, .74, .58)) * g.uniform(.78, 1.15)); yy = Y(xb, zz) + .08 + h * .145; tube(m, [(xb - .28, yy, zz), (xb + .28, yy, zz + g.uniform(-.02, .02))], r, 6, 'ecorce', g)
    if not LOIN[0]:                                                                # la pelle à pain, contre la façade
        k(.97); m.t = (1.0, .84, .62); a, b = np.array([-.86, .03, zf - .26]), np.array([-.74, 1.72, zf + .16]); d = (b - a) / np.linalg.norm(b - a); perche(m, a, b - d * .35, .020, g, 5); planche(m, b - d * .40, b, .26, .022, g, haut=(0, .2, -1))
    m.o = 0.; m.t = (1, 1, 1)


# ---- les dégâts : la cheminée tombe, puis la coupole s'ouvre comme un œuf, du côté de l'étal. Le socle tient.
part = lambda c: c[0] * .85 - (c[2] - CZ) * .75; COUP = ('roche', 'toile', 'uni', 'mur'); DG.LEVRES[0] = 0
DEGATS = {1: {1: [lambda c, mat: c[1] > 2.02 and abs(c[0]) < .4 and abs(c[2] - CZ + .8) < .4, lambda c, mat: mat == 'roche' and c[1] > HB + .3 and math.hypot(c[0] - .55, c[2] - CZ + .1) < .42],
              2: [lambda c, mat: mat in COUP and c[1] > HB + .16 + .35 * max(0, .35 - part(c)) and part(c) > -.12 + .22 * DG.bruit(np.round(c * 3)) and abs(c[0]) < 1.15 and abs(c[2] - CZ) < 1.4 and not (c[0] < -.2 and c[2] < CZ - 1.05), lambda c, mat: c[1] > HB + .75 and abs(c[0]) < .45 and c[2] < CZ - .4, DG.boite(.75, 1.75, .25, 1.4, -2.1, -.2)]}}
ECLATS = {1: [(1, (0, 2.2, CZ - .8), -3, .5), (1, (.6, 1.6, CZ - .1), 4), (2, (.3, 1.6, CZ), 12), (2, (.1, 1.5, CZ - .9), -5, .6), (2, (1.25, 1.0, -1.1), 5)]}


def tombe(d, m, g, n):
    d.etat(3); gravats(m, g, .55, -1.5, .4, 4, NEUVE, (.10, .18)); d.etat(5); D = [(0, .90), (.26, .90), (.50, .82), (.70, .66), (.84, .44)]; h0 = HB + .06
    for i in range(16):                                                            # l'envers de la coupole, noir de suie
        a, b = i / 16 * 6.2832, (i + 1) / 16 * 6.2832; c = P_(0, .9, (a + b) / 2)
        for j in range(4):
            if part(c) * D[j][1] / .9 < .02 - .10 * j: q = .55 - .09 * j; m.t = tuple(np.array((.34, .24, .18)) * g.uniform(.7, 1.2) * (1.2 - q)); nappe(m, [P_(h0 + D[j][0], D[j][1], a), P_(h0 + D[j][0], D[j][1], b), P_(h0 + D[j + 1][0], D[j + 1][1], b), P_(h0 + D[j + 1][0], D[j + 1][1], a)], [[0, 1, 2, 3]], 'toile')
    m.t = (.30, .25, .22); nappe(m, [P_(HB + .10, .86, i / 12 * 6.2832) for i in range(12)], [list(range(12))[::-1]], 'roche')
    for k in range(20): a, q = g.uniform(0, 6.28), .6 * math.sqrt(g.random()); eclat(m, (.1 + q * math.cos(a), HB + .14 + .10 * (1 - q), CZ + .05 + q * math.sin(a)), g.uniform(.05, .10), g, BRAISE if k % 4 == 0 else BRAISE2 if k % 4 == 1 else (.22, .19, .19), 'uni')
    for k in range(9): a = 1.0 + k * .28; m.t = tuple(np.array((.80, .62, .46) if k % 2 else NEUVE) * g.uniform(.7, 1)); pierre(m, (.86 * math.cos(a - 1.9), HB + .17, CZ + .86 * math.sin(a - 1.9)), (.17, .10, .14), g, 1, .2, .08, 'mur', rot([0, 1, 0], a))
    gravats(m, g, .65, -1.45, .8, 14, NEUVE, (.12, .24)); gravats(m, g, .9, -.9, .5, 7, (.84, .64, .48), (.10, .20))
    d.deplace(lambda c, mat, k: k == 2 and .75 < c[0] < 1.8 and c[2] < -.2 and mat == 'bois' and c[1] < 1.0, (1.25, .1, -1.15), (0, 0, 1), -.62, (.45, -.12, -.3), aussi=lambda p: (p[0], max(p[1], Y(p[0], p[2]) + .03), p[2])); [pain(m, x, Y(x, z) + .02, z, .30, .075, a, g) for x, z, a in ((1.9, -1.9, .4), (1.5, -2.3, 1.9), (2.3, -1.4, 2.8), (.9, -2.2, .9))]


if __name__ == '__main__':
    FUMEES += [(*monde(SITE, 0, HB + .75, CZ - 1.16), .62, 1.), (*monde(SITE, 0, HB + 1.75, CZ - .8), .60, .95), (*monde(SITE, 0, .45, CZ - RB - .1), .45, .7)]
    fabriquer('four', SITE, [int(a) for a in sys.argv[1:]] or [0, 1], niveau, trous(SITE, TROU), (DEGATS, tombe, ECLATS)); print('trous', trous(SITE, TROU), 'feu', monde(SITE, 0, HB + .2, CZ - .85), 'fumee', monde(SITE, 0, HB + .06 + .72 + 1.05, CZ - .8), 'base', ou_base(SITE))
