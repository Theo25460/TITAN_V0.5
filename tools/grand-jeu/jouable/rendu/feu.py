"""Le feu du jeu, image par image : le feu simulé des planches (tools/atlas-3d/grand-jeu/feu_vif.py), rangé sur une seule planche.

usage : feu.py   écrit ../images/feu.webp et ../images/feu.json
Une image ordinaire, couleur et opacité : elle se lit partout. Dans le jeu, la flamme éclaire plus qu'elle ne cache : sortie = couleur x opacité + fond x (1 - opacité x 0.6).
24 images par seconde, la 108e rejoint la première sans couture. feu-dans-le-jeu.patch montre comment la jouer à la place du feu dessiné par formule.
"""
import json
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(ICI, '..', '..', '..', 'atlas-3d', 'grand-jeu'), os.path.join(ICI, '..', '..', '..', 'atlas-3d')]
W, H, COL = 128, 196, 12


def main():
    from PIL import Image
    from feu_vif import Brasier, HAUT, LARG, N, NX, NY, couleur, fichier
    T = {g: np.load(fichier(g))['T'].astype(np.float32) / 65535 * 1.2 for g, *_ in Brasier.COUCHES}
    P = np.zeros((H * -(-N // COL), W * COL, 4), np.float32)
    bord = np.clip(np.minimum(np.arange(NX), np.arange(NX)[::-1]) / 16, 0, 1) * np.clip(np.arange(NY)[::-1] / 26, 0, 1)[:, None] ** 1.3
    yy, xx = np.mgrid[0:NY, 0:NX].astype(float)
    for i in range(N):
        C, A = np.zeros((NY, NX, 3)), np.zeros((NY, NX))
        for g, dx, dy, e, dec in Brasier.COUCHES[::-1]:                        # du fond vers l'avant
            c, a = couleur(gaussian_filter(T[g][(i + dec) % N], .7))
            a = a * bord
            x = (xx / NX - .5 - dx / LARG) / e + .5
            y = 1 - (1 - yy / NY - max(0, dy) * .10 / HAUT) / e
            q = [np.clip(y * NY, -1, NY), np.clip(x * NX, -1, NX)]
            a = map_coordinates(a, q, order=1, cval=0)
            c = np.stack([map_coordinates(c[..., k], q, order=1, cval=0) for k in range(3)], -1)
            C, A = c * a[..., None] + C * (1 - a[..., None]), a + A * (1 - a)
        pied = np.clip((1 - yy / NY - .02) / .24, 0, 1)[..., None]                # au ras des bûches, le gaz est clair : on voit le bois et la braise au travers
        C, A = C * (.40 + .60 * pied) * np.array([1.15, .70, .34]), A * (.45 + .55 * pied[..., 0])
        z = np.stack([np.asarray(Image.fromarray(u.astype(np.float32)).resize((W, H), 1)) for u in (*C.transpose(2, 0, 1), A)], -1)
        r, k = divmod(i, COL)
        P[r * H:r * H + H, k * W:k * W + W] = z
    P[..., :3] = np.clip(1 - np.exp(-1.25 * np.maximum(P[..., :3], 0) / np.maximum(P[..., 3:], .02)), 0, 1) ** (1 / 2.2)
    P[..., 3] = np.clip(P[..., 3], 0, 1)
    for k in range(3):                                                         # sous les bords transparents, la couleur continue : aucun liseré
        P[..., k] = np.where(P[..., 3] > .03, P[..., k], gaussian_filter(P[..., k] * (P[..., 3] > .03), 2) / np.maximum(gaussian_filter((P[..., 3] > .03).astype(np.float32), 2), 1e-2))
    f = os.path.normpath(os.path.join(ICI, '..', 'images', 'feu'))
    Image.fromarray((np.clip(P, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(f + '.webp', quality=74, method=6, alpha_quality=70)
    json.dump(dict(cel=[W, H], colonnes=COL, images=N, ips=24, metres=[1.28, 1.30]), open(f + '.json', 'w'), separators=(',', ':'))
    print('feu', P.shape, os.path.getsize(f + '.webp'))
    # un aperçu, étiré comme dans le jeu
    fond = np.array([.03, .035, .045])
    q = P[..., :3] * P[..., 3:] + fond ** (1 / 2.2) * (1 - P[..., 3:] * .6)
    Image.fromarray((np.clip(q, 0, 1) * 255).astype(np.uint8)).save(os.path.join(os.environ['ATLAS_TRAVAIL'], 'feu-jeu.png'))


if __name__ == '__main__':
    main()
