"""L'aventurier blessé : une jambe dans le plâtre, une béquille de bois sous le bras. Trois gestes : debout appuyé, à cloche-pied, assis la jambe sur un tabouret.

Demande de Théo du 29/12/2026 : drôle et tendre, jamais moqueur. Le plâtre est rigide : il ne suit qu'un os, le tibia droit. La béquille est posée d'abord, la main vient sur la poignée.
Repère : celui de gestes_metiers.py, en mètres, x vers la gauche de la personne, y en haut, z devant elle.
"""
import math

import numpy as np

import platre_formes as FO
import temps_reel as TR
from corps import rot, X, Y, Z
from gestes_metiers import FIN, doux, en_metres, metre, rig, saisir, toucher, uni, V, vers_le_point, main_

TAU = math.tau
LONG, POIGNEE = FO.HAUT, FO.POIGNEE                                                    # la béquille, du bout de caoutchouc au coussin ; du bout à la poignée. À l'échelle 1
ECHELLE = dict(aventurier_1=1., aventurier_2=1.045)
CONTOUR = FO.contour()                                                         # le tour du plâtre dans le plan de la jambe : (devant, haut) depuis la cheville
AVANT = {}                                                                     # par personne : la direction des orteils dans le repère du tibia


def g_(b):
    return (b[0], b[2], -b[1])


def tibia(c, qui):
    """Le repère du plâtre (à gauche, derrière, en haut) et la cheville, posture en cours."""
    d = uni(c.T['lowerleg01.R'] - c.T['foot.R'])
    if qui not in AVANT:
        p = dict(c.__dict__.get('p', {}))
        f = np.array([-.14, -1, 0])
        AVANT[qui] = c.L['lowerleg01.R'].T @ uni(f - (f @ d) * d)
    f = c.L['lowerleg01.R'] @ AVANT[qui]
    f = uni(f - (f @ d) * d)
    return np.stack([np.cross(-f, d), -f, d], 1), c.T['foot.R'].copy()


def platre(c, p, qui, x, z, haut=0., genou=(-.12, -1, 0), sol=None):
    """La jambe plâtrée : la cheville à x et z, le point le plus bas du plâtre à la hauteur haut. Le pied suit le tibia, d'une pièce."""
    e = B().MONDE[qui][0]
    p['genou.R'] = genou
    y = haut + .11
    for _ in range(14):
        p['pied_vers.R'] = metre(qui, (x, y, z))
        c.poser(p)
        F, a = tibia(c, qui)
        p['pied.R'] = (-F[:, 1], F[:, 2])
        bas = CONTOUR[:, :1] * -F[2, 1] + CONTOUR[:, 1:] * F[2, 2]
        y -= en_metres(qui, a)[1] + float(bas.min()) - haut
    c.poser(p)
    return p


def B():
    import gestes_metiers as M
    return M.B


def aisselle(c, qui):
    L, T = rig(c, qui)
    N = B().NOMS.index
    e = B().MONDE[qui][0]
    k = ECHELLE[qui]
    return T[N('upper_arm_R')] + L[N('chest')] @ (np.array([.012, .004, -.088 * k]) / e)


def bequille(c, p, qui, bout, pose=1.):
    """La béquille va du sol à l'aisselle, la main sur la poignée. pose : 1, le bout est planté ; 0, elle pend sous l'aisselle. Rend le jeu entre le coussin et l'aisselle, en mètres."""
    e, k = B().MONDE[qui][0], ECHELLE[qui]
    c.poser(p)
    Q, P = aisselle(c, qui), metre(qui, bout)
    a = uni(Q - P)
    jeu = np.linalg.norm(Q - P) * e - LONG * k
    G = P + a * (POIGNEE * k + (1 - pose) * jeu) / e
    u = uni(-Y - (-Y @ a) * a)
    saisir(c, p, 'R', qui, en_metres(qui, G), g_(u), g_(.70 * np.cross(u, a) - .71 * a), (-.55, -.10, -1.))
    axes = np.stack([np.cross(u, -a), -u, a], 1)                               # la béquille : à gauche, derrière, en haut
    creux = G - axes @ np.array([.020, .004, .027]) / e                        # les doigts font le tour du bois : le centre de leur boucle est plus haut et plus près du corps que le creux du poing
    vers_le_point(c, p, 'R', qui, creux, lambda L, T: T[main_('R')] + L[main_('R')] @ FIN[qui]['off']['R'], 10)
    if pose == 1.:
        L, T = rig(c, qui)
        FIN[qui]['bequille'] = L[main_('R')].T @ (G - T[main_('R')]), L[main_('R')].T @ axes
    M_ = B().__dict__.setdefault('BEQUILLE', {})
    M_.setdefault(qui, []).append((jeu, *en_metres(qui, G), *g_(a)))
    return p


def cloche(t, a, b, m):
    return float(doux((t - a) / m) * (1 - doux((t - b + m) / m)))


def debout(c, t, al, qui=''):
    """Debout, appuyé sur la béquille, le talon du plâtre posé devant. Il respire ; puis il lève le pied, regarde ses orteils qui remuent, et le repose."""
    T = 7.
    a, s = TAU * t, t * T
    r = math.sin(2 * a)
    l = cloche(s, 2.0, 5.2, .9)
    reg = cloche(s, 1.7, 5.5, .8)
    b = math.sin(a)
    p = {'bassin': rot(Y, -3.2 + .8 * b - 1.0 * l) @ rot(Z, 4) @ rot(X, 1 + 1.5 * l), 'thorax': rot(Y, 4.6 - .8 * b) @ rot(Z, 3) @ rot(X, 4.5 - .8 * r - 3 * l),
         'tete': rot(Z, 8 * (1 - reg) * math.sin(a + .6) - 9 * reg) @ rot(Y, -2 - 5 * reg) @ rot(X, 2 + .6 * r + 24 * reg), 'origine': (.030 + .006 * b, .004 * l, -.031 + .0016 * r)}
    ch = c.tete['foot.L'][2]
    p['pied_vers.L'], p['pied.L'], p['genou.L'] = (.098, -.015, ch), ((.30, -1, 0), Z), (.20, -1, 0)
    platre(c, p, qui, -.120 - .012 * l, .235 + .105 * l + .012 * math.sin(2 * TAU * (s - 2.4) / 1.4) * l, .085 * l, (-.10, -1, .1))
    p['orteils.R'] = 0.
    bequille(c, p, qui, (-.290, 0, .085))
    H = B().TAILLE[qui]
    toucher(c, p, 'L', qui, (.152 if qui.endswith('1') else .165, .575 * H, .085), (-.55, -.30, .80), (-.9, 0, -.5), (1., -.05, -.55), B().G.REPOS + 6)
    return p


VITESSE, PAS_T = .46, 1.32                                                     # mètres par seconde, secondes : 0,61 m par pas


def cloche_pied(c, t, al, qui=''):
    """La béquille se plante, il passe par-dessus, saute sur sa bonne jambe, et la béquille repart devant. Le plâtre reste en l'air et suit avec un temps de retard."""
    e, k = B().MONDE[qui][0], ECHELLE[qui]
    S, A = VITESSE * PAS_T, .58
    a = TAU * t
    # la béquille : plantée de 0 à A, elle recule à la vitesse du sol ; puis elle revient sans à-coup
    zc = lambda q: .205 - S * q if q < A else B().G.hermite((q - A) / (1 - A), .205 - S * A, .205, -S * (1 - A), -S * (1 - A))
    u = t % 1
    leve = .075 * math.sin(math.pi * (u - A) / (1 - A)) ** 2 if u > A else 0.
    pose = 1 - cloche(u, A, 1., .10)
    ped = B().G.Pied(c, 'L', S / e, .58, .33, .050 / e, 8, 9, 34, .070 / e, .10, .55)
    F, pied, o = ped(t - .50)
    app = math.cos(a - TAU * .28)                                              # 1 : tout le poids sur la béquille
    p = {'bassin': rot(Y, 2.5 * app) @ rot(Z, 6 * math.cos(a - TAU * .05)) @ rot(X, 4), 'thorax': rot(Y, 2.0 + 3.0 * app) @ rot(Z, -5 * math.cos(a - TAU * .02)) @ rot(X, 9 + 2.0 * math.cos(a - TAU * .55)),
         'tete': rot(Y, -2.0 * app) @ rot(X, 2 - 2.5 * math.cos(a - TAU * .62)), 'origine': (.022 - .026 * app, -.004 + .012 * math.cos(a - TAU * .9), HAUT.get(qui, lambda t: -.030)(t))}
    p['pied_vers.L'], p['pied.L'], p['orteils.L'], p['genou.L'] = F, pied, min(o, 34) * .9, (.12, -1, .1)
    r = math.cos(a - TAU * .40)                                                # la jambe plâtrée : lourde, en retard
    platre(c, p, qui, -.095, .235 + .060 * r, .080 + .026 * math.cos(a - TAU * .30), (.04, -1, .15))
    p['orteils.R'] = 0.
    bequille(c, p, qui, (-.285, leve, zc(u)), pose)
    s = math.sin(a - TAU * .08)
    T_ = p['thorax']
    p['bras.L'], p['avant.L'] = T_ @ uni((.52 + .06 * app, -.06 + .20 * s, -1)), T_ @ uni((.40, -.62 + .15 * s, -.62))
    p['doigts.L'] = B().G.REPOS * .6
    return p


HAUT = {}


def caler(c, al, qui):
    """La hauteur du bassin à chaque instant : le coussin reste sous l'aisselle tant que la béquille porte, et la bonne jambe garde le genou souple."""
    from scipy.interpolate import PchipInterpolator
    G = B().G
    n = 24
    h = np.full(n, -.030)
    M_ = B().__dict__.setdefault('BEQUILLE', {})
    for tour in range(4):
        HAUT[qui] = lambda t, f=PchipInterpolator(np.arange(-n, 2 * n + 1) / n, np.r_[h, h, h, h[:1]]): float(f(t % 1))
        for i in range(n):
            t = i / n
            M_[qui] = []
            cloche_pied(c, t, al, qui)
            if t < .58:
                h[i] -= .9 * (M_[qui][-1][0] - .004) / B().MONDE[qui][0]
        k = np.arange(n) / n >= .58                                            # en l'air, la béquille ne dit rien : on rejoint la valeur suivante, un peu plus bas, le genou amortit
        x = np.arange(n)[k]
        a, b = h[np.flatnonzero(~k)[-1]], h[0]
        q = (x - x[0] + 1) / (len(x) + 1)
        h[k] = a * (1 - q) + b * q - .016 * np.sin(math.pi * q)
        h = np.convolve(np.r_[h[-2:], h, h[:2]], (.08, .22, .40, .22, .08), 'valid') if tour < 3 else h
    M_[qui] = []


PIED, SOMMET = (-.370, 0, .190), (-.408, 1.25, .066)                            # la béquille, debout à côté de lui : son bout, son sommet
SIEGE, TABOURET = .46, .350                                                    # le dessus du tabouret, en mètres


def assis(c, t, al, qui=''):
    """Assis, la jambe posée sur le tabouret, une main sur la béquille plantée à côté. Il s'appuie en arrière, regarde ses orteils, puis le renard à sa gauche."""
    T = 8.
    a, s = TAU * t, t * T
    r = math.sin(2 * a)
    vers, orteil = cloche(s, 4.2, 7.4, 1.0), cloche(s, .8, 3.8, .8)
    ch, e = c.tete['foot.L'][2], B().MONDE[qui][0]
    p = {'bassin': rot(X, -7) @ rot(Z, -4), 'thorax': rot(X, -2 - 1.0 * r + 5 * vers) @ rot(Y, 1.5 - 3 * vers) @ rot(Z, -2 + 7 * vers), 'tete': rot(Z, -10 * orteil + 34 * vers) @ rot(X, 7 + r + 9 * orteil + 13 * vers) @ rot(Y, -4 * orteil - 5 * vers),
         'origine': (0, .02, .515 / e - c.tete['upperleg01.L'][2])}
    p['pied_vers.L'], p['pied.L'], p['genou.L'] = (.150, -.37 / e, ch), ((.22, -1, 0), Z), (.30, -1, .9)
    platre(c, p, qui, -.150, .765 * (1. if qui.endswith('1') else 1.04), TABOURET, (-.10, -.25, 1.))
    p['orteils.R'] = 0.
    # la béquille debout à sa droite, la main refermée sur un montant
    axe = uni(np.subtract(SOMMET, PIED))
    av = uni(np.array([0, 0, 1.]) - axe[2] * axe)
    m = np.array(PIED) + axe * .90 + av * .0653                                # la main se ferme sur le montant de devant
    saisir(c, p, 'R', qui, m, tuple(uni(axe + .047 * av)), (.35, .1, 1.), (-.85, -.8, -.6))
    main = np.array([.150, .640, .235])
    p['paume.L'], p['doigts.L'], p['coude.L'] = (uni(V(-.25, -.12, 1.)), uni(V(0, -1, -.1))), B().G.REPOS * .5, V(.95, -.3, -.6)
    vers_le_point(c, p, 'L', qui, metre(qui, main), lambda L, T_: T_[main_('L')])
    return p


LISTE = dict(bequille=(debout, 7.), bequille_marche=(cloche_pied, PAS_T), bequille_assis=(assis, 8.))
