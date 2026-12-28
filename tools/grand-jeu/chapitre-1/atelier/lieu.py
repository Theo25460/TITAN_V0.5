"""Le lieu du premier chapitre : le refuge en ruine, le puits, la maison tombée, la rive, le ponton et sa cloche.

usage : lieu.py            écrit $JEU_TRAVAIL/lieu.blend et donnees/lieu.json (hauteur du sol, obstacles, endroits)
Repère du jeu : x à droite, y en haut, z vers le lac. Le feu est à l'origine. L'eau est à EAU.
"""
import base64
import json
import math
import os
import sys
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
from outils import M, bruit3, fbm, fbm2, rampe, pierre, planche, tube, carte, rot, objet

TRAVAIL = os.environ.get('JEU_TRAVAIL', '/tmp/jeu')
DONNEES = os.path.join(ICI, '..', 'donnees')
EAU = -1.25
X0, X1, Z0, Z1 = -32., 32., -26., 38.                                            # l'emprise du sol détaillé (64 x 64 m)

# le sentier : du seuil du refuge au ponton, puis vers le puits et vers le pont, à l'ouest
SENTIERS = [
    ([(1.9, 2.6), (2.0, 5.0), (.6, 8.2), (-1.8, 11.6), (-3.0, 15.0), (-3.0, 16.8)], .75),
    ([(1.6, 5.2), (4.6, 5.6), (7.6, 4.8), (8.6, 4.2)], .55),
    ([(.6, 8.0), (-4.5, 8.2), (-9.0, 6.0), (-14.5, 4.6), (-21, 5.2), (-32, 3.0)], .6),
]
PAS = [(5.2, 12.6, .35), (8.6, 14.4, .2)]                                        # les deux empreintes géantes : x, z, angle


def dist_ligne(x, z, L):
    d = np.full(np.shape(x), 1e9)
    for (a, b), (c, e) in zip(L[:-1], L[1:]):
        vx, vz = c - a, e - b
        t = np.clip(((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz), 0, 1)
        d = np.minimum(d, np.hypot(x - a - t * vx, z - b - t * vz))
    return d


def rive(x):
    """La ligne d'eau, z en fonction de x."""
    return 16.2 + 1.5 * np.sin(x * .13 + .6) + .8 * np.sin(x * .31) - .010 * (x + 3) ** 2 * .35


def hauteur(x, z, fin=True):
    x, z = np.asarray(x, float), np.asarray(z, float)
    r = rive(x)
    d = z - r                                                                     # >0 : dans le lac
    y = np.where(d < 0, EAU + (1.25 + .0) * rampe(-d, -1.5, 9.5), 0)
    lit = EAU - .14 * np.maximum(d, 0) - .010 * np.maximum(d, 0) ** 1.6
    y = np.where(d < 0, y - .19 * rampe(d, -1.5, 0), np.maximum(lit, -5.2) - .0)
    j = rampe(d, -1.5, 1.5)
    y = y * (1 - j * 0) + 0
    # les pentes qui ferment la vallée, au nord et sur les côtés
    fond = np.maximum(-z - 9.5, 0)
    y = y + .055 * fond ** 1.75
    cote = np.maximum(np.abs(x + 1) - 19, 0)
    y = y + .075 * cote ** 1.6 * rampe(-d, -3, 6)
    y = y + .42 * fbm2(x / 9, z / 9, 3, 5) * rampe(np.hypot(x, z), 5, 14) * rampe(-d, -1, 5)
    if fin:
        y = y + .05 * fbm2(x / 1.3, z / 1.3, 3, 9) * rampe(np.hypot(x, z), 1.0, 5)
        # le refuge est posé à plat
    p = (1 - rampe(np.abs(x), 4.2, 6.2)) * (1 - rampe(np.abs(z), 3.6, 5.4))
    y = y * (1 - p) + p * (.0 + .018 * fbm2(x / .6, z / .6, 2, 3))
    # les sentiers creusent un peu
    for L, l in SENTIERS:
        k = 1 - rampe(dist_ligne(x, z, L), l * .5, l * 1.7)
        y = y - .07 * k
    # le cercle du foyer
    y = y - .07 * (1 - rampe(np.hypot(x, z), .25, .55))
    # le puits à plat
    q = 1 - rampe(np.hypot(x - 9.4, z - 3.4), 1.2, 2.6)
    y = y * (1 - q) + q * .02
    # les empreintes : une paume et trois doigts devant, un derrière, enfoncés de vingt centimètres
    for px, pz, a in PAS:
        y = y - .24 * empreinte(x, z, px, pz, a) + .06 * bourrelet(x, z, px, pz, a)
    return y


def _doigts(px, pz, a):
    for da, L, l in ((0, 1.15, .13), (.62, 1.0, .12), (-.62, 1.0, .12), (math.pi, .55, .10)):
        yield [(px, pz), (px + math.sin(a + da) * L, pz + math.cos(a + da) * L)], l


def empreinte(x, z, px, pz, a):
    k = 1 - rampe(np.hypot(x - px, z - pz), .16, .30)
    for L, l in _doigts(px, pz, a):
        k = np.maximum(k, 1 - rampe(dist_ligne(x, z, L), l * .6, l * 1.5))
    return k


def bourrelet(x, z, px, pz, a):
    k = 1 - rampe(np.hypot(x - px, z - pz), .30, .50)
    for L, l in _doigts(px, pz, a):
        k = np.maximum(k, 1 - rampe(dist_ligne(x, z, L), l * 1.5, l * 3.))
    return k * (1 - empreinte(x, z, px, pz, a))


# ------------------------------------------------------------------ sol
def axe(a, b, points):
    """Des pas serrés là où l'on regarde de près, larges au loin."""
    t = [a]
    while t[-1] < b - 1e-6:
        p = min(np.interp(abs(t[-1] - c), [r0, r1], [f, g]) for c, r0, r1, f, g in points)
        t.append(min(b, t[-1] + p))
    if t[-1] - t[-2] < .1:
        t.pop(-2)
    return np.array(t)


def sol():
    xs = axe(X0, X1, [(0, 7, 26, .42, 2.2), (5.6, 2.2, 8, .22, 2.0)])
    zs = axe(Z0, Z1, [(0, 6, 22, .42, 2.4), (13.2, 2.4, 9, .22, 2.0)])
    X, Z = np.meshgrid(xs, zs)
    Y = hauteur(X, Z)
    nx, nz = len(xs), len(zs)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    F, U = [], []
    for j in range(nz - 1):
        for i in range(nx - 1):
            a = j * nx + i
            q = [a, a + nx, a + nx + 1, a + 1]
            F.append(q)
            U.append([(V[k][0], V[k][2]) for k in q])
    m = M()
    m.ajoute(V, F, U, 'sol', True)
    return m, V


def couches(V):
    """Ce qui recouvre le sol, par sommet : rouge = chemin, vert = boue, bleu = usure sans herbe haute (là où l'on marche)."""
    x, z = V[:, 0], V[:, 2]
    n = fbm2(x / 1.7, z / 1.7, 3, 21)
    c = np.zeros(len(x))
    for L, l in SENTIERS:
        c = np.maximum(c, 1 - rampe(dist_ligne(x, z, L) + n * .45, l * .5, l * 1.6))
    dedans = (1 - rampe(np.abs(x), 3.2, 4.1)) * (1 - rampe(np.abs(z), 2.7, 3.6))
    c = np.maximum(c, dedans * np.clip(.75 + n * .8, 0, 1))
    d = z - rive(x)
    b = rampe(d + n * 1.6, -4.2, -1.6)
    for px, pz, a in PAS:
        b = np.maximum(b, 1 - rampe(np.hypot(x - px, z - pz) + n * .6, 1.5, 2.6))
    b = np.maximum(b, 1 - rampe(np.hypot(x, z), .5, .95))                       # la cendre du foyer
    b = np.maximum(b, .8 * (1 - rampe(np.hypot(x - 9.4, z - 3.4) + n * .5, 1.1, 1.9)))
    c = c * (1 - b * .8)
    u = np.clip(np.maximum(c, b), 0, 1)
    return np.stack([c, b, u], 1)


# ------------------------------------------------------------------ maçonnerie
def mur(m, a, b, ep, haut, g, trous=(), pied=-.35, cel=(.27, .19), pierres=.55, pas_de_bout=()):
    """Un mur de moellons de a vers b (x,z), épaisseur ep, crête haut(t en mètres) : des cellules de la taille d'une pierre, donc un bord cassé juste."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    L = np.linalg.norm(b - a)
    d = (b - a) / L
    n = np.array([-d[1], d[0]])
    nu = max(2, round(L / cel[0]))
    du = L / nu
    hm = max(haut((i + .5) * du) for i in range(nu))
    nv = int(math.ceil((hm - pied) / cel[1]))
    plein = np.zeros((nu, nv), bool)
    for i in range(nu):
        for j in range(nv):
            u, v = (i + .5) * du, pied + (j + .5) * cel[1]
            ok = v < haut(u) + g.uniform(-.09, .09)
            for t0, t1, y0, y1 in trous:
                if t0 < u < t1 and y0 < v < y1:
                    ok = False
            plein[i, j] = ok
    for i in range(nu):                                                           # rien ne flotte
        for j in range(1, nv):
            porte = plein[i, j - 1] or any(t0 - .3 < (i + .5) * du < t1 + .3 and abs(pied + j * cel[1] - y1) < .3 for t0, t1, y0, y1 in trous)
            if not porte:
                plein[i, j] = False
    base = np.array([a[0], 0, a[1]])
    D, N = np.array([d[0], 0, d[1]]), np.array([n[0], 0, n[1]])
    V, F, U, ix = [], [], [], {}
    graine = g.uniform(0, 99, 3)

    def s(i, j, k):
        q = (i, j, k)
        if q not in ix:
            u, v, w = i * du, pied + j * cel[1], (k * 2 - 1) * ep / 2
            p = np.array([[u * 3.1, v * 3.7, w * 5]]) + graine
            e = np.array([bruit3(p, 1)[0], bruit3(p, 2)[0], bruit3(p, 3)[0]])
            gr = bruit3(p / 4.5, 4)[0] * .05
            P = base + D * (u + e[0] * .055) + np.array([0, 1, 0]) * (v + e[1] * .05) + N * (w + e[2] * .032 + gr * (1 if k else -1) * .8)
            ix[q] = len(V)
            V.append(P)
        return ix[q]
    ou, ov = g.uniform(0, 3, 2)
    for i in range(nu):
        for j in range(nv):
            if not plein[i, j]:
                continue
            u1, u2, v1, v2 = i * du + ou, (i + 1) * du + ou, pied + j * cel[1] + ov, pied + (j + 1) * cel[1] + ov
            F.append([s(i, j, 1), s(i + 1, j, 1), s(i + 1, j + 1, 1), s(i, j + 1, 1)])
            U.append([(u1, v1), (u2, v1), (u2, v2), (u1, v2)])
            F.append([s(i + 1, j, 0), s(i, j, 0), s(i, j + 1, 0), s(i + 1, j + 1, 0)])
            U.append([(u2 + 1.37, v1), (u1 + 1.37, v1), (u1 + 1.37, v2), (u2 + 1.37, v2)])
            if j + 1 == nv or not plein[i, j + 1]:
                F.append([s(i, j + 1, 1), s(i + 1, j + 1, 1), s(i + 1, j + 1, 0), s(i, j + 1, 0)])
                U.append([(u1, ov), (u2, ov), (u2, ov + ep), (u1, ov + ep)])
                if g.random() < pierres and j > 1:
                    c = base + D * (i + .5) * du + N * g.uniform(-.12, .12) + np.array([0, pied + (j + 1) * cel[1] + .02, 0])
                    pierre(m, c, (g.uniform(.10, .17), g.uniform(.05, .10), g.uniform(.10, .20)), g, 2, .3, .12, 'mur', rot([0, 1, 0], math.atan2(-d[1], d[0]) + g.uniform(-.4, .4)) @ rot([1, 0, 0], g.uniform(-.2, .2)))
            if j and not plein[i, j - 1]:
                F.append([s(i, j, 0), s(i + 1, j, 0), s(i + 1, j, 1), s(i, j, 1)])
                U.append([(u1, ov), (u2, ov), (u2, ov + ep), (u1, ov + ep)])
            if (i == 0 or not plein[i - 1, j]) and not (i == 0 and 0 in pas_de_bout):
                F.append([s(i, j, 0), s(i, j, 1), s(i, j + 1, 1), s(i, j + 1, 0)])
                U.append([(ou, v1), (ou + ep, v1), (ou + ep, v2), (ou, v2)])
            if (i == nu - 1 or not plein[i + 1, j]) and not (i == nu - 1 and 1 in pas_de_bout):
                F.append([s(i + 1, j, 1), s(i + 1, j, 0), s(i + 1, j + 1, 0), s(i + 1, j + 1, 1)])
                U.append([(ou, v1), (ou + ep, v1), (ou + ep, v2), (ou, v2)])
    # le sens des faces dépend de l'orientation du mur
    p = np.cross(V[F[0][1]] - V[F[0][0]], V[F[0][2]] - V[F[0][1]])
    if p @ N < 0:
        F = [f[::-1] for f in F]
        U = [u[::-1] for u in U]
    m.ajoute(V, F, U, 'mur', False)


def eboulis(m, c, r, n, g, t=(.08, .22), mat='mur', tas=.35):
    """Des pierres tombées, plus hautes au milieu."""
    for _ in range(n):
        a, q = g.uniform(0, 6.3), r * math.sqrt(g.random())
        x, z = c[0] + math.cos(a) * q * (c[2] if len(c) > 2 else 1), c[1] + math.sin(a) * q
        s = g.uniform(*t) * (1.25 - .5 * q / r)
        y = float(hauteur(x, z)) + s * .45 + tas * max(0, 1 - q / r) ** 1.5 * g.uniform(.2, 1)
        pierre(m, (x, y, z), (s * g.uniform(.8, 1.3), s * g.uniform(.5, .8), s * g.uniform(.7, 1.1)), g, 2 if s < .24 else 3, .38, .13, mat)


def refuge(m, g):
    """Quatre murs sans toit. Le feu est au milieu ; le pan sud est tombé : on voit le lac."""
    pignon = lambda t: 2.35 + 1.55 * (1 - abs(t - 3.7) / 3.7) - .75 * max(0, math.sin(t * 2.1 + .5)) ** 6 - (1.5 * float(rampe(t, 5.6, 7.4)))
    mur(m, (-3.7, -3.1), (3.7, -3.1), .56, pignon, g, trous=[(4.55, 5.35, 1.15, 2.15)])                                       # nord, une fenêtre
    mur(m, (-3.45, -2.85), (-3.45, 3.1), .56, lambda t: 2.45 - .35 * t * .5 - .8 * float(rampe(t, 3.6, 5.6)) + .25 * math.sin(t * 2.6), g, trous=[(3.0, 3.75, 1.0, 1.95)], pas_de_bout=())     # ouest
    mur(m, (3.45, 3.1), (3.45, -2.85), .56, lambda t: .75 + .55 * float(rampe(t, 1.2, 3.2)) + .75 * float(rampe(t, 4.2, 5.6)) + .22 * math.sin(t * 3.1), g)                                  # est, bas
    mur(m, (-3.7, 3.1), (-1.9, 3.1), .56, lambda t: 1.75 - .95 * float(rampe(t, .2, 1.6)), g)                                 # sud, ce qu'il en reste
    # la porte debout : deux jambages de grandes pierres et leur linteau de bois
    for x in (1.15, 2.72):
        y = -.25
        while y < 2.05:
            h = g.uniform(.15, .23)
            pierre(m, (x + g.uniform(-.03, .03), y + h, 3.1 + g.uniform(-.03, .03)), (g.uniform(.24, .29), h * .99, g.uniform(.26, .30)), g, 3, .13, .05, 'mur', rot([0, 1, 0], g.uniform(-.09, .09)))
            y += 2 * h
    planche(m, (.80, 2.24, 3.02), (3.10, 2.18, 3.02), .27, .24, g, seg=4)
    planche(m, (.86, 2.23, 3.29), (3.02, 2.19, 3.29), .22, .22, g, seg=4)
    for i in range(9):
        pierre(m, (.95 + i * .245, 2.40 + .06 * math.sin(i * 1.7), 3.12), (g.uniform(.11, .15), g.uniform(.07, .12), .22), g, 2, .28, .1, 'mur', rot([0, 1, 0], g.uniform(-.2, .2)))
    eboulis(m, (-.45, 3.55, 1.25), 1.25, 34, g, (.09, .27), tas=.35)
    eboulis(m, (4.1, .9), 1.2, 24, g, (.08, .24), tas=.30)
    eboulis(m, (3.0, -2.4), .7, 12, g, (.08, .2), tas=.25)
    eboulis(m, (-3.0, 2.3), .6, 9, g, (.07, .17), tas=.15)
    # la charpente tombée : une panne contre le pignon, deux chevrons au sol
    planche(m, (2.9, .06, -.6), (.75, 3.30, -3.0), .20, .19, g, haut=(0, 0, 1), seg=4, plie=-.05)
    planche(m, (3.1, .10, -1.5), (1.75, 2.75, -3.0), .15, .13, g, haut=(0, 0, 1), seg=3, casse=.12)
    planche(m, (3.0, .14, -.2), (1.6, .10, -2.5), .14, .12, g, seg=3, casse=.15)
    planche(m, (-3.1, 2.55, -2.9), (-1.7, 2.78, -2.9), .12, .12, g, seg=2, casse=.18)
    # le foyer : un cercle de pierres noircies
    for i in range(11):
        a = i / 11 * 6.283 + g.uniform(-.08, .08)
        pierre(m, (math.cos(a) * .50, .03, math.sin(a) * .50), (g.uniform(.10, .14), g.uniform(.07, .10), g.uniform(.08, .11)), g, 3, .5, .10, 'roche', rot([0, 1, 0], -a + g.uniform(-.3, .3)))
    for i in range(7):                                                             # les bûches du feu
        a = i * .9 + g.uniform(-.2, .2)
        r = np.array([math.cos(a), 0, math.sin(a)])
        planche_ronde(m, r * .36 + [0, .03, 0], r * -.05 + [0, .16 + .02 * i, 0], .045, g)
    # le tronc d'Isaure, celui du joueur
    for (x, z, a, L, R) in ((-1.22, -.92, -.65, 1.5, .235), (1.45, .45, 1.95, 1.15, .20)):
        d = np.array([math.cos(a), 0, math.sin(a)])
        P = [np.array([x, .215, z]) + d * t + np.array([0, .012 * math.sin(t * 5), 0]) for t in np.linspace(-L / 2, L / 2, 7)]
        tube(m, P, [R * (1 + .05 * math.sin(k * 2.3)) for k in range(7)], 14, 'ecorce', g)
    # le bois rangé contre le mur
    for r in range(5):
        for i in range(9 - r):
            x = -3.02 + g.uniform(-.03, .03)
            z = -2.35 + i * .165 + r * .08
            planche_ronde(m, np.array([x, .09 + r * .145, z]), np.array([x + .52 + g.uniform(-.06, .06), .09 + r * .145, z + g.uniform(-.02, .02)]), g.uniform(.062, .08), g)


def planche_ronde(m, a, b, r, g):
    a, b = np.asarray(a, float), np.asarray(b, float)
    tube(m, [a, (a + b) / 2 + g.normal(0, .008, 3), b], [r, r * 1.04, r * .95], 7, 'ecorce', g, uL=.5)


def puits(m, g):
    """Le puits : une margelle de grosses pierres, deux montants, le reste (treuil, seau) est mobile et vit dans objets()."""
    cx, cz = 9.4, 3.4
    for r in range(4):
        n = 13
        for i in range(n):
            a = (i + r * .5) / n * 6.283
            pierre(m, (cx + math.cos(a) * .82, -.02 + r * .205, cz + math.sin(a) * .82), (.155, .108, .195), g, 3 if r > 1 else 2, .16, .06, 'mur', rot([0, 1, 0], -a + g.uniform(-.06, .06)))
    for s in (-1, 1):
        planche(m, (cx + s * 1.02, -.3, cz), (cx + s * 1.0, 2.05, cz), .15, .15, g, haut=(0, 0, 1), seg=3)
        planche(m, (cx + s * 1.0, 1.45, cz), (cx + s * .55, 1.98, cz), .09, .08, g, haut=(0, 0, 1))
    planche(m, (cx - 1.25, 2.08, cz), (cx + 1.25, 2.10, cz), .13, .13, g, seg=3)
    for i, z0 in enumerate((-.62, -.40)):                                          # deux planches restent du petit toit
        planche(m, (cx - 1.2, 1.78 + i * .13, cz + z0), (cx + 1.15 - i * .5, 1.76 + i * .13, cz + z0), .20, .03, g, haut=(0, .9, -.55), seg=3, casse=.1)
    planche(m, (cx - 1.1, 2.10, cz), (cx - 1.1, 1.62, cz - .82), .07, .07, g, haut=(1, 0, 0))
    planche(m, (cx + 1.1, 2.10, cz), (cx + 1.1, 1.62, cz - .82), .07, .07, g, haut=(1, 0, 0))
    eboulis(m, (cx + 1.6, cz + .9), .6, 7, g, (.07, .16), tas=.05)


def maison(m, g):
    """La maison tombée, à l'ouest : un angle, une cheminée debout, un tas."""
    mur(m, (-16.2, -5.4), (-10.6, -5.0), .55, lambda t: 1.1 + 1.2 * float(rampe(t, 2.6, 4.4)) + .2 * math.sin(t * 3), g)
    mur(m, (-10.7, -5.1), (-10.2, -.4), .55, lambda t: 2.1 - 1.7 * float(rampe(t, .8, 4.0)) + .2 * math.sin(t * 2.7), g)
    mur(m, (-13.4, -5.0), (-12.1, -4.9), .95, lambda t: 4.3 - .4 * abs(math.sin(t * 7)), g)
    mur(m, (-16.1, -5.3), (-16.3, -2.2), .5, lambda t: 1.0 - .75 * float(rampe(t, .3, 2.6)), g)
    eboulis(m, (-13.2, -2.2, 1.4), 1.9, 46, g, (.09, .30), tas=.55)
    for i in range(6):
        a = np.array([-15.4 + i * .85, .15 + .1 * i, -1.4 + g.uniform(-.5, .5)])
        planche(m, a, a + [g.uniform(.3, 1.3), g.uniform(.5, 1.6), -g.uniform(1.6, 2.8)], .13, .11, g, seg=3, casse=.15)


PX, PZ0, PZ1 = -3.0, 14.9, 31.2                                                    # le ponton


def ponton(m, g):
    """Le ponton : pieux, longerons, planches de travers. Trois planches manquent au milieu."""
    y = EAU + .52
    for z in np.arange(16.4, PZ1 + .1, 2.4):
        for s in (-1, 1):
            t = g.uniform(-.05, .05)
            P = [(PX + s * .78 + t, EAU - 3.2, z), (PX + s * .78 + t * .4, EAU + .1, z), (PX + s * .78, y + g.uniform(.05, .75) * (g.random() < .55) - .02, z + g.uniform(-.03, .03))]
            tube(m, P, [.10, .095, .085], 8, 'ecorce', g, uL=.5)
        planche(m, (PX - .86, y - .13, z), (PX + .86, y - .13, z), .12, .12, g)
    for s in (-.55, .55):
        planche(m, (PX + s, y - .06, PZ0 - .3), (PX + s, y - .06, PZ1), .10, .09, g, seg=8, plie=.03)
    z = PZ0
    n = 0
    while z < PZ1:
        l = g.uniform(.155, .215)
        if not (22.7 < z < 24.35) and not g.random() < .035:
            a = g.uniform(-.035, .035)
            dx, dy = g.uniform(-.06, .06), g.uniform(-.012, .012)
            L = .88 + g.uniform(-.05, .09)
            planche(m, (PX - L + dx, y + dy, z - a), (PX + L + dx, y + dy + g.uniform(-.02, .02), z + a), l * .93, .042, g, seg=2 if g.random() < .4 else 1, plie=g.uniform(-.01, .02), casse=.08 if g.random() < .12 else 0)
        z += l + .012
        n += 1
    # la potence de la cloche, au bout
    c = (PX - .72, PZ1 - .9)
    planche(m, (c[0], EAU - 2, c[1]), (c[0] + .05, EAU + 3.75, c[1]), .17, .17, g, haut=(0, 0, 1), seg=4)
    planche(m, (c[0] - .25, EAU + 3.55, c[1]), (c[0] + 1.35, EAU + 3.62, c[1]), .13, .14, g, seg=3)
    planche(m, (c[0] + .04, EAU + 2.75, c[1]), (c[0] + .82, EAU + 3.55, c[1]), .10, .10, g, haut=(0, 0, 1))
    planche(m, (c[0] - .1, EAU + 2.2, c[1]), (c[0] - .1, EAU + .5, c[1] - .9), .09, .09, g, haut=(1, 0, 0))


def barque(m, g, c=(-9.4, 13.1), a=.5):
    """La vieille barque retournée sur la rive, une planche ouverte."""
    R = rot([0, 1, 0], a) @ rot([0, 0, 1], .10)
    L, l, h = 3.6, .74, .52
    y0 = float(hauteur(*c)) + .06
    n, k = 13, 7
    V, F, U = [], [], []
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        w = l * (1 - abs(t) ** 2.6) ** .8 + .02
        q = h * (1 - .10 * (1 - t * t))
        for j in range(k):
            b = (j / (k - 1) - .5) * math.pi
            p = np.array([t * L / 2, q * abs(math.cos(b)) ** .62 * (1 - .22 * abs(t) ** 3), w * math.copysign(abs(math.sin(b)) ** .8, b)])
            p[1] += .006 * ((j * 7 + i) % 3)
            V.append(R @ p + [c[0], y0, c[1]])
    for i in range(n - 1):
        for j in range(k - 1):
            if (i, j) in ((8, 4), (8, 5), (7, 4)):
                continue
            q = [i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1]
            F.append(q[::-1])
            U.append([((q_ // k) * L / (n - 1), (q_ % k) * .32 * .5) for q_ in q[::-1]])
    p = np.cross(np.subtract(V[F[40][1]], V[F[40][0]]), np.subtract(V[F[40][2]], V[F[40][1]]))
    if p[1] < 0:
        F = [f[::-1] for f in F]
        U = [u[::-1] for u in U]
    m.ajoute(V, F, U, 'bois', False)
    m.ajoute(V, [f[::-1] for f in F], [u[::-1] for u in U], 'bois', False)
    q = lambda *p: R @ np.array(p) + [c[0], y0, c[1]]
    planche(m, q(-1.72, h * .80, 0), q(1.72, h * .80, 0), .07, .10, g, seg=6, plie=-.14)


def rochers(m, g):
    L = [(6.9, 15.9, .8), (7.9, 16.6, .5), (-7.4, 16.4, .6), (12.8, 14.2, 1.1), (14.2, 12.8, .7), (-14.2, 15.0, .9), (-15.6, 14.4, .55), (2.2, 17.2, .45), (-6.1, 9.6, .5), (6.2, 8.4, .42), (13.4, -.6, .9), (12.2, -2.2, .6),
         (-7.4, -7.4, .9), (4.2, -8.8, .8), (17.6, 5.4, 1.3), (-19.2, 9.8, 1.2), (.8, 20.8, .75), (11.2, 19.4, .8), (-10.6, 20.2, .7), (7.9, 8.9, .25), (8.4, 9.3, .18), (-5.6, 10.1, .2)]
    for x, z, s in L:
        y = float(hauteur(x, z))
        pierre(m, (x, max(y, EAU - .35 if s > .6 else y) + s * .18, z), (s * g.uniform(.85, 1.2), s * g.uniform(.55, .8), s * g.uniform(.75, 1.1)), g, 6 if s > .6 else 4, .42, .17, 'roche')
        for _ in range(3):
            a = g.uniform(0, 6.3)
            q = s * g.uniform(1.0, 1.5)
            X, Z = x + math.cos(a) * q, z + math.sin(a) * q
            t = s * g.uniform(.12, .3)
            pierre(m, (X, float(hauteur(X, Z)) + t * .2, Z), (t, t * .7, t * .9), g, 2, .45, .12, 'roche')
    # les galets de la rive
    for _ in range(150):
        x = g.uniform(-16, 15)
        z = float(rive(x)) + g.normal(-.3, .75)
        t = g.uniform(.05, .15)
        if abs(x - PX) < 1.2:
            continue
        pierre(m, (x, float(hauteur(x, z)) + t * .15, z), (t * 1.2, t * .55, t), g, 2, .6, .08, 'roche')


def cloture(m, g):
    """Des piquets de travers le long du chemin du pont ; il manque la moitié des lisses."""
    P = [(-5.6, 6.6), (-7.6, 5.6), (-9.7, 4.4), (-11.8, 3.6), (-14.0, 3.2), (-16.4, 3.3), (-18.8, 3.8)]
    H = []
    for x, z in P:
        y = float(hauteur(x, z))
        d = g.uniform(-.14, .14, 2)
        planche_ronde(m, (x, y - .3, z), (x + d[0], y + 1.02, z + d[1]), .055, g)
        H.append(np.array([x + d[0] * .8, y + .82, z + d[1] * .8]))
    for i, (a, b) in enumerate(zip(H[:-1], H[1:])):
        if i in (0, 1, 3, 5):
            planche(m, a, b, .09, .035, g, haut=(1, 0, 0), seg=2, plie=.03)
        if i in (1, 2, 4):
            planche(m, a - [0, .38, 0], (b - [0, .38, 0]) if i != 2 else [b[0], b[1] - .78, b[2]], .09, .035, g, haut=(1, 0, 0), seg=2, casse=.1)


# ------------------------------------------------------------------ arbres
def arbre(m, g, x, z, haut, tronc, ouvert=.75, niveaux=5, penche=(0, 0), tombe=0., rameaux=None, cases=(), taille=1.0, nu=0.):
    """Un vieil arbre : chaque branche ondule, s'affine et se partage ; tombe > 0 : les bouts retombent (saule)."""
    y = float(hauteur(x, z)) - .25
    bouts = []

    def pousse(p, d, L, r, n):
        k = max(3, int(L / .35) + 2) if n > 1 else 3
        P, R = [p], [r]
        q = p.copy()
        for i in range(1, k):
            d = d + g.normal(0, .13, 3) * (1.1 if n < niveaux else .6) + np.array([0, .05 - tombe * (niveaux - n) * .05, 0])
            d /= np.linalg.norm(d)
            q = q + d * L / (k - 1)
            P.append(q.copy())
            R.append(r * (1 - .42 * i / (k - 1)))
        cotes = 11 if n == niveaux else 7 if n == niveaux - 1 else 5 if n > 1 else 3
        tube(m, P, R, cotes, 'ecorce', g, uL=1., bouts=False)
        if n <= 2:
            bouts.extend([(P[i], d.copy(), n) for i in range(1, k)])
        if n == 1:
            return
        nb = 3 if n == niveaux else 2 + (g.random() < .55)
        t0 = g.uniform(0, 6.3)
        for i in range(nb):
            a = t0 + i * 6.283 / nb + g.uniform(-.4, .4)
            s = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])
            s /= np.linalg.norm(s)
            c = np.cross(d, s)
            e = d * math.cos(ouvert * g.uniform(.6, 1.1)) + (s * math.cos(a) + c * math.sin(a)) * math.sin(ouvert * g.uniform(.6, 1.1))
            e /= np.linalg.norm(e)
            j = len(P) - 1 if i < 2 else max(1, len(P) - 2)
            pousse(P[j].copy(), e, L * g.uniform(.62, .84), R[j] * (.80 if i == 0 else .62), n - 1)
    d0 = np.array([penche[0], 1, penche[1]], float)
    pousse(np.array([x, y, z], float), d0 / np.linalg.norm(d0), haut * .32, tronc, niveaux)
    for i in range(5):                                                             # les racines
        a = i * 1.257 + g.uniform(-.3, .3)
        e = np.array([math.cos(a), 0, math.sin(a)])
        q = np.array([x, y + .42, z]) + e * tronc * .6
        P = [q, q + e * tronc * 1.2 + [0, -.18, 0], q + e * tronc * 2.6 + [0, -.42, 0]]
        tube(m, P, [tronc * .48, tronc * .30, tronc * .08], 6, 'ecorce', g, bouts=False)
    if rameaux is not None:
        for p, d, n in bouts:
            if g.random() < nu:
                continue
            for _ in range(2 if tombe else 1):
                a = g.uniform(0, 6.3)
                dr = np.array([math.cos(a), 0, math.sin(a)])
                c = cases[g.integers(len(cases))]
                s = taille * g.uniform(.7, 1.25)
                if tombe:
                    carte(rameaux, p + dr * .05, dr * s * .62, np.array([dr[2] * .12, -1, -dr[0] * .12]) * -s * 1.5 * -1, (c[0], c[1], c[2], c[3]))
                else:
                    h = d * .8 + g.normal(0, .5, 3)
                    h /= np.linalg.norm(h)
                    carte(rameaux, p, dr * s, h * s, c)


CASES = json.load(open(os.path.join(ICI, 'matieres', 'plantes.json'))) if os.path.exists(os.path.join(ICI, 'matieres', 'plantes.json')) else {}


def case(nom, defaut=(0, 0, .25, .25)):
    L = [v for k, v in CASES.items() if k.startswith(nom)]
    return [(v['x'], v['y'], v['w'], v['h']) for v in L] or [defaut]


def lierre(p, g):
    """Le lierre des murs : des plaques contre la pierre et des grappes qui retombent de la crête."""
    plaque, grappe = case('lierre_grimpant', None) if CASES else [(0, 0, .25, .25)], case('lierre')
    for (x, y, z, nx, nz, s) in [(-2.9, 1.9, -2.78, 0, 1, 1.5), (-2.2, 2.5, -2.78, 0, 1, 1.3), (-3.12, 1.6, -1.9, 1, 0, 1.4), (-3.12, 1.9, -.9, 1, 0, 1.1), (-1.4, 2.95, -2.78, 0, 1, 1.0), (-2.6, 1.0, -2.79, 0, 1, 1.1),
                                 (-3.75, 1.5, 1.0, -1, 0, 1.6), (-3.78, 1.1, -.6, -1, 0, 1.5), (2.4, 1.6, -2.78, 0, 1, .9), (-2.7, .9, 3.42, 0, 1, 1.0), (-13.0, 2.6, -4.35, 0, 1, 1.6), (-12.6, 1.4, -4.35, 0, 1, 1.4)]:
        d = np.array([nz, 0, -nx], float)
        for _ in range(3):
            q = np.array([x, y, z]) + d * g.uniform(-.35, .35) * s + np.array([nx, 0, nz]) * g.uniform(.02, .09) + [0, g.uniform(-.3, .3) * s, 0]
            a = g.uniform(-.5, .5)
            t = s * g.uniform(.55, .85)
            u = d * math.cos(a) + np.array([0, math.sin(a), 0])
            v = -d * math.sin(a) + np.array([0, math.cos(a), 0])
            pen = np.array([nx, 0, nz]) * g.uniform(.0, .10)
            c = (plaque or grappe)[0]
            carte(p, q - v * t / 2, u * t, v * t + pen, c)


def construire():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    noms = ('sol', 'mur', 'bois', 'roche', 'ecorce', 'plantes')
    mats = {n: bpy.data.materials.new(n) for n in noms}
    s, V = sol()
    os_ = objet(s, 'sol', mats)
    ca = os_.data.color_attributes.new('couches', 'FLOAT_COLOR', 'POINT')
    C = couches(V)
    ca.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
    g = np.random.default_rng(7)
    d = M()
    d.P = M()
    for f in (refuge, puits, maison, ponton, barque, rochers, cloture):
        f(d, g)
    print('décor', len(d.F), 'faces')
    objet(d, 'decor', mats)
    objet(d.P, 'pierres', mats)
    print('pierres', len(d.P.F))
    a, r = M(), M()
    saule, sapin = case('saule'), case('sapin')
    arbre(a, g, 7.6, 11.4, 9.5, .46, .62, 6, (-.22, .25), 1.0, r, saule, 1.0)               # le grand saule, au bord de l'eau
    arbre(a, g, -6.6, -5.4, 8.0, .34, .68, 5, (.12, .1), .15, r, saule, .8, .35)
    arbre(a, g, 12.6, -4.6, 9.0, .36, .66, 5, (-.1, .1), .15, r, saule, .8, .30)
    arbre(a, g, -17.6, 10.8, 7.5, .33, .7, 5, (.15, .05), .3, r, saule, .8, .25)
    arbre(a, g, -7.9, 2.2, 5.6, .24, .8, 5, (-.2, .1), 0., None)                             # un arbre mort près de la maison tombée
    print('arbres', len(a.F), 'rameaux', len(r.F))
    objet(a, 'arbres', mats)
    lierre(r, g)
    objet(r, 'rameaux', mats)
    for n in ('sol', 'decor', 'pierres', 'arbres', 'rameaux'):
        o = bpy.data.objects[n]
        o.data.calc_loop_triangles()
        print(n, len(o.data.loop_triangles), 'triangles', len(o.data.vertices), 'sommets')


# ------------------------------------------------------------------ ce que le jeu doit savoir
def segments():
    """Les murs et objets que l'on ne traverse pas : segments (x1,z1,x2,z2,épaisseur) et ronds (x,z,r)."""
    S = [(-3.7, -3.1, 3.7, -3.1, .3), (-3.45, -3.1, -3.45, 3.1, .3), (3.45, -2.9, 3.45, 3.1, .3), (-3.7, 3.1, .95, 3.2, .5), (2.75, 3.1, 3.7, 3.1, .3),
         (-1.75, -.52, -.75, -1.32, .24), (2.8, -.6, 1.6, -2.7, .15), (-3.0, -2.5, -2.6, -.9, .1),
         (-16.2, -5.4, -10.6, -5.0, .3), (-10.7, -5.1, -10.2, -.6, .3), (-16.1, -5.3, -16.3, -2.4, .3), (-11.0, 12.2, -7.8, 14.0, .6),
         (-5.6, 6.6, -9.7, 4.4, .05), (-11.8, 3.6, -14.0, 3.2, .05), (-16.4, 3.3, -18.8, 3.8, .05)]
    R = [(0, 0, .72), (9.4, 3.4, 1.15), (7.6, 11.4, .62), (-6.6, -5.4, .5), (12.6, -4.6, .5), (-17.6, 10.8, .5), (-7.9, 2.2, .35), (-13.2, -2.2, 1.7), (4.1, .9, .7), (1.45, .45, .4),
         (6.9, 15.9, .8), (-7.4, 16.4, .6), (12.8, 14.2, 1.1), (14.2, 12.8, .7), (-14.2, 15, .9), (-6.1, 9.6, .5), (6.2, 8.4, .4), (13.4, -.6, .9), (17.6, 5.4, 1.3), (-19.2, 9.8, 1.2), (-7.4, -7.4, .9), (4.2, -8.8, .8)]
    return S, R


def donnees():
    n = 129
    xs, zs = np.linspace(X0, X1, n), np.linspace(Z0, Z1, n)
    X, Z = np.meshgrid(xs, zs)
    Y = hauteur(X, Z)
    lo, hi = float(Y.min()), float(Y.max())
    q = np.round((Y - lo) / (hi - lo) * 65535).astype('<u2')
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    C = (couches(V) * 255).astype(np.uint8)
    S, R = segments()
    os.makedirs(DONNEES, exist_ok=True)
    json.dump(dict(eau=EAU, x0=X0, x1=X1, z0=Z0, z1=Z1, n=n, bas=lo, haut=hi, sol=base64.b64encode(q.tobytes()).decode(), couches=base64.b64encode(C.tobytes()).decode(),
                   segments=S, ronds=R, ponton=dict(x=PX, z0=PZ0, z1=PZ1, y=EAU + .545, trou=[22.7, 24.35]), rive=[round(float(rive(x)), 2) for x in np.linspace(X0, X1, 65)],
                   pas=[list(p) for p in PAS]), open(os.path.join(DONNEES, 'lieu.json'), 'w'), separators=(',', ':'))


if __name__ == '__main__':
    import bpy
    os.makedirs(TRAVAIL, exist_ok=True)
    donnees()
    construire()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TRAVAIL, 'lieu.blend'))
