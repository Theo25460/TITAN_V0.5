"""Ceux du jeu jouable, image par image, avec les vrais corps et les habits cousus des planches (tools/atlas-3d/grand-jeu).

Mêmes gestes, mêmes noms de fichiers et même format que personnes.py (branche claude/f29-jouable). Ce qui change : les pieds posés sont calculés sur la longueur du pas
du jeu, donc ils ne glissent pas ; la cape, la jupe et le tablier sont du tissu simulé pendant le geste ; les mains, les visages et les cheveux sont ceux des planches.
usage : gens_cousus.py coudre nom            habille la personne debout, bras un peu écartés → $ATLAS_TRAVAIL/jouable/<nom>.blend et .npz
        gens_cousus.py bouger nom [geste…]   calcule le tissu qui flotte pendant chaque geste → <nom>-<geste>.npz
        gens_cousus.py rendre nom [--spp 40] [--gestes g…] [--essai]   écrit $ATLAS_TRAVAIL/jouable/p-<nom>/<geste>-<vue>-<image>.exr
        gens_cousus.py planche nom [cote]    toutes les images calculées, sur une seule feuille
        gens_cousus.py ranger nom            range tout dans ../images/gens (webp, relief, json)
Vue : 0 nous regarde, 90 marche vers la droite, 180 s'éloigne. La gauche est le miroir de la droite.
"""
import json
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.normpath(os.path.join(ICI, '..', '..', '..'))
sys.path[:0] = [os.path.join(TOOLS, 'atlas-3d', 'grand-jeu'), os.path.join(TOOLS, 'atlas-3d'), os.path.join(TOOLS, 'personnage-3d'), os.path.join(TOOLS, 'vitrine-3d')]
import numpy as np

PPM, CEL, PIED = 128, (176, 256), 14
LARGE = {'isaure': (240, 256)}                                               # assise, son bâton dépasse d'une case ordinaire ; chaque image est rognée, la case ne pèse rien
PAS = {'marcher': 1.36, 'courir': 2.5}                                      # mètres parcourus en une boucle (jeu/gens.js, FOULEE)
VITESSE = {'marcher': 1.75, 'courir': 3.7}
DUREE = {'debout': 3.6, 'parler': 1.9, 'frapper': 1.05, 'pencher': 2.6, 'sonner': 1.7, 'assis': 4.2, 'tisonner': 3.4, 'lever': 2.4, 'marcher': 1.36 / 1.75, 'courir': 2.5 / 3.7}
TAU = math.tau
VUES5, VUES3 = (0, 45, 90, 135, 180), (45, 90, 135)
COMMUN = [('marcher', VUES3, 10), ('debout', (0, 45, 135), 6), ('parler', (45,), 10), ('courir', (90,), 8)]
PLAN = {
    'joueur': [('marcher', VUES5, 16), ('courir', (45, 90, 135), 10), ('debout', VUES5, 6), ('pencher', (45, 135), 10), ('sonner', (135,), 10), ('parler', (45, 135), 8)],
    'isaure': [('marcher', VUES3, 12), ('debout', (0, 45, 135), 6), ('parler', (0, 45), 10), ('assis', (45,), 8), ('tisonner', (45,), 10), ('lever', (45,), 14), ('pencher', (45,), 10)],
    'tomaz': COMMUN + [('frapper', (45, 135), 10), ('pencher', (90,), 10), ('assis', (45,), 6)],
    'odile': COMMUN + [('pencher', (45,), 10), ('assis', (45,), 6)],
    'lison': COMMUN + [('pencher', (45,), 10), ('assis', (45,), 6)],
    'sacha': COMMUN + [('pencher', (90,), 10), ('assis', (45,), 6)],
    'joren': COMMUN + [('pencher', (45,), 10), ('sonner', (90,), 10), ('assis', (45,), 6)],
    'marthe': COMMUN + [('pencher', (45,), 10), ('assis', (45,), 6)],
    'gil': COMMUN + [('assis', (45,), 6)],
    'anselme': COMMUN + [('assis', (45,), 6)],
}
# la façon de marcher de chacun : écart des pieds, balancement des bras, roulis du bassin, rebond, dos penché, pointes ouvertes, coude
ALLURE = dict(joueur=dict(ecart=.080, bras=20, roulis=2.6, rebond=.018, dos=5, ouvre=8, coude=16), isaure=dict(ecart=.060, bras=22, roulis=4.2, rebond=.020, dos=3, ouvre=6, coude=20),
              tomaz=dict(ecart=.100, bras=19, roulis=3.0, rebond=.016, dos=5, ouvre=12, coude=24), odile=dict(ecart=.055, bras=15, roulis=3.4, rebond=.013, dos=6, ouvre=8, coude=26, dehors=.13),
              lison=dict(ecart=.085, bras=17, roulis=5.0, rebond=.016, dos=2, ouvre=11, coude=30, dehors=.11), sacha=dict(ecart=.060, bras=27, roulis=3.0, rebond=.030, dos=4, ouvre=5, coude=16),
              joren=dict(ecart=.110, bras=14, roulis=3.8, rebond=.014, dos=6, ouvre=14, coude=18),
              marthe=dict(ecart=.095, bras=21, roulis=2.6, rebond=.020, dos=4, ouvre=9, coude=20),
              gil=dict(ecart=.080, bras=15, roulis=2.2, rebond=.014, dos=6, ouvre=9, coude=18), anselme=dict(ecart=.090, bras=11, roulis=3.4, rebond=.012, dos=12, ouvre=14, coude=26),
              ruben=dict(ecart=.075, bras=18, roulis=2.0, rebond=.016, dos=2, ouvre=10, coude=16), solene=dict(ecart=.060, bras=17, roulis=3.6, rebond=.016, dos=4, ouvre=7, coude=24, dehors=.10),
              basile=dict(ecart=.125, bras=16, roulis=5.2, rebond=.014, dos=-1, ouvre=17, coude=30, dehors=.10), thais=dict(ecart=.100, bras=24, roulis=2.6, rebond=.020, dos=5, ouvre=10, coude=26, dehors=.05),
              cyprien=dict(ecart=.070, bras=13, roulis=2.4, rebond=.012, dos=7, ouvre=12, coude=22), maia=dict(ecart=.050, bras=25, roulis=4.4, rebond=.030, dos=2, ouvre=6, coude=18, dehors=.08),
              nine=dict(ecart=.050, bras=26, roulis=3.0, rebond=.030, dos=1, ouvre=4, coude=22, dehors=.08, pas=.74),
              aventurier_1=dict(ecart=.068, bras=22, roulis=3.6, rebond=.019, dos=3, ouvre=7, coude=16, dehors=.02), aventurier_2=dict(ecart=.085, bras=20, roulis=2.6, rebond=.019, dos=3, ouvre=9, coude=17, dehors=.02),
              voutee=dict(ecart=.070, bras=7, roulis=3.4, rebond=.008, dos=9, ouvre=12, coude=34, dehors=.05, pas=.76))
TAILLE = dict(joueur=1.81, isaure=1.66, tomaz=1.75, odile=1.63, lison=1.60, sacha=1.66, joren=1.74, marthe=1.74, gil=1.80, anselme=1.66, ruben=1.87, solene=1.70, basile=1.76, thais=1.75, cyprien=1.80, maia=1.58, nine=1.23, aventurier_1=1.70, aventurier_2=1.79, voutee=1.62)      # la hauteur de chacun dans le jeu, coiffe comprise
REPOS = np.array(((14, 16, 10), (15, 20, 11), (24, 29, 16), (32, 36, 19), (37, 38, 20.)))      # une main qui pend se referme du petit doigt vers l'index
POING = np.array(((18, 20, 16), (58, 72, 40), (62, 76, 42), (64, 78, 42), (66, 76, 42.)))
LIBRE = np.array(((6, 8, 6), (4, 11, 6), (11, 20, 11), (19, 29, 15), (26, 33, 17.)))
X, Y, Z = np.eye(3)


def dossier(*q):
    d = os.path.join(os.environ['ATLAS_TRAVAIL'], 'jouable')
    os.makedirs(d, exist_ok=True)
    return os.path.join(d, *q)


def suivre(V, W, D):
    """Chaque point suit ses os. W : poids creux (points, os)."""
    A = (W @ D.reshape(len(D), 12)).reshape(-1, 3, 4)
    return np.einsum('vab,vb->va', A[:, :, :3], V) + A[:, :, 3]


def lisse(q):
    q = min(1., max(0., q))
    return q * q * q * (q * (6 * q - 15) + 10)


def rot(axe, deg):
    from corps import rot as r
    return r(axe, deg)


# ------------------------------------------------------------------ les gestes : t de 0 à 1 → la posture donnée à Corps.poser
def droit(c, bras=.22, tourne=0):
    """Debout, d'aplomb, les bras un peu écartés : la posture où l'on coud. Tous les gestes en partent."""
    ch = c.tete['foot.L'][2]
    p = {'bassin': np.eye(3), 'thorax': rot(X, 2), 'tete': rot(X, 1), 'origine': (0, 0, -.010)}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'] = (sg * bras, .03, -1), (sg * (bras * .55), -.20, -1), REPOS
        p[f'genou.{k}'] = (sg * .10, -1, 0)
        p[f'pied_vers.{k}'], p[f'pied.{k}'] = (sg * .105, .015, ch), ((sg * .14, -1, 0), Z)
    c.poser(p)
    return p


def hermite(u, a, b, va, vb):
    return a * (2 * u ** 3 - 3 * u ** 2 + 1) + b * (3 * u ** 2 - 2 * u ** 3) + va * (u ** 3 - 2 * u ** 2 + u) + vb * (u ** 3 - u ** 2)


class Pied:
    """Le trajet d'un pied. Tant qu'il porte, le point qui touche terre recule à la vitesse exacte du sol : talon, plante, puis pointe."""

    def __init__(s, c, k, pas, appui, avant, x, ouvre, talon, leve, hauteur, plante=.12, decolle=.60):
        s.pas, s.appui, s.x, s.sg = pas, appui, x, 1 if k == 'L' else -1
        s.a = c.tete[f'foot.{k}'].copy()                                       # la cheville, au repos
        s.dir = np.array([s.sg * math.sin(math.radians(ouvre)), -math.cos(math.radians(ouvre)), 0])
        s.lg = -(c.tete[f'toe2-1.{k}'][1] - s.a[1])                            # de la cheville à la plante, à plat
        s.h = s.a[2]
        s.av, s.talon, s.leve, s.haut, s.plante, s.decolle = avant, talon, leve, hauteur, plante, decolle

    def bascule(s, u):
        """L'angle du pied pendant l'appui (u de 0 à 1) : la pointe en l'air, à plat, puis le talon qui monte."""
        if u < s.plante:
            return -s.talon * (1 - lisse(u / s.plante)) if s.talon > 0 else -s.talon * (1 - lisse(u / s.plante))
        q = max(0, (u - s.decolle) / (1 - s.decolle))
        return s.leve * q ** 1.7

    def pose(s, y, f):
        """La cheville quand le milieu du pied à plat serait en y : le pied tourne autour du talon (f < 0) ou de la plante (f > 0)."""
        r = math.radians(f)
        if f >= 0:
            d = np.array([0, s.lg, s.h - .016])                                # de la plante vers la cheville
            q = np.array([0, d[1] * math.cos(r) - d[2] * math.sin(r), d[1] * math.sin(r) + d[2] * math.cos(r)])
            return np.array([y - s.lg + q[1], .016 + q[2]])
        t = .045                                                               # le talon est derrière la cheville
        d = np.array([-t, s.h])
        return np.array([y + t + d[0] * math.cos(r) - d[1] * math.sin(r), d[0] * math.sin(r) + d[1] * math.cos(r)])

    def __call__(s, t):
        t %= 1
        if t < s.appui:
            f = s.bascule(t / s.appui)
            y, z = s.pose(-s.av + s.pas * t, f)
            o = max(0, f)
        else:
            u = (t - s.appui) / (1 - s.appui)
            e = 1e-3
            f0, f1 = s.bascule(1), s.bascule(0)
            a, b = s.pose(-s.av + s.pas * s.appui, f0), s.pose(-s.av, f1)
            va = (a - s.pose(-s.av + s.pas * (s.appui - e), s.bascule(1 - e / s.appui))) / e * (1 - s.appui)
            vb = (s.pose(-s.av + s.pas * e, s.bascule(e / s.appui)) - b) / e * (1 - s.appui)
            y = hermite(u, a[0], b[0], va[0] * .75, vb[0] * .35)
            z = hermite(u, a[1], b[1], va[1] * .5, vb[1] * .3) + s.haut * math.sin(math.pi * u ** .72) ** 2
            f = f0 * (1 - lisse(min(1, u / .80))) + f1 * lisse(max(0, (u - .30) / .70)) - 6 * math.sin(math.pi * u) ** 2
            o = max(0, f0) * (1 - lisse(min(1, u / .45)))
        r = math.radians(f)
        d = s.dir * math.cos(r) - Z * math.sin(r)
        return np.array([s.sg * s.x + s.dir[0] * 0, y, z]), (d, Z * math.cos(r) + s.dir * math.sin(r)), o


def foulee(c, t, al, genre):
    """Marcher ou courir : le bassin porté par la jambe d'appui, les épaules qui tournent à l'inverse, les bras qui suivent avec un léger retard."""
    court = genre == 'courir'
    pas = PAS[genre] * al.get('pas', 1.) / getattr(c, 'ech', 1.)                               # le pas du jeu, à la taille de la personne
    if court:
        appui, avant, talon, leve, haut = .36, .34, 6, 58, .235
    else:
        appui, avant, talon, leve, haut = al.get('foulee', (.62, .385, 19, 47, .030))
    P_ = {k: Pied(c, k, pas, appui, avant, al['ecart'] * (.62 if court else 1), al['ouvre'] * (.5 if court else 1), talon, leve, haut, *((.16, .42) if court else al.get('talon', (.13, .52)))) for k in 'LR'}
    dec = {'R': 0., 'L': .5}
    a = TAU * (t - (.18 if court else .31))                                     # 0 : le pied droit porte tout le poids
    roulis, dos = al['roulis'], al['dos'] + (8 if court else 0)
    lacet = 7 if court else 5
    bx = -(.012 if court else .024) * math.cos(a)
    f = lambda q: (.026 if court else al['rebond']) * math.cos(2 * TAU * (q - (.18 if court else .31))) * (-1 if court else 1)
    # le bassin descend juste assez pour que la jambe la plus tendue atteigne le sol, au plus bas de la boucle
    if (genre, 'h') not in c.__dict__.setdefault('marche', {}):
        c.marche[genre, 'h'] = 0
        L = np.linalg.norm(c.tete['lowerleg01.R'] - c.tete['upperleg01.R']) + np.linalg.norm(c.tete['foot.R'] - c.tete['lowerleg01.R'])
        h = []
        for q in np.linspace(0, 1, 60, endpoint=False):
            c.poser(foulee(c, q, al, genre))
            for k in 'LR':
                if (q - dec[k]) % 1 < appui:
                    A, H = P_[k](q - dec[k])[0], c.T[f'upperleg01.{k}']
                    h.append(A[2] + math.sqrt(max(.01, (L * (.975 if court else .990)) ** 2 - (A[1] - H[1]) ** 2 - (A[0] - H[0]) ** 2)) - H[2])
        c.marche[genre, 'h'] = min(h)
    p = {'origine': (bx, -.015 if not court else -.03, c.marche[genre, 'h'] + f(t))}
    p['bassin'] = rot(Y, -roulis * math.cos(a)) @ rot(Z, lacet * math.cos(TAU * t)) @ rot(X, dos * .4)
    p['thorax'] = rot(Y, roulis * .5 * math.cos(a)) @ rot(Z, -(lacet + (6 if court else 3)) * math.cos(TAU * (t - .03))) @ rot(X, dos)
    p['tete'] = rot(Z, -1.5 * math.cos(TAU * (t - .06))) @ rot(X, dos * .35 + 1.5 * math.cos(2 * TAU * (t - .12)))
    for k, sg in (('L', 1), ('R', -1)):
        A, pied, o = P_[k](t - dec[k])
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'orteils.{k}'], p[f'genou.{k}'] = A, pied, min(o, 38) * .9, (sg * .10, -1, .1)
        q = t - dec[k]                                                          # le bras part à l'inverse de la jambe du même côté
        b = al['bras'] * (1.7 if court else 1)
        th = math.radians((6 if court else 2) + b * math.cos(TAU * (q - .03)))  # positif : vers l'arrière
        cd = math.radians((82 if court else al['coude']) + (14 if court else 11) * -math.cos(TAU * (q - .10)))
        e = .20 if court else .16 + .02 * (al['ecart'] > .09) + al.get('dehors', 0)   # une jupe ample tient les bras un peu plus loin
        T = p['thorax']
        haut = np.array([sg * e, math.sin(th), -math.cos(th)])
        av = np.array([-sg * (.16 if court else -.05), math.sin(th - cd), -math.cos(th - cd)])
        p[f'bras.{k}'], p[f'avant.{k}'] = T @ rot(X, -dos * .8) @ haut, T @ rot(X, -dos * .8) @ av
        p[f'doigts.{k}'] = POING * .72 if court else REPOS + 4 * math.cos(TAU * (q - .15))
    return p


def debout(c, t, al, qui=''):
    """Au repos, le poids sur une jambe ; il respire, il bascule un peu, il regarde autour de lui."""
    ch, a = c.tete['foot.L'][2], TAU * t
    r = math.sin(a)
    b = .10 + .55 * al['ecart']
    p = {'bassin': rot(Y, 3.6 + .5 * math.cos(a)) @ rot(Z, 5), 'thorax': rot(Y, -3.2 - .5 * math.cos(a)) @ rot(X, 2.4 - .9 * r) @ rot(Z, -4), 'tete': rot(Z, 7 * math.sin(a - .6)) @ rot(Y, 1.5) @ rot(X, 2 + .8 * r),
         'origine': (-.022 - .004 * math.cos(a), 0, -.017 + .0015 * r)}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'] = (sg * (.17 + .008 * r + al.get('dehors', 0)), .05 - .03 * sg, -1), (sg * (.05 + al.get('dehors', 0) * .6), -.28 + .05 * sg - .01 * r, -1), REPOS
        p[f'genou.{k}'] = (sg * .14, -1, 0)
    p['pied_vers.R'], p['pied.R'] = (-b * .72, .025, ch), ((-.20, -1, 0), Z)
    p['pied_vers.L'], p['pied.L'] = (b * 1.05, -.075, ch), ((.32, -1, 0), Z)
    return p


def melange(a, b, q):
    return np.asarray(a, float) * (1 - q) + np.asarray(b, float) * q


def parler(c, t, al, qui=''):
    """La main droite s'ouvre devant lui, accompagne deux phrases, puis redescend un peu ; la tête suit."""
    a = TAU * t
    p = debout(c, .25 + .06 * math.sin(a), al)
    g, g2 = .5 - .5 * math.cos(a), .5 + .5 * math.sin(2 * a + .4)
    p['tete'] = rot(Z, 5 * math.sin(a)) @ rot(Y, 2 * math.sin(a + 1)) @ rot(X, 2 + 3.2 * math.sin(2 * a))
    p['thorax'] = p['thorax'] @ rot(Z, 3 * math.sin(a - .5)) @ rot(X, 1.5 * g)
    ep = c.tete['upperarm01.R'][2]
    p['main_vers.R'] = (-.215 - .05 * g + .02 * g2, -.300 - .06 * g, ep - .40 + .10 * g + .025 * g2)
    p['coude.R'] = (-.75, .55, -1)
    p['paume.R'] = (np.array([.12 - .30 * g, -.95, .10 + .30 * g]), np.array([.65 - .35 * g, .10, .55 + .4 * g]))
    p['doigts.R'] = melange(REPOS, LIBRE, .25 + .75 * g) + np.array([[3.], [7], [6], [5], [4]]) * np.sin(2 * a - np.arange(5) * .55)[:, None] * np.array([1, .8, .5])      # chaque doigt a son moment
    p['ecart.R'] = 4 * g
    return p


def frapper(c, t, al, qui=''):
    """Le marteau monte lentement, s'arrête un instant, retombe d'un coup et rebondit à peine."""
    q = lisse(t / .50) if t < .50 else 1 - (min(1, (t - .56) / .15) ** 2 if t > .56 else 0) if t < .71 else .10 * math.sin(math.pi * (t - .71) / .16) if t < .87 else 0
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Z, 10 * q) @ rot(X, 6), 'thorax': rot(Z, -16 * q) @ rot(X, 20 - 14 * q) @ rot(Y, 5 * q), 'tete': rot(Z, 4 * q) @ rot(X, 20 - 6 * q), 'origine': (-.01, .02 * q, -.050 + .022 * q)}
    e = c.tete['upperarm01.R'][2]
    p['main_vers.R'], p['coude.R'], p['doigts.R'] = melange((-.13, -.47, e - .50), (-.27, -.10, e + .12), q), melange((-1, .35, -.5), (-1, -.15, -.35), q), POING
    p['paume.R'] = (melange((.05, -.90, -.35), (.10, -.35, .92), q), melange((1, .05, .1), (1, .1, 0), q))
    p['main_vers.L'], p['coude.L'], p['doigts.L'] = (.155, -.40, e - .53), (1, .4, -.5), REPOS + 8
    p['paume.L'] = ((-.45, -.88, -.10), (-.1, 0, -1))
    for k, sg, y in (('R', -1, .11), ('L', 1, -.13)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .135, y, ch), ((sg * (.35 if sg < 0 else .16), -1, 0), Z), (sg * .22, -1, 0)
    return p


def pencher(c, t, al, qui=''):
    """On s'accroupit à demi, une main sur le genou, l'autre qui ramasse ou qui travaille le sol ; on se relève par les jambes."""
    q = lisse(t / .34) if t < .34 else 1 if t < .64 else 1 - lisse((t - .64) / .36)
    o = math.sin(TAU * (t - .34) / .15) * lisse((t - .30) / .08) * (1 - lisse((t - .58) / .08))
    b = debout(c, .25, al)
    ch = c.tete['foot.L'][2]
    haut = c.tete['upperarm01.R'][2]
    p = {'bassin': rot(X, 26 * q) @ rot(Y, 3.6 * (1 - q)) @ rot(Z, 5 * (1 - q)), 'thorax': rot(X, 2 + 48 * q) @ rot(Z, -4 + 14 * q) @ rot(Y, -3 * (1 - q)), 'tete': rot(X, 2 + 38 * q) @ rot(Z, 4 * q),
         'origine': melange((-.022, 0, -.017), (0, .15, -.36), q)}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'genou.{k}'] = melange((sg * .14, -1, 0), (sg * .42, -1, .2), q)
        p[f'pied_vers.{k}'], p[f'pied.{k}'] = b[f'pied_vers.{k}'], b[f'pied.{k}']
    lb, la = (np.linalg.norm(c.tete[f'wrist.{k}'] - c.tete[f'lowerarm01.{k}']) + np.linalg.norm(c.tete[f'lowerarm01.{k}'] - c.tete[f'upperarm01.{k}']) for k in 'RL')
    bas = np.array([-.10 + .035 * o, -.46, .24 + .012 * abs(o)])
    p['main_vers.R'] = melange((-.225, -.045, haut - lb * .955), bas, q)
    p['main_vers.L'] = melange((.225, -.02, haut - la * .955), (.185, -.29, .57), q)
    if qui == 'lison':                                                         # ses bras sont courts et sa jupe épaisse : elle plie moins les genoux et reste au-dessus de son tablier
        p['bassin'] = rot(X, 34 * q) @ rot(Y, 3.6 * (1 - q)) @ rot(Z, 5 * (1 - q))
        p['thorax'] = rot(X, 2 + 40 * q) @ rot(Z, -4 + 12 * q) @ rot(Y, -3 * (1 - q))
        p['tete'] = rot(X, 2 + 30 * q) @ rot(Z, 4 * q)
        p['origine'] = melange((-.022, 0, -.017), (0, .17, -.20), q)
        for k, sg in (('L', 1), ('R', -1)):
            p[f'genou.{k}'] = melange((sg * .14, -1, 0), (sg * .30, -1, .1), q)
        p['main_vers.R'] = melange((-.225, -.045, haut - lb * .955), (-.09 + .035 * o, -.62, .46 + .012 * abs(o)), q)
        p['main_vers.L'] = melange((.225, -.02, haut - la * .955), (.200, -.30, .765), q)
    if qui == 'sacha':                                                         # les avant-bras nus : de profil, le bras du fond ne longe pas la manche du premier
        p['main_vers.L'] = melange((.225, -.02, haut - la * .955), (.215, -.155, .575), q)
    p['coude.R'], p['coude.L'] = melange((-.35, 1, -.2), (-.9, .5, .1), q), melange((.35, 1, -.2), (.95, .2, .1) if qui != 'lison' else (.75, .9, -.1), q)
    p['doigts.R'], p['doigts.L'] = melange(REPOS, POING * .62, q), melange(REPOS, REPOS + 6, q)
    if q > .02:
        p['paume.L'] = (melange((.05, -.25, -1), (-.10, -.80, -.62), q), melange((-1, 0, 0), (-.15, .55, -.8), q))
        p['paume.R'] = (melange((-.05, -.25, -1), (.12, -.55, -.85), q), melange((1, 0, 0), (.45, .75, -.35), q))
    return p


def sonner(c, t, al, qui=''):
    """Les deux mains sur la corde : tout le corps descend avec elle, puis elle remonte et l'allonge."""
    q = .5 - .5 * math.cos(TAU * (t - .06 * math.sin(TAU * t)))
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(X, 10 * q), 'thorax': rot(X, 1 + 20 * q), 'tete': rot(X, -12 + 22 * q), 'origine': (0, .02 + .05 * q, -.020 - .115 * q)}
    z = c.tete['upperarm01.R'][2] + .36 - .74 * q
    p['main_vers.R'], p['main_vers.L'] = (-.028, -.375 + .03 * q, z), (.028, -.372 + .03 * q, z - .115)
    p['coude.R'], p['coude.L'] = (-1, .15, -.7), (1, .15, -.7)
    p['paume.R'], p['paume.L'] = ((.75, -.62, .15), (.45, .75, .1)), ((-.75, -.62, .15), (-.45, .75, .1))
    p['doigts.R'] = p['doigts.L'] = POING
    for k, sg, y in (('R', -1, .10), ('L', 1, -.11)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .115, y, ch), ((sg * (.34 if sg < 0 else .14), -1, 0), Z), (sg * .20, -1, 0)
    return p


def assis(c, t, al, qui=''):
    """Assis sur un banc, les avant-bras sur les cuisses, les mains qui se rejoignent ; il souffle et regarde le feu, puis ailleurs."""
    ch, a = c.tete['foot.L'][2], TAU * t
    r = math.sin(a)
    p = {'bassin': rot(X, 3), 'thorax': rot(X, 15 - 1.0 * r) @ rot(Y, -2), 'tete': rot(Z, 9 * math.sin(a - .7)) @ rot(X, 3 + r), 'origine': (0, .02, .50 - c.tete['upperleg01.L'][2])}
    for k, sg, y in (('L', 1, -.38), ('R', -1, -.46)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .165, y, ch), ((sg * .22, -1, 0), Z), (sg * .26, -1, .9)
        p[f'main_vers.{k}'], p[f'coude.{k}'], p[f'doigts.{k}'] = (sg * .070, -.44 + .03 * sg, .600 + .016 * sg) if qui != 'lison' else (sg * .072, -.395 + .02 * sg, .762), (sg * .95, .5, -.2), REPOS + 4
        p[f'paume.{k}'] = ((-sg * .75, -.62, -.12), (-sg * .10, .15, -1))
    return p


GESTES = dict(marcher=lambda c, t, al, qui='': foulee(c, t, al, 'marcher'), courir=lambda c, t, al, qui='': foulee(c, t, al, 'courir'), debout=debout, parler=parler, frapper=frapper, pencher=pencher, sonner=sonner, assis=assis)


# ------------------------------------------------------------------ coudre : la personne debout, puis chaque maille liée au squelette
def modeles():
    import bpy
    import corps_passeur as P
    import equipement as Q
    import isaure_corps as I
    import voyageurs as V
    pris = {}
    cousu0 = V.cousu
    V.cousu = lambda nom, f: cousu0(nom + '-droit', f)

    def joueur():
        P.posture = lambda c, aide: droit(c)

        def garder_(s, nom, teinte):
            Q.fermail(s)
            s.cape.data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (.034, .092, .096, 1)
            pris['s'] = s
        V.enregistrer = garder_
        V.porteur('', 'aucune')
        import gens as G                                                       # sous la capuche : un visage et des cheveux courts, sans âge ni sexe affiché
        s, ton = pris['s'], (.022, .014, .009)
        V.cheveux_dos(s, ton, 40000, .040, 0, .5)
        G.visage(s, ton, s.c.T['head'] + [0, -4, .02], 1.2)
        return s

    def isaure():
        I.posture = lambda c, *a, **k: (droit(c), None)
        I.COUPE = 'droit'
        affiner, simuler, coupe = I.affiner, I.simuler, {}

        def simuler_(s, cle, **k):                                             # debout, la chemise est rentrée sous le gilet
            coupe['q'] = [v.index for v in s.che.data.vertices if v.co.z < I.T.reperes(s.c)['taille'] - .024]
            simuler(s, cle, **k)
        I.simuler, I.affiner = simuler_, lambda o, retire=(): affiner(o, coupe['q'] if len(retire) else ())
        s = cousu0('isaure-gilet-droit', lambda: I.coudre(0, 0))
        I.simuler, I.affiner = simuler, affiner
        s.assis = False
        I.sans_lambeaux(s.gil)
        s.cuir, s.sombre, s.laiton = P.cuir((.105, .050, .024)), P.cuir((.036, .022, .014), 'cuir-sombre', .55, .35), P.laiton()
        rentrer_chemise(s)
        from gens import rentrer
        z = min(v.co.z for q in bpy.data.objects if q.name.startswith('ceinture') and q.type == 'MESH' for v in q.data.vertices)
        rentrer(s, s.che, z + .012)                                            # sous la ceinture, le gilet s'ouvre sur le pantalon : plus de languette claire
        g = s.gil.copy()                                                       # la cape tombe aussi sur le gilet
        g.data = s.gil.data.copy()
        bpy.context.scene.collection.objects.link(g)
        P.fige(g)
        Q.cape(s, 1.02, [g], graine=8, evase=.30, vent=(.10, .45, 0), force=5, ouvert=58, ouvert_bas=70)
        s.cape.data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (.150, .022, .015, 1)
        P.chausser(s)
        Q.matieres(s)
        Q.finir_cape(s)
        Q.fermail(s)
        I.tete(s, s.c.T['head'] + [0, -4, .02])
        return s

    def village(nom):
        import gens as G
        G.aplomb = lambda c, bras=.19, tourne=8: droit(c, max(.20, bras * .8))
        G.cousu = V.cousu
        G.finir = lambda s, n: pris.update(s=s)
        import gens_neufs
        getattr(G if hasattr(G, nom) else gens_neufs, nom)()
        if getattr(pris['s'], 'gil', None) not in (None, pris['s'].che):
            I.sans_lambeaux(pris['s'].gil, .45 if nom != 'ruben' else 1.2)
        if nom in ('tomaz', 'joren'):
            rentrer_chemise(pris['s'])
        if nom == 'joren':
            rentrer_pantalon(pris['s'])
            patine(pris['s'])
        return pris['s']
    return dict(joueur=joueur, isaure=isaure), village


def rentrer_cheveux(V, F, n, cou, jeu=.013, nue=False):
    """Sous la capuche, les cheveux restent dessous : ce qui sortirait du drap est ramené à l'intérieur."""
    import bpy
    from etoffe import normales
    from scipy.spatial import cKDTree
    N = normales(V.astype(float), np.array([t for f in F for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]))
    q = np.arange(len(V)) < (cou + 26) * n
    haut = V[:cou * n].mean(0)
    N *= np.sign(((V[:cou * n] - haut) * N[:cou * n]).sum())
    P_, M = V[q].astype(float), N[q]
    ar = cKDTree(P_)
    for o in [o for o in bpy.data.objects if o.type == 'CURVES' and o.name.startswith(('cheveux', 'echappees'))]:
        a = o.data.attributes['position'].data
        h = np.zeros(len(a) * 3, np.float32)
        a.foreach_get('vector', h)
        h = h.reshape(-1, 3).astype(float)
        for _ in range(3):
            d, j = ar.query(h, 5)
            w = 1 / (d + .004) ** 2
            w /= w.sum(1, keepdims=True)
            p, m = (P_[j] * w[..., None]).sum(1), (M[j] * w[..., None]).sum(1)
            m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
            e = ((h - p) * m).sum(1) + jeu
            h -= np.clip(e, 0, .12)[:, None] * m * ((d[:, 0] < .11) & (('~' not in o.name) | (h[:, 2] < P_[:, 2].max() + .008)))[:, None]      # une coupe au choix : ce qui dépasse du col reste libre, le chignon garde son volume
        a.foreach_set('vector', h.astype(np.float32).ravel())
        ra = o.data.attributes['radius'].data                                  # dans la nuque, la cape les cache : ils ne percent jamais le drap
        z = np.zeros(len(ra), np.float32)
        ra.foreach_get('value', z)
        nuque = V[cou * n:(cou + 1) * n, 2].mean() + (.02 if nue else .15)                       # sous la capuche, ce qui est derrière l'oreille ne se voit d'aucune vue
        z[(h[:, 2] < nuque) & (h[:, 1] > V[:cou * n, 1].mean() - .02)] = 0
        z[(h[:, 2] < nuque - .13) & (np.abs(h[:, 0]) > .035)] = 0              # ni au creux de l'épaule
        ra.foreach_set('value', z)
        print(o.name, 'rentrés', int((e > 0).sum()), 'sur', len(h))


def remonter_devant(s):
    """Sous la boucle, le gilet s'ouvre : la taille du pantalon monte derrière l'ouverture jusqu'à la ceinture. Plus de trou."""
    P_ = np.array([v.co[:] for v in s.pan.data.vertices])
    C = np.array([v.co[:] for v in s.che.data.vertices])
    d = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    k = (np.abs(P_[:, 0]) < .03) & (P_[:, 1] < 0)
    q = (np.abs(C[:, 0]) < .03) & (C[:, 1] < 0)
    z0, z1 = P_[k][:, 2].max(), C[q][:, 2].min() + .03
    y0, y1 = P_[k & (P_[:, 2] > z0 - .012)][:, 1].min(), C[q & (C[:, 2] < z1 + .01)][:, 1].min() + .004
    if z1 <= z0:
        return
    t = d((P_[:, 2] - z0 + .06) / .06) * d((.13 - np.abs(P_[:, 0])) / .07) * (P_[:, 1] < 0)
    P_[:, 2] += t * (z1 - z0)
    P_[:, 1] += t * (y1 - y0)
    s.pan.data.vertices.foreach_set('co', P_.astype(np.float32).ravel())
    s.pan.data.update()
    print('taille remontée de', round(float(z1 - z0), 3), 'm', flush=True)


def rentrer_chemise(s):
    """Autour de la taille, la chemise passe sous le gilet : rien ne perce."""
    import bpy
    from scipy.spatial import cKDTree
    from gens import en_bas
    lire_ = lambda o, q: np.array([getattr(v, q) for v in o.data.vertices])
    G_, N_ = lire_(s.gil, 'co'), lire_(s.gil, 'normal')
    ar, zt = cKDTree(G_), s.c.T['spine04'][2] + .10
    for o in [o for o in bpy.data.objects if o.name.startswith(('tee', 'chemise')) and o.type == 'MESH']:
        V = lire_(o, 'co')
        d, j = ar.query(V)
        k = (d < .03) & (V[:, 2] < zt) & en_bas(s, o)[0]                       # le tronc seul : la manche, qui pend à côté, ne bouge pas
        e = ((V[k] - G_[j[k]]) * N_[j[k]]).sum(1)
        V[k] -= np.maximum(0, e + .009)[:, None] * N_[j[k]]
        o.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
        o.data.update()
    for o in [o for o in bpy.data.objects if o.name.startswith(('tee-ourlet', 'chemise-ourlet')) and o.type == 'CURVE']:
        q = np.array([p.co[:3] for sp in o.data.splines for p in (sp.points if len(sp.points) else sp.bezier_points)])
        if (ar.query(q)[0] < .04).mean() > .6 and q[:, 2].max() < zt:
            bpy.data.objects.remove(o)                                         # son ourlet est caché


def rentrer_pantalon(s):
    """La chemise de Joren retombe par-dessus : la taille du pantalon, qu'on ne voit pas, s'efface dessous et ne la perce plus."""
    from scipy.spatial import cKDTree
    C_, N_ = (np.array([getattr(v, q) for v in s.che.data.vertices]) for q in ('co', 'normal'))
    P_ = np.array([v.co for v in s.pan.data.vertices])
    k = np.abs(C_[:, 0]) < .23                                                 # le tronc, sans les manches
    C_, N_ = C_[k], N_[k]
    bas = C_[C_[:, 2] < s.c.T['spine04'][2], 2].min()
    d, j = cKDTree(C_).query(P_)
    q = np.clip((P_[:, 2] - bas - .012) / .02, 0, 1) * (d < .06)
    e = ((P_ - C_[j]) * N_[j]).sum(1)
    P_ -= (q * np.maximum(0, e + .018))[:, None] * N_[j]
    s.pan.data.vertices.foreach_set('co', P_.astype(np.float32).ravel())
    s.pan.data.update()
    print('pantalon rentré', int((q * np.maximum(0, e + .018) > 0).sum()))


def patine(s, dose=.16):
    """Le cuir s'éclaircit sur ses arêtes, jamais par plaques au milieu du gilet."""
    for m in {q.material for q in s.gil.material_slots if q.material}:
        for n in m.node_tree.nodes:
            if n.type == 'NEW_GEOMETRY':
                for l in n.outputs['Pointiness'].links:
                    r = l.to_node
                    print('patine', r.type, [round(float(i.default_value), 3) for i in r.inputs if hasattr(i, 'default_value') and not hasattr(i.default_value, '__len__')])
                    r.inputs[4].default_value = dose


FLOTTE = ('cape', 'jupe', 'tablier')                                        # ce qui se simule pendant le geste


def par_la_peau(o, V, ici, corps_, c, Wc, bras):
    """Les os d'une toile près du corps : ceux de la peau la plus proche qui regarde du même côté. Rend les poids, et ce qui est au tronc sous l'aisselle."""
    from scipy.sparse import coo_matrix
    from scipy.spatial import cKDTree
    from etoffe import normales
    T = np.array([(q.vertices[0], q.vertices[i], q.vertices[i + 1]) for q in o.data.polygons for i in range(1, len(q.vertices) - 1)])
    N = normales(V, T)
    m = {j: i for i, j in enumerate(corps_)}
    Tc = np.array([(m[f[0]], m[f[i]], m[f[i + 1]]) for f in c.F for i in range(1, len(f) - 1) if all(q in m for q in f)])
    P_ = ici[corps_]
    M = normales(P_, Tc)
    d, j = cKDTree(np.c_[P_, M * .055]).query(np.c_[V, N * .055], 8)
    w = 1 / (d + .004) ** 2
    W = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), Wc[corps_][j])
    E = np.array([e.vertices[:] for e in o.data.edges])
    n = len(V)
    A = coo_matrix((np.ones(2 * len(E)), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
    g = np.maximum(np.asarray(A.sum(1)).ravel(), 1)[:, None]
    au_bras = W[:, bras].sum(1)
    for _ in range(40):                                                        # une île de quelques points suit ses voisins
        au_bras = .5 * au_bras + .5 * (A @ au_bras) / g[:, 0]
    bas = V[:, 2] < c.T['upperarm01.R'][2] - .13
    tronc = bas & (au_bras < .5)
    manche = bas & (au_bras >= .5)
    W[np.ix_(tronc, bras)] = 0
    W[np.ix_(manche, ~bras)] = 0
    for _ in range(6):
        W = .4 * W + .6 * (A @ W) / g
    W[np.ix_(tronc, bras)] = 0
    e = E[(tronc[E[:, 0]] & manche[E[:, 1]]) | (tronc[E[:, 1]] & manche[E[:, 0]])]
    print('par la peau :', int(tronc.sum()), 'au tronc,', int(manche.sum()), 'aux manches,', len(e), 'fils entre les deux', flush=True)
    return W, tronc


def coudre(nom):
    import bpy
    import isaure_vive as W_
    import isaure_corps as I
    import corps_passeur as P
    from mathutils import Matrix
    from scipy.spatial import cKDTree
    bpy.ops.wm.read_factory_settings(use_empty=True)
    connus, village = modeles()
    s = connus[nom]() if nom in connus else village(nom)
    c = s.c
    if nom == 'isaure':
        remonter_devant(s)
    bpy.context.view_layer.update()
    u = np.arange(len(c.V))
    Wc = W_.lots(c, u)
    ici = c.peau()
    corps_ = c.grp['body']
    rang = {k: j for j, k in enumerate(c.os)}
    d_ = lambda *q: np.array([k.startswith(q) for k in c.os])
    bras, jambes, tete_ = d_('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'), d_('upperleg', 'lowerleg', 'foot', 'toe'), d_('head', 'eye', 'jaw', 'tongue', 'oris', 'levator', 'special', 'orbicularis', 'risorius', 'temporalis', 'oculi')
    garde = lambda m: (cKDTree(ici[corps_[Wc[corps_] @ m < .25]]), Wc[corps_[Wc[corps_] @ m < .25]])
    A_ = dict(tout=garde(0. * bras), sans_bras=garde(bras), haut=garde(jambes))
    refs = {}
    for o in (getattr(s, k, None) for k in ('pan', 'che', 'gil', 'tab_', 'corps')):
        try:
            if o is None or o.name not in bpy.data.objects:
                continue
        except ReferenceError:
            continue
        W = W_.groupes(o, c)
        vide = W.sum(1) < 1e-4
        V = W_.pts(o)
        if vide.any() and not vide.all():
            _, j = cKDTree(V[~vide]).query(V[vide], 4)
            W[vide] = W[~vide][j].mean(1)
        if vide.all():
            continue
        if o in (getattr(s, 'che', None), getattr(s, 'gil', None)):            # sous l'aisselle, le tronc du vêtement ne suit jamais la main qui pend à côté
            from gens import en_bas
            t_ = en_bas(s, o)[0]
            if nom.startswith('aventurier') and o is getattr(s, 'che', None):   # ses manches touchent le tronc : on regarde la peau que chaque point de toile habille, celle qui est tournée comme lui
                W, t_ = par_la_peau(o, V, ici, corps_, c, Wc, bras)
            W[np.ix_(t_, bras)] = 0
            W[t_ & (W.sum(1) < 1e-4), rang['spine04']] = 1
        refs[o.name] = (cKDTree(V), W / np.maximum(W.sum(1, keepdims=True), 1e-9))
    cou = c.T['neck01'][2]
    D, noms = {}, []
    M0 = np.array([np.c_[c.L[k], c.T[k]] for k in c.os])
    it, sac = rang['head'], rang['spine01']
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        if o.hide_render or o.type not in ('MESH', 'CURVE', 'CURVES') or o.name.startswith(('choc', 'obs', 'collants')):
            continue
        if o.type == 'CURVES':
            o['tete'], o['garde'] = True, True
            continue
        if o.type == 'CURVE':
            o = W_.en_maille(o)
        elif o.modifiers and not o.name.startswith(FLOTTE):                    # l'épaisseur, l'ourlet : gardés tels quels
            pass
        if len(o.data.vertices) > 30000 and not o.name.startswith(FLOTTE) and o.name not in refs:      # une botte de 170 000 points pour 30 pixels : on garde la forme, pas le poids
            q = o.modifiers.new('allege', 'DECIMATE')
            q.ratio = 22000 / len(o.data.vertices)
            P.fige(o)
        V = W_.pts(o)
        if len(V) < 4:
            continue
        b = o.name.split('.')[0]
        flotte = b in FLOTTE
        if b == 'chale':                                                       # le pli du devant retombe sur la poitrine : il ne monte plus jusqu'au menton
            y0, z0 = c.T['neck01'][1], cou - .018
            r_ = np.hypot(V[:, 0], V[:, 1] - y0)
            k = np.clip((r_ - .080) / .05, 0, 1) * np.clip((y0 - .02 - V[:, 1]) / .05, 0, 1)
            k = k * k * (3 - 2 * k)
            e = k * np.maximum(0, V[:, 2] - z0)
            V = np.c_[V[:, 0], V[:, 1] + .62 * e, V[:, 2] - .80 * e]
        W = np.zeros((len(V), len(c.os)), np.float32)
        zm = V[:, 2].mean()
        if o.name in refs:
            W = refs[o.name][1]
        elif zm > cou + .055 and not flotte and b != 'capuche':
            W[:, it] = 1
        elif nom == 'joueur' and V[:, 1].mean() > .13 and not flotte and not b.startswith(('botte', 'semelle', 'tige', 'talon', 'lacet')) and zm > .75:
            W[:, sac] = 1
            if not b.startswith('bretelle'):                                   # chargé, le sac est couché contre le dos, du haut comme du bas
                R_, q0 = np.array(rot(X, 9))[:3, :3], np.array([0, .108, .95])
                V = (V - q0) @ R_.T + q0
        else:
            if b.startswith(('lacet', 'oeillet', 'gilet', 'ceinture', 'boucle')) and getattr(s, 'gil', None) and zm > .7:
                base = refs[s.gil.name]
            elif b.startswith(('chemise', 'tee', 'revers')):
                base = refs[s.che.name]
                if b != 'tee' and zm < c.T['upperarm01.R'][2] - .10:           # un revers, un ourlet de poignet est à la manche, celui du bas est au tronc : jamais aux deux
                    k = base[1][:, bras].sum(1) > .5
                    k = k if abs(V[:, 0].mean()) > .11 else ~k
                    base = (cKDTree(base[0].data[k]), base[1][k])
            elif b.startswith('pantalon'):
                base = refs[s.pan.name]
            else:
                base = A_['sans_bras' if flotte or zm < .75 or b in ('lien', 'bretelle') else 'tout']      # le lien du tablier reste à la taille, la bretelle au buste
            large = flotte or b.startswith('chale')
            d, j = base[0].query(V, 90 if large else 6)
            w = np.exp(-(d - d[:, :1]) / (.05 if flotte else .03)) if large else 1 / (d + .002) ** 2
            W = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), base[1][j])
            if flotte:
                jb = W[:, jambes].sum(1)                                       # une étoffe large suit le bassin : la simulation fera le reste
                W[:, jambes] = 0
                W[:, rang['root']] += jb
            if b == 'cape':
                k = np.clip((V[:, 2] - cou + .01) / .07, 0, 1)[:, None]
                k = k * k * (3 - 2 * k)
                H = np.zeros_like(W)
                H[:, it] = 1
                W = W * (1 - k) + H * k
        if W.sum(1).min() < 1e-4:
            print('sans os :', o.name, len(V))
            W[W.sum(1) < 1e-4, it if zm > cou else sac] = 1
        o.matrix_world = Matrix()
        o.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
        o.data.update()
        o['cle'], o['garde'], o['flotte'] = o.name, True, flotte
        noms.append(o.name)
        D['V:' + o.name], D['W:' + o.name] = V.astype(np.float32), W.astype(np.float16)
    # un ourlet, un point de couture : ils suivent le drap où ils sont cousus
    for n in noms:
        m_ = next((q for q in noms if n.startswith(q.split('.')[0] + '-ourlet') and q.split('.')[0] in FLOTTE), None)
        if m_:
            d, j = cKDTree(D['V:' + m_]).query(D['V:' + n], 4)
            w = 1 / (d + .001) ** 2
            D['J:' + n], D['P:' + n], D['Q:' + n] = j.astype(np.int32), (w / w.sum(1, keepdims=True)).astype(np.float32), np.array(m_)
    if getattr(s, 'cape', None) is not None:
        rentrer_cheveux(D['V:cape'], [list(p.vertices) for p in s.cape.data.polygons], int(s.cape['cols']), int(s.cape['cou']), nue=nom.startswith('aventurier'))
    # la prise des étoffes : où elles tiennent au corps
    for o in [o for o in bpy.data.objects if o.get('flotte')]:
        V = D['V:' + o.name]
        b = o.name.split('.')[0]
        if b == 'cape':
            z0, ep = cou, c.T['upperarm01.L']
            W = D['W:' + o.name].astype(np.float32)                            # une cape pend du dos et des épaules : ni les bras ni les jambes ne l'emmènent, ils la poussent
            haut = np.array([k.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')) for k in c.os])
            bas = np.array([k.startswith(('upperleg', 'lowerleg', 'foot', 'toe', 'pelvis', 'root')) for k in c.os])
            W[:, c.os.index('spine02')] += W[:, haut].sum(1)
            W[:, c.os.index('spine04')] += W[:, bas].sum(1)
            W[:, haut | bas] = 0
            D['W:' + o.name] = W.astype(np.float16)
            t = np.clip((V[:, 2] - (ep[2] + .005)) / .045, 0, 1) * .5           # posée sur les épaules
            t = np.maximum(t, np.clip((V[:, 2] - z0 - .005) / .03, 0, 1))      # tenue par la capuche et le cou
            if nom == 'joueur' and getattr(s, 'boite', None) is not None:
                dos = (V[:, 1] > .06) & (V[:, 2] > .90) & (np.abs(V[:, 0]) < .20)      # sous le sac, elle est serrée contre le dos
                t = np.maximum(t, dos * .85)
        elif b == 'jupe':
            t = np.clip((V[:, 2] - V[:, 2].max() + .035) / .02, 0, 1)
        else:
            jup = [q for q in bpy.data.objects if q.name.split('.')[0] == 'jupe']
            zt = W_.pts(jup[0])[:, 2].max() if jup else c.T['spine04'][2] + .06
            t = np.clip((V[:, 2] - zt + .030) / .02, 0, 1)
        D['T:' + o.name] = t.astype(np.float32)
        print(o.name, len(V), 'tenus', round(float((t > .5).mean()), 2))
    D['M0'] = M0
    D['sol'] = min(D['V:' + n][:, 2].min() for n in noms if not n.startswith(FLOTTE))
    D['Vc'], D['Wc'] = ici.astype(np.float32), Wc.astype(np.float16)
    np.savez(dossier(nom + '.npz'), **D)
    import pickle
    pickle.dump(c, open(dossier(nom + '.pkl'), 'wb'))
    for o in list(bpy.data.objects):
        if not o.get('garde'):
            bpy.data.objects.remove(o)
    for im in bpy.data.images:
        if im.source == 'GENERATED' and im.has_data and not im.packed_file:
            im.pack()
    bpy.ops.wm.save_as_mainfile(filepath=dossier(nom + '.blend'), compress=True)
    print(nom, len(noms), 'pièces, hauteur', round(float(max(D['V:' + n][:, 2].max() for n in noms)), 3), 'sol', round(float(D['sol']), 4), flush=True)


# ------------------------------------------------------------------ la personne, prête à bouger
class Vivant:
    def __init__(s, nom, scene=True):
        import pickle
        s.nom, s.al = nom, ALLURE[nom]
        s.D = dict(np.load(dossier(nom + '.npz')))
        s.c = pickle.load(open(dossier(nom + '.pkl'), 'rb'))
        s.M0 = s.D['M0']
        s.sol = float(s.D['sol'])
        s.it = s.c.os.index('head')
        s.c.ech = TAILLE[nom] / (max(float(s.D[k][:, 2].max()) for k in s.D if k.startswith('V:')) - s.sol)
        from scipy.sparse import csr_matrix

        def leger(W):
            W = np.where(W < .004, 0, W.astype(float))
            return csr_matrix(W / W.sum(1, keepdims=True))
        s.liens = {k[2:]: (s.D[k].astype(float), leger(s.D['W:' + k[2:]])) for k in s.D if k.startswith('V:')}
        s.O = {}
        s.jeu = {}
        if scene:
            import bpy
            bpy.ops.wm.open_mainfile(filepath=dossier(nom + '.blend'))
            s.O = {o['cle']: o for o in bpy.data.objects if o.get('cle')}
            s.tetes = [o for o in bpy.data.objects if o.type == 'CURVES']

    def matrices(s, geste, t):
        c = s.c
        c.poser(GESTES[geste](c, t, s.al, s.nom))
        M = np.array([np.c_[c.L[k], c.T[k]] for k in c.os])
        M[:, 2, 3] -= s.sol                                                    # la semelle touche terre
        return M

    def entre(s, M1, k):
        """Une posture entre celle de la couture et M1 : chaque os tourne, le squelette reste entier."""
        from corps import part
        c = s.c
        r = {o: i for i, o in enumerate(c.os)}
        M = np.zeros_like(M1)
        for i, o in enumerate(c.os):
            R = s.M0[i, :, :3]
            M[i, :, :3] = R @ part(R.T @ M1[i, :, :3], k)
            q = c.par[o]
            if q:
                j = r[q]
                e = s.M0[j, :, :3].T @ (s.M0[i, :, 3] - s.M0[j, :, 3])
                M[i, :, 3] = M[j, :, 3] + M[j, :, :3] @ e
            else:
                M[i, :, 3] = s.M0[i, :, 3] * (1 - k) + M1[i, :, 3] * k
        return M

    def poser(s, geste, t):
        from mathutils import Matrix
        from isaure_vive import ailleurs
        M = s.matrices(geste, t)
        D = ailleurs(M, s.M0)
        drap = {}
        for n, o in sorted(s.O.items(), key=lambda q: not q[1].get('flotte')):
            V, W = s.liens[n]
            Q = None
            if o.get('flotte'):
                Q = drap[n] = s.tissu(geste, n, t)
            elif 'J:' + n in s.D and drap.get(str(s.D['Q:' + n])) is not None:
                m = str(s.D['Q:' + n])
                Q = V + ((drap[m] - s.liens[m][0])[s.D['J:' + n]] * s.D['P:' + n][..., None]).sum(1)
            if Q is None:
                Q = suivre(V, W, D)
            if n.startswith('bretelle') and drap.get('cape') is not None and s.nom == 'joueur':
                Q = s.sur_la_cape(Q, V, drap['cape'])
            o.data.vertices.foreach_set('co', Q.astype(np.float32).ravel())
            o.data.update()
        R = np.eye(4)
        R[:3] = D[s.it]
        for o in s.tetes:
            o.matrix_local = Matrix(R.tolist())
        return M

    def sur_la_cape(s, Q, V, C, jeu=.013):
        """La bretelle passe sur la cape jusqu'à son ouverture : elle ne plonge plus dedans, en pointe, devant l'épaule."""
        from scipy.spatial import cKDTree
        if not hasattr(s, 'carreaux'):
            s.carreaux = np.array([list(p.vertices)[:4] for p in s.O['cape'].data.polygons])
        F = s.carreaux
        N, q = np.zeros_like(C), np.cross(C[F[:, 3]] - C[F[:, 1]], C[F[:, 2]] - C[F[:, 0]])
        for k in range(4):
            np.add.at(N, F[:, k], q)
        d, j = cKDTree(C).query(Q, 4)
        nm = N[j].sum(1)
        nm /= np.maximum(np.linalg.norm(nm, axis=1, keepdims=True), 1e-9)
        e = ((Q - C[j].mean(1)) * nm).sum(1)
        k = np.clip((V[:, 2] - 1.235) / .05, 0, 1) * (d[:, 0] < .06)
        h = k * np.maximum(0, jeu - e)
        L = np.linalg.norm(V[:, None] - V[None], axis=2)                       # le cuir est raide : la largeur monte d'un bloc, la longueur en douceur
        h = np.where(L < .030, h[None], 0).max(1)
        g = np.exp(-(L / .035) ** 2)
        g /= g.sum(1, keepdims=True)
        nm = g @ nm
        return Q + (g @ h)[:, None] * nm / np.maximum(np.linalg.norm(nm, axis=1, keepdims=True), 1e-9)

    def tissu(s, geste, n, t):
        if geste not in s.jeu:
            f = dossier(f'{s.nom}-{geste}.npz')
            s.jeu[geste] = dict(np.load(f)) if os.path.exists(f) else {}
        d = s.jeu[geste].get(n)
        if d is None:
            return None
        x = (t % 1) * len(d)
        i = int(x) % len(d)
        return d[i] * (1 - x % 1) + d[(i + 1) % len(d)] * (x % 1)


# ------------------------------------------------------------------ bouger : le tissu pendant le geste
AIR = {'marcher': (0, 1.75, 0), 'courir': (0, 3.7, 0)}                      # il avance vers -Y : l'air lui vient en face


def banc(n=46):
    """De quoi s'asseoir : le dessus et le devant d'un tronc, en points et en directions."""
    a = np.linspace(-.25 * math.pi, .75 * math.pi, 22)
    P_ = np.array([(x, .17 - .20 * math.cos(q) if False else .17 + .20 * math.sin(q - math.pi / 4), .205 + .20 * math.cos(q - math.pi / 4)) for x in np.linspace(-.8, .8, n) for q in a])
    N_ = np.array([(0, math.sin(q - math.pi / 4), math.cos(q - math.pi / 4)) for x in range(n) for q in a])
    return P_, N_


def obstacles(v, Ms, geste, avec=()):
    """Le corps habillé à chaque instant : les habits du dessous, les mains, et le banc si l'on s'assoit."""
    from isaure_vive import ailleurs
    L = []
    r = np.random.default_rng(1)
    for n in v.O:
        b = n.split('.')[0]
        if b in ('corps', 'pantalon', 'tee', 'gilet', 'tige') or (b == 'chaussure'):
            V, W = v.liens[n]
            T = np.array([t for p in v.O[n].data.polygons for t in ((p.vertices[0], p.vertices[i], p.vertices[i + 1]) for i in range(1, len(p.vertices) - 1))])
            g = np.arange(len(V)) if len(V) < 3500 else np.sort(r.choice(len(V), 3500, False))
            L.append((V, W, T, g))
    br = [i for i, q in enumerate(v.c.os) if q.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))]
    v.aux_bras = np.concatenate([np.asarray(W[g][:, br].sum(1)).ravel() > .4 for V, W, T, g in L] + [np.zeros(len(banc()[0]), bool)] * (geste == 'assis'))
    P_, N_ = [], []
    from etoffe import normales
    for M in Ms:
        D = ailleurs(M, v.M0)
        p, m = [], []
        for V, W, T, g in L:
            Q = suivre(V, W, D)
            p.append(Q[g])
            m.append(normales(Q, T)[g])
        if geste == 'assis':
            a, b = banc()
            p.append(a)
            m.append(b)
        P_.append(np.concatenate(p))
        N_.append(np.concatenate(m))
    P_, N_ = np.array(P_), np.array(N_)
    return P_, N_


def coude_dessous(v, Ms, L, F, jeu=.022):
    """Le bras qui recule soulève la cape : là où il l'a traversée, le drap passe par-dessus, puis se relisse autour."""
    from isaure_vive import ailleurs
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter1d
    n = next(q for q in v.O if q.split('.')[0] == 'tee')
    pris = []
    for q, os_, pas in ((n, ('upperarm', 'lowerarm'), 3), ('corps', ('wrist', 'finger', 'metacarpal'), 2)):      # la manche, puis la main
        V, W = v.liens[q]
        k = np.flatnonzero(np.asarray(W[:, [i for i, b in enumerate(v.c.os) if b.startswith(os_)]].sum(1)).ravel() > .6)[::pas]
        pris.append((V[k], W[k]))
    haut = np.asarray(pris[0][1][:, [i for i, b in enumerate(v.c.os) if b.startswith('upperarm')]].sum(1)).ravel() > .75
    haut = np.concatenate([haut, np.zeros(len(pris[1][0]), bool)])
    F = np.asarray(F)
    E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1), axis=0)
    deg = np.maximum(np.bincount(E.ravel(), minlength=L.shape[1]), 1)[:, None]
    moy = lambda X: np.stack([np.bincount(E[:, 0], X[E[:, 1], c], len(X)) + np.bincount(E[:, 1], X[E[:, 0], c], len(X)) for c in range(X.shape[1])], 1) / deg
    P = np.zeros_like(L)
    for i, M in enumerate(Ms):
        B = np.concatenate([suivre(V, W, ailleurs(M, v.M0)) for V, W in pris])
        axe = M[v.c.os.index('spine03')][:2, 3]
        B = B[(B[:, 1] > .02) | haut]                                          # derrière le corps, tout le bras ; devant, la cape est ouverte, et ne couvre que le haut du bras
        if len(B) < 20:
            continue
        Q = L[i].astype(float)
        dep = np.zeros_like(Q)
        for _ in range(5):
            X = Q + dep
            u = X[:, :2] - axe
            r = np.linalg.norm(u, axis=1)
            a, z = np.arctan2(u[:, 0], u[:, 1]), X[:, 2]
            ub = B[:, :2] - axe
            rb, ab = np.linalg.norm(ub, axis=1), np.arctan2(ub[:, 0], ub[:, 1])
            ar = cKDTree(np.c_[ab * .25, B[:, 2]])                             # vu depuis l'axe du corps : même direction, même hauteur
            q = ar.query_ball_point(np.c_[a * .25, z], .035)
            m = np.array([rb[j].max() if len(j) else 0 for j in q])
            ec = np.where((m > 0) & (m + jeu > r) & (m - r < .16), m + jeu - r, 0)
            dep += (ec / np.maximum(r, 1e-6))[:, None] * np.c_[u, np.zeros(len(u))]
            for _ in range(3):
                dep = np.maximum(np.abs(dep), np.abs(moy(dep)) * .92) * np.sign(dep + moy(dep) * .5)
        P[i] = dep
    Q = gaussian_filter1d(P, 1.0, axis=0, mode='wrap')
    g, h = np.linalg.norm(P, axis=2, keepdims=True), np.linalg.norm(Q, axis=2, keepdims=True)
    P = np.where(g > h, P, Q)                                                  # l'adoucissement ne rend jamais le coude au grand jour
    print('coude', round(float(np.linalg.norm(P, axis=2).max()), 3), 'm', flush=True)
    return (L + P).astype(np.float32)


def voisins_de(F, n):
    """La moyenne de chaque point avec ses voisins de maille."""
    F = np.asarray(F)
    E = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1), axis=0)
    deg = np.maximum(np.bincount(E.ravel(), minlength=n), 1)[:, None]
    return lambda X: np.stack([np.bincount(E[:, 0], X[E[:, 1], c], n) + np.bincount(E[:, 1], X[E[:, 0], c], n) for c in range(X.shape[1])], 1) / deg


def dehors(J):
    """Pour chaque point de la jupe, la direction qui s'éloigne du corps : un pli rentré ne tire jamais le tablier dedans."""
    from scipy.ndimage import gaussian_filter1d
    c = gaussian_filter1d(J[..., :2].mean(1), 2, axis=0, mode='nearest')
    d = J[..., :2] - c[:, None]
    return np.concatenate([d / np.maximum(np.linalg.norm(d, axis=2, keepdims=True), 1e-6), np.zeros(d.shape[:2] + (1,))], 2), c


def sur_la_jupe(L, F, J, jeu=.007, haut=.30):
    """Le tablier passe par-dessus chaque pli de la jupe, puis se relisse : le bas ne se déchire plus."""
    from scipy.spatial import cKDTree
    from scipy.ndimage import gaussian_filter1d
    moy, (_, c) = voisins_de(F, L.shape[1]), dehors(J if J.shape[1] > 3000 else L)
    G = np.zeros(L.shape[:2] + (1,))
    U = np.zeros_like(L)
    for i in range(len(L)):
        pol = lambda X: (np.arctan2(X[:, 1] - c[i, 1], X[:, 0] - c[i, 0]), np.hypot(X[:, 0] - c[i, 0], X[:, 1] - c[i, 1]))
        (a, r), (b, q) = pol(L[i]), pol(J[i])
        carte = lambda t, z: np.stack([np.cos(t) * .30, np.sin(t) * .30, z], 1)
        d, j = cKDTree(carte(b, J[i][:, 2])).query(carte(a, L[i][:, 2]), 24, distance_upper_bound=.045)
        h = np.where(np.isfinite(d), np.append(q, 0)[np.minimum(j, len(q))], 0).max(1)
        G[i, :, 0] = np.where(h > 0, np.clip(h + jeu - r, 0, haut), 0)
        U[i, :, :2] = (L[i][:, :2] - c[i]) / np.maximum(r, 1e-6)[:, None]
    P = G.copy()
    for _ in range(3):
        P = np.maximum(G, np.stack([moy(moy(p)) for p in P]))
        P = np.maximum(P, gaussian_filter1d(P, 1.0, axis=0, mode='wrap'))
    print('tablier relevé', round(float(P.max()), 3), 'm', flush=True)
    return (L + U * P).astype(np.float32)


def sur_les_cuisses(v, V, W):
    """Assis ou penché, l'étoffe suit les cuisses, puis tombe des genoux ; entre les deux jambes, elle fait un creux tendu."""
    d = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    o = lambda q: v.c.os.index(q)
    W = W.tolil()
    l = .09 + .22 * d((V[:, 1] - V[:, 1].mean() + .06) / .16)                  # derrière, l'étoffe reste tendue d'une hanche à l'autre
    g = d((V[:, 0] + l) / (2 * l))
    hanche = np.mean([v.M0[o('upperleg01.' + c)][2, 3] for c in 'LR'])
    genou = np.mean([v.M0[o('lowerleg01.' + c)][2, 3] for c in 'LR'])
    a, b = d((hanche + .05 - V[:, 2]) / .16), d((genou + .05 - V[:, 2]) / .10)
    W = W.multiply((1 - a)[:, None]).tolil()
    for c, q in (('L', g), ('R', 1 - g)):
        W[:, o('upperleg01.' + c)] = W[:, o('upperleg01.' + c)] + (a * (1 - b) * q)[:, None]
        W[:, o('lowerleg01.' + c)] = W[:, o('lowerleg01.' + c)] + (a * b * q)[:, None]
    return W.tocsr()


def cuisses(v, geste, N):
    """Les cuisses et les genoux, habillés, à chaque instant de la boucle."""
    from isaure_vive import ailleurs
    R = []
    for n in v.O:
        if n.split('.')[0] in ('corps', 'pantalon'):
            V, W = v.liens[n]
            k = np.flatnonzero((np.asarray(W[:, [i for i, q in enumerate(v.c.os) if q.startswith(('upperleg', 'lowerleg01'))]].sum(1)).ravel() > .5))
            R.append((V[k], W[k]))
    return np.stack([np.concatenate([suivre(V, W, ailleurs(v.matrices(geste, i / N), v.M0)) for V, W in R]) for i in range(N)])


def sur_les_genoux(L, F, J, jeu=.008):
    """Assis ou penché, le tablier est posé sur la jupe : il passe au-dessus d'elle partout où les deux se touchent."""
    from scipy.spatial import cKDTree
    moy = voisins_de(F, L.shape[1])
    R = L.copy()
    for i in range(len(L)):
        d, j = cKDTree(J[i][:, :2]).query(L[i][:, :2], 40, distance_upper_bound=.028)
        z = np.append(J[i][:, 2], -9)[np.minimum(j, J.shape[1])]
        e = z - L[i][:, 2:3]
        g = np.where(np.isfinite(d) & (e < .06) & (e > -jeu), e + jeu, 0).max(1)[:, None]
        genoux = np.percentile(J[i][J[i][:, 1] < np.percentile(J[i][:, 1], 25)][:, 2], 97)
        p = g = g * np.clip((L[i][:, 2:3] - genoux + .10) / .07, 0, 1)         # sur le plat seulement : le pan qui retombe garde son ourlet droit
        for _ in range(3):
            p = np.maximum(g, moy(moy(p)))
        R[i][:, 2] += p[:, 0]
    return R


def bouger(nom, *gestes):
    """Le tissu part de la couture, prend la posture, tourne trois boucles, et la dernière se referme sur elle-même."""
    from isaure_vive import ailleurs
    from etoffe import tomber
    v = Vivant(nom)
    if nom == 'isaure' and (not gestes or 'assis' in gestes):
        Assise(v.c.ech, True).draper()
        v = Vivant(nom)
        gestes = gestes and [g for g in gestes if g != 'assis'] or gestes
    flot = [n for n, o in v.O.items() if o.get('flotte')]
    flot.sort(key=lambda n: FLOTTE.index(n.split('.')[0]))
    if not flot:
        return print(nom, 'rien ne flotte')
    for geste, vues, n in PLAN[nom]:
        if (gestes and geste not in gestes) or geste not in GESTES or (geste == 'assis' and nom == 'isaure'):
            continue
        t0 = time.time()
        duree = DUREE[geste]
        va = geste in ('marcher', 'courir')
        N = max(n * 2, int(round(duree * (30 if va else 15) / n)) * n)
        tours, entree = (4 if va else 2), 24
        M1 = v.matrices(geste, 0)
        Ms = [v.entre(M1, lisse(i / (entree - 1))) for i in range(entree)] + [v.matrices(geste, (i / N) % 1) for i in range(1, tours * N + 1)]
        OP, ON = obstacles(v, Ms, geste)
        print('obstacle', OP.shape[1], 'points', round(time.time() - t0, 1), 's', flush=True)
        S = {}
        for f in flot:
            b = f.split('.')[0]
            V, W = v.liens[f]
            F = [list(p.vertices) for p in v.O[f].data.polygons]
            if b in ('jupe', 'tablier') and geste in ('marcher', 'courir', 'debout', 'parler', 'frapper', 'sonner'):      # debout, l'étoffe pend du bassin : les jambes la poussent sans l'emmener
                W = W.tolil()
                js = [i for i, q in enumerate(v.c.os) if q.startswith(('upperleg', 'lowerleg', 'foot', 'toe', 'upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))]
                W[:, v.c.os.index('spine05')] = W[:, v.c.os.index('spine05')] + W[:, js].sum(1)
                W[:, js] = 0
                W = W.tocsr()
            if b in ('jupe', 'tablier') and geste in ('assis', 'pencher'):
                W = sur_les_cuisses(v, V, W)
            elif b in ('jupe', 'tablier') and geste == 'courir' and nom == 'lison':      # sous une jupe longue, le pied part haut en arrière : elle se soulève à moitié avec lui
                W = W * .5 + sur_les_cuisses(v, V, W) * .5
            A = np.stack([suivre(V, W, ailleurs(M, v.M0)) for M in Ms])
            P_, N_ = OP, ON
            if b in ('jupe', 'tablier'):                                       # les bras passent devant la jupe, jamais dessous
                P_, N_ = OP[:, ~v.aux_bras], ON[:, ~v.aux_bras]
            if b == 'tablier':                                                 # il repose sur la jupe, déjà tombée
                j = next((q for q in S if q.startswith('jupe')), None)
            if b == 'tablier' and j:
                P_, N_ = np.concatenate([P_, S[j]], 1), np.concatenate([N_, dehors(S[j].astype(float))[0]], 1)
            k = dict(cape=dict(jeu=.013, pli=.22), jupe=dict(jeu=.012, pli=.10), tablier=dict(jeu=.016, pli=.26))[b]
            if b == 'jupe' and nom == 'lison':                                 # une jupe de laine épaisse : elle ondule, elle ne se chiffonne pas
                k['pli'] = .20
            if b == 'cape':
                if geste == 'courir':                                          # le coude part vite en arrière : le drap reste plus loin, il ne passe pas au travers
                    k['jeu'], k['sous'] = .030, 18
                z = V[v.D['T:' + f] > .3][:, 2].min()
                k['large'] = .03 + (.42 if geste == 'courir' else .30) * np.clip((z - V[:, 2]) / (z - V[:, 2].min()), 0, 1)
            else:
                if geste == 'courir':
                    k['sous'] = 16
                h = V[:, 2].max()
                k['large'] = .02 + dict(marcher=.24, courir=.36 if nom != 'lison' else .28, assis=.16, pencher=.20).get(geste, .10) * np.clip((h - V[:, 2]) / (h - V[:, 2].min()), 0, 1) + (.01 if b == 'tablier' else 0)
            R = tomber(V, F, A, v.D['T:' + f], (P_, N_), duree / N, vent=AIR.get(geste, (0, 0, 0)), air=(1.0 if b == 'cape' else 2.2) if va else 1.6, **k)      # une jupe balance moins qu'une cape : ses plis restent des plis
            S[f] = R
            fin = entree - 1 + (tours - 1) * N                                 # la dernière boucle, fondue avec la précédente : le raccord ne se voit pas
            L = np.array([R[fin + i] * (1 - lisse(i / N)) + R[fin + i - N] * lisse(i / N) for i in range(N)], np.float32)
            if b == 'cape' and geste in ('courir', 'marcher'):
                L = coude_dessous(v, Ms[fin:fin + N], L, F)
            if b == 'jupe' and va:                                             # un genou qui monte ne traverse ni la jupe ni le tablier
                L = sur_la_jupe(L, F, cuisses(v, geste, N), .012, .12)
            if b == 'tablier' and j and geste != 'assis':
                L = sur_la_jupe(L, F, v.jeu[geste][j])
            if b == 'tablier' and j and geste == 'assis':
                L = sur_les_genoux(L, F, v.jeu[geste][j])
            v.jeu.setdefault(geste, {})[f] = L
            print(nom, geste, f, len(Ms), 'instants', round(time.time() - t0, 1), 's · raccord', round(float(np.abs(R[fin + N] - R[fin]).max()), 3), 'm · balancement', round(float(np.linalg.norm(L - L.mean(0), axis=2).max()), 3), 'm · écart au squelette', round(float(np.linalg.norm(R - A, axis=2).max()), 2), 'm', flush=True)
        np.savez(dossier(f'{nom}-{geste}.npz'), **v.jeu[geste])


# ------------------------------------------------------------------ rendre
VUES = VUES3


def ciel():
    """Un ciel blanc, un peu plus fort d'en haut : le jeu apporte lui-même le soleil, la lune et le feu."""
    import bpy
    w = bpy.data.worlds.new('ciel')
    bpy.context.scene.world = w
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    c, s, r = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB')
    L.new(c.outputs['Generated'], s.inputs[0])
    L.new(s.outputs[2], r.inputs[0])
    r.color_ramp.elements[0].color = (.78, .80, .82, 1)
    r.color_ramp.elements[1].color = (1.0, 1.05, 1.12, 1)
    e = r.color_ramp.elements.new(.25)
    e.color = (.90, .95, 1.0, 1)
    L.new(r.outputs[0], N['Background'].inputs[0])


def outil(v, geste):
    """Ce que la main tient."""
    import bpy
    from atelier import tube
    import corps_passeur as P
    if geste != 'frapper' or 'marteau' in v.__dict__:
        return
    a = set(bpy.data.objects)
    tube('manche', [(0, 0, .11), (0, 0, .02), (0, 0, -.12), (0, 0, -.27)], .0135, P.etoffe((.20, .115, .055), 'manche', .6, 300, .3), rayons=[1.12, 1, .92, 1.0])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, -.275))
    b = bpy.context.object
    b.dimensions = (.046, .125, .048)
    e = b.modifiers.new('b', 'BEVEL')
    e.width, e.segments = .007, 3
    b.data.materials.append(P.matiere((.11, .11, .115), 'fer', .42, 1., grain=(60, .4, .001)))
    v.marteau = bpy.data.objects.new('marteau', None)
    bpy.context.scene.collection.objects.link(v.marteau)
    for o in set(bpy.data.objects) - a - {v.marteau}:
        o.parent = v.marteau
    v.marteau.parent = v.racine


def tenir(v, geste):
    from mathutils import Matrix
    import isaure_corps as I
    if 'marteau' not in v.__dict__:
        return
    if geste != 'frapper':
        v.marteau.matrix_local = Matrix.Translation((0, 0, -90))
        return
    c = v.c
    h = I.poignee(c, 'R') - [0, 0, v.sol]
    lg = c.T['finger2-1.R'] - c.T['finger5-1.R']                               # le manche traverse la main, de l'auriculaire vers l'index
    z = -lg / np.linalg.norm(lg)
    y = c.L['wrist.R'] @ np.array([0, -1., 0])
    y = y - (y @ z) * z
    y /= np.linalg.norm(y)
    R = np.c_[np.cross(y, z), y, z]
    v.marteau.matrix_local = Matrix(np.r_[np.c_[R, h], [[0, 0, 0, 1]]].tolist())


def camera(CEL=CEL):
    import bpy
    k = bpy.data.cameras.new('c')
    k.type, k.sensor_fit, k.ortho_scale = 'ORTHO', 'VERTICAL', CEL[1] / PPM
    o = bpy.data.objects.new('c', k)
    a = math.radians(8.5)
    z = (CEL[1] / 2 - PIED) / PPM
    o.location = (0, -20 * math.cos(a), z + 20 * math.sin(a))
    o.rotation_euler = (math.radians(90) - a, 0, 0)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


ASSISE = {'assis': 12, 'tisonner': 12, 'lever': 14}


PRISE = (-.150, -.560, .665)


class Assise:
    """Isaure sur son tronc : le modèle, la cape et la couture de la planche de l'ouverture (isaure_vive.py), tournée vers le feu du village."""

    def __init__(s, ech, draper=False):
        import bpy
        import corps as C
        import isaure_corps as I
        import isaure_vive as IV
        bpy.ops.wm.read_factory_settings(use_empty=True)
        IV.CAPE = os.environ.get('ISAURE_CAPE', 'isaure-cape-i.npz')           # la coupe courte : elle ne traîne pas sur le tronc
        s.ra, base = IV.rampe, I.posture

        def posture(c, leve=0., salue=0., onde=0., pique=0., souffle=0.):
            p, _ = base(c, leve, salue, onde, pique, souffle)
            m = lambda a, b: a + (b - a) * leve
            p['thorax'] = rot(Z, m(3, 5)) @ rot(Y, m(2, 4 - 5 * salue)) @ rot(X, m(24, 11) - 2.0 * souffle + 3.2 * pique)
            p['tete'] = rot(Z, m(13, 2) + s.tour) @ rot(Y, m(2, 4) - 2 * onde * salue) @ rot(X, m(30, 3) + s.nez)
            p['main_vers.R'] = np.array(PRISE) + np.array([.018, -.040, -.026]) * pique + np.array([0, 0, .006]) * souffle + np.array([-.02, .02, -.01]) * leve
            p['coude.R'] = (-1, .45, -.10)                                    # l'avant-bras repose sur la cuisse, la main dépasse du genou
            bout = np.array([.235, -.985, .135]) + np.array([.035, -.045, -.030]) * pique + np.array([s.va, 0, 0]) + np.array([-.02, .02, .02]) * leve
            d = C.unit(bout - p['main_vers.R'])
            n = np.array([1., .25, .25])                                       # le dos de la main vers le ciel, le poignet droit
            n = C.unit(n - (n @ d) * d)
            p['paume.R'] = (np.cross(n, d), n)
            c.prise = -.014 * p['paume.R'][0] + .004 * p['paume.R'][1]
            c.poser(p)
            return p, bout
        I.posture = posture
        s.tour = s.nez = s.va = 0
        s.i = IV.Isaure()
        s.racine, s.sol = s.i.e, None
        s.racine.scale = [ech] * 3
        s.ech = ech
        # le tronc du village est dessiné derrière elle : ce qu'il cacherait de la cape ne se dessine pas
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.232, depth=2.6, location=(0, .06, .20), rotation=(0, math.radians(90), 0))
        o = bpy.context.object
        o.is_holdout, o.parent = True, s.racine
        s.cape = s.i.cape
        f = dossier('isaure-assise.npz')
        s.drap = dict(np.load(f)) if os.path.exists(f) and not draper else {}
        s.i.cape = None if s.drap or draper else s.cape

    def draper(s):
        """La cape tombe pour de vrai pendant chaque geste : sur le dos, sur le tronc, et sous le bras levé."""
        from isaure_vive import ailleurs
        from etoffe import tomber
        I_ = s.i
        o, V = s.cape, I_.capeV.astype(float)
        F = [list(p.vertices) for p in o.data.polygons]
        F = [f if len(f) == 4 else f + f[-1:] for f in F if len(f) in (3, 4)]
        W = I_.capeW.copy()
        bras = np.array([q.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal', 'clavicle', 'shoulder')) for q in I_.c.os])
        n, cou = int(o['cols']), int(o['cou'])
        r = np.repeat(np.arange(int(o['rangs'])), n)[:len(V)]
        W[:, I_.c.os.index('spine01')] += W[:, bras].sum(1)
        W[:, bras] = 0
        tenue = np.clip(1 - (r - cou - 1) / 4, 0, 1) ** 2
        z = V[r == cou][:, 2].mean()
        large = .02 + .75 * np.clip((r - cou - 1) / 10, 0, 1)
        a = np.linspace(0, TAU, 40, endpoint=False)
        TR = np.array([(x, .06 + .232 * math.sin(q), .20 + .232 * math.cos(q)) for q in a for x in np.linspace(-1.2, 1.2, 81)])
        TN = np.array([(0, math.sin(q), math.cos(q)) for q in a for x in range(81)])
        rg, choix = np.random.default_rng(1), {}

        def instant(geste, t):
            s.poser(geste, t)
            P_, N_ = [TR], [TN]
            for q, *_ in I_.lies:
                b = q['cle'].split('.')[0]
                if b in ('corps', 'tee', 'pantalon', 'gilet'):
                    m = len(q.data.vertices)
                    k = choix.setdefault(q.name, np.sort(rg.choice(m, min(m, 4000), False)))
                    A, B = np.zeros(m * 3, np.float32), np.zeros(m * 3, np.float32)
                    q.data.vertices.foreach_get('co', A)
                    q.data.vertices.foreach_get('normal', B)
                    P_.append(A.reshape(-1, 3)[k])
                    N_.append(B.reshape(-1, 3)[k])
            return np.concatenate(P_), np.concatenate(N_), suivre(V, W, ailleurs(I_.os(), I_.capeM))
        R0, S = None, {}
        for geste in ('assis', 'tisonner', 'lever'):
            t0, N = time.time(), int(round(DUREE[geste] * 24))
            boucle = geste != 'lever'
            T_ = ([0.] * 45 if R0 is None else []) + [i / N for i in range(N + 1)] + ([i / N for i in range(1, N + 1)] if boucle else [])
            L = [instant(geste, t) for t in T_]
            A = np.stack([q[2] for q in L])
            if R0 is None:
                A[0] = V + (A[0][r <= cou].mean(0) - V[r <= cou].mean(0))
            else:
                A[0] = R0
            R = tomber(V, F, A, tenue, (np.stack([q[0] for q in L]).astype(float), np.stack([q[1] for q in L]).astype(float)), 1 / 24, jeu=.014, large=large, pli=.10, air=1.8, sol=(s.sol or 0) + .006)
            R = R[-(N + 1):]
            if R0 is None:
                R0 = R[0].astype(float)
            w = np.clip(np.minimum(np.arange(N + 1), np.arange(N + 1)[::-1]) / 10, 0, 1)[:, None, None]
            w = w * w * (3 - 2 * w)
            S[geste] = (R * w + R0 * (1 - w)).astype(np.float32)               # les trois gestes partent de la même cape et y reviennent
            print('drap', geste, len(T_), 'instants', round(time.time() - t0, 1), 's · bouge de', round(float(np.linalg.norm(S[geste] - R0, axis=2).max()), 3), 'm · écart au raccord', round(float(np.abs(R[0] - R0).max()), 3), round(float(np.abs(R[-1] - R0).max()), 3), flush=True)
        np.savez(dossier('isaure-assise.npz'), **S)

    def poser(s, geste, t):
        a, r = TAU * t, s.ra
        g = dict(leve=0, oeil=0, salue=0, onde=0, pique=0, souffle=math.sin(a), ferme=math.exp(-((t - .62) / .05) ** 2))
        s.tour, s.nez, s.va = (6 * math.sin(a), 0, 0) if geste == 'assis' else (0, 0, 0)
        if geste == 'assis':                                                   # elle respire, relève un peu la tête, la pointe du bâton suit
            g['leve'], g['souffle'], s.nez, s.va = .22 - .22 * math.cos(a), math.sin(a - .4) + math.sin(.4), -3.5 * math.sin(a - .8) - 3.5 * math.sin(.8), .018 * math.sin(a)
        elif geste == 'tisonner':
            g['pique'], s.va, g['ferme'] = .5 - .5 * math.cos(2 * a), .045 * math.sin(a), 0
        else:
            g['leve'], g['oeil'] = r(t, 0, .22) - r(t, .80, 1), r(t, .0, .12) - r(t, .80, .92)
            g['salue'] = r(t, .03, .30) - r(t, .70, .97)
            g['onde'] = math.sin(TAU * (t - .28) / .15) * (r(t, .24, .34) - r(t, .64, .74))
            g['souffle'], g['ferme'] = 0, math.exp(-((t - .08) / .03) ** 2)
        s.i.poser(t, g)
        if geste in s.drap:                                                    # la cape tombée d'avance (draper), à la place de celle qui suit le squelette
            D = s.drap[geste]
            x = t * (len(D) - 1)
            i = min(int(x), len(D) - 2)
            o = s.i.cape or s.cape
            o.data.vertices.foreach_set('co', (D[i] * (1 - x + i) + D[i + 1] * (x - i)).astype(np.float32).ravel())
            o.data.update()
        if s.sol is None:
            s.sol = min(min(v.co[2] for v in o.data.vertices) for o, *_ in s.i.lies if o['cle'].startswith('chaussure'))
            s.racine.location[2] = -s.sol * s.ech


def coiffe(v):
    """Un cheveu n'a pas d'envers : le jeu croyait qu'il regardait le ciel, et le peignait en bleu. Il regarde maintenant où regarde la tête sous lui."""
    import bpy
    vl = bpy.context.view_layer
    for n, t in (('coiffe', 'COLOR'), ('cheveu', 'VALUE')):
        if n not in vl.aovs:
            a = vl.aovs.add()
            a.name, a.type = n, t
    C = [o for o in bpy.data.objects if o.type == 'CURVES' and o.data.materials]
    P = lambda o: np.array([q.position[:] for q in o.data.points])
    tete = P(max(C, key=lambda o: (o.name.startswith('cheveux'), len(o.data.points)))) if C else None
    for m in {m for o in C for m in o.data.materials}:
        if m.node_tree.nodes.get('coiffe'):
            continue
        N, L = m.node_tree.nodes, m.node_tree.links
        c, d, z, u, t, u2 = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeVectorTransform'), N.new('ShaderNodeVectorMath')
        o, h = N.new('ShaderNodeOutputAOV'), N.new('ShaderNodeOutputAOV')
        o.name = 'coiffe'
        o.aov_name, h.aov_name = 'coiffe', 'cheveu'
        d.operation, z.operation, u.operation, u2.operation = 'SUBTRACT', 'MAXIMUM', 'NORMALIZE', 'NORMALIZE'
        haut = np.percentile(tete[:, 2], 99)
        k = tete[tete[:, 2] > haut - .13]
        d.inputs[1].default_value = ((k[:, 0].min() + k[:, 0].max()) / 2, (k[:, 1].min() + k[:, 1].max()) / 2, haut - .12)
        z.inputs[1].default_value = (-9, -9, 0)                                # plus bas que les tempes, il regarde droit devant lui, jamais le sol
        t.vector_type, t.convert_from, t.convert_to = 'VECTOR', 'OBJECT', 'WORLD'
        L.new(c.outputs['Object'], d.inputs[0])
        L.new(d.outputs[0], z.inputs[0])
        L.new(z.outputs[0], t.inputs[0])
        L.new(t.outputs[0], u2.inputs[0])
        L.new(u2.outputs[0], o.inputs['Color'])
        h.inputs['Value'].default_value = 1
        N.remove(u)


def traits(v, dose=1.12):
    """Un visage de trente pixels : les sourcils, les cils et la bouche s'y perdent. On les appuie, comme un maquillage de scène, pour ces petites images seulement."""
    import bpy
    o = v.O['corps']
    V = v.liens['corps'][0]
    yeux = sorted((v.liens[k][0].mean(0) for k in v.liens if k.split('.')[0] == 'oeil'), key=lambda q: -q[0])
    if len(yeux) != 2:
        return
    g_, d_ = yeux
    ze, yf = (g_[2] + d_[2]) / 2, min(g_[1], d_[1])
    ec = np.linalg.norm(g_ - d_) / .062
    m = (np.abs(V[:, 0]) < .004) & (V[:, 1] < yf + .02)
    P = V[m][:, 1:]
    zz = np.arange(ze - .055 * ec, ze - .085 * ec, -.0015)                     # la bouche : le creux entre les deux lèvres, sous le nez
    prof = np.array([np.interp(z, *P[np.argsort(P[:, 1])].T[::-1]) for z in zz])
    lisse_ = prof - np.linspace(prof[0], prof[-1], len(prof))
    zb = zz[np.argmax(lisse_)]
    if v.nom == 'odile':                                                       # sa frange s'arrête aux sourcils : on lui voit les yeux
        for h in v.tetes:
            r = h.data.attributes.get('radius')
            if not h.name.startswith('cheveux') or r is None:
                continue
            q, k = np.zeros(len(h.data.points) * 3, np.float32), np.zeros(len(h.data.points), np.float32)
            h.data.points.foreach_get('position', q)
            r.data.foreach_get('value', k)
            q = q.reshape(-1, 3)
            k[(np.abs(q[:, 0]) < .047 * ec) & (q[:, 1] < yf + .045) & (q[:, 2] < ze + .026 * ec + .25 * np.abs(q[:, 0]) * np.sin(q[:, 0] * 900))] = 0
            r.data.foreach_set('value', k)
    face = np.clip((yf + .035 - V[:, 1]) / .02, 0, 1)
    t = np.zeros(len(V))
    for e, sg in ((g_, 1), (d_, -1)):
        x, z = (V[:, 0] - e[0]) * sg / ec, (V[:, 2] - e[2]) / ec
        arc = z - .0205 + .9 * np.clip(np.abs(x - .003), 0, 1) ** 2 * 10
        t = np.maximum(t, (.62 if v.nom not in ('isaure', 'lison', 'odile') else .40) * np.exp(-(np.abs((x - .001) / .021) ** 4 + (arc / .0050) ** 2)))                        # le sourcil
        t = np.maximum(t, .70 * np.exp(-(np.abs(x / .0165) ** 4 + ((z - .0065 + 9 * x * x) / .0035) ** 2)))             # la paupière du haut et ses cils
        t = np.maximum(t, .26 * np.exp(-((x / .020) ** 4 + ((z + .008) / .005) ** 2)))                                # l'ombre sous l'œil
    x, z = V[:, 0] / ec, (V[:, 2] - zb) / ec
    t = np.maximum(t, .30 * np.exp(-(np.abs(x / .021) ** 4 + ((z - 6 * x * x) / .0028) ** 2)))                          # la fente de la bouche
    t = np.maximum(t, .05 * np.exp(-((x / .018) ** 4 + ((z + .0075) / .006) ** 2)))
    t = np.maximum(t, .26 * np.exp(-(((np.abs(x) - .008) / .005) ** 2 + ((V[:, 2] - ze + .046 * ec) / .005) ** 2)))    # les narines
    t = (t * face * dose).astype(np.float32)
    np.save(dossier(f'traits-{v.nom}.npy'), t)
    maquiller(o, t, [v.O[k] for k in v.O if k.split('.')[0] == 'oeil'], dose)


def maquiller(o, t, yeux, dose=1.12):
    a = o.data.attributes.get('traits') or o.data.attributes.new('traits', 'FLOAT', 'POINT')
    a.data.foreach_set('value', t)
    for m in {q.material for q in o.material_slots if q.material}:
        N, L = m.node_tree.nodes, m.node_tree.links
        if N.get('traits'):
            continue
        b = N['Principled BSDF']
        at, x = N.new('ShaderNodeAttribute'), N.new('ShaderNodeMix')
        at.name = 'traits'
        at.attribute_name, x.data_type = 'traits', 'RGBA'
        avant = b.inputs['Base Color'].links[0].from_socket
        L.new(at.outputs['Fac'], x.inputs[0])
        L.new(avant, x.inputs[6])
        x.inputs[7].default_value = (.030, .014, .010, 1)
        L.new(x.outputs[2], b.inputs['Base Color'])
    for m in {q.material for k in yeux for q in k.material_slots if q.material}:         # l'œil : l'iris sombre l'emporte sur le blanc
        N, L = m.node_tree.nodes, m.node_tree.links
        b = N['Principled BSDF']
        if N.get('traits') or not b.inputs['Base Color'].links:
            continue
        x = N.new('ShaderNodeVectorMath')
        x.name, x.operation = 'traits', 'SCALE'
        L.new(b.inputs['Base Color'].links[0].from_socket, x.inputs[0])
        x.inputs[3].default_value = 1 - .50 * dose
        L.new(x.outputs[0], b.inputs['Base Color'])


def rendre(nom, spp=40, gestes=(), essai=False, loupe=1, images=(), maquille=None):
    import bpy
    from communs import reglages_rendu
    CEL = LARGE.get(nom, globals()['CEL'])
    D = dossier(f'p-{nom}' if loupe == 1 else f'loupe-{nom}')
    os.makedirs(D, exist_ok=True)
    v = Vivant(nom)
    ech = v.c.ech
    v.racine = bpy.data.objects.new('racine', None)
    for o in v.O.values():                                                     # déjà assez de points pour 128 par mètre
        for m in o.modifiers:
            if m.type == 'SUBSURF' and loupe == 1 and len(o.data.vertices) > 7000 and not o.get('flotte'):
                m.show_render = m.show_viewport = False
    v.racine.scale = [v.c.ech] * 3
    bpy.context.scene.collection.objects.link(v.racine)
    for o in list(v.O.values()) + v.tetes:
        o.parent = v.racine
    if maquille if maquille is not None else loupe == 1:
        traits(v)
    def plateau():
        ciel()
        camera(CEL)
        sc = reglages_rendu(CEL[0] * loupe, CEL[1] * loupe, spp, transparent=True, rebonds=2)
        sc.render.use_persistent_data = True
        im = sc.render.image_settings
        im.media_type = 'MULTI_LAYER_IMAGE'
        im.file_format, im.color_depth = 'OPEN_EXR_MULTILAYER', '16'
        bpy.context.view_layer.use_pass_normal = True
        coiffe(v)
        return sc
    sc = plateau()
    t0, k = time.time(), 0
    for geste, vues, n in PLAN[nom]:
        if (gestes and geste not in gestes) or geste not in GESTES or (nom == 'isaure' and geste == 'assis'):
            continue
        outil(v, geste)
        for i in range(n):
            if (essai and i % max(1, n // 4)) or (images and i not in images):
                continue
            v.poser(geste, i / n)
            tenir(v, geste)
            for a in vues if not images else VUES:
                v.racine.rotation_euler = (0, 0, math.radians(a))
                sc.render.filepath = os.path.join(D, f'{geste}-{a}-{i:02}.exr')
                bpy.ops.render.render(write_still=True)
                k += 1
        print(nom, geste, k, 'images', round(time.time() - t0, 1), 's', flush=True)
    if nom == 'isaure' and (not gestes or set(gestes) & set(ASSISE)):
        v = Assise(ech)
        if loupe == 1:                                                         # le même corps, point pour point : les traits calculés debout
            q = Vivant('isaure')
            traits(q)
            v = Assise(ech)
            maquiller(bpy.data.objects['corps'], np.load(dossier('traits-isaure.npy')), [o for o in bpy.data.objects if o.name.split('.')[0] == 'oeil'])
        sc = plateau()
        for geste, n in ASSISE.items():
            if gestes and geste not in gestes:
                continue
            for i in range(n):
                if (essai and i % max(1, n // 4)) or (images and i not in images):
                    continue
                v.poser(geste, i / (n - 1 if geste == 'lever' else n))
                for a in (45,):
                    v.racine.rotation_euler = (0, 0, math.radians(a))
                    sc.render.filepath = os.path.join(D, f'{geste}-{a}-{i:02}.exr')
                    bpy.ops.render.render(write_still=True)
            print(nom, geste, round(time.time() - t0, 1), 's', flush=True)
    json.dump(dict(ppm=PPM, cel=CEL, pied=PIED), open(D + '.json', 'w'))


# ------------------------------------------------------------------ juger, puis ranger
def lire(p):
    import OpenEXR
    C = {}
    for part in OpenEXR.File(p, separate_channels=True).parts:
        for n, c in part.channels.items():
            C[n] = np.asarray(c.pixels, np.float32)
    g = lambda k, q: np.stack([next(x for n, x in C.items() if n.endswith(f'{k}.{e}')) for e in q], 2)
    N = g('Normal', 'XYZ')
    if any('coiffe' in n for n in C):
        h = next(x for n, x in C.items() if 'cheveu' in n)
        N = N * (1 - h[..., None]) + g('coiffe', 'RGB')
        A = g('Combined', 'RGBA')
        if 'isaure' in p:                                                      # le ciel blanc du rendu grisait ses cheveux : ils sont châtains
            A[..., :3] *= 1 - h[..., None] * (1 - np.array([.62, .46, .36]))
        return A, N
    return g('Combined', 'RGBA'), N


def planche(nom, cote=1, filtre='', d='p', n=10):
    import glob
    from PIL import Image
    F = [f for f in sorted(glob.glob(dossier(f'{d}-{nom}', '*.exr'))) if filtre in os.path.basename(f)]
    CEL = LARGE.get(nom, globals()['CEL'])
    w, h, n = int(CEL[0] * cote), int(CEL[1] * cote), int(n)
    s = Image.new('RGB', (w * n, h * -(-len(F) // n)), (96, 112, 104))
    for i, f in enumerate(F):
        A, N = lire(f)
        a = A[..., 3:]
        c = np.clip(A[..., :3] / np.maximum(a, 1e-3), 0, 1) ** (1 / 2.2)
        q = Image.fromarray((np.dstack([c, a]).clip(0, 1) * 255).astype(np.uint8), 'RGBA').resize((w, h), 1)
        s.paste(q, (i % n * w, i // n * h), q)
    s.save(dossier(f'planche-{nom}.png'))
    print(dossier(f'planche-{nom}.png'), s.size, len(F))


def deborder(x, a):
    from scipy import ndimage
    i = ndimage.distance_transform_edt(a < .04, return_distances=False, return_indices=True)
    return np.where((a < .04)[..., None], x[i[0], i[1]], x)


RELIEF = dict(isaure=116528, joueur=237080, joren=79934, tomaz=87662, odile=66572, lison=75966, sacha=65420)

COULEUR = dict(isaure=340962, joueur=706058, joren=291492, tomaz=312486, odile=232638, lison=248352, sacha=233632)      # les planches remplacées, en octets


def ranger(nom, qualite=86):
    """Le même rangement que etalonner.py : une planche par étagères, le relief à demi-taille, et où trouver chaque image."""
    import glob
    from PIL import Image
    from scipy.ndimage import gaussian_filter
    D = dossier(f'p-{nom}')
    IMG = os.path.normpath(os.path.join(ICI, '..', 'images', 'gens'))
    os.makedirs(IMG, exist_ok=True)
    L = []
    for f in sorted(glob.glob(os.path.join(D, '*.exr'))):
        A, N = lire(f)
        a = A[..., 3]
        y, x = np.where(a > .02)
        x0, x1, y0, y1 = max(0, x.min() - 2), min(a.shape[1], x.max() + 3), max(0, y.min() - 2), min(a.shape[0], y.max() + 3)
        x1 += (x1 - x0) % 2
        y1 += (y1 - y0) % 2
        c, n = deborder(A[..., :3] / np.maximum(a, 1e-3)[..., None], a), deborder(N, a)
        a = gaussian_filter(a, .65)                                            # agrandi par le téléphone, un bord d'un seul pixel fait des marches
        pad = lambda q: np.pad(q, [(0, max(0, y1 - q.shape[0])), (0, max(0, x1 - q.shape[1]))] + [(0, 0)] * (q.ndim - 2), mode='edge')[y0:y1, x0:x1]
        L.append((os.path.basename(f)[:-4], x0, y0, pad(c), pad(n), pad(a)))
    W, X_, Y_, etage, R = 2048, 0, 0, 0, {}
    for i in sorted(range(len(L)), key=lambda i: -L[i][3].shape[0]):
        h, w = L[i][3].shape[:2]
        if X_ + w + 2 > W:
            X_, Y_, etage = 0, Y_ + etage + 2, 0
        R[i] = (X_, Y_)
        X_ += w + 2
        etage = max(etage, h)
    H = (Y_ + etage + 3) // 4 * 4
    assert H <= 4096, H
    C, N_, A_ = np.zeros((H, W, 3), np.float32), np.full((H, W, 3), .5, np.float32), np.zeros((H, W), np.float32)
    T = {}
    for i, (n, x0, y0, c, nn, a) in enumerate(L):
        x, y = R[i]
        h, w = c.shape[:2]
        C[y:y + h, x:x + w], N_[y:y + h, x:x + w], A_[y:y + h, x:x + w] = np.clip(c, 0, 1) ** (1 / 2.2), nn * .5 + .5, a
        cy, vue, _ = n.rsplit('-', 2)
        T.setdefault(cy, {}).setdefault(vue, []).append([x, y, w, h, int(x0), int(y0)])
    f = os.path.join(IMG, nom)
    im = Image.fromarray((np.dstack([np.clip(C, 0, 1), np.clip(A_, 0, 1)]) * 255 + .5).astype(np.uint8), 'RGBA')
    for q in range(int(qualite), 50, -2):                                      # la couleur suit la même règle de poids que le relief
        im.save(f + '.webp', quality=q, method=6, alpha_quality=80)
        if os.path.getsize(f + '.webp') <= COULEUR.get(nom, 1e9) * 1.10:
            break
    print('couleur, qualité', q)
    rel = Image.fromarray((np.clip(N_, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2), 4)
    for q in range(80, 50, -3):                                                # le relief ne pèse jamais plus d'un dixième de plus que celui qu'il remplace
        rel.save(f + '-relief.webp', quality=q, method=6)
        if os.path.getsize(f + '-relief.webp') <= RELIEF.get(nom, 1e9) * 1.10:
            break
    json.dump(dict(ppm=PPM, cel=list(LARGE.get(nom, CEL)), pied=PIED, taille=[W, H], cycles=T), open(f + '.json', 'w'), separators=(',', ':'))
    print('rangé', nom, len(L), (W, H), os.path.getsize(f + '.webp'), os.path.getsize(f + '-relief.webp'), flush=True)


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser()
    a.add_argument('quoi')
    a.add_argument('nom')
    a.add_argument('reste', nargs='*')
    a.add_argument('--spp', type=int, default=40)
    a.add_argument('--gestes', nargs='*', default=[])
    a.add_argument('--essai', action='store_true')
    a.add_argument('--loupe', type=int, default=1)
    a.add_argument('--images', type=int, nargs='*', default=[])
    o = a.parse_args()
    t = time.time()
    if o.quoi == 'rendre':
        rendre(o.nom, o.spp, o.gestes, o.essai, o.loupe, o.images)
    else:
        dict(coudre=coudre, bouger=bouger, planche=lambda n, k=1, *q: planche(n, float(k), *q), ranger=ranger)[o.quoi](o.nom, *o.reste)
    print(o.quoi, o.nom, round(time.time() - t, 1), 's', flush=True)
