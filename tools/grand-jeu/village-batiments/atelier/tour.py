"""La tour de guet aux niveaux 2 et 3. La ruine et le niveau 1 sont ceux du village (atelier/village.py du jeu) : les quatre troncs du début ne bougent jamais.
usage : tour.py [2 3], puis node emballer.mjs tour
Repère du site : z négatif vers la caméra, x positif à gauche de l'écran."""
from commun import *
from commun import _tube, _planche
SITE = 'tour'; BORDS[0] = 0
C4 = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; B, HH = 1.75, 1.35
q = lambda c, y: np.array([c[0] * (B + (HH - B) * y / 5.6), y, c[1] * (B + (HH - B) * y / 5.6)])
PL, CH, TB, TF = 5.40, 7.35, 2.62, 10.15                                            # la plate-forme, le haut de la chambre, le bord et la pointe du toit
GR, SR = 3.05, 1.18                                                                # la galerie du niveau 3, l'étage de pierre
S0, S1, FEUX = 7.9, 10.35, 10.95                                                     # l'étage de pierre, puis le feu
PALE, BOIS, GRIS = (.98, .78, .56), (.74, .58, .44), (.60, .50, .42)
TROU = {2: (.45, 9.12, -2.00, 1.26), 3: (.95, 8.62, -2.50, 1.20)}                     # le milieu est au-dessus du toit : la boule n'emporte que les bardeaux et le bout des chevrons
Y = lambda x, z: float(W.lieu.hauteur(x, z))


def premiers(m, g):
    """Les quatre troncs du niveau 1, leurs croix, le plancher, l'échelle."""
    m.t = (.86, .74, .62)
    for c in C4: LOIN[0] or pierre(m, (c[0] * B, .05, c[1] * B), (.36, .22, .36), g, 1, .2, .07, 'mur'); tube(m, [q(c, -.2), q(c, 2.8), q(c, 7.35)], [.17, .15, .125], 6, 'ecorce', g, uL=.8)
    for i in range(4):
        c, d = C4[i], C4[(i + 1) % 4]
        if i == 2: continue
        for y0, y1 in ((.4, 2.6), (2.7, 5.0)): [perche(m, q(a, y0), q(b, y1), .06, g, 5) for a, b in ((c, d), (d, c))]
        perche(m, q(c, 2.65), q(d, 2.65), .075, g, 5); perche(m, q(c, 5.2) * [1.12, 1, 1.12], q(d, 5.2) * [1.12, 1, 1.12], .09, g, 5)
    N = 4 if LOIN[0] else 8
    for i in range(N): x = -1.83 + 3.66 * (i + .5) / N; m.t = tuple(np.array((.96, .80, .62)) * g.uniform(.86, 1.1)); _planche(m, (x, PL, -1.98), (x, PL, 1.98), 3.66 / N - .02, .07, g, seg=1)
    m.t = (.9, .74, .55)
    for s in (-.24, .24): perche(m, (s - .5, 0, -3.1), (s - .5, 6.2, -1.95), .045, g, 4)
    for i in range(0 if LOIN[0] else 15): t = (i + .7) / 15.8; _tube(m, [(-.76, 6.2 * t, -3.1 + 1.15 * t), (-.24, 6.2 * t, -3.1 + 1.15 * t)], [.028, .028], 3, 'bois', g, bouts=False)


def banniere(m, g, x, y, z):
    m.t = (.70, .54, .40); perche(m, (x, y - 2.3, z), (x, y + 2.0, z), .045, g, 4); [perche(m, (x, h, z), (-1.98, h, -1.98), .04, g, 4) for h in (y - 2.0, y - .95)]; n = 1 if LOIN[0] else 4; W.tissu(m, (x, y + 1.9, z), (x, y + 1.05, z), (x - 1.45, y + 1.12, z + .25), (x - 1.5, y + 1.75, z + .3), .03, n, g, (.84, .58, .24))


def cloche(m, g, x, y, z, s=1.):
    m.t = (.90, .68, .34); n = 6 if LOIN[0] else 9; P_ = [(x, y, z), (x, y + .34 * s, z)] if LOIN[0] else [(x, y + b * s, z) for b in (0, .05, .18, .30, .37)]; _tube(m, P_, [.24 * s, .10 * s] if LOIN[0] else [.245 * s, .19 * s, .14 * s, .115 * s, .04 * s], n, 'uni', g)


def deux(m, g, e, n):
    """1 : la vieille souche de pierre remontée entre les troncs. 2 : la chambre de planches et son balcon. 3 : son toit pointu. 4 : la cloche, la porte, la bannière."""
    k = e(1); f0 = len(m.F); a = lambda y: 1.52 - .30 * y / 5.3
    R = rangs([(-.4, 0, 0, 1.62, 1.62), (.35, 0, 0, a(.35), a(.35)), (PL - .06, 0, 0, a(5.3), a(5.3))], .48); souche(m, R, g, lambda y, c: tuple((np.array((.90, .86, .80)) if y < 1.7 + .5 * math.sin(c * 17) else np.array(NEUVE)) * g.uniform(.92, 1.06)), .55, .03)
    aretes(m, [(.35, 0, 0, a(.35), a(.35)), (PL - .1, 0, 0, a(5.3), a(5.3))], g, .52, (.20, .19, .18))
    if n == 2: par_blocs(m, f0, lambda h: k(.05 + .9 * min(1, h / PL)))
    z = -a(1.) - .05; k = e(4); k(.2); m.t = (.12, .10, .10); nappe(m, [(-.46, -.1, z), (.46, -.1, z), (.42, 1.72, z + .08), (-.42, 1.72, z + .08)], [[3, 2, 1, 0]]); k(.3)
    for i in range(3 if LOIN[0] else 4): m.t = tuple(np.array((.42, .56, .46)) * g.uniform(.86, 1.12)); x = -.42 + .84 * (i + .5) / (3 if LOIN[0] else 4); _planche(m, (x, 0, z - .05), (x, 1.70, z + .03), .84 / (3 if LOIN[0] else 4) - .012, .05, g, haut=(0, 0, 1), seg=1)
    m.t = (1.2, 1.14, 1.0); LOIN[0] or pierre(m, (0, 1.84, z + .02), (.66, .15, .20), g, 1, .08, .04, 'mur')
    for y in (3.1, 4.5): k(.35); m.t = (.10, .09, .09); zz = -a(y) - .02; nappe(m, [(.55, y, zz), (.71, y, zz), (.71, y + .62, zz + .03), (.55, y + .62, zz + .03)], [[3, 2, 1, 0]])      # deux fentes de guet
    # la chambre : des planches debout jusqu'à la poitrine, puis le vide entre les troncs
    k = e(2); w = 1.98; N = 5 if LOIN[0] else 13
    for j, (c, d) in enumerate(((C4[0], C4[1]), (C4[1], C4[2]), (C4[3], C4[0]))):
        c, d = np.array([c[0] * w, 0, c[1] * w]), np.array([d[0] * w, 0, d[1] * w]); o = (c + d) / 2 / w; mn = N if j == 0 else (3 if LOIN[0] else 8)
        for i in range(mn): p = c + (d - c) * (i + .5) / mn; k(.05 + .4 * (i + mn * (j > 0)) / (2 * mn)); m.t = tuple(np.array(PALE) * g.uniform(.76, 1.08)); _planche(m, p + [0, PL - .32 + g.uniform(-.06, .06), 0], p + [0, PL + .98, 0], 2 * w / mn - .015, .05, g, haut=o, seg=1)
        k(.5); m.t = BOIS; planche(m, c + [0, PL + 1.02, 0] - (d - c) * .02, d + [0, PL + 1.02, 0] + (d - c) * .02, .20, .08, g); k(.55); planche(m, c + [0, CH - .06, 0] - (d - c) * .03, d + [0, CH - .06, 0] + (d - c) * .03, .15, .16, g)
        for t in (.25, .75) if j == 0 and not LOIN[0] else (): k(.6); p = c + (d - c) * t; colonne(m, g, p, PL + 1.0, CH)
    for c in C4[:2 if LOIN[0] else 4]: k(.6); colonne(m, g, np.array([c[0] * w, 0, c[1] * w]), PL - .3, CH, .15)
    for c in C4 if not LOIN[0] else (): k(.65); m.t = BOIS; [planche(m, (c[0] * 1.42, 4.35, c[1] * 1.42) if s else (c[0] * 1.42, 4.35, c[1] * 1.42), (c[0] * w, PL - .1, c[1] * .9) if s else (c[0] * .9, PL - .1, c[1] * w), .11, .11, g) for s in (0, 1)]
    m.t = (.16, .13, .11); k(.4); nappe(m, [(-w, PL + .05, 1.9), (w, PL + .05, 1.9), (w, CH, 1.9), (-w, CH, 1.9)], [[0, 1, 2, 3]], 'bois')
    balcon(m, g, lambda u: k(.45 + .3 * u), lambda u: k(.7 + .5 * u), 0)
    if n == 2 and not LOIN[0]:                                                      # deux cordes ferment les bouts, en attendant la galerie
        k(.95); m.t = (.86, .74, .52); [tube(m, [(s_ * W2, YG + h, -W2), (s_ * 2.5, YG + h - .07, -W2 + .02), (s_ * (GR - .06), YG + h, -W2 + .02)], [.022, .022, .022], 3, 'uni', g, bouts=False) for s_ in (1, -1) for h in (.95, .5)]
    # le toit
    k = e(3); m.t = PALE; k(.05); [planche(m, (c[0] * (TB - .1), CH - .10, c[1] * (TB - .1)), (0, TF - .1, 0), .13, .14, g) for c in C4 if not LOIN[0]]
    if not LOIN[0]: m.t = (1.10, .84, .60); k(.1); m.franc = getattr(m, 'franc', {}); m.franc.update({i: .75 for i in range(len(m.V), len(m.V) + 4)}); nappe(m, [(-w, CH + .03, -w), (w, CH + .03, -w), (w, CH + .03, w), (-w, CH + .03, w)], [[3, 2, 1, 0]], 'bois', [[(0, 0), (4, 0), (4, 4), (0, 4)]])
    if not LOIN[0]:                                                                # sous le pan de devant : ses chevrons, deux pannes, et ce qui est tombé au grenier ; on ne les voit que par un trou
        n_, eau = np.array([0, .663, -.749]), lambda x, t, d: np.array([x, CH - .16 + (TF - CH + .16) * t, -TB + TB * t]) - np.array([0, .663, -.749]) * d; v0 = len(m.V)
        for x in (-1.95, -1.4, -.85, -.3, .25, .8, 1.35, 1.9): k(.08); m.t = tuple(np.array((1.62, 1.26, .86)) * g.uniform(.84, 1.1)); planche(m, eau(x, .02, .25), eau(x, min(.92, 1 - abs(x) / TB - .03), .25), .11, .13, g, haut=n_)
        for t in (.30, .62): k(.08); m.t = (1.44, 1.10, .76); planche(m, eau(-TB * (1 - t) + .1, t, .66), eau(TB * (1 - t) - .1, t, .66), .17, .17, g, haut=n_)
        for x, z_, a, b in ((.2, -1.5, 1.1, .5), (.9, -1.75, .3, .2), (1.35, -1.3, 1.9, .55), (-.2, -1.7, 2.6, .12)): k(.1); m.t = tuple(np.array((1.7, 1.36, .96)) * g.uniform(.8, 1.12)); planche(m, (x - math.cos(a) * .42, CH + .09, z_ - math.sin(a) * .3), (x + math.cos(a) * .42, CH + .12 + b, z_ + math.sin(a) * .3), .24, .035, g)
        m.franc = getattr(m, 'franc', {}); m.franc.update({i: .90 for i in range(v0, len(m.V))})
    for i in range(4): c, d = np.array(C4[i]) * TB, np.array(C4[(i + 1) % 4]) * TB; pointe(m, (c[0], CH - .16, c[1]), (d[0], CH - .16, d[1]), (0, TF, 0), g, (1.0, .82, .62), lambda u: k(.15 + .7 * u), 7, 9)
    k(.9); m.t = (.30, .31, .34); tube(m, [(0, TF - .15, 0), (0, TF + .14, 0), (0, TF + .95, 0)], [.10, .05, .02], 5, 'uni', g)
    # la cloche, à un bras, hors de la chambre : on la voit d'en bas et d'en haut
    k = e(4); k(.5); m.t = BOIS; planche(m, (1.7, 6.95, -1.55), (3.30, 6.95, -1.55), .13, .14, g); planche(m, (2.0, 6.0, -1.55), (2.8, 6.88, -1.55), .10, .10, g); k(.6); cloche(m, g, 2.95, 6.30, -1.55, 1.25)
    for s in (-1, 1): k(.7); m.t = tuple(np.array((.92, .76, .58)) * g.uniform(.9, 1.08)); nappe(m, [(2.35, 7.32, -1.55), (3.55, 7.32, -1.55), (3.55, 7.0, -1.55 + s * .48), (2.35, 7.0, -1.55 + s * .48)], [[0, 1, 2, 3]], 'bois', [[(0, 0), (1.2, 0), (1.2, .5), (0, .5)]])
    k(.8); banniere(m, g, -2.74, 8.05, -2.1)


def colonne(m, g, p, y0, y1, r=.10):
    m.t = (.84, .70, .56); tube(m, [p + [0, y0, 0], p + [0, y1, 0]], [r, r * .9], 5, 'ecorce', g, uL=.8, bouts=False)


def pointe(m, a, b, s, g, te, ordre, nv, nu=7):
    """Un pan en triangle, de bardeaux : chaque rang en a moins que celui d'en dessous."""
    a, b, s = (np.asarray(p, float) for p in (a, b, s)); n = np.cross(b - a, s - a); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; L = np.linalg.norm(b - a); H = np.linalg.norm(s - (a + b) / 2)
    if LOIN[0]: nv, nu = 2, 2
    for j in range(nv):
        v0, v1 = j / nv, (j + 1) / nv; c = max(1, round(nu * (1 - v0 * .82))); U = [0] + [(i + (g.uniform(-.14, .14) if i < c else 0)) / c for i in range(1, c)] + [1]; Q = lambda u, v: (a + (s - a) * v) * (1 - u) + (b + (s - b) * v) * u
        for i in range(c):
            ordre(j / nv); h0, h1 = .045 * g.uniform(1.0, 1.9), .004; vb = v0 - g.uniform(0, .10) / nv * (j > 0); m.t = tuple(np.array(te) * g.uniform(.74, 1.16) * (1 + np.array([.05, 0, -.05]) * g.uniform(-1, 1))); V = [Q(U[i], vb) + n * h0, Q(U[i + 1], vb) + n * h0, Q(U[i + 1], v1) + n * h1, Q(U[i], v1) + n * h1]; o, w = g.uniform(0, 5, 2); l, h = (U[i + 1] - U[i]) * L * (1 - v0), H / nv
            F = [0, 1, 2, 3] if np.cross(V[1] - V[0], V[3] - V[0]) @ n > 0 else [3, 2, 1, 0]; uv = [(o, w), (o, w + l), (o + h, w + l), (o + h, w)]; m.ajoute(V, [F], [[uv[t] for t in F]], 'bois')
    m.t = (1, 1, 1)


NEUF, YG, W2 = (1.12, .92, .68), PL - .42, 2.02


def balcon(m, g, bras, sol, cotes):
    """Le balcon du guet, devant (niveau 2), puis ses deux côtés (niveau 3) : bras de bois, plancher, garde-corps."""
    G_, N = GR - .06, 2 if LOIN[0] else 3; r = lambda i: W2 + (GR - W2) * (i + .5) / N; l = (GR - W2) / N - .012
    if bras:
        for c in C4[2:] if cotes else C4[:2]: bras(.1); m.t = NEUF; perche(m, q(c, 3.05), (c[0] * (GR - .12), YG - .08, c[1] * (GR - .12)), .10, g, 5)
        for x in (-.7, .7): bras(.4); m.t = NEUF; [planche(m, (s * 1.36, 3.5, x), (s * (GR - .12), YG - .06, x), .12, .13, g) for s in (1, -1)] if cotes else planche(m, (x, 3.5, -1.36), (x, YG - .06, -GR + .12), .12, .13, g)
    if not sol: return
    for i in range(N):
        for a, b in ((((r(i), -W2), (r(i), GR)), ((-r(i), -W2), (-r(i), GR))) if cotes else (((-GR, -r(i)), (GR, -r(i))),)): sol(.05 + .1 * i); m.t = tuple(np.array(NEUF) * g.uniform(.84, 1.06)); _planche(m, (a[0], YG, a[1]), (b[0], YG, b[1]), l, .07, g, seg=1)
    z0 = -W2 + .02
    for a, b, n in ((((G_, z0), (G_, G_), 4), ((-G_, z0), (-G_, G_), 4)) if cotes else (((-G_, -G_), (G_, -G_), 4), ((G_, -G_), (G_, z0), 1), ((-G_, -G_), (-G_, z0), 1))):
        for h in (.98, .52): sol(.4); m.t = NEUF; planche(m, (a[0], YG + h, a[1]), (b[0], YG + h, b[1]), .09, .07, g)
        for t in range(0, n, 2 if LOIN[0] else 1): sol(.35); x, z = a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n; planche(m, (x, YG - .15, z), (x, YG + 1.02 + .22 * (t == 0 and not cotes), z), .10, .10, g, haut=(1, 0, .01))
        if cotes: sol(.35); planche(m, (b[0], YG - .15, b[1]), (b[0], YG + 1.24, b[1]), .10, .10, g, haut=(1, 0, .01))
        elif n == 4: sol(.35); planche(m, (b[0], YG - .15, b[1]), (b[0], YG + 1.24, b[1]), .10, .10, g, haut=(1, 0, .01))


def trois(m, g, e):
    """1 : les bras de bois neuf, des deux côtés. 2 : le balcon devient une galerie. 3 : l'étage de pierre sort du toit. 4 : les quatre piles. 5 : la corbeille de fer et son feu. 6 : le chapeau de la lanterne. 7 : les lanternes, la poulie, les marches."""
    k = e(1); balcon(m, g, lambda u: k(u), None, 1); k = e(2); balcon(m, g, None, k, 1)
    k = e(3); f0 = len(m.F); R = rangs([(S0, 0, 0, SR + .06, SR + .06), (S1, 0, 0, SR - .04, SR - .04)], .42); souche(m, R, g, lambda y, c: tuple(np.array((1.20, 1.14, 1.02)) * g.uniform(.93, 1.05)), .5, .02); aretes(m, [(S0 + .3, 0, 0, SR + .04, SR + .04), (S1, 0, 0, SR - .04, SR - .04)], g, .42, (.17, .17, .15)); par_blocs(m, f0, lambda h: k(.05 + .85 * max(0, min(1, (h - S0) / (S1 - S0)))))
    for x in (-.45, .45): k(.9); m.t = (.10, .09, .09); nappe(m, [(x - .10, S1 - 1.05, -SR - .04), (x + .10, S1 - 1.05, -SR - .04), (x + .10, S1 - .45, -SR - .01), (x - .10, S1 - .45, -SR - .01)], [[3, 2, 1, 0]])
    k(.95); m.t = (.86, .85, .82); bloc(m, (0, S1 + .06, 0), (2 * SR + .42, .16, 2 * SR + .42), g, 'roche')
    k = e(4); y = S1 + .14; yh = y + 1.42
    for c in C4: k(.1); m.t = tuple(np.array((1.18, 1.12, 1.0)) * g.uniform(.92, 1.05)); bloc(m, (c[0] * .98, (y + yh) / 2, c[1] * .98), (.34, yh - y, .34), g, 'mur')
    k(.6); m.t = BOIS; [planche(m, a, b, .20, .18, g) for a, b in (((-1.25, yh + .06, -.98), (1.25, yh + .06, -.98)), ((-1.25, yh + .06, .98), (1.25, yh + .06, .98)), ((.98, yh + .06, -1.25), (.98, yh + .06, 1.25)), ((-.98, yh + .06, -1.25), (-.98, yh + .06, 1.25)))]
    # la corbeille : des barreaux, des braises, quatre bûches ; les flammes sont au jeu
    k = e(5); n = 6 if LOIN[0] else 9; m.t = (.30, .29, .31); V = [(math.cos(i / n * 6.2832) * r_, h, math.sin(i / n * 6.2832) * r_) for r_, h in ((.34, y + .22), (.56, y + .62)) for i in range(n)]
    for i in range(n): k(.1 + .3 * i / n); j = (i + 1) % n; [LOIN[0] or tube(m, [V[a], V[b]], [.028, .028], 3, 'uni', g, bouts=False) for a, b in ((i, n + i), (n + i, n + j))]
    k(.2); [tube(m, [(math.cos(a) * .5, y, math.sin(a) * .5), (math.cos(a) * .3, y + .26, math.sin(a) * .3)], [.04, .03], 4, 'uni', g) for a in (.8, 2.9, 5.)]; k(.6); m.t = BRAISE2; m.ajoute([(0, y + .66, 0)] + [(math.cos(i / n * 6.2832) * .50, y + .58, math.sin(i / n * 6.2832) * .52) for i in range(n)], [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)], None, 'uni')
    for i in range(2 if LOIN[0] else 5): k(.7); a = i * 1.3; m.t = BRAISE if i % 2 else (.34, .24, .20); perche(m, (math.cos(a) * .44, y + .62, math.sin(a) * .44), (-math.cos(a) * .22, y + .84 + .05 * i, -math.sin(a) * .22), .065, g, 4)
    k = e(6); hb, ht, rb = yh + .06, yh + 1.75, 1.62                                   # le chapeau, puis sa pointe
    for i in range(4): c, d = np.array(C4[i]) * rb, np.array(C4[(i + 1) % 4]) * rb; pointe(m, (c[0], hb, c[1]), (d[0], hb, d[1]), (0, ht, 0), g, (.56, .64, .66), lambda u: k(.05 + .7 * u), 5, 6)
    k(.85); m.t = (.86, .66, .32); tube(m, [(0, ht - .12, 0), (0, ht + .22, 0), (0, ht + .85, 0)], [.10, .06, .02], 5, 'uni', g); m.t = (.34, .35, .38); nappe(m, [(0, ht + .80, 0), (-.62, ht + .62, 0), (0, ht + .44, 0)], [[0, 1, 2]]); nappe(m, [(0, ht + .66, 0), (.34, ht + .80, 0), (.34, ht + .48, 0)], [[0, 1, 2]])
    k = e(7)
    G_ = GR - .06
    for x, z in ((-G_, -G_), (G_, -G_)): k(.1); m.t = (.34, .32, .32); lx, ly, lz = x * 1.0, YG + 1.42, z; bloc(m, (lx, ly - .17, lz), (.20, .05, .20), g); bloc(m, (lx, ly + .19, lz), (.24, .06, .24), g); m.t = BRAISE; bloc(m, (lx, ly, lz), (.13, .30, .13), g)
    if not LOIN[0]:                                                                # la poulie qui monte le bois du feu, et son panier
        k(.4); m.t = NEUF; planche(m, (-1.9, YG + 1.75, -2.2), (-GR - .75, YG + 1.75, -2.2), .12, .13, g); perche(m, (-GR + .1, YG - .1, -2.2), (-GR + .1, YG + 1.8, -2.2), .07, g, 5); m.t = (.80, .70, .50); X = -GR - .60; tube(m, [(X, YG + 1.70, -2.2), (X, 1.15, -2.2)], [.016, .016], 3, 'uni', g, bouts=False); m.t = (.86, .62, .36); _tube(m, [(X, .55, -2.2), (X, .95, -2.2)], [.24, .32], 8, 'bois', g)
        for i in range(4): m.t = (.86, .70, .54); perche(m, (X - .14 + .09 * i, .7, -2.35 + .06 * i), (X - .10 + .08 * i, 1.25 + .06 * (i % 2), -2.05), .045, g, 4)
    for i in range(3): k(.7 + .05 * i); yy = Y(.55, -2.0 - .42 * i); m.t = tuple(np.array(W.DALLE) * g.uniform(.95, 1.12)); LOIN[0] or pierre(m, (.42, yy + .20 - .07 * i, -1.92 - .36 * i), (.66, .14, .26), g, 1, .10, .05, 'roche')


def niveau(m, g, n):
    E2, E3 = Etapes(m, 4), Etapes(m, 7); e2 = (lambda s: lambda u=0.: E2(s, u)) if n == 2 else (lambda s: lambda u=0.: E2.deja()); m.o = 0.; m.t = (1, 1, 1); premiers(m, g); deux(m, g, e2, n)
    if n > 2: trois(m, g, lambda s: lambda u=0.: E3(s, u))
    m.o = 0.; m.t = (1, 1, 1)


if __name__ == '__main__':
    fabriquer('tour', SITE, [int(a) for a in sys.argv[1:]] or [2, 3], niveau, trous(SITE, TROU)); print('trous', trous(SITE, TROU), 'feu', monde(SITE, 0, S1 + 1.1, 0), 'guet', monde(SITE, .5, PL + 1.45, -1.9), 'cloche', monde(SITE, 2.95, 6.3, -1.55))
