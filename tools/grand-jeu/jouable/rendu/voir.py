"""Regarder un calcul brut : voir.py sortie.png couche@passe[=r,g,b,force] … (additionne les lumières, applique une courbe simple)."""
import sys, os, json
import numpy as np
from PIL import Image
from outils import lire, SORTIE_EXR
T = None
for a in sys.argv[2:]:
    n, _, k = a.partition('=')
    A, _ = lire(os.path.join(SORTIE_EXR, n + '.exr'))
    k = np.array([float(v) for v in k.split(',')]) if k else np.ones(4)
    c = A[..., :3] * k[:3] * k[3]
    T = np.dstack([c, A[..., 3]]) if T is None else np.dstack([T[..., :3] + c, T[..., 3]])
x = T[..., :3]
x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14)
x = np.clip(x, 0, 1) ** (1 / 2.2)
a = T[..., 3:]
Image.fromarray(((x * a + .45 * (1 - a)).clip(0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
print(T.shape)
