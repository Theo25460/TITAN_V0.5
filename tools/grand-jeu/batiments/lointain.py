"""Le lac et les montagnes du hameau, en plus large : les huit bâtiments se regardent de biais, et le panorama d'origine s'arrête à 46 degrés.

usage : lointain.py matin jour nuit             sept à neuf minutes et 7 Go par lumière ; écrit travail/hameau-fond-<lumière>.exr
        lointain.py --retouche matin jour nuit  reprend seulement le pied de la montagne de droite
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'atlas-3d'))
import bpy
import numpy as np
from scipy.ndimage import gaussian_filter

import hameau
from communs import travail

LARGE = (-84, 84)
hameau.LON = LARGE

# hameau.fond retire le relief à moins de 330 m, et la montagne de droite, coupée net, montre un bord en dents de scie.
# Cette courbe passe juste au-dessus des dents (fractions de la largeur et de la hauteur) ; dessous, la pente se prolonge par son propre reflet.
PIED = [(.640, .93), (.655, .905), (.689, .850), (.717, .795), (.744, .755), (.778, .690), (.833, .595), (.889, .505), (.944, .425), (1.0, .365)]

# hameau.laver_cascade blanchit tout ce qui a la couleur d'une eau : dans ce panorama plus large, le bas du ciel aussi, avec un trait net à travers l'image.
# Ici, seules les deux cascades sont touchées (fractions de la largeur, puis de la hauteur depuis le haut).
CASCADES = [((.090, .128), (.45, .92)), ((.488, .512), (.62, .92))]
BLANC = {'matin': (1.85, 1.72, 1.62), 'jour': (1.30, 1.36, 1.40), 'nuit': (1.22, 1.30, 1.34)}


def _pixels(im):
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], -1)


def laver_cascade(im):
    """Le jour, l'eau se distingue bien de la roche : c'est là qu'on la repère, et la même place est blanchie à toutes les lumières."""
    a, amb = _pixels(im), os.path.basename(im.filepath).split('-')[-1].split('.')[0]
    jour = a if amb == 'jour' else _pixels(bpy.data.images.load(travail('hameau-fond-jour.exr')))
    h, w = a.shape[:2]
    for (x0, x1), (y0, y1) in CASCADES:
        z = np.s_[round((1 - y1) * h):round((1 - y0) * h), round(x0 * w):round(x1 * w)]
        r, v, b = (jour[z][..., i] for i in range(3))
        k = np.clip((np.minimum(v, b) / np.maximum(r, 1e-6) - 1.10) / .18, 0, 1) * (np.abs(v - b) < .24 * b)
        k = gaussian_filter(k.astype(np.float32), 1.0)[..., None]
        c = a[z][..., :3]
        a[z][..., :3] = c * (1 - k) + (c @ np.array([.3, .59, .11], np.float32))[..., None] * np.array(BLANC.get(amb, BLANC['jour']), np.float32) * k
    im.pixels.foreach_set(a.ravel())
    im.update()


hameau.laver_cascade = laver_cascade


# un sapin coupé par ce même vide pend en l'air sur la pente : la roche de gauche rejoint celle de droite (x0, y0, x1, y1), en pixels du panorama
SAPIN = (3309, 1171, 3343, 1210)


def couvrir(a, x0, y0, x1, y1, bord=5):
    h, w = y1 - y0, x1 - x0
    t = np.linspace(0, 1, w)[None, :, None]
    g, d = a[y0:y1, x0 - w:x0][:, ::-1].copy(), a[y0:y1, x1:x1 + w][:, ::-1].copy()      # les deux bords, en reflet : le grain de la roche continue
    k = np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / bord, 0, 1)[:, None, None]
    a[y0:y1, x0:x1] = a[y0:y1, x0:x1] * (1 - k) + (g * (1 - t) + d * t) * k


def retouche(amb):
    f = travail(f'hameau-fond-{amb}.exr')
    im = bpy.data.images.load(f, check_existing=False)
    w, h = im.size
    a = np.array(im.pixels[:], np.float32).reshape(h, w, -1)[::-1].copy()
    X = np.arange(w)
    bord = np.interp(X / w, *np.array(PIED).T) * h
    r = np.random.default_rng(3)
    bord = bord + np.interp(X, np.linspace(0, w, 260), r.normal(0, 2.2, 260))
    Y = np.arange(h)[:, None]
    dy = Y - bord[None]
    src = np.clip(bord[None] - dy * .42, 1, h - 2)
    y0 = src.astype(int)
    t = (src - y0)[..., None]
    c = np.broadcast_to(X[None], y0.shape)
    refl = a[y0, c] * (1 - t) + a[np.minimum(y0 + 1, h - 1), c] * t
    bas = np.clip(dy / 160, 0, 1)[..., None]
    herbe = np.array([.80, 1.0, .62, 1], np.float32)[:a.shape[2]]
    refl = refl * (1 - bas * .45 * (1 - herbe * .72))
    k = np.clip(dy / 5, 0, 1)[..., None] * (X[None, :, None] > .645 * w)
    out = a * (1 - k) + refl * k
    couvrir(out, *SAPIN)
    im.pixels.foreach_set(out[::-1].astype(np.float32).ravel())
    im.filepath_raw, im.file_format = f, 'OPEN_EXR'
    im.save()
    print('retouche', amb, flush=True)


if __name__ == '__main__':
    q = sys.argv[1:]
    for x in [x for x in q if x[0] != '-']:
        if '--retouche' not in q:
            hameau.fond(x)
        retouche(x)
