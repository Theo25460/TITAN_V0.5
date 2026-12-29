"""Les gestes des habitants du village vu de haut : lever la tête vers le ciel et saluer (tous), et le métier de chacun des six derniers venus.

Repère des gestes : celui du jeu, en mètres, pieds à l'origine, x vers la gauche de la personne, y en haut, z devant elle.
Un outil se place par le point qu'il doit toucher : la main est calculée ensuite, sur le squelette léger du jeu. L'outil touche donc vraiment son ouvrage.
Tout métier est une boucle ; « ciel » et « ciel_assis » partent de la première image de « debout » ou d'« assis » et y reviennent.
"""
import math

import numpy as np
from scipy.interpolate import PchipInterpolator

import temps_reel as TR
from corps import rot, X, Y, Z

TAU, OBLIQUE = math.tau, math.radians(22)                                      # un manche passe de biais dans la main, jamais d'équerre
uni = lambda v: np.asarray(v, float) / np.linalg.norm(v)
doux = lambda q: (q := min(1., max(0., q))) * q * (3 - 2 * q)
V = lambda x, y, z: np.array([x, -z, y], float)                                # du jeu vers Blender
MONDE, FIN, TOUCHE, B = {}, {}, {}, None                                                 # l'échelle et le sol ; le squelette du jeu ; le module habitants_village
NEUFS = ('ruben', 'solene', 'basile', 'thais', 'cyprien', 'maia', 'nine', 'aventurier_1', 'aventurier_2', 'voutee')


def preparer(module, v, LB, TB):
    """À faire une fois par personne, avant de calculer ses gestes."""
    global B
    import isaure_corps as I
    B = module
    c = v.c
    MONDE[v.nom] = c.ech, v.sol
    f = lambda k: B.NOMS.index('fingers_2_' + k)
    FIN[v.nom] = dict(LB=LB, TB=TB, N={}, doigt={(k, n): LB[f(k)].T @ (c.point(f'finger{n}-3.{k}', c.bout[f'finger{n}-3.{k}']) - TB[f(k)]) for k in 'RL' for n in (2, 3, 4)}, off={k: c.L[f'wrist.{k}'].T @ (I.poignee(c, k) - c.T[f'wrist.{k}']) for k in 'RL'})


def metre(qui, q):
    e, s = MONDE[qui]
    return np.array([q[0], -q[2], q[1]], float) / e + [0, 0, s]


def en_metres(qui, b):
    e, s = MONDE[qui]
    b = (np.asarray(b) - [0, 0, s]) * e
    return np.array([b[0], b[2], -b[1]])


def rig(c, qui):
    """La posture telle que le jeu la verra : 28 os rigides."""
    f = FIN[qui]
    L, T = TR.etat(c)
    L, T = L[B.PRIS], T[B.PRIS].copy()
    for i, p in enumerate(B.PARENTS):
        if p is not None and B.NOMS[i] != 'hips':
            T[i] = T[p] + L[p] @ f['LB'][p].T @ (f['TB'][i] - f['TB'][p])
    return L, T


def main_(k):
    return B.NOMS.index('hand_' + k)


def vers_le_point(c, p, k, qui, but, ou, tours=4):
    """Déplace la main jusqu'à ce que ou(L, T) soit au point but."""
    p.setdefault(f'main_vers.{k}', np.array(but, float))
    for _ in range(tours):
        c.poser(p)
        L, T = rig(c, qui)
        p[f'main_vers.{k}'] = p[f'main_vers.{k}'] + (but - ou(L, T))
    c.poser(p)
    return p


def saisir(c, p, k, qui, but, u, hd, coude=None, pointe=(0, 0, 0), doigts=None):
    """La main k ferme le poing sur un manche. u : le manche, du petit doigt vers le pouce ; hd : vers où vont les phalanges ; pointe : le point de l'outil (dans son repère) qui doit être en but, en mètres."""
    u = uni(V(*u))
    h = V(*hd)
    h = uni(h - (h @ u) * u)
    n = np.cross(u, h) if k == 'R' else np.cross(h, u)
    p[f'paume.{k}'] = (h * math.cos(OBLIQUE) + u * math.sin(OBLIQUE), n)
    p[f'doigts.{k}'], p[f'pouce.{k}'] = B.POING if doigts is None else doigts, B.POUCE
    p[f'coude.{k}'] = V(*(coude or ((-.9 if k == 'R' else .9), -.6, -.5)))
    x = -n if k == 'R' else n
    F = np.stack([x, np.cross(u, x), u], 1)                                    # le repère de l'outil : celui de son nœud manche_R ou manche_L
    e = MONDE[qui][0]
    q = np.array([pointe[0], -pointe[2], pointe[1]]) / e
    prise = metre(qui, but) - F @ q
    vers_le_point(c, p, k, qui, prise, lambda L, T: T[main_(k)] + L[main_(k)] @ FIN[qui]['off'][k])
    L, _ = rig(c, qui)
    FIN[qui]['N'][k] = L[main_(k)].T @ F
    return p


def toucher(c, p, k, qui, but, hd, n, coude=None, doigts=None, doigt=3):
    """Le bout d'un doigt arrive au point but. n : la normale de la paume."""
    p[f'paume.{k}'] = (uni(V(*hd)), uni(V(*n)))
    p[f'doigts.{k}'] = B.G.LIBRE if doigts is None else doigts
    p[f'coude.{k}'] = V(*(coude or ((-.9 if k == 'R' else .9), -.6, -.5)))

    i = B.NOMS.index('fingers_2_' + k)                                           # dans le jeu les doigts n'ont que deux os : c'est ce bout-là qui doit toucher
    d = FIN[qui]['doigt'][k, doigt]
    bout = lambda L, T: T[i] + L[i] @ d
    return vers_le_point(c, p, k, qui, metre(qui, but), bout)


def corps(c, qui, dos=0., tourne=0., tete=0., cote=0., penche=0., bas=0., avance=0., glisse=0., ecart=.13, pas=.09, bassin=None):
    """Debout au travail. dos, tete : degrés vers l'avant ; tourne : vers la gauche ; penche : sur le côté ; bas, avance, glisse : le bassin, en mètres."""
    e = MONDE[qui][0]
    b = dos * .38 if bassin is None else bassin
    p = {'bassin': rot(Z, tourne * .35) @ rot(X, b), 'thorax': rot(Z, tourne) @ rot(Y, penche) @ rot(X, dos), 'tete': rot(Z, tourne * .6 + cote) @ rot(X, tete), 'origine': np.array([glisse, -avance, -bas - .012]) / e}
    return B.H_.campe(c, p, ecart / e, pas / e)


def hanche(c, p, k, qui, y=None):
    """La main libre sur la hanche."""
    sg = 1 if k == 'L' else -1
    H = B.TAILLE[qui]
    return toucher(c, p, k, qui, (sg * (.15 if qui != 'basile' else .22), y or .575 * H, .085), (-sg * .55, -.30, .80), (-sg * .9, 0, -.5), (sg * 1., -.05, -.55), B.G.REPOS + 6)


class Voie:
    """Des clés dans la boucle ; entre deux, une courbe qui ne dépasse jamais et s'arrête en douceur aux extrêmes."""
    def __init__(s, *cles):
        t = np.array([k[0] for k in cles], float)
        A = np.array([np.concatenate([np.atleast_1d(np.asarray(q, float)) for q in k[1:]]) for k in cles])
        s.f = PchipInterpolator(np.r_[t - 1, t, t + 1], np.r_[A, A, A])

    def __call__(s, t):
        return s.f(t % 1)


def trois(v):
    return v[:3], v[3:6], v[6:9]


# ------------------------------------------------------------------ tous : le ciel
def ciel_(c, t, al, qui, base):
    """La tête se lève vers celui qui regarde d'en haut, la main gauche salue, puis chacun reprend. La droite garde ce qu'elle tient."""
    p = base(c, t, al, qui)
    r = doux(t / .15) * (1 - doux((t - .83) / .17))
    q = doux((t - .07) / .15) * (1 - doux((t - .52) / .17))
    nod = math.sin(math.pi * min(1, max(0, (t - .66) / .12))) ** 2
    s = math.sin(TAU * 3 * (t - .20) / .34) * doux((t - .19) / .05) * (1 - doux((t - .48) / .06))
    p['thorax'] = np.asarray(p['thorax']) @ rot(X, -7 * r)
    p['tete'] = np.asarray(p['tete'])
    k = (p['tete'] @ -Y)
    az = math.degrees(math.atan2(k[0], -k[1]))
    haut = math.degrees(math.asin(np.clip(k[2], -1, 1)))
    voulu = 33 - 9 * nod - (6 if qui == 'anselme' else 0)
    p['tete'] = rot(Z, az * (1 - .85 * r)) @ rot(Y, 3 * r) @ rot(X, -(haut * (1 - r) + voulu * r))
    c.poser(p)
    e = c.T['upperarm01.L']
    m0 = c.T['wrist.L'].copy()
    large = .36 if qui in ('marthe', 'gil', 'maia', 'cyprien') else .30
    haut_ = np.array([e[0] + large - .17 + .075 * s, e[1] - .15, e[2] + .23 + .015 * abs(s)])
    arc = np.array([.16, -.12, 0]) * math.sin(math.pi * q)
    if q > 1e-4:
        h0, n0 = c.L['wrist.L'] @ (c.L0L if hasattr(c, 'L0L') else np.eye(3))[:, 0] * 0 + _hd(c, 'L'), _n(c, 'L')
        p['main_vers.L'] = m0 * (1 - q) + haut_ * q + arc
        a = p.get('coude.L')
        p['coude.L'] = np.asarray(a if a is not None else (.35, 1., -.3), float) * (1 - q) + np.array([1., .25, -.75]) * q
        p['paume.L'] = (uni(h0 * (1 - q) + np.array([.42 * s + .10, -.10, 1.]) * q), uni(n0 * (1 - q) + np.array([-.05, -1., .22]) * q))
        d0 = np.asarray(p.get('doigts.L', B.G.REPOS), float)
        p['doigts.L'] = d0 * (1 - q) + np.asarray(B.G.LIBRE) * .45 * q
        p['ecart.L'] = 6 * q
    return p


def _hd(c, k):
    """La direction des doigts, puis la normale de la paume, dans la posture en cours."""
    q = c.tete[f'finger3-1.{k}'] - c.tete[f'wrist.{k}']
    return c.L[f'wrist.{k}'] @ uni(q)


def _n(c, k):
    sg = 1 if k == 'L' else -1
    h0 = uni(c.tete[f'finger3-1.{k}'] - c.tete[f'wrist.{k}'])
    return c.L[f'wrist.{k}'] @ uni(np.cross(c.tete[f'finger2-1.{k}'] - c.tete[f'finger5-1.{k}'], h0) * -sg)


def ciel(c, t, al, qui=''):
    return ciel_(c, t, al, qui, lambda c, t, al, q: B.LISTE['debout'][0](c, t, al, q))


def ciel_assis(c, t, al, qui=''):
    return ciel_(c, t, al, qui, B.LISTE['assis'][0] if qui != 'nine' else assise)


# ------------------------------------------------------------------ Ruben, le guetteur
def bouche(c, qui, devant=0.):
    E = c.V[c.grp['helper-l-eye']]
    V_ = c.V[c.grp['body']]
    z = E[:, 2].mean() - .077
    y = V_[(np.abs(V_[:, 0]) < .01) & (np.abs(V_[:, 2] - z) < .012)][:, 1].min()
    return c.point('head', np.array([0, y - devant, z]))


def oeil(c, k, devant=0.):
    E = c.V[c.grp[f'helper-{k}-eye']]
    return c.point('head', np.array([E[:, 0].mean(), E[:, 1].min() - devant, E[:, 2].mean()]))


def cor(c, t, al, qui=''):
    """Il lève le cor, prend son souffle, souffle longtemps, le rabaisse et écoute."""
    q = doux(t / .20) * (1 - doux((t - .74) / .20))
    s = doux((t - .24) / .06) * (1 - doux((t - .66) / .08))
    a = doux((t - .12) / .12) * (1 - s)
    p = corps(c, qui, dos=2 - 7 * a * q - 5 * s, tete=3 - 13 * q - 5 * s, tourne=10 * q - 12 * doux((t - .80) / .08) * (1 - doux((t - .92) / .08)), bas=.01 * s, pas=.12)
    hanche(c, p, 'L', qui)
    c.poser(p)
    m = en_metres(qui, bouche(c, qui, .004))
    u = uni((.20, .42, 1.))
    haut_, bas_ = m, np.array([-.27, .52 * B.TAILLE[qui], .20])
    but = bas_ * (1 - q) + haut_ * q + np.array([-.05, 0, .16]) * math.sin(math.pi * q)
    d = uni(np.array([.15, .25, 1.]) * (1 - q) + u * q)
    return saisir(c, p, 'R', qui, but, d, (.45, .80, -.25), (-1., -.9, .1), (0, -.13 * q, 0))


def longue_vue(c, t, al, qui=''):
    """L'œil au bout de la longue-vue, il balaie lentement l'horizon ; au milieu il s'arrête sur quelque chose."""
    x = PchipInterpolator((0, .30, .46, .78, .92, 1), (-20, 8, 8, 24, -6, -20))(t)
    p = corps(c, qui, dos=1, tete=-3 + 2 * math.sin(TAU * t), tourne=float(x), pas=.13)
    c.poser(p)
    o = en_metres(qui, oeil(c, 'r', .020))
    f = c.L['head'] @ -Y
    f = np.array([f[0], f[2], -f[1]])
    saisir(c, p, 'R', qui, o, -f, (.35, 1, 0), (-1, -.7, .15), (0, .055, 0))
    return saisir(c, p, 'L', qui, o + f * .36, -f, (-.35, 1, 0), (.7, -1, .3))


def chauffer(c, t, al, qui=''):
    """Les mains au-dessus du brasero, puis il les frotte l'une contre l'autre."""
    r = doux((t - .40) / .10) * (1 - doux((t - .76) / .12))
    s = math.sin(TAU * 6 * (t - .5) / .36) * doux((t - .48) / .05) * (1 - doux((t - .70) / .05))
    p = corps(c, qui, dos=13 + 2 * math.sin(TAU * t), tete=20 - 8 * math.sin(TAU * t - 1), pas=.10, bas=.03)
    for k, sg in (('R', -1), ('L', 1)):
        ouvert, joint = np.array([sg * .125, 1.045 + .012 * math.sin(TAU * t * 2 + sg), .50]), np.array([sg * .012, 1.12, .40 + sg * .035 * s])
        p[f'paume.{k}'] = (uni(V(*(np.array([-sg * .1, .12, 1]) * (1 - r) + np.array([-sg * .25, .55, 1]) * r))), uni(V(*(np.array([0, -1, .18]) * (1 - r) + np.array([-sg * 1., -.1, .1]) * r))))
        p[f'doigts.{k}'] = B.G.LIBRE * (1 - .4 * r)
        p[f'coude.{k}'] = V(sg * .8, -1, -.2)
        q = ouvert * (1 - r) + joint * r
        vers_le_point(c, p, k, qui, metre(qui, q), lambda L, T, k=k: T[main_(k)] + L[main_(k)] @ FIN[qui]['off'][k])
    return p


def entailler(c, t, al, qui=''):
    """Au couteau, il ajoute une encoche au poteau de guet : trois copeaux, puis il passe le pouce dessus et regarde."""
    k_ = (t * 1.5) % .5 / .5 if t < .666 else 0                               # deux passes par tiers de boucle
    pousse = doux(k_ / .55) if k_ < .55 else 1 - doux((k_ - .55) / .45)
    leve = math.sin(math.pi * max(0, (k_ - .55) / .45)) if t < .666 else math.sin(math.pi * (t - .666) / .334) ** .8
    p = corps(c, qui, dos=9, tete=24 - 4 * leve, tourne=-3 + 3 * pousse, pas=.12)
    saisir(c, p, 'L', qui, (.055, 1.28, .435), (0, 1, -.05), (-.55, 0, 1), (1, -.7, .1))
    y = 1.17 - .10 * pousse
    but = np.array([-.036 - .055 * leve, y + .02 * leve, .430 - .10 * leve])      # le fil de la lame glisse sur la face du poteau
    return saisir(c, p, 'R', qui, but, (.62, .10 - .25 * pousse, .55), (.55, -.25, .8), (-1, -.55, -.2), (0, .135, 0))


# ------------------------------------------------------------------ Solène, la guérisseuse
def piler(c, t, al, qui=''):
    """Trois coups droits, puis le pilon tourne au fond du mortier."""
    x = t * 2
    if x < 1:
        k = (x * 3) % 1
        h = .070 * (doux(k / .62) if k < .62 else 1 - ((k - .62) / .38) ** 2)
        a, r = 0., 0.
    else:
        h, a, r = 0., TAU * 3 * doux(x - 1), .030 * math.sin(math.pi * (x - 1)) ** .7
    p = corps(c, qui, dos=15 + 40 * h * .3 + 2 * math.sin(a) * r / .03, tete=33, tourne=-2, pas=.10, bas=.02 - .15 * h)
    saisir(c, p, 'L', qui, (.098, .985, .375), (.25, 1, -.2), (-.4, .1, 1), (1, -.45, -.2), doigts=B.G.REPOS + 14)
    fond = np.array([.0 + r * math.cos(a), .905 + h, .43 + r * math.sin(a)])
    return saisir(c, p, 'R', qui, fond, (-.10 - 1.6 * r * math.cos(a), 1, -.16 - 1.6 * r * math.sin(a)), (.35, .0, 1), (-1, -.15, -.3), (0, -.125, 0))


def verser(c, t, al, qui=''):
    """La cruche se penche, l'eau tombe dans le bol, la cruche se relève."""
    q = doux((t - .10) / .24) * (1 - doux((t - .66) / .22))
    p = corps(c, qui, dos=10 + 4 * q, tete=26 + 4 * q, tourne=6 * q, penche=-2 * q, pas=.10)
    toucher(c, p, 'L', qui, (.165, .945, .435), (-.30, -.10, 1), (-1, -.05, -.25), (1, -.5, -.2), B.G.REPOS + 8)
    a = math.radians(12 + 62 * q)
    u = np.array([.10 * q, math.cos(a), math.sin(a)])
    h = np.array([.12, -math.sin(a), math.cos(a)])
    bec = np.array([-.11, 1.175, .37]) * (1 - q) + np.array([.055, 1.085, .425]) * q + np.array([0, .05, 0]) * math.sin(math.pi * q)
    return saisir(c, p, 'R', qui, bec, u, h, (-1, -.25 + .3 * q, -.35), (0, .085, -.155))


def cueillir(c, t, al, qui=''):
    """Accroupie, elle tient les tiges, coupe d'un petit coup de serpe, pose le brin dans le panier."""
    e = MONDE[qui][0]
    ch = c.tete['foot.L'][2]
    pose = doux((t - .46) / .16) * (1 - doux((t - .72) / .20))
    coupe = math.sin(math.pi * min(1, max(0, (t - .24) / .14)))
    p = {'bassin': rot(X, 36), 'thorax': rot(Z, 16 * pose + 8 * coupe - 3) @ rot(X, 62 - 10 * pose), 'tete': rot(Z, 26 * pose) @ rot(X, 50 - 8 * pose), 'origine': np.array([0, .15, -.47]) / e}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = np.array([sg * .15, .02 + .07 * sg, 0]) / e + [0, 0, ch], ((sg * .3, -1, 0), Z), (sg * .52, -1, .2)
    tige = np.array([.035, .30, .53])
    panier = np.array([.40, .36, .34])
    leve = np.array([0, .16, -.03]) * math.sin(math.pi * pose)
    q = tige * (1 - pose) + panier * pose + leve
    saisir(c, p, 'L', qui, q, (-.12, 1, .12), (-.45 + .9 * pose, -.35, 1), (1, -.1, -.3), doigts=B.POING * .8)
    lame = np.array([.040 - .10 * (1 - coupe), .185 + .04 * (1 - coupe), .530 - .05 * (1 - coupe)])
    lame = lame * (1 - .8 * pose) + np.array([-.13, .28, .46]) * .8 * pose
    return saisir(c, p, 'R', qui, lame, (.45, -.25, .85), (.75, -.55, -.05), (-1, .1, -.2), (0, .185, 0))


def bander(c, t, al, qui=''):
    """Elle roule une bande de toile : la gauche tient le rouleau, la droite tourne autour en tirant la bande."""
    a = -TAU * 3 * t
    s = .5 + .5 * math.sin(TAU * t)
    p = corps(c, qui, dos=8, tete=27 + 2 * math.sin(a), tourne=2 * math.sin(TAU * t), pas=.09)
    o = np.array([.045, 1.085 + .008 * s, .385])
    saisir(c, p, 'L', qui, o, (-1, .12, .05), (0, .28, 1), (1, -.75, -.1), doigts=B.POING * .72)
    q = o + np.array([-.085, .050 * math.sin(a), .010 + .050 * math.cos(a)])
    return toucher(c, p, 'R', qui, q, (.95, .10, .35), (.2, -1 + .3 * math.sin(a), -.35), (-1, -.65, -.1), B.G.REPOS + 14, 2)


# ------------------------------------------------------------------ Basile, l'aubergiste
def tonneau(c, t, al, qui=''):
    """Penché vers le tonneau, il ouvre le robinet, laisse couler, referme, lève la chope et la regarde."""
    ouvre = doux((t - .14) / .07) * (1 - doux((t - .50) / .07))
    leve = doux((t - .62) / .14) * (1 - doux((t - .84) / .16))
    p = corps(c, qui, dos=24 - 19 * leve, tete=30 - 26 * leve, tourne=3 + 8 * leve, bas=.13 * (1 - .75 * leve), avance=-.06, ecart=.17, pas=.12, bassin=14 - 10 * leve)
    chope = np.array([.02, .600, .555]) * (1 - leve) + np.array([.20, 1.22, .46]) * leve
    saisir(c, p, 'L', qui, chope, (-.10 * leve, 1, .16 * ouvre), (-1., -.05, .55), (1, -.55, -.1), (.0, .0, -.085))
    robinet = np.array([-.012, .795, .560])                                    # le bout de la clé tourne d'un quart de tour, la main avec elle
    g = ouvre * 1.2
    clef = robinet + np.array([-.045 * math.sin(g), .045 * math.cos(g), -.01])
    libre = np.array([-.24, .90, .33])
    k = 1 - doux((t - .60) / .08) * (1 - doux((t - .95) / .05)) if t < .95 else doux((t - .86) / .12)
    k = (1 - doux((t - .58) / .10)) if t < .75 else doux((t - .84) / .16)
    return toucher(c, p, 'R', qui, libre * (1 - k) + clef * k, (.45, -.30, 1), (.35, -1, -.2), (-1, -.25, -.3), B.G.REPOS + 10, 2)


def remuer(c, t, al, qui=''):
    """La grande cuillère fait le tour de la marmite ; tout le buste tourne avec elle."""
    a = TAU * t * 2
    x, z = .115 * math.sin(a), .115 * math.cos(a)
    p = corps(c, qui, dos=11 + 3 * math.cos(a), tete=25, tourne=5 * math.sin(a), penche=2 * math.sin(a), glisse=.012 * math.sin(a), avance=.012 * math.cos(a) - .03, ecart=.17, pas=.12)
    hanche(c, p, 'L', qui)
    fond = np.array([.01 + x, .545, .64 + z])
    u = uni(np.array([-.10 + x * .42, 1.115, .395 + z * .42]) - fond)
    return saisir(c, p, 'R', qui, fond, u, (.55, .05, 1), (-1, -.45, -.3), (0, -.63, 0))


# la pelle à pain : le bout, la main gauche le long du manche (mesurée depuis le bout), le tour du buste, le penché
PELLE = Voie((.00, (1.20, .85, .94), 1.02, 37, 15), (.05, (1.335, .82, 1.00), 1.04, 41, 19), (.10, (1.335, .875, 1.00), 1.04, 41, 18), (.27, (.02, 1.02, 1.00), .74, 0, 4), (.31, (.0, .985, 1.00), .74, -2, 5),
             (.43, (.0, .918, 1.48), .98, 3, 17), (.455, (.0, .905, 1.49), .98, 3, 18), (.49, (.0, .915, 1.24), .88, -2, 8), (.58, (-.02, 1.0, .98), .74, -6, 2), (.72, (-.02, 1.02, .97), .74, -4, 3), (.92, (1.10, .93, .92), 1.02, 34, 13))


def enfourner(c, t, al, qui=''):
    """La pelle glisse sous un pâton de la planche, tourne vers le four, entre d'un long mouvement du dos et ressort d'un coup sec : le pain reste. Il se penche pour voir s'il cuit."""
    q = PELLE(t)
    m, a, tour, dos = q[:3], q[3], q[4], q[5]
    voir = doux((t - .57) / .06) * (1 - doux((t - .72) / .08))
    p = corps(c, qui, dos=dos + 9 * voir, tete=16 + 8 * voir - 4 * (tour > 20), cote=10 * doux((t - .02) / .04) * (1 - doux((t - .12) / .06)), tourne=tour, bas=.02 + .05 * voir, avance=.02 + .004 * (dos - 10), ecart=.17, pas=.20)
    L_ = 1.30
    epaule = rot(Z, tour) @ np.array([-.20, 0, 0])                                 # la main droite part de la hanche, du côté où le buste se tourne
    butee = np.array([epaule[0], 1.03, -epaule[1]])
    u = uni(np.array([m[0] - butee[0], (m[1] - butee[1]) * .9, m[2] - butee[2]]))
    saisir(c, p, 'R', qui, m, u, (.18, -1, .10), (-1, -.15, -.6), (0, L_, 0))
    return saisir(c, p, 'L', qui, m - u * a, u, (-1, -.15, .1), (.8, -.7, .1), (0, 0, 0))


def essuyer(c, t, al, qui=''):
    """Le torchon fait de grands ronds sur la table ; l'autre main s'appuie."""
    a = TAU * t * 2
    x, z = -.10 + .15 * math.cos(a), .50 + .075 * math.sin(a)
    p = corps(c, qui, dos=22 + 2 * math.sin(a), tete=30, tourne=6 * math.cos(a), glisse=-.015 + .015 * math.cos(a), avance=-.05, bas=.03, ecart=.17, pas=.13, bassin=12)
    p['paume.L'], p['doigts.L'], p['coude.L'] = (uni(V(-.25, -.05, 1)), V(0, -1, 0)), np.array(((8, 8, 6), (0, 6, 4), (0, 6, 4), (0, 6, 4), (0, 6, 4.))), V(1, -.1, -.6)
    vers_le_point(c, p, 'L', qui, metre(qui, (.27, .866, .40)), lambda L, T: T[main_('L')])
    p['paume.R'], p['doigts.R'], p['coude.R'] = (uni(V(.18, -.08, 1)), V(0, -1, 0)), np.array(((10, 12, 8), (8, 16, 10), (8, 16, 10), (8, 16, 10), (8, 16, 10.))), V(-1, .1, -.5)
    return vers_le_point(c, p, 'R', qui, metre(qui, (x, .872, z - .10)), lambda L, T: T[main_('R')])


def trancher(c, t, al, qui=''):
    """Il coupe le pain : la lame va et vient en descendant, puis remonte pour la tranche suivante."""
    q = t * 1.25
    d = min(1, q) ** .9 if q < 1 else 1 - doux((q - 1) / .25)
    s = math.sin(TAU * 4 * min(1, q)) * (1 if q < 1 else 0)
    leve = math.sin(math.pi * (q - 1) / .25) if q > 1 else 0
    p = corps(c, qui, dos=15 + s * 1.2, tete=31, tourne=-3 + 2 * s, avance=-.03, ecart=.17, pas=.12)
    toucher(c, p, 'L', qui, (.105, .985, .475), (-.55, -.45, .75), (-.35, -1, -.2), (1, .0, -.3), B.G.REPOS + 16)
    fil = np.array([-.012, .985 - .100 * d + .055 * leve, .475 + .045 * s])
    return saisir(c, p, 'R', qui, fil, (.10, -.05, 1), (.18, -1, .10), (-1, -.05, -.35), (0, .165, -.022))


# ------------------------------------------------------------------ Thaïs, la forgeronne
FRAPPE = Voie((.00, (.015, .853, .545), (.05, .03, 1), (.10, -1, .30)), (.05, (.010, .895, .530), (.05, .15, 1), (.10, -1, .34)), (.16, (-.02, .872, .535), (.05, .08, 1), (.10, -1, .30)), (.28, (-.06, .97, .50), (.05, .35, 1), (.10, -1, .45)),
              (.58, (-.16, 1.62, .10), (.05, 1, -.30), (.15, .35, 1)), (.72, (-.17, 1.67, .04), (.05, 1, -.42), (.15, .45, 1)), (.88, (-.07, 1.36, .44), (.05, .75, .75), (.12, -.55, .75)))


def forger(c, t, al, qui=''):
    """Le marteau monte avec tout le corps, reste un instant, tombe sur le fer rouge, rebondit. La pince tourne le fer entre deux coups."""
    m, u, h = trois(FRAPPE(t))
    q = np.interp(m[1], (.86, 1.66), (0, 1))
    choc = math.exp(-t * 16) if t < .5 else 0
    p = corps(c, qui, dos=23 - 17 * q, tete=31 - 10 * q, tourne=-5 - 12 * q, bas=.055 - .04 * q + .008 * choc, avance=-.05 - .02 * q, ecart=.16, pas=.15, bassin=10 - 5 * q)
    tour = .5 * doux((t - .30) / .12) * (1 - doux((t - .55) / .15))
    saisir(c, p, 'L', qui, (.02, .838 + .012 * tour, .555), (-.52, -.16, .80), (-.50, -.75, -.42), (1, -.35, -.35), (0, .43, 0))
    return saisir(c, p, 'R', qui, m, u, h, (-1, -.25 + .5 * q, -.45), (0, .275, -.062))


def tremper(c, t, al, qui=''):
    """Le fer rouge plonge dans la cuve, elle recule le visage, le remue, le ressort et le regarde."""
    q = doux((t - .12) / .13) * (1 - doux((t - .60) / .14))
    s = math.sin(TAU * 4 * (t - .30) / .28) * doux((t - .28) / .05) * (1 - doux((t - .54) / .05))
    p = corps(c, qui, dos=13 + 13 * q, tete=22 + 2 * q, cote=-16 * q * (1 - doux((t - .40) / .12)), tourne=-4 + 4 * q, bas=.07 * q, avance=-.03, ecart=.15, pas=.14)
    hanche(c, p, 'L', qui)
    sec, eau = np.array([-.02, 1.13, .60]), np.array([.03 + .035 * s, .455, .60])
    but = sec * (1 - q) + eau * q
    return saisir(c, p, 'R', qui, but, uni(np.array([.20, .12, 1]) * (1 - q) + np.array([.12, -.93, .40]) * q), uni(np.array([.45, -.9, .2]) * (1 - q) + np.array([.25, -.30, 1]) * q), (-1, -.5 + .3 * q, -.5), (0, .50, 0))


def limer(c, t, al, qui=''):
    """La lime pousse en appuyant, revient légère. Les deux mains la tiennent."""
    k = (t * 3) % 1
    a = doux(k / .52) if k < .52 else 1 - doux((k - .52) / .48)
    lev = .007 * math.sin(math.pi * max(0, (k - .52) / .48))
    p = corps(c, qui, dos=17 + 4 * a, tete=33, tourne=-10 + 4 * a, avance=-.05 + .035 * a, bas=.03, ecart=.14, pas=.17)
    u = uni((.20, -.02, 1))
    fer = np.array([.0, 1.012 + lev, .47])                                     # l'arête de la lame, serrée dans l'étau
    long = .105 + .150 * (1 - a)
    saisir(c, p, 'R', qui, fer, u, (.25, -.35, 1), (-1, -.25, -.7), (0, long, -.008))
    bout_ = fer + np.array(u) * (.335 - long) + [0, .012, 0]
    return toucher(c, p, 'L', qui, bout_, (-.75, -.25, .45), (-.1, -1, -.25), (1, -.1, -.2), B.G.REPOS + 14, 2)


def attiser(c, t, al, qui=''):
    """Le tisonnier fouille les braises, les ramène, les pousse ; l'autre main protège le visage de la chaleur."""
    a = TAU * t
    but = np.array([.02 + .12 * math.sin(a), .845 + .018 * math.sin(2 * a), .80 + .07 * math.cos(2 * a + .4)])
    p = corps(c, qui, dos=17 + 3 * math.cos(2 * a), tete=22, cote=-5 + 4 * math.sin(a), tourne=5 * math.sin(a), bas=.04, avance=-.05, ecart=.15, pas=.15)
    c.poser(p)
    o = en_metres(qui, oeil(c, 'l'))
    p['paume.L'], p['doigts.L'], p['coude.L'] = (uni(V(-.75, .75, .1)), uni(V(.1, .1, 1))), B.G.LIBRE, V(1, -.8, .1)
    vers_le_point(c, p, 'L', qui, metre(qui, o + [.085, -.055, .175]), lambda L, T: T[main_('L')])
    main = np.array([-.17 + .05 * math.sin(a), 1.045, .32 + .05 * math.cos(2 * a + .4)])
    return saisir(c, p, 'R', qui, but, uni(but - main), (.40, -.75, .1), (-1, -.3, -.5), (0, .56, 0))


# ------------------------------------------------------------------ Cyprien, le marchand
def peser(c, t, al, qui=''):
    """La balance pend à sa main gauche ; la droite prend un poids sur l'étal et le pose sur le plateau, puis il compare."""
    k = Voie((.00, (-.20, .945, .50)), (.08, (-.20, .945, .50)), (.26, (-.09, 1.14, .47)), (.36, (.035, 1.045, .435)), (.44, (.035, 1.040, .435)), (.56, (-.10, 1.16, .40)), (.86, (-.17, 1.02, .42)))(t)
    haut = .5 - .5 * math.cos(TAU * (t - .10))
    p = corps(c, qui, dos=5 + 3 * (1 - haut), tete=18 - 10 * haut, cote=8, tourne=5, pas=.09)
    b = np.array([.200, 1.395 + .012 * math.sin(TAU * t), .435])
    saisir(c, p, 'L', qui, b, (-.15, .10, -1), (-.35, 1, .25), (1, -.8, .1))
    return toucher(c, p, 'R', qui, k, (.55, -.62, .60), (.45, -.80, -.45), (-1, -.55, -.2), B.G.REPOS + 14, 2)


def auner(c, t, al, qui=''):
    """Il mesure l'étoffe à la règle : la main droite pince le bord et tire jusqu'au bout de l'aune, la gauche la rejoint."""
    x = PchipInterpolator((0, .10, .44, .54, .80, 1), (.16, .16, -.33, -.33, .16, .16))(t)
    y = .958 + .085 * math.sin(math.pi * min(1, max(0, (t - .54) / .28)))
    g = .20 + .05 * math.sin(TAU * t)
    p = corps(c, qui, dos=16, tete=29, cote=-22 * (x - .16) / -.49 + 10, tourne=6 * (x + .08) / .25, glisse=.03 * (x + .08), avance=-.04, pas=.10)
    toucher(c, p, 'L', qui, (.225, .952, .47), (-.35, -.55, .75), (-.1, -1, -.4), (1, -.25, -.3), B.G.REPOS + 8, 2)
    return toucher(c, p, 'R', qui, (float(x) - .02, y, .47), (.25, -.62, .75), (.1, -.9, -.5), (-1, -.3, -.3), B.G.REPOS + 14, 2)


def compter(c, t, al, qui=''):
    """Les pièces passent une à une de la paume gauche à la pile, sur l'étal."""
    k = (t * 2) % 1
    q = Voie((.00, (.085, 1.145, .395)), (.10, (.085, 1.135, .395)), (.32, (-.02, 1.115, .45)), (.48, (-.105, .985, .50)), (.56, (-.105, .982, .50)), (.76, (-.03, 1.13, .45)))(k)
    p = corps(c, qui, dos=9, tete=25, cote=7 * math.sin(TAU * k), tourne=1, pas=.09)
    p['paume.L'], p['doigts.L'], p['coude.L'] = (uni(V(-.55, .02, 1)), V(-.1, 1, 0)), B.G.REPOS + 8, V(1, -.7, -.3)
    vers_le_point(c, p, 'L', qui, metre(qui, (.115, 1.085, .375)), lambda L, T: T[main_('L')] + L[main_('L')] @ FIN[qui]['off']['L'])
    return toucher(c, p, 'R', qui, q, (.55, -.60, .60), (.35, -.85, -.40), (-1, -.55, -.2), B.G.REPOS + 14, 2)


def deplier(c, t, al, qui=''):
    """Il lève l'étoffe par deux coins, la fait claquer, la montre à droite puis à gauche, la rabaisse."""
    q = doux(t / .20) * (1 - doux((t - .82) / .18))
    cl = math.sin(TAU * 2 * (t - .22) / .18) * doux((t - .20) / .04) * (1 - doux((t - .36) / .05))
    m = math.sin(TAU * (t - .42) / .40) * doux((t - .40) / .06) * (1 - doux((t - .76) / .06))
    p = corps(c, qui, dos=9 - 8 * q + 2 * cl, tete=20 - 14 * q, tourne=22 * m, cote=8 * m, pas=.10)
    R_ = rot(Z, 22 * m)
    for k, sg in (('R', -1), ('L', 1)):
        b = np.array([sg * .27, 1.02 + .35 * q + .055 * cl, .36 + .08 * q])
        w = R_ @ V(*b)
        d = R_ @ V(-sg * .12, -.35 + .6 * q, 1)
        n = R_ @ V(-sg * .3, -1, -.35)
        toucher(c, p, k, qui, (w[0], w[2], -w[1]), (d[0], d[2], -d[1]), (n[0], n[2], -n[1]), (sg * 1, -.7, -.3), B.G.REPOS + 14, 2)
    return p


# ------------------------------------------------------------------ Maïa, la musicienne
LUTH = dict(centre=np.array([-.045, .225, .325]), bout=np.array([.430, .480, .245]))      # par rapport au bas du dos, dans le repère du buste : le milieu de la table, le haut du manche


def luth_(c, p, qui, t, coups, leve=0., cordier=False, haut=0.):
    """L'instrument est tenu au buste ; les deux mains le suivent. coups : le va-et-vient de la main droite, de -1 à 1."""
    c.poser(p)
    L, T = rig(c, qui)
    i, e = B.NOMS.index('chest'), MONDE[qui][0]
    f = FIN[qui]
    if 'luth' not in f:                                                        # sa place est prise une fois pour toutes, debout
        s = B.NOMS.index('hips')
        base = f['TB'][s]
        o, b = (base + V(*LUTH[k]) / e for k in ('centre', 'bout'))
        u = uni(b - o)
        d = uni(V(0, .22, 1) - (V(0, .22, 1) @ u) * u)                         # la table regarde devant, un peu vers le ciel
        R = np.stack([np.cross(d, u) * -1, -d, u], 1)
        R[:, 0] = np.cross(R[:, 1], R[:, 2])
        f['luth'] = f['LB'][i].T @ (o - f['TB'][i]), f['LB'][i].T @ R
    o, R = T[i] + L[i] @ f['luth'][0], L[i] @ f['luth'][1]
    lieu = lambda x, y, z: en_metres(qui, o + R @ (np.array([x, -z, y]) / e))      # dans le repère du luth : y le long du manche, z devant la table
    vecteur = lambda x, y, z: (w := R @ np.array([x, -z, y], float))[[0, 2, 1]] * [1, 1, -1]
    a = lieu(-.050 * coups, -.030, .034)
    toucher(c, p, 'R', qui, a, vecteur(.75, -.35, -.10), vecteur(0, .10, -1), (-1, -.35, -.3), B.G.REPOS + 12, 2)
    if cordier:
        g = lieu(.034, .565, -.02 + .012 * math.sin(TAU * t * 2))
        return toucher(c, p, 'L', qui, g, vecteur(-.75, .15, -.2 + .5 * haut), vecteur(-.2, -.3, 1), (1, -.8, 0), B.G.REPOS + 14, 2)
    g = lieu(.018, .335 + haut, -.012)
    return saisir(c, p, 'L', qui, g, vecteur(0, 1, 0), vecteur(-.55, 0, 1), (.8, -1, .15), doigts=B.POING * .80 + 7 * np.sin(TAU * t * 4 + np.arange(5))[:, None])


def jeu_(t, n):
    return math.sin(TAU * n * t) * (.75 + .25 * math.sin(TAU * t + 1))


def luth(c, t, al, qui=''):
    a = TAU * t
    p = corps(c, qui, dos=3 + 1.5 * math.sin(2 * a), tete=9 + 4 * math.sin(2 * a - .5), cote=14 + 8 * math.sin(a), tourne=5 * math.sin(a), penche=3 * math.sin(a), glisse=.022 * math.sin(a), bas=.010 + .010 * math.cos(2 * a), pas=.06, ecart=.11)
    return luth_(c, p, qui, t, jeu_(t, 5), haut=.030 * math.sin(a))


def luth_marche(c, t, al, qui=''):
    p = B.G.foulee(c, t, {**al, 'bras': 0}, 'marcher')
    for k in 'LR':
        for q in ('bras', 'avant', 'doigts', 'paume', 'main_vers', 'coude'):
            p.pop(f'{q}.{k}', None)
    return luth_(c, p, qui, t, math.sin(TAU * 2 * t))


def luth_assis(c, t, al, qui=''):
    a = TAU * t
    p = B.G.assis(c, t, al, qui)
    for k in 'LR':
        for q in ('main_vers', 'coude', 'paume', 'doigts'):
            p.pop(f'{q}.{k}', None)
    p['thorax'] = rot(Z, 3 * math.sin(a)) @ rot(X, 5 + 2 * math.sin(2 * a))
    p['tete'] = rot(Z, 16 + 8 * math.sin(a)) @ rot(X, 12 + 5 * math.sin(2 * a - .5))
    return luth_(c, p, qui, t, jeu_(t, 6), haut=.035 * math.sin(a))


def accorder(c, t, al, qui=''):
    """L'oreille vers les cordes, elle pince, tourne une cheville, écoute, recommence."""
    pince = lambda t0: math.sin(math.pi * min(1, max(0, (t - t0) / .07)))
    p = corps(c, qui, dos=5, tete=20, cote=34 - 8 * doux((t - .75) / .1) * (1 - doux((t - .9) / .1)), penche=4, pas=.06, ecart=.11, bas=.01)
    return luth_(c, p, qui, t, 1 - 2 * (pince(.05) + pince(.40) + pince(.72)), cordier=True, haut=math.sin(TAU * 2 * t))


def flute(c, t, al, qui=''):
    a = TAU * t
    p = corps(c, qui, dos=1 + 2.5 * math.sin(2 * a), tete=6 + 5 * math.sin(2 * a - .4), cote=5 * math.sin(a), tourne=6 * math.sin(a), penche=2.5 * math.sin(a), glisse=.018 * math.sin(a), bas=.008 + .008 * math.cos(2 * a), pas=.06, ecart=.11)
    c.poser(p)
    m = en_metres(qui, bouche(c, qui, .003))
    f = c.L['head'] @ uni([0, -1, -.95])
    u = -np.array([f[0], f[2], -f[1]])
    d = lambda ph: B.POING * .62 + np.array([[0], [1], [1], [1], [.6]]) * (10 * np.sign(np.sin(TAU * 7 * t + ph + np.arange(5) * 1.9)))[:, None] * np.array([1, .6, .3])
    saisir(c, p, 'R', qui, m, u, (.55, .75, .55), (-1, -.8, 0), (0, .275, 0), doigts=d(0))
    return saisir(c, p, 'L', qui, m - u * .135, u, (-.55, .75, .55), (1, -.8, 0), doigts=d(2.2))


def tambour(c, t, al, qui=''):
    """Une grande frappe à droite, deux petites à gauche : un vrai rythme, qui prend les épaules."""
    def coup(*T_):
        h = 1.
        for t0, a in T_:
            d = (t - t0) % 1
            d = min(d, 1 - d) if d > .5 else d
            av = (t0 - t) % 1
            h = min(h, 1 - a * (1 - doux(d / .13)), 1 - a * (1 - min(1, (av / .09)) ** 1.6))
        return h
    r, l = coup((0, 1), (.375, 1), (.625, 1)), coup((.25, 1), (.50, 1), (.75, 1), (.875, 1))
    a = TAU * t
    p = corps(c, qui, dos=11 + 3 * math.cos(2 * a), tete=15 + 5 * math.cos(2 * a), cote=10 * math.sin(a), tourne=4 * (r - l), bas=.03 + .012 * math.cos(2 * a), pas=.05, ecart=.15)
    for k, sg, h in (('R', -1, r), ('L', 1, l)):
        toucher(c, p, k, qui, (sg * (.075 + .03 * h), .868 + .150 * h, .415 - .035 * h), (-sg * .30, -.12 + .62 * h, 1), (0, -1, .1 + .4 * h), (sg * 1, -.35, -.4), B.G.LIBRE * .5)
    return p


# ------------------------------------------------------------------ Nine, sept ans
def accroupie(c, qui, dos=44, tete=34, bas=.36, recul=.12, tourne=0., cote=0., ecart=.11):
    """Assise sur ses talons, comme les enfants savent le faire."""
    e = MONDE[qui][0]
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Z, tourne * .4) @ rot(X, dos * .5), 'thorax': rot(Z, tourne) @ rot(X, dos), 'tete': rot(Z, tourne * .8 + cote) @ rot(X, tete), 'origine': np.array([0, recul, -bas]) / e}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = np.array([sg * ecart, .015 * sg, 0]) / e + [0, 0, ch], ((sg * .3, -1, 0), Z), (sg * .50, -1, .25)
    return p


def papillon(c, t, al, qui=''):
    """Elle court les bras levés, le nez en l'air ; les mains se referment sur rien, il est déjà plus loin."""
    p = B.G.foulee(c, t, {**al, 'bras': 0, 'dos': -6}, 'courir')
    a = TAU * t
    p['tete'] = rot(Z, 5 * math.sin(a)) @ rot(X, -20)
    for k, sg in (('R', -1), ('L', 1)):
        for q in ('bras', 'avant', 'doigts', 'main_vers'):
            p.pop(f'{q}.{k}', None)
        s = .5 + .5 * math.sin(a * 1 + (0 if sg < 0 else 2.2))
        toucher(c, p, k, qui, (sg * (.20 + .05 * s), 1.24 + .07 * s, .30 + .05 * s), (-sg * .20, .75, .60), (-sg * .8, -.15, .5), (sg * 1, -.6, -.2), B.G.LIBRE * (.5 + .9 * s), 3)
    return p


def sauter(c, t, al, qui=''):
    """Elle plie les genoux, saute à pieds joints, retombe dans la flaque, et rit des éclaboussures."""
    e = MONDE[qui][0]
    ch = c.tete['foot.L'][2]
    plie = doux(t / .16) * (1 - doux((t - .20) / .07))
    v = (t - .25) / .20                                                        # en l'air de .25 à .45 : une vraie chute, sans palier
    h = .17 * 4 * v * (1 - v) if 0 < v < 1 else 0
    recu = doux((t - .44) / .05) * (1 - doux((t - .52) / .16))
    joie = doux((t - .62) / .08) * (1 - doux((t - .88) / .12))
    p = {'bassin': rot(X, 12 * plie + 8 * recu), 'thorax': rot(X, 4 + 22 * plie + 16 * recu - 6 * joie) @ rot(Z, 5 * joie * math.sin(TAU * 3 * t)), 'tete': rot(X, 16 + 8 * recu - 20 * joie), 'origine': np.array([0, .03 * plie, h - .02 - .10 * plie - .085 * recu]) / e}
    rentre = .07 * math.sin(math.pi * min(1, max(0, v))) ** 2
    for k, sg in (('L', 1), ('R', -1)):
        f = 26 * math.sin(math.pi * min(1, max(0, v)))
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = np.array([sg * .065, 0, h + rentre]) / e + [0, 0, ch], (rot(X, f) @ np.array([sg * .14, -1, 0]), rot(X, f) @ Z), (sg * .20, -1, 0)
        haut = np.array([sg * (.25 + .06 * h / .17 + .05 * joie), .58 - .02 * plie + .42 * h / .17 + .52 * joie + .10 * recu, .10 - .22 * plie + .12 * h / .17 + .10 * joie])
        toucher(c, p, k, qui, haut, (sg * .7, -.45 + .9 * (h / .17 + joie), .35), (-sg * .3, -.9, .2), (sg * .8, -.3 - .4 * joie, -1 + .8 * joie), B.G.LIBRE * .8, 3)
    return p


def cloche_pied(c, t, al, qui=''):
    """Sur un pied, de dalle en dalle : le genou plié rebondit, les bras font balancier."""
    e = MONDE[qui][0]
    ch = c.tete['foot.L'][2]
    v = (t - .38) / .46
    h = .085 * 4 * v * (1 - v) if 0 < v < 1 else 0
    amorti = .045 * (doux((t - .82) / .18) if t > .5 else 1 - doux(t / .38)) + .030 * math.sin(math.pi * min(1, t / .38)) ** 2
    a = TAU * t
    p = {'bassin': rot(Y, -4) @ rot(X, 4), 'thorax': rot(Y, 5) @ rot(Z, 4 * math.sin(a)) @ rot(X, 7 + 120 * amorti), 'tete': rot(X, 20 - 4 * h / .085), 'origine': np.array([-.045, 0, h - .012 - amorti]) / e}
    f = 34 * math.sin(math.pi * min(1, max(0, v)))
    p['pied_vers.R'], p['pied.R'], p['genou.R'] = np.array([-.045, 0, h]) / e + [0, 0, ch], (rot(X, f) @ np.array([-.10, -1, 0]), rot(X, f) @ Z), (-.10, -1, 0)
    p['pied_vers.L'], p['pied.L'], p['genou.L'] = np.array([.055, .20, .26 + h * 1.15]) / e + [0, 0, ch], ((.05, -.35, -1), (0, -1, .35)), (.12, -1, -.1)
    for k, sg in (('R', -1), ('L', 1)):
        toucher(c, p, k, qui, (sg * (.36 + .02 * math.sin(a)), .80 + .75 * h - .4 * amorti + .03 * sg * math.sin(a), .10), (sg * 1, .20, .25), (0, -1, .1), (sg * .6, -.6, -.8), B.G.LIBRE * .7, 3)
    return p


def palets(c, t, al, qui=''):
    """Elle pose ses palets un à un sur la ligne tracée, recule la tête, juge du résultat."""
    k = (t * 2) % 1
    q = Voie((.00, (-.17, .046, .21)), (.10, (-.17, .042, .21)), (.28, (-.10, .15, .28)), (.44, (.02 if t < .5 else -.055, .032, .35)), (.56, (.02 if t < .5 else -.055, .032, .35)), (.76, (-.10, .14, .27)))(k)
    j = math.sin(math.pi * min(1, max(0, (k - .56) / .40)))
    p = accroupie(c, qui, 64 - 9 * j, 30 - 4 * j, .39, .13, cote=9 * j)
    toucher(c, p, 'L', qui, (.115, .325, .225), (-.45, -.35, .8), (-.1, -1, -.1), (1, -.1, -.6), B.G.REPOS + 10, 3)
    return toucher(c, p, 'R', qui, q, (.15, -.80, .60), (.30, -.6, -.8), (-1, .0, -.4), B.G.REPOS + 16, 2)


def fleurs(c, t, al, qui=''):
    """La main cherche la plus belle, la cueille d'un petit coup sec, la joint au bouquet ; elle le regarde."""
    q = doux((t - .02) / .24) * (1 - doux((t - .48) / .24))
    sec = math.sin(math.pi * min(1, max(0, (t - .40) / .10)))
    fier = doux((t - .70) / .10) * (1 - doux((t - .90) / .10))
    p = accroupie(c, qui, 36 + 22 * q, 30 + 2 * q - 8 * fier, .36, .12, tourne=-7 * q, cote=8 * fier)
    b = np.array([.075, .47 + .04 * fier, .285])
    saisir(c, p, 'L', qui, b, (-.15, 1, .20), (-.55, .1, 1), (1, -.35, -.3), doigts=B.POING * .85)
    fleur, bouquet = np.array([-.10, .175 + .035 * sec, .38 - .02 * sec]), b + [-.022, .085, .012]
    m = bouquet * (1 - q) + fleur * q + np.array([-.05, .05, .03]) * math.sin(math.pi * q)
    return toucher(c, p, 'R', qui, m, uni(np.array([.70, -.05, .60]) * (1 - q) + np.array([.10, -.75, .65]) * q), uni(np.array([.6, -.3, -.7]) * (1 - q) + np.array([.55, -.35, -.7]) * q), (-1, -.3, -.3), B.G.REPOS + 14, 2)


def imiter(c, t, al, qui=''):
    """Derrière un adulte, elle marche comme lui : les mains dans le dos, le menton haut, de grands pas."""
    p = B.G.foulee(c, t, {**al, 'bras': 0, 'dos': -3, 'roulis': 5.5}, 'marcher')
    p['tete'] = rot(Y, 3 * math.sin(TAU * t)) @ rot(X, -9 + 2 * math.cos(2 * TAU * t))
    T_ = np.asarray(p['thorax'])
    for k, sg in (('R', -1), ('L', 1)):
        for q in ('bras', 'avant', 'doigts', 'main_vers', 'paume'):
            p.pop(f'{q}.{k}', None)
    c.poser(p)
    s = en_metres(qui, c.T['spine04'])
    for k, sg in (('R', -1), ('L', 1)):
        toucher(c, p, k, qui, s + [-sg * .030, .005 - .018 * sg, -.165 + .012 * sg], (-sg * 1, -.25, -.10), (0, .1, -1), (sg * 1, -.2, -1), B.G.REPOS + 12, 3)
    return p


def au_bord(c, t, qui, dos, tete, elan=14):
    """Au bord du banc des grands, trop haut pour elle : les pieds se balancent."""
    e = MONDE[qui][0]
    a = TAU * t
    p = {'bassin': rot(X, 6), 'thorax': rot(X, dos) @ rot(Y, 2 * math.sin(a)), 'tete': tete, 'origine': np.array([0, .02, 0]) / e + [0, 0, .50 / e - c.tete['upperleg01.L'][2]]}
    for k, sg in (('L', 1), ('R', -1)):
        f = elan * math.sin(2 * a + (0 if sg > 0 else math.pi * .9))
        g = np.array([sg * .075, -.285, .50])                                  # le genou, au bord du banc
        d = rot(X, -f) @ np.array([0, 0, -1.])
        p[f'pied_vers.{k}'] = np.array([g[0], g[1], g[2]]) / e + [0, 0, MONDE[qui][1]] + d * np.linalg.norm(c.tete['foot.L'] - c.tete['lowerleg01.L']) * .985
        p[f'pied.{k}'], p[f'genou.{k}'] = (rot(X, 22 - f) @ np.array([sg * .10, -1, 0]), rot(X, 22 - f) @ Z), (sg * .15, -1, .4)
    return p


def assise(c, t, al, qui=''):
    """Les mains à plat sur le banc, de chaque côté."""
    a = TAU * t
    p = au_bord(c, t, qui, 8 - math.sin(a), rot(Z, 14 * math.sin(a - .7)) @ rot(X, 2 + 2 * math.sin(a)))
    for k, sg in (('R', -1), ('L', 1)):
        toucher(c, p, k, qui, (sg * .235, .470, .10), (sg * .10, -.12, 1), (0, -1, 0), (sg * .9, .1, -.7), B.G.LIBRE * .5, 3)
    return p


def raconte_petite(c, t, al, qui=''):
    a = TAU * t
    g = .5 - .5 * math.cos(a)
    p = au_bord(c, t, qui, 12, rot(Z, 8 * math.sin(a)) @ rot(X, 4 - 6 * g), 9)
    toucher(c, p, 'L', qui, (.235, .470, .10), (.10, -.12, 1), (0, -1, 0), (.9, .1, -.7), B.G.LIBRE * .5, 3)
    return toucher(c, p, 'R', qui, np.array([-.09, .56, .23]) * (1 - g) + np.array([-.19 - .06 * math.sin(2 * a), .86 + .05 * math.sin(2 * a), .33]) * g, (-.1 * g, .9 * g - .1, 1), (.45, .3 * g - .2, -.5 * g - .4), (-1, -.5, -.3), B.G.LIBRE * .8, 3)


def ecouter(c, t, al, qui=''):
    """Les coudes sur les genoux, le menton dans les mains."""
    a = TAU * t
    ouvre = math.sin(math.pi * min(1, max(0, (t - .55) / .25))) ** 2           # là, l'histoire fait peur : elle se redresse, les pieds s'arrêtent
    p = au_bord(c, t, qui, 27 - 7 * ouvre, rot(Z, 4 * math.sin(a)) @ rot(Y, 5 * math.sin(a)) @ rot(X, 2 - 5 * ouvre), 14 * (1 - ouvre))
    c.poser(p)
    m = c.point('head', c.tete['head'] + np.array([0, -.085, -.030]))
    m = en_metres(qui, m)
    for k, sg in (('R', -1), ('L', 1)):
        toucher(c, p, k, qui, m + [sg * .052, .012, -.012], (sg * .15, .95, .10), (-sg * .85, .35, -.2), (sg * .35, -1, .25), B.G.LIBRE * .7, 3)
    return p


def caresser(c, t, al, qui=''):
    """Elle caresse le renard, du cou vers la queue, toujours dans le sens du poil ; il est couché ou assis en travers, devant elle."""
    aller = doux(t / .62)
    leve = math.sin(math.pi * max(0, (t - .62) / .38)) if t > .62 else 0
    x = .13 - .27 * (aller if t < .62 else 1 - doux((t - .62) / .38))
    dos = .342 - 1.1 * (x + .02) ** 2
    p = accroupie(c, qui, 42 + 4 * math.sin(TAU * t), 34, .36, .12, tourne=-10 * (.13 - x) / .27 + 4, cote=-6)
    toucher(c, p, 'L', qui, (.115, .345, .230), (-.45, -.35, .8), (-.1, -1, -.1), (1, -.1, -.6), B.G.REPOS + 8, 3)
    return toucher(c, p, 'R', qui, (x, dos + .055 * leve, .42), (.75, -.10, .65), (0, -1, 0), (-1, -.1, -.4), B.G.LIBRE * (.9 + .5 * leve), 3)


# la bête est posée à (x -.10, z) dans son repère, tournée de +90 degrés ; h : les deux hauteurs de la brosse ; flanc : (hauteurs, demi-largeurs) ; garrot : où l'autre main se pose
MONTURES = dict(cheval=dict(z=.725, h=(1.15, 1.00), flanc=((.95, 1.05, 1.15), (.322, .315, .298)), garrot=(.33, 1.235, .275), dos=9),
                ane=dict(z=.70, h=(.92, .79), flanc=((.74, .80, .85, .92), (.262, .262, .252, .222)), garrot=(.24, 1.00, .175), dos=24))


def brosser(c, t, al, qui='', bete='cheval'):
    """Il brosse le cheval, de l'épaule vers le flanc, dans le sens du poil : un passage haut, un passage bas. L'autre main reste posée sur le garrot : le cheval sait où il est."""
    b, (h0, h1) = MONTURES[bete], MONTURES[bete]['h']
    u, bas = (t * 2) % 1, t >= .5
    tire = u < .64
    q = doux(u / .64) if tire else 1 - doux((u - .64) / .36)
    leve = 0. if tire else math.sin(math.pi * (u - .64) / .36)
    h = (h1 if bas else h0) - .05 * q if tire else np.interp(doux((u - .64) / .36), (0, 1), (h1 - .05, h0) if bas else (h0 - .05, h1))
    x = .20 - .44 * q
    z = b['z'] - np.interp(h, *b['flanc']) - .040 - .075 * leve
    p = corps(c, qui, dos=b['dos'] + 5 * (h0 - h) / .2, tete=12 + .5 * (b['dos'] - 9), tourne=2 - 15 * (q - .4), glisse=.015 - .035 * q, avance=-.03, bas=.02 + .03 * (h0 - h) / .2 + .05 * (bete == 'ane'), ecart=.17, pas=.12, bassin=5 + .4 * (b['dos'] - 9))
    p['paume.L'], p['doigts.L'], p['coude.L'] = (uni(V(-.10, .75, .55)), uni(V(-.05, -.25, 1))), B.G.LIBRE * .6, V(.9, -1, -.3)
    vers_le_point(c, p, 'L', qui, metre(qui, (*b['garrot'][:2], b['z'] - b['garrot'][2])), lambda L, T: T[main_('L')] + L[main_('L')] @ FIN[qui]['off']['L'])
    p['paume.R'], p['doigts.R'], p['coude.R'] = (uni(V(.62, .70, .12)), uni(V(0, -.06, 1))), B.G.LIBRE * 1.1, V(-1, -.7, -.4)
    return vers_le_point(c, p, 'R', qui, metre(qui, (x, h, z)), lambda L, T: T[main_('R')] + L[main_('R')] @ FIN[qui]['off']['R'])


def brosser_ane(c, t, al, qui=''):
    return brosser(c, t, al, qui, 'ane')


# ------------------------------------------------------------------ l'outil qui les fait reconnaître
def charge(c, p, t, qui, va):
    e = math.sin(TAU * t)
    H = B.TAILLE[qui]
    if qui == 'solene':                                                         # le panier d'herbes au creux de la main gauche
        saisir(c, p, 'L', qui, (.285, .555 * H, .15 + .02 * e * va), (0, .08, -1), (-.35, .30, .1), (.8, -.5, -.7), doigts=B.POING * .9)
    if qui == 'basile':                                                        # le plateau, à hauteur d'épaule
        p['paume.L'], p['doigts.L'], p['coude.L'] = (uni(V(-.20, .10, .70)), uni(V(0, 1, -.08))), B.G.LIBRE * .6, V(.9, -1, -.2)
        vers_le_point(c, p, 'L', qui, metre(qui, (.30, .695 * H + .006 * math.cos(2 * TAU * t) * va, .235)), lambda L, T: T[main_('L')])
    if qui == 'thais':                                                         # le marteau sur l'épaule, la pince au bout du bras
        saisir(c, p, 'R', qui, (-.205, .735 * H, .115), (.02, .62, -1), (.10, .95, .55), (-.75, -1, .1))
        saisir(c, p, 'L', qui, (.315, .455 * H, .06 + .07 * e * va), (0, .10, 1), (.0, -1, .1), (.6, .1, -1))
    if qui == 'nine':                                                          # sa poupée de chiffon, tenue par un bras
        p['doigts.L'], p['pouce.L'] = B.POING * .8, B.POUCE
    if qui == 'cyprien':                                                       # les étoffes roulées sur l'épaule droite
        B.bras_(p, 'R', (-.40, -.80, -.30), (.16, -.42, .90), ((.10, -.75, .66), (.60, .55, -.55)), doigts=B.G.REPOS)
    return p


HAMPE = (1.16, .42, .30, .46)                                                  # la perche de Ruben, plantée comme le bâton d'Isaure


def outil(c, t, al, qui=''):
    if qui == 'maia':
        return luth(c, t, al, qui)
    p = B.G.debout(c, t, al)
    if qui == 'ruben':
        return B.planter(qui, c, B.bras_(p, 'R', (-.55, -.30, -1), (-.28, -1, .02), ((-.10, -1, .05), (1, -.05, 0))), t, False)
    return charge(c, p, t, qui, False)


def outil_marche(c, t, al, qui=''):
    if qui == 'maia':
        return luth_marche(c, t, al, qui)
    p = B.G.foulee(c, t, al, 'marcher')
    if qui == 'ruben':
        e = math.sin(TAU * t)
        return B.planter(qui, c, B.bras_(p, 'R', (-.55, -.30, -1), (-.28, -1, .02 + .05 * e), ((-.10, -1, .05), (1, -.05, 0))), t, True)
    return charge(c, p, t, qui, True)


COMMUNS = dict(ciel=(ciel, 5.0), ciel_assis=(ciel_assis, 5.0))
METIERS = dict(joren=dict(brosser=(brosser, 2.8), brosser_ane=(brosser_ane, 2.8)),
               ruben=dict(cor=(cor, 5.0), longue_vue=(longue_vue, 7.0), chauffer=(chauffer, 4.6), entailler=(entailler, 3.6)),
               solene=dict(piler=(piler, 2.8), verser=(verser, 5.0), cueillir=(cueillir, 3.6), bander=(bander, 2.4)),
               basile=dict(tonneau=(tonneau, 6.4), remuer=(remuer, 4.0), essuyer=(essuyer, 2.6), trancher=(trancher, 3.4), enfourner=(enfourner, 6.4)),
               thais=dict(forger=(forger, 1.4), tremper=(tremper, 5.0), limer=(limer, 3.0), attiser=(attiser, 4.0)),
               cyprien=dict(peser=(peser, 5.4), auner=(auner, 4.4), compter=(compter, 3.4), deplier=(deplier, 5.0)),
               nine=dict(papillon=(papillon, .7), sauter=(sauter, 2.2), cloche_pied=(cloche_pied, .72), palets=(palets, 4.4), fleurs=(fleurs, 3.4), imiter=(imiter, 1.0), ecouter=(ecouter, 6.0), assis=(assise, 4.2), raconte=(raconte_petite, 3.4), caresser=(caresser, 2.2)),
               maia=dict(luth_assis=(luth_assis, 4.0), flute=(flute, 4.0), tambour=(tambour, 2.0), accorder=(accorder, 5.0)))


def liste(qui):
    r = dict(COMMUNS)
    if qui.startswith('aventurier'):
        import platre
        r.update(platre.LISTE)
    if qui in METIERS:
        r.update(METIERS[qui])
    if qui in METIERS and qui != 'joren':
        r.update(outil=(outil, 3.6 if qui != 'maia' else 4.0), outil_marche=(outil_marche, 1.0))
    return r
