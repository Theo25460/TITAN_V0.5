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
import subprocess

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, binary_opening, gaussian_filter, label

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = os.path.join(RACINE, 'assets', 'atlas', 'hameau')
MODULE = os.path.join(RACINE, 'js', 'core', 'hameau-calques.js')
TRAVAIL = os.environ.get('ATLAS_TRAVAIL') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'travail')
ETATS = 10
DECORS = ('banc', 'cairn', 'fleurs', 'lanterne', 'charrette', 'ruche')
CLARTE = {'nuit': 1.25}          # la nuit d'été, relevée dans les ombres : sur un téléphone à mi-luminosité, le verger et le potager se perdaient
PLACES = json.loads(subprocess.check_output(['node', '-p', f"JSON.stringify(require('{RACINE}/js/core/hameau.js').PLACES)"], text=True))


def ouvrir(chemin, amb, larg):
    im = Image.open(chemin).convert('RGB')
    im = np.asarray(im.resize((larg, round(larg * im.height / im.width)), Image.LANCZOS)).astype(np.float32)
    return 255 * (im / 255) ** (1 / CLARTE.get(amb, 1))


def lire(n, amb, larg):
    for fin in ('', '-essai'):
        p = os.path.join(TRAVAIL, f'hameau-{n}-{amb}-vide{fin}-fini.png')
        if os.path.exists(p):
            return ouvrir(p, amb, larg)
    raise SystemExit(f'image absente : état {n}, {amb}. Lancer « python3 hameau.py village {n}-{amb} --vide »')


def petits(nom, amb, chemin, nu, zones, larg, q, lueur=False):
    """Découpe de petits objets, avec leur ombre : zones donne, pour chaque clé, le pied (x, y) en pixels, puis ce que l'on garde de côté, au-dessus et
    en dessous. Un point va à l'objet le plus proche. Les poteaux fins restent : seules les taches isolées, le bruit du rendu, sont écartées.
    Avec « lueur », l'objet éclaire autour de lui : sa lumière s'éteint peu à peu, au lieu de s'arrêter net sur le chemin."""
    im = ouvrir(chemin, amb, larg)
    H, haut, k = nu.shape[0], nu.shape[0] - im.shape[0], larg / 810          # l'image peut ne montrer que le bas du cadre
    ecart = np.abs(im - nu[haut:]).max(2)
    net = gaussian_filter(ecart, .7 * k) > (24 if lueur else 9)
    taches, n = label(net, structure=np.ones((3, 3)))
    net &= np.isin(taches, 1 + np.where(np.bincount(taches.ravel(), minlength=n + 1)[1:] >= 24 * k * k)[0])
    a = np.clip(gaussian_filter(binary_dilation(net, iterations=max(1, round(1.2 * k))).astype(np.float32), 1.0 * k) * 1.5 - .25, 0, 1)
    Y, X = np.mgrid[0:im.shape[0], 0:larg]
    Y = Y + haut
    loin = np.stack([np.hypot(X - x, Y - np.clip(Y, y - (.09 * H if lueur else dessus), y)) for x, y, _, dessus, _ in zones.values()]).argmin(0)
    doux = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    clair = np.clip((gaussian_filter(ecart, 2.5 * k) - 4) / 16, 0, 1) if lueur else None
    parts, poids = {}, 0
    for i, (cle, (x, y, cote, dessus, dessous)) in enumerate(zones.items()):
        bord = np.minimum.reduce([cote - np.abs(X - x), Y - y + dessus, y + dessous - Y])      # une ombre plus longue que la zone s'efface au bord
        la = a * (loin == i) * doux(bord / ((14 if lueur else 9) * k))
        if lueur:                                                                              # une flaque de lumière ronde, au pied du poteau
            la = np.maximum(la, clair * doux(1.25 * (1 - np.hypot((X - x) / (.15 * larg), (Y - y - .012 * H) / (.085 * H)))))
        ys, xs = np.where(la > .02)
        if len(ys) < 40 * k * k:
            print(f'  {nom} : « {cle} » ne se voit pas')
            continue
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        coupe = np.dstack([im, la * 255])[y0:y1, x0:x1]
        coupe[coupe[..., 3] < 2] = 0
        poids += webp(Image.fromarray((coupe + .5).clip(0, 255).astype(np.uint8), 'RGBA'), f'{SORTIE}/{nom}-{cle}.webp', q)
        parts[cle] = [round(float(v), 3) for v in (x0 / larg * 100, (y0 + haut) / H * 100, (x1 - x0) / larg * 100, (y1 - y0) / H * 100)]
    return parts, poids


def gens(nom, amb, larg, q, n=9, cle_de='gens'):
    """Les habitants, un par un : ce que « 9-<ambiance> » a de plus que le même village « --vide ». Celui qu'un toit cache n'a pas de calque.
    Le jour de la fête (état 10), chacun a une autre place, autour des danseurs : ce sont les calques « fete-<nom> »."""
    p, ou = os.path.join(TRAVAIL, f'hameau-{n}-{amb}-essai-fini.png'), os.path.join(TRAVAIL, f'hameau-{cle_de}-{amb}.json')
    p = p if os.path.exists(p) else p.replace('-essai', '')
    if not (os.path.exists(p) and os.path.exists(ou)):
        print(f'  {nom} : pas d’habitants ({cle_de})')
        return {}, 0
    nu, zones = lire(n, amb, larg), {}
    for cle, (pied, tete) in json.load(open(ou)).items():
        t = (pied[1] - tete[1]) / 100 * nu.shape[0]
        zones[f'{cle_de}-{cle}'] = (pied[0] / 100 * larg, pied[1] / 100 * nu.shape[0], 1.5 * t, 1.35 * t, .5 * t)
    parts, poids = petits(nom, amb, p, nu, zones, larg, q)
    print(f'{nom} : {len(parts)} habitants ({cle_de}), {poids / 1024:.0f} Ko')
    return parts, poids


def decors(nom, amb, larg, q):
    """Les décors posés aux quatre endroits : ce que « --decor <nom> » change au village vide de l'état 5. Une image absente laisse le repère de l'écran."""
    nu, parts, poids = None, {}, 0
    for d in DECORS:
        p = next((p for fin in ('', '-essai') for p in [os.path.join(TRAVAIL, f'hameau-5-{amb}-vide-{d}{fin}-fini.png')] if os.path.exists(p)), None)
        if not p:
            print(f'  {nom} : pas de {d}')
            continue
        nu = lire(5, amb, larg) if nu is None else nu
        H = nu.shape[0]
        lueur = d == 'lanterne'
        cote, dessus, dessous = (.055, .106, .012) if lueur else (.13, .17, .06)
        zones = {f'{d}-{pl["id"]}': (pl['x'] / 100 * larg, pl['y'] / 100 * H, cote * larg, dessus * H, dessous * H) for pl in PLACES}
        n, o = petits(nom, amb, p, nu, zones, larg, q, lueur)
        parts, poids = {**parts, **n}, poids + o
    if parts:
        print(f'{nom} : {len(parts)} décors, {poids / 1024:.0f} Ko')
    return parts, poids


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
        etats, p = decouper(nom, amb, o.largeur, o.qualite, o.seuil)
        poses, poids = decors(nom, amb, o.largeur, o.qualite)
        eux, r = gens(nom, amb, o.largeur, o.qualite)
        ronde, f = gens(nom, amb, o.largeur, o.qualite, 10, 'fete')
        tout[nom] = {**etats, **poses, **eux, **ronde}
        total += p + poids + r + f
    module(tout)
    print(f'total : {total / 1048576:.2f} Mo')
