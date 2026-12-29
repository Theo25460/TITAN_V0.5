"""Les six portraits que chacun choisit pour son compte : la même personne qu'avant, en volume, avec une vraie peau et un vrai regard.

Le corps et les étoffes viennent de gens.py et d'isaure_corps.py ; ici, ce qui ne se voit que de près : la barbe, les rides, le foulard, la lumière d'un portrait.
usage : portraits.py visage <qui> [spp]        la tête seule, pour juger les traits
        portraits.py coudre <qui>              l'habit et le foulard tombent une fois
        portraits.py forge <qui>               le décor flou, derrière
        portraits.py coiffer <qui>             la veste, les cuirs, les cheveux
        portraits.py rendre <qui>            $ATLAS_TRAVAIL/portrait-<qui>.png
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
import isaure_corps as I
from isaure_corps import A, C, P, T, U, X, Y, Z, rot, unit
import gens as G
from communs import travail
from voyageurs import cheveux_courts


def deux(k, w, w2=None):
    """La même cible des deux côtés, jamais tout à fait égale."""
    return [(k.replace('*', 'l').replace('+', 'left'), w), (k.replace('*', 'r').replace('+', 'right'), w if w2 is None else w2)]


GENS = dict(
    artisan=dict(
        corps=dict(sexe='male', muscle=.62, poids=.58, vieux=.45, taille=.56, origines={'caucasian': .85, 'african': .15}),
        traits=[('head/head-square', .34), ('head/head-rectangular', .32), ('head/head-scale-horiz-incr', .06), ('head/head-age-incr', .45), ('chin/chin-width-incr', .35), ('chin/chin-prominent-incr', .20), ('chin/chin-bones-incr', .25),
                ('nose/nose-hump-incr', .55), ('forehead/forehead-trans-backward', .25), ('eyebrows/eyebrows-angle-down', .40), ('nose/nose-scale-vert-incr', .20), ('nose/nose-scale-horiz-incr', .12), ('forehead/forehead-temple-decr', .20), ('neck/neck-scale-horiz-incr', .40),
                ('eyebrows/eyebrows-trans-forward', .55), ('eyebrows/eyebrows-trans-down', .55), ('mouth/mouth-laugh-lines-in', .85), (U + 'mouth-corner-puller', .42), ('mouth/mouth-upperlip-volume-decr', .30)]
        + deux('cheek/*-cheek-bones-incr', .70, .60) + deux('cheek/*-cheek-volume-decr', .42) + deux('cheek/*-cheek-inner-decr', .35) + deux('eyes/*-eye-bag-incr', .60, .52) + deux('eyes/*-eye-scale-incr', .16) + deux('eyes/*-eye-eyefold-down', .15, .22)
        + deux('eyes/*-eye-corner2-down', .15) + deux(U + 'eye-+-slit', .16, .12) + deux(U + 'eyebrows-+-down', .45, .38),
        peau=(.300, .180, .128), cheveux=(.0105, .0080, .0068), gris=.05, coupe=(1.3, 9., 45, .55, 0., .50), long=.027, boucle=.40, cils=(80, .0042), sourcil=(.0118, .0026, .0052), barbe=.36, regard=(.62, -1.0, .30), tete=(27, -12, -4),
        chemise=(.050, .047, .045), foulard=(.27, .078, .036), cuir=(.085, .046, .024)))


# ------------------------------------------------------------------ peau
def rides(s, fort=1.):
    """L'âge qui se lit : trois lignes sur le front, la patte d'oie, le pli entre les sourcils. Des creux fins, coupés par endroits."""
    V = s.c.V[np.array(s.corps['idx'])]
    E = {k: s.c.V[s.c.grp[f'helper-{k}-eye']] for k in 'lr'}
    ze, yf = E['l'][:, 2].mean(), E['l'][:, 1].min()
    x, y, z = V[:, 0], V[:, 1] - yf, V[:, 2] - ze
    rond = lambda q, a, b: np.clip((q - a) / (b - a), 0, 1)
    front = rond(z, .026, .034) * rond(.064 - z, 0, .010) * rond(.050 - np.abs(x), 0, .018) * (y < .06)
    oie, ang = np.zeros(len(V)), np.zeros(len(V))
    for k, sg in (('l', 1), ('r', -1)):
        q = E[k].mean(0) + [sg * .0165, 0, -.001]
        d = V - q
        r = np.hypot(np.hypot(d[:, 0], d[:, 1] * .7), d[:, 2])
        m = rond(r, .003, .009) * rond(.024 - r, 0, .015) * (d[:, 0] * sg > -.001)
        oie = np.maximum(oie, m)
        ang = np.where(m > 0, np.arctan2(d[:, 2], np.maximum(np.hypot(d[:, 0], d[:, 1] * .7), 1e-4)), ang)
    lion = np.exp(-((np.abs(x) - .0065) / .003) ** 2) * rond(z, .008, .014) * rond(.034 - z, 0, .010) * (y < .02)
    me = s.corps.data
    nez = np.exp(-((x / .015) ** 2 + ((z + .036) / .016) ** 2)) * (y < .012)
    pom = np.exp(-(((np.abs(x) - .042) / .017) ** 2 + ((z + .030) / .015) ** 2)) * (y < .06)
    for n, a in (('rouge', np.clip(nez + .75 * pom, 0, 1)), ('haut', z), ('front', front), ('oie', oie), ('angle', ang), ('lion', lion)):
        me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', a.astype(np.float32))
    m = next(q for q in me.materials if q.name.startswith('peau'))
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')

    def at(n):
        q = N.new('ShaderNodeAttribute')
        q.attribute_name = n
        return q.outputs['Fac']

    def calc(op, *a):
        q = N.new('ShaderNodeMath')
        q.operation = op
        for i, v in enumerate(a):
            if hasattr(v, 'links'):
                L.new(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v
        return q.outputs[0]
    br = A.bruit(N, L, tc, 34, 3)
    coupe = A.rampe(N, L, A.bruit(N, L, tc, 55, 2), .34, .56, 0, 1)
    onde = lambda h, f, d: calc('POWER', calc('ABSOLUTE', calc('SINE', calc('ADD', calc('MULTIPLY', h, f), calc('MULTIPLY', br, d)))), 9.)
    f = calc('MULTIPLY', calc('MULTIPLY', calc('POWER', calc('SUBTRACT', 1., calc('ABSOLUTE', calc('SINE', calc('ADD', calc('MULTIPLY', at('haut'), 330.), calc('MULTIPLY', br, 2.6))))), 5.), at('front')), coupe)
    o = calc('MULTIPLY', calc('POWER', calc('SUBTRACT', 1., calc('ABSOLUTE', calc('SINE', calc('ADD', calc('MULTIPLY', at('angle'), 7.5), calc('MULTIPLY', br, 1.6))))), 5.), at('oie'))
    creux = calc('ADD', calc('ADD', calc('MULTIPLY', f, .8), o), calc('MULTIPLY', at('lion'), .55))
    A.relief(N, L, b, calc('MULTIPLY', creux, -1.), min(1, .75 * fort), .0019 * fort)
    gros = A.rampe(N, L, A.bruit(N, L, tc, 19, 3, .6), .34, .66, .15, .9)       # le grain de la peau : gros par endroits, presque lisse ailleurs
    A.relief(N, L, b, calc('MULTIPLY', A.bruit(N, L, tc, 430, 4, .7), gros), .75, .0017)
    A.relief(N, L, b, calc('MULTIPLY', A.bruit(N, L, tc, 120, 5, .7), calc('SUBTRACT', 1.25, gros)), .45, .0022)
    A.relief(N, L, b, A.bruit(N, L, tc, 42, 3, .5), .35, .0030)
    po = N.new('ShaderNodeTexVoronoi')                                         # des pores ouverts sur le nez et les pommettes
    po.inputs['Scale'].default_value = 620
    L.new(tc.outputs['Object'], po.inputs['Vector'])
    A.relief(N, L, b, calc('MULTIPLY', A.rampe(N, L, po.outputs['Distance'], .0, .34, -1., 0), at('rouge')), .45, .0012)
    c0 = b.inputs['Base Color'].links[0].from_socket
    t_ = np.array(GENS_TON[0])
    c0 = A.melange(N, L, A.rampe(N, L, A.bruit(N, L, tc, 24, 6, .65), .44, .68, 0, .55), c0, tuple(t_ * (1.12, .74, .66)))      # la peau n'a jamais une seule couleur
    c0 = A.melange(N, L, A.rampe(N, L, A.bruit(N, L, tc, 150, 3, .7), .54, .70, 0, .45), c0, tuple(t_ * (.66, .54, .50)))
    c0 = A.melange(N, L, calc('MULTIPLY', at('rouge'), A.rampe(N, L, A.bruit(N, L, tc, 46, 5, .7), .36, .62, .15, .42)), c0, tuple(t_ * (1.10, .56, .50)))
    ta = N.new('ShaderNodeTexVoronoi')                                         # des taches de soleil, rares, de toutes les tailles
    ta.inputs['Scale'].default_value = 115
    L.new(tc.outputs['Object'], ta.inputs['Vector'])
    c0 = A.melange(N, L, calc('MULTIPLY', A.rampe(N, L, ta.outputs['Distance'], .10, .24, .55, 0), A.rampe(N, L, A.bruit(N, L, tc, 70, 2), .52, .60)), c0, tuple(t_ * (.58, .44, .38)))
    L.new(A.melange(N, L, calc('MULTIPLY', creux, .16 * fort), c0, tuple(np.array(GENS_TON[0]) * (.55, .42, .40))), b.inputs['Base Color'])


GENS_TON = [(.33, .18, .112)]
_racines = I.racines


def lisiere(s):
    """Où commencent les cheveux : un front moins haut, une tempe garnie jusqu'à la patte, et une ligne qui hésite au lieu d'être tracée."""
    E = s.c.V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()

    def f(P_, recul=0.):
        P_ = np.atleast_2d(P_)
        x, u = P_[:, 0], np.clip((P_[:, 1] - yf) / .098, 0, 1)
        ax = np.abs(x)
        ligne = .0475 + .0065 * np.clip((ax - .020) / .022, 0, 1) - .0035 * np.exp(-(x / .012) ** 2) - .088 * np.clip((u - .37) / .33, 0, 1) - .2 * (u > .97)
        ligne += .0022 * np.sin(x * 210 + 1.3) + .0016 * np.sin(x * 470 + P_[:, 1] * 300) + .0018 * np.sin(P_[:, 1] * 260)
        return np.clip((P_[:, 2] - ze - recul - ligne) / (.015 + .016 * np.clip((ax - .035) / .02, 0, 1)) + .5, 0, 1) ** 1.6
    s.implante = f


def racines(s, n, graine=1, recul=0.):
    """Pas un cheveu ne pousse sur l'oreille."""
    P_, M, r = _racines(s, int(n * 1.3), graine, recul)
    E = s.c.V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    y, z = P_[:, 1] - yf, P_[:, 2] - ze
    oreille = ((y - .100) / .021) ** 2 + ((z + .014) / .031) ** 2 < 1
    B = s.c.V[s.c.grp['body']]
    tempe = np.abs(B[(np.abs(B[:, 1] - yf - .072) < .008) & (np.abs(B[:, 2] - ze - .02) < .012), 0]).max()
    k = ~(oreille & (np.abs(P_[:, 0]) > tempe - .004))
    return P_[k][:n], M[k][:n], r


I.racines = racines


# ------------------------------------------------------------------ poils
def barbe(s, ton, gris, n=74000, long=.92, graine=4):
    """Une barbe taillée : dense au menton et sur la moustache, clairsemée vers la pommette, qui suit la mâchoire. Les poils blancs viennent d'abord au menton."""
    V, N = s.c.V, s.c.N
    E = V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    F = np.array([f for f, g in zip(s.c.F, s.c.G) if g == 'body' and len(f) == 4 and ze - .19 < V[f[0]][2] < ze + .02 and abs(V[f[0]][0]) < .09 and V[f[0]][1] < yf + .13])
    T3 = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    a, b, d = (V[T3[:, i]] for i in range(3))
    ar = np.linalg.norm(np.cross(b - a, d - a), axis=1)
    r = np.random.default_rng(graine)
    i = r.choice(len(T3), n * 5, p=ar / ar.sum())
    w = r.dirichlet((1, 1, 1), n * 5)[:, :, None]
    P_, M = (V[T3[i]] * w).sum(1), (N[T3[i]] * w).sum(1)
    M /= np.linalg.norm(M, axis=1, keepdims=True)
    B = V[s.c.grp['body']]
    zm = ze - .0745                                                            # la fente des lèvres
    ment = B[(np.abs(B[:, 0]) < .012) & (B[:, 2] > ze - .13) & (B[:, 2] < ze - .10)]
    ym, zb = ment[:, 1].min(), ze - .125                                       # la pointe du menton
    x, y, z = np.abs(P_[:, 0]), P_[:, 1] - yf, P_[:, 2] - ze
    rond = lambda q, a, b: np.clip((q - a) / (b - a), 0, 1)
    joue = -.050 - .010 * rond(x, .02, .045) + .050 * rond(y, .035, .085) ** 1.3    # la ligne de la joue : elle remonte vers la patte, devant l'oreille
    k = rond(joue - z, -.004, .012)
    k *= rond(z + .148 - .070 * rond(y, .030, .092), 0, .012) * rond(.106 - y, 0, .010)      # taillée sous la mâchoire, pas dans le cou
    patte = rond(y, .060, .070) * rond(.090 - y, 0, .006) * rond(.022 - z, 0, .012) * (z > -.070)      # la patte relie les cheveux à la barbe
    k = np.maximum(k, .85 * patte)
    levre = (x < .0285) * np.exp(-((z + .0755) / (.0086 * np.sqrt(np.clip(1 - (x / .030) ** 2, .02, 1)))) ** 6)
    k *= 1 - np.clip(levre * 1.6, 0, 1)
    sous = np.exp(-((x / .010) ** 2 + ((z + .090) / .006) ** 2))               # moins de poils juste sous la lèvre, de chaque côté de la mouche
    k *= 1 - .55 * np.exp(-(((x - .014) / .006) ** 2 + ((z + .091) / .006) ** 2)) - .1 * sous
    k *= 1 - np.exp(-((x / .012) ** 2 + ((z + .050) / .010) ** 2))             # rien sous les narines
    moust = (z > -.078) & (x < .034) & (y < .03)
    k = np.where(moust, np.minimum(1, k + .8 * rond(-.0555 - z, 0, .003) * (1 - np.clip(levre * 2, 0, 1)) * rond(x, .0015, .004)), k)
    g_ = k > r.random(len(k)) ** .7
    P_, M, x, y, z, moust, k = (q[g_][:n] for q in (P_, M, x, y, z, moust, k))
    n = len(P_)
    sg = np.sign(P_[:, 0])
    dr = np.c_[sg * np.where(moust, .95, .10 - .25 * rond(y, .02, .08)), np.where(moust, .15, -.35 * rond(y, .02, .08)), np.where(moust, -.55, -1.)]
    q = r.choice(n, n // 60, replace=False)                                    # de petites mèches, pas des poils peignés un à un
    pr = q[cKDTree(P_[q]).query(P_)[1]]
    dr = dr + r.normal(0, .20, (n, 3))[pr] + r.normal(0, .13, (n, 3))
    dr -= (dr * M).sum(1, keepdims=True) * M * .8
    dr /= np.linalg.norm(dr, axis=1, keepdims=True)
    bas = rond(-.090 - z, 0, .030) * rond(.05 - y, 0, .03)
    L_ = long * (.0085 + .0120 * bas + .0035 * moust) * (.45 + .55 * k) * r.uniform(.6, 1.15, n)
    m = 7
    ou = r.uniform(0, 6.28, n)[pr][:, None]
    K = [P_ - M * .0004]
    v = M * .75 + dr
    for i in range(1, m):
        t = i / (m - 1)
        v = v * .72 + dr * .34 + np.array([0, -.02, -.10]) + np.cross(M, dr) * .16 * np.sin(ou + 5 * t)
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        K.append(K[-1] + v * L_[:, None] / (m - 1))
    K = np.stack(K, 1)
    t = np.linspace(0, 1, m)[None, :, None] ** 1.5 * .45
    K = K * (1 - t) + (K[pr] + (K[:, :1] - K[pr][:, :1]) * .45) * t
    b_ = r.random(n) < np.clip(gris * (.45 + .9 * np.maximum(bas, .35 * rond(-.07 - z, 0, .02)) - .25 * moust), 0, .95)
    s.meches('barbe', K[~b_], A.poil(ton, 'barbe', .42), r0=.00007, r1=.000025)
    s.meches('barbe-grise', K[b_], A.poil((.50, .485, .46), 'barbe-grise', .40), r0=.00007, r1=.000025)


def arcade(s, mat, haut=.0140, arc=.0020, large=.0048, n=850, long=.0084):
    """Le sourcil, poil par poil, posé par un rayon sur la vraie arcade : la tête presque droite, le corps couché vers la tempe, la queue fine."""
    F = [f for f, g in zip(s.c.F, s.c.G) if g == 'body']
    ar = BVHTree.FromPolygons([tuple(v) for v in s.c.V], [tuple(int(i) for i in f) for f in F])
    r = np.random.default_rng(5)
    C_ = []
    for k, sg in (('l', 1), ('r', -1)):
        E = s.c.V[s.c.grp[f'helper-{k}-eye']]
        o = (E.max(0) + E.min(0)) / 2
        pli = r.normal(0, .16, 40)
        for _ in range(n):
            u = r.beta(1.25, 1.25)
            l_ = large * (.62 + .38 * min(1, u / .25)) * (1 - .78 * max(0, (u - .35) / .65) ** 1.3)
            x = o[0] + sg * (-.0185 + .0455 * u)
            z = o[2] + haut + arc * math.sin(min(1, u / .66) * math.pi / 2) - .0022 * max(0, 1 - u / .35) - .0045 * max(0, (u - .62) / .38) ** 1.5 + np.clip(r.normal(0, .42), -1, 1) * l_
            h = ar.ray_cast(G.Vector((x, o[1] - .06, z)), G.Vector((0, 1, 0)), .12)
            if h[0] is None:
                continue
            p, nn = np.array(h[0]), np.array(h[1])
            nn = nn if nn[1] < 0 else -nn
            dr = np.array([sg * (.22 + 1.05 * u ** .7), 0, .95 - 1.35 * u ** .8 + r.normal(0, .20) + pli[int(u * 39)]])
            dr = unit(dr - (dr @ nn) * nn)
            lg = long * r.uniform(.5, 1.12) * (1 - .30 * u)
            C_.append([p + dr * lg * v + nn * (.0003 + .0014 * math.sin(v * 2.4)) for v in np.linspace(0, 1, 6)])
    return s.meches('sourcils', np.array(C_), mat, r0=.000075, r1=.00002)


def duvet(s, n=26000, graine=8):
    """Le duvet de la peau : invisible de face, il allume le bord du visage à contre-jour."""
    V, N = s.c.V, s.c.N
    E = V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    B = s.c.grp['body']
    B = B[(V[B, 2] > ze - .16) & (V[B, 2] < ze + .07) & (V[B, 1] < yf + .11) & (V[B, 1] > yf - .04)]
    r = np.random.default_rng(graine)
    i = r.choice(len(B), n)
    F = cKDTree(V[B])
    _, j = F.query(V[B[i]], 4)
    w = r.dirichlet((1, 1, 1, 1), n)[:, :, None]
    P_, M = (V[B[j]] * w).sum(1), (N[B[j]] * w).sum(1)
    M /= np.linalg.norm(M, axis=1, keepdims=True)
    d = np.array([0, .3, -.8]) + r.normal(0, .3, (n, 3))
    L_ = r.uniform(.0010, .0022, (n, 1))
    K = np.stack([P_ + (M * .7 * v + d * .5 * v ** 1.5) * L_ for v in np.linspace(0, 1, 4)], 1)
    s.meches('duvet', K, A.poil((.62, .50, .38), 'duvet', .5), r0=.000012, r1=.000004)


# ------------------------------------------------------------------ montage
def corps(q):
    D = GENS[q]
    ab = [k for k, _ in D['traits'] if not os.path.exists(f'{C.MH}targets/{k}.target.gz')]
    if ab:
        print('cibles absentes', ab)
    return C.charger(**D['corps'], plus=I.existe(D['traits']))


def tete(s, q):
    D = GENS[q]
    s.teinte = lambda *a, **k: None
    lisiere(s)
    ton = D['cheveux']
    te = s.c.T['head'] + [0, 0, .06]
    I.yeux(s, te + unit(D['regard']) * 4)
    I.cils(s, G.poil(tuple(k * .7 for k in ton)), *D.get('cils', (170, .0066)))
    arcade(s, A.poil(tuple(k * 1.6 for k in ton), 'sourcil', .45), *D['sourcil'])
    cheveux_courts(s, ton, 120000, D['long'], D.get('boucle', .5), 3, D['gris'], *D.get('coupe', ()))
    if D.get('coupe'):                                                        # le bord du cuir chevelu : des cheveux fins et rares, jamais une ligne
        cheveux_courts(s, tuple(k * 1.6 for k in ton), 9000, .013, .25, 13, .1, 1., 6., 30, 1., -.010)
    if D.get('barbe') is not None:
        barbe(s, ton, D['barbe'])
    duvet(s)


def eclairer(k, fort=1.):
    """Le jour bas vient de là où il regarde ; la forge, derrière son épaule, mord la joue, la barbe et le col ; un peu de ciel dans les cheveux."""
    I.scene_neutre()
    I.aire(k + [1.35, -.80, .85], k, 38 * fort, (1, .82, .64), .30)
    I.aire(k + [-1.05, .30, -.10], k, 15 * fort, (1, .48, .20), .30)
    I.aire(k + [-.70, 1.10, .90], k, 9 * fort, (.80, .90, 1), .45)
    I.aire(k + [-1.1, -1.3, .15], k, 2.2 * fort, (1, .72, .52), .60)
    I.aire(k + [.42, -1.9, .62], k, 5.0 * fort, (.95, .96, 1), .40)
    avant = set(bpy.data.objects)                                              # l'éclat dans l'œil : une fenêtre qui ne se voit que dans les reflets
    I.aire(k + np.array([.40, -.89, .20]) * 1.6, k, 9 * fort, (1, .95, .88), .11)
    yx = bpy.data.collections.new('yeux')
    for o in [o for o in bpy.data.objects if o.name.startswith('oeil')]:
        yx.objects.link(o)
    for o in set(bpy.data.objects) - avant:
        o.light_linking.receiver_collection = yx
        o.visible_diffuse = o.visible_transmission = o.visible_volume_scatter = False


def visage(q, spp=36):
    from communs import reglages_rendu, rendre
    from lumiere import camera
    c = corps(q)
    D = GENS[q]
    a, b, d = D['tete']
    c.poser({'origine': (0, 0, 0), 'tete': rot(Z, a) @ rot(X, b) @ rot(Y, d)})
    s = A.Personne(c, I.peau(D['peau'], .34, .07))
    for f in (1, A.POSE):
        bpy.context.scene.frame_set(f)
    bpy.data.objects.remove(s.collants)
    s.corps_fige()
    lisiere(s)
    I.teinter(s)
    GENS_TON[0] = D['peau']
    rides(s, D.get('rides', .95))
    tete(s, q)
    k = np.array(c.T['head']) + [0, -.03, .045]
    eclairer(k)
    for i, d in enumerate(((.0, -1.75, .02),)):
        camera(tuple(k + d), tuple(k), 200)
        reglages_rendu(640, 640, int(spp))
        rendre(travail(f'portrait-visage-{q}.png'))


# ------------------------------------------------------------------ habit
def foulard(s, mat, long=.255, pointe=.13, sur=()):
    """Un tour de cou de toile : trop de tissu pour la place qu'il a, il tombe et se tasse de lui-même autour du cou, la pointe devant."""
    c = s.c
    cou, te = c.T['neck01'], c.T['head']
    n, m = 116, 36
    a = np.linspace(-math.pi, math.pi, n, endpoint=False)                    # 0 : devant
    av = np.exp(-(a / .62) ** 2)
    r = np.random.default_rng(6)
    lg = long * (1 + .10 * np.sin(2 * a + 1)) + pointe * av
    lg *= 1 - .34 * np.exp(-((np.abs(a) - 1.45) / .55) ** 2)                 # peu d'étoffe sur les épaules : elle tomberait en aile
    ph = G.gaussian_filter(r.normal(0, 1, n), 9, mode='wrap')
    ph *= 1.1 / ph.std()
    V = np.zeros((m, n, 3))
    for i in range(m):
        t = i / (m - 1)
        zig = np.sin(t * 6.4 * math.pi + ph)                                   # des plis couchés les uns sur les autres
        rr = .072 + .058 * t ** .9 + .017 * zig * math.sin(math.pi * min(1, t * 1.4 + .1))
        z = cou[2] + .040 - .030 * np.cos(a) - .022 * av - lg * t * (.36 + .22 * av)
        V[i] = np.c_[cou[0] + np.sin(a) * rr * 1.12, cou[1] + .004 - np.cos(a) * (rr + .012 * av), z]
    ar = P.arbre([s.corps, s.che, *sur])
    for i in range(m):
        for j in range(n):
            q = V[i, j]
            o_ = np.array([cou[0], cou[1], min(q[2], cou[2] - .01)])
            d = unit(q - o_)
            h = ar.ray_cast(G.Vector(o_ + d * .6), G.Vector(-d), .6)
            if h[0] is not None and .6 - h[3] + .014 > np.linalg.norm(q - o_):
                V[i, j] = o_ + d * (.6 - h[3] + .014)
    o = A.maille('foulard', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(m - 1) for j in range(n)], mat)
    P.drape(o, [(j, .6) for j in range(n)], 50, masse=.22, raideur=18, pli=.35, q=5, auto=True, ecart=.004)
    o.modifiers['tissu'].collision_settings.collision_quality = 2
    o.modifiers['tissu'].collision_settings.self_distance_min = .003
    ob = P.choc([s.corps, s.che, *sur], .012, .006)
    P.derouler(50)
    P.fige(o)
    bpy.data.objects.remove(ob)
    G.epaissir(o, .0024, 2)
    print('foulard', flush=True)
    return o


def col(s, mat):
    """Le col de la chemise, relevé et un peu ouvert, sous le foulard."""
    c = s.c
    cou = c.T['neck01']
    n, m = 90, 12
    a = np.linspace(-2.72, 2.72, n) + math.pi                                 # ouvert devant ; 0 : devant
    V = []
    for i in range(m):
        t = i / (m - 1)
        e = .066 + .012 * t + .024 * np.maximum(0, t - .55) ** 1.2
        z = cou[2] - .012 - .020 * np.cos(a) + .068 * np.sin(min(1., t * 1.35) * math.pi / 2) - .040 * max(0, t - .60) ** 1.1 + .004 * np.sin(3 * a + t)
        V.append(np.c_[cou[0] + np.sin(a) * e * 1.10, cou[1] + .008 - np.cos(a) * e, z])
    o = A.maille('col', np.array(V).reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1] for i in range(m - 1) for j in range(n - 1)], mat)
    s.dessus(o, s.corps, .003, 4)
    G.epaissir(o, .0022, 2)
    return o


def reposer(s, sangles):
    """Le foulard se couche sur l'épaule au lieu de s'y dresser, et passe par-dessus les bretelles sans se laisser traverser."""
    me = s.fou.data
    V = np.array([v.co for v in me.vertices])
    ar = P.arbre([s.corps, s.che])
    cou = s.c.T['neck01']
    x = V[:, 0] - cou[0]                                                      # des bouts plus courts : ils ne dépassent plus comme des ailes
    V[:, 0] = cou[0] + np.where(np.abs(x) > .100, np.sign(x) * (.100 + (np.abs(x) - .100) * .45), x)
    d = np.hypot(V[:, 0] - cou[0], V[:, 1] - cou[1])
    dz = np.zeros(len(V))
    for i in np.flatnonzero(d > .070):
        h = ar.ray_cast(G.Vector((*V[i][:2], V[i][2] + .002)), G.Vector((0, 0, -1)), .3)
        if h[0] is not None:
            e = V[i][2] - h[0].z
            dz[i] = min(0, (.008 + .05 * e) - e) * min(1, max(0, (abs(V[i][0] - cou[0]) - .078) / .022))
    A_ = [set() for _ in V]
    for a, b in np.array([e.vertices[:] for e in me.edges]).tolist():
        A_[a].add(b); A_[b].add(a)
    vo = [np.array(sorted(q)) for q in A_]
    for _ in range(3):
        dz = np.array([.4 * dz[i] + .6 * dz[q].mean() for i, q in enumerate(vo)])
    V[:, 2] += dz
    for _ in range(3):
        mo = np.zeros((len(V), 3))
        for Q_, N_, large in sangles:
            e, j = cKDTree(Q_).query(V)
            T_ = np.gradient(Q_, axis=0)
            B_ = np.cross(T_ / np.linalg.norm(T_, axis=1, keepdims=True), N_)
            q = V - Q_[j]
            h, l_ = (q * N_[j]).sum(1), np.abs((q * B_[j]).sum(1))
            w = np.clip((large / 2 + .014 - l_) / .010, 0, 1) * (h > -.022) * (h < .0085)
            mo += N_[j] * (w * (.0085 - h))[:, None]
        mo = np.array([.6 * mo[i] + .4 * mo[q].mean(0) for i, q in enumerate(vo)])
        V += mo
    me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.update()


def maillot(s):
    """Sous la veste, un vieux maillot de lin clair : il n'en paraît qu'un doigt, au creux du cou."""
    c = s.c
    cou = c.T['neck01']
    ar = P.arbre([s.corps])
    n, m = 96, 9
    a = np.linspace(-math.pi, math.pi, n, endpoint=False)
    V = np.zeros((m, n, 3))
    for i in range(m):
        for j in range(n):
            d = np.array([math.sin(a[j]), -math.cos(a[j]), 0])
            z = cou[2] + .004 - .045 * math.cos(a[j]) + .0012 * math.sin(9 * a[j]) - .020 + .068 * i / (m - 1)
            o_ = np.array([cou[0], cou[1] + .006, z])
            h = ar.ray_cast(G.Vector(o_ + d * .3), G.Vector(-d), .3)
            ray = .3 - h[3] if h[0] is not None else .06
            V[i, j] = o_ + d * (min(ray, .105) + .0035 + .0010 * math.sin(23 * a[j] + i))
    for _ in range(4):
        V = V * .5 + (np.roll(V, 1, 1) + np.roll(V, -1, 1)) * .25
    o = A.maille('maillot', V.reshape(-1, 3), [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(m - 1) for j in range(n)], P.etoffe((.40, .345, .26), 'maillot', .95, 2600, .22, None, .15, .008))
    s.dessus(o, s.corps, .0025, 4)
    G.epaissir(o, .0024, 2)


def cuir(col, nom='cuir-portrait'):
    """Un cuir vu de près : un grain fin, des bords assombris par la main, des éraflures plus claires."""
    m, N, L, b = A.nodes(nom)
    tc = N.new('ShaderNodeTexCoord')
    t = np.array(col)
    c = A.melange(N, L, A.rampe(N, L, A.bruit(N, L, tc, 38, 6, .6), .34, .70), tuple(t * .55), tuple(t * 1.25))
    c = A.melange(N, L, A.rampe(N, L, A.bruit(N, L, tc, 190, 5, .75), .60, .74, 0, .45), c, tuple(np.minimum(1, t * 2.3)))
    L.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = .46, .40
    v = N.new('ShaderNodeTexVoronoi')
    v.inputs['Scale'].default_value = 1150
    L.new(tc.outputs['Object'], v.inputs['Vector'])
    A.relief(N, L, b, v.outputs['Distance'], .22, .0005)
    A.relief(N, L, b, A.bruit(N, L, tc, 60, 4, .6), .25, .0018)
    return m


def sangle(s, x0, mat, laiton, fil, large=.044, sur=()):
    """Une bretelle de cuir : du dos à la taille en passant par l'épaule, posée sur l'habit."""
    c = s.c
    ar = P.arbre([s.corps, s.che, *sur])
    ep = c.T['spine01']
    R = c.L['spine01']
    Q_, N_ = [], []
    for u in np.linspace(-1.05, 1.25, 60):                                     # -1 : dans le dos, 0 : sur l'épaule, 1 : à la taille
        an = np.clip(u, -.5, .5) * math.pi
        o_ = ep + R @ np.array([x0 * (1 + .10 * abs(u)), .0, -.10 - .26 * max(0, abs(u) - .5)])
        d = R @ np.array([0, -math.sin(an), math.cos(an)])
        h = ar.ray_cast(G.Vector(o_ + d * .5), G.Vector(-d), .5)
        if h[0] is None:
            continue
        Q_.append(np.array(h[0]) + d * .010)
        N_.append(d)
    Q_ = np.array(Q_)
    for _ in range(6):
        l_ = (Q_[:-2] + 2 * Q_[1:-1] + Q_[2:]) / 4                             # lissée vers l'extérieur seulement : elle ne rentre jamais dans la toile
        N1 = np.array(N_)[1:-1]
        Q_[1:-1] += np.maximum(((l_ - Q_[1:-1]) * N1).sum(1, keepdims=True), 0) * N1
    N_ = np.array(N_)
    P.ruban('sangle', Q_, N_, large, mat, .0042)
    T_ = np.gradient(Q_, axis=0)
    T_ /= np.linalg.norm(T_, axis=1, keepdims=True)
    B_ = np.cross(T_, N_)
    l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q_, axis=0), axis=1))]
    H = []
    for sg in (-1, 1):                                                        # la couture : un point tous les six millimètres, le long des deux bords
        for x in np.arange(.004, l_[-1] - .006, .0062):
            q = [np.array([np.interp(x + e, l_, (Q_ + B_ * sg * (large / 2 - .0045) + N_ * .0036)[:, i]) for i in range(3)]) for e in (0, .0021, .0042)]
            n_ = np.array([np.interp(x, l_, N_[:, i]) for i in range(3)])
            H.append([q[0] - n_ * .0004, q[1] + n_ * .0003, q[2] - n_ * .0004])
    s.meches('couture', np.array(H), fil, r0=.00055, r1=.00055, suit=None)
    i = int(len(Q_) * .665)
    P.boucle(Q_[i] + N_[i] * .004, N_[i], T_[i], large, .046, laiton, .0030)
    return Q_, N_, large


def piquer(s, Q_, N_, large, tissu, fil, ecart=.0030, nom='couture-rabattue'):
    """Une couture rabattue : une bande de la même toile, à peine en relief, piquée des deux côtés."""
    Q_, N_ = np.array(Q_), np.array(N_)
    for _ in range(3):
        Q_[1:-1] = (Q_[:-2] + 2 * Q_[1:-1] + Q_[2:]) / 4
        N_[1:-1] = N_[:-2] + 2 * N_[1:-1] + N_[2:]
    N_ /= np.linalg.norm(N_, axis=1, keepdims=True)
    P.ruban(nom, Q_ + N_ * .0010, N_, large, tissu, .0021)
    T_ = np.gradient(Q_, axis=0)
    B_ = np.cross(T_ / np.linalg.norm(T_, axis=1, keepdims=True), N_)
    l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q_, axis=0), axis=1))]
    H = []
    for sg in (-1, 1):
        L_ = Q_ + B_ * sg * (large / 2 - .0022) + N_ * .0021
        for x in np.arange(.003, l_[-1] - .005, .0046):
            q = [np.array([np.interp(x + e, l_, L_[:, i]) for i in range(3)]) for e in (0, .0015, .0030)]
            n_ = np.array([np.interp(x, l_, N_[:, i]) for i in range(3)])
            H.append([q[0] - n_ * .0004, q[1] + n_ * .0002, q[2] - n_ * .0004])
    s.meches('piqure', np.array(H), fil, r0=.00036, r1=.00036, suit=None)


def veste(s, fil, ton):
    """La toile garde la mémoire du travail : des plis partent de l'aisselle et du dessous des bretelles ; puis les coutures d'un vrai vêtement."""
    from scipy.ndimage import gaussian_filter
    o, c = s.che, s.c
    for m in [m for m in o.modifiers if m.type == 'SOLIDIFY']:
        o.modifiers.remove(m)
    me = o.data
    V = np.array([v.co for v in me.vertices])
    N = np.array([v.normal for v in me.vertices])
    r = np.random.default_rng(11)
    D = np.zeros(len(V))
    for k, sg in (('L', 1), ('R', -1)):
        ep, co = c.T[f'upperarm01.{k}'], c.T[f'lowerarm01.{k}']
        def rayons(o_, lisse, serre):
            q = (V - o_) * [sg, 1, 1]
            ro, th = np.hypot(q[:, 0], q[:, 2]), np.arctan2(q[:, 2], q[:, 0])
            tb = gaussian_filter(r.normal(0, 1, (160, 24)), (lisse, 4.0), mode='wrap')
            tb /= tb.std()
            i, j = np.clip((th + math.pi) / (2 * math.pi) * 159, 0, 159), np.clip(ro / serre * 23, 0, 23)
            i0, j0 = i.astype(int), j.astype(int)
            return ro, q, sum(tb[np.minimum(i0 + a, 159), np.minimum(j0 + b, 23)] * abs(1 - a - (i - i0)) * abs(1 - b - (j - j0)) for a in (0, 1) for b in (0, 1))
        ais = ep + [-sg * .012, -.030, -.115]                                  # le creux de l'aisselle, devant
        ro, q, v = rayons(ais, 2.6, .24)                                        # des rayons qui montent vers l'épaule et vers la poitrine
        w = np.clip(ro / .035, 0, 1) * np.clip((.26 - ro) / .14, 0, 1) * (q[:, 1] < .10)
        D += w * (.0160 * np.exp(-(v / .34) ** 2) + .0045 * v)                 # des arêtes fines, des creux larges : un pli, pas une bosse
        ro, q, v2 = rayons(np.array([sg * .105, 0, ep[2] + .055]), 3.4, .20)      # la bretelle tire la toile : des plis descendent d'elle vers le bras
        w = np.clip(ro / .03, 0, 1) * np.clip((.19 - ro) / .10, 0, 1) * (V[:, 0] * sg > .085) * (q[:, 1] < .06)
        D += w * (.0165 * np.exp(-(v2 / .34) ** 2) + .0040 * v2)
        u = (co - ep) / np.linalg.norm(co - ep)                                # et la manche se casse en anneaux de travers
        h = (V - ep) @ u
        a = np.arctan2((V - ep)[:, 1], (V - ep)[:, 0] * sg)
        w = np.clip(h / .05, 0, 1) * np.clip((.075 - np.linalg.norm(V - ep - h[:, None] * u, axis=1)) / .02 + 1, 0, 1)
        D += .0055 * w * np.sin(h * 120 + 1.6 * np.sin(a * 2 + sg) + 2 * v)
        # la tête de manche retombe : l'épaule d'un vêtement a un angle, pas un dôme
        h_ = np.clip((np.abs(V[:, 0]) - abs(ep[0]) + .035) / .06, 0, 1) * np.clip((V[:, 2] - ep[2] + .02) / .05, 0, 1) * (V[:, 0] * sg > 0)
        V[:, 2] -= .012 * h_
        ro, q, v3 = rayons(np.array([sg * .150, 0, ep[2] + .10]), 1.5, .26)     # et de petites cassures, là où la toile a pris l'habitude de plier
        D += np.clip(ro / .05, 0, 1) * np.clip((.24 - ro) / .10, 0, 1) * (V[:, 0] * sg > .10) * (.0062 * np.exp(-(v3 / .30) ** 2) - .0012)
    D *= 1 + .7 * np.clip(V[:, 0] / .05, 0, 1)                                 # l'épaule tournée vers le jour en demande plus pour se lire
    V += N * D[:, None]
    me.vertices.foreach_set('co', V.astype(np.float32).ravel())
    me.update()
    G.epaissir(o, .0022, 1)
    toile = P.etoffe(ton, 'veste', .95, 3000, .38, None, .07, .016)
    for x in [s.che] + ([s.col] if getattr(s, 'col', None) else []):
        x.data.materials.clear()
        x.data.materials.append(toile)
    ar = P.arbre([s.che])
    for k, sg in (('L', 1), ('R', -1)):
        ep, co = c.T[f'upperarm01.{k}'], c.T[f'lowerarm01.{k}']
        u = unit(unit(co - ep) + np.array([sg * .9, 0, 0]))
        a_ = ep + u * .010 + [0, .004, -.020]
        x = unit(np.cross(u, Y))
        y = np.cross(u, x)
        Q_, N_ = [], []
        for t in np.linspace(0, 2 * math.pi, 70):                              # l'emmanchure
            d = x * math.cos(t) + y * math.sin(t)
            h = ar.ray_cast(G.Vector(a_ + d * .30), G.Vector(-d), .30)
            if h[0] is not None and np.linalg.norm(np.array(h[0]) - a_) < .13:
                Q_.append(np.array(h[0])); N_.append(d)
        if len(Q_) > 20:
            piquer(s, Q_, N_, .0095, toile, fil)
        Q_, N_ = [], []
        for t in np.linspace(.030, .236, 56):                                  # l'empiècement, devant, de l'encolure à l'épaule
            h = ar.ray_cast(G.Vector((sg * t, -.50, ep[2] + .026 - .16 * t)), G.Vector((0, 1, 0)), .6)
            if h[0] is not None:
                Q_.append(np.array(h[0])); N_.append(np.array([0, -1., .15]))
        if len(Q_) > 20:
            piquer(s, Q_, N_, .0085, toile, fil)


def habit(q):
    D = GENS[q]
    c = corps(q)
    ch = c.tete['foot.L'][2]
    a, b, d = D['tete']
    p = {'thorax': rot(Z, a * .35) @ rot(X, 2) @ rot(Y, -1.5), 'tete': rot(Z, a) @ rot(X, b) @ rot(Y, d), 'origine': (0, 0, 0)}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'] = (sg * .20, .05, -1), (sg * .02, -.30, -1), G.REPOS
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .11, .0, ch), ((sg * .2, -1, 0), Z), (sg * .14, -1, 0)
    c.poser(p)
    s = G.base(c, p, D['peau'], (.07, .055, .042), D['chemise'], 1.80)
    t = s.che.modifiers['tissu'].settings                                      # une veste de toile : trop large, elle fronce sous son propre poids
    t.shrink_min, t.bending_stiffness = -.095, .10
    t.tension_stiffness = t.compression_stiffness = 9
    s.peau_ = None
    G.tombe(s)
    return s


def coudre(q, neuf=''):
    """L'habit et le foulard, gardés de côté : la tête se reprend ensuite sans les recalculer."""
    from voyageurs import cousu
    D = GENS[q]
    f = travail(f'voyageur-portrait-{q}')
    for e in () if not neuf else ('.pkl', '.blend'):
        if os.path.exists(f + e):
            os.remove(f + e)
    s = cousu(f'portrait-{q}', lambda: habit(q))
    s.col = col(s, s.che.data.materials[0])
    if D.get('foulard'):
        s.fou = foulard(s, P.etoffe(D['foulard'], 'foulard', .94, 2600, .22, None, .30, .006, .06))
    P.garder(s, travail(f'habit-{q}'))


def coiffer(q):
    D = GENS[q]
    s = P.reprendre(travail(f'habit-{q}'))
    G.cuirs_(s, D['cuir'])
    peau_, fil = cuir(D['cuir']), P.etoffe((.30, .22, .13), 'fil', .9)
    veste(s, P.etoffe((.13, .105, .075), 'fil-veste', .9), D['chemise'])
    maillot(s)
    S_ = []
    for x in (.105, -.105):
        S_.append(sangle(s, x, peau_, s.laiton, fil))
    if getattr(s, 'fou', None):
        reposer(s, S_)
    GENS_TON[0] = D['peau']
    rides(s, D.get('rides', .95))
    tete(s, q)
    G.finir(s, f'portrait-{q}')
    np.save(travail(f'portrait-{q}.npy'), np.array(s.c.T['head']))


def forge(q='artisan', echelle=1.):
    """Le décor : la forge du hameau, déjà en volume, dessinée par l'atelier des bâtiments (branche claude/grand-jeu-batiments, 151d2014d). BATIMENTS dit où est son dossier."""
    b = os.environ['BATIMENTS']
    sys.path[:0] = [b, os.path.join(b, '..', '..', 'atlas-3d')]
    import monde
    monde.FORMAT['forge'] = (900, 900)
    monde.peupler = lambda *a: None                                            # personne d'autre dans son portrait
    f = monde.produire('forge-1', 'soir', float(echelle), 24, nu=float(echelle) < 1, seul=True, vue=dict(oeil=(2.9, -2.0, 1.6), vers=(1.45, 2.4, 1.80), mm=29))
    os.replace(f, travail(f'portrait-fond-{q}.png'))


def etalonner(im):
    """Un peu de contraste et de lumière, à la fin, comme au tirage."""
    im = np.clip(im * 1.07, 0, 1)
    im = im * .62 + (im * im * (3 - 2 * im)) * .38
    g = im.mean(2, keepdims=True)
    return np.clip(g + (im - g) * 1.03, 0, 1)


def assembler(q, f):
    """La personne devant son atelier : le fond fond comme dans un vrai objectif, le feu déborde un peu sur l'air."""
    from PIL import Image
    from scipy.ndimage import gaussian_filter
    from scipy.signal import fftconvolve
    a = np.asarray(Image.open(f).convert('RGBA'), np.float32) / 255
    n = len(a)
    b = Image.open(travail(f'portrait-fond-{q}.png')).convert('RGB').resize((int(n * 1.12),) * 2, 3)
    b = (np.asarray(b, np.float32) / 255)[int(n * .05):int(n * .05) + n, :n] ** 2.2
    b = b * (1 + 1.6 * np.clip((b.mean(2, keepdims=True) - .62) / .3, 0, 1) * (np.linspace(0, 1, n)[None, :, None] < .25))       # la flamme garde son éclat en devenant floue
    R = max(2, int(n * .0095))
    y, x = np.mgrid[-R:R + 1, -R:R + 1]
    d = (np.hypot(x, y) <= R + .3).astype(np.float32)
    bb = np.pad(b, ((R, R), (R, R), (0, 0)), 'edge')
    b = np.stack([fftconvolve(bb[..., i], d / d.sum(), 'valid') for i in range(3)], -1)
    lueur = gaussian_filter(np.clip(b - .55, 0, 3), (n * .06, n * .06, 0)) * [1, .50, .20]
    b = np.clip(b * .70 + lueur * .55, 0, 1) ** (1 / 2.2)
    al = a[..., 3:]
    im = a[..., :3] * al + b * (1 - al)
    im = im + np.clip(lueur, 0, 1) ** (1 / 2.2) * .10 * al                     # un peu de l'air chaud passe devant lui
    Image.fromarray((etalonner(im) * 255 + .5).astype(np.uint8)).save(f)


def rendre(q, spp=160, cote=1280):
    from communs import reglages_rendu, rendre as rend
    from lumiere import camera
    D = GENS[q]
    bpy.ops.wm.open_mainfile(filepath=travail(f'blend/portrait-{q}.blend'))
    for o in [o for o in bpy.data.objects if o.type in ('CAMERA', 'LIGHT')]:
        bpy.data.objects.remove(o)
    k = np.load(travail(f'portrait-{q}.npy')) + [0, -.03, .045]
    vise = k + np.array([.012, 0, -.050])
    eclairer(k, 1.)
    d = 2.6
    mm = 36 * d / .50                                                          # 50 cm de haut dans l'image : la tête et les épaules
    z_ = float(os.environ.get('GROS', 1))                                      # pour regarder de près
    vise = vise if z_ == 1 else k + np.array([.01, 0, -.012])
    camera(tuple(vise + [0, -d, .02]), tuple(vise), mm * z_)
    reglages_rendu(int(cote), int(cote), int(spp))
    sc = bpy.context.scene
    sc.render.film_transparent, sc.render.image_settings.color_mode = True, 'RGBA'
    f = travail(f'portrait-{q}{"-essai" if int(cote) < 1280 else ""}.png')
    rend(f)
    if z_ == 1:
        assembler(q, f)


if __name__ == '__main__':
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    dict(forge=forge, visage=visage, coudre=coudre, coiffer=coiffer, rendre=rendre, essai=lambda q, spp=24: rendre(q, spp, 640))[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
