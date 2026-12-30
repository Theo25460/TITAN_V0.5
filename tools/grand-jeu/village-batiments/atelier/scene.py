"""La petite scène, près du feu : la ruine et un seul niveau, en deux étapes. Un tréteau de conteurs : un plancher rond, un rideau rayé, un soleil de bois qui se lève au-dessus.
usage : scene.py [0 1], puis node emballer.mjs scene
Repère du site : z négatif vers la caméra (le devant de la scène), x positif à gauche de l'écran. Aucun toit au-dessus de ceux qui jouent : la caméra les voit d'en haut."""
from commun import *
from commun import _tube, _planche
PATINE[0] = 1; PAS[0] = 12; SITE = 'scene'; RS, HS, ZB = 2.10, .50, .95                                          # le rayon du plancher, sa hauteur, le fond
HP = 3.05                                                                          # le haut des poteaux du fond, au-dessus du sol
PALE, BOIS, BLEU, OCRE, CREME = (.98, .80, .60), (.78, .60, .44), (.34, .48, .62), (.86, .64, .32), (1.02, .95, .80)
TROU = {1: (-.75, 1.75, .95, .50)}
Y = lambda x, z: float(W.lieu.hauteur(x, z)); bord = lambda x: math.sqrt(max(0, RS * RS - x * x))
CX = lambda i, n: (math.sin((i / n - .5) * math.pi) * RS, -math.cos((i / n - .5) * math.pi) * RS)      # le demi-cercle de devant, de droite à gauche


def soleil(m, g, c, r, te, casse=0, k=None, incl=0.):
    """Un demi-soleil : un disque de planches, des rayons longs et courts. c : le milieu du bas. casse : combien de rayons manquent."""
    R = rot([1, 0, 0], incl); q = lambda a, b, d=0.: np.array(c) + R @ np.array([a, b, d]); n = 3 if LOIN[0] else 8; A = [math.pi * i / n for i in range(n + 1)]
    if k: k(.70)
    v0 = len(m.V); m.t = te; m.ajoute([q(0, 0, -.05)] + [q(math.cos(a) * r, math.sin(a) * r, -.05) for a in A], [[0, i + 1, i + 2][::-1] for i in range(n)], None, 'bois'); m.t = tuple(np.array(te) * .6); m.ajoute([q(0, 0, .05)] + [q(math.cos(a) * r, math.sin(a) * r, .05) for a in A], [[0, i + 1, i + 2] for i in range(n)], None, 'bois')
    N = 5 if LOIN[0] else 9
    for i in range(N):
        if casse and i % 3 == 1: continue
        a = math.pi * (i + .5) / N; l = (.40 if i % 2 == 0 else .24) * r / .5
        if k: k(.75 + .012 * i)
        m.t = tuple(np.array(te) * g.uniform(.84, 1.12)); planche(m, q(math.cos(a) * (r + .03), math.sin(a) * (r + .03)), q(math.cos(a) * (r + l), math.sin(a) * (r + l)), .115 if i % 2 == 0 else .09, .05, g, haut=tuple(R @ np.array([0, 0, -1.])))
    if not LOIN[0]:                                                                # deux yeux fermés, un sourire
        m.t = (.36, .26, .18); [planche(m, q(s * .14 * r / .5 - .045, .20 * r / .5, -.065), q(s * .14 * r / .5 + .045, .20 * r / .5, -.065), .022, .02, g, haut=(0, 0, -1)) for s in (-1, 1)]
        for a, b in (((-.10, .115), (0, .085)), ((0, .085), (.10, .115))): planche(m, q(a[0] * r / .5, a[1] * r / .5, -.065), q(b[0] * r / .5, b[1] * r / .5, -.065), .022, .02, g, haut=(0, 0, -1))
    return v0


def plancher(m, g, k, garde=lambda i: True, te=PALE, N=14):
    n = 6 if LOIN[0] else N
    for i in range(n):
        if not garde(i): continue
        x = -RS + 2 * RS * (i + .5) / n; w = 2 * RS / n; k(.40 + .5 * i / n); t_ = (i * 7) % 5; m.t = tuple(np.array(te) * g.uniform(.74, 1.12) * np.array(((1, 1, 1), (.84, .84, .88), (1.06, .98, .86), (.92, .90, .90), (.74, .70, .66))[t_] if N == 14 else (1, 1, 1))); z0 = -bord(abs(x) - w * .1 if abs(x) > w else 0) + (.06 if LOIN[0] else 0); _planche(m, (x, HS, z0), (x, HS, ZB + .25 + g.uniform(-.03, .03)), w - .016, .06, g, seg=1)


def ruine(m, g):
    m.o = 0.; k = lambda u: None
    for x, z in ((-1.5, -.9), (1.45, -.95), (0, -1.75), (-1.6, .8), (1.6, .85)): y = Y(x, z); m.t = (.60, .54, .48); perche(m, (x, y - .2, z), (x + g.uniform(-.06, .06), y + g.uniform(.22, .52), z), .075, g, 6)
    n = 5 if LOIN[0] else 9                                                         # le plancher s'est affaissé d'un côté
    for i in range(n):
        if i in (3, 4) and not LOIN[0]: continue
        x = -RS + 2 * RS * (i + .5) / n; m.t = tuple(np.array((.62, .56, .50)) * g.uniform(.78, 1.12)); a, b = -bord(x) * g.uniform(.72, 1), 1.0 * g.uniform(.7, 1.1); h = lambda z: Y(x, z) + (.46 - .11 * (x + RS)) + g.uniform(-.05, .05); _planche(m, (x + g.uniform(-.08, .08), max(h(a), Y(x, a) + .05), a), (x, max(h(b), Y(x, b) + .05), b), 2 * RS / n - .05, .05, g, seg=1)
    for a, b in (((-.5, -.05, -1.2), (.45, .30, .1)), ((.1, .05, -1.9), (.7, .05, -.8)), ((1.5, .04, -1.7), (2.3, .06, -1.0))): m.t = tuple(np.array((.60, .54, .48)) * g.uniform(.8, 1.1)); planche(m, (a[0], Y(a[0], a[2]) + a[1] + .05, a[2]), (b[0], Y(b[0], b[2]) + b[1] + .05, b[2]), .26, .05, g)
    m.t = (.58, .52, .46); p, h = np.array([-1.55, Y(-1.55, 1.05) - .2, 1.05]), np.array([-1.25, Y(-1.55, 1.05) + 2.45, .92]); perche(m, p, h, .085, g, 6); perche(m, h - [.1, .18, 0], h + [1.35, -1.05, -.1], .06, g, 5)     # un poteau, sa traverse pendue
    d = h - [.06, .22, .02]; W.tissu(m, d, d + [.95, -.72, -.08], d + [.62, -1.55, -.10], d + [-.02, -1.25, -.02], .10, 1 if LOIN[0] else 3, g, (.44, .50, .54), 'toile', .16)
    c = (1.05, Y(1.05, -2.0) + .10, -1.95); m.t = (1, 1, 1); soleil(m, g, c, .44, (.62, .52, .36), 1, None, -1.05)
    for x, z in ((-1.0, .3), (.3, -.5), (1.3, .2)):
        for _ in range(0 if LOIN[0] else 2): m.t = tuple(np.array((.62, .66, .40)) * g.uniform(.8, 1.1)); s = g.uniform(.10, .2); xx, zz = x + g.uniform(-.3, .3), z + g.uniform(-.3, .3); pierre(m, (xx, Y(xx, zz) + s * .3, zz), (s * 1.4, s, s), g, 1, .2, .06, 'roche', rot([0, 1, 0], g.uniform(0, 3)))


def rideau(m, g, x0, x1, y0, y1, z, k, n):
    """Des lés, un bleu, un crème, avec leurs plis ; le bas remue un peu. n : combien de lés."""
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n; k(.35 + .25 * i / n); te = tuple(np.array(BLEU if i % 2 == 0 else CREME) * g.uniform(.94, 1.06)); m_ = (a + b) / 2; p = .07 if not LOIN[0] else 0; v0 = len(m.V); m.t = te
        if LOIN[0]: nappe(m, [(a, y0, z), (b, y0, z), (b, y1, z), (a, y1, z)], [[3, 2, 1, 0]], 'toile')
        else: nappe(m, [(a, y0 + .02 * math.sin(i), z), (m_, y0, z - p * 1.5), (b, y0 + .02 * math.sin(i + 1), z), (b, y1, z), (m_, y1, z - p * .5), (a, y1, z)], [[5, 4, 1, 0], [4, 3, 2, 1]], 'toile', [[(0, 1.4), (.2, 1.4), (.2, 0), (0, 0)], [(.2, 1.4), (.4, 1.4), (.4, 0), (.2, 0)]])
        for q in range(v0, len(m.V)): h_ = 1 - (m.V[q][1] - y0) / (y1 - y0); m.T[q] = tuple(np.array(m.T[q]) * (1 - np.array((.30, .33, .40)) * max(0, h_ - .55) * 1.3 - .16 * (abs(m.V[q][0] - m_) > .01 and not LOIN[0])))      # le bas a traîné dans la poussière, les plis sont plus sombres
        m.franc = getattr(m, 'franc', {}); m.franc.update({q: .66 for q in range(v0, len(m.V))})


def guirlande(m, g, a, b, creux, n, k):
    a, b = np.array(a, float), np.array(b, float); q = lambda t: a + (b - a) * t - [0, creux * 4 * t * (1 - t), 0]; m.t = (.70, .60, .44); T = [q(i / 5) for i in range(6)] if not LOIN[0] else [a, q(.5), b]; _tube(m, T, [.012] * len(T), 3, 'uni', g, bouts=False)
    for i in range(0 if LOIN[0] else n): t = (i + .5) / n; p, d = q(t), (b - a) / np.linalg.norm(b - a) * .11; k(.9 + .006 * i); m.t = tuple(np.array((OCRE, CREME, BLEU)[i % 3]) * g.uniform(.92, 1.08)); v0 = len(m.V); nappe(m, [p - d, p + d, p + [0, -.25, .02 * math.sin(i * 2.)]], [[0, 1, 2]], 'uni'); m.franc.update({v: .8 for v in range(v0, len(m.V))})


def niveau(m, g, n):
    if n == 0: ruine(m, g); return
    def e(j):
        def f(u=0.): m.o = (.02 + .33 * u) if j == 1 else (.58 + .40 * u)             # deux journées : le plancher, puis le rideau et le soleil
        return f
    k = e(1); m.franc = {}
    for x, z in ((-1.35, -.9), (1.35, -.9), (0, -1.6), (-1.6, .8), (1.6, .8), (0, .85)) if not LOIN[0] else (): k(.05); y = Y(x, z); m.t = BOIS; tube(m, [(x, y - .1, z), (x, HS - .05, z)], [.085, .08], 6, 'ecorce', g, uL=.8, bouts=False)
    nb = 5 if LOIN[0] else 12; P_ = [CX(i, nb) for i in range(nb + 1)]; P_ = [(-RS, ZB + .1)] + P_ + [(RS, ZB + .1)]                        # le tour, en planches debout, peintes en bas
    for i in range(len(P_) - 1):
        (x0, z0), (x1, z1) = P_[i], P_[i + 1]; L = math.hypot(x1 - x0, z1 - z0); r = .985
        for j in range(1 if LOIN[0] else max(1, round(L / .30))):
            c = 1 if LOIN[0] else max(1, round(L / .30)); u = (j + .5) / c; x, z = (x0 + (x1 - x0) * u) * r, (z0 + (z1 - z0) * u) * r; k(.20 + .012 * i); m.t = tuple(np.array(BLEU if (i * 3 + j) % 2 else (.44, .58, .70)) * g.uniform(.86, 1.10)); v0 = len(m.V); _planche(m, (x, Y(x, z) - .10, z), (x, HS - .03, z), L / c - .012, .035, g, haut=((z1 - z0) / L, 0, -(x1 - x0) / L), seg=1); m.franc.update({v: .62 for v in range(v0, len(m.V))})
    v0 = len(m.V); plancher(m, g, k); m.franc.update({v: .72 for v in range(v0, len(m.V))})
    for i in range(2):                                                             # deux marches, à gauche du devant
        a = .78; r = RS + .20 + .30 * i; h = HS * (.66 - .33 * i); x, z = math.sin(a) * r, -math.cos(a) * r; t = np.array([math.cos(a), 0, math.sin(a)]) * .42; k(.95); m.t = tuple(np.array(PALE) * g.uniform(.86, 1.05)); c = np.array([x, h, z]); planche(m, c - t, c + t, .30, .06, g); m.t = BOIS; [LOIN[0] or planche(m, (*(c + t * s)[:1], Y(x, z) - .1, (c + t * s)[2]), c + t * s - [0, .03, 0], .26, .05, g, haut=(t[0], 0, t[2])) for s in (-.85, .85)]
    k = e(2); y0, xp = HS, 1.72
    for s in (-1, 1): k(.05); m.t = BOIS; tube(m, [(s * xp, Y(s * xp, ZB) - .2, ZB), (s * xp, 1.6, ZB), (s * xp, HP, ZB)], [.095, .085, .075], 6, 'ecorce', g, uL=.8); k(.15); m.t = PALE; planche(m, (s * xp, HP - .62, ZB), (s * (xp - .55), HP - .08, ZB), .09, .09, g)
    for y, w in ((HP - .04, .15), (HS + .16, .09)): k(.2); m.t = PALE; planche(m, (-xp - .22 * (w > .1), y, ZB), (xp + .22 * (w > .1), y, ZB), w, w, g)
    rideau(m, g, -xp + .10, xp - .10, HS + .10, HP - .16, ZB - .10, k, 5 if LOIN[0] else 9)
    for i in range(0 if LOIN[0] else 11):                                          # la frise du haut, en festons
        a, b = -xp + 2 * xp * i / 11, -xp + 2 * xp * (i + 1) / 11; k(.62); m.t = tuple(np.array(OCRE if i % 2 else (.96, .78, .46)) * g.uniform(.94, 1.06)); v0 = len(m.V); z = ZB - .20; nappe(m, [(a, HP - .02, z), (b, HP - .02, z), (b, HP - .24, z), ((a * .7 + b * .3), HP - .36, z), ((a * .3 + b * .7), HP - .36, z), (a, HP - .24, z)], [[5, 3, 4, 2, 1, 0]], 'toile'); m.franc.update({v: .8 for v in range(v0, len(m.V))})
    m.franc.update({v: .85 for v in range(soleil(m, g, (0, HP + .05, ZB - .02), .62, (1.10, .80, .36), 0, k), len(m.V))})
    # deux perches devant, une guirlande, les petites lampes de la rampe
    F = [(-1.92, -.72), (1.92, -.72)]
    for x, z in F: k(.80); m.t = BOIS; perche(m, (x * 1.06, Y(x, z) - .2, z * 1.06), (x * 1.06, 2.75, z * 1.06), .045, g, 5)
    for x, z in F: s = 1 if x > 0 else -1; guirlande(m, g, (x * 1.06, 2.70, z * 1.06), (s * xp, HP - .08, ZB), .22, 7, k)
    guirlande(m, g, (F[0][0] * 1.06, 2.70, F[0][1] * 1.06), (F[1][0] * 1.06, 2.70, F[1][1] * 1.06), .38, 13, k)
    for i in range(0 if LOIN[0] else 5):
        a = (i - 2) * .36; x, z = math.sin(a) * (RS - .16), -math.cos(a) * (RS - .16); k(.93); m.t = (.50, .42, .30); v0 = len(m.V); _tube(m, [(x, HS + .03, z), (x, HS + .13, z)], [.075, .055], 6, 'uni', g); m.t = BRAISE; bloc(m, (x, HS + .17, z), (.06, .09, .06), g); m.t = (.60, .47, .28); d = np.array([math.sin(a), 0, -math.cos(a)]); t = np.array([math.cos(a), 0, math.sin(a)]); c = np.array([x, HS + .03, z]) + d * .09
        nappe(m, [c - t * .12, c + t * .12, c + t * .14 + [0, .16, 0], c + [0, .24, 0], c - t * .14 + [0, .16, 0]], [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0]], 'uni')
    k(.96); m.t = (.86, .70, .54); tube(m, [(.7, HS + .02, -.35), (.7, HS + .462, -.35)], [.185, .175], 9, 'ecorce', g, uL=.8, bouts=False); m.t = (1.15, .94, .70); tube(m, [(.7, HS + .458, -.35), (.7, HS + .480, -.35)], [.172, .168], 9, 'bois', g)      # le billot de celle qui joue
    # deux bancs de rondins, pour ceux qui écoutent
    for x, z, a in ((-1.25, -3.55, .16), (1.25, -3.55, -.16)):
        k(.97); d = np.array([math.cos(a), 0, math.sin(a)]) * .78; y = Y(x, z); c = np.array([x, y + .40, z]); m.t = (1.0, .82, .62); planche(m, c - d, c + d, .30, .09, g); m.t = (.80, .66, .52); [tube(m, [c + d * s - [0, .5, 0], c + d * s - [0, .04, 0]], [.13, .125], 7, 'ecorce', g, uL=.8, bouts=False) for s in (-.7, .7)]
    m.o = 0.; m.t = (1, 1, 1)


# ---- les dégâts : un poteau casse, le soleil tombe sur le plancher crevé, le rideau s'affale. Le poteau de droite et la moitié du rideau tiennent.
guir = lambda c, mat: mat in ('uni', 'toile') and c[1] > 1.9 and c[2] < ZB - .35
DEGATS = {1: {1: [lambda c, mat: mat == 'toile' and -.95 < c[0] < -.2 and .4 < c[1] < 2.5 and c[2] > ZB - .3, lambda c, mat: guir(c, mat) and c[2] < -.5],
              2: [lambda c, mat: mat == 'toile' and c[0] > -.95 and c[2] > ZB - .4 and c[1] > .5, lambda c, mat, t: mat == 'ecorce' and c[0] > 1.5 and c[2] > .7 and t > 2, lambda c, mat, t: mat == 'bois' and c[1] > HP - .5 and c[2] > .6, lambda c, mat: guir(c, mat) and c[0] > -1.4, lambda c, mat, t: mat == 'ecorce' and c[0] > 1.8 and c[2] < -.4 and t > 2, lambda c, mat, t: mat == 'bois' and abs(c[1] - HS) < .1 and .15 < c[0] < 1.1 and t > 1.4,
                  lambda c, mat, t: mat in ('bois', 'toile') and c[1] < HS and .25 < c[0] < 1.0 and c[2] < -1.4 and t < .9]}}
ECLATS = {1: [(1, (.3, 2.5, -.7), 5), (2, (0, HP + .6, ZB), 6), (2, (.6, HS, -.6), 2), (2, (.6, .3, -1.9), 3), (2, (1.5, HP - .3, ZB), 1)]}


def tombe(d, m, g, n):
    def pan(x, y0, l, w, te, z):                                                  # un lambeau de rideau, déchiré en biais
        m.t = tuple(np.array(te) * g.uniform(.85, 1)); nappe(m, [(x, y0, z), (x + w, y0, z), (x + w * .9, y0 - l * .5, z - .08), (x + w * .5, y0 - l, z - .03), (x + w * .1, y0 - l * .62, z - .10)], [[4, 3, 2, 1, 0]], 'toile', [[(0, l * .6), (w / 2, l), (w, l / 2), (w, 0), (0, 0)]])
    d.etat(3); pan(-.92, HP - .16, .9, .34, BLEU, ZB - .12); pan(-.55, HP - .16, .55, .33, CREME, ZB - .12)
    d.etat(5); drap = lambda c, mat, k: k in (1, 2) and mat == 'toile' and c[2] > ZB - .4 and c[1] > .5
    d.deplace(drap, (0, HS + .1, ZB - .1), (1, 0, 0), -1.5, (.1, .02, -.05), aussi=lambda p: (p[0], HS + .06 + .16 * max(0, math.sin(p[0] * 4.2 + 1)) * (1 + .6 * math.sin(p[2] * 3)) + .05 * math.sin(p[2] * 7), ZB - .1 + (p[2] - ZB + .1) * .62), trous=.10)
    # le soleil, debout de travers, planté dans le plancher
    d.deplace(lambda c, mat, k: k == 2 and mat == 'bois' and c[1] > HP + .02 and c[2] > .6, (0, HP + .05, ZB), (.12, 0, 1), -.55, (-.25, -HP + HS - .02, -1.15)); poutre(m, g, (1.72, -.1, ZB), (1.66, 1.35, ZB), .17, BOIS, .5); poutre(m, g, (1.75, HS + .15, .5), (.45, Y(.4, -2.6) + .2, -2.6), .15, BOIS, .4)
    poutre(m, g, (-1.94, HP - .04, ZB), (-.35, HP - .22, ZB), .15, PALE, .5); poutre(m, g, (-.1, 1.2, ZB - .05), (1.6, HS + .12, ZB - .3), .14, PALE, .4); pan(-1.0, HP - .30, 1.2, .36, CREME, ZB - .12); pan(-.68, HP - .32, .6, .34, BLEU, ZB - .12)
    for x in (.32, .62, .92): z = -bord(x) + .2; poutre(m, g, (x, HS, ZB + .1), (x, HS - .05, -.15 - .3 * g.random()), .20, PALE, .35); poutre(m, g, (x, HS, z), (x + .03, HS - .16, z + .5 + .3 * g.random()), .20, PALE, .3)
    poutre(m, g, (2.03, -.2, -.76), (2.0, .75, -.74), .08, BOIS, .25); poutre(m, g, (2.3, Y(2.3, -1.2) + .06, -1.2), (1.5, Y(1.5, -2.7) + .08, -2.8), .08, BOIS, .3); bris(m, g, .9, -2.6, .8, 8, PALE, (.4, 1.0), (.18, .035), .4); bris(m, g, .6, -2.4, .5, 4, BLEU, (.3, .5), (.2, .03))
    T = [(1.7, Y(1.7, -2.4) + .04, -2.4), (.6, Y(.6, -2.9) + .05, -3.0), (-.7, Y(-.7, -2.6) + .04, -2.7), (-1.9, .9, -.9), (-2.03, 2.6, -.76)]; m.t = (.70, .60, .44); tube(m, [np.array(p, float) for p in T], [.013] * 5, 3, 'uni', g, bouts=False)
    for i in range(9): p = np.array(T[i // 4], float) + (np.array(T[i // 4 + 1]) - T[i // 4]) * ((i % 4 + .5) / 4); m.t = tuple(np.array((OCRE, CREME, BLEU)[i % 3]) * g.uniform(.85, 1)); nappe(m, [p + [-.11, .01, 0], p + [.11, .01, 0], p + [.03, .015, -.24]], [[0, 1, 2]], 'toile')


if __name__ == '__main__':
    fabriquer('scene', SITE, [int(a) for a in sys.argv[1:]] or [0, 1], niveau, trous(SITE, TROU), (DEGATS, tombe, ECLATS)); m = P()
    with place(m, SITE): print('sol', {q: round(Y(*q), 3) for q in ((0, -.3), (0, -3.55), (-1.25, -3.55), (1.25, -3.55), (0, -2.6), (2, -2))})
    print('trous', trous(SITE, TROU), 'base', ou_base(SITE))
