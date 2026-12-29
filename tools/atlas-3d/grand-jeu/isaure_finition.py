"""Isaure, les finitions de temps_reel.py qui n'ont pas besoin d'une nouvelle cuisson : cheveux en nappes, col et poignets cousus, taille nette, étoffe moins gonflée, peau qui a vécu dehors."""
import math

import os
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter1d
from scipy.spatial import cKDTree

import temps_reel as TR

TAU = math.tau
CAPE, GILET, TEE, PANTALON, CEINTURE = range(5)
NC = 40                                                                       # facettes du col
i_ = TR.NOMS.index


unit = lambda v: v / np.linalg.norm(v)


def pieces(d):
    return np.r_[0, np.cumsum(np.diff(d['corps_I']) < 0)]


def lisse(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


# ------------------------------------------------------------------ étoffe
def amincir(d, TB):
    """Le pantalon et les manches bouffaient : chaque point se rapproche de l'os qu'il habille."""
    P, V, W = pieces(d), d['corps_V'], d['corps_W']
    for k in 'LR':
        for piece, os_, bout, q in ((PANTALON, 'thigh', 'shin', .13), (PANTALON, 'shin', 'foot', .13), (TEE, 'upper_arm', 'forearm', .15), (TEE, 'upper_arm_twist', 'forearm', .15), (TEE, 'forearm', 'hand', .20), (TEE, 'forearm_twist', 'hand', .20)):
            s = P == piece
            a, b = TB[i_(f'{os_.replace("_twist", "")}_{k}')], TB[i_(f'{bout}_{k}')]
            u = b - a
            t = np.clip((V[s] - a) @ u / (u @ u), 0, 1.1)
            V[s] += (a + t[:, None] * u - V[s]) * (q * W[s, i_(f'{os_}_{k}')])[:, None]


def dehors(V, Vp, Fp, marge, tours=3):
    """Pousse les points V hors de la surface Vp, à marge près."""
    import bpy  # noqa: F401
    from mathutils.bvhtree import BVHTree
    B = BVHTree.FromPolygons(Vp.tolist(), Fp.tolist())
    N = TR.normales(Vp, Fp)
    V = V.copy()
    for _ in range(tours):
        for i, q in enumerate(V):
            p, _, f, e = B.find_nearest(q, .05)
            if p is None:
                continue
            p = np.array(p)
            n = N[Fp[f]].mean(0)
            n /= np.linalg.norm(n) + 1e-9
            m = (q - p) @ n
            if m < marge:
                V[i] += n * (marge - m) * .8
    return V


def accorder(M, V, cand, base, X, tours=14):
    """Pour chaque point, le candidat qui garde avec ses voisins les distances de la pièce d'origine X : dans un pli, le plus proche est souvent celui de l'autre bord."""
    cur = cand[np.arange(len(V)), base.argmin(1)]
    vo = [M.indices[M.indptr[i]:M.indptr[i + 1]] for i in range(len(V))]
    for _ in range(tours):
        ch = 0
        for i, v in enumerate(vo):
            r = np.linalg.norm(X[cand[i]][:, None] - X[cur[v]][None], axis=2)
            n = cand[i][(base[i] + np.minimum(np.abs(r - np.linalg.norm(V[i] - V[v], axis=1)), .06).mean(1)).argmin()]
            ch += n != cur[i]
            cur[i] = n
        if not ch:
            break
    return cur


def voisins(d, piece):
    """(points de la pièce, numéros soudés, matrice de moyenne entre voisins)."""
    from scipy.sparse import coo_matrix, diags
    P, F, V = pieces(d), d['corps_F'], d['corps_V']
    k = np.flatnonzero(P == piece)
    _, inv = np.unique(np.round(V[k] * 1e5).astype(int), axis=0, return_inverse=True)
    inv = inv.ravel()
    f = inv[F[(P[F] == piece).all(1)] - k[0]]
    i, j = np.concatenate([f[:, 0], f[:, 1], f[:, 2], f[:, 1], f[:, 2], f[:, 0]]), np.concatenate([f[:, 1], f[:, 2], f[:, 0], f[:, 0], f[:, 1], f[:, 2]])
    n = inv.max() + 1
    M = coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr()
    M.data[:] = 1
    return k, inv, diags(1 / np.maximum(np.asarray(M.sum(1)).ravel(), 1)) @ M


def fermer(suit, X, bon):
    """Referme les trous dont bon(boucle) veut bien : suit = {point: [suivants]} le long des bords."""
    neuf, faits = [], 0
    while suit:
        d0 = next(iter(suit))
        b, x = [d0], suit[d0].pop()
        while x != d0 and len(b) < 400:
            b.append(x)
            if not suit.get(x):
                break
            x = suit[x].pop()
        suit = {q: w for q, w in suit.items() if w}
        if x == d0 and bon(b):
            faits += 1
            while len(b) > 2:                                                  # l'oreille la plus courte d'abord
                q = min(range(len(b)), key=lambda q: np.linalg.norm(X[b[q - 1]] - X[b[(q + 1) % len(b)]]))
                neuf.append([b[q - 1], b[q], b[(q + 1) % len(b)]])
                b.pop(q)
    return neuf, faits


def reboucher(d):
    """Le pantalon avait été ouvert là où le gilet et les bottes le cachaient, assise : debout, on voyait au travers."""
    P, F, V = pieces(d), d['corps_F'], d['corps_V']
    k, inv, _ = voisins(d, PANTALON)
    f = inv[F[(P[F] == PANTALON).all(1)] - k[0]]
    a = np.unique(inv, return_index=True)[1]
    cle = {(x, y) for x, y in np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]).tolist()}
    suit = {}
    for x, y in cle:
        if (y, x) not in cle:
            suit.setdefault(y, []).append(x)
    X = V[k][a]
    tour = lambda b: sum(np.linalg.norm(X[b[q - 1]] - X[b[q]]) for q in range(len(b)))
    vus = []

    def bon(b):
        m = X[b].mean(0)
        g = np.ptp(X[b][:, 0])
        vus.append((len(b), round(tour(b), 2), m.round(2).tolist()))
        return m[2] > .26 and not (g > .24)                                    # ni la taille, ni les chevilles
    neuf, n = fermer(suit, X, bon)
    print('pantalon :', n, 'trous refermés sur', vus)
    if neuf:
        d['corps_F'] = np.concatenate([F, k[a[np.array(neuf)]]])


def affiner_capuche(d):
    """L'allègement avait laissé une capuche en facettes : on recoupe ses triangles et on les repose sur le drap simulé, fin."""
    from communs import travail
    K_ = np.load(travail(os.environ.get('ISAURE_CAPE', 'isaure-cape-i.npz')))
    P, V, F, U, W = pieces(d), d['corps_V'], d['corps_F'], d['corps_U'], d['corps_W']
    fin = cKDTree(K_['V'])
    nc = int((P == CAPE).sum())
    cape = (P[F] == CAPE).all(1)
    tete = W[:, i_('head')] > .45
    hood = cape & (tete[F].sum(1) >= 2)
    long = np.max([np.linalg.norm(V[F[:, i]] - V[F[:, j]], axis=1) for i, j in ((0, 1), (1, 2), (2, 0))], 0)
    hood &= (long > .034) & (V[F][..., 1].min(1) < np.quantile(V[np.flatnonzero(P == CAPE)[tete[P == CAPE]], 1], .60))                                                        # les petits triangles sont déjà assez fins
    m, neufs = {}, []

    def milieu(a, b):
        q = (min(a, b), max(a, b))
        if q not in m:
            m[q] = nc + len(neufs)
            neufs.append(q)
        return m[q]
    dec = lambda i: i if i < nc else -i - 1                                    # les autres pièces se décalent ensuite
    for f in F[hood]:
        for a, b in ((0, 1), (1, 2), (2, 0)):
            milieu(f[a], f[b])
    # les bords de couture : un même trait, deux paires de points ; on coupe les deux
    cle = lambda q: tuple(np.round((V[q[0]] + V[q[1]]) * 1e4).astype(int))
    coupe = {cle(q) for q in m}
    Fn = []
    for f, c in zip(F, cape):
        if not c:
            Fn.append([dec(i) for i in f])
            continue
        s_ = [(min(f[a], f[b]), max(f[a], f[b])) for a, b in ((0, 1), (1, 2), (2, 0))]
        g = [milieu(*q) if q in m or cle(q) in coupe else None for q in s_]
        a, b, c_ = f
        k = [q is not None for q in g]
        if all(k):
            Fn += [[a, g[0], g[2]], [g[0], b, g[1]], [g[2], g[1], c_], [g[0], g[1], g[2]]]
        elif not any(k):
            Fn.append(list(f))
        else:
            while not (k[0] and (not k[2])):                                   # le premier côté coupé devant
                a, b, c_ = b, c_, a
                g, k = g[1:] + g[:1], k[1:] + k[:1]
            Fn += [[a, g[0], c_], [g[0], b, c_]] if not k[1] else [[a, g[0], c_], [g[0], b, g[1]], [g[0], g[1], c_]]
    q = np.array(neufs)
    n = len(q)
    Fn = np.array(Fn)
    Fn = np.where(Fn < 0, -Fn - 1 + n, Fn)
    Vm = V[q].mean(1)
    e, j = fin.query(Vm)
    Vm = np.where((e < .010)[:, None], K_['V'][j], Vm).astype(V.dtype)
    met = lambda A, B: np.concatenate([A[:nc], B.astype(A.dtype), A[nc:]])
    I = d['corps_I']
    d['corps_V'], d['corps_U'], d['corps_W'] = met(V, Vm), met(U, U[q].mean(1)), met(W, W[q].mean(1))
    d['corps_I'] = met(I, I[nc - 1] + 1 + np.arange(n))
    d['corps_F'] = Fn.astype(F.dtype)
    k, inv, M = voisins(d, CAPE)
    X, w = np.zeros((M.shape[0], 3)), np.zeros(M.shape[0])
    X[inv], w[inv] = d['corps_V'][k], d['corps_W'][k][:, i_('head')] > .45
    f = inv[Fn[(pieces(d)[Fn] == CAPE).all(1)] - k[0]]
    E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
    ar, c = np.unique(E, axis=0, return_counts=True)
    w[np.unique(ar[c == 1])] = 0
    for t in range(8):                                                         # lissée sans rétrécir
        X = X + (.5 if t % 2 == 0 else -.52) * w[:, None] * (M @ X - X)
    d['corps_V'][k] = X[inv]
    print('capuche :', int(hood.sum()), 'triangles recoupés,', len(Fn) - len(F), 'de plus, drap à', round(float(np.median(e)) * 1000, 1), 'mm')


def sous_les_cheveux(d, H, Fh):
    """Le cuir chevelu que les cheveux couvrent de toutes parts ne se voit jamais : on le retire."""
    from mathutils.bvhtree import BVHTree
    V, F = d['tete_V'], d['tete_F']
    B = BVHTree.FromPolygons(H.tolist(), Fh.tolist())
    c = np.median(H, 0)
    couvert = np.zeros(len(V), bool)
    for i in np.flatnonzero((d['tete_W'][:, i_('head')] > .95) & (np.linalg.norm(V - c, axis=1) < .16)):
        u = V[i] - c
        l = np.linalg.norm(u)
        u /= l
        a = np.cross(u, [1, 0, 0]) if abs(u[0]) < .8 else np.cross(u, [0, 1, 0])
        a /= np.linalg.norm(a)
        b = np.cross(u, a)
        # visible de nulle part : on regarde tout autour, jusqu'à 60 degrés
        couvert[i] = l > .05 and all(B.ray_cast((V[i] - u * .004).tolist(), (u + t * (a * math.cos(q) + b * math.sin(q))).tolist(), .06)[0] is not None for t, q in [(0, 0)] + [(1.7, k * TAU / 8) for k in range(8)] + [(.7, k * TAU / 8) for k in range(8)])
    oter = couvert[F].all(1)
    d['tete_F'] = F[~oter]
    print('crâne caché par les cheveux :', int(oter.sum()), 'triangles', flush=True)


def loger(d, V, H):
    """La capuche passe par-dessus les cheveux, partout, d'au moins un centimètre."""
    k, inv, M = voisins(d, CAPE)
    X = np.zeros((M.shape[0], 3))
    X[inv] = V[k]
    c = np.median(H, 0)
    h = H - c
    rh = np.linalg.norm(h, axis=1)
    h /= rh[:, None]
    v = X - c
    r = np.linalg.norm(v, axis=1)
    v /= r[:, None]
    p = np.zeros(len(X))
    for i in np.flatnonzero(r < .24):
        q = h @ v[i] > math.cos(math.radians(9))
        if q.any():
            p[i] = np.clip(rh[q].max() + .010 - r[i], 0, .05)
    fixe = p.copy()
    for _ in range(6):
        p = np.maximum(fixe, .5 * p + .5 * (M @ p))
    V[k] = (X + v * p[:, None])[inv]
    print('capuche : écartée de', round(float(p.max()) * 1000), 'mm au plus,', int((fixe > 0).sum()), 'points touchaient les cheveux', flush=True)


def assouplir(d):
    """Une étoffe ne change pas d'os d'un point à l'autre : les poids passent en douceur, et le bas de la cape suit moins les bras."""
    bras = [i for i, n in enumerate(TR.NOMS) if n.split('_')[0] in ('upper', 'forearm', 'hand')]
    for piece, tours in ((CAPE, 34), (TEE, 7), (GILET, 4)):
        k, inv, M = voisins(d, piece)
        n = M.shape[0]
        W, X = np.zeros((n, d['corps_W'].shape[1])), np.zeros((n, 3))
        W[inv], X[inv] = d['corps_W'][k], d['corps_V'][k]
        z = X[:, 2]
        if piece == CAPE:
            b = W[:, bras].sum(1)
            f = 1 - .60 * lisse(1.02, .55, z)
            W[:, bras] *= f[:, None]
            W[:, TR.NOMS.index('chest')] += b * (1 - f) * lisse(.35, .75, z)
            W[:, TR.NOMS.index('hips')] += b * (1 - f) * (1 - lisse(.35, .75, z))
            m = lisse(1.22, 1.02, z)[:, None]
        elif piece == GILET:
            b = W[:, bras].sum(1)                                              # un gilet sans manches ne suit pas le bras
            W[:, bras] = 0
            W[:, TR.NOMS.index('chest')] += b
            m = np.ones((n, 1))
        else:
            m = np.exp(-(np.minimum(*[np.linalg.norm(X - [sg * .155, .02, .90], axis=1) for sg in (-1, 1)]) / .13) ** 2)[:, None]
        for _ in range(tours):
            W = W * (1 - m * .6) + (M @ W) * (m * .6)
        d['corps_W'][k] = (W / W.sum(1, keepdims=True))[inv]


def detendre(d, tours=8):
    """La manche droite avait des dents au creux du bras : la toile se détend sans perdre son volume, sauf au poignet et à l'épaule."""
    k, inv, M = voisins(d, TEE)
    n = M.shape[0]
    W, X = np.zeros((n, d['corps_W'].shape[1])), np.zeros((n, 3))
    W[inv], X[inv] = d['corps_W'][k], d['corps_V'][k]
    os_ = lambda *q: W[:, [TR.NOMS.index(f'{i}_R') for i in q]].sum(1)          # le bras gauche, plus plié, s'ouvrirait au creux du coude
    m = (lisse(.35, .8, os_('upper_arm', 'upper_arm_twist', 'forearm', 'forearm_twist')) * (1 - lisse(.25, .7, os_('forearm_twist', 'hand'))))[:, None]
    f = inv[d['corps_F'][(pieces(d)[d['corps_F']] == TEE).all(1)] - k[0]]
    e, q = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0, return_counts=True)
    m[np.unique(e[q == 1])] = 0                                                # les bords libres restent sous les ourlets
    m = np.minimum(m, .3 * m + .7 * (M @ m))
    X0 = X.copy()
    for t in range(tours):
        X = X + (M @ X - X) * m * (.55 if t % 2 == 0 else -.53)
    f = inv[d['corps_F'][(pieces(d)[d['corps_F']] == TEE).all(1)] - k[0]]
    nf = np.cross(X[f[:, 1]] - X[f[:, 0]], X[f[:, 2]] - X[f[:, 0]])
    N = np.zeros((n, 3))
    for j in range(3):
        np.add.at(N, f[:, j], nf)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    X = X + N * m * .0035                                                     # sans quoi le bras affleure au coude
    d['corps_V'][k] = X[inv]
    print('manches : détendues de', np.percentile(np.linalg.norm(X - X0, axis=1)[m[:, 0] > .5], (50, 95, 100)).round(4), 'm')


def ourler(d):
    """Les bords découpés par l'allègement étaient en dents de scie : on les reprend comme un ourlet, et on rabat les pointes."""
    for piece, tours in ((CAPE, 6), (GILET, 60)):
        k, inv, M = voisins(d, piece)
        n = M.shape[0]
        X = np.zeros((n, 3))
        X[inv] = d['corps_V'][k]
        P = pieces(d)
        f = inv[d['corps_F'][(P[d['corps_F']] == piece).all(1)] - k[0]]
        E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
        e, c = np.unique(E, axis=0, return_counts=True)
        e = e[c == 1]
        S_, N_ = np.zeros((n, 3)), np.zeros(n)
        for t in range(tours):
            S_[:], N_[:] = 0, 0
            np.add.at(S_, e[:, 0], X[e[:, 1]]); np.add.at(S_, e[:, 1], X[e[:, 0]])
            np.add.at(N_, e[:, 0], 1); np.add.at(N_, e[:, 1], 1)
            b = N_ == 2 if piece == CAPE else N_ >= 2
            q = .5 if t < 10 or t % 2 else -.52                                # puis lissé sans rétrécir
            X[b] = X[b] * (1 - q) + S_[b] / N_[b, None] * q
        L = X - M @ X
        l = np.linalg.norm(L, axis=1)
        for _ in range(3):
            pointe = l > np.median(l) * 6
            X[pointe] = (M @ X)[pointe]
            l = np.linalg.norm(X - M @ X, axis=1)
        d['corps_V'][k] = X[inv]
        print('ourlet', piece, 'bord', len(e), 'pointes', int(pointe.sum()))


def taille(d, V=None):
    """Sous la ceinture : le gilet passe par-dessus le pantalon."""
    P, F = pieces(d), d['corps_F']
    bind = V is None
    V = d['corps_V'] if bind else V
    g, p = np.flatnonzero(P == GILET), np.flatnonzero(P == PANTALON)
    Fp = F[(P[F] == PANTALON).all(1)] - p[0]
    zc = d['corps_V'][P == CEINTURE][:, 2].mean()
    if bind:
        q, cc = V[p], V[P == CEINTURE].mean(0)
        d['pantalon_sans'] = q.copy()
        _, inv = np.unique(np.round(q * 1e5).astype(int), axis=0, return_inverse=True)
        f = inv.ravel()[Fp]
        E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
        e, n_ = np.unique(E, axis=0, return_counts=True)
        b = np.isin(inv.ravel(), e[n_ == 1]) & (q[:, 2] > .46)
        e, j = cKDTree(q[b]).query(q)
        k = lisse(.060, 0, e)
        V[p, 2] += k * np.maximum(zc + .006 - q[b][j, 2], 0)
        V[p, :2] += (k * .10)[:, None] * (cc - V[p])[:, :2]
    g = g[d['corps_V'][g, 2] < zc + .01]
    n = TR.normales(V[p], Fp)
    c = V[p].mean(0)
    if ((V[p] - c) * n).sum() < 0:
        Fp = Fp[:, ::-1]
    V[g] = dehors(V[g], V[p], Fp, .007)
    if not bind:
        basque(d, V, P, F)
    ceindre(V, P, F)
    return V


def contour(V, P, F, morceaux, o, th, z, portee=.26):
    """Le rayon de l'étoffe la plus extérieure autour de l'axe vertical o, pour chaque angle th et chaque hauteur z."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    R = np.zeros(len(th))
    for piece in morceaux:
        f = F[(P[F] == piece).all(1)]
        a = np.unique(f)
        rg = np.zeros(len(V), int)
        rg[a] = np.arange(len(a))
        B = BVHTree.FromPolygons(V[a].tolist(), rg[f].tolist())
        for i, (t, h) in enumerate(zip(th, z)):
            q, dq, e = Vector((o[0], o[1], h)), 0., Vector((math.cos(t), math.sin(t), 0))
            for _ in range(5):
                p_, _, _, g = B.ray_cast(q, e, portee - dq)
                if p_ is None:
                    break
                dq += g + 1e-4
                R[i] = max(R[i], dq)
                q = p_ + e * 1e-4
    return R


def basque(d, V, P, F):
    """Debout, le bas du gilet garde un ourlet régulier : il ne pend plus en lambeaux."""
    ce = V[P == CEINTURE]
    o, zc = ce.mean(0), ce[:, 2].mean()
    g = np.flatnonzero(P == GILET)
    g = g[(d['corps_V'][g, 2] < d['corps_V'][P == CEINTURE][:, 2].mean() - .008)]
    th = np.arctan2(V[g, 1] - o[1], V[g, 0] - o[0])
    b0 = d['corps_V'][P == CEINTURE]
    dz = np.maximum(b0[:, 2].mean() - d['corps_V'][g, 2], 0)                   # la profondeur se lit sur la pose cousue
    n = 40
    c = ((th + math.pi) / TAU * n).astype(int) % n
    D = np.array([np.quantile(dz[c == i], .97) if (c == i).any() else np.nan for i in range(n)])
    D = np.where(np.isfinite(D), D, np.nanmedian(D))
    D = np.maximum(gaussian_filter1d(D, .8, mode='wrap'), .02)
    k = np.clip(dz / np.interp((th + math.pi) / TAU * n, np.arange(-1, n + 2) + .5, np.r_[D[-1], D, D[:2]]), 0, 1)
    pg = np.flatnonzero(P == GILET)                                            # le bord cousu va exactement à l'ourlet
    _, inv = np.unique(np.round(d['corps_V'][pg] * 1e5).astype(int), axis=0, return_inverse=True)
    inv = inv.ravel()
    f = inv[F[(P[F] == GILET).all(1)] - pg[0]]
    e, q = np.unique(np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1), axis=0, return_counts=True)
    k = np.where(np.isin(inv[g - pg[0]], e[q == 1]) & (dz > .012), 1., k * .9)
    z = zc - .010 - .072 * k
    rp = contour(V, P, F, (PANTALON,), o, th, z)
    ro = np.median(np.hypot(*(ce - o)[:, :2].T))
    rp = np.where(rp > .05, rp, ro)
    a = np.argsort(th)
    lis = np.empty(len(th))
    lis[a] = gaussian_filter1d(maximum_filter1d(rp[a], 5, mode='wrap'), 3, mode='wrap')
    R = np.maximum(lis, rp) + .007 + .006 * k
    V[g] = np.c_[o[0] + R * np.cos(th), o[1] + R * np.sin(th), z]


def ceindre(V, P, F):
    """La ceinture serre le gilet par-dessus : elle ne disparaît plus dedans sur les flancs."""
    k = np.flatnonzero(P == CEINTURE)
    o = V[k].mean(0)
    th, ra = np.arctan2(V[k, 1] - o[1], V[k, 0] - o[0]), np.hypot(V[k, 0] - o[0], V[k, 1] - o[1])
    need = contour(V, P, F, (GILET, PANTALON), o, th, V[k, 2], .21) + .0035 - ra
    n = 48
    c = ((th + math.pi) / TAU * n).astype(int) % n
    m = np.array([need[c == i].max() if (c == i).any() else 0 for i in range(n)])
    m = gaussian_filter1d(maximum_filter1d(np.clip(m, 0, .03), 3, mode='wrap'), .9, mode='wrap')
    x = np.interp((th + math.pi) / TAU * n, np.arange(-1, n + 2) + .5, np.r_[m[-1], m, m[:2]])
    V[k, 0] += x * np.cos(th)
    V[k, 1] += x * np.sin(th)
    print('ceinture écartée de', round(float(x.max()) * 1000), 'mm au plus')


def defroisser(d, c, nor, ao):
    """Le pli de l'aine, cuit noir quand elle est assise, resterait en tache debout : on rend sa couleur et son relief à la toile."""
    from PIL import Image, ImageDraw
    P, F, U = pieces(d), d['corps_F'], d['corps_U']
    n = len(c)
    for piece, seuil, bas in ((PANTALON, .80, .72), (GILET, .92, .90)):
        im = Image.new('L', (n, n), 0)
        dr = ImageDraw.Draw(im)
        for f in F[(P[F] == piece).all(1)]:
            dr.polygon([(U[k, 0] * n, (1 - U[k, 1]) * n) for k in f], fill=1, outline=1)
        m = np.asarray(im) > 0
        v = c.mean(2)
        med = np.median(v[m])
        doux = gaussian_filter(np.where(m, v, med), n / 170)
        gain = np.clip(seuil * med / np.maximum(doux, 1e-4), 1, 6)
        c[m] *= gain[m][:, None]
        ao[m] = np.maximum(ao[m], bas)
        e = np.clip((gaussian_filter(np.abs(nor[..., :2] - .5).sum(2) * m, n / 256) - .16) / .10, 0, 1)[..., None] * m[..., None]
        e = np.maximum(e, (piece == GILET) * m[..., None] * 1.)
        nor[:] = nor * (1 - e * .75) + np.array([.5, .5, 1]) * e * .75


def carre_libre(d, piece, w, h, n=512):
    """Un rectangle de la texture entièrement couvert par une étoffe : on y prend le lin du col et des poignets."""
    from PIL import Image, ImageDraw
    P, F, U = pieces(d), d['corps_F'], d['corps_U']
    im = Image.new('L', (n, n), 0)
    dr = ImageDraw.Draw(im)
    for f in F[(P[F] == piece).all(1)]:
        dr.polygon([(U[k, 0] * n, (1 - U[k, 1]) * n) for k in f], fill=1)
    M = np.asarray(im, float)
    c = np.asarray(TR.grandir(d['corps_c'][::4, ::4], n)).mean(2)
    S = np.pad(M.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    a, b = int(w * n), int(h * n)
    R = S[b:, a:] - S[:-b, a:] - S[b:, :-a] + S[:-b, :-a]
    v = gaussian_filter(c, 6)
    et = np.abs(c - v).cumsum(0).cumsum(1)
    et = np.pad(et, ((1, 0), (1, 0)))
    E = et[b:, a:] - et[:-b, a:] - et[b:, :-a] + et[:-b, :-a]
    E = np.where(R >= R.max() - .5, E, 1e9)
    y, x = np.unravel_index(E.argmin(), E.shape)
    return (x / n, 1 - (y + b) / n, w, h), float(R.max() / a / b)


def tomber(d):
    """Le gilet et la chemise tombent droit de la poitrine à la ceinture : une laine épaisse ne moule pas."""
    from scipy.interpolate import griddata
    P, V = pieces(d), d['corps_V']
    N = TR.normales(V, d['corps_F'])
    zc = V[P == CEINTURE][:, 2].mean()
    tronc = np.isin(P, (GILET, TEE)) & (np.abs(V[:, 0]) < .19) & (V[:, 1] > -.24) & (V[:, 2] > zc - .10) & (V[:, 2] < 1.06)
    bras = d['corps_W'][:, [i for i, k in enumerate(TR.NOMS) if k.startswith(('upper_arm', 'forearm', 'hand'))]].sum(1)
    tronc &= bras < .4
    x, z = np.arange(-.17, .171, .01), np.arange(zc - .02, 1.021, .01)
    face = V[tronc & (P == GILET) | tronc & (P == TEE) & (np.abs(V[:, 0]) < .06)]
    Y = np.full((len(x), len(z)), np.nan)
    for i, a in enumerate(x):
        for j, b in enumerate(z):
            k = (np.abs(face[:, 0] - a) < .016) & (np.abs(face[:, 2] - b) < .016)
            if k.any():
                Y[i, j] = face[k, 1].min()
    ok = ~np.isnan(Y)
    gx, gz = np.meshgrid(x, z, indexing='ij')
    Y = griddata(np.c_[gx[ok], gz[ok]], Y[ok], (gx, gz), 'nearest')
    M = gaussian_filter(Y, (2.4, 3.6), mode='nearest')                         # la forme sans ses bosses
    for i in range(len(x)):                                                    # puis la droite tendue du haut de la poitrine à la taille
        q = list(range(len(z)))
        h = [0]
        while h[-1] < q[-1]:
            a = h[-1]
            pente = [(M[i, b] - M[i, a]) / (b - a) for b in range(a + 1, len(z))]
            h.append(a + 1 + int(np.argmin(pente)))
        M[i] = M[i] * .25 + .75 * np.interp(q, h, M[i, h])
    D = gaussian_filter(M - Y, (1.4, 1.4), mode='nearest') * lisse(zc - .02, zc + .05, z) * lisse(1.02, .97, z) * lisse(.17, .125, np.abs(x))[:, None]
    from scipy.interpolate import RegularGridInterpolator
    f = RegularGridInterpolator((x, z), np.clip(D, -.05, .025), bounds_error=False, fill_value=0)
    k = tronc & ((N[:, 1] < .1) | (P == GILET) & (V[:, 1] < -.03))             # le bord du gilet aussi, d'un seul trait
    dy = f(V[k][:, [0, 2]]) * lisse(.05, -.03, V[k][:, 1]) * (1 - bras[k] / .4)
    V[k, 1] += dy
    _, inv = np.unique(np.round(d['corps_V'] * 1e5).astype(int), axis=0, return_inverse=True)      # les pointes de la toile s'arrondissent
    inv = inv.ravel()
    fg = inv[d['corps_F'][(P[d['corps_F']] == GILET).all(1)]]
    E = np.concatenate([fg[:, [0, 1]], fg[:, [1, 2]], fg[:, [2, 0]]])
    _, ie, ne = np.unique(np.sort(E, 1), axis=0, return_inverse=True, return_counts=True)
    fixe = np.zeros(inv.max() + 1, bool)
    fixe[E[ne[ie.ravel()] == 1].ravel()] = True
    X = np.zeros((inv.max() + 1, 3)); X[inv] = V
    E = np.concatenate([E, E[:, ::-1]])
    nb = np.maximum(np.bincount(E[:, 0], minlength=len(X)), 1)[:, None]
    for _ in range(4):
        m = np.stack([np.bincount(E[:, 0], X[E[:, 1], q_], len(X)) for q_ in range(3)], 1) / nb
        X = np.where(fixe[:, None], X, X * .45 + m * .55)
    k = tronc & (P == GILET)
    V[k] = X[inv[k]]
    k = tronc & (P == TEE) & (N[:, 1] < .2)                                    # sous le gilet, la chemise recule
    V[k, 1] += .010 * lisse(.045, .075, np.abs(V[k, 0])) * lisse(1.03, .99, V[k, 2])
    print('gilet : la toile avance de', round(float(-dy.min()) * 1000), 'mm et rentre de', round(float(dy.max()) * 1000), 'mm', flush=True)


def tisser(d, c, nor, ao):
    """La trame de la laine et du lin, la patte de boutonnage, ses coutures, ses boutons de corne, et quelques plis."""
    P, V, F, U = pieces(d), d['corps_V'], d['corps_F'], d['corps_U']
    n = len(c)
    g = np.random.default_rng(21)
    bruit = lambda a, b=None: (lambda q: q / q.std())(gaussian_filter(g.normal(0, 1, (n, n)), (a, b or a), mode='wrap'))
    yy, xx = np.mgrid[0:n, 0:n]
    H = np.zeros((n, n))
    gros, fin = bruit(16), bruit(1.1)
    R = places(V, F[(P[F] == TEE).all(1)], U, n)
    m = ~np.isnan(R[..., 0]) & (R[..., 1] < -.05) & (np.abs(R[..., 0]) < .06)
    lin = np.median(c[m], 0)
    m = ~np.isnan(places(V, F[(P[F] == P.max()).all(1)], U, n)[..., 0])        # le plastron neuf part d'un lin uni
    c[m], nor[m] = lin, (.5, .5, 1)
    ao[m] = .85
    for piece in (TEE, P.max(), GILET, PANTALON):
        R = places(V, F[(P[F] == piece).all(1)], U, n)
        m = ~np.isnan(R[..., 0])
        R = np.nan_to_num(R)
        X, Y, Z = R[..., 0], R[..., 1], R[..., 2]
        if piece in (TEE, P.max()):
            trame = np.sin(xx * 2.1) * .5 + np.sin(yy * 2.1) * .5 + .7 * fin
            h, t = trame * .00012, 1 + .030 * trame + .045 * gros
            v = (Y < -.02) & (np.abs(X) < .10) & (Z > .62) & m
            x = X - .004
            # plis qui partent des boutons, et le tissu qui casse au-dessus de la ceinture
            pli = np.sin(np.abs(x) * 95 + (Z - .8) * 26 + .8 * gros) * lisse(.015, .035, np.abs(x)) * lisse(.99, .93, Z)
            h = h + v * pli * .0011
            t = t * (1 + v * .085 * pli)
            patte = v * (np.abs(x) < .017)
            h = h + patte * .0011 * lisse(.017, .0155, np.abs(x))
            bord = np.exp(-((np.abs(x) - .0172) / .0011) ** 2) * v
            fil = np.exp(-((np.abs(x) - .0140) / .0007) ** 2) * v * (np.sin(Z * 1500) > -.2)
            t = t * (1 - .42 * bord) * (1 - .30 * fil)
            c[m] *= t[m][:, None]
            for z in np.arange(.700, .985, .052):                              # boutons de corne, cousus de deux trous
                e = np.hypot(x, Z - z)
                k = v & (e < .0066)
                o = v * np.exp(-((e - .0070) / .0016) ** 2)
                c *= (1 - .55 * o)[..., None]
                b = np.array([.115, .070, .036]) * (.75 + .45 * lisse(.0066, .0030, e) + .5 * np.exp(-((e - .0052) / .0007) ** 2) + .10 * gros)[..., None]
                trou = (np.hypot(np.abs(x) - .0016, Z - z) < .0009)[..., None]
                c[k] = (b * (1 - .8 * trou))[k]
                h = np.where(k, .0020 + .0008 * np.exp(-((e - .0052) / .0008) ** 2), h)
        elif piece == GILET:
            chine = np.sin((xx + yy) * 1.05) * .6 + .9 * fin
            h, t = chine * .00022 + .00030 * bruit(2.4), 1 + .14 * chine + .12 * gros + .10 * bruit(3)
            c[m] *= np.clip(t, .45, 1.8)[m][:, None]
        else:
            h, t = fin * .00014, 1 + .06 * fin + .07 * gros
            b = V[P == CEINTURE].mean(0)                                       # l'aine, étirée debout : une toile unie, ombrée d'un trait continu
            w = (lisse(.30, .19, np.linalg.norm(R - b, axis=2)) * m)[..., None]
            o = np.sin(X * 31 + 2 * np.sin(Z * 17)) * np.sin(Y * 23 + 1.3) + .5 * np.sin(X * 67 + Y * 41 + Z * 53)
            c[:] = c * (1 - w) + np.median(c[m], 0) * (.92 + .07 * o)[..., None] * w
            nor[:] = nor * (1 - w) + np.array([.5, .5, 1]) * w
            q = w if ao.ndim == 3 else w[..., 0]
            ao[:] = ao * (1 - q) + .86 * q
            c[m] *= t[m][:, None]
        pas = np.median(np.linalg.norm(np.diff(R, axis=1), axis=2)[m[:, 1:] & m[:, :-1]])
        gy, gx = np.gradient(np.where(m, h, 0) / pas)
        gx, gy = np.clip(gx, -.9, .9), np.clip(gy, -.9, .9)
        k = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
        v = nor * 2 - 1
        v = np.dstack([v[..., 0] - gx, v[..., 1] + gy, np.maximum(v[..., 2], .2)])
        v /= np.linalg.norm(v, axis=2, keepdims=True)
        nor[k] = (v * .5 + .5)[k]
        print('trame', piece, 'un point de texture =', round(float(pas) * 1000, 2), 'mm', flush=True)


def rayon(V, a, u, x, y, th, h, dh, q, defaut):
    """Le rayon d'une pièce autour d'un axe, à la hauteur h, pour chaque angle."""
    r = V - a
    z = r @ u
    s = np.abs(z - h) < dh
    r = r[s]
    A, R = np.arctan2(r @ y, r @ x), np.hypot(r @ x, r @ y)
    s = R < .16
    A, R = A[s], R[s]
    out = np.full(len(th), np.nan)
    for i, t in enumerate(th):
        m = np.abs((A - t + math.pi) % TAU - math.pi) < .30
        if m.any():
            out[i] = np.quantile(R[m], q)
    ok = np.isfinite(out)
    if not ok.any():
        return np.full(len(th), defaut)
    k = np.arange(len(th))
    out = np.interp(k, np.r_[k[ok] - len(th), k[ok], k[ok] + len(th)], np.r_[out[ok], out[ok], out[ok]])
    return gaussian_filter1d(out, 1.0, mode='wrap')


def bande(a, u, x, y, th, profil, z0, W_, d, sens=1):
    """Un anneau d'étoffe : profil = [(rayon par angle, hauteur par angle)]. Rend V, F, U, W."""
    n, m = len(profil), len(th)
    V = np.stack([a + u * np.asarray(h)[..., None] + (x * np.cos(th)[:, None] + y * np.sin(th)[:, None]) * r[:, None] for r, h in profil])
    V = np.concatenate([V, V[:, :1]], 1)
    lg = np.linalg.norm(np.diff(V[0], axis=0), axis=1)
    s = np.r_[0, np.cumsum(lg)]
    s = (s / s[-1] * 4) % 2
    s = np.where(s > 1, 2 - s, s)
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V.mean(1), axis=0), axis=1) + .002)]
    t = t / t[-1]
    U = np.stack(np.broadcast_arrays(z0[0] + z0[2] * (.03 + .94 * s)[None], z0[1] + z0[3] * (.05 + .9 * t)[:, None]), -1).reshape(-1, 2)
    l = m + 1
    F = np.array([[i * l + j, i * l + j + 1, (i + 1) * l + j + 1, i * l + j, (i + 1) * l + j + 1, (i + 1) * l + j] for i in range(n - 1) for j in range(m)]).reshape(-1, 3)
    V = V.reshape(-1, 3)
    N = TR.normales(V, F)
    k = slice(0, l)
    if (N[k] * (V[k] - a - u * ((V[k] - a) @ u)[:, None])).sum() < 0:
        F = F[:, ::-1]
    return V, F, U, W_(V)


def coudre(d, LB, TB):
    """Le col droit et les deux poignets, à la place des bords déchiquetés."""
    P, V, F, W = pieces(d), d['corps_V'], d['corps_F'], d['corps_W']
    for w in (.07, .06, .05, .042, .036):
        lin, plein = carre_libre(d, TEE, w, w * .42)
        if plein > .999:
            break
    th = np.linspace(0, TAU, NC + 1)[:-1]
    tee = V[P == TEE]
    peau = d['tete_V']
    AJ, oter = [], np.zeros(len(F), bool)
    ft = (P[F] == TEE).all(1)
    voisin = cKDTree(peau)

    def poids(corr):
        def f(Q):
            e, j = voisin.query(Q, 6)
            w = 1 / (e + 2e-3)
            w /= w.sum(1, keepdims=True)
            return np.einsum('vk,vkj->vj', w, d['tete_W'][j]) if corr is None else corr(Q)
        return f
    # le col
    a, b = TB[i_('neck')], TB[i_('head')]
    u = (b - a) / np.linalg.norm(b - a)
    x = np.cross([0, 1., 0], u); x /= np.linalg.norm(x)
    y = np.cross(u, x)                                                         # y : vers l'arrière ; le devant est à -90 degrés
    lg = np.linalg.norm(b - a)
    fr = np.exp(-(((th + math.pi / 2 + math.pi) % TAU - math.pi) / .55) ** 2)  # 1 devant
    z1 = lg * .52 - .010 * fr
    z0 = lg * .10 - .010 * fr
    cou = np.stack([rayon(peau, a, u, x, y, th, h, .012, .9, .055) for h in (lg * .05, lg * .28, lg * .50)])
    rb, rm, rh = cou[0], cou[1] + .0045 + .003 * fr, cou[2] + .0034 + .0065 * fr
    base = np.maximum(rayon(tee, a, u, x, y, th, float(z0.mean()), .014, .6, .07), rb + .006)
    base = np.minimum(base, rb + .022)
    print('cou', rh.round(3)[::5], 'chemise', base.round(3)[::5], 'longueur', round(lg, 3))
    zc = lambda Q: np.interp((np.arctan2((Q - a) @ y, (Q - a) @ x)) % TAU, np.r_[th, TAU], np.r_[z0, z0[:1]])
    lg_col, z0_col = lg, z0
    AJ.append(bande(a, u, x, y, th, [(base + .0135, z0 - .020), (base + .0095, z0 - .004), (rm + .0085, (z0 + z1) / 2), (rh + .0070, z1), (rh + .0050, z1 + .0018), (rh + .0025, z1), (rh + .0004, z1 - .010), (np.maximum(rh - .012, .02), z1 - .022)], lin, poids(None), d))
    z = (V[F].mean(1) - a) @ u
    oter |= ft & (z > zc(V[F].mean(1)) + .003) & (np.linalg.norm(np.cross(V[F].mean(1) - a, u), axis=1) < .13)
    s = np.flatnonzero((P == TEE) & (((V - a) @ u) > zc(V) - .014) & (np.linalg.norm(np.cross(V - a, u), axis=1) < .11))      # l'encolure passe sous le col
    q = V[s] - a
    h = q @ u
    ra = q - h[:, None] * u
    R = np.linalg.norm(ra, axis=1)
    but = np.interp(np.arctan2(q @ y, q @ x) % TAU, np.r_[th, TAU], np.r_[base, base[:1]]) + .001
    V[s] = a + h[:, None] * u + ra / R[:, None] * np.minimum(R, but)[:, None]
    q = peau - a                                                               # et la peau passe sous la chemise
    h = q @ u
    ra = q - h[:, None] * u
    R = np.linalg.norm(ra, axis=1)
    m = lisse(.010, -.012, h - zc(peau)) * (R < .20) * (d['tete_W'][:, [i_('hand_L'), i_('hand_R'), i_('forearm_twist_L'), i_('forearm_twist_R'), i_('forearm_L'), i_('forearm_R')]].sum(1) < .01)
    peau -= ra / np.maximum(R, 1e-6)[:, None] * (m * np.minimum(.012, R * .4))[:, None]
    bas_ = (h < zc(d['tete_V']) - .012) & (R < .20) & (d['tete_W'][:, [i_(f'{q_}_{k}') for q_ in ('hand', 'forearm', 'forearm_twist') for k in 'LR']].sum(1) < .01) & (d['tete_V'][:, 2] > .8)
    d['tete_F'] = d['tete_F'][~bas_[d['tete_F']].any(1)]                       # et ce qui est dessous ne sert à rien
    # les poignets
    th = np.linspace(0, TAU, 21)[:-1]                                          # les poignets
    for k in 'LR':
        av = [i_(f'forearm_{k}'), i_(f'forearm_twist_{k}')]
        b, u = TB[i_(f'hand_{k}')], TB[i_(f'hand_{k}')] - TB[av[1]]
        lg = np.linalg.norm(b - TB[av[0]])
        u /= np.linalg.norm(u)
        a = b - u * lg
        x = np.cross(u, [0, 0, 1.]); x /= np.linalg.norm(x)
        y = np.cross(u, x)
        main = peau[d['tete_W'][:, [i_(f'hand_{k}'), *av]].sum(1) > .5]
        bras = tee[W[P == TEE][:, av].sum(1) > .5]
        r1 = np.clip(rayon(main, a, u, x, y, th, lg * .93, .012, .75, .020), .018, .0215)   # la main pliée ne compte pas dans le tour du poignet
        r0 = rayon(bras, a, u, x, y, th, lg * .80, .016, .6, .045)
        r0 = np.clip(r0, r1 + .006, r1 + .016)
        o = np.ones(len(th))
        fo = lambda Q: np.eye(len(TR.NOMS), dtype=np.float32)[np.full(len(Q), av[1])]
        AJ.append(bande(a, u, x, y, th, [(r0 + .001, o * lg * .765), (r0 + .0055, o * lg * .790), (r1 * .5 + r0 * .5 + .0055, o * lg * .86), (r1 + .0070, o * lg * .925), (r1 + .0072, o * lg * .975), (r1 + .0055, o * (lg * .975 + .0016)), (r1 + .0032, o * lg * .970), (r1 + .0002, o * lg * .90)], lin, fo, d))
        z = (V[F].mean(1) - a) @ u
        pr = W[F].mean(1)[:, [i_(f'hand_{k}'), *av]].sum(1) > .4
        oter |= ft & pr & (z > lg * .84)
        s = np.flatnonzero((P == TEE) & (W[:, av].sum(1) > .5) & ((V - a) @ u > lg * .74))
        q = V[s] - a
        h = q @ u
        ra = q - h[:, None] * u
        R = np.linalg.norm(ra, axis=1)
        but = np.interp(np.arctan2(q @ y, q @ x) % TAU, np.r_[th, TAU], np.r_[r0, r0[:1]]) + .0015
        V[s] = a + h[:, None] * u + ra / R[:, None] * np.minimum(R, but + .03 * lisse(lg * .79, lg * .74, h))[:, None]
        d.setdefault('bracelets', []).append((k, a, u, lg))
    # l'emmanchure : un manchon de toile, du dedans du gilet jusqu'au bras, ferme l'aisselle quand le bras se lève
    ta = np.linspace(0, TAU, 11)[:-1]
    for k in 'LR':
        a, b = TB[i_(f'upper_arm_{k}')], TB[i_(f'forearm_{k}')]
        u = (b - a) / np.linalg.norm(b - a)
        lg = np.linalg.norm(b - a)
        x = np.cross(u, [0, 1., 0]); x /= np.linalg.norm(x)
        y = np.cross(u, x)
        bras = V[(P == TEE) & (W[:, [i_(f'upper_arm_{k}'), i_(f'upper_arm_twist_{k}')]].sum(1) > .5)]
        r = [np.clip(rayon(bras, a, u, x, y, ta, lg * h, .03, .5, .055) - .007, .034, .062) for h in (.22, .48)]
        o = np.ones(len(ta))
        co, br, to = np.zeros(len(TR.NOMS), np.float32), np.zeros(len(TR.NOMS), np.float32), np.zeros(len(TR.NOMS), np.float32)
        co[i_('chest')], br[i_(f'upper_arm_{k}')], to[i_(f'upper_arm_twist_{k}')] = 1, 1, 1
        dedans = lambda Q, a=a, u=u, lg=lg, co=co, br=br: (lambda t: (co * (1 - t) + br * t).astype(np.float32))(lisse(-.12, .20, ((Q - a) @ u) / lg)[:, None])
        AJ.append(bande(a, u, x, y, ta, [(r[0] * .72, -o * lg * .16), (r[0] * .92, o * lg * .04), (r[0], o * lg * .22), (r[1], o * lg * .46)], lin, dedans, d))
    # l'encolure échancrée : un devant de chemise neuf, de la taille du plastron, dans un coin libre de la texture
    from scipy.interpolate import griddata
    from PIL import Image, ImageDraw
    im = Image.new('L', (512, 512), 0)
    dr = ImageDraw.Draw(im)
    for q in d['corps_U'][F]:
        dr.polygon([(a_ * 512, (1 - b_) * 512) for a_, b_ in q], fill=1, outline=1)
    M = np.pad(np.asarray(im, float).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    for e_ in (1., .95, .9, .85, .8, .7, .6, .5):
        a_, b_ = int(46 * e_), int(80 * e_)
        R = M[b_:, a_:] - M[:-b_, a_:] - M[b_:, :-a_] + M[:-b_, :-a_]
        if R.min() == 0:
            break
    yy, xx = np.unravel_index(R.argmin(), R.shape)
    print('plastron : place libre', a_, 'sur', b_, 'recouvre', R.min())
    s = (P == TEE) & (np.abs(V[:, 0]) < .13) & (V[:, 1] < -.03) & (V[:, 1] > -.24) & (V[:, 2] > .63) & (W[:, [i_(f'upper_arm_{k}') for k in 'LR']].sum(1) < .3)
    cx, cz = np.linspace(-.12, .12, 25), np.linspace(.64, 1.05, 42)
    av = np.array([[(lambda k: V[s][k, 1].min() if k.any() else np.nan)((np.abs(V[s][:, 0] - p_) < .012) & (np.abs(V[s][:, 2] - q_) < .012)) for q_ in cz] for p_ in cx])
    ok = ~np.isnan(av)
    mx, mz = np.meshgrid(cx, cz, indexing='ij')
    nx_, nz_ = 14, 21
    x0_, x1_ = -.060, .118
    gx, gz = np.meshgrid(np.linspace(x0_, x1_, nx_), np.linspace(.652, 1.012, nz_), indexing='ij')
    Y = griddata(np.c_[mx[ok], mz[ok]], av[ok], (gx, gz), 'linear')
    Y = np.where(np.isnan(Y), griddata(np.c_[mx[ok], mz[ok]], av[ok], (gx, gz), 'nearest'), Y)
    Y = np.minimum(gaussian_filter(Y, .9, mode='nearest'), Y) - .0036
    from scipy.interpolate import RegularGridInterpolator
    g_ = RegularGridInterpolator((gx[:, 0], gz[0]), Y, bounds_error=False, fill_value=np.nan)(V[:, [0, 2]])      # l'ancienne chemise passe derrière le devant neuf
    k = (P == TEE) & (V[:, 1] < .0) & (V[:, 1] > -.24) & (W[:, [i_(f'{q_}_{c_}') for q_ in ('upper_arm', 'forearm', 'forearm_twist', 'hand') for c_ in 'LR']].sum(1) < .3) & (V[:, 1] < np.nan_to_num(g_, nan=-9) + .006)
    V[k, 1] = g_[k] + .006
    print('ancienne chemise repassée derrière :', int(k.sum()), 'points')
    Y += .008 * lisse(.014, 0, np.minimum(gx - x0_, x1_ - gx)) + .006 * lisse(.662, .652, gz)
    # le haut passe derrière le col
    h_ = (np.stack([gx, Y, gz], -1) - TB[i_('neck')]) @ (TB[i_('head')] - TB[i_('neck')]) / lg_col
    Y += .007 * lisse(-.010, .004, h_ - z0_col.min() + .012)
    Q = np.stack([gx, Y, gz], -1).reshape(-1, 3)
    t = cKDTree(V[s]).query(Q, 6)[1]
    f = np.array([[i * nz_ + j, (i + 1) * nz_ + j, (i + 1) * nz_ + j + 1, i * nz_ + j, (i + 1) * nz_ + j + 1, i * nz_ + j + 1] for i in range(nx_ - 1) for j in range(nz_ - 1)]).reshape(-1, 3)
    if TR.normales(Q, f)[:, 1].mean() > 0:
        f = f[:, ::-1]
    AJ.append((Q, f, np.stack([(xx + 1.5 + (a_ - 3) * (gx - x0_) / (x1_ - x0_)) / 512, 1 - (yy + b_ - 1.5 - (b_ - 3) * (gz - .652) / .360) / 512], -1).reshape(-1, 2), W[s][t].mean(1)))
    # la chemise que le gilet couvre entièrement ne sert à rien, et percerait
    from mathutils.bvhtree import BVHTree
    B = BVHTree.FromPolygons(V.tolist(), F[(P[F] == GILET).all(1)].tolist())
    for X_ in (V, Q):
        k = np.flatnonzero((P == TEE) & (np.abs(V[:, 0]) < .20) & (V[:, 1] < .0) & (V[:, 1] > -.24) & (V[:, 2] < 1.03) & (W[:, [i_(f'{q_}_{k}') for q_ in ('forearm', 'forearm_twist', 'hand') for k in 'LR']].sum(1) < .1)) if X_ is V else range(len(Q))
        for i in k:
            h_ = B.ray_cast((X_[i][0], -.40, X_[i][2]), (0, 1, 0), .6)[0]
            if h_ is not None and h_[1] - .05 < X_[i][1] < h_[1] + .008:
                X_[i][1] = h_[1] + .008
    from scipy.ndimage import maximum_filter
    e = (Q[:, 1] - Y.ravel()).reshape(nx_, nz_)                                # il recule en pente douce vers le bord du gilet, sans marche qui prend la lune
    Q[:, 1] = Y.ravel() + np.maximum(e, gaussian_filter(maximum_filter(e, 3), 1., mode='nearest')).ravel()
    AJ[-1] = (Q, *AJ[-1][1:])
    cache = np.zeros(len(V), bool)
    for i in np.flatnonzero((P == TEE) & (np.abs(V[:, 0]) < .20) & (V[:, 1] < .0) & (V[:, 1] > -.24) & (V[:, 2] < 1.02)):
        cache[i] = all(B.ray_cast((V[i] + [e_, .012, g_]).tolist(), (0, -1, 0), .07)[0] is not None for e_, g_ in ((0, 0), (.022, 0), (-.022, 0), (.040, 0), (-.040, 0), (0, .016), (0, -.016)))
    couvert = ft & cache[F].all(1)
    ce = V[F]
    couvert |= ft & (ce[..., 0].min(1) > x0_ + .012) & (ce[..., 0].max(1) < x1_ - .012) & (ce[..., 2].min(1) > .660) & (ce[..., 1].max(1) < .0) & (ce[..., 1].min(1) > -.24) & (W[F].sum(1)[:, [i_(f'{q_}_{k}') for q_ in ('upper_arm', 'forearm', 'forearm_twist', 'hand') for k in 'LR']].sum(1) < .3)
    print('chemise sous le gilet :', int(couvert.sum()), 'triangles')
    oter |= couvert
    # le dos du gilet et de la chemise : la cape le couvre toujours
    ce = V[F]
    dos = np.isin(P[F[:, 0]], (GILET, TEE)) & (ce[..., 1].min(1) > .045) & (np.abs(ce[..., 0]).max(1) < .125) & (ce[..., 2].max(1) < 1.02) & (ce[..., 2].min(1) > V[P == CEINTURE][:, 2].mean() + .012)
    print('dos caché par la cape :', int(dos.sum()), 'triangles')
    oter |= dos
    # plus de chemise sous la ceinture
    zc_ = V[P == CEINTURE][:, 2].mean()
    c = V[F].mean(1)
    bras = W[F].mean(1)[:, [i_(f'{q}_{k}') for q in ('upper_arm', 'upper_arm_twist', 'forearm', 'forearm_twist', 'hand') for k in 'LR']].sum(1)
    oter |= ft & (c[:, 2] < zc_ - .004) & (bras < .3)
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, so = np.unique(np.round(V * 1e5).astype(int), axis=0, return_inverse=True)
    so = so.ravel()
    g = so[F[ft & ~oter]]
    n_ = so.max() + 1
    lot = connected_components(coo_matrix((np.ones(len(g) * 2), (np.r_[g[:, 0], g[:, 1]], np.r_[g[:, 1], g[:, 2]])), (n_, n_)), False)[1]
    nb = np.bincount(lot[g[:, 0]], minlength=n_)
    miette = ft & ~oter & (nb[lot[so[F[:, 0]]]] < 40)
    print('miettes de chemise :', int(miette.sum()), 'triangles')
    oter |= miette
    print('chemise :', int(oter.sum()), 'triangles retirés')
    b, V_, F_, U_, W_ = len(V), [V], [F[~oter]], [d['corps_U']], [W]
    I_ = [d['corps_I']]
    for v, f, uv, w in AJ:
        V_.append(v); F_.append(f + b); U_.append(uv); W_.append(w.astype(np.float32))
        I_.append(np.arange(len(v)))
        b += len(v)
    d['corps_V'], d['corps_F'], d['corps_U'], d['corps_W'], d['corps_I'] = np.concatenate(V_), np.concatenate(F_), np.concatenate(U_), np.concatenate(W_), np.concatenate(I_)


# ------------------------------------------------------------------ mains et bouche
def fronces(t):
    """La phase des fronces du col autour du cou, inégales comme à la main."""
    return t * 13 + 1.5 * np.sin(t * 3 + .7) + .9 * np.sin(t * 5)


def peindre_col(d, c, nor, ao):
    """Le col a sa propre place dans la texture : pied de col piqué, fronces qui partent de la couture, ourlet."""
    from PIL import Image, ImageDraw
    P, F, U, V = pieces(d), d['corps_F'], d['corps_U'], d['corps_V']
    n = len(c)
    im = Image.new('L', (512, 512), 0)
    dr = ImageDraw.Draw(im)
    for q in U[F[P[F[:, 0]] != P.max() - 5]]:
        dr.polygon([(a_ * 512, (1 - b_) * 512) for a_, b_ in q], fill=1, outline=1)
    M = np.pad(np.asarray(im, float).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    for a_, b_ in [(int(l * e), int(h * e)) for e in (1.4, 1.2, 1., .85, .7, .6, .5, .4) for l, h in ((150, 26), (26, 150), (110, 28), (28, 110))]:
        R = M[b_:, a_:] - M[:-b_, a_:] - M[b_:, :-a_] + M[:-b_, :-a_]
        if R.min() == 0:
            break
    y0, x0 = np.unravel_index(R.argmin(), R.shape)
    print('col : place libre', a_, 'sur', b_, 'recouvre', R.min())
    k = np.flatnonzero(P == P.max() - 5)
    A = V[k].reshape(-1, NC + 1, 3)
    m = len(A)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A[:, :NC].mean(1), axis=0), axis=1) + np.linalg.norm(np.diff(A[:, 3 * NC // 4], axis=0), axis=1))]
    s /= s[-1]
    st, ss = np.meshgrid(np.linspace(0, 1, NC + 1), s)
    debout = b_ > a_
    u, v = (ss, st) if debout else (st, ss)
    U[k] = np.stack([(x0 + 2 + (a_ - 4) * u) / 512, 1 - (y0 + 2 + (b_ - 4) * v) / 512], -1).reshape(-1, 2)
    q = n / 512
    X0, Y0, X1, Y1 = (int(round(e * q)) for e in (x0, y0, x0 + a_, y0 + b_))
    yy, xx = np.mgrid[Y0:Y1, X0:X1] + .5
    uu, vv = np.clip((xx / q - x0 - 2) / (a_ - 4), 0, 1), np.clip((yy / q - y0 - 2) / (b_ - 4), 0, 1)
    t, z = (vv * TAU, uu) if debout else (uu * TAU, vv)
    g = np.random.default_rng(8)
    bruit = lambda e: (lambda w: w / w.std())(gaussian_filter(g.normal(0, 1, t.shape), e, mode='wrap'))
    ph = fronces(t)
    cs = s[1] * .80 + s[2] * .20                                               # la couture du pied de col
    bas = lisse(cs, cs * .55, z)
    creux = np.sin(ph) + .45 * np.sin(2.3 * ph + 1) * lisse(cs * .3, cs, z)
    fr = creux * lisse(cs + .01, cs - .02, z) * (.55 + .45 * lisse(0, cs * .8, z))
    plis = .35 * bruit(q * 3) * lisse(cs, cs + .06, z)
    l = lambda e, w: np.exp(-((z - e) / w) ** 2)
    e_ = max(s[1] / 40, 1.2 / (min(a_, b_) * q))
    R = places(V, F[(P[F] == P.max() - 5).all(1)], U, n)[Y0:Y1, X0:X1]
    x, zz, av = np.nan_to_num(R[..., 0], nan=9) - .004, np.nan_to_num(R[..., 2]), np.nan_to_num(R[..., 1]) < -.03
    patte = av * (z < cs) * (np.abs(x) < .017)
    bord = av * (z < cs) * np.exp(-((np.abs(x) - .0172) / .0014) ** 2)
    print('col :', n, 'px, couture à', round(float(np.median(zz[av & (np.abs(z - cs) < .02) & (np.abs(x) < .02)])), 3), 'ourlet', round(float(zz[av & (z < .05) & (np.abs(x) < .02)].mean()), 3))
    point = np.sin(t * 150) > -.1
    fr = fr * (1 - .85 * patte)
    h = .0016 * fr + .0006 * plis + .0008 * patte - .0011 * l(cs, e_ * 1.2) - .0006 * l(s[0] + e_ * 5, e_)
    trame = .5 * np.sin(xx * 2.1) + .5 * np.sin(yy * 2.1) + .7 * bruit(1.1)
    lin = np.median(c[~np.isnan(places(V, F[(P[F] == P.max()).all(1)], U, n)[..., 0])], 0)
    ton = (1 + .030 * trame + .04 * bruit(q * 5)) * (1 + .24 * fr + .05 * plis) * (1 - .42 * bord) * (1 - .45 * l(cs, e_ * 1.3)) * (1 - .28 * (l(cs + e_ * 5, e_ * .8) + l(s[0] + e_ * 7, e_ * .8)) * point) * (1 - .22 * l(cs - e_ * 4, e_ * 4))
    c[Y0:Y1, X0:X1] = lin * ton[..., None]
    for zb in (1.012,):
        e = np.hypot(x, zz - zb)
        o = av * np.exp(-((e - .0070) / .0018) ** 2)
        k_ = av & (e < .0066)
        cc = c[Y0:Y1, X0:X1]
        cc *= (1 - .5 * o)[..., None]
        cc[k_] = (np.array([.115, .070, .036]) * (.75 + .45 * lisse(.0066, .0030, e))[..., None])[k_]
        h = np.where(k_, h + .0016, h)
    w = .80 + .14 * lisse(cs, s[3], z) - .10 * l(cs, e_ * 5)
    ao[Y0:Y1, X0:X1] = w[..., None] if ao.ndim == 3 else w
    pas = TAU * .075 / (max(a_, b_) * q)
    gy, gx = np.gradient(h / pas)
    e = np.dstack([-np.clip(gx, -.9, .9), np.clip(gy, -.9, .9), np.ones_like(gx)])
    nor[Y0:Y1, X0:X1] = e / np.linalg.norm(e, axis=2, keepdims=True) * .5 + .5


def poser_col(V, F, P):
    """Le bas du col repose sur la chemise tout autour : son bord est une couture nette, pas le croisement de deux étoffes."""
    from mathutils.bvhtree import BVHTree
    from scipy.ndimage import maximum_filter1d
    k = np.flatnonzero(P == P.max() - 5)
    A = V[k].reshape(-1, NC + 1, 3)[:, :NC].copy()
    c0, u = A[0].mean(0), A[3].mean(0) - A[0].mean(0)
    u /= np.linalg.norm(u)
    x = A[0, 0] - c0
    x -= u * (x @ u)
    x /= np.linalg.norm(x)
    y = np.cross(u, x)

    def polaire(Q):
        q = Q - c0
        return np.arctan2(q @ y, q @ x) % TAU, q @ u, np.hypot(q @ x, q @ y)
    T, H, R = polaire(A[:4])
    fois = np.linspace(0, TAU, 81)[:-1]

    def autour(t, i, v):
        o = np.argsort(T[i])
        return np.interp(t, np.r_[T[i][o] - TAU, T[i][o], T[i][o] + TAU], np.r_[v[o], v[o], v[o]])
    # la chemise, au-dessus de l'ourlet, rentre sous le col
    s = np.flatnonzero(np.isin(P, (TEE, P.max())))
    t, h, r = polaire(V[s])
    hs, rs = np.array([autour(t, i, H[i]) for i in range(4)]), np.array([autour(t, i, R[i]) for i in range(4)])
    but = np.array([np.interp(h[i], hs[:, i], rs[:, i]) for i in range(len(s))]) - .006
    m = lisse(-.016, -.002, h - hs[0]) * (h < hs[3]) * (r < rs[0] + .05)
    e = np.maximum(r - but, 0) * m
    d = P[s] == P.max()                                                        # le devant neuf est une grille : il s'enfonce en pente douce
    g = e[d].reshape(-1, 21)
    e[d] = np.maximum(g, gaussian_filter(g, (2.5, 1.2), mode='nearest')).ravel()
    V[s] -= (V[s] - c0 - np.outer(h, u)) / np.maximum(r, 1e-6)[:, None] * e[:, None]
    # puis l'ourlet se pose sur ce qui dépasse encore
    B = BVHTree.FromPolygons(V.tolist(), F[np.isin(P[F[:, 0]], (TEE, P.max()))].tolist())
    G_ = BVHTree.FromPolygons(V.tolist(), F[(P[F] == GILET).all(1)].tolist())
    for i, jeu in ((0, .0062), (1, .0045), (2, .0020)):
        e = np.zeros(80)
        for q, l in ((i, 0), (i, .25), (i, .5), (i, .75)):
            hh, rr = (autour(fois, i, v[i]) * (1 - l) + autour(fois, i + 1, v[i + 1]) * l for v in (H, R))
            for j, a in enumerate(fois):
                d = x * math.cos(a) + y * math.sin(a)
                p = B.ray_cast((c0 + u * hh[j] + d * (rr[j] + .070)).tolist(), (-d).tolist(), .085)[0]
                if p is not None:
                    e[j] = max(e[j], (np.asarray(p) - c0) @ d + jeu - rr[j])
        e = np.minimum(e, .045)
        e = gaussian_filter1d(maximum_filter1d(e, 13, mode='wrap'), 2.5, mode='wrap')
        for j, a in enumerate(fois):                                           # mais il reste sous les bretelles du gilet
            d = x * math.cos(a) + y * math.sin(a)
            for l in (0, .5):
                hh, rr = (autour(a, i, v[i]) * (1 - l) + autour(a, i + 1, v[i + 1]) * l for v in (H, R))
                p = G_.ray_cast((c0 + u * hh + d * .03).tolist(), d.tolist(), .11)[0]
                if p is not None:
                    e[j] = min(e[j], (np.asarray(p) - c0) @ d - .004 - rr)
        w = np.interp(T[i], np.r_[fois, TAU], np.r_[e, e[:1]]) + (.0052, .0016, 0)[i] * (.5 + .5 * np.sin(fronces(T[i])))
        A[i] += (A[i] - c0 - np.outer(H[i], u)) / R[i][:, None] * w[:, None]
        print('col', i, 'écarté de', (np.array([w.mean(), w.max()]) * 1000).round(1), 'mm')
    V[k] = np.concatenate([A, A[:, :1]], 1).reshape(-1, 3)
    return V


def mains(d, c):
    """Doigts repliés, la peau d'un doigt touche celle du voisin : l'allègement avait pris le mauvais. Chaque point retrouve sa place dans le corps d'origine, celle qui garde les distances."""
    import isaure_corps as I
    from corps import X, rot
    p, _ = I.posture(c, 1, 0)
    p['tete'] = rot(X, 4)
    c.poser(p)
    P = c.peau()
    Wm = TR._poids(c) @ TR.reunir(c.os)
    noms = [i for i, k in enumerate(TR.NOMS) if k.startswith(('hand', 'thumb', 'index', 'fingers', 'ring', 'pinky', 'forearm'))]
    Fc = np.array([[f[0], f[i], f[i + 1]] for f, g in zip(c.F, c.G) if g == 'body' for i in range(1, len(f) - 1)])
    Nc = TR.normales(P, Fc)
    cor = np.zeros(len(c.V), bool)
    cor[np.unique(Fc)] = True
    ids = np.flatnonzero(cor & (Wm[:, noms].sum(1) > .5))
    ar = cKDTree(P[ids])
    k = np.flatnonzero(d['tete_W'][:, noms].sum(1) > .5)
    V, F = d['tete_V'], d['tete_F']
    _, a, inv = np.unique(np.round(V[k] * 2e5).astype(int), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    rg = np.full(len(V), -1)
    rg[k] = inv
    Q, N = V[k][a], TR.normales(V, F)[k]
    Nq = np.zeros_like(Q)
    np.add.at(Nq, inv, N)
    Nq /= np.linalg.norm(Nq, axis=1, keepdims=True) + 1e-9
    e, j = ar.query(Q, 32)
    j = ids[j]
    so = np.einsum('vka,va->vk', Nc[j], Nq)
    base = e * 1.5 + .010 * np.clip(.5 - so, 0, 1)
    cur = j[np.arange(len(Q)), base.argmin(1)]
    f = rg[F]
    f = f[(f >= 0).all(1)]
    vo = [set() for _ in Q]
    for x in f:
        for u in range(3):
            vo[x[u]] |= {x[(u + 1) % 3], x[(u + 2) % 3]} - {x[u]}
    vo = [np.array(sorted(v), int) for v in vo]
    ch = 0
    for tour in range(12):
        ch = 0
        for i, v in enumerate(vo):
            if not len(v):
                continue
            r = np.linalg.norm(c.V[j[i]][:, None] - c.V[cur[v]][None], axis=2)
            b = np.linalg.norm(Q[i] - Q[v], axis=1)
            n = j[i][(base[i] + np.minimum(np.abs(r - b), .03).mean(1)).argmin()]
            ch += n != cur[i]
            cur[i] = n
        if not ch:
            break
    av = d['tete_W'][k].argmax(1)
    Wf = Wm[cur]
    for _ in range(2):
        Wf = np.stack([Wf[i] * .6 + Wf[v].mean(0) * .4 if len(v) else Wf[i] for i, v in enumerate(vo)])
    Wf = Wf[inv]
    d['tete_W'][k] = Wf
    # la forme de la main ouverte, posée par les mêmes os que dans le jeu : rouverte, elle est intacte
    Jq, Wq = TR.quatre(Wf)
    T0 = np.array([np.zeros(3) if r_[2] is None else c.tete[r_[2]] for r_ in TR.TABLE])
    X_ = c.V[cur].astype(float)
    N_ = TR.normales(c.V, Fc)[cur]
    for co in 'lr':                                                            # le bout des doigts, froissé par l'allègement autour des ongles, redevient rond
        for q in range(1, 6):
            bas, p, u, L_, n = doigt(c, co, q)
            s = (X_ - p) @ u
            r = X_ - p - s[:, None] * u
            b_ = np.flatnonzero((np.linalg.norm(r, axis=1) < .013) & (s > .002) & (s < L_ + .008))
            for _ in range(2):
                X_[b_] = X_[b_] * .55 + np.array([X_[vo[i]].mean(0) if len(vo[i]) else X_[i] for i in b_]) * .45
            s = np.clip((X_[b_] - p) @ u, 0, L_ - .007)
            m = X_[b_] - p - s[:, None] * u
            X_[b_] += m * .07
            m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
            g = lisse(.002, .009, (X_[b_] - p) @ u)[:, None] * .85
            N_[b_] = N_[b_] * (1 - g) + m * g
    x, nr = X_[inv], N_[inv]
    d['main_ouverte'] = np.full((len(V), 3), 9.)
    d['main_ouverte'][k] = x
    V[k] = np.einsum('vk,vka->va', Wq, np.einsum('vkab,vkb->vka', d['LB'][Jq], x[:, None] - T0[Jq]) + d['TB'][Jq])
    nb = np.einsum('vk,vka->va', Wq, np.einsum('vkab,vb->vka', d['LB'][Jq], nr))
    d['mains_N'] = (k, nb / (np.linalg.norm(nb, axis=1, keepdims=True) + 1e-9))
    print('mains :', len(Q), 'points,', int((d['tete_W'][k].argmax(1) != av).sum()), 'rattachés à un autre os,', tour + 1, 'tours')
    d['est_main'] = np.isin(np.arange(len(V)), k)
    # la peau posée contre la cuisse avait été retirée : on referme
    f = rg[F]
    f = f[(f >= 0).all(1)]
    E = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    cle = {(x, y) for x, y in E.tolist()}
    suit = {}
    for x, y in cle:
        if (y, x) not in cle:
            suit.setdefault(y, []).append(x)
    neuf, faits = fermer(suit, c.V[cur], lambda b: 3 <= len(b) <= 26)
    neuf = [[k[a[q]] for q in t] for t in neuf]
    if neuf:
        d['tete_F'] = np.concatenate([F, np.array(neuf)])
    print('mains : trous refermés', faits, 'par', len(neuf), 'triangles')


def bouche(d, Lh, Th):
    """Retire le fond de bouche mal fermé : les dents étaient derrière."""
    V, F, U = (d['tete_V'] - Th) @ Lh, d['tete_F'], d['tete_U']
    a = d['tete_a'][..., 0]
    n = len(a)
    m = V[F].mean(1)
    q = np.clip((U[F].mean(1) * [n, n]).astype(int), 0, n - 1)
    ao = np.stack([a[n - 1 - np.clip((U[F[:, i]][:, 1] * n).astype(int), 0, n - 1), np.clip((U[F[:, i]][:, 0] * n).astype(int), 0, n - 1)] for i in range(3)]).mean(0) * .5 + a[n - 1 - q[:, 1], q[:, 0]] * .5
    x = (np.abs(m[:, 0]) < .0285) & (m[:, 1] > -.1475) & (m[:, 1] < -.05) & (np.abs(m[:, 2] - 1.487) < .032) & (ao < .05)
    d['tete_F'] = F[~x]
    print('fond de bouche :', int(x.sum()), 'triangles retirés')


def fond():
    """Une poche sombre derrière les dents, ouverte vers l'avant : (V, F) dans le repère de la tête."""
    a = np.linspace(0, TAU, 13)[:, None]                                       # plus large que l'arc des dents : la poche passait devant les molaires
    y, x, z = np.array([-.137, -.124, -.106, -.086, -.074]), np.array([.0265, .0325, .0335, .0240, .0]), np.array([.0185, .0215, .0215, .0160, .0])
    V = np.stack(np.broadcast_arrays(x * np.cos(a), y[None], 1.486 + z * np.sin(a)), -1).reshape(-1, 3)
    F = np.array([[i * 5 + j, i * 5 + j + 1, (i + 1) * 5 + j + 1, i * 5 + j, (i + 1) * 5 + j + 1, (i + 1) * 5 + j] for i in range(12) for j in range(4)]).reshape(-1, 3)
    N = TR.normales(V, F)
    return V, F if (N * (V - [0, -.12, 1.486])).sum() < 0 else F[:, ::-1]


def effiler(d):
    """Retire les lambeaux de chemise restés sous le bras : petits morceaux isolés et triangles qui ne tiennent que par un côté."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    k, inv, _ = voisins(d, TEE)
    P, F = pieces(d), d['corps_F']
    t = np.flatnonzero((P[F] == TEE).all(1))
    f = inv[F[t] - k[0]]
    n = inv.max() + 1
    g = connected_components(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n)), directed=False)[1][f[:, 0]]
    nb = np.bincount(g)
    ok = nb[g] >= 60
    a0 = len(f)
    for _ in range(6):
        E = np.sort(np.stack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1), 2)
        cle = E[..., 0].astype(np.int64) * n + E[..., 1]
        u, c = np.unique(cle[ok], return_counts=True)
        seul = np.isin(cle, u[c == 1]).sum(1)
        m = ok & (seul >= 2)
        if not m.any():
            break
        ok &= ~m
    d['corps_F'] = np.delete(F, t[~ok], 0)
    print('chemise : lambeaux', int(a0 - ok.sum()), 'morceaux', np.sort(nb)[::-1][:6])


# ------------------------------------------------------------------ peau
def places(V, F, U, n):
    """Pour chaque point de la texture, l'endroit de la peau qu'il couvre."""
    R = np.full((n, n, 3), np.nan, np.float32)
    P = U[F] * [n, n]
    P[..., 1] = n - P[..., 1]
    for p, q in zip(P, V[F]):
        x0, y0 = np.maximum(np.floor(p.min(0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(p.max(0)).astype(int) + 2, n)
        yy, xx = np.mgrid[y0:y1, x0:x1] + .5
        (ax, ay), (bx, by), (cx, cy) = p
        D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(D) < 1e-9:
            continue
        a = ((by - cy) * (xx - cx) + (cx - bx) * (yy - cy)) / D
        b = ((cy - ay) * (xx - cx) + (ax - cx) * (yy - cy)) / D
        c = 1 - a - b
        k = (a > -.08) & (b > -.08) & (c > -.08)
        R[y0:y1, x0:x1][k] = (a[..., None] * q[0] + b[..., None] * q[1] + c[..., None] * q[2])[k]
    return R


def doublure_du_col(d, col):
    """L'intérieur du col est au fond de la capuche : blanc, il prenait la lumière du ciel et faisait un trou bleu à côté du cou. Il pioche sa couleur dans un coin d'ombre de la chemise.
    Rend (peinture de chaque point, triangles, points à dédoubler)."""
    from scipy.ndimage import binary_erosion, uniform_filter
    P, F, U = pieces(d), d['corps_F'], d['corps_U'].copy()
    n = len(col)
    k = np.flatnonzero(P == P.max() - 5)
    haut = d['corps_V'][k].reshape(-1, NC + 1, 3)[..., 2].mean(1).argmax()
    rang = np.where(P == P.max() - 5, (np.arange(len(P)) - k[0]) // (NC + 1), -1)
    m = np.isfinite(places(d['corps_V'], F[(P[F] == TEE).all(1)], U, n)[..., 0])
    g = np.where(m, col.astype(float).mean(2), 0)
    va = uniform_filter(g * g, 15) - uniform_filter(g, 15) ** 2
    but = .42 * np.median(g[m])
    y, x = np.unravel_index(np.where(binary_erosion(m, iterations=9), np.abs(uniform_filter(g, 15) - but) + np.sqrt(np.maximum(va, 0)), 1e9).argmin(), g.shape)
    t = (rang[F] >= haut).all(1)
    v, inv = np.unique(F[t], return_inverse=True)
    F = F.copy()
    F[t] = inv.reshape(-1, 3) + len(U)
    q = np.random.default_rng(1).uniform(-4, 4, (len(v), 2))
    print('doublure du col :', int(t.sum()), 'triangles, couleur', col[y, x])
    return np.concatenate([U, (np.c_[x + .5 + q[:, 0], n - y - .5 + q[:, 1]] / n).astype(U.dtype)]), F, v


def ranger_peau(d, visage=1.6, main=1.1):
    """Le visage n'avait qu'un sixième de l'image de la peau, le reste allait à des morceaux cachés : il est agrandi, tout le reste se serre. Une bande reste libre en haut."""
    from scipy.ndimage import binary_dilation, binary_erosion, distance_transform_edt, map_coordinates
    from scipy.signal import fftconvolve
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    from PIL import Image, ImageDraw
    U, F, W = d['tete_U'].astype(float), d['tete_F'], d['tete_W']
    _, so = np.unique(np.round(U * 4096).astype(int), axis=0, return_inverse=True)
    so = so.ravel()
    net = np.abs(U[F] - np.roll(U[F], 1, 1)).max((1, 2)) < .06                   # un triangle qui enjambe deux morceaux ne les lie pas
    g, n_ = so[F[net]], so.max() + 1
    lot = connected_components(coo_matrix((np.ones(2 * len(g)), (np.r_[g[:, 0], g[:, 1]], np.r_[g[:, 1], g[:, 2]])), (n_, n_)), False)[1][so]
    M = 512                                                                      # le damier où l'on range
    pris = np.zeros((M, M), bool)
    pris[int(.842 * M):] = True
    os_ = TR.NOMS.index
    I_ = []
    for q in np.unique(lot[F[net][:, 0]]):
        f = F[net][lot[F[net][:, 0]] == q]
        p = U[np.unique(f)]
        w = W[np.unique(f)].mean(0)
        k = 1.
        if len(f) > 2000 and w[os_('head')] > .3:
            k = visage
        elif len(f) > 800:
            k = main
        elif len(f) < 30:
            k = .8
        elif 500 < len(f) < 700:
            k = .5                                                               # l'intérieur des orbites
        I_.append((q, f, p.min(0), p.max(0), k))
    I_.sort(key=lambda i: -((i[3] - i[2]) * i[4]).prod())
    neuf, faire = U.copy(), []
    for q, f, a, b, k in I_:
        t = np.ceil((b - a) * k * M).astype(int) + 5
        im = Image.new('L', (int(t[0]), int(t[1])))
        dr = ImageDraw.Draw(im)
        for x in ((U[f] - a) * k * M + 2.5):
            dr.polygon([tuple(y) for y in x.tolist()], fill=1, outline=1)
        m = binary_dilation(np.asarray(im) > 0, iterations=2)
        cout = fftconvolve(pris.astype(float), m[::-1, ::-1].astype(float), 'valid')
        y, x = np.nonzero(cout < .5)
        assert len(y), 'plus de place pour un morceau de peau'
        j = np.argmin(np.maximum(x + t[0], (y + t[1]) * .6) + .01 * (x + y))
        o = np.array([x[j], y[j]])
        pris[o[1]:o[1] + t[1], o[0]:o[0] + t[0]] |= m
        dec = (o + 2.5) / M
        i = lot == q
        neuf[i] = (U[i] - a) * k + dec
        faire.append((f, a, k, dec, o, t, m))
    for nom in ('tete_c', 'tete_n', 'tete_a'):
        A = np.asarray(d[nom], np.float32)
        n = len(A)
        B, vu = np.zeros_like(A), np.zeros((n, n), bool)
        for f, a, k, dec, o, t, m in faire:
            im = Image.new('L', (n, n))
            dr = ImageDraw.Draw(im)
            for x in neuf[f] * [n, -n] + [0, n]:
                dr.polygon([tuple(y) for y in x.tolist()], fill=1, outline=1)
            yy, xx = np.nonzero(np.asarray(im))
            su = np.c_[(xx + .5) / n, 1 - (yy + .5) / n]
            su = (su - dec) / k + a
            co = np.array([(1 - su[:, 1]) * n - .5, su[:, 0] * n - .5])
            for h in range(A.shape[2]):
                B[yy, xx, h] = map_coordinates(A[..., h], co, order=1, mode='nearest')
            vu[yy, xx] = True
        i = distance_transform_edt(~binary_erosion(vu, iterations=2 if n > 1500 else 1), return_distances=False, return_indices=True)      # la cuisson laissait une frange noire au bord
        d[nom] = B[i[0], i[1]]
    d['tete_U'] = neuf.astype(d['tete_U'].dtype)
    print('peau rangée :', len(I_), 'morceaux, visage agrandi', visage, 'fois, damier occupé à', round(float(pris.mean()) * 100), '%', flush=True)
    return net


def paumes(d, lin, nor, em):
    """Là où les doigts fermés touchaient la paume, la peinture n'avait jamais été cuite : des fentes noires. On les remplit de la peau voisine."""
    from scipy.ndimage import binary_dilation, distance_transform_edt
    e = em[..., 0] > .5
    l = d['tete_c'].sum(2)
    m = np.median(l[e])
    noir = binary_dilation(e & (l < m * .55), iterations=4) & e
    i = distance_transform_edt(noir | ~e, return_distances=False, return_indices=True)
    neuf = np.stack([gaussian_filter(lin[..., h][i[0], i[1]], 3) for h in range(3)], -1)
    lin[noir] = neuf[noir]
    # une paume n'a pas deux couleurs : les écarts larges sont adoucis, les plis restent
    k = gaussian_filter(e.astype(float), 26) + 1e-6
    large = np.stack([gaussian_filter(lin[..., h] * e, 26) / k for h in range(3)], -1)
    moy = np.median(lin[e], 0)
    lin[e] *= ((moy / np.maximum(large, .01)) ** .7).clip(.75, 1.9)[e]
    v = nor * 2 - 1
    pe = gaussian_filter(e.astype(float), 9) + 1e-6
    for h in (0, 1):                                                           # une pente large vient de la main fermée de la cuisson, pas de la peau : on ne garde que le grain et les plis
        v[..., h] = np.where(e, (v[..., h] - gaussian_filter(np.where(e, v[..., h], 0), 9) / pe) * .8, v[..., h])
    faux = e & ((v[..., 2] < .45) | (np.abs(np.linalg.norm(v, axis=2) - 1) > .25))      # le relief aussi : un creux tourné vers l'intérieur fait un trou noir
    faux = binary_dilation(faux, iterations=5)
    v[..., 2] = np.where(e, np.sqrt(np.clip(1 - v[..., 0] ** 2 - v[..., 1] ** 2, .1, 1)), v[..., 2])
    nor[e] = (v / np.linalg.norm(v, axis=2, keepdims=True) * .5 + .5)[e]
    poids = gaussian_filter(faux.astype(float), 2)[..., None].clip(0, 1)
    poids = np.maximum(poids, faux[..., None])
    nor[:] = nor * (1 - poids) + np.array([.5, .5, 1]) * poids
    print('mains :', int(noir.sum()), 'points de peinture refaits,', int(faux.sum()), 'de relief', flush=True)


def doigt(c, co, f):
    """La dernière phalange d'un doigt, main ouverte : (base, tête, direction, longueur, côté de l'ongle)."""
    a, p = c.tete[f'finger{f}-2.{co.upper()}'], c.tete[f'finger{f}-3.{co.upper()}']
    b = c.V[c.grp[f'joint-{co}-finger-{f}-4']].mean(0)
    L_ = np.linalg.norm(b - p)
    u = (b - p) / L_
    r = c.V[:13380] - p
    s = r @ u
    r = r - s[:, None] * u
    q = (np.linalg.norm(r, axis=1) < .013) & (s > .006) & (s < .035)
    n = (r[q] / (np.linalg.norm(r[q], axis=1, keepdims=True) + 1e-9)).mean(0)      # l'ongle est dessiné plus fin que le reste
    if f == 1:
        n = p * 0 - (a - (c.tete[f'finger1-1.{co.upper()}'] + p) / 2)
    n = n - (n @ u) * u
    return a, p, u, L_, n / np.linalg.norm(n)


def ongles(d, c, lin, nor, F, U):
    """Des ongles courts de quelqu'un qui travaille : une plaque un peu plus claire, le bord, la peau autour."""
    n = len(lin)
    m = d['est_main'][F].all(1) & (d['main_ouverte'][F] < 5).all((1, 2))
    R = places(d['main_ouverte'], F[m], U, n)
    yy, xx = np.nonzero(np.isfinite(R[..., 0]))
    P = R[yy, xx].astype(float)
    teint = np.median(lin[yy, xx], 0)
    for co in 'lr':
        for f in range(1, 6):
            _, p, u, L_, no = doigt(c, co, f)
            q = P - p
            s = q @ u
            a = q - s[:, None] * u
            r = np.linalg.norm(a, axis=1) + 1e-9
            la = np.arcsin(np.clip(a @ np.cross(no, u) / r, -1, 1)) * np.minimum(r, .0085)
            w = {1: .0066, 5: .0040}.get(f, .0050)
            lo = w * 1.30
            ce = L_ - .0012 - lo
            k = (r < .016) & (s > 0) & (a @ no > .15 * r)
            e = np.where(k, ((np.abs(la) / w) ** 3.2 + (np.abs(s - ce) / lo) ** 3.2) ** (1 / 3.2), 9)      # 1 au bord de l'ongle
            pl = lisse(1.04, .93, e)
            bord = np.exp(-((e - 1.02) / .085) ** 2) * (e < 5)
            bout = pl * lisse(ce + lo * .80, ce + lo * .92, s)
            lune = pl * lisse(ce - lo * .55, ce - lo * .80, s + 3 * la ** 2 * 60)
            x = lin[yy, xx]
            coul = teint * [1.12, 1.10, 1.14]
            x = x * (1 - .62 * pl[:, None]) + coul * .62 * pl[:, None]
            x = x * (1 + (.16 * bout + .10 * lune)[:, None]) * (1 - .42 * bord[:, None] * np.array([.8, 1, 1]))
            lin[yy, xx] = x
            z = nor[yy, xx]
            nor[yy, xx] = z * (1 - .8 * pl[:, None]) + np.array([.5, .5, 1]) * .8 * pl[:, None]


def poignets(d, TB):
    """Le poignet, allégé à quatre points, s'étranglait dans la manchette : un manchon ovale, de l'avant-bras à la main."""
    V, W, U, F = d['tete_V'], d['tete_W'], d['tete_U'], d['tete_F']
    s = []
    u_ = np.unique(F)
    for k in 'RL':
        a, b, m = (TB[i_(f'{q}_{k}')] for q in ('forearm', 'hand', 'fingers_1'))
        ax, hd = (b - a) / np.linalg.norm(b - a), (m - b) / np.linalg.norm(m - b)
        lx = TB[i_(f'index_1_{k}')] - TB[i_(f'pinky_1_{k}')]
        dos = u_[(W[u_, i_(f'hand_{k}')] > .95)]
        c0 = dos[np.argmin(np.linalg.norm(V[dos] - (b + (m - b) * .55), axis=1))]
        Q, Wn, Un = [], [], []
        ta = np.linspace(0, TAU, 13)
        for h, n, w, r in ((-.060, ax, (0, 1), (.0290, .0225)), (-.030, ax, (0, 1), (.0280, .0212)), (-.012, unit_(ax * 2 + hd), (.35, .65), (.0272, .0186)), (.004, unit_(ax + hd * 2), (.8, .2), (.0260, .0162)), (.017, hd, (1, 0), (.0215, .0105))):
            x = unit_(lx - (lx @ n) * n)
            y = np.cross(n, x)
            c = b + (ax * h if h < 0 else hd * h)
            Q.append(c + np.cos(ta)[:, None] * x * r[0] + np.sin(ta)[:, None] * y * r[1])
            p = np.zeros((13, len(TR.NOMS)), np.float32)
            p[:, i_(f'hand_{k}')], p[:, i_(f'forearm_twist_{k}')] = w
            Wn.append(p)
            Un.append(U[c0] + np.c_[.011 * np.abs(ta / np.pi - 1) - .005, np.full(13, h * .22)])
        n0 = len(V) + sum(len(q[0]) for q in s)
        f = np.array([[i * 13 + j, i * 13 + j + 1, (i + 1) * 13 + j + 1, i * 13 + j, (i + 1) * 13 + j + 1, (i + 1) * 13 + j] for i in range(4) for j in range(12)]).reshape(-1, 3)
        Q = np.concatenate(Q)
        if (TR.normales(Q, f)[:13] * (Q[:13] - (b - ax * .060))).sum() < 0:
            f = f[:, ::-1]
        s.append((Q, np.concatenate(Wn), np.concatenate(Un), f + n0))
    n = sum(len(q[0]) for q in s)
    d['tete_V'], d['tete_W'], d['tete_U'] = (np.concatenate([d[t]] + [q[j] for q in s]).astype(d[t].dtype) for j, t in enumerate(('tete_V', 'tete_W', 'tete_U')))
    d['tete_F'] = np.concatenate([F] + [q[3] for q in s])
    for t in [t for t in d if t.startswith('f_')] + ['tete_N']:
        if t in d:
            d[t] = np.concatenate([d[t], np.zeros((n, *d[t].shape[1:]), d[t].dtype)])
    d['est_main'] = np.r_[d['est_main'], np.ones(n, d['est_main'].dtype)]
    d['main_ouverte'] = np.r_[d['main_ouverte'], np.full((n, 3), 9.)]


def unit_(v):
    return v / np.linalg.norm(v)


def poils(X, Z, ou, brins, large, force):
    """Le voile laissé par des poils fins vus de face. brins : (n, m, 2) points le long de chaque poil, force : (n,)."""
    n, m = brins.shape[:2]
    t = np.linspace(0, 1, 40)
    k = np.minimum((t * (m - 1)).astype(int), m - 2)
    q = (t * (m - 1) - k)[None, :, None]
    P = brins[:, k] * (1 - q) + brins[:, k + 1] * q
    f = (force[:, None] * (1 - .75 * t ** 2)).ravel()
    e, i = cKDTree(P.reshape(-1, 2)).query(np.c_[X[ou], Z[ou]], 3, distance_upper_bound=large * 2.2)
    f = np.r_[f, 0]
    v = f[np.minimum(i, len(f) - 1)] * np.where(np.isfinite(e), np.exp(-(np.where(np.isfinite(e), e, 9) / large) ** 2), 0)
    s = np.zeros(X.shape)
    s[ou] = 1 - np.prod(1 - np.clip(v * [1, .5, .35], 0, 1), 1)
    return s


def pilosite(lin, X, Y, Z, oeil, racines, sourcils):
    """Les sourcils et la naissance des cheveux, poil par poil : ni touffes, ni bord net."""
    r = np.random.default_rng(11)
    z = Z - oeil[2]
    devant = Y - oeil[1] < .045
    # les sourcils : droits près du nez, couchés vers la tempe, sur la courbe de ceux d'avant
    p = sourcils.reshape(-1, 3) - [0, 0, oeil[2]]
    c = np.polyfit(np.abs(p[:, 0]), p[:, 2], 2)
    x0, x1 = np.quantile(np.abs(p[:, 0]), (.01, .985))
    B, fo = [], []
    for sg in (-1, 1):
        for _ in range(520):
            t = r.beta(.95, 1.25)
            e = np.clip(r.normal(0, .45), -1, 1)
            l_ = np.interp(t, (0, .12, .35, .7, 1), (.0017, .0026, .0027, .0017, .0005))
            x = x0 + (x1 - x0) * t
            h = np.polyval(c, x) - .0012 + e * l_
            an = np.interp(t, (0, .10, .3, .65, 1), (82, 62, 30, 4, -22)) - e * np.interp(t, (0, .2, .6, 1), (4, 24, 20, 6)) + r.normal(0, 7)
            lg = np.interp(t, (0, .2, .7, 1), (.0042, .0062, .0060, .0040)) * r.uniform(.7, 1.1)
            u, co = np.radians(an), np.radians(-r.uniform(8, 26))
            a = np.array([x, h])
            b = a + lg * .5 * np.array([np.cos(u), np.sin(u)])
            d_ = b + lg * .5 * np.array([np.cos(u + co), np.sin(u + co)])
            B.append(np.array([a, b, d_]) * [sg, 1])
            fo.append(r.uniform(.45, .85) * np.interp(t, (0, .06, .9, 1), (.55, 1, 1, .7)))
    ou = devant & (np.abs(X) < .066) & (np.abs(z - np.polyval(c, np.abs(np.where(np.abs(X) < 1, X, 0)))) < .014)
    v = poils(X, z, ou, np.array(B), .00021, np.array(fo))
    lin *= (1 - v)[..., None]
    lin += TR.BRUN * .34 * v[..., None]
    # la naissance des cheveux : des racines de plus en plus rares vers le front
    q = racines - [0, 0, oeil[2]]
    q = q[(q[:, 1] - oeil[1] < .075) & (q[:, 2] > .005)]
    an, ra = np.arctan2(q[:, 2], q[:, 0]), np.hypot(q[:, 0], q[:, 2])
    th = np.linspace(.15, np.pi - .15, 40)
    bo = np.array([np.quantile(ra[np.abs(an - a) < .07], .04) if (np.abs(an - a) < .07).sum() > 4 else np.nan for a in th])
    bo = np.interp(th, th[np.isfinite(bo)], bo[np.isfinite(bo)])
    bo = gaussian_filter(np.interp(th, th, bo), 1.0)
    n = 4200
    a = r.uniform(th[0], th[-1], n)
    d0 = np.interp(a, th, bo) + .0030 - r.exponential(.0030, n).clip(0, .0125)
    lg = r.uniform(.005, .011, n)
    pe = np.sign(np.cos(a)) * -r.uniform(.05, .55, n) + r.normal(0, .12, n)
    T_ = np.linspace(0, 1, 4)[None]
    rr = d0[:, None] + lg[:, None] * T_
    aa = a[:, None] + pe[:, None] * lg[:, None] * T_ / .08
    ou = (Y - oeil[1] < .085) & (z > .0) & (np.abs(X) < .1)
    v = poils(X, z, ou, np.stack([rr * np.cos(aa), rr * np.sin(aa)], -1), .00024, r.uniform(.35, .85, n))
    lin *= (1 - v)[..., None]
    lin += TR.BRUN * .9 * v[..., None]
    print('pilosité : sourcils de', round(x0 * 1000), 'à', round(x1 * 1000), 'mm, front à', (bo[[0, 10, 20, 30, 39]] * 1000).round(), 'mm', flush=True)


def peindre(lin, nor, rug, R, oeil, racines, sourcils):
    """R : places des points dans le repère de la tête. Joues et nez rougis par le froid, cernes, rides, grain, et le cuir chevelu sous les cheveux."""
    n = len(lin)
    ok = np.isfinite(R[..., 0]) & (R[..., 2] > oeil[2] - .13)
    X, Y, Z = (np.where(ok, R[..., i], 9.) for i in range(3))
    ax, z = np.abs(X), Z - oeil[2]
    av = lisse(.05, .02, Y - oeil[1]) * ok
    r = np.random.default_rng(4)
    br = lambda s: (lambda b: b / b.std())(gaussian_filter(r.normal(0, 1, (n, n)), s))
    g = lambda dx, dz, sx, sz: np.exp(-(dx / sx) ** 2 - (dz / sz) ** 2) * av
    teinte = lambda m, k: lin.__imul__(1 - m[..., None] * (1 - np.array(k)))
    rou = (.85 * g(ax - .038, z + .032, .019, .016) + .8 * g(X, z + .030, .013, .012) + .35 * g(X, z + .100, .018, .012) + .25 * g(X, z - .040, .035, .014)) * np.clip(.85 + .22 * br(n / 170) + .10 * br(n / 600), .3, 1.4)
    teinte(np.clip(rou, 0, 1), (1.10, .74, .68))
    cer = g(ax - .027 - .003 * (z + .012) / .01, z + .0145, .0135, .0050) + .6 * g(ax - .0145, z + .0060, .0050, .0070)
    teinte(np.clip(cer, 0, 1), (.70, .60, .66))
    teinte(np.clip(.7 * g(ax - .029, z - .0095, .015, .0042), 0, 1), (.80, .66, .62))
    zl = z + .0672 + .0016 * np.cos(X * 150)
    lev = np.exp(-(zl / (.0070 * np.sqrt(np.clip(1 - (ax / .0275) ** 2, .03, 1)))) ** 4) * lisse(.0255, .0200, ax) * av
    teinte(np.clip(lev * .55, 0, 1), (1.05, .68, .70))
    lin *= (1 + .045 * br(n / 60) + .035 * br(n / 380))[..., None]
    # rides : la distance à quelques courbes, en creux
    rides = np.zeros((n, n))

    def ride(e, larg, prof, masque):
        nonlocal rides
        rides = rides + prof * np.exp(-(e / larg) ** 2) * masque * av
    vx = np.where(X < 5, X, 0)
    for i, (h, p) in enumerate(((.0385, .55), (.0465, .8), (.0545, .6))):
        ride(z - h - .0030 * np.sin(vx * 60 + i) - .0016 * np.sin(vx * 170 + 2 * i) + 6 * vx ** 2, .0011, p, lisse(.036, .020, ax) * (.6 + .4 * np.sin(vx * 210 + i * 2)))
    for s_, p in ((1, .7), (-1, .5)):
        ride(vx - s_ * (.0060 + .10 * (z - .018)), .0010, p, lisse(.004, .012, z) * lisse(.032, .022, z))
    cx, cz = ax - .0455, z + .0005                                             # le coin de l'œil
    an, ra = np.arctan2(cz, cx), np.hypot(cx, cz)
    for a_, p in ((.55, .6), (.16, .8), (-.24, .8), (-.62, .6)):
        ride((an - a_ - 6 * ra * np.sign(a_)) * ra, .00085, p, lisse(.002, .005, ra) * lisse(.021, .010, ra) * (np.abs(an - a_) < .5))
    t = np.clip((-.026 - z) / .032, 0, 1)                                      # du nez au coin de la bouche
    ride(ax - (.0175 + .0125 * t ** .8), .0016, .9, lisse(-.024, -.030, z) * lisse(-.062, -.054, z))
    ride(ax - (.0265 + .002 * np.clip((-.062 - z) / .02, 0, 1)), .0013, .45, lisse(-.060, -.065, z) * lisse(-.084, -.076, z))
    for h, p in ((-.0180, .7), (-.0225, .5)):                                  # sous les yeux
        ride(z - h - 14 * (ax - .029) ** 2, .0009, p, lisse(.013, .019, ax) * lisse(.045, .038, ax))
    lin *= (1 - .20 * np.clip(rides, 0, 1))[..., None]
    grain = -.07 * np.abs(br(1.1)) * av - .045 * br(2.4) * av
    h = grain - 2.6 * gaussian_filter(rides, .8)
    gy, gx = np.gradient(h)
    v = nor * 2 - 1
    v[..., 0] -= gx * .55 * ok
    v[..., 1] += gy * .55 * ok
    v /= np.linalg.norm(v, axis=2, keepdims=True)
    nor[:] = v * .5 + .5
    rug[:] = np.clip(rug + .08 * av - .10 * g(X, z + .02, .012, .03) - .06 * g(X, z - .045, .03, .012) + .03 * br(3) * av, .3, .9)
    # le cuir chevelu prend la couleur des racines
    k = np.flatnonzero(ok.ravel() & (z.ravel() > -.09))
    e = np.full(n * n, 9.)
    e[k] = cKDTree(racines).query(R.reshape(-1, 3)[k])[0]

    m = lisse(.0030, .0002, e.reshape(n, n)) * .9
    lin *= (1 - m)[..., None]
    lin += TR.BRUN * .8 * m[..., None]
    pilosite(lin, X, Y, Z, oeil, racines, sourcils)


def dents(n, ivoire, haut):
    """Une rangée de dents : le bord en bas si haut, la gencive de l'autre côté, un peu usées, jamais d'un blanc égal."""
    r = np.random.default_rng(6 if haut else 7)
    l = np.array([.8, .8, .85, .9, .95, .95, .9, .9, 1.0, .9, 1.25 if haut else .8] * 1)
    l = np.r_[l, l[::-1]] * r.uniform(.94, 1.06, 22)
    b = np.r_[0, np.cumsum(l)] / l.sum() * n
    y, x = np.mgrid[0:n, 0:n] + .5
    k = np.clip(np.searchsorted(b, x) - 1, 0, 21)
    q = (x - b[k]) / (b[k + 1] - b[k])
    v = y / n if haut else 1 - y / n                                           # 0 à la gencive, 1 au bord
    bord = .93 + r.uniform(-.03, .03, 22)[k] - .10 * np.abs(q - .5) ** 2 * 4
    gen = .34 + .10 * (np.abs(q - .5) * 2) ** 2
    d = lisse(.0, .10, np.minimum(q, 1 - q)) * lisse(0, .03, bord - v)
    c = np.array(ivoire) * (r.uniform(.82, 1.05, 22)[k] * (.62 + .38 * d) * (1 - .25 * lisse(.6, .2, v)))[..., None]
    c = c * d[..., None] + np.array([.045, .026, .018]) * (1 - d[..., None])
    g = lisse(gen + .03, gen - .03, v)[..., None]
    return c * (1 - g) + np.array([.150, .040, .036]) * g * (.5 + .5 * v / .34)[..., None]


# ------------------------------------------------------------------ cheveux
def texture_nappe(n=1024):
    """À gauche les quatre bandes des mèches, à droite une nappe pleine : (couleur et transparence, relief)."""
    from PIL import Image, ImageDraw
    m = TR.meches_carte(n // 2)
    r = np.random.default_rng(12)
    w, h, g = n // 2, n, 2
    C, A = Image.new('L', (w * g, h * g), 70), Image.new('L', (w * g, h * g), 0)
    dc, da = ImageDraw.Draw(C), ImageDraw.Draw(A)
    for i in range(2600):
        me = int(r.integers(0, 26))
        x0 = (me + .5 + r.normal(0, .26)) / 26 * w * g
        l = r.uniform(.86, 1.0) if r.random() < .8 else r.uniform(.6, .9)
        t = np.linspace(0, l, 16)
        cen = (me + .5) / 26 * w * g
        ph = me * 2.4
        x = x0 + (cen - x0) * .75 * t ** 2.2 + w * g / 26 * .55 * np.sin(t * 5 + ph) * t + r.normal(0, .8)
        q = [(float(a), float(b * h * g)) for a, b in zip(x, t)]
        v = int(np.clip(128 + 26 * math.sin(me * 1.9) + r.normal(0, 38), 25, 252))
        dc.line(q, fill=v, width=3 if i % 5 else 2)
        da.line(q, fill=255, width=7)
        if x0 < 30 or x0 > w * g - 30:                                         # le motif se referme sur ses bords
            s = w * g if x0 < 30 else -w * g
            dc.line([(a + s, b) for a, b in q], fill=v, width=3)
    c = np.asarray(C.resize((w, h), 1), float) / 128
    a = np.asarray(A.resize((w, h), 1), float) / 255
    y = np.linspace(0, 1, h)[:, None]
    a = np.where(y < .84, 1, a)
    col = TR.BRUN * 1.7 * (c * (.55 + .55 * lisse(0, .16, y) + .12 * np.sin(y * 7)))[..., None] ** 1.05
    col = col * (1 + np.array([.35, .12, 0]) * lisse(.55, 1, y)[..., None])
    N = np.zeros((n, n, 4))
    N[..., :3] = TR.srgb(TR.BRUN)
    m = m.copy()
    m[..., :3] = np.clip(m[..., :3] * 1.34, 0, 1)
    N[:, :w] = np.asarray(TR.grandir(m, n))[:, ::2] if False else np.repeat(m, 2, 0)[:n, :w]
    N[:, w:] = np.dstack([TR.srgb(col), a])
    H = np.zeros((n, n))
    H[:, w:] = gaussian_filter(c, (3, .8)) * 1.0
    gy, gx = np.gradient(H)
    v = np.dstack([-gx * 1.6, gy * .5, np.ones_like(H)])
    v[:, w - 2:w + 2] = (0, 0, 1)
    return N, v / np.linalg.norm(v, axis=2, keepdims=True) * .5 + .5


def nappes(S, peau, Fpeau, xr=.0145, nu=24, nv=12):
    """S : mèches (n, 14, 3) dans le repère de la tête, racines près de la raie. Deux nappes, une par côté : (V, N, U, F)."""
    ct = np.array([xr, S[:, 0, 1].min() + .085, S[:, 0, 2].max() - .085])
    V_, U_, F_, b = [], [], [], 0
    r = np.random.default_rng(2)
    P_av = peau[(peau[:, 2] > 1.42) & (peau[:, 1] < -.02) & (np.abs(peau[:, 0]) < .095)]
    devant = cKDTree(np.c_[np.abs(P_av[:, 0]), P_av[:, 2]])
    for sg in (-1, 1):
        k = (np.abs(S[:, 0, 0] - xr) < .013) & ((S[:, 3, 0] - xr) * sg > .004)
        s = S[k]
        ph = np.arctan2(s[:, 0, 2] - ct[2], -(s[:, 0, 1] - ct[1]))
        ph = np.where(ph < -1.6, ph + TAU, ph)
        p0, p1 = np.quantile(ph, .004), min(np.quantile(ph, .985), math.radians(172))
        t = np.linspace(0, 1, nv) ** 1.25 * 13
        t0 = np.minimum(t.astype(int), 12)
        q = s[:, t0] * (1 - (t - t0))[None, :, None] + s[:, t0 + 1] * (t - t0)[None, :, None]
        G_ = []
        for i, c in enumerate(np.linspace(p0, p1, nu)):
            w = np.exp(-((ph - c) / .055) ** 2)
            w /= w.sum()
            m = np.einsum('k,kvd->vd', w, q)
            axe = np.array([xr * .3, ct[1] + .01, ct[2] - .02])
            o = m - axe
            o[:, 2] = np.maximum(o[:, 2], 0)
            o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-9
            mo = np.linspace(0, 1, nv)
            m = m + o * (.0045 * np.clip(mo * 6, 0, 1) + .0026 * math.sin(i * 2.1) * np.clip(mo * 3, 0, 1))[:, None]
            m[0] = q[:, 0][np.argmin(np.abs(ph - c))] * .5 + m[0] * .5
            G_.append(m)
        G_ = np.array(G_)
        # les cheveux s'ouvrent sur le front et descendent le long des joues : ils ne barrent plus l'œil
        for i in range(nu):
            z = G_[i, :, 2]
            lim = np.interp(z, [1.44, 1.47, 1.50, 1.53, 1.55, 1.565, 1.58, 1.592, 1.602, 1.612], [.066, .070, .077, .0800, .079, .075, .067, .055, .037, .0]) + .0030 * i
            lim = np.minimum(lim, .086)
            av = lisse(-.035, -.075, G_[i, :, 1]) * (np.arange(nv) > 0)
            x = np.abs(G_[i, :, 0])
            nx_ = x + (np.maximum(x, lim) - x) * av
            bouge = nx_ - x
            G_[i, :, 0] = np.where(bouge > 1e-5, sg * nx_, G_[i, :, 0])
            e, j = devant.query(np.c_[nx_, z], 6)
            ys = P_av[j, 1].min(1) - .0095 + np.clip(nx_ - .068, 0, .02) * 2.6
            G_[i, :, 1] = np.where(bouge > 1e-5, np.maximum(G_[i, :, 1], ys), G_[i, :, 1])
        q = G_.reshape(-1, 3)
        h = q[:, 2] > ct[2] - .105
        q[h] = dehors(q[h], peau, Fpeau, .0085, 4)
        G_ = q.reshape(nu, nv, 3)
        G_ = np.concatenate([G_[:1], gaussian_filter1d(G_, .9, axis=0)[1:-1], G_[-1:]])
        for i in range(nu):                                                    # une mèche ne fait pas de coude
            G_[i, 1:-1] = gaussian_filter1d(G_[i], .7, axis=0)[1:-1]
        G_[:, 0] = gaussian_filter1d(G_[:, 0], 1.2, axis=0)
        G_[:, 0, 0] = xr - sg * .0015
        G_[:, 0, 2] += .0012
        V_.append(G_.reshape(-1, 3))
        lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G_[:, nv // 2], axis=0), axis=1))]
        u = .5 + .5 * (.02 + .96 * np.abs(((lg / .17 + .5 * (sg > 0)) % 2) - 1))
        v = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G_.mean(0), axis=0), axis=1))]
        U_.append(np.stack(np.broadcast_arrays(u[:, None], 1 - .995 * (v / v[-1])[None]), -1).reshape(-1, 2))
        f = np.array([[i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, i * nv + j, (i + 1) * nv + j + 1, (i + 1) * nv + j] for i in range(nu - 1) for j in range(nv - 1)]).reshape(-1, 3)
        N = TR.normales(V_[-1], f)
        if (N * (V_[-1] - ct)).sum() < 0:
            f = f[:, ::-1]
        F_.append(f + b)
        b += len(V_[-1])
        for j, (dv, la, ba) in enumerate(((.0005, .013, 0), (.0035, .012, 1), (.0060, .010, 2), (.0085, .009, 3))):      # le bord du front : des cheveux de plus en plus rares
            c = G_[0] + (G_[0] - G_[2]) / np.maximum(np.linalg.norm(G_[0] - G_[2], axis=1, keepdims=True), 1e-6) * (dv * np.clip(np.linspace(.4, 3, nv), 0, 1))[:, None]
            c = c - (c - ct) * [[.004 * j, .004 * j, .004 * j]]
            la_ = (G_[0] - G_[2]) / np.maximum(np.linalg.norm(G_[0] - G_[2], axis=1, keepdims=True), 1e-6)
            Q = np.concatenate([c - la_ * la / 2, c + la_ * la / 2])
            V_.append(Q)
            x0 = (ba + (.04 if (j + (sg > 0)) % 2 else .96)) / 8
            x1 = (ba + (.96 if (j + (sg > 0)) % 2 else .04)) / 8
            vv = 1 - .985 * np.linspace(0, 1, nv)
            U_.append(np.concatenate([np.c_[np.full(nv, x0), vv], np.c_[np.full(nv, x1), vv]]))
            f = np.array([[i, i + 1, nv + i + 1, i, nv + i + 1, nv + i] for i in range(nv - 1)]).reshape(-1, 3)
            N = TR.normales(Q, f)
            if (N * (Q - ct)).sum() < 0:
                f = f[:, ::-1]
            F_.append(f + b)
            b += len(Q)
        print('nappe', sg, 'mèches', int(k.sum()), 'de', round(math.degrees(p0)), 'à', round(math.degrees(p1)), 'degrés')
    V, F = np.concatenate(V_), np.concatenate(F_)
    return V, TR.normales(V, F), np.concatenate(U_), F
