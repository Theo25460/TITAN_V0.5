"""L'auberge aux niveaux 1 à 3. La ruine est celle du village (atelier/village.py du jeu) ; le niveau 1 en garde les murs, les places et l'ordre de pose, avec la finition des deux autres.
usage : auberge.py [1 2 3], puis node emballer.mjs auberge
Repère du site : z négatif vers la caméra, x positif à gauche de l'écran."""
from commun import *
from commun import _tube, _planche
SITE = 'auberge'; BORDS[0] = 0; PATINE[0] = 1
L, PR, H = 3.75, 2.55, 2.3                                                         # la première salle
AX0, AX1, AZ0, AZ1, AS, AH, AF = -8.45, -4.25, -3.75, 3.0, 2.45, 4.72, 7.45         # l'aile : ses côtés, l'étage, le bord et le faîte du toit
AM, GD = (AX0 + AX1) / 2, 1.35                                                     # son milieu ; la profondeur de la galerie
PX0, PX1, PZ0, PZ1, PS, PH, PF = -12.55, AX0, -1.75, 2.35, 3.05, 4.75, 6.55         # le porche
CZ = -2.35                                                                         # le colombier, sur le faîte de l'aile
VOLET = (.30, .50, .62)                                                            # la seule teinte que auberge.mjs sait repeindre
FIXE.append(VOLET)
CHAUX, BOIS, PALE = (1.0, .96, .88), (.42, .32, .25), (.72, .57, .44)
VIEUX = (.60, .55, .50)                                                            # les bardeaux ont vu des hivers : gris brun, jamais le jaune d'une planche neuve
TROU = {2: (-4.78, 6.49, -1.35, 1.22), 3: (-10.6, 6.32, -1.20, 1.08)}                # le milieu est au-dessus du toit : la boule n'emporte que les bardeaux, le plancher du grenier reste
Y = lambda x, z: float(W.lieu.hauteur(x, z))


def fenetre(m, x, y, z, g, l=.46, h=.84, volets=True):
    """Une fenêtre sur la façade : une lueur, un cadre, deux volets peints, un rang de fleurs."""
    v0 = len(m.V); m.t = (1.0, .74, .30); nappe(m, [(x - l, y, z - .02), (x + l, y, z - .02), (x + l, y + h, z - .02), (x - l, y + h, z - .02)], [[3, 2, 1, 0]], 'toile'); m.T[v0:] = [(.70, .47, .27), (.62, .42, .26), (.34, .31, .31), (.40, .37, .37)]; eclaire(m, v0, .85); m.t = (.52, .40, .30)
    if not LOIN[0]: planche(m, (x, y, z - .04), (x, y + h, z - .04), .05, .04, g, haut=(0, 0, 1)); planche(m, (x - l - .1, y - .05, z - .08), (x + l + .1, y - .05, z - .08), .18, .08, g)
    planche(m, (x - l - .1, y + h + .05, z - .05), (x + l + .1, y + h + .05, z - .05), .13, .12, g, haut=(0, 0, 1)); m.t = VOLET
    if volets: [(nappe(m, [(x + s * (l + .20) - .19, y, z - .08), (x + s * (l + .20) + .19, y, z - .08), (x + s * (l + .20) + .19, y + h, z - .08), (x + s * (l + .20) - .19, y + h, z - .08)], [[3, 2, 1, 0]], 'bois') if LOIN[0] else 0) or LOIN[0] or planche(m, (x + s * (l + .20), y - .03, z - .06), (x + s * (l + .20), y + h + .02, z - .06), .38, .05, g, haut=(0, 0, 1)) for s in (-1, 1)]
    if not LOIN[0]:
        for i in range(2): feuilles(m, x + (i - .5) * l, y + .01, z - .12, g)
        for i in range(5): fleur(m, x - l + .07 + i * (2 * l - .14) / 4, y + .10 + .03 * (i % 2), z - .15 - .04 * (i % 2), g, i)
        nappe(m, [(x - l, y + h * .52, z - .05), (x + l, y + h * .52, z - .05), (x + l, y + h * .52 + .05, z - .05), (x - l, y + h * .52 + .05, z - .05)], [[3, 2, 1, 0]], 'bois')


def eclaire(m, v0, q):
    """Tout ce qui est dessiné depuis v0 ne tombe jamais plus bas que q dans l'ombre des creux."""
    m.franc = getattr(m, 'franc', {}); m.franc.update({i: q for i in range(v0, len(m.V))})


def fleur(m, x, y, z, g, i):
    """Une fleur : une petite corolle à plat, un peu penchée vers la rue."""
    m.t = tuple(np.array(((.92, .42, .36), (.98, .92, .84), (.96, .70, .34))[i % 3]) * g.uniform(.85, 1.1)); a, l = g.uniform(0, 1.5), g.uniform(.034, .048); nappe(m, [(x + math.cos(a + k * math.pi / 2) * l, y + math.sin(a + k * math.pi / 2) * l * .7, z + math.sin(a + k * math.pi / 2) * l * .7) for k in range(4)], [[3, 2, 1, 0]], 'uni')


def feuilles(m, x, y, z, g):
    """Une touffe basse, sous les fleurs."""
    a, l, h = g.uniform(-.3, .3), g.uniform(.19, .23), g.uniform(.10, .14); b = len(m.V); m.t = (.34, .42, .22); nappe(m, [(x - l, y, z - .06), (x + l, y, z - .06), (x + l, y, z + .06), (x - l, y, z + .06), (x + a * l, y + h, z)], [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]], 'uni'); m.T[b:b + 4] = [(.20, .27, .16)] * 4


def enseigne(m, g, x=-.80, z=-3.75):
    """Un poteau au bord du chemin, une planche peinte, une chope."""
    y = Y(x, z); m.t = (.62, .48, .36); perche(m, (x, y - .25, z), (x, y + 2.75, z), .065, g, 5); planche(m, (x + .1, y + 2.55, z), (x - 1.0, y + 2.55, z), .09, .09, g); planche(m, (x, y + 2.05, z), (x - .42, y + 2.5, z), .06, .06, g); e = y + 2.02; X = x - .58; m.t = (.30, .31, .34)
    if not LOIN[0]: [tube(m, [(X + s * .27, y + 2.52, z), (X + s * .27, e + .30, z)], [.012, .012], 3, 'uni', g, bouts=False) for s in (-1, 1)]
    m.t = (.92, .74, .46); planche(m, (X, e - .32, z), (X, e + .32, z), .74, .05, g, haut=(0, 0, 1)); f = z - .032; m.t = (.30, .22, .17); q = lambda a, b, c, d, F=f: nappe(m, [(X + a, e + b, F), (X + c, e + b, F), (X + c, e + d, F), (X + a, e + d, F)], [[3, 2, 1, 0]], 'uni')
    q(-.16, -.20, .12, .12); q(.12, -.12, .22, -.07); q(.18, -.12, .22, .06); q(.12, .02, .22, .06); m.t = (1.2, 1.12, .92); q(-.19, .10, .15, .22, f - .004)


def premiere(m, g):
    """La salle du niveau 1, telle qu'elle est ; son bout droit est pris dans l'aile."""
    k = (.62, .46); f = [lambda t: H] * 4; e = .25
    mur(m, (-L, -PR), (L, -PR), .5, f[0], g, trous=((3.2, 4.25, -.3, 1.95), (1.2, 2.1, .95, 1.75), (5.4, 6.3, .95, 1.75)), cel=(.55, .40), pierres=.25); mur(m, (L - e, -PR + e), (L - e, PR - e), .5, f[1], g, trous=((2.0, 2.9, 1.0, 1.75),), cel=k, pierres=.3); mur(m, (L, PR), (-L, PR), .5, f[2], g, cel=k, pierres=0)
    x = L - .12; m.t = CHAUX; m.ajoute([(x, H - .05, -PR + .1), (x, H - .05, PR - .1), (x, 5.0, 0)], [[2, 1, 0]], None, 'toile'); m.t = BOIS; x += .03
    for a, b in (((x, H, -PR), (x, 5.05, 0)), ((x, H, PR), (x, 5.05, 0)), ((x, H + .02, -PR), (x, H + .02, PR)), ((x, H, 0), (x, 4.9, 0)), ((x, 3.5, -1.3), (x, 3.5, 1.3))): planche(m, a, b, .14, .10, g, haut=(1, 0, 0))
    m.t = (1, 1, 1); mur(m, (-2.9, .2), (-1.8, .2), .85, lambda t: 6.25, g, cel=(.42, .32), pied=3.6, pierres=0); m.t = (.7, .7, .72); planche(m, (-3.05, 6.36, .2), (-1.65, 6.36, .2), 1.1, .13, g, mat='roche'); m.t = (1, 1, 1)
    W.toit(m, 4.35, 1.98, 5.42, 3.32, g, 'chaume', (.84, .76, .66), .10, 2 if LOIN[0] else 4, 3 if LOIN[0] else 7, 1., 0, 0); lucarne(m, g); m.t = (.84, .72, .58); tube(m, [(-4.42, 5.44, 0), (-2.0, 5.52, 0), (0, 5.50, 0), (2.2, 5.52, 0), (4.42, 5.44, 0)], .20, 7, 'chaume', g); m.t = (.5, .38, .28)
    for i in range(0 if LOIN[0] else 7): x = -3.9 + i * 1.15; [_tube(m, [(x + (s < 0), 5.18, -.36), (x + .5, 5.70, 0)], .03, 3, 'bois', g, bouts=False) for s in (-1, 1)]
    z = -PR - .27; v0 = len(m.V); m.t = VOLET; [planche(m, (-.40 + i * .245, 0, z + .06), (-.40 + i * .245, 1.93, z + .06), .23, .06, g, haut=(0, 0, 1)) for i in range(4)]; eclaire(m, v0, .6); m.t = (.52, .40, .30); planche(m, (-.75, 2.03, z), (.68, 2.03, z), .20, .16, g); [fenetre(m, u, .94, z + .02, g) for u in (-2.25, 1.95)]
    m.t = (1, 1, 1)
    for i in range(3): pierre(m, (g.uniform(-.1, .1), .02 - i * .05, z - .42 - i * .5), (.62 - i * .05, .08, .26), g, 1, .15, .06, 'roche', rot([0, 1, 0], g.uniform(-.1, .1)))
    table(m, 2.9, -4.6, .15, g); table(m, -2.35, -4.6, -.2, g); tonneau(m, 4.15, 0, -2.6, g); tonneau(m, 4.35, 0, -1.9, g, .66, .26)
    enseigne(m, g); m.t = (1, 1, 1)


def lucarne(m, g, x=.15):
    """Une lucarne sous une paupière de chaume : au soir, sa vitre se voit de loin."""
    z, l, b = -2.42, 1.28, 3.02; pente = lambda y: -PR * 1.302 * (1 - (y - 1.98) / 3.44); fenetre(m, x, b + .10, z, g, .36, .58, volets=False); n = 4 if LOIN[0] else 8
    a = np.linspace(-1, 1, n + 1); y = b + .02 + .98 * np.cos(a * math.pi / 2) ** .75; v0 = len(m.V); m.t = tuple(np.array(CHAUX) * .92); nappe(m, [(x + l * .86 * q, b - .12, z + .02) for q in a[::n // 2]] + [(x + l * .86 * q, h - .06, z + .02) for q, h in zip(a, y)], [[0, 3 + i, 3 + i + 1] if i < n // 2 else [2, 3 + i, 3 + i + 1] for i in range(n)] + [[0, 3 + n // 2, 2]], 'toile'); eclaire(m, v0, .7)
    m.t = (.84, .76, .66); D = [(x + l * q, h + .10, z - .24) for q, h in zip(a, y)]; F = [(x + l * q * .96, h + .20 + .10 * (1 - q * q), min(pente(h + .30) + .20, -.15)) for q, h in zip(a, y)]; B = [(p[0], p[1] - .17, p[2] + .03) for p in D]; k = lambda i: (i / n * 2 * l, 0)
    m.ajoute(D + F + B, [[i, n + 1 + i, n + 2 + i, i + 1] for i in range(n)] + [[2 * n + 2 + i, i, i + 1, 2 * n + 3 + i] for i in range(n)], [[(k(i)[0], 0), (k(i)[0], 1.6), (k(i + 1)[0], 1.6), (k(i + 1)[0], 0)] for i in range(n)] + [[(k(i)[0], 0), (k(i)[0], .2), (k(i + 1)[0], .2), (k(i + 1)[0], 0)] for i in range(n)], 'chaume', True); m.nappes.update(range(len(m.F) - 2 * n, len(m.F))); m.T[-(n + 1):] = [(.42, .36, .30)] * (n + 1); m.t = (1, 1, 1)


def salle(m, g):
    """Le niveau 1 : la salle seule, dans l'ordre de pose du jeu (les murs montent, puis les pignons, la cheminée, le chaume, la porte, les tables)."""
    p, z = PR, -PR - .27; m.o = .05; cel = (.52, .38)
    for a, b, tr, pi in (((-L, -p), (L, -p), ((3.2, 4.25, -.3, 1.95), (1.2, 2.1, .95, 1.75), (5.4, 6.3, .95, 1.75)), .3), ((L, -p), (L, p), ((2.0, 2.9, 1.0, 1.75),), .25), ((L, p), (-L, p), ((2.4, 3.2, 1.0, 1.7), (4.8, 5.6, 1.0, 1.7)), .15), ((-L, p), (-L, -p), (), .25)): mur(m, a, b, .5, lambda t: H, g, trous=tr, cel=cel, pierres=pi)
    hi = max(v[1] for v in m.V); m.O = [.05 + .40 * max(0, v[1]) / hi for v in m.V]; m.monte = (len(m.O), hi); m.o = .46
    for s in (-1, 1):
        x = s * (L - .12); m.t = CHAUX; m.ajoute([(x, H - .05, -p + .1), (x, H - .05, p - .1), (x, 5.0, 0)], [[0, 1, 2] if s < 0 else [2, 1, 0]], None, 'toile'); m.t = BOIS; x += s * .03
        for a, b in (((x, H, -p), (x, 5.05, 0)), ((x, H, p), (x, 5.05, 0)), ((x, H + .02, -p), (x, H + .02, p)), ((x, H, 0), (x, 4.9, 0)), ((x, 3.5, -1.3), (x, 3.5, 1.3))): planche(m, a, b, .14, .10, g, haut=(1, 0, 0))
    m.t = (1, 1, 1); m.o = .5; mur(m, (-2.9, .2), (-1.8, .2), .85, lambda t: 6.25, g, cel=(.42, .32), pied=2.4, pierres=0); m.t = (.7, .7, .72); planche(m, (-3.05, 6.36, .2), (-1.65, 6.36, .2), 1.1, .13, g, mat='roche'); m.t = (1, 1, 1)
    W.toit(m, 4.35, 1.98, 5.42, 3.32, g, 'chaume', (.84, .76, .66), .10, 2 if LOIN[0] else 6, 3 if LOIN[0] else 11, 1., .56, .84); m.o = .85; lucarne(m, g); m.o = .86; m.t = (.84, .72, .58); tube(m, [(-4.42, 5.44, 0), (-2.0, 5.52, 0), (0, 5.50, 0), (2.2, 5.52, 0), (4.42, 5.44, 0)], .20, 7, 'chaume', g); m.t = (.5, .38, .28)
    for i in range(0 if LOIN[0] else 8): x = -3.9 + i * 1.0; [_tube(m, [(x + (s < 0), 5.18, -.36), (x + .5, 5.70, 0)], .03, 3, 'bois', g, bouts=False) for s in (-1, 1)]
    m.o = .88; v0 = len(m.V); m.t = VOLET; [planche(m, (-.40 + i * .245, 0, z + .06), (-.40 + i * .245, 1.93, z + .06), .23, .06, g, haut=(0, 0, 1)) for i in range(4)]; eclaire(m, v0, .6); m.t = (.52, .40, .30); planche(m, (-.75, 2.03, z), (.68, 2.03, z), .20, .16, g); [fenetre(m, u, .94, z + .02, g) for u in (-2.25, 1.95)]
    m.t = (1, 1, 1); m.o = .93
    for i in range(3): pierre(m, (g.uniform(-.1, .1), .02 - i * .05, z - .42 - i * .5), (.62 - i * .05, .08, .26), g, 1, .15, .06, 'roche', rot([0, 1, 0], g.uniform(-.1, .1)))
    table(m, 2.9, -4.6, .15, g); table(m, -2.35, -4.6, -.2, g); tonneau(m, 4.15, 0, -2.6, g); tonneau(m, 4.35, 0, -1.9, g, .66, .26); caisse(m, -4.3, 0, -2.4, .3, .5, g); m.o = .96; enseigne(m, g); m.o = 0.; m.t = (1, 1, 1)


def table(m, x, z, a, g):
    m.t = (.80, .65, .49); R = rot([0, 1, 0], -a); w = lambda *q: np.array(q, float) @ R.T + [x, .02, z]
    if not LOIN[0]:
        for k in (-.25, 0, .25): _planche(m, w(-.95, .74, k), w(.95, .74, k), .24, .05, g, seg=1)
        for e in (-.7, .7): _planche(m, w(e, 0, -.3), w(e, .72, .1), .09, .07, g, haut=R @ [1, 0, 0], seg=1); _planche(m, w(e, 0, .3), w(e, .72, -.1), .09, .07, g, haut=R @ [1, 0, 0], seg=1)
        for k in (-.78, .78): _planche(m, w(-.9, .42, k), w(.9, .42, k), .24, .05, g, seg=1); [_planche(m, w(e, 0, k), w(e, .42, k), .2, .06, g, haut=R @ [1, 0, 0], seg=1) for e in (-.65, .65)]
        for u, v, te in ((-.5, .1, (.95, .90, .8)), (.15, -.14, (.55, .72, .78)), (.55, .12, (.92, .62, .34))): m.t = te; q = w(u, .77, v); tube(m, [q, q + [0, .09, 0]], [.07, .11], 6, 'toile', g)
        m.t = (1, 1, 1); return
    [_planche(m, w(-.95, h, s), w(.95, h, s), l, .06, g, seg=1) for h, s, l in ((.74, 0, .76), (.42, -.78, .24), (.42, .78, .24))]


def colombe(m, a, b, n, g, l=.15, e=.075):
    """Un bois de colombage : la face et ses deux chants. Le dos est dans le mur."""
    a, b, n = (np.asarray(q, float) for q in (a, b, n)); d = b - a; L_ = np.linalg.norm(d); s = np.cross(n, d / L_) * l / 2; u, v = g.uniform(0, 5), g.integers(0, 5) * .32; V = [a - s + n * e, a + s + n * e, b + s + n * e, b - s + n * e, a - s, a + s, b + s, b - s]
    F = [[0, 1, 2, 3], [4, 0, 3, 7], [1, 5, 6, 2]][:1 if LOIN[0] else 3]; F = F if np.cross(V[1] - V[0], V[3] - V[0]) @ n > 0 else [f[::-1] for f in F]; UV = {0: (u, v), 1: (u, v + l), 2: (u + L_, v + l), 3: (u + L_, v), 4: (u, v - e), 7: (u + L_, v - e), 5: (u, v + l + e), 6: (u + L_, v + l + e)}; m.ajoute(V, F, [[UV[i] for i in f] for f in F], 'bois')


def chaux(m, V, F, bas=.92, haut=.62):
    """Un panneau de chaux. Le toit fait un peu d'ombre en haut, jamais de noir."""
    y = [v[1] for v in V]; b = len(m.V); m.franc = getattr(m, 'franc', {}); m.franc.update({b + i: bas + (haut - bas) * (q - min(y)) / (max(y) - min(y)) for i, q in enumerate(y)}); nappe(m, V, [F], 'toile', [[((V[i][0] + V[i][2]) * .5, V[i][1] * .5) for i in F]])


def pan(m, a, b, y0, y1, g, k, bois=(), te=CHAUX):
    """Un mur d'étage : la chaux, puis les bois par-dessus. a, b : le bas, le dehors est à droite quand on va de a vers b. bois : (u, y, u, y) de 0 à 1."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; n = np.array([d[1], -d[0]]) / np.hypot(*d); p = lambda u, v, e=0.: (a[0] + d[0] * u + n[0] * e, y0 + (y1 - y0) * v, a[1] + d[1] * u + n[1] * e); k(.35); m.t = te; chaux(m, [p(0, 0), p(1, 0), p(1, 1), p(0, 1)], [3, 2, 1, 0])
    for i, (u0, v0, u1, v1) in enumerate(bois[::2] if LOIN[0] else bois): k(.1 + .5 * i / len(bois)); m.t = tuple(np.array(BOIS) * g.uniform(.86, 1.14)); colombe(m, p(u0, v0), p(u1, v1), (n[0], 0, n[1]), g)


poteaux = lambda *u: [(0, .03, 1, .03), (0, .97, 1, .97)] + [(q, 0, q, 1) for q in u]
CADRE = lambda n: [(0, .03, 1, .03), (0, .97, 1, .97)] + [(i / n, 0, i / n, 1) for i in range(n + 1)]


def eclairees(m, n, q):
    """Les n sommets à venir."""
    m.franc = getattr(m, 'franc', {}); m.franc.update({len(m.V) + i: q for i in range(n)})


def deux(m, g, e, n):
    """1 : le bas de l'aile, en pierre. 2 : l'étage, bois et chaux. 3 : le toit de bardeaux et la cheminée. 4 : la galerie, l'escalier, les volets."""
    k = e(1); f0 = len(m.F); m.t = NEUVE; hz = AZ0 + .27
    mur(m, (AX0, hz), (AX1, hz), .5, lambda t: AS, g, trous=((2.7, 3.55, -.3, 2.0),), cel=(.52, .40), pierres=.25); mur(m, (AX1 - .25, AZ0 + .3), (AX1 - .25, -PR), .5, lambda t: AS, g, cel=(.6, .5), pierres=.1); mur(m, (AX0 + .25, AZ1), (AX0 + .25, AZ0 + .3), .5, lambda t: AS, g, cel=(1.1, .7), pierres=0); mur(m, (AX1, AZ1 - .25), (AX0, AZ1 - .25), .5, lambda t: AS, g, cel=(1.2, .8), pierres=0)
    if n == 2: par_blocs(m, f0, lambda h: k(.05 + .85 * min(1, h / AS)))
    k(.9); m.t = VOLET; [planche(m, (AX0 + 2.83 + i * .20, 0, AZ0 + .10), (AX0 + 2.83 + i * .20, 1.98, AZ0 + .10), .19, .06, g, haut=(0, 0, 1)) for i in range(4)]; fenetre(m, AX0 + 1.35, .98, AZ0, g, .40, .74, False)
    # l'étage avance un peu sur la rue, porté par des bouts de poutre
    k = e(2); z = AZ0 - .16; m.t = BOIS
    for i in range(3 if LOIN[0] else 7): k(.05); x = AX0 + .12 + (AX1 - AX0 - .24) * i / (2 if LOIN[0] else 6); planche(m, (x, AS + .02, z - GD - .1), (x, AS + .02, AZ0 + .5), .15, .16, g)
    d = [(.02, .36, .16, .05), (.98, .36, .84, .05), (.19, .05, .19, .38), (.81, .05, .81, .38)]; pan(m, (AX0 - .05, z), (AX1 + .05, z), AS + .1, AH + .05, g, k, poteaux(0, .385, .625, 1) + d); pan(m, (AX1 + .05, z), (AX1 + .05, AZ1), AS + .1, AH + .05, g, k, CADRE(5)); pan(m, (AX0 - .05, AZ1), (AX0 - .05, z), AS + .1, AH + .05, g, k, CADRE(5) + [(.0, .05, .2, .95), (.8, .95, 1, .05)]); pan(m, (AX1 + .05, AZ1), (AX0 - .05, AZ1), AS + .1, AH + .05, g, k, CADRE(2))
    k(.7); h = lambda x: AH + (AF - AH) * (1 - abs(x - AM) / (AX1 - AM + .05)) - .10; m.t = CHAUX
    for z_, s in ((z, 1), (AZ1, -1)):
        k(.7); m.t = CHAUX; chaux(m, [(AX0 - .05, AH, z_), (AX1 + .05, AH, z_), (AM, h(AM), z_)], [2, 1, 0] if s > 0 else [0, 1, 2], .8, .6)
        for a, b in (((AM, AH + 1.0 if s > 0 else AH), (AM, h(AM))), ((AM - 1.05, AH), (AM - 1.05, h(AM - 1.05))), ((AM + 1.05, AH), (AM + 1.05, h(AM + 1.05))), ((AM - 1.35, AH + 1.2), (AM + 1.35, AH + 1.2)))[:4 if s > 0 else 1]: k(.8); m.t = BOIS; colombe(m, (a[0], a[1], z_), (b[0], b[1], z_), (0, 0, -s), g)
    # le toit
    k = e(3); zt, zb = z - .62, AZ1 + .38; m.t = PALE; k(.05)
    for z_ in (zt + .10, -1.6, 1.0) if not LOIN[0] else (zt + .10,): [planche(m, (AM + s * 2.72, AH - .22, z_), (AM, AF - .10, z_), .14, .15, g, haut=(0, 0, 1)) for s in (-1, 1)]
    if not LOIN[0]: m.t = (1.20, .92, .66); k(.1); eclairees(m, 4, .8); nappe(m, [(AX0, AH + .02, z), (AX1, AH + .02, z), (AX1, AH + .02, AZ1), (AX0, AH + .02, AZ1)], [[3, 2, 1, 0]], 'bois', [[(0, 0), (4, 0), (4, 6), (0, 6)]])
    v0 = len(m.V)
    for s in (-1, 1): bardeaux(m, (AM + s * 2.78, AH - .28, zt), (AM + s * 2.78, AH - .28, zb), (AM, AF, zb), (AM, AF, zt), 9, 7, g, VIEUX, ordre=lambda u: k(.2 + .6 * u))
    eclaire(m, v0, .62)                                                            # le pan à l'ombre reste lisible
    k(.85); m.t = (.70, .56, .44); planche(m, (AM, AF + .05, zt - .04), (AM, AF + .05, zb + .04), .22, .08, g)
    k(.7); m.t = NEUVE; R = rangs([(4.9, AM - 1.15, 1.75, .46, .40), (8.05, AM - 1.15, 1.75, .40, .35)], .5); souche(m, R, g, lambda y, c: tuple(np.array(NEUVE) * g.uniform(.92, 1.05)), .40); k(.92); m.t = (.7, .7, .72); bloc(m, (AM - 1.15, 8.12, 1.75), (1.02, .13, .90), g, 'roche'); m.t = (.86, .52, .36); [tube(m, [(AM - 1.15 + s * .2, 8.15, 1.75), (AM - 1.15 + s * .2, 8.55, 1.75)], [.13, .10], 7, 'uni', g) for s in (-1, 1)]
    # la galerie : on y arrive par l'escalier, on y secoue les draps
    k = e(4); zg = z - GD; fl = AS + .13; m.t = PALE
    for i in range(3 if LOIN[0] else 5): k(.05); q = z - GD * (i + .5) / (3 if LOIN[0] else 5); m.t = tuple(np.array((.78, .64, .50)) * g.uniform(.86, 1.1)); _planche(m, (AX0 - .12, fl, q), (AX1 + .12, fl, q), GD / (3 if LOIN[0] else 5) - .012, .06, g, seg=1)
    xc, le = AX0 + .80, .46                                                        # l'escalier descend tout droit vers la place, entre deux poteaux ; la rampe s'ouvre devant lui
    m.t = (.74, .58, .42); [planche(m, (x, Y(x, zg) - .1, zg + .06), (x, fl + 1.0, zg + .06), .15, .15, g, haut=(1, 0, 0)) for x in (AX0 - .04, AM - .55, AX1 + .04)]
    k(.2); m.t = PALE; [planche(m, (a, fl + h_, zg + .06), (b, fl + h_, zg + .06), .09, .07, g) for a, b in ((AX0 - .04, xc - le), (xc + le, AX1 + .04)) for h_ in (.94, .14)]; [planche(m, (x, fl + .94, zg + .06), (x, fl + .94, z), .09, .07, g) for x in (AX0 - .04, AX1 + .04)]
    for i in range(0 if LOIN[0] else 7): k(.25); x = xc + le + .26 + i * (AX1 - xc - le - .44) / 6; planche(m, (x, fl + .14, zg + .06), (x, fl + .92, zg + .06), .07, .035, g, haut=(0, 0, 1))
    zf = zg - 2.35; y0 = Y(xc, zf); N = 5 if LOIN[0] else 10; m.t = (.80, .62, .46); k(.3); [planche(m, (xc + s * le, y0 - .12, zf - .12), (xc + s * le, fl - .06, zg + .10), .24, .06, g, haut=(1, 0, 0)) for s in (-1, 1)]
    for i in range(N): u = (i + .5) / N; k(.32 + .2 * u); m.t = tuple(np.array(PALE) * g.uniform(.88, 1.12)); zz, y = zf + (zg + .05 - zf) * u, y0 + (fl - y0) * (i + 1) / (N + .35); _planche(m, (xc - le + .02, y, zz), (xc + le - .02, y, zz), .285 if not LOIN[0] else .5, .055, g, seg=1)
    k(.55); m.t = PALE
    for s in (-1, 1)[LOIN[0]:]: planche(m, (xc + s * (le + .05), y0 - .1, zf + .05), (xc + s * (le + .05), y0 + 1.0, zf + .05), .10, .10, g, haut=(1, 0, 0)); planche(m, (xc + s * (le + .05), y0 + .96, zf), (xc + s * (le + .05), fl + .94, zg + .06), .09, .07, g, haut=(1, 0, 0)); planche(m, (xc + s * (le + .05), fl - .1, zg + .05), (xc + s * (le + .05), fl + 1.0, zg + .05), .10, .10, g, haut=(1, 0, 0))
    # la porte de la galerie, les volets
    k(.7); m.t = VOLET; [planche(m, (AM - .3 + i * .20, fl, z - .06), (AM - .3 + i * .20, fl + 1.78, z - .06), .19, .05, g, haut=(0, 0, 1)) for i in range(4)]; [(k(.8), fenetre(m, AM + s * 1.32, AS + .95, z, g, .34, .80)) for s in (-1, 1)]; k(.85); fenetre(m, AM, AH + .32, z, g, .30, .62)
    k(.9); m.t = (1.0, .96, .88); q = AX0 + 1.35                                   # un drap sur la rampe
    if not LOIN[0]: W.tissu(m, (q, fl + .99, zg - .01), (q + .8, fl + .99, zg - .01), (q + .8, fl + .22, zg - .04), (q, fl + .30, zg - .04), 0, 3, g, (1.0, .96, .86))


def porche(m, g, e):
    """1 : les piles et l'arc. 2 : la chambre au-dessus. 3 : son toit. 4 : la charrette, dessous."""
    xm = (PX0 + PX1) / 2; r = 1.32; k = e(1); f0 = len(m.F); m.t = NEUVE; sol = min(Y(PX0, z) for z in (PZ0, PZ1))
    for z in (PZ0 + .28, PZ1 - .28)[:2 - LOIN[0]]:
        for a, b in ((PX0, xm - r), (xm + r, PX1 + .2)): mur(m, (a, z), (b, z), .56, lambda t: 1.62, g, cel=(.5, .42) if z < 0 else (1., 1.), pierres=.2 if z < 0 else 0, pied=sol - .3)
    mur(m, (PX0 + .25, PZ1 - .3), (PX0 + .25, PZ0 + .3), .5, lambda t: PS, g, cel=(1.0, .7), pierres=0, pied=sol - .3); par_blocs(m, f0, lambda h: k(.05 + .4 * min(1, max(0, h) / 1.7)))
    n = 5 if LOIN[0] else 9; m.t = NEUVE
    for z, d in ((PZ0 + .28, 1), (PZ1 - .28, 0))[:2 - LOIN[0]]:                                   # l'arc, et la pierre au-dessus de lui jusqu'à l'étage
        for i in range(n if d or LOIN[0] else 5):
            a = math.pi * (i + .5) / n
            if d: k(.55 + .25 * math.sin(a)); m.t = tuple(np.array((1.24, 1.18, 1.06)) * g.uniform(.86, 1.06)); pierre(m, (xm + math.cos(a) * (r + .14), 1.60 + math.sin(a) * (r + .10), z - .06), (.20, .235 * 11 / n, .34), g, 1, .08, .04, 'mur', rot([0, 0, 1], a))
        nq = 2 * n; q = np.linspace(PX0, PX1 + .2, nq + 1); b = lambda x: 1.6 + (math.sqrt(max(0, 1 - ((x - xm) / (r + .2)) ** 2)) * (r + .2) if abs(x - xm) < r + .2 else 0.); zf = z - .28 * (1 if d else -1); k(.8); m.t = NEUVE
        nappe(m, [p for x in q for p in ((x, min(PS, b(x)), zf), (x, PS, zf))], [[2 * i + 1, 2 * i + 3, 2 * i + 2, 2 * i] for i in range(nq) if min(b(q[i]), b(q[i + 1])) < PS - .02], 'mur', [[(q[i], PS), (q[i + 1], PS), (q[i + 1], b(q[i + 1])), (q[i], b(q[i]))] for i in range(nq) if min(b(q[i]), b(q[i + 1])) < PS - .02])
    m.t = (.30, .24, .20); k(.9); nappe(m, [(PX0 + .3, PS - .02, PZ0 + .5), (PX1, PS - .02, PZ0 + .5), (PX1, PS - .02, PZ1 - .5), (PX0 + .3, PS - .02, PZ1 - .5)], [[0, 1, 2, 3]], 'bois')
    k = e(2); z = PZ0 - .14; pan(m, (PX0 - .08, z), (PX1, z), PS, PH + .05, g, k, poteaux(0, .27, .73, 1) + [(.03, .95, .24, .05), (.97, .95, .76, .05)]); pan(m, (PX0 - .08, PZ1), (PX0 - .08, z), PS, PH + .05, g, k, CADRE(3)); pan(m, (PX1, PZ1), (PX0 - .08, PZ1), PS, PH + .05, g, k, CADRE(2)); k(.8); fenetre(m, xm, PS + .5, z, g, .44, .80)
    zc = (PZ0 + PZ1) / 2 - .07; dz = (PZ1 - PZ0) / 2 + .07; m.t = CHAUX; k(.7); chaux(m, [(PX0 - .08, PH, zc - dz), (PX0 - .08, PH, zc + dz), (PX0 - .08, PF - .12, zc)], [0, 1, 2]); m.t = BOIS; planche(m, (PX0 - .11, PH, zc), (PX0 - .11, PF - .1, zc), .14, .1, g, haut=(1, 0, 0))
    k = e(3); k(.05); m.t = PALE; [planche(m, (x, PH - .25, zc + s * (dz + .42)), (x, PF - .08, zc), .13, .14, g, haut=(1, 0, 0)) for s in (-1, 1) for x in ((PX0 - .42,) if LOIN[0] else (PX0 - .42, xm - .5, xm + .9))]
    if not LOIN[0]: m.t = (1.20, .92, .66); eclairees(m, 4, .8); nappe(m, [(PX0, PH + .02, z), (PX1, PH + .02, z), (PX1, PH + .02, PZ1), (PX0, PH + .02, PZ1)], [[3, 2, 1, 0]], 'bois', [[(0, 0), (4, 0), (4, 4), (0, 4)]])
    for s in (-1, 1): bardeaux(m, (PX0 - .50, PH - .30, zc + s * (dz + .48)), (PX1 + .15, PH - .30, zc + s * (dz + .48)), (PX1 + 1.35, PF, zc), (PX0 - .50, PF, zc), 6, 4, g, tuple(np.array(VIEUX) * .92), ordre=lambda u: k(.2 + .65 * u))
    k(.92); m.t = (.60, .50, .42); planche(m, (PX0 - .55, PF + .05, zc), (PX1 + 1.3, PF + .05, zc), .20, .08, g)
    # la charrette attend sous l'arc, ses brancards dehors
    k = e(4); k(.1); y = Y(xm, PZ0) + .62; m.t = (.90, .72, .54); z0, z1 = PZ0 - .55, PZ0 + 1.45; [_planche(m, (xm + u * .23, y, z0), (xm + u * .23, y, z1), .22, .05, g, seg=1) for u in (-2, -1, 0, 1, 2)]
    for s in (-1, 1): k(.2); m.t = (.86, .68, .50); planche(m, (xm + s * .60, y + .22, z0), (xm + s * .60, y + .22, z1), .28, .05, g, haut=(1, 0, 0)); planche(m, (xm + s * .42, y - .02, z0), (xm + s * .34, Y(xm, z0 - 1.5) + .12, z0 - 1.5), .08, .07, g); k(.4); LOIN[0] or roue(m, (xm + s * .76, y - .10, PZ0 + .35), .50, (1, 0, 0), g, (.66, .50, .38), 2, 8)
    for zz, te in ((z0 + .42, (.86, .66, .46)), (z0 + 1.05, (.78, .58, .40))) if not LOIN[0] else (): k(.7); m.t = te; tube(m, [(xm - .42, y + .30, zz), (xm, y + .30, zz), (xm + .42, y + .30, zz)], [.22, .27, .22], 8, 'bois', g)


def colombier(m, g, k):
    """Une petite tour à six pans posée sur le faîte : des trous noirs, des planchettes, un chapeau pointu, trois pigeons."""
    c = lambda a, r, y: (AM + math.cos(a) * r, y, CZ + math.sin(a) * r); q = 6; A = [math.pi / 6 + i * math.pi / 3 for i in range(q)]; y0, y1, y2 = AF - .75, AF + 1.35, AF + 2.75; r0, r1 = .74, .86; k(.05)
    for i in range(q):
        a, b = A[i], A[(i + 1) % q]; k(.1 + .04 * i); m.t = tuple(np.array((1.12, 1.04, .90)) * g.uniform(.95, 1.04)); nappe(m, [c(a, r0, y0), c(b, r0, y0), c(b, r1, y1), c(a, r1, y1)], [[3, 2, 1, 0]], 'toile', [[(0, 1), (.8, 1), (.8, 0), (0, 0)]]); k(.3); m.t = BOIS; planche(m, c(a, r0 + .02, y0), c(a, r1 + .02, y1), .10, .10, g)
        if math.sin((a + b) / 2 if b > a else A[0] - math.pi / 6) > .6: continue
        w = np.array(c(a, 1, 0)) - np.array(c(b, 1, 0)); w /= np.linalg.norm(w); mi = (np.array(c(a, .78, 0)) + np.array(c(b, .78, 0))) / 2; o = np.array([mi[0] - AM, 0, mi[2] - CZ]); o /= np.linalg.norm(o)
        for h_ in (.42, 1.05) if not LOIN[0] else (.7,):
            for s in (-.19, .19) if not LOIN[0] else (0,): p = mi + w * s + o * (.045 + .05 * h_) + [0, y0 + .55 + h_ - .05, 0]; k(.5); m.t = (.13, .11, .10); l = .085 if not LOIN[0] else .2; nappe(m, [p - w * l, p + w * l, p + w * l + [0, .19, 0], p - w * l + [0, .19, 0]], [[0, 1, 2, 3]])
            m.t = PALE; p = mi + o * .12 + [0, y0 + .50 + h_ - .05, 0]; LOIN[0] or _planche(m, p - w * .36, p + w * .36, .16, .035, g, seg=1)
    k(.65); nr = 1 if LOIN[0] else 4                                               # le chapeau : quatre rangs de bardeaux
    for j in range(nr):
        ra, rb = (1.22 * (1 - j / nr) + .02 + (.07 if j else 0)), 1.22 * (1 - (j + 1) / nr) + .02; ya, yb = y1 - .12 + (y2 - y1 + .12) * j / nr, y1 - .12 + (y2 - y1 + .12) * (j + 1) / nr
        for i in range(q):
            a, b = A[i], A[(i + 1) % q]; b += (b < a) * 2 * math.pi
            for h_ in range(1 if LOIN[0] or j == nr - 1 else 2): u, v = a + (b - a) * h_ / (1 if LOIN[0] or j == nr - 1 else 2), a + (b - a) * (h_ + 1) / (1 if LOIN[0] or j == nr - 1 else 2); f = .92 if (h_ == 1) != (j == nr - 1) else 1.; k(.65 + .06 * j); m.t = tuple(np.array((.62, .66, .70)) * g.uniform(.82, 1.14)); nappe(m, [c(u, ra, ya), c(v, ra, ya), c(v, rb, yb), c(u, rb, yb)], [[3, 2, 1, 0]], 'bois', [[(.5, 0), (.5, .4), (0, .4), (0, 0)]])
    k(.92); m.t = (.30, .31, .34); tube(m, [(AM, y2 - .1, CZ), (AM, y2 + .75, CZ)], [.035, .02], 4, 'uni', g); nappe(m, [(AM - .02, y2 + .50, CZ), (AM - .42, y2 + .66, CZ), (AM - .42, y2 + .38, CZ)], [[0, 1, 2]])
    for x, y, z, s in ((AM + .55, AF + .19, .4, 1), (AM - .1, AF + .19, 1.0, -1), (AM + .15, y1 - 1.18, CZ - .98, 1)) if not LOIN[0] else (): pigeon(m, x, y, z, s, k)


def pigeon(m, x, y, z, s, k):
    """Un pigeon blanc : un corps, une tête, une queue. Il tient dans la main."""
    k(.97); m.t = (1.25, 1.24, 1.20); V = [(x - s * .16, y + .09, z), (x, y + .02, z - .07), (x, y + .02, z + .07), (x, y + .17, z), (x + s * .12, y + .13, z), (x + s * .11, y + .24, z), (x + s * .20, y + .20, z)]; nappe(m, V, [[0, 1, 3], [0, 3, 2], [1, 4, 3], [2, 3, 4], [3, 4, 5], [4, 6, 5]], 'uni')


def treille(m, g, k, k2):
    """Au-dessus de la table de gauche : quatre poteaux, des lattes, la vigne et ses grappes."""
    X, Z = (1.35, 4.55), (-6.0, -3.35); y = 2.46; k(.05); m.t = (.80, .64, .48); [perche(m, (x, Y(x, z) - .2, z), (x, y, z), .07, g, 5) for x in X for z in Z]; k(.35); [perche(m, (X[0] - .3, y + .04, z), (X[1] + .3, y + .04, z), .06, g, 5) for z in Z]
    for i in range(3 if LOIN[0] else 6): k(.55 + .05 * i); x = X[0] + (X[1] - X[0]) * i / (2 if LOIN[0] else 5); perche(m, (x, y + .13, Z[0] - .28), (x, y + .13, Z[1] + .28), .038, g, 4)
    m.t = (.46, .36, .28); k2(.05); [tube(m, [(x + .12, Y(x, z), z + .1), (x + .05, 1.2, z + .05), (x - .1 * s, y + .1, z), (x - .8 * s, y + .2, z + .3)], [.05, .04, .035, .02], 4, 'ecorce', g) for x, z, s in ((X[1], Z[1], 1), (X[0], Z[0], -1))]
    r = np.random.default_rng(5); N = 19 if LOIN[0] else 146; X6 = [X[0] + (X[1] - X[0]) * i / 5 for i in range(6)]
    for i in range(N):                                                            # les feuilles pendent un peu, chacune pliée en deux : la lumière passe entre elles
        x, z = X6[i % 6] + r.normal(0, .13), r.uniform(Z[0] - .40, Z[1] + .40)      # en guirlandes le long des lattes, le jour passe entre elles
        if i % 4 == 0: x, z = r.uniform(X[0] - .35, X[1] + .35), (Z[0], Z[1])[i % 8 // 4] + r.normal(0, .12)
        t = bruit3(np.array([[x * .9, 3., z * .9]]), 3)[0] + r.uniform(-.25, .25); bord = min(abs(x - X[0]), abs(x - X[1]), abs(z - Z[0]), abs(z - Z[1])) < .3; k2(.15 + .6 * i / N); h = y + .16 + r.uniform(0, .16) - (.45 * r.uniform() if bord else 0); s = r.uniform(.105, .175) * (3.2 if LOIN[0] else 1); a = r.uniform(0, 6.3); u, v = np.array([math.cos(a), -.25, math.sin(a)]) * s, np.array([-math.sin(a), -.30, math.cos(a)]) * s; c = np.array([x, h, z]); v2 = v * [-1, 1, -1]
        m.t = tuple(np.array((.21, .28, .14) if t < .16 else (.31, .33, .16) if t < .34 else (.44, .29, .16)) * r.uniform(.72, 1.22)); nappe(m, [c - u * .7, c + v, c + u * 1.2, c + v2], [[0, 1, 2], [0, 2, 3]], 'uni'); b = len(m.V) - 4; m.T[b] = tuple(np.array(m.t) * .55); m.T[b + 2] = tuple(np.array(m.t) * 1.18)
    for i in range(0 if LOIN[0] else 9): k2(.85); x, z = r.uniform(*X), Z[0] - .12 + (i % 2) * r.uniform(0, 1.6); m.t = tuple(np.array((.20, .13, .26)) * r.uniform(.8, 1.3)); h = y - .02; nappe(m, [(x - .065, h, z), (x, h, z - .065), (x + .065, h, z), (x, h, z + .065), (x, h - .21, z)], [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]], 'uni')


# ---- les dégâts. La salle : le chaume percé près de la cheminée, puis tombé dedans, la façade ouverte. L'aile : son pan de gauche, puis tout le devant. Le porche : son toit.
B_, S_ = ('bois',), ('bois', 'uni', 'toile', 'mur', 'roche')
volet_ = lambda x, y, z: lambda c, mat: mat == 'bois' and abs(c[0] - x) < .12 and abs(c[1] - y) < .12 and abs(c[2] - z) < .2
VO = (-2.25 - .66, 1.36, -PR - .33); VA = (AM + 1.32 + .54, AS + 1.35, AZ0 - .24)
salle1 = [(-1.75, 3.55, -1.75, 1.15, ('chaume',)), volet_(*VO)]
salle2 = [lambda c, mat: mat == 'chaume' and c[0] > -2.7, lambda c, mat: mat == 'bois' and c[1] > 4.9 and c[0] > -2.9, lambda c, mat: .9 < c[1] and abs(c[0] - .15) < 1.3 and c[2] < -1.4 and c[1] < 4.9, (1.55, 1.9, -PR, 1.25, S_), (2.2, .9, -PR, 1.0, S_), (-2.3, 6.1, .2, 1.0, ('mur', 'roche')), lambda c, mat: mat in ('bois', 'toile', 'uni') and 1.2 < c[0] < 3.2 and c[2] < -PR and c[2] > -3.4]
DEGATS = {1: {1: salle1, 2: salle2},
          2: {1: salle1 + [(-4.9, 6.2, -1.9, 1.15, B_), volet_(*VA)], 2: salle2 + [lambda c, mat: mat == 'chaume', lambda c, mat: mat == 'bois' and c[1] > AH - .3 and c[2] < 1.2 and c[0] > AX0 - .6 and c[0] < AX1 + .7, lambda c, mat: c[1] > AS - .1 and c[2] < AZ0 - .1 and c[0] > AX0 - .3 and c[0] < AX1 + .8, lambda c, mat: mat == 'toile' and c[1] > AH + .1 and AX0 - .2 < c[0] < AX1 + .2 and c[2] < 0]}}
DEGATS[3] = {1: DEGATS[2][1] + [(-10.9, 5.7, -1.2, 1.15, B_)], 2: DEGATS[2][2] + [lambda c, mat: c[0] < AX0 - .1 and c[1] > PH - .32, lambda c, mat: c[0] < -11.4 and c[1] > PS - .1 and c[2] < 0, lambda c, mat: c[1] > AF - .2 and c[2] < .9]}
ECLATS = {1: [(1, VO, 1), (1, (-1.9, 3.5, -1.8), 2), (2, (.4, 4.5, -.9), 3), (2, (1.6, 1.8, -PR), -5), (2, (1.95, 1.3, -PR - .3), 6)]}
ECLATS[2] = ECLATS[1][1:2] + [(1, (-4.9, 6.2, -1.9), 8), (2, (-5.2, 5.9, -2.6), 14)] + ECLATS[1][3:]; ECLATS[3] = ECLATS[2]


def tombe(d, m, g, n):
    paille = lambda c, mat, k: mat == 'chaume' and k in (1, 2)
    d.etat(3); [poutre(m, g, (x, 2.55 + .0, -PR - .1), (x + .04, 2.55 + 1.02 * h, -PR - .1 + h), .10, (1.05, .84, .60), .3) for x, h in ((-2.35, 1.5), (-1.15, .9))]; botte(m, g, -1.8, -3.9, .9, 7); bris(m, g, -1.7, -3.7, .7, 3, PALE, (.4, .8))
    d.deplace(lambda c, mat, k: volet_(*VO)(c, mat), (VO[0] + .17, .98, VO[2]), (0, .12, 1), .42, (0, -.03, -.03))
    d.etat(5); d.deplace(paille, (0, 1.98, 0), (0, 0, 1), .03, (0, 0, 0), aussi=lambda p: (p[0] * .93, .22 + .20 * max(0, p[1] - 1.98) + .55 * max(0, math.sin(p[0] * 1.7 + .6)) + .12 * math.sin(p[0] * 4 + p[2] * 3), p[2] * .66), dos=False)       # le chaume est tombé dans la salle
    for x, h, s in ((-2.3, 1.7, -1), (-.9, .5, -1), (3.2, 1.3, -1), (-1.2, 1.5, 1), (.6, 2.1, 1), (2.4, 1.0, 1)): poutre(m, g, (x, 2.32, s * (PR - .05)), (x + .1, 2.32 + 1.05 * h, s * (PR - .05 - h)), .13, (.74, .58, .42))
    poutre(m, g, (3.4, 2.2, .4), (.3, .9, -.9), .20, (.60, .47, .35)); poutre(m, g, (-.6, 1.6, 1.8), (1.1, .7, -2.2), .17, (.60, .47, .35)); gravats(m, g, 1.7, -3.5, 1.15, 13); botte(m, g, .2, -3.9, 1.5, 8); bris(m, g, 1.3, -3.7, 1.3, 9 - n, PALE)
    if n == 1: return
    d.etat(3); d.deplace(lambda c, mat, k: volet_(*VA)(c, mat), (VA[0] - .15, AS + 1.72, VA[2]), (0, .1, 1), -.5, (0, -.04, -.04)); poutre(m, g, (AX1 + .1, AH - .2, -1.6), (AX1 - .55, AH + .55, -1.6), .13, (1.1, .86, .62)); bris(m, g, -4.1, -4.9, .7, 7, VIEUX, (.3, .7), (.16, .03))
    d.etat(5); d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'bois' and c[1] > AH - .2 and c[2] < .6 and c[0] > AM and c[0] < AX1 + .7, (AX1, AH, -1.6), (0, .3, 1), -.18, (.5, -AH + .75, -2.0), aussi=lambda p: (p[0], max(.10 + Y(p[0], p[2]), p[1] * .55), p[2]), dos=False, trous=.62)
    for z, h in ((-2.9, 1.0), (-1.6, 1.8), (.2, 2.2)): poutre(m, g, (AX0 + .1, AH - .1, z), (AX0 + .1 + h * .62, AH - .1 + h * .80, z), .14, PALE)
    poutre(m, g, (AX1 - .1, AH - .1, -.6), (AX1 - .9, AH + .9, -.6), .14, PALE); bris(m, g, AM + .6, AZ0 + .9, 1.1, 7, PALE, (.6, 1.4), (.15, .04), .5) if 0 else None; poutre(m, g, (AX1, AS + .1, AZ0 - .1), (AX1 + .1, AS - .6, AZ0 - 1.3), .15, PALE)
    # l'envers : des planches sur le pignon du fond et sur le long mur ; devant, le pignon tombé s'est brisé
    lambris(m, g, ((AX0, AS + .1, AZ1 - .10), (AX1, AS + .1, AZ1 - .10), (AX1, AF, AZ1 - .10), (AX0, AF, AZ1 - .10)), 11, (.98, .80, .62), haut=lambda u: (AH - AS + (AF - AH - .3) * (1 - abs(u - .5) * 2)) / (AF - AS)); lambris(m, g, ((AX0 + .06, AS + .1, AZ0), (AX0 + .06, AS + .1, AZ1), (AX0 + .06, AH, AZ1), (AX0 + .06, AH, AZ0)), 12, (.90, .72, .55))
    eclaboussure(m, g, AM + .35, AZ0 - 2.35, 1.5, 24 - 3 * n)
    for a, b, e in (((AM - .5, .30, -5.3), (AM + .5, .12, -6.6), .15), ((AM + 1.3, .16, -5.2), (AM + .1, .34, -5.9), .14), ((AM + .2, .10, -6.9), (AM + 1.4, .22, -6.5), .13))[:4 - n + 1]: poutre(m, g, a, b, e, BOIS, .35)
    if n == 2: return
    d.etat(3); bris(m, g, -10.8, -3.1, .8, 6, VIEUX, (.3, .7), (.16, .03)); d.etat(5); [poutre(m, g, (x, PH - .1, .1 + s * 1.9), (x, PH - .1 + h * .8, .1 + s * (1.9 - h)), .13, PALE) for x, s, h in ((-12.3, 1, 1.3), (-10.9, 1, .7), (-9.4, -1, 1.2), (-9.3, 1, 1.6))]; bris(m, g, -11.4, -3.2, 1.3, 2, VIEUX, (.4, 1.2), (.16, .035), .5); gravats(m, g, -12.2, -2.6, .7, 2)


def niveau(m, g, n):
    if n == 1: salle(m, g); return
    E2, E3 = Etapes(m, 4), Etapes(m, 7); e2 = (lambda s: lambda u=0.: E2(s, u)) if n == 2 else (lambda s: lambda u=0.: E2.deja()); m.o = 0.; m.t = (1, 1, 1); premiere(m, g); m.o = 0.; deux(m, g, e2, n)
    if n > 2: e = lambda s: lambda u=0.: E3(s, u); porche(m, g, e); colombier(m, g, e(5)); treille(m, g, e(6), e(7))
    m.o = 0.; m.t = (1, 1, 1)


if __name__ == '__main__':
    fabriquer('auberge', SITE, [int(a) for a in sys.argv[1:]] or [1, 2, 3], niveau, trous(SITE, TROU), (DEGATS, tombe, ECLATS)); print('trous', trous(SITE, TROU))
