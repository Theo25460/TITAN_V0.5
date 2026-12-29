"""Les bêtes du village vu de haut : le renard et le chat, un seul squelette de 32 os, à l'échelle des habitants.

Le renard reprend les formes, la tête et les teintes du compagnon adulte (branche claude/f25-trouvailles-compagnon, tools/trouvailles-3d/renard.py). Tout est
calculé : aucune image d'IA, aucun modèle téléchargé. Les bêtes regardent vers -Y, le haut est +Z, l'unité est le mètre.
usage : betes_village.py renard | chat [--sortie dossier]        écrit <nom>.glb et <nom>.png
"""
import math
import os
import sys

import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
U = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
COTE = {'L': 1, 'R': -1}


def Rx(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[1., 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, 0, s], [0, 1., 0], [-s, 0, c]])


def Rz(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])


# ------------------------------------------------------------------ les deux bêtes
# ech : échelle ; z0 : hauteur du dos ; g : embonpoint ; poil : épaisseur du pelage ; tete : (place, taille) ; queue : (longueur, rayons)
BETES = {
    'renard': dict(ech=.92, queue_sol=np.array((.026, .040, .040, .030, .010)), z0=.335, g=1.0, poil=1.0, tete=((0, -.268, .500), 1.16), museau=.062, bout=.0100, crane=(.0360, .0460, .0335), front=.0240, joue=1.04, ptete=1.10, oeil=.0106, ecart=.0240, oreille=(.080, .0320), iris=(.40, .15, .02), pup=(.42, .66),
                   queue=(.40, (.024, .029, .040, .047, .045, .035, .020, .008), .048), patte=1.0, meches=170),
    'chat': dict(ech=1.0, queue_sol=np.array((.006, .012, .012, .012, .018)), z0=.262, g=.74, poil=.42, tete=((0, -.212, .392), 1.10), museau=.024, bout=.0112, crane=(.0400, .0420, .0350), front=.0270, joue=.94, ptete=.55, oeil=.0128, ecart=.0225, oreille=(.056, .0300), iris=(.36, .42, .06), pup=(.30, .70),
                 queue=(.345, (.0150, .0150, .0148, .0146, .0142, .0138, .0130, .0080), .018), patte=.92, meches=50),
}
TEINTES = {
    'renard': dict(queue=(.235, .080, .028), roux=(.305, .110, .038), dos=(.170, .056, .020), flanc=(.275, .098, .034), clair=(.66, .59, .48), noir=(.026, .020, .018), larme=(.085, .040, .020), truffe=(.012, .010, .010), dedans=(.42, .33, .25)),
    'chat': dict(queue=(.125, .086, .052), roux=(.170, .120, .074), dos=(.098, .067, .041), flanc=(.160, .114, .071), clair=(.66, .61, .53), noir=(.050, .032, .020), larme=(.050, .032, .020), truffe=(.38, .16, .13), dedans=(.46, .30, .24)),
}


# ------------------------------------------------------------------ le squelette
AXE = ['hips', 'spine_1', 'spine_2', 'chest', 'neck_1', 'neck_2', 'head']
QUEUE = [f'tail_{i}' for i in range(1, 6)]
NOMS = ['root'] + AXE + QUEUE + [f'{n}_{c}' for c in 'LR' for n in ('ear', 'eye')] + [f'{n}_{c}' for c in 'LR' for n in ('upper', 'fore', 'paw', 'toes', 'thigh', 'shin', 'foot', 'pad')]
PAR = {'root': None, 'hips': 'root', **{b: a for a, b in zip(AXE, AXE[1:])}, 'tail_1': 'hips', **{b: a for a, b in zip(QUEUE, QUEUE[1:])}}
for c_ in 'LR':
    PAR.update({f'ear_{c_}': 'head', f'eye_{c_}': 'head', f'upper_{c_}': 'chest', f'fore_{c_}': f'upper_{c_}', f'paw_{c_}': f'fore_{c_}', f'toes_{c_}': f'paw_{c_}',
                f'thigh_{c_}': 'hips', f'shin_{c_}': f'thigh_{c_}', f'foot_{c_}': f'shin_{c_}', f'pad_{c_}': f'foot_{c_}'})
PARENTS = [None if PAR[n] is None else NOMS.index(PAR[n]) for n in NOMS]
IX = {n: i for i, n in enumerate(NOMS)}
AVANT, ARRIERE = ('upper', 'fore', 'paw', 'toes'), ('thigh', 'shin', 'foot', 'pad')


def os_repos(b):
    """La place des os quand la bête est debout, les quatre pattes d'aplomb."""
    z, h = b['z0'], b['z0'] / .335
    m, t = np.array(b['tete'][0]), b['tete'][1]
    J = dict(root=(0, 0, 0), hips=(0, .200, z + .012), spine_1=(0, .125, z + .016), spine_2=(0, .045, z + .016), chest=(0, -.040, z + .012))
    n0, n2 = np.array([0, -.125, z + .040]), m + t * np.array([0, .030, -.012])
    J['neck_1'], J['neck_2'], J['head'] = n0, n0 * .48 + n2 * .52 + [0, -.004, .006], n2
    q0, l = np.array([0, .268, z + .020]), b['queue'][0]
    for i, n in enumerate(QUEUE):
        J[n] = q0 + np.array([0, .985, -.17]) * l * (0, .18, .38, .58, .78)[i]
    for c, s in COTE.items():
        J[f'upper_{c}'], J[f'fore_{c}'], J[f'paw_{c}'], J[f'toes_{c}'] = (s * .036, -.082, .350 * h), (s * .041, -.076, .226 * h), (s * .039, -.102, .088 * h), (s * .038, -.120, .013)
        J[f'thigh_{c}'], J[f'shin_{c}'], J[f'foot_{c}'], J[f'pad_{c}'] = (s * .034, .222, .318 * h), (s * .043, .166, .222 * h), (s * .043, .262, .112 * h), (s * .043, .236, .013)
        o = oeil(b, s)[0]
        J[f'eye_{c}'], J[f'ear_{c}'] = m + t * o, m + t * np.array([s * .026, .014, .026])
    return np.array([J[n] for n in NOMS], float)


def oeil(b, s):
    """centre et regard de l'œil, dans le repère du crâne"""
    d = U(np.array([s * .55, -.82, .10]))
    return np.array([s * (b['ecart'] - .0002), -.0272 + (b['oeil'] - .0094) * .7, .0014]), d


# ------------------------------------------------------------------ les formes
class Champ:
    """Des cônes arrondis et des œufs fondus entre eux. Chaque forme dit la longueur, la teinte et le sens de son poil, et l'os qui la porte."""

    def __init__(s):
        s.f = []

    def cone(s, a, b, ra, rb, k=.02, poil=.02, teinte='roux', sens=None, os='axe'):
        a, b = np.array(a, float), np.array(b, float)
        s.f.append(dict(t='c', a=a, b=b, ra=ra, rb=rb, k=k, poil=poil, teinte=teinte, sens=U(b - a) if sens is None else U(np.array(sens, float)), os=os))

    def oeuf(s, c, r, k=.02, poil=.02, teinte='roux', sens=(0, 1, 0), rot=None, os='axe'):
        s.f.append(dict(t='o', c=np.array(c, float), r=np.array(r, float) * np.ones(3), R=np.eye(3) if rot is None else rot, k=k, poil=poil, teinte=teinte, sens=U(np.array(sens, float)), os=os))

    def paire(s, nom, *a, os='axe', sens=None, **o):
        for c, g in COTE.items():
            m = lambda v: (g * v[0], *v[1:])
            q = [m(a[0]), m(a[1]), *a[2:]] if nom == 'cone' else [m(a[0]), *a[1:]]
            getattr(s, nom)(*q, os=os.replace('_X', f'_{c}'), sens=None if sens is None else m(sens), **o)

    def tete(s, autre, m, t):
        for f in autre.f:
            g = dict(f, k=f['k'] * t, poil=f['poil'] * t)
            for v in ('a', 'b', 'c'):
                if v in f:
                    g[v] = f[v] * t + m
            for v in ('ra', 'rb', 'r'):
                if v in f:
                    g[v] = f[v] * t
            s.f.append(g)

    def gonfle(s, q):
        for f in s.f:
            e = f['poil'] * (q if f['os'] != 'head' else q * .62)
            for v in ('ra', 'rb', 'r'):
                if v in f:
                    f[v] = f[v] + e
        return s

    @staticmethod
    def dist(f, P):
        if f['t'] == 'c':
            ab = f['b'] - f['a']
            t = np.clip(((P - f['a']) @ ab) / max(ab @ ab, 1e-12), 0, 1)
            return np.linalg.norm(P - f['a'] - t[..., None] * ab, axis=-1) - (f['ra'] + (f['rb'] - f['ra']) * t)
        q = (P - f['c']) @ f['R']
        a, b = np.linalg.norm(q / f['r'], axis=-1), np.linalg.norm(q / f['r'] ** 2, axis=-1)
        return np.where(a < 1e-6, -f['r'].min(), a * (a - 1) / np.maximum(b, 1e-9))

    def champ(s, P):
        d = None
        for f in s.f:
            e, k = s.dist(f, P), f['k']
            if d is None:
                d = e
                continue
            h = np.clip(.5 + .5 * (d - e) / k, 0, 1)
            d = d * (1 - h) + e * h - k * h * (1 - h)
        return d

    def peau(s, pas, marge=.02):
        from skimage.measure import marching_cubes
        lo = np.min([np.minimum(f['a'] - f['ra'], f['b'] - f['rb']) if f['t'] == 'c' else f['c'] - f['r'].max() for f in s.f], 0) - marge
        hi = np.max([np.maximum(f['a'] + f['ra'], f['b'] + f['rb']) if f['t'] == 'c' else f['c'] + f['r'].max() for f in s.f], 0) + marge
        ax = [np.arange(l, h, pas) for l, h in zip(lo, hi)]
        D = np.empty([len(a) for a in ax], np.float32)
        Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
        for i, x in enumerate(ax[0]):
            D[i] = s.champ(np.stack([np.full_like(Y, x), Y, Z], -1))
        v, f, _, _ = marching_cubes(D, 0, spacing=(pas,) * 3)
        return v + lo, f[:, ::-1]

    def normale(s, P, e=.0012):
        return U(np.stack([s.champ(P + d) - s.champ(P - d) for d in np.eye(3) * e], -1))

    def guide(s, P, T, doux=.007):
        W, D, L, C = 0, 0, 0, 0
        for f in s.f:
            w = np.exp(-np.clip(s.dist(f, P), -.004, None) / doux)[:, None] + 1e-12
            W, D, L, C = W + w, D + w * f['sens'], L + w * f['poil'], C + w * np.array(T[f['teinte']])
        return U(D / W), (L / W)[:, 0], C / W

    def poids(s, P, J, doux=.009):
        W = np.zeros((len(P), len(NOMS)))
        A, Q = le_long(P, J, AXE), le_long(P, J, QUEUE)
        for f in s.f:
            w = np.exp(-np.clip(s.dist(f, P), 0, None) / doux)
            if f['os'] == 'axe':
                W += w[:, None] * A
            elif f['os'] == 'queue':
                W += w[:, None] * Q
            else:
                W[:, IX[f['os']]] += w
        return W / (W.sum(1, keepdims=True) + 1e-12)


def le_long(P, J, chaine):
    """Le poids de chaque os d'une chaîne, fondu autour des articulations."""
    p = np.array([J[IX[n]] for n in chaine])
    p = np.r_[p, [p[-1] * 2 - p[-2]]]
    S, best = np.zeros(len(P)), np.full(len(P), 9.)
    for i, (a, b) in enumerate(zip(p, p[1:])):
        ab = b - a
        t = ((P - a) @ ab) / (ab @ ab)
        t = np.clip(t, 0 if i else -1, 1)
        d = np.linalg.norm(P - a - t[:, None] * ab, axis=1)
        k = d < best
        S[k], best[k] = i + t[k], d[k]
    W = np.zeros((len(P), len(NOMS)))
    x = S - .5
    i = np.clip(np.floor(x), 0, len(chaine) - 2).astype(int)
    u = np.clip(x - i, 0, 1)
    u = u if chaine is QUEUE else u * u * (3 - 2 * u)
    ix = np.array([IX[n] for n in chaine])
    W[np.arange(len(P)), ix[i]] += 1 - u
    W[np.arange(len(P)), ix[i + 1]] += u
    return W


def tete(b):
    """La tête, dans le repère du crâne : museau vers -Y, yeux à la hauteur 0."""
    f = Champ()
    y0, yb, p, t = -.030, -.030 - b['museau'], b['ptete'], b['bout']
    j, o = b['joue'], dict(os='head')
    chat = b['museau'] < .04
    f.oeuf((0, .014, .006), b['crane'], poil=.0135 * p, sens=(0, 1, .1), **o)
    f.cone((0, -.014, .012), (0, .020, .022), b['front'], b['front'] * .9, poil=.0105 * p, **o)
    f.cone((0, .030, .012), (0, .046, -.018), .0290, .0320, poil=.025 * p, sens=(0, .80, -.60), **o)
    f.paire('cone', (.011, y0 + .002, .0125), (.025, y0 + .015, .0150), .0055, .0080, k=.014, poil=.0070 * p, sens=(.25, .95, .20), **o)
    f.paire('cone', (.019, y0 + .006, -.013), (.036 * j, .010, -.016), .0120, .0175, k=.016, poil=.0155 * p, teinte='clair', sens=(.40, .8, -.40), **o)
    f.paire('cone', (.033 * j, .008, -.018), (.041 * j, .034, -.030), .0150, .0120, k=.018, poil=.036 * p, teinte='clair', sens=(.36, .60, -.72), **o)
    f.paire('cone', (.032, .012, .004), (.039, .036, -.006), .0150, .0125, k=.018, poil=.026 * p, sens=(.42, .80, -.42), **o)
    if chat:                                                                   # un museau court et rond : deux coussinets, le menton dessous
        f.cone((0, yb + .010, -.0140), (0, y0 + .006, -.0010), .0085, .0165, k=.012, poil=.004, **o)
        f.paire('oeuf', (.0082, yb + .0085, -.0215), (.0112, .0120, .0092), k=.006, poil=.004, teinte='clair', sens=(.2, .95, -.18), **o)
        f.oeuf((0, yb + .0140, -.0320), (.0105, .0120, .0075), k=.008, poil=.004, teinte='clair', sens=(0, 1, -.15), **o)
        f.cone((0, y0 + .010, -.030), (0, .030, -.036), .017, .022, poil=.012, teinte='clair', sens=(0, .55, -.85), **o)
        f.oeuf((0, yb - .0018, -.0150), (.0052, .0040, .0036), k=.002, poil=0, teinte='truffe', **o)
    else:
        f.cone((0, yb + .006, -.0245), (0, y0 - .002, -.0050), t * .96, .0140, k=.010, poil=.0046 * p, sens=(0, 1, .1), **o)
        f.cone((0, y0 - .006, -.0035), (0, y0 + .018, .012), .0130, .0215, k=.012, poil=.0075 * p, **o)
        f.paire('cone', (.0046, yb + .009, -.0312), (.0140, y0 + .004, -.0225), t * .80, .0120, k=.008, poil=.0052 * p, teinte='clair', sens=(.10, .95, -.18), **o)
        f.cone((0, yb + .015, -.0405), (0, y0 + .022, -.0365), t * .58, .0135, k=.004, poil=.0062 * p, teinte='clair', sens=(0, 1, -.15), **o)
        f.cone((0, y0 + .015, -.036), (0, .030, -.044), .016, .022, poil=.026 * p, teinte='clair', sens=(0, .55, -.85), **o)
        f.oeuf((0, yb - .0010, -.0245), (.0092, .0078, .0078), k=.002, poil=0, teinte='truffe', **o)
    return f


def corps(b, J):
    z, g, p, h, e = b['z0'], b['g'], b['poil'], b['z0'] / .335, b['patte']
    v = lambda n: J[IX[n]]
    f = Champ()
    H = .5 + .5 * h
    f.oeuf((0, .215, z + .004), (.060 * g, .086, .066 * H), k=.05, poil=.032 * p, teinte='dos', sens=(0, .75, -.65))
    f.oeuf((0, .110, z + .008), (.058 * g, .105, .060 * g * (1.06 if h < 1 else 1)), k=.06, poil=.032 * p, teinte='flanc', sens=(0, .85, -.5))
    f.oeuf((0, -.030, z - .002), (.062 * g, .110, .078 * g), k=.06, poil=.032 * p, teinte='flanc', sens=(0, .85, -.5))
    f.cone((0, -.110, z + .044), (0, .190, z + .036), .034 * g, .036 * g, k=.05, poil=.034 * p, teinte='dos', sens=(0, 1, -.15))
    f.cone((0, -.134, z + .005), (0, -.070, z - .046), .040 * g, .038 * g, k=.05, poil=.034 * p, teinte='clair', sens=(0, .35, -.9))
    f.cone((0, -.050, z - .055 * H), (0, .160, z - .030), .030 * g, .026 * g, k=.04, poil=.020 * p, teinte='clair', sens=(0, 1, -.3))
    m, t = np.array(b['tete'][0]), b['tete'][1]
    c, n0 = m + t * np.array([0, .026, -.030]), np.array([0, -.130, z + .046])
    f.cone(c, n0, .045 * g ** .5, .060 * g, k=.045, poil=.034 * p, teinte='roux', sens=U(n0 - c) + [0, .1, -.4])
    f.cone(c + [0, -.012, -.024], (0, -.170, z + .014), .034 * g ** .5, .038 * g, k=.035, poil=.040 * p, teinte='clair', sens=(0, .35, -.92))
    for c, s in COTE.items():
        A, B, C_, D = (v(f'{n}_{c}') for n in AVANT)
        n1, n2 = np.array([1, .75, .75]), None
        f.cone(A + [0, -.012, .0], B, .040 * g, .0225 * e, k=.035, poil=.020 * p, teinte='roux', sens=(0, .3, -.95), os=f'upper_{c}')
        f.cone(B, B * .4 + C_ * .6, .0205 * e, .0142 * e, k=.018, poil=.010, teinte='roux', os=f'fore_{c}')
        f.cone(B * .4 + C_ * .6, C_, .0142 * e, .0122 * e, k=.018, poil=.006, teinte='patte', os=f'fore_{c}')
        f.cone(C_, D + [0, .008, .004], .0120 * e, .0112 * e, k=.014, poil=.006, teinte='patte', os=f'paw_{c}')
        A, B, C_, E = (v(f'{n}_{c}') for n in ARRIERE)
        f.oeuf(A * .6 + B * .4 + [0, .022, 0], (.032 * g, .060 * H, .082 * H), k=.040, poil=.019 * p, teinte='flanc', sens=(0, .35, -.95), rot=Rx(-17), os=f'thigh_{c}')
        f.cone(B + [0, .012, 0], B * .5 + C_ * .5, .0310 * g, .0185 * e, k=.024, poil=.012, teinte='roux', os=f'shin_{c}')
        f.cone(B * .5 + C_ * .5, C_, .0185 * e, .0118 * e, k=.018, poil=.007, teinte='roux', os=f'shin_{c}')
        f.cone(C_, E + [0, .006, .004], .0116 * e, .0112 * e, k=.014, poil=.006, teinte='patte', os=f'foot_{c}')
        for q, o in ((D, f'toes_{c}'), (E, f'pad_{c}')):
            x, y = q[0], q[1] - .016
            f.oeuf((x, y, .0100), (.0150 * e, .0215 * e, .0104), k=.010, poil=.005, teinte='patte', sens=(0, -1, -.15), os=o)
            for dx, dy in ((-.0095, -.0125), (-.0034, -.0180), (.0034, -.0180), (.0095, -.0125)):
                f.oeuf((x + dx * e, y + dy * e, .0082), (.0052 * e, .0098 * e, .0074), k=.0035, poil=.004, teinte='patte', sens=(0, -1, -.2), os=o)
    l, r, pq = b['queue']
    q0 = v('tail_1')
    d = U(v('tail_5') - q0)
    u = np.linspace(0, 1, 17)
    R = np.interp(u, np.linspace(0, 1, len(r)), r)
    for i in range(16):
        t_ = (i + .5) / 16
        f.cone(q0 + d * l * u[i], q0 + d * l * u[i + 1], R[i], R[i + 1], k=.012, poil=pq * (.55 + .62 * math.sin(math.pi * min(1, t_ * 1.15)) ** .8), teinte='bout' if t_ > .76 else 'queue', os='queue')
    return f


# ------------------------------------------------------------------ la robe
def bruit(P, e, g=0):
    r = np.random.default_rng(g)
    return sum(np.sin(P @ (U(r.normal(0, 1, 3)) * e * (1 + .55 * i)) + r.uniform(0, 6.28)) / (1 + .45 * i) for i in range(6)) / 2.6


def pose_(a, b, k):
    return a * (1 - k[:, None]) + np.asarray(b) * k[:, None]


L_ = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((x - a) / (b - a), 0, 1))


def robe(nom, b, T, P, N, C, J):
    """Les dessins du pelage par-dessus les teintes : le jabot, le masque ; pour le chat, ses rayures."""
    z = b['z0']
    m, t = np.array(b['tete'][0]), b['tete'][1]
    q = (P - m) / t
    x, y, h = np.abs(q[:, 0]), q[:, 1], q[:, 2]
    y0, yb = -.030, -.030 - b['museau']
    X = np.abs(P[:, 0])
    ici = L_(.052, .036, y) * L_(-.075, -.050, h)                                # dans la tête
    if nom == 'chat':
        corps_ = 1 - ici
        haut = L_(z - .050, z + .01, P[:, 2])
        jambe = L_(z - .03, z - .07, P[:, 2]) * L_(.055, .085, P[:, 2])
        onde = np.sin(P[:, 1] * 150 + 2.2 * np.sin(P[:, 2] * 34 + 1) + 2.0 * bruit(P, 26, 3) + 6 * X)
        ray = L_(.05, .70, onde + .35 * bruit(P, 80, 5)) * haut * L_(-.17, -.12, P[:, 1]) * L_(.30, .26, P[:, 1])
        ray = np.maximum(ray, L_(.2, .8, np.sin(P[:, 2] * 190 + 14 * X)) * jambe * .85)
        ray = np.maximum(ray, L_(.0, .5, np.sin((P[:, 1] - .27) * 125)) * L_(.285, .31, P[:, 1]))
        ray = np.maximum(ray, L_(.016, .008, X + .003 * bruit(P, 60, 9)) * L_(z + .02, z + .04, P[:, 2]) * L_(.29, .26, P[:, 1]))      # la raie du dos
        C = pose_(C, T['noir'], .86 * ray * corps_)
        # la tête : trois traits sur le front, deux sur la joue, le museau blanc
        c = np.broadcast_to(np.array(T['roux']), C.shape)
        front = L_(.35, .8, np.cos(x * 520)) * L_(.012, .020, h) * L_(.045, .02, y)
        joue = L_(.4, .8, np.sin(h * 430 + y * 160 + 1.2)) * L_(.022, .030, x) * L_(.010, -.002, h) * L_(-.030, -.020, y)
        c = pose_(c, T['noir'], .85 * np.maximum(front, joue))
        bl = np.maximum(L_(.0105, .0065, x) * L_(y0 + .012, y0 - .004, y) * L_(.016, .004, h), L_(-.0080, -.0125, h + .002 * bruit(q, 200, 4)) * L_(.004, -.012, y))
        bl = np.maximum(bl, L_(-.026, -.034, h))
        C = pose_(C, 0, ici) + pose_(c, T['clair'], bl) * ici[:, None]
        bas = L_(.034 + .010 * bruit(P, 70, 2).max(), .020, P[:, 2] + .008 * bruit(P, 70, 2))                                             # quatre chaussettes blanches
        C = pose_(C, T['clair'], bas)
        ja = L_(.026, .016, X + .007 * bruit(P, 70, 2)) * L_(-.05, -.35, N[:, 1] + .3 * N[:, 2]) * L_(z - .09, z - .06, P[:, 2]) * L_(-.09, -.115, P[:, 1]) * corps_
        C = pose_(C, T['clair'], ja)
    else:
        ja = np.clip((.034 + bruit(P, 70, 2) * .009 - X) / .010 + .5, 0, 1) * np.clip((-N[:, 1] - .15) / .25, 0, 1) * (P[:, 2] > .20) * (P[:, 1] < -.12)
        C = pose_(C, T['clair'], ja)
        n = bruit(q, 260, 3) * .0016 + bruit(q, 90, 11) * .0026
        ligne = np.interp(y, [yb, y0 - .030, y0 - .004, y0 + .014, .02, .05], [-.0275, -.0225, -.0155, -.0140, -.0175, -.0340])
        bl = np.clip((ligne + n - h) / .0060 + .5, 0, 1)
        c = np.array(T['roux']) * (1 - .22 * np.clip((h - .010) / .02, 0, 1))[:, None]
        c = pose_(c, T['clair'], bl)
        a_, b_ = np.array([.0150, y0 - .004, -.0035]), np.array([.0075, yb + .012, -.0260])
        d = Champ.dist(dict(t='c', a=a_, b=b_, ra=.0005, rb=.0005), np.c_[x, y, h])
        c = pose_(c, T['larme'], .85 * np.exp(-(np.clip(d, 0, None) / .0042) ** 2))
        C = pose_(C, 0, ici) + c * ici[:, None]
    # la bouche, la truffe, le tour des yeux et les paupières closes, que l'œil cache quand il est ouvert
    k = np.clip((y - yb - .008) / (y0 + .001 - yb - .008), 0, 1)
    hb = (-.0275 if nom == 'chat' else -.0385) + .0030 * k + .0085 * k ** 3.2
    d = np.abs(h - hb) + np.clip(y - y0 - .001, 0, None) + np.clip(yb + .004 - y, 0, None)
    C = pose_(C, T['larme'], .7 * np.exp(-(d / .0016) ** 2) * ici)
    nz, rz = ((0, yb - .0018, -.0150), .0066) if nom == 'chat' else ((0, yb - .0012, -.0240), .0112)
    C = pose_(C, T['truffe'], L_(rz * 1.12, rz * .92, np.linalg.norm((q - nz) * [1, .8, 1.1], axis=1)))
    for s in (1, -1):
        c, g = oeil(b, s)
        e = np.linalg.norm(q - c, axis=1)
        d = (q - c) @ np.array([0, 0, 1.]) + .35 * b['oeil'] - .5 * ((q[:, 0] - c[0]) ** 2) / b['oeil']
        clos = np.exp(-(d / .0019) ** 2) * L_(b['oeil'] * 1.30, b['oeil'] * 1.10, e)      # la paupière close : la teinte du poil et un trait
        C = pose_(C, T['larme'], np.maximum(.95 * clos, .62 * L_(b['oeil'] * 1.42, b['oeil'] * 1.18, e) * L_(b['oeil'] * .86, b['oeil'] * 1.05, e)))
    return C


def oreilles(b, J):
    """Deux feuilles par oreille : le dos et l'intérieur, chacune ses couleurs."""
    H, W = b['oreille']
    m, t = np.array(b['tete'][0]), b['tete'][1]
    S = []
    nu, nv = 9, 7
    for c, s in COTE.items():
        cx, _, cz = b['crane']
        base = np.array([s * .76 * cx, .012, .023 + (cz - .0335)])
        ax = U(np.array([s * (.34 if H > .06 else .30), .07, .93]))
        av = np.array([s * .42, -.90, 0])
        av = U(av - ax * (av @ ax))
        la = np.cross(ax, av) * s
        V = np.zeros((nv, nu, 3))
        for i, q in enumerate(np.linspace(0, 1, nv)):
            w = W * np.interp(q, [0, .12, .3, .5, .7, .85, .95, 1], [.86, 1.0, 1.02, .90, .67, .42, .20, .04])
            for j in range(nu):
                a = math.radians(-125 + 250 * j / (nu - 1))
                V[i, j] = base + ax * (H * q - .014) + la * math.sin(a) * w - av * (math.cos(a) * w * .92 * (1 - .42 * q) - w * .10) - av * .012 * q * q + la * .004 * q * q
        V = V * t + m
        N = np.zeros_like(V)
        N[:] = np.cross(np.gradient(V, axis=1), np.gradient(V, axis=0))
        N = U(N)
        N *= np.sign(((V - (V.mean(1, keepdims=True) + av * .004)) * N).sum(-1).mean())
        for face in (1, -1):
            S.append(dict(V=V + N * .0011 * face, N=N * face, face=face, c=c, os=f'ear_{c}'))
    return S


# ------------------------------------------------------------------ le maillage
def alleger(V, F, cible, garde):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('m')
    me.from_pydata(V.tolist(), [], F.tolist())
    o = bpy.data.objects.new('m', me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    g = o.vertex_groups.new(name='g')
    for k in np.unique(np.round(garde, 2)):
        g.add(np.nonzero(np.abs(garde - k) < .006)[0].tolist(), float(k), 'REPLACE')
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio, d.vertex_group, d.vertex_group_factor, d.invert_vertex_group = cible / len(F), 'g', 1.0, True
    bpy.ops.object.modifier_apply(modifier='d')
    me = o.data
    me.calc_loop_triangles()
    return np.array([v.co[:] for v in me.vertices]), np.array([t.vertices[:] for t in me.loop_triangles])


def deplier(V, F, agrandi):
    """Les coordonnées d'image de chaque coin de triangle ; agrandi : la place donnée à chaque point."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    me = bpy.data.meshes.new('u')
    me.from_pydata(V.tolist(), [], F.tolist())
    o = bpy.data.objects.new('u', me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    me.uv_layers.new(name='u')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.006, area_weight=.3)
    bpy.ops.object.mode_set(mode='OBJECT')
    uv = np.array([d.uv[:] for d in o.data.uv_layers['u'].data]).reshape(-1, 3, 2)
    G = agrandi[F].mean(1)
    if np.ptp(G) > .01:                                                        # la tête a plus de place : on grandit ses îlots, puis on range de nouveau
        voisin = {}
        par = np.arange(len(F))

        def rac(i):
            while par[i] != i:
                par[i] = par[par[i]]
                i = par[i]
            return i
        for i, (f, u) in enumerate(zip(F, uv)):
            for a in range(3):
                for k in ((f[a], *np.round(u[a], 5)),):
                    if k in voisin:
                        par[rac(i)] = rac(voisin[k])
                    voisin[k] = i
        ile = np.array([rac(i) for i in range(len(F))])
        for k in np.unique(ile):
            s = ile == k
            c = uv[s].reshape(-1, 2).mean(0)
            uv[s] = c + (uv[s] - c) * G[s].mean()
        for d, u in zip(o.data.uv_layers['u'].data, uv.reshape(-1, 2)):
            d.uv = u
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        bpy.ops.uv.pack_islands(margin=.006, rotate=True)
        bpy.ops.object.mode_set(mode='OBJECT')
        uv = np.array([d.uv[:] for d in o.data.uv_layers['u'].data]).reshape(-1, 3, 2)
    return np.clip(uv, 0, 1)


def etaler(V, N, F, uv, n):
    """Pour chaque point de l'image couvert par un triangle : sa place et sa normale dans l'espace."""
    P_, N_, M = np.zeros((n, n, 3)), np.zeros((n, n, 3)), np.zeros((n, n), bool)
    for f, u in zip(F, uv):
        q = u * n - .5
        x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0)
        x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 2, n)
        d = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
        if abs(d) < 1e-9 or x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
        b = ((X - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (Y - q[0, 1])) / d
        c = ((q[1, 0] - q[0, 0]) * (Y - q[0, 1]) - (X - q[0, 0]) * (q[1, 1] - q[0, 1])) / d
        a = 1 - b - c
        k = (a > -.04) & (b > -.04) & (c > -.04)
        w = np.stack([a[k], b[k], c[k]], 1)
        P_[Y[k], X[k]], N_[Y[k], X[k]], M[Y[k], X[k]] = w @ V[f], w @ N[f], True
    return P_, U(N_), M


def pelage(nom, b, T, f, V, F, P, N, J, graine=5, n=52000):
    """La couleur en chaque point : des mèches couchées dans le sens du poil, chacune sa clarté, sombres au pied et claires au bout."""
    r = np.random.default_rng(graine)
    A = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1)
    c = V[F].mean(1)
    m, t = np.array(b['tete'][0]), b['tete'][1]
    A = A * np.where(np.linalg.norm(c - m, axis=1) < .075 * t, 4.0, 1.)
    i = r.choice(len(F), n, p=A / A.sum())
    w = r.dirichlet((1, 1, 1), n)
    Q = np.einsum('nk,nkj->nj', w, V[F[i]])
    G, L, C = f.guide(Q, T)
    Nq = f.normale(Q)
    G = U(G - Nq * (G * Nq).sum(1, keepdims=True) + r.normal(0, .10, (n, 3)))
    C = robe(nom, b, T, Q, Nq, C, J)
    long_ = np.clip(L * .80, .0030, .030)
    clair = 1 + np.clip(r.normal(0, .17, n), -.4, .45)
    s = r.random(n)
    fonce = (C[:, 0] > 1.7 * C[:, 2]) & (L > .012)
    C = C * clair[:, None]
    C[fonce & (s < .05)] *= .45
    pts, qui, ou = [], [], []
    for u in np.linspace(0, 1, 7):
        pts.append(Q + G * (long_ * u)[:, None])
        qui.append(np.arange(n))
        ou.append(np.full(n, u))
    a = cKDTree(np.concatenate(pts))
    d, k = a.query(P, k=3)
    qui, ou = np.concatenate(qui)[k], np.concatenate(ou)[k]
    p = np.exp(-(d / .0011) ** 2) + 1e-6
    p = p * (.4 + ou)                                                          # la pointe passe par-dessus la racine de la suivante
    p /= p.sum(1, keepdims=True)
    lum = .66 + .46 * ou
    X = (C[qui] * (p * lum)[..., None]).sum(1)
    G1, L1, C1 = f.guide(P, T)
    C1 = robe(nom, b, T, P, N, C1, J)
    net = np.exp(-np.clip(L1 - .004, 0, None) / .006)[:, None]                 # poil ras : le dessin reste net
    X = X * (1 - .6 * net) + C1 * .6 * net
    # le creux et le dessous reçoivent moins de ciel
    ao = np.mean([np.clip(f.champ(P + N * h) / h, 0, 1) for h in (.012, .03, .06)], 0)
    return X * (.50 + .50 * ao)[:, None] * (.86 + .14 * np.clip(N[:, 2] + .6, 0, 1))[:, None]


def batir(nom, n=512, triangles=5200):
    b, T = BETES[nom], dict(TEINTES[nom])
    T['patte'] = T['noir'] if nom == 'renard' else T['roux']
    T['bout'] = T['clair'] if nom == 'renard' else T['noir']
    J = os_repos(b)
    f = corps(b, J)
    m, t = np.array(b['tete'][0]), b['tete'][1]
    f.tete(tete(b), m, t)
    f.gonfle(.42)
    V, F = f.peau(.0026)
    face = np.linalg.norm(V - m - t * np.array([0, -.03, -.01]), axis=1)
    garde = np.clip(1 - (face - .05 * t) / .05, 0, 1) * .85
    pied = np.clip((.055 - V[:, 2]) / .02, 0, 1) * .35
    dos = np.clip((V[:, 2] - .55 * b['z0']) / .03, 0, 1) * .40                     # le dos, les flancs et la queue : ils font le contour quand la bête dort en rond
    V, F = alleger(V, F, triangles, np.maximum(np.maximum(garde, pied), dos))
    N = f.normale(V)
    W = f.poids(V, J)
    vois = [set() for _ in V]
    for a in F:
        for i in range(3):
            vois[a[i]].update((a[(i + 1) % 3], a[(i + 2) % 3]))
    vo = [np.array(sorted(q)) for q in vois]
    for _ in range(3):
        W = np.stack([.5 * W[i] + .5 * W[q].mean(0) for i, q in enumerate(vo)])
    tr = V[F]
    Nf = np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0])
    if (Nf * N[F].mean(1)).sum() < 0:
        F = F[:, ::-1]
    S = [dict(V=V, N=N, F=F, W=W, genre='corps')]
    for o in oreilles(b, J):
        nv, nu = o['V'].shape[:2]
        G = np.array([[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, i * nu + j, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)]).reshape(-1, 3)
        Vo, No = o['V'].reshape(-1, 3), o['N'].reshape(-1, 3)
        tr = Vo[G]
        if (np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0]) * No[G].mean(1)).sum() < 0:
            G = G[:, ::-1]
        w = np.zeros((len(Vo), len(NOMS)))
        q = np.repeat(np.clip(np.linspace(0, 1, nv) * 5, 0, 1), nu)
        w[:, IX[o['os']]], w[:, IX['head']] = q, 1 - q
        S.append(dict(V=Vo, N=No, F=G, W=w, genre='dos' if o['face'] > 0 else 'dedans', haut=np.repeat(np.linspace(0, 1, nv), nu), bord=np.tile(np.abs(np.linspace(-1, 1, nu)), nv)))
    for c, s in COTE.items():
        o, d = oeil(b, s)
        R = b['oeil'] * t * 1.08
        g = U(np.array([s * .42, -.90, .06]))
        xg = U(np.cross([0, 0, 1.], g))
        zg = np.cross(g, xg)
        nr, nt = 4, 10
        an = [g] + [g * math.cos(a) + (xg * math.cos(u) + zg * math.sin(u)) * math.sin(a) for a in np.radians(np.linspace(24, 92, nr)) for u in np.linspace(0, math.tau, nt, endpoint=False)]
        No = np.array(an)
        G = [[0, 1 + j, 1 + (j + 1) % nt] for j in range(nt)] + [q for i in range(nr - 1) for j in range(nt) for q in ([1 + i * nt + j, 1 + (i + 1) * nt + j, 1 + (i + 1) * nt + (j + 1) % nt], [1 + i * nt + j, 1 + (i + 1) * nt + (j + 1) % nt, 1 + i * nt + (j + 1) % nt])]
        G = np.array(G)
        Vo = m + t * o + No * R
        tr = Vo[G]
        if (np.cross(tr[:, 1] - tr[:, 0], tr[:, 2] - tr[:, 0]) * No[G].mean(1)).sum() < 0:
            G = G[:, ::-1]
        w = np.zeros((len(Vo), len(NOMS)))
        w[:, IX[f'eye_{c}']] = 1
        S.append(dict(V=Vo, N=No, F=G, W=w, genre='oeil', g=g, x=xg, z=zg, c=m + t * o, R=R, s=s))
    # une seule image pour tout
    base = np.cumsum([0] + [len(q['V']) for q in S])
    Va, Na, Wa = (np.concatenate([q[k] for q in S]) for k in 'VNW')
    Fa = np.concatenate([q['F'] + o for q, o in zip(S, base)])
    ag = np.concatenate([1 + .9 * np.clip(1 - (np.linalg.norm(q['V'] - m - t * np.array([0, -.03, -.01]), axis=1) - .05 * t) / .04, 0, 1) if q['genre'] == 'corps' else np.full(len(q['V']), 2.6 if q['genre'] == 'oeil' else 1.3) for q in S])
    uv = deplier(Va, Fa, ag)
    I = np.zeros((n, n, 3))
    M = np.zeros((n, n), bool)
    o = 0
    for q in S:
        Pi, Ni, Mi = etaler(q['V'], q['N'], q['F'], uv[o:o + len(q['F'])], n)
        o += len(q['F'])
        P, Nn = Pi[Mi], Ni[Mi]
        if q['genre'] == 'corps':
            I[Mi] = pelage(nom, b, T, f, q['V'], q['F'], P, Nn, J)
        elif q['genre'] == 'oeil':
            d = U(P - q['c'])
            x, z = d @ q['x'] / .92, d @ q['z'] / .92
            r_ = np.hypot(x, z)
            C = np.array(b['iris']) * (.75 + .6 * np.clip(-z + .2, 0, 1))[:, None]
            C = pose_(C, (.004, .004, .004), L_(1.12, .90, np.hypot(x / b['pup'][0], z / b['pup'][1])))
            C = pose_(C, (.010, .008, .007), L_(.78, .94, r_))
            C = pose_(C, (.95, .95, .92), L_(.17, .10, np.hypot(x + .26, z - .36)))      # le ciel dans l'œil
            I[Mi] = C
        else:
            a = cKDTree(q['V'])
            d, k = a.query(P, k=3)
            w = 1 / (d + 1e-5)
            w /= w.sum(1, keepdims=True)
            h, bo = (q['haut'][k] * w).sum(1), (q['bord'][k] * w).sum(1)
            st = 1 + .22 * bruit(P * [1, 1, .15], 900, 8)
            if q['genre'] == 'dos':
                C = pose_(np.broadcast_to(np.array(T['roux']) * .8, (len(P), 3)), np.array(T['noir']) * 1.1, L_(.12, .40, h + .06 * bruit(P, 160, 5)) * (1 if nom == 'renard' else .45))
            else:
                C = pose_(np.broadcast_to(np.array(T['dedans']) * .45, (len(P), 3)), np.array(T['clair']) * .85, L_(.30, .85, bo) * (1 - .4 * h))
                C = pose_(C, np.array(T['noir'] if nom == 'renard' else T['roux']) * .9, L_(.72, .90, bo))      # le bord prend la couleur du dos : sans cela, un trait clair vu de derrière
            I[Mi] = C * st[:, None]
        M |= Mi
    k = distance_transform_edt(~M, return_distances=False, return_indices=True)
    I = I[k[0], k[1]]
    # points séparés par leurs coordonnées d'image
    cle, V2, N2, W2, U2, F2 = {}, [], [], [], [], np.zeros_like(Fa)
    for i, (g, u) in enumerate(zip(Fa, uv)):
        for a in range(3):
            c = (int(g[a]), round(u[a, 0], 5), round(u[a, 1], 5))
            if c not in cle:
                cle[c] = len(V2)
                V2.append(Va[g[a]]), N2.append(Na[g[a]]), W2.append(Wa[g[a]]), U2.append(u[a])
            F2[i, a] = cle[c]
    V2, N2, W2, U2 = map(np.array, (V2, N2, W2, U2))
    # quelques mèches qui dépassent : la joue, le jabot, la queue, l'arrière des cuisses
    r = np.random.default_rng(12)
    nf = len(S[0]['F'])
    ct, nm = V2[F2[:nf]].mean(1), U(N2[F2[:nf]].mean(1))
    G, L, _ = f.guide(ct, T)
    ar = np.linalg.norm(np.cross(V2[F2[:nf, 1]] - V2[F2[:nf, 0]], V2[F2[:nf, 2]] - V2[F2[:nf, 0]]), axis=1)
    seuil = .026 if nom == 'renard' else .011
    p = ar * (L > seuil) * (ct[:, 2] > .07) * np.where(ct[:, 1] > .30, 1.0, np.where(ct[:, 1] < -.12, 2.2, .5))
    p = p * (W2[F2[:nf]].mean(1)[:, [IX[q] for q in AXE + QUEUE]].sum(1) > .93)      # jamais sur un membre : elle s'en détacherait
    ch = r.choice(nf, b['meches'], replace=False, p=p / p.sum())
    Vt, Nt, Wt, Ut, Ft = [], [], [], [], []
    for i in ch:
        g = U(G[i] - nm[i] * (G[i] @ nm[i]))
        w, l = .0065 + .004 * r.random(), min(L[i], .036) * r.uniform(.8, 1.15)
        la = U(np.cross(nm[i], g))
        o_ = len(V2) + len(Vt)
        P0 = ct[i] - nm[i] * .003 - g * .004
        for q in (P0 - la * w, P0 + la * w, P0 + g * l + nm[i] * l * .30):
            Vt.append(q), Nt.append(nm[i]), Wt.append(W2[F2[i]].mean(0)), Ut.append(U2[F2[i, len(Vt) % 3]])
        Ft.append([o_ + 1, o_, o_ + 2])
    A = dict(V=np.r_[V2, Vt], N=np.r_[N2, Nt], W=np.r_[W2, Wt], U=np.r_[U2, Ut], F=np.r_[F2, Ft].astype(int), J=J)
    return A, I, f


# ------------------------------------------------------------------ poser le squelette
def repere(d, x):
    d = U(np.asarray(d, float))
    x = U(x - d * (x @ d))
    return np.stack([x, d, np.cross(x, d)], 1)


class Corps:
    def __init__(s, J, b):
        r, p = np.array(b['queue'][1]), b['queue'][2]
        s.rq = np.interp((.38, .58, .78, .90, 1.), np.linspace(0, 1, len(r)), r) * .85 + p * .20 + b['queue_sol']      # la hauteur de la queue posée au sol, os par os
        s.J, s.ix = J, IX
        s.pend, s.rentre = b.get('pend'), np.array(b.get('rentre', U(np.array([-.55, .82, -.10])) * .017))      # pend : la queue tombe (le cheval) ; rentre : où l'œil se cache quand il se ferme
        s.j = {n: J[i] for n, i in IX.items()}
        l = lambda a, b: float(np.linalg.norm(s.j[a] - s.j[b]))
        s.lg = {c: {'av': [l(f'{a}_{c}', f'{b}_{c}') for a, b in zip(AVANT, AVANT[1:])], 'ar': [l(f'{a}_{c}', f'{b}_{c}') for a, b in zip(ARRIERE, ARRIERE[1:])]} for c in 'LR'}

    def poser(s, p):
        """p : voir ZERO, dans betes_gestes. Angles en degrés ; « leve » : l'avant monte ; « tourne » : vers sa gauche."""
        j = s.j
        R, T = {'root': np.eye(3)}, {'root': np.zeros(3)}
        tour = lambda n: Rz(p[f'{n}_tourne']) @ Rx(-p[f'{n}_leve']) @ Ry(p[f'{n}_penche'])
        R['hips'] = tour('hips')
        w = 1 - np.clip(p['queue_sol'], 0, 1)
        Rq = Rz(p['hips_tourne']) @ Rx(-p['hips_leve'] * w) @ Ry(p['hips_penche'] * w)      # queue_sol = 1 : la queue suit le sol, pas la croupe
        T['hips'] = j['hips'] + [p['x'], p['y'], p['z']]
        for a, b in zip(AXE, AXE[1:]):
            T[b] = T[a] + R[a] @ (j[b] - j[a]) * (1 + (p.get('cou', 0.) if b in ('neck_2', 'head') else 0.))
            if b == 'spine_2':
                T[b] = T[b] + R[a] @ [0, 0, p['souffle']]
            R[b] = Rz(p[f'{b}_tourne']) @ R[a] @ Rx(-p[f'{b}_leve']) @ Ry(p[f'{b}_penche'])      # on tourne autour de la verticale : le corps s'enroule à plat
        q = 'hips'
        for i, n in enumerate(QUEUE):
            T[n] = T[q] + R[q] @ (j[n] - j[q])
            R[n] = Rz(-p[f'{n}_tourne']) @ (Rq if q == 'hips' else R[q]) @ Rx(p[f'{n}_leve'])
            if s.pend:                                                         # elle balance de côté et se lève en arrière
                R[n], q = R[q] @ Ry(-p[f'{n}_tourne']) @ Rx(p[f'{n}_leve']), n
                continue
            v = (j[QUEUE[i + 1]] if i < 4 else j[n] * 2 - j[QUEUE[3]]) - j[n]
            sol = s.rq[i]
            if (T[n] + R[n] @ v)[2] < sol:                                     # la queue ne passe jamais sous le sol : elle s'y couche
                lo, hi = 0., 120.
                for _ in range(18):
                    m = (lo + hi) / 2
                    lo, hi = (lo, m) if (T[n] + R[n] @ Rx(m) @ v)[2] >= sol else (m, hi)
                R[n] = R[n] @ Rx(hi)
            q = n
        for c, g in COTE.items():
            T[f'ear_{c}'] = T['head'] + R['head'] @ (j[f'ear_{c}'] - j['head'])
            R[f'ear_{c}'] = R['head'] @ Rz(g * p[f'oreille_{c}_tourne']) @ Rx(-p[f'oreille_{c}'])
            o = j[f'eye_{c}'] - j['head']
            T[f'eye_{c}'] = T['head'] + R['head'] @ (o + s.rentre * [g, 1, 1] * np.clip(p['yeux'], 0, 1))
            R[f'eye_{c}'] = R['head']
            for ch, noms, corps_, sens in (('av', AVANT, 'chest', 1.), ('ar', ARRIERE, 'hips', -1.)):
                l = s.lg[c][ch]
                k = f'{ch}_{c}_'
                n = [f'{m}_{c}' for m in noms]
                a = T[corps_] + R[corps_] @ (j[n[0]] - j[corps_] + ([0, p[k + 'epaule'], 0]))
                b = np.array([p[k + 'x'] + j[n[3]][0], p[k + 'y'] + j[n[3]][1], p[k + 'z'] + j[n[3]][2]])
                th, dv = math.radians(p[k + 'angle']), math.radians(p[k + 'cap'])
                av_ = np.array([-math.sin(dv), math.cos(dv), 0])                # vers l'arrière du pied
                w = b + l[2] * (np.array([0, 0, 1.]) * math.cos(th) + av_ * math.sin(th))
                ab = w - a
                d = np.linalg.norm(ab)
                dm = np.clip(d, abs(l[0] - l[1]) + .004, (l[0] + l[1]) * .9985)
                if d > dm:                                                     # trop loin : l'épaule glisse un peu vers le pied
                    a = a + ab * (1 - dm / d)
                    ab, d = w - a, dm
                u = ab / max(np.linalg.norm(ab), 1e-6)
                pole = R[corps_] @ np.array([g * p[k + 'ouvre'] + p[k + 'vers'], sens, 0])
                pole = U(pole - u * (pole @ u))
                ca = np.clip((l[0] ** 2 + dm ** 2 - l[1] ** 2) / (2 * l[0] * dm), -1, 1)
                e = a + u * l[0] * ca + pole * l[0] * math.sqrt(1 - ca * ca)
                nx = np.cross(pole, u) * (-sens)
                pts, bd = [a, e, w, b], [j[m] for m in n]
                for i in range(3):
                    F0 = repere(bd[i + 1] - bd[i], np.array([1., 0, 0]))
                    x = nx if nx @ (R[corps_] @ [1., 0, 0]) > 0 else -nx
                    if i == 2:
                        x = np.array([math.cos(dv), math.sin(dv), 0])
                    R[n[i]], T[n[i]] = repere(pts[i + 1] - pts[i], x) @ F0.T, pts[i]
                T[n[3]] = b
                R[n[3]] = Rz(p[k + 'cap']) @ Rx(p[k + 'orteils'])
        return np.stack([R[n] for n in NOMS]), np.stack([T[n] for n in NOMS])


def main(noms, sortie):
    from PIL import Image

    import betes_gestes as BG
    from glb import Glb
    srgb = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.clip(x, 1e-9, 1) ** (1 / 2.4) - .055)
    for nom in noms:
        t = os.path.join(os.environ.get('ATLAS_TRAVAIL', '/tmp'), f'bete-{nom}.npz')
        if '--gestes' in sys.argv and os.path.exists(t):
            A = dict(np.load(t))
        else:
            A, I, _ = batir(nom)
            np.savez(t, **A)
            Image.fromarray((np.clip(srgb(I[::-1]), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(sortie, nom + '.png'), optimize=True)
        W = A['W']
        Q = np.argsort(-W, 1)[:, :4]
        w = np.take_along_axis(W, Q, 1)
        w[w < .03] = 0
        w /= w.sum(1, keepdims=True)
        g = Glb('TITAN, atelier de finition')
        K = Corps(A['J'], BETES[nom])
        ec = BETES[nom]['ech']
        g.squelette(NOMS, PARENTS, np.tile(np.eye(3), (len(NOMS), 1, 1)), A['J'] * ec)
        g.maillage(nom, A['V'] * ec, A['N'], np.c_[A['U'][:, 0], 1 - A['U'][:, 1]], A['F'], Q, w, g.matiere(nom, (1., 1., 1.), double=True))
        G = BG.gestes(nom, K)
        for k, (f, duree, boucle, ips) in G.items():
            n = max(1, int(round(duree * ips)))
            E = [K.poser(f((i / n) % 1 if boucle else i / n)) for i in range(n + 1)]
            g.geste(k, np.stack([e[0] for e in E]), np.stack([e[1] for e in E]) * ec, ips=n / duree)
        print(nom, len(A['F']), 'triangles ·', len(NOMS), 'os ·', len(G), 'gestes ·', g.ecrire(os.path.join(sortie, nom + '.glb')), 'octets')


if __name__ == '__main__':
    a = sys.argv[1:]
    d = a[a.index('--sortie') + 1] if '--sortie' in a else os.path.join(ICI, '..', '..', 'grand-jeu', 'village-habitants')
    main([q for q in a if q in BETES], d)
