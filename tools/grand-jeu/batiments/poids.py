"""Le poids des bâtiments dans le téléphone, mesuré sur les vrais rendus et non deviné.

usage : poids.py        lit travail/gj-*.png et travail/gj-boites-village-*.json ; écrit travail/gj-poids.json et l'affiche

Deux usages, deux formats :
  - la vue du village : un fond sans aucun des huit bâtiments (village-0), puis un morceau détouré par bâtiment et par niveau, posé dessus ;
  - la fiche d'un bâtiment : une image pleine, 1080 x 864.
Un état abîmé ou réparé ne redessine que ce qui change : on mesure la seule partie différente de l'image du même niveau.
"""
import io
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_opening, gaussian_filter

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', '..', 'atlas-3d'))
from communs import travail

NOMS = ('tour', 'remparts', 'auberge', 'forge', 'ecurie', 'infirmerie', 'taniere', 'marche')
QV, QF = 74, 76


def lire(nom, taille=None):
    f = travail(f'gj-{nom}-fini.png')
    if not os.path.exists(f):
        return None
    im = Image.open(f).convert('RGB')
    return im.resize(taille, Image.LANCZOS) if taille else im


def octets(im, q):
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=6)
    return len(b.getvalue())


def difference(a, b, seuil=9):
    """Le morceau de b qui ne se voit pas déjà dans a, sur fond transparent, rogné."""
    A, B = np.asarray(a, np.float32), np.asarray(b, np.float32)
    d = gaussian_filter(np.abs(A - B).max(2), 1.2)
    m = binary_dilation(binary_opening(d > seuil, iterations=2), iterations=3)
    if not m.any():
        return None
    y, x = np.where(m)
    al = (np.clip(gaussian_filter(m.astype(np.float32), 1.0) * 1.3, 0, 1) * 255).astype(np.uint8)
    c = np.asarray(b).copy()
    c[al == 0] = 0
    return Image.fromarray(np.dstack([c, al])).crop((x.min(), y.min(), x.max() + 1, y.max() + 1))


def main():
    R = dict(village={}, morceaux={}, fiches={}, etats={})
    for amb in ('jour', 'nuit'):
        vide = lire(f'village-0-{amb}')
        if not vide:
            continue
        R['village'][amb] = octets(vide, QV)
        for k in (1, 2, 3):
            im, f = lire(f'village-{k}-{amb}'), travail(f'gj-boites-village-{k}.json')
            if not im or not os.path.exists(f):
                continue
            w, h = im.size
            for nom, (x0, y0, x1, y1) in json.load(open(f)).items():
                b = (int(x0 * w), int(y0 * h), int(x1 * w) + 1, int(y1 * h) + 1)
                m = difference(vide.crop(b), im.crop(b))
                if m:
                    R['morceaux'][f'{nom}-{k}-{amb}'] = [octets(m, QV), *m.size]
    for nom in NOMS:
        for k in (1, 2, 3):
            im = lire(f'{nom}-{k}-matin', (1080, 864))
            if im:
                R['fiches'][f'{nom}-{k}'] = octets(im, QF)
        for k in (2, 3):
            ref = lire(f'{nom}-{k}-matin', (1080, 864))
            for e in ('abime', 'repare'):
                im = lire(f'{nom}-{k}-{e}-matin', (1080, 864))
                if im and ref:
                    m = difference(ref, im)
                    R['etats'][f'{nom}-{k}-{e}'] = [octets(m, QF), octets(im, QF)] if m else [0, octets(im, QF)]
    json.dump(R, open(travail('gj-poids.json'), 'w'), indent=1)
    ko = lambda v: f'{v / 1024:.0f} Ko'
    print('fonds', {a: ko(v) for a, v in R['village'].items()})
    print('morceaux', {a: (ko(v[0]), v[1], v[2]) for a, v in R['morceaux'].items()})
    print('fiches', {a: ko(v) for a, v in R['fiches'].items()})
    print('états', {a: (ko(v[0]), ko(v[1])) for a, v in R['etats'].items()})


if __name__ == '__main__':
    main()
