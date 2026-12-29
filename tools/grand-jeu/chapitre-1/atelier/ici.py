"""La lumière du sol en tout petit (65 x 65), pour que les personnages et les objets mobiles sachent où ils sont : lune, ciel, feu, aube."""
import base64, json, os
import numpy as np
from PIL import Image
T = os.environ.get('JEU_TRAVAIL', '/tmp/jeu')
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'donnees', 'lieu.json')
A, B = (np.asarray(Image.open(f'{T}/lumiere-sol-{k}.png').convert('RGB'), float) / 255 for k in 'ab')
i = np.unravel_index(np.argmax(np.asarray(Image.fromarray((A[..., 2] ** 2 * 255).astype('uint8')).resize((64, 64), Image.BOX))), (64, 64))
print('feu vu en', i, 'attendu vers (26, 32)')
G = np.stack([A[..., 0], A[..., 1], A[..., 2], B[..., 0]], -1) ** 2
n, k = 64, A.shape[0] // 64
G = np.sqrt(G.reshape(n, k, n, k, 4).mean((1, 3)))
d = json.load(open(D)); d['ici'] = base64.b64encode((G * 255).round().astype(np.uint8).tobytes()).decode(); d['ici_n'] = n
json.dump(d, open(D, 'w'), separators=(',', ':'))
print('ici', len(d['ici']) // 1024, 'Ko')
