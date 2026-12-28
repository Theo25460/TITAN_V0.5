"""Les quatre fonds de montagne du jeu : fonds.py [matin jour soir nuit]

Part des quatre rendus de tools/atlas-3d/hameau.py fond jeu-<heure> : même montagne, même cadre, et l'astre exactement là où le jeu le place.
La qualité est cherchée pour ne pas dépasser le poids de l'image remplacée de plus d'un dixième.
"""
import io
import os
import sys
import numpy as np
import OpenEXR
from PIL import Image
from scipy import ndimage

TRAVAIL = os.environ['ATLAS_TRAVAIL']
IMG = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'images', 'fonds'))
POIDS = {'jour': 259708, 'matin': 251284, 'soir': 199164, 'nuit': 114842}          # les images remplacées, en octets
RELIEF_ = {'matin': .55, 'jour': .45, 'soir': .50, 'nuit': .35}                    # combien on appuie le relief des parois
VIF = {'matin': 1.15, 'jour': 1.22, 'soir': .96, 'nuit': 1.0}                     # la couleur, à peine relevée
AIR = {'matin': (.40, .44, .52, .16), 'jour': (.42, .52, .64, .12), 'soir': (.46, .33, .27, .14), 'nuit': (.018, .030, .052, .10)}
FOND = {'nuit': 1.5, 'matin': .80, 'jour': .92, 'soir': .92}


def tone(x):
    x = np.maximum(x, 0)
    return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)


def lire(p):
    q = OpenEXR.File(p, separate_channels=True).parts[0].channels
    c = lambda e: np.asarray(next(x for n, x in q.items() if n.split('.')[-1] == e).pixels, np.float32)
    return np.stack([c(e) for e in 'RGB'], 2)


def fond(etat, essai=False):
    """Les montagnes, chacune sous le vrai soleil ou la vraie lune du jeu : le rendu dit la lumière, on n'ajoute que du relief, un peu d'air et la teinte de l'heure."""
    A = lire(os.path.join(TRAVAIL, f'hameau-fond-jeu-{etat}{"-essai" if essai else ""}.exr'))
    k_ = A.shape[1] / 2760                                                     # les rayons suivent la taille du rendu
    flou = lambda q, k: ndimage.gaussian_filter(q, k * k_)
    g = (A * [.3, .55, .15]).sum(2)
    h = np.linspace(1, 0, A.shape[0])[:, None, None]                           # 1 en haut
    pente = np.abs(np.diff(np.log(np.maximum(ndimage.gaussian_filter(g, (.6, 2.5)), 1e-4)), axis=0, prepend=np.log(np.maximum(g[:1], 1e-4)))) > .035
    ciel_ = np.clip(flou((np.cumsum(pente, 0) == 0).astype(float), 1.2), 0, 1)[..., None] if etat != 'nuit' else np.zeros((*g.shape, 1))
    y, x = np.mgrid[0:1:A.shape[0] * 1j, 0:1:A.shape[1] * 1j]                      # la cascade du relief a la couleur d'un lac : une eau qui tombe est blanche
    q = np.minimum(A[..., 1], A[..., 2]) / np.maximum(A[..., 0], 1e-6)
    b_ = np.clip((.022 - np.abs(x - .503)) / .006, 0, 1) * np.clip((y - .70) / .02, 0, 1) * np.clip((.885 - y) / .02, 0, 1)
    c = np.clip((q / max(1., np.median(q[b_ > .5])) - 1.12) / .18, 0, 1) * b_ * (1 - ciel_[..., 0])      # la nuit, toute la roche est bleue : on compare à elle
    c = flou(c, 1.2)[..., None]
    A = A * (1 - c) + g[..., None] * np.array([1.72, 1.82, 1.90]) * c
    r = np.clip(g / np.maximum(flou(g, 26), 1e-5), .5, 1.8)[..., None] ** RELIEF_[etat] - 1      # le relief des parois, sans toucher au ciel
    A = A * (1 + r * (1 - ciel_))
    L = (A * [.3, .55, .15]).sum(2, keepdims=True)
    A = np.maximum(L + (A - L) * VIF[etat], 0)
    v = AIR[etat]
    k = np.clip(1 - np.abs(h - .28) / .34, 0, 1) ** 1.4 * v[3] * (1 - ciel_)
    A = A * (1 - k) + np.array(v[:3]) * k
    grain = np.random.default_rng(1).normal(0, .9, A.shape[:2])[..., None]          # un grain léger : le dégradé du ciel ne fait pas de marches
    im = Image.fromarray(np.clip(tone(A * FOND[etat]) * 255 + .5 + grain, 0, 255).astype(np.uint8))
    if essai:
        return im
    im = im.resize((2560, round(im.height * 2560 / im.width)), 1)
    for q in range(90, 60, -1):
        b = io.BytesIO()
        im.save(b, 'WEBP', quality=q, method=6)
        if b.tell() <= POIDS[etat] * 1.10:
            break
    os.makedirs(IMG, exist_ok=True)
    open(os.path.join(IMG, etat + '.webp'), 'wb').write(b.getvalue())
    print(etat, im.size, 'qualité', q, b.tell(), 'octets', round(b.tell() / POIDS[etat] * 100 - 100, 1), '%')


if __name__ == '__main__':
    for e in sys.argv[1:] or POIDS:
        fond(e)
