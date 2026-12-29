"""Isaure, son corps et ses habits : le squelette, la peau et les étoffes simulées du personnage de dos (tools/personnage-3d), à son âge et à son visage.

Elle est cousue deux fois, une main sur le genou puis la main levée : entre les deux, chaque pli passe d'une forme à l'autre. Voir isaure.py.
usage : isaure_corps.py visage | corps [0|1] [spp]      planches de contrôle, dans $ATLAS_TRAVAIL
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import numpy as np
import bpy
from scipy.ndimage import median_filter
import bmesh
from mathutils import Vector
from scipy.spatial import cKDTree
import corps as C
from corps import X, Y, Z, rot, unit
import atelier as A
from atelier import bruit, fige, lie, maille, melange, nodes, rampe, relief, subdiv, tube
import tenues as T
import corps_passeur as P

BRUN = (.019, .0100, .0058)                                                     # ses cheveux

# un visage à elle : pommettes hautes, nez droit un peu fort, mâchoire nette, l'œil gauche un rien plus fermé
TRAITS = [('head/head-oval', .55), ('head/head-fat-decr', .35), ('chin/chin-jaw-drop-decr', .3), ('cheek/l-cheek-bones-incr', .55), ('cheek/r-cheek-bones-incr', .5),
          ('nose/nose-hump-incr', .22), ('nose/nose-scale-horiz-decr', .25), ('nose/nose-point-up', .12), ('mouth/mouth-scale-horiz-incr', .10),
          ('eyes/l-eye-scale-incr', .28), ('eyes/r-eye-scale-incr', .28), ('eyes/l-eye-height2-incr', .12), ('eyes/r-eye-height2-incr', .22), ('eyes/l-eye-bag-incr', .42), ('eyes/r-eye-bag-incr', .36),
          ('neck/neck-scale-horiz-decr', .25)]
U = 'expression/units/caucasian/'
ACCUEIL = [(U + 'mouth-corner-puller', .26), (U + 'eyebrows-left-inner-up', .08), (U + 'eyebrows-right-inner-up', .04), (U + 'eyebrows-right-extern-up', .15), (U + 'eye-left-slit', .0), (U + 'eye-right-slit', .0)]


def existe(cibles):
    return [(k, w) for k, w in cibles if os.path.exists(f'{C.MH}targets/{k}.target.gz')]


def charger(encore=()):
    ab = [k for k, _ in TRAITS + ACCUEIL if not os.path.exists(f'{C.MH}targets/{k}.target.gz')]
    if ab:
        print('cibles absentes', ab)
    return C.charger(sexe='female', muscle=.55, poids=.36, vieux=.24, taille=.52, origines={'caucasian': .70, 'african': .30}, plus=existe(TRAITS + ACCUEIL + list(encore)))


# ------------------------------------------------------------------ peau
def masque(N, L, nom):
    """Un masque de MPFB2 (CC0) lu sur les coordonnées du corps : lèvres, oreilles, paupières, ongles."""
    t = N.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(f'{C.MH}textures/mpfb_{nom}.jpg', check_existing=True)
    t.image.colorspace_settings.name = 'Non-Color'
    uv = N.new('ShaderNodeUVMap')
    L.new(uv.outputs[0], t.inputs[0])
    return t.outputs[0]


def peau(ton=(.36, .185, .115), levres=.62, luisant=.14, paume=None):
    """Peau hâlée : le sang aux joues, au nez, aux oreilles et aux doigts ; les pores ; des taches de soleil ; le gras sur le front et le nez."""
    m, N, L, b = nodes('peau')
    tc = N.new('ShaderNodeTexCoord')
    t = np.array(ton)
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 11, 5), .36, .68, 0, .50), ton, tuple(t * (1.10, .90, .84)))
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 60, 4), .54, .74, 0, .30), c, tuple(t * (.82, .74, .68)))
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'sang'
    c = melange(N, L, rampe(N, L, at.outputs['Fac'], 0, 1, 0, .60), c, tuple(t * (1.08, .60, .56)))
    v = N.new('ShaderNodeTexVoronoi')                                         # taches de soleil
    v.inputs['Scale'].default_value = 210
    L.new(tc.outputs['Object'], v.inputs['Vector'])
    k = N.new('ShaderNodeMath')
    k.operation = 'MULTIPLY'
    L.new(rampe(N, L, v.outputs['Distance'], .12, .26, .50, 0), k.inputs[0])
    a2 = N.new('ShaderNodeAttribute')
    a2.attribute_name = 'soleil'
    L.new(a2.outputs['Fac'], k.inputs[1])
    c = melange(N, L, k.outputs[0], c, tuple(t * (.60, .46, .40)))
    a3 = N.new('ShaderNodeAttribute')
    a3.attribute_name = 'creux'
    c = melange(N, L, rampe(N, L, a3.outputs['Fac'], 0, 1, 0, .55), c, tuple(t * (.60, .46, .44)))
    a4 = N.new('ShaderNodeAttribute')
    a4.attribute_name = 'cuir'
    c = melange(N, L, rampe(N, L, a4.outputs['Fac'], .25, .95, 0, .92), c, BRUN)
    if paume:                                                                  # la paume et le dessous des doigts d'une peau foncée sont plus clairs
        a5 = N.new('ShaderNodeAttribute')
        a5.attribute_name = 'paume'
        c = melange(N, L, rampe(N, L, a5.outputs['Fac'], .15, .75, 0, 1), c, paume)
    lev = masque(N, L, 'lips')
    c = melange(N, L, rampe(N, L, lev, .1, .9, 0, levres), c, tuple(t * (.84, .46, .44)))
    c = melange(N, L, rampe(N, L, masque(N, L, 'ears'), .1, .9, 0, .35), c, tuple(t * (1.05, .58, .52)))
    c = melange(N, L, rampe(N, L, masque(N, L, 'fingernails'), .2, .8, 0, .55), c, tuple(np.minimum(1, t * (1.35, 1.25, 1.2))))
    L.new(c, b.inputs['Base Color'])
    b.inputs['Subsurface Weight'].default_value, b.inputs['Subsurface Scale'].default_value = .22, 1
    b.inputs['Subsurface Radius'].default_value = (.0095, .0036, .0018)
    r = rampe(N, L, bruit(N, L, tc, 30, 4), .35, .7, .46, .58)
    q = N.new('ShaderNodeMath')
    q.operation, q.use_clamp = 'SUBTRACT', True
    L.new(r, q.inputs[0])
    L.new(rampe(N, L, lev, .1, .9, 0, luisant), q.inputs[1])
    L.new(q.outputs[0], b.inputs['Roughness'])
    b.inputs['Specular IOR Level'].default_value = .42
    p = N.new('ShaderNodeTexVoronoi')
    p.inputs['Scale'].default_value = 900
    L.new(tc.outputs['Object'], p.inputs['Vector'])
    relief(N, L, b, p.outputs['Distance'], .30, .0005)
    relief(N, L, b, bruit(N, L, tc, 130, 5, .65), .28, .0012)
    w = N.new('ShaderNodeTexWave')                                            # les lèvres : de fines rides verticales
    w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value = 120, 3
    L.new(tc.outputs['Object'], w.inputs['Vector'])
    g = N.new('ShaderNodeMath')
    g.operation = 'MULTIPLY'
    L.new(w.outputs['Fac'], g.inputs[0])
    L.new(lev, g.inputs[1])
    relief(N, L, b, g.outputs[0], .12, .0004)
    return m


def teinter(s):
    """Où le sang affleure, où le soleil a marqué, où l'âge creuse : posé au repos, sur les points du corps."""
    c, V = s.c, s.c.V[np.array(s.corps['idx'])]
    e = {k: c.V[c.grp[f'helper-{k}-eye']] for k in 'lr'}
    o = {k: q.mean(0) for k, q in e.items()}
    yf = e['l'][:, 1].min()
    ze = o['l'][2]
    g = lambda p, r: np.exp(-(((V - p) / r) ** 2).sum(1))
    nez = np.array([0, yf - .030, ze - .044])
    sang = 1.0 * g(nez, (.017, .03, .014)) + .55 * g((0, yf - .01, ze - .118), (.02, .04, .012))
    soleil = .8 * g(nez + [0, 0, .010], (.020, .04, .018))
    creux, dedans = np.zeros(len(V)), np.zeros(len(V))
    for k, sg in (('l', 1), ('r', -1)):
        j = np.array([sg * .040, yf + .006, ze - .040])
        sang += .85 * g(j, (.021, .035, .019)) + .35 * g(o[k] + [0, -.01, .012], (.016, .03, .006))
        soleil += .8 * g(j + [0, 0, .006], (.026, .04, .020))
        creux += .75 * g(o[k] + [-sg * .006, -.012, -.0135], (.014, .02, .0045)) + .5 * g(o[k] + [0, -.012, .010], (.017, .02, .005))
        m = 'L' if sg > 0 else 'R'
        sang += .15 * g(c.tete[f'finger2-1.{m}'], (.05, .05, .04))             # la main a la même peau que le visage
        q, w = {d: c.tete[f'finger{d}-1.{m}'] for d in range(1, 6)}, c.tete[f'wrist.{m}']
        n = unit(np.cross(q[2] - w, q[5] - w))
        n = n * np.sign(n @ (c.bout[f'finger3-3.{m}'] - q[3]) + 1e-9)
        paume = np.clip(c.N[np.array(s.corps['idx'])] @ n * 2.5, 0, 1)
        dedans = np.maximum(dedans, paume * np.clip((.135 - np.linalg.norm(V - q[3], axis=1)) / .03, 0, 1) * ((V - w) @ unit(q[3] - w) > .012))
        vers = lambda d, k: q[d] + k * (w - q[d])
        for L_ in ((vers(5, .26), vers(4, .24), vers(3, .16), vers(3, .04)), (vers(2, .26), vers(3, .40), vers(4, .52), vers(5, .62)), (vers(2, .26), vers(2, .50) * .6 + vers(3, .50) * .4, vers(3, .78), vers(2, .95))):      # les lignes de la main
            for a, b in zip(L_, L_[1:]):
                t = np.clip((V - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
                d_ = V - a - t[:, None] * (b - a)
                creux += .9 * paume * np.exp(-((d_ - (d_ @ n)[:, None] * n) ** 2).sum(1) / .0022 ** 2) * (np.abs(d_ @ n) < .035)
        for d in range(2, 6):                                                 # et les plis des phalanges
            for j in (1, 2, 3):
                a, u = c.tete[f'finger{d}-{j}.{m}'], unit(c.bout[f'finger{d}-3.{m}'] - q[d])
                e = V - a
                creux += .7 * paume * np.exp(-((e @ u) / .0020) ** 2) * (np.linalg.norm(e, axis=1) < .016)
    me = s.corps.data
    tete_ = (V[:, 2] > ze - .05) & (np.abs(V[:, 0]) < .12)
    cuir = np.where(tete_, s.implante(V + [0, 0, .002], .004), 0)
    for n, a in (('sang', sang), ('soleil', soleil), ('creux', creux), ('cuir', cuir), ('paume', dedans)):
        me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', np.clip(a, 0, 1).astype(np.float32))


# ------------------------------------------------------------------ yeux
def yeux(s, vers, brun=(.070, .032, .013), blanc_=(.46, .40, .355)):
    """Deux globes : cornée bombée, iris brun strié, limbe sombre, blanc jamais blanc, une larme au bord de la paupière."""
    c = s.c
    R = []
    m, N, L, b = nodes('oeil')
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'teinte'
    L.new(at.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = .16, 1, .03
    b.inputs['Subsurface Weight'].default_value, b.inputs['Subsurface Radius'].default_value = .10, (.004, .002, .001)
    n1, n2 = 128, 90
    for k in 'lr':
        E = c.V[c.grp[f'helper-{k}-eye']]
        o = (E.max(0) + E.min(0)) / 2
        ray = np.ptp(E, axis=0).max() / 2 * .985
        d = unit(c.L['head'].T @ (np.asarray(vers) - c.point('head', o)))
        an = math.acos(np.clip(-d[1], -1, 1))
        f = min(1, math.radians(20) / max(an, 1e-6))
        d = unit(-Y * math.sin((1 - f) * an) + d * math.sin(f * an)) if an > 1e-3 else -Y
        a, q = np.meshgrid(np.linspace(0, 2 * math.pi, n1), np.linspace(0, 1, n2) ** 1.7 * math.pi)
        u = unit(np.cross(d, Z))
        v = np.cross(u, d)
        D = d * np.cos(q)[..., None] + (u * np.cos(a)[..., None] + v * np.sin(a)[..., None]) * np.sin(q)[..., None]
        V = o + D * ray * (1 + .055 * np.exp(-(q / .46) ** 4))[..., None]
        g = np.degrees(q)
        st = lambda x, y: np.clip((g - x) / (y - x), 0, 1)[..., None]
        rg = np.random.default_rng(4)
        strie = .5 + .5 * np.interp(a, np.linspace(0, 2 * math.pi, 90), np.convolve(np.r_[(z := rg.random(89)), z[0]], [.25, .5, .25], 'same'))
        iris = (np.array(brun) * (1.25 - .55 * np.clip((g - 12) / 14, 0, 1))[..., None] * (.55 + .8 * strie)[..., None])
        blanc = np.array(blanc_) * (1 - .22 * np.clip((g - 45) / 45, 0, 1))[..., None] * np.array([1, .96, .93])
        K = np.array([.002, .002, .002]) * (1 - st(10.5, 12.5)) + iris * st(10.5, 12.5)
        K = K * (1 - st(23, 26.5)) + np.array([.020, .012, .008]) * (st(23, 26.5) - st(27, 32)) + blanc * st(27, 32)
        F = [[i * n1 + j, i * n1 + j + 1, (i + 1) * n1 + j + 1, (i + 1) * n1 + j] for i in range(n2 - 1) for j in range(n1 - 1)]
        w = maille('oeil', V.reshape(-1, 3), F, m)
        w.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[K.reshape(-1, 3), np.ones(n1 * n2)].astype(np.float32).ravel())
        s.rigide(w, 'head')
        R.append(w)
    return R


def bord_paupiere(s, k):
    """Le bord libre de la paupière du haut, de l'angle interne à l'angle externe, lu sur le corps au repos."""
    c = s.c
    E = c.V[c.grp[f'helper-{k}-eye']]
    o = (E.max(0) + E.min(0)) / 2
    ray = np.ptp(E, axis=0).max() / 2
    B = c.grp['body']
    V = c.V[B]
    d = np.linalg.norm(V - o, axis=1)
    pr = (d < ray * 1.22) & (V[:, 1] < o[1])
    Q = V[pr]
    sg = 1 if o[0] > 0 else -1
    t = (Q[:, 0] - o[0]) * sg / ray
    L = []
    for u in np.linspace(-.92, .98, 15):                                      # le plus bas des points de la paupière du haut
        q = Q[(np.abs(t - u) < .17) & (Q[:, 2] > o[2] - .0015)]
        if len(q):
            L.append(q[q[:, 2].argmin()])
    L = np.array(L)
    for _ in range(3):
        L[1:-1] = (L[:-2] + 2 * L[1:-1] + L[2:]) / 4
    return L, o, sg


def cils(s, mat, n=170, long=.0066):
    C_ = []
    r = np.random.default_rng(9)
    for k in 'lr':
        L, o, sg = bord_paupiere(s, k)
        for u in r.random(n):
            i = u * (len(L) - 1)
            p = L[int(i)] * (1 - i % 1) + L[min(len(L) - 1, int(i) + 1)] * (i % 1)
            lg = long * (.45 + .75 * u) * r.uniform(.75, 1.15)
            d = unit([sg * (-.25 + .95 * u), -1.0, .10]) + r.normal(0, .07, 3)
            C_.append([p + [0, -.0006, 0] + d * lg * v + Z * lg * (.75 * v * v - .15 * v) for v in np.linspace(0, 1, 6)])
    return s.meches('cils', np.array(C_), mat, r0=.00011, r1=.00003)


def sourcils(s, mat, n=1150, gros=1., haut=.0170, arc=1.):
    """Poil par poil sur l'arcade : plus dense au milieu, une tête relevée, une queue fine. Jamais un arc dessiné."""
    V, Nn, B = s.c.V, s.c.N, s.c.grp['body']
    t = cKDTree(V[B][:, [0, 2]])
    r = np.random.default_rng(5)
    C_ = []
    for k, sg in (('l', 1), ('r', -1)):
        E = V[s.c.grp[f'helper-{k}-eye']]
        o = (E.max(0) + E.min(0)) / 2
        av = V[B][:, 1] < o[1] - .002
        t = cKDTree(V[B][av][:, [0, 2]])
        W, M = V[B][av], Nn[B][av]
        for _ in range(n):
            u = r.beta(1.5, 1.35)
            larg = .0036 * gros * (1 - .72 * u ** 1.5) * (.35 + .65 * min(1, u / .22))
            q = np.array([o[0] + sg * (-.0165 + .043 * u), o[2] + haut + arc * (.0030 if sg > 0 else .0036) * math.sin(min(1, u / .68) * math.pi / 2) - .0052 * max(0, (u - .62) / .38) ** 1.4 + np.clip(r.normal(0, .5), -1, 1) * larg])
            d, i = t.query(q, 5)
            w = 1 / (d + 3e-4) ** 2
            w /= w.sum()
            p = np.array([q[0], (W[i, 1] * w).sum(), q[1]])
            nn = unit((M[i] * w[:, None]).sum(0))
            dr = unit([sg * (.40 + .75 * u), 0, .95 - 1.55 * u + r.normal(0, .26)])
            dr = unit(dr - (dr @ nn) * nn)
            lg = .0052 * gros ** .5 * r.uniform(.45, 1.15) * (1 - .25 * u)
            C_.append([p + dr * lg * v + nn * (.0002 + .0008 * math.sin(v * 2.6)) for v in np.linspace(0, 1, 6)])
    return s.meches('sourcils', np.array(C_), mat, r0=.00007 * gros ** .5, r1=.00002)


# ------------------------------------------------------------------ cheveux
def racines(s, n, graine=1, recul=0.):
    c = s.c
    ze = c.V[c.grp['helper-l-eye']][:, 2].mean()
    F = np.array([f for f, g in zip(c.F, c.G) if g == 'body' and len(f) == 4 and c.V[f[0]][2] > ze - .045 and abs(c.V[f[0]][0]) < .11])
    T3 = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    a, b, d = (c.V[T3[:, i]] for i in range(3))
    ar = np.linalg.norm(np.cross(b - a, d - a), axis=1)
    r = np.random.default_rng(graine)
    i = r.choice(len(T3), n * 3, p=ar / ar.sum())
    w = r.dirichlet((1, 1, 1), n * 3)[:, :, None]
    Q, M = (c.V[T3[i]] * w).sum(1), (c.N[T3[i]] * w).sum(1)
    k = s.implante(Q, recul) > r.random(len(Q))
    return Q[k][:n], M[k][:n] / np.linalg.norm(M[k][:n], axis=1, keepdims=True), r


def cheveux(s, mat, n=52000, longueur=.17):
    """Mi-longs, raie un peu à gauche, retenus derrière l'oreille : des mèches qui se tiennent, et quelques-unes qui s'échappent."""
    c = s.c
    Q, M, r = racines(s, n, 1, .004)
    n = len(Q)
    top = c.V[c.grp['body'], 2].max()
    E = c.V[c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    cx, cy, cz = 0, yf + .092, ze + .018                                       # le centre du crâne
    raie = .012
    G, H = Q[(ig := r.choice(n, 420, replace=False))], M[ig]                   # mèches maîtresses
    _, pr = cKDTree(G).query(Q)
    m = 14
    def fil(P0, N0, rg, k, serre):
        """Du crâne vers l'arrière et le bas, en restant hors d'un ellipsoïde qui est la tête."""
        cote = np.sign(P0[:, 0] - raie)
        cote[cote == 0] = 1
        av = np.clip((cy - .02 - P0[:, 1]) / .07, 0, 1)
        d = np.c_[cote * (.9 + .5 * av), .55 + .35 * av, np.full(len(P0), .10)] + rg.normal(0, .05, (len(P0), 3))
        d -= (d * N0).sum(1, keepdims=True) * N0
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        L_ = longueur * rg.uniform(.80, 1.12, len(P0))[:, None]
        X_ = P0 + N0 * .0015
        out = [X_]
        v = d + N0 * .55
        ray = np.array([.0800, .1010, .1080]) + .0070 * serre
        for i in range(1, m):
            t = i / (m - 1)
            v = v * .80 + np.c_[cote * .06, np.full(len(P0), .10), np.full(len(P0), -.42)] * (.5 + t)
            v /= np.linalg.norm(v, axis=1, keepdims=True)
            X_ = X_ + v * L_ / (m - 1)
            q = (X_ - [cx, cy, cz]) / ray
            nq = np.linalg.norm(q, axis=1, keepdims=True)
            X_ = np.where(nq < 1, [cx, cy, cz] + q / np.maximum(nq, 1e-6) * ray, X_)
            # le cou : les cheveux passent derrière, ils ne traversent pas la gorge
            out.append(X_)
        return np.stack(out, 1)
    g0 = fil(G, H, np.random.default_rng(2), 0, 1.0)
    f0 = fil(Q, M, np.random.default_rng(3), 1, r.uniform(.3, 1.3, n)[:, None])
    t = np.linspace(0, 1, m)[None, :, None]
    ec = r.normal(0, 1, (n, 1, 3)) * .0024
    k = np.clip(t * 1.6, 0, .86)
    K = f0 * (1 - k) + (g0[pr] + (f0[:, :1] - g0[pr][:, :1]) * (1 - .75 * t) + ec) * k
    ph = r.uniform(0, 6.28, 420)[pr][:, None, None]                            # une onde légère, propre à chaque mèche
    K = K + np.array([1, .6, 0]) * np.sin(t * 7 + ph) * .0040 * t
    fou = r.random(n) < .09
    K[fou] += np.cumsum(r.normal(0, .0016, (fou.sum(), m, 3)), 1) + unit([0, -.4, .5]) * .004 * t[0]
    return s.meches('cheveux', K, mat, r0=.00007, r1=.00003)


def echappees(s, mat, n=150):
    """Deux mèches qui ont quitté la raie et tombent devant l'oreille : elles encadrent le visage sous la capuche."""
    c = s.c
    E = c.V[c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    r = np.random.default_rng(12)
    K = []
    for sg, lg, dec in ((1, 1.0, 0), (-1, .82, .004)):
        A_ = np.array([[.012, .012, .078], [.036, -.003, .064], [.057, -.002, .034], [.067, .006, -.008], [.067, .004, -.048], [.061, -.006, -.086], [.054, -.012, -.114]]) + [dec, 0, 0]
        t = np.linspace(0, 1, len(A_))
        from scipy.interpolate import CubicSpline
        S = CubicSpline(t, A_)
        for i in range(n * (2 if sg > 0 else 1)):
            u = np.linspace(0, lg * r.uniform(.78, 1), 16)
            q = S(u) * [sg, 1, 1] + [0, yf, ze]
            e = r.normal(0, 1, 3) * [.0046, .0036, .001] * (1 + .6 * np.sin(u * 5 + r.uniform(0, 1))[:, None]) * (1 - .55 * u[:, None])
            K.append(q + e + np.c_[np.sin(u * 9 + r.normal(0, .3)), np.cos(u * 8), 0 * u] * .0016)
    return s.meches('echappees', np.array(K), mat, r0=.00008, r1=.00002)


def tete(s, vers):
    s.teinte = lambda *a, **k: None
    noir = A.poil(BRUN, 'cheveux', .46)
    R = yeux(s, vers) + [cils(s, noir), sourcils(s, noir), cheveux(s, noir), echappees(s, noir)]
    for o in R:
        o['tete'] = True
    return R


# ------------------------------------------------------------------ geste
TRONC = .215
BRAISE = np.array([-.57, -.84, .10])                                       # la main ne passe pas dans la flamme


def souple(t, a, b):
    q = np.clip((t - a) / (b - a), 0, 1)
    return float(q * q * q * (q * (6 * q - 15) + 10))


def posture(c, leve=0., salue=0., onde=0., pique=0., souffle=0.):
    """Assise sur le tronc. leve : la tête quitte le feu ; salue : la main gauche monte ; onde : le balancement du salut ; pique : le bâton pousse la braise."""
    m = lambda a, b, q=leve: a + (b - a) * q
    ch = c.tete['foot.L'][2]
    p = {'origine': (0, .035, .490 - c.tete['upperleg01.L'][2]), 'bassin': rot(Y, 1.5) @ rot(X, m(4, -2)),
         'thorax': rot(Z, m(-7, 4)) @ rot(Y, m(3, 5 - 6 * salue)) @ rot(X, m(27, 13) + .7 * souffle),
         'tete': rot(Z, m(-22, 13)) @ rot(Y, m(3, 5) - 2.0 * onde * salue) @ rot(X, m(40, 5))}
    p['main_vers.R'] = np.array([-.330, -.325, .592]) + np.array([-.015, -.070, -.030]) * pique + np.array([.005, .015, .010]) * leve      # le bras descend à côté de la cuisse : le poignet reste droit
    p['coude.R'] = (-1, .35, .10)
    bout = BRAISE + np.array([.045, -.15, .015]) + np.array([-.03, -.06, .015]) * pique + np.array([0, .02, .03]) * leve
    d = unit(bout - p['main_vers.R'])
    n = np.array([1., -.20, 0])
    n = unit(n - (n @ d) * d)
    p['paume.R'] = (np.cross(n, d), n)
    p['doigts.R'], p['pouce.R'] = ((70, 40, 30), (44, 84, 50), (48, 86, 50), (51, 86, 50), (54, 84, 48)), -30      # les doigts font le tour du bâton, le pouce passe par-dessus
    c.prise = -.014 * p['paume.R'][0] + .004 * p['paume.R'][1]
    g0, g1 = np.array([.175, -.42, .605]), np.array([.375 + .045 * onde, -.30, 1.215 - .008 * abs(onde)])
    p['main_vers.L'] = g0 + (g1 - g0) * salue + np.array([.13, -.02, -.03]) * math.sin(math.pi * salue) * .8
    p['coude.L'] = (1, .35 - .15 * salue, -.35 - .55 * salue)
    a0 = C.repere(np.array([-.32, -.82, -.42]), np.array([-.10, .42, -.92]))    # à plat sur la cuisse, puis la paume vers nous
    a1 = C.repere(np.array([.10 + .24 * onde, -.05, 1.]), np.array([-.22, -1, -.05]))
    R = a0 @ C.part(a0.T @ a1, salue)
    p['paume.L'] = (R[:, 0], R[:, 1])
    f0, f1 = np.array(((14, 14, 8), (22, 26, 14), (24, 30, 16), (28, 32, 18), (30, 32, 18.))), np.array(((6, 8, 4), (4, 10, 6), (6, 12, 7), (9, 15, 8), (13, 18, 10.)))
    p['doigts.L'] = (f0 + (f1 - f0) * salue).tolist()
    p['ecart.L'], p['pouce.L'] = 1.5 + 4 * salue, -4 - 14 * salue
    for k, sg, q in (('R', -1, (-.185, -.455, ch + .004)), ('L', 1, (.205, -.340, ch + .004))):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = q, ((sg * (.30 if sg < 0 else .38), -1, 0), Z), (sg * (.16 if sg < 0 else .30), -1, .9)
    c.poser(p)
    return p, bout


def poignee(c, k='R'):
    """Où passe ce que la main serre : au creux des doigts repliés."""
    J = [np.mean([c.T[f'finger{d}-{q}.{k}'] for q in (1, 2, 3)] + [c.point(f'finger{d}-3.{k}', c.bout[f'finger{d}-3.{k}'])], 0) for d in (2, 3, 4, 5)]
    return np.mean(J, 0) + (getattr(c, 'prise', 0) if k == 'R' else 0)         # contre la paume


# ------------------------------------------------------------------ habits
def gilet(s, mat, fil):
    """Un gilet de drap épais, lacé devant : il s'arrête à la taille, ses bords sont gansés."""
    r = T.reperes(s.c)
    ep, ha, cou = r['ep'], r['ha'], r['cou']
    zt = r['taille'] - .030
    plans = [((0, cou[1], cou[2] - .012), (0, -.30, 1)), ((0, 0, zt), (0, 0, -1), lambda p: abs(p[0]) < ep[0] + .06)]
    for g in (1, -1):
        plans.append((np.array([g * (ep[0] - .018), ep[1], ep[2]]), np.array([g * 1., 0, .16]), lambda p, g=g: p[0] * g > .05))
    ouv = lambda z: .014 + .055 * np.clip((z - (ep[2] - .20)) / .26, 0, 1) ** 1.6    # l'encolure s'ouvre vers le haut
    yc = cou[1] - .01
    o = s.coupe('gilet', plans, lambda p, n: .017 + .004 * np.clip((ep[2] - .10 - p[2]) / .2, 0, 1), mat, sub=2,
                garde=lambda p: abs(p[0]) > ouv(p[2]) or p[1] > yc)
    s.repasse(o, 14)
    s.moule(o, .0045, 1)
    return o


def lacer(s, o, fil, laiton):
    """Le lacet croisé entre les deux bords, posé sur le gilet fini."""
    me = o.data
    E = {}
    for p in me.polygons:
        for e in p.edge_keys:
            E[e] = E.get(e, 0) + 1
    B = np.array(sorted({i for e, q in E.items() if q == 1 for i in e}))
    Q = np.array([v.co for v in me.vertices])
    N = np.array([v.normal for v in me.vertices])
    M = s.c.L['spine02']
    ctr = s.c.T['spine02']
    loc = (Q - ctr) @ M
    av = B[(loc[B, 1] < -.05) & (np.abs(loc[B, 0]) < .05)]
    z = loc[av, 2]
    lo, hi = z.min() + .115, z.min() + .250
    P2 = []
    for k, h in enumerate(np.linspace(lo, hi, 6)):
        L = []
        for g in (-1, 1):
            q = av[loc[av, 0] * g > 0]
            i = q[np.argmin(np.abs(loc[q, 2] - h))]
            p = Q[i] + M @ np.array([g * .009, 0, 0]) + N[i] * .0065
            L.append(p)
            n = unit(N[i])
            u = unit(np.cross(n, Z))
            tube('oeillet', [p + (u * math.cos(a) + np.cross(n, u) * math.sin(a)) * .0036 - n * .002 for a in np.linspace(0, 6.28, 10)[:-1]], .0011, laiton, cyc=True, res=2)
        P2.append(L)
    d = unit(M @ -Y) * .003
    for i in range(5):
        for g in (0, 1):
            a, b = P2[i][g], P2[i + 1][1 - g]
            tube('lacet', [a, (a * 2 + b) / 3 + d * (1.2 + .5 * g), (a + 2 * b) / 3 + d * (1.2 + .5 * g), b], .0015, fil, res=2)
    tube('lacet', [P2[0][0], (P2[0][0] + P2[0][1]) / 2 + d, P2[0][1]], .0015, fil, res=2)
    h = (P2[5][0] + P2[5][1]) / 2 + d * 1.5
    for g in (-1, 1):
        tube('lacet', [P2[5][0 if g < 0 else 1], h, h + M @ np.array([g * .020, -.004, .006]), h + M @ np.array([g * .030, -.003, -.010]), h + M @ np.array([g * .012, -.004, -.006]), h], .0014, fil, res=2)
        tube('lacet', [h, h + M @ np.array([g * .008, -.004, -.018]), h + M @ np.array([g * .013, -.003, -.045])], .0014, fil, res=2)


def sans_lambeaux(o, sol=.45):
    """Un morceau détaché par la coupe tombe au sol pendant la simulation, à côté du pied : il s'en va, avec son ourlet."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    vus, partis = set(), []
    for v in bm.verts:
        if v in vus:
            continue
        lot, pile = [], [v]
        vus.add(v)
        while pile:
            q = pile.pop()
            lot.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in vus:
                    vus.add(w)
                    pile.append(w)
        if max(q.co.z for q in lot) < sol or len(lot) < 12:
            partis += lot
    bmesh.ops.delete(bm, geom=partis, context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    for q in [q for q in bpy.data.objects if q.type == 'CURVE' and q.name.startswith(o.name.split('.')[0] + '-ourlet')]:
        if max(p.co[2] for sp in q.data.splines for p in (sp.points if len(sp.points) else sp.bezier_points)) < sol:
            bpy.data.objects.remove(q)
    if partis:
        print('lambeaux retirés', o.name, len(partis), flush=True)


def ceinture(s, cuir_, laiton, haut=.082, sur=None):
    """Une ceinture de cuir sur la taille, sa boucle, et le bout qui dépasse."""
    gi = P.arbre(sur or [s.gil])
    M, ctr = s.c.L['spine04'], s.c.T['spine04'] + s.c.L['spine04'] @ np.array([0, -.02, haut])
    r, nn = [], []
    for a in np.linspace(0, 2 * math.pi, 73)[:-1]:
        d = M @ np.array([math.sin(a), -math.cos(a), 0])
        q = [np.nan]
        for e in np.linspace(-.014, .014, 5):                                  # le gilet seul, sur la hauteur de la ceinture : jamais une manche
            g = gi.ray_cast(Vector(ctr + M @ np.array([0, 0, e]) + d * .40), Vector(-d), .36)
            if g[0]:
                q.append(.40 - g[3])
        r.append(np.nanmin(q) + .004 if len(q) > 1 else np.nan)
        nn.append(d)
    r, k = np.array(r), np.arange(72)
    v = np.isfinite(r)
    v &= np.abs(r - np.nanmedian(r)) < .09
    r = np.interp(k, k[v], r[v], period=72)                                    # devant, entre les deux bords du gilet, elle passe tout droit
    r = np.minimum(r, median_filter(r, 9, mode='wrap') + .006)
    for _ in range(14):
        r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2) * .5 + (np.roll(r, 1) + np.roll(r, -1)) / 4
    pts = ctr + np.array(nn) * (r + .0045)[:, None]
    print('ceinture', np.round(r[::6], 3), int(v.sum()), flush=True)
    q = np.r_[pts, pts[:2]]
    P.ruban('ceinture', q, np.r_[nn, nn[:2]], .034, cuir_, .0036)
    i = 2
    P.boucle(pts[i], nn[i], M @ Z, .034, .044, laiton, .0026)


COUPE = 'c2'                                                                  # à changer quand la coupe ou la posture change : la chute est recalculée


def simuler(s, cle, **k):
    """La chute du tissu prend plusieurs minutes : elle est gardée dans le dossier de travail, et relue tant que la coupe ne change pas."""
    from communs import travail
    f = travail(f'isa-chute-{COUPE}-{cle}.npz')
    T_ = [o for o, *_ in s.tissus]
    if os.path.exists(f):
        d = np.load(f)
        for o in T_:
            o.modifiers.remove(o.modifiers['tissu'])
        s.simule()
        for i, o in enumerate(T_):
            o.data.vertices.foreach_set('co', d[f'a{i}'].ravel())
            o.data.update()
        return
    s.simule(**k)
    np.savez_compressed(f, **{f'a{i}': np.array([v.co for v in o.data.vertices], np.float32) for i, o in enumerate(T_)})


def affiner(o, retire=()):
    """Deux fois plus de mailles, les mêmes sur les deux versions : les plis s'y dessinent."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in retire], context='VERTS')
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True, smooth=.5)
    bm.to_mesh(o.data)
    bm.free()


def plis_assis(s):
    """Coudes, poignets, genoux et bottes, plus l'aine : le tissu se casse où le corps assis plie."""
    vrai = P.froisser
    def moins(plis):                                                          # une grosse toile : des plis rares et larges, jamais une peau d'éléphant
        return [(a, b, h, pe, ou, prof * .85, large * 1.9, et * 1.15) for i, (a, b, h, pe, ou, prof, large, et) in enumerate(plis) if i % 2 == 0]
    P.froisser = lambda s, o, plis, finesse=1: vrai(s, o, moins(plis) if o is s.pan else plis, 0)             # mêmes mailles sur les deux versions
    s.repasse(s.pan, 5)
    P.plis_porte(s)
    L_, B_ = [], []
    for k, z in (('L', 0), ('R', 1)):
        cu, ge, ep, co = f'upperleg01.{k}', f'lowerleg01.{k}', f'upperarm01.{k}', f'lowerarm01.{k}'
        L_ += [(cu, ge, .045, .030, 185 - 20 * z, .0085, .017, 95), (cu, ge, .095, -.035, 170 + 25 * z, .0070, .018, 85), (cu, ge, .150, .045, 160 - 30 * z, .0045, .022, 75)]
        B_ += [(ep, co, .075, .040, 200 - 30 * z, .0055, .018, 85), (ep, co, .135, -.030, 170 + 40 * z, .0060, .017, 90), (ep, co, .195, .026, 150, .0060, .016, 100)]
    P.froisser(s, s.pan, L_)
    P.froisser(s, s.che, B_)
    P.froisser = vrai
    for k in 'LR':                                                            # le poignet est froncé : la manche ne bâille pas
        co, po = s.c.T[f'lowerarm01.{k}'], s.c.T[f'wrist.{k}']
        d = unit(po - co)
        lg = np.linalg.norm(po - co)
        for v in s.che.data.vertices:
            q = np.array(v.co) - co
            t = q @ d
            r = q - t * d
            n = np.linalg.norm(r)
            if t > lg - .085 and n < .11:
                w = np.clip((t - lg + .085) / .055, 0, 1)
                w = w * w * (3 - 2 * w)
                v.co = co + t * d + r * (1 + (max(.040 + .10 * (n - .045), .036) / n - 1) * w * .9)
        s.che.data.update()


def coudre(leve, salue, vers=(.4, -4., 1.1), images=52):
    """Toute la personne, vêtue sur une posture. Rend l'objet Personne."""
    c = charger()
    posture(c, leve, salue)
    s = A.Personne(c, peau())
    s.toile = P.etoffe((.078, .064, .050), 'pantalon', .92, 1500, .30, (0., .42, .45))
    s.lin = P.etoffe((.40, .345, .26), 'chemise', .88, 1700, .14, None, .18, .006, .12)
    drap = P.etoffe((.066, .044, .030), 'gilet', .95, 1300, .28, None, .32, .012)
    ganse = P.cuir((.062, .030, .016), 'ganse', .55, .6)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, 1.86, .020, .034, .010, 11, .26)
    s.che.modifiers['tissu'].settings.shrink_min = -.03
    s.gil = gilet(s, drap, ganse)
    long_ = [v.index for v in s.che.data.vertices if v.co.z < T.reperes(c)['taille'] - .060]      # au repos : ce qui rentre sous le gilet et la ceinture
    simuler(s, f'{leve:.2f}-{salue:.2f}', vent=((1, .2, .1), .5, .3))
    teinter(s)                                                                # avant que la peau couverte ne soit retirée
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', True, [], []
    affiner(s.che, long_)
    affiner(s.pan)
    plis_assis(s)
    s.dessus(s.che, s.pan, .003, 4)
    sans_lambeaux(s.gil)
    s.dessus(s.gil, s.che, .005, 8)
    s.repasse(s.gil, 8)
    s.ourlet(s.gil, .0026, ganse)
    s.ourlet(s.che, .0016)
    s.cuir = P.cuir((.105, .050, .024))
    s.sombre = P.cuir((.036, .022, .014), 'cuir-sombre', .55, .35)
    s.laiton = P.laiton()
    lacer(s, s.gil, P.matiere((.20, .15, .09), 'fil', .9), s.laiton)
    ceinture(s, s.cuir, s.laiton)
    return s


# ------------------------------------------------------------------ essais
def scene_neutre():
    w = bpy.data.worlds.new('neutre')
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.25, .30, .36, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .5


def aire(p, vers, w, col, t):
    l = bpy.data.lights.new('aire', 'AREA')
    l.energy, l.color, l.size = w, col, t
    o = bpy.data.objects.new('aire', l)
    o.location = p
    o.rotation_euler = (Vector(vers) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


if __name__ == '__main__':
    from communs import reglages_rendu, rendre, travail
    from scene import cam
    a = sys.argv[1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t0 = time.time()
    if a[0] == 'visage':
        c = charger()
        c.poser({'origine': (0, 0, 0)})
        s = A.Personne(c, peau())
        for f in (1, A.POSE):
            bpy.context.scene.frame_set(f)
        bpy.data.objects.remove(s.collants)
        s.corps_fige()
        k = np.array(c.T['head']) + [0, -.03, .06]
        tete(s, k + [.4, -3, .1])
        scene_neutre()
        aire(k + [-1.2, -1.4, .9], k, 30, (1, .86, .70), .6)
        aire(k + [1.6, .9, .6], k, 34, (.62, .80, 1), .5)
        for i, d in enumerate(((.10, -1.5, .03), (-.95, -1.15, .05))):
            cam(tuple(k + d), tuple(k), 85, (620, 760))
            reglages_rendu(620, 760, int(a[1]) if len(a) > 1 else 40)
            rendre(travail(f'isa-visage-{i}.png'))
        print('H', c.H, round(time.time() - t0, 1))
    if a[0] == 'corps':
        q = float(a[1]) if len(a) > 1 else 0
        s = coudre(q, q)
        print('cousu', round(time.time() - t0, 1), flush=True)
        P.chausser(s)
        tete(s, (.4, -4, 1.1) if q else BRAISE)
        h = poignee(s.c)
        _, bout = posture(s.c, q, q)
        d = unit(bout - h)
        tube('tisonnier', [h - d * .24, h, h + d * .3, bout], .011, P.matiere((.10, .07, .045), 'bois', .8))
        scene_neutre()
        from human import cyl
        tr = cyl('tronc', (0, .04, .20), TRONC, 1.7, P.matiere((.12, .085, .06), 'tronc', .9), seg=40)
        tr.rotation_euler = (0, math.radians(90), 0)
        bpy.ops.mesh.primitive_plane_add(size=8)
        k = np.array([0, -.1, .68])
        aire(k + [-1.6, -2.2, 1.4], k, 110, (1, .86, .70), .8)
        aire(k + [2.0, 1.4, 1.2], k, 110, (.62, .80, 1), .7)
        bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/isa-essai-{int(q)}.blend'))
        for i, d in enumerate(((.5, -3.6, .45), (-2.6, -2.4, .5))):
            cam(tuple(k + d), tuple(k), 52, (520, 680))
            reglages_rendu(520, 680, 16)
            rendre(travail(f'isa-corps-{int(q)}-{i}.png'))
        print('fini', round(time.time() - t0, 1))
