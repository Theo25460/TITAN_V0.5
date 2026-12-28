"""Le tissu qui flotte pendant un geste : cape, jupe, tablier. Un solveur par longueurs (XPBD) : il ne diverge pas et garde les plis de la couture."""
import ctypes
import os
import subprocess
import tempfile

import numpy as np
from scipy.spatial import cKDTree

ICI = os.path.dirname(os.path.abspath(__file__))
_lib = None


def lib():
    global _lib
    if _lib is None:
        c = os.path.join(ICI, 'etoffe.c')
        so = os.path.join(tempfile.gettempdir(), f'etoffe-{os.getuid()}-{int(os.path.getmtime(c))}.so')
        if not os.path.exists(so):
            subprocess.run(['gcc', '-O3', '-march=native', '-shared', '-fPIC', '-o', so, c, '-lm'], check=True)
        _lib = ctypes.CDLL(so)
    return _lib


def liens(F, V, raideur, pli):
    """Les paires de points : les bords de maille, leurs diagonales, puis deux mailles plus loin pour la raideur au pli."""
    F = np.asarray(F)
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]])
    D = np.concatenate([F[:, [0, 2]], F[:, [1, 3]]])
    uni = lambda q: np.unique(np.sort(q[q[:, 0] != q[:, 1]], 1), axis=0)
    E, D = uni(E), uni(D)
    # à deux mailles : le voisin opposé, dans le sens de la trame puis de la chaîne
    dic = {}
    for f in F:
        for a in range(4):
            dic.setdefault((f[a], f[(a + 1) % 4]), []).append((f[(a + 3) % 4], f[(a + 2) % 4]))
    B = []
    for (a, b), q in dic.items():
        for r in dic.get((b, a), ()):
            for s in q:
                B += [(s[0], r[1]), (s[1], r[0])]
    B = uni(np.array(B))
    # à quatre mailles : le drap se plie en courbe large, un coin ne se recroqueville pas
    v = {}
    for a, b in B:
        v.setdefault(a, []).append(b)
        v.setdefault(b, []).append(a)
    G = []
    for m, q in v.items():
        for i in range(len(q)):
            for j in range(i):
                a, b = V[q[i]] - V[m], V[q[j]] - V[m]
                if a @ b < -.75 * np.linalg.norm(a) * np.linalg.norm(b):
                    G.append((q[i], q[j]))
    G = uni(np.array(G))
    C = np.concatenate([E, D, B, G])
    K = np.r_[np.full(len(E), raideur), np.full(len(D), raideur * .45), np.full(len(B), pli), np.full(len(G), pli * .5)]
    o = np.random.default_rng(0).permutation(len(C))
    C, K = C[o], K[o]
    return C.astype(np.int32), np.linalg.norm(V[C[:, 0]] - V[C[:, 1]], axis=1), K


def normales(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    N = np.zeros_like(V)
    for k in range(3):
        for c in range(3):
            N[:, c] += np.bincount(T[:, k], n[:, c], len(V))
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)


def tomber(V0, F, buts, tenue, obstacles, dt, jeu=.012, large=9., raideur=.9, pli=.12, vent=(0, 0, 0), amorti=.8, air=1.2, frotte=.25, sol=.004, sous=10, tours=10, voisins=5):
    """buts : (T, n, 3), la place que donnerait le squelette seul ; obstacles : [(T, m, 3) places, (T, m, 3) directions]. Rend (T, n, 3)."""
    pas = lib().pas
    d_ = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_double))
    C, L, K = liens(F, V0, raideur, pli)
    n = len(V0)
    x = np.ascontiguousarray(buts[0], float).copy()
    xp = x.copy()
    te = np.ascontiguousarray(tenue, float)
    je = np.full(n, float(jeu)) if np.isscalar(jeu) else np.ascontiguousarray(jeu, float)
    la = np.full(n, float(large)) if np.isscalar(large) else np.ascontiguousarray(large, float)
    ve = np.array(vent, float)
    OP, ON = obstacles
    R = np.zeros((len(buts), n, 3), np.float32)
    R[0] = x
    for i in range(1, len(buts)):
        for s in range(sous):
            k0, k1 = s / sous, (s + 1) / sous
            A = OP[i - 1] * (1 - k1) + OP[i] * k1
            N = ON[i - 1] * (1 - k1) + ON[i] * k1
            dA = (OP[i] - OP[i - 1]) / sous
            d, j = cKDTree(A).query(x, voisins)
            w = 1 / (d + .004) ** 2
            w /= w.sum(1, keepdims=True)
            p = np.ascontiguousarray((A[j] * w[..., None]).sum(1))
            m = (N[j] * w[..., None]).sum(1)
            m = np.ascontiguousarray(m / (np.linalg.norm(m, axis=1, keepdims=True) + 1e-9))
            dp = np.ascontiguousarray((dA[j] * w[..., None]).sum(1))
            b = np.ascontiguousarray(buts[i - 1] * (1 - k1) + buts[i] * k1)
            pas(n, d_(x), d_(xp), len(C), C.ctypes.data_as(ctypes.POINTER(ctypes.c_int)), d_(L), d_(K), d_(b), d_(te), d_(p), d_(m), d_(dp), d_(je), d_(la),
                ctypes.c_double(dt / sous), ctypes.c_double(amorti), ctypes.c_double(air), d_(ve), ctypes.c_double(frotte), ctypes.c_double(sol), int(tours))
        R[i] = x
    return R
