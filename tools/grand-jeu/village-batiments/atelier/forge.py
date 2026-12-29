"""La forge, sur la maison en ruine : la ruine, puis trois niveaux. Le foyer, le vieux mur du fond et la cour ne changent jamais de place.
usage : forge.py [0 1 2 3]     écrit $JEU_TRAVAIL/village/batiments/forge-N.glb
Repère du bâtiment : z négatif vers la caméra, x positif à gauche de l'écran."""
from commun import *
PATINE[0] = 1; FER = (.29, .27, .27)
PLANCHE = (.70, .68, .64)                                                       # le bois resté dehors
SITE, FX, ZM, ZP = 'maison', .30, 2.30, .12                                               # le foyer, le milieu du mur du fond
BAS, HAUT = (2.44, .06), (3.42, 2.12)                                           # le toit : (y, z) de l'égout, puis du haut contre le mur
pente = lambda z: BAS[0] + (HAUT[0] - BAS[0]) * (z - BAS[1]) / (HAUT[1] - BAS[1])
VIEUX = lambda t: 2.55 + .75 * max(0, 1 - abs(t - 3.6) / 2.4) - .9 * r_(t, 5.0, 6.4) - .5 * r_(t, 1.2, 0) + .13 * math.sin(t * 4)       # la crête du mur du fond, à mesurer depuis x = 3.2
HOTTE = [(1.98, FX, 1.44, 1.22, .62), (3.1, FX, 1.66, .74, .50), (3.95, FX, 1.76, .50, .44)]
suie = lambda b, h: lambda y, c: tuple(np.array(SUIE if y < b else VIEILLE if y < h else NEUVE) * (1 if y < b or y > b + .5 else .8))


TROU = (2.15, pente(1.05) + .12, 1.05, 1.30)                                      # le trou d'un toit abîmé : son milieu, sa taille


def foyer(m, g, casse=False):
    """Deux joues, la table de pierre, la braise, le linteau de chêne. La braise est à 0,83 m devant les pieds de qui attise."""
    for s in (-1, 1): mur(m, (FX + s * 1.02, .98), (FX + s * 1.02, 2.05), .38, (lambda t: 1.92) if not casse or s > 0 else (lambda t: .7 + .8 * t), g, cel=(.36, .32), pierres=0)
    m.t = SUIE; mur(m, (FX + .84, 1.32), (FX - .84, 1.32), .52, lambda t: .56, g, cel=(.42, .30), pierres=0); m.t = (.62, .58, .54); planche(m, (FX - .86, .69, 1.42), (FX + .86, .69, 1.42), .80, .13, g, mat='roche')
    if casse: m.t = (1, 1, 1); return
    m.t = NOIR; bloc(m, (FX, .762, 1.40), (1.24, .03, .60), g)
    for i in range(8 if LOIN[0] else 28):                                          # le charbon, puis la braise au milieu
        a, q = g.uniform(0, 6.3), math.sqrt(g.random()); eclat(m, (FX + .54 * q * math.cos(a), .80 + .09 * (1 - q), 1.35 + .25 * q * math.sin(a)), g.uniform(.040, .070) * (1.8 if LOIN[0] else 1), g, BRAISE if q < .5 and i % 4 else BRAISE2 if q < .80 else (.26, .22, .23), 'uni')
    a = len(m.V); nappe(m, [(FX + u * .82, h, 1.99) for h in (.78, 1.02, 1.36, 1.98) for u in (-1, 0, 1)], [[3 * j + i + 3, 3 * j + i + 4, 3 * j + i + 1, 3 * j + i] for j in range(3) for i in (0, 1)]); m.T[a:] = [t for h in ((1.05, .34, .12), (.78, .27, .13), (.42, .22, .16), (.24, .20, .18)) for t in (tuple(np.array(h) * .62), h, tuple(np.array(h) * .62))]      # la lueur sur le fond du foyer
    m.t = (.40, .31, .25); planche(m, (FX - 1.32, 1.94, .98), (FX + 1.32, 1.94, .98), .27, .27, g); m.t = (1, 1, 1)


def ruine(m, g):
    """Ce qui reste : le mur du fond, une hotte ouverte en deux, une enclume dans l'herbe."""
    mur(m, (3.2, ZM), (-3.2, ZM), .52, VIEUX, g, trous=((4.9, 5.7, 1.0, 1.9),), cel=(.36, .25), pierres=.8)
    mur(m, (-2.95, 2.05), (-2.95, -1.7), .5, lambda t: 1.9 - 1.5 * r_(t, .3, 3.0) + .13 * math.sin(t * 4), g, cel=(.36, .25), pierres=.7); mur(m, (2.95, -1.9), (2.95, 2.05), .5, lambda t: .45 + 1.2 * r_(t, 1.2, 3.9) + .13 * math.sin(t * 5), g, cel=(.36, .25), pierres=.7)
    mur(m, (-3.2, -1.9), (-1.7, -1.9), .5, lambda t: .75 - .4 * r_(t, .4, 1.4), g, cel=(.36, .25)); mur(m, (1.9, -2.1), (3.2, -2.1), .5, lambda t: .35 + .4 * r_(t, .3, 1.2), g, cel=(.36, .25))
    foyer(m, g, True); L = rangs([(1.75, FX + .2, 1.50, 1.0, .58), (2.7, FX + .12, 1.64, .80, .50), (3.7, FX, 1.76, .52, .44)]); souche(m, L, g, suie(2.5, 9), dedans=NOIR)
    for k in range(7): a = k * .9; m.t = SUIE if k % 2 else VIEILLE; pierre(m, (FX + .55 * math.cos(a), 3.70 + g.uniform(0, .16), 1.76 + .46 * math.sin(a)), (.20, .11, .16), g, 1, .15, .1, 'mur', rot([0, 1, 0], a))
    m.t = (1, 1, 1); eboulis(m, (-1.3, .2, 1.2), 1.2, 17, g, (.12, .28), tas=.4); eboulis(m, (1.6, -.5), .9, 10, g, (.10, .24), tas=.2); eboulis(m, (-3.5, -1.3), .7, 7, g, (.10, .24)); eboulis(m, (3.4, 1.0), .6, 6, g, (.10, .22)); m.t = (.42, .37, .34)      # des poutres brûlées
    for a, b, e in (((-2.6, .15, -1.3), (-1.0, 2.5, 2.0), .19), ((2.4, .12, -1.1), (1.75, 2.3, 2.0), .17), ((-1.5, .35, -.7), (1.2, .55, -.2), .18)): planche(m, a, b, e, e * .9, g, haut=(1, 0, 0) if abs(b[2] - a[2]) > 1 else (0, 1, 0), seg=2, casse=.15)
    enclume(m, g, (-.75, -.16, -2.55), .5, ROUILLE, billot=False, penche=.22); roue(m, (1.35, .40, -2.35), .55, (.35, 1, -.75), g, (.52, .46, .42), 5, 11, 4); m.t = (.48, .43, .41); tas(m, 2.2, 1.2, .55, .22, g, (.34, .31, .32), 9)


def enclume(m, g, c, a, te=FER, billot=True, penche=0.):
    """Les mesures de l'enclume que Thaïs frappe : la table à 0,83 m du sol, billot compris."""
    i = len(m.V); y = 0 if billot else -.56
    if billot: m.t = (.66, .52, .42); tube(m, [(0, -.05, 0), (0, .56, 0)], [.20, .185], 9, 'ecorce', g, uL=.5)
    for dx, h, s in ((0, .585, (.25, .05, .17)), (0, .665, (.15, .12, .10)), (0, .776, (.30, .118, .125)), (-.185, .80, (.09, .058, .10))): bloc(m, (dx, h + y, 0), s, g, te=te)
    m.t = te; tube(m, [(.145, .782 + y, 0), (.34, .805 + y, 0)], [.05, .010], 7, 'uni', g); m.t = (1, 1, 1); R = rot([0, 1, 0], a) @ rot([0, 0, 1], penche)
    for k in range(i, len(m.V)): m.V[k] = list(R @ np.array(m.V[k]) + np.array(c, float))


def cour(m, g, n=22):
    """Le pavage de la cour, usé devant l'enclume."""
    for i in range(0, n, 1 + 2 * LOIN[0]): a = i * 2.39996; q = .42 + .46 * math.sqrt(i + .4); dalle(m, -.30 + q * math.cos(a) * 1.10, -1.20 + q * math.sin(a) * .62, g.uniform(.27, .40), g, tuple(np.array(W.DALLE) * g.uniform(.74, 1.02)))
    m.t = (1, 1, 1)


def charpente(m, g, k):
    """Trois troncs, une poutre, des perches : le premier appentis, gardé dans les trois niveaux."""
    m.t = (.92, .80, .68); z0 = BAS[1] + .24
    for x in (-2.95, -1.05, 2.95): k(x); perche(m, (x, -.3, z0), (x, pente(z0) - .16, z0), .10, g, 7); perche(m, (x, 1.75, z0), (x + (.52 if x < 0 else -.52), pente(z0) - .12, z0), .05, g, 5)
    k(1); perche(m, (-3.25, pente(z0) - .10, z0), (3.25, pente(z0) - .09, z0), .095, g, 7)
    for x in () if LOIN[0] else (-3.0, -2.0, -1.05, 1.62, 2.4, 3.05): perche(m, (x + .03, pente(BAS[1] - .06) - .09, BAS[1] - .06), (x, pente(ZM) - .09, ZM), .05, g, 5)


def planches(m, g, k):
    """Des planches de récupération en deux rangs qui se recouvrent, aucune de la même longueur. Elles contournent la hotte."""
    x = -3.34
    while x < 3.3:
        l = g.uniform(.20, .31) * (2 if LOIN[0] else 1); c = x + l / 2; pres = abs(c - FX) < .92
        for r, (z0, z1) in enumerate(((HAUT[1] + g.uniform(-.02, .14), .90 + g.uniform(-.12, .1)), (1.12 + g.uniform(-.08, .1), BAS[1] - .04 + g.uniform(-.20, .10)))):
            if pres and r == 0: continue
            if pres: z0 = 1.0
            k(.55 + .3 * (c + 3.3) / 6.6 + .06 * r); q_ = g.random(); m.t = tuple(np.array([.70, .68, .66] if q_ < .55 else [.92, .76, .58] if q_ < .75 else [.52, .47, .42] if q_ < .92 else [.62, .72, .60]) * g.uniform(.72, 1.14)); dy = .02 + .035 * (1 - r) + g.uniform(0, .012); lame(m, (c, pente(z0) + dy - .035 * (r == 0), z0), (c + g.normal(0, .015), pente(z1) + dy, z1), l - .012, .035, g)
        x += l
    m.t = (1, 1, 1)


def pierres_du_toit(m, g, k):
    m.t = (.80, .70, .58)
    for z, a, b in ((.42, -3.3, 3.35), (1.78, -3.3, -.75), (1.78, 1.3, 3.3)): k(.90); perche(m, (a, pente(z) + .105, z), (b, pente(z) + .105, z + .04), .04, g, 5)
    for i, (x, z) in enumerate(((-2.85, .60), (-1.75, .57), (-.4, .60), (.95, .62), (1.95, .58), (2.9, .60), (-2.5, 1.96), (-1.35, 1.95), (2.2, 1.97), (3.0, 1.95))): k(.93 + .006 * i); m.t = tuple(np.array(VIEILLE) * g.uniform(.86, 1.08)); s = g.uniform(.15, .20); pierre(m, (x, pente(z) + .14, z), (s, s * .6, s * .8), g, 2, .42, .13, 'ecorce' if math.hypot(x - TROU[0], z - TROU[2]) < TROU[3] * 1.5 else 'mur', rot([0, 1, 0], g.uniform(0, 6.3)) @ rot([1, 0, 0], -.33))
    m.t = (1, 1, 1)


def murs_vieux(m, g, n):
    CEL = (.42, .30) if n < 3 else (.58, .42)
    m.t = VIEILLE; mur(m, (3.2, ZM), (-3.2, ZM), .52, lambda t: max(VIEUX(t), 3.05 if .3 < t < 5.6 else 2.5), g, trous=((4.9, 5.7, 1.0, 1.9),), cel=CEL, pierres=.35 if n < 3 else .15); mur(m, (-2.95, 2.05), (-2.95, -.1), .5, lambda t: 2.3 - 1.5 * r_(t, .2, 2.0), g, cel=CEL, pierres=.5 if n < 3 else .2); mur(m, (2.95, .3), (2.95, 2.05), .5, lambda t: .7 + 1.4 * r_(t, .1, 1.5), g, cel=CEL, pierres=.5 if n < 3 else .2); m.t = (1, 1, 1)


def niveau(m, g, n):
    """n = 1 : le foyer rallumé sous des planches lestées de pierres. 2 : l'atelier fermé, couvert de bardeaux, l'appentis à charbon. 3 : le bas fourneau, sa gueule rouge et sa passerelle."""
    E = Etapes(m, {1: 1, 2: 4, 3: 7}[n]); au1 = (lambda u: E(1, u)) if n == 1 else (lambda u: E.deja()); au2 = (lambda e, u=0.: E(e, u)) if n == 2 else (lambda e, u=0.: E.deja())
    au1(0); murs_vieux(m, g, n); hi = max(v[1] for v in m.V)
    if n == 1: m.O = [.05 + .40 * max(0, v[1]) / hi for v in m.V]; m.monte = (len(m.O), hi)
    au1(.30); foyer(m, g); i = len(m.V); haut = [(3.95, FX, 1.76, .50, .44), (5.75, FX, 1.76, .43, .39)]; souche(m, rangs(HOTTE), g, suie(2.75, 3.6), cel=.42); souche(m, rangs(haut), g, suie(0, 4.9), cel=.42, dedans=NOIR if n == 1 else None); aretes(m, [(3.98, FX, 1.76, .52, .46), (5.72, FX, 1.76, .45, .41)], g, .34, (.15, .15, .14), .25, VIEILLE)
    if n == 1:
        for k in range(i, len(m.V)): m.O[k] = .34 + .36 * (m.V[k][1] - 1.98) / 3.9
        E(1, .76)
        for k in range(8): a = k * .785; m.t = tuple(np.array(NEUVE) * g.uniform(.8, 1)); pierre(m, (FX + .42 * np.sign(round(math.cos(a), 3)), 5.80, 1.76 + .38 * np.sign(round(math.sin(a), 3))), (.23, .085, .19), g, 1, .12, .05, 'mur', rot([0, 1, 0], g.uniform(-.1, .1)))
    au1(.10); charpente(m, g, lambda u: au1(.46)); planches(m, g, au1)
    if n == 1: pierres_du_toit(m, g, au1)
    au1(.97); cour(m, g, 22 if n < 3 else 17); charbon(m, 3.10, -.72, .58, .44, g, n=30 if n < 3 else 15); roue(m, (-3.34, .52, .20), .54, (1, .28, .10), g); caisse(m, -2.35, 0, .75, .25, .46, g)
    if n > 1: deux(m, g, au2, n)
    if n > 2: trois(m, g, E)
    m.o = 0.; m.t = (1, 1, 1)


def deux(m, g, e, n):
    """Étape 1 : les murs. 2 : la charpente. 3 : la couverture. 4 : la cheminée, la meule, l'enseigne."""
    fin = lambda t: pente(2.05 - t) - .10; m.t = NEUVE; e(1, .1); mur(m, (-3.32, ZM + .2), (-3.32, .42), .42, lambda t: fin(t - .2), g, trous=((.75, 1.40, 1.0, 1.75),), cel=(.44, .32) if n < 3 else (.66, .48), pierres=0); e(1, .5); mur(m, (3.32, .42), (3.32, ZM + .2), .42, lambda t: fin(1.63 - t), g, cel=(.44, .32) if n < 3 else (.66, .48), pierres=0); m.t = (1, 1, 1)
    m.t = (.74, .60, .46)                                                        # des poteaux équarris sur des dés de pierre, de chaque côté de la cour
    for x in (-3.45, 3.45): e(2, .1); m.t = NEUVE; LOIN[0] or pierre(m, (x, .12, ZP), (.24, .26, .24), g, 1, .08, .04, 'mur', np.eye(3)); m.t = (.74, .60, .46); e(2, .2); planche(m, (x, .3, ZP), (x, pente(ZP) - .06, ZP), .21, .21, g, haut=(0, 0, 1)); planche(m, (x, 1.6, ZP), (x * .80, pente(ZP) - .05, ZP), .12, .13, g, haut=(0, 0, 1))
    e(2, .45); planche(m, (-3.75, pente(ZP) - .02, ZP), (3.75, pente(ZP) - .02, ZP), .20, .22, g)
    for x in (-3.6, 3.6): e(2, .6); planche(m, (x, pente(-.16) + .02, -.16), (x, pente(2.55) + .02, 2.55), .10, .20, g); planche(m, (x, pente(2.45), 2.45), (x, 2.70, 3.35), .10, .18, g)
    # l'appentis à charbon, à droite de l'écran : ouvert devant, on voit le tas noir
    X0, X1, Z0, Z1 = -5.15, -3.5, -.60, 1.45
    for z in (Z0, Z1): e(2, .75); m.t = (.90, .78, .66); perche(m, (X0 + .1, -.4, z), (X0 + .1, 1.62, z), .08, g)
    e(2, .85); perche(m, (X0 + .1, 1.62, Z0 - .15), (X0 + .1, 1.62, Z1 + .15), .07, g); e(3, .72)
    for i in range(3): planche(m, (X0 + .06, .25 + .42 * i, Z0), (X0 + .06, .25 + .42 * i, Z1), .36, .04, g, haut=(1, 0, 0))
    for i in range(2): planche(m, (X0 + .06, .22 + .30 * i, Z0 - .04), (X1 + .02, .24 + .30 * i, Z0 - .04), .27, .05, g)
    e(3, .80); z = Z0 - .22
    while z < Z1 + .2: l = g.uniform(.22, .33) * (2 if LOIN[0] else 1); m.t = tuple(np.array([.62, .61, .60] if g.random() < .7 else [.50, .42, .36]) * g.uniform(.72, 1.14)); planche(m, (X1 - .02, 2.36, z + l / 2), (X0 - .18 - g.uniform(0, .18), 1.60, z + l / 2 + g.normal(0, .02)), l - .012, .04, g); z += l
    e(4, .1); charbon(m, -4.25, .38, .82, .84, g, n=20 if n < 3 else 9, k=8)
    # les bardeaux : par-dessus les planches, du bas vers le faîte ; la hotte passe au travers
    te = (.44, .46, .50); Lx = 3.86; B = lambda y, z, x: (x, y, z); ZF = 2.42; YF = pente(ZF) + .16; H_ = lambda y, k: np.interp(y, [q[0] for q in HOTTE], [q[k] for q in HOTTE]); passe = lambda x, y, z: not (abs(x - FX) < H_(y, 3) - .10 and z > H_(y, 2) - H_(y, 4) + .06); bardeaux(m, B(pente(-.22) + .15, -.22, -Lx), B(pente(-.22) + .15, -.22, Lx), B(YF, ZF, Lx), B(YF, ZF, -Lx), 17 if n < 3 else 12, 6, g, te, passe, lambda v: e(3, .05 + .65 * v))
    bardeaux(m, B(2.62, 3.45, Lx), B(2.62, 3.45, -Lx), B(YF, ZF, -Lx), B(YF, ZF, Lx), 9, 3, g, te, ordre=lambda v: e(3, .5 + .2 * v)); e(3, .9); m.t = (.44, .40, .38)
    for a, b in ((-Lx - .04, FX - .50), (FX + .50, Lx + .04)): planche(m, (a, YF + .05, ZF - .08), (b, YF + .05, ZF - .08), .24, .05, g, haut=(0, 1, -.35)); planche(m, (a, YF + .04, ZF + .1), (b, YF + .04, ZF + .1), .22, .05, g, haut=(0, 1, .6))
    # la souche monte : la forge se voit de loin
    e(4, .3); souche(m, rangs([(5.75, FX, 1.76, .43, .39), (6.95, FX, 1.76, .40, .36)]), g, lambda y, c: NEUVE, cel=.42, dedans=NOIR); aretes(m, [(5.78, FX, 1.76, .45, .41), (6.92, FX, 1.76, .42, .38)], g, .34, (.15, .15, .14)); e(4, .6); m.t = (.82, .80, .80); planche(m, (FX - .62, 7.0, 1.76), (FX + .62, 7.0, 1.76), 1.12, .11, g, mat='roche')
    for sx in (-1, 1):
        for sz in (-1, 1): m.t = NEUVE; pierre(m, (FX + sx * .40, 7.2, 1.76 + sz * .32), (.12, .17, .11), g, 1, .08, .04, 'mur', np.eye(3))
    e(4, .7); m.t = (.78, .76, .76); planche(m, (FX - .66, 7.41, 1.76), (FX + .66, 7.41, 1.76), 1.18, .09, g, mat='roche')
    e(4, .8); m.t = FER; LOIN[0] or planche(m, (-3.32, 1.98, .02), (-3.32, 1.98, -.40), .05, .05, g, haut=(1, 0, 0), mat='uni'); lanterne(m, g, -3.32, 1.62, -.34)
    e(4, .85); meule(m, -2.45, -2.35, .35, g); e(4, .95); enseigne(m, g, 3.45, .05)


def meule(m, x, z, a, g):
    """La meule à eau, sur son bâti."""
    y = float(W.lieu.hauteur(x, z)); R = rot([0, 1, 0], a); q = lambda u, h, v: R @ np.array([u, h, v]) + [x, y, z]; m.t = (1.12, 1.04, .92); tube(m, [q(0, .72, -.07), q(0, .72, .07)], [.40, .40], 14, 'roche', g); m.t = (.80, .64, .48)
    for v in (-.19, .19):
        for u in (-.42, .42): planche(m, q(u, -.05, v), q(u * .22, .80, v), .08, .08, g, haut=R @ np.array([0, 0, 1.]))
    planche(m, q(-.46, .32, 0), q(.46, .32, 0), .30, .05, g); m.t = FER; tube(m, [q(0, .72, -.36), q(0, .72, .27)], [.022] * 2, 5, 'uni', g); m.t = (1, 1, 1)


def enseigne(m, g, x, z):
    """Une enclume découpée dans la tôle, pendue à la potence : elle se lit de profil."""
    m.t = (.72, .56, .42); planche(m, (x, 2.15, z), (x, 2.15, z - 1.05), .08, .09, g, haut=(1, 0, 0)); m.t = (.40, .41, .45); c = np.array([x, 1.62, z - .62]); P2 = [(-.30, .30), (-.02, .24), (.34, .24), (.34, .10), (.14, .04), (.10, -.12), (.24, -.24), (-.24, -.24), (-.10, -.12), (-.14, .06)]; k = len(P2)
    V = [c + [s * .025, y, u] for s in (-1, 1) for u, y in P2]; m.ajoute(V, [list(range(k)), list(range(k, 2 * k))[::-1]] + [[i, k + i, k + (i + 1) % k, (i + 1) % k][::-1] for i in range(k)], None, 'uni')
    for u in (-.2, .25): planche(m, c + [0, .24, u], c + [0, .52, u], .02, .02, g, haut=(1, 0, 0), mat='uni')
    m.t = (1, 1, 1)


FB = (4.35, -2.75)                                                               # le bas fourneau
def trois(m, g, E):
    """1 : le pied du fourneau et son pavage. 2, 3 : le fût, en deux fois. 4 : les cercles de fer et la gueule. 5 : la passerelle. 6 : le lanterneau. 7 : on l'allume ; la grille du village attend dans la cour."""
    x, z = FB; y = float(W.lieu.hauteur(x, z)); n = 8 if LOIN[0] else 11; prof = [(-.6, 1.30), (1.25, 1.10), (2.6, .84), (3.0, .80)] if LOIN[0] else [(-.6, 1.30), (.35, 1.24), (.8, 1.18), (1.25, 1.10), (1.7, 1.01), (2.15, .92), (2.6, .84), (3.0, .80)]; gr = g.uniform(0, 90, 3); FER_ = (.30, .25, .23)
    P_ = [[np.array([x + math.cos(a) * r, y + h, z + math.sin(a) * r]) for a in np.arange(n) / n * 6.2832 + .24] for h, r in prof]; P_ = [[p + np.array([bruit3((p * 2.7 + gr)[None], k)[0] for k in (1, 2, 3)]) * .05 for p in L] for L in P_]
    for j in range(len(prof) - 1):
        J = j if len(prof) > 4 else (1, 3, 6)[j]
        for i in range(n):
            k = (i + 1) % n; u = (i * 5 % n) / n; E(1 if J < 2 else 2 if J < 4 else 3, .3 + .2 * J + .3 * u if J < 2 else .5 * (J % 2) + .4 * u if J < 4 else .33 * (J - 4) + .3 * u); m.nappes.add(len(m.F))
            m.t = tuple(np.array((1.10, .92, .74) if j else NEUVE) * g.uniform(.86, 1.06) * (.62 if J > 5 else 1)); m.ajoute([P_[j][i], P_[j + 1][i], P_[j + 1][k], P_[j][k]], [[0, 1, 2, 3]], [[(i * .55, prof[j][0]), (i * .55, prof[j + 1][0]), (i * .55 + .55, prof[j + 1][0]), (i * .55 + .55, prof[j][0])]], 'mur')
    E(1, .1); m.t = tuple(np.array(W.DALLE) * .9)
    for i in range(0, 11, 1 + 2 * LOIN[0]): a = 2.9 + i * .37; q = 1.62 + .10 * (i % 2); X, Z = x + math.cos(a) * q, z + math.sin(a) * q; pierre(m, (X, float(W.lieu.hauteur(X, Z)) - .01, Z), (.33, .08, .28), g, 1, .2, .07, 'roche', rot([0, 1, 0], -a))
    # la bouche de coulée : une niche noire, une langue de fonte rouge, sa rigole
    a = -math.pi / 2 - .12; d = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-d[2], 0, d[0]]); o = np.array([x, y, z]); E(2, .6)
    for u in (-1, 1): m.t = NEUVE; pierre(m, o + d * 1.24 + s * u * .37 + [0, .32, 0], (.13, .36, .16), g, 1, .08, .04, 'mur', rot([0, 1, 0], -a))
    pierre(m, o + d * 1.24 + [0, .76, 0], (.16, .13, .52), g, 1, .08, .04, 'mur', rot([0, 1, 0], -a)); E(7, .2); m.t = NOIR; planche(m, o + d * 1.10 + [0, .34, 0], o + d * 1.27 + [0, .34, 0], .58, .66, g, mat='uni'); E(7, .5); m.t = BRAISE2; planche(m, o + d * 1.24 + [0, .10, 0], o + d * 1.30 + [0, .08, 0], .30, .16, g, mat='uni'); m.t = BRAISE2; planche(m, o + d * 1.30 + [0, .055, 0], o + d * 1.95 + s * .10 + [0, .045, 0], .12, .05, g, mat='uni')
    # les cercles de fer, le bord de la gueule, ce qui brûle dedans
    for h in (1.02, 1.95, 2.82):
        E(4, .2); r = np.interp(h, [q[0] for q in prof], [q[1] for q in prof]) + .045; m.t = FER_; q = [[(x + math.cos(b) * r, y + h + e, z + math.sin(b) * r) for b in np.arange(n) / n * 6.2832 + .24] for e in (-.05, .05)]; m.ajoute(q[0] + q[1], [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)], None, 'uni')
    E(4, .7)
    K = 6 if LOIN[0] else 11
    for i in range(K): b = i / K * 6.2832; m.t = tuple(np.array(NEUVE if i % 3 else VIEILLE) * g.uniform(.72, .95)); pierre(m, (x + math.cos(b) * .76, y + 3.06, z + math.sin(b) * .76), (.17, .13, 2.5 / K), g, 1, .15, .06, 'mur', rot([0, 1, 0], -b))
    E(7, .7); k = 10; a = len(m.V); nappe(m, [(x, y + 3.02, z)] + [(x + math.cos(b) * .66, y + 2.93, z + math.sin(b) * .66) for b in np.arange(k) / k * 6.2832], [[0, 1 + (i + 1) % k, 1 + i] for i in range(k)]); m.T[a] = (1.55, .62, .16); m.T[a + 1:a + 1 + k] = [(.80, .24, .11)] * k
    for i in range(8 if LOIN[0] else 28): b, q = i * 2.39996, .64 * math.sqrt((i + .6) / (9 if LOIN[0] else 28)); eclat(m, (x + math.cos(b) * q, y + 3.035 - .10 * q, z + math.sin(b) * q), g.uniform(.065, .110) * (1.9 if LOIN[0] else 1), g, BRAISE2 if g.random() > .30 + q else (.23, .19, .20), 'uni')
    # la passerelle : on y monte le minerai et le charbon
    A, B = np.array([4.62, 0, 2.75]), np.array([x + .06, y + 2.93, z + .92]); A[1] = float(W.lieu.hauteur(A[0], A[2])) + .05; m.t = (.86, .70, .52); w = np.array([.38, 0, 0]); E(5, .1)
    for t in (.42, .74): C = A + (B - A) * t; X = float(W.lieu.hauteur(C[0], C[2])); [perche(m, C + w * s_ * 1.25 + [0, X - C[1] - .2, 0], C + w * s_ - [0, .05, 0], .065, g) for s_ in (-1, 1)]; perche(m, (C[0] - .47, X + .35, C[2]), (C[0] + .42, C[1] - .3, C[2]), .04, g)
    E(5, .4); [planche(m, A + w * s_, B + w * s_, .09, .14, g) for s_ in (-1, 1)]
    K = 4 if LOIN[0] else 10
    for i in range(K): E(5, .5 + .5 * i / K); C = A + (B - A) * (i + .5) / K; m.t = tuple(np.array(PLANCHE if i % 3 else (.86, .68, .50)) * g.uniform(.70, 1.1)); planche(m, C - [.50 + g.uniform(0, .05), -.09, 0], C + [.50 + g.uniform(0, .05), .09, 0], 4.3 / K, .05 + .03 * LOIN[0], g)
    E(5, .95); q = A + (B - A) * .9 + [0, .12, 0]; m.t = (.60, .44, .28); tube(m, [q, q + [0, .30, 0]], [.17, .24], 8, 'bois', g); m.t = (.26, .24, .26); pierre(m, q + [0, .32, 0], (.20, .09, .20), g, 1, .4, .15, 'roche')
    # le lanterneau : la chaleur sort par le haut du toit
    X, Z = -1.75, 1.35; Y0 = pente(Z) + .10; m.t = (.80, .64, .48)
    for sx in (-1, 1):
        E(6, .2)
        for dz in (-.52, .52): planche(m, (X + sx * .85, pente(Z + dz), Z + dz), (X + sx * .85, Y0 + .62, Z + dz), .10, .10, g, haut=(0, 0, 1))
        E(6, .35); planche(m, (X + sx * .85, Y0 + .60, Z - .6), (X + sx * .85, Y0 + .60, Z + .6), .10, .10, g)
    E(6, .4); m.t = (1.30, .50, .18); nappe(m, [(X - .84, Y0 - .1, Z + .45), (X + .84, Y0 - .1, Z + .45), (X + .84, Y0 + .6, Z + .45), (X - .84, Y0 + .6, Z + .45)], [[3, 2, 1, 0]]); m.t = (.70, .56, .42)
    for i in range(0, 3, 1 + LOIN[0]): planche(m, (X - .85, Y0 + .02 + i * .20, Z - .54), (X + .85, Y0 + .02 + i * .20, Z - .54), .15, .03 + .05 * LOIN[0], g, haut=(0, .8, -.6))
    te = (.50, .50, .52)
    for s_ in (-1, 1): bardeaux(m, (X - s_ * 1.08, Y0 + .60, Z - s_ * .82) if s_ > 0 else (X + 1.08, Y0 + .60, Z + .82), (X + s_ * 1.08, Y0 + .60, Z - s_ * .82) if s_ > 0 else (X - 1.08, Y0 + .60, Z + .82), (X + s_ * 1.08, Y0 + 1.12, Z), (X - s_ * 1.08, Y0 + 1.12, Z), 6, 2, g, te, ordre=lambda v: E(6, .6 + .3 * v))
    # la grille du village, en cours : appuyée à l'appentis, deux barreaux manquent encore, ils attendent par terre
    E(7, .0); y = float(W.lieu.hauteur(-4.3, -1.15)); c0 = np.array([-4.98, y, -1.20]); u, v = np.array([1.22, 0, .02]), np.array([0, 1.50, .52]); m.t = tuple(np.array(FER) * .62)
    for i in (0, 1, 3, 5): planche(m, c0 + u * i * .2, c0 + u * i * .2 + v * (1.10 if i in (0, 5) else 1.0), .042, .042, g, mat='uni')
    for t in (.14, .80): planche(m, c0 - u * .02 + v * t, c0 + u * 1.02 + v * t, .065, .03, g, haut=(0, .33, -1), mat='uni')
    for i in range(2 - LOIN[0]): planche(m, (-4.75 + .1 * i, y + .03, -1.50 - .13 * i), (-3.35 + .16 * i, y + .04, -1.62 - .10 * i), .042, .042, g, mat='uni')


# ---- les dégâts : le toit cède devant la hotte, la cheminée s'abat dans la cour, le bas fourneau se fend. Les grosses pièces de charpente restent en l'air.
V_ = 1.9; HO = ('mur', 'roche', 'uni', 'bois')
abime_ = [(2.15, pente(1.05) + .1, .95, 1.05, ('bois', 'ecorce')), (-2.75, pente(.4) + .1, .35, .62, ('bois',))]
ravage = [DG.tuile(-3.95, 3.95, -.6, 3.6, 2.25), lambda c, mat: c[1] > 4.55 and abs(c[0] - FX) < 1 and c[2] > 1, (3.2, 1.6, 1.2, 1.25, HO), lambda c, mat, t: mat == 'ecorce' and c[1] > 2.3 and c[0] > .8, lambda c, mat: mat == 'ecorce' and c[0] > 2.4 and c[1] > .9, lambda c, mat: mat == 'roche' and 2.5 < c[1] < 3.6 and c[2] < 2.2]
DEGATS = {1: {1: abime_, 2: ravage},
          2: {1: abime_ + [(-4.3, 2.05, .2, .62, ('bois',))], 2: ravage + [DG.boite(-5.6, -3.45, 1.35, 3, -1, 1.9), lambda c, mat, t: mat == 'bois' and c[1] > 2.2 and c[0] > 1.5 and t < 4]}}
DEGATS[3] = {1: DEGATS[2][1], 2: DEGATS[2][2] + [DG.boite(-3.3, -.4, 2.9, 5, .2, 2.4), DG.boite(FB[0] - 1.5, FB[0] + 1.5, V_, 9, FB[1] - 1.5, FB[1] + .15), DG.boite(FB[0] - .2, FB[0] + 1.5, 1.0, 9, FB[1] - 1.6, FB[1] - .2, ('mur', 'uni')), lambda c, mat: c[1] > 2.3 and abs(c[0] - FB[0]) < 1.6 and c[2] < .5]}
ECLATS = {1: [(1, (2.2, 3.0, .7), 3), (1, (-2.75, 2.7, .3), 2), (2, (FX, 5.4, 1.7), -6), (2, (-.9, 2.9, .9), 4), (2, (3.2, 1.6, 1.2), -4)]}
ECLATS[2] = [(1, (2.1, 3.1, .8), 9), (1, (-2.75, 2.8, .3), 6)] + ECLATS[1][2:3] + [(2, (-.9, 3.0, .8), 12)] + ECLATS[1][4:]; ECLATS[3] = ECLATS[2][:4] + [(2, (FB[0], 2.8, FB[1] - .5), -6)]


def tombe(d, m, g, n):
    toit = lambda c, mat: mat == 'bois' and c[1] > 2.25 and abs(c[0]) < 3.95 and -.6 < c[2] < 2.45; te = PLANCHE if n == 1 else (.44, .46, .50); os_ = (.74, .60, .46)
    d.etat(3); bris(m, g, 2.1, -1.0, .8, 7, te, (.4, .8) if n > 1 else (.6, 1.2), (.16, .035)); poutre(m, g, (1.55, pente(.2) - .05, .2), (1.5, pente(.75) - .12, .75), .10, (1.1, .88, .62), .3)
    d.etat(5); d.effondre(toit, 2.4, .10, .52 if n > 1 else .40, .35, .42); gravats(m, g, .9, -.9, 1.2, 15); gravats(m, g, 3.4, .5, .7, 7); bris(m, g, -1.4, -.8, 1.5, 9, te, (.4, 1.1), (.17, .035), .5)
    poutre(m, g, (-2.95, pente(.3) - .15, .3), (-1.0, 1.2, -.1), .19, os_); poutre(m, g, (2.0, .15, -.4), (2.9, 1.15, 1.5), .18, os_); poutre(m, g, (-1.9, 3.35, 2.2), (-1.8, 2.75, 1.0), .12, os_); poutre(m, g, (1.7, 3.35, 2.2), (1.75, 2.95, 1.35), .12, os_)
    for k in range(5): a = k * 1.3; m.t = tuple(np.array(SUIE if k % 2 else VIEILLE) * g.uniform(.8, 1.1)); pierre(m, (FX + .44 * math.cos(a), 4.58 + g.uniform(0, .20), 1.76 + .38 * math.sin(a)), (.26, .16, .22), g, 1, .15, .1, 'mur', rot([0, 1, 0], a))
    if n > 1: bris(m, g, -4.4, .3, .8, 7, PLANCHE, (.6, 1.3), (.24, .04), .5); poutre(m, g, (-3.5, 2.0, .4), (-4.5, 1.0, .1), .12, os_)
    if n < 3: return
    x, z = FB; y = float(W.lieu.hauteur(x, z)); gravats(m, g, x - .5, z - 1.5, 1.0, 12, (1.0, .86, .70))
    for k in range(16): a, q = g.uniform(0, 6.28), g.uniform(.1, 1.0); X, Z = x - .3 + math.cos(a) * q, z - .9 + math.sin(a) * q * .8; eclat(m, (X, float(W.lieu.hauteur(X, Z)) + .10 + .5 * max(0, .7 - q), Z), g.uniform(.09, .17), g, BRAISE2 if k % 3 == 0 else (.24, .20, .20), 'uni')
    for k in range(6): a = 1.0 + k * .55; m.t = tuple(np.array((1.0, .84, .66)) * g.uniform(.7, 1)); pierre(m, (x + .95 * math.cos(a), y + 1.9 + .28 * (k % 3), z + .95 * math.sin(a)), (.26, .20, .34), g, 1, .15, .08, 'mur', rot([0, 1, 0], -a))


if __name__ == '__main__':
    FUMEES += [(*monde(SITE, FX, 3.5, 1.2), 2.1, 1.), (*monde(SITE, FX, 7.6, 1.76), 2.3, 1.), (*monde(SITE, FX, 1.7, .9), 1.0, .5), (*monde(SITE, -1.75, 3.5, 1.2), 1.1, .5), (*monde(SITE, FB[0], 3.3, FB[1]), 1.6, 1.), (*monde(SITE, FB[0] - .1, .7, FB[1] - 1.25), .6, .8)]
    fabriquer('forge', SITE, [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3], lambda m, g, n: ruine(m, g) if n == 0 else niveau(m, g, n), [*monde(SITE, *TROU[:3]), TROU[3]], (DEGATS, tombe, ECLATS))
    print('trou', monde(SITE, *TROU[:3]), 'fumée', monde(SITE, FX, 5.8, 1.76), monde(SITE, FX, 7.4, 1.76), 'gueule', monde(SITE, FB[0], 3.3, FB[1]))
