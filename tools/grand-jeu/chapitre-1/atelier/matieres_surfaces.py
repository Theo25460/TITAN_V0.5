"""Bois, roche, écorce : surfaces sculptées couche par couche en relief dense (2048 x 2048), puis réduites."""
import sys

import numpy as np

from matieres_commun import *

N = 2048


def sortir(nom, alb, rel_mm, taille, portee=48, petit=15):
    mm = taille * 1000 / N
    hpx = (rel_mm / mm).astype(F)
    nor = normales(hpx)
    ao = 0.55 * occlusion(hpx, portee, 12) + 0.45 * occlusion(flou(hpx, 1.2), petit, 8)
    return finir(nom, reduire(alb.astype(F), 1024), reduire(nor, 1024), reduire(rel_mm.astype(F), 1024) / 1000, taille, reduire(ao, 1024))


def bois():
    n, T = N, 1.6
    mm = T * 1000 / n
    r = np.random.default_rng(505)
    Y, X = np.mgrid[0:n, 0:n].astype(F)
    u = X / n
    lent = spectre(n, 1, 6, 1.6, 1, etire=(1.0, 0.6))
    v5 = Y / n * 5
    k = np.floor(v5).astype(int) % 5
    lv = (v5 - np.floor(v5) - 0.5)            # -0.5..0.5 dans la planche
    larg = 320.0                              # mm
    vm = lv * larg
    um = u * T * 1000
    phi = np.zeros((n, n), F)                 # coordonnée de cerne (mm)
    ndist = np.full((n, n), 9.0, F)           # distance au noeud, en rayons
    fibre_y = np.zeros((n, n), F)
    noeuds = []
    for b in range(5):
        m = k == b
        vc, d0 = r.uniform(-90, 90), r.uniform(20, 120)
        a1, p1, a2, p2 = r.uniform(18, 55), r.uniform(0, 6.28), r.uniform(5, 16), r.uniform(0, 6.28)
        prof = d0 + a1 * np.cos(2 * np.pi * u[m] + p1) + a2 * np.cos(4 * np.pi * u[m] + p2) + 5 * lent[m]
        v_ = vm[m] - vc + 5 * lent[m]
        psi = vm[m].copy() + 3 * lent[m]
        nd = np.full(m.sum(), 9.0, F)
        for _ in range(r.integers(1, 4)):
            ku, kv, a = r.uniform(0, 1600), r.uniform(-115, 115), r.uniform(9, 23)
            du = (um[m] - ku + 800) % 1600 - 800
            dv = vm[m] - kv
            q = np.sqrt((du * 0.42) ** 2 + dv ** 2) / a
            f = np.where(q > 1, 1 / np.maximum(q, 1) ** 2, 1) * np.exp(-np.maximum(q - 1, 0) / 3.2)
            v_ = v_ - dv * f
            psi = psi - dv * f
            nd = np.minimum(nd, np.sqrt((du * 0.80) ** 2 + dv ** 2) / a)
            noeuds.append((b, ku, kv, a))
        R = np.sqrt(v_ ** 2 + np.maximum(prof, 6) ** 2)
        phi[m] = R + 53 * b * 7
        fibre_y[m] = psi + 400 * b
        ndist[m] = nd
    fib0 = spectre(n, 20, 300, 0.8, 27, etire=(24, 1))
    # profil des cernes : bois tendre clair, bois dur sombre et saillant, espacement irrégulier
    L = 4096
    pr = np.random.default_rng(7)
    pas = np.cumsum(pr.gamma(6.0, 1 / 6.0, 900) * 5.2)
    q = np.searchsorted(pas, phi.ravel()).reshape(n, n)
    deb = np.concatenate([[0], pas])[q]
    t = np.clip((phi - deb) / np.maximum(pas[np.minimum(q, 899)] - deb, 1e-3), 0, 1)
    dur = np.clip(t, 0, 1) ** 3.2 * doux(1.0, 0.90, t)
    force = pr.uniform(0.25, 1.0, 901)[q] * (0.75 + 0.25 * np.clip(fib0, -1, 1))
    dur = dur * force
    # fibres qui suivent le fil
    f1 = spectre(n, 40, 1000, 0.42, 11, etire=(60, 1))
    f2 = spectre(n, 6, 300, 1.0, 12, etire=(30, 1))
    my = (fibre_y * n / 1600 * 1.0) % n
    fib = cv2.remap(np.pad(f1, ((0, 1), (0, 0)), mode="wrap"), X, my.astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    lar = cv2.remap(np.pad(f2, ((0, 1), (0, 0)), mode="wrap"), X, my.astype(F), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    ab = np.array([0.13, 0.71, 0.37, 0.90, 0.55]) + r.normal(0, 0.02, 5)
    # fentes de séchage : elles suivent le fil, s'effilent aux deux bouts, partent souvent d'un about
    fente = np.zeros((n, n), F)
    trem = spectre(n, 6, 260, 1.25, 13, etire=(1, 0.2))[0] * 1.1
    trem2 = spectre(n, 3, 40, 1.5, 14, etire=(1, 0.2))[7] * 3.0
    for b in range(5):
        m = np.nonzero(k[:, 0] == b)[0]
        fy, uu, nd_ = fibre_y[m] - 400 * b, um[m], ndist[m]
        for j in range(15):
            long_ = r.uniform(60, 240) if j > 5 else r.uniform(240, 700)
            if j % 3 == 0:
                u0 = ab[b] * 1600 + (0 if r.random() < 0.5 else -long_)
                pic = 0.05 if u0 >= ab[b] * 1600 - 1 else 0.95
            else:
                u0, pic = r.uniform(0, 1600), r.uniform(0.3, 0.7)
            y0, wm = r.uniform(-140, 140), (r.uniform(1.0, 2.4) if j <= 5 else r.uniform(0.45, 1.2))
            t_ = ((uu - u0) % 1600) / long_
            prof_ = np.where(t_ < 1, np.minimum(t_ / pic, (1 - t_) / (1 - pic)), 0)
            w_ = wm * np.clip(prof_, 0, 1) ** 0.7 * (1 + 0.35 * np.roll(trem, 91 * j)[None])
            dd = np.abs(fy - y0 - np.roll(trem2, 137 * j + 500 * b)[None] - np.roll(trem, 211 * j)[None])
            fente[m] = np.maximum(fente[m], np.clip(1.25 - dd / np.maximum(w_, 1e-3), 0, 1) * (w_ > 0.05) * (nd_ > 1.15))
    fin = spectre(n, 60, 900, 0.8, 15)
    moyen = spectre(n, 8, 90, 1.5, 16)
    dedans = doux(1.05, 0.92, ndist)
    # noeud : cernes serrés, fendu en étoile
    kn = 0.5 + 0.5 * np.cos(ndist * 24 + moyen)
    for b, ku, kv, a in noeuds:   # étoile de retrait au coeur du noeud
        m = np.nonzero(k[:, 0] == b)[0]
        dx_ = ((um[m] - ku + 800) % 1600 - 800) * 0.8 + 0.6 * moyen[m]
        dy_ = vm[m] - kv + 0.6 * fin[m]
        ra = np.hypot(dx_, dy_)
        for an in r.uniform(0, np.pi, 3):
            e_ = np.abs(dx_ * np.sin(an) - dy_ * np.cos(an))
            fente[m] = np.maximum(fente[m], np.clip(1.2 - e_ / np.maximum(0.9 * (1 - ra / (a * r.uniform(0.6, 0.95))), 1e-3), 0, 1) * (ra < a * 0.9))

    decal = r.normal(0, 2.6, 5)[k]
    tuil = r.normal(0, 2.2, 5)[k]
    rel = decal + tuil * (lv * 2) ** 2 * 1.2 + 1.2 * lent + 0.95 * dur + 0.50 * fib * (1 - 0.5 * dedans) + 0.55 * lar + 0.15 * fin
    rel = rel + dedans * (1.3 + 0.35 * kn) - 0.9 * np.exp(-((ndist - 1.08) / 0.10) ** 2) - 6.5 * fente
    # chants et jours entre planches
    onde = 2.3 * spectre(n, 3, 40, 1.4, 17, etire=(5, 1)) + 0.7 * fib - 9 * doux(1.6, 2.6, spectre(n, 6, 60, 1.4, 37, etire=(3, 1)))
    jour = r.uniform(3.0, 7.5, 5)
    bh = (lv + 0.5) * larg - jour[k] + onde          # distance au chant haut
    bb = (0.5 - lv) * larg - jour[(k + 1) % 5] + onde
    bord = np.minimum(bh, bb)
    # abouts : un joint par planche, décalé
    da = np.abs((u - ab[k] + 0.5) % 1 - 0.5) * 1600 - 3.4 + 1.9 * spectre(n, 20, 400, 1.0, 18, etire=(1, 6))
    bord = np.minimum(bord, da * 1.2)
    chant = np.clip(bord / 6.0, 0, 1)
    rel = rel - 4.5 * (1 - np.sqrt(1 - (1 - chant) ** 2 + 1e-6))
    vide = doux(0.8, -0.8, bord)
    rel = rel * (1 - vide) + (-19 + 1.5 * moyen) * vide

    gris, brun = np.array([.225, .205, .178], F), np.array([.150, .112, .078], F)
    use = np.clip(0.66 + 0.20 * lent + 0.16 * moyen + r.normal(0, 0.16, 5)[k] + 0.10 * lar, 0, 1)
    alb = melange(brun, gris, use)
    alb = alb * (1 - 0.46 * dur + 0.25 * np.clip(fib, -2.2, 2.4) + 0.10 * lar + 0.05 * fin)[..., None] * r.uniform(0.80, 1.12, 5)[k][..., None]
    nb = np.array([.092, .058, .036], F) * (0.80 + 0.42 * kn)[..., None]
    alb = melange(alb, nb, dedans * 0.82)
    alb = alb * (1 - 0.28 * np.exp(-np.maximum(ndist - 1, 0) / 0.55) * (1 - dedans))[..., None]
    alb = melange(alb, np.array([.036, .028, .021], F), np.clip(fente * 1.6, 0, 1) * 0.85)
    sale = doux(16, 1, bord + 4 * moyen) * 0.55
    alb = melange(alb, np.array([.066, .058, .040], F), sale)
    alg = doux(0.5, 1.8, spectre(n, 3, 20, 1.5, 19, etire=(2.5, 1)) + 0.3 * moyen) * 0.30
    alb = melange(alb, np.array([.096, .100, .066], F) * (1 + 0.2 * fib)[..., None], alg)
    tache = doux(0.7, 1.8, spectre(n, 3, 30, 1.6, 20, etire=(3, 1)))
    alb = alb * (1 - 0.34 * tache)[..., None]

    # quelques lichens gris et un peu de mousse le long des jours
    alb, rel = lichens(alb, rel, doux(2, 9, bord) * (1 - np.clip(2 * fente, 0, 1)), moyen, fin, (
        (420, 0.0110, (.255, .262, .215), 0.35, 0.5), (700, 0.0058, (.225, .235, .185), 0.1, 0.4), (260, 0.0065, (.240, .170, .060), 1.0, 0.4)), 81, 60000)
    mq = doux(0.0, 1.0, 0.9 * spectre(n, 2, 12, 1.4, 38) + 1.1 * doux(20, 0, bord) + 0.3 * moyen - 1.75)
    alb, rel = mousse(alb, rel, mq, 39, 0.30, 26000, 110000)

    # clous forgés rouillés et coulures le long du fil
    clous = []
    for b in range(5):
        for lu in (0.18, 0.68):
            for s in (-1, 1):
                clous.append((b, (lu + r.normal(0, 0.006)) * 1600, s * r.uniform(82, 118), r.uniform(5.8, 8.2)))
        for s in (-1, 1):
            for e in (-26, 26):
                clous.append((b, (ab[b] * 1600 + e + r.normal(0, 4)) % 1600, s * r.uniform(75, 120), r.uniform(5.4, 7.2)))
    for b, cu, cv, a in clous:
        cy, cx = (b + 0.5) * 320 + cv, cu
        R = 150
        iy = np.arange(int((cy - 45) / mm), int((cy + 45) / mm)) % n
        ix = np.arange(int((cx - R) / mm), int((cx + R) / mm))
        gx_ = ix * mm - cx
        gy_ = np.arange(int((cy - 45) / mm), int((cy + 45) / mm)) * mm - cy
        G, H_ = np.meshgrid(gx_, gy_)
        S = np.ix_(iy, ix % n)
        th = np.arctan2(H_, G)
        ra = a * (1 + 0.09 * np.cos(4 * th + cu) + 0.05 * np.cos(3 * th + cv))
        q = np.sqrt(G ** 2 + H_ ** 2) / ra
        tr = np.exp(-(np.abs(G) / 58) ** 1.2 - (np.abs(H_ + 0.6 * fib[S]) / (4.2 + 0.02 * np.abs(G))) ** 2) * (0.75 + 0.35 * np.clip(fib[S], -1, 1))
        alb[S] = melange(alb[S], np.array([.050, .040, .036], F), np.clip(tr, 0, 1) * 0.75)
        hal = np.exp(-(np.maximum(q - 1, 0) / 0.7) ** 2)
        alb[S] = melange(alb[S], np.array([.105, .050, .024], F), hal * 0.7)
        rel[S] -= 1.8 * np.exp(-(np.maximum(q - 1, 0) / 0.8) ** 2)
        tete = doux(1.04, 0.90, q)
        rel[S] = rel[S] * (1 - tete) + tete * (rel[S].mean() + 2.4 * np.sqrt(np.clip(1.15 - q ** 2, 0, 2)) + 0.35 * fin[S] + 0.4 * moyen[S])
        rou = np.array([.098, .046, .024], F) * (1 + 0.28 * fin[S] + 0.25 * moyen[S])[..., None]
        alb[S] = melange(alb[S], np.clip(rou, 0.02, 0.2), tete)
    alb = melange(alb, np.array([.022, .018, .014], F), vide * 0.92)
    return sortir("bois", alb, rel, T, 36)


def facettes(n, nb, graine, etire, pente, dec, wx, wy, creux, k=5):
    """Surface à pans : maximum de plans inclinés portés par des germes. Renvoie relief et distance aux arêtes."""
    r = np.random.default_rng(graine)
    p = r.random((nb, 2))
    boite = np.array([1 / etire[0], 1 / etire[1]])
    arbre = cKDTree(np.minimum(p * boite, boite * (1 - 1e-9)), boxsize=boite)
    m = n // 2
    y, x = (np.mgrid[0:m, 0:m].astype(F) + 0.5) / m
    x, y = (x + wx[::2, ::2]) % 1, (y + wy[::2, ::2]) % 1
    q = np.stack([x.ravel() * boite[0], y.ravel() * boite[1]], 1)
    _, i = arbre.query(np.minimum(q, boite * (1 - 1e-9)), k=k, workers=2)
    g = r.normal(0, pente, (nb, 2))
    o = r.normal(0, dec, nb)
    haut = None
    sec = None
    for j in range(k):
        a = i[:, j]
        dx = (x.ravel() - p[a, 0] + 0.5) % 1 - 0.5
        dy = (y.ravel() - p[a, 1] + 0.5) % 1 - 0.5
        h = o[a] + g[a, 0] * dx + g[a, 1] * dy - creux * ((dx * boite[0]) ** 2 + (dy * boite[1]) ** 2)
        if haut is None:
            haut, sec = h, np.full_like(h, -1e9)
        else:
            sec = np.where(h > haut, haut, np.maximum(sec, h))
            haut = np.maximum(haut, h)
    f = lambda a: cv2.resize(np.pad(a.reshape(m, m).astype(F), 2, mode="wrap"), ((m + 4) * 2, (m + 4) * 2), interpolation=cv2.INTER_LINEAR)[4:-4, 4:-4]
    return f(haut), f(haut - sec)


def pans(n, nb, graine, etire, pente, dec, wx, wy, creux, k=6):
    """Facettes à arêtes vives (minimum de plans) : l'opposé des coussins de facettes()."""
    h, e = facettes(n, nb, graine, etire, pente, dec, wx, wy, creux, k)
    return -h, e


def roche():
    n, T = N, 3.0
    mm = T * 1000 / n
    Y, X = np.mgrid[0:n, 0:n].astype(F) / n
    w1, w2 = spectre(n, 2, 24, 1.8, 1) * 0.0060, spectre(n, 2, 24, 1.8, 2) * 0.0060
    v1, v2 = spectre(n, 16, 260, 1.35, 3) * 0.0013, spectre(n, 16, 260, 1.35, 4) * 0.0013
    # grands blocs, puis pans d'éclatement de plus en plus petits ; Y ou X ajoutés : familles de cassures obliques
    A, _ = facettes(n, 13, 10, (1.0, 1.5), 210, 30, w1 + v1 + Y, w2 + v2, 700)
    B, eb = pans(n, 90, 11, (1.0, 1.7), 330, 15, w1 + v1 + Y, w2 + v2, 500)
    C, ec = pans(n, 900, 12, (1.7, 1.0), 380, 5.0, w1 + v1 * 1.3, w2 + v2 * 1.3 + X, 1500)
    D, ed = pans(n, 9000, 13, (1.2, 1.0), 330, 1.5, v1 + Y, v2, 4000)
    gros, moyen, fin = spectre(n, 2, 20, 1.8, 5), spectre(n, 12, 140, 1.5, 6), spectre(n, 60, 700, 1.1, 7)
    grain = spectre(n, 90, 1000, 0.75, 8)
    casse = doux(-0.6, 0.8, spectre(n, 2, 10, 1.5, 9))        # zones fraîchement cassées, zones polies par l'eau
    rel = 0.85 * A + B * (0.75 + 0.45 * casse) + C * (0.35 + 0.85 * casse) + D * (0.25 + 0.75 * casse) + 5 * gros + 1.5 * moyen + 0.62 * fin + 0.26 * grain
    # ressauts : dalles décalées le long de cassures presque droites, ouvertes par endroits seulement
    ouv = spectre(n, 3, 14, 1.4, 23)
    [f1, f2], fi, _ = cellules(n, 9, 21, etire=(1.0, 2.6), wx=w1 * 1.2 + v1 + Y, wy=w2 + v2)
    [g1, g2], gi, _ = cellules(n, 26, 22, etire=(3.0, 1.0), wx=w1 + v1, wy=w2 * 1.2 + v2 + X)
    d1, d2 = (f2 - f1) * T * 500, (g2 - g1) * T * 500
    h1, h2 = np.random.default_rng(31).normal(0, 17, 9), np.random.default_rng(32).normal(0, 9, 26)
    rel = rel + h1[fi] + h2[gi]
    fis = np.clip(1 - d1 / (2.0 + 7 * np.clip(ouv, 0, 1.5)), 0, 1) ** 0.7 * doux(-0.7, 0.3, ouv)
    fis2 = np.clip(1 - d2 / (1.2 + 3.5 * np.clip(-ouv, 0, 1.2)), 0, 1) ** 0.8 * doux(0.5, -0.4, ouv)
    ea_ = doux(2.6, 0.2, eb) * doux(0.3, 1.0, spectre(n, 4, 20, 1.4, 24)) * casse
    rel = rel - 34 * fis - 15 * fis2 - 5 * ea_
    fl, fl2 = flou(rel, 6), flou(rel, 26)
    cav, cav2 = np.clip((fl - rel) / 5, -1, 1), np.clip((fl2 - rel) / 20, -1, 1)

    base = melange(np.array([.150, .143, .132], F), np.array([.212, .200, .182], F), doux(-1.3, 1.3, 0.8 * gros + 0.5 * moyen))
    base = melange(base, np.array([.182, .154, .120], F), doux(0.1, 1.7, spectre(n, 2, 26, 1.5, 41)) * 0.65)
    base = base * (1 + 0.10 * np.random.default_rng(33).normal(size=9)[fi] + 0.07 * np.random.default_rng(34).normal(size=26)[gi])[..., None]
    [s1, s2], si, _ = cellules(n, 240000, 42)
    rs = np.random.default_rng(43)
    cris = np.array([[1.30, 1.28, 1.25], [1.42, 1.28, 1.14], [0.42, 0.42, 0.44], [1.0, 1.0, 1.0], [0.88, 0.89, 0.92], [1.08, 1.02, 0.95]], F)[rs.choice(6, 240000, p=[.18, .12, .16, .22, .18, .14])]
    alb = base * (1 + 0.60 * (cris[si] - 1)) * (1 + 0.07 * grain)[..., None]
    alb = alb * (1 - 0.42 * np.clip(cav, 0, 1) + 0.28 * np.clip(-cav, 0, 1))[..., None] * (1 - 0.30 * np.clip(cav2, 0, 1))[..., None]
    # cassures fraîches plus claires sur les arêtes
    alb = alb * (1 + 0.16 * doux(1.4, 0.1, ec) * casse)[..., None]
    rou = doux(1.0, 2.2, spectre(n, 3, 40, 1.5, 44, etire=(1, 1.6)) + 0.6 * cav2)
    alb = melange(alb, alb * np.array([1.15, .86, .60], F), rou * 0.65)
    coul = doux(0.9, 2.2, spectre(n, 4, 70, 1.35, 45, etire=(1, 6)) + 0.6 * gros)
    alb = alb * (1 - 0.34 * coul)[..., None]
    alb = melange(alb, np.array([.040, .034, .027], F), np.clip(fis * 1.3 + fis2 * 0.9, 0, 1) * 0.85)
    permis = (1 - np.clip(fis * 3 + fis2 * 2, 0, 1)) * (1 - 0.8 * coul)
    alb, rel = lichens(alb, rel, permis, moyen, fin, (
        (700, 0.0165, (.275, .283, .235), -0.2, 1.2), (1700, 0.0070, (.230, .240, .190), -0.5, 0.9), (500, 0.0080, (.245, .175, .060), 0.75, 0.9),
        (1500, 0.0065, (.048, .047, .044), -0.8, 0.4)), 61)
    bl = flou(rel, 7)
    versant = (np.roll(bl, -6, 0) - np.roll(bl, 6, 0)) / (12 * mm)   # >0 : dessus tourné vers le ciel
    mq = doux(0.0, 0.9, 0.80 * spectre(n, 2, 12, 1.4, 71) + 1.3 * np.clip(cav2, -0.5, 1) + 0.8 * np.clip(versant, -1, 1.2) + 0.35 * moyen - 1.45)
    alb, rel = mousse(alb, rel, mq, 72, 0.9, 42000, 170000)
    return sortir("roche", alb, rel, T, 48)


def ecorce():
    n, T = N, 1.0
    w1 = spectre(n, 2, 14, 1.8, 1) * 0.0075 + spectre(n, 14, 200, 1.5, 2, etire=(1, 2.2)) * 0.0024
    w2 = spectre(n, 2, 24, 1.6, 3) * 0.016
    [f1, f2], ci, _ = cellules(n, 190, 4, etire=(1.0, 5.2), wx=w1, wy=w2)
    d = 1.55 * (f2 - f1) / (f2 + f1 + 1e-6)      # rapport : chaque cellule a son sillon, petite ou grande
    r = np.random.default_rng(5)
    fil = spectre(n, 20, 900, 0.85, 6, etire=(1, 16))
    larg = spectre(n, 6, 120, 1.2, 7, etire=(1, 9))
    moyen, fin = spectre(n, 6, 90, 1.5, 8), spectre(n, 60, 800, 1.0, 9)
    d = d + 0.055 * larg + 0.030 * fil
    lar = r.uniform(0.30, 0.56, 190)[ci]
    # sillon en fuseau au coeur de la cellule, crêtes entrelacées sur les bords
    cre = 1 - doux(lar * 0.35, lar * 1.9, d)
    prof = r.uniform(13, 25, 190)[ci]
    rel = -prof * (1 - cre) ** 0.75 - 3.5 * doux(0.75, 1.0, 1 - cre)
    # la crête : liège feuilleté, plaques décollées, fentes en travers
    [p1, p2], pi, _ = cellules(n, 2600, 10, etire=(1.0, 3.4), wx=w1 * 1.2 + 0.0016 * fil, wy=w2 + 0.0030 * larg)
    kp = np.sqrt(2600 * 3.4)
    ecaille = (p2 - p1) * kp
    niv = r.normal(0, 1, 2600)[pi]
    rel = rel + cre * (1.7 * niv + 1.5 * doux(0, 0.35, ecaille)) - (1 - cre) * 0.8 * niv
    trav = spectre(n, 8, 200, 1.4, 11, etire=(5, 1))
    ft = np.clip(1 - np.abs(trav) / 0.10, 0, 1) * doux(0.2, 1.1, spectre(n, 5, 40, 1.4, 12))
    rel = rel - 3.4 * ft * cre + 0.55 * fil * (0.7 + 0.4 * cre) + 1.1 * larg + 0.32 * fin + 1.8 * spectre(n, 1.5, 8, 1.6, 13)

    gris = melange(np.array([.150, .132, .110], F), np.array([.205, .190, .165], F), doux(-1.2, 1.2, moyen + 0.5 * larg))
    fond = melange(np.array([.042, .032, .024], F), np.array([.086, .065, .047], F), doux(-1.2, 1.2, fil + 0.6 * larg))
    alb = melange(fond, gris, doux(0.18, 0.95, cre + 0.12 * fil + 0.06 * niv))
    alb = alb * (1 + 0.15 * fil + 0.11 * fin + 0.10 * niv * cre)[..., None]
    fl = flou(rel, 5)
    cav = np.clip((fl - rel) / 2.6, -1, 1)
    alb = alb * (1 - 0.40 * np.clip(cav, 0, 1) + 0.24 * np.clip(-cav, 0, 1))[..., None]
    alb = melange(alb, np.array([.050, .036, .026], F), ft * cre * 0.7)
    alg = doux(0.2, 1.7, spectre(n, 2, 14, 1.5, 21) + 0.35 * moyen) * cre
    alb = melange(alb, np.array([.115, .128, .078], F) * (1 + 0.15 * fil)[..., None], alg * 0.50)
    alb, rel = lichens(alb, rel, cre * doux(0.5, 0.9, cre), moyen, fin, (
        (260, 0.0180, (.270, .285, .235), 0.1, 0.9), (700, 0.0080, (.225, .235, .185), -0.1, 0.7), (260, 0.0090, (.240, .170, .055), 0.9, 0.7)), 31, 26000)
    mq = doux(0.0, 1.0, 1.0 * spectre(n, 1.5, 7, 1.6, 41) + 0.4 * np.clip(cav, 0, 1) + 0.35 * moyen - 1.45) * 0.9
    alb, rel = mousse(alb, rel, mq, 42, 0.50, 16000, 80000)
    return sortir("ecorce", alb, rel, T, 64, 20)


if __name__ == "__main__":
    for nom in sys.argv[1:] or ["bois", "roche", "ecorce"]:
        globals()[nom]()
        apercu(nom)
        apercu(nom, 1, f"{TEMP}/apercu-{nom}-1.png")
