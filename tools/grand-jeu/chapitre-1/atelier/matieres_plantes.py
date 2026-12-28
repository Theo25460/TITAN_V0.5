"""Planche de plantes : chaque plante est modelée (rubans, tiges, limbes, aiguilles) puis rendue de face, une case à la fois.
Repère : x à droite, z en haut, y vers le fond (l'oeil regarde depuis -y). Pied en z=0, centre en x=0 ; les plantes pendantes partent de z=H."""
import sys

import numpy as np
from scipy import ndimage

from matieres_commun import *
from matieres_sols import tube

COTE = 2048
# nom : x, y, w, h (pixels), largeur en mètres, ancre
CASES = {
    "joncs-1": (0, 0, 352, 704, 0.80, "bas"), "joncs-2": (352, 0, 352, 704, 0.80, "bas"),
    "lierre-retombant": (704, 0, 448, 704, 0.70, "haut"),
    "saule-1": (1152, 0, 448, 704, 0.90, "haut"), "saule-2": (1600, 0, 448, 704, 0.90, "haut"),
    "herbe-1": (0, 704, 416, 512, 0.65, "bas"), "herbe-2": (416, 704, 416, 512, 0.65, "bas"),
    "herbe-3": (832, 704, 416, 512, 0.65, "bas"), "herbe-4": (1248, 704, 416, 512, 0.65, "bas"),
    "herbe-seche": (1664, 704, 384, 512, 0.60, "bas"),
    "fougere-1": (0, 1216, 640, 416, 1.15, "bas"), "fougere-2": (0, 1632, 640, 416, 1.15, "bas"),
    "lierre-grimpant": (640, 1216, 512, 512, 0.80, "bas"),
    "fleur-1": (640, 1728, 256, 320, 0.25, "bas"), "fleur-2": (896, 1728, 256, 320, 0.25, "bas"),
    "ronce": (1152, 1216, 896, 416, 1.50, "bas"), "sapin": (1152, 1632, 896, 416, 1.30, "gauche"),
}


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


def ruban(am, P, W, face, C, pli=0.4):
    """P (m,s,3), W demi-largeur (m,s), face (m,3) ou (m,s,3) direction vers laquelle regarde le limbe, C (m,s,3)."""
    T = unit(np.gradient(P, axis=1))
    if face.ndim == 2:
        face = np.repeat(face[:, None], P.shape[1], 1)
    B = unit(np.cross(T, face))
    Nn = unit(np.cross(B, T))
    w = W[..., None]
    V = np.stack([P - B * w, P - Nn * w * pli, P + B * w], 2)
    c = np.repeat(C[:, :, None], 3, 2) * np.array([1.08, 0.82, 1.0])[None, None, :, None]
    m, s = P.shape[:2]
    am.lot(V.reshape(m, -1, 3).astype(F), c.reshape(m, -1, 3).astype(F), quads=grille_quads(3, s))


def face_alea(r, m, ecart=0.7):
    a = r.normal(0, ecart, m)
    return np.stack([np.sin(a), -np.cos(a), r.normal(0, 0.25, m)], -1)


def tige(am, P, ray, c, cotes=6, bruit=0.1, r=None):
    v = tube(P, ray, cotes)
    k = len(P)
    cc = np.repeat(np.broadcast_to(c, (k, 3))[:, None], cotes, 1)
    if r is not None:
        cc = cc * (1 + bruit * r.normal(size=(k, cotes, 1)))
    am.ajoute(v, np.clip(cc, 0.01, 0.6).reshape(-1, 3), quads=grille_quads(cotes, k, ferme_u=True))


def courbe_brin(r, m, L, dresse, tombe, base, s=14, vent=0.0, az=None):
    """Brins qui montent puis retombent. Renvoie P (m,s,3)."""
    t = np.linspace(0, 1, s)
    a = r.uniform(0, 2 * np.pi, m) if az is None else az
    el = dresse[:, None] - tombe[:, None] * t[None] ** 1.7
    ds = (L / (s - 1))[:, None]
    ho = np.concatenate([np.zeros((m, 1)), np.cumsum(np.cos(el) * ds, 1)[:, :-1]], 1)
    z = np.concatenate([np.zeros((m, 1)), np.cumsum(np.sin(el) * ds, 1)[:, :-1]], 1)
    da = a[:, None] + r.normal(0, 0.35, m)[:, None] * t[None]
    x = ho * np.cos(da) + vent * L[:, None] * t[None] ** 2.2
    y = ho * np.sin(da) * 0.8
    return np.stack([base[:, 0:1] + x, base[:, 1:2] + y, np.maximum(z, 0.002)], -1)


def pied(r, m, ray):
    a, d = r.uniform(0, 2 * np.pi, m), ray * np.sqrt(r.random(m))
    return np.stack([d * np.cos(a), d * np.sin(a) * 0.7], -1)


def degrade(c0, c1, c2, s, exp=1.0):
    t = (np.linspace(0, 1, s) ** exp)[None, :, None]
    a = c0[:, None] * (1 - np.clip(t * 2.2, 0, 1)) + c1[:, None] * np.clip(t * 2.2, 0, 1)
    k = np.clip((t - 0.62) / 0.38, 0, 1)
    return a * (1 - k) + c2[:, None] * k


def touffe(am, r, m, Lmin, Lmax, larg, dresse, tombe, ray, vert, sec=0.12, vent=0.0):
    L = r.uniform(Lmin, Lmax, m) * r.uniform(0.75, 1.0, m)
    P = courbe_brin(r, m, L, np.clip(r.normal(dresse, 0.13, m), 0.5, 1.56), np.abs(r.normal(tombe, 0.45, m)), pied(r, m, ray), 14, vent)
    t = np.linspace(0, 1, 14)
    W = (r.uniform(*larg, m) / 2)[:, None] * np.clip(1 - t ** 2.4, 0.05, 1)[None] * (0.7 + 0.3 * np.clip(t * 5, 0, 1))[None]
    c = np.array(vert) * r.uniform(0.62, 1.28, (m, 1)) * (1 + r.normal(0, 0.06, (m, 3)))
    est_sec = (r.random(m) < sec)[:, None]
    paille = np.array([.215, .175, .100]) * r.uniform(0.6, 1.1, (m, 1))
    c = np.where(est_sec, paille, c)
    c0 = c * 0.38 + np.array([.030, .026, .012])
    bout = np.where((r.random(m) < 0.35)[:, None], c * 0.45 + paille * 0.55, c * 1.18)
    ruban(am, P, W, face_alea(r, m), degrade(c0, c, bout, 14), 0.45)
    return P


def epis(am, r, nb, H0, H1, sorte, c):
    for _ in range(nb):
        L = r.uniform(H0, H1)
        P = courbe_brin(r, 1, np.array([L]), np.array([r.uniform(1.30, 1.53)]), np.array([r.uniform(0.15, 0.6)]), pied(r, 1, 0.03), 16)[0]
        col = np.array(c) * r.uniform(0.8, 1.15)
        tige(am, P, np.linspace(0.0014, 0.0006, 16), col * 0.8, 5, 0.08, r)
        n = 60 if sorte == "panicule" else 46
        u = r.uniform(0.70, 1.0, n) if sorte == "panicule" else np.linspace(0.84, 1.0, n)
        q = np.stack([np.interp(u, np.linspace(0, 1, 16), P[:, k]) for k in range(3)], -1)
        d = unit(P[-1] - P[-3])
        ec = (1.02 - u) * (0.17 if sorte == "panicule" else 0.0) + (0.002 if sorte == "panicule" else 0.0035)
        a = r.uniform(0, 6.28, n)
        dire_ = unit(np.stack([np.cos(a), np.sin(a) * 0.7, np.full(n, 0.55)], -1))
        g0 = q + dire_ * (ec * r.uniform(0.3, 1.0, n))[:, None]
        ax = unit(d + dire_ * 0.55)
        lg = r.uniform(0.005, 0.009, n)
        t = np.linspace(0, 1, 5)
        PP = g0[:, None] + ax[:, None] * (lg[:, None] * t[None])[..., None]
        W = np.tile(0.0013 * np.sin(np.pi * np.clip(t, 0.12, 0.95))[None], (n, 1)) * r.uniform(0.8, 1.3, (n, 1))
        ruban(am, PP, W, face_alea(r, n), np.repeat((np.array(c) * 1.15 * r.uniform(0.7, 1.2, (n, 1)))[:, None], 5, 1), 0.6)
        if sorte == "panicule":
            t2 = np.linspace(0, 1, 4)
            PB = q[:, None] * (1 - t2[None, :, None]) + g0[:, None] * t2[None, :, None]
            ruban(am, PB, np.full((n, 4), 0.00045), face_alea(r, n, 0.2), np.repeat(np.tile(col * 0.8, (n, 1))[:, None], 4, 1), 0.2)


# ---------------------------------------------------------------- limbes
def limbe(forme, nu=7, nv=13, creux=0.18, dents=0):
    """Limbe unitaire le long de +x (longueur 1), face +z. Renvoie sommets, coordonnées (t, s), quads."""
    t = np.linspace(0, 1, nv)[:, None]
    s = np.linspace(-1, 1, nu)[None]
    if forme == "lance":
        w = 0.085 * np.sin(np.pi * t ** 0.75) ** 0.85
    elif forme == "ovale":
        w = 0.30 * np.sin(np.pi * t ** 0.72) ** 0.85
    elif forme == "petale":
        w = 0.34 * np.clip(t * 1.25, 0, 1) ** 1.4 * np.sqrt(np.clip(1.06 - t ** 6, 0, 1))
    else:
        w = 0.16 * np.sin(np.pi * t ** 0.8) ** 0.8
    w = np.maximum(w, 0.004)
    if dents:
        w = w * (1 + 0.11 * (np.abs((t * dents) % 1 - 0.5) * 4 - 1))
    y = s * w
    x = np.broadcast_to(t, y.shape).copy()
    if forme == "petale":
        x = x - 0.30 * np.exp(-(s / 0.22) ** 2) * t ** 5   # échancrure
    z = creux * np.abs(s) * w * 2 - 0.10 * t ** 2
    return np.stack([x, y, z], -1).reshape(-1, 3), np.broadcast_to(t, y.shape).ravel(), np.broadcast_to(s, y.shape).ravel(), grille_quads(nu, nv)


def feuille_lierre(r=None, anneaux=5, nth=44):
    """Feuille de lierre à cinq lobes, nervures palmées claires. Pétiole à l'origine, pointe vers +x."""
    th = np.linspace(0, 2 * np.pi, nth, endpoint=False)
    lobes = [(0, 1.0, 0.44), (0.92, 0.80, 0.42), (-0.92, 0.80, 0.42), (1.95, 0.60, 0.55), (-1.95, 0.60, 0.55)]
    rr = np.full(nth, 0.42)
    for a, l, w in lobes:
        d = np.angle(np.exp(1j * (th - a)))
        rr = np.maximum(rr, l * np.exp(-np.abs(d / w) ** 1.45 * 0.75))
    u = np.linspace(0, 1, anneaux + 1)[1:]
    pts, vein, uu = [np.zeros((1, 3))], [np.ones(1)], [np.zeros(1)]
    for k in u:
        z = 0.10 * np.cos(th * 5) * 0 - 0.16 * (k * rr) ** 2
        v = np.zeros(nth)
        for a, l, w in lobes:
            d = np.angle(np.exp(1j * (th - a)))
            v = np.maximum(v, np.exp(-(d * k * rr / 0.028) ** 2) * (k * rr < l * 0.93))
        z = z - 0.035 * v
        pts.append(np.stack([k * rr * np.cos(th) + 0.10, k * rr * np.sin(th), z], -1))
        vein.append(v)
        uu.append(np.full(nth, k))
    tri = [(0, 1 + i, 1 + (i + 1) % nth) for i in range(nth)]
    for a in range(anneaux - 1):
        b0, b1 = 1 + a * nth, 1 + (a + 1) * nth
        for i in range(nth):
            j = (i + 1) % nth
            tri += [(b0 + i, b1 + i, b1 + j), (b0 + i, b1 + j, b0 + j)]
    return np.concatenate(pts), np.concatenate(vein), np.concatenate(uu), np.array(tri)


def reperes(dirx, face):
    """Matrices (m,3,3) : x local = dirx, z local proche de face."""
    X = unit(dirx)
    Y = unit(np.cross(face, X))
    Z = np.cross(X, Y)
    return np.stack([X, Y, Z], -1)


def poser_limbes(am, M, pos, dirx, face, taille, C, quads=None, tris=None):
    R = reperes(dirx, face)
    V = np.einsum("mij,kj->mki", R, M) * np.asarray(taille)[:, None, None] + pos[:, None]
    am.lot(V.astype(F), C.astype(F), quads=quads, tris=tris)


def lianes_lierre(am, r, tiges, pas, tmin, tmax, epais=0.0016, face_ecart=0.42, jeune=0.15):
    M, vein, uu, tri = feuille_lierre()
    pos, dx, fc, ta, cl = [], [], [], [], []
    for P in tiges:
        k = len(P)
        tige(am, P, np.linspace(epais, epais * 0.45, k), np.array([.085, .066, .046]), 5, 0.12, r)
        lon = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        n = max(2, int(lon[-1] / pas))
        s = np.clip(np.linspace(0.01, lon[-1], n) + r.normal(0, pas * 0.25, n), 0, lon[-1])
        q = np.stack([np.interp(s, lon, P[:, j]) for j in range(3)], -1)
        T = unit(np.stack([np.interp(s, lon, np.gradient(P[:, j])) for j in range(3)], -1))
        cote = np.where(np.arange(n) % 2 == 0, 1, -1)[:, None]
        lat = unit(np.cross(T, np.array([0, -1.0, 0]))) * cote
        d = unit(lat * r.uniform(0.5, 1.1, (n, 1)) + T * r.uniform(-0.1, 0.5, (n, 1)) + np.array([0, 0, -0.75]) + r.normal(0, 0.22, (n, 3)))
        pet = r.uniform(0.012, 0.035, n)[:, None]
        base = q + unit(lat * 0.8 + np.array([0, -0.75, -0.1])) * pet
        for a, b in zip(q, base):
            tige(am, np.stack([a, (a + b) / 2 + [0, 0, 0.003], b]), np.full(3, 0.0007), np.array([.10, .085, .045]), 4)
        f = np.stack([r.normal(0, face_ecart, n), -np.ones(n), r.normal(0.28, face_ecart, n)], -1)
        frac = s / lon[-1]
        pos.append(base); dx.append(d); fc.append(f)
        ta.append(r.uniform(tmin, tmax, n) * (1 - 0.5 * frac ** 3))
        c = np.array([.036, .058, .024]) * r.uniform(0.7, 1.5, (n, 1)) * (1 + r.normal(0, 0.07, (n, 3)))
        c = np.where(((r.random(n) < jeune) | (frac > 0.93))[:, None], np.array([.080, .115, .040]) * r.uniform(0.8, 1.15, (n, 1)), c)
        c = np.where((r.random(n) < 0.05)[:, None], np.array([.135, .080, .036]) * r.uniform(0.7, 1.1, (n, 1)), c)
        cl.append(c)
    pos, dx, fc, ta, cl = map(np.concatenate, (pos, dx, fc, ta, cl))
    m = len(pos)
    C = cl[:, None] * (0.80 + 0.30 * uu[None, :, None] - 0.20 * (uu[None, :, None] > 0.95) + 0.10 * r.normal(size=(m, 1, 1)) + 0.09 * r.normal(size=(m, len(uu), 1)))
    C = C + (np.array([.075, .090, .050]) * 0.75)[None, None] * (vein * (1 - 0.35 * uu))[None, :, None]
    poser_limbes(am, M, pos, dx, unit(fc), ta, C, tris=tri)


# ---------------------------------------------------------------- les plantes
def herbe_1(am, r, W, H):
    touffe(am, r, 230, 0.35, 0.76, (0.0030, 0.0052), 1.40, 0.85, 0.055, (.075, .098, .036), 0.10)
    touffe(am, r, 90, 0.14, 0.34, (0.0030, 0.0055), 1.15, 1.2, 0.075, (.060, .080, .030), 0.35)


def herbe_2(am, r, W, H):
    touffe(am, r, 120, 0.45, 0.88, (0.0055, 0.0095), 1.36, 1.75, 0.050, (.064, .092, .034), 0.08)
    touffe(am, r, 70, 0.15, 0.36, (0.0045, 0.0075), 1.05, 1.4, 0.070, (.052, .072, .028), 0.30)


def herbe_3(am, r, W, H):
    touffe(am, r, 190, 0.25, 0.60, (0.0026, 0.0045), 1.36, 1.05, 0.055, (.082, .098, .042), 0.20)
    epis(am, r, 11, 0.56, 0.77, "panicule", (.185, .150, .092))


def herbe_4(am, r, W, H):
    touffe(am, r, 170, 0.35, 0.78, (0.0032, 0.0062), 1.38, 0.95, 0.050, (.070, .092, .038), 0.24, vent=0.20)
    touffe(am, r, 80, 0.12, 0.32, (0.0030, 0.0050), 1.10, 1.3, 0.080, (.060, .078, .030), 0.40, vent=0.10)
    epis(am, r, 6, 0.50, 0.70, "epi", (.165, .140, .080))


def herbe_seche(am, r, W, H):
    touffe(am, r, 210, 0.28, 0.72, (0.0026, 0.0050), 1.36, 1.25, 0.050, (.190, .152, .088), 0.5)
    touffe(am, r, 90, 0.12, 0.30, (0.0026, 0.0048), 0.95, 1.5, 0.080, (.125, .098, .060), 0.3)
    epis(am, r, 9, 0.50, 0.76, "panicule", (.200, .165, .105))


def joncs(am, r, W, H, nq, large):
    m = 62 if large else 95
    L = r.uniform(0.8, 1.52, m)
    P = courbe_brin(r, m, L, np.clip(r.normal(1.47, 0.055, m), 1.2, 1.56), np.abs(r.normal(0.42, 0.35, m)), pied(r, m, 0.085), 20)
    casse = np.nonzero(r.random(m) < 0.20)[0]    # feuilles cassées qui pendent
    for k in casse:
        j = r.integers(8, 15)
        d = unit(np.array([r.choice([-1, 1]) * r.uniform(0.4, 1), r.normal(0, 0.3), -r.uniform(0.5, 1.4)]))
        pas = np.linalg.norm(P[k, 1] - P[k, 0])
        for i in range(j, 20):
            P[k, i] = P[k, i - 1] + unit(d + np.array([0, 0, -0.03 * (i - j)])) * pas
    t = np.linspace(0, 1, 20)
    w = (r.uniform(0.010, 0.017, m) if large else r.uniform(0.005, 0.010, m)) / 2
    Wd = w[:, None] * np.clip(1.02 - t ** 3.2, 0.04, 1)[None]
    c = np.array([.078, .096, .042]) * r.uniform(0.65, 1.25, (m, 1))
    sec = np.zeros(m, bool)
    sec[casse] = True
    sec |= r.random(m) < 0.25
    c = np.where(sec[:, None], np.array([.200, .160, .095]) * r.uniform(0.6, 1.05, (m, 1)), c)
    C = degrade(c * 0.5 + np.array([.03, .024, .012]), c, np.where((r.random(m) < 0.6)[:, None], np.array([.19, .15, .085]), c), 20)
    C = C * (1 + 0.10 * r.normal(size=(m, 20, 1)))
    ruban(am, P, Wd, face_alea(r, m, 0.8), C, 0.30)
    for q in range(nq):
        L1 = r.uniform(1.05, 1.42)
        P1 = courbe_brin(r, 1, np.array([L1]), np.array([r.uniform(1.44, 1.55)]), np.array([r.uniform(0.02, 0.22)]), pied(r, 1, 0.06), 40)[0]
        tige(am, P1, np.linspace(0.0045, 0.0022, 40), np.array([.120, .115, .060]) * r.uniform(0.8, 1.1), 7, 0.06, r)
        lq = r.uniform(0.13, 0.19) if large else r.uniform(0.08, 0.13)
        u1 = 1 - (r.uniform(0.09, 0.14)) / L1
        u0 = u1 - lq / L1
        u = np.linspace(u0, u1, 26)
        PQ = np.stack([np.interp(u, np.linspace(0, 1, 40), P1[:, k]) for k in range(3)], -1)
        ep = (r.uniform(0.0125, 0.0155) if large else r.uniform(0.008, 0.0105)) * np.clip(np.sin(np.pi * np.linspace(0.03, 0.97, 26)) * 4, 0, 1) ** 0.5
        ep = ep * (1 + 0.035 * r.normal(size=26))
        tige(am, PQ, ep, np.array([.092, .050, .026]) * r.uniform(0.8, 1.2), 16, 0.16, r)
        if r.random() < 0.6:  # bourre qui s'échappe
            n = 90
            k = r.integers(3, 23, n)
            a = r.uniform(0, 6.28, n)
            p0 = PQ[k] + np.stack([np.cos(a), np.sin(a), 0 * a], -1) * ep[k][:, None] * 0.9
            t3 = np.linspace(0, 1, 4)
            PP = p0[:, None] + (np.stack([np.cos(a), np.sin(a), r.normal(0.1, 0.4, n)], -1) * r.uniform(0.004, 0.011, (n, 1)))[:, None] * t3[None, :, None]
            ruban(am, PP, np.full((n, 4), 0.0009), face_alea(r, n), np.tile(np.array([.23, .185, .13]), (n, 4, 1)), 0.2)


def joncs_1(am, r, W, H):
    joncs(am, r, W, H, 5, True)
    touffe(am, r, 60, 0.15, 0.45, (0.004, 0.008), 1.2, 1.1, 0.11, (.060, .075, .032), 0.5)


def joncs_2(am, r, W, H):
    joncs(am, r, W, H, 7, False)
    touffe(am, r, 70, 0.15, 0.50, (0.003, 0.007), 1.2, 1.2, 0.12, (.062, .072, .032), 0.6)


def fronde(am, r, az, L, dresse, tombe, base, c, coupe=1.0, nb=31):
    s = 40
    t = np.linspace(0, 1, s)
    el = dresse - tombe * t ** 1.35
    ds = L / (s - 1)
    ho, z = np.cumsum(np.cos(el)) * ds, np.cumsum(np.sin(el)) * ds
    x, y = ho * np.cos(az), ho * np.sin(az)
    P = np.stack([base[0] + x + 0.02 * np.sin(t * 4 + az), base[1] + y, np.maximum(z, 0.004)], -1)
    tige(am, P, np.linspace(0.0030, 0.0007, s), np.array([.105, .078, .040]), 5, 0.08, r)
    T = unit(np.gradient(P, axis=0))
    # le limbe regarde vers le haut et un peu vers l'oeil
    hautv = np.array([0, -0.75, 0.55])
    B = unit(np.cross(T, hautv))
    M, tt, ss, Q = limbe("ovale", 3, 5, 0.12)
    M = M * np.array([1, 0.95, 1])
    pos, dx, fc, ta, cl = [], [], [], [], []
    u = np.linspace(0.16, 0.985, nb)
    for i, a in enumerate(u):
        p = np.array([np.interp(a, t, P[:, k]) for k in range(3)])
        Tt = unit(np.array([np.interp(a, t, T[:, k]) for k in range(3)]))
        Bb = unit(np.array([np.interp(a, t, B[:, k]) for k in range(3)]))
        v = (a - 0.16) / 0.84
        lp = L * 0.165 * coupe * (np.clip(v * 4 + 0.45, 0, 1)) * (1 - v) ** 0.82 + 0.006
        for cote in (-1, 1):
            if r.random() < 0.03:
                continue
            dir_ = unit(Bb * cote + Tt * (0.32 + 0.35 * v) + np.array([0, 0, -0.18]) + r.normal(0, 0.06, 3))
            n = max(3, int(lp / 0.0072))
            w = np.linspace(0.05, 1.0, n)
            ch = p + dir_ * (w * lp)[:, None] + np.array([0, 0, -1]) * (0.22 * lp * w ** 2)[:, None]
            tige(am, ch[:: max(1, n // 5)] if n > 6 else ch, np.full(len(ch[:: max(1, n // 5)]) if n > 6 else n, 0.0006), np.array([.095, .090, .040]), 4)
            lat = unit(np.cross(dir_, np.cross(Bb, Tt)))
            lg = (lp * 0.24 * (1 - w) ** 0.7 + 0.0038) * r.uniform(0.85, 1.12, n)
            for k2 in (-1, 1):
                pos.append(ch)
                dx.append(np.tile(lat * k2 + dir_ * 0.45, (n, 1)) + r.normal(0, 0.07, (n, 3)))
                fc.append(np.tile(hautv, (n, 1)) + r.normal(0, 0.20, (n, 3)))
                ta.append(lg)
                cl.append(np.tile(c * (0.80 + 0.35 * v), (n, 1)) * r.uniform(0.85, 1.15, (n, 1)))
    pos, dx, fc, ta, cl = map(np.concatenate, (pos, dx, fc, ta, cl))
    C = cl[:, None] * (1 + 0.22 * (np.abs(ss) < 0.3) - 0.12 * (np.abs(ss) > 0.9))[None, :, None]
    poser_limbes(am, M, pos, dx, unit(fc), ta, C, quads=Q)


def fougere(am, r, n, vert, mort):
    """Couronne de frondes : les cosinus d'azimut sont répartis également, donc la gerbe se remplit de face."""
    cs = np.linspace(-0.98, 0.98, n) + r.normal(0, 0.05, n)
    for k in r.permutation(n):
        az = np.arccos(np.clip(cs[k], -1, 1)) * (1 if k % 3 else -1)
        cote = abs(cs[k])
        L = r.uniform(0.50, 0.70) * (0.90 + 0.14 * cote)
        c = np.array(vert) * r.uniform(0.70, 1.25)
        if r.random() < mort:
            c = np.array([.140, .088, .046]) * r.uniform(0.75, 1.1)
        dr = r.uniform(1.30, 1.50) if k % 3 else r.uniform(0.95, 1.25)
        fronde(am, r, az, L, dr, r.uniform(1.0, 1.9) if k % 4 else r.uniform(1.9, 2.5), r.normal(0, 0.018, 2), c)
    for _ in range(4):   # crosses et moignons
        P = courbe_brin(r, 1, np.array([r.uniform(0.05, 0.14)]), np.array([1.4]), np.array([0.4]), pied(r, 1, 0.03), 8)[0]
        tige(am, P, np.linspace(0.004, 0.002, 8), np.array([.085, .055, .030]), 6, 0.1, r)


def fougere_1(am, r, W, H):
    fougere(am, r, 19, (.066, .096, .034), 0.08)


def fougere_2(am, r, W, H):
    fougere(am, r, 15, (.082, .098, .038), 0.36)


def liane(r, p, d, L, s, ondul, gravite, plan=0.4):
    pts = [np.array(p, float)]
    d = unit(np.array(d, float))
    for _ in range(s - 1):
        d = unit(d + r.normal(0, ondul, 3) * np.array([1, plan, 1]) + np.array(gravite))
        pts.append(pts[-1] + d * L / (s - 1))
    return np.array(pts)


def lierre_retombant(am, r, W, H):
    T = []
    for k in range(17):
        x = r.uniform(-0.31, 0.31) * W
        L = H * (0.97 - 1.5 * abs(x / W) ** 1.3) * r.uniform(0.35, 1.0)
        T.append(liane(r, (x, r.uniform(-0.05, 0.05), H + 0.03), (r.normal(0, 0.12) - 0.15 * x / W, 0, -1), L, 24, 0.10, (0, 0, -0.14)))
        if L > 0.4:
            j = r.integers(6, 14)
            T.append(liane(r, T[-1][j], (r.choice([-1, 1]) * 0.6, -0.2, -0.8), L * 0.32, 12, 0.12, (0, 0, -0.16)))
    lianes_lierre(am, r, T, 0.030, 0.026, 0.050)


def lierre_grimpant(am, r, W, H):
    T = []
    for k in range(9):
        x = np.linspace(-0.30, 0.30, 9)[k] * W + r.normal(0, 0.015)
        L = H * r.uniform(0.62, 0.92) * (1 - 0.6 * abs(x / W))
        p = liane(r, (x, r.uniform(0, 0.03), -0.01), (r.normal(0, 0.25) + x * 0.8, 0, 1), L, 22, 0.16, (0, 0, 0.05), 0.05)
        p[:, 0] = np.clip(p[:, 0], -0.42 * W, 0.42 * W)
        p[:, 2] = np.minimum(p[:, 2], H * 0.92)
        T.append(p)
        for _ in range(3):
            j = r.integers(3, 17)
            q = liane(r, p[j], (r.choice([-1, 1]), 0, r.uniform(0.3, 0.9)), L * r.uniform(0.25, 0.45), 12, 0.18, (0, 0, 0.04), 0.05)
            q[:, 0] = np.clip(q[:, 0], -0.43 * W, 0.43 * W)
            q[:, 2] = np.minimum(q[:, 2], H * 0.92)
            T.append(q)
    lianes_lierre(am, r, T, 0.024, 0.024, 0.050, 0.0022, 0.30, 0.10)


def saule(am, r, W, H, n, vert, jaune):
    M, tt, ss, Q = limbe("lance", 5, 11, 0.25)
    pos, dx, fc, ta, cl = [], [], [], [], []
    for k in range(n):
        x = r.uniform(-0.355, 0.355) * W
        L = H * r.uniform(0.45, 0.99) * (1 - 0.45 * abs(x / W) ** 1.5)
        P = liane(r, (x, r.uniform(-0.12, 0.12), H + 0.03), (r.normal(0, 0.22) - 0.3 * x / W, 0, -1), L, 30, 0.050, (0, 0, -0.12))
        rams = [P]
        for _ in range(r.integers(1, 4)):
            j = r.integers(4, 18)
            rams.append(liane(r, P[j], (r.choice([-1, 1]) * 0.5, r.normal(0, 0.4), -0.8), L * r.uniform(0.2, 0.4), 14, 0.06, (0, 0, -0.10)))
        for q in rams:
            tige(am, q, np.linspace(0.0021, 0.0006, len(q)), np.array([.135, .105, .050]) * r.uniform(0.8, 1.1), 5, 0.08, r)
            lon = np.linalg.norm(q[1] - q[0]) * (len(q) - 1)
            m = int(lon / 0.017)
            s = np.linspace(0.02, 1, m) * (len(q) - 1)
            p = np.stack([np.interp(s, np.arange(len(q)), q[:, j]) for j in range(3)], -1)
            T = unit(np.stack([np.interp(s, np.arange(len(q)), np.gradient(q[:, j])) for j in range(3)], -1))
            a = np.arange(m) * 2.4 + r.uniform(0, 6)
            lat = np.stack([np.cos(a), np.sin(a), 0 * a], -1)
            garde = r.random(m) > 0.10
            d = unit(lat * r.uniform(0.35, 0.75, (m, 1)) + T * 0.8 + np.array([0, 0, -0.35]) + r.normal(0, 0.10, (m, 3)))
            c = np.array(vert) * r.uniform(0.7, 1.3, (m, 1))
            c = np.where((r.random(m) < jaune)[:, None], np.array([.180, .150, .068]) * r.uniform(0.7, 1.1, (m, 1)), c)
            pos.append(p[garde]); dx.append(d[garde]); fc.append(face_alea(r, m, 0.9)[garde])
            ta.append((r.uniform(0.050, 0.092, m) * (1 - 0.35 * (s / len(q)) ** 3))[garde]); cl.append(c[garde])
    pos, dx, fc, ta, cl = map(np.concatenate, (pos, dx, fc, ta, cl))
    C = cl[:, None] * (1 + 0.45 * (np.abs(ss) < 0.2) + 0.12 * tt)[None, :, None]
    poser_limbes(am, M, pos, dx, unit(fc), ta, C, quads=Q)


def saule_1(am, r, W, H):
    saule(am, r, W, H, 15, (.088, .108, .052), 0.12)


def saule_2(am, r, W, H):
    saule(am, r, W, H, 9, (.098, .110, .054), 0.38)


def ronce(am, r, W, H):
    M, tt, ss, Q = limbe("ovale", 7, 25, 0.22, dents=11)
    nerv = np.exp(-(((tt * 7 - np.abs(ss) * 1.2) % 1 - 0.5) / 0.16) ** 2)
    pos, dx, fc, ta, cl = [], [], [], [], []
    for k in range(10):
        c0 = -1 if k % 2 else 1
        L = r.uniform(0.55, 1.02)
        s = 40
        t = np.linspace(0, 1, s)
        el = r.uniform(0.80, 1.35) - r.uniform(1.2, 2.0) * t
        ds = L / s
        P = np.stack([c0 * np.cumsum(np.cos(el)) * ds + r.normal(0, 0.05), r.normal(0, 0.04) + np.cumsum(np.full(s, r.normal(0, 0.12))) * ds,
                      np.maximum(np.cumsum(np.sin(el)) * ds, 0.012)], -1)
        P[:, 2] = np.minimum(P[:, 2], H * 0.93)
        tc = np.array([.115, .055, .042]) if r.random() < 0.6 else np.array([.085, .080, .040])
        tige(am, P, np.linspace(0.0042, 0.0016, s), tc, 7, 0.10, r)
        # épines
        n = 60
        j = r.uniform(0, s - 1.01, n)
        p0 = np.stack([np.interp(j, np.arange(s), P[:, q]) for q in range(3)], -1)
        a = r.uniform(0, 6.28, n)
        d = np.stack([np.cos(a) * 0.5 - 0.35 * c0, np.sin(a) * 0.5, np.sin(a * 1.7)], -1)
        t4 = np.linspace(0, 1, 4)
        ruban(am, p0[:, None] + unit(d)[:, None] * (r.uniform(0.006, 0.010, n)[:, None] * t4[None])[..., None],
              np.tile(np.array([0.0016, 0.0011, 0.0006, 0.0002]), (n, 1)), face_alea(r, n, 0.2), np.tile(np.array([.15, .085, .06]), (n, 4, 1)), 0.5)
        m = int(L / 0.050)
        for i in range(2, m):
            q = i / m * (s - 1)
            p = np.array([np.interp(q, np.arange(s), P[:, e]) for e in range(3)])
            T = unit(P[min(int(q) + 1, s - 1)] - P[max(int(q) - 1, 0)])
            cote = 1 if i % 2 else -1
            d = unit(np.cross(T, [0, -1, 0]) * cote + T * 0.5 + r.normal(0, 0.25, 3) + np.array([0, -0.35, 0.1]))
            lp = r.uniform(0.030, 0.060)
            b = p + d * lp
            tige(am, np.stack([p, (p + b) / 2 + [0, 0, 0.004], b]), np.array([.0012, .0010, .0008]), tc, 5)
            nf = 5 if r.random() < 0.45 else 3
            ang = [0, 1.15, -1.15] if nf == 3 else [0, 0.85, -0.85, 1.75, -1.75]
            face = unit(np.array([r.normal(0, 0.45), -1.0, r.normal(0.55, 0.35)]))
            lat = unit(np.cross(face, d))
            cc = np.array([.056, .078, .030]) * r.uniform(0.7, 1.35)
            if r.random() < 0.11:
                cc = np.array([.112, .062, .038]) * r.uniform(0.7, 1.15)
            for a in ang:
                dd = d * np.cos(a) + lat * np.sin(a) + np.array([0, 0, -0.18])
                pos.append(b + unit(dd) * 0.006); dx.append(dd + r.normal(0, 0.08, 3)); fc.append(face + r.normal(0, 0.16, 3))
                ta.append(r.uniform(0.050, 0.074) * (1 if a == 0 else 0.82)); cl.append(cc * r.uniform(0.88, 1.12))
    pos, dx, fc, ta, cl = map(np.array, (pos, dx, fc, ta, cl))
    C = cl[:, None] * (1 + 0.55 * (np.abs(ss) < 0.15) + 0.20 * nerv - 0.10)[None, :, None]
    poser_limbes(am, M, pos, dx, unit(fc), ta, C, quads=Q)


def sapin(am, r, W, H):
    rameaux = []
    s = 40
    t = np.linspace(0, 1, s)
    A = np.stack([-W / 2 - 0.02 + t * W * 0.94, 0 * t, H * 0.56 + 0.10 * H * np.sin(t * 2.2) - 0.13 * H * t ** 2 + 0.004 * np.sin(t * 17)], -1)
    rameaux.append((A, 0.0065, 0.0018, 0.10))
    for i in range(30):
        u = 0.05 + 0.90 * i / 29
        p = np.array([np.interp(u, t, A[:, k]) for k in range(3)])
        cote = 1 if i % 2 else -1
        L = 0.31 * (1 - u) ** 0.75 * r.uniform(0.75, 1.1) + 0.05
        ang = r.uniform(0.72, 0.98)
        q = liane(r, p, (np.cos(ang), r.normal(0, 0.25), cote * np.sin(ang)), L, 18, 0.035, (0.045, 0, -0.012))
        rameaux.append((q, 0.0026, 0.0011, 0.0))
        for j in range(int(L / 0.036)):
            v = 0.25 + 0.68 * j / max(1, int(L / 0.036))
            p2 = q[int(v * 17)]
            c2 = 1 if j % 2 else -1
            d = unit(q[min(17, int(v * 17) + 1)] - q[int(v * 17) - 1])
            perp = np.array([-d[2], 0, d[0]]) * c2
            L2 = L * 0.42 * (1 - v) ** 0.6 + 0.018
            rameaux.append((liane(r, p2, d * 0.75 + perp * 0.75 + r.normal(0, 0.12, 3), L2, 10, 0.03, (0.02, 0, -0.01)), 0.0014, 0.0009, 0.0))
    n_tot = 0
    for q, r0, r1, nu in rameaux:
        k = len(q)
        tige(am, q, np.linspace(r0, r1, k), np.array([.110, .080, .054]) * r.uniform(0.85, 1.1), 6, 0.14, r)
        lon = np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
        n = int(lon / 0.00085)
        s0 = np.sort(r.uniform(nu, 1, n)) * (k - 1)
        p = np.stack([np.interp(s0, np.arange(k), q[:, j]) for j in range(3)], -1)
        T = unit(np.stack([np.interp(s0, np.arange(k), np.gradient(q[:, j])) for j in range(3)], -1))
        a = r.uniform(0, 6.28, n)
        # aiguilles peignées sur deux rangs, un peu vers l'oeil
        N1 = unit(np.cross(T, np.array([0, 1.0, 0])))
        lat = N1 * np.cos(a)[:, None] * 1.25 + np.array([0, -1.0, 0]) * (np.sin(a) * 0.55)[:, None]
        d = unit(unit(lat) + T * r.uniform(0.55, 1.0, (n, 1)))
        lg = r.uniform(0.012, 0.021, n) * np.clip(1.25 - s0 / (k - 1), 0.45, 1) ** 0.5
        t5 = np.linspace(0, 1, 4)
        PP = p[:, None] + d[:, None] * (lg[:, None] * t5[None])[..., None] + np.array([0, 0, -1]) * (0.0012 * t5 ** 2)[None, :, None]
        c = np.array([.036, .060, .032]) * r.uniform(0.6, 1.5, (n, 1))
        bout = s0 / (k - 1) > 0.86
        c = np.where(bout[:, None], np.array([.072, .100, .046]) * r.uniform(0.75, 1.2, (n, 1)), c)
        c = np.where((r.random(n) < 0.035)[:, None], np.array([.150, .085, .040]), c)
        C = np.repeat(c[:, None], 4, 1) * np.array([0.65, 1.0, 1.1, 1.2])[None, :, None]
        ruban(am, PP, np.tile(np.array([.00075, .00095, .0008, .0003]), (n, 1)), face_alea(r, n, 0.6), C, 0.5)
        n_tot += n
    dire("aiguilles", n_tot)


def fleur(am, r, W, H, n):
    """Silène blanc : cinq pétales échancrés, calice renflé, feuilles opposées."""
    ML, tl, sl, QL = limbe("ovale", 7, 13, 0.20)
    ML = ML * np.array([1, 0.62, 1])
    MP, tp, sp, QP = limbe("petale", 9, 11, 0.06)
    for k in range(n):
        L = H * r.uniform(0.50, 0.88)
        a = (k - (n - 1) / 2) / max(1, n - 1)
        P = courbe_brin(r, 1, np.array([L]), np.array([1.52 - 0.35 * abs(a)]), np.array([r.uniform(0.1, 0.5)]), pied(r, 1, 0.008), 22, az=np.array([0.0 if a >= 0 else np.pi]))[0]
        tc = np.array([.070, .088, .040])
        tige(am, P, np.linspace(0.0016, 0.0009, 22), tc, 7, 0.06, r)
        for u in np.linspace(0.08, 0.80, 5):
            p = P[int(u * 21)]
            for c in (-1, 1):
                d = np.array([c * r.uniform(0.7, 1), r.normal(0, 0.5), r.uniform(0.15, 0.7)])
                cc = np.array([.060, .086, .034]) * r.uniform(0.75, 1.25) * (1 + 0.45 * (np.abs(sl) < 0.2))[None, :, None]
                poser_limbes(am, ML, p[None], d[None], unit(np.array([[r.normal(0, 0.4), -0.8, 0.8]])), [r.uniform(0.030, 0.052) * (1.15 - 0.6 * u)], np.broadcast_to(cc, (1, len(ML), 3)), quads=QL)
        tete, dt = P[-1], unit(P[-1] - P[-3])
        ferme = r.random() < 0.18 and k > 0
        axe = unit(dt * 0.45 + np.array([r.normal(0, 0.35), -1.0, 0.25]))
        cal = np.stack([tete + dt * 0.002 * i + axe * (0.0145 * i / 7) for i in range(8)])
        tige(am, cal, 0.0042 * np.sin(np.pi * np.linspace(0.12, 0.80, 8)) + 0.0006, np.array([.095, .105, .055]), 10, 0.10, r)
        c0 = cal[-1]
        e1 = unit(np.cross(axe, [0.1, 0, 1.0]))
        e2 = np.cross(axe, e1)
        ph = r.uniform(0, 6.28)
        for j in range(5):
            b = ph + j * 2 * np.pi / 5 + r.normal(0, 0.06)
            rad = e1 * np.cos(b) + e2 * np.sin(b)
            d = rad + axe * (2.2 if ferme else r.uniform(0.05, 0.22))
            col = np.array([.52, .52, .47]) * r.uniform(0.9, 1.04)
            C = col[None, None] * (0.62 + 0.38 * np.clip(tp * 2.2, 0, 1) - 0.07 * np.abs(np.sin(sp * 9)) * (tp > 0.3))[None, :, None]
            poser_limbes(am, MP, (c0 + rad * 0.0012)[None], d[None], (axe + r.normal(0, 0.07, 3))[None], [r.uniform(0.0155, 0.0185) * (0.6 if ferme else 1)], C, quads=QP)
        if not ferme:
            for j in range(9):
                b = r.uniform(0, 6.28)
                q = c0 + (e1 * np.cos(b) + e2 * np.sin(b)) * r.uniform(0.0005, 0.002)
                tige(am, np.stack([q, q + axe * 0.004, q + axe * 0.0065]), np.array([.0004, .0004, .0009]), np.array([.36, .33, .17]), 5)


def fleur_1(am, r, W, H):
    fleur(am, r, W, H, 5)
    touffe(am, r, 26, 0.06, 0.16, (0.002, 0.0035), 1.2, 1.2, 0.03, (.060, .084, .032), 0.2)


def fleur_2(am, r, W, H):
    fleur(am, r, W, H, 3)
    touffe(am, r, 34, 0.08, 0.21, (0.002, 0.0035), 1.25, 1.1, 0.03, (.066, .086, .034), 0.3)


GRAINES = {n: 1000 + 17 * i for i, n in enumerate(CASES)}


def serrer(am, W, H, ancre, feuillu=False):
    """Ramène en douceur ce qui déborde de la case : aucun brin coupé net au bord."""
    def pli(v, d, m):
        a = np.abs(v)
        return np.where(a > d, np.sign(v) * (d + (m - d) * np.tanh((a - d) / (m - d))), v)
    # plantes à limbes : réduction d'ensemble d'abord, pour ne pas écraser les feuilles du bord
    if feuillu:
        e = max(1.0, max(float(np.percentile(np.abs(v[:, 0]), 99.7 if len(v) > 5000 else 100)) for v in am.v) / (0.478 * W))
        o = H if ancre == "haut" else 0.0
        for v in am.v:
            v[:, 0] /= e
            v[:, 1] /= e
            v[:, 2] = o + (v[:, 2] - o) / e
    for v in am.v:
        if ancre == "gauche":
            v[:, 0] = np.where(v[:, 0] > 0, pli(v[:, 0], 0.40 * W, 0.488 * W), v[:, 0])
            v[:, 2] = pli(v[:, 2] - H / 2, 0.38 * H, 0.485 * H) + H / 2
        else:
            v[:, 0] = pli(v[:, 0], (0.45 if feuillu else 0.36) * W, 0.487 * W)
            if ancre == "bas":
                v[:, 2] = np.where(v[:, 2] > 0, pli(v[:, 2], 0.80 * H, 0.985 * H), v[:, 2])
            else:
                v[:, 2] = H - np.where(H - v[:, 2] > 0, pli(H - v[:, 2], 0.80 * H, 0.985 * H), H - v[:, 2])


def une(nom, ech=36):
    x, y, w, h, larg, ancre = CASES[nom]
    H = larg * h / w
    am = Amas()
    r = np.random.default_rng(GRAINES[nom])
    globals()[nom.replace("-", "_")](am, r, larg, H)
    serrer(am, larg, H, ancre, nom.split('-')[0] in ('lierre', 'saule', 'ronce', 'fougere'))
    a, al, nor, z = rendre(am, larg, H, w, h, ech, centre=(0, H / 2), axe="y")
    dire(nom, am.n, "sommets")
    np.savez(f"{TEMP}/plante-{nom}.npz", a=a, al=al, nor=nor, z=z)


def planche():
    C = np.zeros((COTE, COTE, 4), F)
    R = np.zeros((COTE, COTE, 3), F)
    R[..., :2] = 0.5
    C[..., :3] = srgb(np.array([.06, .075, .035]))
    fiche = {}
    for nom, (x, y, w, h, larg, ancre) in CASES.items():
        f = f"{TEMP}/plante-{nom}.npz"
        if not os.path.exists(f):
            continue
        d = np.load(f)
        a, al, nor, z = d["a"], d["al"], d["nor"], d["z"]
        if ancre != "bas":
            al = al.copy()
        net = doux(0.22, 0.62, al)
        # marge vide sauf du côté de l'attache : pas de débordement entre cases
        m = 5
        if ancre != "gauche":
            net[:, :m] = 0
        net[:, -m:] = 0
        if ancre != "haut":
            net[:m] = 0
        if ancre != "bas":
            net[-m:] = 0
        plein = al > 0.35
        zz = np.where(plein, z, z[plein].min())
        idx = ndimage.distance_transform_edt(~plein, return_distances=False, return_indices=True)
        zc = zz[idx[0], idx[1]]
        zf = np.where(plein, zz, zz[plein].min() - 0.01)
        ao = occlusion(np.pad(zf * w / larg, 40, mode="edge"), 20, 10)[40:-40, 40:-40]
        c = np.clip(a, 0.008, 0.6) * (1 - 0.6 * (1 - ao))[..., None]
        c, nn = c[idx[0], idx[1]], nor[idx[0], idx[1]]
        # couleur étalée puis adoucie loin du bord (mipmaps propres)
        loin = doux(2, 14, ndimage.distance_transform_edt(~plein))[..., None]
        moy = c[plein].mean(0)
        c = c * (1 - loin) + moy * loin
        lo, hi = np.percentile(zz[plein], [0.5, 99.5])
        C[y:y + h, x:x + w, :3] = srgb(c)
        C[y:y + h, x:x + w, 3] = net
        nn = nn / np.linalg.norm(nn, axis=-1, keepdims=True)
        R[y:y + h, x:x + w] = np.stack([nn[..., 0] * .5 + .5, nn[..., 1] * .5 + .5, np.clip((zc - lo) / (hi - lo), 0, 1)], -1)
        fiche[nom] = {"x": x / COTE, "y": y / COTE, "w": w / COTE, "h": h / COTE, "largeurMetres": larg, "hauteurMetres": round(larg * h / w, 4),
                      "ancre": ancre, "couverture": round(float((net > 0.5).mean()), 3), "epaisseurMetres": round(float(hi - lo), 3)}
    ecrire_png(f"{SORTIE}/plantes-couleur.png", C)
    ecrire_png(f"{SORTIE}/plantes-relief.png", R)
    json.dump(fiche, open(f"{SORTIE}/plantes.json", "w"), indent=1, ensure_ascii=False)
    # aperçu éclairé sur fond de nuit
    n = R[..., :2] * 2 - 1
    nz = np.sqrt(np.clip(1 - (n ** 2).sum(-1), 0, 1))
    l = np.array([-0.55, 0.25, 0.8]); l = l / np.linalg.norm(l)
    nl = np.clip(n[..., 0] * l[0] + n[..., 1] * l[1] + nz * l[2], 0, 1)
    alb = lin(C[..., :3])
    img = alb * (nl[..., None] * np.array([3.6, 2.4, 1.35]) + np.array([.25, .33, .45])) * 1.3
    img = img / (1 + 0.5 * img)
    fond = np.array([.010, .013, .020])
    A = C[..., 3:]
    s = srgb(img * A + fond * (1 - A)).astype(F)
    ecrire_png(f"{TEMP}/apercu-plantes.png", s)
    dire("planche", len(fiche), "plantes")


if __name__ == "__main__":
    noms = [a for a in sys.argv[1:] if a in CASES] or ([] if "planche" in sys.argv else list(CASES))
    for nom in noms:
        une(nom)
    planche()
