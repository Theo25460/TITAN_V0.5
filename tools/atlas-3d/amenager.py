#!/usr/bin/env python3
"""Les six décors que la personne place dans son hameau (F24), aux quatre endroits de js/core/hameau.js.

Ils sont calculés dans la scène, à la bonne lumière et avec leur ombre : hameau.py en pose un du même genre aux quatre endroits (« --decor banc »), et
calques.py découpe ce qui a changé par rapport au village vide."""
import json
import math
import subprocess
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

from decors import *

DECORS = ('banc', 'cairn', 'fleurs', 'lanterne', 'charrette', 'ruche')
# La rotation de chaque endroit : le décor regarde la place, jamais tout à fait de face.
SENS = {'source': -24, 'seuil': 18, 'chemin': 16, 'rive': -34}


def places():
    """Les endroits, en pour cent de l'image : la même liste que l'écran."""
    r = Path(__file__).resolve().parents[2]
    return json.loads(subprocess.check_output(['node', '-p', f"JSON.stringify(require('{r}/js/core/hameau.js').PLACES)"], text=True))


def au_sol(x, y, hauteur):
    """Le point du sol que l'on voit à x %, y % de l'image."""
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    X, Y = np.meshgrid(np.linspace(-14, 14, 225), np.linspace(4, 40, 289))
    Z = hauteur(X, Y)
    vu = [world_to_camera_view(sc, sc.camera, Vector(p)) for p in zip(X.ravel(), Y.ravel(), Z.ravel())]
    k = int(np.argmin([math.hypot(v.x * 100 - x, (1 - v.y) * 100 - y) for v in vu]))
    return float(X.ravel()[k]), float(Y.ravel()[k])


def banc(M):
    """Un tronc fendu posé sur deux pierres : le banc que l'on fait soi-même."""
    n, V = 14, []
    for i, x in enumerate(np.linspace(-.82, .82, n)):
        r = .205 + .012 * math.sin(i * 1.9)
        V.append([(x, r * math.cos(a) * 1.05, .44 + min(0, r * math.sin(a)) * .62) for a in np.linspace(math.pi, 2 * math.pi, 12)] + [(x, r * q, .445 + .006 * math.sin(i * 2.3 + q * 4)) for q in (.95, .3, -.3, -.95)])
    grid('banc', np.array(V), M['bc'], close=True)
    for s in (-1, 1):
        boite((s * .822, 0, .385), (.012, .37, .115), M['paille-neuve'], biseau=.03)
        roche((s * .52, .01, .15), (.34, .40, .40), M['tete'], 41 + s, 4, .10)
    roche((1.05, .12, .05), (.24, .20, .15), M['tete'], 47, 3, .12)


def cairn(M):
    r, z = np.random.default_rng(12), 0
    for k, t in enumerate((.66, .56, .47, .38, .29, .20, .13)):
        e = t * r.uniform(.36, .46)
        roche((r.normal(0, .025), r.normal(0, .025), z + e / 2), (t, t * r.uniform(.82, .96), e), M['tete' if k % 3 else 'pave'], 300 + k, 4, .09)
        z += e * .86
    for k in range(5):
        a = k * 1.35
        roche((.46 * math.cos(a), .42 * math.sin(a), .05), (.20, .16, .13), M['tete'], 320 + k, 3, .12)


def fleurs(M):
    """Une vieille auge de pierre, pleine de fleurs du pré."""
    for q, p, t in ((0, (0, -.21, .20), (1.15, .09, .38)), (1, (0, .21, .20), (1.15, .09, .38)), (2, (-.53, 0, .20), (.10, .42, .38)), (3, (.53, 0, .20), (.10, .42, .38))):
        boite(p, t, M['pave'], biseau=.025)
    boite((0, 0, .17), (1.0, .36, .28), M['terre'], biseau=.03)
    r = np.random.default_rng(9)
    couleurs = [(m, mat(m, c, .7, var=.14)) for m, c in (('auge-rouge', (.52, .055, .040)), ('auge-blanc', (.62, .60, .54)), ('auge-bleu', (.115, .165, .46)), ('auge-jaune', (.60, .37, .045)))]
    V, F = [], []
    for k in range(210):
        x, y, z, a = r.uniform(-.52, .52), r.uniform(-.17, .17), r.uniform(.05, .27), r.uniform(0, 6.28)
        px, py, l = x + r.normal(0, .06), y * 1.5 + r.normal(0, .05), r.uniform(.022, .045)
        b, u = len(V), (math.cos(a) * l, math.sin(a) * l)
        V += [(x - u[0] * .3, y - u[1] * .3, .30), (x + u[0] * .3, y + u[1] * .3, .30), (px + u[0], py + u[1], .30 + z * .7), (px, py, .32 + z), (px - u[0], py - u[1], .30 + z * .7)]
        F.append((b, b + 1, b + 2, b + 3, b + 4))
    mesh('auge-feuilles', V, F, M['feuille'], smooth=False)
    for i, (nom, m) in enumerate(couleurs):
        V, F = [], []
        for k in range(26):
            c = np.array([r.uniform(-.54, .54), r.uniform(-.24, .20), .30 + r.uniform(.14, .32)])
            q, b, inc = r.uniform(.030, .048), len(V), r.normal(0, .5, 2)
            V += [tuple(c + [q * math.cos(a), q * math.sin(a), q * (inc[0] * math.cos(a) + inc[1] * math.sin(a)) + q * .4 * (j % 2)]) for j, a in enumerate(np.linspace(0, 6.283, 10, endpoint=False))]
            F.append(tuple(range(b, b + 10)))
        mesh(nom, V, F, m, smooth=False)


def lanterne(M, nuit=False):
    """Un poteau de bois, une potence et une lanterne de fer."""
    boite((0, 0, .98), (.115, .115, 2.0), M['bg'], (1.4, -1.1, 8), .02)
    boite((.24, 0, 1.86), (.62, .07, .08), M['bg'], (0, -2, 0), .015)
    tube('jambe', [(.03, 0, 1.52), (.16, 0, 1.70), (.32, 0, 1.83)], .026, M['bg'])
    for a in range(4):
        roche((.15 * math.cos(a * 1.6 + .4), .15 * math.sin(a * 1.6 + .4), .06), (.20, .17, .16), M['tete'], 500 + a, 3, .11)
    x = .47
    tube('crochet', [(x, 0, 1.83), (x, .012, 1.78), (x, 0, 1.73)], .008, M['no'])
    boite((x, 0, 1.44), (.20, .20, .028), M['no'], biseau=.004)
    boite((x, 0, 1.70), (.20, .20, .030), M['no'], biseau=.010)
    boite((x, 0, 1.725), (.11, .11, .030), M['no'], biseau=.010)
    for a in (-1, 1):
        for b in (-1, 1):
            boite((x + a * .085, b * .085, 1.57), (.016, .016, .24), M['no'], biseau=0)
    verre = mat('verre-lanterne', (.9, .52, .20), .5, emit=((1, .50, .16), 7 if nuit else 2.6), var=.1)
    boite((x, 0, 1.56), (.115, .115, .19), verre, biseau=.03)
    lampe((x, -.16, 1.52), 34 if nuit else 9, (1, .55, .22), .06, 'lanterne')


def charrette(M):
    """Une petite charrette à bras, posée sur sa béquille, avec du foin."""
    def caisse():
        for i in range(5):
            boite((0, -.36 + i * .18, 0), (1.45, .168, .035), M['bg'], biseau=.006)
        for s in (-1, 1):
            for z in (.13, .29):
                boite((0, s * .47, z), (1.50, .030, .125), M['bg'], (s * -5, 0, 0), .008)
            for x in (-.62, 0, .62):
                boite((x, s * .495, .17), (.055, .045, .42), M['bo'], (s * -5, 0, 0), .008)
            tube('brancard', [(-.70, s * .40, -.05), (.75, s * .40, -.05), (1.35, s * .36, -.01), (1.85, s * .33, .03)], .032, M['bo'])
        for z in (.13, .29):
            boite((-.74, 0, z), (.030, .92, .125), M['bg'], biseau=.008)
        r = np.random.default_rng(3)
        V, F = [], []
        for k in range(2600):
            u, v = r.uniform(-.70, .70), r.uniform(-.44, .44)
            z = .10 + .52 * math.sqrt(max(0, 1 - (u / .80) ** 2)) * math.sqrt(max(0, 1 - (v / .56) ** 2)) * r.uniform(.75, 1.05)
            a, l, d = r.uniform(0, 6.283), r.uniform(.07, .16), r.normal(0, .035)
            b = len(V)
            V += [(u - l * math.cos(a), v - l * math.sin(a), z - d), (u + l * math.cos(a), v + l * math.sin(a), z + d), (u + l * math.cos(a) + .006, v + l * math.sin(a) + .006, z + d + .010), (u - l * math.cos(a) + .006, v - l * math.sin(a) + .006, z - d + .010)]
            F.append((b, b + 1, b + 2, b + 3))
        mesh('foin', V, F, M['paille-neuve'], smooth=False)
    groupe(caisse, loc=(0, 0, .56))
    R = .42
    for s in (-1, 1):
        y = s * .60
        cercle = [(R * math.cos(a), y, R + R * math.sin(a)) for a in np.linspace(0, 6.283, 28, endpoint=False)]
        tube('jante', cercle, .036, M['bo'], True)
        tube('fer', [(x * 1.075, yy, (z - R) * 1.075 + R) for x, yy, z in cercle], .010, M['no'], True)
        for k in range(8):
            a = k * math.pi / 4 + .2
            tube('rayon', [(0, y, R), (.5 * R * math.cos(a), y, R + .5 * R * math.sin(a)), (R * math.cos(a), y, R + R * math.sin(a))], .017, M['bg'])
        boite((0, y, R), (.13, .15, .13), M['bo'], (0, 20, 0), .04)
    boite((0, 0, R), (.07, 1.2, .07), M['bo'], biseau=.01)
    boite((1.05, 0, .26), (.05, .05, .52), M['bo'], (0, 6, 0), .01)       # la béquille
    boite((1.05, 0, .52), (.05, .74, .05), M['bo'], biseau=.01)


def ruche_paille(M):
    boite((0, 0, .34), (.70, .58, .06), M['bg'], biseau=.01)
    for a in (-.26, .26):
        for b in (-.20, .20):
            boite((a, b, .16), (.07, .07, .36), M['bg'], biseau=.008)
    P = []
    for k in range(72):
        t = k / 71
        R = .285 * math.sqrt(max(0, 1 - (t * .985) ** 2.7)) + .013 * math.sin(t * 66)
        P.append([(R * math.cos(a), R * math.sin(a), .37 + .52 * t) for a in np.linspace(0, 6.283, 26, endpoint=False)])
    grid('ruche', np.array(P), M['paille-neuve'], close=True)
    boite((0, -.282, .42), (.12, .05, .055), M['no'], biseau=0)
    roche((0, .02, .92), (.26, .24, .09), M['pave'], 77, 3, .08)


FAIRE = {'banc': banc, 'cairn': cairn, 'fleurs': fleurs, 'lanterne': lanterne, 'charrette': charrette, 'ruche': ruche_paille}


def amenager(M, decor, h, hauteur, nuit=False):
    """Pose ce décor aux quatre endroits. À appeler une fois la caméra en place."""
    for p in places():
        x, y = au_sol(p['x'], p['y'], hauteur)
        groupe(FAIRE[decor], M, **({'nuit': nuit} if decor == 'lanterne' else {}), loc=(x, y, h(x, y) - .02), rot=SENS[p['id']])
