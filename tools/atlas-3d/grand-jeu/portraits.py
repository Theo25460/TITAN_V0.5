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
        traits=[('head/head-square', .42), ('head/head-rectangular', .25), ('head/head-scale-horiz-incr', .22), ('chin/chin-width-incr', .35), ('chin/chin-prominent-incr', .20), ('chin/chin-bones-incr', .25),
                ('nose/nose-hump-incr', .40), ('nose/nose-scale-vert-incr', .20), ('nose/nose-scale-horiz-incr', .12), ('forehead/forehead-temple-decr', .20), ('neck/neck-scale-horiz-incr', .40),
                ('eyebrows/eyebrows-trans-forward', .55), ('eyebrows/eyebrows-trans-down', .55), ('mouth/mouth-laugh-lines-in', .50), (U + 'mouth-corner-puller', .42), ('mouth/mouth-upperlip-volume-decr', .30)]
        + deux('cheek/*-cheek-bones-incr', .50, .42) + deux('cheek/*-cheek-volume-decr', .20) + deux('eyes/*-eye-bag-incr', .60, .52) + deux('eyes/*-eye-scale-incr', .16) + deux('eyes/*-eye-eyefold-down', .15, .22)
        + deux('eyes/*-eye-corner2-down', .15) + deux(U + 'eye-+-opened-up', .34, .27),
        peau=(.345, .180, .108), cheveux=(.0105, .0080, .0068), gris=.05, coupe=(1., 9., 130, 1., .004), long=.030, boucle=.22, cils=(80, .0042), sourcil=(.0128, .0010, .0062), barbe=.62, regard=(.46, -1.0, .17), tete=(22, -6, -3),
        chemise=(.052, .044, .038), foulard=(.27, .078, .036), cuir=(.085, .046, .024), fond=('hameau-fond-jeu-soir.exr', (.44, .20, .34), 1.5)))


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
    A.relief(N, L, b, A.bruit(N, L, tc, 430, 4, .7), .42, .0011)              # le grain de la peau, vu de près
    A.relief(N, L, b, A.bruit(N, L, tc, 95, 4, .6), .30, .0016)
    c0 = b.inputs['Base Color'].links[0].from_socket
    t_ = np.array(GENS_TON[0])
    c0 = A.melange(N, L, A.rampe(N, L, A.bruit(N, L, tc, 24, 6, .65), .46, .70, 0, .38), c0, tuple(t_ * (1.12, .74, .66)))      # la peau n'a jamais une seule couleur
    c0 = A.melange(N, L, A.rampe(N, L, A.bruit(N, L, tc, 150, 3, .7), .56, .72, 0, .30), c0, tuple(t_ * (.66, .54, .50)))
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
def barbe(s, ton, gris, n=52000, long=1.0, graine=4):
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
    s.meches('barbe', K[~b_], A.poil(ton, 'barbe', .42), r0=.00007, r1=.000025)
    s.meches('barbe-grise', K[b_], A.poil((.50, .485, .46), 'barbe-grise', .40), r0=.00007, r1=.000025)


def arcade(s, mat, haut=.0140, arc=.0020, large=.0048, n=1500, long=.0078):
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
            z = o[2] + haut + arc * math.sin(min(1, u / .66) * math.pi / 2) - .0065 * max(0, (u - .60) / .40) ** 1.5 + np.clip(r.normal(0, .42), -1, 1) * l_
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
    ton = D['cheveux']
    te = s.c.T['head'] + [0, 0, .06]
    I.yeux(s, te + unit(D['regard']) * 4)
    I.cils(s, G.poil(tuple(k * .7 for k in ton)), *D.get('cils', (170, .0066)))
    arcade(s, A.poil(tuple(k * 1.6 for k in ton), 'sourcil', .45), *D['sourcil'])
    cheveux_courts(s, ton, 120000, D['long'], D.get('boucle', .5), 3, D['gris'], *D.get('coupe', ()))
    if D.get('coupe'):                                                        # le bord du cuir chevelu : des cheveux fins et rares, jamais une ligne
        cheveux_courts(s, tuple(k * 1.6 for k in ton), 5000, .015, .2, 13, .1, 1., 6., 60, 1., -.009)
    if D.get('barbe') is not None:
        barbe(s, ton, D['barbe'])
    duvet(s)


def eclairer(k, fort=1.):
    """Le soleil bas vient de là où il regarde ; un ciel froid dans le dos accroche les cheveux et l'épaule ; la forge chauffe à peine l'autre joue."""
    I.scene_neutre()
    I.aire(k + [1.25, -1.05, .62], k, 34 * fort, (1, .76, .52), .42)
    I.aire(k + [-1.05, .85, .70], k, 15 * fort, (.62, .88, 1), .45)
    I.aire(k + [-1.3, -.9, -.35], k, 5.5 * fort, (1, .46, .18), .55)
    I.aire(k + [.25, -1.9, .55], k, 3.4 * fort, (.86, .92, 1), .42)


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
    rides(s, D.get('rides', .62))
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
    i = int(len(Q_) * .715)
    P.boucle(Q_[i] + N_[i] * .004, N_[i], T_[i], large, .046, laiton, .0030)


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
    for x in (.105, -.105):
        sangle(s, x, peau_, s.laiton, fil)
    GENS_TON[0] = D['peau']
    rides(s, D.get('rides', .62))
    tete(s, q)
    G.finir(s, f'portrait-{q}')
    np.save(travail(f'portrait-{q}.npy'), np.array(s.c.T['head']))


def decor(q, k):
    """Derrière, très flou : l'atelier et sa braise à gauche, les montagnes du soir à droite."""
    import OpenEXR
    from scipy.ndimage import gaussian_filter
    D = GENS[q]
    c = OpenEXR.File(travail(D['fond'][0]), separate_channels=True).parts[0].channels
    e = np.stack([np.asarray(next(x for n, x in c.items() if n.split('.')[-1] == k_).pixels, np.float32) for k_ in 'RGB'], -1)
    h, w = e.shape[:2]
    x0, y0, l_ = (int(v * u) for v, u in zip(D['fond'][1], (w, h, w)))
    im = e[y0:y0 + l_, x0:x0 + l_]
    n = 512
    im = im[(np.linspace(0, len(im) - 1, n)).astype(int)][:, (np.linspace(0, im.shape[1] - 1, n)).astype(int)]
    v, u = np.mgrid[0:1:n * 1j, 0:1:n * 1j]
    r = np.random.default_rng(3)
    mur = np.clip((.27 + .03 * np.sin(v * 13) - u) / .05, 0, 1)[..., None]
    pierre = (.030 + .018 * gaussian_filter(r.normal(0, 1, (n, n)), 14) * 14)[..., None] * np.array([1.25, 1., .80])
    im = im * (1 - mur) + pierre * mur
    for x, y, t, f in ((.13, .80, .075, 3.2), (.05, .70, .035, 1.6), (.21, .90, .03, 2.2), (.27, .76, .012, 2.0), (.08, .57, .010, 1.4)):      # la forge, puis des lampes
        im += (np.hypot(u - x, v - y) < t)[..., None] * np.array([1, .42, .10]) * f
    im = gaussian_filter(im, (5, 5, 0))
    im += .10 * gaussian_filter(im, (60, 60, 0)) * [1.6, 1, .6]
    t = bpy.data.images.new('decor', n, n, float_buffer=True)
    t.pixels.foreach_set(np.dstack([im, np.ones((n, n))])[::-1].astype(np.float32).ravel())
    t.pack()
    bpy.ops.mesh.primitive_plane_add(size=2, location=tuple(k + [0, 2.2, 0]), rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    m = bpy.data.materials.new('decor')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    a, b, z = (N.new('ShaderNode' + g) for g in ('TexImage', 'Emission', 'OutputMaterial'))
    a.image = t
    b.inputs[1].default_value = D['fond'][2]
    L.new(a.outputs[0], b.inputs[0])
    L.new(b.outputs[0], z.inputs[0])
    o.data.materials.append(m)
    for v_ in ('visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission'):
        setattr(o, v_, False)
    return o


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
    o = decor(q, vise)
    d = 2.6
    mm = 36 * d / .50                                                          # 50 cm de haut dans l'image : la tête et les épaules
    larg = .50 * (d + 2.2) / d
    o.scale = (larg / 2 * 1.02,) * 3
    z_ = float(os.environ.get('GROS', 1))                                      # pour regarder de près
    vise = vise if z_ == 1 else k + np.array([.01, 0, -.012])
    camera(tuple(vise + [0, -d, .02]), tuple(vise), mm * z_)
    reglages_rendu(int(cote), int(cote), int(spp))
    rend(travail(f'portrait-{q}{"-essai" if int(cote) < 1280 else ""}.png'))


if __name__ == '__main__':
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    dict(visage=visage, coudre=coudre, coiffer=coiffer, rendre=rendre, essai=lambda q, spp=24: rendre(q, spp, 640))[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
