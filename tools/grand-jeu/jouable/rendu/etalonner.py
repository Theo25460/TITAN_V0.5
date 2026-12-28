"""Mélange les lumières brutes et range tout pour le jeu : etalonner.py [village|vallee|fonds|gens …] [--qualite 82]

Chaque couche a été calculée une lumière à la fois. Ici on choisit leur couleur et leur force pour quatre moments (matin, jour, soir, nuit), et le feu à part,
que le jeu fait vaciller. Changer une heure de la journée = changer une ligne de ETATS, sans rien recalculer.
Écrit ../images/… et ../images/<scene>.json, qui contient aussi le relief (la distance de chaque couche à l'œil, en centimètres).
"""
import base64
import glob
import json
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
import OpenEXR
from cadre import *

ICI = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.normpath(os.path.join(ICI, '..', 'images'))
TRAVAIL = os.environ['ATLAS_TRAVAIL']
EXR = os.environ.get('JEU_EXR', os.path.join(TRAVAIL, 'jeu'))
Q = 82
# lumière du ciel, lumière du soleil ou de la lune, brume (couleur, distance où elle prend), fond (force)
ETATS = {
    'matin': dict(ciel=(.40, .52, .76), astre='matin', soleil=(7.0, 4.5, 2.4), brume=(.46, .52, .60), loin=420, fond=1.0),
    'jour': dict(ciel=(.46, .57, .74), astre='jour', soleil=(6.6, 5.6, 4.1), brume=(.54, .62, .68), loin=900, fond=1.0),
    'soir': dict(ciel=(.42, .40, .58), astre='soir', soleil=(6.4, 2.75, .95), brume=(.60, .36, .27), loin=190, fond=1.0),
    'nuit': dict(ciel=(.085, .135, .245), astre='lune', soleil=(.80, 1.12, 1.80), brume=(.036, .060, .104), loin=150, fond=1.0),
}
FEU = 1.0
TEINTE = {'matin': ((.66, .86, 1.22), (1.22, 1.0, .74), (.80, 1.0, 1.22)), 'jour': ((.70, .92, 1.16), (1.06, 1.03, .88), (.66, .98, 1.34)), 'soir': ((.80, .84, 1.12), (1.18, .96, .80), (1, 1, 1))}
AIR = {'matin': (.34, .44, .60, .22), 'jour': (.32, .48, .66, .22), 'soir': (.42, .27, .26, .40)}
FOND = {'nuit': 1.5, 'matin': .74, 'jour': .76, 'soir': .85}


def tone(x):
    x = np.maximum(x, 0)
    return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)


def lire(p):
    C = {}
    for part in OpenEXR.File(p, separate_channels=True).parts:
        for n, c in part.channels.items():
            C[n] = np.asarray(c.pixels, np.float32)
    def g(k, q):
        try:
            return np.stack([next(v for n, v in C.items() if n.endswith(f'{k}.{x}')) for x in q], 2)
        except StopIteration:
            return None
    if 'R' in C:                                                          # image simple, sans passes
        return np.stack([C[k] for k in 'RGB'], 2), None, None
    return g('Combined', 'RGBA'), g('Position', 'XYZ'), g('Normal', 'XYZ')


_lu = {}


def morceau(f):
    """Une couche, découpée dans l'image du groupe où elle a été calculée."""
    j = json.load(open(f))
    if 'source' not in j:
        return lire(f[:-5] + '.exr')
    if j['source'] not in _lu:
        while len(_lu) > 3:
            _lu.pop(next(iter(_lu)))
        _lu[j['source']] = lire(os.path.join(os.path.dirname(f), j['source']))
    e, (x0, y0, x1, y1), (X, Y, *_) = j['echelle'], j['cadre'], j['source_cadre']
    s = np.s_[round((y0 - Y) * e):round((y1 - Y) * e), round((x0 - X) * e):round((x1 - X) * e)]
    return tuple(None if q is None else q[s] for q in _lu[j['source']])


def deborder(x, a, n=6):
    """Prolonge la couleur sous les bords transparents : pas de liseré sombre quand le jeu agrandit l'image."""
    vide_ = a < .04
    if vide_.all():
        return x
    i = ndimage.distance_transform_edt(vide_, return_distances=False, return_indices=True)
    return np.where(vide_[..., None], x[i[0], i[1]], x)


def ecrire(x, a, p, q=None):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im = np.clip(x, 0, 1)
    if a is None:
        Image.fromarray((im * 255 + .5).astype(np.uint8)).save(p, quality=q or Q, method=5)
    else:
        Image.fromarray((np.dstack([im, np.clip(a, 0, 1)]) * 255 + .5).astype(np.uint8), 'RGBA').save(p, quality=q or Q, method=5, alpha_quality=88)


def relief(P, a, nx, ny):
    """La distance (vers le fond) au centre de chaque maille, complétée là où il n'y a rien."""
    h, w = a.shape
    D = P[..., 1] - OEIL[1]
    ok = (a > .5) & (D > 1) & (D < 400)
    G = np.full((ny, nx), np.nan)
    ry, rx = h / (ny - 1), w / (nx - 1)
    for j in range(ny):
        for i in range(nx):
            y, x = int(j * ry), int(i * rx)
            s = np.s_[max(0, int(y - ry / 2)):int(y + ry / 2) + 1, max(0, int(x - rx / 2)):int(x + rx / 2) + 1]
            m = ok[s]
            if m.sum() > 3:
                G[j, i] = np.median(D[s][m])
    if np.isnan(G).all():
        G[:] = 40
    k = ndimage.distance_transform_edt(np.isnan(G), return_distances=False, return_indices=True)
    return G[k[0], k[1]]


def bord_inegal():
    """Le long du chemin, l'herbe s'arrêtait en ligne droite : des touffes avancent, d'autres reculent. Rend, pour tout le sol, de combien descendre chercher chaque pixel."""
    f = os.path.join(EXR, 'sol@ciel.json')
    if not os.path.exists(f):
        return None
    A = morceau(f)[0]
    j = json.load(open(f))
    e, y0 = j['echelle'], j['cadre'][1]
    H, L = A.shape[:2]
    terre = ndimage.gaussian_filter(A[..., 0] - A[..., 1], (1.2, 5)) > 0
    h0, h1 = round((1255 - y0) * e), round((1330 - y0) * e)
    bord = np.full(L, np.nan)
    for x in range(L):
        v = np.flatnonzero(terre[h0:h1, x])
        if len(v) > 4 and v[-1] < h1 - h0 - 6:
            bord[x] = h0 + v[-1]
    bon = np.isfinite(bord)
    if bon.sum() < L * .3:
        return None
    ligne = ndimage.gaussian_filter1d(ndimage.median_filter(np.interp(np.arange(L), np.flatnonzero(bon), bord[bon]), 41), 5)
    alea = np.random.default_rng(12)
    n = lambda r: (lambda q: q / q.std())(ndimage.gaussian_filter1d(alea.normal(size=L), r))
    monte = np.clip(2.2 * n(34) + 2.0 * n(9) + 1.6 * n(1.6) * np.clip(1 + .8 * n(14), 0, 2.4), -4, 11) * ndimage.gaussian_filter1d(bon.astype(float), 12)
    Y = np.arange(H)[:, None] - ligne[None]
    return monte[None] * np.clip(1 - np.maximum(-Y - monte[None], 0) / 7, 0, 1) * np.clip(1 - np.maximum(Y, 0) / 34, 0, 1), j


def onduler(im, D, cadre):
    d, j = D
    e = j['echelle']
    x, y = round((cadre[0] - j['cadre'][0]) * e), round((cadre[1] - j['cadre'][1]) * e)
    q = d[y:y + im.shape[0], x:x + im.shape[1]]
    if q.shape != im.shape[:2]:
        q = np.pad(q, ((0, im.shape[0] - q.shape[0]), (0, im.shape[1] - q.shape[1])), mode='edge')
    Y, X = np.mgrid[:im.shape[0], :im.shape[1]].astype(np.float32)
    return np.stack([ndimage.map_coordinates(im[..., c], [Y + q, X], order=1, mode='nearest') for c in range(im.shape[2])], 2)


def scene(nom, module, prefixe='', seules=None, moments=None):
    """Toutes les couches d'une scène."""
    J, B, pos = dict(base=BASE, couches={}), [], 0
    BORD = bord_inegal() if nom == 'village' else None
    F = sorted(f for f in glob.glob(os.path.join(EXR, f'{prefixe}*@ciel.json')) if (prefixe or '~' not in f) and not os.path.basename(f).startswith('groupe-'))
    S2 = os.environ.get('JEU_SECOURS')                                      # les couches pas encore recalculées se prennent dans un essai plus petit
    if S2:
        vus = {os.path.basename(f) for f in F}
        F = sorted(F + [f for f in glob.glob(os.path.join(S2, '*@ciel.json')) if os.path.basename(f) not in vus], key=os.path.basename)
    for f in F:
        n = os.path.basename(f)[len(prefixe):-10]
        D = os.path.dirname(f)
        A, P, _ = morceau(f)
        j = json.load(open(f))
        a = A[..., 3]
        e = dict(cadre=j['cadre'], etats=[], feu=False)
        w, h = j['cadre'][2] - j['cadre'][0], j['cadre'][3] - j['cadre'][1]
        pas = 48 if n == 'sol' else 32
        nx, ny = max(2, round(w / pas) + 1), max(2, round(h / pas) + 1)
        G = relief(P, a, nx, ny)
        if n == 'sol':                                                  # les arbres du bord : un relief trop brusque les tordrait quand la caméra glisse
            hv = j['cadre'][1] + np.arange(ny) / (ny - 1) * h
            k = np.clip((1010 - hv) / 120, 0, 1)[:, None]
            G = G * (1 - k) + k / ndimage.gaussian_filter(1 / G, (3, 5), mode='nearest')
        elif not n.startswith('ombre-') and n != 'avant':               # ce qui est debout le reste : une seule distance par colonne, celle du pied, sinon un poteau se tord devant un mur lointain
            ry, rx = a.shape[0] / (ny - 1), a.shape[1] / (nx - 1)
            vu = np.array([[a[max(0, int((q - .5) * ry)):int((q + .5) * ry) + 1, max(0, int((p - .5) * rx)):int((p + .5) * rx) + 1].max() > .5 for p in range(nx)] for q in range(ny)])
            col = np.array([np.percentile(G[vu[:, p], p], 20) if vu[:, p].any() else np.nan for p in range(nx)])
            bon = np.isfinite(col)
            col = 1 / ndimage.gaussian_filter1d(1 / np.interp(np.arange(nx), np.flatnonzero(bon), col[bon]), 2.5, mode='nearest')
            G = np.repeat(col[None], ny, 0)
        e['grille'], e['ou'] = [nx, ny], pos
        B.append(np.clip(G * 100, 1, 65000).astype('<u2').ravel())
        pos += nx * ny
        if seules is None or n in seules:
            flou = None
            if n.startswith('ombre-'):                                  # un morceau de sol recalculé : il se fond dans l'autre
                u = np.minimum(np.linspace(0, 1, a.shape[1]), np.linspace(1, 0, a.shape[1]))
                v = np.minimum(np.linspace(0, 1, a.shape[0]), 1)
                v = np.minimum(v * 7, np.linspace(1, 0, a.shape[0]) * (12 if j['cadre'][3] < 1430 else 1e6))
                flou = np.clip(u * 9, 0, 1)[None] * np.clip(v, 0, 1)[:, None]
            d = ndimage.gaussian_filter(np.where(a > .5, P[..., 1] - OEIL[1], 40), 1)
            for etat, E in ETATS.items():
                if moments and etat not in moments:
                    continue
                p2 = os.path.join(D, f'{prefixe}{n}@{E["astre"]}.json')
                if not os.path.exists(p2) and os.environ.get('JEU_ESSAI'):
                    p2 = os.path.join(D, f'{prefixe}{n}@matin.json')
                if not os.path.exists(p2):
                    continue
                S = morceau(p2)[0]
                if S.shape != A.shape:                                      # calculés dans deux groupes différents : un pixel d'arrondi
                    S = np.pad(S, ((0, max(0, A.shape[0] - S.shape[0])), (0, max(0, A.shape[1] - S.shape[1])), (0, 0)), mode='edge')[:A.shape[0], :A.shape[1]]
                x = A[..., :3] * E['ciel'] + S[..., :3] * E['soleil']
                x = x / np.maximum(a, 1e-3)[..., None]
                if BORD and (n == 'sol' or n.startswith('ombre-')):
                    x = onduler(x, BORD, j['cadre'])
                k = 1 - np.exp(-np.clip(d - 37, 0, 400) / E['loin'])
                x = x * (1 - k[..., None]) + np.array(E['brume']) * k[..., None]
                ecrire(tone(deborder(x, a)), a if flou is None else a * flou, os.path.join(IMG, nom, f'{n}-{etat}.webp'))
                e['etats'].append(etat)
            x = None
            for q in ('feux', 'foyer'):
                p2 = os.path.join(D, f'{prefixe}{n}@{q}.json')
                if os.path.exists(p2):
                    S = morceau(p2)[0]
                    k = json.load(open(p2))['cadre']
                    if k != j['cadre']:                                 # la lueur du feu ne couvre qu'une partie du sol
                        ex = k
                    x = S[..., :3] if x is None else x + S[..., :3]
                    e.setdefault('lueur', k)
            if x is not None:
                if BORD and (n == 'sol' or n.startswith('ombre-')):
                    x = onduler(x, BORD, e['lueur'])
                ecrire(tone(x * FEU), None, os.path.join(IMG, nom, f'{n}-feu.webp'), 78)
                e['feu'] = True
        J['couches'][n] = e
        print(n, e['etats'], e['feu'], flush=True)
    J.update(module())
    H = J.pop('_hauteurs', None)
    if H is not None:
        J['sol'] = dict(J['sol'], ou=pos)
        B.append(np.clip((H + 10) * 1000, 0, 65535).astype('<u2').ravel())
    J['lumieres'] = {k: dict(ciel=E['ciel'], soleil=E['soleil'], brume=E['brume'], astre=E['astre']) for k, E in ETATS.items()}
    if seules is None or not os.path.exists(os.path.join(IMG, nom + '.json')):
        pass
    J['relief'] = base64.b64encode(np.concatenate(B).tobytes()).decode()     # dans le même fichier : une page n'a pas à servir un type inconnu
    json.dump(J, open(os.path.join(IMG, nom + '.json'), 'w'), separators=(',', ':'))


def paroi_nue(im):
    """Les sapins isolés de la falaise, vus de loin avec leur ombre, ressemblent à un vol d'oiseaux : la roche voisine les recouvre."""
    A = np.asarray(im.convert('RGB')).astype(np.float32)
    x0, x1, y0, y1 = 1020, 1290, 872, 1034
    b = 40
    Z = A[y0 - b:y1 + b, x0 - b:x1 + b]
    g = Z @ np.array([.3, .59, .11], np.float32)
    lisse = ndimage.gaussian_filter(g, .8)
    clair = ndimage.grey_closing(lisse, footprint=np.hypot(*np.mgrid[-8:9, -8:9]) < 8.5)
    creux = (clair - lisse) / np.maximum(clair, 1)
    m = ndimage.binary_propagation(creux > .24, mask=creux > .10)          # un sapin est bien plus sombre que la roche ; son ombre le prolonge
    m = ndimage.binary_dilation(m, iterations=2)
    H, L = np.mgrid[:Z.shape[0], :Z.shape[1]]
    pres = np.clip(np.minimum.reduce([L - b, Z.shape[1] - b - L, H - b, Z.shape[0] - b - H]) / 6, 0, 1)
    vrai = (~m).astype(np.float32)
    P = np.zeros_like(Z); k = np.zeros_like(g)
    for r in (3, 6, 12, 24):                                            # du plus proche au plus large, la roche visible remplit le trou
        n = ndimage.gaussian_filter(vrai, r)
        c = np.stack([ndimage.gaussian_filter(Z[..., i] * vrai, r) for i in range(3)], 2) / np.maximum(n, 1e-4)[..., None]
        q = np.clip(n / .25, 0, 1) * (1 - k); P += c * q[..., None]; k += q
    fin = Z - np.stack([ndimage.gaussian_filter(Z[..., i], 5) for i in range(3)], 2)
    P = P / np.maximum(k, 1e-3)[..., None] + np.roll(fin * vrai[..., None], (-31, 47), (0, 1)) * .8        # le grain de la roche d'à côté
    a = (ndimage.gaussian_filter(m.astype(np.float32), 1.2) * pres)[..., None]
    A[y0 - b:y1 + b, x0 - b:x1 + b] = Z * (1 - a) + P * a
    return Image.fromarray(np.clip(A + .5, 0, 255).astype(np.uint8))


def rive_douce(im):
    """La rive d'en face, dans la vallée : une berge mouillée au bord inégal, au lieu d'une bande de sable claire et droite."""
    A = np.asarray(im.convert('RGBA')).astype(np.float32)
    H, L = A.shape[:2]
    vide = A[..., 3] < 90
    h0, h1 = round(H * .69), round(H * .80)
    bord = np.full(L, np.nan)
    for x in range(L):
        for y in np.flatnonzero(vide[h0:h1, x])[:60] + h0:
            if vide[y:y + 5, x].all() and not vide[y - 12:y, x].any():
                bord[x] = y
                break
    bon = np.isfinite(bord)
    if bon.sum() < L * .3:
        return im
    g, d = np.flatnonzero(bon)[[0, -1]]
    ligne = ndimage.median_filter(np.interp(np.arange(L), np.flatnonzero(bon), bord[bon]), 61)
    ligne = ndimage.gaussian_filter1d(ligne, 6)
    alea = np.random.default_rng(4)
    bruit = lambda r, k: (lambda n: n / n.std() * k)(ndimage.gaussian_filter1d(alea.normal(size=L), r))
    Y = np.arange(H)[:, None]
    haut = ligne[None] + (bruit(22, 1.6) + bruit(5, .9))[None] - 3 - Y            # distance au bord de l'eau, vers le haut
    zone = ((Y > ligne[None] - 60) & (Y < ligne[None] + 4) & (np.arange(L)[None] >= g) & (np.arange(L)[None] <= d))
    mouille = np.clip(1 - (haut - 3 + bruit(40, 3)[None]) / 24, 0, 1) ** 1.3 * zone
    herbe = np.stack([ndimage.gaussian_filter1d(A[np.clip(np.round(ligne - 46).astype(int), 0, H - 1), np.arange(L), i], 25) for i in range(3)], 1)[None]
    grain = ndimage.gaussian_filter(alea.normal(size=(H, L)), (.8, 2.6)); grain = 1 + grain / grain.std() * .09
    sable = np.stack([ndimage.median_filter(A[np.clip(np.round(ligne - 6).astype(int), 0, H - 1), np.arange(L), i], 41) for i in range(3)], 1)[None]
    roseau = ((Y > ligne[None] - 10) & (np.abs(A[..., :3] - sable).sum(2) > 55)) | (Y > ligne[None] + 1)      # devant l'eau, les tiges restent entières
    pale = (A[..., :3].sum(2) > .80 * sable.sum(2)) & (Y > ligne[None] - 10) & (Y < ligne[None] + 8)           # du sable resté collé aux tiges
    roseau &= ~pale
    A[..., 3] *= ~(pale & (haut < 2))
    mouille = mouille * ~roseau
    A[..., :3] = A[..., :3] * (1 - mouille[..., None]) + herbe * (.40 + .25 * np.clip(haut / 20, 0, 1))[..., None] * grain[..., None] * mouille[..., None]
    A[..., 3] *= np.where(zone & ~roseau & (haut < 5), np.clip((haut + 1) / 6, 0, 1), 1)
    return Image.fromarray(np.clip(A + .5, 0, 255).astype(np.uint8))


def fonds():
    """Les montagnes. Le soir et le plein jour se tirent du matin si leur calcul manque : même relief, autre lumière."""
    for etat in ('nuit', 'matin', 'jour', 'soir'):
        f = os.path.join(TRAVAIL, f'hameau-fond-{etat}.exr')
        tire = not os.path.exists(f)
        A = lire(os.path.join(TRAVAIL, 'hameau-fond-matin.exr') if tire else f)[0][..., :3]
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
            A = np.maximum(g + (A - g) * 1.28, 0) * np.clip((g / m) ** .42, .35, 1.6)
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
        print(etat, A.shape, 'tiré du matin' if tire else '', 'médiane', np.median(A, (0, 1)))
        grain = np.random.default_rng(1).normal(0, .9, A.shape[:2])[..., None]      # un grain léger : le dégradé du ciel ne fait pas de marches
        im = Image.fromarray(np.clip(tone(A * FOND[etat]) * 255 + .5 + grain, 0, 255).astype(np.uint8))
        w = 2560
        im = im.resize((w, round(im.height * w / im.width)), 1)
        im = paroi_nue(im)
        os.makedirs(os.path.join(IMG, 'fonds'), exist_ok=True)
        im.save(os.path.join(IMG, 'fonds', f'{etat}.webp'), quality=90, method=5)


def gens(noms):
    for nom in noms:
        D = os.path.join(EXR, 'p-' + nom)
        j = json.load(open(D + '.json'))
        F = sorted(glob.glob(os.path.join(D, '*.exr')))
        L = []
        for f in F:
            A, _, N = lire(f)
            a = A[..., 3]
            y, x = np.where(a > .02)
            if not len(y):
                continue
            x0, x1, y0, y1 = max(0, x.min() - 2), min(a.shape[1], x.max() + 3), max(0, y.min() - 2), min(a.shape[0], y.max() + 3)
            x1 += (x1 - x0) % 2
            y1 += (y1 - y0) % 2
            c = deborder(A[..., :3] / np.maximum(a, 1e-3)[..., None], a)
            n = deborder(N, a)
            pad = lambda q: np.pad(q, [(0, max(0, y1 - q.shape[0])), (0, max(0, x1 - q.shape[1]))] + [(0, 0)] * (q.ndim - 2), mode='edge')[y0:y1, x0:x1]
            L.append((os.path.basename(f)[:-4], x0, y0, pad(c), pad(n), pad(a)))
        # rangement par étagères, du plus haut au plus bas
        W = 4096 if len(L) * L[0][3].size > 3e7 else 2048                 # jamais plus de 4096 de haut : la limite des vieux téléphones
        ordre = sorted(range(len(L)), key=lambda i: -L[i][3].shape[0])
        X = Y = etage = 0
        R = {}
        for i in ordre:
            h, w = L[i][3].shape[:2]
            if X + w + 2 > W:
                X, Y, etage = 0, Y + etage + 2, 0
            R[i] = (X, Y)
            X += w + 2
            etage = max(etage, h)
        H = (Y + etage + 3) // 4 * 4
        C, N_, A_ = np.zeros((H, W, 3), np.float32), np.zeros((H, W, 3), np.float32), np.zeros((H, W), np.float32)
        N_[:] = (.5, .5, .5)
        T = {}
        for i, (n, x0, y0, c, nn, a) in enumerate(L):
            X, Y = R[i]
            h, w = c.shape[:2]
            C[Y:Y + h, X:X + w], N_[Y:Y + h, X:X + w], A_[Y:Y + h, X:X + w] = np.clip(c, 0, 1) ** (1 / 2.2), nn * .5 + .5, a
            cy, v, k = n.rsplit('-', 2)
            T.setdefault(cy, {}).setdefault(v, []).append([X, Y, w, h, int(x0), int(y0)])
        ecrire(C, A_, os.path.join(IMG, 'gens', nom + '.webp'), 86 if W == 2048 else 76)
        n2 = np.asarray(Image.fromarray((np.clip(N_, 0, 1) * 255).astype(np.uint8)).resize((W // 2, H // 2), 4))
        Image.fromarray(n2).save(os.path.join(IMG, 'gens', nom + '-relief.webp'), quality=80, method=5)
        json.dump(dict(ppm=j['ppm'], cel=j['cel'], pied=j['pied'], taille=[W, H], cycles=T), open(os.path.join(IMG, 'gens', nom + '.json'), 'w'), separators=(',', ':'))
        print('gens', nom, len(L), (W, H), flush=True)


def village():
    sys.argv = sys.argv[:1]
    import village as V
    x, y = np.meshgrid(np.arange(-24, 24.1, .5), np.arange(-9, 22.1, .5))
    return dict(sol=dict(x0=-24, y0=-9, pas=.5, nx=x.shape[1], ny=x.shape[0]), _hauteurs=np.asarray(V.hauteur(x, y), float),
                lieux={k: list(v[:3]) for k, v in V.PLACES.items()}, ponton=list(V.PONTON), lac=V.LAC)


def vallee():
    sys.argv = sys.argv[:1]
    import vallee as V
    x, y = np.meshgrid(np.arange(-24, 24.1, .5), np.arange(-9, 22.1, .5))
    return dict(sol=dict(x0=-24, y0=-9, pas=.5, nx=x.shape[1], ny=x.shape[0]), _hauteurs=np.asarray(V.hauteur(x, y), float), cairn=list(V.CAIRN), barque=list(V.BARQUE), lac=V.LAC)


if __name__ == '__main__':
    q = sys.argv[1:]
    if '--seules' in q:
        i = q.index('--seules')
        seules, q = q[i + 1].split(','), q[:i] + q[i + 2:]
    else:
        seules = None
    if 'fonds' in q:
        fonds()
    if q and q[0] == 'gens':
        gens(q[1:])
    if 'village' in q:
        scene('village', village, '', seules)
    if 'vallee' in q:                                                      # JEU_EXR doit montrer le dossier de vallee.py
        scene('vallee', vallee, '', seules, ('jour', 'soir'))
        for etat in ('jour', 'soir'):
            f = os.path.join(IMG, 'vallee', f'sol-{etat}.webp')
            rive_douce(Image.open(f)).save(f, quality=90, method=5)
