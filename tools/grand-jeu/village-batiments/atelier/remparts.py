"""Les remparts de l'entrée : la ruine et les trois niveaux, dessinés directement dans le monde.
usage : JEU_VILLAGE=… JEU_TRAVAIL=… python remparts.py [0 1 2 3]   puis node emballer.mjs remparts
0 : ce qui reste du vieux mur, deux jambages et le linteau tombé. 1 : une palissade de pieux plantée derrière les pierres, une porte de planches. 2 : le mur remonté, une porte en pierre ; les pieux restent où la pierre a manqué. 3 : deux tours inégales, une herse, une galerie couverte."""
from commun import *
from commun import _pierre
BORDS[0] = 0; PATINE[0] = 1; PAS[0] = 12
Y = lambda x, z: float(W.hauteur(x, z))
# les quatre pans du vieux mur (les mêmes que dans le décor du jeu) : départ, arrivée, ce qui en reste
VIEUX = [((-2.0, -29.5), (-9.5, -27.0), lambda t: 1.5 - .7 * r_(t, 1.0, 3.5) + .5 * r_(t, 4.2, 6) - .9 * r_(t, 6.4, 7.8)), ((-13.0, -25.2), (-19.5, -20.5), lambda t: .4 + .9 * r_(t, 1, 4) - .6 * r_(t, 6, 8)),
         ((6.4, -29.6), (13.5, -27.0), lambda t: 1.7 - .9 * r_(t, .8, 3) + .4 * r_(t, 4, 5.6) - .9 * r_(t, 6.2, 7.4)), ((16.0, -25.8), (21.0, -21.5), lambda t: .5 + .8 * r_(t, 1, 3) - .7 * r_(t, 4.5, 6.4))]
G0, G1, ZG = .55, 4.15, -29.75                                                   # la porte : ses deux bords, sa ligne ; le chemin passe au milieu
FIL = [[(-19.7, -20.3), (-13.0, -25.2), (-9.5, -27.0), (-2.0, -29.5), (G0 - .3, ZG)], [(G1 + .3, ZG), (6.4, -29.6), (13.5, -27.0), (16.0, -25.8), (21.2, -21.3)]]   # toute l'enceinte, d'un bout à l'autre
TROU = {1: (-4.6, 0, -27.9, 1.45), 2: (-11.3, 0, -25.4, 1.45), 3: (-5.6, 0, -28.6, 1.40)}; HT = {1: 1.5, 2: 1.5, 3: 3.75}
TROU = {n: (x, Y(x, z) + HT[n], z, r) for n, (x, _, z, r) in TROU.items()}


def pan(m, g, k, haut, cel, pierres=0, ep=.95, neuf=None):
    """Un pan de mur qui suit le terrain. neuf : au-dessus de ce qui restait, la pierre est claire."""
    a, b, f = VIEUX[k]; i0 = len(m.V); mur(m, a, b, ep, haut, g, cel=cel, pierres=pierres, pied=-.5); A, B = np.array(a), np.array(b); d = (B - A) / np.linalg.norm(B - A)
    for i in range(i0, len(m.V)):
        x, y, z = m.V[i]
        if neuf: t = (np.array([x, z]) - A) @ d; n = y > f(t) + .12 * math.sin(t * 5) + .1; m.T[i] = tuple(np.array(NEUVE if n else VIEILLE) * (1 + .05 * math.sin(t * 2.3)))
        m.V[i][1] = y + Y(x, z)


def reste(m, g, k, cel=(.44, .30)): f = VIEUX[k][2]; pan(m, g, k, lambda t: f(t) + .1 * math.sin(t * 4), cel, .35)


def ruine(m, g):
    m.t = VIEILLE; [reste(m, g, k) for k in range(4)]
    for x, z, r, n in ((-10.6, -26.5, 1.1, 16), (-1.2, -29.8, .8, 8), (14.4, -26.8, 1.1, 12), (5.7, -29.8, .7, 6), (-20.4, -19.6, 1.0, 9)): eboulis(m, (x, z), r, n, g, (.12, .32), tas=.2)
    for x, h in ((G0 - .15, 1.7), (G1 + .15, 1.15)):                               # les deux jambages de l'ancienne porte
        y = Y(x, ZG); [pierre(m, (x + g.uniform(-.04, .04), y + .18 + .36 * i, ZG), (.38 - .02 * i, .20, .40), g, 1, .08, .04, 'mur', rot([0, 1, 0], g.uniform(-.12, .12))) for i in range(int(h / .36))]
    # le linteau, cassé en deux, a roulé au bord du chemin ; deux gonds de fer restent dans la pierre
    m.t = (1.08, 1.02, .92); y = Y(4.6, -31.3); pierre(m, (4.7, y + .14, -31.4), (.72, .20, .26), g, 1, .05, .03, 'mur', rot([0, 1, 0], .5) @ rot([0, 0, 1], .10)); pierre(m, (5.75, y + .10, -30.75), (.55, .20, .26), g, 1, .05, .03, 'mur', rot([0, 1, 0], -.35) @ rot([0, 0, 1], -.2)); m.t = ROUILLE
    for h in (.55, 1.3): planche(m, (G0 + .16, Y(G0, ZG) + h, ZG - .1), (G0 + .42, Y(G0, ZG) + h, ZG - .1), .09, .09, g, mat='uni')
    m.t = (1, 1, 1)


def le_long(L, pas):
    """Des points tous les « pas » mètres le long d'une ligne brisée : x, z, la distance."""
    s = 0; R = []
    for a, b in zip(L[:-1], L[1:]):
        a, b = np.array(a), np.array(b); l = np.linalg.norm(b - a); n = max(1, round(l / pas)); R += [(*(a + (b - a) * (i + .5) / n), s + l * (i + .5) / n) for i in range(n)]; s += l
    return R


def palissade(m, g, ordre, ou=lambda x, z: True):
    """Les pieux, plantés juste derrière les vieilles pierres, et deux lisses qui les tiennent."""
    pas = .60 if LOIN[0] else .29
    for L in FIL:
        P_ = le_long(L, pas); s1 = P_[-1][2]
        for x, z, s in P_:
            if not ou(x, z): continue
            ordre(s / s1); pieu(m, x + g.uniform(-.03, .03), z + .72 + g.uniform(-.05, .05), 2.35 + .16 * math.sin(s * 1.1) + g.uniform(-.13, .13), pas * .52, g, (1.12, .96, .78))
        for a, b in zip(L[:-1], L[1:]):
            a, b = np.array(a), np.array(b); n = max(1, round(np.linalg.norm(b - a) / 3.8))
            for i in range(n):
                p, q = a + (b - a) * i / n, a + (b - a) * (i + 1.04) / n; c = (p + q) / 2
                if ou(*c): ordre(.9); m.t = (1.0, .82, .62); perche(m, (p[0], Y(*p) + 1.72, p[1] + .53), (q[0], Y(*q) + 1.72, q[1] + .53), .055, g, 5)


def vantail(m, g, x, s, ouvre, h):
    """Un battant de planches, tourné vers le village. s : 1 à gauche de l'écran."""
    y = Y(x, ZG) + .10; a = ouvre; d = np.array([-s * math.cos(a), 0, math.sin(a)]); L = 1.62; o = np.array([x, y, ZG + .12]); n = 3 if LOIN[0] else 6
    for i in range(n): m.t = tuple(np.array([.88, .72, .56]) * g.uniform(.80, 1.12)); c = o + d * L * (i + .5) / n; planche(m, c, c + [0, h + g.uniform(-.05, .05), 0], L / n - .015, .055, g, haut=np.cross(d, [0, 1, 0]))
    e = np.cross(d, [0, 1, 0]) * .055; e = e if e[2] < 0 else -e; m.t = (.70, .56, .42)
    for t in (.22, .78): planche(m, o + e + [0, h * t, 0], o + d * L + e + [0, h * t, 0], .15, .05, g, haut=np.cross(d, [0, 1, 0]))
    planche(m, o + e + [0, h * .26, 0] + d * .1, o + d * (L - .1) + e + [0, h * .74, 0], .13, .05, g, haut=np.cross(d, [0, 1, 0]))


def niveau(m, g, n):
    E1, E2, E3 = (Etapes(m, k) for k in (1, 4, 7))
    def au1(u): E1(1, u) if n == 1 else E1.deja()
    def au2(k, u): E2(k, u) if n == 2 else E2.deja()
    au1(0); m.t = VIEILLE
    if n < 3: i0 = len(m.V); [reste(m, g, k, (.60, .40) if n == 1 else (.95, .5)) for k in range(4)]   # au niveau 2, le vieux mur attend dans le neuf
    if n == 1:
        for x, z, r, q in ((-10.6, -26.5, 1.1, 8), (14.4, -26.8, 1.1, 7)): eboulis(m, (x, z), r, q, g, (.14, .32), tas=.2)
    # au niveau 3 les pieux cachés par la pierre ont servi ailleurs ; ils restent aux deux angles, où la pierre a manqué
    palissade(m, g, lambda u: au1(.10 + .55 * u), lambda x, z: n < 3 or not (-9.6 < x < 13.6 or x < -13.1 or x > 16.1))
    if 1:                                                                         # la première porte : deux gros poteaux, une traverse, des planches
        for x, s in ((G0, -1), (G1, 1)): au1(.66); m.t = (.86, .72, .56); y = Y(x, ZG); perche(m, (x, y - .4, ZG + .1), (x, y + 3.15, ZG + .1), .17, g, 8); au1(.74); m.t = (.80, .64, .50); perche(m, (x + s * 1.05, y - .1, ZG + .25), (x + s * .05, y + 2.1, ZG + .12), .085, g, 6)
        au1(.80); y = Y(2.3, ZG); m.t = (.92, .76, .58); perche(m, (G0 - .55, y + 2.92, ZG + .1), (G1 + .55, y + 2.98, ZG + .1), .14, g, 8); au1(.9)
        for x, s in ((G0 + .1, -1), (G1 - .1, 1)): vantail(m, g, x, s, 1.12 if s < 0 else 1.30, 2.35)
        au1(.96); q = np.array([G1 + .55, y + 2.98, ZG - .06]); m.t = (.66, .50, .34)       # une corne d'appel, pendue à la traverse
        tube(m, [q + [-.16, -.34, -.12], q + [0, -.44, -.14], q + [.20, -.32, -.12]], [.075, .05, .022], 6, 'uni', g)
    if n > 1: deux(m, g, au2, n)
    if n > 2: trois(m, g, E3)
    m.o = 0.; m.t = (1, 1, 1)


HM = 2.55                                                                        # la hauteur du mur remonté, sans ses créneaux
def crete(k, n):
    """Des créneaux larges, un sur deux un peu mangé."""
    return lambda t: HM + (.62 if (t + .35 * k) % 2.2 < 1.25 else 0) - .10 * math.sin(t * 1.7 + k)


def pile(m, g, x, h, l=.56, p=.62, te=NEUVE):
    """Un pilier de pierres de taille."""
    y = Y(x, ZG); e = .72 if LOIN[0] else .36
    for i in range(int(h / e)): m.t = tuple(np.array(te) * g.uniform(.86, 1.05)); W_ = _pierre(m, (x, y + e * (i + .5) - .05, ZG), (l + (.03 if i % 2 else -.02), e * .53, p), g, 1, .05, .03, 'mur', np.eye(3))


def deux(m, g, e, n):
    """1 : le pan de gauche. 2 : le pan de droite. 3 : les deux bouts, plus bas. 4 : la porte en pierre et ses battants ferrés."""
    cel = (.44, .33) if n == 2 else (.75, .47)
    for k, st in ((0, 1), (2, 2), (1, 3), (3, 3)):
        c = crete(k, n); L = np.linalg.norm(np.array(VIEUX[k][1]) - VIEUX[k][0]); i0 = len(m.F); e(st, 0); pan(m, g, k, c if k in (0, 2) else (lambda t, c=c, L=L: min(c(t), HM - .1) - 1.0 * r_(t, L - 2.2, L)), cel, neuf=1)
        if n == 2:
            par_blocs(m, i0, lambda h: e(st, min(.93, h / 3.4)), Y)
        m.t = (.92, .88, .84); a, b = np.array(VIEUX[k][0]), np.array(VIEUX[k][1]); q = np.arange(.6, L - .3, 2.2)
        for t in ([] if LOIN[0] or k in (1, 3) else q):                              # la tablette de chaque créneau
            t = t - .35 * k % 2.2 if t > 1 else t; c_ = a + (b - a) * (t / L)
            if 0 < t < L and abs(c(t) - HM) > .4: e(st, .97); planche(m, (*[c_[0] - (b - a)[0] / L * .55, Y(*c_) + c(t) + .10, c_[1] - (b - a)[1] / L * .55],), (*[c_[0] + (b - a)[0] / L * .55, Y(*c_) + c(t) + .10, c_[1] + (b - a)[1] / L * .55],), 1.12, .10, g, mat='roche')
    # la porte : deux piles, un arc surbaissé, le vieux linteau remis au-dessus
    for x, s in ((G0 - .35, -1), (G1 + .35, 1)):
        e(4, .05); pile(m, g, x, 2.95)
        e(4, .10); m.t = NEUVE; i0 = len(m.V); a = (x + s * .15, ZG); b = (-2.45, -29.36) if s < 0 else (6.85, -29.44); mur(m, a, b, .85, lambda t: HM + .1, g, cel=cel, pierres=0, pied=-.5)
        for i in range(i0, len(m.V)): m.V[i][1] += Y(m.V[i][0], m.V[i][2])
    y = Y(2.35, ZG); K = 5 if LOIN[0] else 9; xc, R = (G0 + G1) / 2, (G1 - G0) / 2 + .22
    for i in range(K):
        a = math.pi * (i + .5) / K; c = np.array([math.cos(a) * R, math.sin(a) * .85]); t = np.array([-math.sin(a) * R, math.cos(a) * .85]) * math.pi / K; N = math.atan2(math.sin(a) / .85, math.cos(a) / R); e(4, .40 + .2 * abs(i - K // 2) / K); m.t = tuple(np.array(NEUVE) * g.uniform(.86, 1.08)); _pierre(m, (xc + c[0] * 1.06, y + 2.55 + c[1] * 1.10, ZG), (.25, np.linalg.norm(t) * .56, .58 + .03 * (i % 2)), g, 1, .02, .02, 'mur', rot([0, 0, 1], N))
    if n == 2: e(4, .66); m.t = VIEILLE; _pierre(m, (xc, y + 3.78, ZG), (1.25, .19, .50), g, 1, .05, .03, 'mur', rot([0, 0, 1], .015)); m.t = NEUVE; [_pierre(m, (xc + u, y + 3.56, ZG), (.42, .28, .50), g, 1, .08, .04, 'mur', np.eye(3)) for u in (-1.35, 1.35)]
    for x, s in ((G0 + .1, -1), (G1 - .1, 1)):                                     # les battants d'avant, ferrés
        a, yy = 1.12 if s < 0 else 1.30, Y(x, ZG) + .10; d = np.array([-s * math.cos(a), 0, math.sin(a)]); o = np.array([x, yy, ZG + .12]); u = np.cross(d, [0, 1, 0]) * .10; u = u if u[2] < 0 else -u; e(4, .9); m.t = (.40, .41, .46)
        for q in (() if LOIN[0] else (.36, .62, 2.0)): planche(m, o + u + [0, q, 0], o + u + d * 1.5 + [0, q, 0], .09, .03, g, haut=np.cross(d, [0, 1, 0]), mat='uni')


TOURS = ((-1.15, 5.7, 1.28), (5.75, 4.5, 1.16))                                   # x, hauteur du mur, demi-côté : inégales, celle de gauche a été reprise plus haut
def trois(m, g, E):
    """1 : la tour de droite. 2 : celle de gauche. 3 : la chambre de la herse. 4 : les toits. 5 : la galerie. 6 : la herse et les ancres. 7 : les feux et la toile bleue."""
    te = (.46, .52, .62)
    for k, (x, h, r) in enumerate(TOURS):
        st = 2 - k; y = Y(x, ZG); z = ZG + .15; E(st, 0); i0, f0 = len(m.V), len(m.F); souche(m, [(y + q, x, z, r * (1.10 - .10 * min(1, q / 2.2)), r * (1.10 - .10 * min(1, q / 2.2))) for q in np.linspace(-.5, h, 6 if LOIN[0] else 9)], g, lambda yy, c: NEUVE, cel=.75, bosse=.04)
        for i in range(i0, len(m.V)): q = (m.V[i][1] - y) / h; m.T[i] = tuple(np.array(VIEILLE if q < .30 + .08 * math.sin(m.V[i][0] * 3) else NEUVE) * (1 + .06 * math.sin(i * 1.7)))
        par_blocs(m, f0, lambda q: E(st, min(.93, q / h * .9)), lambda *_: y)
        E(st, .95); aretes(m, [(y + .1, x, z, r * 1.10, r * 1.10), (y + h - .1, x, z, r * 1.02, r * 1.02)], g, .70, (.26, .22, .24))
        E(st, .97); m.t = (.20, .18, .19)                                           # deux meurtrières
        for hh in (h * .42, h * .70): planche(m, (x, y + hh - .34, z - r * 1.035 - .02), (x, y + hh + .34, z - r * 1.035 - .02), .13, .04, g, haut=(0, 0, 1), mat='uni')
        # l'étage de bois, en encorbellement, puis le toit à quatre pans
        E(4, .05); H = y + h; R = r + .34; m.t = (.92, .76, .60)
        for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)): planche(m, (x + sx * R * .94, H - .05, z + sz * R * .94), (x + sx * R * .94, H + 1.45, z + sz * R * .94), .16, .16, g, haut=(0, 0, 1))
        E(4, .12); planche(m, (x - R - .1, H, z), (x + R + .1, H, z), 2 * R + .15, .12, g)
        nb = 3 if LOIN[0] else 8
        for i in range(nb): m.t = tuple(np.array([.90, .74, .58]) * g.uniform(.78, 1.1)); u = x - R + 2 * R * (i + .5) / nb; planche(m, (u, H + .05, z - R), (u, H + .82 + g.uniform(-.04, .04), z - R), 2 * R / nb - .02, .05, g, haut=(0, 0, 1))
        for sx in (-1, 1): m.t = (.84, .68, .54); planche(m, (x + sx * R, H + .45, z - R), (x + sx * R, H + .45, z + R), .74, .05, g, haut=(1, 0, 0))
        B, T_ = H + 1.35, H + 1.35 + (1.75 if k == 0 else 1.45); q = R + .32; f = .10; P4 = [(x - q, B, z - q), (x + q, B, z - q), (x + q, B, z + q), (x - q, B, z + q)]; S4 = [(x - f, T_, z - f), (x + f, T_, z - f), (x + f, T_, z + f), (x - f, T_, z + f)]
        for i, nu in ((0, 8), (1, 6), (3, 6)): j = (i + 1) % 4; bardeaux(m, P4[i], P4[j], S4[j], S4[i], nu, 5, g, te, ordre=lambda v: E(4, .3 + .55 * v))
        E(4, .95); m.t = (.40, .42, .47); tube(m, [(x, T_ - .15, z), (x, T_ + .62, z)], [.05, .018], 5 - 2 * LOIN[0], 'uni', g)
    # la chambre de la herse, au-dessus de l'arc : un pan de bois entre les deux tours
    y = Y(2.35, ZG) + 3.45; E(3, .1); m.t = (.90, .74, .58); A, B = TOURS[0][0] + TOURS[0][2] - .1, TOURS[1][0] - TOURS[1][2] + .1; planche(m, (A, y, ZG), (B, y, ZG), 1.55, .20, g)
    nb = 5 if LOIN[0] else 15
    for i in range(nb): E(3, .2 + .3 * i / nb); m.t = tuple(np.array([.86, .70, .54]) * g.uniform(.78, 1.12)); u = A + (B - A) * (i + .5) / nb; planche(m, (u, y + .08, ZG - .74), (u, y + 1.30, ZG - .74), (B - A) / nb - .015, .05, g, haut=(0, 0, 1))
    E(3, .6); m.t = (.20, .17, .17); [planche(m, (u, y + .56, ZG - .775), (u, y + 1.02, ZG - .775), .34, .04, g, haut=(0, 0, 1), mat='uni') for u in (A + 1.1, (A + B) / 2, B - 1.1)]
    bardeaux(m, (A, y + 1.22, ZG - 1.08), (B, y + 1.22, ZG - 1.08), (B, y + 1.95, ZG + .55), (A, y + 1.95, ZG + .55), 13, 4, g, te, ordre=lambda v: E(3, .68 + .28 * v))
    galerie(m, g, E, te)
    # la herse, à demi levée, et les ancres de fer qui tiennent le mur
    y = Y(2.35, ZG); m.t = (.36, .37, .41)
    for i in range(7): E(6, .1); u = G0 + .32 + (G1 - G0 - .64) * i / 6; planche(m, (u, y + 1.72, ZG - .30), (u, y + 3.42, ZG - .30), .11, .08, g, haut=(0, 0, 1), mat='uni')
    for h in (2.05, 2.62): E(6, .3); planche(m, (G0 + .12, y + h, ZG - .34), (G1 - .12, y + h, ZG - .34), .09, .05, g, haut=(0, 0, 1), mat='uni')
    for k in (0, 2):
        a, b = np.array(VIEUX[k][0]), np.array(VIEUX[k][1]); d = (b - a) / np.linalg.norm(b - a); o = np.array([d[1], -d[0]]); o = o if o[1] < 0 else -o; D3 = np.array([d[0], 0, d[1]])
        for t in (1.5, 3.7, 5.9):
            c = a + d * t + o * .52; c = np.array([c[0], Y(*c) + 1.35, c[1]]); E(6, .7); m.t = (.42, .36, .34); N = np.array([o[0], 0, o[1]])
            for q in (() if LOIN[0] else (-1, 1)): planche(m, c - D3 * .30 - [0, .30 * q, 0], c + D3 * .30 + [0, .30 * q, 0], .08, .05, g, haut=N, mat='uni')
    # deux paniers de braise devant la porte, la toile bleue du village
    for x in (G0 - 1.15, G1 + 1.0):
        y = Y(x, -31.0); E(7, .2); m.t = (.36, .37, .41); [planche(m, (x + math.cos(b) * .20, y, -31.0 + math.sin(b) * .20), (x - math.cos(b) * .10, y + .95, -31.0 - math.sin(b) * .10), .04, .04, g, mat='uni') for b in (.5, 2.6, 4.7)]
        tube(m, [(x, y + .82, -31.0), (x, y + 1.08, -31.0)], [.13, .24], 7, 'uni', g); E(7, .5)
        for i in range(4 if LOIN[0] else 9): b, q = i * 2.4, .19 * math.sqrt((i + .5) / 9); eclat(m, (x + math.cos(b) * q, y + 1.10, -31.0 + math.sin(b) * q), .07, g, BRAISE if i < 6 else BRAISE2, 'uni')
    x, h, r = TOURS[0]; y = Y(x, ZG) + h - .30; z = ZG + .15 - r * 1.04 - .16; E(7, .8); m.t = (.80, .64, .48); perche(m, (x - .55, y, z), (x + .55, y, z), .03, g, 4); V = [(x + u * .46, y - v * 1.5 - (.18 if v == 1 and u == 0 else 0), z - .02 - .05 * math.sin(v * 3 + u)) for v in (0, .5, 1) for u in (-1, 0, 1)]; m.t = (.30, .52, .78); nappe(m, V, [[3 * j + i + 3, 3 * j + i, 3 * j + i + 1, 3 * j + i + 4] for j in range(2) for i in range(2)], 'toile'); m.t = (1, 1, 1)


def galerie(m, g, E, te):
    """Le chemin de ronde couvert, posé sur le mur : des poteaux, un garde-corps de planches, un toit qui penche vers le dehors."""
    for q, (k, t0) in enumerate(((0, 1.0), (2, 1.0))):
        a, b = np.array(VIEUX[k][0]), np.array(VIEUX[k][1]); L = np.linalg.norm(b - a); d = (b - a) / L; o = np.array([d[1], -d[0]]); o = o if o[1] < 0 else -o; t1 = L - .5; pt = lambda t, u, h: (lambda c: (c[0], Y(*(a + d * t)) + h, c[1]))(a + d * t + o * u); no = 2 if LOIN[0] else 4; N = (o[0], 0, o[1])
        for i in range(no + 1): t = t0 + (t1 - t0) * i / no; E(5, .1 + .2 * i / no); m.t = (.90, .74, .58); planche(m, pt(t, .62, HM - .35), pt(t, .62, HM + 1.62), .13, .13, g, haut=N); LOIN[0] or planche(m, pt(t, .45, HM - .75), pt(t, .66, HM - .05), .10, .10, g, haut=N)
        ng = 6 if LOIN[0] else 18
        for i in range(ng): t = t0 + (t1 - t0) * (i + .5) / ng; E(5, .32 + .25 * i / ng); m.t = tuple(np.array([.88, .72, .56]) * g.uniform(.78, 1.12)); planche(m, pt(t, .68, HM + .02), pt(t, .68, HM + .86 + g.uniform(-.04, .04)), (t1 - t0) / ng - .02, .045, g, haut=N)
        A, B = pt(t0 - .3, 1.05, HM + 1.42), pt(t1 + .3, 1.05, HM + 1.42); C, D = pt(t1 + .3, -.62, HM + 1.92), pt(t0 - .3, -.62, HM + 1.92)
        if A[0] > B[0]: A, B, C, D = B, A, D, C
        bardeaux(m, A, B, C, D, 15, 4, g, te, ordre=lambda v: E(5, .6 + .35 * v))


# ---- les dégâts : le pan de gauche s'ouvre, l'arc de la porte tombe. La tour de droite et le pan de droite tiennent.
BX, BZ = -4.25, -28.75; YB, YP, YT = Y(BX, BZ), Y(2.35, ZG), Y(TOURS[0][0], ZG) + TOURS[0][1]; axe = lambda x: -29.5 - (x + 2.0) / 3.0       # le milieu du pan de gauche
breche = lambda l, h0=.25: lambda c, mat: mat in ('mur', 'roche') and -9.4 < c[0] < -2.2 and abs(c[2] - axe(c[0])) < .9 and c[1] - YB > h0 and abs(c[0] - BX) < l + .62 * (c[1] - YB) + .25 * DG.bruit(np.round(c * 1.9))
pieux = lambda a, b, x0=-99.: lambda c, mat: mat in ('ecorce', 'bois') and a < c[0] < b and c[2] > ZG + .35 and c[2] - (axe(c[0]) if c[0] > -9.5 else -25.2 - (c[0] + 13) * .72 if c[0] < -13 else -26.1 - (c[0] + 11.25) * .51) > .35
arc = DG.boite(-.2, 4.9, YP + 2.32, YP + 4.2, ZG - .8, ZG + .45); vant = DG.boite(.55, 2.35, YP - .1, YP + 2.7, ZG + .08, ZG + 1.9)
DEGATS = {1: {1: [pieux(-5.5, -3.8)], 2: [pieux(-9.6, -2.5), breche(1.0, .35), arc, vant, pieux(8.6, 10.4)]},
          2: {1: [pieux(-12.3, -10.3), (-4.6, YB + 2.9, axe(-4.6), .85, ('mur', 'roche'))], 2: [breche(.35), arc, vant, pieux(-13.2, -9.4)]},
          3: {1: [(-5.6, YB + 3.9, -28.7, 1.35, ('bois',)), (-5.6, YB + 2.9, -29.0, .8, ('bois',))],
              2: [breche(.35), DG.tuile(-9.6, -2.55, -31, -25.5, YB + 3.55, YB + 6), lambda c, mat, t: mat == 'bois' and -6.4 < c[0] < -2.5 and YB + 1.7 < c[1] < YB + 4.6 and c[2] < -26,
                  lambda c, mat, t: abs(c[0] - TOURS[0][0]) < 2.4 and abs(c[2] - ZG) < 2.4 and c[1] > YT + (.9 if c[0] > -1.6 and c[2] > ZG - .6 else -.2), lambda c, mat: mat in ('mur', 'roche') and c[1] > YT - .2 + 1.7 * (c[0] + 1.55) and c[0] < -1.5 and abs(c[2] - ZG) < 2, lambda c, mat, t: mat == 'bois' and abs(c[1] - YT) < .12 and abs(c[0] + 1.15) < .3 and t > 3,
                  lambda c, mat, t: .1 < c[0] < 4.7 and c[1] > YP + 3.3 and abs(c[2] - ZG) < 1.4 and (c[0] < 2.9 or c[1] > YP + 4.5) and c[1] < YP + 5.6, DG.boite(-.2, 4.9, YP + 1.6, YP + 3.45, ZG - .6, ZG - .1, ('uni',)), vant]}}
ECLATS = {1: [(1, (-4.6, YB + 1.9, -28.0), 4), (1, (-5.2, YB + 1.8, -27.8), 3), (2, (-7.5, YB + 1.6, -27.0), 5), (2, (BX, YB + 1.2, BZ), -4), (2, (1.4, YP + 1.4, ZG + .6), 5)],
          2: [(1, (-11.3, YB + 2.0, -25.2), 4), (1, (-4.6, YB + 2.9, axe(-4.6)), -3), (2, (BX, YB + 2.2, BZ), -6), (2, (2.3, YP + 3.4, ZG), -5), (2, (1.4, YP + 1.4, ZG + .6), 5)],
          3: [(1, (-5.6, YB + 4.0, -28.8), 10), (1, (-5.6, YB + 2.9, -29.0), 4), (2, (-1.15, YT + 2.4, ZG - .8), 16), (2, (BX, YB + 2.2, BZ), -6), (2, (1.2, YP + 4.0, ZG - .7), 6)]}


def tombe(d, m, g, n):
    BOIS_ = (.96, .80, .62); te = (.46, .52, .62)
    def souches(a, b, L, e, h=(.35, 1.1)):
        for x, z, _ in le_long(L, .29):
            if a < x < b: y = Y(x, z); q = g.uniform(-.12, .12); poutre(m, g, (x, y - .2, z + .72), (x + q, y + g.uniform(*h), z + .72 + q * .5), .24, tuple(np.array(BOIS_) * g.uniform(.8, 1.05)), .35)
    def couches(P_, l=2.1):
        for x, z, a in P_: y = Y(x, z); q = np.array([math.cos(a), 0, math.sin(a)]) * l / 2; A, B = np.array([x, 0, z]) - q, np.array([x, 0, z]) + q; A[1], B[1] = Y(A[0], A[2]) + .12, Y(B[0], B[2]) + .14 + .2 * g.random(); poutre(m, g, A, B, .24, tuple(np.array(BOIS_) * g.uniform(.8, 1.05)), .35)
    def flancs(l):                                                                # le cœur du mur, visible des deux côtés de la brèche
        for s in (-1, 1):
            for h in np.arange(.15, 2.5, .36): x = BX + s * (l + .62 * h + .34); m.t = tuple(np.array(VIEILLE if h < 1.2 else NEUVE) * g.uniform(.62, .9)); pierre(m, (x, YB + h, axe(x) + g.uniform(-.1, .1)), (.34, .23, .50), g, 1, .14, .08, 'mur', rot([0, 1, 0], .32 + g.uniform(-.2, .2)))
    if n == 1: d.etat(3); souches(-5.5, -3.8, FIL[0], 3); couches([(-4.9, -29.6, .5), (-3.9, -29.9, -.2)]); d.etat(5); souches(-9.6, -2.5, FIL[0], 5); souches(8.6, 10.4, FIL[1], 5); couches([(-8.4, -28.6, .3), (-6.9, -29.6, -.5), (-3.3, -30.6, .9), (-7.4, -26.4, 1.2), (-4.4, -27.0, .2), (9.4, -30.0, .6)])
    if n == 2: d.etat(3); souches(-12.3, -10.3, FIL[0], 3); couches([(-11.6, -27.0, .4), (-10.4, -27.4, -.3)]); gravats(m, g, -4.6, -30.4, .7, 6, NEUVE); d.etat(5); souches(-13.2, -9.4, FIL[0], 5); couches([(-12.2, -26.9, .2), (-10.6, -27.7, -.6), (-9.7, -26.9, .9), (-11.8, -24.0, .5)])
    if n == 3: d.etat(3); bris(m, g, -5.4, -30.6, .9, 9, te, (.3, .7), (.17, .035)); poutre(m, g, (-6.5, YB + 4.1, -29.2), (-6.0, YB + 4.25, -29.1), .10, BOIS_, .3)
    d.etat(5); gravats(m, g, BX, BZ - 1.3, 1.6, 17, NEUVE); gravats(m, g, BX + .2, BZ + .9, 1.0, 8, VIEILLE); flancs(1.0 if n == 1 else .35)
    if n > 1: gravats(m, g, 1.9, ZG - .9, 1.0, 9, NEUVE, (.16, .30))
    # le battant tombé à plat sur le chemin, la traverse rompue
    d.deplace(lambda c, mat, k: vant(c, mat) and mat == 'bois', (G0 + .1, YP, ZG + .12), (math.cos(1.12), 0, math.sin(1.12)), -1.46, (.15, .16, -.9)); poutre(m, g, (G0 - .3, YP + 2.92, ZG + .1), (G0 + .75, YP + 2.72, ZG + .1), .26, (.92, .76, .58), .6)
    if n < 3: return
    d.deplace(lambda c, mat, k: k == 2 and mat == 'uni' and 0 < c[0] < 4.6 and YP + 1.6 < c[1] < YP + 3.45, (2.35, YP + 1.7, ZG - .3), (1, 0, .12), -1.25, (.6, -1.45, -.6))
    x, z, r = TOURS[0][0], ZG + .15, TOURS[0][2]; d.deplace(lambda c, mat, k: k == 2 and mat == 'bois' and abs(c[0] - x) < 2.3 and abs(c[2] - z) < 2.3 and c[1] > YT + 1.3, (x, YT, z), (1, 0, .5), -.55, (-1.2, -YT + Y(-3.2, -31.6) - .3, -1.9), aussi=lambda p: (p[0], max(Y(p[0], p[2]) + .07, Y(p[0], p[2]) + (p[1] - Y(p[0], p[2])) * .42), p[2]), dos=False, trous=.42)
    d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'bois' and -9.6 < c[0] < -2.6 and c[1] > YB + 3.5, (BX, YB, BZ), (0, 1, 0), .05, (-.3, 0, -1.0), aussi=lambda p: (p[0], Y(p[0], p[2]) + .10 + .30 * max(0, p[1] - YB - 3.9) + .22 * max(0, math.sin(p[0] * 2.1)), p[2]), dos=False, trous=.62)
    for k, (a, b, c) in enumerate(((-1.62, 1.62, 1.35), (-1.62, 1.1, 1.0), (-1.3, 1.62, .64), (-1.62, .3, .28), (-.2, 1.62, -.08), (-1.62, -.4, -.44))): m.t = tuple(np.array((.92, .76, .60)) * g.uniform(.7, 1)); planche(m, (x + c, YT, z + a), (x + c, YT - .1 * (k > 2), z + b), .33, .10, g, haut=(0, 1, 0))      # ce qui reste du plancher
    gravats(m, g, x - .6, z - 2.0, .9, 9, NEUVE); [poutre(m, g, (x + a, YT - .1, z + b), (x + a + c, YT + h, z + b), .15, (.92, .76, .60), .4) for a, b, c, h in ((1.4, -1.4, .2, .8), (-1.4, 1.4, -.3, 1.0))]
    for k in range(9): a = k * .7; m.t = tuple(np.array(NEUVE) * g.uniform(.66, .95)); X = x + r * .9 * math.cos(a); pierre(m, (X, YT - .2 - max(0, -1.6 * (X + 1.6)) + g.uniform(-.12, .12), z + r * .9 * math.sin(a)), (.30, .22, .30), g, 1, .15, .08, 'mur', rot([0, 1, 0], a))


if __name__ == '__main__':
    fabriquer('remparts', 'remparts', [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3], lambda m, g, n: ruine(m, g) if n == 0 else niveau(m, g, n), TROU, (DEGATS, tombe, ECLATS))
    print('trous', {n: tuple(round(v, 2) for v in t) for n, t in TROU.items()})
