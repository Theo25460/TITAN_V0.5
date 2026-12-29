"""Les bêtes qui sortent du brouillard pendant une vague, une fois touchées par la lumière : le cerf, le chien de berger.

Même squelette que le renard, le chat, le cheval et l'âne du village (betes_village.py). Tout est calculé ici : aucun modèle ni image d'ailleurs, aucune image d'IA.
Ils regardent vers -Y. usage : ombres_village.py cerf | chien [--gestes] [--sortie dossier]   écrit nom.glb (3 000 triangles au plus), nom.png (512) et nom-ombre.glb (800 au plus, sans image)
"""
import math
import os
import sys

import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree

import betes_village as BV
from betes_gestes import ZERO, courbe, etat, pied, plus
from betes_village import COTE, IX, NOMS, PARENTS, QUEUE, Champ, Corps, L_, Rx, U, alleger, bruit, deplier, etaler, pose_
from heron_gestes import cloche

TAU = math.tau


class Tete:
    """Le repère de la tête : le long du chanfrein, de la nuque (0) au nez (1), puis vers la gorge, puis de côté."""

    def __init__(s, nuque, nez):
        s.o, s.D = np.array(nuque, float), U(np.array(nez, float) - nuque)
        s.l = float(np.linalg.norm(np.array(nez, float) - nuque))
        s.G = np.array([0, s.D[2], -s.D[1]])
        s.G = s.G if s.G[2] < 0 else -s.G

    def __call__(s, t, q, x=0.):
        return s.o + np.array([x, 0, 0]) + s.D * s.l * t + s.G * q

    def ou(s, P):
        q = P - s.o
        return q @ s.D / s.l, q @ s.G, P[:, 0]


# ------------------------------------------------------------------ des morceaux tracés à la main : les bois, les sabots, les oreilles, les griffes
def ligne(P, n):
    """Une courbe douce qui passe par les points."""
    P = np.array(P, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    return CubicSpline(s, P)(np.linspace(0, s[-1], n)), np.linspace(0, 1, n)


def tube(P, r, c, bout=True, cote=0.):
    """Un tuyau à c côtés qui suit les points ; r : un rayon par point ; le bout finit en pointe."""
    P, t = np.array(P, float), U(np.gradient(np.array(P, float), axis=0))
    x = U(np.cross(t[0], [.13, .31, .94]))
    V, N = [], []
    for p, d, q in zip(P, t, r):
        x = U(x - d * (x @ d))
        y = np.cross(d, x)
        for a in np.arange(c) / c * TAU + cote:
            n = x * math.cos(a) + y * math.sin(a)
            V.append(p + n * q), N.append(n)
    F = [f for i in range(len(P) - 1) for j in range(c) for f in ([i * c + j, i * c + (j + 1) % c, (i + 1) * c + (j + 1) % c], [i * c + j, (i + 1) * c + (j + 1) % c, (i + 1) * c + j])]
    if bout:
        V.append(P[-1] + t[-1] * r[-1] * 1.5), N.append(t[-1])
        F += [[(len(P) - 1) * c + j, (len(P) - 1) * c + (j + 1) % c, len(V) - 1] for j in range(c)]
    return np.array(V), np.array(N), np.array(F)


def endroit(V, N, F):
    t = V[F]
    n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    k = (n * N[F].mean(1)).sum(1) < 0
    F = F.copy()
    F[k] = F[k][:, ::-1]
    return F


def rigide(V, os_):
    w = np.zeros((len(V), len(NOMS)))
    w[:, IX[os_]] = 1
    return w


# ------------------------------------------------------------------ le cerf
class Cerf:
    nom, ech, triangles, ombre, garrot = 'cerf', 1.31, 1700, 470, 1.45
    T = Tete((0, -.93, 1.905), (0, -1.315, 1.625))
    oeil = [.335, -.012, 0.]
    ray, hors, amande = .0305, .36, ([15, 9, -14], [-34, -29, -15])
    teintes = dict(roux=(.142, .076, .040), dos=(.082, .043, .025), clair=(.36, .285, .205), gorge=(.070, .046, .032), nez=(.128, .076, .045), bout=(.105, .068, .045), onglon=(.020, .016, .014))

    def os_repos(s):
        J = dict(root=(0, 0, 0), hips=(0, .44, 1.22), spine_1=(0, .20, 1.23), spine_2=(0, -.04, 1.21), chest=(0, -.27, 1.20), neck_1=(0, -.48, 1.27), neck_2=(0, -.70, 1.55), head=(0, -.895, 1.875))
        for i, n in enumerate(QUEUE):
            J[n] = np.array((0, .618, 1.30)) + np.array((0, .055, -.165)) * i / 4
        for c, g in COTE.items():
            J.update({f'upper_{c}': (g * .100, -.480, 1.10), f'fore_{c}': (g * .122, -.395, .905), f'paw_{c}': (g * .112, -.425, .520), f'toes_{c}': (g * .108, -.412, .140),
                      f'thigh_{c}': (g * .100, .455, 1.15), f'shin_{c}': (g * .130, .370, .885), f'foot_{c}': (g * .116, .665, .600), f'pad_{c}': (g * .110, .585, .140),
                      f'ear_{c}': s.T(-.02, .008, g * .066), f'eye_{c}': s.T(s.oeil[0], s.oeil[1], g * .06)})
        return np.array([J[n] for n in NOMS], float)

    def forme(s, J):
        f, v, T = Champ(), lambda n: J[IX[n]], s.T

        def chaine(L, k, os='axe', **o):
            for a, b in zip(L, L[1:]):
                f.cone(a[:3], b[:3], a[3], b[3], k=k, poil=0., os=os, **o)

        def paire(L, k, os='axe', **o):
            for c, g in COTE.items():
                chaine([(g * a[0], *a[1:]) for a in L], k, os.replace('_X', f'_{c}'), **o)
        chaine([(0, -.44, 1.13, .170), (0, -.27, 1.100, .232), (0, -.04, 1.095, .236), (0, .18, 1.150, .198), (0, .36, 1.205, .178)], .12)      # la cage, le ventre qui remonte
        chaine([(0, -.36, 1.385, .068), (0, -.10, 1.315, .098), (0, .18, 1.320, .104), (0, .42, 1.330, .115), (0, .565, 1.265, .095)], .13, teinte='dos')
        paire([(.055, .40, 1.31, .090), (.065, .545, 1.23, .090)], .08)
        paire([(.066, -.31, 1.32, .066), (.138, -.460, 1.115, .110)], .045)                    # l'épaule
        paire([(.050, -.53, 1.13, .092), (.055, -.52, 1.02, .070)], .08, teinte='gorge')      # le poitrail
        paire([(.112, .400, 1.20, .138), (.132, .520, 1.06, .130), (.132, .450, .93, .106)], .05, 'thigh_X')
        paire([(.120, -.470, 1.07, .104), (.126, -.405, .92, .086)], .06, 'upper_X')
        for c, g in COTE.items():
            A, B, C, E = (v(f'{n}_{c}') for n in BV.AVANT)
            o = dict(poil=0., k=.03)
            f.cone(B + [0, -.010, .01], B * .5 + C * .5, .078, .046, os=f'fore_{c}', **o)
            f.cone(B * .5 + C * .5, C + [0, .004, .04], .046, .035, os=f'fore_{c}', **o)
            f.oeuf(C + [0, -.007, 0], (.036, .038, .046), k=.025, poil=0, teinte='bout', os=f'fore_{c}')
            f.cone(C + [0, .004, -.04], E + [0, .002, .05], .0290, .0262, k=.025, poil=0, teinte='bout', os=f'paw_{c}')
            A, B, C, H = (v(f'{n}_{c}') for n in BV.ARRIERE)
            f.cone(A * .30 + B * .70 + [0, .03, 0], B * .5 + C * .5, .104, .056, k=.06, poil=0, os=f'shin_{c}')
            f.cone(B * .5 + C * .5, C + [0, -.012, .03], .056, .038, os=f'shin_{c}', **o)
            f.cone(C + [0, .018, .030], C + [0, -.006, -.08], .034, .034, k=.025, poil=0, teinte='bout', os=f'foot_{c}')      # la pointe du jarret
            f.cone(C + [0, -.006, -.08], H + [0, .002, .05], .034, .0275, k=.025, poil=0, teinte='bout', os=f'foot_{c}')
            for q, n in ((E, 'toes'), (H, 'pad')):
                o = dict(os=f'{n}_{c}', poil=0.)
                f.oeuf(q + [0, .002, .0], (.034, .038, .036), k=.02, teinte='bout', **o)
                f.cone(q + [0, -.004, -.02], q + [0, -.034, -.084], .029, .031, k=.018, teinte='bout', **o)
                for x in (-.018, .018):                                         # les deux petits ergots, derrière
                    f.cone(q + [x, .030, -.016], q + [x * 1.1, .042, -.040], .013, .007, k=.008, teinte='onglon', **o)
        # l'encolure d'automne : épaisse, une crinière sous la gorge
        chaine([(0, -.38, 1.24, .195), (0, -.545, 1.43, .160), (0, -.705, 1.63, .126), (0, -.850, 1.81, .094)], .09)
        chaine([(0, -.57, 1.15, .135), (0, -.715, 1.34, .138), (0, -.835, 1.56, .112), (0, -.915, 1.735, .070)], .07, teinte='gorge')
        o = dict(os='head', poil=0.)
        f.cone(T(-.02, .012), T(.30, .002), .076, .072, k=.04, **o)
        f.cone(T(.30, .002), T(.80, .014), .064, .038, k=.04, **o)
        f.cone(T(.80, .014), T(.985, .016), .038, .037, k=.02, teinte='nez', **o)
        f.cone(T(.10, -.046), T(.76, -.020), .030, .022, k=.035, **o)
        f.cone(T(.45, .050), T(.93, .046), .026, .021, k=.022, teinte='clair', **o)          # la mâchoire du bas
        f.oeuf(T(.985, -.004), np.array([.031, .027, .026]), k=.014, teinte='onglon', **o)     # la truffe
        for g in (1, -1):
            f.cone(T(.10, .056, g * .030), T(.42, .046, g * .020), .052, .036, k=.04, **o)
            f.cone(T(.245, -.034, g * .050), T(.40, -.032, g * .046), .021, .017, k=.024, **o)      # l'arcade
            f.cone(T(.945, .010, g * .017), T(.995, .012, g * .018), .023, .021, k=.012, teinte='nez', **o)
            f.cone(T(.03, -.060, g * .044), T(-.03, -.088, g * .054), .027, .024, k=.020, **o)      # la base des bois
        for i in range(5):                                                    # la queue, courte
            a, b = v(QUEUE[i]), v(QUEUE[i + 1]) if i < 4 else v(QUEUE[4]) + [0, .014, -.045]
            f.cone(a, b, .034 - .003 * i, .031 - .004 * i, k=.02, poil=0, teinte='dos', os='queue')
        return f

    def bois(s, leger):
        """Deux perches et leurs andouillers : l'andouiller d'œil, le surandouiller, la chevillure, puis la couronne."""
        r, S = np.random.default_rng(2), []
        for c, g in COTE.items():
            b = s.T(-.025, -.088, g * .052)
            k = 1. if g > 0 else .97
            m = lambda x, y, z: b + np.array([g * x, y, z]) * k
            P, t = ligne([m(0, 0, -.012), m(.055, .055, .10), m(.175, .150, .27), m(.300, .175, .47), m(.345, .120, .66), m(.315, .040, .80)], 7 if leger else 11)
            S.append((*tube(P, np.interp(t, [0, .06, .14, .5, .8, 1], [.046, .044, .031, .026, .021, .008]), 4 if leger else 5), 'bois'))
            for a, L, r0, n in ((.05, [(.030, -.120, .030), (.050, -.215, .110), (.045, -.250, .205)], .020, 5), (.17, [(.055, -.090, .050), (.095, -.165, .125)], .015, 4), (.47, [(.055, -.110, .035), (.085, -.195, .125), (.080, -.215, .190)], .018, 5),
                                (.76, [(.075, .030, .055), (.130, .035, .150)], .016, 4), (.80, [(-.040, .075, .090), (-.050, .115, .190)], .016, 4), (.86, [(.030, -.075, .040), (.050, -.120, .105)], .013, 4)):
                if leger and a in (.17, .86):
                    continue
                q = np.array([np.interp(a, t, P[:, i]) for i in range(3)])
                L = [q] + [q + np.array([g * x, y, z]) * (1 + .05 * r.normal()) for x, y, z in L]
                Q, u = ligne(L, 3 if leger else n)
                S.append((*tube(Q, r0 * np.interp(u, [0, .15, .7, 1], [1.05, 1., .72, .22]), 3 if leger else 4), 'bois'))
        return S

    def sabots(s, J, leger):
        """Deux onglons par pied, pointus devant, un jour entre les deux."""
        S = []
        for n in ('toes', 'pad'):
            for c in 'LR':
                q = J[IX[f'{n}_{c}']]
                for x in (-1, 1):
                    F_ = np.array([(.005, .008), (.036, .004), (.041, -.045), (.012, -.112), (.004, -.060)])
                    H_ = np.array([(.004, -.008), (.029, -.012), (.031, -.040), (.012, -.066), (.004, -.046)])
                    if leger:
                        F_, H_ = F_[[0, 1, 3]], H_[[0, 1, 3]]
                    m = len(F_)
                    V = np.array([[q[0] + x * a, q[1] + b, 0.] for a, b in F_] + [[q[0] + x * a, q[1] + b, .066 + .10 * (b + .04) * 0] for a, b in H_])
                    ce = V.mean(0)
                    N = U((V - ce) * [1, 1, .4] + [0, 0, .01])
                    F = [f for i in range(m) for f in ([i, (i + 1) % m, m + (i + 1) % m], [i, m + (i + 1) % m, m + i])] + [[m, m + i, m + i + 1] for i in range(1, m - 1)] + ([[0, i, i + 1] for i in range(1, m - 1)] if not leger else [])
                    F = np.array(F)
                    t = V[F]
                    k = (np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]) * (t.mean(1) - ce)).sum(1) < 0
                    F[k] = F[k][:, ::-1]
                    S.append((V, N, F, 'onglon', f'{n}_{c}'))
        return S

    def oreilles(s, leger):
        S, nu, nv, H, W = [], 3 if leger else 7, 3 if leger else 6, .205, .054
        for c, g in COTE.items():
            ax = U(np.array([g * .86, .30, .30]))
            av = U(np.array([g * .30, -.90, .10]))
            av = U(av - ax * (av @ ax))
            la, base = np.cross(ax, av), s.T(-.02, .004, g * .060)
            V, bord, haut = np.zeros((nv, nu, 3)), [], []
            for i, q in enumerate(np.linspace(0, 1, nv)):
                w = W * np.interp(q, [0, .18, .45, .72, 1], [.52, .84, 1., .74, .05])
                for j in range(nu):
                    a = math.radians((-1 + 2 * j / (nu - 1)) * np.interp(q, [0, .35, 1], [150, 104, 62]))
                    V[i, j] = base + ax * (H * q - .012) + la * math.sin(a) * w - av * math.cos(a) * w * .80 + av * .030 * q * q - np.array([0, 0, .030]) * q * q
                    bord.append(abs(2 * j / (nu - 1) - 1)), haut.append(q)
            N = U(np.cross(np.gradient(V, axis=1), np.gradient(V, axis=0)))
            N *= np.sign((N @ av).sum())
            Q = np.array([[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, i * nu + j, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)]).reshape(-1, 3)
            for f in (1, -1) if not leger else (1,):
                Vo, No = (V - N * .0035 * (f < 0)).reshape(-1, 3), (N * f).reshape(-1, 3)
                S.append(dict(V=Vo, N=No, F=endroit(Vo, No, Q), genre='dedans' if f > 0 else 'dos', bord=np.array(bord), haut=np.array(haut), os=f'ear_{c}'))
        return S

    def robe(s, f, P, N, J):
        x, y, z, T = np.abs(P[:, 0]), P[:, 1], P[:, 2], s.teintes
        W, C, K = 0, 0, 0
        for g in f.f:
            w = np.exp(-np.clip(f.dist(g, P), -.004, None) / .014)[:, None] + 1e-14
            W, C, K = W + w, C + w * np.array(T[g['teinte']]), K + w[:, 0] * (g['teinte'] == 'gorge')
        C, K = C / W, L_(.30, .75, K / W[:, 0])
        flou = .018 * bruit(P, 16, 3) + .010 * bruit(P, 46, 4)
        corps = (z > .70) * L_(-.62, -.50, y)
        C = pose_(C, np.array(T['clair']) * .72, .62 * L_(1.00, .88, z + flou) * corps * L_(.0, -.5, N[:, 2]))                       # le ventre
        C = pose_(C, np.array(T['clair']) * .85, .60 * L_(.10, -.55, N[:, 0] * np.sign(P[:, 0])) * L_(1.02, .84, z) * L_(.45, .62, z) * (y > -.80))      # le dedans des jambes
        ecu = np.hypot((x - .02) / .125, (z - 1.17 - flou) / .165)
        ar = L_(.50, .585, y + .6 * flou) * (z > .90)
        C = pose_(C, (.055, .032, .020), .62 * ar * np.exp(-((ecu - 1.02) / .13) ** 2))                                            # le miroir de la croupe, bordé de sombre
        C = pose_(C, (.52, .385, .235), .93 * ar * L_(1.03, .86, ecu))
        q = np.linalg.norm(P - (J[IX['tail_1']] + J[IX['tail_5']]) / 2, axis=1)
        C = pose_(C, (.20, .098, .046), .8 * L_(.055, .035, x) * L_(.115, .085, q) * L_(.63, .66, y))
        C = pose_(C, np.array(T['dos']) * .62, .60 * L_(.040, .012, x + flou) * L_(1.34, 1.42, z) * L_(-.50, -.38, y))                  # la raie du dos
        tete = L_(-.80, -.86, y) * (z > 1.45)
        t, h, _ = s.T.ou(P)
        fl = .035 * bruit(P, 40, 11)
        C = pose_(C, np.array(T['dos']) * .95, .55 * tete * L_(-.010, -.040, h) * L_(.72, .5, t + fl) * L_(.05, .02, x) * L_(-.04, .04, t))               # le front plus sombre
        C = pose_(C, (.27, .195, .130), .60 * tete * L_(.012, .045, h + .25 * fl) * L_(.98, .90, t) * L_(.02, .22, t + 1.5 * fl) * L_(.115, .085, h))                                    # la gorge et la joue claires
        C = pose_(C, (.44, .36, .26), .85 * tete * L_(.80, .88, t + fl) * L_(1.0, .955, t) * L_(.010, .024, h + .3 * fl))                  # le menton
        C = pose_(C, (.40, .30, .20), .60 * tete * np.exp(-((t - .885 + .4 * fl) / .035) ** 2) * L_(.02, -.01, h))                       # un anneau clair derrière la truffe
        C = pose_(C, (.018, .014, .013), .97 * tete * L_(.935, .965, t + .3 * fl + .55 * np.clip(-h, -.03, .02)) * L_(.026, .016, h))       # la truffe
        C = C * (1 + (1 - K) * (.06 * bruit(P, 16, 1) + .06 * bruit(P * [1, .3, 1], 190, 9)))[:, None]
        st = bruit(P * [1, 1, .22], 230, 5) + .8 * bruit(P * [1, 1, .22], 84, 6)
        C = C * (1 + K * .30 * st)[:, None]
        m = np.zeros(len(P))                                                   # les muscles, les côtes, à peine
        for L, l, k in (([(-.33, 1.34), (-.30, 1.16), (-.36, 1.00)], .035, -.24), ([(-.42, 1.26), (-.47, 1.08)], .050, .15), ([(.27, 1.22), (.31, 1.04), (.27, .92)], .035, -.25), ([(.45, 1.24), (.46, 1.05)], .060, .16), ([(.60, 1.12), (.58, .94), (.54, .82)], .020, -.22), ([(-.02, 1.2), (.16, 1.16)], .080, .07)):
            d = np.min([Champ.dist(dict(t='c', a=np.array([*a, 0]), b=np.array([*b, 0]), ra=0., rb=0.), np.c_[y, z, 0 * y]) for a, b in zip(L, L[1:])], 0)
            m += k * np.exp(-(d / l) ** 2)
        C = C * (1 + m * L_(.04, .10, x) * (1 - K))[:, None]
        for g in (1, -1):
            C = s.tour(C, P, g, (.42, .32, .215), (.016, .012, .010))
            e = P - s.T(.972, -.002, g * .025)
            C = pose_(C, (.004, .003, .003), .95 * tete * L_(.0125, .0070, np.linalg.norm(np.stack([(e @ s.T.D) * .7 + (e @ s.T.G) * .35, e @ s.T.G, e[:, 0] * .5], 1), axis=1)))
        C = pose_(C, (.030, .020, .016), .75 * tete * np.exp(-((h - .034) / .0050) ** 2) * L_(.74, .82, t) * L_(1.0, .97, t))             # la bouche
        return C * lumiere(f, P, N)[:, None]

    def tour(s, C, P, g, clair, noir):
        """Autour de l'œil : un cerne clair fondu, le coin sombre devant, l'œil fermé peint sous le globe."""
        n, a, b = s.regard(g)
        d = P - s.T(s.oeil[0], s.oeil[1], g * s.oeil[2])
        u, w, co = d @ a / s.ray, d @ b / s.ray, (P[:, 0] * g > .02) * L_(-.80, -.86, P[:, 1])
        f = .20 * bruit(P, 60, 21)
        C = pose_(C, clair, .42 * co * L_(1.62, 1.10, np.hypot(u / 1.2, w * 1.05 + .08) + f))
        C = pose_(C, np.array(s.teintes['roux']) * .8, co * L_(1.08, .92, np.hypot(u, w)))
        C = pose_(C, noir, .80 * co * L_(.62, .22, np.hypot((u - 1.42) / 1.0, (w + .34) / .55)))                                  # le larmier
        return pose_(C, noir, .9 * co * np.exp(-((w + .30 - .4 * u * u) / .09) ** 2) * L_(1.0, .82, np.abs(u)))

    def regard(s, g):
        """L'œil regarde de côté et un peu devant ; a : vers le nez, b : vers le haut."""
        n = U(np.array([g, 0, 0]) - s.T.G * .16 + s.T.D * .24)
        a = U(s.T.D * .92 - s.T.G * .30)
        a = U(a - n * (a @ n))
        b = np.cross(n, a)
        return n, a, b * np.sign(b[2])

    def meches(s, ct, nm, aire):
        """Où poser des mèches qui dépassent : (zone, combien, longueur, sens)."""
        return [(aire * (ct[:, 1] < -.50) * (ct[:, 1] > -.93) * (ct[:, 2] > .98) * (ct[:, 2] < 1.74) * (nm[:, 1] < .15) * (nm[:, 2] < .25), 70, .115, (0, .12, -1.)), (aire * (ct[:, 1] > .60) * (ct[:, 2] > 1.05), 8, .050, (0, .2, -1.))]


# ------------------------------------------------------------------ le chien de berger
class Chien(Cerf):
    """Un grand berger à poil long : manteau sombre, feu aux joues et aux pattes, plastron blanc, les oreilles cassées au bout, la queue en panache."""
    nom, ech, triangles, ombre, garrot = 'chien', 1.0, 1960, 700, 1.0
    conque = (.30, .20, .145)
    T = Tete((0, -.575, 1.195), (0, -.878, 1.086))
    oeil = [.325, -.024, 0.]
    ray, hors, amande, paupiere = .0235, .27, ([24, 15, -14], [-38, -32, -12]), (.040, .028, .020)
    teintes = dict(roux=(.052, .043, .038), dos=(.034, .029, .027), clair=(.56, .52, .455), gorge=(.56, .52, .455), nez=(.52, .48, .42), bout=(.215, .112, .052), feu=(.215, .112, .052), onglon=(.014, .012, .012))

    def os_repos(s):
        J = dict(root=(0, 0, 0), hips=(0, .36, .855), spine_1=(0, .18, .865), spine_2=(0, .0, .855), chest=(0, -.18, .845), neck_1=(0, -.335, .905), neck_2=(0, -.445, 1.045), head=(0, -.545, 1.175))
        for n, q in zip(QUEUE, ((.485, .880), (.560, .775), (.605, .650), (.630, .525), (.665, .415))):
            J[n] = (0, *q)
        for c, g in COTE.items():
            J.update({f'upper_{c}': (g * .085, -.335, .755), f'fore_{c}': (g * .098, -.255, .555), f'paw_{c}': (g * .092, -.275, .185), f'toes_{c}': (g * .092, -.300, .046),
                      f'thigh_{c}': (g * .080, .375, .820), f'shin_{c}': (g * .104, .255, .585), f'foot_{c}': (g * .094, .475, .285), f'pad_{c}': (g * .092, .420, .046),
                      f'ear_{c}': s.T(.06, -.052, g * .062), f'eye_{c}': s.T(s.oeil[0], s.oeil[1], g * .05)})
        return np.array([J[n] for n in NOMS], float)

    def forme(s, J):
        f, v, T = Champ(), lambda n: J[IX[n]], s.T

        def chaine(L, k, os='axe', **o):
            for a, b in zip(L, L[1:]):
                f.cone(a[:3], b[:3], a[3], b[3], k=k, poil=0., os=os, **o)

        def paire(L, k, os='axe', **o):
            for c, g in COTE.items():
                chaine([(g * a[0], *a[1:]) for a in L], k, os.replace('_X', f'_{c}'), **o)
        chaine([(0, -.31, .755, .140), (0, -.17, .735, .185), (0, .04, .750, .176), (0, .22, .790, .150), (0, .355, .815, .142)], .10)
        chaine([(0, -.25, .925, .065), (0, -.06, .905, .078), (0, .16, .905, .080), (0, .345, .895, .080), (0, .445, .855, .062)], .10, teinte='dos')
        paire([(.045, -.22, .900, .055), (.098, -.325, .765, .088)], .05)
        paire([(.080, .335, .800, .108), (.100, .355, .690, .100), (.106, .280, .590, .072)], .05, 'thigh_X')
        paire([(.092, .430, .740, .066), (.092, .468, .600, .046), (.088, .478, .480, .020)], .05, 'thigh_X', teinte='bout')      # les culottes
        paire([(.092, -.335, .750, .084), (.100, -.258, .570, .066)], .06, 'upper_X')
        for c, g in COTE.items():
            A, B, C, E = (v(f'{n}_{c}') for n in BV.AVANT)
            o = dict(poil=0., k=.03, teinte='bout')
            f.cone(B + [0, -.004, .0], B * .5 + C * .5, .058, .043, os=f'fore_{c}', **o)
            f.cone(B + [0, .030, -.03], B * .35 + C * .65 + [0, .034, 0], .030, .010, os=f'fore_{c}', **o)                       # les franges
            f.cone(B * .5 + C * .5, C + [0, 0, .02], .043, .036, os=f'fore_{c}', **o)
            f.cone(C + [0, 0, .01], E + [0, .004, .010], .036, .034, os=f'paw_{c}', **o)
            A, B, C, H = (v(f'{n}_{c}') for n in BV.ARRIERE)
            f.cone(A * .25 + B * .75 + [0, .02, 0], B * .5 + C * .5, .080, .050, k=.05, poil=0, os=f'shin_{c}')
            f.cone(B * .5 + C * .5, C + [0, -.012, .02], .050, .036, os=f'shin_{c}', **o)
            f.cone(C + [0, .012, .016], H + [0, .006, .010], .033, .031, os=f'foot_{c}', **o)
            for q, n in ((E, 'toes'), (H, 'pad')):
                o = dict(os=f'{n}_{c}', poil=0., teinte='clair')
                f.oeuf(q + [0, -.022, -.006], (.041, .050, .038), k=.02, **o)
                for x, y in ((-.026, -.058), (-.009, -.074), (.009, -.074), (.026, -.058)):
                    f.oeuf(q + [x, y, -.022], (.0145, .025, .021), k=.007, **o)
        # l'encolure fourrée, le plastron, les favoris
        chaine([(0, -.27, .870, .150), (0, -.385, .985, .130), (0, -.490, 1.105, .102), (0, -.560, 1.190, .078)], .07)
        chaine([(0, -.385, .770, .098), (0, -.455, .905, .104), (0, -.530, 1.045, .080)], .06, teinte='gorge')
        o = dict(os='head', poil=0.)
        f.oeuf(T(.13, -.004), np.array([.090, .096, .084]), k=.04, **o)
        f.cone(T(.10, -.016), T(.31, -.012), .074, .062, k=.035, **o)
        f.cone(T(.42, .036), T(.68, .034), .053, .034, k=.020, teinte='nez', **o)                                 # le museau se creuse, puis s'élargit aux babines
        f.cone(T(.68, .034), T(.88, .032), .034, .031, k=.016, teinte='nez', **o)
        f.cone(T(.46, .010), T(.93, .010), .026, .025, k=.012, teinte='nez', **o)                                 # l'arête, droite
        f.cone(T(.36, .078), T(.80, .072), .030, .021, k=.008, teinte='nez', **o)                                 # la mâchoire, plus courte que le nez
        f.oeuf(T(.985, .006), np.array([.0290, .0225, .0225]), k=.004, teinte='onglon', **o)
        for g in (1, -1):
            f.cone(T(.10, .050, g * .052), T(.38, .050, g * .034), .058, .038, k=.035, teinte='bout', **o)
            f.cone(T(.06, .040, g * .074), T(-.12, .120, g * .096), .046, .018, k=.030, teinte='roux', **o)       # les favoris
            f.cone(T(.290, -.048, g * .032), T(.385, -.040, g * .044), .023, .017, k=.020, **o)                    # l'arcade
            f.cone(T(.58, .050, g * .020), T(.86, .046, g * .0125), .027, .0265, k=.008, teinte='nez', **o)         # la babine
        L = [v(n) for n in QUEUE] + [np.array([0, .735, .335])]
        for (a, b), (ra, rb), t in zip(zip(L, L[1:]), ((.048, .058), (.058, .066), (.066, .068), (.068, .056), (.056, .012)), ('dos', 'roux', 'roux', 'roux', 'clair')):
            f.cone(a, b, ra, rb, k=.03, poil=0, teinte=t, sens=(0, .3, -1), os='queue')
        return f

    bois = None

    def sabots(s, J, leger):
        return []

    def oreilles(s, leger):
        """Dressées à moitié : le tiers du haut casse vers l'avant."""
        S, nu, nv, H, W = [], 3 if leger else 7, 4 if leger else 10, .142, .058
        for c, g in COTE.items():
            ax = U(np.array([g * .42, .12, .90]))
            av = U(np.array([g * .40, -.88, .10]))
            av = U(av - ax * (av @ ax))
            la, base = np.cross(ax, av), s.T(.055, -.055, g * .060)
            V, bord, haut, p, th = np.zeros((nv, nu, 3)), [], [], base - ax * .015, 0.
            for i, q in enumerate(np.linspace(0, 1, nv)):
                w = W * np.interp(q, [0, .2, .5, .8, 1], [.92, 1., .90, .62, .10])
                if i:
                    th = math.radians(np.interp(q, [0, .40, .46, .53, .60, 1], [0, 4, 70, 140, 176, 184]))
                    p = p + (ax * math.cos(th) + av * math.sin(th)) * H / (nv - 1)
                de = av * math.cos(th) - ax * math.sin(th)
                for j in range(nu):
                    a = math.radians((-1 + 2 * j / (nu - 1)) * np.interp(q, [0, .35, 1], [112, 62, 34]))
                    V[i, j] = p + la * math.sin(a) * w - de * math.cos(a) * w * .55
                    bord.append(abs(2 * j / (nu - 1) - 1)), haut.append(q)
            N = U(np.cross(np.gradient(V, axis=1), np.gradient(V, axis=0)))
            N *= np.sign((N[0] @ av).sum())
            Q = np.array([[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, i * nu + j, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)]).reshape(-1, 3)
            for f in (1, -1) if not leger else (1,):
                bo = (1 - np.array(bord).reshape(nv, nu, 1) ** 2) * (1 - .55 * np.array(haut).reshape(nv, nu, 1))      # un coussin de poil : épais au milieu, le bord fermé
                Vo, No = (V + N * (.004 * bo if f > 0 else -.004 - .015 * np.sqrt(bo))).reshape(-1, 3), (N * f).reshape(-1, 3)
                S.append(dict(V=Vo, N=No, F=endroit(Vo, No, Q), genre='dedans' if f > 0 else 'dos', bord=np.array(bord), haut=np.array(haut), os=f'ear_{c}'))
        return S

    def robe(s, f, P, N, J):
        x, y, z, T = np.abs(P[:, 0]), P[:, 1], P[:, 2], s.teintes
        W, C, K = 0, 0, 0
        for g in f.f:
            w = np.exp(-np.clip(f.dist(g, P), -.004, None) / .012)[:, None] + 1e-14
            W, C, K = W + w, C + w * np.array(T[g['teinte']]), K + w[:, 0] * (g['os'] in ('axe', 'queue') or g['teinte'] == 'bout' and g['os'][:5] == 'thigh')
        C, K, blanc, feu = C / W, L_(.3, .8, K / W[:, 0]), np.array(T['clair']), np.array(T['feu'])
        flou = .022 * bruit(P, 24, 3) + .014 * bruit(P * [1, 1, .4], 70, 4)
        tete = L_(-.50, -.56, y) * L_(1.0, 1.06, z - .3 * (y + .5))
        corps = 1 - tete
        C = pose_(C, feu, .75 * corps * L_(.66, .56, z + flou) * L_(.20, .28, z) * (x > .04))                                              # le feu des pattes
        C = pose_(C, blanc, .9 * corps * L_(.215, .150, z + 1.2 * flou) * (x > .04) * (y < .50))                                           # les chaussettes
        C = pose_(C, blanc * .72, .8 * corps * L_(.075, .035, x + flou) * L_(.66, .60, z + flou) * (y > -.4) * (y < .25))                   # le ventre
        C = pose_(C, np.array(T['dos']), .75 * corps * L_(.14, .06, x + flou) * L_(.88, .94, z) * L_(-.50, -.42, y))
        t, h, _ = s.T.ou(P)
        fl = .030 * bruit(P, 55, 11)
        nu = tete * L_(-.08, .04, t)
        C = pose_(C, np.array(T['roux']) * .85, nu * L_(.56, .44, t + fl) * L_(.062, .030, h + .5 * fl))                                    # la calotte sombre
        C = pose_(C, feu, .92 * nu * L_(.018, .046, h + .5 * fl) * L_(.60, .46, t + fl) * L_(.020, .040, x) * L_(.0, .14, t + fl) * L_(.125, .10, h + .5 * fl))             # la joue feu
        C = pose_(C, blanc, .95 * nu * L_(np.interp(t, (.05, .2, .45, .62), (.002, .008, .011, .050)) + .010, np.interp(t, (.05, .2, .45, .62), (.002, .008, .011, .050)), x + .25 * fl) * L_(.04, .12, t) * L_(.05, .02, h * (t < .5)) * L_(.13, .11, h))      # la liste, puis tout le museau
        C = pose_(C, (.16, .10, .085), .30 * nu * L_(.86, .96, t + .5 * fl) * L_(.05, .02, h))                                              # le bout, un peu rosé
        C = pose_(C, (.013, .011, .011), .97 * nu * L_(.950, .966, t) * L_(.034, .026, h))
        for i in range(26):                                                    # des mouchetures de poil sombre sur le blanc du museau, et la naissance des moustaches
            u, g = (i * .618) % 1, 1 if i % 2 else -1
            d = P - s.T(.60 + .30 * u, .016 + .040 * ((i * .381) % 1), g * (.030 + .012 * ((i * .77) % 1)))
            C = pose_(C, (.10, .085, .075), .34 * nu * (P[:, 0] * g > .008) * L_(.0052, .0022, np.linalg.norm(d * [.5, 1, 1], axis=1)))
        sens = np.where((y > .45)[:, None], [1., .45, .45], np.where((z > .95)[:, None], [1, .4, .4], [1, .32, .75]))
        st = bruit(P * sens, 170, 5) + .8 * bruit(P * sens, 74, 6) + .5 * bruit(P * [1, .5, .5], 30, 7)
        C = C * (1 + (.13 + .16 * K) * st * (1 - .55 * nu))[:, None] + (K * .006 * np.clip(st, 0, 1))[:, None]
        for g in (1, -1):
            C = s.tour(C, P, g, None, (.012, .010, .010))
            e = P - s.T(.996, .006, g * .0115)
            C = pose_(C, (.002, .002, .002), .95 * nu * L_(.0070, .0040, np.linalg.norm(e * [.8, 1, 1], axis=1)))
        C = pose_(C, (.022, .015, .014), .95 * nu * np.exp(-((h - .069 - .012 * L_(.75, .5, t)) / .0046) ** 2) * L_(.42, .50, t) * L_(1.0, .97, t))      # la bouche
        for i, (n, dy) in enumerate((('toes', 0), ('pad', 0))):                                                                         # les doigts
            for c, g in COTE.items():
                q = P - J[IX[f'{n}_{c}']]
                pr = L_(.09, .07, np.linalg.norm(q, axis=1)) * L_(-.030, -.050, q[:, 1])
                for x0 in (-.0175, 0., .0175):
                    C = pose_(C, (.09, .07, .055), .75 * pr * np.exp(-((q[:, 0] - x0) / .0028) ** 2))
                C = pose_(C, (.02, .017, .015), .8 * pr * L_(-.090, -.097, q[:, 1]) * L_(-.018, -.026, q[:, 2]))
        return C * lumiere(f, P, N)[:, None]

    def tour(s, C, P, g, clair, noir):
        n, a, b = s.regard(g)
        d = P - s.T(s.oeil[0], s.oeil[1], g * s.oeil[2])
        u, w, co = d @ a / s.ray, d @ b / s.ray, (P[:, 0] * g > .012) * L_(-.55, -.62, P[:, 1])
        C = pose_(C, np.array(s.teintes['feu']) * 1.05, .92 * co * L_(.78, .50, np.hypot((u - .25) / 1.15, w - 1.95) + .12 * bruit(P, 90, 5)))      # le point feu, au-dessus de l'œil
        C = pose_(C, noir, .85 * co * L_(1.55, 1.02, np.hypot(u / 1.2, w)))
        C = pose_(C, np.array(s.paupiere), co * L_(1.05, .90, np.hypot(u, w)))
        return pose_(C, noir, .9 * co * np.exp(-((w + .30 - .4 * u * u) / .09) ** 2) * L_(1.0, .82, np.abs(u)))

    def regard(s, g):
        n = U(np.array([g * .80, 0, 0]) - s.T.G * .16 + s.T.D * .56)
        a = U(s.T.D * .80 - np.array([g * .45, 0, 0]) - s.T.G * .06)
        a = U(a - n * (a @ n))
        b = np.cross(n, a)
        return n, a, b * np.sign(b[2])

    def meches(s, ct, nm, aire):
        x, y, z = np.abs(ct[:, 0]), ct[:, 1], ct[:, 2]
        return [(aire * (y < -.33) * (y > -.60) * (z > .62) * (z < 1.12) * (nm[:, 2] < .5), 64, .060, (0, .02, -1.)), (aire * (y > -.30) * (y < .28) * (z < .68) * (z > .5) * (nm[:, 2] < 0), 46, .070, (0, .35, -1.)),
                (aire * (y > .38) * (y < .53) * (z > .46) * (z < .80) * (x > .03), 44, .070, (0, .30, -1.)), (aire * (y > .53) * (z < .86), 70, .110, (0, .40, -1.)), (aire * (z > .70) * (z < .98) * (y > -.35) * (y < .45) * (x > .08), 60, .070, (0, .6, -.75)),
                (aire * (y < -.50) * (y > -.66) * (z > 1.06) * (z < 1.25) * (x > .055), 22, .055, (0, .7, -.7))]


def lumiere(f, P, N):
    ao = np.mean([np.clip(f.champ(P + N * h) / h, 0, 1) for h in (.014, .035, .08, .15)], 0)
    return (.42 + .58 * ao) * (.84 + .16 * np.clip(N[:, 2] + .6, 0, 1)) * (1 + .10 * np.clip(N[:, 2], 0, 1) ** 2)


# ------------------------------------------------------------------ du modèle au maillage
def batir(B, leger, n=512):
    J = B.os_repos()
    f = B.forme(J)
    c = B.T(B.oeil[0], B.oeil[1]) + B.regard(1)[0] * np.linspace(0, .2, 400)[:, None]      # l'œil est assis dans la peau
    p = c[np.argmax(f.champ(c) > 0)] - B.regard(1)[0] * B.ray * (1 - B.hors)
    B.oeil[:] = (p - B.T.o) @ B.T.D / B.T.l, (p - B.T.o) @ B.T.G, p[0]
    for c, g in COTE.items():
        J[IX[f'eye_{c}']] = B.T(B.oeil[0], B.oeil[1], g * B.oeil[2])
    V, F = f.peau(.0085, .05)
    V[:, 2] = np.maximum(V[:, 2], 0)
    k = np.linalg.norm(V - B.T(.55, 0), axis=1) / B.T.l
    garde = np.maximum(np.clip(1 - (k - .62) / .25, 0, 1) * (.62 if not leger else .2), np.clip((.74 - V[:, 2] / B.garrot * 1.45) / .1, 0, 1) * (.18 if not leger else .30))
    V, F = alleger(V, F, B.ombre if leger else B.triangles, garde)
    nor = lambda P: f.normale(P, .004)
    N, W = nor(V), f.poids(V, J, .022)
    vois = [set() for _ in V]
    for a in F:
        for i in range(3):
            vois[a[i]].update((a[(i + 1) % 3], a[(i + 2) % 3]))
    vo = [np.array(sorted(q)) for q in vois]
    for _ in range(3 if not leger else 1):
        W = np.stack([.5 * W[i] + .5 * W[q].mean(0) for i, q in enumerate(vo)])
    S = [dict(V=V, N=N, F=endroit(V, N, F), W=W, genre='corps', place=1.)]
    for V_, N_, F_, g in (B.bois(leger) if B.bois else ()):
        S.append(dict(V=V_, N=N_, F=endroit(V_, N_, F_), W=rigide(V_, 'head'), genre=g, place=.8))
    for V_, N_, F_, g, o in B.sabots(J, leger):
        S.append(dict(V=V_, N=N_, F=F_, W=rigide(V_, o), genre=g, place=.7))
    for q in B.oreilles(leger):
        w, h = np.zeros((len(q['V']), len(NOMS))), np.clip(q['haut'] * 5, 0, 1)
        w[:, IX[q['os']]], w[:, IX['head']] = h, 1 - h
        S.append(dict(q, W=w, place=1.6))
    for c, g in COTE.items() if not leger else ():
        e, xg, zg = B.regard(g)
        R, ce, m = B.ray, B.T(B.oeil[0], B.oeil[1], g * B.oeil[2]), 8
        an = [e] + [e * math.cos(a) + (xg * math.cos(u) + zg * math.sin(u)) * math.sin(a) for a in np.radians((34, 78)) for u in np.linspace(0, TAU, m, endpoint=False)]
        Q = np.array([[0, 1 + j, 1 + (j + 1) % m] for j in range(m)] + [q for j in range(m) for q in ([1 + j, 1 + m + j, 1 + m + (j + 1) % m], [1 + j, 1 + m + (j + 1) % m, 1 + (j + 1) % m])])
        No = np.array(an)
        S.append(dict(V=ce + No * R, N=No, F=endroit(ce + No * R, No, Q), W=rigide(No, f'eye_{c}'), genre='oeil', x=xg, z=zg, c=ce, place=3.4))
        for haut, e0 in ((1, 1.13), (-1, 1.07)):                               # la paupière du haut passe devant l'œil, celle du bas l'ourle
            nl, V_, N_ = 7, [], []
            for i in range(3):
                for th in np.linspace(-1, 1, nl):
                    bord = np.radians(np.interp(abs(th), [0, .6, 1], B.amande[0 if haut > 0 else 1]))
                    el, az = bord + (np.radians(88. * haut) - bord) * (0, .16, 1)[i], th * np.radians(76)
                    n_ = U(e * math.cos(az) * math.cos(abs(el)) + xg * math.sin(az) + zg * math.sin(el) * math.cos(az))
                    V_.append(ce + n_ * R * (e0 if i else 1.015) * [1., 1., .94][i]), N_.append(n_)
            V_, N_ = np.array(V_), np.array(N_)
            Q_ = np.array([[i * nl + j, i * nl + j + 1, (i + 1) * nl + j + 1, i * nl + j, (i + 1) * nl + j + 1, (i + 1) * nl + j] for i in range(2) for j in range(nl - 1)]).reshape(-1, 3)
            S.append(dict(V=V_, N=N_, F=endroit(V_, N_, Q_), W=rigide(V_, 'head'), genre='paupiere', c=ce, axes=(e, xg, zg), sens=haut, place=3.))
    base = np.cumsum([0] + [len(q['V']) for q in S])
    Va, Na, Wa = (np.concatenate([q[k] for q in S]) for k in 'VNW')
    Fa = np.concatenate([q['F'] + o for q, o in zip(S, base)])
    if leger:
        return dict(V=Va, N=Na, W=Wa, F=Fa, J=J, U=np.zeros((len(Va), 2))), None
    ag = np.concatenate([1 + 1.5 * np.clip(1 - (np.linalg.norm(q['V'] - B.T(.5, 0), axis=1) / B.T.l - .62) / .2, 0, 1) if q['genre'] == 'corps' else np.full(len(q['V']), q['place']) for q in S])
    uv, I, M, o, L = deplier(Va, Fa, ag), np.zeros((n, n, 3)), np.zeros((n, n), bool), 0, []
    for q in S:
        P, Nn, Mi = etaler(q['V'], q['N'], q['F'], uv[o:o + len(q['F'])], n)
        o += len(q['F'])
        P, Nn, g = P[Mi], Nn[Mi], q['genre']
        M |= Mi
        if g == 'corps':
            I[Mi] = B.robe(f, P, nor(P), J)
        elif g == 'bois':                                                      # brun, perlé et sillonné ; les pointes usées, claires
            t = cKDTree(q['V'][-1:]).query(P)[0]
            C = pose_(np.broadcast_to((.135, .088, .055), (len(P), 3)), (.62, .53, .39), .92 * L_(.115, .020, t + .012 * bruit(P, 60, 2)))
            I[Mi] = C * (1 + .22 * bruit(P * [1, 1, .25], 210, 3) + .16 * bruit(P, 130, 4))[:, None] * (.80 + .20 * np.clip(Nn[:, 2] + .5, 0, 1))[:, None]
        elif g == 'onglon':
            I[Mi] = pose_(np.broadcast_to((.030, .023, .019), (len(P), 3)), (.085, .062, .045), .7 * L_(.030, .062, P[:, 2])) * (1 + .15 * bruit(P * [1, 1, 3], 160, 3))[:, None]
        elif g == 'oeil':
            d = U(P - q['c'])
            x, z = d @ q['x'], d @ q['z']
            C = pose_(np.broadcast_to((.0100, .0065, .0050), (len(P), 3)), (.075, .034, .014), .85 * L_(.20, -.55, z) * L_(.95, .60, np.hypot(x, z)))
            C = pose_(C, (.002, .002, .002), L_(.50, .30, np.hypot(x * .62, z * 1.25)))
            C = pose_(C, (.16, .19, .23), .40 * L_(.30, .10, np.hypot((x + .10) * .55, z - .40)))
            I[Mi] = pose_(C, (.95, .95, .92), np.maximum(L_(.185, .115, np.hypot(x - .20, z - .20)), .45 * L_(.07, .04, np.hypot(x + .24, z + .22))))
        elif g == 'paupiere':
            e_, a_, z_ = (U(P - q['c']) @ k for k in q['axes'])
            az = np.degrees(np.arcsin(np.clip(a_, -1, 1)))
            h = (np.degrees(np.arctan2(z_, np.maximum(e_, 1e-3))) - np.interp(np.abs(az) / 76, [0, .6, 1], B.amande[0 if q['sens'] > 0 else 1])) * q['sens']
            I[Mi] = pose_(np.broadcast_to(np.array(B.paupiere if hasattr(B, 'paupiere') else (.26, .165, .095)) * (.75 if q['sens'] > 0 else 1.05), (len(P), 3)), (.014, .010, .009), L_(12., 5., h)) * (1 + .10 * bruit(P, 260, 8))[:, None]
        else:                                                                  # l'oreille : le dos de la robe, l'intérieur clair bordé de sombre
            d, k = cKDTree(q['V']).query(P, k=3)
            w = 1 / (d + 1e-5)
            w /= w.sum(1, keepdims=True)
            h, bo = (q['haut'][k] * w).sum(1), (q['bord'][k] * w).sum(1)
            R, X = B.teintes['roux'], getattr(B, 'conque', B.teintes['clair'])
            C = np.broadcast_to(np.array(R) * .80, (len(P), 3)) if g == 'dos' else pose_(np.broadcast_to(np.array(X) * .95, (len(P), 3)), np.array(B.teintes['gorge' if B.nom == 'cerf' else 'roux']) * .7, .85 * L_(.55, .05, bo) * L_(.75, .15, h))
            I[Mi] = pose_(C, (.040, .024, .016), .75 * np.maximum(L_(.84, .98, bo) * L_(.1, .3, h), L_(.84, .96, h))) * (1 + .16 * bruit(P * [.3, 1, 1], 220, 8))[:, None]
    i_ = distance_transform_edt(~M, return_distances=False, return_indices=True)
    I = I[i_[0], i_[1]]
    cle, V2, N2, W2, U2, F2 = {}, [], [], [], [], np.zeros_like(Fa)
    for i, (g, u) in enumerate(zip(Fa, uv)):
        for a in range(3):
            c = (int(g[a]), round(u[a, 0], 5), round(u[a, 1], 5))
            if c not in cle:
                cle[c] = len(V2)
                V2.append(Va[g[a]]), N2.append(Na[g[a]]), W2.append(Wa[g[a]]), U2.append(u[a])
            F2[i, a] = cle[c]
    V2, N2, W2, U2 = map(np.array, (V2, N2, W2, U2))
    r, nf = np.random.default_rng(12), len(S[0]['F'])
    t = V2[F2[:nf]]
    ct, nm = t.mean(1), U(N2[F2[:nf]].mean(1))
    X = dict(V=[], N=[], W=[], U=[], F=[])
    for q_, combien, l_, sens in B.meches(ct, nm, np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)):
        for i in r.choice(nf, min(combien, int((q_ > 0).sum())), replace=False, p=q_ / q_.sum()):
            g = U(U(np.array(sens)) + r.normal(0, .16, 3))
            g, w, l = U(g - nm[i] * (g @ nm[i])), l_ * r.uniform(.17, .27), l_ * r.uniform(.75, 1.3)
            la, o_, P0 = U(np.cross(nm[i], g)), len(V2) + len(X['V']), ct[i] - nm[i] * .006 - g * .02
            for k_, p_ in enumerate((P0 - la * w, P0 + la * w, P0 + g * l + nm[i] * l * .26)):
                X['V'].append(p_), X['N'].append(nm[i]), X['W'].append(W2[F2[i]].mean(0)), X['U'].append(U2[F2[i, k_]] * .4 + U2[F2[i]].mean(0) * .6)
            X['F'].append([o_ + 1, o_, o_ + 2])
    print({g: sum(len(q['F']) for q in S if q['genre'] == g) for g in {q['genre'] for q in S}}, 'mèches', len(X['F']))
    return dict(V=np.r_[V2, X['V']], N=np.r_[N2, X['N']], W=np.r_[W2, X['W']], U=np.r_[U2, X['U']], F=np.r_[F2, X['F']].astype(int), J=J), I


# ------------------------------------------------------------------ les gestes
PATTES = ('av_L', 'av_R', 'ar_L', 'ar_R')
Z0 = {**ZERO, 'cou': 0.}
C = lambda t, T, X: courbe(T, X, t)


LENT = CubicSpline([0, .38, .66, 1], [0, .50, .63, 1], bc_type=((1, 1.), (1, 1.)))      # il part et arrive à la vitesse du sol


def debout_cerf():
    return etat(Z0, z=-.012, av=dict(angle=-1), ar=dict(angle=16), av_L=dict(y=-.05, angle=3), av_R=dict(y=.03, angle=-4), ar_L=dict(y=.07, angle=12), ar_R=dict(y=-.05, angle=20))


BASSE = dict(neck_1_leve=-22, neck_2_leve=-14, head_leve=22)                        # la tête basse, méfiante, le nez devant


def gestes_cerf(K):
    d0, POINTE = debout_cerf(), np.array([0, -.075, -.130])
    pince = lambda a: POINTE - Rx(a) @ POINTE

    def oreille(d, t, L):
        for t0, c, x, dur in L:
            plus(d, **{f'oreille_{c}_tourne': x * float(L_(t0, t0 + .12, t) * L_(t0 + dur + .25, t0 + dur, t))})
        return d

    def souffle(d, a, f=1.):
        return plus(d, souffle=.006 * f * math.sin(a), chest_leve=.25 * f * math.sin(a), neck_1_leve=-.4 * f * math.sin(a - .5))

    def marche(q):
        """Un pas de bête qui n'est pas sûre : la patte de devant monte haut, reste en l'air un instant, se pose avec soin ; la tête basse cherche à gauche, à droite."""
        d, s, A, w = etat(Z0), .66, FOULEE['cerf'] / 1.31 * .66, TAU * q
        for p in PATTES:
            av = p[:2] == 'av'
            f = (q - dict(ar_L=0., av_L=.23, ar_R=.5, av_R=.73)[p]) % 1
            g = f if f < s or not av else s + (1 - s) * float(LENT((f - s) / (1 - s)))      # elle s'attarde en l'air
            y, z, th, _ = pied(g, A, s, .150 if av else .085, [(0, 14), (s * .5, -2), (s, -28), (s + .12, -72), (s + .26, -20)] if av else [(0, 32), (s * .5, 14), (s, -18), (s + .13, -34), (s + .27, 24)])
            b = courbe([0, s * .74, s, s + (1 - s) * .45, .955, 1], [0, 0, 36, 78 if av else 66, 0, 0], g)
            o = pince(b)
            d[f'{p}_y'], d[f'{p}_z'], d[f'{p}_angle'], d[f'{p}_orteils'], d[f'{p}_x'] = y + o[1] + (.0 if av else .02), z + o[2], th, b, (-1 if p[-1] == 'L' else 1) * .045
            d[f'{p}_epaule'] = .24 * y if av else .05 * y
        plus(d, **BASSE)
        for i in range(5):
            d[f'tail_{i + 1}_tourne'], d[f'tail_{i + 1}_leve'] = 3 * math.sin(w - .5 * i), 3 * math.sin(2 * w - .5 * i)
        plus(d, z=-.045 + .010 * math.cos(2 * w + .4), x=.012 * math.sin(w + .6), hips_tourne=2.4 * math.sin(w + .2), spine_1_tourne=-1.5 * math.sin(w), chest_tourne=-2.0 * math.sin(w), hips_penche=2.2 * math.sin(w + .5), chest_penche=-1.8 * math.sin(w + 1.4), hips_leve=.7 * math.sin(2 * w),
             neck_1_leve=2.6 * math.sin(2 * w - .7), neck_2_leve=1.4 * math.sin(2 * w - 1.1), head_leve=-2.6 * math.sin(2 * w - 1.0), neck_1_tourne=5 * math.sin(w - .3), neck_2_tourne=6 * math.sin(w - .7), head_tourne=7 * math.sin(w - 1.1), head_penche=2 * math.sin(w - .8), oreille_L_tourne=16 * math.sin(w + 1.0), oreille_R_tourne=-18 * math.sin(w - .3))
        return d

    def debout(q):
        """Arrêté, il hume : la tête basse va d'un côté, puis de l'autre, les oreilles séparément."""
        T = 5.
        t, a, d = q * T, TAU * q, plus(dict(d0), **BASSE)
        souffle(d, 2 * a)
        k = dict(t=t)
        plus(d, x=.010 * math.sin(a), hips_penche=.8 * math.sin(a), neck_1_tourne=C(t, [0, .5, 1.5, 2.3, 3.3, 4.2, 5], [0, 0, 11, 11, -9, -9, 0]), neck_2_tourne=C(t, [0, .6, 1.6, 2.3, 3.4, 4.2, 5], [0, 0, 10, 10, -9, -9, 0]), head_tourne=C(t, [0, .4, 1.3, 2.3, 3.1, 4.2, 5], [0, 0, 12, 11, -12, -11, 0]),
             head_leve=C(t, [0, 1.5, 1.75, 2.0, 2.25, 5], [0, 0, 4, 0, 0, 0]) + 1.2 * math.sin(2 * a - 1), yeux=cloche(t, 2.4, 2.65, .09))
        return oreille(d, t, ((.9, 'L', 34, 1.0), (1.4, 'R', -30, .5), (2.8, 'R', 34, 1.1), (3.4, 'L', -28, .5)))

    def leve(q):
        """La lumière le touche : une oreille, puis l'œil, puis toute l'encolure se dresse, un antérieur se relève un peu, il cligne et respire. Il finit immobile, la tête haute."""
        T = 2.4
        t, d = q * T, dict(d0)
        k = C(t, [0, .22, 1.15, 1.5, 2.4], [0, 0, 1.06, 1.0, 1.0])
        n = C(t, [0, .34, 1.30, 1.7, 2.4], [0, 0, 1.08, 1.0, 1.0])
        plus(d, **{a: v * (1 - k) for a, v in BASSE.items()})
        plus(d, neck_1_leve=5 * k, neck_2_leve=3 * k, head_leve=15 * n, head_penche=4 * n, neck_1_tourne=4 * k, head_tourne=5 * n, chest_leve=2.5 * k, z=.006 * k, y=.014 * k - .012 * cloche(t, .05, .6, .25), oreille_L_tourne=30 * L_(.05, .20, t) * L_(1.5, .9, t) - 8 * k, oreille_R_tourne=26 * L_(.12, .30, t) * L_(1.6, 1.0, t) - 8 * k,
             oreille_L=8 * k, oreille_R=8 * k, yeux=cloche(t, .30, .52, .08) + .28 * cloche(t, 1.2, 2.0, .25), souffle=.012 * cloche(t, .5, 2.0, .6))
        h = C(t, [0, .45, .95, 1.55, 2.05, 2.4], [0, 0, 1, 1, 0, 0])                # l'antérieur gauche se soulève puis se repose sans glisser
        b = 48 * h
        o = pince(b)
        plus(d, av_L=dict(z=.075 * h + o[2], y=o[1] - .010 * h, angle=-30 * h, orteils=b))
        for i in range(5):
            plus(d, **{f'tail_{i + 1}_leve': (16, 8, 4, 2, 0)[i] * cloche(t, .15, 1.3, .3)})
        return d
    return dict(debout=(debout, 5., 15), marche=(marche, 2.0, 24), leve=(leve, 2.4, 24))


def gestes_chien(K):
    """Le chien avance ramassé, la tête sous la ligne du dos, comme devant un troupeau qu'il ne comprend pas."""
    d0, P_ = etat(Z0, z=-.010, av=dict(angle=4), ar=dict(angle=10), av_L=dict(y=-.03), av_R=dict(y=.03), ar_L=dict(y=.05, angle=14), ar_R=dict(y=-.04, angle=6)), np.array([0, -.070, -.046])
    pince = lambda a: P_ - Rx(a) @ P_
    BAS = dict(neck_1_leve=-26, neck_2_leve=-16, head_leve=26, chest_leve=-3, oreille_L=-14, oreille_R=-14, oreille_L_tourne=18, oreille_R_tourne=18)
    queue = lambda d, a, f=1.: plus(d, **{f'tail_{i + 1}_tourne': f * (2 + 1.6 * i) * math.sin(a - .55 * i) for i in range(5)}, **{f'tail_{i + 1}_leve': (-4, -3, 0, 3, 6)[i] for i in range(5)})
    souffle = lambda d, a: plus(d, souffle=.006 * math.sin(a), chest_leve=.4 * math.sin(a), neck_1_leve=-.5 * math.sin(a - .5))

    def marche(q):
        d, s, A, w = etat(Z0), .62, FOULEE['chien'] * .62, TAU * q
        for p in PATTES:
            av = p[:2] == 'av'
            f = (q - dict(ar_L=0., av_L=.20, ar_R=.5, av_R=.70)[p]) % 1
            g = f if f < s or not av else s + (1 - s) * float(LENT((f - s) / (1 - s)))
            y, z, th, _ = pied(g, A, s, .115 if av else .070, [(0, 24), (s * .5, 0), (s, -30), (s + .13, -62), (s + .27, -6)] if av else [(0, 34), (s * .5, 14), (s, -26), (s + .13, -34), (s + .28, 26)])
            b = courbe([0, s * .70, s, s + (1 - s) * .45, .95, 1], [0, 0, 48, 74 if av else 58, 0, 0], g)
            o = pince(b)
            d[f'{p}_y'], d[f'{p}_z'], d[f'{p}_angle'], d[f'{p}_orteils'], d[f'{p}_x'] = y + o[1] + (.0 if av else .01), z + o[2], th, b, (-1 if p[-1] == 'L' else 1) * .022
            d[f'{p}_epaule'] = .22 * y if av else .05 * y
        plus(d, **BAS)
        queue(d, w, 1.2)
        return plus(d, z=-.060 + .008 * math.cos(2 * w + .4), x=.010 * math.sin(w + .6), hips_tourne=3.4 * math.sin(w + .2), spine_1_tourne=-2.0 * math.sin(w), chest_tourne=-2.8 * math.sin(w), hips_penche=2.4 * math.sin(w + .5), chest_penche=-2.2 * math.sin(w + 1.4), hips_leve=.8 * math.sin(2 * w),
                    neck_1_leve=2.0 * math.sin(2 * w - .7), head_leve=-2.0 * math.sin(2 * w - 1.0), neck_1_tourne=5 * math.sin(w - .3), neck_2_tourne=6 * math.sin(w - .7), head_tourne=8 * math.sin(w - 1.1), head_penche=3 * math.sin(w - .8), oreille_L_tourne=10 * math.sin(w + 1.0), oreille_R_tourne=-10 * math.sin(w - .3))

    def debout(q):
        T = 4.
        t, a, d = q * T, TAU * q, plus(dict(d0), **BAS)
        souffle(d, 3 * a)
        queue(d, a, .8)
        return plus(d, x=.008 * math.sin(a), neck_1_tourne=C(t, [0, .4, 1.2, 1.9, 2.7, 3.4, 4], [0, 0, 12, 12, -10, -10, 0]), neck_2_tourne=C(t, [0, .5, 1.3, 1.9, 2.8, 3.4, 4], [0, 0, 10, 10, -10, -10, 0]), head_tourne=C(t, [0, .3, 1.0, 1.9, 2.5, 3.4, 4], [0, 0, 14, 13, -14, -13, 0]),
                    head_penche=C(t, [0, 1.1, 1.5, 1.8, 2.2, 4], [0, 0, 9, 9, 0, 0]), yeux=cloche(t, 2.05, 2.28, .08), oreille_L_tourne=-16 * cloche(t, .7, 1.9, .2), oreille_R_tourne=-16 * cloche(t, 2.4, 3.5, .2))

    def leve(q):
        """Les oreilles d'abord, puis la tête monte vers la lumière, il penche la tête, et la queue se remet à battre."""
        T = 2.4
        t, d = q * T, dict(d0)
        k, n = C(t, [0, .18, .95, 1.25, 2.4], [0, 0, 1.07, 1., 1.]), C(t, [0, .28, 1.08, 1.4, 2.4], [0, 0, 1.08, 1., 1.])
        b = C(t, [0, .06, .24, .5, 2.4], [0, 0, 1.1, 1., 1.])
        plus(d, **{a: v * (1 - (b if a[:3] == 'ore' else k)) for a, v in BAS.items()})
        queue(d, 0., 0.)
        plus(d, neck_1_leve=-1 * k, neck_2_leve=1 * k, head_leve=9 * n, chest_leve=3 * k, z=.004 * k, y=.012 * k - .010 * cloche(t, .02, .5, .2), head_penche=11 * C(t, [0, 1.15, 1.55, 2.4], [0, 0, 1, 1]), head_tourne=4 * n, oreille_L=10 * b, oreille_R=10 * b, oreille_L_tourne=-8 * b, oreille_R_tourne=-8 * b, yeux=cloche(t, .34, .54, .08), souffle=.010 * cloche(t, .4, 1.8, .5))
        v = L_(1.0, 1.5, t) * math.sin(TAU * (t - 1.0) * 1.7)
        for i in range(5):
            plus(d, **{f'tail_{i + 1}_leve': (26, 12, 8, 6, 4)[i] * n, f'tail_{i + 1}_tourne': (9, 8, 8, 7, 6)[i] * L_(1.0, 1.5, t) * math.sin(TAU * (t - 1.0) * 1.7 - .5 * i)})
        plus(d, hips_tourne=1.6 * v)
        h = C(t, [0, .35, .80, 1.35, 1.8, 2.4], [0, 0, 1, 1, 0, 0])
        o = pince(40 * h)
        return plus(d, av_R=dict(z=.085 * h + o[2], y=o[1] - .020 * h, angle=-46 * h, orteils=40 * h))
    return dict(debout=(debout, 4., 15), marche=(marche, 1.2, 30), leve=(leve, 2.4, 24))


FOULEE = dict(cerf=2.40, chien=1.36)                                              # mètres par cycle, dans le monde
REGLE = dict(pend=True, rentre=(-.024, 0, 0), queue=(.8, (.05, .05), .0), queue_sol=np.zeros(5))
BETES = dict(cerf=(Cerf, gestes_cerf), chien=(Chien, gestes_chien))


def main(nom, sortie, garde):
    from PIL import Image

    from glb import Glb
    srgb = lambda x: np.where(x < .0031308, 12.92 * x, 1.055 * np.clip(x, 1e-9, 1) ** (1 / 2.4) - .055)
    B, G = BETES[nom][0](), BETES[nom][1]
    for leger in (False, True):
        t = os.path.join(os.environ.get('ATLAS_TRAVAIL', '/tmp'), f'{nom}{"-ombre" if leger else ""}.npz')
        if garde and os.path.exists(t):
            A = dict(np.load(t))
        else:
            A, I = batir(B, leger)
            np.savez(t, **A)
            if not leger:
                Image.fromarray((np.clip(srgb(I[::-1]), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(sortie, nom + '.png'), optimize=True)
        Q = np.argsort(-A['W'], 1)[:, :4]
        w = np.take_along_axis(A['W'], Q, 1)
        w[w < .03] = 0
        w /= w.sum(1, keepdims=True)
        g, K = Glb('TITAN, atelier de finition'), Corps(A['J'], REGLE)
        g.squelette(NOMS, PARENTS, np.tile(np.eye(3), (len(NOMS), 1, 1)), A['J'] * B.ech)
        g.maillage(nom, A['V'] * B.ech, A['N'], np.c_[A['U'][:, 0], 1 - A['U'][:, 1]], A['F'], Q, w, g.matiere(nom, (1., 1., 1.), double=True))
        for k, (f, duree, ips) in G(K).items():
            n = int(round(duree * ips))
            E = [K.poser(f((i / n) % 1 if k != 'leve' else i / n)) for i in range(n + 1)]
            g.geste(k, np.stack([e[0] for e in E]), np.stack([e[1] for e in E]) * B.ech, ips=n / duree)
        V = A['V'] * B.ech
        print(nom, 'ombre' if leger else 'couleurs', len(A['F']), 'triangles,', g.ecrire(os.path.join(sortie, nom + ('-ombre' if leger else '') + '.glb')), 'octets, haut', V[:, 2].max().round(2), 'long', np.ptp(V[:, 1]).round(2), 'large', np.ptp(V[:, 0]).round(2))


if __name__ == '__main__':
    a = sys.argv[1:]
    for n_ in [q for q in a if q in BETES]:
        main(n_, a[a.index('--sortie') + 1] if '--sortie' in a else os.path.join(BV.ICI, '..', '..', 'grand-jeu', 'village-habitants'), '--gestes' in a)
