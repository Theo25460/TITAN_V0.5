"""Où l'on peut marcher : une grille d'un demi-mètre, lue dans les formes déjà fabriquées par village.py (rien n'est redessiné).
usage : JEU_TRAVAIL=… passages.py      écrit donnees/passages.json : 0 libre, 1 chemin, 2 fermé, en longueurs répétées"""
import json, os, struct, sys
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from plan import *
T, D = os.path.join(os.environ.get('JEU_TRAVAIL', '/tmp/jeu'), 'village'), os.path.join(ICI, '..', 'donnees'); PAS = .5; GX, GZ, NX, NZ = -28., -34., 112, 164; PONT = (-3.45, -1.75, 31.6, 47.2, EAU + .55)


def lire(f):
    b = open(os.path.join(T, f + '.glb'), 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]; p = j['meshes'][0]['primitives'][0]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); return np.frombuffer(B, t, a['count'] * k, o).reshape(-1, k)
    return acc(p['attributes']['POSITION']).astype(float), acc(p['indices']).reshape(-1, 3)


def couvre(f, bas=.32, haut=1.8, marge=0.):
    V, F = lire(f); a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; L = np.maximum(np.linalg.norm(b - a, axis=1), np.linalg.norm(c - a, axis=1)); m = np.zeros((NZ, NX), bool)
    for lo, hi, k in ((0, .3, 1), (.3, .8, 4), (.8, 2, 9), (2, 99, 24)):
        s = (L >= lo) & (L < hi); u = np.linspace(0, 1, k + 1); w = np.array([(x, y) for x in u for y in u if x + y <= 1.001])
        P = (a[s][:, None] + w[None, :, :1] * (b - a)[s][:, None] + w[None, :, 1:] * (c - a)[s][:, None]).reshape(-1, 3); h = P[:, 1] - hauteur(P[:, 0], P[:, 2]); P = P[(h > bas) & (h < haut)]
        for dx, dz in ((0, 0), (marge, 0), (-marge, 0), (0, marge), (0, -marge))[:5 if marge else 1]: i, j = ((P[:, 0] + dx - GX) / PAS).astype(int), ((P[:, 2] + dz - GZ) / PAS).astype(int); k = (i >= 0) & (i < NX) & (j >= 0) & (j < NZ); m[j[k], i[k]] = True
    return m


xs, zs = GX + (np.arange(NX) + .5) * PAS, GZ + (np.arange(NZ) + .5) * PAS; XX, ZZ = np.meshgrid(xs, zs); h = hauteur(XX, ZZ); M = np.zeros((NZ, NX), int); c, _, _ = champ(XX, ZZ); M[c > .35] = 1
ferme = couvre('decor', marge=.13) | couvre('refuge', marge=.13) | (h < EAU + .10); gy, gx = np.gradient(h, PAS); ferme |= np.hypot(gx, gy) > .75
for q in json.load(open(os.path.join(D, 'village.json')))['arbres']: ferme |= np.hypot(XX - q[0], ZZ - q[2]) < .55 * q[3] + .15
# ce que jeu/metiers.mjs pose sur le sol : billot, tas, table, linge, muret, crochet, carrés de terre
for x, z, a, b in ((4.15, -4.4, .3, .3), (4.95, -5.1, .4, .3), (4.95, -3.86, .5, .22), (1.4, 11.2, 1.0, .25), (6.9, 8.8, 1.0, .25), (-2.2, -8.4, .55, .3), (-6.2, -9.4, .55, .3), (5.6, -7.35, .5, .3), (3.9, -7.35, .7, .25), (-3.52, 1.0, .85, .27), (7.42, -2.0, .15, 1.3), (6.28, -2.0, .2, .2), (2.4, -8.4, .1, .1), (-6.3, -17.0, 1.1, .12), (-2.8, -16.6, 1.3, .1), (-3.0, -15.3, .2, .1), (.92, 4.35, .02, .02)): ferme |= (abs(XX - x) < a + .16) & (abs(ZZ - z) < b + .16)
p = (XX > PONT[0]) & (XX < PONT[1]) & (ZZ > PONT[2]) & (ZZ < PONT[3]); ferme &= ~p; M[p] = 1; M[ferme] = 2
sites = {n: [int(k) for k in np.flatnonzero((couvre(n + '-0') | couvre(n + '-1')).ravel())] for n in ('puits', 'auberge', 'tour')}
def suite(a):                                                                     # longueurs répétées
    r, k = [], 0
    for i in range(1, len(a) + 1):
        if i == len(a) or a[i] != a[k]: r.append(int(a[k]) + 3 * (i - k)); k = i
    return r
def bandes(L): r = []; [r.append([i, 1]) if not r or r[-1][0] + r[-1][1] != i else r[-1].__setitem__(1, r[-1][1] + 1) for i in L]; return [x for q in r for x in q]
json.dump(dict(x0=GX, z0=GZ, pas=PAS, nx=NX, nz=NZ, pont=PONT, m=suite(M.ravel()), sites={k: bandes(v) for k, v in sites.items()}), open(os.path.join(D, 'passages.json'), 'w'), separators=(',', ':'))
print('libre', int((M == 0).sum()), 'chemin', int((M == 1).sum()), 'fermé', int((M == 2).sum()), os.path.getsize(os.path.join(D, 'passages.json')), 'octets')
if '--voir' in sys.argv:
    from PIL import Image
    A = np.array([(90, 140, 60), (200, 180, 130), (40, 40, 50)], np.uint8)[M]
    for k in sites.values(): A.reshape(-1, 3)[k] = (200, 80, 60)
    Image.fromarray(A[:, ::-1][::-1]).resize((NX * 6, NZ * 6), 0).save(sys.argv[-1])
