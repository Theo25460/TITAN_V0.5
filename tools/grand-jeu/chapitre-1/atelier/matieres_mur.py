"""Mur de moellons : chaque pierre est un bloc taillé (plans de coupe, chants usés, éclats), posé dans un lit de terre et de mortier."""
import numpy as np

from matieres_commun import *
from matieres_surfaces import pans

TAILLE = 3.0
N = 2048


def empiler(gx, gy, r):
    """Pave une grille torique de rectangles inégaux, sans croix ni long joint droit."""
    occ = -np.ones((gy, gx), int)
    pierres = []

    def poser(x, y, w, h):
        ys, xs = np.arange(y, y + h) % gy, np.arange(x, x + w) % gx
        if (occ[np.ix_(ys, xs)] >= 0).any():
            return False
        # refuse les joints verticaux qui se prolongent
        occ[np.ix_(ys, xs)] = len(pierres)
        pierres.append((x, y, w, h))
        return True

    for (w, h), nb in [((6, 3), 3), ((5, 3), 5), ((4, 3), 5), ((5, 2), 9), ((4, 2), 14), ((3, 3), 5), ((3, 2), 18), ((2, 2), 10), ((4, 1), 8), ((2, 3), 4)]:
        for _ in range(nb * 14):
            if nb <= 0:
                break
            if poser(r.integers(gx), r.integers(gy), w, h):
                nb -= 1
    for w, h in [(3, 2), (2, 2), (4, 1), (3, 1), (2, 1), (1, 2), (1, 1)]:
        ordre = r.permutation(gx * gy)
        for c in ordre:
            y, x = divmod(int(c), gx)
            if occ[y, x] < 0:
                poser(x, y, w, h)
    return pierres


def mur(graine=11):
    r = np.random.default_rng(graine)
    n = N
    mm = TAILLE * 1000 / n  # mm par pixel
    gx, gy = 28, 25
    pierres = empiler(gx, gy, r)
    dire("pierres", len(pierres))
    lx = np.concatenate([[0], np.cumsum(r.uniform(0.75, 1.3, gx))]); lx = lx / lx[-1] * n
    ly = np.concatenate([[0], np.cumsum(r.uniform(0.75, 1.3, gy))]); ly = ly / ly[-1] * n

    # déformation commune des lits : les pierres voisines s'épousent
    wx = spectre(n, 2, 9, 1.6, 1) * 11 + spectre(n, 12, 60, 1.6, 2) * 2.6
    wy = spectre(n, 2, 7, 1.6, 3) * 13 + spectre(n, 12, 60, 1.6, 4) * 2.6
    fin = spectre(n, 40, 420, 1.35, 5)
    moyen = spectre(n, 10, 120, 1.7, 6)
    gros = spectre(n, 3, 30, 1.9, 7)
    eclat = 1 - np.abs(spectre(n, 14, 200, 1.6, 8))
    couche = spectre(n, 10, 300, 1.5, 9, etire=(9, 1))
    grain = spectre(n, 90, 1000, 0.75, 10)
    # éclats de taille : petites facettes à arêtes vives, dosées pierre par pierre
    b1_, b2_ = spectre(n, 12, 140, 1.7, 91) * 0.0011, spectre(n, 12, 140, 1.7, 92) * 0.0011
    ecl1, ar1 = pans(n, 1300, 93, (1.35, 1.0), 270, 1.6, b1_, b2_, 5200)
    ecl2, ar2 = pans(n, 14000, 94, (1.2, 1.0), 250, 0.45, b1_, b2_, 15000)
    ecl1, ecl2 = ecl1 - ecl1.mean(), ecl2 - ecl2.mean()
    tache = spectre(n, 6, 90, 1.5, 12)

    H = np.full((n, n), -1e3, F)       # hauteur en mm
    D = np.full((n, n), -1e3, F)       # distance au chant (px), + dedans
    ID = np.zeros((n, n), np.int32)

    formes = []
    for k, (cx, cy, w, h) in enumerate(pierres):
        x0, x1 = lx[cx], lx[(cx + w) % gx] + (n if cx + w >= gx else 0)
        y0, y1 = ly[cy], ly[(cy + h) % gy] + (n if cy + h >= gy else 0)
        formes.append((x0, x1, y0, y1, 1.0))

    def tailler(k, x0, x1, y0, y1, cale=False, ang0=0.0):
        W, Hh = x1 - x0, y1 - y0
        c = np.array([(x0 + x1) / 2, (y0 + y1) / 2])
        petit = min(W, Hh)
        m = 26
        X = np.arange(int(np.floor(x0)) - m, int(np.ceil(x1)) + m)
        Y = np.arange(int(np.floor(y0)) - m, int(np.ceil(y1)) + m)
        ix = np.ix_(Y % n, X % n)
        ox, oy = r.integers(n, size=2)
        jx = np.ix_((Y + oy) % n, (X + ox) % n)
        px = X[None] + wx[ix] - c[0]
        py = Y[:, None] + wy[ix] - c[1]
        joint = r.uniform(3.0, 8.5)
        plans = []
        for a, dd in ((0, W / 2), (np.pi / 2, Hh / 2), (np.pi, W / 2), (1.5 * np.pi, Hh / 2)):
            cote = Hh if a in (0, np.pi) else W
            aa = a + ang0 + r.normal(0, 0.055) * min(1, 160 / cote)
            plans.append((aa, dd - joint * r.uniform(0.5, 1.3)))
        for q in range(4):  # coins abattus, inégaux
            if r.random() < 0.75:
                sx, sy = ((1, 1), (-1, 1), (-1, -1), (1, -1))[q]
                aa = np.arctan2(sy * W, sx * Hh) + r.normal(0, 0.3)
                nx_, ny_ = np.cos(aa), np.sin(aa)
                coin = abs(nx_) * W / 2 + abs(ny_) * Hh / 2
                plans.append((aa + ang0, coin - petit * r.uniform(0.10, 0.34)))
        kk = 0.22  # arrondi des coins
        acc = 0
        dmin = None
        for aa, dd in plans:
            dist = dd - (px * np.cos(aa) + py * np.sin(aa))
            acc = acc + np.exp(-np.clip(kk * dist, -40, 40))
        dist = -np.log(acc) / kk
        # chants rongés
        dist = dist + 2.2 * moyen[jx] + 0.9 * fin[jx] - 5.0 * np.clip(eclat[jx] - 0.72, 0, 1) / 0.28 * r.uniform(0.2, 1.2)
        # face : quelques plans d'éclatement
        face = None
        nb = r.integers(3, 6)
        for _ in range(nb):
            a = r.uniform(0, 2 * np.pi)
            pente = abs(r.normal(0, 0.10)) * mm
            rec = r.uniform(0.0, 0.42) * petit
            pl = -pente * np.maximum(px * np.cos(a) + py * np.sin(a) - rec * r.uniform(-0.6, 1.0), -60)
            face = pl if face is None else np.minimum(face, pl)
        face = face - face.max()
        face = np.maximum(face, -26 - 0.15 * face * 0)
        bombe = r.uniform(2, 9) * (1 - np.clip((px / (W / 2)) ** 2, 0, 1.4) * 0.5 - np.clip((py / (Hh / 2)) ** 2, 0, 1.4) * 0.5)
        s_c = r.random()
        rug = 2.6 * gros[jx] + 1.7 * moyen[jx] + 0.62 * fin[jx] + 0.26 * grain[jx]
        rug = rug * 0.75 + ecl1[jx] * r.uniform(0.25, 1.35) + ecl2[jx] * r.uniform(0.3, 1.2)
        if s_c < 0.30:
            rug = rug * 0.7 + couche[jx] * r.uniform(0.9, 2.0)
        rug = rug - 1.3 * np.clip(eclat[jx] - 0.86, 0, 1) / 0.14 * doux(0.7, 1.4, tache[jx])
        sortie_ = float(np.clip(r.normal(1, 13), -22, 26)) if not cale else r.uniform(-24, -10)
        b = r.uniform(8, 21) * (1 + 0.35 * np.clip(moyen[jx], -1.5, 1.5)) * (0.5 if cale else 1)
        prof = r.uniform(30, 44) * (0.6 if cale else 1)
        u = np.clip(dist / b, 0, 1)
        hh = sortie_ + face + bombe + rug - prof * (1 - np.sqrt(1 - (1 - u) ** 2 + 1e-6))
        hh = np.where(dist > 0, hh, -prof * 1.0 + sortie_ + face + dist * 6)
        v = hh > H[ix]
        H[ix] = np.where(v, hh, H[ix])
        D[ix] = np.where(v, dist, D[ix])
        ID[ix] = np.where(v, k, ID[ix])

    for k, (x0, x1, y0, y1, _) in enumerate(formes):
        tailler(k, x0, x1, y0, y1)
    dire("pierres taillées")
    nb = len(formes)
    # cales : éclats enfoncés dans les vides les plus larges
    creux = flou(np.clip(-D, 0, 40), 5)
    pose = 0
    for _ in range(150):
        i = int(np.argmax(creux))
        y, x = divmod(i, n)
        if creux[y, x] < 5.0:
            break
        w, h = r.uniform(16, 46), r.uniform(11, 24)
        tailler(nb + pose, x - w / 2, x + w / 2, y - h / 2, y + h / 2, cale=True, ang0=r.normal(0, 0.35))
        pose += 1
        yy, xx = np.ogrid[-34:35, -34:35]
        creux[np.ix_((y + yy.ravel()) % n, (x + xx.ravel()) % n)] *= 1 - np.exp(-(xx ** 2 + yy ** 2) / 380.0)
    dire("cales", pose)
    nb += pose

    # lit de terre et de mortier, creusé
    [f1, f2], gid, _ = cellules(n, 26000, 21)
    grav = np.clip(1 - f1 * np.sqrt(26000) * 1.25, 0, 1)
    gr = np.random.default_rng(3).random(26000)
    lit = -47 + 7.5 * gros + 3.0 * moyen + 1.3 * fin + 8 * np.sqrt(grav) * (gr[gid] > 0.62) * gr[gid]
    reste = doux(0.7, 1.6, spectre(n, 3, 20, 1.6, 31) + 0.25 * moyen)  # mortier resté en place par endroits
    lit = lit + 15 * reste
    pierre = doux(-1.5, 1.5, H - lit)
    rel = np.where(H > lit, H, lit)

    # ------------------------------------------------------------ couleur propre (linéaire)
    pal = np.array([[.168, .147, .120], [.212, .191, .160], [.118, .102, .084], [.188, .152, .110], [.145, .138, .125],
                    [.238, .216, .182], [.150, .122, .092], [.182, .170, .150], [.104, .094, .083], [.200, .168, .128]], F)
    c1 = pal[r.integers(len(pal), size=nb)] * r.uniform(0.82, 1.18, (nb, 1))
    c2 = pal[r.integers(len(pal), size=nb)] * r.uniform(0.75, 1.1, (nb, 1))
    gran = r.random(nb)
    t = doux(-0.9, 1.4, tache + 0.5 * moyen)
    alb = c1[ID] * (1 - t[..., None] * 0.65) + c2[ID] * (t[..., None] * 0.65)
    # cristaux : quartz clair, feldspath, mica sombre ; plus ou moins gros selon la pierre
    g = gran[ID]
    rs = np.random.default_rng(95)
    _, k1, _ = cellules(n, 330000, 96)
    _, k2, _ = cellules(n, 90000, 97)
    tons = np.array([1.45, 1.22, 1.0, 1.0, 0.86, 0.46], F)
    v1, v2 = tons[rs.choice(6, 330000, p=[.10, .20, .26, .18, .16, .10])][k1], tons[rs.choice(6, 90000, p=[.06, .20, .30, .22, .16, .06])][k2]
    f1_, f2_ = np.clip(g * 1.3 - 0.15, 0, 1) * 0.62, np.clip(g - 0.55, 0, 1) * 1.1
    alb = alb * ((1 + f1_ * (v1 - 1)) * (1 + f2_ * (v2 - 1)) * (1 + 0.10 * np.clip(grain, -2.5, 2.5) + 0.08 * np.clip(fin, -2, 2)))[..., None]
    alb = alb * (1 + 0.20 * doux(1.3, 0.1, ar1) * doux(-0.5, 1.0, tache) - 0.05)[..., None]      # arêtes d'éclats plus fraîches
    # piqûres
    d3, k3, _ = cellules(n, 22000, 98, k=1)
    pq = rs.random(22000)
    piq = np.clip(1 - d3 * np.sqrt(22000) / (0.42 * pq[k3] + 0.02), 0, 1) * (pq[k3] > 0.62) * doux(0.45, 0.75, g)
    alb = alb * (1 - 0.55 * piq)[..., None]
    rel = rel - 2.6 * piq * pierre
    # veines ferrugineuses
    fer = doux(0.9, 2.0, spectre(n, 4, 60, 1.5, 41, etire=(2.2, 1))) * (g > 0.35)
    alb = melange(alb, alb * np.array([1.25, 0.88, 0.58], F), fer * 0.8)
    veine = np.clip(1 - np.abs(spectre(n, 3, 40, 1.8, 42)) / 0.035, 0, 1) * (g > 0.72)
    alb = melange(alb, np.array([.29, .275, .25], F), veine * 0.55)
    # creux salis, arêtes usées plus claires
    fl = flou(rel, 7)
    cav = np.clip((fl - rel) / 7, -1, 1)
    alb = alb * (1 - 0.42 * np.clip(cav, 0, 1) + 0.24 * np.clip(-cav, 0, 1))[..., None]
    terre = np.array([.074, .059, .043], F) * (1 + 0.22 * fin + 0.25 * moyen)[..., None]
    mort = np.array([.175, .158, .130], F) * (1 + 0.14 * fin + 0.10 * grain + 0.12 * moyen)[..., None]
    joint = melange(terre, mort, np.clip(reste + 0.15 * gros, 0, 1))
    joint = joint * (1 + 0.5 * (gr[gid] - 0.5) * (grav > 0.2))[..., None]
    # la terre déborde sur le bas des chants
    sale = doux(8, -3, D + 3.5 * moyen) * 0.75
    alb = melange(alb, terre * 1.25, sale)
    alb = melange(joint, alb, pierre)

    # coulures d'eau : lentes traînées sombres
    coul = doux(0.6, 2.0, spectre(n, 5, 60, 1.4, 51, etire=(1, 7)) + 0.4 * gros)
    alb = alb * (1 - 0.30 * coul)[..., None]

    alb, rel = lichens(alb, rel, pierre * doux(1, 6, D), moyen, fin, (
        (900, 0.0125, (.295, .300, .250), -0.1, 1.0), (1500, 0.0062, (.245, .252, .200), -0.5, 0.8),
        (420, 0.0085, (.265, .195, .070), 0.75, 0.9), (1100, 0.0055, (.052, .050, .045), -0.6, 0.3)))

    # mousse : dans les joints humides, sur les dessus en saillie, jamais en plein milieu d'une face lisse
    bl = flou(rel, 5)
    dessus = (np.roll(bl, -5, 0) - np.roll(bl, 5, 0)) / (10 * mm)      # >0 : tourné vers le ciel
    pres = doux(26, 2, D)
    zone = spectre(n, 2, 12, 1.4, 71)
    mq = doux(0.0, 0.9, 0.75 * zone + 0.95 * pres + 0.8 * np.clip(dessus, -0.6, 1.2) + 0.40 * moyen - 1.15)
    alb, rel = mousse(alb, rel, mq, 72, 0.95, 42000, 170000)

    # ------------------------------------------------------------ sortie
    hpx = rel / mm
    nor = normales(hpx)
    dire("occlusion")
    ao = 0.55 * occlusion(hpx, 48, 12) + 0.45 * occlusion(flou(hpx, 1.5), 15, 8)
    s = 1024
    return finir("mur", reduire(alb.astype(F), s), reduire(nor, s), reduire(rel.astype(F), s) / 1000, TAILLE, reduire(ao, s))


if __name__ == "__main__":
    mur()
    dire(apercu("mur"), apercu("mur", 1, f"{TEMP}/apercu-mur-1.png"))
