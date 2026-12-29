"""L'écurie, sur la grange en ruine de l'entrée : la ruine, puis trois niveaux.
usage : ecurie.py [0 1 2 3], puis node emballer.mjs ecurie
Repère du bâtiment : z négatif vers la caméra, x positif à gauche de l'écran. À gauche les stalles et leur enclos, à droite la grange à foin."""
from commun import *
from commun import _planche, _pierre
SITE = 'grange'; BORDS[0] = 0; PATINE[0] = 1
MUR_, OS, PORTE_, CLOS = np.array([.66, .53, .41]), (.50, .39, .30), (.40, .52, .38), (.62, .54, .45)      # les planches passées, la charpente foncée, les portes au vert usé, les clôtures grises
FER = (.38, .39, .42)
GRANGE, APPENTIS = (.52, .50, .45), (.66, .56, .45)                                # deux toits : la grange, grise et moussue ; les stalles et la remise, plus jeunes
SX0, SX1, SZ, SF, SH, SB = .75, 3.55, -1.75, 2.05, 2.22, 3.02                    # les stalles : x, l'avant, le fond, la hauteur du toit devant, puis derrière
CX, DX, GZ, GF, GH, GT = -1.02, 1.62, -1.95, 2.15, 2.55, 4.85                    # la grange : milieu, demi-largeur, l'avant, le fond, la sablière, le faîte
FOIN, FOIN2 = (1.24, 1.02, .52), (1.05, .86, .46)
TROU = {1: (2.1, 2.60, -.6, 1.15), 2: (CX + .95, 3.72, -1.1, 1.2), 3: (CX + .95, 3.72, -1.1, 1.2)}
pente = lambda z: SH + (SB - SH) * (z - SZ) / (SF - SZ)
sol = lambda x, z: 0.


def vieux(m, g, cel=(.36, .25), p=.5):
    """Le mur du fond et le mur de droite : ils portent la grange à tous les niveaux."""
    mur(m, (-2.6, 1.9), (2.6, 1.9), .5, lambda t: 1.9 + .5 * math.sin(t * 1.1) - 1.0 * r_(t, 3.6, 5.2), g, cel=cel, pierres=p); mur(m, (-2.35, 1.7), (-2.35, -1.8), .5, lambda t: 1.7 - 1.2 * r_(t, .8, 3.3), g, cel=cel, pierres=p)


def botte(m, x, y, z, a, g, L=.8, r=.30):
    """Une botte de foin roulée, deux liens."""
    d = np.array([math.cos(a), 0, math.sin(a)]) * L / 2; c = np.array([x, y + r, z]); m.t = tuple(np.array(FOIN) * g.uniform(.86, 1.06)); tube(m, [c - d, c + d], [r, r * .97], 9, 'chaume', g, uL=.6)
    if not LOIN[0]: m.t = (.52, .40, .28); [tube(m, [c + d * (q - .04), c + d * (q + .04)], [r * 1.035] * 2, 9, 'uni', g, bouts=False) for q in (-.5, .5)]


def ruine(m, g):
    vieux(m, g, (.33, .22)); eboulis(m, (1.9, 1.0), .9, 14, g, (.09, .25), tas=.25); eboulis(m, (-3.0, -1.2), .6, 7, g, (.10, .24)); m.t = (.70, .60, .52)
    for x in (-1.9, 0, 1.9):
        planche(m, (x, -.2, -1.7), (x, 2.0, -1.7), .16, .16, g, haut=(1, 0, 0)); planche(m, (x, 1.95, -2.0), (x, 3.25, .1), .13, .12, g, haut=(1, 0, 0))
        if x < 1: planche(m, (x, 3.25, .05), (x, 1.9, 2.1), .13, .12, g, haut=(1, 0, 0), casse=.1)
    planche(m, (-2.3, 2.02, -1.7), (2.3, 2.02, -1.7), .15, .15, g); planche(m, (-2.2, 3.22, .06), (1.1, 3.22, .06), .13, .13, g, casse=.1); planche(m, (1.2, .12, -.9), (2.9, 1.5, 1.6), .13, .13, g, haut=(1, 0, 0), casse=.1)
    # ce qui dit que des chevaux vivaient là : une demi-porte qui pend, un abreuvoir fendu, un râtelier, un fer rouillé sur le poteau
    m.t = (.62, .54, .47)
    for i in range(5): planche(m, (.12 + .20 * i, .06 + .05 * i, -1.86 - .03 * i), (.02 + .20 * i, 1.12 + .05 * i, -1.80 - .06 * i), .19, .045, g, haut=(0, 0, 1), casse=.06)
    for y in (.32, .86): planche(m, (.08, y, -1.92), (1.05, y + .22, -2.04), .11, .04, g, haut=(0, 0, 1))
    auge(m, g, 2.9, -2.9, .35, (.60, .52, .46), 0); m.t = (.60, .50, .43); [planche(m, (-1.75 + .22 * i, 1.0 + .05 * (i % 3), 1.35), (-1.72 + .22 * i, 1.72 - .3 * (i == 4), 1.60), .045, .045, g, haut=(1, 0, 0)) for i in range(7)]
    fer(m, 1.9, 1.62, -1.80, .13, ROUILLE, g); botte(m, -.9, 0, .1, .1, g); botte(m, -.2, 0, .75, -.3, g); botte(m, -1.35, 0, .8, .2, g); m.t = (1, 1, 1)


def fer(m, x, y, z, r, te, g, n=8, ep=.032):
    """Un fer à cheval, ouvert vers le haut : il garde la chance."""
    if LOIN[0]: return
    m.t = te; A = [math.pi * (.78 + 1.44 * i / n) for i in range(n + 1)]; P_ = [np.array([x + r * math.cos(a), y + r * 1.15 * math.sin(a), z]) for a in A]
    for a, b in zip(P_[:-1], P_[1:]): _planche(m, a, b, ep * (r / .13), .03, g, haut=(0, 0, 1), mat='uni', seg=1)


def auge(m, g, x, z, a, te, eau=1, L=1.5):
    """Un tronc creusé, sur deux cales."""
    y = float(W.lieu.hauteur(x, z)); d = np.array([math.cos(a), 0, math.sin(a)]) * L / 2; s = np.array([-d[2], 0, d[0]]); s = s / np.linalg.norm(s); c = np.array([x, y, z]); m.t = te
    for q in (-1, 1): planche(m, c - d + s * .24 * q + [0, .36, 0], c + d + s * .24 * q + [0, .36, 0], .10, .34, g); planche(m, c + d * q - s * .24 + [0, .34, 0], c + d * q + s * .24 + [0, .34, 0], .10, .30, g); LOIN[0] or planche(m, c + d * q * .6 - s * .36 + [0, .09, 0], c + d * q * .6 + s * .36 + [0, .09, 0], .16, .18, g)
    m.t = (.30, .42, .48) if eau else (.42, .36, .30); nappe(m, [c - d - s * .22 + [0, .42 if eau else .22, 0], c - d + s * .22 + [0, .42 if eau else .22, 0], c + d + s * .22 + [0, .42 if eau else .22, 0], c + d - s * .22 + [0, .42 if eau else .22, 0]], [[0, 1, 2, 3]])
    if eau: m.T[-4:] = [(.20, .29, .30), (.33, .42, .43), (.42, .52, .54), (.24, .33, .35)]


def cloture(m, g, L, k, te=CLOS, h=1.08, rails=(.46, .92), pas=1.5):
    """Des poteaux et deux lisses ; chaque lisse dépasse un peu."""
    for a, b in zip(L[:-1], L[1:]):
        a, b = np.array(a, float), np.array(b, float); n = max(1, round(np.linalg.norm(b - a) / pas)); Q = [a + (b - a) * i / n for i in range(n + 1)]
        for i, q in enumerate(Q[:-1] if tuple(b) != tuple(L[-1]) else Q): k(.1 + .5 * i / n); y = float(W.lieu.hauteur(*q)); m.t = tuple(np.array(te) * g.uniform(.86, 1.08)); perche(m, (q[0], y - .3, q[1]), (q[0] + g.uniform(-.03, .03), y + h + g.uniform(-.04, .07), q[1]), .062, g, 6)
        for q, r in zip(Q[:-1], Q[1:]):
            for w in rails: k(.7); y0, y1 = float(W.lieu.hauteur(*q)), float(W.lieu.hauteur(*r)); e = (r - q) * .06; m.t = tuple(np.array(te) * g.uniform(.9, 1.14)); perche(m, (q[0] - e[0], y0 + w + g.uniform(-.04, .04), q[1] - e[1] - .06), (r[0] + e[0], y1 + w + g.uniform(-.04, .04), r[1] + e[1] - .06), .042, g, 5)


def meule(m, g, x, z, r, h, k):
    """La meule : un dôme de foin peigné autour de sa perche."""
    y = float(W.lieu.hauteur(x, z)); n = 7 if LOIN[0] else 13; R = [(.86, -.05), (1.0, .22), (.98, .46), (.76, .72), (.40, .92), (.07, 1.0)]; R = R[::2] + [R[-1]] if LOIN[0] else R; V, F, U = [], [], []
    for a, b in R:
        for i in range(n): w = i / n * 6.2832; q = r * a * (1 + .07 * math.sin(3 * w + 5 * b) + g.uniform(-.03, .03)); V.append((x + q * math.cos(w), y + h * b, z + q * math.sin(w)))
    for j in range(len(R) - 1):
        for i in range(n): c = (i + 1) % n; F.append([j * n + i, (j + 1) * n + i, (j + 1) * n + c, j * n + c]); u0, u1 = i / n * r * 5, (i + 1) / n * r * 5; v0, v1 = R[j][1] * h * 1.2, R[j + 1][1] * h * 1.2; U.append([(u0, v0), (u0, v1), (u1, v1), (u1, v0)])
    k(.2); m.t = FOIN; m.ajoute(V, F, U, 'chaume', True); k(.6); m.t = (.66, .54, .42); perche(m, (x, y + h * .9, z), (x + .05, y + h + .45, z), .045, g, 5)


def demi_porte(m, g, x, z, l, h, ouvre, te, k, fer_=0):
    """Une porte coupée en deux : le bas fermé, le haut ouvert. C'est par là que passe la tête du cheval."""
    n = 2 if LOIN[0] else 4; k(0.)
    for i in range(n): m.t = tuple(np.array(te) * g.uniform(.84, 1.12)); u = x - l / 2 + l * (i + .5) / n; planche(m, (u, .06, z - .05), (u, h * .56, z - .05), l / n - .012, .05, g, haut=(0, 0, 1))
    m.t = tuple(np.array(te) * .82); LOIN[0] or [planche(m, (x - l / 2, y, z - .10), (x + l / 2, y, z - .10), .12, .04, g, haut=(0, 0, 1)) for y in (.24, h * .56 - .10)]; LOIN[0] or planche(m, (x - l / 2 + .06, .30, z - .10), (x + l / 2 - .06, h * .56 - .16, z - .10), .10, .035, g, haut=(0, 0, 1))
    k(.5); o = np.array([x + l / 2, 0, z - .06]); d = np.array([-math.cos(ouvre), 0, -math.sin(ouvre)]) * l; w = np.cross(d / l, [0, 1, 0])
    for i in range(n): m.t = tuple(np.array(te) * g.uniform(.84, 1.12)); c = o + d * (i + .5) / n; planche(m, c + [0, h * .58, 0], c + [0, h - .04, 0], l / n - .012, .045, g, haut=w)
    m.t = tuple(np.array(te) * .82); LOIN[0] or [planche(m, o + [0, y, 0] - w * .05 * np.sign(w[2]), o + d + [0, y, 0] - w * .05 * np.sign(w[2]), .10, .035, g, haut=w) for y in (h * .66, h - .16)]


def feuille(m, mince, a, b, l, e, g):
    garde, LOIN[0] = LOIN[0], 1 if mince else LOIN[0]; lame(m, a, b, l, e, g); LOIN[0] = garde


def stalles(m, g, k, toit=0):
    """Deux stalles sous un toit d'une seule pente ; la litière, la cloison, le râtelier."""
    k(0); m.t = (.74, .62, .42); nappe(m, [(SX0, .03, SZ), (SX0, .03, SF - .2), (SX1, .03, SF - .2), (SX1, .03, SZ)], [[0, 1, 2, 3]], 'chaume', [[(0, 0), (0, 3), (2.4, 3), (2.4, 0)]])
    M = (SX0 + SX1) / 2
    for x in (SX0, M, SX1): k(.08); m.t = (.62, .50, .39); perche(m, (x, -.3, SZ), (x, SH - .10, SZ), .095, g, 7); k(.12); perche(m, (x, -.3, SF - .15), (x, SB - .16, SF - .15), .085, g, 6)
    k(.18); m.t = (.60, .48, .38); perche(m, (SX0 - .3, SH - .10, SZ), (SX1 + .3, SH - .06, SZ), .085, g, 7)
    n = 3 if LOIN[0] else 6
    for i in range(n): k(.24 + .02 * i); m.t = tuple(np.array([.78, .65, .52]) * g.uniform(.8, 1.1)); y = .16 + 1.55 * (i + .5) / n; planche(m, (SX1 + .02, y, SZ + .05), (SX1 + .02, y, SF - .15), 1.55 / n - .02, .05, g, haut=(1, 0, 0)); i % 2 or planche(m, (M, y, SZ + .1), (M, y, SF - .3), 1.55 / n * 2 - .04, .05, g, haut=(1, 0, 0))
    for x, o in (((SX0 + M) / 2, 1.9), ((SX1 + M) / 2, 2.05)): demi_porte(m, g, x, SZ, M - SX0 - .22, 1.92, o, PORTE_, lambda u: k(.36 + .1 * u))
    k(.5); m.t = FOIN2; nappe(m, [(SX0 + .2, 1.15, SF - .75), (SX0 + .2, 1.75, SF - .35), (SX1 - .2, 1.75, SF - .35), (SX1 - .2, 1.15, SF - .75)], [[0, 1, 2, 3]], 'chaume')
    x = SX0 - .38                                                                 # sous les bardeaux du niveau 3, les mêmes planches attendent, sans épaisseur
    while x < SX1 + .3:
        l = g.uniform(.22, .32) * (2 if LOIN[0] else 1)
        for r, (z0, z1) in enumerate(((SF + g.uniform(0, .18), .20 + g.uniform(-.12, .12)), (.42 + g.uniform(-.1, .1), SZ - .38 + g.uniform(-.14, .12)))): k(.55 + .3 * (x - SX0) / 3 + .06 * r); m.t = tuple(np.array([.62, .58, .53] if g.random() < .55 else [.70, .56, .43] if g.random() < .7 else [.92, .76, .56]) * g.uniform(.80, 1.12)); dy = .05 + .035 * (1 - r) - .05 * toit; feuille(m, toit, (x + l / 2, pente(z0) + dy - .03 * (r == 0), z0), (x + l / 2, pente(z1) + dy, z1), l - .012, .035, g)
        x += l
    for x, z in () if toit else ((1.0, -.9), (2.1, .2), (3.1, -1.2), (2.9, 1.3)): k(.95); m.t = VIEILLE; pierre(m, (x, pente(z) + .13, z), (.15, .08, .12), g, 1, .12, .05, 'ecorce' if math.hypot(x - TROU[1][0], z - TROU[1][2]) < 1.5 else 'roche')


ENCLOS = [(.35, -1.95), (.25, -4.55), (1.35, -4.75)], [(2.55, -4.8), (3.75, -4.6), (3.75, -1.85)]
def niveau(m, g, n):
    E1, E2, E3 = (Etapes(m, k) for k in (1, 4, 7)); k1 = lambda u=0.: E1(1, u) if n == 1 else E1.deja()
    m.o = 0; vieux(m, g, (.42, .30), .3); eboulis(m, (-3.0, -1.2), .5, 5, g, (.10, .22)) if n < 3 else None
    stalles(m, g, k1, n == 3); [cloture(m, g, L, k1) for L in ENCLOS]; k1(.7); auge(m, g, 3.0, -3.9, .12, (.78, .62, .48)); meule(m, g, 4.75, .25, .95, 2.15, k1)
    if n == 1:                                                                    # la charpente nue attend encore son toit
        m.o = 0; m.t = (.70, .60, .52)
        for x in (-1.9, 0): planche(m, (x, -.2, -1.7), (x, 2.0, -1.7), .16, .16, g, haut=(1, 0, 0)); planche(m, (x, 1.95, -2.0), (x, 3.25, .1), .13, .12, g, haut=(1, 0, 0)); planche(m, (x, 3.25, .05), (x, 1.9, 2.1), .13, .12, g, haut=(1, 0, 0), casse=.1)
        planche(m, (-2.3, 2.02, -1.7), (.5, 2.02, -1.7), .15, .15, g); planche(m, (-2.2, 3.22, .06), (.6, 3.22, .06), .13, .13, g); k1(.8); [botte(m, *q, g) for q in ((-1.35, 0, .55, .1), (-.75, 0, .95, .1), (-1.05, .5, .75, .1), (-.2, 0, .3, 1.3))]; k1(.9); fer(m, 2.15, 1.60, SZ - .12, .12, FER, g)
    if n > 1: grange(m, g, (lambda s, u=0.: E2(s, u)) if n == 2 else (lambda s, u=0.: E2.deja()), n)
    if n > 2: trois(m, g, E3)
    m.o = 0.; m.t = (1, 1, 1)


def grange(m, g, e, n):
    """1 : la charpente. 2 : les murs de planches. 3 : les bardeaux. 4 : la potence, sa poulie, le foin et la grande porte."""
    X0, X1 = CX - DX, CX + DX; pig = lambda x: GH + (GT - GH) * (1 - abs(x - CX) / DX)
    m.t = OS
    for z in (GZ, (GZ + GF) / 2, GF):
        for x in (X0, X1): e(1, .1); planche(m, (x, -.2, z), (x, GH, z), .17, .17, g, haut=(1, 0, 0))
        e(1, .5); planche(m, (X0 - .05, GH, z), (X1 + .05, GH, z), .17, .16, g)
        for s in (-1, 1): e(1, .6); planche(m, (CX + s * DX, GH, z), (CX, GT - .05, z), .15, .13, g, haut=(0, 0, 1))
    for x, y in ((X0, GH), (X1, GH), (CX, GT - .06)): e(1, .8); planche(m, (x, y, GZ - .1), (x, y, GF + .1), .16, .16, g, haut=(0, 1, 0))
    # le pignon : des planches debout, la porte à foin en haut, la grande porte en bas
    nb = 7 if LOIN[0] else 15; te = MUR_; PH = (CX - .52, CX + .52, 2.82, 3.92); PP = (CX - .78, CX + .78, 0, 2.05)
    for i in range(nb):
        x = X0 + 2 * DX * (i + .5) / nb; Y0, Y1 = .02, pig(x) - .03; T = [(Y0, Y1)]
        for a, b, y0, y1 in (PH, PP): T = [q for (u, v) in T for q in ([(u, v)] if not a < x < b else [(u, min(v, y0)), (max(u, y1), v)]) if q[1] - q[0] > .06]
        for u, v in T: e(2, .1 + .5 * i / nb); m.t = tuple(te * g.uniform(.80, 1.12)); planche(m, (x, u, GZ - .10), (x, v, GZ - .10), 2 * DX / nb - .012, .05, g, haut=(0, 0, 1))
    e(2, .7); m.t = OS; planche(m, (X0, GH + .02, GZ - .16), (X1, GH + .02, GZ - .16), .16, .05, g, haut=(0, 0, 1))
    for a, b, y0, y1 in (PH, PP):
        for x in (a, b): planche(m, (x, y0, GZ - .16), (x, y1, GZ - .16), .11, .05, g, haut=(0, 0, 1))
        planche(m, (a - .06, y1, GZ - .17), (b + .06, y1, GZ - .17), .13, .06, g, haut=(0, 0, 1))
    # le côté gauche, au-dessus des stalles, puis le côté droit, au-dessus du vieux mur
    for x, y0 in ((X1 + .06, 2.0 if n < 3 else 1.9), (X0 - .06, .1)):
        nl = 3 if LOIN[0] else 12
        for i in range(nl): e(2, .3 + .5 * i / nl); m.t = tuple(te * g.uniform(.74, 1.06)); z = GZ + (GF - GZ) * (i + .5) / nl; planche(m, (x, y0, z), (x, GH, z), (GF - GZ) / nl - .012, .05, g, haut=(1, 0, 0))
    m.t = (.17, .14, .13); e(2, .2); bloc(m, (CX, 1.0, GZ + .55), (1.5, 2.0, .02), g); bloc(m, (CX, 3.3, GZ + .62), (1.04, 1.3, .02), g)
    z0, z1 = GZ - .62, GF + .30; b = .34; y0 = GH - b * (GT - GH) / DX
    for s in (-1, 1):
        A, B, C, D = (CX + s * (DX + b), y0 + .10, z0), (CX + s * (DX + b), y0 + .10, z1), (CX, GT + .10, z1), (CX, GT + .10, z0); A, B, C, D = (A, B, C, D) if s < 0 else (B, A, D, C); bardeaux(m, A, B, C, D, 13 if n < 3 else 12, 8, g, GRANGE, ordre=lambda v: e(3, .05 + .8 * v))
    e(3, .93); m.t = tuple(np.array(GRANGE) * 1.1); [planche(m, (CX + s * .10, GT + .10, z0), (CX + s * .10, GT + .10, z1), .22, .05, g, haut=(s * .8, .6, 0)) for s in (-1, 1)]
    e(3, .97); m.t = OS; [planche(m, (CX + s * (DX + b), y0 + .02, z0 + .03), (CX, GT + .02, z0 + .03), .17, .05, g, haut=(0, 0, 1)) for s in (-1, 1)]
    # la potence : une poutre qui sort du faîte, la poulie, la corde, une botte en l'air
    e(4, .1); m.t = (.92, .76, .60); planche(m, (CX, GT - .32, GZ), (CX, GT - .28, GZ - 1.25), .17, .17, g); LOIN[0] or planche(m, (CX, GT - 1.0, GZ - .12), (CX, GT - .38, GZ - .8), .10, .10, g, haut=(1, 0, 0))
    e(4, .3); m.t = (.46, .47, .50); tube(m, [(CX - .05, GT - .58, GZ - 1.12), (CX + .05, GT - .58, GZ - 1.12)], [.15, .15], 9, 'uni', g); m.t = (.86, .76, .56); [tube(m, [(CX + .01, GT - .56, GZ - 1.12 + q * .14), (CX + .01, 1.98 if q < 0 else 1.0, GZ - 1.12 + q * .14 - (0 if q < 0 else .35))], .018, 4, 'uni', g, bouts=False) for q in ((-1,) if LOIN[0] else (-1, 1))]
    e(4, .45); botte(m, CX, 1.40, GZ - 1.26, .15, g, .85, .31)
    e(4, .5); m.t = FOIN; nappe(m, [(CX - .50, 2.84, GZ - .20), (CX - .46, 3.45, GZ + .10), (CX + .1, 3.60, GZ + .14), (CX + .50, 3.38, GZ + .10), (CX + .5, 2.84, GZ - .20)], [[4, 3, 2, 1, 0]], 'chaume')
    for s, o in ((-1, 2.15), (1, 2.0)):                                            # les volets de la porte à foin, puis la grande porte en deux battants coupés
        w = np.array([-s * math.cos(o), 0, -math.sin(o)]) * .52; c = np.array([CX + s * .55, 0, GZ - .16]); e(4, .6)
        for i in range(1 if LOIN[0] else 2): m.t = tuple(te * g.uniform(.86, 1.1)); q = c + w * (i + .5) / (1 if LOIN[0] else 2); planche(m, q + [0, 2.86, 0], q + [0, 3.9, 0], .52 if LOIN[0] else .25, .045, g, haut=np.cross(w, [0, 1, 0]))
    demi_porte(m, g, CX - .39, GZ - .10, .76, 2.0, 1.75, PORTE_, lambda u: e(4, .7 + .1 * u)); demi_porte(m, g, CX + .39, GZ - .10, .76, 2.0, .9, PORTE_, lambda u: e(4, .8 + .1 * u))
    e(4, .9); m.t = OS; LOIN[0] or planche(m, (CX - 1.12, 2.28, GZ - .1), (CX - 1.12, 2.28, GZ - .55), .07, .07, g, haut=(1, 0, 0)); lanterne(m, g, CX - 1.12, 1.92, GZ - .48)
    e(4, .95); fer(m, CX, 2.38, GZ - .22, .15, FER, g)


def trois(m, g, E):
    """1 : la remise à chariot, contre la grange. 2 : son toit et son chariot. 3 : les bardeaux des stalles et leurs deux lucarnes. 4 : le pigeonnier sur le faîte. 5 : la girouette. 6 : l'auge de pierre et le pavé. 7 : le portique de l'enclos."""
    X0 = CX - DX; R0, R1 = X0 - 1.55, X0 - .12; te = APPENTIS; hz = lambda x: 1.72 + (GH - .12 - 1.72) * (x - R0) / (R1 - R0)
    for z in (GZ + .1, .1, GF - .1): E(1, .2); y = float(W.lieu.hauteur(R0, z)); m.t = OS; planche(m, (R0, y - .3, z), (R0, 1.70, z), .15, .15, g, haut=(1, 0, 0)); E(1, .5); planche(m, (R0 - .1, 1.70, z), (R1, hz(R1) - .04, z), .13, .12, g, haut=(0, 0, 1))
    E(1, .8); planche(m, (R0, 1.70, GZ - .2), (R0, 1.70, GF), .15, .14, g); bardeaux(m, (R0 - .28, hz(R0 - .28) + .10, GZ - .35), (R0 - .28, hz(R0 - .28) + .10, GF + .15), (R1 + .05, hz(R1) + .12, GF + .15), (R1 + .05, hz(R1) + .12, GZ - .35), 10, 4, g, te, ordre=lambda v: E(2, .05 + .5 * v))
    x, z, y = (R0 + R1) / 2 + .02, GZ + .15, .02; E(2, .7); m.t = (.80, .64, .48)          # le chariot : la caisse, les ridelles, les brancards, deux roues
    planche(m, (x, .68, z - .75), (x, .68, z + 1.0), .86, .06, g); [planche(m, (x + s * .42, .92, z - .75), (x + s * .42, .92, z + 1.0), .05, .38, g) for s in (-1, 1)]; planche(m, (x - .42, .90, z - .74), (x + .42, .90, z - .74), .05, .34, g); m.t = (.86, .70, .54); LOIN[0] or [planche(m, (x + s * .30, .60, z - .7), (x + s * .27, .12, z - 1.85), .07, .07, g) for s in (-1, 1)]; LOIN[0] or [roue(m, (x + s * .56, .48, z), .47, (1, 0, 0), g, (.92, .74, .56), 5, 10) for s in (-1, 1)]
    bardeaux(m, (SX0 - .10, SH + .02, SZ - .42), (SX1 + .36, SH + .02, SZ - .42), (SX1 + .36, SB + .12, SF + .12), (SX0 - .10, SB + .12, SF + .12), 10, 6, g, te, ordre=lambda v: E(3, .05 + .55 * v)); M = (SX0 + SX1) / 2
    for x in ((SX0 + M) / 2, (SX1 + M) / 2):                                       # une lucarne en bâtière au-dessus de chaque porte
        E(3, .7); z0, z1 = SZ - .56, SZ + 1.05; h0, h1 = SH + .12, SH + .78; m.t = tuple(np.array(te) * 1.05); m.ajoute([(x - .60, h0 - .08, z0 + .12), (x, h1 - .03, z0 + .12), (x + .60, h0 - .08, z0 + .12)], [[0, 1, 2]], [[(0, 0), (.6, .6), (0, 1.2)]], 'bois')
        for s in (-1, 1): A, B, C, D = (x + s * .72, h0 - .06, z0), (x + s * .72, h0 - .06, z1 - .75), (x, h1, z1 + .55), (x, h1, z0); A, B, C, D = (A, B, C, D) if s < 0 else (B, A, D, C); bardeaux(m, A, B, C, D, 4, 3, g, te, ordre=lambda v: E(3, .75 + .2 * v))
        E(3, .98); fer(m, x, h0 + .22, z0 + .06, .12, FER, g)
    # le pigeonnier : une petite maison carrée à cheval sur le faîte, ses trous, son toit pointu
    zc, r, y0, y1 = .25, .52, GT - .55, GT + .78
    for i, (dx, dz) in enumerate(((0, -1), (1, 0), (-1, 0))):
        for j in range(2 if LOIN[0] else 4): u = -r + 2 * r * (j + .5) / (2 if LOIN[0] else 4); c = np.array([CX + dx * r + (u if dz else 0), 0, zc + dz * r + (u if dx else 0)]); E(4, .1 + .1 * j); m.t = tuple(np.array((.86, .80, .68)) * g.uniform(.82, 1.08)); planche(m, c + [0, y0, 0], c + [0, y1, 0], 2 * r / (2 if LOIN[0] else 4) - .01, .05, g, haut=(dx, 0, dz))
    E(4, .5); m.t = (.16, .13, .13); [bloc(m, (CX + u, y0 + .84 + h, zc - r - .035), (.15, .17, .03), g) for u in (-.24, .24) for h in (0, .30)]; m.t = (.86, .68, .52); [planche(m, (CX - .5, y0 + .72 + h, zc - r - .09), (CX + .5, y0 + .72 + h, zc - r - .09), .14, .035, g) for h in ((0,) if LOIN[0] else (0, .30))]
    q, T_ = r + .24, y1 + .82; P4 = [(CX - q, y1 - .06, zc - q), (CX + q, y1 - .06, zc - q), (CX + q, y1 - .06, zc + q), (CX - q, y1 - .06, zc + q)]
    for i in (0, 1, 3): j = (i + 1) % 4; bardeaux(m, P4[i], P4[j], (CX + (.03 if j in (1, 2) else -.03), T_, zc), (CX + (.03 if i in (1, 2) else -.03), T_, zc), 5, 3, g, te, ordre=lambda v: E(4, .6 + .35 * v))
    girouette(m, g, lambda u: E(5, u), CX, T_, zc)
    # l'auge de pierre devant la grange, et le pavé qui y mène
    x, z = -2.55, -3.0; y = float(W.lieu.hauteur(x, z)); E(6, .3); m.t = NEUVE; [_pierre(m, (x + a, y + .24, z + b), t, g, 1, .03, .02, 'mur', np.eye(3)) for a, b, t in ((0, -.33, (.74, .27, .10)), (0, .33, (.74, .27, .10)), (-.64, 0, (.10, .26, .24)), (.64, 0, (.10, .26, .24)))]; E(6, .5); m.t = (.30, .44, .50); nappe(m, [(x - .55, y + .42, z - .26), (x - .55, y + .42, z + .26), (x + .55, y + .42, z + .26), (x + .55, y + .42, z - .26)], [[0, 1, 2, 3]]); m.T[-4:] = [(.20, .29, .30), (.33, .42, .43), (.42, .52, .54), (.24, .33, .35)]
    for i in range(0, 20, 1 + 3 * LOIN[0]): a, q = i * 2.4, .35 + .42 * math.sqrt(i); E(6, .6 + .015 * i); dalle(m, CX - .1 + q * math.cos(a) * .8, -2.95 + q * math.sin(a) * .52, g.uniform(.24, .36), g, tuple(np.array(W.DALLE) * g.uniform(.78, 1.04)))
    # le portique : deux poteaux, une traverse courbe, un grand fer à cheval
    z = -4.78; ya, yb = (float(W.lieu.hauteur(x, z)) for x in (1.40, 2.52)); m.t = CLOS; E(7, .1); perche(m, (1.40, ya - .3, z), (1.40, ya + 2.35, z), .10, g, 7); perche(m, (2.52, yb - .3, z), (2.52, yb + 2.35, z), .10, g, 7); E(7, .5); perche(m, (1.05, ya + 2.36, z), (2.87, yb + 2.40, z), .10, g, 7); E(7, .8); fer(m, 1.96, ya + 2.06, z - .13, .21, FER, g)


def girouette(m, g, k, x, y, z):
    """Un cheval de fer découpé, au galop, qui montre le vent."""
    k(.1); m.t = (.42, .43, .47); tube(m, [(x, y - .1, z), (x, y + .62, z)], [.03, .02], 4, 'uni', g); k(.4); [planche(m, (x - .26, y + .30, z), (x + .26, y + .30, z), .03, .03, g, mat='uni')]
    S = [(-.42, .30), (-.36, .42), (-.24, .36), (.06, .36), (.17, .46), (.24, .62), (.34, .60), (.46, .47), (.42, .41), (.31, .45), (.27, .30), (.40, .20), (.50, .06), (.44, .04), (.33, .13), (.17, .16), (-.12, .16), (-.22, .08), (-.36, -.04), (-.42, .00), (-.30, .12), (-.28, .24), (-.35, .30)]; V = [(x + a * 1.12, y + .58 + b * 1.12, z) for a, b in S]; k(.7); m.t = (.19, .19, .22)
    F = [[0, 1, 22], [1, 2, 21, 22], [2, 3, 15, 16], [2, 16, 21], [21, 16, 17, 20], [20, 17, 18, 19], [3, 4, 10, 15], [4, 5, 9, 10], [5, 6, 9], [6, 7, 8, 9], [15, 10, 11, 14], [14, 11, 12, 13]]; nappe(m, V, F)


# ---- les dégâts : le toit des stalles, puis la grange. Les portiques de charpente restent debout.
stal = DG.tuile(SX0 - .6, SX1 + .6, SZ - .9, SF + .5, 2.0, 3.6, 2.7); grav = DG.tuile(CX - DX - .6, CX + DX + .6, GZ - .9, .75, GH - .45); clos = lambda c, mat, t: mat == 'ecorce' and c[2] < -3.0 and .1 < c[0] < 1.6 and t < 2.4
DEGATS = {1: {1: [(2.2, 2.62, -.75, 1.0, ('bois', 'ecorce')), (.3, .9, -3.2, .5, ('ecorce',))], 2: [stal, clos, lambda c, mat, t: mat == 'bois' and c[0] > 3.4 and c[1] > .6 and c[2] < 1, lambda c, mat, t: mat == 'bois' and c[0] < .6 and c[1] > 2.6, DG.boite(2.2, 3.6, 0, 2.1, SZ - .5, SZ + .02, ('bois',)), DG.boite(-3, -1.6, 1.0, 3, -2, 2.4, ('mur', 'roche'))]},
          2: {1: [(CX + .95, 3.62, -1.0, 1.15, ('bois',)), (2.6, 2.62, -.75, .72, ('bois',)), (CX + .85, 3.3, GZ - .3, .35, ('bois',))],
              2: [stal, grav, clos, DG.boite(2.2, 3.6, 0, 2.1, SZ - .5, SZ + .02, ('bois',)), lambda c, mat, t: mat == 'bois' and c[2] < GZ + .1 and c[0] > CX - .1 and c[0] < CX + DX - .05 and t < 3.6, lambda c, mat, t: c[2] < GZ - .02 and c[1] > GH + .25 and abs(c[0] - CX) < DX + .4, lambda c, mat, t: c[2] < GZ - .5 and c[1] > 1.1 and abs(c[0] - CX) < .7, DG.boite(CX + DX - .1, CX + DX + .2, 1.6, 2.6, GZ, .6, ('bois',)), lambda c, mat, t: mat == 'chaume' and c[1] > 2.4 and c[2] < GZ + .4, DG.boite(CX - .98, CX + .98, .2, 4.2, GZ - .4, GZ + .8, ('uni',))]}}
DEGATS[3] = {1: DEGATS[2][1], 2: DEGATS[2][2] + [lambda c, mat, t: c[1] > GT - .6 and abs(c[0] - CX) < 1.2 and abs(c[2] - .25) < 1.2, DG.tuile(-4.8, CX - DX + .1, -9, 1.0, 1.6, 2.8), lambda c, mat, t: c[1] > 1.9 and c[2] < -4.2]}
ECLATS = {1: [(1, (2.2, 2.6, -.8), 3), (1, (.3, .9, -3.2), 1), (2, (1.4, 2.7, .6), 4), (2, (2.9, 1.0, SZ - .1), 5), (2, (3.5, 1.2, -.2), 3)],
          2: [(1, (CX + 1., 3.6, -1.0), 9), (1, (2.6, 2.6, -.8), 2), (2, (CX - .7, 3.9, -1.2), 12), (2, (CX + .8, 1.4, GZ - .1), 4), (2, (2.9, 1.0, SZ - .1), 5)]}
ECLATS[3] = ECLATS[2][:1] + [(1, (2.6, 2.6, -.8), 7)] + ECLATS[2][2:4] + [(2, (CX, GT + .6, -.2), 14)]


def tombe(d, m, g, n):
    te = (.66, .58, .50) if n < 3 else APPENTIS; stalle = lambda c, mat: mat == 'bois' and 2.0 < c[1] < 3.7 and c[0] > SX0 - .5 and -2.7 < c[2] < 2.5
    d.etat(3); poutre(m, g, (1.65, pente(-.1) - .05, -.1), (1.62, pente(-.85) - .14, -.85), .11, (1.1, .88, .62), .3)
    if n == 1: bris(m, g, 1.9, -2.7, .7, 5, te, (.5, 1.1), (.2, .035))
    else: bris(m, g, CX + 1.0, -3.2, .8, 8, GRANGE, (.3, .7), (.17, .035)); poutre(m, g, (CX + DX - .1, GH + .25, -1.0), (CX + DX - .55, GH + .85, -1.0), .13, (1.1, .88, .62), .35)
    d.etat(5); d.effondre(stalle, 2.2, .25, .30 if n < 3 else .52, .25, .35); bris(m, g, 2.6, -2.5, 1.2, 8, PORTE_, (.4, 1.2), (.18, .045), .6); bris(m, g, .7, -4.2, 1.0, 5, CLOS, (.7, 1.3), (.09, .07), .4)
    poutre(m, g, (SX1, SB - .2, 1.7), (SX1 - .1, SH - .1, -.4), .12, OS); poutre(m, g, (SX0 + .1, .2, -1.2), (2.2, 1.2, .9), .15, OS); m.t = FOIN2; botte(m, 2.0, .15, -.4, .7, g)
    if n == 1: gravats(m, g, -3.0, -.2, .9, 9); return
    d.deplace(lambda c, mat, k: k in (1, 2) and mat == 'bois' and c[1] > GH - .4 and c[1] < GT and CX + .05 < c[0] < CX + DX + .5 and -2.8 < c[2] < .8, (CX + DX, GH, 0), (0, .1, 1), .90, (.35, -GH + .22, -2.35), aussi=lambda p: (p[0], max(.07, p[1] * .7) + .05 * math.sin(p[0] * 5 + p[2] * 4), p[2]), dos=False, trous=.36)
    d.effondre(lambda c, mat: mat == 'bois' and c[1] > GH - .4 and CX - DX - .5 < c[0] < CX and -2.8 < c[2] < .8, GH, .12, .55, .28, .35); bris(m, g, CX + .3, -3.6, 1.3, 9, tuple(MUR_), (.6, 1.8), (.2, .045), .6); botte(m, CX - .5, 0, -3.5, .5, g); botte_ = None
    poutre(m, g, (CX, GT - .15, 1.2), (CX, GT - .22, -.2), .16, OS, .5); poutre(m, g, (CX - DX, GH, -.6), (CX - .7, 1.0, -1.2), .15, OS); poutre(m, g, (CX + DX, GH, -1.8), (CX + .75, GH + .75, -1.8), .14, OS)


if __name__ == '__main__':
    fabriquer('ecurie', SITE, [int(a) for a in sys.argv[1:]] or [0, 1, 2, 3], lambda m, g, n: ruine(m, g) if n == 0 else niveau(m, g, n), {n: (*monde(SITE, *TROU[n][:3]), TROU[n][3]) for n in TROU}, (DEGATS, tombe, ECLATS)); print('trou', {n: (*monde(SITE, *TROU[n][:3]), TROU[n][3]) for n in TROU})
