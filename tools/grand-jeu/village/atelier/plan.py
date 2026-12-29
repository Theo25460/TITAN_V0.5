"""Le plan du village, vu de haut : la caméra regarde vers le lac (z positif), donc la droite de l'écran est du côté des x négatifs.
Repère du jeu : x, y en haut, z vers le lac. Le feu est à l'origine de la place."""
import math, os, sys
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); CH1 = os.path.join(ICI, '..', '..', 'chapitre-1', 'atelier'); sys.path[:0] = [ICI, CH1]
from outils import fbm2, rampe                                                   # les outils du chapitre 1, lus sans y toucher
from lieu import dist_ligne

EAU = -1.45
X0, X1, Z0, Z1 = -62., 62., -58., 62.                                            # le sol modelé
CARTE = (-40., 40., -44., 44.)                                                   # la carte des matières du sol
SENTIERS = [([(3.0, -56), (3.4, -40), (2.2, -30), (3.0, -22), (1.8, -14), (.6, -7), (0, 0)], .95), ([(0, 0), (-1.0, 7), (-3.0, 14), (-2.4, 22), (-2.6, 31), (-2.6, 35)], .85), ([(0, 0), (3.2, 2.6), (6.4, 4.0)], .7),
            ([(-1, 3), (-4.6, 4.4), (-7.6, 4.8)], .75), ([(-2.8, 15), (2.6, 17.0), (6.4, 18.6), (8.6, 20.4)], .6), ([(1.4, -9), (5.6, -8.6), (9.0, -7.0)], .6), ([(1.6, -11), (-4, -10.4), (-8.4, -8.8)], .6)]
# l'usure devant les bâtiments : (une ligne, sa demi-largeur, sa force)
USURE = [([(7.8, -24.4), (10.4, -23.7)], 1.3, .62), ([(8.0, -24.7), (5.2, -24.6), (2.8, -22.8)], .75, .5), ([(5.4, 11.2), (9.6, 11.0)], 1.0, .55), ([(5.4, 11.1), (3.0, 11.6), (-1.8, 10.6)], .65, .42),
         ([(-16.6, 22.5), (-13.2, 21.5)], .95, .5), ([(-13.7, 21.3), (-14.0, 18.2), (-10.0, 15.4), (-3.0, 14.4)], .65, .42), ([(-6.4, -14.5), (-3.4, -14.6)], .7, .45), ([(-3.4, -14.5), (-.4, -13.4), (1.6, -12.6)], .5, .4), ([(6.3, -32.0)], 1.0, .5), ([(-.2, -32.5)], .9, .5),
         ([(-12.8, -.8)], .95, .5), ([(-12.4, -1.0), (-9.6, -2.9), (-4.6, -1.6)], .6, .42), ([(-17.7, 1.2), (-14.6, -.6)], .55, .4), ([(4.9, 26.9)], .85, .5), ([(4.7, 26.6), (3.4, 22.6), (-.2, 20.0)], .5, .4)]
PLACE = 5.6                                                                      # rayon de la place
SITES = dict(puits=(6.6, 5.4, 0.), auberge=(-10.0, 9.6, .0), tour=(9.4, 23.4, .22), maison=(11.8, -5.6, -.12), abri=(-10.8, -8.8, .16), arche=(-13.5, 23.5, .5), grange=(8.2, -19.5, .1))


def rive(x):
    x = np.asarray(x, float); return 33.0 + .0135 * x * x + 1.5 * np.sin(x * .16 + .9) + .7 * np.sin(x * .43 + 2)


def hauteur(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); r = rive(x); d = z - r                # d > 0 : dans le lac
    terre = EAU + .16 * rampe(-d, -1, 1.2) + (1.3 + .020 * np.maximum(-d - 6, 0)) * rampe(-d, .2, 9.5)
    lit = EAU - .20 * np.maximum(d, 0) - .012 * np.maximum(d, 0) ** 1.7
    y = np.where(d < 0, terre, np.maximum(lit, -7.5))
    b = fbm2(x / 14, z / 14, 3, 5); s = np.maximum(np.abs(x + 1.0 + 2.2 * np.sin(z * .07)) - 21.5 - 3 * b, 0)                    # les pentes qui ferment la vallée
    y = y + .10 * s ** 1.42 * rampe(-d, -8, 7) + .070 * np.maximum(-z - 30, 0) ** 1.35
    y = y + .55 * b * rampe(np.hypot(x, z), 8, 20) * rampe(-d, 0, 7) + .06 * fbm2(x / 1.7, z / 1.7, 3, 9) * rampe(-d, -1, 2)
    y = y + 1.0 * (1 - rampe(np.hypot(x - 9.4, z - 23.4), 2.6, 8.5))                         # la butte de la tour
    for n, (a, c, t) in SITES.items():                                                        # les maisons sont posées à plat
        l = dict(puits=2.0, auberge=5.2, tour=3.0, maison=4.2, abri=3.8, arche=2.2, grange=3.6)[n]; q = 1 - rampe(np.hypot(x - a, z - c), l, l * 1.7); y = y * (1 - q) + q * base(n)
    q = 1 - rampe(np.hypot(x, z), PLACE * .7, PLACE * 1.8); y = y * (1 - q) + q * .28
    for L, l in SENTIERS: y = y - .06 * (1 - rampe(dist_ligne(x, z, L), l * .5, l * 1.8)) * rampe(-d, 0, 2)
    return y


BASES = dict(puits=.28, auberge=.10, tour=1.05, maison=.62, abri=.70, arche=.05, grange=.95)
def base(n): return BASES[n]


def champ(x, z):
    """Les couches du sol : chemin, terre et galets, feuilles mortes, usure (là où l'herbe haute ne pousse pas)."""
    n, n2 = fbm2(x / 1.5, z / 1.5, 3, 21), fbm2(x / 4.2, z / 4.2, 3, 23); c = np.zeros(np.shape(x))
    for L, l in SENTIERS: c = np.maximum(c, 1 - rampe(dist_ligne(x, z, L) + n * .55, l * .55, l * 1.45))
    c = np.maximum(c, 1 - rampe(np.hypot(x, z) + n * 1.2, PLACE * .62, PLACE * .98)); d = z - rive(x)
    t = rampe(d + n * 1.3, -2.6, -.9); t = np.maximum(t, .85 * (1 - rampe(np.hypot(x, z), .7, 1.5)))
    for k, (a, b, _) in SITES.items():
        l = dict(puits=1.9, auberge=4.4, tour=2.7, maison=3.4, abri=3.1, arche=1.6, grange=2.9)[k]; t = np.maximum(t, (.62 + n2 * .7).clip(0, .9) * (1 - rampe(np.hypot(x - a, z - b) + n * .9, l * .75, l * 1.15)))
    u = np.maximum(c, t); c = c * (1 - t * .7); return c, t, u.clip(0, 1)


def dans_un_site(x, z, marge=0.):
    return any(math.hypot(x - a, z - b) < dict(puits=1.7, auberge=5.6, tour=3.0, maison=4.4, abri=3.9, arche=2.4, grange=3.6)[k] + marge for k, (a, b, _) in SITES.items())
