"""Sols : boue, herbe, chemin. Cailloux, brindilles, feuilles mortes, brins et trèfles modelés un par un, posés sur un terrain dense, vus de dessus."""
import sys

import numpy as np

from matieres_commun import *

TAILLE = 2.4
N = 1024


# ---------------------------------------------------------------- modèles
def icosphere(sub):
    p = (1 + 5 ** 0.5) / 2
    v = [(-1, p, 0), (1, p, 0), (-1, -p, 0), (1, -p, 0), (0, -1, p), (0, 1, p), (0, -1, -p), (0, 1, -p), (p, 0, -1), (p, 0, 1), (-p, 0, -1), (-p, 0, 1)]
    v = [np.array(a) / np.linalg.norm(a) for a in v]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
         (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(sub):
        memo, g = {}, []

        def mil(a, b):
            k = (min(a, b), max(a, b))
            if k not in memo:
                m = v[a] + v[b]
                v.append(m / np.linalg.norm(m))
                memo[k] = len(v) - 1
            return memo[k]
        for a, b, c in f:
            x, y, z = mil(a, b), mil(b, c), mil(c, a)
            g += [(a, x, z), (b, y, x), (c, z, y), (x, y, z)]
        f = g
    return np.array(v, F), np.array(f, np.int32)


def bruit3(p, r, f0=2.0, oct=3, nb=5):
    """Bruit 3D par somme d'ondes : suffisant pour déformer un petit objet."""
    s = np.zeros(p.shape[:-1], F)
    a = 1.0
    for _ in range(oct):
        for _ in range(nb):
            k = r.normal(size=3)
            k = k / np.linalg.norm(k) * f0 * r.uniform(0.7, 1.4)
            s += a * np.sin(p @ k.astype(F) + r.uniform(0, 6.28)) / nb ** 0.5
        a *= 0.55
        f0 *= 2.1
    return s


def cailloux_modeles(r, nb, sub, rond):
    """Cailloux taillés par des plans puis usés. rond 0 (éclat) .. 1 (galet)."""
    V0, T = icosphere(sub)
    res, tex = [], []
    for _ in range(nb):
        k = r.integers(12, 22)
        nrm = r.normal(size=(k, 3))
        nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
        a = r.uniform(0.68, 1.0, k)
        c = V0 @ nrm.T
        inv = np.maximum(c, 1e-3) / a
        p = 6 + 20 * (1 - rond)
        R = ((inv ** p).sum(1) + 0.97 ** p) ** (-1 / p)     # la sphère borne les pointes
        v = V0 * R[:, None]
        v = v * (1 + (0.035 + 0.02 * (1 - rond)) * bruit3(v, r, 3.0))[:, None]
        v = v * np.array([1.0, r.uniform(0.62, 0.95), r.uniform(0.42, 0.72)])
        v = v / np.abs(v).max()
        res.append(v)
        tex.append(np.stack([bruit3(v, r, 3.0, 3), bruit3(v, r, 11.0, 2)], -1))
    return np.stack(res).astype(F), np.stack(tex).astype(F), T


def rotation(yaw, pitch, roll):
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    z, o = np.zeros_like(cy), np.ones_like(cy)
    Rz = np.stack([np.stack([cy, -sy, z], -1), np.stack([sy, cy, z], -1), np.stack([z, z, o], -1)], -2)
    Ry = np.stack([np.stack([cp, z, sp], -1), np.stack([z, o, z], -1), np.stack([-sp, z, cp], -1)], -2)
    Rx = np.stack([np.stack([o, z, z], -1), np.stack([z, cr, -sr], -1), np.stack([z, sr, cr], -1)], -2)
    return Rz @ Ry @ Rx


PIERRES = np.array([[.150, .140, .126], [.205, .192, .170], [.105, .098, .088], [.170, .140, .104], [.120, .122, .120],
                    [.250, .235, .205], [.140, .112, .084], [.185, .172, .150], [.088, .082, .078], [.160, .110, .080]], F)


def poser_cailloux(am, r, h, terre, nb, rmin, rmax, sub, rond, enfonce, dens=None, palette=PIERRES, clair=1.0, tapis=0.35, incl=0.25, pui=2.2):
    M, X, T = cailloux_modeles(r, 14, sub, rond)
    x, y = r.random(nb * (1 if dens is None else 5)) * TAILLE, r.random(nb * (1 if dens is None else 5)) * TAILLE
    if dens is not None:
        k = np.nonzero(r.random(len(x)) < echantillon(dens, x, y, TAILLE))[0][:nb]
        x, y = x[k], y[k]
    nb = len(x)
    u = r.random(nb)
    ray = rmin * (rmax / rmin) ** (u ** pui)
    q = r.integers(len(M), size=nb)
    R = rotation(r.uniform(0, 6.28, nb), r.normal(0, incl, nb), r.normal(0, incl, nb))
    V = np.einsum("mij,mkj->mki", R, M[q]) * ray[:, None, None]
    ep = V[..., 2].max(1)
    z0 = echantillon(h, x, y, TAILLE)
    f = r.uniform(*enfonce, nb)
    V = V + np.stack([x, y, z0 + ep * (1 - 2 * f)], -1)[:, None]
    c = palette[r.integers(len(palette), size=nb)] * r.uniform(0.72, 1.18, (nb, 1)) * clair
    t = X[q]
    C = c[:, None] * (1 + 0.16 * t[..., :1] + 0.10 * t[..., 1:])
    # la terre colle au pied
    hv = (V[..., 2] - z0[:, None]) / (ep[:, None] * 2 * (1 - f[:, None]) + 1e-5)
    sale = np.clip(1.1 - hv / tapis + 0.35 * t[..., 0], 0, 1)[..., None] * 0.85
    C = C * (1 - sale) + echantillon(terre, x, y, TAILLE)[:, None] * 1.05 * sale
    V, i = repeter(V.astype(F), TAILLE)
    am.lot(V, C[i].astype(F), tris=T)


def feuille(r, sorte, L, nu=11, nv=17):
    """Feuille morte : limbe nervuré, bord, enroulement. Renvoie sommets (axe long x), couleur."""
    t = np.linspace(0, 1, nv)[:, None]
    s = np.linspace(-1, 1, nu)[None]
    if sorte == "saule":
        w = 0.105 * np.sin(np.pi * t ** 0.8) ** 0.8
    elif sorte == "hetre":
        w = 0.33 * np.sin(np.pi * t ** 0.85) ** 0.75
    elif sorte == "chene":
        w = 0.30 * np.sin(np.pi * t ** 1.25) ** 0.7 * (0.72 + 0.28 * np.cos(t * 2 * np.pi * 4.2))
    else:  # aulne, large
        w = 0.42 * np.sin(np.pi * t ** 0.9) ** 0.6
    w = np.maximum(w, 0.006) * (1 + 0.05 * np.sin(t * 60 + r.uniform(0, 6)))
    x = t + 0.05 * np.abs(s) * 0
    y = s * w
    roule = r.normal(0, 1.6)
    long_ = r.normal(0, 0.55)
    z = roule * y * y + long_ * (t - 0.5) ** 2 + r.normal(0, 0.25) * y * (t - 0.5) * 2
    ph = r.uniform(0, 6.28)
    z = z + 0.022 * np.sin(t * 9 + s * 2.2 + ph) + 0.012 * np.sin(t * 23 - s * 4 + ph)
    nerv = np.abs(np.sin((t - np.abs(s) * w * 1.3) * np.pi * 8))
    z = z - 0.012 * (np.abs(s) < 0.12) + 0.006 * nerv
    cr = y + 0.05 * r.normal() * np.sin(t * 3)
    v = np.stack([np.broadcast_to(x, y.shape) - 0.5, cr, z], -1) * L
    base = np.array([[.150, .092, .045], [.115, .066, .034], [.200, .135, .062], [.085, .056, .036], [.185, .150, .095], [.140, .075, .032]])[r.integers(6)]
    b = base * r.uniform(0.75, 1.15)
    m = 1 - 0.32 * (nerv < 0.3) * 0.6 + 0.35 * (np.abs(s) < 0.12)
    m = m * (1 - 0.35 * np.clip((np.abs(s) - 0.72) / 0.28, 0, 1)) * (1 + 0.22 * np.sin(t * 7 + s * 3 + ph) * np.sin(t * 13 - s * 5))
    return v.reshape(-1, 3), (b * m[..., None]).reshape(-1, 3)


def poser_feuilles(am, r, h, nb, Lmin, Lmax, sortes, leve=0.004, couleur=1.0, enfoui=0.0):
    hs = flou(h, 6)
    nu, nv = 11, 17
    Q = grille_quads(nu, nv)
    Vs, Cs = [], []
    for _ in range(nb):
        s = sortes[r.integers(len(sortes))]
        L = r.uniform(Lmin, Lmax) * (1.35 if s == "saule" else 1)
        v, c = feuille(r, s, L, nu, nv)
        R = rotation(*(np.array([a]) for a in (r.uniform(0, 6.28), r.normal(0, 0.10), r.normal(0, 0.16))))[0]
        v = v @ R.T
        x, y = r.random(2) * TAILLE
        v[:, 0] += x
        v[:, 1] += y
        z = 0.6 * echantillon(hs, v[:, 0], v[:, 1], TAILLE) + 0.4 * echantillon(hs, np.array([x]), np.array([y]), TAILLE)
        v[:, 2] += z + leve - np.percentile(v[:, 2], 15) - (0.006 * r.random() if r.random() < enfoui else 0)
        Vs.append(v)
        Cs.append(c * couleur)
        # pétiole
    V, i = repeter(np.stack(Vs).astype(F), TAILLE)
    am.lot(V, np.stack(Cs).astype(F)[i], quads=Q)


def tube(pts, ray, cotes=6):
    """Tube le long de pts (k,3), rayons (k,)."""
    d = np.gradient(pts, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    ref = np.array([0.0, 0.0, 1.0]) if abs(d[0, 2]) < 0.9 else np.array([1.0, 0, 0])
    a = np.cross(d, ref)
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(d, a)
    th = np.arange(cotes) / cotes * 2 * np.pi
    v = pts[:, None] + ray[:, None, None] * (np.cos(th)[None, :, None] * a[:, None] + np.sin(th)[None, :, None] * b[:, None])
    return v.reshape(-1, 3)


def poser_brindilles(am, r, h, nb, Lmin, Lmax, rmin, rmax, couleur=1.0):
    hs = flou(h, 4)
    k, cotes = 14, 6
    Q = grille_quads(cotes, k, ferme_u=True)
    Vs, Cs = [], []

    def une(x, y, a, L, ra, z_sup=0.0):
        ang = a + np.cumsum(r.normal(0, 0.13, k))
        px = x + np.cumsum(np.cos(ang)) * L / k
        py = y + np.cumsum(np.sin(ang)) * L / k
        ray = ra * np.linspace(1, 0.45, k) * (1 + 0.14 * r.normal(size=k))
        z0 = echantillon(hs, px, py, TAILLE)
        lz = np.polyval(np.polyfit(np.arange(k), z0, 1), np.arange(k))
        pz = 0.55 * lz + 0.45 * z0 + ray * 0.75 + z_sup + r.uniform(0, 0.004)
        v = tube(np.stack([px, py, pz], -1), ray, cotes)
        b = np.array([[.105, .080, .056], [.145, .118, .088], [.070, .052, .038], [.170, .150, .122]])[r.integers(4)] * r.uniform(0.8, 1.15)
        c = b * (1 + 0.22 * r.normal(size=(k, 1, 1)) + 0.12 * r.normal(size=(k, cotes, 1)))
        Vs.append(v)
        Cs.append(np.clip(c, 0.03, 0.3).reshape(-1, 3))
        return px, py, ang, ray

    for _ in range(nb):
        L = Lmin * (Lmax / Lmin) ** (r.random() ** 1.5)
        ra = rmin + (rmax - rmin) * (L - Lmin) / (Lmax - Lmin) * r.uniform(0.6, 1.1)
        px, py, ang, ray = une(*(r.random(2) * TAILLE), r.uniform(0, 6.28), L, ra)
        if L > 0.10:
            for _ in range(r.integers(1, 5)):
                j = r.integers(3, k - 2)
                une(px[j], py[j], ang[j] + r.choice([-1, 1]) * r.uniform(0.5, 1.0), L * r.uniform(0.15, 0.45), ray[j] * 0.6, 0.001)
    V, i = repeter(np.stack(Vs).astype(F), TAILLE)
    am.lot(V, np.stack(Cs).astype(F)[i] * couleur, quads=Q)


def poser_brins(am, r, h, x, y, az, L, larg, c0, c1, dresse=0.7, tombe=1.6, seg=7, z=0.0, sigma=0.25):
    """Brins en ruban plié : partent dressés puis retombent. c0 pied, c1 pointe (m,3)."""
    m = len(x)
    t = np.linspace(0, 1, seg)
    el = dresse + r.normal(0, sigma, m)[:, None] - t[None] * (tombe * r.uniform(0.6, 1.3, m))[:, None]
    el = np.clip(el, -0.35, 1.5)
    da = az[:, None] + np.cumsum(r.normal(0, 0.10, (m, seg)), 1) + r.normal(0, 0.45, m)[:, None] * t[None]
    ds = (L / (seg - 1))[:, None]
    px = np.concatenate([np.zeros((m, 1)), np.cumsum(np.cos(el) * np.cos(da) * ds, 1)[:, :-1]], 1)
    py = np.concatenate([np.zeros((m, 1)), np.cumsum(np.cos(el) * np.sin(da) * ds, 1)[:, :-1]], 1)
    pz = np.concatenate([np.zeros((m, 1)), np.cumsum(np.sin(el) * ds, 1)[:, :-1]], 1)
    X, Y = x[:, None] + px, y[:, None] + py
    sol_ = echantillon(h, X, Y, TAILLE)
    Z = np.maximum(echantillon(h, x, y, TAILLE)[:, None] + pz, sol_ + 0.0012) + z + r.uniform(0, 0.003, m)[:, None]
    w = larg[:, None] / 2 * np.clip(1.05 - t ** 2.2, 0.06, 1)[None] * np.clip(0.55 + t * 3, 0, 1)[None]
    nx, ny = -np.sin(da), np.cos(da)
    tw = r.normal(0, 0.5, m)[:, None]
    V = np.empty((m, seg, 3, 3), F)
    for k, s in enumerate((-1, 0, 1)):
        V[:, :, k, 0] = X + s * w * nx * np.cos(tw)
        V[:, :, k, 1] = Y + s * w * ny * np.cos(tw)
        V[:, :, k, 2] = Z + s * w * np.sin(tw) - (0.45 * w if s == 0 else 0)
    C = c0[:, None] * (1 - t[None, :, None]) + c1[:, None] * t[None, :, None]
    C = np.repeat(C[:, :, None], 3, 2) * np.array([1.06, 0.86, 1.0], F)[None, None, :, None]
    V, i = repeter(V.reshape(m, -1, 3), TAILLE)
    am.lot(V, C.reshape(m, -1, 3).astype(F)[i], quads=grille_quads(3, seg))


def semis(r, nb, dens=None):
    if dens is None:
        return r.random(nb) * TAILLE, r.random(nb) * TAILLE
    k = int(nb / max(dens.mean(), 0.02) * 1.3)
    x, y = r.random(k) * TAILLE, r.random(k) * TAILLE
    g = np.nonzero(r.random(k) < echantillon(dens, x, y, TAILLE))[0][:nb]
    return x[g], y[g]


def trefles(am, r, h, x, y, taille_f):
    """Trois folioles en coeur sur une tige courte, avec le chevron pâle."""
    m = len(x)
    nu, nv = 5, 5
    a = np.linspace(-1, 1, nu)[None]
    t = np.linspace(0, 1, nv)[:, None]
    w = 0.50 * np.sin(np.pi * np.clip(t, 0, 1) ** 1.25 * 0.86) ** 0.8 + 0.02
    fx = 0.08 + t * (1.0 - 0.13 * (1 - np.abs(a)) * t)
    fy = a * w
    fz = 0.10 * np.abs(a) - 0.12 * t ** 2
    T = np.stack([np.broadcast_to(fx, fy.shape), fy, np.broadcast_to(fz, fy.shape)], -1).reshape(-1, 3)
    chev = np.exp(-((t - 0.52 + 0.12 * np.abs(a)) / 0.12) ** 2).reshape(-1)
    Vs, Cs = [], []
    haut = r.uniform(0.012, 0.035, m)
    yaw = r.uniform(0, 6.28, m)
    c = np.array([.066, .090, .038]) * r.uniform(0.65, 1.30, (m, 1)) * (1 + r.normal(0, 0.08, (m, 3)))
    z0 = echantillon(h, x, y, TAILLE)
    inc = r.normal(0, 0.22, (2, m))
    for k in range(3):
        R = rotation(yaw + k * 2.094 + r.normal(0, 0.12, m), inc[0] + r.normal(0, 0.12, m), inc[1] + r.normal(0, 0.12, m))
        V = np.einsum("mij,kj->mki", R, T) * taille_f[:, None, None] + np.stack([x, y, z0 + haut], -1)[:, None]
        Vs.append(V)
        Cs.append(c[:, None] * (1 + 0.55 * chev[None, :, None]))
    V, i = repeter(np.concatenate(Vs).astype(F), TAILLE)
    am.lot(V, np.concatenate(Cs).astype(F)[i], quads=grille_quads(nu, nv))


def livrer(nom, am, h, alb, ech=14, touffes=0.0):
    v, c, q = sol(h, alb, TAILLE)
    am.ajoute(v, c, quads=q)
    dire(nom, "sommets", am.n)
    a, _, nor, z = rendre(am, TAILLE, TAILLE, N, N, ech)
    dire(nom, "rendu")
    hp = z * N / TAILLE
    ao = 0.6 * occlusion(hp, 48, 12) + 0.4 * occlusion(hp, 8, 8)
    if touffes:    # l'herbe : au brin s'ajoute le volume des touffes, sinon l'éclairage scintille sans modelé
        g = normales(flou(hp, 4.0))
        nor = nor.copy()
        nor[..., :2] = 0.72 * nor[..., :2] + touffes * g[..., :2]
        nor[..., 2] = np.sqrt(np.clip(1 - (nor[..., :2] ** 2).sum(-1), 0.04, 1))
        ao = np.clip(ao * 1.25, 0, 1)
    return finir(nom, a, nor, z, TAILLE, ao)


# ---------------------------------------------------------------- les trois sols
def boue():
    r = np.random.default_rng(101)
    n = N
    g, m, f = spectre(n, 1.5, 12, 1.7, 1), spectre(n, 10, 90, 1.5, 2), spectre(n, 60, 450, 1.1, 3)
    [d1, d2], gi, _ = cellules(n, 9000, 4, wx=m * 0.0012, wy=f * 0.0012)
    mot = np.sqrt(np.clip(1 - (d1 * np.sqrt(9000) * 1.05) ** 2, 0, 1))
    rm = np.random.default_rng(5).random(9000)
    zone = doux(-0.6, 0.9, spectre(n, 3, 18, 1.5, 6))
    flaque = doux(-0.55, -1.5, g + 0.12 * m)
    h = 0.011 * g + 0.0032 * m + 0.0010 * f + 0.0085 * mot * rm[gi] ** 2 * zone
    plan = np.percentile(h[flaque > 0.5], 45)
    h = h * (1 - flaque * 0.92) + (plan + 0.0005 * f + 0.0006 * m) * flaque * 0.92
    t = doux(-1.6, 1.7, 0.45 * m + 0.45 * g + 0.45 * f + 0.8 * (rm[gi] - 0.5))
    alb = melange(np.array([.050, .039, .029], F) * np.ones((n, n, 1), F), np.array([.094, .072, .051], F), t)
    alb = alb * (1 + 0.20 * (rm[gi] - 0.5) * 2 * (mot > 0.1) + 0.10 * f)[..., None]
    alb = melange(alb, np.array([.043, .035, .028], F), flaque * 0.55)
    alb = np.maximum(alb, 0.026).astype(F)
    h = h.astype(F)
    am = Amas()
    dg = (0.25 + 0.75 * doux(-0.4, 1.2, spectre(n, 3, 14, 1.4, 8))) * (1 - 0.7 * flaque)
    poser_cailloux(am, r, h, alb, 17000, 0.0016, 0.0050, 1, 0.3, (0.30, 0.65), dg, clair=0.78)
    poser_cailloux(am, r, h, alb, 2600, 0.005, 0.015, 2, 0.45, (0.35, 0.68), dg, clair=0.82)
    poser_cailloux(am, r, h, alb, 330, 0.013, 0.028, 3, 0.5, (0.40, 0.72), dg, clair=0.85, tapis=0.45)
    poser_cailloux(am, r, h, alb, 46, 0.026, 0.055, 4, 0.6, (0.48, 0.76), clair=0.85, tapis=0.5, pui=1.5)
    poser_brindilles(am, r, h, 75, 0.05, 0.38, 0.0012, 0.0052, 0.85)
    poser_brindilles(am, r, h, 190, 0.012, 0.05, 0.0007, 0.0016, 0.8)
    poser_feuilles(am, r, h, 46, 0.035, 0.070, ["hetre", "chene", "aulne", "saule", "saule"], 0.0012, 0.52, 0.8)
    poser_feuilles(am, r, h, 46, 0.040, 0.075, ["hetre", "chene", "aulne", "saule", "saule"], 0.0018, 0.86, 0.5)
    k = 520
    x, y = semis(r, k)
    sec = np.array([.165, .130, .078]) * r.uniform(0.5, 1.1, (k, 1))
    poser_brins(am, r, h, x, y, r.uniform(0, 6.28, k), r.uniform(0.03, 0.12, k), r.uniform(0.0014, 0.003, k), sec * 0.8, sec, 0.1, 0.4)
    return livrer("boue", am, h, alb)


def herbe():
    r = np.random.default_rng(202)
    n = N
    g, m, f = spectre(n, 1.5, 10, 1.6, 11), spectre(n, 8, 80, 1.5, 12), spectre(n, 60, 450, 1.1, 13)
    ms = doux(0.35, 1.15, spectre(n, 3, 16, 1.5, 14) + 0.2 * m)       # coussins de mousse
    tr = doux(0.45, 1.2, spectre(n, 3, 12, 1.5, 15) - 0.6 * ms)       # nappes de trèfle
    nu_ = doux(0.8, 1.7, spectre(n, 3, 16, 1.5, 16) - 0.5 * ms - 0.5 * tr)  # terre à nu
    [d1, _], di, _ = cellules(n, 14000, 17)
    [e1, _], ei, _ = cellules(n, 90000, 18)
    dome = np.sqrt(np.clip(1 - (d1 * np.sqrt(14000) * 0.95) ** 2, 0, 1))
    brin = np.clip(1 - e1 * np.sqrt(90000) * 1.15, 0, 1)
    re = np.random.default_rng(19).random(90000)
    h = 0.013 * g + 0.004 * m + 0.0010 * f + ms * (0.008 + 0.007 * dome + 0.004 * brin * re[ei])
    terre = np.array([.062, .047, .033], F) * (1 + 0.25 * m + 0.15 * f)[..., None]
    vm = melange(np.array([.030, .042, .014], F) * np.ones((n, n, 1), F), np.array([.090, .110, .034], F), np.clip(0.4 * dome + 0.6 * brin * re[ei], 0, 1))
    alb = np.maximum(melange(terre, vm, ms), 0.022).astype(F)
    h = h.astype(F)
    am = Amas()
    # sens du couché : un champ lent, comme peigné par le vent et les pas
    a1, a2 = spectre(n, 1, 5, 1.8, 21), spectre(n, 1, 5, 1.8, 22)
    champ = np.arctan2(a1 + 0.5, a2 + 0.3).astype(F)

    def az(x, y, s):
        return echantillon(champ, x, y, TAILLE) + r.normal(0, s, len(x))
    # paillis : brins morts plaqués au sol
    x, y = semis(r, 15000, np.clip(1 - 0.8 * ms, 0, 1))
    k = len(x)
    c = np.array([[.150, .118, .070], [.105, .080, .050], [.200, .165, .105], [.080, .066, .044]])[r.integers(4, size=k)] * r.uniform(0.6, 1.1, (k, 1))
    poser_brins(am, r, h, x, y, az(x, y, 0.9), r.uniform(0.04, 0.13, k), r.uniform(0.0018, 0.0042, k), c * 0.75, c, 0.15, 0.6, 6)
    dv = np.clip(1 - 0.72 * ms - 0.45 * tr - 0.80 * nu_, 0.05, 1) * (0.55 + 0.45 * doux(-1, 0.6, spectre(n, 8, 40, 1.3, 23)))
    ton = spectre(n, 2, 12, 1.5, 24)
    for nb, l0, l1, dr, tb, dz in ((15000, 0.030, 0.080, 0.55, 1.2, 0.0), (17000, 0.045, 0.120, 0.75, 1.8, 0.004), (7000, 0.06, 0.15, 0.95, 2.1, 0.008)):
        x, y = semis(r, nb, dv)
        k = len(x)
        u = np.clip(0.5 + 0.28 * echantillon(ton, x, y, TAILLE) + r.normal(0, 0.22, k), 0, 1)[:, None]
        c1 = np.array([.066, .088, .034]) * (1 - u) + np.array([.132, .145, .060]) * u
        c1 = c1 * r.uniform(0.72, 1.22, (k, 1))
        jaune = (r.random(k) < 0.20)[:, None]
        c1 = np.where(jaune, np.array([.215, .182, .100]) * r.uniform(0.7, 1.1, (k, 1)), c1)
        c0 = c1 * 0.50 + np.array([.024, .021, .010])
        pointe = (r.random(k) < 0.22)[:, None]
        c1 = np.where(pointe, c1 * 0.4 + np.array([.17, .135, .075]) * 0.6, c1)
        poser_brins(am, r, h, x, y, az(x, y, 0.55), r.uniform(l0, l1, k), r.uniform(0.0022, 0.0048, k), c0, c1, dr, tb, 7, dz)
    x, y = semis(r, 2700, tr * 0.93 + 0.07)
    trefles(am, r, h, x, y, r.uniform(0.006, 0.0125, len(x)))
    dire("herbe : brins posés", am.n)
    poser_feuilles(am, r, h + 0.020, 70, 0.038, 0.072, ["hetre", "aulne", "saule", "chene"], 0.006, 0.95)
    poser_brindilles(am, r, h + 0.008, 16, 0.06, 0.25, 0.0012, 0.003)
    poser_cailloux(am, r, h, alb, 60, 0.008, 0.026, 3, 0.6, (0.35, 0.6), clair=0.85)
    return livrer("herbe", am, h, alb, touffes=0.8)


def chemin():
    r = np.random.default_rng(303)
    n = N
    g, m, f = spectre(n, 1.5, 10, 1.7, 31), spectre(n, 10, 90, 1.5, 32), spectre(n, 60, 450, 1.0, 33)
    [d1, d2], gi, _ = cellules(n, 700, 34, wx=0.006 * m, wy=0.006 * spectre(n, 10, 90, 1.5, 35))
    fente = np.clip(1 - (d2 - d1) * np.sqrt(700) / 0.055, 0, 1) * doux(0.2, 1.0, spectre(n, 3, 14, 1.5, 36))
    h = 0.0065 * g + 0.0016 * m + 0.0007 * f - 0.004 * fente
    t = doux(-1.8, 1.8, 0.45 * g + 0.40 * m + 0.6 * f)
    alb = melange(np.array([.094, .076, .056], F) * np.ones((n, n, 1), F), np.array([.158, .131, .100], F), t)
    alb = alb * (1 + 0.09 * f)[..., None] * (1 - 0.45 * fente)[..., None]
    alb, h = np.maximum(alb, 0.035).astype(F), h.astype(F)
    am = Amas()
    dg = 0.22 + 0.78 * doux(-0.6, 1.1, spectre(n, 2, 14, 1.4, 38))
    poser_cailloux(am, r, h, alb, 42000, 0.0013, 0.0040, 1, 0.25, (0.30, 0.65), dg, clair=0.92)
    poser_cailloux(am, r, h, alb, 9000, 0.0038, 0.0080, 1, 0.45, (0.32, 0.70), dg, clair=0.92)
    poser_cailloux(am, r, h, alb, 3600, 0.0070, 0.0130, 2, 0.40, (0.35, 0.72), dg, clair=0.92)
    poser_cailloux(am, r, h, alb, 1000, 0.0120, 0.0260, 3, 0.60, (0.46, 0.78), 0.35 + 0.65 * dg, clair=0.92, incl=0.14)
    poser_cailloux(am, r, h, alb, 170, 0.024, 0.062, 4, 0.75, (0.60, 0.82), clair=0.95, incl=0.08, pui=1.5, tapis=0.28)
    poser_brindilles(am, r, h, 26, 0.05, 0.22, 0.0010, 0.0032)
    poser_brindilles(am, r, h, 200, 0.012, 0.05, 0.0006, 0.0011)
    poser_feuilles(am, r, h, 20, 0.032, 0.060, ["hetre", "saule", "saule", "chene"], 0.002, 0.95, 0.4)
    touffe = doux(1.1, 1.9, spectre(n, 4, 22, 1.4, 39))
    x, y = semis(r, 1700, touffe + 0.004)
    k = len(x)
    c = np.array([.078, .092, .036]) * r.uniform(0.7, 1.3, (k, 1))
    c = np.where((r.random(k) < 0.4)[:, None], np.array([.175, .145, .088]) * r.uniform(0.6, 1.1, (k, 1)), c)
    poser_brins(am, r, h, x, y, r.uniform(0, 6.28, k), r.uniform(0.02, 0.07, k), r.uniform(0.0018, 0.0035, k), c * 0.6, c, 0.6, 1.4)
    return livrer("chemin", am, h, alb)


if __name__ == "__main__":
    for nom in sys.argv[1:] or ["boue", "herbe", "chemin"]:
        globals()[nom]()
        apercu(nom)
        apercu(nom, 1, f"{TEMP}/apercu-{nom}-1.png")
