"""Les gestes du renard et du chat du village : debout, marche, trot, s'asseoir, assis, se coucher, dormir en rond, se laisser caresser.

Chaque patte est posée par son pied : il ne glisse pas. Le corps part d'abord, la tête et la queue suivent avec retard. Les boucles se referment.
"""
import math

import numpy as np
from scipy.interpolate import CubicSpline

from heron_gestes import cloche, courbe

TAU = math.tau
AXE = ('hips', 'spine_1', 'spine_2', 'chest', 'neck_1', 'neck_2', 'head')
QUEUE = tuple(f'tail_{i}' for i in range(1, 6))
PATTES = ('av_L', 'av_R', 'ar_L', 'ar_R')
ZERO = {v: 0. for v in ('x', 'y', 'z', 'souffle', 'yeux', 'queue_sol', 'oreille_L', 'oreille_R', 'oreille_L_tourne', 'oreille_R_tourne')}
ZERO.update({f'{n}_{k}': 0. for n in AXE for k in ('tourne', 'leve', 'penche')})
ZERO.update({f'{n}_{k}': 0. for n in QUEUE for k in ('tourne', 'leve')})
ZERO.update({f'{p}_{k}': 0. for p in PATTES for k in ('x', 'y', 'z', 'angle', 'cap', 'orteils', 'epaule', 'ouvre', 'vers')})


def plat(**k):
    """Raccourcis : queue_leve=(cinq angles), av=dict(…) pour les deux pattes avant, av_L=dict(…) pour une seule."""
    r = {}
    for n, v in k.items():
        if n in ('queue_leve', 'queue_tourne'):
            r.update({f'tail_{i + 1}_{n[6:]}': float(x) for i, x in enumerate(v)})
        elif n in ('av', 'ar'):
            for c, s in (('L', 1), ('R', -1)):
                r.update({f'{n}_{c}_{a}': (s * x if a in ('x', 'cap') else x) for a, x in v.items()})
        elif n in PATTES:
            r.update({f'{n}_{a}': x for a, x in v.items()})
        else:
            r[n] = v
    return r


def etat(base, **k):
    return {**base, **plat(**k)}


def plus(d, **k):
    for n, x in plat(**k).items():
        d[n] += x
    return d


class Suite:
    """Une suite de postures ; chaque réglage a sa ligne de temps, et part et finit à l'arrêt."""

    def __init__(s, duree, cles):
        s.duree, s.k = duree, {v: [(t, d[v]) for t, d in cles if v in d] for v in ZERO}
        s.ajouts = []

    def cle(s, t, **k):
        for n, v in plat(**k).items():
            s.k[n] = sorted([q for q in s.k[n] if abs(q[0] - t) > 1e-6] + [(t, v)])
        return s

    def __call__(s, q):
        t = q * s.duree
        d = {v: courbe([a[0] for a in k], [a[1] for a in k], t) for v, k in s.k.items()}
        for f in s.ajouts:
            plus(d, **f(t))
        return d


def pied(f, A, appui, haut, angles, avance=0.):
    """Le pied dans un cycle, f = 0 : il se pose. Il quitte et retrouve le sol à la vitesse du sol. angles : [(phase, inclinaison)] de l'os au-dessus du pied."""
    f %= 1
    if f < appui:
        y, z = -A / 2 + A * f / appui, 0.
    else:
        u = (f - appui) / (1 - appui)
        v = A / appui * (1 - appui)
        y = (1 + 2 * u) * (1 - u) ** 2 * (A / 2) + u * (1 - u) ** 2 * v + u * u * (3 - 2 * u) * (-A / 2) - u * u * (1 - u) * v
        z = haut * math.sin(math.pi * u ** .85) ** 1.4
    t, a = zip(*angles)
    c = CubicSpline(np.r_[t, 1 + t[0]], np.r_[a, a[0]], bc_type='periodic')
    th = float(c(f))
    lev = 0. if f < appui * .82 else math.sin(math.pi * min(1, (f - appui * .82) / (1 - appui * .82)))
    return y + avance, z, th, lev


def allure(b, q, foulee, appui, phases, haut, rebond, corps):
    """Une allure sur place. foulee : le chemin d'un cycle ; phases : quand chaque patte se pose."""
    d = dict(b['debout'])
    A = foulee * appui
    for p in PATTES:
        av = p[:2] == 'av'
        an = [(0, 26), (appui * .5, 8), (appui, -34), (appui + (1 - appui) * .30, -78), (appui + (1 - appui) * .72, -8)] if av else [(0, 34), (appui * .5, 16), (appui, -26), (appui + (1 - appui) * .35, -30), (appui + (1 - appui) * .75, 26)]
        y, z, th, lev = pied(q - phases[p], A, appui, haut * (1. if av else .82), an, -.012 if av else -.010)
        s = 1 if p[-1] == 'L' else -1
        d[f'{p}_x'] = -s * b['serre']
        d[f'{p}_y'], d[f'{p}_z'], d[f'{p}_angle'] = y, z + .010 * lev * (z < .004), th
        d[f'{p}_orteils'] = -58 * lev if av else -46 * lev
        d[f'{p}_epaule'] = .16 * y if av else .05 * y
    a = TAU * q
    return corps(d, a)


# ------------------------------------------------------------------ les postures de chacun
def postures(nom, K):
    j = K.j
    rn = nom == 'renard'
    k = 1. if rn else .80
    b = dict(serre=.016 if rn else .017)
    neutre = plat(av=dict(angle=13), ar=dict(angle=14))
    b['debout'] = etat({**ZERO, **neutre}, z=-.004, hips_leve=0, neck_1_leve=2, neck_2_leve=2, head_leve=-4,
                       queue_leve=(-20, -14, -6, 6, 8) if rn else (28, 20, 8, -14, -30), queue_tourne=(3, 4, 3, 2, 2), av_L=dict(y=.012), av_R=dict(y=-.012), ar_L=dict(y=-.016, angle=10), ar_R=dict(y=.018, angle=18))
    # assis : la croupe au sol, le dos monte, les pattes avant droites sous le poitrail
    hz = (.150 if rn else .132) - j['hips'][2]
    hy = (.062 if rn else .066) - j['hips'][1]
    b['assis'] = etat(ZERO, y=hy, z=hz, hips_leve=44 if rn else 40, spine_1_leve=10, spine_2_leve=6, chest_leve=2 if rn else 0, neck_1_leve=-6 if rn else 2, neck_2_leve=-14 if rn else -4, head_leve=-40 if rn else -36,
                      queue_sol=1, queue_leve=(-12 if rn else -30, 4 if rn else 12, 5 if rn else 16, 2, 2), queue_tourne=(-50, -46, -44, -40, -34) if rn else (-52, -46, -48, -46, -40),
                      av=dict(x=-.006, y=(-.106 if rn else -.082) - j['toes_L'][1], angle=9), ar=dict(x=.030 if rn else .026, y=(-.062 if rn else -.040) - j['pad_L'][1], z=.001, angle=86, cap=9, ouvre=.55))
    # couché en rond, sur le ventre et un peu sur la hanche ; la tête revient vers la cuisse, la queue ferme le cercle
    b['dort'] = d = etat(ZERO, z=(.106 if rn else .096) - j['hips'][2], hips_tourne=-52, hips_penche=10, spine_1_tourne=50, spine_2_tourne=54, chest_tourne=54, chest_penche=-10, neck_1_tourne=40, neck_2_tourne=32, head_tourne=4, neck_1_leve=-34 if rn else -46, neck_2_leve=6 if rn else 10, head_leve=16 if rn else 22, head_penche=-8,
                         queue_sol=1, queue_leve=(-22 if rn else -30, 10, 6, 6, 0), queue_tourne=(44, 42, 42, 40, 34) if rn else (62, 52, 48, 44, 38), yeux=1, oreille_L=-14, oreille_R=-14)
    ix = K.ix
    R, T = K.poser(d)
    c = T[[ix[n] for n in AXE]][:, :2].mean(0) * .6 + T[[ix[n] for n in QUEUE]][:, :2].mean(0) * .4
    d['x'], d['y'] = -c
    T = T - [*c, 0]
    for q, o, y in (('av', 'chest', (-.105 if rn else -.045) * k), ('ar', 'hips', -.085 * k)):                      # les pieds glissés sous le corps
        f = R[ix[o]] @ [0, 1, 0]
        cap = math.atan2(-f[0], f[1])
        for s, g in (('L', 1), ('R', -1)):
            v = T[ix[o]][:2] + np.array([math.cos(cap) * g * .030 - math.sin(cap) * y, math.sin(cap) * g * .030 + math.cos(cap) * y])
            r = j[('toes_' if q == 'av' else 'pad_') + s]
            d.update(plat(**{f'{q}_{s}': dict(x=v[0] - r[0], y=v[1] - r[1], z=.002, angle=84, cap=math.degrees(cap), vers=.75 if q == 'av' else .55)}))
    b['caresse'] = plat(z=-.060 if rn else .004, neck_1_leve=2, head_leve=2, queue_leve=(26, 16, 8, 0, 0) if rn else (24, 16, 6, 2, 6), av=dict(angle=0), ar=dict(angle=4))
    return b


def gestes(nom, K):
    b = postures(nom, K)
    rn = nom == 'renard'
    k = 1. if rn else .80

    def souffle(d, a, f=1.):
        return plus(d, souffle=.0035 * f * math.sin(a), chest_leve=.5 * f * math.sin(a), neck_1_leve=-.5 * f * math.sin(a - .5))

    def debout(q):
        a, d = TAU * q, dict(b['debout'])
        souffle(d, 2 * a)
        t = q * 4
        plus(d, x=.004 * math.sin(a), head_tourne=courbe([0, .5, .9, 1.9, 2.4, 3.2, 3.6, 4], [0, 0, 24, 26, -14, -16, 0, 0], t), neck_2_tourne=courbe([0, .5, 1.1, 1.9, 2.6, 3.2, 3.8, 4], [0, 0, 9, 10, -6, -6, 0, 0], t),
             oreille_L_tourne=courbe([0, 1.2, 1.35, 1.5, 1.7, 4], [0, 0, 22, 4, 0, 0], t), oreille_R_tourne=courbe([0, 2.7, 2.85, 3.0, 3.2, 4], [0, 0, -22, -4, 0, 0], t),
             queue_tourne=[(3 + 2 * i) * math.sin(a - .5 * i) for i in range(5)], queue_leve=[(1 + i) * math.sin(2 * a - .6 * i) for i in range(5)], yeux=cloche(t, 2.02, 2.24, .08))
        return d

    def c_marche(d, a):
        w = 2 * a
        return plus(d, z=-.008 * k + .0045 * k * math.cos(w + .5), x=.005 * math.sin(a + .6), hips_tourne=3.5 * math.sin(a + .2), spine_1_tourne=-2.5 * math.sin(a), chest_tourne=-3.5 * math.sin(a), hips_penche=2.0 * math.sin(a + .5), chest_penche=-2.5 * math.sin(a + 1.4),
                    hips_leve=.8 * math.sin(w), neck_1_leve=(-10 if rn else -12) + 1.6 * math.sin(w - .8), neck_2_leve=-4 - 1.0 * math.sin(w - 1.2), head_leve=12 - .8 * math.sin(w - .8), head_tourne=2.6 * math.sin(a), neck_1_tourne=1.2 * math.sin(a),
                    queue_leve=[(1.2 + .8 * i) * math.sin(w - .7 * i) + (8, 5, 1, -3, -4)[i] * (1 if rn else .4) for i in range(5)], queue_tourne=[(3 + 1.6 * i) * math.sin(a - .7 * i - .4) - b['debout'][f'tail_{i + 1}_tourne'] for i in range(5)])

    def c_trot(d, a):
        w = 2 * a
        return plus(d, z=.004 * k + .013 * k * math.sin(w + .35), hips_tourne=2.0 * math.sin(a), chest_tourne=-2.6 * math.sin(a), hips_leve=1.2 * math.sin(w + .6), spine_2_leve=-1.0 * math.sin(w + .6), chest_penche=1.4 * math.sin(a),
                    neck_1_leve=(-13 if rn else -16) + 1.5 * math.sin(w - .6), neck_2_leve=-4, head_leve=15 - 2.2 * math.sin(w - .4), head_tourne=1.2 * math.sin(a), oreille_L=-6 + 3 * math.sin(w - 1), oreille_R=-6 + 3 * math.sin(w - 1),
                    queue_leve=[(3.0 + 1.6 * i) * math.sin(w - .8 * i - .6) + ((22, 13, 5, -4, -6) if rn else (-12, -6, 0, 4, 10))[i] for i in range(5)], queue_tourne=[(1.6 + 1.0 * i) * math.sin(a - .7 * i) - b['debout'][f'tail_{i + 1}_tourne'] for i in range(5)])

    def marche(q):
        return allure(b, q, FOULEE[nom]['marche'], .64, dict(ar_L=0., av_L=.24, ar_R=.5, av_R=.74), .040 * k, 0, c_marche)

    def trot(q):
        return allure(b, q, FOULEE[nom]['trot'], .44, dict(ar_L=.03, av_R=0., ar_R=.53, av_L=.5), .062 * k, 0, c_trot)

    def assis(q):
        """Il regarde le village ; une oreille part, puis l'autre ; le bout de la queue bat."""
        a, d, t = TAU * q, dict(b['assis']), q * 6
        souffle(d, 3 * a, 1.1)
        plus(d, head_tourne=courbe([0, .8, 1.3, 2.6, 3.2, 4.8, 5.4, 6], [0, 0, 32, 34, -26, -28, 0, 0], t), neck_2_tourne=courbe([0, .8, 1.5, 2.6, 3.4, 4.8, 5.6, 6], [0, 0, 12, 13, -10, -11, 0, 0], t), head_penche=courbe([0, 3.4, 3.8, 4.6, 5.0, 6], [0, 0, 13, 13, 0, 0], t),
             oreille_L_tourne=courbe([0, 1.7, 1.85, 2.0, 2.2, 6], [0, 0, 26, 4, 0, 0], t), oreille_R_tourne=courbe([0, 4.0, 4.15, 4.3, 4.5, 6], [0, 0, -26, -4, 0, 0], t), yeux=cloche(t, 2.75, 2.97, .08) + cloche(t, 5.0, 5.24, .08),
             queue_leve=(0, 0, 0, 5 * max(0, math.sin(2 * a)) ** 2, 12 * max(0, math.sin(2 * a - .4)) ** 2))
        return d

    def dort(q):
        """Un souffle lent ; une fois par boucle, une oreille frémit."""
        a, d, t = TAU * q, dict(b['dort']), q * 6
        k_ = math.sin(2 * a)
        plus(d, souffle=.006 * k_, spine_1_penche=.8 * k_, z=.0012 * k_, neck_1_leve=.6 * math.sin(2 * a - .5), oreille_L_tourne=courbe([0, 3.0, 3.1, 3.2, 3.3, 3.5, 6], [0, 0, 20, 4, 15, 0, 0], t), queue_leve=(0, 0, 0, 0, 4 * cloche(t, 3.3, 4.2, .35)))
        return d

    def caresse(q):
        """La main passe du cou vers la queue : le dos monte à sa rencontre, puis se rend ; la tête se tend, les yeux se ferment à demi, la queue se dresse."""
        a, d = TAU * q, dict(b['debout'])
        main = -.5 + 1.0 * (lambda u: u * u * (3 - 2 * u))(min(1, q / .62)) if q < .62 else .5
        env = math.sin(math.pi * min(1, q / .62)) if q < .62 else 0.
        f = lambda c_: env * math.exp(-((main - c_) / .32) ** 2)
        plus(d, **b['caresse'])
        plus(d, z=.010 * f(.1), hips_leve=-6 * f(.45), spine_1_leve=5 * f(.3) - 4 * f(-.2), spine_2_leve=4 * f(0), chest_leve=-5 * f(-.4), neck_1_leve=7 * f(-.5) + 2 * math.sin(a), head_leve=9 * f(-.4) - 2 * math.sin(a), head_penche=7 * math.sin(a - .4), head_tourne=6 * math.sin(a),
             oreille_L=-12 - 10 * f(-.5), oreille_R=-12 - 10 * f(-.5), queue_leve=[(9, 7, 4, 2, 2)[i] * f(.5) + 2 * math.sin(a - .5 * i) for i in range(5)], queue_tourne=[(2 + 2 * i) * math.sin(a - .6 * i) for i in range(5)], yeux=.75 + .25 * f(-.2), x=.004 * math.sin(a))
        return d

    # il s'assoit : les pattes arrière avancent d'un pas, la croupe descend, la queue vient autour
    A = Suite(1.4, [(0, debout(0)), (1.4, assis(0))])
    z = lambda t, v: (1 - t) * b['debout'][v] + t * b['assis'][v]
    A.cle(.35, z=z(.12, 'z'), y=z(.10, 'y'), hips_leve=6, head_leve=-8).cle(.95, z=b['assis']['z'] - .003, y=z(1., 'y'), hips_leve=b['assis']['hips_leve'] + 3)
    for c, t in (('L', .10), ('R', .38)):
        A.cle(t, **{f'ar_{c}': {a: b['debout'][f'ar_{c}_{a}'] for a in ('x', 'y', 'z', 'angle', 'orteils')}}).cle(t + .16, **{f'ar_{c}': dict(z=.030 * k, y=z(.35, f'ar_{c}_y'), x=z(.4, f'ar_{c}_x'))}).cle(t + .34, **{f'ar_{c}': dict(z=.001, y=z(.62, f'ar_{c}_y'), x=z(.8, f'ar_{c}_x'))})
    A.cle(1.0, **{f'ar_{c}': dict(z=.001, y=b['assis'][f'ar_{c}_y'], angle=b['assis'][f'ar_{c}_angle'], x=b['assis'][f'ar_{c}_x']) for c in 'LR'})
    for c, t in (('L', .30), ('R', .62)):
        A.cle(t, **{f'av_{c}': {a: b['debout'][f'av_{c}_{a}'] for a in ('x', 'y', 'z')}}).cle(t + .14, **{f'av_{c}': dict(z=.022 * k)}).cle(t + .28, **{f'av_{c}': {a: b['assis'][f'av_{c}_{a}'] for a in ('x', 'y', 'z')}})
    # il se couche : de assis, les coudes descendent, le corps s'enroule, la tête se pose en dernier
    B = Suite(2.6, [(0, assis(0)), (2.6, dort(0))])
    B.cle(1.5, yeux=0).cle(2.5, yeux=1)
    for v in ('neck_1_tourne', 'neck_2_tourne', 'head_tourne', 'head_leve', 'head_penche', 'neck_1_leve', 'neck_2_leve'):
        B.k[v] = [(0, b['assis'][v]), (.6, b['assis'][v]), (2.35, b['dort'][v]), (2.6, b['dort'][v])]
    for v in ('z', 'y', 'x', 'hips_leve', 'hips_tourne'):
        B.k[v] = [(0, b['assis'][v]), (1.7, b['dort'][v]), (2.6, b['dort'][v])]
    return dict(debout=(debout, 4., True, 20), marche=(marche, DUREE[nom]['marche'], True, 30), trot=(trot, DUREE[nom]['trot'], True, 40), assoir=(A, 1.4, False, 20), assis=(assis, 6., True, 20), coucher=(B, 2.6, False, 20), dort=(dort, 6., True, 10), caresse=(caresse, 2.2, True, 20))


FOULEE = dict(renard=dict(marche=.56, trot=.92), chat=dict(marche=.44, trot=.72))   # mètres par cycle
DUREE = dict(renard=dict(marche=.80, trot=.46), chat=dict(marche=.80, trot=.44))
VITESSE = {n: {g: FOULEE[n][g] / DUREE[n][g] for g in FOULEE[n]} for n in FOULEE}
