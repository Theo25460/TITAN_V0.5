"""Les gestes du Grand Héron de l'attaque, joués sur place, à 20 images par seconde.

Chaque réglage du corps a sa propre ligne de temps : le corps part, le cou suit, la tête et les plumes arrivent après. Les courbes passent par
leurs repères sans les dépasser et s'arrêtent en douceur aux deux bouts. Un geste unique part de la première image d'« attente » et y revient.
"""
import math

import numpy as np

TAU = math.tau
AILE = ('ouvre', 'leve', 'fleche', 'vrille', 'coude', 'poignet', 'souple')
VOIES = [f'pos{i}' for i in range(3)] + [f'corps{i}' for i in range(3)] + ['tangage', 'roulis', 'lacet'] + [f'cou{i}' for i in range(6)] + ['cou_l', 'tete0', 'tete1', 'tete2', 'bec', 'crete', 'queue', 'pattes', 'talon_L', 'talon_R'] \
    + [f'pied_{c}{i}' for c in 'LR' for i in range(3)] + [f'{a}_{c}' for c in 'LR' for a in AILE]
COU = dict(haut=(26, 78, 114, 104, 72, 30), guet=(30, 80, 104, 96, 70, 30), vol=(26, 92, 156, 174, 62, -8), arme=(74, 140, 158, 112, 40, -10), recul=(70, 128, 142, 118, 78, 44),
           fier=(48, 88, 98, 92, 74, 40), rentre=(58, 132, 156, 104, 34, -6))
VISER = [None]                                                                 # posé par heron_village : le cou qui amène la pointe du bec à un endroit
DISTANCE = .60                                                                 # le chemin d'un cycle de marche, en mesures d'oiseau


def plat(**k):
    """Les raccourcis : cou='haut', ouvre=.5 (les deux ailes), pied_L=(x, y, z)."""
    r = {}
    for n, v in k.items():
        if n == 'cou':
            v = COU[v] if isinstance(v, str) else v
        if n in AILE:
            r[n + '_L'] = r[n + '_R'] = v
        elif isinstance(v, (tuple, list, np.ndarray)):
            r.update({f'{n}{i}': float(x) for i, x in enumerate(v)})
        else:
            r[n] = v
    return r


ZERO = {v: 0. for v in VOIES}
REPOS = {**ZERO, **plat(corps=(0, 0, -.012), tangage=-21., cou='haut', tete=(20., 0., 0.), pied_L=(.046, .012, .010), pied_R=(-.046, -.048, .010))}


def assemble(d):
    """Des voies vers la posture que lit poser()."""
    g = lambda n: tuple(d[f'{n}{i}'] for i in range(3))
    return dict(pos=g('pos'), corps=g('corps'), tangage=d['tangage'], roulis=d['roulis'], lacet=d['lacet'], cou=tuple(d[f'cou{i}'] for i in range(6)), cou_l=d['cou_l'], tete=g('tete'), bec=d['bec'], crete=d['crete'], queue=d['queue'],
                pattes=float(np.clip(d['pattes'], 0, 1)), leve={c: float(np.clip(d[f'talon_{c}'], 0, 1)) for c in 'LR'}, pieds={c: np.array(g(f'pied_{c}')) for c in 'LR'}, aile={c: {a: d[f'{a}_{c}'] for a in AILE} for c in 'LR'})


def courbe(T, V, t):
    """Une courbe qui passe par ses repères sans jamais les dépasser, et part et finit à l'arrêt."""
    if t <= T[0]:
        return V[0]
    if t >= T[-1]:
        return V[-1]
    n = len(T)
    h = [T[i + 1] - T[i] for i in range(n - 1)]
    s = [(V[i + 1] - V[i]) / h[i] for i in range(n - 1)]
    m = [0.] * n
    for i in range(1, n - 1):
        if s[i - 1] * s[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / s[i - 1] + b / s[i])
    i = max(k for k in range(n - 1) if T[k] <= t)
    u = (t - T[i]) / h[i]
    return (1 + 2 * u) * (1 - u) ** 2 * V[i] + u * (1 - u) ** 2 * h[i] * m[i] + u * u * (3 - 2 * u) * V[i + 1] - u * u * (1 - u) * h[i] * m[i + 1]


class Piste:
    def __init__(s, duree, debut=None, fin=None):
        s.duree, s.debut, s.fin = duree, debut or REPOS, fin or REPOS
        s.k = {v: [(0., s.debut[v]), (duree, s.fin[v])] for v in VOIES}
        s.plus = []

    def cle(s, t, **k):
        for n, v in plat(**k).items():
            s.k[n] = sorted([q for q in s.k[n] if abs(q[0] - t) > 1e-6] + [(t, v)])
        return s

    def vise(s, t, y, z, bas, base):
        """À cet instant, la pointe du bec est exactement là."""
        s.cle(t, tete0=bas, cou=base)
        return s.cle(t, cou=VISER[0](assemble(s.lire(t)), y, z))

    def lire(s, t):
        d = {v: courbe([q[0] for q in k], [q[1] for q in k], t) for v, k in s.k.items()}
        for f in s.plus:
            for v, x in f(t).items():
                d[v] += x
        return d

    def __call__(s, q):
        return assemble(s.lire(q * s.duree))


def cloche(t, a, b, m=.25):
    """1 au milieu, 0 aux deux bouts, sans à-coup."""
    f = lambda x: (lambda u: u * u * u * (10 - 15 * u + 6 * u * u))(min(max(x, 0), 1))
    return f((t - a) / m) * f((b - t) / m)


# ------------------------------------------------------------------ les boucles
def d_attente(q):
    """Il respire, son cou se tend et se détend ; la tête, elle, ne bouge presque pas : c'est un oiseau."""
    a = TAU * q
    s, s2 = (1 - math.cos(a)) / 2, math.sin(a) ** 2 * math.sin(a / 2)
    d = dict(REPOS)
    for v, x in dict(corps2=.007 * s, corps0=.006 * math.sin(a), tangage=-1.6 * s, roulis=1.2 * math.sin(a), cou0=-3 * s, cou1=-4 * s, cou2=2 * s, cou3=4 * s, cou4=3 * s, tete0=-1.5 * s, tete2=2.5 * math.sin(a), cou_l=3 * math.sin(a), queue=-3 * s2, crete=7 * s2,
                     **plat(leve=1.5 * s, ouvre=.012 * s, souple=1.5 * s2)).items():
        d[v] += x
    return d


def attente(q):
    return assemble(d_attente(q))


def guette(q):
    """La tête tourne d'un coup sec, s'arrête, regarde. Le cou suit avec retard."""
    t = q * 3.
    d = d_attente(q)
    yT, y = [0, .30, .52, 1.20, 1.55, 2.45, 2.80, 3.], [0, 0, 44, 47, -46, -50, 0, 0]
    cT, c = [0, .28, .75, 1.30, 1.85, 2.45, 2.90, 3.], [0, 0, 20, 22, -20, -22, 0, 0]
    d['tete1'] += courbe(yT, y, t)
    d['cou_l'] += courbe(cT, c, t)
    d['tete2'] += courbe(yT, [v * .16 for v in y], t)
    d['crete'] += courbe([0, .3, .5, 1.1, 1.6, 2.3, 3.], [0, 0, 16, 5, 16, 4, 0], t)
    d['tete0'] += courbe([0, .6, 1.2, 1.7, 2.4, 3.], [0, 7, 5, 8, 6, 0], t)
    d['roulis'] -= courbe(cT, [v * .10 for v in c], t)
    return assemble(d)


APPUI = .62


def pas_pied(f):
    """(avance, hauteur, levé) d'un pied. f = 0 : il se pose."""
    f %= 1
    A = DISTANCE * APPUI
    if f < APPUI:
        return -A / 2 + DISTANCE * f, 0., 0.
    u = (f - APPUI) / (1 - APPUI)
    # il quitte et retrouve le sol à la vitesse du sol : aucun coup
    v = DISTANCE * (1 - APPUI)
    y = (1 + 2 * u) * (1 - u) ** 2 * (A / 2) + u * (1 - u) ** 2 * v + u * u * (3 - 2 * u) * (-A / 2) - u * u * (1 - u) * v
    h = math.sin(math.pi * u ** .92) ** 1.5
    return y, .135 * h, min(1, 1.25 * h)


def marche(q):
    """Le pas du héron : une patte se plie haut, se referme, s'ouvre et se pose. La tête attend, puis rattrape le corps."""
    d = dict(REPOS)
    a = TAU * q
    for c, f in (('L', q), ('R', q + .5)):
        y, h, l = pas_pied(f)
        d[f'pied_{c}0'], d[f'pied_{c}1'], d[f'pied_{c}2'], d[f'talon_{c}'] = (.034 if c == 'L' else -.034), y - .012, .010 + h, l
    w = 2 * a
    d['corps2'] = -.052 - .012 * math.cos(w - .5)
    d['corps0'] = .012 * math.sin(a + .35)
    d['corps1'] = .007 * math.sin(w)
    d['tangage'] = -17 + 1.8 * math.sin(w + .6)
    d['roulis'] = -2.6 * math.sin(a + .2)
    d['lacet'] = 2.2 * math.cos(a)
    # la tête : une fois par pas, elle reste en arrière puis se lance
    k = math.sin(w - .3) + .22 * math.sin(2 * w - .6)
    for i, x in enumerate((-9, -12, -5, 3, 8, 6)):
        d[f'cou{i}'] = COU['haut'][i] + (6, 8, 4, 0, -4, -4)[i] + x * k * .8
    d['tete0'] = 22 + 2.0 * math.sin(w + .8)
    d['tete1'] = -2.2 * math.cos(a)
    d['crete'] = 4 * math.sin(w - 1.2)
    d['queue'] = 3 * math.sin(w - .8)
    for c, s in (('L', 1), ('R', -1)):
        d[f'souple_{c}'] = 1.5 * math.sin(w - 1)
        d[f'fleche_{c}'] = .8 * math.sin(w - .9)
    return assemble(d)


VOL = {**ZERO, **plat(corps=(0, 0, 0), tangage=-3., cou='vol', tete=(6., 0, 0), pattes=1., ouvre=1.), **{k: REPOS[k] for k in REPOS if k.startswith('pied')}}


def d_vol(q):
    """Un battement lourd et lent. Le bras mène, la main suit, le bout des plumes plie le dernier ; le corps monte quand l'aile descend."""
    a = TAU * (q - .035 * math.sin(TAU * q))
    d = dict(VOL)
    mont = max(0., -math.sin(a - .25))                                         # en remontant, l'aile se replie un peu
    for v, x in dict(corps2=-.022 * math.cos(a - .55), tangage=1.6 * math.sin(a), cou0=-3 * math.cos(a - .5), cou1=2 * math.cos(a - .5), cou4=2 * math.cos(a - .5), tete0=.6 * math.sin(a), queue=4 * math.sin(a - .6),
                     **plat(leve=9 + 37 * math.cos(a), coude=-3 + 9 * math.sin(a - .15) - 9 * mont, poignet=-3 + 15 * math.sin(a - .45) - 14 * mont, souple=15 * math.sin(a - .75), vrille=4 + 9 * math.sin(a - .2), fleche=-7 * math.sin(a) + 5 * mont, ouvre=-.16 * mont ** 1.5)).items():
        d[v] += x
    return d


def vol(q):
    return assemble(d_vol(q))


def d_plane(q):
    a = TAU * q
    d = dict(VOL)
    for v, x in dict(corps2=.006 * math.sin(a), roulis=2.6 * math.sin(a), tangage=.8 * math.cos(a), cou1=1.5 * math.sin(a - .6), queue=2 + 3 * math.sin(a - .8), tete2=-2 * math.sin(a), **plat(leve=10. + 1.6 * math.cos(a), coude=-5., poignet=-5. + 1.5 * math.cos(a - .6), souple=8. + 2.5 * math.cos(a - 1.1), vrille=2.)).items():
        d[v] += x
    d['poignet_L'] += 2 * math.sin(a - .4)
    d['poignet_R'] -= 2 * math.sin(a - .4)
    return d


def plane(q):
    return assemble(d_plane(q))


# ------------------------------------------------------------------ les gestes uniques
def f_arrivee():
    """Il se cabre, ouvre les ailes contre l'air, lance les pattes devant, bat deux fois, se pose, plie, puis range ses ailes."""
    P = Piste(1.8, debut=d_plane(0))
    P.cle(.42, tangage=-34, corps=(0, .010, 0)).cle(.80, tangage=-50, corps=(0, .035, -.004)).cle(1.10, tangage=-42, corps=(0, .030, -.020)).cle(1.34, tangage=-19, corps=(0, .0, -.095)).cle(1.58, tangage=-20, corps=(0, 0, -.022))
    P.cle(.15, pattes=.98).cle(.70, pattes=.30).cle(1.05, pattes=.0)
    for c, dt in (('L', 0), ('R', .06)):
        P.cle(1.05, **{f'pied_{c}2': .035}).cle(1.18, **{f'pied_{c}2': .010}).cle(.95, **{f'talon_{c}': .25}).cle(1.17, **{f'talon_{c}': 0}).cle(1.18, **{f'pied_{c}{i}': REPOS[f'pied_{c}{i}'] for i in range(2)})
    P.cle(.30, leve=30, vrille=-14, fleche=2).cle(.50, leve=46, vrille=-20, fleche=8, coude=2, poignet=2).cle(.74, leve=2, vrille=-30, fleche=-24, coude=6, poignet=14).cle(.93, leve=38, vrille=-14, fleche=4, coude=-8, poignet=-14).cle(1.16, leve=4, vrille=-22, fleche=-18, coude=5, poignet=10).cle(1.34, leve=20, vrille=-4, fleche=0, coude=0, poignet=-4)
    P.cle(.45, souple=6).cle(.68, souple=24).cle(.90, souple=-8).cle(1.10, souple=20).cle(1.36, souple=0)
    P.cle(.88, ouvre=.90).cle(1.10, ouvre=1.).cle(1.30, ouvre=.94)
    P.cle(.45, cou='arme', tete0=14).cle(.90, cou='recul', tete0=20).cle(1.36, cou='recul', tete0=30).cle(1.62, cou='haut', tete0=20)
    P.cle(.50, queue=-22).cle(1.10, queue=-26).cle(1.45, queue=6)
    P.cle(1.2, crete=0).cle(1.42, crete=22)
    return P


BUT_BEC = (-2.6, 3.2)                                                          # mètres : devant les pieds, au-dessus du sol


def f_coup_bec():
    """Il recule, serre le cou, attend un instant. Puis tout le corps bascule et le bec arrive droit."""
    P = Piste(1.6)
    P.cle(.40, tangage=-30, corps=(0, .062, -.042)).cle(.64, tangage=-32, corps=(0, .070, -.052)).cle(.80, tangage=-5, corps=(0, -.085, -.045)).cle(.92, tangage=-3, corps=(0, -.088, -.050)).cle(1.18, tangage=-17, corps=(0, -.010, -.035))
    P.cle(.44, cou='arme', tete0=8).cle(.65, cou=(80, 148, 164, 112, 34, -16), tete0=4)
    P.cle(.40, ouvre=.16, leve=6).cle(.66, ouvre=.30, leve=14, souple=0).cle(.84, ouvre=.42, leve=22, fleche=10, souple=-6).cle(1.05, ouvre=.30, leve=12, souple=4).cle(1.40, ouvre=.03, leve=1)
    P.cle(.45, crete=20).cle(.66, crete=26).cle(.84, crete=-14).cle(1.0, crete=8)
    P.cle(.70, bec=0).cle(.77, bec=9).cle(.82, bec=1).cle(1.0, bec=6).cle(1.2, bec=0)
    P.cle(.60, queue=10).cle(.84, queue=-16).cle(1.15, queue=2)
    P.vise(.80, *BUT_BEC, 34, (24, 30, 26, 14, 2, -10))
    P.vise(.88, BUT_BEC[0] - .02, BUT_BEC[1] - .10, 36, (24, 30, 26, 14, 2, -10))
    P.cle(1.14, cou=(44, 92, 112, 88, 46, 8), tete0=26)
    P.plus.append(lambda t: dict(tete2=5 * math.sin((t - .82) * 34) * cloche(t, .82, 1.10, .10), roulis=1.2 * math.sin((t - .82) * 34) * cloche(t, .82, 1.10, .10)))
    return P


def f_coup_aile():
    """Il se dresse, ouvre tout grand derrière lui, et ramène l'air devant."""
    P = Piste(1.8)
    P.cle(.45, tangage=-38, corps=(0, .040, -.020)).cle(.68, tangage=-42, corps=(0, .048, -.018)).cle(.92, tangage=-14, corps=(0, -.045, -.062)).cle(1.14, tangage=-14, corps=(0, -.035, -.055)).cle(1.50, tangage=-20, corps=(0, 0, -.016))
    P.cle(.14, ouvre=.12, leve=8).cle(.50, ouvre=1., leve=40, fleche=16, vrille=-8, coude=-4, poignet=-10).cle(.70, ouvre=1., leve=48, fleche=22, vrille=-14, coude=0, poignet=-4)
    P.cle(.92, leve=12, fleche=-38, vrille=-46, coude=6, poignet=12).cle(1.08, leve=-4, fleche=-44, vrille=-34, coude=0, poignet=2, ouvre=1.).cle(1.32, leve=6, fleche=-6, vrille=-6, coude=0, poignet=-4, ouvre=.62).cle(1.62, ouvre=.04, leve=2)
    P.cle(.50, souple=-10).cle(.72, souple=-2).cle(.90, souple=28).cle(1.12, souple=6).cle(1.34, souple=-4)
    P.cle(.50, cou='fier', tete0=12).cle(.72, cou='recul', tete0=14).cle(.96, cou=(30, 74, 96, 78, 40, 6), tete0=20).cle(1.20, cou=(30, 78, 104, 88, 52, 16), tete0=22)
    P.cle(.50, crete=22).cle(.95, crete=24).cle(1.3, crete=4)
    P.cle(.62, bec=0).cle(.88, bec=20).cle(1.14, bec=16).cle(1.36, bec=0)
    P.cle(.60, queue=-14).cle(.94, queue=12).cle(1.3, queue=0)
    return P


def f_repousse():
    """Le coup le surprend : la tête part, le corps suit, une patte recule pour tenir. Il s'ébroue et revient."""
    P = Piste(2.)
    P.cle(.22, tangage=-31, corps=(0, .050, -.030), roulis=-5).cle(.46, tangage=-34, corps=(0, .105, -.060), roulis=5).cle(.80, tangage=-29, corps=(0, .090, -.050), roulis=-2).cle(1.25, tangage=-25, corps=(0, .060, -.036), roulis=0).cle(1.70, tangage=-21, corps=(0, .006, -.016))
    P.cle(.12, cou=(44, 104, 134, 122, 92, 58), tete0=2).cle(.34, cou='recul', tete0=-4, tete1=14, cou_l=10).cle(.60, cou=(74, 134, 148, 116, 70, 34), tete0=8, tete1=-16, cou_l=-8).cle(.86, cou='recul', tete0=14, tete1=10, cou_l=5).cle(1.15, cou=(62, 118, 138, 114, 72, 34), tete0=17, tete1=0, cou_l=0)
    P.cle(.10, ouvre=.06, leve=4).cle(.38, ouvre=.56, leve=34, fleche=-4, vrille=-8).cle(.62, ouvre=.50, leve=14, coude=4, poignet=6).cle(.88, ouvre=.54, leve=30, coude=-4, poignet=-6).cle(1.20, ouvre=.34, leve=14, coude=0, poignet=0).cle(1.65, ouvre=.03, leve=2)
    P.cle(.45, souple=-8).cle(.62, souple=12).cle(.90, souple=-6).cle(1.2, souple=3)
    P.cle(.10, bec=6).cle(.26, bec=24).cle(.70, bec=14).cle(1.0, bec=0)
    P.cle(.30, crete=24).cle(.9, crete=16).cle(1.5, crete=0)
    P.cle(.30, queue=-20).cle(.8, queue=6)
    x, y, z = (REPOS[f'pied_L{i}'] for i in range(3))
    P.cle(.16, pied_L=(x, y, z), talon_L=0).cle(.31, pied_L=(x + .006, y + .085, z + .060), talon_L=.7).cle(.46, pied_L=(x + .010, y + .165, z), talon_L=0)
    P.cle(1.36, pied_L=(x + .010, y + .165, z), talon_L=0).cle(1.54, pied_L=(x + .006, y + .075, z + .075), talon_L=.85).cle(1.72, pied_L=(x, y, z), talon_L=0)
    return P


def f_reprise():
    """Il se ramasse, s'ébroue du bec à la queue, puis se redresse et ouvre les ailes."""
    P = Piste(3.)
    P.cle(.45, tangage=-12, corps=(0, -.004, -.055)).cle(1.15, tangage=-14, corps=(0, 0, -.045)).cle(1.75, tangage=-40, corps=(0, .034, -.006)).cle(2.25, tangage=-41, corps=(0, .036, -.004)).cle(2.70, tangage=-23, corps=(0, .004, -.012))
    P.cle(.45, cou='rentre', tete0=26).cle(1.15, cou='rentre', tete0=22).cle(1.78, cou='fier', tete0=4).cle(2.25, cou=(50, 90, 98, 92, 76, 42), tete0=0).cle(2.70, cou=(30, 80, 110, 102, 72, 32), tete0=18)
    P.cle(.45, ouvre=.05, leve=4).cle(.80, ouvre=.12, leve=9).cle(1.22, ouvre=.12, leve=8).cle(1.75, ouvre=.96, leve=34, fleche=-2, vrille=-10, coude=-4, poignet=-10).cle(2.02, ouvre=1., leve=40, vrille=-12, coude=-2, poignet=-4).cle(2.28, ouvre=.98, leve=36, coude=-3, poignet=-6).cle(2.66, ouvre=.30, leve=14, vrille=0, coude=0, poignet=0).cle(2.90, ouvre=.02, leve=1)
    P.cle(1.55, souple=-14).cle(1.95, souple=8).cle(2.25, souple=4).cle(2.6, souple=-5)
    P.cle(.50, crete=12).cle(.90, crete=26).cle(1.3, crete=20).cle(1.9, crete=24).cle(2.6, crete=6)
    P.cle(1.7, bec=0).cle(1.95, bec=15).cle(2.2, bec=12).cle(2.4, bec=0)
    P.cle(.5, queue=8).cle(1.2, queue=4).cle(1.8, queue=-18).cle(2.5, queue=0)

    def secoue(t):
        k, w = cloche(t, .42, 1.42, .30), TAU * 3.2 * (t - .42)
        r = dict(roulis=7 * k * math.sin(w - .9), tete2=-20 * k * math.sin(w), tete1=9 * k * math.sin(w + .5), cou_l=6 * k * math.sin(w - .4), queue=8 * k * math.sin(w - 1.8))
        for c, s in (('L', 1), ('R', -1)):
            r[f'souple_{c}'] = 5 * k * math.sin(w - 1.6) * s
            r[f'poignet_{c}'] = 4 * k * math.sin(w - 1.4) * s
        return {v: x for v, x in r.items() if v in ZERO}
    P.plus.append(secoue)
    return P


def f_depart():
    """Il plie les pattes, ouvre les ailes, saute, et le premier battement l'emporte."""
    P = Piste(1.6, fin=d_vol(0))
    P.cle(.40, tangage=-16, corps=(0, .012, -.135)).cle(.50, tangage=-20, corps=(0, .010, -.150)).cle(.70, tangage=-36, corps=(0, -.050, .0)).cle(.95, tangage=-26, corps=(0, -.030, .010)).cle(1.30, tangage=-8, corps=(0, -.006, 0))
    P.cle(.12, ouvre=.06, leve=6).cle(.50, ouvre=1., leve=50, fleche=6, vrille=-6, coude=2, poignet=-4).cle(.82, ouvre=1., leve=-26, fleche=-14, vrille=6, coude=2, poignet=8).cle(1.10, ouvre=.82, leve=-2, fleche=4, vrille=-2, coude=-12, poignet=-22)
    P.cle(.44, souple=-10).cle(.68, souple=24).cle(.86, souple=10).cle(1.12, souple=-14)
    P.cle(.45, cou=(46, 104, 126, 96, 46, 8), tete0=14).cle(.72, cou=(34, 72, 84, 70, 44, 20), tete0=6).cle(1.10, cou=(22, 74, 126, 112, 58, 8), tete0=6)
    P.cle(.70, pattes=0).cle(1.10, pattes=.62).cle(1.42, pattes=1.)
    for c in 'LR':
        P.cle(.68, **{f'talon_{c}': 0}).cle(.86, **{f'talon_{c}': .7, f'pied_{c}2': .075}).cle(1.2, **{f'talon_{c}': 1.})
    P.cle(.4, queue=10).cle(.72, queue=-18).cle(1.1, queue=6)
    P.cle(.45, crete=18).cle(.75, crete=-10).cle(1.1, crete=0)
    return P


def gestes():
    return dict(vol=(vol, .9, True), plane=(plane, 2., True), attente=(attente, 4., True), guette=(guette, 3., True), marche=(marche, 1.6, True), arrivee=(f_arrivee(), 1.8, False), coup_bec=(f_coup_bec(), 1.6, False), coup_aile=(f_coup_aile(), 1.8, False),
                repousse=(f_repousse(), 2., False), reprise=(f_reprise(), 3., False), depart=(f_depart(), 1.6, False))
