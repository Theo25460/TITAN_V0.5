#!/usr/bin/env python3
"""Le hameau en couches (F24) : une image de fond par ambiance, puis, pour chaque état, la seule partie qui change.

Une image entière par état et par ambiance pèserait plus de cinq mégaoctets. Ici l'état 7 est le fond, puis les morceaux 2 à 7 posés l'un sur
l'autre. Chaque morceau se mesure contre ce que l'écran montre déjà, sans la perte du webp (elle ferait redessiner le pré à chaque état) : les
petits écarts ne s'additionnent pas.

    python3 calques.py ete-jour=jour [printemps-jour=matin …] [--largeur 810] [--qualite 72]

À gauche le nom de l'ambiance dans l'application, à droite celui de hameau.py. Il lit travail/hameau-<état>-<ambiance>-vide[-essai]-fini.png,
écrit assets/atlas/hameau/*.webp et js/core/hameau-calques.js, puis dit le poids de chaque ambiance et l'écart restant.
"""
import argparse
import io
import json
import os
import re

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_opening, gaussian_filter

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = os.path.join(RACINE, 'assets', 'atlas', 'hameau')
MODULE = os.path.join(RACINE, 'js', 'core', 'hameau-calques.js')
TRAVAIL = os.environ.get('ATLAS_TRAVAIL') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'travail')
ETATS = 10


def lire(n, amb, larg):
    for fin in ('', '-essai'):
        p = os.path.join(TRAVAIL, f'hameau-{n}-{amb}-vide{fin}-fini.png')
        if os.path.exists(p):
            im = Image.open(p).convert('RGB')
            return np.asarray(im.resize((larg, round(larg * im.height / im.width)), Image.LANCZOS)).astype(np.float32)
    raise SystemExit(f'image absente : état {n}, {amb}. Lancer « python3 hameau.py village {n}-{amb} --vide »')


def webp(im, chemin, q):
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=q, method=6, alpha_quality=70)
    with open(chemin, 'wb') as f:
        f.write(b.getvalue())
    return len(b.getvalue())


def decouper(nom, amb, larg, q, seuil):
    voulu = lire(1, amb, larg)
    poids = webp(Image.fromarray(voulu.astype(np.uint8)), f'{SORTIE}/{nom}-1.webp', q)
    vu = np.asarray(Image.open(f'{SORTIE}/{nom}-1.webp').convert('RGB')).astype(np.float32)
    source = voulu.copy()
    H, L = voulu.shape[:2]
    parts, k = {}, larg / 810
    for n in range(2, ETATS + 1):
        voulu = lire(n, amb, larg)
        ecart = gaussian_filter(np.abs(voulu - source).max(2), 2.2 * k)
        net = binary_opening(ecart > seuil, iterations=max(1, round(1.5 * k)))
        net = binary_dilation(net, iterations=max(2, round(7 * k)))
        a = np.clip(gaussian_filter(net.astype(np.float32), 3.0 * k) * 1.6 - .3, 0, 1)
        ys, xs = np.where(a > .01)
        if not len(ys):
            continue
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        coupe = np.dstack([voulu, a * 255])[y0:y1, x0:x1]
        coupe[coupe[..., 3] < 2] = 0
        p = f'{SORTIE}/{nom}-{n}.webp'
        t = webp(Image.fromarray((coupe + .5).clip(0, 255).astype(np.uint8), 'RGBA'), p, q)
        pose = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
        al = pose[..., 3:] / 255
        vu[y0:y1, x0:x1] = vu[y0:y1, x0:x1] * (1 - al) + pose[..., :3] * al
        source = source * (1 - a[..., None]) + voulu * a[..., None]
        parts[str(n)] = [round(float(v), 3) for v in (x0 / L * 100, y0 / H * 100, (x1 - x0) / L * 100, (y1 - y0) / H * 100)]
        poids += t
        print(f'  {nom} {n} : {t / 1024:5.1f} Ko, {(a > .5).mean() * 100:4.1f} % de l’image, écart restant {np.abs(vu - voulu).mean():.2f}', flush=True)
    print(f'{nom} : {poids / 1024:.0f} Ko')
    return parts, poids


def module(calques):
    with open(MODULE, 'w', encoding='utf-8') as f:
        f.write('/* TITAN · Les couches du hameau (F24) : pour chaque ambiance, la place de chaque morceau, en pour cent de l’image : gauche, haut, largeur, hauteur.\n'
                '   Fichier produit par tools/atlas-3d/calques.py. Ne pas le modifier à la main. */\n(function (root) {\n  "use strict";\n  root.TitanHameauCalques = '
                + json.dumps(calques, ensure_ascii=False, separators=(', ', ': '))
                + ';\n  if (typeof module !== "undefined") module.exports = root.TitanHameauCalques;\n})(typeof window === "undefined" ? globalThis : window);\n')


def deja():
    if not os.path.exists(MODULE):
        return {}
    return json.loads(re.search(r'TitanHameauCalques = (\{.*\});', open(MODULE, encoding='utf-8').read()).group(1))


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('ambiances', nargs='+')
    a.add_argument('--largeur', type=int, default=810)
    a.add_argument('--qualite', type=int, default=72)
    a.add_argument('--seuil', type=float, default=9)
    o = a.parse_args()
    os.makedirs(SORTIE, exist_ok=True)
    tout, total = deja(), 0
    for x in o.ambiances:
        nom, amb = x.split('=')
        tout[nom], p = decouper(nom, amb, o.largeur, o.qualite, o.seuil)
        total += p
    module(tout)
    print(f'total : {total / 1048576:.2f} Mo')
