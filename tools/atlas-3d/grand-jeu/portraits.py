"""Les six portraits que chacun choisit pour son compte : la même personne qu'avant, en volume, avec une vraie peau et un vrai regard.

Le corps et les étoffes viennent de gens.py et d'isaure_corps.py ; ici, ce qui ne se voit que de près : la barbe, les rides, le foulard, la lumière d'un portrait.
usage : portraits.py visage <qui> [spp]        la tête seule, pour juger les traits
        portraits.py coudre <qui>              l'habit et le foulard tombent une fois
        portraits.py rendre <qui> [essai]      $ATLAS_TRAVAIL/portrait-<qui>.png
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import numpy as np
import bpy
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
        corps=dict(sexe='male', muscle=.66, poids=.58, vieux=.42, taille=.56, origines={'caucasian': .82, 'african': .18}),
        traits=[('head/head-rectangular', .35), ('head/head-fat-decr', .30), ('chin/chin-width-incr', .25), ('chin/chin-prominent-incr', .15), ('nose/nose-hump-incr', .45), ('nose/nose-scale-vert-incr', .20),
                ('nose/nose-point-down', .15), ('forehead/forehead-temple-decr', .25), ('neck/neck-scale-horiz-incr', .25), ('eyebrows/eyebrows-trans-forward', .35), ('eyebrows/eyebrows-trans-down', .25),
                ('mouth/mouth-laugh-lines-in', .35), (U + 'mouth-corner-puller', .34), ('ears/l-ear-scale-incr', .15), ('ears/r-ear-scale-incr', .15)]
        + deux('cheek/*-cheek-bones-incr', .45, .38) + deux('cheek/*-cheek-inner-decr', .25) + deux('eyes/*-eye-bag-incr', .55, .48) + deux('eyes/*-eye-scale-incr', .10) + deux('eyes/*-eye-eyefold-down', .10, .18)
        + deux('eyes/*-eye-corner2-down', .15) + deux(U + 'eye-+-opened-up', .30, .22) + deux(U + 'eyebrows-+-extern-up', .10, .22),
        peau=(.33, .180, .112), cheveux=(.022, .0135, .0085), gris=.20, barbe=.62, regard=(.40, -1.0, .02), tete=(24, 4, -3)))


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
    for n, a in (('haut', z), ('front', front), ('oie', oie), ('angle', ang), ('lion', lion)):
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
    A.relief(N, L, b, calc('MULTIPLY', creux, -1.), min(1, .75 * fort), .0016 * fort)
    c0 = b.inputs['Base Color'].links[0].from_socket
    L.new(A.melange(N, L, calc('MULTIPLY', creux, .35 * fort), c0, tuple(np.array(GENS_TON[0]) * (.55, .42, .40))), b.inputs['Base Color'])


GENS_TON = [(.33, .18, .112)]
_racines = I.racines


def racines(s, n, graine=1, recul=0.):
    """Pas un cheveu ne pousse sur l'oreille."""
    P_, M, r = _racines(s, int(n * 1.3), graine, recul)
    E = s.c.V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    y, z = P_[:, 1] - yf, P_[:, 2] - ze
    oreille = ((y - .098) / .024) ** 2 + ((z + .012) / .036) ** 2 < 1
    B = s.c.V[s.c.grp['body']]
    tempe = np.abs(B[(np.abs(B[:, 1] - yf - .072) < .008) & (np.abs(B[:, 2] - ze - .02) < .012), 0]).max()
    k = ~(oreille & (np.abs(P_[:, 0]) > tempe - .004))
    return P_[k][:n], M[k][:n], r


I.racines = racines


# ------------------------------------------------------------------ poils
def barbe(s, ton, gris, n=30000, long=1.0, graine=4):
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
    s.meches('barbe', K[~b_], A.poil(ton, 'barbe', .42), r0=.000055, r1=.00002)
    s.meches('barbe-grise', K[b_], A.poil((.50, .485, .46), 'barbe-grise', .40), r0=.00006, r1=.00002)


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
    ton = D['cheveux']
    te = s.c.T['head'] + [0, 0, .06]
    I.yeux(s, te + unit(D['regard']) * 4)
    I.cils(s, G.poil(tuple(k * .7 for k in ton)), 130)
    I.sourcils(s, A.poil(tuple(k * 1.5 for k in ton), 'sourcil', .45), 1500, 2.1)
    cheveux_courts(s, ton, 95000, .044, .50, 3, D['gris'])
    barbe(s, ton, D['barbe'])
    duvet(s)


def eclairer(k, fort=1.):
    """Une grande source chaude de trois quarts, un contre-jour froid, un peu de ciel : la lumière d'un portrait, pas celle d'un studio."""
    I.scene_neutre()
    I.aire(k + [-.95, -1.25, .75], k, 17 * fort, (1, .80, .60), .75)
    I.aire(k + [1.25, .75, .55], k, 26 * fort, (.60, .80, 1), .45)
    I.aire(k + [.9, -1.6, -.1], k, 3.2 * fort, (.70, .84, 1), 1.2)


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
    I.teinter(s)
    GENS_TON[0] = D['peau']
    rides(s, D.get('rides', .42))
    tete(s, q)
    k = np.array(c.T['head']) + [0, -.03, .045]
    eclairer(k)
    for i, d in enumerate(((.0, -1.75, .02),)):
        camera(tuple(k + d), tuple(k), 200)
        reglages_rendu(640, 640, int(spp))
        rendre(travail(f'portrait-visage-{q}.png'))


if __name__ == '__main__':
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    dict(visage=visage)[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
