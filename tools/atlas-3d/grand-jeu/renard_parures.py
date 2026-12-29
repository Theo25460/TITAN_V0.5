"""TITAN : les quatre parures du renard, posées sur son pelage.  python renard_parures.py [--sortie dossier]

Chaque point est cherché sur la peau du renard : un rayon part de l'axe du cou et s'arrête au poil. Le bord du tissu passe sous le poil, le milieu dépasse,
et chaque point prend les os de l'endroit qu'il touche : quand le renard baisse la tête ou s'assoit, la parure plie avec lui.
Écrit renard-parures.glb : quatre maillages, le squelette du renard, une teinte par point, aucune image. Demande bete-renard.npz (betes_village.py renard)."""
import math
import os
import sys

import numpy as np

import betes_village as B
from glb import Glb

U = B.U
AX = U(np.array([0, -.685, .728]))                                                 # le long du cou, vers la tête
NU = np.array([0, .728, .685])                                                      # vers la nuque
O = np.array([0, -.131, .392])                                                      # le pied du cou
X = np.array([1., 0, 0])
lisse = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))


class Peau:
    """Le pelage du renard : où il est, de quelle couleur, porté par quels os."""

    def __init__(s, A, image):
        nf = [i for i, f in enumerate(A['F']) if (A['W'][f][:, [B.IX[q] for q in ('ear_L', 'ear_R', 'eye_L', 'eye_R')]] < .02).all()]
        s.F = A['F'][nf]
        c = A['V'][s.F].mean(1)
        s.F = s.F[(c[:, 1] < .10) & (c[:, 2] > .20)]
        T = A['V'][s.F]
        fin = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1)
        n0 = U(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]))
        nm = U(A['N'][s.F].mean(1))
        s.F = s.F[(np.abs((n0 * nm).sum(1)) > .55) & (fin > 1e-9)]                  # sans les mèches qui dépassent
        s.T, s.A, s.im = A['V'][s.F], A, image

    def tir(s, o, d):
        """Premier point où le rayon sort du corps : distance, triangle, coordonnées."""
        a, b, c = s.T[:, 0], s.T[:, 1], s.T[:, 2]
        e1, e2 = b - a, c - a
        R, K, UV = np.zeros(len(o)), np.zeros(len(o), int), np.zeros((len(o), 2))
        for i, (p, v) in enumerate(zip(o, d)):
            h = np.cross(v, e2)
            det = (e1 * h).sum(1)
            det = np.where(np.abs(det) < 1e-12, 1e-12, det)
            q = p - a
            u = (q * h).sum(1) / det
            w = np.cross(q, e1)
            z = (v * w).sum(1) / det
            t = (e2 * w).sum(1) / det
            bon = (u > -1e-5) & (z > -1e-5) & (u + z < 1 + 1e-5) & (t > .02)
            if bon.any():
                k = np.where(bon, t, 9).argmin()
                R[i], K[i], UV[i] = t[k], k, (u[k], z[k])
            else:
                R[i] = np.nan
        return R, K, UV

    def carte(s, na=96, bas=-.17, haut=.075, ns=50):
        """Le rayon du poil autour du cou, adouci : le tissu enjambe les creux."""
        s.a, s.s = np.arange(na) / na * math.tau, np.linspace(bas, haut, ns)
        a, q = np.meshgrid(s.a, s.s)
        R, K, UV = s.tir(O + AX * q.reshape(-1, 1), (np.cos(a)[..., None] * X + np.sin(a)[..., None] * NU).reshape(-1, 3))
        R = R.reshape(ns, na)
        for i in range(ns - 2, -1, -1):                                              # hors du corps : on garde l'anneau voisin
            R[i] = np.where(np.isnan(R[i]), R[i + 1], R[i])
        f = s.A['F'], s.F
        W = np.stack([s.A['W'][s.F[K, j]] for j in range(3)], 1)
        w = np.c_[1 - UV.sum(1), UV]
        P = (W * w[..., None]).sum(1).reshape(ns, na, -1)
        uv = (np.stack([s.A['U'][s.F[K, j]] for j in range(3)], 1) * w[..., None]).sum(1)
        h, l = s.im.shape[:2]
        C = s.im[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * l).astype(int), 0, l - 1)].reshape(ns, na, 3)
        flou = lambda M, n: [M := (np.roll(M, 1, 1) + 2 * M + np.roll(M, -1, 1)) / 4 for _ in range(n)][-1] if n else M
        flou2 = lambda M, n: [M := np.concatenate([M[:1], (M[:-2] + 2 * M[1:-1] + M[2:]) / 4, M[-1:]]) for _ in range(n)][-1]
        P = .55 * P + .45 * P.mean(1, keepdims=True)                                 # un tour de cou se tient : il ne suit pas chaque creux de la peau
        L = flou2(flou(R, 10), 6)
        s.R, s.P, s.C = np.maximum(R, L * .999) * .5 + L * .5, flou2(flou(P, 4), 3), flou2(flou(C, 2), 1)

    def lire(s, M, a, q):
        a = np.asarray(a, float) / math.tau * len(s.a) % len(s.a)
        q = np.clip((np.asarray(q, float) - s.s[0]) / (s.s[1] - s.s[0]), 0, len(s.s) - 1.001)
        i, j = np.floor(q).astype(int), np.floor(a).astype(int) % len(s.a)
        u, v = (q - i), (a - np.floor(a))
        if M.ndim == 3:
            u, v = u[..., None], v[..., None]
        k = (j + 1) % len(s.a)
        return (M[i, j] * (1 - v) + M[i, k] * v) * (1 - u) + (M[i + 1, j] * (1 - v) + M[i + 1, k] * v) * u

    def place(s, a, q, h):
        """Le point à la hauteur h au-dessus du poil."""
        a, q, h = np.broadcast_arrays(np.asarray(a, float), np.asarray(q, float), np.asarray(h, float))
        r = s.lire(s.R, a, q) + h
        return O + AX * q[..., None] + (np.cos(a)[..., None] * X + np.sin(a)[..., None] * NU) * r[..., None]


class Tas:
    def __init__(s, peau):
        s.p, s.V, s.N, s.C, s.W, s.F, s.n = peau, [], [], [], [], [], 0

    def pousse(s, V, F, C, W, N=None):
        F = np.asarray(F, int)
        if N is None:
            N = np.zeros_like(V)
            t = V[F]
            k = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
            for j in range(3):
                np.add.at(N, F[:, j], k)
            N = U(N)
        s.V.append(V), s.N.append(N), s.C.append(np.broadcast_to(C, V.shape)), s.W.append(W), s.F.append(F + s.n)
        s.n += len(V)

    def nappe(s, P, C, W, ferme=False):
        """Une nappe de points, normales vers le dehors du cou ; fermée : le dernier rang rejoint le premier."""
        n, m = P.shape[:2]
        ix = lambda i, j: (i % n) * m + j
        F = [t for i in range(n if ferme else n - 1) for j in range(m - 1) for t in ((ix(i, j), ix(i + 1, j), ix(i + 1, j + 1)), (ix(i, j), ix(i + 1, j + 1), ix(i, j + 1)))]
        F, V = np.array(F), P.reshape(-1, 3)
        t = V[F]
        k = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        d = t.mean(1) - O
        d = d - np.outer(d @ AX, AX)
        if (k * d).sum() < 0:
            F = F[:, ::-1]
        s.pousse(V, F, C.reshape(-1, 3), W.reshape(-1, W.shape[-1]))

    def boule(s, c, r, C, w, n=10, m=7, axe=None):
        """Un ovale ; C(direction) donne la teinte. axe : trois directions."""
        E = np.eye(3) if axe is None else axe
        a, b = np.meshgrid(np.linspace(0, math.tau, n + 1), np.linspace(0, math.pi, m))
        D = np.stack([np.cos(a) * np.sin(b), np.sin(a) * np.sin(b), np.cos(b)], -1).reshape(-1, 3)
        V = c + (D * r) @ E
        N = U((D / r) @ E)
        F = [t for i in range(m - 1) for j in range(n) for t in ((i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1), (i * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1))]
        F = np.array(F)
        t = V[F]
        k = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
        F, k = F[np.linalg.norm(k, axis=1) > 1e-12], k[np.linalg.norm(k, axis=1) > 1e-12]
        if (k * N[F].mean(1)).sum() < 0:
            F = F[:, ::-1]
        s.pousse(V, F, np.array([C(q) for q in N]), np.tile(w, (len(V), 1)), N)

    def poil(s, r, q, vers, long, haut=.004, large=.0021, n=90):
        """Le poil repasse par-dessus le bord : de petites mèches de la couleur du pelage à cet endroit, couchées dans son sens."""
        for i in range(n):
            t = (i + r.uniform(-.45, .45)) / n * math.tau
            q0, l = q(t), long * r.uniform(.35, 1.25)
            d, b = large * r.uniform(.7, 1.4) / .085, r.uniform(-1.6, 1.6)
            A = np.array([t - d, t + d, t + b * d])
            Q = np.array([q0 - vers * .006, q0 - vers * .006, q0 + vers * l])
            V = s.p.place(A, Q, np.array([.0004, .0004, haut * min(1, l / long)]))
            C = s.p.lire(s.p.C, np.full(3, t), np.full(3, q0 - vers * .008)) * r.uniform(.85, 1.1)
            N = np.tile(U((V.mean(0) - O) - AX * ((V.mean(0) - O) @ AX)), (3, 1))
            F = [0, 1, 2] if np.cross(V[1] - V[0], V[2] - V[0]) @ N[0] > 0 else [0, 2, 1]
            s.pousse(V, [F], C, np.tile(s.p.lire(s.p.P, t, q0), (3, 1)), N)


def tombe(P, pente=.12):
    """Un pan qui pend : là où la peau repart vers l'arrière, le tissu continue tout droit vers le bas."""
    P = P.copy()
    for i in range(1, P.shape[1]):
        dz = np.maximum(P[:, i - 1, 2] - P[:, i, 2], 0)
        P[:, i, 1] = np.minimum(P[:, i, 1], P[:, i - 1, 1] + pente * dz)
    return P


GORGE, NUQUE = 1.5 * math.pi, .5 * math.pi
ecart = lambda a, b: (np.asarray(a) - b + math.pi) % math.tau - math.pi


def bande(t, q, large, haut, teinte, pli, n=60, m=9, creux=.003, biais=0, tient=None):
    """Un tour de cou de tissu : le bord sous le poil, le milieu qui dépasse. q(a) : sa place ; pli(a, v) : ses plis ; teinte(a, v). tient(a) : là où le tour est accroché, si ce n'est pas sous lui."""
    a = np.arange(n) / n * math.tau
    v = np.linspace(-1, 1, m)
    A, W = np.meshgrid(a, v, indexing='ij')
    l, h = large(A), haut(A)
    p = pli(A, W)
    H = -creux + (h + creux) * (1 - np.abs(W) ** 2.6) ** .75 + p * (1 - W ** 4)
    P = t.p.place(A + biais * W, q(A) + W * l / 2, H)
    o = np.clip(.62 + .38 * (1 - np.abs(W) ** 3) + p * 90, .35, 1.12)
    t.nappe(P, teinte(A, W) * o[..., None], t.p.lire(t.p.P, A, (tient or q)(A)), True)


def foulard(t):
    r = np.random.default_rng(4)
    B_, C_ = np.array([.050, .125, .170]), np.array([.50, .47, .38])
    q = lambda a: -.006 + .016 * np.sin(a)                                          # plus bas à la gorge : il pèse
    plis = lambda a, v: .0021 * np.sin(v * 7.5 + 1.6 * np.sin(a * 2 + .5) + a) + .0010 * np.sin(v * 13 - 2.2 * np.sin(a * 3))
    large = lambda a: .032 + .008 * lisse(1.3, .2, np.abs(ecart(a, GORGE))) - .012 * lisse(.7, .1, np.abs(ecart(a, NUQUE)))
    bande(t, q, large, lambda a: .0085 + .0015 * np.sin(3 * a + 1), lambda a, v: np.broadcast_to(B_, a.shape + (3,)), plis)
    # la pointe : un triangle qui descend sur le poitrail, des plis qui partent des deux côtés
    n, m = 25, 9
    w, u = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, m), indexing='ij')
    bord = (1 - np.abs(w) ** 1.25)
    a = GORGE + w * 1.05 * (1 - .10 * u)
    Q = q(a) - .010 - u * (.012 + .100 * bord)
    f = .0024 * np.sin(np.abs(w) * 11 - u * 3.2 + w) * lisse(0, .25, u) * (1 - .5 * u) + .0016 * np.sin(w * 6 + u * 5)
    H = .0072 + f + .002 * u - .0085 * lisse(.93, 1, u) * 0
    P = tombe(t.p.place(a, Q, H))
    f = (.0040 * np.sin(np.abs(w) * 9.5 - u * 2.4 + .8 * w + .6) + .0018 * np.sin(np.abs(w) * 17 + u * 4)) * lisse(0, .30, u) * (1 - .35 * u) * (1 - np.abs(w) ** 6)
    P[..., 1] -= f + .002 * lisse(0, .3, u)                                         # des plis qui tombent des deux côtés du nœud
    o = np.clip(.62 + .34 * lisse(0, .35, u) + f * 75, .40, 1.15)
    liseré = ((u > .80) & (u < .97))[..., None]
    t.nappe(P, np.where(liseré, C_, B_) * o[..., None], t.p.lire(t.p.P, a, Q))
    # l'épaisseur du bas : l'ourlet revient vers le poil
    E = np.stack([P[:, -1], P[:, -1] + [0, .003, .0015]], 1)
    t.nappe(E, np.broadcast_to(B_ * .45, E.shape), np.repeat(t.p.lire(t.p.P, a[:, -1], Q[:, -1])[:, None], 2, 1))
    # le nœud sur la nuque et ses deux bouts, couchés sur le dos du cou
    k = t.p.place(NUQUE, q(NUQUE), .010)
    w0 = t.p.lire(t.p.P, NUQUE, q(NUQUE))
    t.boule(k, np.array([.0135, .0105, .0085]), lambda d: B_ * (.75 + .35 * abs(math.sin(4 * math.atan2(d[0], d[1])))), w0, 10, 6, np.array([X, AX, NU]))
    for c in (-1, 1):
        n, m = 7, 5
        u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(-1, 1, m), indexing='ij')
        l = (.004 + .0125 * lisse(0, .7, u)) * (1 - .55 * lisse(.72, 1, u))
        q0 = q(NUQUE) - .006 - .046 * u + v * l * .55 * c
        a0 = NUQUE + c * (.06 + .34 * u) + v * l / .085
        f = .0022 * np.sin(v * 5 + u * 2) * (1 - .3 * u)
        P = t.p.place(a0, q0, .0085 * (1 - .55 * u) + f + .002)
        t.nappe(P, np.where((u > .84)[..., None], C_, B_) * (np.clip(.85 + f * 90, .5, 1.1))[..., None], t.p.lire(t.p.P, a0, q0))
    t.poil(r, lambda a: q(a) + large(a) / 2 - .001, -1, .009, .0072)


def grelot(t):
    r = np.random.default_rng(9)
    cuir, clair, laiton = np.array([.105, .048, .024]), np.array([.165, .090, .048]), np.array([.46, .29, .085])
    q = lambda a: .010 + .013 * np.sin(a)
    n, v = 60, np.array([-1, -.86, -.62, 0, .62, .86, 1.])
    A, W = np.meshgrid(np.arange(n) / n * math.tau, v, indexing='ij')
    H = np.array([-.003, .0022, .0036, .0040, .0036, .0022, -.003])[None] * np.ones_like(A)
    couture = np.abs(np.abs(W) - .62) < .01
    C = np.where(couture[..., None], clair, cuir) * (np.array([.45, .75, 1, 1.12, 1, .75, .45])[None] * (1 + .10 * np.sin(5 * A + 1) * np.cos(3 * W)))[..., None]
    t.nappe(t.p.place(A, q(A) + W * .0085, H), C, t.p.lire(t.p.P, A, q(A)), True)
    metal = lambda c: lambda d: c * (.26 + .62 * max(0, d @ U(np.array([.3, -.35, .9]))) + 2.4 * max(0, d @ U(np.array([.35, -.55, .75]))) ** 22)
    # la boucle sur le côté : un cadre de laiton et son ardillon
    a0 = math.pi * 1.86
    for da, dq, la, lq in ((-.085, 0, .012, .0115), (.085, 0, .012, .0115), (0, .0105, .105, .0018), (0, -.0105, .105, .0018), (.02, 0, .085, .0014)):
        g = np.array([[a0 + da - la, -lq], [a0 + da + la, -lq], [a0 + da + la, lq], [a0 + da - la, lq]])
        P = np.stack([t.p.place(g[:, 0], q(a0) + dq + g[:, 1], .0036), t.p.place(g[:, 0], q(a0) + dq + g[:, 1], .0062)])
        w = np.tile(t.p.lire(t.p.P, a0, q(a0)), (8, 1))
        k = U(P[1].mean(0) - P[0].mean(0))
        t.pousse(P.reshape(-1, 3), [[4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]], np.r_[np.tile(laiton * .5, (4, 1)), np.tile(laiton * 1.15, (4, 1))], w)
    # le grelot : pendu à son anneau, il repose sur le poil du poitrail
    w = t.p.lire(t.p.P, GORGE, q(GORGE) - .012)
    h = t.p.place(GORGE, q(GORGE) - .008, .0055)
    c = t.p.place(GORGE, q(GORGE) - .0265, .0085)
    bas = U(c - h)
    av = np.cross(X, bas)
    av = av if av[1] < 0 else -av
    for i in range(10):                                                              # l'anneau
        b0, b1 = i / 10 * math.tau, (i + 1) / 10 * math.tau
        p0, p1 = (h + bas * .002 + (bas * math.cos(b) + av * math.sin(b)) * .0055 for b in (b0, b1))
        e = np.stack([p0 + X * .0012, p0 - X * .0012, p1 + X * .0012, p1 - X * .0012])
        t.pousse(e, [[0, 1, 2], [1, 3, 2], [2, 1, 0], [2, 3, 1]], laiton, np.tile(w, (4, 1)), np.tile(U(p0 - h), (4, 1)))
    E = np.stack([X, av, bas])
    fente = lambda d: (abs(d @ X) < .20 and d @ bas > .15) or (np.hypot(d @ X, d @ bas - .28) < .30 and d @ av > .5)
    base = metal(laiton)
    t.boule(c, np.array([.0142, .0142, .0138]), lambda d: np.array([.045, .026, .012]) if fente(d) else base(d) * (.55 if abs(d @ bas + .08) < .09 else 1), w, 18, 12, E)
    t.poil(r, lambda a: q(a) + .0080, -1, .0065, .0046, n=110)
    t.poil(r, lambda a: q(a) - .0080, 1, .0030, .0040, n=60)


def echarpe(t):
    r = np.random.default_rng(7)
    A_, B_ = np.array([.095, .150, .085]), np.array([.47, .43, .33])
    laine = lambda d: lambda a, v: np.where((((np.round(a / math.tau * 72) + d) % 8) < 3)[..., None], B_, A_) * (1 + .10 * np.cos(np.round(a / math.tau * 72) * math.pi))[..., None]
    maille = lambda a, v: 1 + .10 * np.sin(a * 96) * np.sin(v * 9)
    q1, q2 = lambda a: -.017 + .012 * np.sin(a) - .004 * np.cos(a), lambda a: .008 + .017 * np.sin(a) + .005 * np.cos(a)
    q0 = lambda a: (q1(a) + q2(a)) / 2                                                 # les deux tours tiennent au même endroit : couché, ils ne se séparent plus
    p1 = lambda a, v: .0034 * np.sin(v * 4.6 + 1.9 * np.sin(a + 1)) + .0014 * np.sin(v * 9 - 2 * a)
    p2 = lambda a, v: .0036 * np.sin(v * 4.2 - 1.7 * np.sin(a * 1 + 2)) + .0014 * np.sin(v * 8 + 3 * a)
    bande(t, q1, lambda a: .034 + .005 * np.sin(a * 2), lambda a: .0105 + .002 * np.sin(2 * a), laine(0), p1, 72, 9, biais=.10, tient=q0)
    bande(t, q2, lambda a: .036 - .005 * np.sin(a * 2 + 1), lambda a: .0140 + .002 * np.sin(2 * a + 2), laine(3), p2, 72, 9, biais=-.12, tient=q0)
    # le bout qui sort de dessous et pend sur le poitrail, un peu de côté ; il tombe droit, il ne suit pas le cou
    n, m = 15, 9
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(-1, 1, m), indexing='ij')
    a = GORGE + .42 - .10 * u + v * (.17 + .06 * u) * (1 + .1 * np.sin(4 * u))
    Q = q1(GORGE + .42) + .004 - .112 * u + .004 * v
    f = .0030 * np.sin(v * 4.4 + 1.5 * u) * (1 - .35 * u) + .0012 * np.sin(v * 9 - 4 * u)
    H = .0115 - .0055 * lisse(0, .35, u) + f + .0015 - .006 * lisse(.75, 1, np.abs(v))
    P = tombe(t.p.place(a, Q, H).transpose(1, 0, 2), .05).transpose(1, 0, 2)
    x = (u * 5.2 + .1) % 1
    ra = (lisse(.10, .16, x) * lisse(.44, .38, x))[..., None]
    o = np.clip(.55 + .42 * lisse(0, .22, u) + f * 70, .4, 1.12) * maille(u * 1.2, v)
    t.nappe(P, (A_ + (B_ - A_) * ra) * o[..., None], t.p.lire(t.p.P, a, Q))
    for i in range(9):                                                               # les franges
        v0 = -.92 + 1.84 * i / 8
        k = (v0 + 1) / 2 * (m - 1)
        b = P[-1, int(k)] * (1 - k % 1) + P[-1, min(int(k) + 1, m - 1)] * (k % 1)
        z = r.uniform(-.004, .004)
        V = np.stack([b - X * .0022, b + X * .0022, b + [z - .0012, .001, -.019 - .005 * r.random()], b + [z + .0012, .001, -.021]])
        t.nappe(V.reshape(2, 2, 3), (B_ * np.array([.75, .75, 1, 1])[:, None]).reshape(2, 2, 3), np.tile(t.p.lire(t.p.P, a[-1, 4], Q[-1, 4]), (2, 2, 1)))
    t.poil(r, lambda a: q2(a) + .0165, -1, .009, .0105)


def feuilles(t):
    r = np.random.default_rng(3)
    q = lambda a: .000 + .014 * np.sin(a)
    brin = np.array([.085, .052, .028])
    for d in (0, math.pi):                                                          # deux brins tressés, à moitié dans le poil
        n = 60
        a = np.arange(n) / n * math.tau
        A, V = np.meshgrid(a, np.linspace(-1, 1, 4), indexing='ij')
        P = t.p.place(A, q(A) + .0035 * np.sin(9 * A + d) + V * .0028, .0018 + .0020 * np.cos(9 * A + d) - .004 * V ** 4)
        t.nappe(P, brin * (1.1 - .5 * V ** 2)[..., None], t.p.lire(t.p.P, A, q(A)), True)
    K = np.array([[.42, .200, .040], [.270, .085, .028], [.40, .275, .070], [.170, .150, .045], [.33, .130, .035]])
    # une feuille de chêne ou de hêtre, couchée sur le poil : chaque point est cherché sur la peau, la pointe se relève à peine
    chene = [(0, .10), (.17, .32), (.10, .46), (.26, .66), (.12, .80), (0, 1)]
    hetre = [(0, .06), (.17, .28), (.23, .52), (.14, .80), (0, 1)]
    N = 84
    for i in range(N):
        a0 = (i + r.uniform(-.3, .3)) / N * math.tau
        c = 1 if i % 2 else -1
        l = r.uniform(.034, .050)
        pen = r.uniform(-.75, .75)                                                   # l'angle avec le brin
        forme = chene if i % 3 else hetre
        ton = K[r.integers(5)] * r.uniform(.8, 1.15)
        e = .0022 + .0045 * r.random()
        def pt(x, y):
            g, h = x * l, y * l
            da = (h * math.sin(pen) + g * math.cos(pen)) / .085
            dq = c * (h * math.cos(pen) - g * math.sin(pen))
            return a0 + da, q(a0) + dq, e + .0035 * math.sin(math.pi * min(y, 1)) * (1 - 2.6 * abs(x)) + .0042 * y ** 3 * (i % 4 == 0) - .0015 * y
        L = [pt(0, y) for _, y in forme[1:-1]]
        G = [pt(x, y) for x, y in forme] + [pt(-x, y) for x, y in forme[1:-1]] + L
        k, kb = len(forme), len(forme) - 2
        A, Q, H = np.array(G).T
        V = t.p.place(A, Q, H)
        nerv = [0] + [k + kb + j for j in range(kb)] + [k - 1]
        F = []
        for cote in (list(range(k)), [0] + [k + j for j in range(kb)] + [k - 1]):
            for j in range(k - 1):
                F += [[nerv[j], cote[j], cote[j + 1]], [nerv[j], cote[j + 1], nerv[j + 1]]]
        F = np.array([f for f in F if len(set(f)) == 3])
        d = U(t.p.place(a0, q(a0), .02) - t.p.place(a0, q(a0), 0))
        z = V[F]
        F = np.where(((np.cross(z[:, 1] - z[:, 0], z[:, 2] - z[:, 0])) @ d < 0)[:, None], F[:, ::-1], F)
        te = np.ones((len(V), 1))
        te[k + kb:] = .72                                                            # la nervure
        te[[0]] = .5
        C = ton * te * (.80 + .30 * np.clip(H / .009, 0, 1))[:, None]
        t.pousse(V, F, C, np.tile(t.p.lire(t.p.P, a0, q(a0)), (len(V), 1)))
    for d, dq in ((-.10, -.016), (.13, -.020), (.02, -.028)):                        # trois glands à la gorge
        a = GORGE + d
        w = t.p.lire(t.p.P, a, q(a) + dq)
        c = t.p.place(a, q(a) + dq, .0085)
        E = np.stack([X, np.cross(AX, X), -AX])
        t.boule(c, np.array([.0066, .0066, .0098]), lambda k: np.array([.215, .120, .040]) * (.6 + .6 * max(0, k[2] * .7 - k[1] * .5)), w, 9, 7, E)
        t.boule(c + AX * .0058, np.array([.0077, .0077, .0052]), lambda k: np.array([.115, .075, .040]) * (.7 + .4 * max(0, k[2])), w, 9, 5, E)
    t.poil(r, lambda a: q(a) + .008, -1, .012, .0060, n=70)


def main(sortie):
    from PIL import Image
    A = dict(np.load(os.path.join(os.environ.get('ATLAS_TRAVAIL', '/tmp'), 'bete-renard.npz')))
    im = np.asarray(Image.open(os.path.join(sortie, 'renard.png')).convert('RGB')) / 255.
    im = np.where(im < .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4)
    p = Peau(A, im)
    p.carte()
    ec = B.BETES['renard']['ech']
    g = Glb('TITAN, atelier de finition')
    g.squelette(B.NOMS, B.PARENTS, np.tile(np.eye(3), (len(B.NOMS), 1, 1)), A['J'] * ec)
    mat = g.matiere('parure', (1., 1., 1.), double=True)
    for nom, f in (('parure_foulard', foulard), ('parure_grelot', grelot), ('parure_echarpe', echarpe), ('parure_feuilles', feuilles)):
        t = Tas(p)
        f(t)
        V, N, C, W, F = (np.concatenate(q) for q in (t.V, t.N, t.C, t.W, t.F))
        Q = np.argsort(-W, 1)[:, :4]
        w = np.take_along_axis(W, Q, 1)
        w /= w.sum(1, keepdims=True)
        g.maillage(nom, V * ec, N, np.zeros((len(V), 2)), F, Q, w, mat, couleur=C)
        print(nom, len(F), 'triangles', len(V), 'points')
    print(g.ecrire(os.path.join(sortie, 'renard-parures.glb')), 'octets')


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[a.index('--sortie') + 1] if '--sortie' in a else os.path.join(B.ICI, '..', '..', 'grand-jeu', 'village-habitants'))
