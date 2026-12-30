"""Où l'on peut marcher : une grille d'un demi-mètre, lue dans les formes déjà fabriquées par village.py (rien n'est redessiné).
usage : JEU_TRAVAIL=… passages.py      écrit donnees/passages.json : 0 libre, 1 chemin, 2 fermé, en longueurs répétées
        passages.py sites  seulement ce que ferme chaque bâtiment, quand ses formes changent et pas le décor"""
import json, math, os, struct, sys
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from plan import *
T, D = os.path.join(os.environ.get('JEU_TRAVAIL', '/tmp/jeu'), 'village'), os.path.join(ICI, '..', 'donnees'); PAS = .5; GX, GZ, NX, NZ = -28., -39., 112, 174; PONT = (-3.45, -1.75, 31.6, 47.2, EAU + .55)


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


SITES = 'sites' in sys.argv[1:]
xs, zs = GX + (np.arange(NX) + .5) * PAS, GZ + (np.arange(NZ) + .5) * PAS; XX, ZZ = np.meshgrid(xs, zs); h = hauteur(XX, ZZ); M = np.zeros((NZ, NX), int); c, _, _ = champ(XX, ZZ); M[c > .35] = 1
ferme = (h < 0) if SITES else couvre('decor', marge=.13) | couvre('refuge', marge=.13) | (h < EAU + .10); gy, gx = np.gradient(h, PAS); ferme |= np.hypot(gx, gy) > .75
for q in json.load(open(os.path.join(D, 'village.json')))['arbres']: ferme |= np.hypot(XX - q[0], ZZ - q[2]) < .55 * q[3] + .15
# ce que jeu/metiers.mjs pose sur le sol : billot, tas, table, linge, muret, crochet, carrés de terre
for x, z, a, b in ((4.15, -4.4, .3, .3), (4.95, -5.1, .4, .3), (4.95, -3.86, .5, .22), (1.4, 11.2, 1.0, .25), (6.9, 8.8, 1.0, .25), (-2.2, -8.4, .55, .3), (-6.2, -9.4, .55, .3), (5.6, -7.35, .5, .3), (3.9, -7.35, .7, .25), (-3.52, 1.0, .85, .27), (7.42, -2.0, .15, 1.3), (6.28, -2.0, .2, .2), (2.4, -8.4, .2, .2), (-6.3, -17.0, 1.1, .12), (-2.8, -16.6, 1.3, .1), (-3.0, -15.3, .2, .1), (.92, 4.35, .02, .02), (-4.0, 4.75, .5, .5)): ferme |= (abs(XX - x) < a + .16) & (abs(ZZ - z) < b + .16)
# la butte du refuge (jeu/refuge.mjs, REFUGE) : on n'y entre que par la porte
u, w = (XX + 4.3) * math.cos(.06) - (ZZ + 4.9) * math.sin(.06), (XX + 4.3) * math.sin(.06) + (ZZ + 4.9) * math.cos(.06); ferme |= (abs(u) < 2.55) & (w > -1.0) & (w < 2.3)
p = (XX > PONT[0]) & (XX < PONT[1]) & (ZZ > PONT[2]) & (ZZ < PONT[3]); ferme &= ~p; M[p] = 1; M[ferme] = 2
# chaque bâtiment ferme ce qu'il couvre, niveau par niveau (jeu/chemins.mjs, batir) : les gravats de la ruine ne gênent plus une fois déblayés. Ceux de la finition visuelle passent d'abord par « emballer.mjs clair »
NOMS = ('puits', 'auberge', 'tour', 'remparts', 'forge', 'ecurie', 'infirmerie', 'taniere', 'marche', 'four', 'moulin', 'scene')
def couvert(n, k):
    m = couvre(f'{n}-{k}', marge=.16 if n == 'marche' else 0)
    if n == 'ecurie': m &= ~((XX > 9.25) & (XX < 9.9) & (ZZ < -22.4) & (ZZ > -25))                # l'entrée de l'enclos : 70 cm entre le portillon ouvert et l'abreuvoir
    if n == 'scene' and not k: m |= (abs(XX + 6.75) < .2) & (abs(ZZ - 2.25) < .2)                 # une pierre de la ruine, haute de 33 cm
    if n == 'remparts': m &= ~((XX > 1.6) & (XX < 3.3))                               # la porte reste un passage, quel que soit son seuil
    return m
sites = {n: L for n in NOMS if (L := [[int(q) for q in np.flatnonzero(couvert(n, k).ravel())] for k in range(4) if os.path.exists(os.path.join(T, f'{n}-{k}.glb'))])}
SORTIE = os.path.join(D, 'passages.json')
if SITES: d = json.load(open(SORTIE))
def suite(a):                                                                     # longueurs répétées
    r, k = [], 0
    for i in range(1, len(a) + 1):
        if i == len(a) or a[i] != a[k]: r.append(int(a[k]) + 3 * (i - k)); k = i
    return r
def bandes(L): r = []; [r.append([i, 1]) if not r or r[-1][0] + r[-1][1] != i else r[-1].__setitem__(1, r[-1][1] + 1) for i in L]; return [x for q in r for x in q]
json.dump({**d, 'sites': {k: [bandes(q) for q in v] for k, v in sites.items()}} if SITES else dict(x0=GX, z0=GZ, pas=PAS, nx=NX, nz=NZ, pont=PONT, m=suite(M.ravel()), sites={k: [bandes(q) for q in v] for k, v in sites.items()}), open(SORTIE, 'w'), separators=(',', ':'))
print('libre', int((M == 0).sum()), 'chemin', int((M == 1).sum()), 'fermé', int((M == 2).sum()), os.path.getsize(SORTIE), 'octets')
if '--voir' in sys.argv:
    from PIL import Image
    A = np.array([(90, 140, 60), (200, 180, 130), (40, 40, 50)], np.uint8)[M]
    for v in sites.values():
        for k in v: A.reshape(-1, 3)[k] = (200, 80, 60)
    Image.fromarray(A[:, ::-1][::-1]).resize((NX * 6, NZ * 6), 0).save(sys.argv[-1])
