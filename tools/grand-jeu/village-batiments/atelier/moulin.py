"""Le moulin à vent, au bord du lac : la ruine et un seul niveau, en deux étapes. Les ailes sont une pièce à part, moulin-ailes, que le jeu fait tourner.
usage : moulin.py [0 1], puis node emballer.mjs moulin
Repère du site : z négatif vers la caméra (les ailes, la porte), x positif à gauche de l'écran."""
from commun import *
from commun import _tube, _planche
from four import P_ as _p
PATINE[0] = 1
SITE = 'moulin'; N = 14; RB, RH, HT = 1.95, 1.38, 5.0                                # rayon au pied, en haut de la tour, hauteur
MOYEU = (0., 5.62, -1.98); LA = 3.35                                                   # le milieu des ailes, leur longueur
CHAUX, BLEU, BOIS = (.98, .93, .84), (.32, .44, .50), (.66, .54, .42)
TROU = {1: (.35, 7.0, -.35, .85)}
S0 = .75                                                                        # la berge descend vers le lac : la porte est de plain-pied avec le haut
Y = lambda x, z: float(W.lieu.hauteur(x, z)) - S0; ray = lambda y: RB + (RH - RB) * min(1.05, max(-.4, y / HT))
P_ = lambda y, r, a: (math.sin(a) * r, y, -math.cos(a) * r)


def tour_(m, g, H, te, k=None, blanc=None):
    """La tour ronde, rang par rang. H(i) : la hauteur du mur à l'angle i."""
    n = 8 if LOIN[0] else N; pas = [-2.0, -.2] + [.55 + .68 * j for j in range(8)]; pas = pas[::2] + [HT] if LOIN[0] else pas; top = [H(i / n) for i in range(n + 1)]; o = g.uniform(0, 3, 2)
    B = lambda i, y: tuple(np.array(P_(y, ray(y), i / n * 2 * math.pi)) + (np.array([bruit3(np.array([[i % n * 1.3, y * 1.9, q]]), 2)[0] for q in (1, 5, 9)]) * .035 if not LOIN[0] else 0))
    for i in range(n):
        for j in range(len(pas) - 1):
            a, b = pas[j], pas[j + 1]; b0, b1 = min(b, top[i]), min(b, top[(i + 1) % n if i + 1 == n else i + 1])
            if b0 <= a and b1 <= a: continue
            if k: k(max(0, a / HT), i)
            L = 2 * math.pi * RB / n; V = [B(i, a), B(i + 1, a), B(i + 1, max(b1, a)), B(i, max(b0, a))]; crepi = blanc and a > 1.; m.t = tuple(np.array(CHAUX) * g.uniform(.96, 1.03)) if crepi else te(a, i / n)
            if crepi and not LOIN[0]: continue                                     # de près, le blanc est dessiné par enduit()
            if crepi: m.franc = getattr(m, 'franc', {}); m.franc.update({len(m.V) + q: .80 for q in range(4)})
            elif blanc: V = [(x * 1.045, y, z * 1.045) for x, y, z in V]
            m.ajoute(V, [[3, 2, 1, 0]], [[(i * L + o[0], max(b0, a)), (i * L + L + o[0], max(b1, a)), (i * L + L + o[0], a), (i * L + o[0], a)]], 'toile' if crepi else 'mur', True)
    if blanc: y = pas[2] if LOIN[0] else pas[3]; k(.27, 0); m.t = (.94, .90, .82); _tube(m, [(0, y - .02, 0), (0, y + .03, 0)], [ray(y) * 1.055, ray(y) * .99], n if n > 8 else 8, 'roche', g, bouts=False)
    return n, top


def enduit(m, g, k):
    """Le mur blanchi, de près : bosselé à la truelle, les couches de chaux qui se recouvrent, l'eau qui a coulé sous le toit et sous les fenêtres, le bas humide."""
    if LOIN[0]: return
    A, R = 52, 15; y0, y1 = 1.20, HT; a = np.arange(A) / A * 2 * math.pi; y = np.linspace(y0, y1, R); aa, yy = (q.ravel() for q in np.meshgrid(a, y)); r = np.array([ray(q) for q in yy]); p = np.stack([np.sin(aa) * r, yy, -np.cos(aa) * r], 1); n = lambda f, q, e=(1, 1, 1): bruit3(p * f * np.array(e), q)
    couche = np.clip((n(1.5, 3) + .35 * n(3.6, 4)) * 5 - .3, 0, 1); d = .050 * n(1.25, 1) + .026 * n(3.1, 2) + .030 * couche
    coule = np.zeros(len(p)); c = np.array(CHAUX) * np.array([1.02, 1.03, 1.05])
    for q in range(A):
        l, w = g.uniform(.10, .95) ** 1.3, g.uniform(.15, 1.); coule[aa == a[q]] += w * np.exp(-(y1 - .18 - y) / max(l, .16))
    for fa, fy in ((-.62, 3.0), (.55, 3.6)):
        for s_ in (-.26, .24): e = np.abs(aa - (fa + s_ / ray(fy)) % (2 * math.pi)); coule += .75 * np.exp(-(e / .055) ** 2) * (yy < fy) * np.exp(-(fy - yy) / .38)
    bas = np.clip(1 - (yy - y0) / (.42 + .30 * n(2.2, 7)), 0, 1); T = c * (1 + .055 * n(1.1, 5) + .035 * n(4.2, 6))[:, None] * (1 + couche * .055)[:, None]
    T *= 1 - np.clip(coule, 0, 1)[:, None] * np.array([.34, .40, .50]); T *= 1 - bas[:, None] * np.array([.36, .31, .48])
    v0 = len(m.V); F, U = [], []; L = 12. / A                                              # un nombre entier d'images : pas de couture
    for j in range(R - 1):
        for i in range(A): i1 = (i + 1) % A; F.append([(j + 1) * A + i, (j + 1) * A + i1, j * A + i1, j * A + i]); U.append([(i * L, y[j + 1]), (i * L + L, y[j + 1]), (i * L + L, y[j]), (i * L, y[j])])
    m.t = (1, 1, 1); m.ajoute([P_(q, R_ + e, b) for q, R_, e, b in zip(yy, r, d, aa)], F, U, 'toile', True); m.franc = getattr(m, 'franc', {})
    for i in range(len(p)): m.O[v0 + i] = .20; m.T[v0 + i] = tuple(T[i]); m.franc[v0 + i] = .72


def meule(m, c, r, e, ax, g, te=(.86, .84, .80)):
    c, ax = np.array(c, float), np.array(ax, float) / np.linalg.norm(ax); m.t = te; n = 7 if LOIN[0] else 14; _tube(m, [c - ax * e / 2, c + ax * e / 2], [r, r], n, 'roche', g); m.t = (.13, .12, .12); _tube(m, [c - ax * e * .56, c + ax * e * .56], [r * .16] * 2, 5, 'uni', g)


def sac(m, x, z, s, g, y=None):
    y = Y(x, z) if y is None else y; m.t = tuple(np.array((.86, .76, .60)) * g.uniform(.80, 1.06)); q = [(0, .20), (.12, .27), (.34, .25), (.50, .13), (.55, .055), (.62, .10)]; q = [q[0], q[2], q[5]] if LOIN[0] else q; tube(m, [(x + .02 * i, y + a * s, z) for i, (a, _) in enumerate(q)] if not LOIN[0] else [(x, y, z), (x, y + .6 * s, z)], [b * s for _, b in q] if not LOIN[0] else [.27 * s, .12 * s], 7, 'toile', g)


def bras(m, g, a, long_, toile=True, casse=0., k=None):
    """Une aile : sa perche, son treillis, sa toile. Dessinée autour du moyeu, dans le plan x, y."""
    u, v = np.array([math.sin(a), math.cos(a), 0]), np.array([math.cos(a), -math.sin(a), 0]); f = np.array([0, 0, 1.]); Q = lambda r, s, d=0.: u * r + v * s + f * (d + .10 * s); te = lambda c: tuple(np.array(c) * g.uniform(.86, 1.12)); fin = long_ * (1 - casse)
    m.t = te((.92, .74, .56)); planche(m, Q(-.10, 0), Q(fin, 0), .13, .12, g, haut=f)
    if casse: return
    for s in (.36, .72): m.t = te((1.0, .82, .62)); planche(m, Q(.75, s, .02), Q(fin - .03, s, .02), .05, .045, g, haut=f)
    for i in range(3 if LOIN[0] else 9): r = .75 + (fin - .85) * i / (2 if LOIN[0] else 8); m.t = te((1.0, .82, .62)); planche(m, Q(r, -.16, .01), Q(r, .76, .03), .05, .04, g, haut=f)
    if toile: n = 1 if LOIN[0] else 3; m.t = (1, 1, 1); W.tissu(m, Q(.80, .05, -.05), Q(fin - .06, .05, -.05), Q(fin - .06, .72, -.02), Q(.80, .72, -.02), -.0, n, g, (1.12, 1.02, .84))


def ruine(m, g):
    m.o = 0.; H = lambda a: 1.25 + 1.55 * max(0, math.cos((a - .60) * 2 * math.pi)) + .30 * math.sin(a * 31) * min(1, 4 * min(a % 1, 1 - a % 1)) - .95 * math.exp(-(min(a % 1, 1 - a % 1) / .09) ** 2); te = lambda y, a: tuple(np.array(VIEILLE) * g.uniform(.80, 1.05) * (np.array([.90, 1.0, .78]) if y < 0 else 1)); n, top = tour_(m, g, H, te)
    for i in range(n):                                                             # l'épaisseur du mur, puis sa face du dedans
        a, b = i / n * 2 * math.pi, (i + 1) / n * 2 * math.pi; h0, h1 = top[i], top[i + 1] if i + 1 < n else top[0]; r = lambda y: ray(y) - .42; m.t = tuple(np.array((.84, .88, .66)) * g.uniform(.86, 1.05)); m.ajoute([P_(h0, ray(h0), a), P_(h1, ray(h1), b), P_(h1 - .05, r(h1), b), P_(h0 - .05, r(h0), a)], [[3, 2, 1, 0]], [[(0, i * .8), (0, i * .8 + .8), (.4, i * .8 + .8), (.4, i * .8)]], 'mur'); m.t = (.52, .48, .44); nappe(m, [P_(h0 - .05, r(h0), a), P_(h1 - .05, r(h1), b), P_(-.1, r(0), b), P_(-.1, r(0), a)], [[3, 2, 1, 0]], 'mur', [[(i, h0), (i + .8, h1), (i + .8, 0), (i, 0)]])
    m.t = (.60, .62, .40); m.ajoute([(0, .20, 0)] + [P_(.05, 1.55, i / 9 * 6.2832) for i in range(9)], [[0, 1 + (i + 1) % 9, 1 + i] for i in range(9)], None, 'roche')
    meule(m, (1.75, Y(1.75, -1.7) + .30, -1.75), .62, .20, (.35, .85, -.45), g, (.80, .80, .74)); m.t = (1, 1, 1)
    for _ in range(3 if LOIN[0] else 15): a, r = g.uniform(-1.6, 1.2), g.uniform(1.9, 2.7); x, z = math.sin(a) * r, -math.cos(a) * r; s = g.uniform(.14, .34); m.t = tuple(np.array(VIEILLE) * g.uniform(.74, 1.05)); pierre(m, (x, Y(x, z) + s * .3, z), (s * 1.4, s, s), g, 1, .2, .06, 'mur', rot([0, 1, 0], g.uniform(0, 3)))
    # une aile cassée, couchée contre le mur
    A, B = np.array([-2.55, Y(-2.55, -1.6) + .05, -1.75]), np.array([-1.05, 2.75, -1.25]); d = B - A; L = np.linalg.norm(d); d /= L; s = np.cross(d, [0, .2, -1.]); s /= np.linalg.norm(s); m.t = (.56, .48, .42); planche(m, A, B, .13, .12, g)
    for i in range(3 if LOIN[0] else 7): p = A + d * L * (.10 + .125 * i); l = (.62, .60, .30, .64, .18, .58, .40)[i]; m.t = tuple(np.array((.62, .52, .44)) * g.uniform(.8, 1.1)); planche(m, p - s * .1, p + s * l, .05, .04, g)
    m.t = (.58, .49, .42); planche(m, A + d * L * .1 + s * .56, A + d * L * .52 + s * .56, .05, .04, g)


def niveau(m, g, n):
    v0 = len(m.V); (ruine if n == 0 else entier)(m, g)
    for i in range(v0, len(m.V)): m.V[i] = (m.V[i][0], m.V[i][1] + S0, m.V[i][2])


def entier(m, g):
    def e(j):
        def f(u=0.): m.o = (.02 + .33 * u) if j == 1 else (.58 + .40 * u)             # deux journées : la tour, puis le chapeau et ce qui l'entoure
        return f
    k = e(1); te = lambda y, a: tuple((np.array(VIEILLE) * .98 if y < 1.1 + .6 * math.sin(a * 21) else np.array(CHAUX)) * g.uniform(.93, 1.05)); f0 = len(m.F); tour_(m, g, lambda a: HT, te, lambda h, i: k(min(1, h + .04 * (i % 3))), True)
    enduit(m, g, k); m.monte = (len(m.V), 5.6)                                      # le mur monte rang par rang
    m.garde = getattr(m, 'garde', set()) | set(range(f0, len(m.F)))  # le fond de la tour se voit tant que le toit manque
    for a, y in ((-.95, 1.75), (-.22, 4.35), (.92, 2.5), (1.35, 4.0), (-1.5, 3.3)):  # par endroits la chaux est tombée, la pierre se voit
        for _ in range(0 if LOIN[0] else 5): k(1.); b, h = a + g.uniform(-.14, .14), y + g.uniform(-.22, .22); m.t = tuple(np.array(NEUVE) * g.uniform(.80, 1.02)); pierre(m, P_(h, ray(h) - .072, b), (g.uniform(.20, .32), g.uniform(.13, .19), .12), g, 1, .1, .03, 'mur', rot([0, 1, 0], -b))
    z = lambda y: -ray(y) * (1.05 if y < 1.3 else 1.045) - .07; k(.3); W_ = 1.96                                      # la porte, son cadre, son seuil
    m.t = (.10, .09, .10); nappe(m, [(-.50, -.02, z(0)), (.50, -.02, z(0)), (.50, W_ - .25, z(W_)), (0, W_ + .08, z(W_)), (-.50, W_ - .25, z(W_))], [[4, 3, 2, 1, 0]])
    k = e(2); k(.62)
    for i in range(2 if LOIN[0] else 4): w = .92 / (2 if LOIN[0] else 4); x = -.46 + w * (i + .5); m.t = tuple(np.array(BLEU) * g.uniform(.86, 1.12)); _planche(m, (x, .02, z(0) - .04), (x, W_ - .10 - .2 * abs(x), z(W_) - .06), w - .015, .05, g, haut=(0, 0, 1), seg=1)
    k = e(1)
    for s in (-1, 1): k(.35); m.t = (1.02, .96, .86); [pierre(m, (s * .60, .22 + .42 * i, z(.22 + .42 * i) + .02), (.20 if i % 2 else .28, .38, .22), g, 1, .06, .03, 'mur') for i in range(0 if LOIN[0] else 5)]
    m.t = (.92, .74, .56); k(.4); planche(m, (-.74, W_ + .12, z(W_) - .02), (.74, W_ + .12, z(W_) - .02), .20, .17, g)
    for i in range(3): zz = -RB - .24 - .40 * i; yy = Y(0, zz); m.t = tuple(np.array(W.DALLE) * g.uniform(.95, 1.12)); k(.15); bloc(m, (g.uniform(-.05, .05), max(yy + .05, -.02), zz), (1.24 + .10 * (i % 2), .22, .39), g, 'roche', g.uniform(-.05, .05))
    for a, y in ((-.62, 3.0), (.55, 3.6)):                                        # deux fenêtres à volets, tournées vers le village
        k(1.); c, s = math.cos(a), math.sin(a); r = ray(y) + .05; o = np.array(P_(y, r, a)); t = np.array([c, 0, s]); N_ = np.array([s, 0, -c]); F = lambda x, yy, d=0.: tuple(o + t * x + [0, yy, 0] + N_ * d); v0 = len(m.V); m.t = VITRE_[2]; nappe(m, [F(-.22, 0, .03), F(.22, 0, .03), F(.22, .56, .0), F(-.22, .56, .0)], [[3, 2, 1, 0]]); m.T[v0:] = [VITRE_[2]] * 2 + [VITRE_[3]] * 2; m.franc = getattr(m, 'franc', {}); m.franc.update({q: .85 for q in range(v0, len(m.V))}); m.t = (.72, .56, .40); [LOIN[0] or planche(m, F(*q_), F(*w_), .035, .03, g, haut=N_) for q_, w_ in (((0, 0, .04), (0, .56, .02)), ((-.22, .30, .04), (.22, .30, .04)))]; m.t = (.90, .72, .54); planche(m, F(-.34, -.05, .06), F(.34, -.05, .06), .16, .07, g); planche(m, F(-.32, .62, .02), F(.32, .62, .02), .12, .09, g); m.t = BLEU; [planche(m, F(q * .36, -.02, .05), F(q * .36, .58, .02), .24, .04, g, haut=N_) for q in (-1, 1)]
    # le chapeau : un cône de bardeaux qui déborde, et l'arbre des ailes
    k = e(2); n_ = 8 if LOIN[0] else 12; ch = [(HT - .10, RH + .34), (HT + .52, 1.30), (HT + 1.12, .86), (HT + 1.66, .42), (HT + 2.05, .02)]; ch = [ch[0], ch[2], ch[4]] if LOIN[0] else ch
    prof = lambda y: float(np.interp(y, [q[0] for q in ch], [q[1] for q in ch])); K = 3 if LOIN[0] else 8; ys = np.cumsum(np.r_[0, g.uniform(.8, 1.2, K)]); ys = ch[0][0] + (ch[-1][0] - ch[0][0]) * ys / ys[-1]
    for j in range(K):                                                             # des rangs de bardeaux courts, inégaux, qui se recouvrent ; quelques-uns cassés, d'autres remplacés
        y0, y1 = ys[j], ys[j + 1]; r0 = prof(y0); N_ = max(5, round((9 if LOIN[0] else 24) * (r0 / ch[0][1]) ** .75)); U = np.cumsum(np.r_[0, g.uniform(.6, 1.45, N_)]); U = U / U[-1] * 6.2832 + g.uniform(0, 6)
        for i in range(N_):
            a, b = U[i], U[i + 1]; c_ = g.random(); casse = c_ < .06 and not LOIN[0]; yb = y0 - (y1 - y0) * (g.uniform(.10, .34) - .40 * casse); yt = min(ch[-1][0], y1 + (y1 - y0) * .22); d = g.uniform(.020, .055); rb, rt = prof(y0) + (y0 - yb) * (ch[0][1] - ch[1][1]) / (ch[1][0] - ch[0][0]) + d, prof(yt) + .004; k(.05 + .5 * j / K); t_ = g.random()
            m.t = tuple(np.array((.66, .66, .66)) * g.uniform(.70, 1.14) * np.array((.94, 1.0, 1.08) if t_ < .4 else (1.12, .98, .84) if t_ < .68 else (.72, .66, .62) if t_ < .84 else (1.26, 1.10, .90) if t_ > .95 else (1, 1, 1))); e_ = g.uniform(-.03, .03)
            q = [P_(yb + e_, rb, a), P_(yb - e_, rb, b), P_(yt, rt, b), P_(yt, rt, a)]; w = g.uniform(0, 4); L = r0 * (b - a); H_ = math.dist((yb, rb), (yt, rt)); m.ajoute(q, [[3, 2, 1, 0]], [[(w + H_, w + L), (w + H_, w), (w, w), (w, w + L)]], 'bois')
            if not LOIN[0]: o_ = [P_(yb + e_ - .02, rb - .05, a), P_(yb - e_ - .02, rb - .05, b)]; m.t = tuple(np.array(m.t) * .6); m.ajoute([q[0], q[1], o_[1], o_[0]], [[0, 1, 2, 3]], [[(0, 0), (0, L), (.05, L), (.05, 0)]], 'bois')
    k(.10); m.t = (.30, .24, .20); _tube(m, [(0, HT - .10, 0), (0, HT - .02, 0)], [RH + .30, .1], n_, 'bois', g, bouts=False); k(.6); m.t = (.34, .35, .38); tube(m, [(0, HT + 1.95, 0), (0, HT + 2.75, 0)], [.035, .02], 4, 'uni', g); m.t = (.86, .66, .32); nappe(m, [(-.05, HT + 2.62, 0), (.62, HT + 2.70, .05), (.44, HT + 2.52, .05), (.62, HT + 2.34, .05), (-.05, HT + 2.42, 0)], [[0, 1, 2, 3, 4]])
    x, y, zm = MOYEU; k(.30); m.t = BOIS; planche(m, (-.42, y - .42, -1.10), (-.42, y - .28, -1.74), .16, .18, g); planche(m, (.42, y - .42, -1.10), (.42, y - .28, -1.74), .16, .18, g)
    for s in (-1, 1): m.t = tuple(np.array((.62, .70, .74)) * g.uniform(.9, 1.1)); k(.45); nappe(m, [(0, y + .66, -1.86), (0, y + 1.02, -.5), (s * .74, y + .08, -.95), (s * .62, y + .02, -1.86)], [[0, 1, 2, 3]], 'bois', [[(1, 0), (1, 1.4), (0, 1.2), (0, 0)]])
    m.t = (.92, .74, .54); k(.42); nappe(m, [(-.56, y - .25, -1.72), (.56, y - .25, -1.72), (.56, y + .04, -1.74), (0, y + .60, -1.76), (-.56, y + .04, -1.74)], [[0, 1, 2, 3, 4]], 'bois', [[(0, 0), (1.1, 0), (1.1, .3), (.55, .85), (0, .3)]]); m.t = (.80, .62, .46); k(.5); tube(m, [(0, y + .02, -1.2), (0, y, zm + .06)], .13, 7, 'bois', g)
    # les meules usées, les sacs, la charrette à bras
    k(.75); meule(m, (-1.62, Y(-1.62, -1.95) + .50, -1.95), .56, .18, (-.30, .22, -.92), g); k(.82)
    for x, z_ in ((1.30, -2.05), (1.72, -1.72), (1.52, -2.42)): sac(m, x, z_, 1., g)
    LOIN[0] or sac(m, 1.50, -2.08, .9, g, Y(1.5, -2.08) + .46)
    m.o = 0.; m.t = (1, 1, 1)


def ailes(m, g):
    """Le moyeu est à l'origine, l'axe est z : le jeu tourne la pièce autour de z, puis la pose à MOYEU."""
    m.t = (.80, .62, .46); _tube(m, [(0, 0, .10), (0, 0, -.16), (0, 0, -.26)], [.20, .20, .10], 6 if LOIN[0] else 9, 'bois', g); m.t = (.40, .40, .44); _tube(m, [(0, 0, -.02), (0, 0, -.10)], [.215, .215], 6 if LOIN[0] else 9, 'uni', g, bouts=False)
    for i in range(4): bras(m, g, .42 + i * math.pi / 2, LA)


# ---- les dégâts : le toit pointu se perce, puis tombe ; la tour s'ouvre à gauche de la porte ; deux ailes sont perdues. L'arbre et ses appuis tiennent, les ailes restantes aussi.
ang = lambda c: math.atan2(c[0], -c[2]); fente = lambda c: abs(ang(c) - .80) < .20 + .17 * max(0, c[1] - 2.6) + .07 * DG.bruit(np.round(c * 2.7)) and c[1] > 2.4 and math.hypot(c[0], c[2]) > .9
DEGATS = {1: {1: [(.65, 6.35, -.75, .62, ('bois',)), (.95, 5.75, -1.15, .45, ('bois',))], 2: [lambda c, mat: c[1] < 5.95 and fente(c), lambda c, mat: mat in ('bois', 'uni') and c[1] > HT + S0 - .4 and not (c[2] < -1.0 and abs(c[0]) < .8) and (c[0] > -.75 or c[1] > 7.1 + .4 * DG.bruit(np.round(c * 3)))]}}
ECLATS = {1: [(1, (.7, 6.3, -.8), 7), (2, (-.2, 7.0, -.4), 9), (2, (.9, 6.2, .3), 9), (2, (1.1, 4.6, -1.2), -6), (2, (1.0, 4.3, -1.4), 5)]}
_u = lambda i: (math.sin(.42 + i * math.pi / 2), math.cos(.42 + i * math.pi / 2)); _r = lambda c, i: c[0] * _u(i)[0] + c[1] * _u(i)[1]; _t = lambda c, i: abs(c[0] * _u(i)[1] - c[1] * _u(i)[0]) < .95
AILES = {1: [lambda c, mat, t: mat == 'toile' and _r(c, 0) > 1.6 and _t(c, 0), lambda c, mat, t: mat == 'bois' and t < 1.2 and _r(c, 0) > 2.2 and _t(c, 0)], 2: [lambda c, mat, t: _r(c, 1) > .5 and _t(c, 1), lambda c, mat, t: _r(c, 2) > .5 and _t(c, 2) and mat == 'toile', lambda c, mat, t: _r(c, 3) > 1.9 and _t(c, 3) and t < 1.2, lambda c, mat, t: _r(c, 0) > .5 and _t(c, 0) and mat == 'toile']}


def tombe(d, m, g, n):
    te = (.66, .66, .66); H = HT + S0; p = lambda y, r, a: P_(y, r, a); R_ = lambda y: ray(y - S0)
    d.etat(3); bris(m, g, 1.4, -2.9, .7, 7, te, (.3, .7), (.17, .03)); poutre(m, g, p(H + .1, 1.35, .75), p(H + .75, 1.0, .72), .10, BOIS, .3)
    # dedans : le mur nu, de l'autre côté de la fente, et un plancher rompu
    d.etat(5)
    for i in range(16):
        a, b = i / 16 * 6.2832, (i + 1) / 16 * 6.2832; c = (a + b) / 2; dl = abs((c - .80 + math.pi) % 6.2832 - math.pi)
        for y0, y1 in ((1.6, 3.4), (3.4, H)):
            if dl < .9: continue
            q = .30 + .10 * (y0 > 3); m.t = tuple(np.array((1.0, .92, .80)) * g.uniform(.86, 1.08) * (q + .15)); nappe(m, [p(y0, R_(y0) - .34, a), p(y0, R_(y0) - .34, b), p(y1, R_(y1) - .34, b), p(y1, R_(y1) - .34, a)], [[0, 1, 2, 3]], 'mur')
        if dl > .72: m.t = tuple(np.array(NEUVE) * g.uniform(.8, 1.02)); pierre(m, p(H - .02 + g.uniform(-.06, .10), R_(H) - .12, c), (.30, .15, .24), g, 1, .12, .06, 'mur', rot([0, 1, 0], -c))
    for i in range(7): x = -1.15 + .36 * i; z0, z1 = -math.sqrt(max(.1, 1.45 - x * x)), math.sqrt(max(.1, 1.45 - x * x)); m.t = tuple(np.array(BOIS) * g.uniform(.6, 1)); (planche(m, (x, 3.15, z0), (x, 3.15, z1), .33, .07, g) if x < .2 else poutre(m, g, (x, 3.15, z1), (x, 3.05 - .2 * x, z1 * .1), .16, BOIS, .3))
    for y in np.arange(2.6, 5.6, .42):
        for s in (-1, 1): a = .80 + s * (.26 + .17 * max(0, y - 2.6)); m.t = tuple(np.array(NEUVE) * g.uniform(.62, .95)); pierre(m, p(y, R_(y) - .16, a), (.26, .20, .30), g, 1, .15, .08, 'mur', rot([0, 1, 0], -a))
    poutre(m, g, p(H, 1.2, -1.2), (-.25, H + 1.25, -.1), .13, BOIS); poutre(m, g, p(H, 1.2, 2.4), (.2, H + .9, .4), .13, BOIS); poutre(m, g, (.9, 3.2, .4), (.3, 4.9, .1), .13, BOIS)
    gravats(m, g, 1.75, -2.3, 1.1, 17, NEUVE); eclaboussure(m, g, 1.5, -2.7, 1.2, 12, CHAUX); bris(m, g, .2, -3.3, 1.3, 11, te, (.3, .8), (.17, .03), .45)
    # l'aile arrachée, couchée devant
    i0 = len(m.V); bras(m, g, 0, LA * .86, True); c, s = math.cos(2.0), math.sin(2.0)
    for i in range(i0, len(m.V)): x, y, z = m.V[i]; X, Z = -.6 + y * c + x * s, -4.1 + y * s * .35 - x * c; m.V[i] = [X, W.lieu.hauteur(X, Z) + .10 - z + .10 * x, Z]
    poutre(m, g, (-.5, W.lieu.hauteur(-.5, -4) + .1, -4.0), (.35, W.lieu.hauteur(.3, -4.2) + .16, -4.3), .13, (.92, .74, .56), .4)


if __name__ == '__main__':
    fabriquer('moulin', SITE, [int(a) for a in sys.argv[1:]] or [0, 1], niveau, trous(SITE, TROU), (DEGATS, tombe, ECLATS))
    P.monte = (0, 0)
    for LOIN[0] in (0, 1): m, g = P(), np.random.default_rng(31); m.nappes = set(); m.o = 0.; ailes(m, g); m.garde = set(range(len(m.F))); m.franc = {i: .92 for i in range(len(m.V))}; m.pose = lambda p: p; ecrire('moulin-ailes', SITE, m, None, '-loin' if LOIN[0] else '', AILES)
    LOIN[0] = 0; print('trous', trous(SITE, TROU), 'moyeu', monde(SITE, MOYEU[0], MOYEU[1] + S0, MOYEU[2]), 'base', ou_base(SITE))
