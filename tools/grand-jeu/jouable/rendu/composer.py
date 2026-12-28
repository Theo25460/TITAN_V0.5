"""Une image du village entier, toutes couches posées, pour juger le décor sans lancer le jeu : composer.py sortie.png passe=r,g,b,force … -- couche couche …"""
import sys, os, json
import numpy as np
from PIL import Image
from outils import lire, SORTIE_EXR
from cadre import LARG, HAUT
i = sys.argv.index('--')
P = [(q.split('=')[0], np.array([float(v) for v in q.split('=')[1].split(',')])) for q in sys.argv[2:i]]
T = None
for n in sys.argv[i + 1:]:
    S = None
    for p, k in P:
        f = os.path.join(SORTIE_EXR, f'{n}@{p}.exr')
        if not os.path.exists(f):
            continue
        A, _ = lire(f)
        j = json.load(open(f[:-4] + '.json'))
        e = j['echelle']
        if T is None:
            T = np.zeros((round(HAUT * e), round(LARG * e), 4), np.float32)
        x, y = round(j['cadre'][0] * e), round(j['cadre'][1] * e)
        Q = np.zeros_like(T)
        A = A[:Q.shape[0] - y, :Q.shape[1] - x]
        Q[y:y + A.shape[0], x:x + A.shape[1], :3] = A[..., :3] * k[:3] * k[3]
        if S is None:
            S = Q
            S[y:y + A.shape[0], x:x + A.shape[1], 3] = A[..., 3]
        else:
            S[..., :3] += Q[..., :3]
    if S is None:
        continue
    T = S + T * (1 - S[..., 3:])
x = T[..., :3]
x = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)
a = np.clip(T[..., 3:], 0, 1)
Image.fromarray(((x + .45 * (1 - a)).clip(0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
