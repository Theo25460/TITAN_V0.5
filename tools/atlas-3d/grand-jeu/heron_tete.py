"""La tête du Grand Héron pour le jeu, vue de près : crâne, paupières, bec en deux parties, et leur peinture.

Repère de la tête : le bec vers -Y, le dessus vers +Z, mètres d'un vrai héron. Aucune image importée : tout est dessiné ici.
"""
import math

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

TAU = math.tau
OEIL = np.array([.0121, -.0135, .0052])
R_OEIL = .0050
AX_OEIL = np.array([.925, -.33, .19]) / np.linalg.norm([.925, -.33, .19])
SEG = 24                                                                       # tour du crâne
# places à l'intérieur de la case « tête » de la texture : (v0, v1), v de l'avant vers l'arrière
C_CRANE, C_HAUT, C_BAS, C_PAUP = (0, .56), (.575, .80), (.81, .94), (.95, 1.)
#          y       demi-largeur  dessus   dessous   axe
AVANT = np.array([
    (-.0330, .0068, .0060, .0064, -.0036),
    (-.0290, .0094, .0082, .0086, -.0026),
    (-.0245, .0117, .0104, .0107, -.0014),
    (-.0200, .0136, .0123, .0123, -.0004),
    (-.0155, .0150, .0138, .0135, .0002),
    (-.0110, .0159, .0147, .0142, .0005),
    (-.0060, .0164, .0151, .0147, .0005),
    (.0000, .0165, .0151, .0150, .0000),
    (.0070, .0163, .0148, .0151, -.0012),
])


def lisse(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def crane(Cl):
    """Cl : la courbe du cou dans le repère de la tête, du corps vers la tête. Rend une grille (rangs, SEG + 1, 3) et la place de chaque rang sur le cou (négatif : la tête seule)."""
    a = np.arange(SEG + 1) / SEG * TAU
    G, s = [], []
    for y, w, t, b, z in AVANT:
        h = np.where(np.sin(a) > 0, t, b)
        G.append(np.stack([np.cos(a) * w, np.full(len(a), y), z + np.sin(a) * h], 1))
        s.append(-1.)
    m = len(Cl) - 1
    at = lambda q: np.array([np.interp(q, np.arange(m + 1), Cl[:, i]) for i in range(3)])
    # la nuque : les rangs tournent avec le cou, et les dernières plumes le recouvrent
    A = np.array([0, AVANT[-1, 0], AVANT[-1, 4]])
    B = at(m - .15)
    dA, dB = np.array([0, 1., 0]), at(m - 1.4) - at(m - .4)
    dB /= np.linalg.norm(dB)
    for q, r in ((.34, .0163), (.68, .0166)):
        h = (1 - q) ** 2 * A + 2 * q * (1 - q) * (A + dA * .008) + q * q * B
        d = dA * (1 - q) + dB * q
        d /= np.linalg.norm(d)
        n = np.array([0, -d[2], d[1]])
        G.append(h + np.cos(a)[:, None] * [r, 0, 0] + np.sin(a)[:, None] * n * r)
        s.append(-1.)
    for q, r in ((.15, .0169), (.75, .0171), (1.60, .0170), (2.40, .0162), (2.44, .0130)):
        h, d = at(m - q), at(m - q - .5) - at(m - q + .15)
        d /= np.linalg.norm(d)
        n = np.array([0, -d[2], d[1]])
        G.append(h + np.cos(a)[:, None] * [r, 0, 0] + np.sin(a)[:, None] * n * r)
        s.append(m - q)
    G = np.array(G)
    # sourcil, orbite, joue, lores
    for sg in (-1, 1):
        E = OEIL * [sg, 1, 1]
        P = G - E
        n = AX_OEIL * [sg, 1, 1]
        cote = (G[..., 0] * sg > .003)
        d = np.linalg.norm(P - (P @ n)[..., None] * n, axis=2)
        G += (-.0026 * np.exp(-(d / .0056) ** 2) * cote)[..., None] * n
        Q = P - [0, .0015, 0] - np.stack([0 * P[..., 1], 0 * P[..., 1], .0070 - .16 * np.clip(P[..., 1], -.012, .014)], -1)
        G += (.0030 * np.exp(-(Q[..., 1] / .0085) ** 2 - (Q[..., 2] / .0026) ** 2) * cote)[..., None] * (n + [0, 0, .15])
        Q = P - [0, .008, -.0100]
        G += (.0007 * np.exp(-(Q[..., 1] / .010) ** 2 - (Q[..., 2] / .005) ** 2) * cote)[..., None] * n
        Q = P - [0, -.0105, -.0025]
        G += (-.0013 * np.exp(-(Q[..., 1] / .0050) ** 2 - (Q[..., 2] / .0030) ** 2) * cote)[..., None] * n
    return G, np.array(s)


# le bec : y, demi-largeur, hauteur, ligne de coupe
Y_BEC = np.array([-.0225, -.0265, -.0310, -.0370, -.0460, -.0580, -.0740, -.0930, -.1140, -.1340, -.1510, -.1640, -.1725])
L_BEC = np.array([.0096, .0098, .0091, .0082, .0073, .0065, .0057, .0049, .0041, .0033, .0024, .0015, .0004])
H_BEC = np.array([.0072, .0078, .0076, .0072, .0067, .0061, .0054, .0047, .0040, .0032, .0024, .0015, .0004])
Z_BEC = np.array([-.0052, -.0050, -.0049, -.0051, -.0056, -.0063, -.0072, -.0083, -.0095, -.0106, -.0115, -.0121, -.0124])


def bec(haut):
    """Une moitié du bec : la pièce du haut a une arête et un sillon vers la narine, celle du bas est plus mince."""
    n = 10 if haut else 8
    k = slice(None) if haut else slice(1, None)
    a = np.linspace(0, TAU, n + 1)
    G = []
    for y, l, h, z in zip(Y_BEC[k], L_BEC[k], H_BEC[k], Z_BEC[k]):
        c, s = np.cos(a), np.sin(a)
        if haut:
            x = np.sign(c) * np.abs(c) ** .85 * l
            v = np.where(s > 0, np.abs(s) ** 1.12 * h, s * h * .10)
            r = float(np.interp(-y, [.03, .036, .09, .12], [0, 1, .8, 0]))
            x = x * (1 - .16 * r * np.exp(-((v / h - .52) / .20) ** 2))
        else:
            x = c * l * .90
            v = np.where(s < 0, s * h * .62, s * h * .06) - .0004
        G.append(np.stack([x, np.full(len(a), y if haut else y + .0008), z + v], 1))
    return np.array(G)


def paupieres(sg, ferme=0.):
    """Quatre rangs autour de l'œil : le bord humide, le bourrelet, le pli, puis la peau du crâne. La paupière du haut pèse : il est triste."""
    n = AX_OEIL * [sg, 1, 1]
    ar = np.array([0, 1., 0]) - n * n[1]
    ar /= np.linalg.norm(ar)                                                   # vers l'arrière
    ha = np.cross(ar, n) * sg
    ha *= np.sign(ha[2])
    ph = np.arange(21) / 20 * TAU
    c, s = np.cos(ph), np.sin(ph)
    # ouverture, en degrés depuis le centre de l'œil : plus basse derrière que devant
    y0 = .30 - .20 * c                                                         # la paupière du haut est une ligne qui pèse et tombe derrière
    ligne = np.degrees(np.arcsin(np.clip(y0 / np.maximum(s, .05), -1, 1)))
    bas = 30 + 3 * c
    o = np.where(s > 0, -np.log(np.exp(-ligne / 7) + np.exp(-62 / 7)) * 7, bas * s ** 2 + 60 * c ** 2)
    if ferme:                                                                  # chez les oiseaux, c'est surtout la paupière du bas qui monte
        lig = np.where(s > 0, 12 * s + 3, -(12 * s) * -1 * 0 + 3)
        o = np.where(s > 0, o * (1 - ferme) + lig * ferme, o * (1 - ferme) + ferme * (-9 * np.abs(s) + 3))
        o = np.where(np.abs(c) > .8, o * 1.0, o)
    G = []
    for dt, r in ((0, .00540), (9, .00585), (26, .00590), (50, .00600)):
        t = np.radians(np.maximum(o, -30) + dt * np.where(s > 0, 1.15, .95))
        if dt == 50:
            t = np.radians(np.full(len(ph), 100.))
            r = .0082
        G.append(OEIL * [sg, 1, 1] + r * (np.cos(t)[:, None] * n + np.sin(t)[:, None] * (c[:, None] * ar + s[:, None] * ha)))
    return np.array(G)


def faces(n, m):
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m), indexing='ij')
    i, j = i.ravel(), j.ravel()
    a, b, c, d = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
    return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])


def rangs(G):
    """La place de chaque rang entre 0 et 1, à la vraie longueur : la peinture ne s'étire pas."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]
    return d / d[-1]


def pieces(Cl):
    """[(nom, grille, UV dans la case, forme « yeux fermés » ou None, rang sur le cou)]"""
    R = []

    def uv(G, c):
        q = rangs(G)
        u = np.linspace(0, 1, G.shape[1])
        return np.stack(np.broadcast_arrays(u[None], (c[0] + (c[1] - c[0]) * q)[:, None]), -1)
    G, s = crane(Cl)
    R.append(('crane', G, uv(G, C_CRANE), None, s))
    for nom, h, c in (('haut', True, C_HAUT), ('bas', False, C_BAS)):
        G = bec(h)
        R.append((nom, G, uv(G, c), None, None))
    for sg in (-1, 1):
        G = paupieres(sg)
        R.append(('paupiere', G, uv(G, C_PAUP), paupieres(sg, 1.) - G, None))
    return R


# ------------------------------------------------------------------ peinture
def plumage(h, w, L, l, graine, seul=None):
    """Des petites plumes qui se couvrent, de l'arrière vers l'avant. Rend (clair, relief) autour de 1."""
    from PIL import Image, ImageDraw
    r = np.random.default_rng(graine)
    g = 2
    A, B = Image.new('F', (w * g, h * g), .55), Image.new('F', (w * g, h * g), 0.)
    da, db = ImageDraw.Draw(A), ImageDraw.Draw(B)
    ny, nx = int(h / (L * .30)), int(w / (l * .62))
    for i in range(ny, -3, -1):
        for j in range(-1, nx + 1):
            x, y = (j + .5 * (i % 2) + r.normal(0, .16)) * w / nx * g, (i + r.normal(0, .2)) * h / ny * g
            lo, la = L * g * r.uniform(.8, 1.2), l * g * r.uniform(.40, .55)
            pen = r.normal(0, .10)
            t = np.linspace(0, 1, 8)
            f = np.sin(np.pi * np.minimum(1, t * .92 + .05) ** .85) ** .8
            ton = r.uniform(.80, 1.14)
            for e, k, z in ((1., .80, .45), (.86, .92, .68), (.68, 1., .84), (.42, 1.07, 1.)):
                X = np.r_[x + pen * lo * t - la * f * e, (x + pen * lo * t + la * f * e)[::-1]]
                Y = np.r_[y + lo * t * (.90 + .10 * e), (y + lo * t * (.90 + .10 * e))[::-1]]
                p = list(zip(X.tolist(), Y.tolist()))
                da.polygon(p, fill=float(ton * k)); db.polygon(p, fill=float(z))
            for q in range(int(12 + L * .22)):                                 # les barbes
                u = r.uniform(.2, .95)
                sg = r.choice([-1, 1])
                x0, y0 = x + pen * lo * u * .7, y + lo * u * .62
                da.line([(x0, y0), (x0 + sg * la * r.uniform(.6, 1.25), y0 + lo * r.uniform(.16, .34))], fill=float(ton * r.uniform(.66, 1.26)), width=1)
                db.line([(x0, y0), (x0 + sg * la * r.uniform(.6, 1.25), y0 + lo * .25)], fill=float(r.uniform(.4, .9)), width=1)
            da.line([(x, y), (x + pen * lo * .8, y + lo * .8)], fill=float(ton * 1.22), width=2)
    f = lambda I: np.asarray(I, float).reshape(h, g, w, g).mean((1, 3))
    return f(A), f(B)


def etale(A, h, w):
    """Une grille (rangs, colonnes) étalée à la taille de la case, à sa vraie longueur."""
    q = rangs(A)
    y = np.interp((np.arange(h) + .5) / h, q, np.arange(len(q)))
    x = (np.arange(w) + .5) / w * (A.shape[1] - 1)
    Y, X = np.meshgrid(y, x, indexing='ij')
    return np.stack([map_coordinates(A[..., i], [Y, X], order=1) for i in range(3)], -1)


def peindre(Cl, H, W, relief):
    """La case entière : (couleur linéaire, relief, rugosité), v = 0 en bas."""
    c, n, r = np.zeros((H, W, 3)) + .04, np.zeros((H, W, 3)) + (.5, .5, 1), np.full((H, W), .6)
    br = np.random.default_rng(4)
    bruit = lambda h, w, s: (lambda b: b / b.std())(gaussian_filter(br.normal(0, 1, (h, w)), s))
    P = {p[0]: p for p in pieces(Cl)}

    def case(k):
        return slice(int(round(H * (1 - k[1]))), int(round(H * (1 - k[0]))))
    # crâne
    s = case(C_CRANE)
    h = s.stop - s.start
    X = etale(P['crane'][1], h, W)
    pl, re_ = plumage(h, W, h * .125, W * .034, 7)
    th = np.linspace(0, TAU, W)[None]
    si = np.sin(th) + .05 * bruit(h, W, (14, 5))
    y = X[..., 1] + .0011 * bruit(h, W, (6, 8))
    gris = .27 + .10 * np.clip(-si, 0, 1) + .04 * np.clip(si - .8, 0, 1) / .2
    noir = lisse(.36, .50, si) * lisse(.99, .90, si) * lisse(-.0190, -.0120, y)
    noir = noir * lisse(.97, .66, (np.arange(h) + .5)[:, None] / h + .05 * bruit(h, W, (12, 5)))      # la bande s'éteint dans la nuque
    gris = gris * (1 - noir) + .030 * noir
    d = np.minimum(*[np.linalg.norm(X - OEIL * [sg, 1, 1] - AX_OEIL * [sg, 1, 1] * .003, axis=2) for sg in (-1, 1)])
    # peau nue : du bec à l'œil, et autour de l'œil
    lore = lisse(-.0165, -.0205, y) * lisse(.0056, .0036, np.abs(X[..., 2] - .0010)) * lisse(-.0335, -.0310, X[..., 1])
    nu = np.clip(np.maximum(lore, lisse(.0092, .0074, d + .0006 * bruit(h, W, 5))), 0, 1)
    base = lisse(-.0262, -.0285, y)
    nu = np.maximum(nu, base * .9)
    peau = .085 * (1 + .18 * bruit(h, W, 1.6)) * (1 - .55 * lisse(.0072, .0050, d))
    ride = np.abs(np.sin(d * 5200 + .8 * bruit(h, W, 9)))
    peau = peau * (.72 + .28 * ride)
    g = gris * pl * (1 - nu) + peau * nu
    gap = np.exp(-((X[..., 2] + .0052) / .0007) ** 2) * lisse(-.0100, -.0170, X[..., 1])   # la commissure remonte sous l'œil
    g *= 1 - .85 * gap
    g *= 1 - .35 * lisse(.45, 1.0, -np.sin(th)) * lisse(.02, -.01, X[..., 1])                # l'ombre sous la gorge
    c[s] = (g[..., None] * [.97, 1.0, 1.02])[::-1]
    hh = re_ * (1 - nu) * 1.5 + nu * (ride * .30 + .10 * bruit(h, W, 1.2)) - 1.6 * gap
    n[s] = relief(gaussian_filter(hh, 1.0)[::-1], 1.2)
    r[s] = (.62 * (1 - nu) + .36 * nu)[::-1]
    # bec
    for nom, k in (('haut', C_HAUT), ('bas', C_BAS)):
        s = case(k)
        h = s.stop - s.start
        X = etale(P[nom][1], h, W)
        q = np.clip((-.0225 - X[..., 1]) / .150, 0, 1)
        f = bruit(h, W, (26, 2.2))
        g = (.110 - .045 * q) * (1 + .13 * f + .10 * bruit(h, W, (10, 14)))
        raies = np.zeros((h, W))
        for _ in range(26):                                                    # l'usure : de fines griffures en long
            x0, y0, l_ = br.integers(0, W), br.integers(0, h), br.integers(h // 12, h // 3)
            xs = (x0 + np.arange(l_) * br.normal(0, .10)).astype(int) % W
            ys = np.minimum(y0 + np.arange(l_), h - 1)
            raies[ys, xs] += br.uniform(.4, 1)
        raies = gaussian_filter(raies, .7)
        g = g * (1 + .55 * raies)
        ec = lisse(.80, 1.0, q) * .5 + lisse(.10, .0, q) * .25
        g = g * (1 + ec)
        H_ = .25 * f - 1.2 * raies
        if nom == 'haut':
            z = X[..., 2] - np.interp(-X[..., 1], -Y_BEC, Z_BEC)
            hb = np.interp(-X[..., 1], -Y_BEC, H_BEC)
            nar = np.exp(-(((z / hb - .50) / .13) ** 2)) * lisse(-.0345, -.0375, X[..., 1]) * lisse(-.0500, -.0450, X[..., 1])
            sil = np.exp(-(((z / hb - .50) / .10) ** 2)) * lisse(-.036, -.042, X[..., 1]) * lisse(-.120, -.080, X[..., 1])
            g *= (1 - .92 * nar) * (1 - .45 * sil) * (1 - .55 * lisse(.12, .0, np.abs(z / hb)))
            H_ = H_ - 5 * nar - 1.6 * sil
        else:
            g *= .92
        c[s] = (g[..., None] * [1.03, 1.0, .93])[::-1]
        n[s] = relief(gaussian_filter(H_, .7)[::-1], 1.0)
        r[s] = np.clip(.36 + .08 * f + .2 * raies, .2, .8)[::-1]
    # paupières : le bord est humide et presque noir, la peau se plisse
    s = case(C_PAUP)
    h = s.stop - s.start
    q = np.linspace(0, 1, h)[:, None]
    g = (.022 + .085 * lisse(.05, .32, q)) * (1 + .20 * bruit(h, W, (1.5, 6))) * (1 - .45 * np.exp(-((q - .62) / .07) ** 2))
    c[s] = (g[..., None] * [1.0, .99, .98])[::-1]
    r[s] = (.22 + .3 * q + 0 * g)[::-1]
    return np.clip(c, .004, 1), n, r


def peindre_cou(H, W, gorge, relief):
    """Le cou, de la même main que la tête : v = 0 contre le corps. gorge : l'angle de la gorge."""
    br = np.random.default_rng(12)
    bruit = lambda s_: (lambda b: b / b.std())(gaussian_filter(br.normal(0, 1, (H, W)), s_))
    pl, re_ = plumage(H, W, 104, 22, 21)
    t = 1 - (np.arange(H) + .5)[:, None] / H                                   # 1 à la tête
    pl, re_ = pl[::-1], re_[::-1]                                              # dessinées de l'arrière vers l'avant : la tête est en haut de la case
    pl, re_ = pl[::-1], re_[::-1]
    a = np.linspace(0, TAU, W)[None] - gorge
    dv = np.cos(a)
    g = .20 + .09 * np.clip(dv, 0, 1) + .03 * bruit((40, 16))
    g = g * (.42 + .58 * lisse(.03, .30, t + .03 * bruit((14, 9))))            # vers le corps, la couleur du dos
    ang = np.abs((a + math.pi) % TAU - math.pi)
    st = np.exp(-((ang - .42 - .05 * bruit((30, 9))) / .13) ** 2) * lisse(.93, .86, t) * lisse(.10, .2, t)
    st *= lisse(-.35, .15, np.sin(t * 118 + 3 * np.sin(t * 23)) + .35 * bruit((9, 5)))
    g = g * (1 - .84 * st)
    mou = bruit((60, 22))                                                      # mouillé par mèches : là, les plumes collent et s'assombrissent
    g = g * (1 - .34 * lisse(.2, 1.4, mou))
    nu = lisse(1.75, 2.1, bruit((34, 15)))
    g = (g * pl) * (1 - .75 * nu)
    c = np.clip(g[..., None] * [.97, 1.0, 1.02], .006, 1)
    n = relief(gaussian_filter(re_ * (1 - .7 * nu), 1.3), 1.5)
    return c, n, .64 - .22 * lisse(.2, 1.4, mou)
