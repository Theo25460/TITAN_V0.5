"""Les quatre fonds de montagne du jeu : fonds.py [matin jour soir nuit]

Reprend le réglage d'etalonner.py (branche claude/f29-jouable), sur la roche recalculée par tools/atlas-3d/hameau.py fond. Deux choses changent : les ombres
gardent leur matière en plein jour, et la qualité est cherchée pour ne pas dépasser le poids de l'image remplacée de plus d'un dixième.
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
OMBRE = {'matin': .60, 'jour': .78, 'soir': .74}                                   # jusqu'où une ombre peut s'assombrir : .35 avant, la falaise était noire
TEINTE = {'matin': ((.66, .86, 1.22), (1.22, 1.0, .74), (.80, 1.0, 1.22)), 'jour': ((.70, .92, 1.16), (1.06, 1.03, .88), (.66, .98, 1.34)), 'soir': ((.80, .84, 1.12), (1.18, .96, .80), (1, 1, 1))}
AIR = {'matin': (.34, .44, .60, .22), 'jour': (.32, .48, .66, .22), 'soir': (.42, .27, .26, .40)}
FOND = {'nuit': 1.5, 'matin': .74, 'jour': .76, 'soir': .85}


def tone(x):
    x = np.maximum(x, 0)
    return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)


def lire(p):
    q = OpenEXR.File(p, separate_channels=True).parts[0].channels
    c = lambda e: np.asarray(next(x for n, x in q.items() if n.split('.')[-1] == e).pixels, np.float32)
    return np.stack([c(e) for e in 'RGB'], 2)


def fond(etat):
    """Les montagnes. Le soir et le plein jour se tirent du matin si leur calcul manque : même relief, autre lumière."""
    f = os.path.join(TRAVAIL, f'hameau-fond-{etat}.exr')
    tire = not os.path.exists(f)
    A = lire(os.path.join(TRAVAIL, 'hameau-fond-matin.exr') if tire else f)
    if tire:
        h = np.linspace(1, 0, A.shape[0])[:, None, None]            # 1 en haut
        g = (A * [.3, .55, .15]).sum(2, keepdims=True)
        if etat == 'soir':
            A = (A * .72 + g * .28) * (np.array([.50, .52, .86]) * h + np.array([1.50, .86, .52]) * (1 - h)) * .80
        else:
            A = (A * .86 + g * .14 * np.array([.9, 1.0, 1.15])) * np.array([.96, 1.03, 1.08]) * 1.08
    if etat != 'nuit':                                              # la roche garde du relief, le bas de la montagne se perd dans l'air bleu
        g = (A * [.3, .55, .15]).sum(2, keepdims=True)
        h = np.linspace(1, 0, A.shape[0])[:, None, None]
        m = .30
        brut = ndimage.gaussian_filter(g[..., 0], (.6, 2.5))
        A = np.maximum(g + (A - g) * 1.28, 0) * np.clip((g / m) ** .42, OMBRE[etat], 1.6)
        g = (A * [.3, .55, .15]).sum(2, keepdims=True)
        large = ndimage.gaussian_filter(g[..., 0], 26)[..., None]
        pente = np.abs(np.diff(np.log(np.maximum(brut, 1e-3)), axis=0, prepend=np.log(np.maximum(brut[:1], 1e-3)))) > .035
        ciel_ = ndimage.gaussian_filter((np.cumsum(pente, 0) == 0).astype(float), .8)[..., None]          # le ciel, jusqu'à la crête : il reste lisse
        A = A * (1 + (np.clip(g / np.maximum(large, 1e-3), .45, 1.9) ** .75 - 1) * (1 - ciel_))       # relief des parois
        q = np.clip((large - .16) / .34, 0, 1)
        T = TEINTE[etat]
        A = A * (np.array(T[0]) * (1 - q) + np.array(T[1]) * q) * (1 - ciel_) + A * np.array(T[2]) * ciel_    # ombres froides, soleil chaud
        v = AIR[etat]
        k = np.clip(1 - np.abs(h - .28) / .34, 0, 1) ** 1.4 * v[3]
        A = A * (1 - k) + np.array(v[:3]) * k
    if etat == 'nuit':                                                         # la lune ne touche pas la falaise de droite : un peu de bleu y garde la roche
        M = lire(os.path.join(TRAVAIL, 'hameau-fond-matin.exr')).mean(2)       # le relief vient du rendu du matin : même montagne, même cadre
        flou = lambda q, k: ndimage.gaussian_filter(q, k)
        r = np.clip(M / np.maximum(flou(M, 26), 1e-5), .25, 2.6)
        r = (r ** 1.5 * (.75 + .25 * np.clip(flou(M, 26) / .05, .4, 2)))[..., None]
        L = A.mean(2, keepdims=True)
        A = A + np.array([.58, .85, 1.28]) * .0078 * r * np.exp(-L / .012)
    grain = np.random.default_rng(1).normal(0, .9, A.shape[:2])[..., None]          # un grain léger : le dégradé du ciel ne fait pas de marches
    im = Image.fromarray(np.clip(tone(A * FOND[etat]) * 255 + .5 + grain, 0, 255).astype(np.uint8))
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
