"""Le lac et les montagnes du hameau, en plus large : les huit bâtiments se regardent de biais, et le panorama d'origine s'arrête à 46 degrés.

usage : lointain.py matin jour nuit             sept à neuf minutes et 7 Go par lumière ; écrit travail/hameau-fond-<lumière>.exr
        lointain.py --retouche matin jour nuit  reprend seulement le pied de la montagne de droite
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'atlas-3d'))
import bpy
import numpy as np

import hameau
from communs import travail

LARGE = (-84, 84)
hameau.LON = LARGE

# hameau.fond retire le relief à moins de 330 m, et la montagne de droite, coupée net, montre un bord en dents de scie.
# Cette courbe passe juste au-dessus des dents (fractions de la largeur et de la hauteur) ; dessous, la pente se prolonge par son propre reflet.
PIED = [(.640, .93), (.655, .905), (.689, .850), (.717, .795), (.744, .755), (.778, .690), (.833, .595), (.889, .505), (.944, .425), (1.0, .365)]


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
