"""Le Grand Héron de l'attaque, vu de haut : le même Effacé que heron.py et heron_reel.py, avec de vraies ailes.

L'aile a un bras, un avant-bras, une main, et quatre os de plumes. Chaque plume est tenue entre deux de ces os : quand l'aile s'ouvre, elles tournent
ensemble comme un éventail, et rien ne se déforme. Le cou se pose par ses angles : ses os gardent toujours leur longueur.
Tout est opaque, avec une seule image. Aucune image importée : la peinture est calculée ici.

usage : heron_village.py [dossier]      écrit heron.glb et heron.png
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI]
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

import heron_tete as HT

TAU = math.tau
IPS = 20
HAUT = 4.2                                                                     # mètres, la tête haute
COTE = {'L': 1, 'R': -1}


def Rx(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def Rz(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def unit(a):
    return a / (np.linalg.norm(a) + 1e-12)


def repere(u, p):
    u = unit(u)
    p = unit(p - u * (p @ u))
    return np.stack([u, p, np.cross(u, p)], 1)


# ------------------------------------------------------------------ mesures (mètres d'un vrai héron étiré ; HAUT donne l'échelle)
CORPS = .655
YB = np.array([-.185, -.165, -.130, -.080, -.020, .045, .110, .170, .225])
LB = np.array([.020, .044, .064, .078, .080, .070, .052, .032, .010])          # demi-largeur
DB = np.array([.018, .034, .046, .052, .054, .050, .040, .026, .008])          # dessus
UB = np.array([.024, .052, .076, .090, .084, .066, .044, .026, .008])          # dessous
ZB = np.array([.030, .024, .014, .004, .0, .002, .006, .010, .012])
COU0 = np.array([0, -.128, .030])
COU_L = np.array([.105, .105, .104, .100, .092, .082])
COU_R = ([0, .06, .16, .30, .50, .72, .90, 1.], [.060, .057, .048, .037, .0295, .0258, .0240, .0238])
COU_POSE = 60.                                                                 # le cou est dessiné droit, à cet angle
HANCHE, TIBIA, TARSE = np.array([.036, .020, -.040]), .285, .335
TETE = 1.50                                                                    # une tête un peu forte : c'est elle qu'on doit lire de loin
# l'aile ouverte, vue de dessus : 0 vers le côté, 90 vers l'arrière
EPAULE = np.array([.056, -.100, .040])
BRAS, AVANT, MAIN = .206, .297, .175
OUVERTE, PLIEE = (22., -20., 16.), (88., -84., 92.)
EVENTAIL_O, EVENTAIL_P = (96., 88., 74., 8.), (93., 92., 95., 99.)             # la direction des plumes à l'épaule, au coude, au poignet, au bout de la main

NOMS = ['root', 'body', 'chest'] + [f'neck_{i}' for i in range(1, 7)] + ['head', 'jaw', 'crest', 'tail']
PAR = {'root': None, 'body': 'root', 'chest': 'body', 'neck_1': 'chest', **{f'neck_{i}': f'neck_{i - 1}' for i in range(2, 7)}, 'head': 'neck_6', 'jaw': 'head', 'crest': 'head', 'tail': 'body'}
for c_ in 'LR':
    for n_, p_ in ((f'thigh_{c_}', 'body'), (f'shin_{c_}', f'thigh_{c_}'), (f'foot_{c_}', f'shin_{c_}'), (f'toes_{c_}', f'foot_{c_}'),
                   (f'arm_{c_}', 'chest'), (f'forearm_{c_}', f'arm_{c_}'), (f'hand_{c_}', f'forearm_{c_}'),
                   (f'plume_0_{c_}', 'chest'), (f'plume_1_{c_}', f'arm_{c_}'), (f'plume_2_{c_}', f'forearm_{c_}'), (f'plume_3_{c_}', f'hand_{c_}')):
        NOMS.append(n_)
        PAR[n_] = p_
PARENTS = [None if PAR[n] is None else NOMS.index(PAR[n]) for n in NOMS]
IX = {n: i for i, n in enumerate(NOMS)}

# ------------------------------------------------------------------ postures : tout se mélange, rien ne saute
BASE = dict(pos=(0, 0, 0), corps=(0, 0, 0), tangage=-20., roulis=0., lacet=0., cou=(26, 78, 114, 104, 72, 30), cou_l=0., tete=(16., 0., 0.), bec=0., crete=0., queue=0., eventail_queue=0.,
            aile=dict(ouvre=0., leve=0., fleche=0., vrille=0., coude=0., poignet=0., souple=0.), pattes=0., leve=dict(L=0., R=0.))
PIEDS = {k: np.array([COTE[k] * .044, .020 if k == 'L' else -.035, .010]) for k in 'LR'}


def aile(ouvre=0., leve=0., fleche=0., vrille=0., coude=0., poignet=0., souple=0.):
    return dict(ouvre=ouvre, leve=leve, fleche=fleche, vrille=vrille, coude=coude, poignet=poignet, souple=souple)


def poser(p, bind=False):
    """Une posture, en rotations et places d'os dans le monde. aile : la même des deux côtés, ou {'L':…, 'R':…}."""
    q = {**BASE, **p}
    E = {}
    pos = np.asarray(q['pos'], float)
    cap = Rz(q['lacet'])
    E['root'] = (np.eye(3), pos)
    O = np.array([0, 0, CORPS]) + pos + cap @ np.asarray(q['corps'], float)
    Rb = cap @ Rx(q['tangage']) @ Ry(q['roulis'])
    T = lambda v: Rb @ np.asarray(v, float) + O
    E['body'], E['chest'], E['tail'] = (Rb, O), (Rb, T((0, -.02, 0))), (Rb @ Rx(q['queue']), T((0, .185, .010)))
    # le cou, par ses angles : 0 devant, 90 vers le haut
    c = T(COU0)
    for i in range(6):
        k = (i + 1) / 6
        A = cap @ Rz(q['cou_l'] * k) @ Rx(-(q['cou'][i] - COU_POSE))
        E[f'neck_{i + 1}'] = (A, c)
        c = c + A @ np.array([0, -math.cos(math.radians(COU_POSE)), math.sin(math.radians(COU_POSE))]) * COU_L[i]
    tg, ly, rl = q['tete']
    Rt = cap @ Rz(q['cou_l'] + ly) @ Rx(tg) @ Ry(rl)
    E['head'] = (Rt, c)
    E['jaw'] = (Rt @ Rx(q['bec']), c + Rt @ (np.array([0, -.018, -.006]) * TETE))
    E['crest'] = (Rt @ Rx(q['crete']), c + Rt @ (np.array([0, .004, .012]) * TETE))
    pieds = q.get('pieds') or PIEDS
    for k in 'LR':
        sg, lv = COTE[k], q['leve'][k]
        h = T(HANCHE * [sg, 1, 1])
        sol = np.asarray(pieds[k], float)
        vol = T((sg * .030, .020 + (TIBIA + TARSE) * .965, -.050))              # en vol, les pattes traînent derrière, tendues
        if q['pattes'] > 0:                                                    # elles y vont par un arc autour de la hanche : la patte ne raccourcit pas
            a, b = sol - h, vol - h
            la, lb = np.linalg.norm(a), np.linalg.norm(b)
            w = q['pattes']
            an = math.acos(np.clip(unit(a) @ unit(b), -1, 1))
            d = (math.sin((1 - w) * an) * unit(a) + math.sin(w * an) * unit(b)) / max(math.sin(an), 1e-6)
            F = h + unit(d) * (la * (1 - w) + lb * w)
        else:
            F = sol
        L = min(np.linalg.norm(F - h), (TIBIA + TARSE) * .998)
        u = unit(F - h)
        po = Rb @ np.array([sg * .05, 1., .20]) if q['pattes'] > .5 else cap @ np.array([sg * .05, 1., .20])
        po = unit(po - u * (po @ u))
        x = (TIBIA ** 2 - TARSE ** 2 + L * L) / (2 * L)
        g = h + u * x + po * math.sqrt(max(0, TIBIA ** 2 - x * x))
        F = g + unit(F - g) * TARSE
        f1, f2 = repere(g - h, po), repere(F - g, po)
        if bind:
            poser.f0[k] = (f1, f2, h, g, F)
        a1, a2 = f1 @ poser.f0[k][0].T, f2 @ poser.f0[k][1].T
        E[f'thigh_{k}'], E[f'shin_{k}'] = (a1, h), (a2, g)
        # le pied : à plat quand il porte, fermé et pendant quand il est levé, dans l'axe de la patte en vol
        plat = cap
        pend = a2 @ Rx(58)
        w = max(lv, q['pattes'])
        fo = melange_R(plat, pend, w)
        E[f'foot_{k}'], E[f'toes_{k}'] = (fo, F), (fo @ Rx(30 * w), F + fo @ np.array([0, -.014, 0]))
        # l'aile
        al = {**BASE['aile'], **(q['aile'][k] if 'L' in q['aile'] else q['aile'])}
        o = al['ouvre']
        fe = 1 - o
        z = lambda a: Rz(sg * a)
        W1 = Ry(-sg * (al['leve'] - 64 * fe)) @ z(al['fleche']) @ Rx(al['vrille'] - 6 * fe)
        W2 = W1 @ Ry(-sg * al['coude'])
        W3 = W2 @ Ry(-sg * al['poignet'])
        d = [z((PLIEE[i] - OUVERTE[i]) * fe) for i in range(3)]
        v = [z((EVENTAIL_P[i] - EVENTAIL_O[i]) * fe) for i in range(4)]
        S = T((EPAULE + np.array([.026, .010, .010]) * fe) * [sg, 1, 1])
        ou = [np.array([sg * math.cos(math.radians(a)), math.sin(math.radians(a)), 0]) for a in OUVERTE]
        Ra, Rf, Rm = Rb @ W1 @ d[0], Rb @ W2 @ d[1], Rb @ W3 @ d[2]
        rentre = Rb @ W1 @ np.array([0, 0, -1.]) * fe                          # pliée, la main passe sous l'avant-bras
        C = S + Ra @ ou[0] * BRAS - rentre * .004
        P = C + Rf @ ou[1] * AVANT + rentre * .004
        B = P + Rm @ ou[2] * MAIN - rentre * .004
        E[f'arm_{k}'], E[f'forearm_{k}'], E[f'hand_{k}'] = (Ra, S), (Rf, C), (Rm, P)
        s_ = al['souple']                                                      # l'air pousse sur les plumes : elles plient vers le haut
        E[f'plume_0_{k}'] = (Rb @ W1 @ v[0] @ Rx(s_ * .5), S)
        E[f'plume_1_{k}'] = (Rb @ W1 @ Ry(-sg * al['coude'] * .5) @ v[1] @ Rx(s_ * .6), C)
        E[f'plume_2_{k}'] = (Rb @ W2 @ Ry(-sg * al['poignet'] * .5) @ v[2] @ Ry(-sg * s_ * .3) @ Rx(s_ * .5), P)
        E[f'plume_3_{k}'] = (Rb @ W3 @ v[3] @ Ry(-sg * s_), B)
    return np.array([E[n][0] for n in NOMS]), np.array([E[n][1] for n in NOMS])


poser.f0 = {}


def melange_R(A, B, w):
    """Entre deux rotations, par le plus court chemin."""
    if w <= 0:
        return A
    D = A.T @ B
    t = math.acos(np.clip((np.trace(D) - 1) / 2, -1, 1))
    if t < 1e-6:
        return A
    v = np.array([D[2, 1] - D[1, 2], D[0, 2] - D[2, 0], D[1, 0] - D[0, 1]]) / (2 * math.sin(t))
    X = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    a = t * min(w, 1)
    return A @ (np.eye(3) + math.sin(a) * X + (1 - math.cos(a)) * X @ X)


# ------------------------------------------------------------------ places dans l'image (u0, v0, u1, v1), v vers le haut
Z = dict(corps=(.002, .502, .498, .998), cou=(.502, .502, .698, .998), tete=(.702, .702, .998, .998), bec=(.702, .502, .848, .698), patte=(.852, .502, .918, .698), doigt=(.922, .502, .968, .698), oeil=(.972, .60, .998, .698))
GENRES = ['p1', 'p2', 'p3', 's1', 's2', 's3', 'g1', 'g2', 'm1', 'm2', 'l1', 'l2', 'q1', 'd1', 'd2', 'd3', 'j1', 'c1', 'h1', 'b1']
for i_, g_ in enumerate(GENRES):
    x_, y_ = i_ % 10, i_ // 10
    Z[g_] = (x_ / 10 + .003, .252 - y_ * .25 + .001, (x_ + 1) / 10 - .003, .498 - y_ * .25)


def dans(z, u, v):
    return np.stack([z[0] + (z[2] - z[0]) * u, z[1] + (z[3] - z[1]) * v], -1)


# ------------------------------------------------------------------ formes
def grille_f(n, m):
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m), indexing='ij')
    i, j = i.ravel(), j.ravel()
    a, b, c, d = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
    return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])


def normales(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, F[:, i], n)
    # les coutures : deux points au même endroit partagent leur normale
    _, k = np.unique(np.round(V, 6), axis=0, return_inverse=True)
    k = k.ravel()
    S = np.zeros((k.max() + 1, 3))
    np.add.at(S, k, N)
    N = S[k]
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)


def surf_corps(y, a, g=0.):
    """Le corps : a = 0 à gauche de l'oiseau, 90 dessus."""
    s = np.sin(a)
    return np.stack([np.cos(a) * (np.interp(y, YB, LB) + g), y + 0 * a, np.interp(y, YB, ZB) + s * (np.where(s > 0, np.interp(y, YB, DB), np.interp(y, YB, UB)) + g)], -1)


FORME = {                                                                      # largeur d'une plume le long d'elle-même
    'p': ([0, .12, .36, .60, .82, 1], [.42, .80, 1., .74, .52, 0]), 's': ([0, .14, .42, .70, .90, 1], [.50, .86, 1., .98, .66, 0]),
    'g': ([0, .30, .72, 1], [.62, 1., .84, 0]), 'm': ([0, .55, 1], [.66, 1., 0]), 'l': ([0, .55, 1], [.7, 1., 0]), 'q': ([0, .30, .66, .90, 1], [.55, .9, 1., .74, 0]),
    'd': ([0, .30, .68, 1], [.55, 1., .62, 0]), 'j': ([0, .40, .75, 1], [.6, 1., .55, 0]), 'c': ([0, .25, .55, .82, 1], [.8, 1., .8, .5, 0]), 'h': ([0, .4, .75, 1], [1., .8, .7, 0]), 'b': ([0, .35, .70, 1], [.8, 1., .8, 0])}


class Maille:
    def __init__(s):
        s.V, s.N, s.U, s.F, s.W, s.n = [], [], [], [], [], 0
        s.compte = {}

    def poids(s, n, **k):
        W = np.zeros((n, len(NOMS)), np.float32)
        for q, w in k.items():
            W[:, IX[q]] = w
        return W

    def ajoute(s, nom, V, U, F, W, dehors=None, N=None):
        if N is None:
            N = normales(V, F)
            if dehors is not None and ((N * (V - dehors)).sum(1) > 0).mean() < .5:
                F, N = F[:, ::-1], -N
        s.V.append(V); s.N.append(N); s.U.append(U); s.F.append(F + s.n); s.W.append(W)
        s.n += len(V)
        s.compte[nom] = s.compte.get(nom, 0) + len(F)

    def plume(s, nom, genre, B, D, N, L, l, W, plie=.10, tuile=.10, r=None, miroir=False, pointe=0.):
        """Une plume posée : base, direction, dessus, longueur, demi-largeur. Une arête au milieu, deux barbes qui tombent, une pointe."""
        t, w = (np.array(q, float) for q in FORME[genre[0]])
        D = unit(np.asarray(D, float))
        N = unit(np.asarray(N, float) - D * (np.asarray(N, float) @ D))
        S = np.cross(D, N)                                                     # le côté
        k = np.ones((2, len(t))) if r is None else 1 + r.normal(0, .07, (2, len(t)))
        ax = B + D * (L * t)[:, None] - N * (plie * L * t ** 2)[:, None] + S * (pointe * L * t ** 2)[:, None]
        g, d = ax - S * (l * w * k[0])[:, None] - N * (tuile * l * w)[:, None], ax + S * (l * w * k[1])[:, None] - N * (tuile * l * w)[:, None]
        n = len(t) - 1
        V = np.concatenate([np.stack([g[:n], ax[:n], d[:n]], 1).reshape(-1, 3), ax[n:]])
        z = Z[genre]
        u = np.stack([.5 - .5 * w[:n], np.full(n, .5), .5 + .5 * w[:n]], 1)
        u = 1 - u if miroir else u
        U = np.r_[dans(z, u.ravel(), 1 - np.repeat(t[:n], 3)), dans(z, np.array([.5]), np.array([0.]))]
        F = []
        for i in range(n - 1):
            a, b = 3 * i, 3 * i + 3
            F += [[a, a + 1, b + 1], [a, b + 1, b], [a + 1, a + 2, b + 2], [a + 1, b + 2, b + 1]]
        a = 3 * (n - 1)
        F = np.array(F + [[a, a + 1, 3 * n], [a + 1, a + 2, 3 * n]])
        fn = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]])
        if fn @ N < 0:
            F = F[:, ::-1]
        Nn = np.repeat(N[None] + D[None] * (2 * plie * np.r_[np.repeat(t[:n], 3), 1.])[:, None], 1, 0)
        c = np.r_[np.tile([-1., 0, 1.], n), 0][:, None] * S * .42                # les deux barbes ne prennent pas la même lumière
        Nn = Nn + c
        Nn /= np.linalg.norm(Nn, axis=1, keepdims=True)
        s.ajoute(nom, V, U, F, np.repeat(np.asarray(W, np.float32)[None], len(V), 0), N=Nn)


def tubes(C, R, m, cote=(1, 0, 0), aplati=1.):
    """Un tuyau le long d'une ligne, avec sa couture. aplati : épaisseur sur largeur."""
    C = np.asarray(C, float)
    d = np.gradient(C, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    a = np.asarray(cote, float)[None] - d * (d @ np.asarray(cote, float))[:, None]
    a /= np.linalg.norm(a, axis=1, keepdims=True)
    b = np.cross(d, a)
    t = np.linspace(0, TAU, m + 1)
    return C[:, None] + (a[:, None] * np.cos(t)[None, :, None] + b[:, None] * (np.sin(t) * aplati)[None, :, None]) * np.asarray(R)[:, None, None]


def batir():
    M = Maille()
    L0, T0 = poser(dict(tangage=0., cou=(COU_POSE,) * 6, tete=(0., 0., 0.), aile=aile(ouvre=1.)), bind=True)
    r = np.random.default_rng(21)
    O = T0[IX['body']]
    G = {}
    lisse = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
    tronc = lambda y: dict(chest=lisse(.03, -.07, y), body=1 - lisse(.03, -.07, y))
    # ---- corps
    n, m = 17, 14
    y = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, 9), [-.185, -.172, -.142, -.095, -.035, .035, .105, .170, .225])
    a = np.linspace(-.5 * math.pi, 1.5 * math.pi, m + 1)
    V = surf_corps(np.repeat(y, m + 1), np.tile(a, n))
    G['corps'] = V.reshape(n, m + 1, 3)
    vy = (y - y[0]) / np.ptp(y)
    M.ajoute('corps', V + O, dans(Z['corps'], np.tile(np.linspace(0, 1, m + 1), n), np.repeat(1 - vy, m + 1)), grille_f(n, m), M.poids(len(V), **tronc(V[:, 1])), dehors=np.repeat(np.c_[0 * y, y, 0 * y] + O, m + 1, 0))
    # ---- cou
    n, m = 21, 9
    d = np.array([0, -math.cos(math.radians(COU_POSE)), math.sin(math.radians(COU_POSE))])
    lg = COU_L.sum()
    t = np.linspace(0, 1, n)
    C = O + COU0 + d * (t * lg - .012 * (t == 0))[:, None]
    V = tubes(C, np.interp(t, *COU_R), m, aplati=1.06).reshape(-1, 3)

    def cou_w(q):
        """q : la place le long du cou, 0 à 1."""
        q = np.atleast_1d(q)
        s = np.interp(q * lg, np.r_[0, np.cumsum(COU_L)], np.arange(7))
        W = np.zeros((len(q), len(NOMS)), np.float32)
        for i, o in enumerate(['chest'] + [f'neck_{j}' for j in range(1, 7)] + ['head']):
            W[:, IX[o]] = np.clip(1 - np.abs(s - (i - .5)), 0, 1)
        return W / W.sum(1, keepdims=True)
    M.ajoute('cou', V, dans(Z['cou'], np.tile(np.linspace(0, 1, m + 1), n), np.repeat(t, m + 1)), grille_f(n, m), cou_w(np.repeat(t, m + 1)), dehors=np.repeat(C, m + 1, 0))
    # ---- tête : le crâne et le bec, en un seul élan, puis la mâchoire
    H = T0[IX['head']]
    m = 10
    a = np.linspace(-.5 * math.pi, 1.5 * math.pi, m + 1)
    #      y      largeur dessus dessous axe
    K = np.array([(.034, .004, .004, .004, -.006), (.028, .0125, .011, .012, -.005), (.014, .0168, .0150, .0165, -.002), (-.002, .0172, .0156, .0160, .0), (-.016, .0152, .0136, .0136, .0), (-.026, .0118, .0104, .0100, -.0016), (-.031, .0100, .0086, .0022, -.0030)])
    Vt = np.array([np.stack([np.cos(a) * w, np.full(m + 1, y_), z_ + np.sin(a) * np.where(np.sin(a) > 0, h_, b_)], 1) for y_, w, h_, b_, z_ in K]) * TETE
    G['tete'] = Vt
    kt = len(K)
    q = (K[0, 0] - K[:, 0]) / (K[0, 0] - K[-1, 0])
    V = Vt.reshape(-1, 3) + H
    M.ajoute('tete', V, dans(Z['tete'], np.tile(np.linspace(0, 1, m + 1), kt), np.repeat(1 - q, m + 1)), grille_f(kt, m), M.poids(len(V), head=1), dehors=np.repeat(Vt.mean(1), m + 1, 0) + H)
    for haut, os_ in ((True, 'head'), (False, 'jaw')):
        yb = np.array([-.024, -.034, -.052, -.080, -.115, -.150, -.178])
        w = np.interp(-yb, [.024, .034, .06, .10, .15, .178], [.0112, .0098, .0078, .0058, .0034, .0004])
        h = np.interp(-yb, [.024, .034, .06, .10, .15, .178], [.0096, .0086, .0070, .0050, .0030, .0004]) * (1 if haut else .74)
        z = np.interp(-yb, [.024, .06, .12, .178], [-.0040, -.0046, -.0066, -.0100])
        mb = 6
        ab = np.linspace(-.5 * math.pi, 1.5 * math.pi, mb + 1)
        s_ = np.sin(ab)
        Vb = np.array([np.stack([np.cos(ab) * w_, np.full(mb + 1, y_), z_ + np.where(s_ > 0, s_ * (h_ if haut else .0006), s_ * (.0006 if haut else h_))], 1) for y_, w_, h_, z_ in zip(yb, w, h, z)]) * TETE
        V = Vb.reshape(-1, 3) + H
        v = np.repeat((yb[0] - yb) / (yb[0] - yb[-1]), mb + 1)
        M.ajoute('bec', V, dans(Z['bec'], np.tile(np.linspace(0, 1, mb + 1), len(yb)), (1 - v) * .5 + (.5 if haut else 0)), grille_f(len(yb), mb), M.poids(len(V), **{os_: 1}), dehors=np.repeat(Vb.mean(1), mb + 1, 0) + H)
    for sg in (1, -1):                                                         # l'œil : une petite lentille pâle sous l'arcade
        e = np.array([sg * .0146, -.0135, .0052]) * TETE
        ax = unit(np.array([sg * .92, -.30, .24]))
        u1 = unit(np.cross(ax, [0, 0, 1.]))
        u2 = np.cross(ax, u1)
        t_ = np.linspace(0, TAU, 9)
        V = np.concatenate([[e + ax * .0034], *[e + ax * z_ + (np.cos(t_)[:, None] * u1 + np.sin(t_)[:, None] * u2) * q_ for q_, z_ in ((.0034, .0026), (.0060, -.0004))]]) + H
        U = np.r_[[[.5, .5]], np.c_[.5 + .28 * np.cos(t_), .5 + .28 * np.sin(t_)], np.c_[.5 + .5 * np.cos(t_), .5 + .5 * np.sin(t_)]]
        F = np.array([[0, 1 + i, 2 + i] for i in range(8)] + [[1 + i, 10 + i, 11 + i] for i in range(8)] + [[1 + i, 11 + i, 2 + i] for i in range(8)])
        M.ajoute('oeil', V, dans(Z['oeil'], U[:, 0], U[:, 1]), F, M.poids(len(V), head=1), dehors=e + H - ax * .01)
    # ---- pattes
    for c in 'LR':
        _, _, h_, g_, Fo = poser.f0[c]
        q = np.array([0, .12, .24, .38, .46, .50, .54, .64, .95, 1])
        Cj = np.where(q[:, None] < .5, h_ + (g_ - h_) * (q * 2)[:, None], g_ + (Fo - g_) * (q * 2 - 1)[:, None])
        R_ = np.interp(q, [0, .10, .22, .36, .46, .50, .54, .64, .95, 1], [.031, .027, .019, .0112, .0106, .0142, .0110, .0088, .0088, .0104])
        V = tubes(Cj, R_, 6).reshape(-1, 3)
        qq = np.repeat(q, 7)
        k = lisse(.46, .54, qq)
        M.ajoute('patte', V, dans(Z['patte'], np.tile(np.linspace(0, 1, 7), len(q)), 1 - qq), grille_f(len(q), 6), M.poids(len(V), **{f'thigh_{c}': 1 - k, f'shin_{c}': k}), dehors=np.repeat(Cj, 7, 0))
        for an, lo in ((-36, .088), (0, .104), (38, .088), (180, .062)):
            di = Rz(an * COTE[c]) @ np.array([0, -1., 0])
            w_ = np.array([0, .30, .62, .90, 1.])
            Cd = Fo + di * (w_ * lo)[:, None] + np.array([0, 0, 1.]) * (np.array([.001, .004, .002, -.003, -.007]))[:, None]
            V = tubes(Cd, [.0088, .0066, .0056, .0040, .0004], 4, cote=np.cross(di, [0, 0, 1.])).reshape(-1, 3)
            k = np.repeat(lisse(.05, .35, w_), 5) * (an != 180)
            M.ajoute('patte', V, dans(Z['doigt'], np.tile(np.linspace(0, 1, 5), 5), 1 - np.repeat(w_, 5)), grille_f(5, 4), M.poids(len(V), **{f'foot_{c}': 1 - k, f'toes_{c}': k}), dehors=np.repeat(Cd, 5, 0))
        for j in range(7):                                                     # la culotte
            an, q_ = j / 7 * TAU + .3, .02 + .10 * (j % 3)
            ou = np.array([math.cos(an), math.sin(an), 0])
            M.plume('culotte', 'j1', h_ + (g_ - h_) * q_ + ou * (.027 - .05 * q_), unit(g_ - h_) + ou * .10, ou, .115 - .12 * q_, .017, M.poids(1, **{f'thigh_{c}': 1})[0], r=r, plie=.16)
    # ---- ailes
    manque = {'L': {'p': (3,), 's': (6,)}, 'R': {'p': (6,), 's': (2, 10)}}        # il en a perdu quelques-unes
    for c in 'LR':
        sg = COTE[c]
        S, E_, P = (T0[IX[f'{o}_{c}']] for o in ('arm', 'forearm', 'hand'))
        B = T0[IX[f'plume_3_{c}']]
        J = np.array([S, E_, P, B])
        ang = np.array(EVENTAIL_O)

        def sur(q):
            """q de 0 (épaule) à 3 (bout de la main) : place, direction et os d'une plume."""
            i = min(2, int(q))
            f = q - i
            W = np.zeros(len(NOMS), np.float32)
            W[IX[f'plume_{i}_{c}']], W[IX[f'plume_{i + 1}_{c}']] = 1 - f, f
            an = math.radians(np.interp(q, range(4), ang))
            return J[i] * (1 - f) + J[i + 1] * f, np.array([sg * math.cos(an), math.sin(an), 0]), W
        haut = np.array([0, 0, 1.])
        # rémiges : la main, l'avant-bras, le bras. La plume du dehors passe sous sa voisine.
        for genre, qs, longs, larg in (('p', np.linspace(3.0, 2.06, 10), [.392, .445, .472, .477, .466, .445, .419, .392, .366, .345], .038), ('s', np.linspace(1.98, 1.04, 14), None, .038), ('t', np.linspace(.94, .30, 6), None, .040)):
            for i, q in enumerate(qs):
                if i in manque[c].get(genre, ()):
                    continue
                b, di, W = sur(float(q))
                lo = longs[i] if longs else (.316 - .005 * i if genre == 's' else .250 + .012 * i)
                g_ = {'p': 'p', 's': 's', 't': 's'}[genre] + str(1 + int(r.integers(3)))
                b = b + haut * (-.007 + .0022 * (i % 2)) - di * .012
                M.plume('rémiges', g_, b, di + haut * (-.02), haut + np.array([-sg * .05, 0, 0]), lo * r.uniform(.93, 1.03), larg * r.uniform(.92, 1.06), W, plie=.05, tuile=.10, r=r, miroir=sg < 0, pointe=.05 * sg * (1 if genre == 'p' else 0))
        # couvertures, du bord de fuite vers le bord d'attaque : chaque rang couvre le pied du précédent
        for genre, qs, lo0, lo1, larg, z, av in (('g', np.linspace(2.86, .22, 24), .142, .162, .031, .007, .012), ('m', np.linspace(2.70, .14, 22), .094, .110, .030, .013, .022), ('l', np.linspace(2.55, .06, 20), .072, .090, .031, .020, .054)):
            for i, q in enumerate(qs):
                b, di, W = sur(float(q))
                if genre in 'ml':                                              # la peau tendue de l'épaule au poignet : elle couvre le creux du coude
                    f = min(q / 2, 1)
                    b2 = J[0] * (1 - f) + J[2] * f
                    k = .75 if genre == 'l' else .35
                    if q < 2:
                        b = b * (1 - k) + b2 * k
                        W2 = np.zeros_like(W)
                        W2[IX[f'plume_0_{c}']], W2[IX[f'plume_2_{c}']] = 1 - f, f
                        W = W * (1 - k) + W2 * k
                lo = lo1 + (lo0 - lo1) * (q / 3)
                b = b + haut * (z + .0016 * (i % 2)) - np.array([0, 1., 0]) * av * (1 if q < 2 else .55)
                M.plume('couvertures', 'b1' if genre == 'l' and 1.66 < q < 2.5 else genre + str(1 + int(r.integers(2))), b, di + haut * (-.055), haut + np.array([0, -.10, 0]), lo * r.uniform(.94, 1.08), larg * r.uniform(.94, 1.1), W, plie=.10, tuile=.16, r=r, miroir=r.random() < .5)
        # le bras lui-même, arrondi, qui fait le bord d'attaque
        t_ = np.array([0, .33, .66, 1, 1.33, 1.66, 2, 2.5, 3.])
        i = np.minimum(2, t_.astype(int))
        Cj = J[i] * (1 - (t_ - i))[:, None] + J[i + 1] * (t_ - i)[:, None]
        droit = J[0] * (1 - np.clip(t_ / 2, 0, 1))[:, None] + J[2] * np.clip(t_ / 2, 0, 1)[:, None]
        k = np.where(t_ < 2, .55, 0)[:, None]
        W = np.zeros((9, len(NOMS)), np.float32)
        for j, q in enumerate(t_):
            for o, w in ((f'arm_{c}', np.clip(1.5 - q - .0, 0, 1) if q < 1.5 else 0), (f'forearm_{c}', np.clip(1 - abs(q - 1.5), 0, 1)), (f'hand_{c}', np.clip(q - 1.5, 0, 1))):
                W[j, IX[o]] = w
        W /= W.sum(1, keepdims=True)
        for j, q in enumerate(t_):
            if q < 2:
                W[j] *= 1 - k[j, 0]
                W[j, IX[f'plume_0_{c}']] += k[j, 0] * (1 - q / 2)
                W[j, IX[f'plume_2_{c}']] += k[j, 0] * q / 2
        Cj = Cj * (1 - k) + droit * k + [0, -.012, -.004]
        V = tubes(Cj, [.026, .023, .020, .018, .017, .016, .013, .009, .002], 5, cote=(0, 1, 0), aplati=.72).reshape(-1, 3)
        M.ajoute('bras', V, dans(Z['l1'], np.tile([.15, .35, .5, .65, .85, .15], 9), np.tile([.3, .4, .5, .6, .7, .3], 9)), grille_f(9, 5), np.repeat(W, 6, 0), dehors=np.repeat(Cj, 6, 0))
    # ---- queue
    for i, a_ in enumerate(np.linspace(-1, 1, 9)):
        o = abs(a_)
        M.plume('queue', 'q1', O + np.array([a_ * .022, .178, .012 - .006 * o]), np.array([a_ * .26, 1., -.05]), np.array([a_ * .25, 0, 1.]), .165 - .018 * o, .022, M.poids(1, tail=1)[0], plie=.04, r=r)
    # ---- le dos : de longues plumes grises qui tombent sur les ailes pliées, puis de plus courtes vers le cou
    for y_, m_, lo, la, ge in ((.115, 7, .160, .021, 'd1'), (.070, 8, .170, .024, 'd2'), (.020, 9, .175, .026, 'd1'), (-.030, 9, .165, .026, 'd3'), (-.080, 9, .140, .026, 'd2'), (-.125, 8, .110, .024, 'd3'), (-.155, 6, .085, .022, 'd2')):
        for j in range(m_):
            a_ = math.radians(90 + (150 if y_ < .05 else 118) * ((j + .5) / m_ - .5) + r.normal(0, 3))
            p = surf_corps(np.array([y_ + r.normal(0, .006)]), np.array([a_]), .002)[0]
            nn = unit(np.array([math.cos(a_), -.1, math.sin(a_)]))
            M.plume('dos', ge, p + O, np.array([.16 * math.cos(a_), 1., -.10]) + nn * .06, nn, lo * r.uniform(.85, 1.12), la, M.poids(1, **{k: float(v) for k, v in tronc(y_).items()})[0], plie=.12, tuile=.18, r=r)
    # ---- le jabot : des plumes longues et défaites sous le cou, et le tour de l'épaule
    for t_, m_, lo in ((.03, 7, .110), (.10, 7, .105), (.18, 6, .095), (.27, 5, .085)):
        for j in range(m_):
            a_ = TAU * (j + .5 * (int(t_ * 100) % 2)) / m_
            ou = np.array([math.cos(a_), 0, 0]) + np.array([0, -math.sin(math.radians(COU_POSE)), -math.cos(math.radians(COU_POSE))]) * math.sin(a_)
            if math.sin(a_) < -.25:                                            # derrière, c'est le manteau gris qui couvre l'épaule
                continue
            p = O + COU0 + d * (t_ * lg) + ou * (float(np.interp(t_, *COU_R)) - .002)
            M.plume('jabot', 'j1', p, -d + ou * .22 + [0, 0, -.12], ou, lo * r.uniform(.85, 1.2), .016, cou_w(t_)[0], plie=.14, r=r)
    # ---- l'aigrette
    for x, lo, z_, dx in ((.0045, .165, .0125, .05), (-.0045, .185, .0125, -.05), (0, .125, .0145, 0), (.008, .090, .009, .10), (-.008, .098, .009, -.10)):
        M.plume('aigrette', 'c1', H + np.array([x, .006, z_]) * TETE, np.array([dx, 1., -.30]), np.array([0, .4, 1.]), lo * TETE, .0068 * TETE, M.poids(1, crest=1)[0], plie=.22, tuile=.3)
    # ---- les herbes du lac, encore accrochées
    for j, (y_, lo) in enumerate(((-.120, .085), (-.090, .125), (-.066, .070), (.040, .095))):
        a_ = math.radians(-90 + (30 if j % 2 else -26) + r.normal(0, 8))
        p = surf_corps(np.array([y_]), np.array([a_]), -.004)[0]
        M.plume('herbes', 'h1', p + O, np.array([r.normal(0, .12), r.normal(.05, .1), -1.]), np.array([math.cos(j * 2.4), math.sin(j * 2.4), 0]), lo, .0062, M.poids(1, **{k: float(v) for k, v in tronc(y_).items()})[0], plie=.42)
    A = {k: np.concatenate(getattr(M, k)) for k in 'VNUFW'}
    A['W'] /= A['W'].sum(1, keepdims=True)
    return A, G, M.compte, (L0, T0)


# ------------------------------------------------------------------ peinture (linéaire)
def bruit(r, h, w, s):
    b = gaussian_filter(r.normal(0, 1, (h, w)), s, mode='wrap')
    return b / b.std()


def une_plume(h, w, r, pied, corps, bord, pointe=None, tige=1.5, use=.4, fentes=5):
    """Une plume dessinée : la tige, les barbes en biais, quelques fentes, un bord plus clair, l'ombre de celle d'avant au pied. v = 0 en haut : la pointe en bas."""
    v, u = np.mgrid[0:1:h * 1j, -1:1:w * 1j]
    a = np.abs(u)
    q = v - .34 * a * (w / h) * 1.6                                             # le long d'une barbe
    n1 = gaussian_filter(r.normal(0, 1, (2, h * 2)), (0, 1.1))
    n1 /= n1.std()
    n2 = gaussian_filter(r.normal(0, 1, (2, h * 2)), (0, 6))
    n2 /= n2.std()
    k = np.clip(((q + .5) * h).astype(int), 0, h * 2 - 1)
    c_ = (u > 0).astype(int)
    barbe = .13 * n1[c_, k] + .10 * n2[c_, k]
    m = np.clip(v * 1.15, 0, 1)[..., None]
    c = np.asarray(pied) * (1 - m) + np.asarray(corps) * m
    if pointe is not None:
        e = np.clip((v - .74) / .22, 0, 1)[..., None]
        c = c * (1 - e) + np.asarray(pointe) * e
    c = c * (1 + barbe)[..., None]
    e = (np.clip((a - .62) / .34, 0, 1) ** 2 * (.7 + .3 * np.clip(n2[c_, k], -1, 1)))[..., None]
    c = c * (1 - e * .8) + np.asarray(bord) * e * .8
    for _ in range(fentes):                                                    # une fente : la barbe est ouverte, on voit l'ombre
        q0, s0 = r.uniform(.25, .95), r.integers(2)
        f = np.exp(-((q - q0) / .006) ** 2) * (c_ == s0) * np.clip((a - .25) / .3, 0, 1)
        c = c * (1 - .7 * f)[..., None]
    c = c * (1 - use * .35 * np.clip(bruit(r, h, w, (h / 14, w / 5)), 0, 2))[..., None]
    t = np.exp(-(a / .055) ** 2)
    c = c * (1 - .30 * np.exp(-((a - .11) / .06) ** 2))[..., None]
    c = c * (1 - t[..., None]) + np.minimum(c * tige + .012, 1) * t[..., None]
    return c * (.52 + .48 * np.clip(v / .22, 0, 1))[..., None]


def etale(A, h, w):
    y, x = np.linspace(0, len(A) - 1, h), np.linspace(0, A.shape[1] - 1, w)
    Y, X = np.meshgrid(y, x, indexing='ij')
    return np.stack([map_coordinates(A[..., i], [Y, X], order=1) for i in range(3)], -1)


# un héron cendré, en vraies couleurs ; dans le jeu, l'Effacé est rendu gris par la lumière, puis ses couleurs reviennent
TONS = dict(p=(.022, .026, .036), s=(.037, .044, .060), sb=(.090, .105, .130), g=(.128, .152, .185), gb=(.26, .295, .335), m=(.172, .202, .242), mb=(.33, .365, .405), l=(.222, .258, .300), lb=(.45, .485, .52), d=(.176, .207, .247), db=(.43, .465, .50),
            j=(.66, .65, .61), jb=(.80, .79, .75), q=(.128, .152, .185), qb=(.25, .285, .325), c=(.012, .014, .018), cb=(.035, .040, .050), h=(.085, .105, .045), b=(.016, .018, .024), dos=(.176, .207, .247), ventre=(.60, .59, .56), cou=(.60, .585, .55), raie=(.022, .024, .030), joue=(.78, .77, .73), bande=(.014, .016, .022),
            bec=(.60, .32, .060), becb=(.72, .45, .12), patte=(.24, .175, .085), oeil=(.80, .56, .06))
CLARTE = np.array([.30, .55, .15])                                             # la clarté que lit le jeu pour faire le gris


def vives(T):
    """La robe d'un grand héron bleu : manteau bleu ardoise, cou rosé, cuisses et pli de l'aile roux. Chaque teinte garde sa clarté : le gris de l'Effacé ne bouge pas, seul le retour des couleurs se voit."""
    pareil = lambda c, d: d * (c @ CLARTE) / (d @ CLARTE)
    for k in ('s', 'sb', 'g', 'gb', 'm', 'mb', 'l', 'lb', 'd', 'db', 'q', 'qb', 'dos'):
        c = T[k]
        f = .75 if k in ('lb', 'db', 'mb') else 1.
        T[k] = pareil(c, c * (1 + f * (np.array([.76, 1.0, 1.24]) - 1)))
    T['p'] = pareil(T['p'], np.array([.017, .025, .044]))
    T['roux'], T['rose'] = np.array([.36, .15, .065]), pareil(T['cou'], np.array([.72, .52, .43]))
    T['j'], T['jb'] = pareil(T['j'], np.array([.80, .57, .40])), pareil(T['jb'], np.array([.96, .76, .56]))
    T['ventre'] = pareil(T['ventre'], np.array([.68, .58, .46]))
    T['b'] = np.array([.044, .019, .012])
    T['bec'], T['becb'], T['patte'] = pareil(T['bec'], np.array([.86, .28, .02])), pareil(T['becb'], np.array([.95, .42, .04])), pareil(T['patte'], np.array([.36, .165, .055]))
    return T


def peindre(G, n=1024):
    T = vives({k: np.array(v) for k, v in TONS.items()})
    I = np.zeros((n, n, 3)) + T['dos']
    r = np.random.default_rng(6)

    def case(z):
        a, b, c, d = Z[z]
        return slice(int(round((1 - d) * n)), int(round((1 - b) * n))), slice(int(round(a * n)), int(round(c * n)))

    def pose(z, f):
        s = case(z)
        I[s] = np.clip(f(s[0].stop - s[0].start, s[1].stop - s[1].start), .003, 1)
    M_ = lambda a, b, k: a * (1 - k)[..., None] + b * k[..., None]
    L_ = HT.lisse
    for i in '123':
        pose('p' + i, lambda h, w: une_plume(h, w, r, T['sb'] * .8, T['p'] * 1.15, T['p'] * 2.1, fentes=8, tige=2.2))
        pose('s' + i, lambda h, w: une_plume(h, w, r, T['sb'] * 1.3, T['s'] * 1.15, T['sb'], fentes=6, tige=1.8))
        pose('d' + i, lambda h, w: une_plume(h, w, r, T['d'] * .8, T['d'], T['db'], T['db'], fentes=5, use=.5))
    for i in '12':
        pose('g' + i, lambda h, w: une_plume(h, w, r, T['g'] * .7, T['g'], T['gb'], fentes=3))
        pose('m' + i, lambda h, w: une_plume(h, w, r, T['m'] * .7, T['m'], T['mb'], fentes=2))
        pose('l' + i, lambda h, w: une_plume(h, w, r, T['l'] * .7, T['l'], T['lb'], fentes=2))
    pose('b1', lambda h, w: une_plume(h, w, r, T['b'], T['b'] * 1.6, T['roux'] * .8, T['roux'], fentes=2))
    pose('q1', lambda h, w: une_plume(h, w, r, T['q'] * .8, T['q'], T['qb'], fentes=4))
    pose('j1', lambda h, w: une_plume(h, w, r, T['j'] * .75, T['j'], T['jb'], fentes=8, tige=1.1))
    pose('c1', lambda h, w: une_plume(h, w, r, T['c'], T['c'], T['cb'], fentes=0, tige=1.6))
    pose('h1', lambda h, w: une_plume(h, w, r, T['h'] * .8, T['h'], T['h'] * .6, fentes=0, tige=1.2))

    def corps(h, w):
        pl, re_ = HT.plumage(h, w, h * .13, w * .045, 3)
        a = np.linspace(-.5 * math.pi, 1.5 * math.pi, w)[None]
        k = L_(-.35, .25, np.sin(a) + .08 * bruit(r, h, w, (9, 9)))
        c = M_(np.broadcast_to(T['ventre'], (h, w, 3)), np.broadcast_to(T['dos'], (h, w, 3)), k)
        c = c * (pl * (.72 + .28 * re_))[..., None]
        return c
    pose('corps', corps)

    def cou(h, w):
        t = np.linspace(1, 0, h)[:, None]
        a = np.linspace(0, TAU, w)[None]
        dv = np.sin(a)                                                         # 1 : devant, la gorge
        s = 1 if G['gorge'] > 0 else -1
        dv = dv * s
        pl, re_ = HT.plumage(h, w, h * .10, w * .10, 9)
        c = np.broadcast_to(T['cou'], (h, w, 3)) * (.86 + .22 * np.clip(dv, 0, 1))[..., None]
        c = M_(c, np.broadcast_to(T['rose'], (h, w, 3)), L_(.75, .15, dv) * (.85 + .15 * bruit(r, h, w, (8, 5)).clip(-1, 1)))      # la gorge reste blanche, les côtés sont rosés
        k = L_(.30, .02, t + .05 * bruit(r, h, w, (10, 5)))
        c = M_(c, np.broadcast_to(T['dos'], (h, w, 3)), k * L_(.5, -.4, dv))
        an = np.abs(np.arctan2(np.cos(a), dv))
        st = np.exp(-((an - .40) / .15) ** 2) * L_(.96, .88, t) * L_(.04, .16, t) * L_(-.5, .2, np.sin(t * 95 + 2 * np.sin(t * 19)) + .4 * bruit(r, h, w, (5, 3)))
        c = M_(c, np.broadcast_to(T['raie'], (h, w, 3)), .9 * st)
        c = M_(c, np.broadcast_to(T['raie'] * 1.6, (h, w, 3)), .55 * L_(-.80, -.97, dv) * L_(.1, .5, t) * .35)      # la nuque, plus sombre
        c = c * (pl * (.74 + .26 * re_))[..., None]
        return c
    pose('cou', cou)

    def tete(h, w):
        X = etale(G['tete'] / TETE, h, w)
        pl, re_ = HT.plumage(h, w, h * .16, w * .06, 5)
        y, z, x = X[..., 1], X[..., 2], np.abs(X[..., 0])
        c = np.broadcast_to(T['joue'], (h, w, 3)) * (pl * (.8 + .2 * re_))[..., None]
        b = L_(.0040, .0068, z + .0008 * bruit(r, h, w, 5)) * L_(-.022, -.012, y) * (1 - .92 * L_(.0050, .0028, x) * L_(.012, .002, y))      # deux bandes noires de l'œil à l'aigrette, le front reste clair
        c = M_(c, np.broadcast_to(T['bande'], (h, w, 3)), b)
        d = np.sqrt((y + .0135) ** 2 + (z - .0052) ** 2)
        c = M_(c, np.broadcast_to(T['bande'], (h, w, 3)), .9 * L_(.0090, .0060, d) * (x > .006))
        nu = L_(-.0195, -.0240, y)
        c = M_(c, np.broadcast_to(T['bec'] * .7, (h, w, 3)), nu * .8)
        return c * (1 - .35 * L_(-.002, -.014, z))[..., None]
    pose('tete', tete)

    def bec(h, w):
        v = np.linspace(0, 1, h)[:, None]
        q = np.where(v < .5, v * 2, v * 2 - 1)
        a = np.linspace(-.5 * math.pi, 1.5 * math.pi, w)[None]
        c = np.broadcast_to(T['bec'], (h, w, 3)) * (1 + .16 * bruit(r, h, w, (12, 2)))[..., None]
        c = M_(c, np.broadcast_to(T['becb'], (h, w, 3)), np.clip(.7 * np.abs(np.cos(a)) + 0 * v, 0, 1))
        c = M_(c, np.broadcast_to(T['bec'] * .30, (h, w, 3)), .85 * (v < .5) * L_(.55, .95, np.sin(a)) * L_(.95, .4, q))          # l'arête du dessus, sombre
        return c * (1 - .5 * L_(.10, .0, q))[..., None]
    pose('bec', bec)
    for z, rg in (('patte', 34), ('doigt', 16)):
        def ec(h, w, rg=rg):
            v = np.linspace(0, rg, h)[:, None]
            e = np.clip(np.minimum(v % 1, 1 - v % 1) * 7, 0, 1) ** .6
            return np.broadcast_to(T['patte'], (h, w, 3)) * ((.45 + .7 * e) * (1 + .14 * bruit(r, h, w, 2)))[..., None]
        pose(z, ec)
    s = case('patte')
    h = s[0].stop - s[0].start
    k = L_(.24, .16, np.linspace(0, 1, h))[:, None]                             # la cuisse est emplumée
    I[s] = I[s] * (1 - k[..., None]) + T['ventre'] * .8 * k[..., None]

    def oeil(h, w):
        y, x = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
        d = np.hypot(x, y)
        c = np.broadcast_to(T['oeil'], (h, w, 3)) * (1 - .3 * L_(.35, .6, d))[..., None]
        return M_(M_(c, np.zeros((h, w, 3)) + .004, L_(.24, .17, d)), np.zeros((h, w, 3)) + .012, L_(.58, .70, d))
    pose('oeil', oeil)
    return I


# ------------------------------------------------------------------ gestes
import heron_gestes as HG  # noqa: E402

POINTE = np.array([0, -.178, -.0100]) * TETE


def viser(p, y, z):
    """Le cou, au plus près de sa posture, qui amène la pointe du bec à (y, z), en mètres."""
    c = np.array(p['cou'], float)
    for _ in range(60):
        R, T = poser({**p, 'cou': tuple(c)})
        t = (T[IX['head']] + R[IX['head']] @ POINTE) * ECHELLE[0]
        e = np.array([y - t[1], z - t[2]]) / ECHELLE[0]
        if np.abs(e).max() < 1e-5:
            break
        a = np.radians(c)
        J = np.stack([np.sin(a) * COU_L, np.cos(a) * COU_L])                    # dy, dz pour chaque angle
        c = c + np.degrees(J.T @ np.linalg.solve(J @ J.T + 1e-6 * np.eye(2), e)) * .7
    return tuple(c)


ECHELLE = [1.]
HG.VISER[0] = viser
GESTES = {}


def etats(nom):
    f, duree, boucle = GESTES[nom]
    n = int(round(duree * IPS))
    E = [poser(f((i / n) % 1 if boucle else i / n)) for i in range(n + 1)]
    return np.stack([e[0] for e in E]), np.stack([e[1] for e in E])


def prepare():
    """Le corps dessiné, l'échelle et les gestes."""
    A, G, compte, (L0, T0) = batir()
    haut = poser(HG.attente(0))[1][IX['head']][2] + .021 * TETE
    ECHELLE[0] = HAUT / haut
    GESTES.update(HG.gestes())
    return A, G, compte, L0, T0, ECHELLE[0]


def main(sortie=None):
    from glb import Glb
    from PIL import Image
    A, G, compte, L0, T0, e = prepare()
    sortie = sortie or os.path.join(ICI, '..', '..', 'grand-jeu', 'village-habitants')
    os.makedirs(sortie, exist_ok=True)
    G['gorge'] = GORGE
    srgb = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.clip(x, 1e-9, 1) ** (1 / 2.4) - .055)
    if '--sans-image' not in sys.argv:
        Image.fromarray((np.clip(srgb(peindre(G)), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(sortie, 'heron.png'), optimize=True)
    W = A['W']
    J = np.argsort(-W, 1)[:, :4]
    Wq = np.take_along_axis(W, J, 1)
    Wq /= Wq.sum(1, keepdims=True)
    g = Glb('TITAN, atelier de finition')
    g.squelette(NOMS, PARENTS, L0, T0 * e)
    g.maillage('heron', A['V'] * e, A['N'], np.c_[A['U'][:, 0], 1 - A['U'][:, 1]], A['F'], J, Wq, g.matiere('heron', (1., 1., 1.), double=True))
    for k in GESTES:
        L, T_ = etats(k)
        g.geste(k, L, T_ * e, ips=IPS)
    print(compte)
    print('échelle', round(e, 3), '·', len(A['F']), 'triangles ·', len(NOMS), 'os ·', len(GESTES), 'gestes ·', g.ecrire(os.path.join(sortie, 'heron.glb')), 'octets')
    return e


GORGE = -1
if __name__ == '__main__':
    main(next((a for a in sys.argv[1:] if not a.startswith('--')), None))
