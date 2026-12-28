"""planche_personne.py sortie.png nom… : toutes les images calculées d'une personne, pour les juger."""
import sys, os, glob
import numpy as np
from PIL import Image
from outils import SORTIE_EXR
import OpenEXR


def lire_case(f):
    C = {}
    for part in OpenEXR.File(f, separate_channels=True).parts:
        for n, c in part.channels.items():
            C[n] = np.asarray(c.pixels, np.float32)
    g = lambda k, q: np.stack([next(v for n, v in C.items() if n.endswith(f'{k}.{x}')) for x in q], 2)
    return g('Combined', 'RGBA'), g('Normal', 'XYZ')


if __name__ == '__main__':
    F = [f for n in sys.argv[2:] for f in sorted(glob.glob(os.path.join(SORTIE_EXR, f'p-{n}', '*.exr')))]
    F = F[:120]
    w, h, c = 176, 256, 15
    s = Image.new('RGB', (w * c, h * -(-len(F) // c)), (90, 100, 90))
    for i, f in enumerate(F):
        A, N = lire_case(f)
        x = np.clip(A[..., :3] * 2.2, 0, 1) ** (1 / 2.2)
        im = Image.fromarray((np.dstack([x / 1, A[..., 3]]).clip(0, 1) * 255).astype(np.uint8), 'RGBA')
        s.paste(im, (i % c * w, i // c * h), im)
    s.save(sys.argv[1])
