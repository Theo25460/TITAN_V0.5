"""Le cheval du village et l'âne de Joren, sur le squelette du renard et du chat. Le cheval : un corps, deux robes (bai, gris pommelé). L'âne : plus petit, longues oreilles, nez clair, crinière en brosse, la croix sur le dos.

Les proportions, les points du corps et les teintes partent de tools/grand-jeu/batiments/cheval.py (branche claude/grand-jeu-batiments), modelé en code. Rien n'est
téléchargé, aucune image d'IA. Ils regardent vers -Y ; garrot à 1,43 m et 1,08 m. usage : cheval_village.py cheval | ane [--gestes] [--sortie dossier]   écrit cheval.glb, cheval-bai.png, cheval-gris.png, ou ane.glb, ane.png
"""
import math
import os
import sys

import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.optimize import least_squares
from scipy.spatial import cKDTree

import betes_village as BV
from betes_gestes import ZERO, courbe, etat, pied, plat, plus
from betes_village import COTE, IX, NOMS, PARENTS, QUEUE, Champ, Corps, L_, Rx, U, alleger, bruit, deplier, etaler, pose_
from heron_gestes import cloche

TAU = math.tau
# ech : l'échelle ; tete : sa taille par rapport au corps ; oreille : (hauteur, demi-largeur)
BETES = dict(cheval=dict(ech=.95, tete=1., oreille=(.150, .036), robes=('bai', 'gris')), ane=dict(ech=.735, tete=1.42, oreille=(.470, .074), robes=('ane',)))
QUI, ECH, TS = 'cheval', .95, 1.


def choisir(nom):
    global QUI, ECH, TS
    QUI, ECH, TS = nom, BETES[nom]['ech'], BETES[nom]['tete']


ROBES = {
    'bai': dict(corps=(.135, .054, .026), dos=(.088, .034, .017), clair=(.225, .115, .058), bout=(.026, .019, .016), crin=(.024, .019, .017), blanc=(1, 0, 1, 1)),
    'ane': dict(corps=(.122, .100, .084), dos=(.090, .072, .061), clair=(.380, .340, .290), bout=(.205, .180, .155), crin=(.034, .026, .022), blanc=(0, 0, 0, 0)),
    'gris': dict(corps=(.165, .164, .170), dos=(.115, .115, .122), clair=(.430, .420, .395), bout=(.050, .049, .052), crin=(.400, .388, .360), blanc=(0, 0, 0, 0)),
}
NUQUE, NEZ = np.array([0, -1.05, 1.79]), np.array([0, -1.36, 1.37])
D = U(NEZ - NUQUE)
G = np.array([0, -D[2], D[1]]) * -1.                                           # vers la ganache : en arrière et en bas
G = G if G[1] > 0 else -G
LT = float(np.linalg.norm(NEZ - NUQUE))
P_ = lambda t, q, x=0.: NUQUE + (np.array([x, 0, 0]) + D * LT * t + G * q) * TS


def court(p):
    """Le dos un peu plus court que l'original : ce qui est derrière le garrot avance."""
    p = np.array(p, float)
    p[..., 1] -= .15 * np.clip(p[..., 1], 0, .50)
    return p


def os_repos():
    J = dict(root=(0, 0, 0), hips=(0, .50, 1.20), spine_1=(0, .22, 1.22), spine_2=(0, -.06, 1.20), chest=(0, -.34, 1.18), neck_1=(0, -.58, 1.22), neck_2=(0, -.80, 1.49), head=(0, -1.01, 1.75))
    for n, q in zip(QUEUE, ((0, .745, 1.27), (0, .845, 1.17), (0, .865, 1.00), (0, .855, .82), (0, .840, .64))):
        J[n] = q
    for c, s in COTE.items():
        J.update({f'upper_{c}': (s * .125, -.60, 1.10), f'fore_{c}': (s * .150, -.505, .90), f'paw_{c}': (s * .145, -.535, .50), f'toes_{c}': (s * .145, -.522, .140),
                  f'thigh_{c}': (s * .125, .52, 1.13), f'shin_{c}': (s * .155, .43, .86), f'foot_{c}': (s * .145, .735, .56), f'pad_{c}': (s * .145, .665, .145),
                  f'ear_{c}': P_(-.02, -.045, s * .050), f'eye_{c}': P_(.29, -.020, s * .064)})
    return court([J[n] for n in NOMS])


# ------------------------------------------------------------------ les formes
def forme(J):
    f, v = Champ(), lambda n: J[IX[n]]

    def chaine(L, k, os='axe', **o):
        for a, b in zip(L, L[1:]):
            f.cone(court(a[:3]), court(b[:3]), a[3], b[3], k=k, poil=.0, os=os, **o)

    def paire(L, k, os='axe', **o):
        for c, s in COTE.items():
            chaine([(s * a[0], *a[1:]) for a in L], k, os.replace('_X', f'_{c}'), **o)
    chaine([(0, -.60, 1.12, .185), (0, -.42, 1.08, .262), (0, -.10, 1.035, .295), (0, .20, 1.065, .275), (0, .48, 1.16, .250)], .15)
    chaine([(0, -.44, 1.395, .088), (0, -.27, 1.335, .112), (0, .05, 1.275, .142), (0, .38, 1.335, .150), (0, .62, 1.28, .135)], .16, teinte='dos')      # garrot, dos, croupe
    paire([(.060, .44, 1.33, .105), (.075, .62, 1.24, .110)], .10, teinte='dos')                                                                             # la croupe est double
    paire([(.085, -.40, 1.33, .075), (.135, -.56, 1.12, .115)], .045)                                                                                          # l'épaule, sa pente
    paire([(.070, -.66, 1.14, .115), (.082, -.66, 1.00, .092)], .09)                                                                                            # le poitrail
    paire([(.125, .49, 1.20, .160), (.155, .60, 1.05, .158), (.155, .57, .90, .125)], .06, 'thigh_X')
    paire([(.135, -.585, 1.08, .118), (.155, -.51, .93, .104)], .08, 'upper_X')
    for c, s in COTE.items():
        A, B, C, E = (v(f'{n}_{c}') for n in BV.AVANT)
        o = dict(poil=0., k=.035)
        f.cone(B + [0, -.012, .02], B * .55 + C * .45, .094, .066, os=f'fore_{c}', **o)
        f.cone(B * .55 + C * .45, C + [0, .004, .04], .066, .047, os=f'fore_{c}', **o)
        f.oeuf(C + [0, -.012, 0], (.052, .055, .062), k=.03, poil=0, teinte='bout', os=f'fore_{c}')
        f.cone(C + [0, .006, -.04], E + [0, .004, .05], .040, .037, k=.03, poil=0, teinte='bout', os=f'paw_{c}')
        A, B, C, H = (v(f'{n}_{c}') for n in BV.ARRIERE)
        f.cone(A * .35 + B * .65 + [0, .03, 0], B * .55 + C * .45, .128, .080, k=.06, poil=0, os=f'shin_{c}')
        f.cone(B * .55 + C * .45, C + [0, -.016, .03], .080, .052, os=f'shin_{c}', **o)
        f.cone(C + [0, .010, .03], C + [0, -.022, -.10], .050, .045, k=.03, poil=0, teinte='bout', os=f'foot_{c}')
        f.cone(C + [0, -.022, -.10], H + [0, .004, .05], .042, .038, k=.03, poil=0, teinte='bout', os=f'foot_{c}')
        for q, n in ((E, 'toes'), (H, 'pad')):                                  # le boulet, son fanon, le paturon, le sabot
            o = dict(os=f'{n}_{c}', poil=0.)
            f.oeuf(q + [0, .004, .004], (.050, .054, .050), k=.025, teinte='bout', **o)
            f.cone(q + [0, .026, .01], q + [0, .044, -.050], .032, .018, k=.03, teinte='fanon', **o)
            f.cone(q + [0, -.008, -.02], q + [0, -.042, -.075], .043, .050, k=.02, teinte='bout', **o)
            z = q[2]
            f.cone(q + [0, -.040, .062 - z], q + [0, -.052, .022 - z], .0570, .0680, k=.010, teinte='sabot', **o)
    # l'encolure : large à la base, plate vers la nuque ; son bord du haut
    chaine([(0, -.50, 1.18, .225), (0, -.67, 1.34, .182), (0, -.84, 1.55, .132), (0, -.985, 1.72, .098)], .11)
    chaine([(0, -.45, 1.42, .070), (0, -.60, 1.56, .062), (0, -.77, 1.72, .054), (0, -.93, 1.83, .046)], .06)
    o = dict(os='head', poil=0.)
    (tete_ane if QUI == 'ane' else tete_cheval)(f, o)
    # la crinière tombe d'un côté, par mèches ; un toupet
    if QUI == 'ane':
        ane_(f, v)
    H = [np.array(q, float) for q in ((0, -.47, 1.485), (0, -.60, 1.615), (0, -.77, 1.768), (0, -.93, 1.868), (0, -1.02, 1.880))]
    H = np.array([H[min(3, int(t))] * (1 - (t - min(3, int(t)))) + H[min(3, int(t)) + 1] * (t - min(3, int(t))) for t in np.linspace(0, 4, 15)])
    r = np.random.default_rng(4)
    for i in range(15 if QUI == 'cheval' else 0):
        a, l = H[i], (.20 + .13 * math.sin(math.pi * (.12 + .76 * i / 14))) * r.uniform(.88, 1.12)
        w = np.interp(a[1], (-.95, -.47), (.095, .155))
        q = [a + [0, 0, .006], a + [.045, .014, -.012], a + [w * .92, .03, -.36 * l], a + [w * 1.10, .05 + r.uniform(-.015, .015), -.96 * l]]
        for j, (ra, rb) in enumerate(((.030, .034), (.034, .036), (.036, .015))):
            f.cone(q[j], q[j + 1], ra, rb, k=.010, poil=0, teinte='crin', sens=(.3, .1, -1), os='axe')
    for x, l in ((-.018, .19), (.010, .24), (.034, .17)) if QUI == 'cheval' else ():
        f.cone(P_(-.10, -.055, x * .5), P_(.02, -.092, x), .026, .026, k=.012, teinte='crin', sens=D, **o)
        f.cone(P_(.02, -.092, x), P_(l / LT, -.066, x * 1.5), .026, .010, k=.010, teinte='crin', sens=D, **o)
    # la queue : une gerbe de crins
    q = np.array([v(n) for n in QUEUE] + [court((0, .825, .46))])
    for i, (ra, rb) in enumerate(((.046, .058), (.058, .070), (.070, .072), (.072, .062), (.062, .030)) if QUI == 'cheval' else ((.044, .034), (.034, .028), (.028, .030), (.036, .056), (.056, .018))):
        f.cone(q[i], q[i + 1], ra, rb, k=.03 if QUI == 'cheval' else .015, poil=0, teinte='crin' if QUI == 'cheval' or i > 2 else 'dos', sens=(0, .05, -1), os='queue')
    for x, y, l in ((.030, .012, .16), (-.028, .020, .20), (.002, -.018, .12), (.012, .030, .23)) if QUI == 'cheval' else ():
        f.cone(q[3] + [x * .8, y, 0], q[5] + [x * 1.5, y * 1.4, .12 - l], .040, .012, k=.014, poil=0, teinte='crin', sens=(0, .05, -1), os='queue')
    for g in f.f:
        if g['os'] == 'head':
            g.update({n: g[n] * TS for n in ('ra', 'rb', 'k', 'r') if n in g})
        if QUI == 'ane' and g['t'] == 'c' and g['os'][:4] in ('fore', 'paw_', 'foot', 'shin', 'toes', 'pad_'):      # des membres plus fins, des sabots étroits
            q = .86 if g['teinte'] != 'fanon' else .5
            g['ra'], g['rb'] = g['ra'] * q, g['rb'] * q
    return f


def tete_cheval(f, o):
    f.cone(P_(-.02, .015), P_(.34, .000), .088, .078, k=.05, **o)
    f.cone(P_(.34, .000), P_(.78, .010), .070, .050, k=.04, **o)
    f.cone(P_(.78, .010), P_(1.0, .014), .051, .054, k=.03, teinte='nez', **o)
    f.cone(P_(.10, -.052), P_(.74, -.030), .034, .026, k=.04, **o)                    # le chanfrein
    f.cone(P_(.98, .046), P_(.90, .052), .030, .030, k=.02, teinte='nez', **o)          # la lèvre du bas
    for s in (1, -1):
        for a, b, ra, rb, k in (((.12, .064, .036), (.36, .056, .032), .070, .066, .04), ((.36, .056, .032), (.75, .044, .016), .066, .034, .04), ((.22, -.040, .050), (.34, -.034, .054), .022, .020, .025)):
            f.cone(P_(a[0], a[1], s * a[2]), P_(b[0], b[1], s * b[2]), ra, rb, k=k, **o)
        f.cone(P_(.95, .004, s * .024), P_(1.01, .014, s * .022), .033, .034, k=.018, teinte='nez', **o)


# l'œil : (le long de la tête, vers la ganache, de côté), le rayon, ce qui dépasse de la peau en part du rayon. La distance de côté est mesurée sur la peau (pose_oeil).
YEUX = dict(ane=([.300, -.004, .0560], .0340, .42), cheval=([.285, -.012, .0600], .0300, .38))


def pose_oeil(f):
    """L'œil est assis dans la peau : on la cherche en partant du dedans."""
    oe, ray, hors = YEUX[QUI]
    g = repere_oeil(1)[0]
    c = P_(oe[0], oe[1], .0) + g * np.linspace(0, .2, 400)[:, None]
    p = c[np.argmax(f.champ(c) > 0)] - g * ray * TS * (1 - hors)
    q = p - NUQUE
    oe[:] = q @ D / LT / TS, q @ G / TS, p[0] / TS


def paupieres_closes(C, P, s, peau, trait, force=1.):
    """Sous l'œil, la peau porte l'œil fermé : une paupière et un trait de cils. Rend aussi la distance au centre, pour les tours d'œil."""
    oe, ray, _ = YEUX[QUI]
    _, a, b = repere_oeil(s)
    d = (P - P_(oe[0], oe[1], s * oe[2])) / TS
    u, w, co = d @ a / ray, d @ b / ray, (P[:, 0] * s > .02) * L_(-.70, -.85, P[:, 1])
    C = pose_(C, peau, force * co * L_(1.12, .95, np.hypot(u, w)))
    return pose_(C, trait, .92 * co * np.exp(-((w + .34 - .42 * u * u) / .085) ** 2) * L_(1.0, .82, np.abs(u))), u * ray, w * ray, co


def tete_ane(f, o):
    """Une grosse tête longue : le front bombé, des arcades lourdes, des joues rondes, le chanfrein droit, un museau de velours."""
    f.cone(P_(-.03, .012), P_(.14, -.002), .086, .086, k=.05, **o)
    f.oeuf(P_(.10, -.040), np.array([.066, .062, .062]), k=.04, **o)                    # le front
    f.cone(P_(.14, .002), P_(.46, .002), .082, .062, k=.05, **o)
    f.cone(P_(.46, .002), P_(.84, .010), .062, .056, k=.05, **o)
    f.cone(P_(.30, -.036), P_(.80, -.018), .032, .030, k=.05, **o)                      # le chanfrein
    f.oeuf(P_(.95, .008), np.array([.068, .060, .058]), k=.05, teinte='nez', **o)         # le museau, plus large que haut
    f.cone(P_(.86, .058), P_(.975, .052), .030, .034, k=.022, teinte='nez', **o)         # la lèvre du bas, un peu pendante
    for s in (1, -1):
        f.oeuf(P_(.20, .066, s * .034), np.array([.040, .074, .070]), k=.05, **o)       # la joue
        f.cone(P_(.24, .076, s * .026), P_(.78, .046, s * .014), .046, .034, k=.05, **o)
        f.cone(P_(.200, -.030, s * .056), P_(.345, -.030, s * .053), .024, .020, k=.030, **o)      # l'arcade
        f.cone(P_(.250, .030, s * .062), P_(.360, .026, s * .054), .013, .012, k=.030, **o)       # sous l'œil
        f.cone(P_(.955, -.016, s * .034), P_(1.005, .006, s * .036), .023, .024, k=.026, teinte='nez', **o)      # l'aile du naseau
    for x, a, l, w in ((0, -.11, .30, .024), (-.020, -.10, .24, .020), (.022, -.09, .26, .020), (-.036, -.05, .16, .016), (.038, -.05, .17, .016)):      # la touffe entre les oreilles, qui tombe sur le front
        f.cone(P_(a, -.066, x * .5), P_(a + .12, -.108, x), w, w, k=.012, teinte='crin', sens=D, **o)
        f.cone(P_(a + .12, -.108, x), P_(a + l, -.108, x * 1.7), w, .007, k=.010, teinte='crin', sens=D, **o)


def ane_(f, v):
    """Le ventre rond, le dos droit, la crinière courte et droite, des joues velues."""
    f.cone(court((0, -.10, .950)), court((0, .22, .945)), .318, .330, k=.10, poil=0, os='axe')
    f.cone(court((0, -.46, 1.36)), court((0, .30, 1.375)), .085, .095, k=.10, poil=0, teinte='dos', os='axe')
    L = [np.array(q, float) for q in ((0, -.44, 1.480), (0, -.60, 1.605), (0, -.77, 1.760), (0, -.93, 1.868), (0, -1.03, 1.885))]
    for i in range(17):
        t = i / 16 * 4
        k = min(3, int(t))
        a, u = L[k] * (1 - t + k) + L[k + 1] * (t - k), U(np.array([0, .52, .85]))
        l = .075 * math.sin(math.pi * (.10 + .80 * i / 16)) ** .7
        f.oeuf(a + u * l * .55, (.019, .030, .024 + l * .62), k=.012, poil=0, teinte='crin', sens=u, rot=Rx(-31), os='axe')


SILLONS = (([(-.40, 1.32), (-.36, 1.12), (-.42, .96)], .040, -.26), ([(-.30, 1.24), (-.27, 1.08)], .060, .12), ([(-.62, 1.30), (-.68, 1.12)], .030, -.20), ([(-.50, 1.24), (-.56, 1.06)], .055, .16),
           ([(.30, 1.20), (.36, 1.02), (.31, .88)], .040, -.26), ([(.52, 1.26), (.50, 1.08), (.52, .92)], .070, .15), ([(.67, 1.16), (.645, .96), (.60, .80)], .024, -.24), ([(-.60, 1.22), (-.78, 1.40), (-.95, 1.60)], .026, -.18),
           ([(.02, 1.18), (.20, 1.16)], .090, .07), ([(-.52, .86), (-.55, .62)], .020, -.14), ([(.56, .78), (.68, .62)], .020, -.16))          # (place, largeur, force), vus de côté


# ------------------------------------------------------------------ les robes
def robe(nom, f, P, N, J):
    R, x, y, z = ROBES[nom], np.abs(P[:, 0]), P[:, 1], P[:, 2]
    T = {k: R[k] for k in ('corps', 'dos', 'clair', 'bout', 'crin')}
    T.update(roux=R['corps'], fanon=R['crin'] if nom != 'ane' else R['corps'], sabot=(.110, .088, .066), nez=R['bout'] if nom != 'ane' else R['corps'])
    nez = np.array(T['nez'])
    W, C, K = 0, 0, 0
    for g in f.f:
        w = np.exp(-np.clip(f.dist(g, P), -.004, None) / .012)[:, None] + 1e-14
        W, C, K = W + w, C + w * np.array(T[g['teinte']]), K + w[:, 0] * (g['teinte'] == 'crin')
    C, K = C / W, L_(.35, .65, K / W[:, 0])
    tronc = L_(.70, .82, z) * (1 - K)
    C = pose_(C, R['clair'], .75 * L_(1.06, .86, z + .02 * bruit(P, 9, 2)) * tronc * L_(-.70, -.55, y))
    C = pose_(C, R['clair'], .55 * tronc * np.exp(-((y - .30) / .10) ** 2 - ((z - .98) / .12) ** 2))      # le pli du flanc
    if nom == 'gris':                                                         # les pommelures : des ronds clairs, serrés sur la croupe et les flancs
        r = np.random.default_rng(3)
        g = np.c_[r.uniform(-.34, .34, 5200), r.uniform(-.9, .85, 5200), r.uniform(.72, 1.6, 5200)]
        g = g[np.abs(f.champ(g)) < .02]
        ok = []
        for q in g:
            if all(((q - p) ** 2).sum() > .050 ** 2 for p in ok):
                ok.append(q)
        e = cKDTree(np.array(ok)).query(P + .006 * np.stack([bruit(P, 38, i) for i in (21, 22, 23)], 1), k=2)[0]
        C = pose_(C, R['clair'], (.50 + .16 * bruit(P, 9, 12)) * L_(.003, .024, e[:, 1] - e[:, 0]) * L_(.050, .022, e[:, 0]) * tronc * L_(.80, .95, z) * np.where(y > -.1, 1., .75) * L_(-1.0, -.6, y))
        C = pose_(C, R['clair'], .70 * L_(-.82, -.98, y) * (1 - K) * (z > .9))      # la tête plus claire
    jambe = L_(.70, .50, z) * (y > -.80)
    C = pose_(C, R['bout'], .92 * jambe * (1 - K))
    q = P - P_(1., .012)
    if nom != 'ane':
        C = pose_(C, nez, .88 * L_(.150, .085, np.linalg.norm(q, axis=1) + .008 * bruit(P, 30, 4)))
    if nom == 'ane':
        C = croix(C, R, P, N, x, y, z, K)
    for i, (s, av) in enumerate(((-1, 1), (1, 1), (-1, 0), (1, 0))):          # les balzanes
        if R['blanc'][i]:
            C = pose_(C, (.72, .69, .62), (np.sign(P[:, 0]) == s) * ((y < 0) == bool(av)) * (y > -.8) * (x > .05) * L_(.335, .315, z + .012 * bruit(P, 45, 6) - (.05 if av else 0)) * (y < .83 if not av else 1))
    if nom == 'bai':                                                          # la liste
        q = P - P_(0, 0)
        t, h = q @ D / LT, q @ G
        w = np.interp(t, (.12, .22, .34, .80, .98), (0, .030, .017, .020, .034)) + .003 * bruit(P, 40, 8)
        C = pose_(C, (.74, .71, .65), L_(w + .004, w - .004, x) * L_(.10, .15, t) * L_(1.06, 1.0, t) * L_(.02, -.005, h) * (1 - K))
    sab = np.minimum.reduce([np.linalg.norm((P - J[IX[f'{n}_{c}']]) [:, :2] - [0, -.045], axis=1) for n in ('toes', 'pad') for c in 'LR'])
    C = pose_(C, np.array([.135, .108, .082]) if nom == 'bai' else np.array([.090, .078, .068]), L_(.070, .060, z) * (sab < .12))
    # le poil ras : un grain fin ; les crins : de longues stries
    C = C * (1 + (1 - K) * (.05 * bruit(P, 14, 1) + .045 * bruit(P * [1, .35, 1], 210, 9)))[:, None]
    st = bruit(P * [1, 1, .16], 330, 5) + .7 * bruit(P * [1, 1, .16], 120, 6)
    C = C * (1 + K * (.34 * st))[:, None]
    # les muscles : des creux et des bosses, à peine
    m = np.zeros(len(P))
    for L, l, k in SILLONS:
        L = court([[0, *q] for q in L])[:, 1:]
        d = np.min([Champ.dist(dict(t='c', a=np.array([*a, 0]), b=np.array([*b, 0]), ra=0., rb=0.), np.c_[y, z, 0 * y]) for a, b in zip(L, L[1:])], 0)
        m += k * np.exp(-(d / l) ** 2)
    C = C * (1 + m * L_(.05, .12, x) * (1 - K))[:, None]
    # les tours : l'œil, le naseau, la bouche
    if nom == 'ane':
        C = visage_ane(C, R, P, K)
    else:
        for s in (1, -1):
            C, u, w, co = paupieres_closes(C, P, s, np.array(R['corps']) * .85, (.012, .009, .008))
            C = pose_(C, np.array(R['bout']) * .8, .42 * co * L_(.052, .024, np.hypot(u / 1.3, w)) * L_(.0, .018, np.hypot(u, w)))
            C = pose_(C, (.010, .008, .008), .9 * L_(.017, .010, np.linalg.norm((P - P_(.985, -.004, s * .052)) * [.8, 1, 1], axis=1)))
        q = P - P_(.93, .040)
        C = pose_(C, np.array(R['bout']) * .5, .7 * np.exp(-((q @ G / TS) / .004) ** 2) * L_(.10, .07, np.linalg.norm(q, axis=1)))
    ao = np.mean([np.clip(f.champ(P + N * h) / h, 0, 1) for h in (.014, .035, .08, .15)], 0)
    haut = np.clip(N[:, 2], 0, 1) ** 2 * (1 - K)
    return C * (.42 + .58 * ao)[:, None] * (.84 + .16 * np.clip(N[:, 2] + .6, 0, 1))[:, None] * (1 + .10 * haut)[:, None]


def repere_oeil(s):
    """L'œil : dehors, vers l'avant, vers le haut. La paupière tombe un peu vers l'arrière : un regard doux ; vers l'avant, il paraît fâché."""
    g = U(np.array([s, 0, 0]) - G * .24 + D * .22)
    a = np.array([0, -1., .10])
    a = U(a - g * (a @ g))
    h = np.cross(g, a)
    return g, a, h * np.sign(h[2])


def visage_ane(C, R, P, K):
    """Tout est fondu : le museau clair remonte dans le gris, un tour d'œil de farine, les naseaux et la bouche sombres."""
    q = P - P_(0, 0)
    t, h, x = q @ D / LT / TS, q @ G / TS, P[:, 0] / TS
    tete = L_(-.10, .02, t) * L_(-.70, -.85, P[:, 1]) * L_(.21, .16, np.hypot(h - .01, x))             # jamais sur le poitrail, qui est plus loin dans la même direction
    flou = .035 * bruit(P, 26, 41) + .022 * bruit(P * [1, .5, .5], 90, 42)
    creme = np.array([.50, .455, .385])
    C = pose_(C, np.array(R['clair']) * 1.05, .42 * tete * (1 - K) * L_(.050, .110, h + .4 * flou) * L_(.05, .30, t))                # la gorge et le dessous des joues
    C = pose_(C, creme, .97 * tete * L_(.56, .93, t + flou + .9 * np.clip(h, -.05, .05)) ** 1.25)
    C = pose_(C, np.array(R['dos']) * .80, .55 * tete * (1 - K) * np.exp(-(x / .030) ** 2) * L_(-.01, -.035, h) * L_(.10, .25, t) * L_(.70, .50, t))      # le chanfrein plus sombre
    C = pose_(C, (.150, .118, .108), .62 * tete * L_(.945, 1.045, t + .5 * flou))                                     # le bout du nez, à peine rosé et gris
    for s in (1, -1):
        _, u, w, co = paupieres_closes(C, P, s, creme, creme)
        co = co * tete
        C = pose_(C, creme * .92, .74 * co * L_(.054, .022, np.hypot(u / 1.25, w + .004) + .22 * flou))
        C = pose_(C, np.array(R['dos']) * .75, .55 * co * np.exp(-((w - .044 + .25 * u * u / .05) / .011) ** 2) * L_(.055, .030, np.abs(u)))      # l'ombre de l'arcade
        C = paupieres_closes(C, P, s, creme * .92, (.018, .013, .011), 0.)[0]
        e = P - P_(.985, -.010, s * .056)
        C = pose_(C, (.012, .009, .009), .95 * tete * L_(.0165, .0095, np.linalg.norm(np.stack([(e @ D) * .62 + (e @ G) * .30, (e @ G) * 1.05, e[:, 0] * .45], 1), axis=1) / TS))
    q = P - P_(.93, .040)
    bou = h - .040 - .010 * L_(.98, .84, t)
    return pose_(C, (.050, .036, .032), .70 * tete * np.exp(-(bou / .0060) ** 2) * L_(.80, .87, t))


def croix(C, R, P, N, x, y, z, K):
    """L'âne : la raie du dos, la bande des épaules, le ventre et le dedans des jambes clairs, le poil bourru."""
    g = .006 * bruit(P, 40, 31)
    raie = L_(.030, .018, x + g) * L_(1.30, 1.36, z) * L_(-.52, -.46, y)
    bande = L_(.030, .016, np.abs(y + .40 - .10 * (1.40 - z)) + g) * L_(1.02, 1.12, z + g) * (y < -.2)
    C = pose_(C, (.040, .031, .026), .88 * np.maximum(raie, bande) * (1 - K))
    C = pose_(C, np.array(R['clair']) * 1.2, .92 * L_(.96, .80, z + 2 * g) * L_(.62, .70, z) * (y > -.62) * (1 - K))
    C = pose_(C, R['clair'], .55 * L_(.05, -.45, N[:, 0] * np.sign(P[:, 0])) * L_(.95, .80, z) * L_(.12, .20, z) * (y > -.80))
    anneaux = L_(.35, .8, np.sin(z * 95 + 6 * bruit(P, 12, 33))) * L_(.70, .62, z) * L_(.34, .44, z) * L_(.0, .4, N[:, 0] * np.sign(P[:, 0]) + .4) * (y > -.80)
    C = pose_(C, (.055, .044, .037), .38 * anneaux)
    return C * (1 + (1 - K) * (.10 * bruit(P * [1, 1, .4], 120, 34) + .08 * bruit(P, 26, 35)))[:, None]


def oreilles():
    S, nu, nv, (H, W) = [], 9, 7 if QUI == 'cheval' else 10, BETES[QUI]['oreille']
    ane = QUI == 'ane'
    ax = U(-D * .62 - G * .78) if not ane else U(-D * .84 - G * .54)
    av = U(D - ax * (D @ ax))
    for c, s in COTE.items():
        a_ = U(ax + np.array([s * (.14 if not ane else .36), 0, 0]))
        o_ = U(av + np.array([s * (.55 if not ane else .62), 0, 0]))
        o_ = U(o_ - a_ * (o_ @ a_))
        la, base = np.cross(a_, o_) * s, P_(-.01, -.050, s * .048) if not ane else P_(-.045, -.034, s * .052)
        V, ep = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 1))
        for i, q in enumerate(np.linspace(0, 1, nv)):
            w = W * np.interp(q, [0, .15, .4, .65, .85, 1], [.70, .92, 1., .80, .46, .05] if not ane else [.50, .66, .96, 1.0, .74, .16])
            for j in range(nu):
                a = math.radians((-140 + 280 * j / (nu - 1)) * (1 if not ane else np.interp(q, [0, .35, 1], [1.08, .92, .70])))
                V[i, j] = base + a_ * (H * q - .02) + la * math.sin(a) * w - o_ * math.cos(a) * w * .85 + o_ * .018 * q * q - la * .016 * math.sin(q * 3) * .5
                if ane:                                                       # elle se penche vers l'arrière et s'ouvre au bout, le bord ondule un peu
                    V[i, j] += np.array([s, 0, 0]) * .050 * q ** 2.2 - o_ * .040 * math.sin(math.pi * q) * .6 + la * .006 * math.sin(9 * q + j) * q
                ep[i, j] = .003 if not ane else .0095 * (1 - abs(2 * j / (nu - 1) - 1) ** 3) * (1 - q ** 6) + .0008
        N = U(np.cross(np.gradient(V, axis=1), np.gradient(V, axis=0)))
        N *= np.sign(((V - V.mean(1, keepdims=True)) * N).sum(-1).mean())
        for face in (1, -1):
            S.append(dict(V=V + N * ep * face, N=N * face, face=face, devant=o_, os=f'ear_{c}'))
    return S


def endroit(V, N, F):
    t = V[F]
    return F[:, ::-1] if (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * N[F].mean(1)).sum() < 0 else F


def batir(n=512):
    triangles = 5000 if QUI == 'cheval' else 4600
    J = os_repos()
    f = forme(J)
    pose_oeil(f)
    V, F = f.peau(.0095, .07)
    V[:, 2] = np.maximum(V[:, 2], 0)                                         # la sole est plate
    k = np.linalg.norm(V - P_(.45, 0), axis=1) / TS
    garde = np.maximum(np.clip(1 - (k - .26) / .12, 0, 1) * .55, np.clip((.22 - V[:, 2]) / .08, 0, 1) * .25)
    garde = np.maximum(garde, .30 * ((np.abs(V[:, 0]) < .10) & (V[:, 1] > -.6) & (V[:, 1] < .6) & ((V[:, 2] < .86) & (V[:, 2] > .66) | (V[:, 2] > 1.36))))      # le ventre et le dos font le contour
    V, F = alleger(V, F, triangles, garde)
    nor = lambda P: f.normale(P, .004)
    N, W = nor(V), f.poids(V, J, .022)
    vois = [set() for _ in V]
    for a in F:
        for i in range(3):
            vois[a[i]].update((a[(i + 1) % 3], a[(i + 2) % 3]))
    vo = [np.array(sorted(q)) for q in vois]
    for _ in range(3):
        W = np.stack([.5 * W[i] + .5 * W[q].mean(0) for i, q in enumerate(vo)])
    S = [dict(V=V, N=N, F=endroit(V, N, F), W=W, genre='corps')]
    for o in oreilles():
        nv, nu = o['V'].shape[:2]
        Q = np.array([[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, i * nu + j, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)]).reshape(-1, 3)
        Vo, No = o['V'].reshape(-1, 3), o['N'].reshape(-1, 3)
        w, q = np.zeros((len(Vo), len(NOMS))), np.repeat(np.clip(np.linspace(0, 1, nv) * 5, 0, 1), nu)
        w[:, IX[o['os']]], w[:, IX['head']] = q, 1 - q
        S.append(dict(V=Vo, N=No, F=endroit(Vo, No, Q), W=w, genre='dos' if o['face'] > 0 else 'dedans', devant=o['devant'], haut=np.repeat(np.linspace(0, 1, nv), nu), bord=np.tile(np.abs(np.linspace(-1, 1, nu)), nv)))
    for c, s in COTE.items():
        g, xg, zg = repere_oeil(s)
        R, ce = YEUX[QUI][1] * TS, P_(*YEUX[QUI][0][:2], s * YEUX[QUI][0][2])
        an = [g] + [g * math.cos(a) + (xg * math.cos(u) + zg * math.sin(u)) * math.sin(a) for a in np.radians((28, 58, 92)) for u in np.linspace(0, TAU, 10, endpoint=False)]
        Q = np.array([[0, 1 + j, 1 + (j + 1) % 10] for j in range(10)] + [q for i in range(2) for j in range(10) for q in ([1 + i * 10 + j, 1 + (i + 1) * 10 + j, 1 + (i + 1) * 10 + (j + 1) % 10], [1 + i * 10 + j, 1 + (i + 1) * 10 + (j + 1) % 10, 1 + i * 10 + (j + 1) % 10])])
        No = np.array(an)
        w = np.zeros((len(No), len(NOMS)))
        w[:, IX[f'eye_{c}']] = 1
        S.append(dict(V=ce + No * R, N=No, F=endroit(ce + No * R, No, Q), W=w, genre='oeil', x=xg, z=zg, c=ce))
        # les paupières : celle du haut est lourde et passe devant l'œil, celle du bas l'ourle
        for haut, e0 in ((1, 1.13), (-1, 1.07)):
            nl, V_, N_ = 9, [], []
            amande = ([21, 14, -12] if QUI == 'ane' else [24, 17, -10]) if haut > 0 else [-37, -32, -14]
            for i in range(4):
                for th in np.linspace(-1, 1, nl):
                    bord = np.radians(np.interp(abs(th), [0, .6, 1], amande))      # où s'arrête la paupière : une amande
                    fin = np.radians(88. * haut)
                    el = bord + (fin - bord) * (0, .10, .45, 1)[i]
                    az = th * np.radians(74)
                    n_ = g * math.cos(az) * math.cos(abs(el)) + xg * math.sin(az) + zg * math.sin(el) * math.cos(az)
                    n_ = U(n_)
                    V_.append(ce + n_ * R * (e0 if i else 1.015) * [1., 1.0, .98, .94][i]), N_.append(n_)
            V_, N_ = np.array(V_), np.array(N_)
            Q_ = np.array([[i * nl + j, i * nl + j + 1, (i + 1) * nl + j + 1, i * nl + j, (i + 1) * nl + j + 1, (i + 1) * nl + j] for i in range(3) for j in range(nl - 1)]).reshape(-1, 3)
            w = np.zeros((len(V_), len(NOMS)))
            w[:, IX['head']] = 1
            S.append(dict(V=V_, N=N_, F=endroit(V_, N_, Q_), W=w, genre='paupiere', c=ce, axes=(g, xg, zg), amande=amande, sens=haut))
    base = np.cumsum([0] + [len(q['V']) for q in S])
    Va, Na, Wa = (np.concatenate([q[k] for q in S]) for k in 'VNW')
    Fa = np.concatenate([q['F'] + o for q, o in zip(S, base)])
    ag = np.concatenate([1 + (.8 if QUI == 'cheval' else 1.5) * np.clip(1 - (np.linalg.norm(q['V'] - P_(.45, 0), axis=1) - .28 * max(1, TS * .95)) / .1, 0, 1) if q['genre'] == 'corps' else np.full(len(q['V']), 3.0 if q['genre'] in ('oeil', 'paupiere') else 1.2) for q in S])
    uv = deplier(Va, Fa, ag)
    images, M, o, L = {}, np.zeros((n, n), bool), 0, []
    for q in S:
        Pi, Ni, Mi = etaler(q['V'], q['N'], q['F'], uv[o:o + len(q['F'])], n)
        o += len(q['F'])
        L.append((q, Pi[Mi], Ni[Mi], Mi))
        M |= Mi
    proche = distance_transform_edt(~M, return_distances=False, return_indices=True)
    for nom in BETES[QUI]['robes']:
        R = ROBES[nom]
        I = np.zeros((n, n, 3))
        for q, P, Nn, Mi in L:
            if q['genre'] == 'corps':
                I[Mi] = robe(nom, f, P, nor(P), J)
            elif q['genre'] == 'oeil':
                d = U(P - q['c'])
                x, z = d @ q['x'], d @ q['z']                                 # presque noir, un brun chaud qui s'éclaire vers le bas, un reflet
                C = pose_(np.broadcast_to((.0100, .0065, .0050), (len(P), 3)), (.060, .026, .011), .85 * L_(.15, -.55, z) * L_(.95, .60, np.hypot(x, z)))
                C = pose_(C, (.002, .002, .002), L_(.50, .30, np.hypot(x * .62, z * 1.25)))
                C = pose_(C, (.16, .19, .23), .40 * L_(.30, .10, np.hypot((x + .10) * .55, z - .40)))                        # le ciel, en haut
                I[Mi] = pose_(C, (.95, .95, .92), np.maximum(L_(.170, .110, np.hypot(x - .22, z - .16)), .5 * L_(.07, .04, np.hypot(x + .24, z + .22))))
            elif q['genre'] == 'paupiere':
                n_ = U(P - q['c'])
                e_, a_, z_ = (n_ @ k for k in q['axes'])
                az = np.degrees(np.arcsin(np.clip(a_, -1, 1)))
                h = (np.degrees(np.arctan2(z_, np.maximum(e_, 1e-3))) - np.interp(np.abs(az) / 74, [0, .6, 1], q['amande'])) * q['sens']      # en degrés depuis le bord : les cils
                I[Mi] = pose_(np.broadcast_to(np.array([.40, .36, .30]) * (.50 if q['sens'] > 0 else .85) if nom == 'ane' else np.array(R['corps'] if nom == 'bai' else R['clair']) * (.80 if q['sens'] > 0 else .65), (len(P), 3)), (.016, .012, .010), L_(10., 5., h)) * (1 + .12 * bruit(P, 260, 8))[:, None]
            else:
                d, k = cKDTree(q['V']).query(P, k=3)
                w = 1 / (d + 1e-5)
                w /= w.sum(1, keepdims=True)
                h, bo = (q['haut'][k] * w).sum(1), (q['bord'][k] * w).sum(1)
                C = pose_(np.broadcast_to(np.array(R['corps']) * .95, (len(P), 3)), R['bout'], L_(.55, .95, h) * .8) if q['genre'] == 'dos' and nom != 'ane' else pose_(np.broadcast_to(np.array(R['corps']) * 1.05, (len(P), 3)), R['crin'], np.maximum(L_(.72, .90, h), .8 * L_(.80, .97, bo) * L_(.2, .4, h))) if q['genre'] == 'dos' else pose_(pose_(np.broadcast_to(np.array(R['clair']) * .85, (len(P), 3)), np.array(R['bout']) * .45, L_(.55, .1, bo) * L_(.95, .3, h) * .8), R['crin'], np.maximum(L_(.80, .93, h), L_(.86, .98, bo) * L_(.2, .4, h))) if nom == 'ane' else pose_(np.broadcast_to(np.array(R['bout']) * 1.3, (len(P), 3)), np.array(R['clair']) * .8, L_(.45, .9, bo))
                I[Mi] = C * (1 + .15 * bruit(P * [1, 1, .2], 300, 8))[:, None]
        images[nom] = I[proche[0], proche[1]]
    cle, V2, N2, W2, U2, F2 = {}, [], [], [], [], np.zeros_like(Fa)
    for i, (g, u) in enumerate(zip(Fa, uv)):
        for a in range(3):
            c = (int(g[a]), round(u[a, 0], 5), round(u[a, 1], 5))
            if c not in cle:
                cle[c] = len(V2)
                V2.append(Va[g[a]]), N2.append(Na[g[a]]), W2.append(Wa[g[a]]), U2.append(u[a])
            F2[i, a] = cle[c]
    V2, N2, W2, U2 = map(np.array, (V2, N2, W2, U2))
    # des mèches qui dépassent : le bas de la crinière, la queue, les fanons
    r, nf = np.random.default_rng(12), len(S[0]['F'])
    ct, nm = V2[F2[:nf]].mean(1), U(N2[F2[:nf]].mean(1))
    crin = [g for g in f.f if g['teinte'] in ('crin', 'fanon')]
    dc, da = np.min([f.dist(g, ct) for g in crin], 0), np.min([f.dist(g, ct) for g in f.f if g['teinte'] not in ('crin', 'fanon')], 0)
    p = np.linalg.norm(np.cross(V2[F2[:nf, 1]] - V2[F2[:nf, 0]], V2[F2[:nf, 2]] - V2[F2[:nf, 0]]), axis=1) * (dc < .006) * (da > .004) * (np.abs(nm[:, 2]) < .6) * (ct[:, 1] > -.98) * np.where(ct[:, 1] > .7, 1., np.where(ct[:, 2] < .3, 3., 1.6))
    Vt, Nt, Wt, Ut, Ft = [], [], [], [], []
    if QUI == 'ane':
        p = p * (ct[:, 2] < .75)                                               # la touffe de la queue seulement
    for i in r.choice(nf, 130 if QUI == 'cheval' else min(30, int((p > 0).sum())), replace=False, p=p / p.sum()):
        g = U(np.array([.12 if ct[i, 1] < -.3 else 0, .05, -1.]) + r.normal(0, .14, 3))
        g, w, l = U(g - nm[i] * (g @ nm[i])), .011 + .007 * r.random(), (.07 if ct[i, 2] < .3 else .16) * r.uniform(.8, 1.3)
        la, o_, P0 = U(np.cross(nm[i], g)), len(V2) + len(Vt), ct[i] - nm[i] * .006 - g * .02
        for q in (P0 - la * w, P0 + la * w, P0 + g * l + nm[i] * l * .22):
            Vt.append(q), Nt.append(nm[i]), Wt.append(W2[F2[i]].mean(0)), Ut.append(U2[F2[i, len(Vt) % 3]])
        Ft.append([o_ + 1, o_, o_ + 2])
    if QUI == 'ane':                                                           # le poil bourru : des mèches de la couleur de la peau, aux joues, au poitrail, sous le ventre ; de longs poils clairs dans les oreilles
        t_, h_ = (ct - NUQUE) @ D / LT / TS, (ct - NUQUE) @ G / TS
        aire = np.linalg.norm(np.cross(V2[F2[:nf, 1]] - V2[F2[:nf, 0]], V2[F2[:nf, 2]] - V2[F2[:nf, 0]]), axis=1) * (da < .012)
        tete = ct[:, 1] < -.80
        for zone, n_, l_, sens in ((tete * (h_ > .045) * (t_ < .75) * (t_ > .05), 46, .040, D * .3 + np.array([0, .5, -.8])), (~tete * (ct[:, 2] < .80) * (ct[:, 2] > .55) * (np.abs(ct[:, 1]) < .45) * (nm[:, 2] < -.2), 44, .050, np.array([0, .5, -.6])),
                                   ((ct[:, 1] < -.52) * (ct[:, 1] > -.95) * (ct[:, 2] < 1.45) * (ct[:, 2] > .85) * (nm[:, 1] < -.2), 40, .050, np.array([0, -.1, -1.]))):
            q_ = aire * zone
            for i in r.choice(nf, min(n_, int((q_ > 0).sum())), replace=False, p=q_ / q_.sum()):
                g = U(U(sens) + r.normal(0, .22, 3))
                g, w, l = U(g - nm[i] * (g @ nm[i])), .012 + .006 * r.random(), l_ * r.uniform(.7, 1.3)
                la, o_, P0 = U(np.cross(nm[i], g)), len(V2) + len(Vt), ct[i] - nm[i] * .004 - g * .012
                for k_, q in enumerate((P0 - la * w, P0 + la * w, P0 + g * l + nm[i] * l * .30)):
                    Vt.append(q), Nt.append(nm[i]), Wt.append(W2[F2[i]].mean(0)), Ut.append(U2[F2[i, k_]] * .3 + U2[F2[i]].mean(0) * .7)
                Ft.append([o_ + 1, o_, o_ + 2])
        debut = np.cumsum([0] + [len(q['F']) for q in S])
        for q, d0, d1 in zip(S, debut, debut[1:]):
            if q['genre'] != 'dedans':
                continue
            ax_ = U(q['V'][-5] - q['V'][4])
            ids = np.arange(d0, d1)
            hh, bb = q['haut'][q['F']].mean(1), q['bord'][q['F']].mean(1)
            q_ = ((hh < .62) & (hh > .06) & (bb > .35) & (bb < .95)).astype(float)
            for i in r.choice(ids, 11, replace=False, p=q_ / q_.sum()):
                c_, n__ = V2[F2[i]].mean(0), U(N2[F2[i]].mean(0))
                g = U(ax_ * .85 + n__ * .34 + r.normal(0, .10, 3))
                la, l, o_ = U(np.cross(n__, g)), r.uniform(.060, .100), len(V2) + len(Vt)
                for k_, p_ in enumerate((c_ - la * .013, c_ + la * .013, c_ + g * l)):
                    Vt.append(p_), Nt.append(U(n__ + q['devant'])), Wt.append(W2[F2[i]].mean(0)), Ut.append(U2[F2[i, k_]] * .3 + U2[F2[i]].mean(0) * .7)
                Ft.append([o_, o_ + 1, o_ + 2] if np.cross(la, g) @ q['devant'] > 0 else [o_ + 1, o_, o_ + 2])
    return dict(V=np.r_[V2, Vt], N=np.r_[N2, Nt], W=np.r_[W2, Wt], U=np.r_[U2, Ut], F=np.r_[F2, Ft].astype(int), J=J), images


# ------------------------------------------------------------------ les gestes
FOULEE = dict(marche=1.42, trot=2.30)                                          # mètres par cycle, avant l'échelle
DUREES = dict(cheval=dict(marche=1.12, trot=.70), ane=dict(marche=1.00, trot=.58))      # secondes
POINTE = np.array([0, -.105, -.140])                                              # du boulet à la pince
ZERO_ = {**ZERO, 'cou': 0.}


def pince(a):
    """Le sabot bascule sur sa pince : de combien le boulet avance et monte."""
    return POINTE - Rx(a) @ POINTE


def gestes(K):
    j, DUREE, ane, z_ = K.j, DUREES[QUI], QUI == 'ane', .95 / ECH                  # z_ : les hauteurs du monde (une auge, une porte) ne changent pas avec la bête
    mz = P_(1.02, .02) - j['head']

    def tend(base, yy, zz, pique, cou=0., **k):
        """Trouve les trois angles de l'encolure qui amènent le bout du nez à (y, z), la tête inclinée de « pique »."""
        b = etat(base, **k)
        b['cou'] = cou
        R0 = float(np.degrees(np.arctan2(-D[1], -D[2])))

        def e(a):
            R, T = K.poser({**b, 'neck_1_leve': a[0], 'neck_2_leve': a[1], 'head_leve': a[2]})
            q, d = T[IX['head']] + R[IX['head']] @ mz, R[IX['head']] @ D
            return [(q[1] - yy) * 8, (q[2] - zz) * 8, (np.degrees(np.arctan2(-d[1], -d[2])) - pique) / 60, (a[0] - a[1]) / 400]
        r = least_squares(e, (-40., -20., -10.))
        return {**b, 'neck_1_leve': r.x[0], 'neck_2_leve': r.x[1], 'head_leve': r.x[2]}
    debout_ = etat({**ZERO_, **(dict(neck_1_leve=-13., neck_2_leve=-5., head_leve=9., oreille_L_tourne=12., oreille_R=-9., oreille_R_tourne=-5.) if ane else {})}, av=dict(angle=-2), ar=dict(angle=10), av_L=dict(y=-.03, angle=0), av_R=dict(y=.02, angle=-4), ar_L=dict(y=.05, angle=6), queue_tourne=(1, 1, 1, 0, 0))
    a_ = pince(32)
    repos = plat(ar_R=dict(y=-.13 + a_[1], z=a_[2], angle=2, orteils=32), hips_penche=-3.2, spine_1_penche=2.2)                     # un pied arrière au repos, sur la pince
    broute_ = tend(debout_, -1.40 if ane else -1.36, .045, 4, .13, z=-.045, hips_leve=-2, chest_leve=-9, av_L=dict(y=-.20, angle=8), av_R=dict(y=.13, angle=-10), ar_L=dict(y=.10, angle=4), ar_R=dict(y=-.08, angle=14))
    mange_ = tend(debout_, -1.40 * (1.06 if ane else 1), .62 * z_, 18 if not ane else 30, .04, chest_leve=-3, av_L=dict(y=-.08, angle=3), ar_R=dict(y=-.06, angle=13))
    porte_ = tend(debout_, -1.66 if not ane else -1.74, 1.44 if not ane else 1.66, 44 if not ane else 52, .07 if not ane else .10, chest_leve=1, av_L=dict(y=-.02))
    brosse_ = tend({**debout_, **repos}, -1.36, 1.12 if not ane else 1.02, 22, 0.)
    dort_ = tend({**debout_, **repos}, -1.33, 1.00 if not ane else .92, 16, 0., oreille_L=-24, oreille_R=-28, oreille_L_tourne=42, oreille_R_tourne=46)

    def souffle(d, a, f=1.):
        return plus(d, souffle=.007 * f * math.sin(a), chest_leve=.25 * f * math.sin(a), neck_1_leve=-.4 * f * math.sin(a - .5))

    def queue(d, t, T, coups, vif=1.):
        """Elle pend et respire ; à chaque coup, elle chasse une mouche : la base part, le bout suit et claque."""
        for i in range(5):
            u = TAU * t / T
            x, l = (1. + .7 * i) * math.sin(u - .5 * i), .6 * i * math.sin(2 * u - .4 * i)
            for t0, s in coups:
                w = (t - t0 - .075 * i) / .95
                if 0 < w < 1:
                    x += s * vif * (10, 17, 20, 18, 14)[i] * math.sin(TAU * w) * math.sin(math.pi * w)
                    l += vif * (10, 8, 5, 4, 3)[i] * math.sin(math.pi * w) ** 2
            plus(d, **{f'tail_{i + 1}_tourne': x, f'tail_{i + 1}_leve': l})
        return d

    def oreille(d, t, L):
        """L : (instant, côté, angle) ; l'oreille vise un bruit, y reste, revient."""
        for t0, c, x, dur in L:
            k = L_(t0, t0 + .12, t) * L_(t0 + dur + .25, t0 + dur, t)
            plus(d, **{f'oreille_{c}_tourne': x * float(k)})
        return d
    C = lambda t, T, X: courbe(T, X, t)

    def debout(q):
        T = 8.
        t, a, d = q * T, TAU * q, dict(debout_)
        souffle(d, 2 * a)
        plus(d, x=.012 * math.sin(a), hips_penche=1.0 * math.sin(a), spine_1_penche=-.7 * math.sin(a), neck_1_tourne=C(t, [0, 1, 2, 3.6, 4.8, 6.4, 7.4, 8], [0, 0, 9, 9, -7, -7, 0, 0]), neck_2_tourne=C(t, [0, 1.1, 2.1, 3.6, 4.9, 6.4, 7.5, 8], [0, 0, 9, 9, -8, -8, 0, 0]),
             head_tourne=C(t, [0, .9, 1.8, 3.6, 4.6, 6.4, 7.3, 8], [0, 0, 11, 10, -10, -9, 0, 0]), neck_1_leve=C(t, [0, 3.4, 4.2, 5.6, 6.6, 8], [0, 0, -5, -5, 0, 0]), head_leve=1.5 * math.sin(2 * a - 1), yeux=cloche(t, 3.7, 4.0, .1) + cloche(t, 7.0, 7.3, .1))
        return oreille(queue(d, t, T, ((2.6, 1), (6.2, -1))), t, ((1.2, 'L', 30, .9), (3.0, 'R', -38, .5), (4.6, 'R', 34, 1.2), (6.9, 'L', -30, .4)) + (((.5, 'R', 24, .5), (2.7, 'L', -40, .7), (5.0, 'L', 22, .8), (6.6, 'R', -26, .4)) if ane else ()))

    def broute(q):
        T = 7.
        t, a, d = q * T, TAU * q, dict(broute_)
        souffle(d, 2 * a, .8)
        arr = sum(cloche(t, t0, t0 + .42, .16) for t0 in (.7, 1.5, 2.3, 4.1, 4.9, 5.7))                # il arrache l'herbe : un coup sec du nez
        m = .5 + .5 * math.sin(TAU * t * 1.4286)                                       # il mâche
        plus(d, neck_1_tourne=5 * math.sin(a), neck_2_tourne=4 * math.sin(a - .4), head_tourne=4 * math.sin(a - .8), head_leve=-6 * arr + 1.6 * m, neck_2_leve=1.8 * arr, head_penche=2 * math.sin(a + 1), x=.010 * math.sin(a), yeux=cloche(t, 3.2, 3.5, .1))
        return oreille(queue(d, t, T, ((1.0, -1), (4.4, 1)), 1.1), t, ((.8, 'R', 30, .7), (2.8, 'L', -34, 1.0), (5.2, 'L', 28, .5)))

    def mange(q):
        """Le nez dans l'auge : il prend une bouchée, relève un peu la tête, mâche, y retourne."""
        T = 6.
        t, a, d = q * T, TAU * q, dict(mange_)
        souffle(d, 2 * a, .8)
        h = C(t, [0, 1.6, 2.5, 4.4, 5.3, 6], [0, 0, 1, 1, 0, 0])
        m = math.sin(TAU * t * 1.5)
        plus(d, neck_1_leve=9 * h, neck_2_leve=7 * h, head_leve=3 * h + 1.4 * m * (.4 + .6 * h) - 3 * cloche(t, .5, 1.1, .2), head_penche=2.2 * h * math.sin(TAU * t * .75), head_tourne=C(t, [0, 2.6, 3.3, 4.0, 4.8, 6], [0, 0, 14, 14, 0, 0]), neck_1_tourne=C(t, [0, 2.5, 3.4, 4.0, 5.0, 6], [0, 0, 7, 7, 0, 0]), yeux=cloche(t, 1.4, 1.7, .1))
        return oreille(queue(d, t, T, ((2.0, 1),)), t, ((2.9, 'L', 28, .9), (.6, 'R', -36, .8)))

    def porte(q):
        """La tête par-dessus la porte : il regarde à gauche, à droite, hume l'air, encense un peu."""
        T = 9.
        t, a, d = q * T, TAU * q, dict(porte_)
        souffle(d, 3 * a, .8)
        plus(d, neck_1_tourne=C(t, [0, .8, 2.0, 3.6, 5.0, 6.8, 8.2, 9], [0, 0, 16, 16, -15, -15, 0, 0]), neck_2_tourne=C(t, [0, .9, 2.1, 3.6, 5.1, 6.8, 8.3, 9], [0, 0, 14, 14, -14, -14, 0, 0]), head_tourne=C(t, [0, .7, 1.7, 3.6, 4.7, 6.8, 8.1, 9], [0, 0, 17, 16, -17, -16, 0, 0]),
             head_leve=C(t, [0, 2.2, 2.8, 3.4, 5.4, 5.7, 6.0, 6.3, 6.6, 9], [0, 0, 11, 0, 0, 12, -5, 11, 0, 0]), neck_2_leve=C(t, [0, 2.2, 2.9, 3.5, 5.4, 5.75, 6.05, 6.35, 6.7, 9], [0, 0, 4, 0, 0, 5, -2, 4, 0, 0]), yeux=cloche(t, 4.2, 4.5, .1) + cloche(t, 7.6, 7.9, .1))
        return oreille(queue(d, t, T, ((3.2, 1),)), t, ((.6, 'L', 26, 1.4), (4.0, 'R', -28, 1.4), (6.9, 'L', -36, .5)))

    def brosse(q):
        """On le brosse : il s'appuie vers la main, l'encolure baissée, les oreilles de côté, les yeux mi-clos, la lèvre qui cherche."""
        T = 5.6
        t, a, d = q * T, TAU * q, dict(brosse_)
        m = math.sin(4 * a)                                                      # quatre passages de brosse par boucle : la peau et le dos répondent
        souffle(d, 2 * a, .7)
        plus(d, x=.010 + .007 * math.sin(4 * a - .5), hips_penche=.7 * m, spine_1_penche=.5 * math.sin(4 * a - .3), neck_1_tourne=5 + 1.5 * math.sin(a), neck_2_tourne=5 + 2 * math.sin(a - .5), head_tourne=5 + 3 * math.sin(a - .9), head_leve=C(t, [0, 1.6, 2.4, 3.0, 3.8, 5.6], [0, 0, 7, 4, 0, 0]) + .7 * math.sin(4 * a - 1), head_penche=3 * math.sin(a - .3),
             yeux=.55 + .45 * cloche(t, 2.0, 3.6, .5), oreille_L_tourne=34 + 4 * math.sin(2 * a), oreille_R_tourne=34 - 4 * math.sin(2 * a), oreille_L=-14, oreille_R=-14)
        return queue(d, t, T, (), .5)

    def dort(q):
        T = 8.
        t, a, d = q * T, TAU * q, dict(dort_)
        souffle(d, 2 * a, 1.2)
        plus(d, neck_1_leve=1.6 * math.sin(a) - 2.4 * L_(4.5, 6.6, t) * L_(7.4, 6.9, t), head_leve=1.0 * math.sin(a - .7), x=.006 * math.sin(a), yeux=1)
        return oreille(queue(d, t, T, ((3.2, 1),), .6), t, ((3.0, 'L', -20, .3), (7.0, 'R', 22, .4)))

    def allure(q, g, appui, phases, haut, corps, an_av, an_ar, flex):
        d, A = etat(ZERO_), FOULEE[g] * appui
        for p in BV_PATTES:
            av = p[:2] == 'av'
            f = (q - phases[p]) % 1
            y, z, th, _ = pied(f, A, appui, haut * (1. if av else .85), an_av if av else an_ar)
            b = courbe([0, appui * .72, appui, appui + (1 - appui) * .42, .955, 1], [0, 0, 38, flex if av else flex * .9, 0, 0], f)
            o = pince(b)
            d[f'{p}_y'], d[f'{p}_z'], d[f'{p}_angle'], d[f'{p}_orteils'] = y + o[1] + (.02 if av else .0), z + o[2], th, b
            d[f'{p}_x'] = (-1 if p[-1] == 'L' else 1) * .035
            d[f'{p}_epaule'] = .26 * y if av else .06 * y
        return corps(d, TAU * q)

    def c_marche(d, a):
        w = 2 * a
        for i in range(5):
            d[f'tail_{i + 1}_tourne'], d[f'tail_{i + 1}_leve'] = (2 + 1.7 * i) * math.sin(a - .6 * i), (3, 2, 1, 0, -1)[i] + .8 * i * math.sin(w - .7 * i)
        if ane:
            plus(d, neck_1_leve=3, neck_2_leve=2, oreille_L=-6 + 7 * math.sin(w - 1.4), oreille_R=-9 + 7 * math.sin(w - 1.9), oreille_L_tourne=9 * math.sin(a + 2.2), oreille_R_tourne=-13 * math.sin(a - .4))
        return plus(d, z=-.050 + .012 * math.cos(w + .4), x=.014 * math.sin(a + .6), hips_tourne=2.2 * math.sin(a + .2), spine_1_tourne=-1.4 * math.sin(a), chest_tourne=-1.8 * math.sin(a), hips_penche=2.4 * math.sin(a + .5), spine_1_penche=-1.4 * math.sin(a + .7), chest_penche=-1.6 * math.sin(a + 1.4),
                    hips_leve=.7 * math.sin(w), neck_1_leve=-13 + 3.0 * math.sin(w - .7), neck_2_leve=-6 + 1.4 * math.sin(w - 1.1), head_leve=8 - 2.2 * math.sin(w - 1.0), head_tourne=1.6 * math.sin(a), neck_1_tourne=1.0 * math.sin(a), oreille_L_tourne=10 * math.sin(a), oreille_R_tourne=10 * math.sin(a + 1.2))

    def c_trot(d, a):
        w = 2 * a
        for i in range(5):
            d[f'tail_{i + 1}_tourne'], d[f'tail_{i + 1}_leve'] = (1.2 + 1.0 * i) * math.sin(a - .7 * i), (26, 10, 4, -6, -8)[i] + (1.5 + 1.2 * i) * math.sin(w - .8 * i - .6)
        return plus(d, z=-.030 + .032 * math.sin(w + .35), hips_tourne=1.3 * math.sin(a), chest_tourne=-1.4 * math.sin(a), hips_leve=.8 * math.sin(w + .6), chest_penche=.9 * math.sin(a), neck_1_leve=-2 + 1.6 * math.sin(w - .6), neck_2_leve=2 + .8 * math.sin(w - .9), head_leve=-4 - 1.6 * math.sin(w - .5), oreille_L=-4, oreille_R=-4)

    def marche(q):
        s = .63
        return allure(q, 'marche', s, dict(ar_L=0., av_L=.24, ar_R=.5, av_R=.74), .070, c_marche, [(0, 20), (s * .5, -2), (s, -30), (s + .11, -66), (s + .27, -12)], [(0, 30), (s * .5, 9), (s, -24), (s + .12, -40), (s + .28, 22)], 94)

    def trot(q):
        s = .43
        return allure(q, 'trot', s, dict(ar_L=.02, av_R=0., ar_R=.52, av_L=.5), .15, c_trot, [(0, 20), (s * .5, -2), (s, -34), (s + .17, -84), (s + .42, -10)], [(0, 32), (s * .5, 9), (s, -26), (s + .18, -52), (s + .42, 24)], 116)
    def brait(q):
        """Il brait : l'encolure se tend, la tête pompe d'avant en arrière, puis il s'ébroue et reprend."""
        T = 5.
        t, d = q * T, dict(debout_)
        k, cri = C(t, [0, .6, 3.1, 3.9, 5], [0, 1, 1, 0, 0]), L_(.6, .8, t) * L_(3.1, 2.8, t)
        p_ = math.sin(TAU * (t - .6) / .55)
        eb = cloche(t, 3.7, 4.5, .15) * math.sin(TAU * (t - 3.7) * 4.5)
        plus(d, neck_1_leve=8 * k + 3 * cri * p_, neck_2_leve=6 * k + 4 * cri * p_, head_leve=24 * k - 9 * cri * p_, cou=.05 * k + .035 * cri * p_, souffle=.012 * cri * p_, hips_leve=.6 * cri * p_, z=-.010 * k, oreille_L=-26 * k, oreille_R=-26 * k, oreille_L_tourne=16 * k + 16 * eb, oreille_R_tourne=16 * k - 16 * eb, head_penche=13 * eb, neck_2_penche=5 * eb, yeux=.35 * k)
        for i in range(5):
            plus(d, **{f'tail_{i + 1}_leve': (12, 6, 2, 0, 0)[i] * k + (2 + i) * cri * p_})
        return d

    def refuse(q):
        """Il ne veut pas avancer : les pieds plantés devant, le poids en arrière, l'encolure tirée par la longe, les oreilles couchées ; il fait non."""
        T = 6.
        t, a, d = q * T, TAU * q, dict(refuse_)
        tire = .5 + .5 * math.sin(TAU * t / 3 - 1.2)                                  # on tire, il cède d'un doigt, il reprend
        non = cloche(t, 1.4, 3.0, .3) * math.sin(TAU * (t - 1.4) * 1.9)
        souffle(d, 3 * a)
        plus(d, y=-.022 * tire, neck_1_leve=-2 * tire, neck_2_leve=-2 * tire, head_leve=4 * tire, head_tourne=15 * non, neck_2_tourne=5 * non, head_penche=4 * non, oreille_L_tourne=6 * non, oreille_R_tourne=6 * non, x=.006 * math.sin(a), yeux=cloche(t, 4.2, 4.5, .1))
        return queue(d, t, T, ((3.2, 1), (4.5, -1)), 1.2)

    def ballon(q):
        """Le ballon, du bout du nez : il baisse la tête, le vise, le pousse d'un coup sec à .87 s, le suit des yeux, les oreilles droites."""
        T = 3.2
        t = q * T
        k = C(t, [0, .75, .95, 1.25, 1.9, 3.2], [0, 1, .92, .15, 0, 0])
        d = {n: debout_[n] * (1 - k) + ballon_[n] * k for n in debout_}
        p_ = cloche(t, .80, 1.35, .18)
        plus(d, neck_1_leve=5 * p_, neck_2_leve=6 * p_, head_leve=16 * p_, y=-.030 * cloche(t, .6, 1.3, .3), oreille_L=10 * C(t, [0, .3, 2.6, 3.2], [0, 1, 1, 0]), oreille_R=10 * C(t, [0, .3, 2.6, 3.2], [0, 1, 1, 0]), oreille_L_tourne=-14 * C(t, [0, .3, 2.6, 3.2], [0, 1, 1, 0]), oreille_R_tourne=-14 * C(t, [0, .3, 2.6, 3.2], [0, 1, 1, 0]))
        return queue(d, t, T, ((1.3, 1),), 1.2)
    plus_ = {}
    if ane:
        refuse_ = tend(debout_, -1.50, 1.02, 48, .10, z=-.070, y=.120, hips_leve=5, spine_1_leve=2, chest_leve=-6, av=dict(y=-.16, x=.05, angle=16), ar=dict(y=-.10, x=.04, angle=20), oreille_L=-44, oreille_R=-44, oreille_L_tourne=20, oreille_R_tourne=20)
        ballon_ = tend(debout_, -1.44, .21, 22, .10, z=-.030, chest_leve=-7, av_L=dict(y=-.17, angle=6), av_R=dict(y=.08, angle=-7))
        plus_ = dict(brait=(brait, 5., 20), refuse=(refuse, 6., 15), ballon=(ballon, 3.2, 20))
    return dict(**plus_, debout=(debout, 8., 15), brouter=(broute, 7., 20), manger=(mange, 6., 20), porte=(porte, 9., 15), marche=(marche, DUREE['marche'], 30), trot=(trot, DUREE['trot'], 40), brosse=(brosse, 5.6, 15), dort=(dort, 8., 10))


BV_PATTES = ('av_L', 'av_R', 'ar_L', 'ar_R')
REGLE = dict(pend=True, rentre=(-.026, 0, 0), queue=(.8, (.05, .05), .0), queue_sol=np.zeros(5))


def main(nom_, sortie, garde):
    from PIL import Image

    from glb import Glb
    srgb = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.clip(x, 1e-9, 1) ** (1 / 2.4) - .055)
    choisir(nom_)
    t = os.path.join(os.environ.get('ATLAS_TRAVAIL', '/tmp'), nom_ + '.npz')
    if garde and os.path.exists(t):
        A = dict(np.load(t))
    else:
        A, I = batir()
        np.savez(t, **A)
        for nom, i in I.items():
            Image.fromarray((np.clip(srgb(i[::-1]), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(sortie, f'cheval-{nom}.png' if nom_ == 'cheval' else 'ane.png'), optimize=True)
    Q = np.argsort(-A['W'], 1)[:, :4]
    w = np.take_along_axis(A['W'], Q, 1)
    w[w < .03] = 0
    w /= w.sum(1, keepdims=True)
    g, K = Glb('TITAN, atelier de finition'), Corps(A['J'], REGLE)
    g.squelette(NOMS, PARENTS, np.tile(np.eye(3), (len(NOMS), 1, 1)), A['J'] * ECH)
    g.maillage(nom_, A['V'] * ECH, A['N'], np.c_[A['U'][:, 0], 1 - A['U'][:, 1]], A['F'], Q, w, g.matiere(nom_, (1., 1., 1.), double=True))
    L = gestes(K)
    for k, (f, duree, ips) in L.items():
        n = int(round(duree * ips))
        E = [K.poser(f((i / n) % 1)) for i in range(n + 1)]
        g.geste(k, np.stack([e[0] for e in E]), np.stack([e[1] for e in E]) * ECH, ips=n / duree)
    print(nom_, len(A['F']), 'triangles ·', len(L), 'gestes ·', g.ecrire(os.path.join(sortie, nom_ + '.glb')), 'octets ·', {k: round(FOULEE[k] / DUREES[nom_][k] * ECH, 3) for k in FOULEE}, 'm/s')


if __name__ == '__main__':
    a = sys.argv[1:]
    for n_ in [q for q in a if q in BETES]:
        main(n_, a[a.index('--sortie') + 1] if '--sortie' in a else os.path.join(BV.ICI, '..', '..', 'grand-jeu', 'village-habitants'), '--gestes' in a)
